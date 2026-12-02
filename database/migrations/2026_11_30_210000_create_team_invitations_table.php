<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('team_invitations', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('registration_team_id')->index();
            $t->unsignedBigInteger('event_id')->index();
            $t->unsignedBigInteger('participant_category_id')->default(0);
            $t->unsignedSmallInteger('slot');
            $t->string('email', 150)->index();
            $t->unsignedBigInteger('user_id')->nullable()->index();
            $t->string('token', 64)->unique();
            $t->string('status', 20)->default('menunggu');
            $t->unsignedBigInteger('invited_by')->nullable();
            $t->timestamp('accepted_at')->nullable();
            // Pengaman di level database: terisi hanya saat undangan aktif (menunggu/diterima).
            $t->string('active_key', 60)->nullable()->unique();   // satu slot hanya satu undangan aktif
            $t->string('person_key', 220)->nullable()->unique();  // satu email hanya sekali per lomba + kategori
            $t->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('team_invitations');
    }
};
