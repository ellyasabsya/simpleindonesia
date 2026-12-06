<?php

it('keeps the bottom nav position steady in the PWA when system buttons hide', function () {
    $s = file_get_contents(base_path('resources/js/components/mobile/ios/bottom-nav.tsx'));
    expect($s)->toContain('--nav-bawah');
    expect($s)->toContain('pb-[max(env(safe-area-inset-bottom),var(--nav-nav-bawah,0px))]' === '' ? 'x' : 'pb-[max(env(safe-area-inset-bottom),var(--nav-bawah,0px))]');
    expect($s)->toContain('display-mode: fullscreen');
});
