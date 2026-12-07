<?php

it('formats the registrant Excel and drops the answers download icon', function () {
    $c = file_get_contents(base_path('app/Http/Controllers/Panel/RegistrationFormController.php'));
    expect($c)->toContain('setColumnWidthForRange');
    expect($c)->toContain('withBackgroundColor');
    expect($c)->toContain('withShouldWrapText(true)');
    foreach (['resources/js/pages/panel/events/registrasi-form.tsx', 'resources/js/components/mobile/pages/registrasi-form-mobile.tsx'] as $f) {
        $t = file_get_contents(base_path($f));
        expect($t)->not->toContain('registrasi/jawaban/export');
        expect($t)->not->toContain('/jawaban/export');
        expect($t)->not->toContain('aria-label="Unduh Excel');
    }
});
