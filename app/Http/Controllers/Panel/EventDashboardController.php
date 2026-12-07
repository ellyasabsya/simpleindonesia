<?php

namespace App\Http\Controllers\Panel;

use App\Models\Event;
use Inertia\Response;

class EventDashboardController extends EventScopedController
{
    public function show(Event $event): Response|\Illuminate\Http\RedirectResponse
    {
        if ($event->status !== Event::PUBLISHED) {
            return redirect('/panel');
        }

        $progress = $this->progress($event);
        $extra = [];

        if ($event->parent_id) {
            // Kalender rangkaian event hanya ada di event utama.
            unset($progress['kalender']);
        }

        if ($event->parent_id) {
            $parent = $event->parent()->first();
            $extra['parent'] = $parent ? ['id' => $parent->id, 'title' => $parent->title] : null;
        }

        if ($event->parent_id === null && $event->children()->exists()) {
            // Tiket dan registrasi hidup di sub-event, jadi progres induk tidak berlaku.
            unset($progress['tiket'], $progress['registrasi'], $progress['penilaian']);
            $db = \Illuminate\Support\Facades\DB::class;
            $subs = $event->children()->get()->map(function ($c) use ($db) {
                $ticket = $c->registration_method === 'ticket';

                return [
                    'id' => $c->id,
                    'title' => $c->title,
                    'method' => $c->registration_method,
                    'fee' => (int) $c->registration_fee,
                    'published' => $c->status === Event::PUBLISHED,
                    'count' => $ticket
                        ? (int) $db::table('ticket_orders')->where('event_id', $c->id)->where('status', 'lunas')->sum('quantity')
                        : (int) $db::table('event_registrations')->where('event_id', $c->id)->count(),
                ];
            })->values();
            $extra['subs'] = $subs;
        }

        $extra['stats'] = $this->dashboardStats($event);

        return $this->render('panel/events/show', $event, ['progress' => $progress] + $extra);
    }

    /** Ringkasan angka dashboard: induk = jumlah semua sub-event, sub-event = dirinya sendiri. */
    private function dashboardStats(Event $event): array
    {
        $db = \Illuminate\Support\Facades\DB::class;
        $isParent = $event->parent_id === null && $event->children()->exists();
        $events = $isParent ? $event->children()->get() : collect([$event]);
        $ids = $events->pluck('id')->all();
        $titles = $events->pluck('title', 'id');
        // Tiket pengunjung boleh dijual di event induk: kalau ada, induk ikut dihitung sebagai satu baris sendiri.
        $ownTickets = $isParent && $db::table('ticket_types')->where('event_id', $event->id)->exists();
        if ($ownTickets) {
            $events = $events->push($event);
            $ids[] = (int) $event->id;
            $titles->put($event->id, 'Tiket pengunjung (induk)');
        }
        $tz = config('app.agenda_timezone', 'Asia/Jakarta');
        $closed = ['dibatalkan', 'batal', 'kedaluwarsa', 'ditolak'];
        $grp = fn ($s) => in_array($s, ['lunas', 'terdaftar'], true) ? 'lunas' : (in_array($s, $closed, true) ? 'batal' : 'menunggu');
        $day = fn ($d) => \Illuminate\Support\Carbon::parse($d)->setTimezone($tz)->format('Y-m-d');

        $quotas = $db::table('ticket_types')->whereIn('event_id', $ids)
            ->selectRaw('event_id, sum(quota) as q')->groupBy('event_id')->pluck('q', 'event_id');

        $perSub = [];
        foreach ($events as $e) {
            $perSub[$e->id] = [
                'id' => $e->id, 'title' => $titles[$e->id] ?? $e->title, 'method' => $e->registration_method, 'own' => (int) $e->id === (int) $event->id,
                'total' => 0, 'lunas' => 0, 'menunggu' => 0, 'batal' => 0,
                'revenue' => 0, 'tickets' => 0, 'hadir' => 0, 'quota' => (int) ($quotas[$e->id] ?? 0),
                'visitors' => 0, 'v_hadir' => 0, 'pending_amt' => 0,
            ];
        }

        $today = now($tz)->startOfDay();
        $trend = [];
        for ($i = 13; $i >= 0; $i--) {
            $trend[$today->copy()->subDays($i)->format('Y-m-d')] = ['n' => 0, 'rev' => 0];
        }

        $recent = [];

        // Hitungan dan total dihitung di database (GROUP BY), bukan memuat semua baris ke PHP.
        $aud = "coalesce((select tt.audience from ticket_types tt where tt.id = ticket_orders.ticket_type_id), 'peserta')";
        $qtyExpr = 'case when quantity < 1 then 1 else quantity end';
        $orders = $db::table('ticket_orders')->whereIn('event_id', $ids)
            ->selectRaw("event_id, status, $aud as aud, sum($qtyExpr) as q, sum(subtotal) as sub")
            ->groupBy('event_id', 'status', 'aud')->get();
        foreach ($orders as $o) {
            $g = $grp((string) $o->status);
            $q = (int) $o->q;
            if ($g === 'menunggu') {
                $perSub[$o->event_id]['pending_amt'] += (int) $o->sub;
            }
            // Tiket audiens 'umum' = pengunjung/penonton: dihitung terpisah, bukan peserta.
            if ($o->aud === 'umum') {
                if ($g === 'lunas') {
                    $perSub[$o->event_id]['visitors'] += $q;
                }

                continue;
            }
            $perSub[$o->event_id][$g] += $q;
        }

        $regRows = $db::table('event_registrations')->whereIn('event_id', $ids)
            ->selectRaw('event_id, status, count(*) as n, sum(total_fee) as fee')
            ->groupBy('event_id', 'status')->get();
        foreach ($regRows as $r) {
            $g = $grp((string) $r->status);
            $perSub[$r->event_id][$g] += (int) $r->n;
            if ($g === 'menunggu') {
                $perSub[$r->event_id]['pending_amt'] += (int) $r->fee;
            }
        }

        // Tren 14 hari: hanya baris dalam rentang itu yang dibaca.
        $since = $today->copy()->subDays(13)->setTimezone('UTC');
        $trendOrders = $db::table('ticket_orders')->whereIn('event_id', $ids)
            ->where('created_at', '>=', $since)->whereNotIn('status', $closed)
            ->whereRaw("$aud <> 'umum'")
            ->selectRaw("created_at, $qtyExpr as q")->get();
        foreach ($trendOrders as $o) {
            $k = $day($o->created_at);
            if (isset($trend[$k])) {
                $trend[$k]['n'] += (int) $o->q;
            }
        }
        $trendRegs = $db::table('event_registrations')->whereIn('event_id', $ids)
            ->where('created_at', '>=', $since)->whereNotIn('status', $closed)
            ->get(['created_at']);
        foreach ($trendRegs as $r) {
            $k = $day($r->created_at);
            if (isset($trend[$k])) {
                $trend[$k]['n'] += 1;
            }
        }

        \App\Support\EventLedger::sync($ids);
        foreach (\App\Support\EventFinance::forEvents($ids)['perEvent'] as $eid => $f) {
            if (isset($perSub[$eid])) {
                $perSub[$eid]['revenue'] = $f['income'];
            }
        }
        foreach (\App\Support\EventFinance::daily($ids, $day) as $k => $v) {
            if (isset($trend[$k])) {
                $trend[$k]['rev'] += $v;
            }
        }

        $holders = $db::table('ticket_holders as h')
            ->join('ticket_orders as o', 'o.id', '=', 'h.ticket_order_id')
            ->whereIn('h.event_id', $ids)->where('o.status', 'lunas')
            ->selectRaw("h.event_id as eid, coalesce((select tt.audience from ticket_types tt where tt.id = h.ticket_type_id), 'peserta') as aud, count(*) as n, count(h.checked_in_at) as c")
            ->groupBy('h.event_id', 'aud')->get();
        foreach ($holders as $h) {
            if ($h->aud === 'umum') {
                $perSub[$h->eid]['v_hadir'] += (int) $h->c;

                continue;
            }
            $perSub[$h->eid]['tickets'] += (int) $h->n;
            $perSub[$h->eid]['hadir'] += (int) $h->c;
        }

        foreach ($perSub as &$p) {
            $p['total'] = $p['lunas'] + $p['menunggu'];
        }
        unset($p);
        $sum = ['total' => 0, 'lunas' => 0, 'menunggu' => 0, 'batal' => 0, 'revenue' => 0, 'tickets' => 0, 'hadir' => 0, 'visitors' => 0, 'v_hadir' => 0, 'pending_amt' => 0];
        foreach ($perSub as $p) {
            foreach ($sum as $k => $_) {
                $sum[$k] += $p[$k];
            }
        }

        $latestOrders = $db::table('ticket_orders')->whereIn('event_id', $ids)->orderByDesc('created_at')->limit(8)
            ->get(['event_id', 'buyer_name', 'quantity', 'total', 'status', 'created_at']);
        foreach ($latestOrders as $o) {
            $recent[] = [
                'at' => \Illuminate\Support\Carbon::parse($o->created_at, 'UTC')->toIso8601ZuluString(),
                'name' => $o->buyer_name ?: 'Pembeli',
                'sub' => $titles[$o->event_id] ?? '-',
                'kind' => 'tiket',
                'status' => $grp((string) $o->status),
                'note' => max(1, (int) $o->quantity) . ' tiket · Rp' . number_format((int) $o->total, 0, ',', '.'),
            ];
        }
        $latestRegs = $db::table('event_registrations')->whereIn('event_id', $ids)->orderByDesc('created_at')->limit(8)
            ->get(['event_id', 'contact_name', 'total_fee', 'status', 'created_at']);
        foreach ($latestRegs as $r) {
            $recent[] = [
                'at' => \Illuminate\Support\Carbon::parse($r->created_at, 'UTC')->toIso8601ZuluString(),
                'name' => $r->contact_name ?: 'Pendaftar',
                'sub' => $titles[$r->event_id] ?? '-',
                'kind' => 'formulir',
                'status' => $grp((string) $r->status),
                'note' => (int) $r->total_fee > 0 ? 'Formulir · Rp' . number_format((int) $r->total_fee, 0, ',', '.') : 'Formulir pendaftaran',
            ];
        }
        usort($recent, fn ($a, $b) => strcmp($b['at'], $a['at']));
        $recent = array_map(function ($r) {
            $r['at'] = $r['at'] !== '' ? \Illuminate\Support\Carbon::parse($r['at'])->toIso8601String() : null;

            return $r;
        }, array_slice($recent, 0, 25));

        $trendOut = [];
        foreach ($trend as $d => $v) {
            $trendOut[] = ['date' => \Illuminate\Support\Carbon::parse($d)->format('d M'), 'n' => $v['n'], 'rev' => $v['rev']];
        }

        return [
            'isParent' => $isParent,
            'terms' => $this->terms($event),
            'sum' => $sum,
            'subs' => array_values($perSub),
            'trend' => $trendOut,
            'recent' => $recent,
        ];
    }

