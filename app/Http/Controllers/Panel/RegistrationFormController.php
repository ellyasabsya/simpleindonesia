<?php

namespace App\Http\Controllers\Panel;

use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Support\RegistrationForm;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

class RegistrationFormController extends Controller
{
    private function own(Request $request, Event $event): void
    {
        $inst = $request->attributes->get('institution');
        abort_unless($inst && $event->institution_id === $inst->id, 404);
        abort_if($event->registration_method === 'ticket', 404);
    }

    /** Hanya memeriksa kepemilikan lembaga; dipakai fitur yang memang berlaku untuk event tiket. */
    private function ownAny(Request $request, Event $event): void
    {
        $inst = $request->attributes->get('institution');
        abort_unless($inst && $event->institution_id === $inst->id, 404);
    }

    public function update(Request $request, Event $event): RedirectResponse
    {
        $this->ownAny($request, $event);

        $d = $request->validate([
            'fields' => ['present', 'array', 'max:200'],
            'fields.*.key' => ['nullable', 'string', 'max:20'],
            'fields.*.label' => ['required', 'string', 'max:120'],
            'fields.*.type' => ['required', Rule::in(RegistrationForm::TYPES)],
            'fields.*.required' => ['boolean'],
            'fields.*.stage' => ['nullable', Rule::in(['register', 'after'])],
            'fields.*.options' => ['nullable', 'array', 'max:50'],
            'fields.*.options.*' => ['string', 'max:80'],
            'message' => ['nullable', 'string', 'max:2000'],
        ], [], ['fields.*.label' => 'Label kolom']);

        $existing = collect(\App\Support\FormFields::all($event))->keyBy('key');
        $taken = $existing->keys()->all();
        $out = [];
        $seen = [];

        foreach ($d['fields'] as $i => $f) {
            $type = $f['type'];
            $options = [];
            if (RegistrationForm::needsOptions($type)) {
                $options = array_values(array_unique(array_filter(
                    array_map('trim', $f['options'] ?? []),
                    fn ($o) => $o !== ''
                )));
                if (! $options) {
                    throw ValidationException::withMessages([
                        "fields.$i.options" => 'Kolom "'.trim($f['label']).'" butuh minimal satu pilihan.',
                    ]);
                }
            }

            $key = $f['key'] ?? null;
            if (! $key || ! $existing->has($key) || isset($seen[$key])) {
                do {
                    $key = 'f_'.Str::lower(Str::random(8));
                } while (in_array($key, $taken, true) || isset($seen[$key]));
            }
            $seen[$key] = true;

            $out[] = [
                'key' => $key,
                'label' => trim($f['label']),
                'type' => $type,
                'required' => (bool) ($f['required'] ?? false),
                'stage' => (($f['stage'] ?? 'after') === 'register' ? 'register' : 'after'),
                'options' => $options,
                'archived' => false,
            ];
        }

        // Kolom yang dihapus tapi sudah punya jawaban diarsipkan, supaya jawaban lama tidak hilang.
        $formEventIds = \App\Models\Event::where('parent_id', $event->id)->pluck('id')->push($event->id)->all();
        if (DB::table('event_registrations')->whereIn('event_id', $formEventIds)->where(fn ($q) => $q->whereNotNull('answers')->orWhereNotNull('followup_answers'))->exists()
            || DB::table('ticket_holders')->whereIn('event_id', $formEventIds)->whereNotNull('answers')->exists()) {
            foreach ($existing as $key => $f) {
                if (! isset($seen[$key])) {
                    $out[] = ['archived' => true] + $f;
                }
            }
        }

        DB::table('events')->where('id', $event->id)->update([
            'registration_fields' => json_encode($out, JSON_UNESCAPED_UNICODE),
            'registration_message' => $d['message'] ?? null,
        ]);

        return back();
    }

    private function statusUrl(Event $event): string
    {
        return $event->parent_id ? '/events/'.$event->parent_id.'/daftar-rangkaian' : '/events/'.$event->id.'/daftar';
    }

    private function formSent(Event $event): bool
    {
        return DB::table('events')->where('id', $event->parent_id ?: $event->id)->value('form_sent_at') !== null;
    }

