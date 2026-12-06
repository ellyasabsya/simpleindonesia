<?php

use App\Models\User;

use function Pest\Laravel\actingAs;

beforeEach(fn () => $this->withoutVite());

it('opens a profile by id when the account has no username', function () {
    $a = User::factory()->create();
    $b = User::factory()->create(['username' => null]);

    actingAs($a)->get('/u/'.$b->id)->assertOk()
        ->assertInertia(fn ($p) => $p->where('person.id', $b->id)->where('person.username', ''));
});
