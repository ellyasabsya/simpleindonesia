<?php

it('no longer repeats bottom nav items in the profile menu list', function () {
    $s = file_get_contents(base_path('resources/js/components/mobile/pages/dashboard-mobile.tsx'));
    expect($s)->not->toContain("sub: 'Jelajahi semua event'");
    expect($s)->not->toContain("label: 'Tiket saya'");
    expect($s)->not->toContain("sub: 'Berikan suara favorit'");
    expect($s)->toContain("label: 'Event saya'");
    expect($s)->toContain('label="Lembaga"');
});
