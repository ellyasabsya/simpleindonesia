<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('team_invitations', function (Blueprint $t) {
            if (! Schema::hasColumn('team_invitations', 'participant_code')) {
                $t->string('participant_code', 64)->nullable()->unique();
            }
            if (! Schema::hasColumn('team_invitations', 'checked_in_at')) {
                $t->timestamp('checked_in_at')->nullable();
            }
            if (! Schema::hasColumn('team_invitations', 'checked_in_by')) {
                $t->unsignedBigInteger('checked_in_by')->nullable();
            }
        });
    }

    public function down(): void
    {
        Schema::table('team_invitations', function (Blueprint $t) {
            foreach (['participant_code', 'checked_in_at', 'checked_in_by'] as $c) {
                if (Schema::hasColumn('team_invitations', $c)) {
                    $t->dropColumn($c);
                }
            }
        });
    }
};
