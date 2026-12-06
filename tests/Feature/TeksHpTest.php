<?php

it('makes small feed text and mobile base size more readable', function () {
    $css = file_get_contents(base_path('resources/css/app.css'));
    expect($css)->toContain('font-size: 17px;');

    $feed = file_get_contents(base_path('resources/js/pages/feed.tsx'));
    expect($feed)->toContain('text-[13px]');
    expect($feed)->not->toContain('{ago(c.at)}</span>' . "\n" . 'text-xs');
});
