<?php

it('makes the revenue note follow the package snapshot', function () {
    $c = file_get_contents(base_path('app/Http/Controllers/Panel/EventScopedController.php'));
    expect($c)->toContain("'payment_type' => \$event->package_snapshot['payment_type'] ?? null");

    foreach (['resources/js/pages/panel/events/show.tsx', 'resources/js/components/mobile/pages/event-dashboard-mobile.tsx'] as $f) {
        $t = file_get_contents(base_path($f));
        expect($t)->not->toContain("'bersih, setelah bagi hasil paket'");
        expect($t)->toContain('diterima penuh, paket gratis tanpa bagi hasil');
        expect($t)->toContain('payment_type: string | null');
    }
});
