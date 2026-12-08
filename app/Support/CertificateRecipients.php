<?php

namespace App\Support;

use App\Models\CertificateRecipient;
use App\Models\Event;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Daftar calon penerima sertifikat satu event (induk + sub-event) dengan kunci stabil.
 *
 * Aturan penerima:
 * - Peserta = satu baris per orang. Lomba tim: anggota tim (team_invitations diterima), bukan akun pendaftar.
 * - Peserta lewat tiket: pemegang tiket (ticket_holders) dari pesanan berstatus lunas, hanya untuk jenis tiket
 *   peserta (ParticipantTickets::typeIds). Tiket pengunjung/umum tidak dapat. Tanpa syarat check-in.
 * - Satu orang satu sertifikat: pendaftaran form dan tiket dengan akun yang sama digabung. Pembeli tiket
 *   hanya digabung ke akunnya bila pemegang tiketnya adalah pembeli itu sendiri (pesanan 1 tiket atau nama sama);
 *   pemegang lain dalam pesanan gabungan tampil tanpa akun, dikunci dari participant_code.
 * - Juri dan panitia tidak otomatis: ditambahkan manual lewat "Tambah penerima".
 * - Juara 1-3 otomatis setelah penilaian dikunci.
 *
 * Bentuk: ['category','key','name','code','source','email','user_id','award_title','detail'].
 */
class CertificateRecipients
{
    private const APPROVED = ['terdaftar'];

    private const TICKET_PAID = 'lunas';

    public static function all(Event $event): Collection
    {
        $ids = array_merge([$event->id], $event->children()->pluck('id')->all());

        return self::participants($ids)
            ->concat(self::winners($ids))
            ->concat(self::manual($event))
            ->unique(fn ($r) => $r['category'].'|'.$r['key'])
            ->values();
    }

    public static function forCategory(Event $event, string $category): Collection
    {
        return self::all($event)->where('category', $category)->values();
    }

    private static function row(string $category, string $key, $name, string $code, string $source, $email = null, $userId = null, $award = null, $detail = null): array
    {
        return [
            'category' => $category,
            'key' => $key,
            'name' => (string) ($name ?: '-'),
            'code' => $code,
            'source' => $source,
            'email' => $email ? (string) $email : null,
            'user_id' => $userId ? (int) $userId : null,
            'award_title' => $award ? (string) $award : null,
            'detail' => $detail ? (string) $detail : null,
        ];
    }