    /** Kirim form tambahan ke peserta yang sudah disetujui lewat notifikasi lonceng. */
    public function send(Request $request, Event $event): RedirectResponse
    {
        $this->ownAny($request, $event);
        abort_if($event->parent_id, 404);

        $active = collect(\App\Support\FormFields::all($event))->filter(fn ($f) => empty($f['archived']));
        if ($active->isEmpty()) {
            throw ValidationException::withMessages(['form' => 'Simpan minimal satu kolom form dulu sebelum mengirim.']);
        }

        $ids = \App\Models\Event::where('parent_id', $event->id)->pluck('id')->push($event->id)->all();
        $first = DB::table('events')->where('id', $event->id)->value('form_sent_at') === null;
        $teamIds = \App\Models\Event::whereIn('id', $ids)->where('competition_type', 'team')->pluck('id')->all();
        // Perorangan: pendaftar yang disetujui. Tim: setiap anggota yang sudah menerima undangan mengisi datanya sendiri.
        $soloUsers = DB::table('event_registrations as r')
            ->whereIn('r.event_id', $ids)->whereNotIn('r.event_id', $teamIds)
            ->where('r.status', 'terdaftar')
            ->when(! $first, fn ($q) => $q->whereNull('r.completed_at'))
            ->pluck('r.user_id');
        $memberUsers = DB::table('team_invitations')
            ->whereIn('event_id', $teamIds)->where('status', 'diterima')->whereNotNull('user_id')
            ->when(! $first, fn ($q) => $q->whereNull('completed_at'))
            ->pluck('user_id');
        // Event tiket: tiap pemegang tiket peserta mengisi sendiri lewat tautan bertanda tangan yang dikirim ke emailnya.
        $partTypes = \App\Support\ParticipantTickets::typeIds($ids);
        $holderLinks = [];
        $pos = [];
        foreach (DB::table('ticket_holders as h')
            ->join('ticket_orders as o', 'o.id', '=', 'h.ticket_order_id')
            ->whereIn('h.event_id', $ids)->where('o.status', 'lunas')
            ->orderBy('h.id')
            ->get(['h.id', 'h.ticket_order_id', 'h.ticket_type_id', 'h.holder_name', 'h.completed_at', 'o.buyer_email', 'o.holder_details']) as $h) {
            $i = $pos[$h->ticket_order_id] = ($pos[$h->ticket_order_id] ?? -1) + 1;
            if (! in_array($h->ticket_type_id, $partTypes, true) || (! $first && $h->completed_at !== null)) {
                continue;
            }
            $det = json_decode((string) $h->holder_details, true) ?: [];
            $email = trim((string) ($det[$i]['email'] ?? '')) ?: trim((string) $h->buyer_email);
            if (! filter_var($email, FILTER_VALIDATE_EMAIL)) {
                continue;
            }
            $holderLinks[] = ['email' => $email, 'name' => $h->holder_name, 'url' => \Illuminate\Support\Facades\URL::signedRoute('tiket.lengkapi', ['holder' => $h->id])];
        }
        $userIds = $soloUsers->merge($memberUsers)->unique()->values()->all();

        DB::table('events')->where('id', $event->id)->update(['form_sent_at' => now()]);

        foreach (\App\Models\User::whereIn('id', $userIds)->get() as $u) {
            try {
                $u->notify(new \App\Notifications\AdminAlert(
                    'Lengkapi data pendaftaran',
                    'Panitia "'.$event->title.'" meminta Anda mengisi form data tambahan.',
                    $this->statusUrl($event)
                ));
            } catch (\Throwable $e) {
                report($e);
            }
        }

        foreach ($holderLinks as $l) {
            try {
                \Illuminate\Support\Facades\Mail::raw(
                    'Halo '.($l['name'] ?: 'peserta').",\n\nPanitia \"".$event->title."\" meminta Anda melengkapi data tambahan. Buka tautan berikut untuk mengisinya:\n".$l['url']."\n\nTerima kasih.",
                    fn ($m) => $m->to($l['email'])->subject('Lengkapi data peserta: '.$event->title)
                );
            } catch (\Throwable $e) {
                report($e);
            }
        }

        return back();
    }

