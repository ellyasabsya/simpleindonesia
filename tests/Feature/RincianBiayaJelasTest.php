<?php

it('lists certificate and custom add-ons in the cost breakdown with notes', function () {
    $t = file_get_contents(base_path('resources/js/pages/panel/events/create.tsx'));
    expect($t)->toContain('Add-on sertifikat otomatis');
    expect($t)->toContain('Biaya lain');
    expect($t)->toContain('hanya untuk pembayaran online');
    expect($t)->toContain('dari {rp(c.total)}');
});
