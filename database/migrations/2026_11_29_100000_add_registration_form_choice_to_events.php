<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('events', 'registration_form_choice')) {
            Schema::table('events', function (Blueprint $t) {
                // null = belum diputuskan, none = tanpa form tambahan, custom = pakai form tambahan
                $t->string('registration_form_choice', 10)->nullable();
            });
        }

        // Event lama jangan tiba-tiba memunculkan pertanyaan: yang sudah punya kolom form dianggap custom,
        // yang sudah punya peserta disetujui tanpa form dianggap none.
        foreach (DB::table('events')->whereNull('registration_form_choice')->get(['id', 'registration_fields']) as $e) {
            $fields = json_decode((string) $e->registration_fields, true) ?: [];
            $has = collect($fields)->contains(fn ($f) => empty($f['archived']));
            if ($has) {
                DB::table('events')->where('id', $e->id)->update(['registration_form_choice' => 'custom']);

                continue;
            }
            if (DB::table('event_registrations')->where('event_id', $e->id)->where('status', 'terdaftar')->exists()) {
                DB::table('events')->where('id', $e->id)->update(['registration_form_choice' => 'none']);
            }
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('events', 'registration_form_choice')) {
            Schema::table('events', fn (Blueprint $t) => $t->dropColumn('registration_form_choice'));
        }
    }
};
