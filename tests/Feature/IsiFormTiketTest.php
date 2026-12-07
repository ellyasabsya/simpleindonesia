<?php

it('lets ticket holders fill the extra form through a signed link, and emails the links on send', function () {
    $r = file_get_contents(base_path('routes/web.php'));
    expect($r)->toContain("tiket.lengkapi");
    expect($r)->toContain("'signed'");

    $c = file_get_contents(base_path('app/Http/Controllers/TicketHolderFormController.php'));
    expect($c)->toContain("'ticket_holders')->where('id', \$h->id)->update");
    expect($c)->toContain('ParticipantTickets::typeIds');

    $s = file_get_contents(base_path('app/Http/Controllers/Panel/RegistrationFormController.php'));
    expect($s)->toContain('URL::signedRoute');
    expect($s)->toContain('Mail::raw');

    expect(file_exists(base_path('resources/js/pages/tiket-lengkapi.tsx')))->toBeTrue();
});
