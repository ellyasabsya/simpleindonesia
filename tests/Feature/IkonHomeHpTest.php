<?php

it('adds a home icon link to the mobile user app bar', function () {
    $u = file_get_contents(base_path('resources/js/components/mobile/user/user-screen.tsx'));
    expect($u)->toContain('href="/?publik=1" label="Halaman utama"');
    $b = file_get_contents(base_path('resources/js/components/mobile/app-bar-button.tsx'));
    expect($b)->toContain('href?: string');
});
