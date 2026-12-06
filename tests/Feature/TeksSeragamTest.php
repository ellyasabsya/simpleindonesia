<?php

it('keeps phone text sizes on the shared scale', function () {
    $roots = [
        'resources/js/components/mobile',
        'resources/js/components/user',
        'resources/js/lib/pager.tsx',
        'resources/js/pages/feed.tsx',
    ];
    $bad = ['text-[9px]', 'text-[10px]', 'text-[10.5px]', 'text-[11px]', 'text-[11.5px]', 'text-[12.5px]', 'text-[14px]'];
    foreach ($roots as $r) {
        $p = base_path($r);
        $files = is_dir($p)
            ? new RecursiveIteratorIterator(new RecursiveDirectoryIterator($p, FilesystemIterator::SKIP_DOTS))
            : [new SplFileInfo($p)];
        foreach ($files as $file) {
            if (! str_ends_with($file->getFilename(), '.tsx')) {
                continue;
            }
            $c = file_get_contents($file->getPathname());
            foreach ($bad as $b) {
                expect($c)->not->toContain($b);
            }
        }
    }
});
