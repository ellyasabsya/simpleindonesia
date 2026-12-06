<?php

use App\Models\Post;
use App\Models\User;

use function Pest\Laravel\actingAs;

beforeEach(fn () => $this->withoutVite());

function ver(): User
{
    return User::factory()->create(['email_verified_at' => now()]);
}

it('puts a fresh post from a stranger above an old post from a followed account', function () {
    $me = ver();
    $followed = ver();
    $stranger = ver();
    actingAs($me)->post("/ikuti/{$followed->id}");
    $old = Post::create(['user_id' => $followed->id, 'body' => 'lama']);
    $old->forceFill(['created_at' => now()->subDays(10)])->save();
    Post::create(['user_id' => $stranger->id, 'body' => 'baru']);
    actingAs($me)->get('/dashboard')->assertInertia(fn ($p) => $p->where('feed.0.body', 'baru')->where('feed.1.body', 'lama'));
});

it('keeps one prolific author from filling five items in a row', function () {
    $me = ver();
    $spam = ver();
    $other = ver();
    foreach (range(1, 4) as $n) {
        Post::create(['user_id' => $spam->id, 'body' => "spam $n"]);
    }
    Post::create(['user_id' => $other->id, 'body' => 'orang lain']);
    actingAs($me)->get('/dashboard')->assertInertia(fn ($p) => $p->where('feed', function ($f) {
        $first3 = collect($f)->take(3)->pluck('body');

        return $first3->contains('orang lain');
    }));
});

it('shows every post strictly newest first in the latest tab', function () {
    $me = ver();
    $a = ver();
    $old = Post::create(['user_id' => $a->id, 'body' => 'lama']);
    $old->forceFill(['created_at' => now()->subDays(3)])->save();
    Post::create(['user_id' => $a->id, 'body' => 'baru']);
    actingAs($me)->get('/dashboard?feed=terbaru')->assertInertia(fn ($p) => $p->where('mode', 'terbaru')->where('feed.0.body', 'baru')->where('feed.1.body', 'lama'));
});

it('returns at most six suggestions and never the account itself or followed ones', function () {
    $me = ver();
    $others = collect(range(1, 10))->map(fn () => ver());
    actingAs($me)->post("/ikuti/{$others[0]->id}");
    actingAs($me)->get('/dashboard')->assertInertia(fn ($p) => $p->where('suggest', function ($s) use ($me, $others) {
        $ids = collect($s)->pluck('id');

        return $ids->count() <= 6 && $ids->doesntContain($me->id) && $ids->doesntContain($others[0]->id);
    }));
});
