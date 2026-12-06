<?php

use App\Models\Post;
use App\Models\PostComment;
use App\Models\User;

use function Pest\Laravel\actingAs;

beforeEach(fn () => $this->withoutVite());

function vu(): User
{
    return User::factory()->create(['email_verified_at' => now()]);
}

it('notifies the post owner about a comment but not about their own comment', function () {
    $owner = vu();
    $x = vu();
    $post = Post::create(['user_id' => $owner->id, 'body' => 'kiriman']);
    actingAs($x)->post("/kiriman/{$post->id}/komentar", ['body' => 'halo']);
    expect($owner->notifications()->count())->toBe(1);
    expect($owner->notifications()->first()->data['url'])->toBe('/dashboard?kiriman='.$post->id);
    actingAs($owner)->post("/kiriman/{$post->id}/komentar", ['body' => 'komentar sendiri']);
    expect($owner->notifications()->count())->toBe(1);
});

it('notifies the author of a replied comment once, even when they own the post', function () {
    $owner = vu();
    $x = vu();
    $post = Post::create(['user_id' => $owner->id, 'body' => 'kiriman']);
    actingAs($owner)->post("/kiriman/{$post->id}/komentar", ['body' => 'komentar pemilik']);
    $c = PostComment::first();
    actingAs($x)->post("/kiriman/{$post->id}/komentar", ['body' => 'jawaban', 'parent_id' => $c->id]);
    expect($owner->notifications()->count())->toBe(1);
    expect($owner->notifications()->first()->data['text'])->toContain('membalas komentar Anda');
});

it('notifies a third-party commenter about a reply and the post owner about the new comment', function () {
    $owner = vu();
    $x = vu();
    $y = vu();
    $post = Post::create(['user_id' => $owner->id, 'body' => 'kiriman']);
    actingAs($x)->post("/kiriman/{$post->id}/komentar", ['body' => 'dari x']);
    $c = PostComment::first();
    actingAs($y)->post("/kiriman/{$post->id}/komentar", ['body' => 'jawab x', 'parent_id' => $c->id]);
    expect($x->notifications()->count())->toBe(1);
    expect($owner->notifications()->count())->toBe(2);
});

it('pins the focused post on top of the feed', function () {
    $me = vu();
    $a = vu();
    $old = Post::create(['user_id' => $a->id, 'body' => 'lama']);
    $old->forceFill(['created_at' => now()->subDays(20)])->save();
    foreach (range(1, 3) as $n) {
        Post::create(['user_id' => $a->id, 'body' => "baru $n"]);
    }
    actingAs($me)->get("/dashboard?kiriman={$old->id}")->assertInertia(fn ($p) => $p->where('feed.0.body', 'lama')->where('feed.0.focus', true));
});
