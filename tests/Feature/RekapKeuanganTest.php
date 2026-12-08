<?php

it('feeds the Laporan finance recap from EventLedger::summary, which reads EventFinance', function () {
    $ledger = file_get_contents(base_path('app/Support/EventLedger.php'));

    expect($ledger)->toContain("\$out['income'] = \$fin['income']")
        ->toContain("\$out['share_percent']")
        ->toContain("\$out['shared_sources'] = EventFinance::SHARED_SOURCES");
});

it('shows net income, and the revenue share rows only when a share applies', function () {
    $tsx = file_get_contents(base_path('resources/js/pages/panel/events/laporan.tsx'));

    expect($tsx)->toContain("'Pendapatan bersih'")
        ->toContain('(fx?.share_percent ?? 0) > 0')
        ->toContain('fx?.shared_sources?.includes(k)')
        ->not->toContain("rp(finance.gross), 'tiket + transfer + voting'");
});