    /** Progres kelengkapan tiap menu, dipakai kartu di dashboard event. */
    /** ATURAN ISTILAH BAKU: Peserta (perorangan), Tim (lomba tim), Pendaftar (campuran). Dashboard hanya membaca dari sini. */
    private function terms(Event $event): array
    {
        $isParent = $event->parent_id === null && $event->children()->exists();
        $events = $isParent ? $event->children()->get() : collect([$event]);
        $teamEvents = $events->filter(fn ($e) => $e->competition_type === 'team');
        $mode = $teamEvents->isEmpty() ? 'individual' : ($teamEvents->count() === $events->count() ? 'team' : 'mixed');

        $teams = 0;
        $members = 0;
        $completeTeams = 0;
        if ($teamEvents->isNotEmpty()) {
            $rows = \Illuminate\Support\Facades\DB::table('registration_teams as t')
                ->join('event_registrations as r', 'r.id', '=', 't.event_registration_id')
                ->whereIn('r.event_id', $teamEvents->pluck('id')->all())
                ->whereNotIn('r.status', ['dibatalkan', 'batal', 'kedaluwarsa', 'ditolak'])
                ->whereNotIn('t.status', ['dibatalkan', 'batal', 'kedaluwarsa', 'ditolak'])
                ->get(['t.id']);
            $teams = $rows->count();
            // Aturan baku: anggota = undangan diterima; tim lengkap = semua slot diterima (App\Support\TeamCompleteness).
            foreach (\App\Support\TeamCompleteness::stats($rows->pluck('id')->all()) as $st) {
                $members += $st['accepted'];
                $completeTeams += $st['complete'] ? 1 : 0;
            }
        }

        return ['mode' => $mode, 'teams' => $teams, 'members' => $members, 'complete_teams' => $completeTeams];
    }

    private function progress(Event $event): array
    {
        $db = \Illuminate\Support\Facades\DB::class;
        $base = "/panel/event/{$event->id}";
        $closed = ['dibatalkan', 'batal', 'kedaluwarsa', 'ditolak'];

        $step = fn (string $label, bool $done, string $href) => ['label' => $label, 'done' => $done, 'href' => $href];
        $make = function (array $steps): array {
            $next = collect($steps)->first(fn ($s) => ! $s['done']);

            return [
                'steps' => $steps,
                'done' => count(array_filter($steps, fn ($s) => $s['done'])),
                'total' => count($steps),
                'next' => $next ? ['label' => $next['label'], 'href' => $next['href']] : null,
            ];
        };

        $regSet = (bool) ($event->registration_start && $event->registration_end);
        $prepSet = (bool) ($event->preparation_start && $event->preparation_end);
        $agendas = $db::table('event_agendas')->where('event_id', $event->id);
        $rundown = $db::table('event_rundown_items')->where('event_id', $event->id);
        $rundownRemind = \Illuminate\Support\Facades\Schema::hasColumn('event_rundown_items', 'remind_minutes');
        $orders = $db::table('ticket_orders')->where('event_id', $event->id);
        $types = $db::table('ticket_types')->where('event_id', $event->id);
        $vs = $db::table('voting_settings')->where('event_id', $event->id)->first();
        $parts = $db::table('voting_participants')->where('event_id', $event->id)->where('active', 1);
        $activeParts = (clone $parts)->count();

        $out = [];

        $out['kalender'] = $make([
            $step('Atur periode pendaftaran', $regSet, "$base/kalender"),
            $step('Atur periode persiapan (opsional)', true, "$base/kalender"),
            $step('Susun rundown (minimal 1 sesi)', (clone $rundown)->exists() || (clone $agendas)->exists(), "$base/kalender?tab=rundown"),
            $step('Aktifkan pengingat pada sesi', ($rundownRemind && (clone $rundown)->whereNotNull('remind_minutes')->exists()) || (clone $agendas)->whereNotNull('remind_minutes')->exists(), "$base/kalender?tab=rundown"),
        ]);

        $out['tiket'] = $make([
            $step('Buat jenis tiket', (clone $types)->exists(), "$base/tiket"),
            $step('Buka penjualan tiket', (bool) $event->ticket_sales_open, "$base/tiket"),
            $step('Dapatkan tiket terjual', (clone $orders)->where('status', 'lunas')->exists(), "$base/tiket"),
        ]);

        $out['voting'] = $make([
            $step('Tambah minimal 2 peserta aktif', $activeParts >= 2, "$base/voting"),
            $step('Lengkapi foto semua peserta', $activeParts > 0 && (clone $parts)->whereNull('photo')->doesntExist(), "$base/voting"),
            $step('Atur periode voting', (function () use ($parts) {
                $catIds = (clone $parts)->where('active', true)->whereNotNull('category_id')->distinct()->pluck('category_id');
                return $catIds->isNotEmpty() && \Illuminate\Support\Facades\DB::table('voting_categories')->whereIn('id', $catIds)
                    ->where(fn ($q) => $q->whereNull('opens_at')->orWhereNull('closes_at'))->doesntExist();
            })(), "$base/voting"),
            $step('Buka voting', (bool) ($vs && $vs->enabled), "$base/voting"),
        ]);

        $reg = [$step('Atur periode pendaftaran', $regSet, "$base/kalender")];
        if ($event->registration_method === 'ticket') {
            $reg[] = $step('Dapatkan pendaftar pertama', (clone $orders)->whereNotIn('status', $closed)->exists(), "$base/registrasi");
            $reg[] = $step('Ada pembayaran terkonfirmasi', (clone $orders)->where('status', 'lunas')->exists(), "$base/registrasi");
        } else {
            $reg[] = $step('Dapatkan pendaftar pertama', $db::table('event_registrations')->where('event_id', $event->id)->exists(), "$base/registrasi");
        }
        $out['registrasi'] = $make($reg);

        $jc = $db::table('judging_criteria')->where('event_id', $event->id);
        $jj = $db::table('judges')->where('event_id', $event->id)->where('active', 1);
        $js = $db::table('judging_settings')->where('event_id', $event->id)->first();
        $out['penilaian'] = $make([
            $step('Atur kriteria tiap kategori (bobot 100%)', \App\Support\Judging::criteriaReady($event->id), "$base/penilaian"),
            $step('Tambah minimal 1 juri aktif', (clone $jj)->exists(), "$base/penilaian"),
            $step('Sahkan semua kategori', \App\Support\Judging::allApproved($event->id), "$base/penilaian"),
            $step('Dapatkan nilai pertama dari juri', $db::table('judging_scores')->where('event_id', $event->id)->exists(), "$base/penilaian"),
        ]);

        return $out;
    }

