<?php

it('uses one bottom menu for everyone and moves Lembaga into Profil', function () {
    $nav = file_get_contents(base_path('resources/js/components/mobile/use-nav-config.ts'));
    expect($nav)->toContain("href: loggedIn ? '/dashboard' : '/'");
    expect($nav)->toContain("label: 'Profil'");
    expect($nav)->not->toContain('AREA_KEY');
    expect($nav)->not->toContain("label: 'Beranda'");
    expect($nav)->not->toContain("label: 'Lembaga'");

    $u = file_get_contents(base_path('resources/js/components/mobile/user/user-screen.tsx'));
    expect($u)->not->toContain('Halaman utama');
    expect($u)->not->toContain('<HomeIcon');
    expect($u)->not->toContain("label: 'Beranda'");

    $f = file_get_contents(base_path('resources/js/pages/feed.tsx'));
    expect($f)->toContain('<HomeShortcuts me={me} />');
    expect($f)->toContain('title="Home"');

    $d = file_get_contents(base_path('resources/js/components/mobile/pages/dashboard-mobile.tsx'));
    expect($d)->toContain("lembagaReady ? '/panel' : '/lembaga/daftar'");

    $h = file_get_contents(base_path('resources/js/components/mobile/pages/home-mobile.tsx'));
    expect($h)->not->toContain('aria-label="Beranda"');
});
