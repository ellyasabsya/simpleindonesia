<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;

/**
 * ATURAN BAKU: sebuah tim dinyatakan LENGKAP hanya jika setiap slot (1 sampai team_size)
 * berisi undangan berstatus "diterima". Undangan menunggu, ditolak, dibatalkan, atau
 * kedaluwarsa tidak dihitung. Kolom registration_teams.members bukan dasar hitungan.
 * Semua tampilan dan pengecekan "tim lengkap" wajib memakai kelas ini.
 */
class TeamCompleteness
{
    /** @return array<int, array{accepted:int, size:int, complete:bool}> keyed by team id */
    public static function stats(array $teamIds): array
    {
        $teamIds = array_values(array_unique(array_map('intval', $teamIds)));
        if (! $teamIds) {
            return [];
        }

        $sizes = DB::table('registration_teams as t')
            ->join('event_registrations as r', 'r.id', '=', 't.event_registration_id')
            ->join('events as e', 'e.id', '=', 'r.event_id')
            ->whereIn('t.id', $teamIds)
            ->pluck('e.team_size', 't.id');

        $taken = [];
        DB::table('team_invitations')
            ->whereIn('registration_team_id', $teamIds)
            ->where('status', 'diterima')
            ->get(['registration_team_id as tid', 'slot'])
            ->each(function ($i) use (&$taken) {
                $taken[(int) $i->tid][(int) $i->slot] = true;
            });

        $out = [];
        foreach ($teamIds as $id) {
            $size = max(1, (int) ($sizes[$id] ?? 1));
            $accepted = 0;
            for ($s = 1; $s <= $size; $s++) {
                if (isset($taken[$id][$s])) {
                    $accepted++;
                }
            }
            $out[$id] = ['accepted' => $accepted, 'size' => $size, 'complete' => $accepted === $size];
        }

        return $out;
    }

    public static function isComplete(int $teamId): bool
    {
        return self::stats([$teamId])[$teamId]['complete'] ?? false;
    }
}
