<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('event_rundown_items')) {
            return;
        }
        Schema::table('event_rundown_items', function (Blueprint $t) {
            if (! Schema::hasColumn('event_rundown_items', 'remind_minutes')) {
                $t->unsignedInteger('remind_minutes')->nullable();
            }
            if (! Schema::hasColumn('event_rundown_items', 'reminded_at')) {
                $t->timestamp('reminded_at')->nullable();
            }
        });
    }

    public function down(): void
    {
        if (Schema::hasTable('event_rundown_items')) {
            Schema::table('event_rundown_items', function (Blueprint $t) {
                foreach (['remind_minutes', 'reminded_at'] as $col) {
                    if (Schema::hasColumn('event_rundown_items', $col)) {
                        $t->dropColumn($col);
                    }
                }
            });
        }
    }
};
