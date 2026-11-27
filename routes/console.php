<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

\Illuminate\Support\Facades\Schedule::command('agenda:kirim-pengingat')->everyMinute()->withoutOverlapping();

\Illuminate\Support\Facades\Schedule::command('midtrans:reconcile')->everyFiveMinutes();

\Illuminate\Support\Facades\Schedule::command('tiket:tutup-otomatis')->everyMinute()->withoutOverlapping();
