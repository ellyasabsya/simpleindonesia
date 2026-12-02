<?php

namespace Tests\Feature;

use App\Models\Event;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

class TeamNoTicketTest extends TestCase
{
    public function test_lomba_tim_tidak_boleh_memakai_tiket(): void
    {
        $this->expectException(ValidationException::class);

        (new Event(['title' => 'Uji', 'competition_type' => 'team', 'registration_method' => 'ticket']))->save();
    }
}
