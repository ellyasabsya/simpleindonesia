<?php

it('lets the system decide the bottom nav inset with a small fixed minimum', function () {
    $s = file_get_contents(base_path('resources/js/components/mobile/ios/bottom-nav.tsx'));
    expect($s)->toContain('pb-[max(env(safe-area-inset-bottom),0.5rem)]');
    expect($s)->not->toContain('screen.height');
    expect($s)->not->toContain('setItem');
    expect($s)->not->toContain('FLOOR');
    expect($s)->toContain("localStorage.removeItem('nav-bawah')");
});
