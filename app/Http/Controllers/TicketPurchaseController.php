<?php

namespace App\Http\Controllers;

use App\Models\Event;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class TicketPurchaseController extends Controller
{
    private const HOLD_MINUTES = 60;

    private function guard(Event $event): void
    {
        abort_if($event->ticketSalesState() !== 'buka', 403, 'Penjualan tiket sudah ditutup atau belum dibuka.');
        abort_unless(
            $event->status === Event::PUBLISHED
            && in_array($event->registration_method, ['ticket', 'transfer_manual'], true)
            && $event->ticket_sales_open,
            404
        );
    }

    /** Metode pembayaran tiket yang benar-benar tersedia saat ini. */
    private function methods(): array
    {
        $m = [];
        if (\App\Models\Setting::manualOn() && \App\Models\Setting::bank()['bank_account_number'] !== '') {
            $m[] = 'transfer_manual';
        }

        if (\App\Models\Setting::midtransOn() && (string) config('midtrans.server_key') !== '') {
            $m[] = 'midtrans';
        }

        return $m;
    }

    /** Pendaftaran peserta lewat tiket: 1 pesanan = 1 tiket (tidak bisa membelikan orang lain). */
    private function maxPerOrder(Event $event, $type): int
    {
        $peserta = $event->registration_method === 'ticket' && ($type->audience ?? 'peserta') === 'peserta';

        return $peserta ? 1 : (int) $type->max_per_order;
    }

    private function sold(int $typeId): int
    {
        return (int) DB::table('ticket_orders')->where('ticket_type_id', $typeId)
            ->where('status', '!=', 'batal')
            ->where(fn ($q) => $q->where('status', '!=', 'menunggu')->orWhere('expires_at', '>', now()))
            ->sum('quantity');
    }

    private function id($date, string $fmt = 'l, j F Y'): string
    {
        return $date->copy()->locale('id')->translatedFormat($fmt);
    }

    /** URL lama: arahkan ke halaman Semua Tiket dengan modal terbuka. */
    public function show(Event $event): RedirectResponse
    {
        $this->guard($event);

        return redirect('/tickets?beli='.$event->id);
    }

    public function data(Event $event): JsonResponse
    {
        $this->guard($event);

        $types = $event->ticketTypes()
            ->get()
            ->filter(fn ($t) => $event->ticketTypeState($t) === 'buka')
            ->filter(fn ($t) => ! ($event->registration_method === 'ticket' && $event->participantRegistrationLocked() && (($t->audience ?? 'peserta') === 'peserta' || str_starts_with((string) $t->name, 'Pendaftaran'))))
            ->filter(fn ($t) => ! ($event->competition_type === 'team' && (($t->audience ?? 'peserta') === 'peserta' || str_starts_with((string) $t->name, 'Pendaftaran'))))
            ->map(fn ($t) => [
                'id' => $t->id,
                'name' => $t->name.((($vdn = json_decode((string) ($t->valid_dates ?? ''), true)) && count($vdn) === 1) ? ' · '.$this->id(\Carbon\Carbon::parse($vdn[0])) : ''),
                'price' => (int) $t->price,
                'remaining' => max(0, $t->quota - $this->sold($t->id)),
                'valid_from' => $this->id($event->starts_at),
                'valid_until' => $this->id((($vdx = json_decode((string) ($t->valid_dates ?? ''), true)) && count($vdx) === 1) ? \Carbon\Carbon::parse($vdx[0]) : $event->starts_at->copy()->addDays(max(1, (int) $t->valid_days) - 1)),
                'visit_dates' => collect(json_decode((string) ($t->valid_dates ?? ''), true) ?: [])->map(fn ($d) => ['value' => (string) $d, 'label' => $this->id(\Carbon\Carbon::parse($d))])->values()->all(),
                'require_holder_details' => (bool) $t->require_holder_details,
                'support_enabled' => (bool) $t->support_enabled,
                'support_options' => json_decode((string) $t->support_options, true) ?: [],
                'max_per_order' => $this->maxPerOrder($event, $t),
                'is_peserta' => ($t->audience ?? 'peserta') === 'peserta' || str_starts_with((string) $t->name, 'Pendaftaran'),
            ])->values();

        return response()->json([
            'event' => [
                'id' => $event->id,
                'title' => $event->title,
                'location' => $event->location,
                'date' => $this->id($event->starts_at),
            ],
            'ticket_types' => $types,
            'fee_percent' => \App\Models\Setting::serviceFeePercent(),
            'payment' => ['methods' => $this->methods(), 'bank' => \App\Models\Setting::bank()],
        ]);
    }

    public function store(Request $request, Event $event): RedirectResponse
    {
        $this->guard($event);

        $tt = DB::table('ticket_types')->where('event_id', $event->id)->where('id', (int) $request->input('ticket_type_id'))->first(['price', 'require_holder_details', 'support_enabled', 'support_options', 'audience', 'name']);
        $free = $tt !== null && (int) $tt->price === 0;
        $req = $tt !== null && (bool) $tt->require_holder_details;
        $sup = $tt !== null && (bool) $tt->support_enabled;
        $supOpts = $sup ? (json_decode((string) $tt->support_options, true) ?: []) : [];

        // Tiket pendaftaran peserta: wajib login, email pembeli selalu diambil dari akun (kunci anti-ganda).
        $isPeserta = $tt !== null && (($tt->audience ?? 'peserta') === 'peserta' || str_starts_with((string) $tt->name, 'Pendaftaran'));
        if ($isPeserta && $event->competition_type === 'team') {
            throw ValidationException::withMessages(['ticket_type_id' => 'Pendaftaran lomba tim memakai formulir dan transfer manual, bukan tiket.']);
        }
        if ($isPeserta && $event->registration_method === 'ticket' && $event->participantRegistrationLocked()) {
            throw ValidationException::withMessages(['ticket_type_id' => 'Pendaftaran peserta ditutup karena penilaian sudah dimulai.']);
        }
        if ($isPeserta) {
            if (! $request->user()) {
                return redirect('/login');
            }
            $request->merge(['buyer_email' => mb_strtolower(trim($request->user()->email))]);
        }

        $data = $request->validate([
            'ticket_type_id' => ['required', 'integer'],
            'support_choice' => $sup ? ['required', 'string', \Illuminate\Validation\Rule::in($supOpts)] : ['nullable'],
            'holder_emails' => [$req ? 'required' : 'nullable', 'array', 'max:10'],
            'holder_emails.*' => [$req ? 'required' : 'nullable', 'email', 'max:120'],
            'holder_phones' => [$req ? 'required' : 'nullable', 'array', 'max:10'],
            'holder_phones.*' => [$req ? 'required' : 'nullable', 'string', 'max:30'],
            'quantity' => ['required', 'integer', 'min:1', 'max:10'],
            'visit_date' => ['nullable', 'date_format:Y-m-d'],
            'buyer_name' => ['required', 'string', 'max:100'],
            'buyer_email' => ['required', 'email', 'max:120'],
            'buyer_phone' => ['required', 'string', 'max:30'],
            'holders' => ['required', 'array', 'min:1', 'max:10'],
            'holders.*' => ['required', 'string', 'max:100'],
            'payment_method' => $free ? ['nullable'] : ['required', \Illuminate\Validation\Rule::in($this->methods())],
            'payment_proof' => ($free || $request->input('payment_method') === 'midtrans') ? ['nullable'] : ['required', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
        ], [
            'required' => ':attribute wajib diisi.',
            'email' => 'Format email tidak valid.',
            'payment_method.in' => 'Metode pembayaran tidak tersedia.',
            'payment_proof.mimes' => 'Bukti transfer harus JPG, PNG, WebP, atau PDF.',
            'payment_proof.max' => 'Ukuran bukti transfer maksimal 5 MB.',
        ], [
            'buyer_name' => 'Nama', 'buyer_email' => 'Email', 'buyer_phone' => 'No. telepon',
            'holders.*' => 'Nama pemegang tiket', 'ticket_type_id' => 'Jenis tiket',
            'payment_proof' => 'Bukti transfer', 'payment_method' => 'Metode pembayaran',
            'support_choice' => 'Pilihan dukungan', 'holder_emails.*' => 'Email pemegang tiket', 'holder_phones.*' => 'Telepon pemegang tiket',
        ]);

        $fail = fn (string $k, string $m) => throw ValidationException::withMessages([$k => $m]);

        [$code, $orderId] = DB::transaction(function () use ($event, $data, $fail, $request, $free, $req, $sup) {
            $type = $event->ticketTypes()->lockForUpdate()->find($data['ticket_type_id']);
            if (! $type || $event->ticketTypeState($type) !== 'buka') {
                $fail('ticket_type_id', 'Jenis tiket tidak tersedia.');
            }
            $max = $this->maxPerOrder($event, $type);
            // Tiket pengunjung dengan hari terpilih: pembeli wajib memilih tanggal kunjungan yang diizinkan.
            $visit = null;
            $vd = json_decode((string) ($type->valid_dates ?? ''), true) ?: [];
            if (($type->audience ?? 'peserta') === 'umum' && $vd) {
                $visit = (string) $vd[0];
                if ($visit < now(config('app.agenda_timezone', 'Asia/Jakarta'))->toDateString()) {
                    $fail('visit_date', 'Tiket untuk tanggal ini sudah lewat.');
                }
            }
            if ($data['quantity'] > $max) {
                $fail('quantity', $max === 1 ? 'Pendaftaran peserta hanya untuk satu orang per pesanan.' : "Maksimal {$max} tiket per pesanan.");
            }
            if (count($data['holders']) !== (int) $data['quantity']) {
                $fail('holders', 'Jumlah pemegang tiket harus sama dengan jumlah tiket.');
            }
            if ($req && (count($data['holder_emails'] ?? []) !== (int) $data['quantity'] || count($data['holder_phones'] ?? []) !== (int) $data['quantity'])) {
                $fail('holders', 'Lengkapi email dan telepon setiap pemegang tiket.');
            }
            if ($data['quantity'] > $type->quota - $this->sold($type->id)) {
                $fail('quantity', 'Sisa tiket tidak cukup.');
            }

            if (($type->audience ?? 'peserta') !== 'umum') {
                foreach (array_merge([(string) $data['buyer_email']], array_map('strval', (array) ($data['holder_emails'] ?? []))) as $em) {
                    if (trim($em) !== '') {
                        \App\Support\ParticipantRules::assertEmailNotJudge((int) $event->id, $em, 'holders');
                    }
                }
            }
            if ($dup = \App\Support\RegistrationCode::duplicateTicketHolder((int) $event->id, (string) $data['buyer_email'], $data['holders'], $type->audience ?? null)) {
                $fail('holders', 'Peserta '.$dup.' sudah terdaftar di kegiatan ini. Satu peserta hanya boleh punya satu tiket per kegiatan.');
            }

            $online = ! $free && $data['payment_method'] === 'midtrans';
            $proof = ($free || $online) ? null : \App\Support\ImageUploader::store($data['payment_proof'], 'payment-proofs/tiket', 'payment_proof', 1600, 'local');

            $subtotal = (int) $type->price * (int) $data['quantity'];
            $feePercent = $online ? \App\Models\Setting::serviceFeePercent() : 0.0; // biaya layanan hanya untuk pembayaran online (Midtrans)
            $fee = (int) round($subtotal * $feePercent / 100);
            $code = 'TKT-'.strtoupper(Str::random(8));

            $orderId = DB::table('ticket_orders')->insertGetId([
                'event_id' => $event->id,
                'ticket_type_id' => $type->id,
                'code' => $code,
                'user_id' => $request->user()?->id,
                'buyer_name' => trim($data['buyer_name']),
                'buyer_email' => $data['buyer_email'],
                'buyer_phone' => trim($data['buyer_phone']),
                'quantity' => (int) $data['quantity'],
                'subtotal' => $subtotal,
                'fee_percent' => $feePercent,
                'fee' => $fee,
                'total' => $subtotal + $fee,
                'holders' => json_encode(array_values($data['holders']), JSON_UNESCAPED_UNICODE),
                'status' => $free ? 'lunas' : ($online ? 'menunggu' : 'menunggu_verifikasi'),
                'paid_at' => $free ? now() : null,
                'payment_method' => $free ? 'gratis' : $data['payment_method'],
                'payment_proof' => $proof,
                'support_choice' => $sup ? $data['support_choice'] : null,
                'holder_details' => $req ? json_encode(array_map(fn ($e, $p) => ['email' => $e, 'phone' => $p], array_values($data['holder_emails']), array_values($data['holder_phones'])), JSON_UNESCAPED_UNICODE) : null,
                'visit_date' => $visit,
                'expires_at' => $online ? now()->addMinutes(self::HOLD_MINUTES) : null,
                'created_at' => now(), 'updated_at' => now(),
            ]);

            return [$code, $orderId];
        });

        if ($free) {
            try {
                \App\Support\TicketIssuer::issue($orderId);
            } catch (\Throwable $e) {
                report($e);
            }
        } elseif (($data['payment_method'] ?? '') !== 'midtrans') {
            \App\Support\TicketMail::send(
                $data['buyer_email'],
                'Pesanan tiket '.$code.' diterima',
                "Halo {$data['buyer_name']},\n\nPesanan tiket {$code} untuk \"{$event->title}\" sudah kami terima. Bukti transfer Anda sedang diverifikasi admin, dan tiket (QR code) akan dikirim ke email ini setelah disetujui.\n\nSimpan kode pesanan: {$code}"
            );
            \App\Support\AdminNotifier::send(
                'Pesanan tiket menunggu verifikasi',
                "Pesanan {$code} atas nama {$data['buyer_name']} menunggu verifikasi pembayaran.",
                '/admin/pesanan-tiket'
            );
        }

        return redirect('/tickets')->with('order_code', $code)->with('pay_online', ($data['payment_method'] ?? '') === 'midtrans');
    }
}
