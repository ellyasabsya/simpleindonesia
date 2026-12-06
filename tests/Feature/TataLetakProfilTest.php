<?php

it('lays out the profile actions as three tiles with the Lembaga card right below', function () {
    $s = file_get_contents(base_path('resources/js/components/mobile/pages/dashboard-mobile.tsx'));
    expect($s)->toContain('grid grid-cols-3 gap-2');
    expect($s)->toContain('from-indigo-800 via-blue-600 to-violet-600');
    expect($s)->toContain("lembagaReady ? 'Buka' : 'Daftar'");
    expect($s)->not->toContain('<div className="space-y-2">');
});
