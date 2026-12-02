<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('packages', function (Blueprint $t) {
            if (! Schema::hasColumn('packages', 'badge')) {
                $t->string('badge', 40)->nullable()->after('description');
            }
            if (! Schema::hasColumn('packages', 'kicker')) {
                $t->string('kicker', 60)->nullable()->after('badge');
            }
            if (! Schema::hasColumn('packages', 'is_featured')) {
                $t->boolean('is_featured')->default(false)->after('kicker');
            }
        });
    }

    public function down(): void
    {
        Schema::table('packages', function (Blueprint $t) {
            $t->dropColumn(['badge', 'kicker', 'is_featured']);
        });
    }
};
