<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Promo extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'show_event' => 'boolean',
            'show_tiket' => 'boolean',
            'show_voting' => 'boolean',
            'active' => 'boolean',
        ];
    }
}
