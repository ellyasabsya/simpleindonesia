<?php

it('has an installable manifest with real icons and a service worker', function () {
    $m = json_decode(file_get_contents(public_path('manifest.webmanifest')), true);

    expect($m['start_url'] ?? null)->not->toBeNull();
    expect($m['display'] ?? null)->toBeIn(['standalone', 'fullscreen', 'minimal-ui']);

    $sizes = collect($m['icons'])->pluck('sizes')->all();
    expect($sizes)->toContain('192x192')->toContain('512x512');
    foreach ($m['icons'] as $icon) {
        expect(is_file(public_path(ltrim($icon['src'], '/'))))->toBeTrue();
    }
    expect(is_file(public_path('sw.js')))->toBeTrue();
});
