<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $desc = [
            'iklan' => 'Tampilkan event Anda di halaman utama dan kelola pendaftarannya.',
            'starter' => 'Untuk program kecil yang butuh check-in QR dan laporan gabungan.',
            'professional' => 'Operasional lengkap untuk series kegiatan, dari tiket sampai penilaian juri.',
            'ticketing' => 'Jual tiket online tanpa biaya di muka, bayar lewat bagi hasil.',
        ];
        $kicker = [
            'iklan' => 'Tayangkan event Anda',
            'starter' => 'Program kecil',
            'professional' => 'Untuk series kegiatan',
        ];

        $rows = DB::table('packages')->get();
        $hasFeatured = $rows->contains(fn ($r) => (bool) $r->is_featured);

        foreach ($rows as $p) {
            $mods = (array) json_decode((string) $p->modules, true);
            $theme = match (true) {
                in_array('professional', $mods, true) => 'professional',
                in_array('starter', $mods, true) => 'starter',
                in_array('ticketing', $mods, true) || in_array('voting', $mods, true) => 'ticketing',
                default => 'iklan',
            };

            $upd = [];
            if (blank($p->description)) {
                $upd['description'] = $desc[$theme];
            }
            if (blank($p->kicker)) {
                $upd['kicker'] = $kicker[$theme] ?? null;
            }
            if (blank($p->badge)) {
                $upd['badge'] = $p->name;
            }
            if (! $hasFeatured && $theme === 'professional') {
                $upd['is_featured'] = 1;
            }
            if ($upd) {
                DB::table('packages')->where('id', $p->id)->update($upd);
            }
        }
    }

    public function down(): void
    {
    }
};
