<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('team_invitations', function (Blueprint $t) {
            if (! Schema::hasColumn('team_invitations', 'answers')) {
                $t->longText('answers')->nullable();
            }
            if (! Schema::hasColumn('team_invitations', 'completed_at')) {
                $t->timestamp('completed_at')->nullable();
            }
        });
    }

    public function down(): void
    {
        Schema::table('team_invitations', function (Blueprint $t) {
            foreach (['answers', 'completed_at'] as $c) {
                if (Schema::hasColumn('team_invitations', $c)) {
                    $t->dropColumn($c);
                }
            }
        });
    }
};
