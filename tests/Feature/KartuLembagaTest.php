<?php

it('shows Lembaga as a standalone gradient card instead of the Menu list', function () {
    $s = file_get_contents(base_path('resources/js/components/mobile/pages/dashboard-mobile.tsx'));
    expect($s)->not->toContain('Section title="Menu"');
    expect($s)->not->toContain('QUICK');
    expect($s)->toContain('from-indigo-800 via-blue-600 to-violet-600');
    expect($s)->toContain("lembagaReady ? '/panel' : '/lembaga/daftar'");
});
