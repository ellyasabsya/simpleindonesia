<?php

it('uses one Filter button on mobile and a scanner icon on both ticket registration views', function () {
    $m = file_get_contents(base_path('resources/js/components/mobile/pages/registrasi-mobile.tsx'));
    expect($m)->toContain('Reset filter');
    expect($m)->toContain('aria-label="Buka scanner"');
    expect($m)->not->toContain('<div className="grid grid-cols-2 gap-2">');

    $d = file_get_contents(base_path('resources/js/pages/panel/events/registrasi.tsx'));
    expect($d)->toContain('aria-label="Buka scanner"');
});
