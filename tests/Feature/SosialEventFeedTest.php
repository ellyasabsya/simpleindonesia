<?php

it('gives every event card in the feed likes and replyable comments', function () {
    $f = file_get_contents(base_path('resources/js/pages/feed.tsx'));
    expect($f)->toContain('/events/${e.id}/suka');
    expect($f)->toContain('<Comments postId={e.id} comments={comments} verified={verified} events />');

    $fc = file_get_contents(base_path('app/Http/Controllers/FeedController.php'));
    expect($fc)->toContain("'liked' => in_array(\$e->id, \$evLiked, true),");

    $c = file_get_contents(base_path('app/Http/Controllers/EventCommentController.php'));
    expect($c)->toContain('public function like(');
    expect($c)->toContain("'parent_id' => ['nullable', 'integer']");

    expect(file_get_contents(base_path('routes/web.php')))->toContain("'/events/{event}/suka'");
});