    public function reviewTeam(Request $request, Event $event, int $team): RedirectResponse
    {
        $this->own($request, $event);

        $d = $request->validate([
            'status' => ['required', Rule::in(['menunggu', 'terdaftar', 'ditolak'])],
            'note' => ['nullable', 'string', 'max:500'],
        ]);
        if ($d['status'] === 'ditolak' && blank($d['note'] ?? null)) {
            throw ValidationException::withMessages(['note' => 'Alasan penolakan wajib diisi.']);
        }

        $t = DB::table('registration_teams as t')
            ->join('event_registrations as r', 'r.id', '=', 't.event_registration_id')
            ->where('t.id', $team)->where('r.event_id', $event->id)
            ->first(['t.id', 't.name', 't.event_registration_id as reg_id', 'r.user_id']);
        abort_unless($t, 404);

        $closed = ['ditolak', 'dibatalkan', 'batal', 'kedaluwarsa'];
        DB::transaction(function () use ($d, $t, $closed) {
            DB::table('registration_teams')->where('id', $t->id)->update([
                'status' => $d['status'],
                'review_note' => $d['status'] === 'ditolak' ? trim((string) ($d['note'] ?? '')) : null,
                'reviewed_at' => now(),
                'updated_at' => now(),
            ]);
            $live = DB::table('registration_teams')->where('event_registration_id', $t->reg_id)->pluck('status')
                ->reject(fn ($s) => in_array($s, $closed, true));
            $parent = $live->isEmpty() ? 'ditolak' : ($live->every(fn ($s) => $s === 'terdaftar') ? 'terdaftar' : 'menunggu');
            DB::table('event_registrations')->where('id', $t->reg_id)->update([
                'status' => $parent,
                'review_note' => $parent === 'ditolak' ? trim((string) ($d['note'] ?? '')) : null,
                'reviewed_at' => now(),
                'updated_at' => now(),
            ]);
        });

        if ($d['status'] !== 'menunggu') {
            try {
                $to = \App\Models\User::find($t->user_id);
                $ok = $d['status'] === 'terdaftar';
                $extra = ($ok && $this->formSent($event)) ? ' Lengkapi data anggota dan data tambahan dari panitia.' : '';
                $to?->notify(new \App\Notifications\AdminAlert(
                    $ok ? 'Tim disetujui' : 'Tim ditolak',
                    $ok ? 'Tim "'.$t->name.'" di "'.$event->title.'" disetujui panitia.'.$extra : 'Tim "'.$t->name.'" di "'.$event->title.'" ditolak: '.trim((string) ($d['note'] ?? '')),
                    $this->statusUrl($event)
                ));
            } catch (\Throwable $e) {
                report($e);
            }
        }

        return back();
    }

    public function review(Request $request, Event $event, int $reg): RedirectResponse
    {
        $this->own($request, $event);

        $d = $request->validate([
            'status' => ['required', Rule::in(['menunggu', 'terdaftar', 'ditolak'])],
            'note' => ['nullable', 'string', 'max:500'],
        ]);
        if ($d['status'] === 'ditolak' && blank($d['note'] ?? null)) {
            throw ValidationException::withMessages(['note' => 'Alasan penolakan wajib diisi.']);
        }
        $note = $d['status'] === 'ditolak' ? trim((string) ($d['note'] ?? '')) : null;

        $n = DB::table('event_registrations')->where('event_id', $event->id)->where('id', $reg)->update([
            'status' => $d['status'],
            'verified_at' => null,
            'review_note' => $note,
            'reviewed_at' => now(),
            'updated_at' => now(),
        ]);
        abort_unless($n, 404);
        DB::table('registration_teams')->where('event_registration_id', $reg)->update([
            'status' => $d['status'],
            'review_note' => $note,
            'reviewed_at' => now(),
            'updated_at' => now(),
        ]);

        if ($d['status'] !== 'menunggu') {
            try {
                $row = DB::table('event_registrations')->where('id', $reg)->first();
                $to = $row ? \App\Models\User::find($row->user_id) : null;
                if ($to) {
                    $ok = $d['status'] === 'terdaftar';
                    $extra = ($ok && $this->formSent($event)) ? ' Lengkapi form data dari panitia.' : '';
                    $to->notify(new \App\Notifications\AdminAlert(
                        $ok ? 'Pendaftaran disetujui' : 'Pendaftaran ditolak',
                        $ok
                            ? 'Pendaftaran Anda di "'.$event->title.'" disetujui.'.$extra
                            : 'Pendaftaran Anda di "'.$event->title.'" ditolak. Alasan: '.$note,
                        $this->statusUrl($event)
                    ));
                }
            } catch (\Throwable $e) {
                report($e);
            }
        }

        return back();
    }

    public function destroy(Request $request, Event $event, int $reg): RedirectResponse
    {
        $this->own($request, $event);

        $row = DB::table('event_registrations')->where('event_id', $event->id)->where('id', $reg)->first();
        if ($row) {
            $paths = [];
            foreach (array_merge(json_decode((string) $row->answers, true) ?: [], json_decode((string) $row->followup_answers, true) ?: []) as $v) {
                if (is_array($v) && isset($v['path'])) {
                    $paths[] = $v['path'];
                }
            }
            if ($row->payment_proof) {
                $paths[] = $row->payment_proof;
            }
            foreach ($paths as $p) {
                if (str_starts_with($p, 'form-registrations/'.$event->id.'/')) {
                    Storage::disk('local')->delete($p);
                }
            }
            DB::table('registration_teams')->where('event_registration_id', $row->id)->delete();
            DB::table('event_registrations')->where('id', $row->id)->delete();
        }

        return back();
    }

