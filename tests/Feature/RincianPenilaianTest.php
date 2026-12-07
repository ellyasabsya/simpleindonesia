<?php

it('shows the assessment and judge add-ons in the breakdown as soon as they are checked', function () {
    $t = file_get_contents(base_path('resources/js/pages/panel/events/create.tsx'));
    expect($t)->toContain('data.assessment_addon && canAddon(pkg) &&');
    expect($t)->toContain('data.judge_addon && canJudge(pkg) &&');
});
