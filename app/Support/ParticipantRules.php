<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/** Aturan baku peserta: juri dan peserta tidak boleh bertumpuk dalam satu event utama beserta sub-eventnya. */
class ParticipantRules
{
    public const CLOSED = ['ditolak', 'batal', 'dibatalkan', 'kedaluwarsa'];

    public const JUDGE_MSG = 'Akun ini terdaftar sebagai juri di event ini, jadi tidak bisa menjadi peserta. Juri tidak boleh ikut lomba di event yang sama.';

    public const PARTICIPANT_MSG = 'Akun ini sudah menjadi peserta di event ini (atau salah satu sub-eventnya), jadi tidak bisa menjadi juri.';

    /** Id event utama beserta semua sub-eventnya, dihitung dari event mana pun dalam rangkaian. */
    public static function family(int $eventId): array
    {
        $parent = DB::table('events')->where('id', $eventId)->value('parent_id');
        $root = (int) ($parent ?: $eventId);

        return DB::table('events')->where('id', $root)->orWhere('parent_id', $root)
            ->pluck('id')->map(fn ($i) => (int) $i)->all();
    }

    public static function isJudge(int $userId, int $eventId): bool
    {
        $ids = self::family($eventId);

        return DB::table('judges')->where('user_id', $userId)->whereIn('event_id', $ids)->exists()
            || DB::table('judge_invitations')->where('user_id', $userId)->whereIn('event_id', $ids)
                ->whereNotIn('status', ['ditolak', 'batal', 'dibatalkan'])->exists();
    }

    public static function isParticipant(int $userId, int $eventId): bool
    {
        $ids = self::family($eventId);

        return DB::table('event_registrations')->where('user_id', $userId)->whereIn('event_id', $ids)
            ->whereNotIn('status', self::CLOSED)->exists()
            || DB::table('team_invitations')->where('user_id', $userId)->whereIn('event_id', $ids)
                ->where('status', 'diterima')->exists();
    }

    public static function assertCanRegister($user, int $eventId, string $key = 'form'): void
    {
        if (self::isJudge((int) $user->id, $eventId)) {
            throw ValidationException::withMessages([$key => self::JUDGE_MSG]);
        }
    }

    public static function assertCanJudge($user, int $eventId, string $key = 'email'): void
    {
        if (self::isParticipant((int) $user->id, $eventId)) {
            throw ValidationException::withMessages([$key => self::PARTICIPANT_MSG]);
        }
    }

    /** Untuk undangan tim: email yang akunnya juri di keluarga event ini ditolak. */
    public static function assertEmailNotJudge(int $eventId, string $email, string $key = 'email'): void
    {
        $uid = DB::table('users')->whereRaw('lower(email) = ?', [mb_strtolower(trim($email))])->value('id');
        if ($uid && self::isJudge((int) $uid, $eventId)) {
            throw ValidationException::withMessages([$key => self::JUDGE_MSG]);
        }
    }
}