    /** Ekspor jawaban form tambahan peserta yang disetujui. Aturan sama dengan tabel Jawaban peserta di panel. */
    public function exportJawaban(Request $request, Event $event): StreamedResponse
    {
        $this->own($request, $event);
        $fields = array_values(array_filter(\App\Support\FormFields::all($event), fn ($f) => empty($f['archived'])));
        $required = array_values(array_filter($fields, fn ($f) => ! empty($f['required'])));
        $has = fn ($v) => ! ($v === null || $v === '' || (is_array($v) && count($v) === 0));
        $cell = fn ($v) => is_array($v) ? (isset($v['name']) && ! array_is_list($v) ? (string) $v['name'] : implode(', ', array_map(fn ($x) => is_array($x) ? ($x['name'] ?? '') : (string) $x, $v))) : ($v === null ? '' : (string) $v);
        $name = 'jawaban-form-'.Str::slug($event->title ?: 'event').'.xlsx';

        return response()->streamDownload(function () use ($event, $fields, $required, $has, $cell) {
            $writer = new \OpenSpout\Writer\XLSX\Writer();
            $writer->openToFile('php://output');
            $writer->getCurrentSheet()->setName('Jawaban');
            $put = function (array $vals, ?\OpenSpout\Common\Entity\Style\Style $style = null) use ($writer) {
                $writer->addRow(new \OpenSpout\Common\Entity\Row(array_map(
                    fn ($v) => \OpenSpout\Common\Entity\Cell::fromValue((string) ($v ?? ''), $style),
                    $vals
                )));
            };
            $put(array_merge(['ID Peserta', 'Peserta', 'Email', 'Status isi'], array_map(fn ($f) => $f['label'], $fields)), (new \OpenSpout\Common\Entity\Style\Style())->withFontBold(true));

            $regs = DB::table('event_registrations')->where('event_id', $event->id)->where('status', 'terdaftar')->orderBy('id')->get();
            $users = DB::table('users')->whereIn('id', $regs->pluck('user_id')->filter()->all())->get(['id', 'name', 'email'])->keyBy('id');
            foreach ($regs as $r) {
                $u = $users->get($r->user_id);
                $ans = array_merge(
                    (array) \App\Support\RegistrationForm::publicAnswers($r->answers),
                    (array) \App\Support\RegistrationForm::publicAnswers($r->followup_answers)
                );
                $filled = $required
                    ? collect($required)->every(fn ($f) => $has($ans[$f['key']] ?? null))
                    : collect($fields)->contains(fn ($f) => $has($ans[$f['key']] ?? null));
                $put(array_merge(
                    [$r->participant_code ?? $r->reg_code ?? '-', $u->name ?? ($r->contact_name ?? '-'), $u->email ?? ($r->contact_email ?? ''), $filled ? 'Sudah isi' : 'Belum isi'],
                    array_map(fn ($f) => $cell($ans[$f['key']] ?? ''), $fields)
                ));
            }
            $writer->close();
        }, $name, ['Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']);
    }

