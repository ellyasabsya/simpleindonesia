<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        foreach (['participant_code', 'reg_code'] as $c) {
            if (! Schema::hasColumn('registration_teams', $c)) {
                Schema::table('registration_teams', fn (Blueprint $t) => $t->string($c, 40)->nullable());
            }
        }

        // Beri ID ke tim yang sudah ada, urut dari pendaftaran terlama.
        $ids = DB::table('event_registrations')
            ->whereIn('id', DB::table('registration_teams')->select('event_registration_id'))
            ->orderBy('id')->pluck('id');
        foreach ($ids as $id) {
            \App\Support\RegistrationCode::assignTeams((int) $id);
        }
    }

    public function down(): void
    {
        foreach (['participant_code', 'reg_code'] as $c) {
            if (Schema::hasColumn('registration_teams', $c)) {
                Schema::table('registration_teams', fn (Blueprint $t) => $t->dropColumn($c));
            }
        }
    }
};
