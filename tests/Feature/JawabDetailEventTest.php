<?php

it('lets visitors reply to comments on the event detail page', function () {
    $d = file_get_contents(base_path('resources/js/pages/event-detail.tsx'));
    $m = file_get_contents(base_path('resources/js/components/mobile/pages/event-detail-mobile.tsx'));
    foreach ([$d, $m] as $s) {
        expect($s)->toContain('Jawab');
        expect($s)->toContain('Membalas');
        expect($s)->toContain("setData('parent_id'");
    }
    $c = file_get_contents(base_path('app/Http/Controllers/EventDetailController.php'));
    expect($c)->toContain("'parent_id' => \$c->parent_id,");
});
