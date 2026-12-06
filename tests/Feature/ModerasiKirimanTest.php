<?php

use App\Models\Post;
use App\Models\PostComment;
use App\Models\User;

use function Pest\Laravel\actingAs;

beforeEach(fn () => $this->withoutVite());

it('lists reported posts and post comments for admins', function () {
    $author = User::factory()->create();
    $post = Post::create(['user_id' => $author->id, 'body' => 'dilaporkan', 'reported_at' => now()]);
    PostComment::create(['post_id' => $post->id, 'user_id' => $author->id, 'body' => 'komentar dilaporkan', 'reported_at' => now()]);
    actingAs(User::factory()->admin()->create())->get('/admin/komentar')
        ->assertOk()
        ->assertInertia(fn ($p) => $p->component('admin/komentar')->where('counts.reported', 2)
            ->where('comments.data', fn ($d) => collect($d)->pluck('type')->sort()->values()->all() === ['kiriman', 'komentar-kiriman']));
});

it('lets an admin dismiss and delete reported posts and comments', function () {
    $author = User::factory()->create();
    $admin = User::factory()->admin()->create();
    $post = Post::create(['user_id' => $author->id, 'body' => 'x', 'reported_at' => now()]);
    $c = PostComment::create(['post_id' => $post->id, 'user_id' => $author->id, 'body' => 'y', 'reported_at' => now()]);
    actingAs($admin)->patch("/admin/komentar-post/{$post->id}/abaikan")->assertRedirect();
    expect($post->fresh()->reported_at)->toBeNull();
    actingAs($admin)->delete("/admin/komentar-kiriman/{$c->id}")->assertRedirect();
    expect(PostComment::count())->toBe(0);
    actingAs($admin)->delete("/admin/komentar-post/{$post->id}")->assertRedirect();
    expect(Post::count())->toBe(0);
});

it('does not let regular users use the moderation routes', function () {
    $author = User::factory()->create();
    $post = Post::create(['user_id' => $author->id, 'body' => 'x']);
    actingAs(User::factory()->create())->delete("/admin/komentar-post/{$post->id}");
    expect(Post::count())->toBe(1);
});
