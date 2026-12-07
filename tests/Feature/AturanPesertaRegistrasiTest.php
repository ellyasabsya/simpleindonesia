<?php

it('keeps the Registrasi menu to participants only, using one shared rule', function () {
    $h = file_get_contents(base_path('app/Support/ParticipantTickets.php'));
    expect($h)->toContain("orWhere('audience', 'peserta')");

    $dash = file_get_contents(base_path('app/Http/Controllers/Panel/EventDashboardController.php'));
    expect(substr_count($dash, 'ParticipantTickets::typeIds'))->toBeGreaterThanOrEqual(2);

    $ctl = file_get_contents(base_path('app/Http/Controllers/Panel/RegistrationFormController.php'));
    expect(substr_count($ctl, 'ParticipantTickets::typeIds'))->toBeGreaterThanOrEqual(2);
    expect($ctl)->not->toContain("\$pesertaTypes = DB::table('ticket_types')");

    $t = file_get_contents(base_path('resources/js/pages/panel/events/registrasi-form.tsx'));
    expect($t)->not->toContain('Filter jenis');
    expect($t)->not->toContain("{r.source === 'tiket' ? 'Pengunjung' : 'Peserta'}");
});
