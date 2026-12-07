<?php

namespace App\Notifications;

use App\Models\Event;
use App\Models\User;
use Illuminate\Notifications\Notification;

class EventInteraction extends Notification
{
    /** @param string $kind suka|komentar|balas */
    public function __construct(public User $by, public Event $event, public string $kind) {}

    public function via($notifiable): array
    {
        return ['database'];
    }

    public function toArray($notifiable): array
    {
        $text = match ($this->kind) {
            'suka' => "{$this->by->name} menyukai event {$this->event->title}",
            'balas' => "{$this->by->name} membalas komentar di event {$this->event->title}",
            default => "{$this->by->name} mengomentari event {$this->event->title}",
        };

        return [
            'text' => $text,
            'url' => '/events/'.($this->event->slug ?: $this->event->id),
            'event_id' => (int) $this->event->id,
            'by_id' => (int) $this->by->id,
            'kind' => $this->kind,
        ];
    }
}
