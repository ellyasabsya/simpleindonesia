<?php

namespace App\Http\Controllers;

use App\Mail\TeamInvitationMail;
use App\Models\Event;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/** Undangan peserta ke slot tim lewat email. Tim harus sudah disetujui panitia. */
class TeamInvitationController extends Controller
{
    private const LIVE = ['menunggu', 'diterima'];

    private const SAMA = 'Satu peserta hanya boleh sekali di lomba dan kategori yang sama.';

    private function team(Request $request, Event $event, int $team): object
    {
        $t = DB::table('registration_teams as t')
            ->join('event_registrations as r', 'r.id', '=', 't.event_registration_id')
            ->join('events as c', 'c.id', '=', 'r.event_id')
            ->where('t.id', $team)
            ->where('r.user_id', $request->user()->id)
            ->where('c.parent_id', $event->id)
            ->where('c.competition_type', 'team')
            ->first(['t.id', 't.name', 't.status', 't.members', 't.participant_category_id as cat', 'r.event_id', 'c.title', 'c.team_size']);
        abort_unless($t, 404);

        return $t;
    }

    public function index(Request $request, Event $event, int $team): JsonResponse
    {
        $t = $this->team($request, $event, $team);
        $size = max(1, (int) $t->team_size);
        $rows = DB::table('team_invitations as i')
            ->leftJoin('users as u', 'u.id', '=', 'i.user_id')
            ->where('i.registration_team_id', $t->id)->whereIn('i.status', self::LIVE)
            ->get(['i.slot', 'i.status', 'i.email', 'u.name'])->keyBy('slot');
        $slots = [];
        for ($n = 1; $n <= $size; $n++) {
            $r = $rows->get($n);
            $slots[] = ['slot' => $n, 'status' => $r->status ?? 'kosong', 'email' => $r->email ?? null, 'name' => $r->name ?? null];
        }

        return response()->json(['approved' => $t->status === 'terdaftar', 'slots' => $slots]);
    }

