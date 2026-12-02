<?php

return [
    // Dana tiket/vote baru bisa ditarik N hari setelah event (termasuk sub-event) selesai.
    'hold_days' => (int) env('REVENUE_HOLD_DAYS', 3),

    // false = dana langsung bisa ditarik begitu lunas, tanpa menunggu event selesai.
    'hold_enabled' => (bool) env('REVENUE_HOLD_ENABLED', true),
];
