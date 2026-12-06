<?php

it('no longer shows friend wording to users on follow screens', function () {
    foreach ([
        'resources/js/components/user/notification-bell.tsx',
        'resources/js/components/mobile/pages/profil-mobile.tsx',
        'resources/js/pages/profil/show.tsx',
    ] as $f) {
        expect(file_get_contents(base_path($f)))->not->toContain('pertemanan')->not->toContain(' teman');
    }
    foreach (['resources/js/pages/dashboard.tsx', 'resources/js/components/mobile/pages/dashboard-mobile.tsx'] as $f) {
        expect(file_get_contents(base_path($f)))->not->toContain('Permintaan pertemanan');
    }
});
