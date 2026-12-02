<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('registration_teams', function (Blueprint $table) {
            $table->string('status')->default('menunggu');
            $table->string('review_note')->nullable();
            $table->timestamp('reviewed_at')->nullable();
        });

        DB::statement("update registration_teams set status = coalesce((select r.status from event_registrations r where r.id = registration_teams.event_registration_id), 'menunggu')");
    }

    public function down(): void
    {
        Schema::table('registration_teams', function (Blueprint $table) {
            $table->dropColumn(['status', 'review_note', 'reviewed_at']);
        });
    }
};
