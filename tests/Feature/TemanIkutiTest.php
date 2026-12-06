<?php

use App\Models\User;
use Illuminate\Support\Facades\DB;

use function Pest\Laravel\actingAs;

beforeEach(fn () => $this->withoutVite());

it('turns mutual follows into friends and removes them on unfollow', function () {
    $a = User::factory()->create(['email_verified_at' => now()]);
    $b = User::factory()->create(['email_verified_at' => now()]);
    actingAs($a)->post("/ikuti/{$b->id}");
    expect(DB::table('friendships')->count())->toBe(0);
    actingAs($b)->post("/ikuti/{$a->id}");
    expect(DB::table('friendships')->count())->toBe(2);
    actingAs($a)->post("/ikuti/{$b->id}");
    expect(DB::table('friendships')->count())->toBe(0);
});

it('makes the old add-friend route a one-way follow', function () {
    $a = User::factory()->create(['email_verified_at' => now()]);
    $b = User::factory()->create(['email_verified_at' => now()]);
    actingAs($a)->post('/teman', ['code' => (string) $b->id])->assertRedirect();
    expect(DB::table('follows')->where('follower_id', $a->id)->where('followed_id', $b->id)->count())->toBe(1);
    expect(DB::table('friendships')->count())->toBe(0);
});
