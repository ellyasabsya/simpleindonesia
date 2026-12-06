<?php

it('keeps the sticky block at the same place at rest and while stuck', function () {
    $f = file_get_contents(base_path('resources/js/pages/feed.tsx'));
    expect($f)->toContain('sticky top-14 z-20 -mx-4 -mt-4 ');
});
