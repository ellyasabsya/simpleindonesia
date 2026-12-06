<?php

it('uses Beranda wording on the mobile home page and a white circle on the home icon', function () {
    $h = file_get_contents(base_path('resources/js/components/mobile/pages/home-mobile.tsx'));
    expect($h)->not->toContain('aria-label="Dashboard"');
    expect($h)->toContain('aria-label="Beranda"');
    $u = file_get_contents(base_path('resources/js/components/mobile/user/user-screen.tsx'));
    expect($u)->toContain('<AppBarButton circle href="/?publik=1"');
    $b = file_get_contents(base_path('resources/js/components/mobile/app-bar-button.tsx'));
    expect($b)->toContain('circle?: boolean');
});
