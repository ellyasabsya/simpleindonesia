<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class SpinWheelService
{
    public function draw(int $eventId, int $userId, int $count = 1, bool $noRepeat = true, ?string $prize = null, bool $onlyJoined = false): array
    {
        // Kunci per event supaya klik ganda tidak menghasilkan pemenang yang sama.
        return Cache::lock("spin:{$eventId}", 10)->block(5, fn () => DB::transaction(function () use ($eventId, $userId, $count, $noRepeat, $prize, $onlyJoined) {
            $pool = DB::table('spin_entries')->where('event_id', $eventId)->where('is_active', true)
                ->when($noRepeat, fn ($q) => $q->whereNotIn('source_key', DB::table('spin_draws')->where('event_id', $eventId)->whereNull('reset_at')->select('source_key')))
                ->when($onlyJoined, fn ($q) => $q->whereNotNull('joined_at'))
                ->orderBy('id')->get()->all();

            if ($count < 1 || $count > count($pool)) {
                throw ValidationException::withMessages(['draw' => 'Peserta yang bisa diundi tidak cukup.']);
            }

            $winners = [];
            for ($i = 0; $i < $count; $i++) {
                $size = count($pool);
                [$entry] = array_splice($pool, random_int(0, $size - 1), 1);
                $row = [
                    'event_id' => $eventId, 'source_key' => $entry->source_key, 'name' => $entry->name,
                    'number' => $entry->number, 'prize' => $prize, 'pool_size' => $size,
                    'drawn_by' => $userId, 'drawn_at' => now(),
                ];
                $winners[] = ['id' => DB::table('spin_draws')->insertGetId($row)] + $row;
            }

            return $winners;
        }));
    }
}
