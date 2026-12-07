<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        foreach (['answers' => fn (Blueprint $t) => $t->longText('answers')->nullable(), 'completed_at' => fn (Blueprint $t) => $t->timestamp('completed_at')->nullable()] as $col => $add) {
            if (! Schema::hasColumn('ticket_holders', $col)) {
                Schema::table('ticket_holders', $add);
            }
        }
    }

    public function down(): void
    {
        foreach (['answers', 'completed_at'] as $col) {
            if (Schema::hasColumn('ticket_holders', $col)) {
                Schema::table('ticket_holders', fn (Blueprint $t) => $t->dropColumn($col));
            }
        }
    }
};
