<?php

use App\Models\User;
use Illuminate\Support\Facades\DB;

use function Pest\Laravel\actingAs;

beforeEach(fn () => $this->withoutVite());

it('lists followers and followed accounts on the profile page', function () {
    $a = User::factory()->create();
    $b = User::factory()->create();
    DB::table('follows')->insert(['follower_id' => $a->id, 'followed_id' => $b->id, 'created_at' => now(), 'updated_at' => now()]);

    actingAs($a)->get('/profil')->assertOk()
        ->assertInertia(fn ($p) => $p->where('followingList.0.id', $b->id)->where('friends', []));
    actingAs($b)->get('/profil')->assertOk()
        ->assertInertia(fn ($p) => $p->where('friends.0.id', $a->id)->where('followingList', []));
});
