<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $dup = DB::table('users')->select(DB::raw('lower(trim(email)) as e'))
            ->groupBy(DB::raw('lower(trim(email))'))->havingRaw('count(*) > 1')->pluck('e');
        if ($dup->isNotEmpty()) {
            throw new RuntimeException('Email ganda beda huruf: '.$dup->implode(', ').'. Bersihkan dulu.');
        }
        DB::table('users')->update(['email' => DB::raw('lower(trim(email))')]);
        if (in_array(DB::getDriverName(), ['sqlite', 'pgsql'], true)) {
            DB::statement('create unique index if not exists users_email_lower_unique on users (lower(email))');
        }
    }

    public function down(): void
    {
        DB::statement('drop index if exists users_email_lower_unique');
    }
};
