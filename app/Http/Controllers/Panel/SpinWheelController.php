<?php

namespace App\Http\Controllers\Panel;

use App\Models\Event;
use App\Services\SpinWheelService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class SpinWheelController extends EventScopedController
{
    public function index(Request $request, Event $event)
    {
        $this->guard($request);
        $won = DB::table('spin_draws')->where('event_id', $event->id)->whereNull('reset_at')->pluck('source_key')->flip();

        return $this->render('panel/events/games-spin', $event, [
            'eventId' => $event->id,
            'eventTitle' => $event->title,
            'entries' => DB::table('spin_entries')->where('event_id', $event->id)->orderBy('name')->get()
                ->map(fn ($e) => (array) $e + ['won' => $won->has($e->source_key)]),
            'draws' => DB::table('spin_draws')->where('event_id', $event->id)->orderByDesc('id')->limit(2000)->get(),
        ]);
    }

    public function import(Request $request, Event $event)
    {
        $this->guard($request);
        $ids = DB::table('events')->where('parent_id', $event->id)->pluck('id')->push($event->id);

        $forms = DB::table('event_registrations as r')->join('users as u', 'u.id', '=', 'r.user_id')
            ->leftJoin('event_participant_categories as c', 'c.id', '=', 'r.participant_category_id')
            ->whereIn('r.event_id', $ids)->whereIn('r.status', ['terdaftar', 'lunas'])
            ->get(['r.id', 'r.contact_name', 'u.name as user_name', 'r.reg_code', 'c.name as category'])
            ->map(fn ($r) => ['source_key' => "reg:{$r->id}", 'name' => $r->contact_name ?: $r->user_name, 'number' => $r->reg_code, 'category' => $r->category]);

        $tickets = DB::table('ticket_holders as h')->join('ticket_orders as o', 'o.id', '=', 'h.ticket_order_id')
            ->leftJoin('ticket_types as t', 't.id', '=', 'h.ticket_type_id')
            ->whereIn('h.event_id', $ids)->where('o.status', 'lunas')
            ->get(['h.id', 'h.holder_name', 'h.reg_code', 't.name as category'])
            ->map(fn ($h) => ['source_key' => "tiket:{$h->id}", 'name' => $h->holder_name, 'number' => $h->reg_code, 'category' => $h->category]);

        $rows = $forms->concat($tickets);

        DB::transaction(function () use ($event, $rows) {
            $mine = DB::table('spin_entries')->where('event_id', $event->id);
            // Buang peserta impor yang registrasinya sudah batal.
            (clone $mine)->where('source_key', 'not like', 'manual:%')->pluck('source_key')
                ->diff($rows->pluck('source_key'))->chunk(500)
                ->each(fn ($keys) => (clone $mine)->whereIn('source_key', $keys->all())->delete());
            // Yang sudah ada dibiarkan, jadi status aktif/nonaktif tidak hilang.
            $rows->chunk(500)->each(fn ($chunk) => DB::table('spin_entries')->insertOrIgnore(
                $chunk->map(fn ($r) => $r + ['event_id' => $event->id, 'created_at' => now(), 'updated_at' => now()])->values()->all()
            ));
        });

        return back();
    }

    public function store(Request $request, Event $event)
    {
        $this->guard($request);
        $data = $request->validate(['names' => ['required', 'string', 'max:20000']]);
        $rows = collect(preg_split('/\R/', $data['names']))->map(fn ($n) => trim($n))->filter()
            ->map(fn ($n) => ['event_id' => $event->id, 'source_key' => 'manual:'.Str::uuid(), 'name' => Str::limit($n, 150, ''), 'created_at' => now(), 'updated_at' => now()]);
        $rows->chunk(500)->each(fn ($chunk) => DB::table('spin_entries')->insert($chunk->values()->all()));

        return back();
    }

    public function toggle(Request $request, Event $event, int $entry)
    {
        $this->guard($request);
        $query = DB::table('spin_entries')->where('event_id', $event->id)->where('id', $entry);
        $row = $query->first() ?? abort(404);
        $query->update(['is_active' => ! $row->is_active, 'updated_at' => now()]);

        return back();
    }

    public function destroy(Request $request, Event $event, int $entry)
    {
        $this->guard($request);
        abort_unless(DB::table('spin_entries')->where('event_id', $event->id)->where('id', $entry)->delete(), 404);

        return back();
    }

    public function draw(Request $request, Event $event, SpinWheelService $wheel)
    {
        $this->guard($request);
        $data = $request->validate([
            'count' => ['required', 'integer', 'min:1', 'max:50'],
            'no_repeat' => ['required', 'boolean'],
            'qr' => ['sometimes', 'boolean'],
            'prize' => ['nullable', 'string', 'max:150'],
        ]);
        $wheel->draw($event->id, $request->user()->id, (int) $data['count'], (bool) $data['no_repeat'], $data['prize'] ?? null, (bool) ($data['qr'] ?? false));

        return back();
    }

    public function reset(Request $request, Event $event)
    {
        $this->guard($request);
        DB::table('spin_draws')->where('event_id', $event->id)->whereNull('reset_at')->update(['reset_at' => now()]);

        return back();
    }

    public function export(Request $request, Event $event)
    {
        $this->guard($request);
        $rows = [['No', 'Waktu (WIB)', 'Nama', 'Nomor registrasi', 'Hadiah', 'Jumlah peserta diundi', 'Status']];
        foreach (DB::table('spin_draws')->where('event_id', $event->id)->orderBy('id')->get() as $i => $r) {
            $waktu = \Illuminate\Support\Carbon::parse($r->drawn_at, config('app.timezone'))->setTimezone('Asia/Jakarta')->format('d-m-Y H:i:s');
            $rows[] = [$i + 1, $waktu, $r->name, $r->number, $r->prize, (int) $r->pool_size, $r->reset_at ? 'Sebelum reset' : 'Berlaku'];
        }

        $data = '';
        foreach ($rows as $row) {
            $data .= '<row>';
            foreach ($row as $v) {
                $data .= is_int($v) ? "<c><v>{$v}</v></c>"
                    : '<c t="inlineStr"><is><t>'.htmlspecialchars(preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F]/', '', (string) $v), ENT_XML1 | ENT_QUOTES | ENT_SUBSTITUTE).'</t></is></c>';
            }
            $data .= '</row>';
        }
        $cols = '';
        foreach ([6, 22, 30, 22, 24, 22, 16] as $i => $w) {
            $n = $i + 1;
            $cols .= "<col min=\"{$n}\" max=\"{$n}\" width=\"{$w}\" customWidth=\"1\"/>";
        }

        $main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
        $rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
        $pkg = 'http://schemas.openxmlformats.org/package/2006/relationships';
        $type = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
        $files = [
            '[Content_Types].xml' => "<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\"><Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/><Override PartName=\"/xl/workbook.xml\" ContentType=\"{$type}.sheet.main+xml\"/><Override PartName=\"/xl/worksheets/sheet1.xml\" ContentType=\"{$type}.worksheet+xml\"/></Types>",
            '_rels/.rels' => "<Relationships xmlns=\"{$pkg}\"><Relationship Id=\"rId1\" Type=\"{$rel}/officeDocument\" Target=\"xl/workbook.xml\"/></Relationships>",
            'xl/workbook.xml' => "<workbook xmlns=\"{$main}\" xmlns:r=\"{$rel}\"><sheets><sheet name=\"Pemenang\" sheetId=\"1\" r:id=\"rId1\"/></sheets></workbook>",
            'xl/_rels/workbook.xml.rels' => "<Relationships xmlns=\"{$pkg}\"><Relationship Id=\"rId1\" Type=\"{$rel}/worksheet\" Target=\"worksheets/sheet1.xml\"/></Relationships>",
            'xl/worksheets/sheet1.xml' => "<worksheet xmlns=\"{$main}\"><cols>{$cols}</cols><sheetData>{$data}</sheetData></worksheet>",
        ];

        $path = tempnam(sys_get_temp_dir(), 'undian');
        $zip = new \ZipArchive();
        $zip->open($path, \ZipArchive::OVERWRITE);
        foreach ($files as $name => $xml) {
            $zip->addFromString($name, $xml);
        }
        $zip->close();

        return response()->download($path, "hasil-undian-{$event->id}.xlsx", ['Content-Type' => "{$type}.sheet"])->deleteFileAfterSend();
    }

    private function guard(Request $request): void
    {
        $perms = (array) $request->attributes->get('panel_perms', []);
        abort_unless($request->attributes->get('is_owner') || in_array('events', $perms, true), 403);
    }
}
