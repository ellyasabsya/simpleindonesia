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
        return $this->render('panel/events/games', $event, ['eventId' => $event->id]);
    }

    public function polling(Request $request, Event $event)
    {
        $this->guard($request);
        $q = $this->questions($event)->where('q.is_active', true)->first(['q.id', 'q.question']);

        return $this->render('panel/events/games-polling', $event, [
            'eventId' => $event->id,
            'eventTitle' => $event->title,
            'active' => $q ? [
                'question' => $q->question,
                'options' => DB::table('live_poll_options')->where('live_poll_question_id', $q->id)->orderBy('id')->pluck('label'),
            ] : null,
        ]);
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

    public function update(Request $request, Event $event, int $question)
    {
        $this->guard($request);
        abort_unless($this->questions($event)->where('q.id', $question)->exists(), 404);
        [$data, $options] = $this->input($request);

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

    public function toggle(Request $request, Event $event, int $question)
    {
        $this->guard($request);
        abort_unless($this->questions($event)->where('q.id', $question)->exists(), 404);

        DB::transaction(function () use ($event, $question) {
            $was = (bool) DB::table('live_poll_questions')->where('id', $question)->value('is_active');
            DB::table('live_poll_questions')
                ->whereIn('live_poll_id', DB::table('live_polls')->where('event_id', $event->id)->select('id'))
                ->update(['is_active' => false]);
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
