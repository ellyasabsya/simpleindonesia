<?php

it('supports replies on news comments and a cleaner mobile share and comment section', function () {
    $c = file_get_contents(base_path('app/Http/Controllers/NewsCommentController.php'));
    expect($c)->toContain("'parent_id' => ['nullable', 'integer']");
    expect($c)->toContain("NewsComment::where('parent_id', \$comment->id)->delete();");

    $m = file_get_contents(base_path('app/Models/NewsComment.php'));
    expect($m)->toContain("'parent_id'");

    $n = file_get_contents(base_path('app/Http/Controllers/NewsController.php'));
    expect($n)->toContain("'parent_id' => \$c->parent_id,");

    $v = file_get_contents(base_path('resources/js/components/mobile/pages/berita-show-mobile.tsx'));
    expect($v)->toContain('Jawab');
    expect($v)->toContain('Membalas');
    expect($v)->toContain('grid grid-cols-4 gap-2');
});
