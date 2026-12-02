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

    public function update(Request $request, Event $event): RedirectResponse
    {
        $this->own($request, $event);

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
        if (DB::table('event_registrations')->whereIn('event_id', \App\Models\Event::where('parent_id', $event->id)->pluck('id')->push($event->id)->all())->where(fn ($q) => $q->whereNotNull('answers')->orWhereNotNull('followup_answers'))->exists()) {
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
        $this->own($request, $event);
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

    public function export(Request $request, Event $event): StreamedResponse
    {
        $this->own($request, $event);
        $isTeam = $event->competition_type === 'team';
        $fields = $isTeam ? [] : \App\Support\FormFields::all($event);
        $tz = config('app.agenda_timezone', 'Asia/Jakarta');
        $cats = DB::table('event_participant_categories')->where('event_id', $event->id)->pluck('name', 'id');
        // Cegah rumus spreadsheet dari isian pendaftar.
        $safe = fn ($v) => is_string($v) && $v !== '' && str_contains("=+-@\t\r", $v[0]) ? "'".$v : $v;
        $name = 'pendaftar-'.Str::slug($event->title ?: 'event').'.csv';

        return response()->streamDownload(function () use ($event, $fields, $tz, $cats, $safe) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, array_merge(
                ['Nama', 'Email', 'WhatsApp', 'Sekolah / Instansi', 'Kategori', 'Tim', 'Status', 'Total tagihan', 'Waktu daftar', 'Kehadiran'],
                array_map(fn ($f) => $safe($f['label']), $fields)
            ), ',', '"', '\\');

            DB::table('event_registrations')->where('event_id', $event->id)->orderBy('id')->chunk(500, function ($chunk) use ($out, $fields, $tz, $cats, $safe) {
                $users = DB::table('users')->whereIn('id', $chunk->pluck('user_id'))->get(['id', 'name', 'email'])->keyBy('id');
                $teams = DB::table('registration_teams')->whereIn('event_registration_id', $chunk->pluck('id'))->orderBy('id')->get()->groupBy('event_registration_id');
                foreach ($chunk as $r) {
                    $u = $users->get($r->user_id);
                    $a = array_merge(json_decode((string) $r->answers, true) ?: [], json_decode((string) $r->followup_answers, true) ?: []);
                    $row = [
                        $r->contact_name ?: ($u->name ?? ''),
                        $r->contact_email ?: ($u->email ?? ''),
                        $r->contact_phone,
                        $r->school,
                        $cats->get($r->participant_category_id),
                        $teams->get($r->id, collect())->map(fn ($t) => $t->name.($cats->get($t->participant_category_id) ? ' ('.$cats->get($t->participant_category_id).')' : ''))->implode('; '),
                        $r->status,
                        (int) $r->total_fee,
                        Carbon::parse($r->created_at)->setTimezone($tz)->format('Y-m-d H:i'),
                        $r->checked_in_at ? 'Hadir '.Carbon::parse($r->checked_in_at)->setTimezone($tz)->format('Y-m-d H:i') : 'Belum hadir',
                    ];
                    foreach ($fields as $f) {
                        $v = $a[$f['key']] ?? '';
                        if (is_array($v) && isset($v['path'])) {
                            $v = $v['name'] ?? 'berkas';
                        }
                        $row[] = is_array($v) ? implode(', ', $v) : $v;
                    }
                    fputcsv($out, array_map($safe, $row), ',', '"', '\\');
                }
            });
            $tixTypes = DB::table('ticket_types')->where('event_id', $event->id)->pluck('name', 'id');
            $tixRows = DB::table('ticket_holders as h')
                ->join('ticket_orders as o', 'o.id', '=', 'h.ticket_order_id')
                ->where('h.event_id', $event->id)->where('o.status', 'lunas')
                ->orderBy('h.id')
                ->get(['h.holder_name', 'h.created_at', 'h.checked_in_at', 'h.ticket_type_id', 'o.buyer_name', 'o.buyer_email', 'o.buyer_phone', 'o.quantity', 'o.subtotal']);
            foreach ($tixRows as $h) {
                $row = [
                    $h->holder_name ?: $h->buyer_name,
                    $h->buyer_email,
                    $h->buyer_phone,
                    '',
                    $tixTypes->get($h->ticket_type_id, 'Tiket'),
                    '',
                    'tiket lunas',
                    (int) $h->quantity > 0 ? intdiv((int) $h->subtotal, (int) $h->quantity) : (int) $h->subtotal,
                    Carbon::parse($h->created_at)->setTimezone($tz)->format('Y-m-d H:i'),
                    $h->checked_in_at ? 'Hadir '.Carbon::parse($h->checked_in_at)->setTimezone($tz)->format('Y-m-d H:i') : 'Belum hadir',
                ];
                foreach ($fields as $f) {
                    $row[] = '';
                }
                fputcsv($out, array_map($safe, $row), ',', '"', '\\');
            }
            fclose($out);
        }, $name, ['Content-Type' => 'text/csv; charset=UTF-8']);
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
}
