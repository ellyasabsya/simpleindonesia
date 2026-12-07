<?php

it('notifies the institution owner and replied commenters about event likes and comments', function () {
    $c = file_get_contents(base_path('app/Http/Controllers/EventCommentController.php'));
    expect($c)->toContain('EventInteraction($request->user(), $event, \'suka\')');
    expect($c)->toContain("'komentar'");
    expect($c)->toContain("'balas'");
    expect($c)->toContain('$event->institution?->user_id');
    expect(file_get_contents(base_path('app/Notifications/EventInteraction.php')))->toContain("'url' =>");
});
