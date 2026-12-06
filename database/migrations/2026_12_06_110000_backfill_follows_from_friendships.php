<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('friendships') || ! Schema::hasTable('follows')) {
            return;
        }
        DB::table('friendships')->where('status', 'accepted')->orderBy('id')->chunkById(500, function ($rows) {
            foreach ($rows as $r) {
                DB::table('follows')->insertOrIgnore(['follower_id' => $r->user_id, 'followed_id' => $r->friend_id, 'created_at' => now(), 'updated_at' => now()]);
            }
        });
    }

    public function down(): void
    {
    }
};
