<?php

namespace App\Http\Controllers\Panel;

use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Models\Package;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class EventController extends Controller
{
    public const CATEGORIES = [
        'seminar' => 'Seminar & Konferensi',
        'festival' => 'Festival & Hiburan',
        'perlombaan' => 'Perlombaan & Kompetisi',
        'pameran' => 'Pameran & Bisnis',
        'olahraga' => 'Olahraga',
    ];

    public function index(Request $request): Response
    {
        $institution = $request->attributes->get('institution');

        $events = Event::where('institution_id', $institution->id)
            ->latest()
            ->get()
            ->map(fn (Event $e) => [
                'id' => $e->id,
                'title' => $e->title,
                'category' => self::CATEGORIES[$e->category] ?? $e->category,
                'location' => $e->location,
                'starts_at' => $e->starts_at->toDateString(),
                'ends_at' => $e->ends_at->toDateString(),
                'status' => $e->status,
                'rejection_reason' => $e->rejection_reason,
                'poster_url' => $e->posterUrl(),
                'package' => $e->package_snapshot['name'] ?? '-',
            ]);

        return Inertia::render('panel/events/index', [
            'institution' => $institution->only('id', 'name'),
            'events' => $events,
        ]);
    }

    public function create(Request $request): Response
    {
        $labels = config('features.features');
        $selected = Package::where('is_active', true)->where('slug', (string) $request->query('paket'))->value('id');

        $packages = Package::where('is_active', true)
            ->orderBy('sort_order')
            ->get()
            ->map(fn (Package $p) => [
                'id' => $p->id,
                'name' => $p->name,
                'price_label' => $p->priceLabel(),
                'slug' => $p->slug,
                'is_series' => strtolower(trim((string) $p->event_type)) === 'series',
                'description' => $p->description,
                'payment_type' => $p->payment_type,
                'price' => $p->price,
                'included_sub_events' => (int) $p->included_sub_events,
                'extra_sub_event_price' => $p->extra_sub_event_price,
                'assessment_addon_price' => $p->assessment_addon_price,
                'certificate_addon_price' => $p->certificate_addon_price,
                'custom_addons' => $p->custom_addons ?? [],
                'has_certificate' => in_array('sertifikat', $p->features ?? [], true),
                'has_judging' => in_array('penilaian_juri', $p->features ?? [], true),
                'max_participant_categories' => $p->max_participant_categories,
                'can_ticket' => in_array('tiket_multi', $p->features ?? [], true),
                'can_team' => in_array('manajemen_tim', $p->features ?? [], true),
                'features' => collect($p->features)->map(fn ($k) => $labels[$k]['label'] ?? $k)->values(),
            ]);

        return Inertia::render('panel/events/create', [
            'institution' => $request->attributes->get('institution')->only('id', 'name'),
            'packages' => $packages,
            'selected_package_id' => $selected,
            'categories' => self::CATEGORIES,
            'payment_methods' => array_values(array_filter([
                \App\Models\Setting::midtransOn() ? 'midtrans' : null,
                \App\Models\Setting::manualOn() ? 'transfer_manual' : null,
            ])),
            'fee_percent' => \App\Models\Setting::serviceFeePercent(),
            'platform_bank' => \App\Models\Setting::manualOn() ? [
                'bank_name' => \App\Models\Setting::bank()['bank_name'],
                'bank_account_number' => \App\Models\Setting::bank()['bank_account_number'],
                'bank_account_holder' => \App\Models\Setting::bank()['bank_account_holder'],
            ] : null,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $institution = $request->attributes->get('institution');

        $package = Package::where('is_active', true)->find($request->input('package_id'));
        if (! $package) {
            throw \Illuminate\Validation\ValidationException::withMessages(['package_id' => 'Paket tidak tersedia.']);
        }

        $isSeriesPkg = strtolower(trim((string) $package->event_type)) === 'series';
        $series = $isSeriesPkg || count((array) $request->input('subs', [])) > 0;
        $maxCats = $package->max_participant_categories ?: 100;

        $rules = [
            'package_id' => ['required', 'integer'],
            'title' => ['required', 'string', 'max:150'],
            'description' => ['nullable', 'string', 'max:2000'],
            'starts_at' => ['required', 'date', 'after_or_equal:today'],
            'ends_at' => ['required', 'date', 'after_or_equal:starts_at', 'after_or_equal:today'],
            'registration_start' => ['nullable', 'date', 'before_or_equal:ends_at'],
            'registration_end' => ['nullable', 'date', 'after_or_equal:registration_start', 'before_or_equal:ends_at'],
            'poster' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:30720'],
            'juknis' => ['nullable', 'file', 'mimes:pdf', 'max:5120'],
            'assessment_addon' => ['nullable', 'boolean'],
            'judge_addon' => ['nullable', 'boolean'],
            'certificate_addon' => ['nullable', 'boolean'],
            'custom_addons' => ['nullable', 'array'],
            'custom_addons.*' => ['string', 'max:60'],
            'subs' => ['nullable', 'array', 'max:50'],
            'agree_terms' => ['accepted'],
        ];
        if ($package->payment_type === 'revenue_share') {
            $rules['agree_revenue'] = ['accepted'];
        }
        if ($series) {
            $rules += [
                'subs.*.title' => ['required', 'string', 'max:150'],
                'subs.*.description' => ['nullable', 'string', 'max:2000'],
                'subs.*.starts_at' => ['required', 'date'],
                'subs.*.ends_at' => ['required', 'date', 'after_or_equal:subs.*.starts_at'],
                'subs.*.poster' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:30720'],
                'subs.*.juknis' => ['nullable', 'file', 'mimes:pdf', 'max:5120'],
                'registration_method' => ['required', Rule::in(['transfer_manual', 'ticket'])],
                'bank_name' => ['required_if:registration_method,transfer_manual', 'nullable', 'string', 'max:60'],
                'bank_account_number' => ['required_if:registration_method,transfer_manual', 'nullable', 'string', 'max:40', 'regex:/^[0-9 \-]+$/'],
                'bank_account_name' => ['required_if:registration_method,transfer_manual', 'nullable', 'string', 'max:100'],
            ] + $this->detailRules('subs.*.', $maxCats);
        } else {
            $rules += $this->detailRules('', $maxCats);
        }

        $names = [
            'title' => 'Nama event', 'category' => 'Kategori event', 'location' => 'Lokasi',
            'starts_at' => 'Tanggal mulai', 'ends_at' => 'Tanggal selesai', 'description' => 'Deskripsi',
            'poster' => 'Poster', 'juknis' => 'Juknis',
            'participant_categories' => 'Kategori peserta',
            'participant_categories.*.name' => 'Nama kategori peserta',
            'participant_categories.*.quota' => 'Kuota kategori',
            'participant_categories.*.competition_name' => 'Nama kategori',
            'participant_categories.*.min_age' => 'Usia minimal',
            'participant_categories.*.max_age' => 'Usia maksimal',
            'participant_categories.*.requirements' => 'Syarat tambahan',
            'participant_categories.*.prizes.*.rank' => 'Juara',
            'participant_categories.*.prizes.*.prize' => 'Hadiah',
            'registration_method' => 'Metode pendaftaran', 'registration_fee' => 'Biaya pendaftaran', 'ticket_types' => 'Jenis tiket', 'ticket_types.*.name' => 'Nama tiket', 'ticket_types.*.price' => 'Harga tiket', 'ticket_types.*.quota' => 'Kuota tiket', 'ticket_types.*.valid_from' => 'Mulai penjualan', 'ticket_types.*.valid_until' => 'Akhir penjualan', 'ticket_types.*.valid_days' => 'Masa berlaku tiket', 'ticket_types.*.max_per_order' => 'Maksimal tiket per pesanan', 'competition_type' => 'Jenis perlombaan', 'team_size' => 'Jumlah peserta per tim', 'team_per_row' => 'Peserta per baris', 'team_leaders' => 'Kotak ketua', 'bank_name' => 'Nama bank', 'bank_account_number' => 'Nomor rekening', 'bank_account_name' => 'Nama pemilik rekening', 'contact_name' => 'Nama penanggung jawab',
            'contact_phone' => 'Nomor kontak', 'contact_email' => 'Email', 'contact_position' => 'Jabatan',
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
            'max.file' => 'Ukuran :attribute maksimal 4 MB.',
            'starts_at.after_or_equal' => 'Tanggal mulai tidak boleh di masa lalu.',
            'ends_at.after_or_equal' => 'Tanggal selesai tidak boleh sebelum tanggal mulai.',
            'subs.*.ends_at.after_or_equal' => 'Tanggal selesai tidak boleh sebelum tanggal mulai.',
            'agree_terms.accepted' => 'Anda harus menyetujui syarat & ketentuan sebelum mengajukan event.',
            'agree_revenue.accepted' => 'Anda harus menyetujui skema bagi hasil sebelum mengajukan event.',
        ];

        if ($package->payment_type === 'revenue_share') {
            $in = $request->all();
            $in['registration_method'] = 'ticket';
            foreach (array_keys((array) ($in['subs'] ?? [])) as $k) {
                $in['subs'][$k]['registration_method'] = 'ticket';
            }
            $request->merge($in);
        }

        // Rangkaian: satu metode pendaftaran dari event utama, dipaksakan ke semua sub-event.
        if ($series) {
            $in = $request->all();
            if (in_array($in['registration_method'] ?? null, ['transfer_manual', 'ticket'], true)) {
                foreach (array_keys((array) ($in['subs'] ?? [])) as $k) {
                    $in['subs'][$k]['registration_method'] = $in['registration_method'];
                    $in['subs'][$k]['bank_name'] = $in['bank_name'] ?? null;
                    $in['subs'][$k]['bank_account_number'] = $in['bank_account_number'] ?? null;
                    $in['subs'][$k]['bank_account_name'] = $in['bank_account_name'] ?? null;
                }
                $request->merge($in);
            }
        }

        $data = $request->validate($rules, $messages, $attributes);

        $subs = array_values($data['subs'] ?? []);
        $n = count($subs);
        $fail = fn (string $key, string $msg) => throw \Illuminate\Validation\ValidationException::withMessages([$key => $msg]);

        if ($n > 0 && $package->extra_sub_event_price === null && ! ($isSeriesPkg && $n <= (int) $package->included_sub_events)) {
            $fail('subs', 'Paket ini tidak menyediakan event tambahan.');
        }
        if ($isSeriesPkg && $n < 1) {
            $fail('subs', 'Paket series membutuhkan minimal 1 event.');
        }
        if (! $isSeriesPkg && $n === 1) {
            $fail('subs', 'Rangkaian event minimal terdiri dari 2 event.');
        }

        $canTicket = in_array('tiket_multi', $package->features ?? [], true);
        $canTeam = in_array('manajemen_tim', $package->features ?? [], true);
        $checkPkg = function (array $d, string $pre) use ($canTicket, $canTeam, $fail, $package) {
            if (($d['competition_type'] ?? null) === 'team' && ($d['registration_method'] ?? null) === 'ticket') {
                $fail($pre.'registration_method', $package->payment_type === 'revenue_share' ? 'Paket bagi hasil hanya mendukung pendaftaran lewat tiket, jadi perlombaan tim tidak tersedia di paket ini.' : 'Perlombaan tim harus memakai pendaftaran Transfer Manual, tidak bisa lewat tiket.');
            }
            if (($d['registration_method'] ?? null) === 'ticket' && ! $canTicket) {
                $fail($pre.'registration_method', 'Paket ini tidak menyediakan pendaftaran lewat tiket.');
            }
            if (in_array($d['category'] ?? '', ['perlombaan', 'olahraga'], true)
                && ($d['competition_type'] ?? null) === 'team' && ! $canTeam) {
                $fail($pre.'competition_type', 'Paket ini tidak menyediakan perlombaan tim.');
            }
        };
        if (! $series) {
            $checkPkg($data, '');
        }
        if ($series && ($data['registration_method'] ?? null) === 'ticket' && ! $canTicket) {
            $fail('registration_method', 'Paket ini tidak menyediakan pendaftaran lewat tiket.');
        }
        foreach ($subs as $i => $sub) {
            $checkPkg($sub, "subs.$i.");
        }

        $comp = ['perlombaan', 'olahraga'];
        $checkComp = function (array $d, string $pre) use ($comp, $fail) {
            if (in_array($d['category'] ?? '', $comp, true) && ($d['competition_type'] ?? null) === 'team'
                && (int) ($d['team_leaders'] ?? 0) >= (int) ($d['team_size'] ?? 0)) {
                $fail($pre.'team_leaders', 'Jumlah kotak ketua harus lebih kecil dari jumlah peserta per tim.');
            }
            if (! in_array($d['category'] ?? '', $comp, true)) {
                return;
            }
            if (empty($d['competition_type'])) {
                $fail($pre.'competition_type', 'Pilih perlombaan perorangan atau tim.');
            }
            if (($d['competition_type'] ?? null) === 'team' && (int) ($d['team_size'] ?? 0) < 2) {
                $fail($pre.'team_size', 'Jumlah anggota per tim minimal 2.');
            }
        };
        if (! $series) {
            $checkComp($data, '');
        }
        foreach ($subs as $i => $sub) {
            $checkComp($sub, "subs.$i.");
        }

        $hasDupes = function (array $cats) {
            $lower = array_map(fn ($c) => mb_strtolower(trim($c['name'])), $cats);
            return count($lower) !== count(array_unique($lower));
        };
        if (! $series && $hasDupes($data['participant_categories'])) {
            $fail('participant_categories', 'Ada kategori peserta yang sama.');
        }
        foreach ($subs as $i => $sub) {
            if ($hasDupes($sub['participant_categories'])) {
                $fail("subs.$i.participant_categories", 'Ada kategori peserta yang sama.');
            }
            if ($sub['starts_at'] < $data['starts_at']) {
                $fail("subs.$i.starts_at", 'Tanggal tidak boleh sebelum event utama dimulai.');
            }
            if ($sub['ends_at'] > $data['ends_at']) {
                $fail("subs.$i.ends_at", 'Tanggal tidak boleh melewati event utama selesai.');
            }
        }

        // Event utama hanya pembungkus. Starter: 1 event sudah termasuk. Series: sebanyak included_sub_events.
        $free = (int) $package->included_sub_events + ($isSeriesPkg ? 0 : 1);
        $subCost = $n > 0 ? max(0, $n - $free) * (int) $package->extra_sub_event_price : 0;

        $addon = ! empty($data['assessment_addon'])
            && $package->assessment_addon_price !== null
            && ! in_array('penilaian_juri', $package->features ?? [], true);
        $judge = ! empty($data['judge_addon'])
            && $package->judge_addon_price !== null
            && ! in_array('penilaian_juri', $package->features ?? [], true);
        $cert = ! empty($data['certificate_addon'])
            && $package->certificate_addon_price !== null
            && ! in_array('sertifikat', $package->features ?? [], true);
        $customChosen = collect((array) ($package->custom_addons ?? []))
            ->filter(fn ($a) => in_array($a['key'] ?? null, (array) ($data['custom_addons'] ?? []), true))
            ->values()
            ->all();
        $customCost = 0;
        foreach ($customChosen as $a) {
            $customCost += (int) $a['price'] * (($a['unit'] ?? 'once') === 'per_event' ? max(1, $n) : 1);
        }
        $upfront = ($package->payment_type === 'upfront' ? (int) $package->price : 0)
            + $subCost
            + ($addon ? (int) $package->assessment_addon_price : 0)
            + ($judge ? (int) $package->judge_addon_price : 0)
            + ($cert ? (int) $package->certificate_addon_price : 0)
            + $customCost;

        $activeMethods = array_values(array_filter([
            \App\Models\Setting::midtransOn() ? 'midtrans' : null,
            \App\Models\Setting::manualOn() ? 'transfer_manual' : null,
        ]));
        $payMethod = null;
        if ($upfront > 0) {
            $payMethod = $request->validate([
                'payment_method' => ['required', Rule::in($activeMethods)],
            ], [
                'payment_method.required' => 'Pilih metode pembayaran.',
                'payment_method.in' => 'Metode pembayaran ini sedang tidak tersedia.',
            ])['payment_method'];
        }

        $payProof = null;
        if ($payMethod === 'transfer_manual') {
            $request->validate([
                'payment_proof' => ['required', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:30720'],
            ], [
                'payment_proof.required' => 'Unggah bukti pembayaran.',
                'payment_proof.mimes' => 'Bukti pembayaran harus JPG, PNG, WebP, atau PDF.',
                'payment_proof.max' => 'Ukuran file terlalu besar (maksimal 30 MB).',
            ]);
            $payProof = \App\Support\ImageUploader::store($request->file('payment_proof'), 'payment-proofs', 'payment_proof', 1600, 'local');
        }
        $posterPath = $request->hasFile('poster') ? \App\Support\ImageUploader::store($request->file('poster'), 'posters', 'poster', 1000) : null;
        $juknisPath = $request->hasFile('juknis') ? $request->file('juknis')->store('juknis', 'public') : null;
        $subJuknis = [];
        $subPosters = [];
        foreach ($subs as $i => $sub) {
            $subPosters[$i] = $request->hasFile("subs.$i.poster") ? \App\Support\ImageUploader::store($request->file("subs.$i.poster"), 'posters', "subs.$i.poster", 1000) : null;
            $subJuknis[$i] = $request->hasFile("subs.$i.juknis") ? $request->file("subs.$i.juknis")->store('juknis', 'public') : null;
        }

        $detail = fn (array $d) => [
            'category' => $d['category'],
            'location' => $d['location'],
            'participant_quota' => (int) collect($d['participant_categories'])->sum(fn ($c) => (int) $c['quota']),
            'competition_type' => in_array($d['category'], ['perlombaan', 'olahraga'], true) ? ($d['competition_type'] ?? null) : null,
            'team_size' => (in_array($d['category'], ['perlombaan', 'olahraga'], true) && ($d['competition_type'] ?? null) === 'team') ? (int) $d['team_size'] : null,
            'team_per_row' => (in_array($d['category'], ['perlombaan', 'olahraga'], true) && ($d['competition_type'] ?? null) === 'team') ? max(1, (int) ($d['team_per_row'] ?? 1)) : null,
            'team_leaders' => (in_array($d['category'], ['perlombaan', 'olahraga'], true) && ($d['competition_type'] ?? null) === 'team') ? (int) ($d['team_leaders'] ?? 0) : null,
            'team_slots' => (in_array($d['category'], ['perlombaan', 'olahraga'], true) && ($d['competition_type'] ?? null) === 'team')
                ? json_encode(collect(range(1, (int) $d['team_size']))->map(fn ($n) => trim((string) ($d['team_slots'][$n - 1] ?? '')) ?: 'Peserta '.$n)->all(), JSON_UNESCAPED_UNICODE)
                : null,
            'registration_method' => $d['registration_method'],
            'registration_fee' => (int) ($d['registration_fee'] ?? 0),
            'terms_accepted_at' => now(),
            'revenue_share_accepted_at' => request()->boolean('agree_revenue') ? now() : null,
            'bank_name' => $d['registration_method'] === 'transfer_manual' ? ($d['bank_name'] ?? null) : null,
            'bank_account_number' => $d['registration_method'] === 'transfer_manual' ? ($d['bank_account_number'] ?? null) : null,
            'bank_account_name' => $d['registration_method'] === 'transfer_manual' ? ($d['bank_account_name'] ?? null) : null,
            'contact_name' => $d['contact_name'],
            'contact_phone' => $d['contact_phone'],
            'contact_email' => $d['contact_email'] ?? null,
            'contact_position' => $d['contact_position'] ?? null,
        ];
        $saveCategories = function (int $eventId, array $cats, bool $comp = false) {
            $now = now();
            \Illuminate\Support\Facades\DB::table('event_participant_categories')->insert(
                array_map(function ($c) use ($eventId, $now, $comp) {
                    $prizes = array_values(array_filter(array_map(fn ($p) => [
                        'rank' => trim((string) ($p['rank'] ?? '')),
                        'prize' => trim((string) ($p['prize'] ?? '')),
                    ], $c['prizes'] ?? []), fn ($p) => $p['rank'] !== ''));

                    return [
                        'event_id' => $eventId, 'name' => trim($c['name']), 'quota' => (int) $c['quota'],
                        'competition_name' => $comp ? (trim((string) ($c['competition_name'] ?? '')) ?: null) : null,
                        'min_age' => $comp && ($c['min_age'] ?? '') !== '' && isset($c['min_age']) ? (int) $c['min_age'] : null,
                        'max_age' => $comp && ($c['max_age'] ?? '') !== '' && isset($c['max_age']) ? (int) $c['max_age'] : null,
                        'requirements' => $comp ? (trim((string) ($c['requirements'] ?? '')) ?: null) : null,
                        'prizes' => $comp && $prizes ? json_encode($prizes) : null,
                        'created_at' => $now, 'updated_at' => $now,
                    ];
                }, array_values($cats))
            );
        };

        $saveTickets = function (int $eventId, array $d, bool $isMain = false) {
            $endDay = substr((string) ($d['ends_at'] ?? ''), 0, 10);
            $regFrom = substr((string) ($d['registration_start'] ?? now()->toDateString()), 0, 10);
            $regTo = isset($d['starts_at'])
                ? substr((string) ($d['registration_end'] ?? \Illuminate\Support\Carbon::parse($d['starts_at'])->subDay()->max(now()->startOfDay())->toDateString()), 0, 10)
                : '';
            $win = function (array $t) use ($isMain, $endDay, $regFrom, $regTo): array {
                $from = substr((string) $t['valid_from'], 0, 10);
                $until = substr((string) $t['valid_until'], 0, 10);
                if ($endDay !== '' && $until > $endDay) {
                    $until = $endDay;
                }
                if ($from > $until) {
                    $from = $until;
                }

                return [$from, $until, ($isMain && ($from !== $regFrom || $until !== $regTo)) ? 1 : 0];
            };
            if (($d['registration_method'] ?? null) !== 'ticket') {
                return;
            }
            $now = now();
            \Illuminate\Support\Facades\DB::table('ticket_types')->insert(
                array_map(fn ($t) => [
                    'event_id' => $eventId,
                    'name' => trim($t['name']),
                    'price' => (int) $t['price'],
                    'quota' => (int) $t['quota'],
                    'valid_from' => $win($t)[0],
                    'valid_until' => $win($t)[1],
                    'custom_sale' => $win($t)[2],
                    'audience' => (($t['audience'] ?? 'peserta') === 'umum') ? 'umum' : 'peserta',
                    'valid_dates' => (($t['audience'] ?? 'peserta') === 'umum' && ! empty($t['valid_date'])
                        && substr((string) $t['valid_date'], 0, 10) >= substr((string) $d['starts_at'], 0, 10)
                        && substr((string) $t['valid_date'], 0, 10) <= substr((string) $d['ends_at'], 0, 10))
                        ? json_encode([substr((string) $t['valid_date'], 0, 10)])
                        : null,
                    'max_per_order' => (($t['audience'] ?? 'peserta') === 'umum') ? max(1, min(10, (int) ($t['max_per_order'] ?? 10))) : 1,
                    'participant_category_id' => ! empty($t['category'])
                        ? (\Illuminate\Support\Facades\DB::table('event_participant_categories')->where('event_id', $eventId)->where('name', trim((string) $t['category']))->value('id') ?: null)
                        : null,
                    'valid_days' => (($t['audience'] ?? 'peserta') === 'umum' && ! empty($t['valid_date']) && substr((string) $t['valid_date'], 0, 10) >= substr((string) $d['starts_at'], 0, 10) && substr((string) $t['valid_date'], 0, 10) <= substr((string) $d['ends_at'], 0, 10)) ? 1 : (((int) ($t['valid_days'] ?? 0) >= 1) ? min(365, (int) $t['valid_days']) : max(1, (int) abs(\Carbon\Carbon::parse($d['starts_at'])->diffInDays(\Carbon\Carbon::parse($d['ends_at']))) + 1)),
                    'created_at' => $now, 'updated_at' => $now,
                ], array_values($d['ticket_types'] ?? []))
            );
            \Illuminate\Support\Facades\DB::table('events')->where('id', $eventId)->update(['ticket_sales_open' => true]);
        };

        $mainEvent = \Illuminate\Support\Facades\DB::transaction(function () use ($institution, $package, $data, $subs, $subPosters, $subJuknis, $n, $series, $addon, $judge, $cert, $customChosen, $upfront, $payMethod, $payProof, $posterPath, $juknisPath, $detail, $saveCategories, $saveTickets) {
            $main = Event::create([
                'institution_id' => $institution->id,
                'package_id' => $package->id,
                'title' => $data['title'],
                'slug' => $this->uniqueSlug($data['title']),
                'description' => $data['description'] ?? null,
                'starts_at' => $data['starts_at'],
                'ends_at' => $data['ends_at'],
                'registration_start' => $data['registration_start'] ?? now()->toDateString(),
                'registration_end' => $data['registration_end'] ?? \Illuminate\Support\Carbon::parse($data['starts_at'])->subDay()->max(now()->startOfDay())->toDateString(),
                'poster_path' => $posterPath,
                'juknis_path' => $juknisPath,
                'status' => Event::PENDING,
                'payment_status' => $payMethod === 'transfer_manual' ? 'menunggu_verifikasi' : ($payMethod === 'midtrans' ? 'menunggu_pembayaran' : null),
                'package_snapshot' => $package->snapshot() + [
                    'options' => ['sub_events' => $n, 'total_events' => max(1, $n), 'assessment_addon' => $addon, 'judge_addon' => $judge, 'certificate_addon' => $cert, 'custom_addons' => $customChosen],
                    'estimated_upfront' => $upfront,
                    'payment_method' => $payMethod,
                    'payment_proof' => $payProof,
                ],
            ] + ($series ? [
                'registration_method' => $data['registration_method'],
                'bank_name' => $data['registration_method'] === 'transfer_manual' ? ($data['bank_name'] ?? null) : null,
                'bank_account_number' => $data['registration_method'] === 'transfer_manual' ? ($data['bank_account_number'] ?? null) : null,
                'bank_account_name' => $data['registration_method'] === 'transfer_manual' ? ($data['bank_account_name'] ?? null) : null,
            ] : $detail($data)));

            if (! $series) {
                $saveCategories($main->id, $data['participant_categories'], in_array($data['category'] ?? '', ['perlombaan', 'olahraga'], true));
                $saveTickets($main->id, $data, true);
                \App\Support\TicketCategories::split($main->id);
            }

            foreach ($subs as $i => $sub) {
                $child = Event::create([
                    'institution_id' => $institution->id,
                    'package_id' => $package->id,
                    'parent_id' => $main->id,
                    'sub_order' => $i + 1,
                    'title' => $sub['title'],
                    'slug' => $this->uniqueSlug($sub['title']),
                    'description' => $sub['description'] ?? null,
                    'starts_at' => $sub['starts_at'],
                    'ends_at' => $sub['ends_at'],
                    'poster_path' => $subPosters[$i],
                    'juknis_path' => $subJuknis[$i],
                    'status' => Event::PENDING,
                    'package_snapshot' => $package->snapshot(),
                ] + $detail($sub));
                $saveCategories($child->id, $sub['participant_categories'], in_array($sub['category'] ?? '', ['perlombaan', 'olahraga'], true));
                $saveTickets($child->id, $sub);
                \App\Support\TicketCategories::split($child->id);
            }

            return $main;
        });

        if ($payMethod === 'midtrans') {
            // Admin diberi tahu setelah pembayaran lunas (lihat MidtransController::eventSync).
            return redirect()->route('panel.dashboard')->with([
                'success' => 'Event dibuat. Selesaikan pembayaran agar masuk antrean review.',
                'pay_online' => true,
                'order_code' => (string) $mainEvent->id,
            ]);
        }

        \App\Support\AdminNotifier::send(
            $payMethod === 'transfer_manual' ? 'Event baru menunggu verifikasi pembayaran' : 'Event baru menunggu review',
            "{$institution->name} mengajukan event \"{$data['title']}\".",
            $payMethod === 'transfer_manual' ? '/admin/verifikasi-paket' : '/admin/review'
        );

        return redirect()->route('panel.dashboard')->with('success', $payMethod === 'transfer_manual' ? 'Event berhasil dibuat dan menunggu verifikasi pembayaran oleh admin.' : 'Event berhasil dibuat dan menunggu review admin sebelum tayang.');
    }

    public function detailRules(string $p, int $maxCats): array
    {
        return [
            "{$p}category" => ['required', Rule::in(array_keys(self::CATEGORIES))],
            "{$p}location" => ['required', 'string', 'max:150'],
            "{$p}participant_categories" => ['required', 'array', 'min:1', 'max:'.$maxCats],
            "{$p}participant_categories.*.name" => ['required', 'string', 'max:60'],
            "{$p}participant_categories.*.quota" => ['required', 'integer', 'min:1', 'max:1000000'],
            "{$p}participant_categories.*.competition_name" => ["required_if:{$p}category,perlombaan,olahraga", 'nullable', 'string', 'max:120'],
            "{$p}participant_categories.*.min_age" => ['nullable', 'integer', 'min:0', 'max:120'],
            "{$p}participant_categories.*.max_age" => ['nullable', 'integer', 'min:0', 'max:120', function ($attr, $value, $fail) {
                $min = data_get(request()->all(), str_replace('max_age', 'min_age', $attr));
                if ($min !== null && $min !== '' && (int) $value < (int) $min) {
                    $fail('Usia maksimal tidak boleh lebih kecil dari usia minimal.');
                }
            }],
            "{$p}participant_categories.*.requirements" => ['nullable', 'string', 'max:1000'],
            "{$p}participant_categories.*.prizes" => ['nullable', 'array', 'max:10'],
            "{$p}participant_categories.*.prizes.*.rank" => ['nullable', 'string', 'max:40'],
            "{$p}participant_categories.*.prizes.*.prize" => ['nullable', 'string', 'max:150'],
            "{$p}registration_method" => ['required', Rule::in(['transfer_manual', 'ticket'])],
            "{$p}registration_fee" => ['nullable', 'integer', 'min:0', 'max:100000000'],
            "{$p}ticket_types" => ["required_if:{$p}registration_method,ticket", 'nullable', 'array', 'min:1', 'max:10'],
            "{$p}ticket_types.*.name" => ["required_if:{$p}registration_method,ticket", 'nullable', 'string', 'max:60'],
            "{$p}ticket_types.*.price" => ["required_if:{$p}registration_method,ticket", 'nullable', 'integer', 'min:0', 'max:100000000'],
            "{$p}ticket_types.*.quota" => ["required_if:{$p}registration_method,ticket", 'nullable', 'integer', 'min:1', 'max:1000000'],
            "{$p}ticket_types.*.valid_from" => ["required_if:{$p}registration_method,ticket", 'nullable', 'date'],
            "{$p}ticket_types.*.valid_until" => ["required_if:{$p}registration_method,ticket", 'nullable', 'date', "after_or_equal:{$p}ticket_types.*.valid_from"],
            "{$p}ticket_types.*.max_per_order" => ['nullable', 'integer', 'min:1', 'max:10'],
            "{$p}ticket_types.*.category" => ['nullable', 'string', 'max:60'],
            "{$p}ticket_types.*.audience" => ['nullable', 'in:peserta,umum'],
            "{$p}ticket_types.*.valid_date" => ['nullable', 'date_format:Y-m-d'],
            "{$p}ticket_types.*.valid_days" => ['nullable', 'integer', 'min:1', 'max:365'],
            "{$p}competition_type" => ['nullable', Rule::in(['individual', 'team'])],
            "{$p}team_size" => ['nullable', 'integer', 'min:2', 'max:100'],
            "{$p}team_slots" => ['nullable', 'array', 'max:100'],
            "{$p}team_slots.*" => ['nullable', 'string', 'max:40'],
            "{$p}team_per_row" => ['nullable', 'integer', 'min:1', 'max:100'],
            "{$p}team_leaders" => ['nullable', 'integer', 'min:0', 'max:100'],
            "{$p}bank_name" => ["required_if:{$p}registration_method,transfer_manual", 'nullable', 'string', 'max:60'],
            "{$p}bank_account_number" => ["required_if:{$p}registration_method,transfer_manual", 'nullable', 'string', 'max:40', 'regex:/^[0-9 \-]+$/'],
            "{$p}bank_account_name" => ["required_if:{$p}registration_method,transfer_manual", 'nullable', 'string', 'max:100'],
            "{$p}contact_name" => ['required', 'string', 'max:100'],
            "{$p}contact_phone" => ['required', 'string', 'max:30'],
            "{$p}contact_email" => ['nullable', 'email', 'max:120'],
            "{$p}contact_position" => ['nullable', 'string', 'max:80'],
        ];
    }

    private function uniqueSlug(string $title): string
    {
        $base = Str::slug($title) ?: 'event';
        $slug = $base;
        $i = 2;

        while (Event::where('slug', $slug)->exists()) {
            $slug = $base.'-'.$i++;
        }

        return $slug;
    }
}