    /** Ekspor pendaftar ke Excel. Event induk: semua kegiatan di bawahnya, dengan kolom Sub-event. */
    public function export(Request $request, Event $event): StreamedResponse
    {
        $this->own($request, $event);
        $kids = Event::where('parent_id', $event->id)->orderBy('sub_order')->orderBy('id')->get();
        $multi = $kids->isNotEmpty();
        $events = $multi ? $kids : collect([$event]);
        $fields = $events->every(fn ($e) => $e->competition_type === 'team') ? [] : \App\Support\FormFields::all($event);
        $tz = config('app.agenda_timezone', 'Asia/Jakarta');
        $name = 'pendaftar-'.Str::slug($event->title ?: 'event').'.xlsx';

        return response()->streamDownload(function () use ($events, $tz) {
            $opt = new \OpenSpout\Writer\XLSX\Options();
            foreach ([22, 26, 24, 30, 30, 18, 14, 10, 14, 20] as $i => $w) {
                $opt->setColumnWidth($w, $i + 1);
            }
            $opt->setColumnWidthForRange(28, 11, 60);
            $writer = new \OpenSpout\Writer\XLSX\Writer($opt);
            $writer->openToFile('php://output');
            $sheet = $writer->getCurrentSheet();
            $sheet->setName('Pendaftar');
            $svc = '\OpenSpout\Writer\XLSX\Entity\SheetView';
            if (class_exists($svc)) {
                $sv = (new $svc())->withFreezeRow(2);
                $sheet->setSheetView($sv);
            }
            $head = (new \OpenSpout\Common\Entity\Style\Style())->withFontBold(true)
                ->withFontColor(\OpenSpout\Common\Entity\Style\Color::WHITE)
                ->withBackgroundColor(\OpenSpout\Common\Entity\Style\Color::rgb(49, 46, 129))
                ->withShouldWrapText(true);
            $body = (new \OpenSpout\Common\Entity\Style\Style())->withShouldWrapText(true)->withFormat('#,##0');
            $put = function (array $vals, ?\OpenSpout\Common\Entity\Style\Style $style = null) use ($writer) {
                $cells = array_map(
                    fn ($v) => (is_int($v) || is_float($v))
                        ? \OpenSpout\Common\Entity\Cell::fromValue($v, $style)
                        : \OpenSpout\Common\Entity\Cell::fromValue((string) ($v ?? ''), $style),
                    $vals
                );
                $writer->addRow(new \OpenSpout\Common\Entity\Row($cells));
            };

            $ids = $events->pluck('id')->all();
            $titles = $events->pluck('title', 'id');
            $cats = DB::table('event_participant_categories')->whereIn('event_id', $ids)->pluck('name', 'id');
            // ATURAN BAKU: hanya tiket peserta (bukan pengunjung/umum).
            $pesertaTypes = \App\Support\ParticipantTickets::typeIds($ids);
            $typeName = DB::table('ticket_types')->whereIn('event_id', $ids)->pluck('name', 'id');
            $fmt = fn ($d) => $d ? Carbon::parse($d)->setTimezone($tz)->format('d M Y H:i') : '';
            $cell = fn ($v) => is_array($v) ? (isset($v['name']) && ! array_is_list($v) ? (string) $v['name'] : implode(', ', array_map(fn ($x) => is_array($x) ? ($x['name'] ?? '') : (string) $x, $v))) : ($v === null ? '' : (string) $v);

            // Kolom form tambahan: sama seperti panel (sub-event non-tim, non-tiket).
            $fields = [];
            foreach ($events as $c) {
                if ($c->competition_type === 'team' || $c->registration_method === 'ticket') {
                    continue;
                }
                foreach (\App\Support\FormFields::all($c) as $f) {
                    $fields[$f['key']] ??= $f;
                }
            }
            $fields = array_values($fields);

            $rows = [];

            // Pemegang tiket (sama seperti panel).
            $orders = DB::table('ticket_orders')->whereIn('event_id', $ids)->whereIn('ticket_type_id', $pesertaTypes)->orderByDesc('id')->get();
            $holders = DB::table('ticket_holders')->whereIn('event_id', $ids)->whereIn('ticket_type_id', $pesertaTypes)->get()->groupBy('ticket_order_id');
            foreach ($orders as $o) {
                $st = in_array($o->status, ['lunas', 'paid', 'terdaftar'], true) ? 'terdaftar' : (string) $o->status;
                $type = $typeName[$o->ticket_type_id] ?? '';
                $i = strrpos($type, ' - ');
                $cat = $i !== false ? trim(substr($type, $i + 3)) : $type;
                $list = ($holders[$o->id] ?? collect())->values();
                $mk = fn ($rid, $name) => [
                    'rid' => $rid, 'name' => $name, 'by' => '', 'sub' => $titles[$o->event_id] ?? '-',
                    'school' => '', 'cat' => $cat, 'amount' => (int) $o->quantity > 0 ? intdiv((int) $o->subtotal, (int) $o->quantity) : (int) $o->subtotal, 'proof' => '-', 'status' => $st,
                    'at' => $fmt($o->created_at), 'ans' => [],
                ];
                foreach ($list as $h) {
                    $rows[] = $mk($h->participant_code ?? $h->reg_code, $h->holder_name ?: '-');
                }
                if ($list->isEmpty()) {
                    foreach ((json_decode((string) $o->holders, true) ?: []) as $n) {
                        $rows[] = $mk(null, (string) $n);
                    }
                }
            }

            // Pendaftar formulir: satu baris per tim, atau per pendaftar bila bukan tim.
            $regs = DB::table('event_registrations')->whereIn('event_id', $ids)->orderByDesc('id')->get();
            $users = DB::table('users')->whereIn('id', $regs->pluck('user_id')->filter()->all())->get(['id', 'name', 'email'])->keyBy('id');
            $teams = DB::table('registration_teams')->whereIn('event_registration_id', $regs->pluck('id')->all())->orderBy('id')->get()->groupBy('event_registration_id');
            foreach ($regs as $r) {
                $u = $users->get($r->user_id);
                $by = $r->contact_name ?: ($u->name ?? '-');
                $tl = $teams->get($r->id, collect());
                $units = $tl->isEmpty() ? [null] : $tl->all();
                $nt = max(1, $tl->count());
                $ans = array_merge(
                    (array) \App\Support\RegistrationForm::publicAnswers($r->answers),
                    (array) \App\Support\RegistrationForm::publicAnswers($r->followup_answers)
                );
                foreach ($units as $tm) {
                    $rows[] = [
                        'rid' => $tm ? ($tm->participant_code ?? null) : ($r->participant_code ?? $r->reg_code),
                        'name' => $tm ? $tm->name : $by,
                        'by' => $tm ? $by : '',
                        'sub' => $titles[$r->event_id] ?? '-',
                        'school' => (string) $r->school,
                        'cat' => $tm ? ($cats->get($tm->participant_category_id) ?? '') : ($cats->get($r->participant_category_id) ?? ($tl->isEmpty() ? '' : $tl->count().' tim')),
                        'amount' => $tm ? (int) round($r->total_fee / $nt) : (int) $r->total_fee,
                        'proof' => $r->payment_proof ? 'Ada' : '-',
                        'status' => $tm ? (string) (($tm->status ?? null) ?: $r->status) : (string) $r->status,
                        'at' => $fmt($r->created_at),
                        'ans' => $ans,
                    ];
                }
            }

            usort($rows, fn ($a, $b) => strcmp((string) ($a['rid'] ?? '~'), (string) ($b['rid'] ?? '~')));

            $put(array_merge(
                ['ID Peserta', 'Peserta', 'Didaftarkan oleh', 'Sub-event', 'Sekolah / instansi', 'Jenis / kategori', 'Tagihan', 'Bukti', 'Status', 'Waktu'],
                array_map(fn ($f) => $f['label'].(! empty($f['archived']) ? ' (arsip)' : ''), $fields)
            ), $head);

            foreach ($rows as $x) {
                $put(array_merge([
                    $x['rid'] ?? '-', $x['name'], $x['by'], $x['sub'], $x['school'], $x['cat'],
                    (is_int($x['amount']) && $x['amount'] > 0) ? $x['amount'] : '-',
                    $x['proof'], $x['status'], $x['at'],
                ], array_map(fn ($f) => $cell($x['ans'][$f['key']] ?? ''), $fields)), $body);
            }
            $writer->close();
        }, $name, ['Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']);
    }

