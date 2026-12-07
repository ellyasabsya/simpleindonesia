<?php

it('lets ticket events save and send the extra form, storing answers per ticket holder', function () {
    $m = file_get_contents(base_path('database/migrations/2026_12_07_140000_add_answers_to_ticket_holders.php'));
    expect($m)->toContain("'ticket_holders'");
    expect($m)->toContain("longText('answers')");
    expect($m)->toContain("timestamp('completed_at')");

    $c = file_get_contents(base_path('app/Http/Controllers/Panel/RegistrationFormController.php'));
    foreach (['public function update(Request $request, Event $event): RedirectResponse', 'public function send(Request $request, Event $event): RedirectResponse'] as $sig) {
        $pos = strpos($c, $sig);
        expect($pos)->not->toBeFalse();
        expect(substr($c, $pos, 160))->toContain('$this->ownAny($request, $event);');
    }
    expect($c)->toContain("DB::table('ticket_holders')->whereIn('event_id'");
    expect($c)->toContain('$holderLinks');
});
