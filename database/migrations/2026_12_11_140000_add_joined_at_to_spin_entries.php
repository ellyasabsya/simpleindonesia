<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('spin_entries', fn (Blueprint $t) => $t->timestamp('joined_at')->nullable());
    }

    public function down(): void
    {
        Schema::table('spin_entries', fn (Blueprint $t) => $t->dropColumn('joined_at'));
    }
};
