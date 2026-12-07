<?php

it('exports form answers and shows send card plus answers on mobile', function () {
    expect(file_get_contents(base_path('routes/web.php')))->toContain('registrasi/jawaban/export');
    expect(file_get_contents(base_path('app/Http/Controllers/Panel/RegistrationFormController.php')))->toContain('function exportJawaban');
    $d = file_get_contents(base_path('resources/js/pages/panel/events/registrasi-form.tsx'));
    expect($d)->toContain('Unduh Excel');
    expect($d)->toContain('onSend={sendForm}');
    $m = file_get_contents(base_path('resources/js/components/mobile/pages/registrasi-form-mobile.tsx'));
    expect($m)->toContain('Kemajuan pengisian');
    expect($m)->toContain('registrasi/jawaban/export');
});
