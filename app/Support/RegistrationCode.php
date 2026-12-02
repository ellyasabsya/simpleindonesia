<?php

namespace App\Support;

use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/** ID registrasi: KODE-KATEGORI-TAHUN-NOURUT, contoh BB-SMA-2026-001. */
class RegistrationCode
{
    /** Kategori bawaan untuk pendaftar yang tidak punya kategori (mis. pembeli tiket). */
    public const DEFAULT_CATEGORY = 'UMUM';

    public static function initials(string $title): string
    {
        $words = preg_split('/[^\p{L}]+/u', $title, -1, PREG_SPLIT_NO_EMPTY) ?: [];
        $words = array_values(array_filter(array_map(fn ($w) => Str::upper(Str::ascii($w)), $words)));
        if (count($words) >= 2) {
            return substr(implode('', array_map(fn ($w) => $w[0], $words)), 0, 4);
        }

        return substr($words[0] ?? 'EVT', 0, 3);
    }

    /** Singkatan event induk; dibuat sekali, unik, lalu disimpan. */
    public static function eventCode(int $rootId): string
    {
        $row = DB::table('events')->where('id', $rootId)->first(['id', 'title', 'code']);
        if ($row->code) {
            return $row->code;
        }
        $base = self::initials($row->title);
        $code = $base;
        $i = 2;
        while (DB::table('events')->where('code', $code)->where('id', '!=', $rootId)->exists()) {
            $code = $base.$i++;
        }
        DB::table('events')->where('id', $rootId)->update(['code' => $code]);

        return $code;
    }

    /** Buat ID baru untuk pendaftar di event (induk atau sub-event) dengan nama kategori tertentu. */
    public static function make(int $eventId, ?string $category = null): string
    {
        $ev = DB::table('events')->where('id', $eventId)->first(['id', 'parent_id']);
        $rootId = $ev->parent_id ?: $ev->id;
        $root = DB::table('events')->where('id', $rootId)->first(['starts_at']);

        $code = self::eventCode($rootId);
        $year = Carbon::parse($root->starts_at)->format('Y');
        $cat = Str::upper(preg_replace('/[^A-Za-z0-9]+/', '', Str::ascii((string) $category))) ?: self::DEFAULT_CATEGORY;
        $prefix = "$code-$cat-$year";

        return DB::transaction(function () use ($prefix) {
            DB::table('registration_counters')->insertOrIgnore(['prefix' => $prefix, 'last' => 0]);
            DB::table('registration_counters')->where('prefix', $prefix)->increment('last');
            $n = (int) DB::table('registration_counters')->where('prefix', $prefix)->value('last');

            return $prefix.'-'.str_pad((string) $n, 3, '0', STR_PAD_LEFT);
        });
    }

    private static function norm(?string $v): string
    {
        return Str::upper(preg_replace('/[^A-Za-z0-9]+/', '', Str::ascii((string) $v)));
    }

    /** ID Peserta perorangan: satu kode per akun per kategori di seluruh rangkaian. */
    public static function participantFor(int $eventId, int $userId, ?string $category = null): string
    {
        $ev = DB::table('events')->where('id', $eventId)->first(['id', 'parent_id']);
        $rootId = (int) ($ev->parent_id ?: $ev->id);
        $rows = DB::table('event_registrations as r')
            ->join('events as e', 'e.id', '=', 'r.event_id')
            ->leftJoin('event_participant_categories as c', 'c.id', '=', 'r.participant_category_id')
            ->where('r.user_id', $userId)
            ->where(fn ($q) => $q->where('e.id', $rootId)->orWhere('e.parent_id', $rootId))
            ->whereNotNull('r.participant_code')
            ->orderBy('r.id')->get(['r.participant_code', 'c.name as cat']);
        foreach ($rows as $x) {
            if (self::norm($x->cat) === self::norm($category)) {
                return $x->participant_code;
            }
        }

        return self::make($eventId, $category);
    }

    /** ID Peserta tim: akun + nama tim + kategori yang sama di seluruh rangkaian memakai satu kode. */
    public static function teamCode(int $eventId, int $userId, string $name, ?string $category): ?string
    {
        $ev = DB::table('events')->where('id', $eventId)->first(['id', 'parent_id']);
        $rootId = (int) ($ev->parent_id ?: $ev->id);
        $rows = DB::table('registration_teams as t')
            ->join('event_registrations as r', 'r.id', '=', 't.event_registration_id')
            ->join('events as e', 'e.id', '=', 'r.event_id')
            ->leftJoin('event_participant_categories as c', 'c.id', '=', 't.participant_category_id')
            ->where('r.user_id', $userId)
            ->where(fn ($q) => $q->where('e.id', $rootId)->orWhere('e.parent_id', $rootId))
            ->whereRaw('LOWER(TRIM(t.name)) = ?', [mb_strtolower(trim($name))])
            ->whereNotNull('t.participant_code')
            ->orderBy('t.id')->get(['t.participant_code', 'c.name as cat']);
        foreach ($rows as $x) {
            if (self::norm($x->cat) === self::norm($category)) {
                return $x->participant_code;
            }
        }

        return null;
    }

