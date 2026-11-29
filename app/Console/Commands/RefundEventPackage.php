<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class RefundEventPackage extends Command
{
    protected $signature = 'event:refund {id : ID event utama} {--reason= : Alasan refund}';
    protected $description = 'Tandai paket event lunas sebagai dikembalikan (keluar dari pendapatan platform)';

    public function handle(): int
    {
        $e = DB::table('events')->whereNull('parent_id')->where('id', $this->argument('id'))->first();
        if (! $e) {
            $this->error('Event utama tidak ditemukan.');
            return self::FAILURE;
        }
        $note = trim(($e->payment_note ? $e->payment_note."\n" : '').'[Refund '.now(config('app.agenda_timezone', 'Asia/Jakarta'))->format('Y-m-d H:i').'] '.($this->option('reason') ?: '-'));
        $n = DB::table('events')->where('id', $e->id)->where('payment_status', 'lunas')
            ->update(['payment_status' => 'dikembalikan', 'payment_note' => $note, 'updated_at' => now()]);
        if (! $n) {
            $this->error("Status saat ini '{$e->payment_status}', hanya 'lunas' yang bisa di-refund.");
            return self::FAILURE;
        }
        $this->info("Event #{$e->id} ({$e->title}) ditandai dikembalikan. Transfer uangnya ke lembaga tetap manual.");
        $snap = json_decode((string) $e->package_snapshot, true) ?: [];
        $fee = (int) ($snap['service_fee'] ?? 0);
        if ($fee > 0) {
            $pkg = (int) ($snap['estimated_upfront'] ?? 0);
            $this->warn('Kembalikan hanya Rp'.number_format($pkg, 0, ',', '.').' (harga paket). Biaya layanan Rp'.number_format($fee, 0, ',', '.').' tidak dikembalikan.');
        }
        return self::SUCCESS;
    }
}
