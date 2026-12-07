<?php

namespace App\Http\Controllers;

use App\Models\Event;
use App\Support\FormFields;
use App\Support\ParticipantTickets;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\URL;
use Inertia\Inertia;
use Inertia\Response;

/** Pemegang tiket peserta mengisi form tambahan lewat tautan bertanda tangan (tanpa login). */
class TicketHolderFormController extends Controller
{
    private function load(int $holder): array
    {
        $h = DB::table('ticket_holders as h')
            ->join('ticket_orders as o', 'o.id', '=', 'h.ticket_order_id')
            ->where('h.id', $holder)->where('o.status', 'lunas')
            ->first(['h.id', 'h.event_id', 'h.holder_name', 'h.ticket_type_id', 'h.answers', 'h.completed_at']);
        abort_unless($h, 404);

        $event = Event::findOrFail($h->event_id);
        abort_unless(in_array($h->ticket_type_id, ParticipantTickets::typeIds([$event->id]), true), 404);

        $fields = array_values(array_filter(FormFields::active($event, 'after') ?: [], fn ($f) => ($f['type'] ?? '') !== 'file'));
        abort_if(! $fields || ! DB::table('events')->where('id', $event->id)->value('form_sent_at'), 404);

        return [$h, $event, $fields];
    }

    /** Samarkan jawaban teks/angka/tanggal; kunci di luar form dibuang. */
    private function masked(array $answers, array $fields): array
    {
        $out = [];
        foreach ($fields as $f) {
            $k = $f['key'];
            if (! array_key_exists($k, $answers)) {
                continue;
            }
            $v = $answers[$k];
            if (! in_array($f['type'] ?? '', ['text', 'textarea', 'number', 'date'], true)) {
                $out[$k] = $v;

                continue;
            }
            $t = is_array($v) ? implode(', ', $v) : (string) $v;
            $out[$k] = mb_substr($t, 0, 2).str_repeat('•', min(max(mb_strlen($t) - 2, 4), 10));
        }

        return $out;
    }

    public function show(Request $request, int $holder): Response
    {
        [$h, $event, $fields] = $this->load($holder);

        return Inertia::render('tiket-lengkapi', [
            'eventTitle' => $event->title,
            'holderName' => $h->holder_name,
            'fields' => $fields,
            'answers' => (object) (function () use ($h, $fields) {
                $a = json_decode((string) $h->answers, true) ?: [];

                return $h->completed_at !== null ? $this->masked($a, $fields) : $a;
            })(),
            'completed' => $h->completed_at !== null,
            'saveUrl' => URL::signedRoute('tiket.lengkapi.simpan', ['holder' => $h->id]),
        ]);
    }

    public function save(Request $request, int $holder): RedirectResponse
    {
        [$h, $event, $fields] = $this->load($holder);

        $old = json_decode((string) $h->answers, true) ?: [];
        // Nilai tersamar yang terkirim balik dianggap tidak diubah.
        $in = (array) $request->input('answers', []);
        foreach ($in as $k => $val) {
            if (is_string($val) && str_contains($val, '•')) {
                $in[$k] = $old[$k] ?? null;
            }
        }
        $request->merge(['answers' => $in]);
        [$rules, $msgs, $names] = FormFields::rules($fields, $old);
        // Field berlabel "NIK" wajib 16 digit angka.
        foreach ($fields as $f) {
            if (preg_match('/\bNIK\b/i', (string) ($f['label'] ?? ''))) {
                $rk = 'answers.'.$f['key'];
                $r = $rules[$rk] ?? [];
                $r = is_string($r) ? explode('|', $r) : (array) $r;
                $r[] = 'regex:/^\d{16}$/';
                $rules[$rk] = $r;
                $msgs[$rk.'.regex'] = 'NIK harus 16 digit angka.';
            }
        }
        $v = $request->validate($rules, $msgs, $names);

        $answers = $old;
        foreach ($fields as $f) {
            $val = data_get($v, 'answers.'.$f['key']);
            if ($val === null || $val === '' || $val === []) {
                unset($answers[$f['key']]);

                continue;
            }
            $answers[$f['key']] = $f['type'] === 'number'
                ? ((is_numeric($val) && ! preg_match('/^0\d/', (string) $val) && strlen((string) $val) <= 15) ? $val + 0 : (string) $val)
                : (is_array($val) ? array_values($val) : $val);
        }

        DB::table('ticket_holders')->where('id', $h->id)->update([
            'answers' => $answers ? json_encode($answers, JSON_UNESCAPED_UNICODE) : null,
            'completed_at' => $h->completed_at ?? now(),
        ]);

        try {
            \App\Models\Institution::find($event->institution_id)?->user?->notify(new \App\Notifications\AdminAlert(
                'Data lanjutan masuk',
                ($h->holder_name ?: 'Pemegang tiket').' melengkapi data untuk "'.$event->title.'".',
                '/panel/event/'.$event->id.'/registrasi'
            ));
        } catch (\Throwable $e) {
            report($e);
        }

        return back();
    }
}
