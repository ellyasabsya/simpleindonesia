<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Controllers\Panel\EventController as PanelEventController;
use App\Models\Event;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class EventController extends Controller
{
    /** Manajemen Event: event yang sudah tayang, bisa diedit dan dihapus. */
    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));
        $type = (string) $request->query('type', 'semua');
        $cats = PanelEventController::CATEGORIES;

        $base = fn () => Event::whereNull('parent_id')->where('status', Event::PUBLISHED);

        $events = $base()->with('institution:id,name')->withCount('children')
            ->when($search !== '', fn ($q) => $q->where(fn ($w) => $w->where('title', 'like', "%{$search}%")->orWhere('location', 'like', "%{$search}%")))
            ->when($type === 'rangkaian', fn ($q) => $q->has('children'))
            ->when(isset($cats[$type]), fn ($q) => $q->where(fn ($w) => $w->where('category', $type)
                ->orWhereHas('children', fn ($c) => $c->where('category', $type))))
            ->orderByDesc('id')
            ->paginate(10)->withQueryString()
            ->through(fn (Event $e) => [
                'id' => $e->id,
                'title' => $e->title,
                'category' => $e->category,
                'category_label' => $cats[$e->category] ?? ($e->category ?: '-'),
                'location' => $e->location,
                'starts_at' => $e->starts_at->toDateString(),
                'ends_at' => $e->ends_at->toDateString(),
                'sub_count' => $e->children_count,
                'institution' => $e->institution?->name,
                'package' => $e->package_snapshot['name'] ?? '-',
                'price_label' => self::priceLabel((array) ($e->package_snapshot ?? [])),
            ]);

        return Inertia::render('admin/manajemen-event', [
            'events' => $events,
            'filters' => ['search' => $search, 'type' => $type],
            'counts' => collect($cats)->keys()
                ->mapWithKeys(fn ($k) => [$k => Event::where('status', Event::PUBLISHED)
                    ->where('category', $k)
                    ->where(fn ($w) => $w->whereNull('parent_id')
                        ->orWhereIn('parent_id', fn ($s) => $s->select('id')->from('events')->where('status', Event::PUBLISHED)))
                    ->count()])
                ->prepend($base()->count(), 'total')
                ->all(),
            'categories' => $cats,
        ]);
    }

    public function update(Request $request, Event $event): RedirectResponse
    {
        abort_if($event->parent_id !== null, 404);

        $data = $request->validate([
            'title' => ['required', 'string', 'max:150'],
            'category' => ['nullable', 'string', 'in:'.implode(',', array_keys(PanelEventController::CATEGORIES))],
            'location' => ['nullable', 'string', 'max:200'],
            'starts_at' => ['required', 'date'],
            'ends_at' => ['required', 'date', 'after_or_equal:starts_at'],
        ]);

        // Rangkaian tidak punya kategori sendiri
        if ($event->children()->exists()) {
            $data['category'] = $event->category;
        }

        $event->forceFill($data)->save();

        return back()->with('success', 'Event berhasil diperbarui.');
    }

    public function edit(Event $event): Response
    {
        abort_if($event->parent_id !== null, 404);
        $event->load('institution:id,name');

        return Inertia::render('admin/edit-event', [
            'event' => $this->detail($event),
            'subs' => $event->children()->get()->map(fn (Event $c) => $this->detail($c))->values()->all(),
            'series' => $event->children()->exists(),
            'categories' => \App\Http\Controllers\Panel\EventController::CATEGORIES,
            'institution' => $event->institution?->name,
            'links' => \App\Models\EventEditLink::listFor($event->id),
        ]);
    }

    public function updateFull(Request $request, Event $event): RedirectResponse
    {
        $title = $this->perform($request, $event);

        return redirect('/admin/events')->with('success', 'Event "'.$title.'" berhasil diperbarui.');
    }

    /** Validasi dan simpan edit penuh. $claim dijalankan di dalam transaksi sebelum menyimpan. */
    public function perform(Request $request, Event $event, ?\Closure $claim = null): string
    {
        abort_if($event->parent_id !== null, 404);

        $children = $event->children()->get()->keyBy('id');
        $series = $children->isNotEmpty();
        $panel = app(\App\Http\Controllers\Panel\EventController::class);
        $maxCats = (int) ($event->package?->max_participant_categories ?: 100);

        // Kolom yang dikunci selalu diambil dari data tersimpan, bukan dari kiriman form.
        $in = $request->input();
        if ($series) {
            foreach ((array) ($in['subs'] ?? []) as $i => $s) {
                $c = $children->get((int) ($s['id'] ?? 0));
                abort_if($c === null, 422);
                $in['subs'][$i] = array_merge($s, $this->locked($c));
            }
        } else {
            $in = array_merge($in, $this->locked($event));
        }
        $request->merge($in);

        $base = fn (string $p) => [
            "{$p}title" => ['required', 'string', 'max:150'],
            "{$p}description" => ['nullable', 'string', 'max:2000'],
            "{$p}starts_at" => ['required', 'date'],
            "{$p}ends_at" => ['required', 'date', "after_or_equal:{$p}starts_at"],
            "{$p}poster" => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:30720'],
            "{$p}juknis" => ['nullable', 'file', 'mimes:pdf', 'max:5120'],
            "{$p}participant_categories.*.id" => ['nullable', 'integer'],
            "{$p}ticket_types.*.id" => ['nullable', 'integer'],
        ];

        if ($series) {
            $rules = $base('') + ['subs' => ['required', 'array'], 'subs.*.id' => ['required', 'integer']]
                + $base('subs.*.') + $panel->detailRules('subs.*.', $maxCats);
        } else {
            $rules = $base('') + $panel->detailRules('', $maxCats);
        }

        $names = [
            'title' => 'Nama event', 'category' => 'Kategori event', 'location' => 'Lokasi',
            'starts_at' => 'Tanggal mulai', 'ends_at' => 'Tanggal selesai', 'description' => 'Deskripsi',
            'poster' => 'Poster', 'juknis' => 'Juknis', 'participant_categories' => 'Kategori peserta',
            'participant_categories.*.name' => 'Nama kategori peserta', 'participant_categories.*.quota' => 'Kuota kategori',
            'participant_categories.*.competition_name' => 'Nama kategori',
            'participant_categories.*.min_age' => 'Usia minimal', 'participant_categories.*.max_age' => 'Usia maksimal',
            'participant_categories.*.requirements' => 'Syarat tambahan',
            'participant_categories.*.prizes.*.rank' => 'Juara', 'participant_categories.*.prizes.*.prize' => 'Hadiah',
            'registration_fee' => 'Biaya pendaftaran', 'ticket_types' => 'Jenis tiket', 'ticket_types.*.name' => 'Nama tiket',
            'ticket_types.*.price' => 'Harga tiket', 'ticket_types.*.quota' => 'Kuota tiket',
            'ticket_types.*.valid_from' => 'Mulai penjualan', 'ticket_types.*.valid_until' => 'Akhir penjualan',
            'ticket_types.*.max_per_order' => 'Maksimal tiket per pesanan', 'competition_type' => 'Jenis perlombaan',
            'team_size' => 'Jumlah peserta per tim', 'team_per_row' => 'Peserta per baris', 'team_leaders' => 'Kotak ketua',
            'bank_name' => 'Nama bank', 'bank_account_number' => 'Nomor rekening', 'bank_account_name' => 'Nama pemilik rekening',
            'contact_name' => 'Nama penanggung jawab', 'contact_phone' => 'Nomor kontak', 'contact_email' => 'Email', 'contact_position' => 'Jabatan',
        ];
        $attributes = [];
        foreach ($names as $k => $v) {
            $attributes[$k] = $v;
            $attributes["subs.*.$k"] = $v;
        }
        $messages = [
            'required' => ':attribute wajib diisi.',
            'integer' => ':attribute harus berupa angka.',
            'email' => 'Format :attribute tidak valid.',
            'image' => ':attribute harus berupa gambar.',
            'date' => ':attribute tidak valid.',
            'in' => ':attribute tidak valid.',
            'min.numeric' => ':attribute minimal :min.',
            'min.array' => 'Tambahkan minimal :min :attribute.',
            'max.array' => ':attribute maksimal :max.',
            'max.string' => ':attribute terlalu panjang (maksimal :max karakter).',
            'max.file' => 'Ukuran :attribute terlalu besar.',
            'ends_at.after_or_equal' => 'Tanggal selesai tidak boleh sebelum tanggal mulai.',
            'subs.*.ends_at.after_or_equal' => 'Tanggal selesai tidak boleh sebelum tanggal mulai.',
        ];

        $data = $request->validate($rules, $messages, $attributes);

        $comp = ['perlombaan', 'olahraga'];
        $check = function (array $d, string $pre, ?string $method) use ($comp, $event) {
            $n = array_map(fn ($c) => mb_strtolower(trim($c['name'])), $d['participant_categories']);
            if (count($n) !== count(array_unique($n))) {
                $this->bad($pre.'participant_categories', 'Ada kategori peserta yang sama.');
            }
            if (in_array($d['category'] ?? '', $comp, true)) {
                if (empty($d['competition_type'])) {
                    $this->bad($pre.'competition_type', 'Pilih perlombaan perorangan atau tim.');
                }
                if (($d['competition_type'] ?? null) === 'team') {
                    if ($method === 'ticket') {
                        $this->bad($pre.'competition_type', $event->package?->payment_type === 'revenue_share' ? 'Paket bagi hasil hanya mendukung pendaftaran lewat tiket, jadi perlombaan tim tidak tersedia di paket ini.' : 'Perlombaan tim harus memakai pendaftaran Transfer Manual, tidak bisa lewat tiket.');
                    }
                    if ((int) ($d['team_size'] ?? 0) < 2) {
                        $this->bad($pre.'team_size', 'Jumlah anggota per tim minimal 2.');
                    }
                    if ((int) ($d['team_leaders'] ?? 0) >= (int) ($d['team_size'] ?? 0)) {
                        $this->bad($pre.'team_leaders', 'Jumlah kotak ketua harus lebih kecil dari jumlah peserta per tim.');
                    }
                }
            }
        };
        if ($series) {
            foreach ($data['subs'] as $i => $s) {
                $check($s, "subs.$i.", $children->get((int) $s['id'])?->registration_method);
                if ($s['starts_at'] < $data['starts_at']) {
                    $this->bad("subs.$i.starts_at", 'Tanggal tidak boleh sebelum event utama dimulai.');
                }
                if ($s['ends_at'] > $data['ends_at']) {
                    $this->bad("subs.$i.ends_at", 'Tanggal tidak boleh melewati event utama selesai.');
                }
            }
        } else {
            $check($data, '', $event->registration_method);
        }

        $trash = \Illuminate\Support\Facades\DB::transaction(function () use ($event, $children, $series, $data, $request, $claim) {
            if ($claim) {
                $claim();
            }
            $old = $this->saveEvent($event, $data, $request, '', ! $series);
            if ($series) {
                foreach ($data['subs'] as $i => $s) {
                    $old = array_merge($old, $this->saveEvent($children[(int) $s['id']], $s, $request, "subs.$i.", true));
                }
            }

            return $old;
        });

        foreach ($trash as $path) {
            \Illuminate\Support\Facades\Storage::disk('public')->delete($path);
        }

        return $data['title'];
    }

    private function tbl(string $t)
    {
        return \Illuminate\Support\Facades\DB::table($t);
    }

    private function bad(string $key, string $msg): never
    {
        throw \Illuminate\Validation\ValidationException::withMessages([$key => $msg]);
    }

    /** Kolom yang tidak boleh diubah dari form edit. */
    private function locked(Event $e): array
    {
        $f = ['registration_method' => $e->registration_method];
        if ($this->tbl('event_registrations')->where('event_id', $e->id)->exists()) {
            $f += [
                'competition_type' => $e->competition_type,
                'team_size' => $e->team_size,
                'team_slots' => json_decode((string) $e->team_slots, true) ?: [],
                'team_per_row' => $e->team_per_row,
                'team_leaders' => $e->team_leaders,
            ];
        }

        return $f;
    }

    public function detail(Event $e): array
    {
        $cats = $this->tbl('event_participant_categories')->where('event_id', $e->id)->orderBy('id')->get()->map(fn ($c) => [
            'id' => $c->id,
            'name' => $c->name,
            'quota' => (string) $c->quota,
            'competition_name' => $c->competition_name ?? '',
            'min_age' => $c->min_age === null ? '' : (string) $c->min_age,
            'max_age' => $c->max_age === null ? '' : (string) $c->max_age,
            'requirements' => $c->requirements ?? '',
            'prizes' => json_decode((string) $c->prizes, true) ?: [],
            'registrants' => $this->tbl('event_registrations')->where('participant_category_id', $c->id)->count(),
        ])->values()->all();

        $tix = $this->tbl('ticket_types')->where('event_id', $e->id)->orderBy('id')->get()->map(fn ($t) => [
            'id' => $t->id,
            'name' => $t->name,
            'price' => (string) $t->price,
            'quota' => (string) $t->quota,
            'valid_from' => substr((string) $t->valid_from, 0, 10),
            'valid_until' => substr((string) $t->valid_until, 0, 10),
            'max_per_order' => (string) ($t->max_per_order ?? 10),
            'orders' => $this->tbl('ticket_orders')->where('ticket_type_id', $t->id)->count(),
            'sold' => (int) $this->tbl('ticket_orders')->where('ticket_type_id', $t->id)
                ->whereIn('status', ['lunas', 'menunggu', 'menunggu_verifikasi'])->sum('quantity'),
        ])->values()->all();

        return [
            'id' => $e->id,
            'title' => $e->title,
            'description' => $e->description ?? '',
            'starts_at' => $e->starts_at?->toDateString() ?? '',
            'ends_at' => $e->ends_at?->toDateString() ?? '',
            'category' => $e->category ?? '',
            'location' => $e->location ?? '',
            'poster_url' => $e->posterUrl(),
            'juknis_url' => $e->juknisUrl(),
            'competition_type' => $e->competition_type ?? '',
            'team_size' => (string) ($e->team_size ?? ''),
            'team_slots' => json_decode((string) $e->team_slots, true) ?: [],
            'team_per_row' => (string) ($e->team_per_row ?? ''),
            'team_leaders' => (string) ($e->team_leaders ?? ''),
            'registration_method' => $e->registration_method ?? '',
            'registration_fee' => (string) ($e->registration_fee ?? 0),
            'bank_name' => $e->bank_name ?? '',
            'bank_account_number' => $e->bank_account_number ?? '',
            'bank_account_name' => $e->bank_account_name ?? '',
            'contact_name' => $e->contact_name ?? '',
            'contact_phone' => $e->contact_phone ?? '',
            'contact_email' => $e->contact_email ?? '',
            'contact_position' => $e->contact_position ?? '',
            'participant_categories' => $cats,
            'ticket_types' => $tix,
            'has_registrants' => $this->tbl('event_registrations')->where('event_id', $e->id)->exists(),
        ];
    }

    /** @return array<int, string> path file lama yang boleh dihapus setelah commit */
    private function saveEvent(Event $e, array $d, Request $request, string $pre, bool $detail): array
    {
        $trash = [];
        $attrs = [
            'title' => $d['title'],
            'description' => $d['description'] ?? null,
            'starts_at' => $d['starts_at'],
            'ends_at' => $d['ends_at'],
        ];
        if ($request->hasFile($pre.'poster')) {
            $attrs['poster_path'] = \App\Support\ImageUploader::store($request->file($pre.'poster'), 'posters', $pre.'poster', 1000);
            if ($e->poster_path) {
                $trash[] = $e->poster_path;
            }
        }
        if ($request->hasFile($pre.'juknis')) {
            $attrs['juknis_path'] = $request->file($pre.'juknis')->store('juknis', 'public');
            if ($e->juknis_path) {
                $trash[] = $e->juknis_path;
            }
        }

        $isComp = $detail && in_array($d['category'] ?? '', ['perlombaan', 'olahraga'], true);
        if ($detail) {
            $team = $isComp && ($d['competition_type'] ?? null) === 'team';
            $manual = $e->registration_method === 'transfer_manual';
            $attrs += [
                'category' => $d['category'],
                'location' => $d['location'],
                'participant_quota' => (int) collect($d['participant_categories'])->sum(fn ($c) => (int) $c['quota']),
                'competition_type' => $isComp ? ($d['competition_type'] ?? null) : null,
                'team_size' => $team ? (int) $d['team_size'] : null,
                'team_per_row' => $team ? max(1, (int) ($d['team_per_row'] ?? 1)) : null,
                'team_leaders' => $team ? (int) ($d['team_leaders'] ?? 0) : null,
                'team_slots' => $team
                    ? json_encode(collect(range(1, (int) $d['team_size']))->map(fn ($n) => trim((string) ($d['team_slots'][$n - 1] ?? '')) ?: 'Peserta '.$n)->all(), JSON_UNESCAPED_UNICODE)
                    : null,
                'registration_fee' => (int) ($d['registration_fee'] ?? 0),
                'bank_name' => $manual ? ($d['bank_name'] ?? null) : null,
                'bank_account_number' => $manual ? ($d['bank_account_number'] ?? null) : null,
                'bank_account_name' => $manual ? ($d['bank_account_name'] ?? null) : null,
                'contact_name' => $d['contact_name'],
                'contact_phone' => $d['contact_phone'],
                'contact_email' => $d['contact_email'] ?? null,
                'contact_position' => $d['contact_position'] ?? null,
            ];
        }
        $e->forceFill($attrs)->save();

        if ($detail) {
            $this->syncCategories($e, $d['participant_categories'], $isComp, $pre);
            if ($e->registration_method === 'ticket') {
                $this->syncTickets($e, (array) ($d['ticket_types'] ?? []), $pre);
            }
        }

        return $trash;
    }

    private function syncCategories(Event $e, array $cats, bool $comp, string $pre): void
    {
        $existing = $this->tbl('event_participant_categories')->where('event_id', $e->id)->get()->keyBy('id');
        $keep = [];
        $now = now();

        foreach (array_values($cats) as $i => $c) {
            $prizes = array_values(array_filter(array_map(fn ($p) => [
                'rank' => trim((string) ($p['rank'] ?? '')),
                'prize' => trim((string) ($p['prize'] ?? '')),
            ], $c['prizes'] ?? []), fn ($p) => $p['rank'] !== ''));

            $row = [
                'name' => trim($c['name']),
                'quota' => (int) $c['quota'],
                'competition_name' => $comp ? (trim((string) ($c['competition_name'] ?? '')) ?: null) : null,
                'min_age' => $comp && ($c['min_age'] ?? '') !== '' ? (int) $c['min_age'] : null,
                'max_age' => $comp && ($c['max_age'] ?? '') !== '' ? (int) $c['max_age'] : null,
                'requirements' => $comp ? (trim((string) ($c['requirements'] ?? '')) ?: null) : null,
                'prizes' => $comp && $prizes ? json_encode($prizes) : null,
                'updated_at' => $now,
            ];

            $id = (int) ($c['id'] ?? 0);
            if ($id && $existing->has($id)) {
                $reg = $this->tbl('event_registrations')->where('participant_category_id', $id)->count();
                if ((int) $c['quota'] < $reg) {
                    $this->bad("{$pre}participant_categories.$i.quota", "Kuota tidak boleh di bawah jumlah pendaftar ($reg).");
                }
                $this->tbl('event_participant_categories')->where('id', $id)->update($row);
                $keep[] = $id;
            } else {
                $this->tbl('event_participant_categories')->insert($row + ['event_id' => $e->id, 'created_at' => $now]);
            }
        }

        foreach ($existing as $id => $old) {
            if (in_array((int) $id, $keep, true)) {
                continue;
            }
            if ($this->tbl('event_registrations')->where('participant_category_id', $id)->exists()) {
                $this->bad("{$pre}participant_categories", "Kategori \"{$old->name}\" sudah punya pendaftar dan tidak bisa dihapus.");
            }
            $this->tbl('event_participant_categories')->where('id', $id)->delete();
        }
    }

    private function syncTickets(Event $e, array $tix, string $pre): void
    {
        $existing = $this->tbl('ticket_types')->where('event_id', $e->id)->get()->keyBy('id');
        $keep = [];
        $now = now();

        foreach (array_values($tix) as $i => $t) {
            $row = [
                'name' => trim($t['name']),
                'price' => (int) $t['price'],
                'quota' => (int) $t['quota'],
                'valid_from' => min(substr((string) $t['valid_from'], 0, 10), substr((string) $e->ends_at, 0, 10)),
                'valid_until' => min(substr((string) $t['valid_until'], 0, 10), substr((string) $e->ends_at, 0, 10)),
                'max_per_order' => (($ex = $existing->get((int) ($t['id'] ?? 0))) && ($ex->audience ?? 'peserta') === 'umum') ? max(1, min(10, (int) ($t['max_per_order'] ?? $ex->max_per_order ?? 5))) : 1,
                'updated_at' => $now,
            ];

            $id = (int) ($t['id'] ?? 0);
            if ($id && $existing->has($id)) {
                $orders = $this->tbl('ticket_orders')->where('ticket_type_id', $id)->count();
                $sold = (int) $this->tbl('ticket_orders')->where('ticket_type_id', $id)
                    ->whereIn('status', ['lunas', 'menunggu', 'menunggu_verifikasi'])->sum('quantity');
                if ($orders > 0 && (int) $t['price'] !== (int) $existing[$id]->price) {
                    $this->bad("{$pre}ticket_types.$i.price", 'Harga tidak bisa diubah karena tiket ini sudah punya pesanan.');
                }
                if ((int) $t['quota'] < $sold) {
                    $this->bad("{$pre}ticket_types.$i.quota", "Kuota tidak boleh di bawah jumlah tiket terpesan ($sold).");
                }
                $this->tbl('ticket_types')->where('id', $id)->update($row);
                $keep[] = $id;
            } else {
                $this->tbl('ticket_types')->insert($row + ['event_id' => $e->id, 'created_at' => $now]);
            }
        }

        foreach ($existing as $id => $old) {
            if (in_array((int) $id, $keep, true)) {
                continue;
            }
            if ($this->tbl('ticket_orders')->where('ticket_type_id', $id)->exists()) {
                $this->bad("{$pre}ticket_types", "Tiket \"{$old->name}\" sudah punya pesanan dan tidak bisa dihapus.");
            }
            $this->tbl('ticket_types')->where('id', $id)->delete();
        }
    }

    public function destroy(Event $event): RedirectResponse
    {
        abort_if($event->parent_id !== null, 404);

        $ids = Event::where('parent_id', $event->id)->pluck('id')->push($event->id)->all();

        $hasPaidTickets = \Illuminate\Support\Facades\DB::table('ticket_orders')->whereIn('event_id', $ids)->where('status', 'lunas')->exists();
        $hasWithdrawals = \Illuminate\Support\Facades\DB::table('withdrawals')->whereIn('event_id', $ids)->exists();
        $packagePaid = $event->payment_status === 'lunas';

        if ($hasPaidTickets || $hasWithdrawals || $packagePaid) {
            return back()->with('error', 'Event tidak bisa dihapus karena sudah punya pesanan tiket lunas, pembayaran paket lunas, atau permintaan penarikan. Menghapusnya akan merusak data pendapatan dan transaksi.');
        }

        \Illuminate\Support\Facades\DB::transaction(function () use ($event) {
            Event::where('parent_id', $event->id)->delete();
            $event->delete();
        });

        return back()->with('success', 'Event berhasil dihapus.');
    }

    /** Review Event: antrean event menunggu yang tidak perlu verifikasi pembayaran (gratis, bagi hasil, Midtrans). */
    public function review(Request $request): Response
    {
        return $this->list($request, 'pending', '/admin/review', 'Review Event', true);
    }

    public function approve(Event $event): RedirectResponse
    {
        if ($event->payment_status === 'menunggu_verifikasi') {
            return redirect()->route('admin.verifikasi-paket')
                ->with('success', 'Event ini menunggu verifikasi pembayaran. Setujui di sini, event akan otomatis tayang.');
        }

        // Event utama dan semua kegiatan di dalamnya ditayangkan sekaligus
        Event::where(fn ($q) => $q->where('id', $event->id)->orWhere('parent_id', $event->id))->update([
            'status' => Event::PUBLISHED,
            'rejection_reason' => null,
            'reviewed_at' => now(),
        ]);

        \App\Support\UserNotifier::send(\App\Models\Institution::find($event->institution_id)?->user, 'Event ditayangkan', "Event {$event->title} sudah disetujui dan tayang.", '/panel');

        return back()->with('success', 'Event disetujui dan sudah tayang.');
    }

    public function reject(Request $request, Event $event): RedirectResponse
    {
        if ($event->payment_status === 'menunggu_verifikasi') {
            return redirect()->route('admin.verifikasi-paket')
                ->with('success', 'Event ini menunggu verifikasi pembayaran. Setujui di sini, event akan otomatis tayang.');
        }

        $data = $request->validate(['reason' => ['required', 'string', 'max:500']], [
            'reason.required' => 'Alasan penolakan wajib diisi.',
        ]);

        Event::where(fn ($q) => $q->where('id', $event->id)->orWhere('parent_id', $event->id))->update([
            'status' => Event::REJECTED,
            'rejection_reason' => $data['reason'],
            'reviewed_at' => now(),
        ]);

        $msg = 'Event ditolak.';
        if ($event->payment_status === 'lunas' && (int) ($event->package_snapshot['estimated_upfront'] ?? 0) > 0) {
            $msg .= ' Paket sudah dibayar dan masih dihitung sebagai pendapatan platform. Kalau uangnya dikembalikan, tandai dengan: php artisan event:refund '.$event->id;
        }

        return back()->with('success', $msg);
    }

    /** Metode pembayaran event: transfer manual, Midtrans, atau tanpa pembayaran. */
    private static function paymentLabel(Event $e): string
    {
        $snap = (array) ($e->package_snapshot ?? []);
        if (($snap['payment_type'] ?? null) !== 'upfront') {
            return 'Tanpa pembayaran';
        }
        $m = strtolower((string) ($snap['payment_method'] ?? ''));
        if (str_contains($m, 'midtrans') || ! empty($e->midtrans_order_id)) {
            return 'Midtrans';
        }
        if ($e->payment_status === 'menunggu_verifikasi' || str_contains($m, 'transfer') || str_contains($m, 'manual')) {
            return 'Transfer manual';
        }

        return $m !== '' ? ucfirst($m) : '-';
    }

    /** Label harga dari snapshot paket event. */
    private static function priceLabel(array $snap): string
    {
        return match ($snap['payment_type'] ?? null) {
            'revenue_share' => 'Bagi hasil '.rtrim(rtrim(number_format((float) ($snap['share_percent'] ?? 0), 1), '0'), '.').'%',
            'upfront' => 'Rp'.number_format((int) ($snap['price'] ?? $snap['estimated_upfront'] ?? 0), 0, ',', '.'),
            default => 'Gratis',
        };
    }

    private function list(Request $request, string $default, string $base, string $title, bool $reviewOnly = false): Response
    {
        $status = $request->query('status', $default);
        $status = in_array($status, ['all', Event::PENDING, Event::PUBLISHED, Event::REJECTED], true) ? $status : $default;
        $search = trim((string) $request->query('search', ''));
        $scope = fn () => Event::whereNull('parent_id')->when($reviewOnly, fn ($q) => $q->where(fn ($w) => $w->whereNull('payment_status')->orWhere('payment_status', '!=', 'menunggu_verifikasi')));

        $events = $scope()->with(['institution:id,name', 'children'])
            ->when($status !== 'all', fn ($q) => $q->where('status', $status))
            ->when($search !== '', fn ($q) => $q->where(function ($w) use ($search) {
                $w->where('title', 'like', "%{$search}%")
                    ->orWhere('location', 'like', "%{$search}%")
                    ->orWhereHas('institution', fn ($i) => $i->where('name', 'like', "%{$search}%"));
            }))
            ->latest()
            ->latest('id')
            ->paginate(10)
            ->withQueryString()
            ->through(fn (Event $e) => [
                'id' => $e->id,
                'title' => $e->title,
                'category' => PanelEventController::CATEGORIES[$e->category] ?? $e->category,
                'location' => $e->location,
                'starts_at' => $e->starts_at->toDateString(),
                'ends_at' => $e->ends_at->toDateString(),
                'status' => $e->status,
                'rejection_reason' => $e->rejection_reason,
                'poster_url' => $e->posterUrl(),
                'institution' => $e->institution?->name,
                'package' => $e->package_snapshot['name'] ?? '-',
                'price_label' => self::priceLabel((array) ($e->package_snapshot ?? [])),
                'payment_label' => self::paymentLabel($e),
                'share_percent' => $e->package_snapshot['share_percent'] ?? null,
                'sub_count' => $e->children->count(),
                'children' => $e->children->sortBy('sub_order')->map(fn (Event $c) => [
                    'id' => $c->id,
                    'title' => $c->title,
                    'category' => PanelEventController::CATEGORIES[$c->category] ?? $c->category,
                    'location' => $c->location,
                    'starts_at' => $c->starts_at?->toDateString(),
                    'ends_at' => $c->ends_at?->toDateString(),
                    'poster_url' => $c->posterUrl() ?: $e->posterUrl(),
                ])->values(),
            ]);

        return Inertia::render('admin/events', [
            'events' => $events,
            'filters' => ['status' => $status, 'search' => $search],
            'counts' => [
                'all' => $scope()->count(),
                'pending' => $scope()->where('status', Event::PENDING)->count(),
                'published' => $scope()->where('status', Event::PUBLISHED)->count(),
                'rejected' => $scope()->where('status', Event::REJECTED)->count(),
            ],
            'base' => $base,
            'pageTitle' => $title,
        ]);
    }
}
