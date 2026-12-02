<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;

class Event extends Model
{
    public const PENDING = 'pending';
    public const PUBLISHED = 'published';
    public const REJECTED = 'rejected';

    protected static function booted(): void
    {
        static::saving(function (self $e) {
            if ($e->competition_type === 'team' && $e->registration_method === 'ticket'
                && (! $e->exists || $e->isDirty(['competition_type', 'registration_method']))) {
                throw \Illuminate\Validation\ValidationException::withMessages([
                    'competition_type' => 'Perlombaan tim tidak boleh memakai pendaftaran tiket. Gunakan Transfer Manual.',
                ]);
            }
        });
    }

    protected $fillable = [ 'terms_accepted_at', 'revenue_share_accepted_at', 'team_per_row', 'team_leaders',  'team_slots', 'competition_type', 'team_size',  'bank_name', 'bank_account_number', 'bank_account_name', 'parent_id', 'sub_order', 'participant_quota', 'registration_start', 'registration_end', 'preparation_start', 'preparation_end', 'registration_method', 'registration_fee', 'contact_name', 'contact_phone', 'contact_email', 'contact_position', 
        'institution_id', 'package_id', 'title', 'slug', 'category', 'description', 'location',
        'starts_at', 'ends_at', 'poster_path', 'juknis_path', 'status', 'rejection_reason', 'reviewed_at', 'package_snapshot', 'payment_status',
    ];

    protected function casts(): array
    {
        return [
            'starts_at' => 'date',
            'ends_at' => 'date',
            'reviewed_at' => 'datetime',
            'package_snapshot' => 'array',
        ];
    }

    public function institution(): BelongsTo
    {
        return $this->belongsTo(Institution::class);
    }

    public function package(): BelongsTo
    {
        return $this->belongsTo(Package::class);
    }

    public function posterUrl(): ?string
    {
        return $this->poster_path ? Storage::disk('public')->url($this->poster_path) : null;
    }

    public function juknisUrl(): ?string
    {
        return $this->juknis_path ? Storage::disk('public')->url($this->juknis_path) : null;
    }

    public function hasFeature(string $key): bool
    {
        return in_array($key, $this->effectiveFeatures(), true);
    }

    /** Fitur paket ditambah fitur add-on yang dibeli dan sudah lunas. Dihitung saat dibaca, tidak disimpan, jadi paket tidak berubah. */
    public function effectiveFeatures(): array
    {
        $snap = (array) ($this->package_snapshot ?? []);
        $features = (array) ($snap['features'] ?? []);
        // Sub-event mewarisi add-on yang dibeli di event induk.
        $src = $this->parent_id ? (self::find($this->parent_id) ?? $this) : $this;
        $opt = (array) (((array) ($src->package_snapshot ?? []))['options'] ?? []);
        if ($src->payment_status === 'lunas') {
            foreach (config('addons') as $key => $def) {
                if (! empty($opt[$key])) {
                    $features = array_merge($features, $def['features']);
                }
            }
        }

        return array_values(array_unique($features));
    }

    /** Menu dashboard event, dari snapshot (bukan dari paket yang mungkin sudah berubah). */
    public function menus(): array
    {
        return Package::menusFor($this->effectiveFeatures());
    }

    public function parent(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(self::class, 'parent_id');
    }

    public function children(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(self::class, 'parent_id')->orderBy('sub_order');
    }

    public function comments(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(EventComment::class);
    }

    public function ticketTypes(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(TicketType::class);
    }

    public function scopeMain($query)
    {
        return $query->whereNull('parent_id');
    }

    /** Rekening tujuan pembayaran. Sub-event memakai rekening event utama bila ada. */
    public function paymentAccount(): array
    {
        $src = $this;
        if ($this->parent_id) {
            $parent = static::find($this->parent_id);
            if ($parent && $parent->bank_account_number) {
                $src = $parent;
            }
        }

        return [
            'bank_name' => $src->bank_name,
            'bank_account_number' => $src->bank_account_number,
            'bank_account_name' => $src->bank_account_name,
        ];
    }

    /** Jendela pendaftaran [mulai, tutup]. Sub-event mewarisi kalender event utama. */
    public function registrationWindow(): array
    {
        $tz = config('app.agenda_timezone', 'Asia/Jakarta');
        $src = $this;
        if (! $this->registration_start && ! $this->registration_end && $this->parent_id) {
            $src = static::find($this->parent_id) ?? $this;
        }
        $start = $src->registration_start ? \Illuminate\Support\Carbon::parse($src->registration_start, $tz)->startOfDay() : null;
        if ($src->registration_end) {
            $end = \Illuminate\Support\Carbon::parse($src->registration_end, $tz)->endOfDay();
        } elseif ($this->starts_at) {
            $floor = \Illuminate\Support\Carbon::parse($this->created_at ?? now(), $tz)->startOfDay();
            $end = \Illuminate\Support\Carbon::parse($this->starts_at, $tz)->startOfDay()->subDay()->max($floor)->endOfDay();
        } else {
            $end = null;
        }
        if ($this->ends_at) {
            $cap = \Illuminate\Support\Carbon::parse(substr((string) $this->ends_at, 0, 10), $tz)->endOfDay();
            if (! $end || $end->gt($cap)) {
                $end = $cap;
            }
        }

        return [$start, $end];
    }

