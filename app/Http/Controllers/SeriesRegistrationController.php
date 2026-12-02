<?php

namespace App\Http\Controllers;

use App\Models\Event;
use App\Notifications\AdminAlert;
use App\Support\FormFields;
use App\Support\RegistrationForm;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/** Satu form pendaftaran peserta di event utama untuk beberapa kegiatan sekaligus (transfer manual, perorangan). */
class SeriesRegistrationController extends Controller
{
    private const CLOSED = ['ditolak', 'dibatalkan', 'batal', 'kedaluwarsa'];

    public function show(Request $request, Event $event): Response
    {
        $this->guard($event);
        $user = $request->user();
        $kids = $this->kids($event);
        $mineAll = DB::table('event_registrations')->where('user_id', $user->id)
            ->whereIn('event_id', $kids->pluck('id'))->pluck('status', 'event_id');
        $prev = DB::table('event_registrations')->where('user_id', $user->id)->whereNotNull('contact_phone')
            ->orderByDesc('id')->first(['contact_phone', 'school']);

        return Inertia::render('event-daftar-rangkaian', [
            'event' => [
                'id' => $event->id,
                'title' => $event->title,
                'poster' => $event->posterUrl(),
                'starts_at' => $event->starts_at?->toDateString(),
                'ends_at' => $event->ends_at?->toDateString(),
                'location' => $event->location,
            ],
            'items' => $kids->map(fn (Event $c) => $this->describe($c, $mineAll->get($c->id), $event))->values(),
            'registrations' => $this->registrations($user->id, $kids, $event),
            'bank' => $this->bank($event, $kids),
            'fields' => array_map(fn ($f) => [
                'key' => $f['key'], 'label' => $f['label'], 'type' => $f['type'], 'required' => $f['required'], 'options' => $f['options'],
            ], FormFields::active($event, 'register')),
            'user' => ['name' => (string) $user->name, 'email' => (string) $user->email],
            'prefill' => ['phone' => (string) ($prev->contact_phone ?? ''), 'school' => (string) ($prev->school ?? '')],
            'justSent' => $request->boolean('terkirim'),
            'allDone' => $this->allDone((int) $request->user()->id, $event),
            'memberForms' => $this->memberForms((int) $request->user()->id, $event),
            'backUrl' => '/events/'.($event->slug ?: $event->id),
        ]);
    }

