<?php

namespace App\Notifications;

use App\Models\User;
use Illuminate\Notifications\Notification;

class PostLiked extends Notification
{
    public function __construct(public User $by, public int $postId) {}

    public function via($notifiable): array
    {
        return ['database'];
    }

    public function toArray($notifiable): array
    {
        return [
            'text' => "{$this->by->name} menyukai kiriman Anda",
            'url' => '/dashboard?kiriman='.$this->postId,
            'post_id' => $this->postId,
            'by_id' => (int) $this->by->id,
        ];
    }
}
