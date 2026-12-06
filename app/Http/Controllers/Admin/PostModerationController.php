<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Post;
use App\Models\PostComment;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Storage;

class PostModerationController extends Controller
{
    public function dismissPost(Post $post): RedirectResponse
    {
        $post->forceFill(['reported_at' => null])->save();

        return back()->with('success', 'Laporan diabaikan. Kiriman tetap tampil.');
    }

    public function destroyPost(Post $post): RedirectResponse
    {
        $paths = $post->images()->pluck('path')->all();
        $post->delete();
        Storage::disk('public')->delete($paths);

        return back()->with('success', 'Kiriman dihapus.');
    }

    public function dismissComment(PostComment $comment): RedirectResponse
    {
        $comment->forceFill(['reported_at' => null])->save();

        return back()->with('success', 'Laporan diabaikan. Komentar tetap tampil.');
    }

    public function destroyComment(PostComment $comment): RedirectResponse
    {
        PostComment::where('parent_id', $comment->id)->delete();
        $comment->delete();

        return back()->with('success', 'Komentar dihapus.');
    }
}
