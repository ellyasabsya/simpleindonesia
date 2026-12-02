<?php

namespace App\Mail;

use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class TeamInvitationMail extends Mailable
{
    public function __construct(
        public string $teamName,
        public string $eventTitle,
        public string $inviterName,
        public string $url,
    ) {
    }

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Undangan lomba "'.$this->eventTitle.'" - tim '.$this->teamName);
    }

    public function content(): Content
    {
        $h = fn ($s) => e($s);
        $html = '<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#0f172a">'
            .'<h2 style="margin:0 0 12px">Anda diundang menjadi peserta</h2>'
            .'<p>'.$h($this->inviterName).' mengundang Anda masuk ke tim <b>'.$h($this->teamName).'</b> di lomba <b>'.$h($this->eventTitle).'</b> lewat SIMPLE.</p>'
            .'<p>Buka tautan di bawah. Jika belum punya akun SIMPLE, daftar dulu dengan email ini, lalu tautan akan membawa Anda kembali ke undangan.</p>'
            .'<p style="margin:24px 0"><a href="'.$h($this->url).'" style="background:#2563eb;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold">Lihat undangan</a></p>'
            .'<p style="font-size:12px;color:#64748b">Jika tombol tidak berfungsi, salin tautan ini: '.$h($this->url).'<br>Abaikan email ini bila Anda tidak merasa diundang.</p>'
            .'</div>';

        return new Content(htmlString: $html);
    }
}
