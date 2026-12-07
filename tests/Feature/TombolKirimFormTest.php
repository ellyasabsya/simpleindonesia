<?php

it('moves the send-to-participants button into the form action row', function () {
    $d = file_get_contents(base_path('resources/js/pages/panel/events/registrasi-form.tsx'));
    expect($d)->toContain('function KirimButton');
    expect(substr_count($d, '<KirimButton'))->toBe(1);
    expect(substr_count($d, 'onClick={send}'))->toBe(1);
    expect($d)->toContain('registrasi/form/kirim');
});