    /** Pengaturan tiket: jenis, harga, kuota, dan buka/tutup penjualan. */
    private function tiket(\Illuminate\Http\Request $request, Event $event): Response
    {
        $perms = (array) $request->attributes->get('panel_perms', []);
        abort_unless($request->attributes->get('is_owner') || in_array('events', $perms, true), 403);

        $db = \Illuminate\Support\Facades\DB::class;
        $types = \App\Models\TicketType::where('event_id', $event->id)->orderBy('id')->get()->map(function ($t) use ($db) {
            $sold = TicketSettingsController::sold($t->id);

            return [
                'id' => $t->id,
                'audience' => $t->audience ?? 'peserta',
                'name' => $t->name,
                'price' => (int) $t->price,
                'quota' => (int) $t->quota,
                'valid_from' => $t->valid_from->toDateString(),
                'valid_until' => $t->valid_until->toDateString(),
                'valid_days' => (int) $t->valid_days, 'valid_date' => (json_decode((string) ($t->valid_dates ?? ''), true) ?: [null])[0],
                'custom_sale' => (bool) $t->custom_sale,
                'require_holder_details' => (bool) $t->require_holder_details,
                'support_enabled' => (bool) $t->support_enabled,
                'support_options' => json_decode((string) $t->support_options, true) ?: [],
                'support_ranking' => (function () use ($t) {
                    $v = \Illuminate\Support\Facades\DB::table('ticket_orders')
                        ->where('ticket_type_id', $t->id)->where('status', 'lunas')->whereNotNull('support_choice')
                        ->groupBy('support_choice')
                        ->pluck(\Illuminate\Support\Facades\DB::raw('SUM(quantity)'), 'support_choice');

                    return collect(json_decode((string) $t->support_options, true) ?: [])
                        ->map(fn ($n) => ['name' => $n, 'votes' => (int) ($v[$n] ?? 0)])
                        ->sortByDesc('votes')->values()->all();
                })(),
                'max_per_order' => (int) $t->max_per_order,
                'sold' => $sold,
                'remaining' => max(0, (int) $t->quota - $sold),
                'revenue' => (int) $db::table('ticket_orders')->where('ticket_type_id', $t->id)->where('status', 'lunas')->sum('subtotal'),
                'locked' => $db::table('ticket_orders')->where('ticket_type_id', $t->id)->where('status', '!=', 'batal')->exists(),
            ];
        })->values();

        return $this->render('panel/events/tiket', $event, [
            'eventId' => $event->id,
            'salesOpen' => (bool) $event->ticket_sales_open,
            'audienceChoice' => $event->registration_method === 'ticket',
            'saleSchedule' => $event->registration_method === 'transfer_manual' ? [
                'start' => $event->ticket_sale_start ? substr((string) $event->ticket_sale_start, 0, 10) : null,
                'end' => $event->ticket_sale_end ? substr((string) $event->ticket_sale_end, 0, 10) : null,
                'state' => $event->ticketSalesState(),
            ] : null,
            'feePercent' => \App\Models\Setting::serviceFeePercent(),
            'types' => $types,
        ]);
    }

