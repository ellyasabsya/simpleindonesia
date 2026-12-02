<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/** ID peserta untuk anggota tim: <ID tim>-P<slot>. Dibuat saat dibutuhkan, tidak mengubah ID yang sudah ada. */
class TeamMemberCodes
{
    public static function ready(): bool
    {
        return TeamCodes::ready() && Schema::hasColumn('team_invitations', 'participant_code');
    }

    public static function ensure(array $regIds): void
    {
        if (! $regIds || ! self::ready()) {
            return;
        }
        TeamCodes::ensure($regIds);
        $rows = DB::table('team_invitations as i')
            ->join('registration_teams as t', 't.id', '=', 'i.registration_team_id')
            ->whereIn('t.event_registration_id', $regIds)
            ->where('i.status', 'diterima')->whereNull('i.participant_code')
            ->whereNotNull('t.team_code')->where('t.team_code', '!=', '')
            ->get(['i.id', 'i.slot', 't.team_code']);
        foreach ($rows as $r) {
            DB::table('team_invitations')->where('id', $r->id)->whereNull('participant_code')
                ->update(['participant_code' => $r->team_code.'-P'.$r->slot]);
        }
    }

    public static function ensureTeams(array $teamIds): void
    {
        if (! $teamIds) {
            return;
        }
        self::ensure(DB::table('registration_teams')->whereIn('id', $teamIds)->pluck('event_registration_id')->unique()->values()->all());
    }

    public static function ensureScope(array $eventIds): void
    {
        self::ensure(DB::table('event_registrations')->whereIn('event_id', $eventIds)
            ->whereIn('status', ['terdaftar', 'disetujui', 'lunas'])->pluck('id')->all());
    }
}
