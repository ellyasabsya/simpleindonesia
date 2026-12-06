<?php

it('gives logged-in users the same top bar as Home on public pages without a custom bar', function () {
    $s = file_get_contents(base_path('resources/js/components/mobile/public/public-screen.tsx'));
    expect($s)->toContain("auth?.user && !bar && (!back || back === '/')");
    expect($s)->toContain("<UserLayout title={title ?? 'Home'}>");
    expect($s)->not->toContain("'/dashboard' : back");
});
