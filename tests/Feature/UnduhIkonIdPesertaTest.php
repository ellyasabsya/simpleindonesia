<?php

it('uses icon-only download buttons and adds participant id to answers', function () {
    $c = file_get_contents(base_path('app/Http/Controllers/Panel/RegistrationFormController.php'));
    expect($c)->toContain("['ID Peserta', 'Peserta', 'Email', 'Status isi']");
    $d = file_get_contents(base_path('resources/js/pages/panel/events/registrasi-form.tsx'));
    expect($d)->toContain('aria-label="Unduh Excel"');
    expect($d)->toContain('ID peserta</th>');
    expect($d)->not->toContain('/> Unduh Excel</a>');
    $m = file_get_contents(base_path('resources/js/components/mobile/pages/registrasi-form-mobile.tsx'));
    expect($m)->toContain('aria-label="Unduh Excel jawaban"');
    expect($m)->not->toContain('Unduh Excel jawaban</a>');
});