    /** Registrasi peserta untuk event yang pendaftarannya lewat pembelian tiket. */
    private function registrasi(Event $event): Response
    {
        $db = \Illuminate\Support\Facades\DB::class;
        $participantTypes = \App\Support\ParticipantTickets::typeIds([$event->id]);
        $typeName = $db::table('ticket_types')->where('event_id', $event->id)->whereIn('id', $participantTypes)->pluck('name', 'id');
        $orders = $db::table('ticket_orders')->where('event_id', $event->id)->whereIn('ticket_type_id', $participantTypes)
            ->orderByDesc('id')
            ->get(['id', 'code', 'buyer_name', 'buyer_email', 'ticket_type_id', 'quantity', 'status', 'holders', 'holder_details', 'support_choice']);
        $holders = $db::table('ticket_holders')->where('event_id', $event->id)
            ->get(['ticket_order_id', 'code', 'reg_code', 'participant_code', 'holder_name', 'checked_in_at'])->groupBy('ticket_order_id');

        $closed = ['dibatalkan', 'batal', 'kedaluwarsa', 'ditolak'];
        $rows = [];
        $sum = ['orders' => $orders->count(), 'sold' => 0, 'pending' => 0, 'checked_in' => 0];

        foreach ($orders as $o) {
            $type = $typeName[$o->ticket_type_id] ?? '-';
            $list = $holders[$o->id] ?? collect();
            $names = $list->isNotEmpty() ? [] : (json_decode((string) $o->holders, true) ?: []);

            if ($o->status === 'lunas') {
                $sum['sold'] += (int) $o->quantity;
            } elseif (! in_array($o->status, $closed, true)) {
                $sum['pending'] += (int) $o->quantity;
            }

            $base = ['order' => $o->code, 'type' => $type, 'buyer' => $o->buyer_name, 'email' => $o->buyer_email, 'status' => $o->status];
            $det = json_decode((string) $o->holder_details, true) ?: [];
            $contact = fn ($d) => $d ? trim(($d['email'] ?? '').' · '.($d['phone'] ?? ''), ' ·') : null;
            foreach ($list->values() as $i => $h) {
                $in = $h->checked_in_at !== null;
                $sum['checked_in'] += $in ? 1 : 0;
                $rows[] = $base + ['name' => $h->holder_name, 'code' => $h->code, 'reg_id' => ($h->participant_code ?? $h->reg_code), 'checked_in' => $in, 'contact' => $contact($det[$i] ?? null), 'support' => $o->support_choice];
            }
            foreach ($names as $j => $n) {
                $rows[] = $base + ['name' => (string) $n, 'code' => null, 'reg_id' => null, 'checked_in' => false, 'contact' => $contact($det[$j] ?? null), 'support' => $o->support_choice];
            }
        }

        \App\Support\EventLedger::sync([$event->id]);
        $finTiket = \App\Support\EventFinance::forSource([$event->id], 'tiket', ticketTypeIds: \App\Support\ParticipantTickets::typeIds([$event->id]));
        $sum['revenue'] = (int) $finTiket['entitlement'];
        $sum['revenue_note'] = $finTiket['sales'] === 0 ? 'Belum ada penjualan tiket peserta' : ($finTiket['share_percent'] > 0 ? $finTiket['note'] : 'Diterima penuh, tanpa bagi hasil');

        $responses = $db::table('ticket_holders as h')
            ->join('ticket_orders as o', 'o.id', '=', 'h.ticket_order_id')
            ->where('h.event_id', $event->id)->where('o.status', 'lunas')
            ->whereIn('h.ticket_type_id', $participantTypes)
            ->orderBy('h.id')
            ->get(['h.id', 'h.holder_name', 'h.participant_code', 'h.reg_code', 'h.answers', 'o.buyer_name', 'o.buyer_email'])
            ->map(fn ($h) => [
                'key' => (string) $h->id,
                'name' => $h->holder_name ?: $h->buyer_name,
                'email' => (string) $h->buyer_email,
                'code' => $h->participant_code ?: $h->reg_code,
                'answers' => (object) (array) \App\Support\RegistrationForm::publicAnswers($h->answers),
            ])->values();
        $sentRaw = $db::table('events')->where('id', $event->id)->value('form_sent_at');

        return $this->render('panel/events/registrasi', $event, [
            'eventId' => $event->id,
            'summary' => $sum,
            'types' => $typeName->values(),
            'rows' => $rows,
            'fields' => \App\Support\FormFields::all($event),
            'formSentAt' => $sentRaw ? \Illuminate\Support\Carbon::parse($sentRaw)->setTimezone(config('app.agenda_timezone', 'Asia/Jakarta'))->format('d M Y H:i') : null,
            'responses' => $responses,
        ]);
    }

    /** Registrasi untuk event non-tiket: pendaftar, verifikasi panitia, dan form buatan panitia. */
    private function checkin(Event $event): Response
    {
        $db = \Illuminate\Support\Facades\DB::class;
        $typeName = $db::table('ticket_types')->where('event_id', $event->id)->pluck('name', 'id');
        $tz = config('app.agenda_timezone', 'Asia/Jakarta');

        [$audience, $regUsers] = $this->checkinKinds([$event->id]);

        $rows = $db::table('ticket_holders as h')
            ->join('ticket_orders as o', 'o.id', '=', 'h.ticket_order_id')
            ->where('h.event_id', $event->id)
            ->where('o.status', 'lunas')
            ->orderBy('h.reg_code')->orderBy('h.id')
            ->get(['h.id as holder_pk', 'h.code', 'h.reg_code', 'h.participant_code', 'h.holder_name', 'h.checked_in_at', 'h.ticket_type_id', 'o.buyer_name', ...$this->checkinOrderUser()])
            ->map(fn ($r) => [
                'code' => $r->code,
                'reg_id' => ($r->participant_code ?? $r->reg_code),
                'name' => $r->holder_name,
                'type' => $typeName[$r->ticket_type_id] ?? null,
                'kind' => (($audience[$r->ticket_type_id] ?? 'peserta') === 'umum') ? 'pengunjung' : 'peserta',
                'today' => \App\Support\DailyUse::doneToday('ticket', (int) $r->holder_pk, $r->checked_in_at),
                'also' => (($audience[$r->ticket_type_id] ?? 'peserta') === 'umum') && in_array(mb_strtolower(trim((string) $r->holder_name)), $regUsers, true),
                'buyer' => $r->buyer_name,
                'at' => $r->checked_in_at
                    ? \Illuminate\Support\Carbon::parse($r->checked_in_at)->setTimezone($tz)->format('d M Y H:i')
                    : null,
            ])->concat($this->checkinRegistrants([$event->id]))->values();

        return $this->render('panel/events/checkin', $event, [
            'eventId' => $event->id,
            'rows' => $rows,
        ]);
    }

    /** patch-263: Tiket induk memakai halaman yang sama dengan sub-event, datanya dari semua sub-event. */
    private function tiketInduk(\Illuminate\Http\Request $request, Event $event): Response
    {
        $perms = (array) $request->attributes->get('panel_perms', []);
        abort_unless($request->attributes->get('is_owner') || in_array('events', $perms, true), 403);

        $db = \Illuminate\Support\Facades\DB::class;
        $children = $event->children()->get()->where('registration_method', 'ticket')->values();
        $ids = $children->pluck('id')->all();
        $titles = $children->pluck('title', 'id');

        $types = \App\Models\TicketType::whereIn('event_id', $ids)->orderBy('event_id')->orderBy('id')->get()->map(function ($t) use ($db, $titles) {
            $sold = TicketSettingsController::sold($t->id);

            return [
                'id' => $t->id,
                'sub_id' => $t->event_id,
                'audience' => $t->audience ?? 'peserta',
                'sub' => $titles[$t->event_id] ?? '-',
                'name' => $t->name,
                'price' => (int) $t->price,
                'quota' => (int) $t->quota,
                'valid_from' => $t->valid_from->toDateString(),
                'valid_until' => $t->valid_until->toDateString(),
                'valid_days' => (int) $t->valid_days, 'valid_date' => (json_decode((string) ($t->valid_dates ?? ''), true) ?: [null])[0],
                'custom_sale' => (bool) $t->custom_sale,
                'require_holder_details' => (bool) $t->require_holder_details,
                'support_enabled' => (bool) $t->support_enabled,
                'support_options' => json_decode((string) $t->support_options, true) ?: [],
                'support_ranking' => (function () use ($t) {
                    $v = \Illuminate\Support\Facades\DB::table('ticket_orders')
                        ->where('ticket_type_id', $t->id)->where('status', 'lunas')->whereNotNull('support_choice')
                        ->groupBy('support_choice')
                        ->pluck(\Illuminate\Support\Facades\DB::raw('SUM(quantity)'), 'support_choice');

                    return collect(json_decode((string) $t->support_options, true) ?: [])
                        ->map(fn ($n) => ['name' => $n, 'votes' => (int) ($v[$n] ?? 0)])
                        ->sortByDesc('votes')->values()->all();
                })(),
                'max_per_order' => (int) $t->max_per_order,
                'sold' => $sold,
                'remaining' => max(0, (int) $t->quota - $sold),
                'revenue' => (int) $db::table('ticket_orders')->where('ticket_type_id', $t->id)->where('status', 'lunas')->sum('subtotal'),
                'locked' => $db::table('ticket_orders')->where('ticket_type_id', $t->id)->where('status', '!=', 'batal')->exists(),
            ];
        })->values();

        return $this->render('panel/events/tiket', $event, [
            'eventId' => $event->id,
            'isParent' => true,
            'salesOpen' => $children->isNotEmpty() && $children->every(fn ($c) => (bool) $c->ticket_sales_open),
            'saleSchedule' => (function () use ($children) {
                $kids = $children->filter(fn ($c) => $c->registration_method === 'transfer_manual');
                if ($kids->isEmpty()) {
                    return null;
                }
                $d = fn ($v) => $v ? substr((string) $v, 0, 10) : null;
                $states = $kids->map(fn ($c) => $c->ticketSalesState());

                return [
                    'start' => $d($kids->pluck('ticket_sale_start')->filter()->min()),
                    'end' => $d($kids->pluck('ticket_sale_end')->filter()->max()),
                    'state' => $states->contains('buka') ? 'buka' : ($states->contains('belum_dibuka') ? 'belum_dibuka' : 'ditutup'),
                ];
            })(),
            'feePercent' => \App\Models\Setting::serviceFeePercent(),
            'types' => $types,
            'subs' => $children->map(fn ($c) => [
                'id' => $c->id,
                'title' => $c->title,
                'open' => (bool) $c->ticket_sales_open,
            ])->values(),
        ]);
    }

