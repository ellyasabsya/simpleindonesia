<?php

it('collapses the ticket registration filters into one Filter button on desktop', function () {
    $t = file_get_contents(base_path('resources/js/pages/panel/events/registrasi.tsx'));
    expect($t)->toContain('Reset filter');
    expect($t)->toContain('aria-label="Tutup filter"');
    expect($t)->toContain('<option value="">Semua jenis tiket</option>');
    expect($t)->not->toContain('<select value={type} onChange={(e) => { setType(e.target.value); setPage(1); }} className={field}>');
});