    public function exportTim(Request $request, Event $event): StreamedResponse
    {
        $this->own($request, $event);
        $kids = Event::where('parent_id', $event->id)->orderBy('sub_order')->orderBy('id')->get();
        $kids = ($kids->isNotEmpty() ? $kids : collect([$event]))
            ->filter(fn ($c) => $c->competition_type === 'team' && $c->registration_method !== 'ticket');
        $ids = $kids->pluck('id')->all();
        $name = 'manajemen-tim-'.Str::slug($event->title ?: 'event').'.xlsx';

        return response()->streamDownload(function () use ($ids, $kids) {
            $writer = new \OpenSpout\Writer\XLSX\Writer();
            $options = $writer->getOptions();
            foreach ([1 => 6, 2 => 20, 3 => 20, 4 => 22, 5 => 14, 6 => 24, 7 => 10, 8 => 26, 9 => 12, 10 => 30, 11 => 18, 12 => 24] as $col => $w) {
                $options->setColumnWidth($w, $col);
            }
            $writer->openToFile('php://output');
            $writer->getCurrentSheet()->setName('Manajemen Tim');
            $bold = (new \OpenSpout\Common\Entity\Style\Style())->withFontBold(true);
            $C = fn ($v) => \OpenSpout\Common\Entity\Cell::fromValue((string) ($v ?? ''));

            $writer->addRow(new \OpenSpout\Common\Entity\Row(array_map(
                fn ($h) => \OpenSpout\Common\Entity\Cell::fromValue($h, $bold),
                ['No', 'ID tim', 'Nama tim', 'Sub-event', 'Kategori', 'Sekolah / instansi', 'Anggota ke', 'Nama anggota', 'Peran', 'Email', 'Telepon', 'Kelengkapan']
            )));

            if ($ids) {
                $titles = $kids->pluck('title', 'id');
                $cats = DB::table('event_participant_categories')->whereIn('event_id', $ids)->pluck('name', 'id');
                $teams = DB::table('registration_teams as t')
                    ->join('event_registrations as r', 'r.id', '=', 't.event_registration_id')
                    ->whereIn('r.event_id', $ids)->where('t.status', 'terdaftar')
                    ->orderBy('r.event_id')->orderBy('t.id')
                    ->get(['t.id', 't.name', 't.participant_code', 't.participant_category_id', 'r.event_id', 'r.school']);
                $tids = $teams->pluck('id')->all();
                $stats = \App\Support\TeamCompleteness::stats($tids);
                $mem = DB::table('team_invitations as i')
                    ->leftJoin('users as u', 'u.id', '=', 'i.user_id')
                    ->whereIn('i.registration_team_id', $tids)->where('i.status', 'diterima')
                    ->orderBy('i.slot')
                    ->get(['i.registration_team_id as tid', 'i.slot', 'i.email', 'u.name as uname', 'u.phone as uphone'])
                    ->groupBy('tid');

                $no = 0;
                foreach ($teams as $t) {
                    $members = $mem->get($t->id, collect())->values();
                    $st = $stats[$t->id] ?? ['accepted' => $members->count(), 'size' => $members->count()];
                    $full = (int) $st['accepted'] >= (int) $st['size'];
                    $status = ($full ? 'Tim lengkap' : 'Menunggu anggota').' · '.$st['accepted'].'/'.$st['size'];
                    $head = [
                        $C($t->participant_code ?? '-'),
                        $C($t->name),
                        $C($titles[$t->event_id] ?? '-'),
                        $C($cats[$t->participant_category_id] ?? '-'),
                        $C($t->school ?? '-'),
                    ];
                    $list = $members->isEmpty() ? [null] : $members->all();
                    foreach ($list as $i => $m) {
                        $no++;
                        $writer->addRow(new \OpenSpout\Common\Entity\Row(array_merge(
                            [\OpenSpout\Common\Entity\Cell::fromValue($no)],
                            $head,
                            $m ? [
                                \OpenSpout\Common\Entity\Cell::fromValue($i + 1),
                                $C($m->uname ?: $m->email),
                                $C('Peserta'),
                                $C($m->email),
                                $C($m->uphone),
                            ] : [$C(''), $C(''), $C(''), $C(''), $C('')],
                            [$C($status)]
                        )));
                    }
                }
            }
            $writer->close();
        }, $name, ['Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']);
    }

