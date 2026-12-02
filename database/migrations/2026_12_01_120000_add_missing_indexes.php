<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** @var array<string, string[]> tabel => kolom yang perlu index */
    private array $targets = [
        'event_registrations' => ['participant_category_id'],
        'registration_teams' => ['participant_category_id'],
        'team_invitations' => ['participant_category_id'],
        'judging_scores' => ['registration_id', 'criterion_id'],
        'judging_score_deductions' => ['registration_id'],
        'judges' => ['user_id'],
        'voting_orders' => ['gift_id'],
        'events' => ['midtrans_order_id'],
        'daily_checkins' => ['holder_id'],
    ];

    public function up(): void
    {
        foreach ($this->targets as $table => $cols) {
            if (! Schema::hasTable($table)) {
                continue;
            }
            foreach ($cols as $col) {
                if (! Schema::hasColumn($table, $col) || Schema::hasIndex($table, [$col])) {
                    continue;
                }
                try {
                    Schema::table($table, fn (Blueprint $t) => $t->index($col));
                } catch (\Throwable $e) {
                    Log::warning("add_missing_indexes: gagal {$table}.{$col}: ".$e->getMessage());
                }
            }
        }
    }

    public function down(): void
    {
        foreach ($this->targets as $table => $cols) {
            if (! Schema::hasTable($table)) {
                continue;
            }
            foreach ($cols as $col) {
                $name = "{$table}_{$col}_index";
                if (Schema::hasColumn($table, $col) && Schema::hasIndex($table, $name)) {
                    Schema::table($table, fn (Blueprint $t) => $t->dropIndex($name));
                }
            }
        }
    }
};
