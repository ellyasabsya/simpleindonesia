<?php

it('prints Laporan from a dedicated one-page sheet with a portrait and landscape choice', function () {
    $tsx = file_get_contents(base_path('resources/js/pages/panel/events/laporan.tsx'));

    expect($tsx)->toContain('lap-print-root')
        ->toContain('@page { size: A4 ${orient}')
        ->toContain("'Potret (tegak)'")
        ->toContain("'Lanskap (mendatar)'")
        ->not->toContain('onClick={() => window.print()}');
});
