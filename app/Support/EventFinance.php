<?php

namespace App\Support;

use App\Models\Event;
use Closure;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * ATURAN KEUANGAN BAKU EVENT. Dashboard, Laporan, dan Registrasi hanya membaca dari sini.
 *
 * - gross di buku kas = penjualan tanpa biaya layanan (tiket: subtotal; voting: amount - service_fee).
 * - Bagi hasil: dari package_snapshot event utama (sub-event ikut event utama).
 *   revenue_share memakai share_percent, jenis paket lain 0%. Ubah di policy() saja.
 * - Bagi hasil hanya untuk SHARED_SOURCES. Sumber lain (transfer manual) masuk langsung ke penyelenggara.
 * - pendapatan (income) = penjualan - bagi hasil - (MDR bila ditanggung penyelenggara) + pemasukan langsung.
 * - MDR_BORNE_BY mengikuti Revenue::report() (platform). Ubah di sini dan di Revenue.php secara bersamaan.
 * - Sumber uang baru: tambahkan di EventLedger::sync() lalu, bila kena bagi hasil, di SHARED_SOURCES.
 * - REKAP KEUANGAN (Laporan > Keuangan): Penjualan (tiket + voting) - Bagi hasil (baris tampil hanya bila persen > 0)
 *   + Pemasukan langsung (transfer, penuh ke penyelenggara) = Pendapatan bersih. Saldo = Pendapatan bersih - Pengeluaran.
 *   Biaya layanan hanya keterangan (dibayar pembeli). MDR tidak ditampilkan. Angka rekap dibaca dari
 *   EventLedger::summary(), yang memanggil forEvents(); halaman tidak boleh menghitung sendiri.
 */
class EventFinance
{
    public const MDR_BORNE_BY = 'platform'; // 'platform' | 'organizer'

    public const SHARED_SOURCES = ['tiket', 'voting'];

    /** Aturan paket dari package_snapshot. Tambahkan jenis paket baru di sini. */
    public static function policy($snap): array
    {
        $snap = is_array($snap) ? $snap : [];
        $pct = ($snap['payment_type'] ?? null) === 'revenue_share' ? (float) ($snap['share_percent'] ?? 0) : 0.0;

        return ['share_percent' => max(0.0, min(100.0, $pct))];
    }

    private static function percentResolver(array $ids): Closure
    {
        $events = Event::whereIn('id', $ids)->get(['id', 'parent_id', 'package_snapshot'])->keyBy('id');
        $parentIds = $events->pluck('parent_id')->filter()->unique()->diff($events->keys())->all();
        $parents = $parentIds ? Event::whereIn('id', $parentIds)->get(['id', 'package_snapshot'])->keyBy('id') : collect();

        return function ($eventId) use ($events, $parents) {
            $e = $events[$eventId] ?? null;
            if (! $e) {
                return 0.0;
            }
            $root = $e->parent_id ? ($events[$e->parent_id] ?? $parents[$e->parent_id] ?? null) : $e;

            return self::policy($root?->package_snapshot)['share_percent'];
        };
    }

    private static function rows(array $ids, $from, $to)
    {
        return DB::table('event_ledger')->whereIn('event_id', $ids)
            ->where('direction', 'masuk')->where('status', 'aktif')
            ->when($from, fn ($q) => $q->where('occurred_at', '>=', $from))
            ->when($to, fn ($q) => $q->where('occurred_at', '<=', $to));
    }

    private static function empty(): array
    {
        return ['sales' => 0, 'service_fee' => 0, 'mdr' => 0, 'share' => 0, 'entitlement' => 0, 'direct' => 0,
            'income' => 0, 'bySource' => [], 'perEvent' => []];
    }

