<?php

namespace App\Support;

use App\Models\Event;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Laporan satu event (atau gabungan sub-event). Semua angka dihitung di database
 * dengan GROUP BY, tidak ada baris transaksi yang dimuat ke memori.
 */
class EventReport
{
    public const PERIODS = [7, 30, 90];

    private const CLOSED = ['dibatalkan', 'batal', 'kedaluwarsa', 'ditolak'];

    private string $tz;

    private string $appTz;

    private int $offset;

    /** @var array<int,int> id kegiatan lomba tim (daftar lewat formulir) => jumlah slot per tim */
    private array $teamEvents = [];

    /** Jumlah sub-event (tanpa id induk), dasar penentuan mode tim, orang, atau campur. */
    private int $kidCount = 0;

    public function __construct(private Event $event, private ?int $days = null)
    {
        $this->tz = config('app.agenda_timezone', 'Asia/Jakarta');
        $this->appTz = config('app.timezone', 'UTC');
        // Selisih zona agenda terhadap zona penyimpanan database, dalam menit.
        $this->offset = (int) (now($this->tz)->utcOffset() - now($this->appTz)->utcOffset());
    }

    public function toArray(): array
    {
        $isParent = $this->event->parent_id === null && $this->event->children()->exists();
        $events = $isParent ? $this->event->children()->get(['id', 'title', 'competition_type', 'team_size', 'registration_method']) : collect([$this->event]);
        $ids = $events->pluck('id')->all();
        $titles = $events->pluck('title', 'id');
        $this->kidCount = count($ids);
        // Tiket pengunjung boleh dijual di event induk: kalau ada, id induk ikut dihitung.
        if ($isParent && DB::table('ticket_types')->where('event_id', $this->event->id)->exists()) {
            $ids[] = (int) $this->event->id;
            $titles = $titles->put($this->event->id, 'Tiket pengunjung (induk)');
        }
        // Lomba beregu yang mendaftar lewat formulir dihitung per tim; selain itu per orang.
        $this->teamEvents = $events->filter(fn ($e) => $e->competition_type === 'team' && $e->registration_method !== 'ticket')
            ->mapWithKeys(fn ($e) => [(int) $e->id => max(1, (int) $e->team_size)])->all();

        [$from, $to] = $this->range(0);
        $cur = $this->collect($ids, $titles, $from, $to);

        $prev = null;
        $prevAtt = null;
        if ($this->days) {
            [$pf, $pt] = $this->range(1);
            $p = $this->collect($ids, $titles, $pf, $pt);
            $prev = $p['summary'];
            $prevAtt = $p['attendance'];
        }

        $sum = $cur['summary'];

        return [
            'isParent' => $isParent,
            'unitMode' => ! $this->teamEvents ? 'orang' : (count($this->teamEvents) === $this->kidCount ? 'tim' : 'campur'),
            'summary' => $sum,
            'subs' => array_values($cur['perSub']),
            'types' => $cur['types'],
            'cats' => $cur['cats'],
            'trend' => array_map(fn ($r) => ['date' => $r['date'], 'n' => $r['n']], $cur['series']),
            'series' => $cur['series'],
            'payment' => ['lunas' => $sum['lunas'], 'menunggu' => $sum['menunggu'], 'batal' => $sum['batal']],
            'period' => [
                'days' => $this->days,
                'label' => $this->days ? "{$this->days} hari terakhir" : 'Semua waktu',
                'from' => $from?->copy()->setTimezone($this->tz)->format('Y-m-d'),
                'to' => $to?->copy()->setTimezone($this->tz)->format('Y-m-d'),
            ],
            'prev' => $prev,
            'attendance' => $cur['attendance'],
            'prevAttendance' => $prevAtt,
            'finance' => $cur['finance'],
            'activity' => $this->activity($ids),
            'tabs' => $this->tabs($sum),
        ];
    }

    private function grp(string $col = 'status'): string
    {
        $closed = "'".implode("','", self::CLOSED)."'";

        return "case when $col in ('lunas','terdaftar') then 'lunas' when $col in ($closed) then 'batal' else 'menunggu' end";
    }

    /** Ekspresi SQL tanggal (Y-m-d) pada zona agenda. */
    private function day(string $col): string
    {
        $o = $this->offset;

        return match (DB::connection()->getDriverName()) {
            'sqlite' => sprintf("date(%s, '%+d minutes')", $col, $o),
            'pgsql' => sprintf("to_char(%s + interval '%d minutes', 'YYYY-MM-DD')", $col, $o),
            default => sprintf('date(date_add(%s, interval %d minute))', $col, $o),
        };
    }

