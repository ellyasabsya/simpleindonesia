<?php

it('shows both Pengikut and Mengikuti counts in the mobile profile stats', function () {
    $m = file_get_contents(base_path('resources/js/components/mobile/pages/dashboard-mobile.tsx'));
    expect($m)->toContain("{ key: 'mengikuti', label: 'Mengikuti', n: followingList.length }");
    expect($m)->toContain('grid grid-cols-5 py-3');

    $d = file_get_contents(base_path('resources/js/pages/dashboard.tsx'));
    expect($d)->toContain('followingList={followingList}');
});