    /** Pemanggil wajib menjalankan EventLedger::sync($ids) lebih dulu. */
    public static function forEvents(array $ids, $from = null, $to = null): array
    {
        $out = self::empty();
        if ($ids === [] || ! Schema::hasTable('event_ledger')) {
            return $out;
        }

        $pct = self::percentResolver($ids);
        $organizerMdr = self::MDR_BORNE_BY === 'organizer';

        $rows = self::rows($ids, $from, $to)
            ->selectRaw('event_id, source, sum(gross) as g, sum(service_fee) as sf, sum(mdr_fee) as m')
            ->groupBy('event_id', 'source')->get();

        $pe = [];
        foreach ($rows as $r) {
            $e = $r->event_id;
            $pe[$e] ??= ['sales' => 0, 'service_fee' => 0, 'mdr' => 0, 'direct' => 0];
            $out['bySource'][$r->source] = ($out['bySource'][$r->source] ?? 0) + (int) $r->g;
            if (in_array($r->source, self::SHARED_SOURCES, true)) {
                $pe[$e]['sales'] += (int) $r->g;
                $pe[$e]['service_fee'] += (int) $r->sf;
                $pe[$e]['mdr'] += (int) $r->m;
            } else {
                $pe[$e]['direct'] += (int) $r->g;
            }
        }

        foreach ($pe as $e => $x) {
            $p = $pct($e);
            $share = (int) round($x['sales'] * $p / 100);
            $entitlement = $x['sales'] - $share - ($organizerMdr ? $x['mdr'] : 0);
            $f = $x + ['share_percent' => $p, 'share' => $share, 'entitlement' => $entitlement, 'income' => $entitlement + $x['direct']];
            $out['perEvent'][$e] = $f;
            foreach (['sales', 'service_fee', 'mdr', 'share', 'entitlement', 'direct', 'income'] as $k) {
                $out[$k] += $f[$k];
            }
        }

        return $out;
    }

    /** Rincian satu sumber uang (tiket/voting/transfer) untuk halaman transaksi. Menjalankan sync sendiri. */
    public static function forSource(array $ids, string $source, $from = null, $to = null, ?array $ticketTypeIds = null): array
    {
        $out = ['sales' => 0, 'share' => 0, 'entitlement' => 0, 'share_percent' => 0.0, 'note' => 'Harga di luar biaya layanan'];
        if ($ids === [] || ! Schema::hasTable('event_ledger')) {
            return $out;
        }

        EventLedger::sync($ids);
        $pct = self::percentResolver($ids);
        $shared = in_array($source, self::SHARED_SOURCES, true);
        $organizerMdr = self::MDR_BORNE_BY === 'organizer';

        $rows = self::rows($ids, $from, $to)->where('source', $source)
            ->when($ticketTypeIds !== null, fn ($q) => $q->whereIn('source_id', DB::table('ticket_orders')->select('id')->whereIn('ticket_type_id', $ticketTypeIds)))
            ->selectRaw('event_id, sum(gross) as g, sum(mdr_fee) as m')->groupBy('event_id')->get();
        foreach ($rows as $r) {
            $p = $shared ? $pct($r->event_id) : 0.0;
            $g = (int) $r->g;
            $share = (int) round($g * $p / 100);
            $out['sales'] += $g;
            $out['share'] += $share;
            $out['entitlement'] += $g - $share - ($shared && $organizerMdr ? (int) $r->m : 0);
            $out['share_percent'] = max($out['share_percent'], $p);
        }

        if ($out['share_percent'] > 0) {
            $out['note'] = 'Penjualan Rp'.number_format($out['sales'], 0, ',', '.')
                .' − bagi hasil '.rtrim(rtrim(number_format($out['share_percent'], 1), '0'), '.').'%';
        }

        return $out;
    }

    /** Pendapatan per hari: [Y-m-d => jumlah]. $day mengubah waktu kejadian menjadi Y-m-d. */
    public static function daily(array $ids, callable $day, $from = null, $to = null): array
    {
        if ($ids === [] || ! Schema::hasTable('event_ledger')) {
            return [];
        }

        $pct = self::percentResolver($ids);
        $organizerMdr = self::MDR_BORNE_BY === 'organizer';
        $out = [];
        foreach (self::rows($ids, $from, $to)->get(['event_id', 'source', 'gross', 'mdr_fee', 'occurred_at']) as $r) {
            if (! $r->occurred_at) {
                continue;
            }
            $g = (int) $r->gross;
            $v = in_array($r->source, self::SHARED_SOURCES, true)
                ? $g - (int) round($g * $pct($r->event_id) / 100) - ($organizerMdr ? (int) $r->mdr_fee : 0)
                : $g;
            $k = $day($r->occurred_at);
            $out[$k] = ($out[$k] ?? 0) + $v;
        }

        return $out;
    }
}
