<?php

it('keeps the mobile registration filter on a single row', function () {
    $t = file_get_contents(base_path('resources/js/components/mobile/pages/registrasi-form-mobile.tsx'));
    expect($t)->toContain('aria-label="Ekspor Excel"');
    expect($t)->toContain('aria-label="Buka scanner"');
    expect($t)->not->toContain('col-span-2 flex h-10');
});
