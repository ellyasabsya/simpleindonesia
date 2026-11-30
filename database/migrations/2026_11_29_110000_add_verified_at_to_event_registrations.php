<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('event_registrations', 'verified_at')) {
            Schema::table('event_registrations', function (Blueprint $t) {
                $t->timestamp('verified_at')->nullable();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('event_registrations', 'verified_at')) {
            Schema::table('event_registrations', fn (Blueprint $t) => $t->dropColumn('verified_at'));
        }
    }
};
