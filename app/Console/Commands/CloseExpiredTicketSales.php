<?php

namespace App\Console\Commands;

use App\Models\Event;
use Illuminate\Console\Command;

class CloseExpiredTicketSales extends Command
{
    protected $signature = 'tiket:tutup-otomatis';

    protected $description = 'Matikan saklar penjualan tiket untuk event yang jendela pendaftarannya sudah tutup';

    public function handle(): int
    {
        $n = 0;
        foreach (Event::where('ticket_sales_open', 1)->get() as $e) {
            if ($e->closeTicketSalesIfExpired()) {
                $n++;
                $this->line("Ditutup: #{$e->id} {$e->title}");
            }
        }
        $this->info("Selesai, {$n} event ditutup.");

        return self::SUCCESS;
    }
}
