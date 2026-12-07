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

        return back();
    }

    public function like(Request $request, Event $event): RedirectResponse
    {
        abort_unless($event->status === Event::PUBLISHED, 404);

        $row = \Illuminate\Support\Facades\DB::table('event_likes')->where('event_id', $event->id)->where('user_id', $request->user()->id);
        if ($row->exists()) {
            $row->delete();
        } else {
            \Illuminate\Support\Facades\DB::table('event_likes')->insertOrIgnore(['event_id' => $event->id, 'user_id' => $request->user()->id, 'created_at' => now(), 'updated_at' => now()]);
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
