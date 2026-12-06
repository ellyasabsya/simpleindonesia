<?php

it('labels the bottom nav home button Home instead of Beranda', function () {
    $nav = file_get_contents(base_path('resources/js/components/mobile/use-nav-config.ts'));
    expect($nav)->not->toContain("label: 'Beranda'");
    expect(substr_count($nav, "label: 'Home'"))->toBe(2);
});
