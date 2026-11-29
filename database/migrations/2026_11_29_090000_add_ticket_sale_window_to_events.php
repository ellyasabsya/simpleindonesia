<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('events', function (Blueprint $t) {
            $t->date('ticket_sale_start')->nullable()->after('ticket_sales_open');
            $t->date('ticket_sale_end')->nullable()->after('ticket_sale_start');
        });
    }

    public function down(): void
    {
        Schema::table('events', function (Blueprint $t) {
            $t->dropColumn(['ticket_sale_start', 'ticket_sale_end']);
        });
    }
};
