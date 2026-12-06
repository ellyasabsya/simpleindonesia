<?php

it('no longer shows the Halaman Utama link in the phone menus', function () {
    foreach (['ios-menu-sheet.tsx', 'android-drawer.tsx'] as $name) {
        $f = file_get_contents(base_path('resources/js/components/mobile/menu/'.$name));
        expect($f)->not->toContain('Halaman Utama');
        expect($f)->not->toContain('/?publik=1');
    }
});
