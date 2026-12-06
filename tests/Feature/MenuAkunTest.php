<?php

it('no longer lists my certificates in the mobile account menu', function () {
    $s = file_get_contents(base_path('resources/js/components/mobile/user/user-screen.tsx'));
    expect($s)->not->toContain('Sertifikat Saya');
    expect($s)->not->toContain('Award');
    expect($s)->toContain('Profil Saya');
});
