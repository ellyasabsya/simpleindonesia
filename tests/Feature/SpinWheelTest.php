<?php

use App\Models\Institution;
use App\Models\User;
use Illuminate\Support\Facades\DB;

use function Pest\Laravel\actingAs;

function spinSetup(): array
{
    $user = User::factory()->create();
    $institution = Institution::factory()->approved()->for($user)->create();
    $id = DB::table('events')->insertGetId([
        'institution_id' => $institution->id, 'title' => 'Seminar', 'slug' => 'seminar-'.uniqid(),
        'starts_at' => now()->toDateString(), 'ends_at' => now()->toDateString(),
        'status' => 'published', 'package_snapshot' => '{}',
    ]);

    return [$user, $id, "/panel/event/{$id}/games/spin-wheel"];
}

it('draws without repeating a winner', function () {
    [$user, $id, $url] = spinSetup();
    actingAs($user)->post("$url/entries", ['names' => "Ani\nBudi"])->assertRedirect();

    actingAs($user)->post("$url/draw", ['count' => 2, 'no_repeat' => true])->assertSessionHasNoErrors();
    actingAs($user)->post("$url/draw", ['count' => 1, 'no_repeat' => true])->assertSessionHasErrors('draw');

    expect(DB::table('spin_draws')->where('event_id', $id)->distinct()->count('source_key'))->toBe(2);
});

it('blocks another organizer', function () {
    [, , $url] = spinSetup();
    [$other] = spinSetup();

    actingAs($other)->post("$url/entries", ['names' => 'Penyusup'])->assertNotFound();
    actingAs($other)->post("$url/draw", ['count' => 1, 'no_repeat' => true])->assertNotFound();
});

it('imports only registrations of its own event', function () {
    [$user, $id, $url] = spinSetup();
    [, $otherId] = spinSetup();
    foreach ([$id, $otherId] as $event) {
        DB::table('event_registrations')->insert(['user_id' => User::factory()->create()->id, 'event_id' => $event, 'status' => 'terdaftar']);
    }

    actingAs($user)->post("$url/import")->assertRedirect();
    actingAs($user)->post("$url/import")->assertRedirect();

    expect(DB::table('spin_entries')->where('event_id', $id)->count())->toBe(1);
});

it('opens the wheel page', function () {
    [$user, , $url] = spinSetup();
    $this->withoutVite();

    actingAs($user)->get($url)->assertOk();
});

it('lets only registered users join by QR', function () {
    [, $id] = spinSetup();
    $this->withoutVite();
    $member = User::factory()->create();
    DB::table('event_registrations')->insert(['user_id' => $member->id, 'event_id' => $id, 'status' => 'terdaftar']);

    actingAs($member)->get("/roda/{$id}")->assertOk();
    actingAs($member)->get("/roda/{$id}")->assertOk();
    actingAs(User::factory()->create())->get("/roda/{$id}")->assertOk();

    expect(DB::table('spin_entries')->where('event_id', $id)->count())->toBe(1);
});

it('draws only scanned participants in QR mode', function () {
    [$user, , $url] = spinSetup();
    actingAs($user)->post("$url/entries", ['names' => 'Ani']);

    actingAs($user)->post("$url/draw", ['count' => 1, 'no_repeat' => true, 'qr' => true])->assertSessionHasErrors('draw');
});
