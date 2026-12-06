<?php

use App\Models\Post;
use App\Models\User;
use Illuminate\Support\Facades\Route;

use function Pest\Laravel\actingAs;

beforeEach(fn () => $this->withoutVite());

function likeUri(Post $post): string
{
    $r = collect(Route::getRoutes()->getRoutes())->first(fn ($r) => str_ends_with($r->getActionName(), 'PostController@like'));

    return '/'.ltrim(str_replace('{post}', (string) $post->id, $r->uri()), '/');
}

it('notifies the post owner about a like, once, and never for their own like', function () {
    $owner = User::factory()->create(['email_verified_at' => now()]);
    $x = User::factory()->create(['email_verified_at' => now()]);
    $post = Post::create(['user_id' => $owner->id, 'body' => 'kiriman']);
    $uri = likeUri($post);

    actingAs($x)->post($uri);
    expect($owner->notifications()->count())->toBe(1);
    expect($owner->notifications()->first()->data['text'])->toContain('menyukai kiriman Anda');
    expect($owner->notifications()->first()->data['url'])->toBe('/dashboard?kiriman='.$post->id);

    actingAs($x)->post($uri);
    actingAs($x)->post($uri);
    expect($owner->notifications()->count())->toBe(1);

    actingAs($owner)->post($uri);
    expect($owner->notifications()->count())->toBe(1);
});
