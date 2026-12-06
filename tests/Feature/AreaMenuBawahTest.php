<?php

it('keeps the public bottom nav while a logged-in user stays in the public area', function () {
    $nav = file_get_contents(base_path('resources/js/components/mobile/use-nav-config.ts'));
    expect($nav)->toContain("'area-nav'");
    expect($nav)->toContain("if (kind === 'public') {");
    expect($nav)->toContain("if (kind === 'user') {");
    expect($nav)->toContain("href: '/profil' }");
    expect($nav)->not->toContain('/profil/edit');
    expect($nav)->toContain("label: 'Beranda',\n    href: '/dashboard',");
});
