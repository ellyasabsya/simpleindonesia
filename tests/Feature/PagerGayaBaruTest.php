<?php

it('uses the new status style for the shared pager', function () {
    $f = file_get_contents(base_path('resources/js/lib/pager.tsx'));
    expect($f)->toContain('aria-label="Navigasi halaman"');
    expect($f)->toContain('Halaman {page}');
    expect($f)->toContain('role="progressbar"');
    expect($f)->toContain('export function usePaged');
});
