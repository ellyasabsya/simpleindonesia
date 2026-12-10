<?php

namespace App\Http\Controllers\Panel;

use App\Models\Event;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class GamesController extends EventScopedController
{
    public function index(Event $event)
    {
        return $this->render('panel/events/games', $event, ['eventId' => $event->id,
            'packs' => $this->packs($event)]);
    }

    public function polling(Request $request, Event $event)
    {
        $this->guard($request);
        $q = $this->questions($event)->where('q.is_active', true)->first(['q.id', 'q.question', 'q.show_results', 'q.closes_at']);
        $active = null;
        if ($q) {
            $show = (bool) $q->show_results;
            $votes = DB::table('live_poll_answers as a')->join('live_poll_responses as r', 'r.id', '=', 'a.live_poll_response_id')
                ->where('r.live_poll_question_id', $q->id)->selectRaw('a.live_poll_option_id as o, count(*) as n')
                ->groupBy('a.live_poll_option_id')->pluck('n', 'o');
            $active = [
                'id' => $q->id,
                'question' => $q->question,
                'showResults' => $show,
                'remaining' => \App\Http\Controllers\LivePollController::left($q->closes_at),
                'total' => DB::table('live_poll_responses')->where('live_poll_question_id', $q->id)->count(),
                'options' => DB::table('live_poll_options')->where('live_poll_question_id', $q->id)->orderBy('id')->get()
                    ->map(fn ($o) => ['id' => $o->id, 'label' => $o->label, 'votes' => $show ? (int) ($votes[$o->id] ?? 0) : null]),
            ];
        }

        return $this->render('panel/events/games-polling', $event, ['eventId' => $event->id, 'eventTitle' => $event->title, 'active' => $active,
            'players' => $this->players($event)->map(fn ($u) => ['id' => $u->id, 'name' => $u->name, 'avatar' => $u->avatar, 'joined' => $u->joined_at, 'answered' => (int) $u->answered]),
            'isPublic' => (bool) DB::table('live_poll_settings')->where('event_id', $event->id)->value('is_public'),
            'ids' => $this->questions($event)->orderBy('p.id')->orderBy('q.id')->pluck('q.id'),
            'packOf' => $this->questions($event)->get(['q.id as qid', 'p.id as pack'])->pluck('pack', 'qid'),
            'packs' => $this->packs($event)]);
    }

    public function results(Request $request, Event $event, int $question)
    {
        $this->guard($request);
        abort_unless($this->questions($event)->where('q.id', $question)->where('q.is_active', true)->exists(), 404);
        $now = (bool) DB::table('live_poll_questions')->where('id', $question)->value('show_results');
        DB::table('live_poll_questions')->where('id', $question)->update(['show_results' => ! $now]);

        return back();
    }

    public function manage(Request $request, Event $event)
    {
        $this->guard($request);
        $polls = DB::table('live_polls')->where('event_id', $event->id)->orderByDesc('id')->get(['id', 'title']);
        $questions = DB::table('live_poll_questions')->whereIn('live_poll_id', $polls->pluck('id'))->orderBy('id')->get();
        $options = DB::table('live_poll_options')->whereIn('live_poll_question_id', $questions->pluck('id'))->orderBy('id')->get()->groupBy('live_poll_question_id');

        return $this->render('panel/events/games-polling-manage', $event, [
            'eventId' => $event->id,
            'polls' => $polls->map(fn ($p) => [
                'id' => $p->id,
                'title' => $p->title,
                'questions' => $questions->where('live_poll_id', $p->id)->map(fn ($q) => [
                    'id' => $q->id,
                    'question' => $q->question,
                    'type' => $q->type,
                    'active' => (bool) $q->is_active,
                    'options' => ($options[$q->id] ?? collect())->pluck('label')->values(),
                ])->values(),
            ])->values(),
        ]);
    }

    public function storePoll(Request $request, Event $event)
    {
        $this->guard($request);
        $data = $request->validate(['title' => ['required', 'string', 'max:150']]);
        DB::table('live_polls')->insert($data + ['event_id' => $event->id, 'created_at' => now(), 'updated_at' => now()]);

        return back();
    }

    public function storeQuestion(Request $request, Event $event, int $poll)
    {
        $this->guard($request);
        abort_unless(DB::table('live_polls')->where('id', $poll)->where('event_id', $event->id)->exists(), 404);
        [$data, $options] = $this->input($request);

        DB::transaction(function () use ($poll, $data, $options) {
            $id = DB::table('live_poll_questions')->insertGetId([
                'live_poll_id' => $poll, 'question' => $data['question'], 'type' => $data['type'],
                'created_at' => now(), 'updated_at' => now(),
            ]);
            DB::table('live_poll_options')->insert(array_map(fn ($o) => ['live_poll_question_id' => $id, 'label' => $o], $options));
        });

        return back();
    }

    public function destroyPoll(Request $request, Event $event, int $poll)
    {
        $this->guard($request);
        abort_unless(DB::table('live_polls')->where('id', $poll)->where('event_id', $event->id)->delete(), 404);

        return back();
    }

    public function update(Request $request, Event $event, int $question)
    {
        $this->guard($request);
        abort_unless($this->questions($event)->where('q.id', $question)->exists(), 404);
        [$data, $options] = $this->input($request);
        if (DB::table('live_poll_responses')->where('live_poll_question_id', $question)->exists()) {
            throw ValidationException::withMessages(['options' => 'Pertanyaan yang sudah dijawab tidak bisa diubah.']);
        }

        DB::transaction(function () use ($question, $data, $options) {
            DB::table('live_poll_questions')->where('id', $question)
                ->update(['question' => $data['question'], 'type' => $data['type'], 'updated_at' => now()]);
            DB::table('live_poll_options')->where('live_poll_question_id', $question)->delete();
            DB::table('live_poll_options')->insert(array_map(fn ($o) => ['live_poll_question_id' => $question, 'label' => $o], $options));
        });

        return back();
    }

    private function input(Request $request): array
    {
        $data = $request->validate([
            'question' => ['required', 'string', 'max:300'],
            'type' => ['required', Rule::in(['single', 'multiple', 'boolean'])],
            'options' => ['nullable', 'array', 'max:8'],
            'options.*' => ['required', 'string', 'max:150', 'distinct'],
        ]);
        $options = $data['type'] === 'boolean' ? ['Benar', 'Salah'] : array_values($data['options'] ?? []);
        if (count($options) < 2) {
            throw ValidationException::withMessages(['options' => 'Isi minimal 2 pilihan jawaban.']);
        }

        return [$data, $options];
    }

    public function timer(Request $request, Event $event, int $question)
    {
        $this->guard($request);
        abort_unless($this->questions($event)->where('q.id', $question)->where('q.is_active', true)->exists(), 404);
        $data = $request->validate(['seconds' => ['nullable', 'integer', Rule::in([0, 10, 20, 30, 60, 120])]]);
        $seconds = $data['seconds'] ?? null;
        DB::table('live_poll_questions')->where('id', $question)
            ->update(['closes_at' => $seconds === null ? null : now()->addSeconds((int) $seconds)]);

        return back();
    }

    public function export(Request $request, Event $event)
    {
        $this->guard($request);
        $rows = DB::table('live_poll_options as o')
            ->join('live_poll_questions as q', 'q.id', '=', 'o.live_poll_question_id')
            ->join('live_polls as p', 'p.id', '=', 'q.live_poll_id')
            ->where('p.event_id', $event->id)
            ->orderBy('p.id')->orderBy('q.id')->orderBy('o.id')
            ->selectRaw('p.title, q.question, o.label, q.created_at,
                (select count(*) from live_poll_answers a where a.live_poll_option_id = o.id) as votes,
                (select count(*) from live_poll_responses r where r.live_poll_question_id = q.id) as total')
            ->get();
        $safe = fn ($v) => preg_match('/^[=+\-@\t\r]/', (string) $v) ? "'".$v : (string) $v;

        return response()->streamDownload(function () use ($rows, $safe) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, ['Polling', 'Pertanyaan', 'Pilihan', 'Suara', 'Persen', 'Total penjawab', 'Dibuat']);
            foreach ($rows as $r) {
                fputcsv($out, [$safe($r->title), $safe($r->question), $safe($r->label), $r->votes,
                    $r->total ? round($r->votes / $r->total * 100, 1) : 0, $r->total, $r->created_at]);
            }
            fclose($out);
        }, "hasil-polling-{$event->id}.csv", ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    public function toggle(Request $request, Event $event, int $question)
    {
        $this->guard($request);
        abort_unless($this->questions($event)->where('q.id', $question)->exists(), 404);

        DB::transaction(function () use ($event, $question) {
            $was = (bool) DB::table('live_poll_questions')->where('id', $question)->value('is_active');
            DB::table('live_poll_questions')
                ->whereIn('live_poll_id', DB::table('live_polls')->where('event_id', $event->id)->select('id'))
                ->update(['is_active' => false, 'show_results' => false, 'closes_at' => null]);
            if (! $was) {
                DB::table('live_poll_questions')->where('id', $question)->update(['is_active' => true]);
            }
        });

        return back();
    }

    public function destroy(Request $request, Event $event, int $question)
    {
        $this->guard($request);
        abort_unless($this->questions($event)->where('q.id', $question)->exists(), 404);
        DB::table('live_poll_questions')->where('id', $question)->delete();

        return back();
    }

    private function packs(Event $event)
    {
        return $this->questions($event)->selectRaw('p.id as id, p.title as title, count(*) as n')
            ->groupBy('p.id', 'p.title')->orderBy('p.id')->get();
    }

    private function players(Event $event)
    {
        $rows = DB::table('live_poll_players as l')->join('users as u', 'u.id', '=', 'l.user_id')
            ->where('l.event_id', $event->id)->orderBy('l.joined_at')
            ->select('u.id', 'u.name', 'u.email', 'l.joined_at')
            ->selectSub($this->questions($event)->join('live_poll_responses as r', 'r.live_poll_question_id', '=', 'q.id')
                ->whereColumn('r.user_id', 'u.id')->selectRaw('count(*)'), 'answered')
            ->get();
        $users = \App\Models\User::findMany($rows->pluck('id'))->keyBy('id');

        return $rows->each(function ($r) use ($users) {
            $a = $users[$r->id]->avatar ?? null;
            $r->avatar = ! $a ? null : (preg_match('#^(https?:|/|data:)#', $a) ? $a : \Illuminate\Support\Facades\Storage::url($a));
        });
    }

    public function exportPlayers(Request $request, Event $event)
    {
        $this->guard($request);
        $rows = $this->players($event);
        $safe = fn ($v) => preg_match('/^[=+\-@\t\r]/', (string) $v) ? "'".$v : (string) $v;

        return response()->streamDownload(function () use ($rows, $safe) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, ['Nama', 'Email', 'Bergabung', 'Soal dijawab']);
            foreach ($rows as $r) {
                fputcsv($out, [$safe($r->name), $safe($r->email), $r->joined_at, $r->answered]);
            }
            fclose($out);
        }, "pemain-game-{$event->id}.csv", ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    public function audience(Request $request, Event $event)
    {
        $this->guard($request);
        $data = $request->validate(['public' => ['required', 'boolean']]);
        DB::table('live_poll_settings')->updateOrInsert(['event_id' => $event->id], ['is_public' => $data['public']]);

        return back();
    }

    public function invite(Request $request, Event $event)
    {
        $this->guard($request);
        if ($event->status !== Event::PUBLISHED) {
            throw ValidationException::withMessages(['invite' => 'Event belum tayang, undangan belum bisa dikirim.']);
        }
        $ids = DB::table('events')->where('parent_id', $event->id)->pluck('id')->push($event->id);
        $regs = DB::table('event_registrations')->whereIn('event_id', $ids)->whereIn('status', ['terdaftar', 'lunas'])->whereNotNull('user_id')->pluck('user_id');
        $orders = DB::table('ticket_orders')->whereIn('event_id', $ids)->where('status', 'lunas')->get(['user_id', 'buyer_email']);
        $users = \App\Models\User::whereIn('id', $regs->merge($orders->pluck('user_id'))->filter()->unique())
            ->orWhereIn('email', $orders->pluck('buyer_email')->filter()->map(fn ($e) => mb_strtolower(trim($e)))->unique())
            ->get();
        if ($users->isEmpty()) {
            throw ValidationException::withMessages(['invite' => 'Belum ada peserta terdaftar yang punya akun.']);
        }
        if (! \Illuminate\Support\Facades\Cache::add("live_poll_invite:{$event->id}", 1, 300)) {
            throw ValidationException::withMessages(['invite' => 'Undangan baru saja dikirim. Coba lagi 5 menit lagi.']);
        }
        \Illuminate\Support\Facades\Notification::send($users, new \App\Notifications\AdminAlert('Ayo ikut game', "Game {$event->title} sudah dibuka. Ketuk untuk bergabung.", "/polling/{$event->id}"));

        return back()->with('success', "Undangan terkirim ke {$users->count()} peserta.");
    }

    private function questions(Event $event)
    {
        return DB::table('live_poll_questions as q')->join('live_polls as p', 'p.id', '=', 'q.live_poll_id')->where('p.event_id', $event->id);
    }

    private function guard(Request $request): void
    {
        $perms = (array) $request->attributes->get('panel_perms', []);
        abort_unless($request->attributes->get('is_owner') || in_array('events', $perms, true), 403);
    }
}
