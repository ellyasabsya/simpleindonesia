<?php

use App\Models\Post;
use App\Models\PostComment;
use App\Models\User;
use Illuminate\Support\Facades\DB;

use function Pest\Laravel\actingAs;

beforeEach(fn () => $this->withoutVite());

function verified(): User
{
    return User::factory()->create(['email_verified_at' => now()]);
}

it('toggles follow and blocks following yourself', function () {
    $a = verified();
    $b = verified();
    actingAs($a)->post("/ikuti/{$b->id}")->assertRedirect();
    expect(DB::table('follows')->where('follower_id', $a->id)->where('followed_id', $b->id)->count())->toBe(1);
    actingAs($a)->post("/ikuti/{$b->id}")->assertRedirect();
    expect(DB::table('follows')->count())->toBe(0);
    actingAs($a)->post("/ikuti/{$a->id}")->assertForbidden();
});

it('hides followed accounts from suggestions and filters the following tab', function () {
    $a = verified();
    $b = verified();
    $c = verified();
    Post::create(['user_id' => $b->id, 'body' => 'dari b']);
    Post::create(['user_id' => $c->id, 'body' => 'dari c']);
    actingAs($a)->post("/ikuti/{$b->id}");
    actingAs($a)->get('/dashboard')->assertInertia(fn ($p) => $p->where('suggest', fn ($s) => collect($s)->pluck('id')->doesntContain($b->id)));
    actingAs($a)->get('/dashboard?feed=mengikuti')->assertInertia(fn ($p) => $p->where('mode', 'mengikuti')->where('feed', fn ($f) => collect($f)->pluck('body')->all() === ['dari b']));
});

it('lets a verified account comment and reply, flattening deep replies', function () {
    $author = verified();
    $post = Post::create(['user_id' => $author->id, 'body' => 'kiriman']);
    $x = verified();
    actingAs($x)->post("/kiriman/{$post->id}/komentar", ['body' => 'komentar induk'])->assertRedirect();
    $root = PostComment::first();
    expect($root->parent_id)->toBeNull();
    actingAs($author)->post("/kiriman/{$post->id}/komentar", ['body' => 'jawaban', 'parent_id' => $root->id])->assertRedirect();
    $reply = PostComment::where('body', 'jawaban')->first();
    expect($reply->parent_id)->toBe($root->id);
    actingAs($x)->post("/kiriman/{$post->id}/komentar", ['body' => 'jawab jawaban', 'parent_id' => $reply->id])->assertRedirect();
    expect(PostComment::where('body', 'jawab jawaban')->first()->parent_id)->toBe($root->id);
});

it('blocks unverified accounts from commenting and rejects empty comments', function () {
    $post = Post::create(['user_id' => verified()->id, 'body' => 'kiriman']);
    actingAs(User::factory()->create(['email_verified_at' => null]))->post("/kiriman/{$post->id}/komentar", ['body' => 'halo'])->assertForbidden();
    actingAs(verified())->post("/kiriman/{$post->id}/komentar", ['body' => '  '])->assertSessionHasErrors('body');
});

it('shows comments in the feed and only lets the owner delete', function () {
    $author = verified();
    $post = Post::create(['user_id' => $author->id, 'body' => 'kiriman']);
    $x = verified();
    actingAs($x)->post("/kiriman/{$post->id}/komentar", ['body' => 'hai']);
    $c = PostComment::first();
    actingAs($author)->get('/dashboard')->assertInertia(fn ($p) => $p->where('feed.0.comments.0.body', 'hai')->where('feed.0.comments.0.can_delete', false));
    actingAs($author)->delete("/komentar-kiriman/{$c->id}")->assertForbidden();
    actingAs($x)->delete("/komentar-kiriman/{$c->id}")->assertRedirect();
    expect(PostComment::count())->toBe(0);
});
