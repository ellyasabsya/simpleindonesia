<?php

namespace App\Support;

use Closure;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Buku kas event: satu baris per transaksi uang (transfer, tiket, voting, pengeluaran manual).
 * sync() idempoten: baris baru diisi, yang berubah diperbarui, dan yang sumbernya batal,
 * ditolak, atau dihapus ditandai void. Baris tidak pernah dihapus.
 */
class EventLedger
{
    /** ATURAN BAKU: biaya Midtrans diambil dari biaya layanan dan ditanggung platform. */
    public const MDR_DITANGGUNG_PANITIA = false;

    /** Selang minimum (detik) antar sinkronisasi untuk kumpulan event yang sama. */
    public const SYNC_TTL = 15;

    /**
     * Semua pemanggil saat ini adalah jalur baca, jadi sinkronisasi dibatasi satu kali per SYNC_TTL
     * untuk kumpulan event yang sama. $force = true melewati pembatasan (untuk jalur tulis).
     * Kalau cache bermasalah, sinkronisasi tetap jalan seperti biasa.
     */
    public static function sync(array $ids, bool $force = false): void
    {
        if ($ids === []) {
            return;
        }
        $ids = array_values(array_unique(array_map('intval', $ids)));
        sort($ids);

        $key = null;
        if (! $force) {
            try {
                $key = 'ledger-sync:'.md5(implode(',', $ids));
                if (! \Illuminate\Support\Facades\Cache::add($key, 1, self::SYNC_TTL)) {
                    return;
                }
            } catch (\Throwable $e) {
                $key = null;
            }
        }

        try {
            self::run($ids);
        } catch (\Throwable $e) {
            if ($key !== null) {
                try {
                    \Illuminate\Support\Facades\Cache::forget($key);
                } catch (\Throwable $x) {
                }
            }
            throw $e;
        }
    }

    private static function run(array $ids): void
    {
        if ($ids === [] || ! Schema::hasTable('event_ledger')) {
            return;
        }

        self::pull('tiket', 'ticket_orders', $ids,
            fn ($q) => $q->where('status', 'lunas'),
            ['id', 'event_id', 'buyer_name', 'quantity', 'subtotal', 'fee', 'mdr_fee', 'paid_at', 'created_at'],
            fn ($r) => [
                'gross' => (int) $r->subtotal, 'service_fee' => (int) $r->fee, 'mdr_fee' => (int) $r->mdr_fee,
                'occurred_at' => $r->paid_at ?: $r->created_at,
                'label' => trim(($r->buyer_name ?: 'Pembeli').' · '.max(1, (int) $r->quantity).' tiket'),
            ]);

        self::pull('transfer', 'event_registrations', $ids,
            fn ($q) => $q->whereIn('status', ['terdaftar', 'lunas', 'disetujui'])->where('total_fee', '>', 0),
            ['id', 'event_id', 'contact_name', 'total_fee', 'reviewed_at', 'created_at'],
            fn ($r) => [
                'gross' => (int) $r->total_fee, 'service_fee' => 0, 'mdr_fee' => 0,
                'occurred_at' => $r->reviewed_at ?: $r->created_at,
                'label' => trim(($r->contact_name ?: 'Peserta').' · transfer pendaftaran'),
            ]);

        if (Schema::hasTable('voting_orders')) {
            self::pull('voting', 'voting_orders', $ids,
                fn ($q) => $q->where('status', 'lunas'),
                ['id', 'event_id', 'buyer_name', 'votes', 'amount', 'service_fee', 'mdr_fee', 'paid_at', 'created_at'],
                fn ($r) => [
                    'gross' => max(0, (int) $r->amount - (int) $r->service_fee), 'service_fee' => (int) $r->service_fee, 'mdr_fee' => (int) $r->mdr_fee,
                    'occurred_at' => $r->paid_at ?: $r->created_at,
                    'label' => trim(($r->buyer_name ?: 'Pemilih').' · '.(int) $r->votes.' suara'),
                ]);
        }
    }

