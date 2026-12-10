<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('live_poll_questions', function (Blueprint $t) {
            $t->boolean('show_results')->default(false);
        });
        Schema::create('live_poll_responses', function (Blueprint $t) {
            $t->id();
            $t->foreignId('live_poll_question_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->timestamp('created_at')->nullable();
            $t->unique(['live_poll_question_id', 'user_id']);
        });
        Schema::create('live_poll_answers', function (Blueprint $t) {
            $t->id();
            $t->foreignId('live_poll_response_id')->constrained()->cascadeOnDelete();
            $t->foreignId('live_poll_option_id')->constrained()->cascadeOnDelete();
            $t->unique(['live_poll_response_id', 'live_poll_option_id']);
            $t->index('live_poll_option_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('live_poll_answers');
        Schema::dropIfExists('live_poll_responses');
        Schema::table('live_poll_questions', function (Blueprint $t) {
            $t->dropColumn('show_results');
        });
    }
};