    public function berkas(Request $request, Event $event, int $reg, string $key)
    {
        $this->own($request, $event);
        $r = DB::table('event_registrations')->where('event_id', $event->id)->where('id', $reg)->first();
        abort_unless($r, 404);

        $v = array_merge(json_decode((string) $r->answers, true) ?: [], json_decode((string) $r->followup_answers, true) ?: [])[$key] ?? null;
        abort_unless(is_array($v) && isset($v['path']) && str_starts_with($v['path'], 'form-registrations/'.$event->id.'/'), 404);

        $disk = Storage::disk('local');
        abort_unless($disk->exists($v['path']), 404);

        return $disk->response($v['path'], $v['name'] ?? basename($v['path']), ['X-Content-Type-Options' => 'nosniff']);
    }

    public function bukti(Request $request, Event $event, int $reg)
    {
        $this->own($request, $event);
        $r = DB::table('event_registrations')->where('event_id', $event->id)->where('id', $reg)->first();
        abort_unless($r && $r->payment_proof && str_starts_with($r->payment_proof, 'form-registrations/'.$event->id.'/'), 404);

        $disk = Storage::disk('local');
        abort_unless($disk->exists($r->payment_proof), 404);

        return $disk->response($r->payment_proof, 'bukti-transfer-'.$r->id.'.'.pathinfo($r->payment_proof, PATHINFO_EXTENSION), ['X-Content-Type-Options' => 'nosniff']);
    }

