<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('live_poll_settings', function (Blueprint $t) {
            $t->foreignId('event_id')->primary()->constrained()->cascadeOnDelete();
            $t->boolean('is_public')->default(false);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('live_poll_settings');
    }
};
