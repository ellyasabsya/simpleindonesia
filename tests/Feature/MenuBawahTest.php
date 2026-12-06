<?php

it('shows Profil instead of Sertifikat in the mobile bottom nav and enlarges labels', function () {
    $nav = file_get_contents(glob(base_path('resources/js/components/mobile/use-nav-config.ts*'))[0]);
    expect($nav)->toContain("label: 'Profil', href: '/profil'");
    expect($nav)->not->toContain("label: 'Sertifikat'");
    expect($nav)->not->toContain('AwardIcon');

    $ios = file_get_contents(base_path('resources/js/components/mobile/ios/bottom-nav.tsx'));
    expect($ios)->toContain('text-xs leading-none tracking-tight');
    expect($ios)->not->toContain('text-[11px]');
});
