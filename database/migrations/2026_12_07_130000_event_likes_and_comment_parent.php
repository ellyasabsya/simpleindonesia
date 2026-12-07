<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('event_likes')) {
            Schema::create('event_likes', function (Blueprint $t) {
                $t->id();
                $t->foreignId('event_id')->constrained()->cascadeOnDelete();
                $t->foreignId('user_id')->constrained()->cascadeOnDelete();
                $t->timestamps();
                $t->unique(['event_id', 'user_id']);
            });
        }
        if (! Schema::hasColumn('event_comments', 'parent_id')) {
            Schema::table('event_comments', function (Blueprint $t) {
                $t->unsignedBigInteger('parent_id')->nullable()->index();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('event_likes');
        if (Schema::hasColumn('event_comments', 'parent_id')) {
            Schema::table('event_comments', function (Blueprint $t) {
                $t->dropIndex(['parent_id']);
                $t->dropColumn('parent_id');
            });
        }
    }
};
