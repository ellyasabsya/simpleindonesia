<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('live_polls', function (Blueprint $t) {
            $t->id();
            $t->foreignId('event_id')->constrained()->cascadeOnDelete();
            $t->string('title', 150);
            $t->timestamps();
        });
        Schema::create('live_poll_questions', function (Blueprint $t) {
            $t->id();
            $t->foreignId('live_poll_id')->constrained()->cascadeOnDelete();
            $t->string('question', 300);
            $t->string('type', 20);
            $t->boolean('is_active')->default(false)->index();
            $t->timestamps();
        });
        Schema::create('live_poll_options', function (Blueprint $t) {
            $t->id();
            $t->foreignId('live_poll_question_id')->constrained()->cascadeOnDelete();
            $t->string('label', 150);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('live_poll_options');
        Schema::dropIfExists('live_poll_questions');
        Schema::dropIfExists('live_polls');
    }
};