    private function laporan(\Illuminate\Http\Request $request, Event $event): Response
    {
        $days = (int) $request->query('periode', 0);
        $days = in_array($days, \App\Support\EventReport::PERIODS, true) ? $days : null;

        return $this->render('panel/events/laporan', $event, (new \App\Support\EventReport($event, $days))->toArray());
    }

    /** Registrasi event utama: gabungan semua sub-event, tiap sub-event mengikuti metodenya (tiket atau formulir transfer manual). */
    private function registrasiInduk(Event $event): Response
    {
        $db = \Illuminate\Support\Facades\DB::class;
        $tz = config('app.agenda_timezone', 'Asia/Jakarta');
        $children = $event->children()->get();
        $ids = $children->pluck('id')->all();
        $titles = $children->pluck('title', 'id');
        // ATURAN BAKU: Registrasi = peserta lomba saja (form transfer manual + tiket peserta sub-event).
        // Pengunjung (audience 'umum') hanya di menu Tiket dan Check-in.
        $pesertaTypes = $db::table('ticket_types')->whereIn('event_id', $ids)
            ->where(fn ($q) => $q->whereNull('audience')->orWhere('audience', 'peserta')->orWhere('name', 'like', 'Pendaftaran%'))
            ->pluck('id')->all();
        $typeName = $db::table('ticket_types')->whereIn('event_id', $ids)->pluck('name', 'id');
        $cats = $db::table('event_participant_categories')->whereIn('event_id', $ids)->pluck('name', 'id');
        $norm = function ($s) {
            $s = (string) $s;
            if (in_array($s, ['lunas', 'terdaftar'], true)) {
                return 'terdaftar';
            }
            if ($s === 'ditolak') {
                return 'ditolak';
            }
            if (in_array($s, ['dibatalkan', 'batal', 'kedaluwarsa'], true)) {
                return 'batal';
            }

            return 'menunggu';
        };
        $fmt = fn ($d) => $d ? \Illuminate\Support\Carbon::parse($d)->setTimezone($tz)->format('d M Y H:i') : '';
        $contact = fn ($d) => $d ? trim(($d['email'] ?? '').' · '.($d['phone'] ?? ''), ' ·') : null;
        $rows = [];
        $sum = [];
        foreach ($children as $c) {
            $sum[$c->id] = ['orders' => 0, 'sold' => 0, 'pending' => 0];
        }

        // Sub-event bertiket: pemegang tiket (hanya dilihat).
        $orders = $db::table('ticket_orders')->whereIn('event_id', $ids)->whereIn('ticket_type_id', $pesertaTypes)->orderByDesc('id')
            ->get(['id', 'event_id', 'code', 'ticket_type_id', 'buyer_name', 'buyer_email', 'status', 'quantity', 'subtotal', 'holders', 'holder_details', 'support_choice', 'created_at']);
        $holders = $db::table('ticket_holders')->whereIn('event_id', $ids)->whereIn('ticket_type_id', $pesertaTypes)
            ->get(['ticket_order_id', 'code', 'reg_code', 'participant_code', 'holder_name'])->groupBy('ticket_order_id');
        foreach ($orders as $o) {
            $st = $norm($o->status);
            $sum[$o->event_id]['orders']++;
            if ($st === 'terdaftar') {
                $sum[$o->event_id]['sold'] += (int) $o->quantity;
            } elseif ($st === 'menunggu') {
                $sum[$o->event_id]['pending'] += (int) $o->quantity;
            }
            $list = ($holders[$o->id] ?? collect())->values();
            $det = json_decode((string) $o->holder_details, true) ?: [];
            $base = [
                'kind' => 'tiket',
                'id' => null,
                'sub_id' => $o->event_id,
                'sub' => $titles[$o->event_id] ?? '-',
                'order' => $o->code,
                'buyer' => $o->buyer_name,
                'type' => $typeName[$o->ticket_type_id] ?? '-',
                'support' => $o->support_choice,
                'email' => (string) $o->buyer_email,
                'phone' => null,
                'school' => null,
                'category' => $typeName[$o->ticket_type_id] ?? null,
                'status' => $st,
                'amount' => (int) $o->quantity > 0 ? intdiv((int) $o->subtotal, (int) $o->quantity) : (int) $o->subtotal,
                'proof' => false,
                'note' => null,
                'at' => $fmt($o->created_at),
                'followup_done' => false,
                'teams' => [],
                'answers' => (object) [],
            ];
            foreach ($list as $i => $h) {
                $rows[] = $base + ['reg_id' => ($h->participant_code ?? $h->reg_code), 'name' => $h->holder_name ?: '-', 'code' => $h->code, 'contact' => $contact($det[$i] ?? null)];
            }
            if ($list->isEmpty()) {
                foreach ((json_decode((string) $o->holders, true) ?: []) as $j => $n) {
                    $rows[] = $base + ['reg_id' => null, 'name' => (string) $n, 'code' => null, 'contact' => $contact($det[$j] ?? null)];
                }
            }
        }

        // Sub-event transfer manual: pendaftar formulir lengkap dengan aksi verifikasi.
        $regs = $db::table('event_registrations')->whereIn('event_id', $ids)->orderByDesc('id')->get();
        $users = $db::table('users')->whereIn('id', $regs->pluck('user_id')->filter()->all())->get(['id', 'name', 'email'])->keyBy('id');
        $teams = $db::table('registration_teams')->whereIn('event_registration_id', $regs->pluck('id')->all())->orderBy('id')->get()->groupBy('event_registration_id');
        $units = [];
        foreach ($regs as $r0) {
            $tl = $teams->get($r0->id, collect());
            if ($tl->isEmpty()) {
                $units[] = [$r0, null, 1];
                continue;
            }
            foreach ($tl as $t0) {
                $units[] = [$r0, $t0, $tl->count()];
            }
        }
        foreach ($units as [$r, $tm, $nt]) {
            $u = $users->get($r->user_id);
            $rows[] = [
                'kind' => 'form',
                'id' => $r->id,
                'team_id' => $tm->id ?? null,
                'sub_id' => $r->event_id,
                'sub' => $titles[$r->event_id] ?? '-',
                'order' => null,
                'buyer' => null,
                'type' => null,
                'code' => null,
                'contact' => null,
                'support' => null,
                'reg_id' => ($r->participant_code ?? $r->reg_code),
                'name' => $r->contact_name ?: ($u->name ?? '-'),
                'email' => $r->contact_email ?: ($u->email ?? ''),
                'phone' => $r->contact_phone,
                'school' => $r->school,
                'category' => $cats->get($r->participant_category_id),
                'status' => $tm ? (string) (($tm->status ?? null) ?: $r->status) : (string) $r->status,
                'amount' => $tm ? (int) round($r->total_fee / max(1, $nt)) : (int) $r->total_fee,
                'proof' => (bool) $r->payment_proof,
                'note' => $tm ? (($tm->review_note ?? null) ?: $r->review_note) : $r->review_note,
                'at' => $fmt($r->created_at),
                'followup_done' => $r->completed_at !== null,
                'is_team' => ($children->firstWhere('id', $r->event_id)?->competition_type ?? null) === 'team',
                'user_id' => $r->user_id ?? null,
                'verified' => ($r->verified_at ?? null) !== null,
                'teams' => collect($tm ? [$tm] : [])->map(fn ($t) => ['name' => $t->name, 'category' => $cats->get($t->participant_category_id), 'pid' => $t->participant_code ?? null])->values(),
                'answers' => (object) array_merge(
                    (array) \App\Support\RegistrationForm::publicAnswers($r->answers),
                    (array) \App\Support\RegistrationForm::publicAnswers($r->followup_answers)
                ),
            ];
        }

        // Kelengkapan tim: anggota yang sudah menerima undangan (App\Support\TeamCompleteness).
        $tc = \App\Support\TeamCompleteness::stats(collect($rows)->pluck('team_id')->filter()->all());
        foreach ($rows as $k => $row) {
            $st = isset($row['team_id']) ? ($tc[(int) $row['team_id']] ?? null) : null;
            $rows[$k]['members_ok'] = $st['accepted'] ?? null;
            $rows[$k]['members_size'] = $st['size'] ?? null;
        }

        usort($rows, fn ($a, $b) => strcmp((string) ($a['reg_id'] ?? '~'), (string) ($b['reg_id'] ?? '~')));
        $count = collect($rows)->filter(fn ($r) => ! in_array($r['status'], ['ditolak', 'batal'], true))->countBy(fn ($r) => $r['sub_id']);

        return $this->render('panel/events/registrasi-induk', $event, [
            'form' => [
                'fields' => \App\Support\FormFields::all($event),
                'sentAt' => ($sa = $db::table('events')->where('id', $event->id)->value('form_sent_at')) ? \Illuminate\Support\Carbon::parse($sa)->setTimezone(config('app.agenda_timezone', 'Asia/Jakarta'))->format('d M Y H:i') : null,
                'message' => (string) $db::table('events')->where('id', $event->id)->value('registration_message'),
            ],
            'subs' => $children->map(function ($c) use ($db, $count, $sum) {
                $ticket = $c->registration_method === 'ticket';

                return [
                    'id' => $c->id,
                    'title' => $c->title,
                    'ticket' => $ticket,
                    'fee' => (int) $c->registration_fee,
                    'published' => $c->status === Event::PUBLISHED,
                    'isTeam' => $c->competition_type === 'team',
                    'quota' => $c->participant_quota ? (int) $c->participant_quota : null,
                    'fields' => $ticket ? [] : \App\Support\FormFields::all($c),
                    'formChoice' => $c->registration_form_choice,
                    'message' => $ticket ? '' : (string) $db::table('events')->where('id', $c->id)->value('registration_message'),
                    'count' => (int) ($count[$c->id] ?? 0),
                    'summary' => $sum[$c->id],
                    'net' => (int) \App\Support\EventFinance::forSource([$c->id], 'transfer')['entitlement']
                        + (int) \App\Support\EventFinance::forSource([$c->id], 'tiket', ticketTypeIds: \App\Support\ParticipantTickets::typeIds([$c->id]))['entitlement'],
                ];
            })->values(),
            'rows' => $rows,
            'teams' => (function () use ($children) {
                $DB = \Illuminate\Support\Facades\DB::class;
                $kids = $children->filter(fn ($c) => $c->competition_type === 'team' && $c->registration_method !== 'ticket');
                $ids = $kids->pluck('id')->all();
                if (! $ids) {
                    return [];
                }
                $titles = $kids->pluck('title', 'id');
                $cats = $DB::table('event_participant_categories')->whereIn('event_id', $ids)->pluck('name', 'id');
                $teams = $DB::table('registration_teams as t')
                    ->join('event_registrations as r', 'r.id', '=', 't.event_registration_id')
                    ->whereIn('r.event_id', $ids)->where('t.status', 'terdaftar')
                    ->orderBy('r.event_id')->orderBy('t.id')
                    ->get(['t.id', 't.name', 't.status', 't.participant_code', 't.participant_category_id', 'r.event_id', 'r.school', 'r.user_id', 'r.contact_name', 'r.contact_email', 'r.contact_phone']);
                $tids = $teams->pluck('id')->all();
                $stats = \App\Support\TeamCompleteness::stats($tids);
                $mem = $DB::table('team_invitations as i')
                    ->leftJoin('users as u', 'u.id', '=', 'i.user_id')
                    ->whereIn('i.registration_team_id', $tids)->where('i.status', 'diterima')
                    ->orderBy('i.slot')
                    ->get(['i.registration_team_id as tid', 'i.slot', 'i.email', 'i.user_id', 'u.name as uname', 'u.phone as uphone'])
                    ->groupBy('tid');

                return $teams->map(function ($t) use ($titles, $cats, $stats, $mem) {
                    // Khusus peserta: hanya anggota yang undangannya sudah diterima, tanpa akun pendaftar.
                    $members = [];
                    foreach ($mem->get($t->id, collect()) as $m) {
                        $members[] = [
                            'no' => count($members) + 1,
                            'name' => $m->uname ?: $m->email,
                            'email' => (string) $m->email,
                            'phone' => $m->uphone,
                            'role' => 'Peserta',
                        ];
                    }
                    $st = $stats[$t->id] ?? ['accepted' => count($members), 'size' => count($members)];

                    return [
                        'id' => (int) $t->id,
                        'name' => $t->name,
                        'code' => $t->participant_code,
                        'sub' => $titles[$t->event_id] ?? null,
                        'category' => $cats[$t->participant_category_id] ?? null,
                        'school' => $t->school,
                        'accepted' => (int) $st['accepted'],
                        'size' => (int) $st['size'],
                        'members' => $members,
                    ];
                })->values()->all();
            })(),
            // Daftar per peserta: lomba tim = tiap anggota yang sudah menerima undangan, perorangan = tiap pendaftar.
            'participants' => (function () use ($event, $children) {
                $DB = \Illuminate\Support\Facades\DB::class;
                $kids = $children->filter(fn ($c) => $c->registration_method !== 'ticket');
                $titles = $kids->pluck('title', 'id');
                $teamIds = $kids->where('competition_type', 'team')->pluck('id')->all();
                $soloIds = $kids->where('competition_type', '!=', 'team')->pluck('id')->all();
                $out = [];

                $solo = $DB::table('event_registrations as r')->leftJoin('users as u', 'u.id', '=', 'r.user_id')
                    ->whereIn('r.event_id', $soloIds)->where('r.status', 'terdaftar')->orderBy('r.id')
                    ->get(['r.id', 'r.event_id', 'r.contact_name', 'r.contact_email', 'r.school', 'r.followup_answers', 'u.name as uname', 'u.email as uemail']);
                foreach ($solo as $r) {
                    $out[] = [
                        'key' => 'r'.$r->id,
                        'name' => $r->contact_name ?: ($r->uname ?? '-'),
                        'email' => $r->contact_email ?: ($r->uemail ?? ''),
                        'sub' => $titles[$r->event_id] ?? null,
                        'team' => null,
                        'school' => $r->school,
                        'answers' => (object) \App\Support\RegistrationForm::publicAnswers($r->followup_answers),
                    ];
                }

                $mem = $DB::table('team_invitations as i')
                    ->join('registration_teams as t', 't.id', '=', 'i.registration_team_id')
                    ->join('event_registrations as r', 'r.id', '=', 't.event_registration_id')
                    ->leftJoin('users as u', 'u.id', '=', 'i.user_id')
                    ->whereIn('i.event_id', $teamIds)->where('i.status', 'diterima')->where('t.status', 'terdaftar')
                    ->orderBy('t.id')->orderBy('i.slot')
                    ->get(['i.id', 'i.event_id', 'i.email', 'i.answers', 't.name as team', 'r.school', 'u.name as uname']);
                foreach ($mem as $m) {
                    $out[] = [
                        'key' => 'i'.$m->id,
                        'name' => $m->uname ?: $m->email,
                        'email' => $m->email,
                        'sub' => $titles[$m->event_id] ?? null,
                        'team' => $m->team,
                        'school' => $m->school,
                        'answers' => (object) \App\Support\RegistrationForm::publicAnswers($m->answers),
                    ];
                }

                return $out;
            })(),
        ]);
    }

