<?php

it('puts the home icon in the left slot of the mobile user app bar', function () {
    $u = file_get_contents(base_path('resources/js/components/mobile/user/user-screen.tsx'));
    expect($u)->toContain('leading={');
    expect($u)->toContain('href="/?publik=1" label="Halaman utama"');
    expect(substr_count($u, 'href="/?publik=1"'))->toBe(1);
});
