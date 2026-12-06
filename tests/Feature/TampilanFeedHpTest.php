<?php

it('gives the post time its own line and keeps the comment box wide enough', function () {
    $feed = file_get_contents(base_path('resources/js/pages/feed.tsx'));
    expect($feed)->toContain('<span className="block truncate"><Name who={it.who} /></span>');
    expect($feed)->toContain('min-h-[2.5rem] min-w-0 flex-1');
    expect($feed)->toContain('shrink-0 rounded-full bg-indigo-600 px-4');
});
