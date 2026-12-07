<?php

it('collapses registration filters into one compact toolbar', function () {
    $t = file_get_contents(base_path('resources/js/pages/panel/events/registrasi-form.tsx'));
    expect($t)->toContain('SlidersHorizontal');
    expect($t)->toContain('aria-label="Ekspor Excel"');
    expect($t)->toContain('aria-label="Buka scanner"');
    expect($t)->not->toContain('tix > 0 && tix < rows.length');
});
