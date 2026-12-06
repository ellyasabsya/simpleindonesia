<?php

namespace App\Notifications;

use App\Models\User;
use Illuminate\Notifications\Notification;

class PostCommented extends Notification
{
    public function __construct(public User $by, public int $postId, public string $kind) {}

    public function via($notifiable): array
    {
        return ['database'];
    }

    public function toArray($notifiable): array
    {
        return [
            'text' => $this->kind === 'balas'
                ? "{$this->by->name} membalas komentar Anda"
                : "{$this->by->name} mengomentari kiriman Anda",
            'url' => '/dashboard?kiriman='.$this->postId,
        ];
    }
}
