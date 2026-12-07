<?php

it('shows Pendaftar and Form tambahan tabs on the ticket registration phone view', function () {
    $m = file_get_contents(base_path('resources/js/components/mobile/pages/registrasi-mobile.tsx'));
    expect($m)->toContain('import FormTambahanMobile');
    expect($m)->toContain("tab === 'form'");
    expect($m)->toContain('Form tambahan');
    expect($m)->toContain('<FormTambahanMobile eventId={p.eventId}');

    $c = file_get_contents(base_path('resources/js/components/mobile/pages/form-tambahan-mobile.tsx'));
    expect($c)->toContain('/registrasi/form/kirim');
    expect($c)->toContain('data-aksi-form');
    expect($c)->not->toContain("value: 'file'");

    $d = file_get_contents(base_path('resources/js/pages/panel/events/registrasi.tsx'));
    expect($d)->toContain('fields={fields} formSentAt={formSentAt} responses={responses}');
});
