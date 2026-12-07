<?php

it('shows the send-form card with status badge and progress bar', function () {
    $d = file_get_contents(base_path('resources/js/pages/panel/events/registrasi-form.tsx'));
    expect($d)->toContain('Kemajuan pengisian');
    expect($d)->toContain('Belum dikirim');
    expect($d)->toContain('<Send className');
    expect($d)->not->toContain('lalu kirim lewat tombol di atas. Peserta yang sudah disetujui menerima notifikasi untuk mengisinya');
});
