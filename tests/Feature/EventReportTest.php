<?php

use App\Models\Event;
use App\Models\Institution;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

use function Pest\Laravel\actingAs;

beforeEach(fn () => $this->withoutVite());

function reportEvent(User $user, array $features = ['tiket_multi', 'qr_checkin', 'laporan_gabungan']): Event
{
    $institution = Institution::where('user_id', $user->id)->first()
        ?? Institution::factory()->approved()->for($user)->create();

    return Event::create([
        'institution_id' => $institution->id,
        'title' => 'Event Laporan '.Str::random(6),
        'slug' => 'event-laporan-'.Str::random(8),
        'category' => 'seminar',
        'location' => 'Batam',
        'starts_at' => now()->addDays(3)->toDateString(),
        'ends_at' => now()->addDays(4)->toDateString(),
        'status' => 'published',
        'package_snapshot' => ['name' => 'Ticketing', 'share_percent' => 10, 'features' => $features],
    ]);
}

function reportType(Event $event): int
{
    return DB::table('ticket_types')->insertGetId([
        'event_id' => $event->id, 'name' => 'Reguler', 'price' => 30000, 'quota' => 100,
        'valid_from' => now()->subYear()->toDateString(),
        'valid_until' => now()->addYear()->toDateString(),
        'created_at' => now(), 'updated_at' => now(),
    ]);
}

function reportOrder(Event $event, int $typeId, string $status, int $qty, int $subtotal, $when): void
{
    DB::table('ticket_orders')->insert([
        'event_id' => $event->id, 'ticket_type_id' => $typeId, 'code' => 'TKT-'.Str::upper(Str::random(10)),
        'buyer_name' => 'Pembeli', 'buyer_email' => 'p@example.com', 'buyer_phone' => '0800',
        'quantity' => $qty, 'subtotal' => $subtotal, 'fee' => 0, 'total' => $subtotal, 'holders' => '[]',
        'status' => $status, 'paid_at' => $status === 'lunas' ? $when : null,
        'created_at' => $when, 'updated_at' => $when,
    ]);
}

it('menghitung ringkasan dari database dan menjaga bentuk props lama', function () {
    $user = User::factory()->create();
    $event = reportEvent($user);
    $type = reportType($event);
    reportOrder($event, $type, 'lunas', 3, 90000, now());
    reportOrder($event, $type, 'menunggu', 1, 30000, now());
    reportOrder($event, $type, 'kedaluwarsa', 2, 60000, now());

    actingAs($user)->get("/panel/event/{$event->id}/laporan")
        ->assertOk()
        ->assertInertia(fn ($p) => $p
            ->component('panel/events/laporan')
            ->where('summary.lunas', 3)
            ->where('summary.menunggu', 1)
            ->where('summary.batal', 2)
            ->where('summary.total', 4)
            ->where('summary.revenue', 90000)
            ->where('payment.lunas', 3)
            ->has('trend', 1)
            ->has('subs', 1)
            ->has('types', 1));
});

it('memfilter periode dan menghitung periode sebelumnya', function () {
    $user = User::factory()->create();
    $event = reportEvent($user);
    $type = reportType($event);
    reportOrder($event, $type, 'lunas', 3, 90000, now());
    reportOrder($event, $type, 'lunas', 2, 60000, now()->subDays(40));

    actingAs($user)->get("/panel/event/{$event->id}/laporan?periode=30")
        ->assertInertia(fn ($p) => $p
            ->where('summary.lunas', 3)
            ->where('prev.lunas', 2)
            ->where('period.days', 30)
            ->has('series', 30));

});

it('menampilkan semua waktu tanpa periode sebelumnya bila periode kosong', function () {
    $user = User::factory()->create();
    $event = reportEvent($user);
    $type = reportType($event);
    reportOrder($event, $type, 'lunas', 3, 90000, now());
    reportOrder($event, $type, 'lunas', 2, 60000, now()->subDays(40));

    actingAs($user)->get("/panel/event/{$event->id}/laporan")
        ->assertInertia(fn ($p) => $p->where('summary.lunas', 5)->where('prev', null));
});

it('menolak laporan event milik lembaga lain', function () {
    $owner = User::factory()->create();
    $event = reportEvent($owner);
    $other = User::factory()->create();
    Institution::factory()->approved()->for($other)->create();

    actingAs($other)->get("/panel/event/{$event->id}/laporan")->assertNotFound();
});

it('menampilkan tab sesuai menu paket', function () {
    $user = User::factory()->create();
    $event = reportEvent($user);

    actingAs($user)->get("/panel/event/{$event->id}/laporan")
        ->assertInertia(fn ($p) => $p->where('tabs', fn ($t) => collect($t)->all() === ['ringkasan', 'peserta', 'keuangan', 'tiket', 'aktivitas']));
});

it('menghitung kehadiran peserta formulir dari event_registrations', function () {
    $user = User::factory()->create();
    $event = reportEvent($user);
    foreach ([[now(), 'terdaftar'], [null, 'terdaftar'], [null, 'menunggu'], [now(), 'ditolak']] as [$checked, $status]) {
        DB::table('event_registrations')->insert([
            'user_id' => User::factory()->create()->id, 'event_id' => $event->id, 'status' => $status,
            'total_fee' => 0, 'checked_in_at' => $checked, 'created_at' => now(), 'updated_at' => now(),
        ]);
    }

    actingAs($user)->get("/panel/event/{$event->id}/laporan")
        ->assertOk()
        ->assertInertia(fn ($p) => $p
            ->where('attendance.total', 2)
            ->where('attendance.hadir', 1)
            ->where('attendance.pct', 50));
});
