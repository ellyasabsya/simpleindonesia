<?php

use App\Models\Post;
use App\Models\User;

use function Pest\Laravel\actingAs;

beforeEach(fn () => $this->withoutVite());

it('blocks unverified accounts from posting', function () {
    $u = User::factory()->create(['email_verified_at' => null]);
    actingAs($u)->post('/kiriman', ['body' => 'halo'])->assertForbidden();
    expect(Post::count())->toBe(0);
});

it('lets a verified account post text', function () {
    $u = User::factory()->create(['email_verified_at' => now()]);
    actingAs($u)->post('/kiriman', ['body' => 'Halo SIMPLE'])->assertRedirect();
    expect(Post::where('user_id', $u->id)->where('body', 'Halo SIMPLE')->count())->toBe(1);
});

it('rejects an empty post', function () {
    $u = User::factory()->create(['email_verified_at' => now()]);
    actingAs($u)->post('/kiriman', ['body' => '   '])->assertSessionHasErrors('body');
});

it('shows posts in the feed and toggles likes for any account', function () {
    $author = User::factory()->create(['email_verified_at' => now()]);
    $post = Post::create(['user_id' => $author->id, 'body' => 'Kiriman uji']);
    $reader = User::factory()->create(['email_verified_at' => null]);

    actingAs($reader)->get('/dashboard')->assertOk()->assertInertia(fn ($p) => $p->component('feed')->where('feed.0.type', 'post'));
    actingAs($reader)->post("/kiriman/{$post->id}/suka")->assertRedirect();
    expect($post->likes()->count())->toBe(1);
    actingAs($reader)->post("/kiriman/{$post->id}/suka")->assertRedirect();
    expect($post->likes()->count())->toBe(0);
});

it('only lets the owner delete a post', function () {
    $author = User::factory()->create(['email_verified_at' => now()]);
    $post = Post::create(['user_id' => $author->id, 'body' => 'Milik saya']);
    actingAs(User::factory()->create())->delete("/kiriman/{$post->id}")->assertForbidden();
    actingAs($author)->delete("/kiriman/{$post->id}")->assertRedirect();
    expect(Post::count())->toBe(0);
});
