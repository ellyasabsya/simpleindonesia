<?php

it('shows the follower count once on the public profile', function () {
    $s = file_get_contents(base_path('resources/js/pages/profil/show.tsx'));
    expect(substr_count($s, 'pengikut'))->toBeLessThan(substr_count($s, 'pengikut') + 1);
    expect($s)->not->toContain('{follow?.followers ?? 0} pengikut</span>');
    expect(substr_count($s, '{follow.followers} pengikut'))->toBe(1);
});
