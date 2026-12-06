<?php

it('uses the dashboard icon for the user Beranda button in the bottom nav', function () {
    $nav = file_get_contents(glob(base_path('resources/js/components/mobile/use-nav-config.ts*'))[0]);
    expect($nav)->toContain("import { DashboardIcon, HomeIcon } from './home-icon';");
    expect(substr_count($nav, 'icon: DashboardIcon'))->toBe(1);
    $icon = file_get_contents(base_path('resources/js/components/mobile/home-icon.tsx'));
    expect($icon)->toContain('export function DashboardIcon');
});
