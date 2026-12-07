<?php

it('shows Pendaftar and Form tambahan tabs on the ticket registration page', function () {
    $d = file_get_contents(base_path('resources/js/pages/panel/events/registrasi.tsx'));
    expect($d)->toContain("import FormTambahan");
    expect($d)->toContain("'Form tambahan'");
    expect($d)->toContain('<FormTambahan eventId={eventId}');

    $c = file_get_contents(base_path('resources/js/components/panel/form-tambahan.tsx'));
    expect($c)->toContain('/registrasi/form/kirim');
    expect($c)->not->toContain("value: 'file'");

    $b = file_get_contents(base_path('app/Http/Controllers/Panel/EventDashboardController.php'));
    expect($b)->toContain("'responses' => \$responses");
    expect($b)->toContain("'formSentAt'");
});
