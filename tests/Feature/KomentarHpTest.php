<?php

it('stacks the comment box and send button on mobile', function () {
    $feed = file_get_contents(base_path('resources/js/pages/feed.tsx'));
    expect($feed)->toContain('max-md:flex-col');
    expect($feed)->toContain('max-md:self-end');
});