    /** Rentang [mulai, akhir] dalam zona database. $back=1 untuk periode sebelumnya. */
    private function range(int $back): array
    {
        if (! $this->days) {
            return [null, null];
        }
        $end = now($this->tz)->subDays($this->days * $back)->endOfDay();
        $start = $end->copy()->subDays($this->days - 1)->startOfDay();

        return [$start->setTimezone($this->appTz), $end->setTimezone($this->appTz)];
    }

    private function collect(array $ids, $titles, ?\Carbon\CarbonInterface $from, ?\Carbon\CarbonInterface $to): array
    {
        $zero = ['total' => 0, 'lunas' => 0, 'menunggu' => 0, 'batal' => 0, 'revenue' => 0, 'tickets' => 0, 'hadir' => 0, 'visitors' => 0];
        $perSub = [];
        foreach ($ids as $id) {
            $isTeam = isset($this->teamEvents[$id]);
            $perSub[$id] = ['id' => $id, 'title' => $titles[$id] ?? '-', 'is_team' => $isTeam, 'unit' => $isTeam ? 'tim' : 'orang', 'size' => $this->teamEvents[$id] ?? null, 'members' => 0, 'complete' => 0, 'incomplete' => 0] + $zero;
        }
        $mixed = $this->teamEvents && count($this->teamEvents) < $this->kidCount;

        $grp = $this->grp();
        $oDate = 'coalesce(paid_at, created_at)';
        $qty = 'case when quantity < 1 then 1 else quantity end';
        // Audiens jenis tiket: 'umum' = pengunjung/penonton, selain itu = peserta.
        $aud = "coalesce((select tt.audience from ticket_types tt where tt.id = ticket_orders.ticket_type_id), 'peserta')";
        $between = fn ($q, string $col) => $q
            ->when($from, fn ($x) => $x->whereRaw("$col >= ?", [$from]))
            ->when($to, fn ($x) => $x->whereRaw("$col <= ?", [$to]));

        $typeRev = [];
        $days = [];
        $catCount = [];

        // Kategori peserta tiket: diambil dari jenis tiketnya.
        $ticketCat = DB::table('ticket_types')->whereIn('event_id', $ids)->pluck('participant_category_id', 'id');
        $catNames = DB::table('event_participant_categories')->whereIn('event_id', $ids)->pluck('name', 'id');

        // Pesanan tiket per sub-event, jenis tiket, dan kelompok status.
        $rows = $between(DB::table('ticket_orders')->whereIn('event_id', $ids), $oDate)
            ->selectRaw("event_id, ticket_type_id, $grp as g, $aud as aud, sum($qty) as q, sum(subtotal) as rev")
            ->groupBy('event_id', 'ticket_type_id', 'g', 'aud')->get();
        foreach ($rows as $r) {
            if ($r->aud === 'umum') {
                if ($r->g === 'lunas') {
                    $perSub[$r->event_id]['visitors'] += (int) $r->q;
                }
            } else {
                $perSub[$r->event_id][$r->g] += (int) $r->q;
                if ($r->g !== 'batal') {
                    $cid = $ticketCat[$r->ticket_type_id] ?? null;
                    $name = ($cid === null ? 'Tanpa kategori' : ($catNames[$cid] ?? 'Tanpa kategori')).($mixed ? ' · orang' : '');
                    $catCount[$name] = ($catCount[$name] ?? 0) + (int) $r->q;
                }
            }
            if ($r->g === 'lunas') {
                $typeRev[$r->ticket_type_id] = ($typeRev[$r->ticket_type_id] ?? 0) + (int) $r->rev;
            }
        }

        // Tren harian tiket lunas.
        $d = $this->day($oDate);
        $rows = $between(DB::table('ticket_orders')->whereIn('event_id', $ids)->whereIn('status', ['lunas', 'terdaftar'])->whereRaw("$aud <> 'umum'"), $oDate)
            ->selectRaw("$d as d, sum($qty) as q, sum(subtotal) as rev")->groupBy('d')->get();
        foreach ($rows as $r) {
            if ($r->d === null) {
                continue;
            }
            $days[$r->d]['n'] = ($days[$r->d]['n'] ?? 0) + (int) $r->q;
        }

        // Pendaftaran formulir per sub-event, kategori, dan kelompok status.
        $cats = DB::table('event_participant_categories')->whereIn('event_id', $ids)->pluck('name', 'id');
        $rows = $between(DB::table('event_registrations')->whereIn('event_id', $ids), 'created_at')
            ->selectRaw("event_id, participant_category_id as cid, $grp as g, count(*) as n, sum(total_fee) as rev")
            ->groupBy('event_id', 'participant_category_id', 'g')->get();
        foreach ($rows as $r) {
            if (isset($this->teamEvents[$r->event_id])) {
                continue; // kegiatan tim dihitung per tim di bawah
            }
            $perSub[$r->event_id][$r->g] += (int) $r->n;
            if ($r->g !== 'batal') {
                $name = ($r->cid === null ? 'Tanpa kategori' : ($cats[$r->cid] ?? 'Tanpa kategori')).($mixed ? ' · orang' : '');
                $catCount[$name] = ($catCount[$name] ?? 0) + (int) $r->n;
            }
        }

        // Kegiatan tim: satu tim = satu hitungan. Anggota dan kelengkapan dari undangan yang diterima.
        if ($this->teamEvents) {
            $tids = array_keys($this->teamEvents);
            $rows = $between(
                DB::table('registration_teams as t')->join('event_registrations as r', 'r.id', '=', 't.event_registration_id')->whereIn('r.event_id', $tids),
                'r.created_at'
            )->selectRaw('r.event_id as eid, t.participant_category_id as cid, '.$this->grp('t.status').' as g, count(*) as n')
                ->groupBy('r.event_id', 't.participant_category_id', 'g')->get();
            foreach ($rows as $r) {
                $perSub[$r->eid][$r->g] += (int) $r->n;
                if ($r->g !== 'batal') {
                    $name = ($r->cid === null ? 'Tanpa kategori' : ($cats[$r->cid] ?? 'Tanpa kategori')).($mixed ? ' · tim' : '');
                    $catCount[$name] = ($catCount[$name] ?? 0) + (int) $r->n;
                }
            }

            // Kelengkapan memakai aturan baku TeamCompleteness. Tim yang sudah batal tidak dihitung.
            $closed = "'".implode("','", self::CLOSED)."'";
            $live = $between(
                DB::table('registration_teams as t')->join('event_registrations as r', 'r.id', '=', 't.event_registration_id')
                    ->whereIn('r.event_id', $tids)->whereRaw("coalesce(t.status, 'menunggu') not in ($closed)"),
                'r.created_at'
            )->get(['t.id as tid', 'r.event_id as eid']);
            $stats = TeamCompleteness::stats($live->pluck('tid')->all());
            foreach ($live as $t) {
                $st = $stats[(int) $t->tid] ?? null;
                if (! $st) {
                    continue;
                }
                $perSub[$t->eid]['members'] += $st['accepted'];
                $perSub[$t->eid][$st['complete'] ? 'complete' : 'incomplete']++;
            }
        }

        $d = $this->day('created_at');
        $rows = $between(DB::table('event_registrations')->whereIn('event_id', $ids)->whereNotIn('event_id', array_keys($this->teamEvents))->whereIn('status', ['lunas', 'terdaftar']), 'created_at')
            ->selectRaw("$d as d, count(*) as n, sum(total_fee) as rev")->groupBy('d')->get();
        foreach ($rows as $r) {
            if ($r->d === null) {
                continue;
            }
            $days[$r->d]['n'] = ($days[$r->d]['n'] ?? 0) + (int) $r->n;
        }

        if ($this->teamEvents) {
            $dt = $this->day('r.created_at');
            $rows = $between(
                DB::table('registration_teams as t')->join('event_registrations as r', 'r.id', '=', 't.event_registration_id')
                    ->whereIn('r.event_id', array_keys($this->teamEvents))->whereIn('t.status', ['lunas', 'terdaftar']),
                'r.created_at'
            )->selectRaw("$dt as d, count(*) as n")->groupBy('d')->get();
            foreach ($rows as $r) {
                if ($r->d === null) {
                    continue;
                }
                $days[$r->d]['n'] = ($days[$r->d]['n'] ?? 0) + (int) $r->n;
            }
        }

        // Pemegang tiket dan kehadiran.
        $sold = [];
        $hadirType = [];
        $holders = $between(
            DB::table('ticket_holders as h')->join('ticket_orders as o', 'o.id', '=', 'h.ticket_order_id')
                ->whereIn('h.event_id', $ids)->where('o.status', 'lunas'),
            'coalesce(o.paid_at, o.created_at)'
        )->selectRaw('h.event_id as eid, h.ticket_type_id as tid, count(*) as n, count(h.checked_in_at) as c')
            ->groupBy('h.event_id', 'h.ticket_type_id')->get();
        foreach ($holders as $h) {
            $sold[$h->tid] = ($sold[$h->tid] ?? 0) + (int) $h->n;
            $hadirType[$h->tid] = ($hadirType[$h->tid] ?? 0) + (int) $h->c;
            $perSub[$h->eid]['tickets'] += (int) $h->n;
            $perSub[$h->eid]['hadir'] += (int) $h->c;
        }

        // Uang: semua angka pendapatan dibaca dari buku kas (tiket, transfer, voting).
        EventLedger::sync($ids);
        $fin = EventLedger::summary($ids, $from, $to);
        // Pendapatan di Laporan = pendapatan bersih (aturan baku EventFinance), sama dengan Dashboard dan Registrasi.
        $net = EventFinance::forEvents($ids, $from, $to);
        foreach ($ids as $id) {
            $perSub[$id]['revenue'] = (int) ($net['perEvent'][$id]['income'] ?? 0);
        }
        $offsetMin = (int) $this->offset;
        foreach (EventFinance::daily($ids, fn ($t) => Carbon::parse($t)->addMinutes($offsetMin)->format('Y-m-d'), $from, $to) as $k => $v) {
            $days[$k]['rev'] = (int) $v;
        }

        $sum = $zero;
        foreach ($perSub as &$p) {
            $p['total'] = $p['lunas'] + $p['menunggu'];
        }
        unset($p);
        foreach ($perSub as $p) {
            foreach ($sum as $k => $_) {
                $sum[$k] += $p[$k];
            }
        }
        // Tim dan perorangan tidak dijumlahkan jadi satu angka: dipisah supaya satuannya jelas.
        $blank = ['total' => 0, 'lunas' => 0, 'menunggu' => 0, 'batal' => 0];
        $sum['teams'] = $blank + ['members' => 0, 'complete' => 0, 'incomplete' => 0];
        $sum['solo'] = $blank;
        foreach ($perSub as $p) {
            $bucket = $p['is_team'] ? 'teams' : 'solo';
            foreach (array_keys($sum[$bucket]) as $k) {
                $sum[$bucket][$k] += $p[$k];
            }
        }

        $types = DB::table('ticket_types')->whereIn('event_id', $ids)->orderBy('event_id')->orderBy('id')
            ->get(['id', 'event_id', 'name', 'price', 'quota'])
            ->map(fn ($t) => [
                'sub' => $titles[$t->event_id] ?? '-',
                'name' => $t->name,
                'price' => (int) $t->price,
                'quota' => (int) $t->quota,
                'sold' => (int) ($sold[$t->id] ?? 0),
                'hadir' => (int) ($hadirType[$t->id] ?? 0),
                'revenue' => (int) ($typeRev[$t->id] ?? 0)
                    - (int) round(($typeRev[$t->id] ?? 0) * (float) ($net['perEvent'][$t->event_id]['share_percent'] ?? 0) / 100),
            ])->values()->all();

        return [
            'perSub' => $perSub,
            'summary' => $sum,
            'types' => $types,
            'cats' => collect($catCount)->map(fn ($n, $k) => ['name' => $k, 'n' => $n])->values()->all(),
            'series' => $this->series($days),
            'attendance' => $this->attendance($ids, $between),
            'finance' => $fin,
        ];
    }

