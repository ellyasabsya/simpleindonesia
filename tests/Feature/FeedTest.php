<?php

use App\Models\User;

use function Pest\Laravel\actingAs;

beforeEach(fn () => $this->withoutVite());

it('requires login for the feed', function () {
    $this->get('/dashboard')->assertRedirect('/login');
});

it('renders the feed for a fresh user', function () {
    actingAs(User::factory()->create())->get('/dashboard')
        ->assertOk()
        ->assertInertia(fn ($p) => $p->component('feed')->has('feed')->has('me'));
});

it('sends admins to the admin area', function () {
    actingAs(User::factory()->admin()->create())->get('/dashboard')->assertRedirect('/admin');
});

it('redirects old tab links to the profile page', function () {
    actingAs(User::factory()->create())->get('/dashboard?tab=undangan')->assertRedirect('/profil?tab=undangan');
});

it('keeps the profile page at /profil', function () {
    actingAs(User::factory()->create())->get('/profil')
        ->assertOk()
        ->assertInertia(fn ($p) => $p->component('dashboard'));
});

it('paginates the feed and clamps the page number', function () {
    actingAs(User::factory()->create())->get('/dashboard?page=999')
        ->assertOk()
        ->assertInertia(fn ($p) => $p->where('paging.page', 1)->where('paging.size', 8));
});

it('gives every suggested person an honest reason', function () {
    User::factory()->create(['name' => 'Orang Lain', 'city' => null, 'bio' => null]);
    actingAs(User::factory()->create())->get('/dashboard')
        ->assertOk()
        ->assertInertia(fn ($p) => $p->where('suggest.0.reason', 'Anggota SIMPLE'));
});
