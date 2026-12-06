<?php

it('keeps readable bottom nav labels and no certificate button', function () {
    $nav = file_get_contents(base_path('resources/js/components/mobile/use-nav-config.ts'));
    expect($nav)->not->toContain('AwardIcon');
    expect($nav)->not->toContain("label: 'Sertifikat'");

    $ios = file_get_contents(base_path('resources/js/components/mobile/ios/bottom-nav.tsx'));
    expect($ios)->toContain('text-xs leading-none tracking-tight');
    expect($ios)->not->toContain('text-[11px]');
});
