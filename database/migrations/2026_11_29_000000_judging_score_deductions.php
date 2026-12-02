<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('judging_score_deductions', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('event_id')->index();
            $t->unsignedBigInteger('judge_id');
            $t->unsignedBigInteger('registration_id');
            $t->unsignedBigInteger('deduction_id');
            $t->unsignedSmallInteger('qty')->default(1);
            $t->timestamps();
            $t->unique(['judge_id', 'registration_id', 'deduction_id'], 'jsd_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('judging_score_deductions');
    }
};