    private function checkinInduk(Event $event): Response
    {
        $db = \Illuminate\Support\Facades\DB::class;
        $children = $event->children()->get();
        $ids = $children->pluck('id')->all();
        $titles = $children->pluck('title', 'id');
        // Tiket pengunjung boleh dijual di event induk, jadi id induk ikut dibaca.
        $allIds = array_merge([$event->id], $ids);
        $typeName = $db::table('ticket_types')->whereIn('event_id', $allIds)->pluck('name', 'id');
        $tz = config('app.agenda_timezone', 'Asia/Jakarta');

        [$audience, $regUsers] = $this->checkinKinds($allIds);

        $rows = $db::table('ticket_holders as h')
            ->join('ticket_orders as o', 'o.id', '=', 'h.ticket_order_id')
            ->whereIn('h.event_id', $allIds)
            ->where('o.status', 'lunas')
            ->orderBy('h.reg_code')->orderBy('h.id')
            ->get(['h.id as holder_pk', 'h.event_id', 'h.code', 'h.reg_code', 'h.participant_code', 'h.holder_name', 'h.checked_in_at', 'h.ticket_type_id', 'o.buyer_name', ...$this->checkinOrderUser()])
            ->map(fn ($r) => [
                'code' => $r->code,
                'reg_id' => ($r->participant_code ?? $r->reg_code),
                'name' => $r->holder_name,
                'type' => $typeName[$r->ticket_type_id] ?? null,
                'kind' => (($audience[$r->ticket_type_id] ?? 'peserta') === 'umum') ? 'pengunjung' : 'peserta',
                'today' => \App\Support\DailyUse::doneToday('ticket', (int) $r->holder_pk, $r->checked_in_at),
                'also' => (($audience[$r->ticket_type_id] ?? 'peserta') === 'umum') && in_array(mb_strtolower(trim((string) $r->holder_name)), $regUsers, true),
                'buyer' => $r->buyer_name,
                'sub' => $titles[$r->event_id] ?? null,
                'at' => $r->checked_in_at
                    ? \Illuminate\Support\Carbon::parse($r->checked_in_at)->setTimezone($tz)->format('d M Y H:i')
                    : null,
            ])->concat($this->checkinRegistrants($ids, $titles))->values();

        return $this->render('panel/events/checkin', $event, [
            'eventId' => $event->id,
            'rows' => $rows,
            'subs' => $children->pluck('title')->values(),
        ]);
    }

