<?php

it('always labels the institution button Lembaga in the user bottom nav', function () {
    $nav = file_get_contents(base_path('resources/js/components/mobile/use-nav-config.ts'));
    expect($nav)->not->toContain("label: 'Panel'");
    expect(substr_count($nav, "label: 'Lembaga'"))->toBe(2);
});