    /**
     * Peserta per orang. Lomba individu: pendaftar. Lomba tim: anggota tim yang sudah menerima undangan
     * (akun pendaftar/ketua pendaftaran tidak ikut kecuali dia sendiri tercatat sebagai anggota).
     * Tiket peserta: pemegang tiket dari pesanan lunas.
     */
    private static function participants(array $ids): Collection
    {
        $teamEventIds = DB::table('events')->whereIn('id', $ids)->where('competition_type', 'team')
            ->pluck('id')->map(fn ($i) => (int) $i)->all();

        $approved = DB::table('event_registrations')
            ->whereIn('event_id', $ids)
            ->orderBy('id')
            ->get()
            ->filter(fn ($r) => in_array(mb_strtolower((string) $r->status), self::APPROVED, true));

        $solo = $approved->filter(fn ($r) => $r->reg_code && ! in_array((int) $r->event_id, $teamEventIds, true));
        $teamRegIds = $approved->filter(fn ($r) => in_array((int) $r->event_id, $teamEventIds, true))->pluck('id')->all();

        $members = $teamRegIds
            ? DB::table('team_invitations as ti')
                ->join('registration_teams as rt', 'rt.id', '=', 'ti.registration_team_id')
                ->whereIn('rt.event_registration_id', $teamRegIds)
                ->where('ti.status', 'diterima')
                ->whereNotNull('ti.user_id')
                ->orderBy('ti.id')
                ->get(['ti.user_id', 'ti.participant_code as ti_code', 'rt.participant_code as rt_code', 'rt.reg_code as rt_reg'])
            : collect();

        // Pemegang tiket peserta dari pesanan lunas (satu baris per orang).
        $ticketTypeIds = ParticipantTickets::typeIds($ids);
        $holders = $ticketTypeIds
            ? DB::table('ticket_holders as h')
                ->join('ticket_orders as o', 'o.id', '=', 'h.ticket_order_id')
                ->whereIn('h.event_id', $ids)
                ->whereIn('h.ticket_type_id', $ticketTypeIds)
                ->where('o.status', self::TICKET_PAID)
                ->orderBy('h.id')
                ->get(['h.id', 'h.code', 'h.reg_code', 'h.participant_code', 'h.holder_name', 'o.user_id', 'o.buyer_name', 'o.buyer_email', 'o.quantity'])
            : collect();

        $entries = collect();
        foreach ($solo->filter(fn ($r) => $r->user_id) as $r) {
            $entries->push(['uid' => (int) $r->user_id, 'code' => (string) ($r->participant_code ?: $r->reg_code), 'name' => $r->contact_name, 'email' => $r->contact_email]);
        }
        foreach ($members as $m) {
            $entries->push(['uid' => (int) $m->user_id, 'code' => (string) ($m->ti_code ?: $m->rt_code ?: $m->rt_reg), 'name' => null, 'email' => null]);
        }

        $ticketGuests = collect();
        foreach ($holders as $h) {
            $code = (string) ($h->participant_code ?: $h->reg_code ?: $h->code);
            $holderName = trim((string) $h->holder_name);
            $isBuyer = (int) $h->quantity <= 1
                || $holderName === ''
                || mb_strtolower($holderName) === mb_strtolower(trim((string) $h->buyer_name));
            $name = $holderName !== '' ? $holderName : $h->buyer_name;
            $email = $isBuyer ? $h->buyer_email : null;

            if ($h->user_id && $isBuyer) {
                $entries->push(['uid' => (int) $h->user_id, 'code' => $code, 'name' => $name, 'email' => $email]);
            } else {
                $ticketGuests->push(['code' => $code, 'name' => $name, 'email' => $email]);
            }
        }

        $users = DB::table('users')
            ->whereIn('id', $entries->pluck('uid')->unique()->all())
            ->get(['id', 'name', 'email'])
            ->keyBy('id');

        $perUser = $entries->groupBy('uid')->map(function ($g, $uid) use ($users) {
            $u = $users->get($uid);
            $first = $g->first();
            $code = (string) ($g->pluck('code')->filter()->first() ?: ('USR-'.$uid));

            return self::row(
                'peserta', 'user:'.$uid, data_get($u, 'name') ?: $first['name'], $code, 'Pendaftaran',
                data_get($u, 'email') ?: $first['email'], $uid, null, $g->count().' lomba'
            );
        })->values();

        // Pendaftaran individu tanpa akun tetap tampil supaya tidak hilang diam-diam.
        $tanpaAkun = $solo->filter(fn ($r) => ! $r->user_id)->map(fn ($r) => self::row(
            'peserta', 'reg:'.$r->reg_code, $r->contact_name, (string) $r->reg_code, 'Pendaftaran',
            $r->contact_email, null, null, 'Tanpa akun'
        ));

        // Pemegang tiket tanpa akun (atau bukan pembeli): satu orang satu baris menurut participant_code.
        $tiketTanpaAkun = $ticketGuests->groupBy('code')->map(function ($g, $code) {
            $first = $g->first();

            return self::row('peserta', 'tix:'.$code, $first['name'], (string) $code, 'Tiket', $first['email'], null, null, 'Tanpa akun');
        })->values();

        return $perUser->concat($tanpaAkun)->concat($tiketTanpaAkun)->values();
    }

    /** Juara 1-3 dari sistem penilaian yang ada, hanya setelah dikunci/final. */
    private static function winners(array $ids): Collection
    {
        $out = collect();

        foreach ($ids as $eventId) {
            try {
                $final = DB::table('judging_overall')->where('event_id', $eventId)->whereNotNull('finalized_at')->exists();
                if (! $final) {
                    continue;
                }

                foreach (Judging::categories($eventId) as $cat) {
                    $names = collect(Judging::participants($eventId, (int) $cat['id']));
                    $place = 0;

                    foreach (Judging::ranking($eventId, (int) $cat['id']) as $row) {
                        if (++$place > 3) {
                            break;
                        }
                        $pid = data_get($row, 'id');
                        $p = $names->first(fn ($x) => (string) data_get($x, 'id') === (string) $pid);
                        $code = (string) (data_get($p, 'code') ?? data_get($row, 'code') ?? $pid);

                        $out->push(self::row(
                            'juara_'.$place, 'win:'.$eventId.':'.(int) $cat['id'].':'.$code,
                            data_get($p, 'name') ?? data_get($row, 'name') ?? '-', $code, 'Juara · '.$cat['name'],
                            data_get($p, 'email'), data_get($p, 'user_id')
                        ));
                    }
                }
            } catch (\Throwable $e) {
                report($e);
            }
        }

        return $out;
    }

    private static function manual(Event $event): Collection
    {
        return CertificateRecipient::where('event_id', $event->id)->orderBy('id')->get()->map(fn ($m) => self::row(
            (string) $m->category, 'manual:'.$m->id, $m->name, 'MAN-'.str_pad((string) $m->id, 4, '0', STR_PAD_LEFT),
            'Manual', $m->email, $m->user_id, $m->award_title, $m->award_title
        ));
    }
}
