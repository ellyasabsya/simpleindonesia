<?php

it('uses the same home icon as the bottom nav in the mobile user app bar', function () {
    $u = file_get_contents(base_path('resources/js/components/mobile/user/user-screen.tsx'));
    expect($u)->toContain("import { HomeIcon } from '../home-icon';");
    expect($u)->toContain('<HomeIcon />');
    expect($u)->not->toContain('<Home />');
});