    /** Beri ID Peserta dan ID Registrasi ke setiap tim dalam satu pendaftaran. */
    public static function assignTeams(int $registrationId): void
    {
        $r = DB::table('event_registrations')->where('id', $registrationId)->first(['id', 'event_id', 'user_id']);
        $teams = DB::table('registration_teams as t')
            ->leftJoin('event_participant_categories as c', 'c.id', '=', 't.participant_category_id')
            ->where('t.event_registration_id', $registrationId)->orderBy('t.id')
            ->get(['t.id', 't.name', 'c.name as cat']);
        if (! $r || $teams->isEmpty()) {
            return;
        }
        $first = null;
        foreach ($teams as $t) {
            $pc = self::teamCode((int) $r->event_id, (int) $r->user_id, (string) $t->name, $t->cat) ?: self::make((int) $r->event_id, $t->cat);
            $rc = self::regCode($pc, (int) $r->event_id);
            DB::table('registration_teams')->where('id', $t->id)->update(['participant_code' => $pc, 'reg_code' => $rc]);
            $first = $first ?: [$pc, $rc];
        }
        // Kode pendaftaran induk mengikuti tim pertama agar pembaca lama tidak kosong.
        DB::table('event_registrations')->where('id', $r->id)->update(['participant_code' => $first[0], 'reg_code' => $first[1]]);
    }

    /** Tiket: pakai ID peserta lama untuk akun pembeli + nama pemegang yang sama di seluruh rangkaian. */
    public static function existingTicketCode(int $eventId, ?string $email, string $holderName): ?string
    {
        $name = mb_strtolower(trim($holderName));
        $email = mb_strtolower(trim((string) $email));
        if ($email === '' || $name === '') {
            return null;
        }
        $ev = DB::table('events')->where('id', $eventId)->first(['id', 'parent_id']);
        $rootId = (int) ($ev->parent_id ?: $ev->id);

        return DB::table('ticket_holders as h')
            ->join('ticket_orders as o', 'o.id', '=', 'h.ticket_order_id')
            ->join('events as e', 'e.id', '=', 'o.event_id')
            ->whereRaw('LOWER(TRIM(o.buyer_email)) = ?', [$email])
            ->where(fn ($q) => $q->where('e.id', $rootId)->orWhere('e.parent_id', $rootId))
            ->whereRaw('LOWER(TRIM(h.holder_name)) = ?', [$name])
            ->whereNotNull('h.participant_code')
            ->orderBy('h.id')->value('h.participant_code') ?: null;
    }

    /** Nama pemegang yang sudah punya tiket aktif (email pembeli sama) di kegiatan ini, atau kembar di pesanan yang sama. Null kalau aman. */
    public static function duplicateTicketHolder(int $eventId, string $email, array $names, ?string $audience = null): ?string
    {
        if ($audience !== null && $audience !== 'peserta') {
            return null;
        }
        $norm = [];
        foreach ($names as $n) {
            $k = mb_strtolower(trim((string) $n));
            if ($k === '') {
                continue;
            }
            if (isset($norm[$k])) {
                return trim((string) $n);
            }
            $norm[$k] = trim((string) $n);
        }
        $email = mb_strtolower(trim($email));
        // Kunci per email: satu email hanya boleh punya satu pendaftaran peserta per kegiatan, apa pun nama pemegangnya.
        if ($email !== '') {
            $taken = DB::table('ticket_orders')
                ->where('event_id', $eventId)
                ->whereIn('status', ['lunas', 'menunggu_verifikasi', 'menunggu'])
                ->where(fn ($q) => $q->where('status', '!=', 'menunggu')->orWhere('expires_at', '>', now()))
                ->whereIn('ticket_type_id', DB::table('ticket_types')->where('event_id', $eventId)
                    ->where(fn ($q) => $q->where('audience', 'peserta')->orWhere('name', 'like', 'Pendaftaran%'))
                    ->select('id'))
                ->whereRaw('LOWER(TRIM(buyer_email)) = ?', [$email])
                ->exists();
            if ($taken) {
                return $email;
            }
        }
        if ($email === '' || ! $norm) {
            return null;
        }
        $orders = DB::table('ticket_orders')
            ->where('event_id', $eventId)
            ->whereIn('status', ['lunas', 'menunggu_verifikasi', 'menunggu'])
            ->whereRaw('LOWER(TRIM(buyer_email)) = ?', [$email])
            ->pluck('holders');
        foreach ($orders as $json) {
            foreach ((array) json_decode((string) $json, true) as $h) {
                $k = mb_strtolower(trim((string) $h));
                if (isset($norm[$k])) {
                    return $norm[$k];
                }
            }
        }

        return null;
    }

    /** ID Registrasi: ID Peserta + nomor sub-event, contoh BB-UMUM-2026-001-E1. Unik per pendaftaran. */
    public static function regCode(string $participantCode, int $eventId): string
    {
        $n = (int) (DB::table('events')->where('id', $eventId)->value('sub_order') ?: 1);
        $base = "$participantCode-E$n";
        $code = $base;
        for ($i = 2; DB::table('event_registrations')->where('reg_code', $code)->exists() || DB::table('ticket_holders')->where('reg_code', $code)->exists() || DB::table('registration_teams')->where('reg_code', $code)->exists(); $i++) {
            $code = $base.'-'.$i;
        }

        return $code;
    }

    /** Isi participant_code dan reg_code untuk satu pendaftar form. */
    public static function assign(int $registrationId): void
    {
        $r = DB::table('event_registrations')->where('id', $registrationId)->first(['id', 'event_id', 'user_id', 'participant_category_id']);
        if (! $r) {
            return;
        }
        if (DB::table('registration_teams')->where('event_registration_id', $registrationId)->exists()) {
            self::assignTeams($registrationId);

            return;
        }
        $cat = null;
        if ($r->participant_category_id) {
            $cat = collect(Judging::categories((int) $r->event_id))->firstWhere('id', (int) $r->participant_category_id)['name'] ?? null;
        }
        $pc = self::participantFor((int) $r->event_id, (int) $r->user_id, $cat);
        DB::table('event_registrations')->where('id', $r->id)->update(['participant_code' => $pc, 'reg_code' => self::regCode($pc, (int) $r->event_id)]);
    }
}
