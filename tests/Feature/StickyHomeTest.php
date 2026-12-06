<?php

it('keeps the greeting and tabs fixed on phones, colours the greeting and scrolls to the list on page change', function () {
    $f = file_get_contents(base_path('resources/js/pages/feed.tsx'));
    expect($f)->toContain('sticky top-[calc(3.5rem+1px+env(safe-area-inset-top))]');
    expect($f)->toContain('from-indigo-800 via-blue-600 to-violet-600 px-4 py-3');
    expect($f)->toContain('ref={listRef}');
    expect($f)->toContain("import { usePhone } from '@/components/mobile/use-phone';");
});