    /** Ekspor semua pesanan tiket sebuah event (sama dengan baris di halaman Registrasi tiket). */
    public function exportTiket(Request $request, Event $event): StreamedResponse
    {
        $this->ownAny($request, $event);
        $name = 'pesanan-tiket-'.Str::slug($event->title ?: 'event').'.xlsx';

        return response()->streamDownload(function () use ($event) {
            $opt = new \OpenSpout\Writer\XLSX\Options();
            foreach ([26, 26, 24, 26, 30, 34, 22, 22, 22] as $i => $w) {
                $opt->setColumnWidth($w, $i + 1);
            }
            $opt->setColumnWidthForRange(28, 11, 60);
            $writer = new \OpenSpout\Writer\XLSX\Writer($opt);
            $writer->openToFile('php://output');
            $sheet = $writer->getCurrentSheet();
            $sheet->setName('Pesanan tiket');
            $svc = '\OpenSpout\Writer\XLSX\Entity\SheetView';
            if (class_exists($svc)) {
                $sheet->setSheetView((new $svc())->withFreezeRow(2));
            }
            $head = (new \OpenSpout\Common\Entity\Style\Style())->withFontBold(true)
                ->withFontColor(\OpenSpout\Common\Entity\Style\Color::WHITE)
                ->withBackgroundColor(\OpenSpout\Common\Entity\Style\Color::rgb(49, 46, 129))
                ->withShouldWrapText(true);
            $body = (new \OpenSpout\Common\Entity\Style\Style())->withShouldWrapText(true);
            $put = function (array $vals, ?\OpenSpout\Common\Entity\Style\Style $style = null) use ($writer) {
                $writer->addRow(new \OpenSpout\Common\Entity\Row(array_map(
                    fn ($v) => \OpenSpout\Common\Entity\Cell::fromValue((string) ($v ?? ''), $style),
                    $vals
                )));
            };

            $labels = [
                'lunas' => 'Terdaftar', 'menunggu' => 'Menunggu verifikasi', 'menunggu_verifikasi' => 'Menunggu verifikasi',
                'batal' => 'Dibatalkan', 'dibatalkan' => 'Dibatalkan', 'kedaluwarsa' => 'Kedaluwarsa', 'ditolak' => 'Ditolak',
            ];
            $typeName = DB::table('ticket_types')->where('event_id', $event->id)->pluck('name', 'id');
            $orders = DB::table('ticket_orders')->where('event_id', $event->id)->whereIn('ticket_type_id', \App\Support\ParticipantTickets::typeIds([$event->id]))->orderByDesc('id')
                ->get(['id', 'code', 'buyer_name', 'buyer_email', 'ticket_type_id', 'status', 'holders', 'holder_details', 'support_choice']);
            $holders = DB::table('ticket_holders')->where('event_id', $event->id)
                ->get(['ticket_order_id', 'reg_code', 'participant_code', 'holder_name', 'answers', 'completed_at'])->groupBy('ticket_order_id');
            $contact = fn ($d) => $d ? trim(($d['email'] ?? '').' · '.($d['phone'] ?? ''), ' ·') : '';

            $fields = array_values(\App\Support\FormFields::all($event));
            $fv = fn ($v) => is_array($v)
                ? implode(', ', array_map(fn ($x) => is_array($x) ? (string) ($x['name'] ?? '') : (string) $x, $v))
                : ($v === null ? '' : (string) $v);

            $put(array_merge(
                ['ID registrasi', 'Peserta', 'Jenis tiket', 'Pembeli', 'Email pembeli', 'Kontak peserta', 'Mendukung', 'Status', 'Kode pesanan', 'Status isi'],
                array_map(fn ($f) => (string) ($f['label'] ?? $f['key']), $fields)
            ), $head);

            foreach ($orders as $o) {
                $type = $typeName[$o->ticket_type_id] ?? '-';
                $status = $labels[$o->status] ?? (string) $o->status;
                $list = ($holders[$o->id] ?? collect())->values();
                $names = $list->isNotEmpty() ? [] : (json_decode((string) $o->holders, true) ?: []);
                $det = json_decode((string) $o->holder_details, true) ?: [];

                foreach ($list as $i => $h) {
                    $ans = json_decode((string) $h->answers, true) ?: [];
                    $put(array_merge(
                        [$h->participant_code ?? $h->reg_code ?? '', $h->holder_name, $type, $o->buyer_name, $o->buyer_email, $contact($det[$i] ?? null), $o->support_choice, $status, $o->code, $h->completed_at ? 'Sudah' : 'Belum'],
                        array_map(fn ($f) => $fv($ans[$f['key']] ?? null), $fields)
                    ), $body);
                }
                foreach ($names as $j => $n) {
                    $put(array_merge(
                        ['', (string) $n, $type, $o->buyer_name, $o->buyer_email, $contact($det[$j] ?? null), $o->support_choice, $status, $o->code, 'Belum'],
                        array_fill(0, count($fields), '')
                    ), $body);
                }
            }
            $writer->close();
        }, $name, ['Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']);
    }
}