    /** Jenis tiket (umum = pengunjung) dan id akun yang juga terdaftar sebagai peserta transfer. */
    private function checkinKinds(array $ids): array
    {
        $db = \Illuminate\Support\Facades\DB::class;
        $audience = $db::table('ticket_types')->whereIn('event_id', $ids)->pluck('audience', 'id')->all();
        $regUsers = $db::table('event_registrations as r')->leftJoin('users as u', 'u.id', '=', 'r.user_id')
            ->whereIn('r.event_id', $ids)->whereIn('r.status', ['terdaftar', 'disetujui', 'lunas'])
            ->get(['r.contact_name', 'u.name as user_name'])
            ->flatMap(fn ($x) => [mb_strtolower(trim((string) $x->contact_name)), mb_strtolower(trim((string) $x->user_name))])
            ->filter()->unique()->values()->all();

        return [$audience, $regUsers];
    }

    /** Kolom id akun pemesan, hanya kalau kolomnya ada. */
    private function checkinOrderUser(): array
    {
        return \Illuminate\Support\Facades\Schema::hasColumn('ticket_orders', 'user_id') ? ['o.user_id'] : [];
    }

    /** Peserta lewat pendaftaran transfer (event_registrations) untuk daftar Check-in. Pendaftar tim tampil satu baris per tim. */
    private function checkinRegistrants(array $ids, $titles = null): \Illuminate\Support\Collection
    {
        $db = \Illuminate\Support\Facades\DB::class;
        $tz = config('app.agenda_timezone', 'Asia/Jakarta');
        $cats = $db::table('event_participant_categories')->whereIn('event_id', $ids)->pluck('name', 'id');
        $fmt = fn ($v) => $v ? \Illuminate\Support\Carbon::parse($v)->setTimezone($tz)->format('d M Y H:i') : null;

        $regs = $db::table('event_registrations as r')
            ->leftJoin('users as u', 'u.id', '=', 'r.user_id')
            ->whereIn('r.event_id', $ids)
            ->whereIn('r.status', ['terdaftar', 'disetujui', 'lunas'])
            ->orderBy('r.participant_code')->orderBy('r.id')
            ->get(['r.id', 'r.event_id', 'r.reg_code', 'r.participant_code', 'r.contact_name', 'r.checked_in_at', 'r.participant_category_id', 'r.school', 'u.name as user_name']);

        $teamMap = collect();
        if ($regs->isNotEmpty() && \App\Support\TeamCodes::ready()) {
            \App\Support\TeamCodes::ensure($regs->pluck('id')->all());
            \App\Support\TeamMemberCodes::ensure($regs->pluck('id')->all());
            $teamMap = $db::table('registration_teams')->whereIn('event_registration_id', $regs->pluck('id')->all())->whereIn('status', ['terdaftar', 'disetujui', 'lunas'])->orderBy('id')->get()->groupBy('event_registration_id');
        }

        // Lomba tim: yang di-check-in adalah anggota (undangan diterima), bukan tim atau pendaftar.
        $memMap = collect();
        $allTeamIds = $teamMap->flatten(1)->pluck('id')->all();
        if ($allTeamIds && \Illuminate\Support\Facades\Schema::hasColumn('team_invitations', 'participant_code')) {
            $memMap = $db::table('team_invitations as i')
                ->leftJoin('users as u', 'u.id', '=', 'i.user_id')
                ->whereIn('i.registration_team_id', $allTeamIds)->where('i.status', 'diterima')
                ->orderBy('i.registration_team_id')->orderBy('i.slot')
                ->get(['i.id', 'i.registration_team_id as tid', 'i.email', 'i.participant_code', 'i.checked_in_at', 'u.name as uname'])
                ->groupBy('tid');
        }

        $out = collect();
        foreach ($regs as $r) {
            $sub = $titles ? ($titles[$r->event_id] ?? null) : null;
            $teams = $teamMap->get($r->id);
            if ($teams && $teams->isNotEmpty()) {
                foreach ($teams as $t) {
                    foreach ($memMap->get($t->id, collect()) as $m) {
                        $out->push([
                            'code' => (string) $m->participant_code,
                            'reg_id' => $m->participant_code,
                            'name' => $m->uname ?: $m->email,
                            'type' => $cats[$t->participant_category_id] ?? ($cats[$r->participant_category_id] ?? null),
                            'kind' => 'peserta',
                            'also' => false,
                            'buyer' => 'Tim '.$t->name.($r->school ? ' · '.$r->school : ''),
                            'sub' => $sub,
                            'today' => \App\Support\DailyUse::doneToday('member', (int) $m->id, $m->checked_in_at),
                            'at' => $fmt($m->checked_in_at),
                        ]);
                    }
                }
                continue;
            }
            $out->push([
                'code' => $r->reg_code ?: (string) $r->participant_code,
                'reg_id' => $r->participant_code ?: $r->reg_code,
                'name' => $r->contact_name ?: ($r->user_name ?? '-'),
                'type' => $cats[$r->participant_category_id] ?? null,
                'kind' => 'peserta',
                'also' => false,
                'buyer' => $r->school,
                'sub' => $sub,
                'today' => \App\Support\DailyUse::doneToday('registration', (int) $r->id, $r->checked_in_at),
                'at' => $fmt($r->checked_in_at),
            ]);
        }

        return $out->values();
    }