    public function store(Request $request, Event $event, int $team): RedirectResponse
    {
        $t = $this->team($request, $event, $team);
        if ($t->status !== 'terdaftar') {
            throw ValidationException::withMessages(['email' => 'Peserta baru bisa diundang setelah tim disetujui panitia.']);
        }
        $size = max(1, (int) $t->team_size);
        $v = $request->validate([
            'slot' => ['required', 'integer', 'min:1', 'max:'.$size],
            'email' => ['required', 'email:rfc', 'max:150'],
        ], [
            'email.required' => 'Isi email peserta.',
            'email.email' => 'Format email belum benar.',
            'slot.*' => 'Slot tidak valid.',
        ]);
        $email = mb_strtolower(trim($v['email']));
        $slot = (int) $v['slot'];
        $cat = (int) ($t->cat ?? 0);

        if (DB::table('team_invitations')->where('registration_team_id', $t->id)->where('slot', $slot)->whereIn('status', self::LIVE)->exists()) {
            throw ValidationException::withMessages(['email' => 'Slot ini sudah terisi. Batalkan undangan lama dulu bila ingin mengganti.']);
        }

        $account = DB::table('users')->whereRaw('lower(email) = ?', [$email])->first(['id']);
        $clash = DB::table('team_invitations')
            ->where('event_id', $t->event_id)->where('participant_category_id', $cat)->whereIn('status', self::LIVE)
            ->where(function ($q) use ($email, $account) {
                $q->where('email', $email);
                if ($account) {
                    $q->orWhere('user_id', $account->id);
                }
            })->first(['registration_team_id']);
        if ($clash) {
            throw ValidationException::withMessages(['email' => $this->clashMessage($t, $cat, (int) $clash->registration_team_id === (int) $t->id)]);
        }

        \App\Support\ParticipantRules::assertEmailNotJudge((int) $t->event_id, (string) $email, 'email');
        $token = Str::random(48);
        try {
            DB::table('team_invitations')->insert([
                'registration_team_id' => $t->id,
                'event_id' => $t->event_id,
                'participant_category_id' => $cat,
                'slot' => $slot,
                'email' => $email,
                'user_id' => $account->id ?? null,
                'token' => $token,
                'status' => 'menunggu',
                'invited_by' => $request->user()->id,
                'active_key' => 't'.$t->id.'s'.$slot,
                'person_key' => 'e'.$t->event_id.'c'.$cat.':'.$email,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        } catch (UniqueConstraintViolationException $e) {
            throw ValidationException::withMessages(['email' => 'Slot sudah terisi atau email ini sudah terdaftar di lomba dan kategori ini. '.self::SAMA]);
        }

        if ($account) {
            try {
                \App\Models\User::find($account->id)?->notify(new \App\Notifications\AdminAlert(
                    'Undangan jadi peserta tim',
                    'Anda diundang ke tim "'.$t->name.'" di lomba "'.$t->title.'". Buka untuk menerima atau menolak.',
                    '/dashboard?tab=undangan'
                ));
            } catch (\Throwable $e) {
                report($e);
            }
        }

        try {
            Mail::to($email)->send(new TeamInvitationMail($t->name, $t->title, (string) $request->user()->name, url('/undangan/'.$token)));
        } catch (\Throwable $e) {
            report($e);

            return back()->with('invite_warning', 'Undangan tersimpan, tetapi email gagal terkirim. Batalkan lalu undang ulang, atau cek pengaturan email.');
        }

        return back();
    }

    /** Cek apakah email sudah punya akun SIMPLE (hanya untuk pemilik tim). */
    public function lookup(Request $request, Event $event, int $team): JsonResponse
    {
        $this->team($request, $event, $team);
        $email = mb_strtolower(trim((string) $request->query('email')));
        if (! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            return response()->json(['status' => 'invalid']);
        }
        if (mb_strtolower((string) $request->user()->email) === $email) {
            return response()->json(['status' => 'self']);
        }
        $has = DB::table('users')->whereRaw('lower(email) = ?', [$email])->exists();

        return response()->json(['status' => $has ? 'akun' : 'tanpa_akun']);
    }

    public function cancel(Request $request, Event $event, int $team, int $slot): RedirectResponse
    {
        $t = $this->team($request, $event, $team);
        $n = DB::table('team_invitations')->where('registration_team_id', $t->id)->where('slot', $slot)->where('status', 'menunggu')->delete();
        if (! $n) {
            throw ValidationException::withMessages(['email' => 'Undangan yang sudah diterima tidak bisa dibatalkan. Hubungi panitia untuk mengeluarkan peserta.']);
        }

        return back();
    }

    /** Halaman konfirmasi undangan (tidak mengubah data, aman dari pemindai email). */
    public function show(Request $request, string $token): RedirectResponse|Response
    {
        $i = $this->invite($token);
        $mine = mb_strtolower((string) $request->user()->email) === $i->email;
        if ($i->status !== 'menunggu') {
            return $this->page('Undangan tidak berlaku', '<p>Undangan ini sudah '.e($i->status === 'diterima' ? 'diterima' : 'ditutup').'.</p>');
        }
        if (! $mine) {
            return $this->page('Akun tidak cocok', '<p>Undangan ini ditujukan untuk <b>'.e($i->email).'</b>, sedangkan Anda masuk sebagai <b>'.e($request->user()->email).'</b>. Keluar lalu masuk (atau daftar) dengan email yang diundang.</p>');
        }
        return redirect('/dashboard?tab=undangan');
        $csrf = csrf_field()->toHtml();
        $form = '<form method="POST" action="'.e(url('/undangan/'.$token.'/terima')).'">'.$csrf.'<button style="background:#2563eb;color:#fff;border:0;padding:12px 20px;border-radius:10px;font-weight:bold">Terima undangan</button></form>'
            .'<form method="POST" action="'.e(url('/undangan/'.$token.'/tolak')).'" style="margin-top:10px">'.$csrf.'<button style="background:#fff;border:1px solid #cbd5e1;padding:10px 20px;border-radius:10px">Tolak</button></form>';

        return $this->page('Undangan peserta', '<p>Anda diundang ke tim <b>'.e($i->team_name).'</b> di lomba <b>'.e($i->event_title).'</b>.</p>'.$form);
    }

    public function accept(Request $request, string $token): RedirectResponse
    {
        $i = $this->invite($token);
        $user = $request->user();
        $back = redirect('/dashboard?tab=undangan');
        if ($i->status !== 'menunggu' || mb_strtolower((string) $user->email) !== $i->email) {
            return $back->with('error', 'Undangan tidak berlaku atau bukan untuk akun ini.');
        }
        if (\App\Support\ParticipantRules::isJudge((int) $user->id, (int) $i->event_id)) {
            return $back->with('error', \App\Support\ParticipantRules::JUDGE_MSG);
        }
        if ($i->team_status !== 'terdaftar') {
            return $back->with('error', 'Tim ini tidak lagi berstatus disetujui, jadi undangan tidak bisa diterima.');
        }

        $err = null;
        DB::transaction(function () use ($i, $user, &$err) {
            $dup = DB::table('team_invitations')->where('event_id', $i->event_id)->where('participant_category_id', $i->participant_category_id)
                ->where('user_id', $user->id)->where('status', 'diterima')->where('id', '!=', $i->id)->exists();
            if ($dup) {
                $err = 'Anda sudah terdaftar di lomba dan kategori ini lewat tim lain. '.self::SAMA;

                return;
            }
            DB::table('team_invitations')->where('id', $i->id)->update(['status' => 'diterima', 'user_id' => $user->id, 'accepted_at' => now(), 'updated_at' => now()]);
            $m = is_string($i->members) ? (json_decode($i->members, true) ?: []) : (array) $i->members;
            $size = max(1, (int) $i->team_size);
            for ($n = 0; $n < $size; $n++) {
                $m[$n] = $m[$n] ?? ['name' => '', 'phone' => ''];
            }
            $m[$i->slot - 1] = ['name' => (string) $user->name, 'phone' => (string) ($user->phone ?? '')];
            ksort($m);
            DB::table('registration_teams')->where('id', $i->registration_team_id)->update(['members' => json_encode(array_values($m), JSON_UNESCAPED_UNICODE), 'updated_at' => now()]);
        });
        if ($err) {
            return $back->with('error', $err);
        }

        try {
            \App\Support\TeamMemberCodes::ensureTeams([(int) $i->registration_team_id]);
        } catch (\Throwable $e) {
            report($e);
        }

        $pe = \App\Models\Event::find($i->parent_id);
        if ($pe && DB::table('events')->where('id', $pe->id)->value('form_sent_at') !== null
            && collect(\App\Support\FormFields::all($pe))->contains(fn ($f) => empty($f['archived']))) {
            try {
                $user->notify(new \App\Notifications\AdminAlert(
                    'Lengkapi data pendaftaran',
                    'Panitia "'.$i->event_title.'" meminta Anda mengisi form data tambahan.',
                    '/events/'.$pe->id.'/daftar-rangkaian'
                ));
            } catch (\Throwable $e) {
                report($e);
            }
        }

        return redirect('/events/'.$i->parent_id.'/daftar-rangkaian?undangan=diterima');
    }

    public function decline(Request $request, string $token): RedirectResponse
    {
        $i = $this->invite($token);
        if ($i->status === 'menunggu' && mb_strtolower((string) $request->user()->email) === $i->email) {
            DB::table('team_invitations')->where('id', $i->id)->update(['status' => 'ditolak', 'active_key' => null, 'person_key' => null, 'updated_at' => now()]);

            return redirect('/dashboard?tab=undangan')->with('success', 'Undangan ditolak.');
        }

        return redirect('/dashboard?tab=undangan')->with('error', 'Undangan tidak berlaku atau bukan untuk akun ini.');
    }

    private function invite(string $token): object
    {
        $i = DB::table('team_invitations as i')
            ->join('registration_teams as t', 't.id', '=', 'i.registration_team_id')
            ->join('events as c', 'c.id', '=', 'i.event_id')
            ->where('i.token', $token)
            ->first(['i.*', 't.name as team_name', 't.status as team_status', 't.members', 'c.title as event_title', 'c.team_size', 'c.parent_id']);
        abort_unless($i, 404);

        return $i;
    }

    private function clashMessage(object $t, int $cat, bool $sameTeam): string
    {
        if ($sameTeam) {
            return 'Email ini sudah diundang di tim ini.';
        }
        $name = $cat ? DB::table('event_participant_categories')->where('id', $cat)->value('name') : null;

        return 'Email ini sudah terdaftar di lomba "'.$t->title.'"'.($name ? ' kategori '.$name : '').' lewat tim lain. '.self::SAMA;
    }

    private function page(string $title, string $body): Response
    {
        return response('<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'.e($title).'</title></head>'
            .'<body style="font-family:Arial,sans-serif;background:#f1f5f9;margin:0;padding:24px"><div style="max-width:480px;margin:40px auto;background:#fff;border-radius:20px;padding:28px;color:#0f172a">'
            .'<h2 style="margin-top:0">'.e($title).'</h2>'.$body.'<p style="margin-top:24px"><a href="/" style="color:#2563eb">Ke beranda</a></p></div></body></html>');
    }
}
