<?php

use App\Models\PostImage;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

use function Pest\Laravel\actingAs;

beforeEach(fn () => $this->withoutVite());

it('compresses uploaded photos and keeps their orientation', function (int $w, int $h) {
    Storage::fake('public');
    $u = User::factory()->create(['email_verified_at' => now()]);
    actingAs($u)->post('/kiriman', ['photos' => [UploadedFile::fake()->image('f.jpg', $w, $h)]])->assertRedirect();
    $path = PostImage::first()->path;
    [$iw, $ih] = getimagesize(Storage::disk('public')->path($path));
    expect(max($iw, $ih))->toBeLessThanOrEqual(1600);
    expect($iw > $ih)->toBe($w > $h);
})->with([[4000, 3000], [3000, 4000]]);
