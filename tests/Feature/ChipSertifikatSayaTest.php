<?php

it('shows a my-certificates chip on the mobile events bar', function () {
    $bar = file_get_contents(base_path('resources/js/components/mobile/pages/events-bar.tsx'));
    expect($bar)->toContain('href="/sertifikat-saya"');
    expect($bar)->toContain('Sertifikat saya');
    expect($bar)->toContain('auth?.user');
});
