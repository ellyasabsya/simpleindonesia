<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('events', 'form_sent_at')) {
            Schema::table('events', fn (Blueprint $t) => $t->timestamp('form_sent_at')->nullable());
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('events', 'form_sent_at')) {
            Schema::table('events', fn (Blueprint $t) => $t->dropColumn('form_sent_at'));
        }
    }
};
