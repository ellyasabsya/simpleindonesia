<?php

it('keeps a fixed minimum bottom floor for the Android PWA bottom nav', function () {
    $s = file_get_contents(base_path('resources/js/components/mobile/ios/bottom-nav.tsx'));
    expect($s)->toContain('const FLOOR = /Android/i.test(navigator.userAgent) ? 48 : 0;');
    expect($s)->toContain("setProperty('--nav-bawah', Math.max(max, FLOOR) + 'px')");
});
