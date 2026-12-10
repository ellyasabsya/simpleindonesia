<?php

namespace App\Http\Controllers;

use App\Models\Event;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class LivePollController extends Controller
{
    public function show(Request $request, Event $event)
    {
        $this->guard($request, $event);
        DB::table('live_poll_players')->insertOrIgnore(['event_id' => $event->id, 'user_id' => $request->user()->id, 'joined_at' => now()]);
        $q = $this->questions($event)->where('q.is_active', true)->first(['q.id', 'q.question', 'q.type', 'q.closes_at', 'q.show_results']);

        return Inertia::render('polling-join', [
            'eventId' => $event->id,
            'eventTitle' => $event->title,
            'players' => DB::table('live_poll_players')->where('event_id', $event->id)->count(),
            'active' => $q ? [
                'id' => $q->id,
                'question' => $q->question,
                'type' => $q->type,
                'remaining' => self::left($q->closes_at),
                'showResults' => (bool) $q->show_results,
                'total' => DB::table('live_poll_responses')->where('live_poll_question_id', $q->id)->count(),
                'votes' => $q->show_results ? DB::table('live_poll_answers as a')->join('live_poll_options as o', 'o.id', '=', 'a.live_poll_option_id')
                    ->where('o.live_poll_question_id', $q->id)->selectRaw('o.id as id, count(*) as n')->groupBy('o.id')->pluck('n', 'id') : null,
                'options' => DB::table('live_poll_options')->where('live_poll_question_id', $q->id)->orderBy('id')->get(['id', 'label']),
                'answered' => DB::table('live_poll_responses')->where('live_poll_question_id', $q->id)->where('user_id', $request->user()->id)->exists(),
            ] : null,
        ]);
    }

    public function store(Request $request, Event $event)
    {
        $this->guard($request, $event);
        $data = $request->validate([
            'question_id' => ['required', 'integer'],
            'options' => ['required', 'array', 'min:1', 'max:8'],
            'options.*' => ['integer', 'distinct'],
        ]);

        DB::transaction(function () use ($request, $event, $data) {
            $q = $this->questions($event)->where('q.id', $data['question_id'])->where('q.is_active', true)->lockForUpdate()->first(['q.id', 'q.type', 'q.closes_at']);
            if (! $q || self::left($q->closes_at) === 0) {
                throw ValidationException::withMessages(['options' => 'Polling untuk pertanyaan ini sudah ditutup.']);
            }
            $valid = DB::table('live_poll_options')->where('live_poll_question_id', $q->id)->whereIn('id', $data['options'])->count();
            if ($valid !== count($data['options']) || ($q->type !== 'multiple' && $valid !== 1)) {
                throw ValidationException::withMessages(['options' => 'Pilihan tidak valid.']);
            }
            $key = ['live_poll_question_id' => $q->id, 'user_id' => $request->user()->id];
            if (! DB::table('live_poll_responses')->insertOrIgnore($key + ['created_at' => now()])) {
                throw ValidationException::withMessages(['options' => 'Anda sudah menjawab pertanyaan ini.']);
            }
            $id = DB::table('live_poll_responses')->where($key)->value('id');
            DB::table('live_poll_answers')->insert(array_map(fn ($o) => ['live_poll_response_id' => $id, 'live_poll_option_id' => $o], $data['options']));
        });

        return back();
    }

    public static function left(?string $at): ?int
    {
        return $at === null ? null : max(0, (int) ceil(now()->diffInSeconds(\Illuminate\Support\Carbon::parse($at), false)));
    }

    private function questions(Event $event)
    {
        return DB::table('live_poll_questions as q')->join('live_polls as p', 'p.id', '=', 'q.live_poll_id')->where('p.event_id', $event->id);
    }

    private function guard(Request $request, Event $event): void
    {
        abort_unless($event->status === Event::PUBLISHED, 404);
        if (app()->environment('local')) {
            return;
        }
        if (DB::table('live_poll_settings')->where('event_id', $event->id)->value('is_public')) {
            return;
        }
        $user = $request->user();
        $ids = DB::table('events')->where('parent_id', $event->id)->pluck('id')->push($event->id);
        $registered = DB::table('event_registrations')->whereIn('event_id', $ids)->where('user_id', $user->id)->whereIn('status', ['terdaftar', 'lunas'])->exists()
            || DB::table('ticket_orders')->whereIn('event_id', $ids)->where('status', 'lunas')
                ->where(fn ($w) => $w->where('user_id', $user->id)->orWhereRaw('lower(buyer_email) = ?', [mb_strtolower($user->email)]))->exists();
        abort_unless($registered, 403, 'Polling ini khusus peserta event.');
    }
}
