<?php

it('reads Laporan revenue from EventFinance (net income), never the raw ledger gross', function () {
    $src = file_get_contents(base_path('app/Support/EventReport.php'));

    expect($src)->toContain('EventFinance::forEvents($ids, $from, $to)')
        ->toContain('EventFinance::daily(')
        ->not->toContain('EventLedger::daily(')
        ->not->toContain("(\$fin['perEvent'][\$id] ?? 0)");
});

it('labels the Laporan revenue card as net income', function () {
    $tsx = file_get_contents(base_path('resources/js/pages/panel/events/laporan.tsx'));

    expect($tsx)->toContain("label: 'Pendapatan bersih'")->not->toContain("label: 'Total pendapatan'");
});
