<?php

it('fits the event poster frame to the poster itself in the feed', function () {
    $f = file_get_contents(base_path('resources/js/pages/feed.tsx'));
    expect($f)->toContain('block h-auto max-h-[440px] w-auto max-w-full rounded-2xl');
    expect($f)->not->toContain('mt-3 max-h-96 w-full rounded-2xl border border-slate-200/70 object-cover');
});