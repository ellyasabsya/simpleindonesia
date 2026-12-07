<?php

it('adds a ticket orders Excel export guarded by ownership, with download icons on both views', function () {
    $r = file_get_contents(base_path('routes/web.php'));
    expect($r)->toContain("registrasi/export-tiket', [\\App\\Http\\Controllers\\Panel\\RegistrationFormController::class, 'exportTiket']");

    $c = file_get_contents(base_path('app/Http/Controllers/Panel/RegistrationFormController.php'));
    $pos = strpos($c, 'public function exportTiket(Request $request, Event $event): StreamedResponse');
    expect($pos)->not->toBeFalse();
    expect(substr($c, $pos, 300))->toContain('$this->ownAny($request, $event);');

    $d = file_get_contents(base_path('resources/js/pages/panel/events/registrasi.tsx'));
    expect($d)->toContain('registrasi/export-tiket');
    expect($d)->toContain('aria-label="Unduh Excel"');

    $m = file_get_contents(base_path('resources/js/components/mobile/pages/registrasi-mobile.tsx'));
    expect($m)->toContain('/registrasi/export-tiket');
    expect($m)->toContain('aria-label="Unduh Excel"');
});
