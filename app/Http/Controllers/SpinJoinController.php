<?php

namespace App\Http\Controllers;

use App\Models\Event;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class SpinJoinController extends Controller
{
    public function show(Request $request, Event $event)
    {
        abort_unless($event->status === Event::PUBLISHED, 404);
        $user = $request->user();
        $ids = DB::table('events')->where('parent_id', $event->id)->pluck('id')->push($event->id);
        $entry = null;

        $reg = DB::table('event_registrations')->whereIn('event_id', $ids)->where('user_id', $user->id)
            ->whereIn('status', ['terdaftar', 'lunas'])->first();
        if ($reg) {
            $entry = ['source_key' => "reg:{$reg->id}", 'name' => $reg->contact_name ?: $user->name, 'number' => $reg->reg_code,
                'category' => DB::table('event_participant_categories')->where('id', $reg->participant_category_id)->value('name')];
        } elseif ($h = DB::table('ticket_holders as h')->join('ticket_orders as o', 'o.id', '=', 'h.ticket_order_id')
            ->whereIn('h.event_id', $ids)->where('o.status', 'lunas')
            ->where(fn ($q) => $q->where('o.user_id', $user->id)->orWhereRaw('lower(o.buyer_email) = ?', [mb_strtolower($user->email)]))
            ->orderBy('h.id')->first(['h.id', 'h.holder_name', 'h.reg_code', 'h.ticket_type_id'])) {
            $entry = ['source_key' => "tiket:{$h->id}", 'name' => $h->holder_name, 'number' => $h->reg_code,
                'category' => DB::table('ticket_types')->where('id', $h->ticket_type_id)->value('name')];
        }

        $active = false;
        if ($entry) {
            DB::table('spin_entries')->insertOrIgnore($entry + ['event_id' => $event->id, 'created_at' => now(), 'updated_at' => now()]);
            DB::table('spin_entries')->where('event_id', $event->id)->where('source_key', $entry['source_key'])->whereNull('joined_at')->update(['joined_at' => now()]);
            $active = (bool) DB::table('spin_entries')->where('event_id', $event->id)->where('source_key', $entry['source_key'])->value('is_active');
        }

        return Inertia::render('spin-join', ['eventTitle' => $event->title, 'name' => $entry['name'] ?? null, 'active' => $active]);
    }
}
