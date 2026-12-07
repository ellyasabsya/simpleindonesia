<?php

use App\Support\EventFinance;

it('applies revenue share only to revenue_share packages and never to manual transfer', function () {
    expect(EventFinance::policy(['payment_type' => 'revenue_share', 'share_percent' => 30])['share_percent'])->toBe(30.0);
    expect(EventFinance::policy(['payment_type' => 'free', 'share_percent' => 30])['share_percent'])->toBe(0.0);
    expect(EventFinance::policy(null)['share_percent'])->toBe(0.0);
    expect(EventFinance::SHARED_SOURCES)->toContain('tiket')->not->toContain('transfer');
});

it('shows net income on the event dashboard and on Registrasi, always from EventFinance', function () {
    $ctrl = file_get_contents(base_path('app/Http/Controllers/Panel/EventDashboardController.php'));
    expect($ctrl)->toContain('$finTiket = \App\Support\EventFinance::forSource')->not->toContain("['bySource']['tiket']");

    $reg = file_get_contents(base_path('resources/js/pages/panel/events/registrasi.tsx'));
    expect($reg)->toContain('Pendapatan bersih')->not->toContain('Penjualan tiket');

    expect(file_get_contents(base_path('resources/js/pages/panel/events/show.tsx')))->toContain("label: 'Pendapatan bersih'");
    expect(file_get_contents(base_path('resources/js/components/mobile/pages/event-dashboard-mobile.tsx')))->toContain("label: 'Pendapatan bersih'");
});

it('shows net income on manual Registrasi and on the ticket Registrasi phone view', function () {
    expect(file_get_contents(base_path('resources/js/pages/panel/events/registrasi-form.tsx')))->toContain('netIncome')->toContain('Pendapatan bersih');
    expect(file_get_contents(base_path('resources/js/components/mobile/pages/registrasi-mobile.tsx')))->toContain('Pendapatan bersih');
});

it('shows net income on the parent event Registrasi', function () {
    expect(file_get_contents(base_path('resources/js/pages/panel/events/registrasi-induk.tsx')))->toContain("statCard('Pendapatan bersih'")->not->toContain('Total pendapatan');
});

it('shows net income on Registrasi phone views and keeps the Midtrans fee on the platform', function () {
    foreach (['registrasi-induk-mobile', 'registrasi-form-mobile'] as $f) {
        expect(file_get_contents(base_path("resources/js/components/mobile/pages/$f.tsx")))->toContain('Pendapatan bersih');
    }
    expect(\App\Support\EventFinance::MDR_BORNE_BY)->toBe('platform');
    expect(\App\Support\EventLedger::MDR_DITANGGUNG_PANITIA)->toBeFalse();
});
