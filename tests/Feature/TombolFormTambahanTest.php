<?php

it('puts add-column and save buttons on one row in the extra form tab', function () {
    $d = file_get_contents(base_path('resources/js/pages/panel/events/registrasi-form.tsx'));
    expect($d)->toContain('data-aksi-form');
    expect(substr_count($d, 'Tambah kolom'))->toBe(1);

    $m = file_get_contents(base_path('resources/js/components/mobile/pages/registrasi-form-mobile.tsx'));
    expect($m)->toContain('data-aksi-form');
    expect(substr_count($m, 'Tambah kolom'))->toBe(1);
});
