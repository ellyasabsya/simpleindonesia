<?php

use App\Models\Post;
use App\Models\User;

use function Pest\Laravel\actingAs;

beforeEach(fn () => $this->withoutVite());

it('requires login to view a profile', function () {
    $u = User::factory()->create();
    $this->get("/u/{$u->id}")->assertRedirect('/login');
});

it('opens another account by id when it has no username', function () {
    $other = User::factory()->create(['username' => null]);
    actingAs(User::factory()->create())->get("/u/{$other->id}")
        ->assertOk()
        ->assertInertia(fn ($p) => $p->component('profil/show')->where('person.id', $other->id)->where('isMe', false));
});

it('opens another account by username and lists its posts', function () {
    $other = User::factory()->create(['username' => 'budi']);
    Post::create(['user_id' => $other->id, 'body' => 'Halo dari Budi']);
    actingAs(User::factory()->create())->get('/u/budi')
        ->assertOk()
        ->assertInertia(fn ($p) => $p->component('profil/show')->where('person.username', 'budi')->where('posts.0.body', 'Halo dari Budi'));
});

it('returns 404 for an unknown profile', function () {
    actingAs(User::factory()->create())->get('/u/tidak-ada-orang')->assertNotFound();
});