    /** Aturan baku: setelah hari terakhir event, pendaftaran dan penjualan tiket selalu tutup. */
    public function salesEnded(): bool
    {
        if (! $this->ends_at) {
            return false;
        }
        $tz = config('app.agenda_timezone', 'Asia/Jakarta');

        return now($tz)->gt(\Illuminate\Support\Carbon::parse(substr((string) $this->ends_at, 0, 10), $tz)->endOfDay());
    }

    /** Matikan saklar penjualan tiket bila jendela pendaftaran sudah tutup. true = saklar baru saja dimatikan. */
    public function closeTicketSalesIfExpired(): bool
    {
        if (! $this->ticket_sales_open || $this->ticketSalesState() !== 'ditutup') {
            return false;
        }
        \Illuminate\Support\Facades\DB::table('events')->where('id', $this->id)->update(['ticket_sales_open' => 0]);

        return true;
    }

    /** Status penjualan tiket pengunjung. Event transfer memakai jadwal jual sendiri (ticket_sale_start/end), bukan jadwal pendaftaran dari pengajuan event. Kosong = tanpa batas. */
    public function ticketSalesState(): string
    {
        if ($this->salesEnded()) {
            return 'ditutup';
        }
        if ($this->registration_method !== 'transfer_manual') {
            return $this->registrationState();
        }
        $tz = config('app.agenda_timezone', 'Asia/Jakarta');
        $now = now($tz);
        $start = $this->ticket_sale_start ? \Illuminate\Support\Carbon::parse((string) $this->ticket_sale_start, $tz)->startOfDay() : null;
        $end = $this->ticket_sale_end ? \Illuminate\Support\Carbon::parse((string) $this->ticket_sale_end, $tz)->endOfDay() : null;
        $win = $start && $now->lt($start) ? 'belum' : ($end && $now->gt($end) ? 'tutup' : 'buka');

        $types = $this->ticketTypes;
        if ($types->isEmpty()) {
            return match ($win) {
                'belum' => 'belum_dibuka',
                'tutup' => 'ditutup',
                default => 'buka',
            };
        }
        $states = $types->map(fn ($t) => ($t->custom_sale && $t->valid_from && $t->valid_until) ? $this->ticketTypeState($t) : $win);
        if ($states->contains('buka')) {
            return 'buka';
        }

        return $states->contains('belum') ? 'belum_dibuka' : 'ditutup';
    }

    /** belum_dibuka | buka | ditutup. Jadwal jual panitia (custom_sale) per jenis tiket mengalahkan jendela event. */
    public function registrationState(): string
    {
        if ($this->salesEnded()) {
            return 'ditutup';
        }
        // Event transfer: status ini juga dipakai form pendaftaran peserta. Tiket pengunjung memakai ticketSalesState() dan tidak ikut.
        if ($this->registration_method === 'transfer_manual' && $this->participantRegistrationLocked()) {
            return 'ditutup';
        }

        if (in_array($this->registration_method, ['ticket', 'transfer_manual'], true)) {
            $types = $this->ticketTypes;
            if ($types->isNotEmpty()) {
                $states = $types->map(fn ($t) => $this->ticketTypeState($t));
                if ($states->contains('buka')) {
                    return 'buka';
                }

                return $states->contains('belum') ? 'belum_dibuka' : 'ditutup';
            }
        }

        return $this->windowState();
    }

    /** belum | buka | tutup untuk satu jenis tiket. Jadwal jual panitia berlaku penuh; selain itu ikut jendela event. */
    public function ticketTypeState(\App\Models\TicketType $t): string
    {
        if ($this->salesEnded()) {
            return 'tutup';
        }
        if ($t->custom_sale && $t->valid_from && $t->valid_until) {
            $tz = config('app.agenda_timezone', 'Asia/Jakarta');
            $now = now($tz);
            if ($now->lt(\Illuminate\Support\Carbon::parse($t->valid_from->toDateString(), $tz)->startOfDay())) {
                return 'belum';
            }

            return $now->gt(\Illuminate\Support\Carbon::parse($t->valid_until->toDateString(), $tz)->endOfDay()) ? 'tutup' : 'buka';
        }

        return match ($this->windowState()) {
            'belum_dibuka' => 'belum',
            'ditutup' => 'tutup',
            default => 'buka',
        };
    }

    /** Saklar form penilaian juri menyala di salah satu kategori: pendaftaran peserta ditutup otomatis. Penjualan tiket pengunjung tidak ikut. */
    public function participantRegistrationLocked(): bool
    {
        return \Illuminate\Support\Facades\DB::table('judging_settings')
            ->where('event_id', $this->id)->where('judging_open', 1)->exists();
    }

    private function windowState(): string
    {
        [$start, $end] = $this->registrationWindow();
        $now = now(config('app.agenda_timezone', 'Asia/Jakarta'));
        if ($start && $now->lt($start)) {
            return 'belum_dibuka';
        }
        if ($end && $now->gt($end)) {
            return 'ditutup';
        }

        return 'buka';
    }
}
