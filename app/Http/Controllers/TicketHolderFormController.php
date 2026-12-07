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

    public function show(Request $request, int $holder): Response
    {
        [$h, $event, $fields] = $this->load($holder);

        return Inertia::render('tiket-lengkapi', [
            'eventTitle' => $event->title,
            'holderName' => $h->holder_name,
            'fields' => $fields,
            'answers' => (object) (json_decode((string) $h->answers, true) ?: []),
            'completed' => $h->completed_at !== null,
            'saveUrl' => URL::signedRoute('tiket.lengkapi.simpan', ['holder' => $h->id]),
        ]);
    }

    public function save(Request $request, int $holder): RedirectResponse
    {
        [$h, $event, $fields] = $this->load($holder);

        $old = json_decode((string) $h->answers, true) ?: [];
        [$rules, $msgs, $names] = FormFields::rules($fields, $old);
        $v = $request->validate($rules, $msgs, $names);

        $answers = $old;
        foreach ($fields as $f) {
            $val = data_get($v, 'answers.'.$f['key']);
            if ($val === null || $val === '' || $val === []) {
                unset($answers[$f['key']]);

                continue;
            }
            $answers[$f['key']] = $f['type'] === 'number' ? $val + 0 : (is_array($val) ? array_values($val) : $val);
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