    private function registrasiForm(Event $event): Response
    {
        $db = \Illuminate\Support\Facades\DB::class;
        $tz = config('app.agenda_timezone', 'Asia/Jakarta');
        $isTeam = $event->competition_type === 'team';
        $cats = $db::table('event_participant_categories')->where('event_id', $event->id)->pluck('name', 'id');
        $regs = $db::table('event_registrations')->where('event_id', $event->id)->orderByDesc('id')->get();
        $users = $db::table('users')->whereIn('id', $regs->pluck('user_id'))->get(['id', 'name', 'email'])->keyBy('id');
        $teams = $db::table('registration_teams')->whereIn('event_registration_id', $regs->pluck('id'))->orderBy('id')->get()->groupBy('event_registration_id');

        $closed = ['ditolak', 'dibatalkan', 'batal', 'kedaluwarsa'];
        $open = $regs->filter(fn ($r) => ! in_array($r->status, $closed, true));
        $used = $isTeam ? $open->sum(fn ($r) => $teams->get($r->id, collect())->count()) : $open->count();

        $rows = $regs->map(function ($r) use ($users, $teams, $cats, $tz) {
            $u = $users->get($r->user_id);

            return [
                'id' => $r->id,
                'reg_code' => $r->reg_code,
                'participant_code' => $r->participant_code,
                'name' => $r->contact_name ?: ($u->name ?? '-'),
                'email' => $r->contact_email ?: ($u->email ?? ''),
                'phone' => $r->contact_phone,
                'school' => $r->school,
                'category' => $cats->get($r->participant_category_id),
                'status' => $r->status,
                'amount' => (int) $r->total_fee,
                'proof' => (bool) $r->payment_proof,
                'note' => $r->review_note,
                'at' => \Illuminate\Support\Carbon::parse($r->created_at)->setTimezone($tz)->format('d M Y H:i'),
                'teams' => $teams->get($r->id, collect())->map(fn ($t) => ['name' => $t->name, 'category' => $cats->get($t->participant_category_id), 'pid' => $t->participant_code ?? null])->values(),
                'answers' => (object) array_merge((array) \App\Support\RegistrationForm::publicAnswers($r->answers), (array) \App\Support\RegistrationForm::publicAnswers($r->followup_answers)),
                'followup_done' => $r->completed_at !== null,
            ];
        })->values();

        $ticketTypes = $db::table('ticket_types')->where('event_id', $event->id)->pluck('name', 'id');
        $ticketRows = $db::table('ticket_holders as h')
            ->join('ticket_orders as o', 'o.id', '=', 'h.ticket_order_id')
            ->where('h.event_id', $event->id)->where('o.status', 'lunas')
            ->whereIn('h.ticket_type_id', \App\Support\ParticipantTickets::typeIds([$event->id]))
            ->orderByDesc('h.id')
            ->get(['h.id', 'h.code', 'h.reg_code', 'h.participant_code', 'h.holder_name', 'h.created_at', 'h.ticket_type_id', 'o.buyer_name', 'o.buyer_email', 'o.buyer_phone', 'o.quantity', 'o.subtotal'])
            ->map(fn ($h) => [
                'id' => -(int) $h->id,
                'source' => 'tiket',
                'reg_code' => $h->reg_code,
                'participant_code' => $h->participant_code ?: ($h->reg_code ?: $h->code),
                'name' => $h->holder_name ?: $h->buyer_name,
                'email' => (string) $h->buyer_email,
                'phone' => $h->buyer_phone,
                'school' => null,
                'category' => $ticketTypes[$h->ticket_type_id] ?? 'Tiket',
                'status' => 'tiket',
                'amount' => (int) $h->quantity > 0 ? intdiv((int) $h->subtotal, (int) $h->quantity) : (int) $h->subtotal,
                'proof' => false,
                'note' => null,
                'at' => \Illuminate\Support\Carbon::parse($h->created_at)->setTimezone($tz)->format('d M Y H:i'),
                'teams' => [],
                'answers' => (object) [],
                'followup_done' => false,
            ]);
        $rows = $rows->concat($ticketRows)->values();

        return $this->render('panel/events/registrasi-form', $event, [
            'netIncome' => [
                'transfer' => (int) \App\Support\EventFinance::forSource([$event->id], 'transfer')['entitlement'],
                'tiket' => (int) \App\Support\EventFinance::forSource([$event->id], 'tiket', ticketTypeIds: \App\Support\ParticipantTickets::typeIds([$event->id]))['entitlement'],
            ],
            'eventId' => $event->id,
            'fields' => \App\Support\FormFields::all($event),
            'message' => (string) $db::table('events')->where('id', $event->id)->value('registration_message'),
            'quota' => $event->participant_quota ? (int) $event->participant_quota : null,
            'used' => $used,
            'fee' => (int) $event->registration_fee,
            'isTeam' => $isTeam,
            'rows' => $rows,
            'link' => url('/events/'.$event->id.'/daftar'),
            'published' => $event->status === Event::PUBLISHED,
            'formSentAt' => ($sa = $db::table('events')->where('id', $event->id)->value('form_sent_at')) ? \Illuminate\Support\Carbon::parse($sa)->setTimezone(config('app.agenda_timezone', 'Asia/Jakarta'))->format('d M Y H:i') : null,
        ]);
    }

    /** Halaman menu yang belum dibuat; diganti satu per satu. */
    public function menu(\Illuminate\Http\Request $request, Event $event, string $menu): Response|\Illuminate\Http\RedirectResponse
    {
        $label = config('features.menus')[$menu] ?? null;
        abort_if($label === null, 404);

        $isParent = $event->parent_id === null && $event->children()->exists();
        if ($menu === 'registrasi' && $isParent) {
            return $this->registrasiInduk($event);
        }

        if ($menu === 'checkin' && $isParent) {
            return $this->checkinInduk($event);
        }

        if ($menu === 'tiket' && $isParent && $event->children()->where('registration_method', 'ticket')->exists()) {
            return $this->tiketInduk($request, $event);
        }

        if ($menu === 'laporan') {
            return $this->laporan($request, $event);
        }

        if ($menu === 'tiket' && $event->registration_method === 'ticket') {
            return $this->tiket($request, $event);
        }

        if ($menu === 'tiket') {
            return $this->tiket($request, $event);
        }

        if ($menu === 'checkin') {
            return $this->checkin($event);
        }

        if ($menu === 'registrasi' && $event->registration_method === 'ticket') {
            return $this->registrasi($event);
        }

        if ($menu === 'registrasi') {
            return $this->registrasiForm($event);
        }

        return $this->render('panel/events/menu', $event, [
            'menu' => ['key' => $menu, 'label' => $label],
        ]);
    }
}
