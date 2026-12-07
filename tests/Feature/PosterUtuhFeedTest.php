<?php

it('shows the event poster whole at 4:5 in the feed', function () {
    $f = file_get_contents(base_path('resources/js/pages/feed.tsx'));
    expect($f)->toContain('aspect-[4/5] w-full max-w-[280px] rounded-2xl border border-slate-200/70 bg-slate-100 object-contain');
    expect($f)->not->toContain('mt-3 max-h-96 w-full rounded-2xl border border-slate-200/70 object-cover');
});