    private static function pull(string $source, string $table, array $ids, Closure $eligible, array $cols, Closure $map): void
    {
        $now = now();

        $eligible(DB::table($table)->whereIn('event_id', $ids))->select($cols)
            ->chunkById(500, function ($chunk) use ($source, $map, $now) {
                $rows = [];
                foreach ($chunk as $r) {
                    $rows[] = [
                        'event_id' => $r->event_id, 'source' => $source, 'source_id' => $r->id,
                        'direction' => 'masuk', 'status' => 'aktif', 'voided_at' => null,
                        'created_at' => $now, 'updated_at' => $now,
                    ] + $map($r);
                }
                DB::table('event_ledger')->upsert(
                    $rows, ['source', 'source_id'],
                    ['event_id', 'direction', 'status', 'voided_at', 'gross', 'service_fee', 'mdr_fee', 'occurred_at', 'label', 'updated_at']
                );
            });

        DB::table('event_ledger')->whereIn('event_id', $ids)->where('source', $source)->where('status', 'aktif')
            ->whereNotIn('source_id', fn ($q) => $eligible($q->from($table)->select('id')->whereIn('event_id', $ids)))
            ->update(['status' => 'void', 'voided_at' => $now, 'updated_at' => $now]);
    }

    public static function summary(array $ids, $from = null, $to = null): array
    {
        $out = ['gross' => 0, 'service_fee' => 0, 'mdr_fee' => 0, 'expense' => 0, 'balance' => 0, 'bySource' => [], 'perEvent' => []];
        if ($ids === [] || ! Schema::hasTable('event_ledger')) {
            return $out;
        }

        $base = fn () => DB::table('event_ledger')->whereIn('event_id', $ids)->where('status', 'aktif')
            ->when($from, fn ($x) => $x->where('occurred_at', '>=', $from))
            ->when($to, fn ($x) => $x->where('occurred_at', '<=', $to));

        $rows = $base()->where('direction', 'masuk')
            ->selectRaw('event_id, source, count(*) as n, sum(gross) as g, sum(service_fee) as sf, sum(mdr_fee) as m')
            ->groupBy('event_id', 'source')->get();
        foreach ($rows as $r) {
            $out['gross'] += (int) $r->g;
            $out['service_fee'] += (int) $r->sf;
            $out['mdr_fee'] += (int) $r->m;
            $out['bySource'][$r->source]['n'] = ($out['bySource'][$r->source]['n'] ?? 0) + (int) $r->n;
            $out['bySource'][$r->source]['gross'] = ($out['bySource'][$r->source]['gross'] ?? 0) + (int) $r->g;
            $out['perEvent'][$r->event_id] = ($out['perEvent'][$r->event_id] ?? 0) + (int) $r->g;
        }

        $out['expense'] = (int) $base()->where('direction', 'keluar')->sum('gross');
        $fin = EventFinance::forEvents($ids, $from, $to);
        $out['share'] = $fin['share'];
        $out['entitlement'] = $fin['entitlement'];
        $out['balance'] = $fin['income'] - $out['expense'];
        $out['sales'] = $fin['sales'];
        $out['direct'] = $fin['direct'];
        $out['income'] = $fin['income'];
        $out['share_percent'] = (float) (collect($fin['perEvent'])->max('share_percent') ?? 0);
        $out['shared_sources'] = EventFinance::SHARED_SOURCES;

        return $out;
    }

    /** Pendapatan per hari: [Y-m-d => jumlah]. $dayExpr adalah ekspresi SQL tanggal dari EventReport::day(). */
    public static function daily(array $ids, $from, $to, string $dayExpr): array
    {
        if ($ids === [] || ! Schema::hasTable('event_ledger')) {
            return [];
        }

        return DB::table('event_ledger')->whereIn('event_id', $ids)->where('status', 'aktif')->where('direction', 'masuk')
            ->when($from, fn ($x) => $x->where('occurred_at', '>=', $from))
            ->when($to, fn ($x) => $x->where('occurred_at', '<=', $to))
            ->selectRaw("$dayExpr as d, sum(gross) as g")->groupBy('d')->pluck('g', 'd')
            ->map(fn ($v) => (int) $v)->all();
    }
}
