<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;

/**
 * ATURAN BAKU: menu Registrasi hanya memuat peserta, yaitu pemegang tiket peserta
 * (bukan pengunjung atau umum). Semua halaman, ringkasan, dan ekspor Registrasi memakai aturan ini.
 */
class ParticipantTickets
{
    /** @param  array<int>  $eventIds */
    public static function typeIds(array $eventIds): array
    {
        return DB::table('ticket_types')->whereIn('event_id', $eventIds)
            ->where(fn ($q) => $q->whereNull('audience')->orWhere('audience', 'peserta')->orWhere('name', 'like', 'Pendaftaran%'))
            ->pluck('id')->all();
    }
}
