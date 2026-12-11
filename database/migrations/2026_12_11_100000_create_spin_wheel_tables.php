<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('spin_entries', function (Blueprint $t) {
            $t->id();
            $t->foreignId('event_id')->constrained()->cascadeOnDelete();
            $t->string('source_key');
            $t->string('name');
            $t->string('number')->nullable();
            $t->string('category')->nullable();
            $t->boolean('is_active')->default(true);
            $t->timestamps();
            $t->unique(['event_id', 'source_key']);
        });

        // Salinan nama disimpan agar riwayat tetap utuh walau peserta dihapus.
        Schema::create('spin_draws', function (Blueprint $t) {
            $t->id();
            $t->foreignId('event_id')->constrained()->cascadeOnDelete();
            $t->string('source_key');
            $t->string('name');
            $t->string('number')->nullable();
            $t->string('prize')->nullable();
            $t->unsignedInteger('pool_size');
            $t->unsignedBigInteger('drawn_by');
            $t->timestamp('drawn_at');
            $t->index(['event_id', 'source_key']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('spin_draws');
        Schema::dropIfExists('spin_entries');
    }
};
