<?php

it('sends logged-in users back to Home instead of the old landing page', function () {
    $s = file_get_contents(base_path('resources/js/components/mobile/public/public-screen.tsx'));
    expect($s)->toContain("back === '/' && auth?.user ? '/dashboard' : back");
});
