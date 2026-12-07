<?php

namespace App\Http\Controllers;

use App\Models\Event;
use App\Models\EventComment;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class EventCommentController extends Controller
{
    public function store(Request $request, Event $event): RedirectResponse
    {
        abort_unless($event->status === Event::PUBLISHED, 404);

        $data = $request->validate([
            'body' => ['required', 'string', 'max:1000'],
            'parent_id' => ['nullable', 'integer'],
        ], [
            'body.required' => 'Komentar tidak boleh kosong.',
            'body.max' => 'Komentar maksimal 1000 karakter.',
        ]);

        $parentId = null;
        if (! empty($data['parent_id'])) {
            $parent = EventComment::where('event_id', $event->id)->find($data['parent_id']);
            abort_if($parent === null, 422);
            $parentId = $parent->parent_id ?: $parent->id;
        }

        $event->comments()->create([
            'user_id' => $request->user()->id,
            'parent_id' => $parentId,
            'body' => $data['body'],
        ]);

        try {
            $me = (int) $request->user()->id;
            $told = [];
            if (! empty($data['parent_id']) && isset($parent) && (int) $parent->user_id !== $me) {
                \App\Models\User::find($parent->user_id)?->notify(new \App\Notifications\EventInteraction($request->user(), $event, 'balas'));
                $told[] = (int) $parent->user_id;
            }
            $ownerId = (int) ($event->institution?->user_id ?? 0);
            if ($ownerId && $ownerId !== $me && ! in_array($ownerId, $told, true)) {
                \App\Models\User::find($ownerId)?->notify(new \App\Notifications\EventInteraction($request->user(), $event, empty($data['parent_id']) ? 'komentar' : 'balas'));
            }
        } catch (\Throwable $e) {
            report($e);
        }

        return back();
    }

    public function like(Request $request, Event $event): RedirectResponse
    {
        abort_unless($event->status === Event::PUBLISHED, 404);

        $row = \Illuminate\Support\Facades\DB::table('event_likes')->where('event_id', $event->id)->where('user_id', $request->user()->id);
        if ($row->exists()) {
            $row->delete();
        } else {
            $inserted = \Illuminate\Support\Facades\DB::table('event_likes')->insertOrIgnore(['event_id' => $event->id, 'user_id' => $request->user()->id, 'created_at' => now(), 'updated_at' => now()]);
            try {
                $ownerId = (int) ($event->institution?->user_id ?? 0);
                if ($inserted && $ownerId && $ownerId !== (int) $request->user()->id) {
                    $owner = \App\Models\User::find($ownerId);
                    $sudah = $owner?->notifications()->where('type', \App\Notifications\EventInteraction::class)->where('data->event_id', (int) $event->id)->where('data->by_id', (int) $request->user()->id)->where('data->kind', 'suka')->exists();
                    if ($owner && ! $sudah) {
                        $owner->notify(new \App\Notifications\EventInteraction($request->user(), $event, 'suka'));
                    }
                }
            } catch (\Throwable $e) {
                report($e);
            }
        }

        return back();
    }

    public function destroy(Request $request, EventComment $comment): RedirectResponse
    {
        abort_unless($comment->user_id === $request->user()->id, 403);
        EventComment::where('parent_id', $comment->id)->delete();
        $comment->delete();

        return back();
    }

    public function report(Request $request, EventComment $comment): RedirectResponse
    {
        // Komentar sendiri tidak perlu dilaporkan; laporan pertama yang dicatat.
        abort_if($comment->user_id === $request->user()->id, 403);

        if ($comment->reported_at === null) {
            $comment->update(['reported_at' => now()]);
            \App\Support\AdminNotifier::send('Komentar dilaporkan', 'Ada komentar yang dilaporkan dan perlu dimoderasi.', '/admin/komentar');
        }

        return back();
    }
}