    /**
     * Kehadiran peserta: pemegang tiket non-umum, pendaftar formulir tanpa tim, dan tim.
     * "Hadir" = pernah check-in. Pengunjung umum tidak masuk pembagi.
     */
    private function attendance(array $ids, \Closure $between): array
    {
        $total = 0;
        $hadir = 0;

        $t = $between(
            DB::table('ticket_holders as h')
                ->join('ticket_orders as o', 'o.id', '=', 'h.ticket_order_id')
                ->join('ticket_types as tt', 'tt.id', '=', 'h.ticket_type_id')
                ->whereIn('h.event_id', $ids)->where('o.status', 'lunas')
                ->whereRaw("coalesce(tt.audience, 'peserta') <> 'umum'"),
            'coalesce(o.paid_at, o.created_at)'
        )->selectRaw('count(*) as n, count(h.checked_in_at) as c')->first();
        $total += (int) ($t->n ?? 0);
        $hadir += (int) ($t->c ?? 0);

        $ok = ['terdaftar', 'disetujui', 'lunas'];
        $hasTeams = \Illuminate\Support\Facades\Schema::hasTable('registration_teams');

        $q = DB::table('event_registrations as r')->whereIn('r.event_id', $ids)->whereIn('r.status', $ok);
        if ($hasTeams) {
            $q->whereNotExists(fn ($x) => $x->select(DB::raw(1))->from('registration_teams as t')->whereColumn('t.event_registration_id', 'r.id'));
        }
        $r = $between($q, 'r.created_at')->selectRaw('count(*) as n, count(r.checked_in_at) as c')->first();
        $total += (int) ($r->n ?? 0);
        $hadir += (int) ($r->c ?? 0);

        if ($hasTeams) {
            // Kehadiran tim dihitung per anggota (undangan diterima). Anggota dianggap hadir
            // jika dirinya atau timnya sudah check-in.
            $tm = $between(
                DB::table('team_invitations as i')
                    ->join('registration_teams as t', 't.id', '=', 'i.registration_team_id')
                    ->join('event_registrations as r', 'r.id', '=', 't.event_registration_id')
                    ->whereIn('r.event_id', $ids)->whereIn('r.status', $ok)->whereIn('t.status', $ok)
                    ->where('i.status', 'diterima'),
                'r.created_at'
            )->selectRaw('count(*) as n, sum(case when i.checked_in_at is not null or t.checked_in_at is not null then 1 else 0 end) as c')->first();
            $total += (int) ($tm->n ?? 0);
            $hadir += (int) ($tm->c ?? 0);
        }

        return ['total' => $total, 'hadir' => $hadir, 'pct' => $total > 0 ? (int) round($hadir / $total * 100) : null];
    }

