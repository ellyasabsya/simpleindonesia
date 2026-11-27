<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('promos', function (Blueprint $t) {
            $t->id();
            $t->string('title', 120);
            $t->string('image_path');
            $t->string('url', 500);
            $t->boolean('show_event')->default(true);
            $t->boolean('show_tiket')->default(true);
            $t->boolean('show_voting')->default(true);
            $t->date('starts_at')->nullable();
            $t->date('ends_at')->nullable();
            $t->unsignedInteger('sort')->default(0);
            $t->boolean('active')->default(true);
            $t->unsignedBigInteger('clicks')->default(0);
            $t->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('promos');
    }
};
