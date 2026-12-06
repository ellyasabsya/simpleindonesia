<?php

use App\Models\User;
use Illuminate\Support\Facades\DB;

use function Pest\Laravel\actingAs;

it('returns a small profile card by id or username', function () {
    $a = User::factory()->create();
    $b = User::factory()->create();
    DB::table('follows')->insert(['follower_id' => $a->id, 'followed_id' => $b->id, 'created_at' => now(), 'updated_at' => now()]);

    actingAs($a)->getJson('/u/'.$b->id.'/kartu')->assertOk()
        ->assertJson(['id' => $b->id, 'followers' => 1, 'following' => true, 'isMe' => false]);
    actingAs($a)->getJson('/u/'.$a->id.'/kartu')->assertOk()->assertJson(['isMe' => true]);
});

it('requires login for the profile card', function () {
    $b = User::factory()->create();
    $this->getJson('/u/'.$b->id.'/kartu')->assertUnauthorized();
});
