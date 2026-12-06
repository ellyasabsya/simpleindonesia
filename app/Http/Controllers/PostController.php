<?php

namespace App\Http\Controllers;

use App\Models\Post;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class PostController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user->hasVerifiedEmail(), 403, 'Verifikasi email Anda dulu untuk menulis kiriman.');

        $data = $request->validate([
            'body' => ['nullable', 'string', 'max:1000'],
            'photos' => ['nullable', 'array', 'max:4'],
            'photos.*' => ['image', 'mimes:jpg,jpeg,png,webp', 'max:10240'],
        ], [
            'body.max' => 'Kiriman maksimal 1000 karakter.',
            'photos.max' => 'Maksimal 4 foto per kiriman.',
            'photos.*.image' => 'Berkas harus berupa gambar.',
            'photos.*.mimes' => 'Foto harus JPG, PNG, atau WebP.',
            'photos.*.max' => 'Ukuran satu foto maksimal 10 MB.',
        ]);

        $body = trim((string) ($data['body'] ?? ''));
        $files = $request->file('photos', []);
        if ($body === '' && count($files) === 0) {
            throw ValidationException::withMessages(['body' => 'Tulis sesuatu atau tambahkan foto.']);
        }

        $stored = [];
        try {
            DB::transaction(function () use ($user, $body, $files, &$stored) {
                $post = Post::create(['user_id' => $user->id, 'body' => $body !== '' ? $body : null]);
                foreach (array_values($files) as $i => $file) {
                    $path = \App\Support\ImageUploader::store($file, 'posts', 'photos', 1600);
                    $stored[] = $path;
                    $post->images()->create(['path' => $path, 'sort' => $i]);
                }
            });
        } catch (\Throwable $e) {
            Storage::disk('public')->delete($stored);
            throw $e;
        }

        return back()->with('success', 'Kiriman terkirim.');
    }

    public function destroy(Request $request, Post $post): RedirectResponse
    {
        $user = $request->user();
        abort_unless((int) $post->user_id === (int) $user->id || $user->isAdmin(), 403);

        $paths = $post->images()->pluck('path')->all();
        $post->delete();
        Storage::disk('public')->delete($paths);

        return back();
    }

    public function like(Request $request, Post $post)
    {
        $uid = $request->user()->id;
        $row = DB::table('post_likes')->where('post_id', $post->id)->where('user_id', $uid);
        if ($row->exists()) {
            $row->delete();
        } else {
            {
                $inserted = DB::table('post_likes')->insertOrIgnore(['post_id' => $post->id, 'user_id' => $uid, 'created_at' => now(), 'updated_at' => now()]);
                if ($inserted && (int) $post->user_id !== (int) $uid) {
                    $owner = \App\Models\User::find($post->user_id);
                    $sudah = $owner?->notifications()->where('type', \App\Notifications\PostLiked::class)->where('data->post_id', (int) $post->id)->where('data->by_id', (int) $uid)->exists();
                    if ($owner && ! $sudah) {
                        $owner->notify(new \App\Notifications\PostLiked($request->user(), (int) $post->id));
                    }
                }
            }
        }

        return back();
    }

    public function report(Request $request, Post $post): RedirectResponse
    {
        abort_if((int) $post->user_id === (int) $request->user()->id, 403);

        if ($post->reported_at === null) {
            $post->update(['reported_at' => now()]);
            \App\Support\AdminNotifier::send('Kiriman dilaporkan', 'Ada kiriman di beranda yang dilaporkan dan perlu dicek.', '/admin/komentar');
        }

        return back()->with('success', 'Terima kasih, laporan diterima.');
    }

    public function comment(Request $request, Post $post): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user->hasVerifiedEmail(), 403, 'Verifikasi email Anda dulu untuk berkomentar.');

        $data = $request->validate([
            'body' => ['required', 'string', 'max:1000'],
            'parent_id' => ['nullable', 'integer'],
        ], [
            'body.required' => 'Komentar tidak boleh kosong.',
            'body.max' => 'Komentar maksimal 1000 karakter.',
        ]);

        $parentId = null;
        if (! empty($data['parent_id'])) {
            $parent = \App\Models\PostComment::where('post_id', $post->id)->find($data['parent_id']);
            if (! $parent) {
                throw ValidationException::withMessages(['body' => 'Komentar yang dijawab tidak ditemukan.']);
            }
            $parentId = $parent->parent_id ?: $parent->id;
        }

        $new = \App\Models\PostComment::create([
            'post_id' => $post->id,
            'user_id' => $user->id,
            'parent_id' => $parentId,
            'body' => $data['body'],
        ]);

        try {
            $told = [];
            $replied = $parent ?? null;
            if ($replied && (int) $replied->user_id !== (int) $user->id) {
                \App\Models\User::find($replied->user_id)?->notify(new \App\Notifications\PostCommented($user, (int) $post->id, 'balas'));
                $told[] = (int) $replied->user_id;
            }
            if ((int) $post->user_id !== (int) $user->id && ! in_array((int) $post->user_id, $told, true)) {
                \App\Models\User::find($post->user_id)?->notify(new \App\Notifications\PostCommented($user, (int) $post->id, 'komentar'));
            }
        } catch (\Throwable $e) {
            report($e);
        }

        return back();
    }

    public function destroyComment(Request $request, \App\Models\PostComment $comment): RedirectResponse
    {
        $user = $request->user();
        abort_unless((int) $comment->user_id === (int) $user->id || $user->isAdmin(), 403);

        \App\Models\PostComment::where('parent_id', $comment->id)->delete();
        $comment->delete();

        return back();
    }

    public function reportComment(Request $request, \App\Models\PostComment $comment): RedirectResponse
    {
        abort_if((int) $comment->user_id === (int) $request->user()->id, 403);

        if ($comment->reported_at === null) {
            $comment->update(['reported_at' => now()]);
            \App\Support\AdminNotifier::send('Komentar kiriman dilaporkan', 'Ada komentar di beranda yang dilaporkan dan perlu dicek.', '/admin/komentar');
        }

        return back()->with('success', 'Terima kasih, laporan diterima.');
    }
}
