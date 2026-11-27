<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('event_ledger')) {
            return;
        }
        Schema::create('event_ledger', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('event_id');
            $t->string('source', 20);
            $t->unsignedBigInteger('source_id')->nullable();
            $t->string('direction', 10)->default('masuk');
            $t->string('status', 10)->default('aktif');
            $t->bigInteger('gross')->default(0);
            $t->bigInteger('service_fee')->default(0);
            $t->bigInteger('mdr_fee')->default(0);
            $t->dateTime('occurred_at')->nullable();
            $t->dateTime('voided_at')->nullable();
            $t->string('label', 190)->nullable();
            $t->text('note')->nullable();
            $t->timestamps();
            $t->unique(['source', 'source_id']);
            $t->index(['event_id', 'status', 'occurred_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('event_ledger');
    }
};
