<?php

it('puts Lembaga before Profil in the user bottom nav', function () {
    $nav = file_get_contents(base_path('resources/js/components/mobile/use-nav-config.ts'));
    expect($nav)->toContain('right: [last, ...USER_RIGHT],');
    expect($nav)->not->toContain('right: [...USER_RIGHT, last],');
});