    private function series(array $days): array
    {
        ksort($days);
        $out = [];

        if ($this->days) {
            $start = now($this->tz)->subDays($this->days - 1)->startOfDay();
            for ($i = 0; $i < $this->days; $i++) {
                $k = $start->copy()->addDays($i)->format('Y-m-d');
                $out[] = ['key' => $k, 'date' => Carbon::parse($k)->format('d M'), 'n' => $days[$k]['n'] ?? 0, 'revenue' => $days[$k]['rev'] ?? 0];
            }

            return $out;
        }

        foreach (array_slice($days, -30, null, true) as $k => $v) {
            $out[] = ['key' => $k, 'date' => Carbon::parse($k)->format('d M'), 'n' => $v['n'] ?? 0, 'revenue' => $v['rev'] ?? 0];
        }

        return $out;
    }

    /** Aktivitas terbaru dari pesanan lunas dan pendaftaran, maksimal 50, tanpa tabel log. */
    private function activity(array $ids): array
    {
        $items = [];

        $orders = DB::table('ticket_orders')->whereIn('event_id', $ids)->where('status', 'lunas')
            ->orderByRaw('coalesce(paid_at, created_at) desc')->limit(30)
            ->get(['buyer_name', 'quantity', 'subtotal', 'paid_at', 'created_at']);
        foreach ($orders as $o) {
            $items[] = [
                'type' => 'pembayaran',
                'title' => 'Pembayaran berhasil',
                'detail' => $o->buyer_name.' · '.max(1, (int) $o->quantity).' tiket',
                'amount' => (int) $o->subtotal,
                'at' => Carbon::parse($o->paid_at ?: $o->created_at)->toIso8601String(),
            ];
        }

        $regs = DB::table('event_registrations')->whereIn('event_id', $ids)
            ->orderByDesc('created_at')->limit(30)->get(['contact_name', 'status', 'created_at']);
        foreach ($regs as $r) {
            $items[] = [
                'type' => 'pendaftaran',
                'title' => 'Pendaftaran peserta',
                'detail' => ($r->contact_name ?: 'Peserta').' · '.$r->status,
                'amount' => null,
                'at' => Carbon::parse($r->created_at)->toIso8601String(),
            ];
        }

        usort($items, fn ($a, $b) => strcmp($b['at'], $a['at']));

        return array_slice($items, 0, 50);
    }

    /** Tab mengikuti menu paket event, supaya data yang tidak relevan tidak tampil. */
    private function tabs(array $sum): array
    {
        $m = $this->event->menus();
        $has = fn (string ...$k) => count(array_intersect($k, $m)) > 0;

        $tabs = ['ringkasan'];
        if ($has('registrasi', 'tiket')) {
            $tabs[] = 'peserta';
        }
        if ($has('tiket') || $sum['revenue'] > 0 || (int) ($this->event->registration_fee ?? 0) > 0) {
            $tabs[] = 'keuangan';
        }
        if ($has('tiket')) {
            $tabs[] = 'tiket';
        } elseif ($has('checkin')) {
            $tabs[] = 'kehadiran';
        }
        if ($has('penilaian')) {
            $tabs[] = 'penilaian';
        }
        $tabs[] = 'aktivitas';

        return $tabs;
    }
}