    public function store(Request $request, Event $event): RedirectResponse
    {
        $this->guard($event);
        $user = $request->user();
        \App\Support\ParticipantRules::assertCanRegister($user, (int) $event->id, 'kegiatan');
        $kids = $this->kids($event)->keyBy('id');
        $mineAll = DB::table('event_registrations')->where('user_id', $user->id)
            ->whereIn('event_id', $kids->keys())->pluck('status', 'event_id');

        $first = $request->validate([
            'kegiatan' => ['required', 'array', 'min:1', 'max:50'],
            'kegiatan.*' => ['integer', 'distinct'],
            'kategori_nama' => ['nullable', 'string', 'max:100'],
        ], ['kegiatan.required' => 'Pilih minimal satu kegiatan.', 'kegiatan.min' => 'Pilih minimal satu kegiatan.']);

        $plan = [];
        foreach (collect($first['kegiatan'])->map(fn ($i) => (int) $i)->unique() as $id) {
            $c = $kids->get($id);
            if (! $c) {
                throw ValidationException::withMessages(['kegiatan' => 'Ada kegiatan yang tidak valid.']);
            }
            $d = $this->describe($c, $mineAll->get($id), $event);
            if ($d['state'] === 'mine') {
                throw ValidationException::withMessages(['kegiatan' => 'Anda sudah mendaftar di "'.$c->title.'".']);
            }
            if ($d['state'] !== 'open') {
                throw ValidationException::withMessages(['kegiatan' => '"'.$c->title.'" tidak bisa didaftar lewat form ini.']);
            }
            $cats = $this->categories($c);
            $catId = null;
            $teams = [];
            if ($cats->count() > 0) {
                $want = mb_strtolower(trim((string) ($first['kategori_nama'] ?? '')));
                if ($want === '') {
                    throw ValidationException::withMessages(['kategori_nama' => 'Pilih kategori peserta terlebih dahulu.']);
                }
                $hit = $cats->first(fn ($k) => mb_strtolower(trim((string) $k->name)) === $want);
                if (! $hit) {
                    throw ValidationException::withMessages(['kegiatan' => '"'.$c->title.'" tidak tersedia untuk kategori '.trim((string) $first['kategori_nama']).'.']);
                }
                $catId = (int) $hit->id;
                $this->assertEmailCategory($c, [$user->email, $request->input('contact_email')], $catId, $cats);
            }
            if ($c->competition_type === 'team') {
                $rows = array_values((array) data_get($request->input('tim', []), $id, []));
                if (count($rows) < 1 || count($rows) > 100) {
                    throw ValidationException::withMessages(['tim.'.$id => 'Tambahkan minimal satu tim untuk "'.$c->title.'".']);
                }
                foreach ($rows as $k => $row) {
                    $name = trim((string) ($row['name'] ?? ''));
                    if ($name === '' || mb_strlen($name) > 120) {
                        throw ValidationException::withMessages(['tim.'.$id.'.'.$k.'.name' => 'Nama tim wajib diisi (maks. 120 karakter).']);
                    }
                    $teams[] = ['name' => $name, 'cat' => $catId];
                }
                $catId = null;
            }
            $plan[] = ['event' => $c, 'cat' => $catId, 'cats' => $cats, 'teams' => $teams, 'fee' => (int) $c->registration_fee * ($c->competition_type === 'team' ? max(1, (int) $c->team_size) * count($teams) : 1)];
        }
        $total = array_sum(array_column($plan, 'fee'));

        $needF = collect($plan)->contains(fn ($p) => $p['event']->competition_type !== 'team');
        $fields = $needF ? FormFields::active($event, 'register') : [];
        [$frules, $fmsgs, $fnames] = FormFields::rules($fields);

        $v = $request->validate([
            ...$frules,
            'contact_name' => ['required', 'string', 'max:120'],
            'contact_phone' => ['required', 'string', 'max:25', 'regex:/^[0-9+\-\s]+$/'],
            'contact_email' => ['required', 'email', 'max:150'],
            'school' => ['nullable', 'string', 'max:120'],
            'bukti' => [$total > 0 ? 'required' : 'nullable', 'file', 'mimes:'.RegistrationForm::FILE_MIMES, 'max:'.RegistrationForm::FILE_MAX_KB],
            'consent' => ['accepted'],
        ], [
            ...$fmsgs,
            'consent.accepted' => 'Centang persetujuan penggunaan data untuk melanjutkan.',
            'bukti.required' => 'Unggah bukti transfer.',
            'bukti.mimes' => 'Bukti transfer harus berupa JPG, PNG, WEBP, atau PDF.',
            'bukti.max' => 'Bukti transfer maksimal 5 MB.',
            'bukti.uploaded' => 'Unggahan bukti transfer gagal. Ukuran berkas mungkin terlalu besar.',
        ], [
            ...$fnames,
            'contact_name' => 'Nama lengkap', 'contact_phone' => 'Nomor WhatsApp', 'contact_email' => 'Email',
            'school' => 'Sekolah / instansi', 'bukti' => 'Bukti transfer',
        ]);

        $answers = [];
        foreach ($fields as $f) {
            if ($f['type'] === 'file') {
                continue;
            }
            $val = data_get($v, 'answers.'.$f['key']);
            if ($val === null || $val === '' || $val === []) {
                continue;
            }
            $answers[$f['key']] = $f['type'] === 'number' ? $val + 0 : (is_array($val) ? array_values($val) : $val);
        }

        $stored = [];
        try {
            DB::transaction(function () use ($plan, $user, $v, $fields, $answers, &$stored) {
                foreach ($plan as $p) {
                    $c = $p['event'];
                    $this->assertCapacity($c, $p['cat'], $p['cats'], $p['teams']);
                    $proof = null;
                    $up = data_get($v, 'bukti');
                    if ($up instanceof UploadedFile && $p['fee'] > 0) {
                        $proof = $this->keep($up, $c, $stored)['path'];
                    }
                    $ans = [];
                    if ($c->competition_type !== 'team') {
                        $ans = $answers;
                        foreach ($fields as $f) {
                            $file = $f['type'] === 'file' ? data_get($v, 'answers.'.$f['key']) : null;
                            if ($file instanceof UploadedFile) {
                                $ans[$f['key']] = $this->keep($file, $c, $stored);
                            }
                        }
                    }
                    $id = DB::table('event_registrations')->insertGetId([
                        'user_id' => $user->id,
                        'event_id' => $c->id,
                        'status' => ($p['fee'] <= 0 && $p['event']->competition_type !== 'team') ? 'terdaftar' : 'menunggu',
                        'participant_category_id' => $p['cat'],
                        'school' => $v['school'] ?? null,
                        'contact_name' => trim($v['contact_name']),
                        'contact_phone' => $v['contact_phone'],
                        'contact_email' => mb_strtolower(trim($v['contact_email'])),
                        'answers' => $ans ? json_encode($ans, JSON_UNESCAPED_UNICODE) : null,
                        'payment_proof' => $proof,
                        'total_fee' => $p['fee'],
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                    foreach ($p['teams'] as $t) {
                        DB::table('registration_teams')->insert([
                            'event_registration_id' => $id,
                            'name' => $t['name'],
                            'participant_category_id' => $t['cat'],
                            'created_at' => now(),
                            'updated_at' => now(),
                        ]);
                    }
                    \App\Support\RegistrationCode::assign((int) $id);
                }
            });
        } catch (\Throwable $e) {
            Storage::disk('local')->delete($stored);
            throw $e instanceof UniqueConstraintViolationException
                ? ValidationException::withMessages(['kegiatan' => 'Anda sudah mendaftar di salah satu kegiatan ini.'])
                : $e;
        }

        $n = count($plan);
        $url = '/events/'.$event->id.'/daftar-rangkaian';
        $this->alert(
            $user,
            $total > 0 ? 'Pendaftaran terkirim' : 'Pendaftaran berhasil',
            $total > 0
                ? 'Pendaftaran Anda di '.$n.' kegiatan "'.$event->title.'" menunggu verifikasi panitia.'
                : 'Anda sudah terdaftar di '.$n.' kegiatan "'.$event->title.'".',
            $url
        );
        $this->alert(
            \App\Models\Institution::find($event->institution_id)?->user,
            'Pendaftar baru',
            trim($v['contact_name']).' mendaftar di '.$n.' kegiatan "'.$event->title.'".',
            '/panel/event/'.$event->id.'/registrasi'
        );

        return redirect($url.'?terkirim=1');
    }

    /** Pendaftaran milik user per kegiatan, untuk layar status. */
    private function registrations(int $userId, $kids, Event $event): array
    {
        $regs = DB::table('event_registrations')->where('user_id', $userId)->whereIn('event_id', $kids->pluck('id'))->get();
        if ($regs->isEmpty()) {
            return [];
        }
        $teams = DB::table('registration_teams')->whereIn('event_registration_id', $regs->pluck('id'))->orderBy('id')->get()->groupBy('event_registration_id');
        $tz = config('app.agenda_timezone', 'Asia/Jakarta');
        // Form tambahan baru terlihat peserta setelah panitia menekan "Kirim ke peserta".
        $sent = DB::table('events')->where('id', $event->id)->value('form_sent_at') !== null;
        $fields = $sent ? array_values(array_filter(FormFields::all($event), fn ($f) => empty($f['archived']))) : [];

        return $regs->map(function ($r) use ($kids, $teams, $tz, $fields) {
            $c = $kids->firstWhere('id', $r->event_id);
            $isTeam = $c && $c->competition_type === 'team';
            $names = $c ? $this->categories($c)->pluck('name', 'id') : collect();
            $size = $isTeam ? max(1, (int) $c->team_size) : 1;
            $vals = [];
            foreach ((json_decode((string) $r->followup_answers, true) ?: []) as $k => $v) {
                $vals[$k] = (is_array($v) && isset($v['path'])) ? ['file' => true, 'name' => $v['name'] ?? 'berkas'] : $v;
            }

            return [
                'event_id' => (int) $r->event_id,
                'title' => $c?->title,
                'status' => (string) $r->status,
                'note' => $r->review_note,
                'amount' => (int) $r->total_fee,
                'at' => \Illuminate\Support\Carbon::parse($r->created_at)->setTimezone($tz)->format('d M Y H:i'),
                'category' => $names->get($r->participant_category_id),
                'is_team' => $isTeam,
                'size' => $size,
                'reg_id' => (int) $r->id,
                'completed' => $r->completed_at !== null,
                'values' => (object) $vals,
                'fields' => array_map(fn ($f) => [
                    'key' => $f['key'], 'label' => $f['label'], 'type' => $f['type'], 'required' => $f['required'], 'options' => $f['options'],
                ], $fields),
                'teams' => $teams->get($r->id, collect())->map(function ($t) use ($names, $size) {
                    $m = is_string($t->members) ? (json_decode($t->members, true) ?: []) : (array) $t->members;

                    return [
                        'id' => (int) $t->id,
                        'name' => $t->name,
                        'category' => $names->get($t->participant_category_id),
                        'status' => (string) ($t->status ?: 'menunggu'),
                        'note' => $t->review_note,
                        'members' => array_values(array_pad(array_map(fn ($x) => ['name' => (string) ($x['name'] ?? ''), 'phone' => (string) ($x['phone'] ?? '')], $m), $size, ['name' => '', 'phone' => ''])),
                    ];
                })->values(),
            ];
        })->values()->all();
    }

    /** Simpan data anggota tim (untuk tim) dan form tambahan panitia, sekaligus. */
    public function saveData(Request $request, Event $event, int $reg): RedirectResponse
    {
        $this->guard($event);
        $r = DB::table('event_registrations')->where('id', $reg)->where('user_id', $request->user()->id)->first();
        abort_unless($r, 404);
        $c = Event::findOrFail($r->event_id);
        abort_unless($c->parent_id === $event->id, 404);
        $isTeam = $c->competition_type === 'team';
        $sent = DB::table('events')->where('id', $event->id)->value('form_sent_at') !== null;
        $fields = $sent ? array_values(array_filter(FormFields::all($event), fn ($f) => empty($f['archived']))) : [];

        $ok = [];
        if ($isTeam) {
            $ok = DB::table('registration_teams')->where('event_registration_id', $r->id)->where('status', 'terdaftar')->pluck('id')->map(fn ($i) => (int) $i)->all();
            if (! $ok) {
                throw ValidationException::withMessages(['members' => 'Data baru bisa diisi setelah tim disetujui panitia.']);
            }
        } else {
            abort_unless($r->status === 'terdaftar' && count($fields) > 0, 404);
        }

        $size = max(1, (int) $c->team_size);
        $old = json_decode((string) $r->followup_answers, true) ?: [];
        [$frules, $fmsgs, $fnames] = FormFields::rules($fields, $old);
        $rules = $frules;
        $msgs = $fmsgs;
        if ($isTeam) {
            $rules = array_merge($rules, [
                'teams' => ['required', 'array', 'min:1'],
                'teams.*.id' => ['required', 'integer', \Illuminate\Validation\Rule::in($ok)],
                'teams.*.members' => ['required', 'array', 'size:'.$size],
                'teams.*.members.*.name' => ['required', 'string', 'max:120'],
                'teams.*.members.*.phone' => ['nullable', 'string', 'max:25', 'regex:/^[0-9+\-\s]*$/'],
            ]);
            $msgs = array_merge($msgs, [
                'teams.*.members.*.name.required' => 'Nama anggota wajib diisi.',
                'teams.*.members.*.phone.regex' => 'Nomor WhatsApp hanya boleh angka.',
            ]);
        }
        $v = $request->validate($rules, $msgs, $fnames);

        $answers = $old;
        $stored = [];
        $replaced = [];
        try {
            DB::transaction(function () use ($v, $fields, $r, $c, $isTeam, &$answers, &$stored, &$replaced) {
                if ($isTeam) {
                    foreach ($v['teams'] as $t) {
                        $out = array_map(fn ($m) => ['name' => trim($m['name']), 'phone' => trim((string) ($m['phone'] ?? ''))], array_values($t['members']));
                        DB::table('registration_teams')->where('id', (int) $t['id'])->where('event_registration_id', $r->id)
                            ->update(['members' => json_encode($out, JSON_UNESCAPED_UNICODE), 'updated_at' => now()]);
                    }
                }
                foreach ($fields as $f) {
                    $key = $f['key'];
                    $val = data_get($v, 'answers.'.$key);
                    if ($f['type'] === 'file') {
                        if ($val instanceof UploadedFile) {
                            if (isset($answers[$key]['path'])) {
                                $replaced[] = $answers[$key]['path'];
                            }
                            $answers[$key] = $this->keep($val, $c, $stored);
                        }

                        continue;
                    }
                    if ($val === null || $val === '' || $val === []) {
                        unset($answers[$key]);

                        continue;
                    }
                    $answers[$key] = $f['type'] === 'number' ? $val + 0 : (is_array($val) ? array_values($val) : $val);
                }
                DB::table('event_registrations')->where('id', $r->id)->update([
                    'followup_answers' => $answers ? json_encode($answers, JSON_UNESCAPED_UNICODE) : null,
                    'completed_at' => $r->completed_at ?? now(),
                    'updated_at' => now(),
                ]);
            });
        } catch (\Throwable $e) {
            Storage::disk('local')->delete($stored);
            throw $e;
        }
        foreach ($replaced as $pth) {
            if (str_starts_with($pth, 'form-registrations/'.$c->id.'/')) {
                Storage::disk('local')->delete($pth);
            }
        }

        return back();
    }

    /** Form tambahan untuk anggota tim yang sudah menerima undangan (muncul setelah panitia mengirim form). */
    private function memberForms(int $userId, Event $event): array
    {
        if (DB::table('events')->where('id', $event->id)->value('form_sent_at') === null) {
            return [];
        }
        $fields = array_values(array_filter(FormFields::all($event), fn ($f) => empty($f['archived'])));
        if (! $fields) {
            return [];
        }
        $out = array_map(fn ($f) => [
            'key' => $f['key'], 'label' => $f['label'], 'type' => $f['type'], 'required' => $f['required'], 'options' => $f['options'],
        ], $fields);

        return DB::table('team_invitations as i')
            ->join('registration_teams as t', 't.id', '=', 'i.registration_team_id')
            ->join('events as c', 'c.id', '=', 'i.event_id')
            ->where('i.user_id', $userId)->where('i.status', 'diterima')
            ->where('c.parent_id', $event->id)->where('t.status', 'terdaftar')
            ->orderBy('i.id')
            ->get(['i.registration_team_id', 'i.answers', 'i.completed_at', 't.name as team', 'c.title'])
            ->map(fn ($r) => [
                'team_id' => (int) $r->registration_team_id,
                'team' => (string) $r->team,
                'title' => $r->title,
                'completed' => $r->completed_at !== null,
                'values' => (object) RegistrationForm::publicAnswers($r->answers),
                'fields' => $out,
            ])->values()->all();
    }

    /** Anggota tim mengisi sendiri form tambahan dari panitia (jawaban tersimpan per anggota). */
    public function saveMemberData(Request $request, Event $event, int $team): RedirectResponse
    {
        $this->guard($event);
        $inv = DB::table('team_invitations as i')
            ->join('registration_teams as t', 't.id', '=', 'i.registration_team_id')
            ->join('events as c', 'c.id', '=', 'i.event_id')
            ->where('i.registration_team_id', $team)->where('i.user_id', $request->user()->id)->where('i.status', 'diterima')
            ->where('c.parent_id', $event->id)->where('t.status', 'terdaftar')
            ->first(['i.id', 'i.event_id', 'i.answers', 'i.completed_at']);
        abort_unless($inv, 404);

        $sent = DB::table('events')->where('id', $event->id)->value('form_sent_at') !== null;
        $fields = $sent ? array_values(array_filter(FormFields::all($event), fn ($f) => empty($f['archived']))) : [];
        abort_unless(count($fields) > 0, 404);

        $c = Event::findOrFail($inv->event_id);
        $old = json_decode((string) $inv->answers, true) ?: [];
        [$rules, $msgs, $names] = FormFields::rules($fields, $old);
        $v = $request->validate($rules, $msgs, $names);

        $answers = $old;
        $stored = [];
        $replaced = [];
        try {
            foreach ($fields as $f) {
                $key = $f['key'];
                $val = data_get($v, 'answers.'.$key);
                if ($f['type'] === 'file') {
                    if ($val instanceof UploadedFile) {
                        if (isset($answers[$key]['path'])) {
                            $replaced[] = $answers[$key]['path'];
                        }
                        $answers[$key] = $this->keep($val, $c, $stored);
                    }

                    continue;
                }
                if ($val === null || $val === '' || $val === []) {
                    unset($answers[$key]);

                    continue;
                }
                $answers[$key] = $f['type'] === 'number' ? $val + 0 : (is_array($val) ? array_values($val) : $val);
            }
            DB::table('team_invitations')->where('id', $inv->id)->update([
                'answers' => $answers ? json_encode($answers, JSON_UNESCAPED_UNICODE) : null,
                'completed_at' => $inv->completed_at ?? now(),
                'updated_at' => now(),
            ]);
        } catch (\Throwable $e) {
            Storage::disk('local')->delete($stored);
            throw $e;
        }
        foreach ($replaced as $pth) {
            if (str_starts_with($pth, 'form-registrations/'.$c->id.'/')) {
                Storage::disk('local')->delete($pth);
            }
        }

        return back();
    }

    /** Satu email hanya boleh satu kategori di tiap kegiatan. */
    private function assertEmailCategory(Event $c, array $emails, int $catId, $cats): void
    {
        $emails = array_values(array_unique(array_filter(array_map(fn ($e) => mb_strtolower(trim((string) $e)), $emails))));
        if (! $emails) {
            return;
        }
        $rows = DB::table('event_registrations as r')
            ->leftJoin('registration_teams as t', 't.event_registration_id', '=', 'r.id')
            ->where('r.event_id', $c->id)
            ->whereNotIn('r.status', self::CLOSED)
            ->whereRaw('lower(r.contact_email) in ('.implode(',', array_fill(0, count($emails), '?')).')', $emails)
            ->get(['r.participant_category_id as rc', 't.participant_category_id as tc']);
        foreach ($rows as $row) {
            $have = (int) ($row->tc ?: $row->rc);
            if ($have > 0 && $have !== $catId) {
                $name = $cats->firstWhere('id', $have)->name ?? 'lain';
                throw ValidationException::withMessages(['kegiatan' => 'Email ini sudah terdaftar di "'.$c->title.'" untuk kategori '.$name.'. Satu email hanya boleh satu kategori di tiap kegiatan.']);
            }
        }
    }

    /** Selesai bila semua pendaftaran akun ini disetujui dan semua tim aktifnya lengkap (App\Support\TeamCompleteness). */
    private function allDone(int $userId, Event $event): bool
    {
        $ok = ['terdaftar', 'disetujui', 'lunas'];
        $regs = DB::table('event_registrations')->where('user_id', $userId)
            ->whereIn('event_id', $this->kids($event)->pluck('id'))->get()
            ->reject(fn ($r) => in_array($r->status, self::CLOSED, true));
        if ($regs->isEmpty()) {
            return false;
        }
        $teams = DB::table('registration_teams')->whereIn('event_registration_id', $regs->pluck('id'))->get()
            ->groupBy('event_registration_id');
        $stats = \App\Support\TeamCompleteness::stats($teams->flatten(1)->pluck('id')->all());
        foreach ($regs as $r) {
            if (! in_array($r->status, $ok, true)) {
                return false;
            }
            foreach ($teams->get($r->id, collect()) as $t) {
                if (in_array($t->status, self::CLOSED, true)) {
                    continue;
                }
                if (! in_array($t->status ?: $r->status, $ok, true) || ! ($stats[$t->id]['complete'] ?? false)) {
                    return false;
                }
            }
        }

        return true;
    }

    private function guard(Event $event): void
    {
        abort_unless(
            $event->parent_id === null
            && $event->status === Event::PUBLISHED
            && $event->registration_method === 'transfer_manual'
            && $event->children()->exists(),
            404
        );
    }

    private function kids(Event $event)
    {
        return $event->children()->where('status', Event::PUBLISHED)->orderBy('sub_order')->orderBy('id')->get();
    }

    private function bank(Event $event, $kids): ?array
    {
        $kid = $kids->first(fn ($c) => $c->bank_account_number);
        $number = $event->bank_account_number ?: $kid?->bank_account_number;
        if (! $number) {
            return null;
        }

        return [
            'name' => $event->bank_name ?: $kid?->bank_name,
            'number' => $number,
            'holder' => $event->bank_account_name ?: $kid?->bank_account_name,
        ];
    }

    private function categories(Event $c)
    {
        return DB::table('event_participant_categories')->where('event_id', $c->id)->orderBy('id')
            ->get(['id', 'name', 'competition_name', 'quota']);
    }

    /** state: mine (sudah daftar) | open (bisa dicentang) | special (form khusus) | closed */
    private function describe(Event $c, ?string $mine, Event $parent): array
    {
        $state = 'open';
        $reason = null;
        if ($mine) {
            $state = 'mine';
        } elseif ($c->registration_method !== 'transfer_manual') {
            $state = 'closed';
            $reason = 'Tidak tersedia lewat transfer manual.';
        } elseif ($r = $this->closedReason($c)) {
            $state = 'closed';
            $reason = $r;
        }

        return [
            'id' => $c->id,
            'title' => $c->title,
            'slug' => $c->slug,
            'poster' => $c->posterUrl() ?: $parent->posterUrl(),
            'starts_at' => $c->starts_at?->toDateString(),
            'ends_at' => $c->ends_at?->toDateString(),
            'location' => $c->location,
            'fee' => (int) $c->registration_fee,
            'state' => $state,
            'reason' => $reason,
            'team' => $c->competition_type === 'team',
            'size' => $c->competition_type === 'team' ? max(1, (int) $c->team_size) : 1,
            'status' => $mine,
            'categories' => $this->categories($c)->map(fn ($k) => ['id' => $k->id, 'name' => $k->name, 'label' => $k->competition_name ?: $k->name])->values(),
        ];
    }

    private function closedReason(Event $c): ?string
    {
        if ($c->participantRegistrationLocked()) {
            return 'Pendaftaran ditutup karena penilaian sudah dimulai.';
        }
        $state = $c->registrationState();
        if ($state === 'belum_dibuka') {
            return 'Pendaftaran belum dibuka.';
        }
        if ($state === 'ditutup') {
            return 'Pendaftaran sudah ditutup.';
        }
        $quota = (int) $c->participant_quota;
        if ($quota > 0 && $this->used($c) >= $quota) {
            return 'Kuota sudah penuh.';
        }

        return null;
    }

    private function used(Event $c, ?int $catId = null): int
    {
        if ($c->competition_type === 'team') {
            $q = DB::table('registration_teams as t')
                ->join('event_registrations as r', 'r.id', '=', 't.event_registration_id')
                ->where('r.event_id', $c->id)->whereNotIn('r.status', self::CLOSED)->whereNotIn('t.status', self::CLOSED);
            if ($catId) {
                $q->where('t.participant_category_id', $catId);
            }

            return $q->count();
        }
        $q = DB::table('event_registrations')->where('event_id', $c->id)->whereNotIn('status', self::CLOSED);
        if ($catId) {
            $q->where('participant_category_id', $catId);
        }

        return $q->count();
    }

    private function assertCapacity(Event $c, ?int $catId, $cats, array $teams = []): void
    {
        $want = $c->competition_type === 'team' ? max(1, count($teams)) : 1;
        $quota = (int) $c->participant_quota;
        if ($quota > 0 && $this->used($c) + $want > $quota) {
            throw ValidationException::withMessages(['kegiatan' => 'Kuota "'.$c->title.'" sudah penuh.']);
        }
        $perCat = $c->competition_type === 'team' ? array_count_values(array_filter(array_column($teams, 'cat'))) : ($catId ? [$catId => 1] : []);
        foreach ($perCat as $cid => $nn) {
            $cat = $cats->firstWhere('id', $cid);
            if ($cat && (int) $cat->quota > 0 && $this->used($c, (int) $cid) + $nn > (int) $cat->quota) {
                throw ValidationException::withMessages(['kegiatan' => 'Kuota kategori '.$cat->name.' di "'.$c->title.'" sudah penuh.']);
            }
        }
    }

    private function keep(UploadedFile $file, Event $event, array &$stored): array
    {
        $ext = strtolower((string) ($file->guessExtension() ?: $file->getClientOriginalExtension()));
        $ext = $ext === 'jpeg' ? 'jpg' : $ext;
        abort_unless(in_array($ext, ['jpg', 'png', 'webp', 'pdf'], true), 422);
        $path = $file->storeAs('form-registrations/'.$event->id, Str::random(40).'.'.$ext, 'local');
        $stored[] = $path;

        return ['path' => $path];
    }

    private function alert(?object $to, string $title, string $message, string $url): void
    {
        try {
            $to?->notify(new AdminAlert($title, $message, $url));
        } catch (\Throwable $e) {
            report($e);
        }
    }
}
