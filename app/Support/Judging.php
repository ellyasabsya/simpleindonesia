<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;

/** Data peserta, kriteria, dan hitungan nilai akhir untuk fitur Penilaian. Semua per event dan per kategori peserta. */
class Judging
{
    /** Kategori peserta sebuah lomba. Kalau tidak punya kategori, dianggap satu paket dengan id 0. */
    public static function categories(int $eventId): array
    {
        $rows = DB::table('event_participant_categories')->where('event_id', $eventId)->orderBy('id')->get(['id', 'name']);
        if ($rows->isEmpty()) {
            return [['id' => 0, 'name' => 'Semua peserta']];
        }

        return $rows->map(fn ($c) => ['id' => (int) $c->id, 'name' => (string) $c->name])->all();
    }

    public static function categoryIds(int $eventId): array
    {
        return array_column(self::categories($eventId), 'id');
    }

    /** Kode registrasi yang tampil ke juri. Kalau kolom kode kosong, pakai ID-{id}. */
    public static function regCode(object $r): string
    {
        foreach (['participant_code', 'code', 'registration_code', 'reg_code'] as $col) {
            if (isset($r->{$col}) && trim((string) $r->{$col}) !== '') {
                return trim((string) $r->{$col});
            }
        }

        return 'ID-'.$r->id;
    }

    /** Angka di ujung kode, misalnya BB-SOLO-UMUM-001 menjadi 001. */
    public static function regTail(string $code): string
    {
        return preg_match('/(\d+)(?:-[A-Za-z]\d*)?\s*$/', $code, $m) ? $m[1] : $code;
    }

    /** Event tiket: peserta = pemegang tiket lunas berjenis peserta (tiket umum tidak dinilai). */
    private static function ticketParticipants(int $eventId, int $catId): array
    {
        $first = (int) (self::categoryIds($eventId)[0] ?? 0);

        return DB::table('ticket_holders as h')
            ->join('ticket_orders as o', 'o.id', '=', 'h.ticket_order_id')
            ->leftJoin('ticket_types as t', 't.id', '=', 'h.ticket_type_id')
            ->where('h.event_id', $eventId)->where('o.status', 'lunas')
            ->where(fn ($q) => $q->where('t.audience', 'peserta')->orWhereNull('t.audience'))
            ->when($catId > 0, fn ($q) => $q->where(fn ($w) => $w->where('t.participant_category_id', $catId)
                ->when($catId === $first, fn ($w2) => $w2->orWhereNull('t.participant_category_id'))))
            ->orderBy('h.id')->get(['h.id', 'h.holder_name', 'h.participant_code', 'h.reg_code'])
            ->map(function ($h) {
                $c = (string) ($h->participant_code ?: ($h->reg_code ?: ''));

                return ['id' => (int) $h->id, 'name' => $h->holder_name ?: '-', 'school' => null, 'code' => $c, 'code_tail' => self::regTail($c)];
            })->all();
    }

    public static function participants(int $eventId, int $catId = 0): array
    {
        if (DB::table('events')->where('id', $eventId)->value('registration_method') === 'ticket') {
            return self::ticketParticipants($eventId, $catId);
        }
        $closed = ['ditolak', 'batal', 'dibatalkan', 'kedaluwarsa'];
        $q = DB::table('event_registrations')->where('event_id', $eventId)->whereNotIn('status', $closed);
        if ($catId > 0) {
            $q->where('participant_category_id', $catId);
        }

        return $q->orderBy('id')->get()
            ->map(fn ($r) => [
                'id' => (int) $r->id,
                'name' => $r->contact_name ?: (DB::table('users')->where('id', $r->user_id)->value('name') ?? '-'),
                'school' => $r->school,
                'code' => self::regCode($r),
                'code_tail' => self::regTail(self::regCode($r)),
            ])->all();
    }

    /** Jenis pengurangan untuk form juri. Kosong kalau sakelar kategori mati. */
    public static function activeDeductions(int $eventId, int $catId = 0): array
    {
        if (! self::settings($eventId, $catId)->deduction_enabled) {
            return [];
        }

        return DB::table('judging_deductions')->where('event_id', $eventId)->where('category_id', $catId)
            ->orderBy('sort')->orderBy('id')->get()
            ->map(fn ($d) => ['id' => (int) $d->id, 'name' => (string) $d->name, 'points' => (float) $d->points])->all();
    }

    /** Rata-rata pengurangan dari juri yang sudah menilai peserta ini. 0 kalau sakelar mati. */
    public static function avgDeduction(int $eventId, int $catId, int $regId, int $done): float
    {
        if ($done < 1 || ! self::settings($eventId, $catId)->deduction_enabled) {
            return 0.0;
        }
        $sum = DB::table('judging_score_deductions as s')
            ->join('judging_deductions as d', 'd.id', '=', 's.deduction_id')
            ->where('s.event_id', $eventId)->where('s.registration_id', $regId)
            ->whereExists(fn ($q) => $q->select(DB::raw(1))->from('judging_scores as sc')
                ->whereColumn('sc.judge_id', 's.judge_id')->whereColumn('sc.registration_id', 's.registration_id'))
            ->sum(DB::raw('s.qty * d.points'));

        return (float) $sum / $done;
    }

    public static function criteria(int $eventId, int $catId = 0)
    {
        return DB::table('judging_criteria')->where('event_id', $eventId)->where('category_id', $catId)->whereNull('parent_id')->orderBy('sort')->orderBy('id')->get();
    }

    /** Baris yang benar-benar dinilai juri: sub kriteria, atau kriteria yang tidak punya sub. */
    public static function leaves(int $eventId, int $catId = 0)
    {
        $kids = DB::table('judging_criteria')->where('event_id', $eventId)->where('category_id', $catId)
            ->whereNotNull('parent_id')->orderBy('sort')->orderBy('id')->get()->groupBy('parent_id');
        $out = collect();
        foreach (self::criteria($eventId, $catId) as $t) {
            $sub = $kids->get($t->id);
            if ($sub && $sub->count()) {
                foreach ($sub as $k) {
                    $k->parent_name = $t->name;
                    $k->eff_weight = $t->weight * $k->weight / 100;
                    $out->push($k);
                }
            } else {
                $t->parent_name = null;
                $t->eff_weight = $t->weight;
                $out->push($t);
            }
        }

        return $out;
    }

    /**
     * Bagi skala ke baris terbawah dengan metode sisa terbesar.
     * Hasilnya bilangan bulat dan jumlahnya SELALU sama dengan skala.
     * Harus sama dengan fungsi allocate di penilaian.tsx.
     */
    public static function allocate(int $scale, array $weights): array
    {
        $total = array_sum($weights);
        if ($total <= 0) {
            return array_fill(0, count($weights), 0);
        }
        $ideal = array_map(fn ($w) => $scale * $w / $total, $weights);
        $base = array_map(fn ($v) => (int) floor($v + 1e-9), $ideal);
        $rest = $scale - array_sum($base);
        $order = array_keys($ideal);
        usort($order, function ($a, $b) use ($ideal, $base) {
            $d = round($ideal[$b] - $base[$b], 6) <=> round($ideal[$a] - $base[$a], 6);

            return $d !== 0 ? $d : $a <=> $b;
        });
        foreach (array_slice($order, 0, max($rest, 0)) as $i) {
            $base[$i]++;
        }

        return $base;
    }

    /** Masalah yang menghalangi pengesahan. Kosong berarti aman. */
    public static function problems(int $eventId, int $catId = 0): array
    {
        $roots = self::criteria($eventId, $catId);
        if ($roots->count() === 0) {
            return ['Belum ada kriteria.'];
        }
        $p = [];
        if ((int) $roots->sum('weight') !== 100) {
            $p[] = 'Total bobot kriteria harus 100%.';
        }
        $kids = DB::table('judging_criteria')->where('event_id', $eventId)->where('category_id', $catId)->whereNotNull('parent_id')->get()->groupBy('parent_id');
        foreach ($roots as $r) {
            $k = $kids->get($r->id);
            if ($k && (int) $k->sum('weight') !== 100) {
                $p[] = "Total bobot sub kriteria {$r->name} harus 100%.";
            }
        }
        $max = (int) self::leaves($eventId, $catId)->sum('max_score');
        $scale = (int) self::settings($eventId, $catId)->scale;
        if ($max !== $scale) {
            $p[] = "Jumlah poin maksimal {$max} tidak sama dengan skala {$scale}. Simpan ulang pengaturan.";
        }

        return $p;
    }

    public static function settings(int $eventId, int $catId = 0): object
    {
        DB::table('judging_settings')->insertOrIgnore(['event_id' => $eventId, 'category_id' => $catId, 'created_at' => now(), 'updated_at' => now()]);

        return DB::table('judging_settings')->where('event_id', $eventId)->where('category_id', $catId)->first();
    }

    /** Dipakai kartu progres dashboard: semua kategori sudah punya kriteria dengan total bobot 100%. */
    public static function criteriaReady(int $eventId): bool
    {
        foreach (self::categoryIds($eventId) as $cid) {
            if (self::problems($eventId, $cid)) {
                return false;
            }
        }

        return true;
    }

    /** Dipakai kartu progres dashboard: semua kategori sudah disahkan. */
    public static function allApproved(int $eventId): bool
    {
        foreach (self::categoryIds($eventId) as $cid) {
            if (! self::settings($eventId, $cid)->enabled) {
                return false;
            }
        }

        return true;
    }

    /** Berapa peserta yang sudah dinilai lengkap oleh satu juri. */
    public static function doneBy(int $judgeId, int $criteriaCount, ?array $criterionIds = null): int
    {
        if ($criteriaCount === 0) {
            return 0;
        }

        $q = DB::table('judging_scores')->where('judge_id', $judgeId);
        if ($criterionIds !== null) {
            $q->whereIn('criterion_id', $criterionIds);
        }

        return $q->select('registration_id')->groupBy('registration_id')->havingRaw('count(*) >= ?', [$criteriaCount])->get()->count();
    }

    /** Pilihan nilai per level 1-5. Tiap level dipecah 3 dan dibulatkan; nilai puncak level = maks * k / 5. */
    public static function choicesByLevel(float $max): array
    {
        $out = [];
        foreach ([1, 2, 3, 4, 5] as $k) {
            $lo = $max * ($k - 1) / 5;
            $hi = $max * $k / 5;
            $vals = [];
            foreach ([1, 2, 3] as $n) {
                $vals[] = round($lo + ($hi - $lo) * $n / 3);
            }
            $out[$k] = array_values(array_unique($vals));
        }

        return $out;
    }

    /** Semua nilai yang sah untuk satu kriteria, urut naik. */
    public static function choices(float $max): array
    {
        $all = array_merge(...array_values(self::choicesByLevel($max)));
        $all = array_values(array_unique($all));
        sort($all);

        return $all;
    }

    /** Level 1-5 dari sebuah nilai: pita (maks*(k-1)/5, maks*k/5]. */
    public static function level(float $score, float $max): int
    {
        if ($max <= 0) {
            return 1;
        }

        return (int) max(1, min(5, ceil($score / $max * 5 - 0.000001)));
    }

    /** Tingkat 1-3 di dalam level, sesuai pilihan nilai pada choicesByLevel. */
    public static function tier(float $score, float $max): int
    {
        if ($max <= 0) {
            return 1;
        }
        $k = self::level($score, $max);
        $lo = $max * ($k - 1) / 5;
        $hi = $max * $k / 5;
        foreach ([1, 2] as $n) {
            if ($score <= round($lo + ($hi - $lo) * $n / 3) + 0.000001) {
                return $n;
            }
        }

        return 3;
    }

    public static function round(float $v, int $decimals, string $mode): float
    {
        $m = 10 ** $decimals;
        $x = round($v * $m, 6);

        return match ($mode) {
            'up' => ceil($x) / $m,
            'down' => floor($x) / $m,
            default => round($v, $decimals),
        };
    }

    /** Nilai juri sudah berupa poin berbobot (maks = skala). Nilai akhir = rata-rata juri aktif di kategori itu yang sudah menilai lengkap. */
    public static function ranking(int $eventId, int $catId = 0): array
    {
        $crit = self::leaves($eventId, $catId);
        $s = self::settings($eventId, $catId);
        $activeJudges = DB::table('judges')->where('event_id', $eventId)->where('category_id', $catId)->where('active', 1)->pluck('id')->all();
        $scores = DB::table('judging_scores')->where('event_id', $eventId)->whereIn('judge_id', $activeJudges)->get()->groupBy('judge_id');

        $out = [];
        foreach (self::participants($eventId, $catId) as $p) {
            $per = [];
            if ($crit->count() > 0) {
                foreach ($scores as $rows) {
                    $mine = $rows->where('registration_id', $p['id']);
                    $sum = 0.0;
                    foreach ($crit as $c) {
                        $r = $mine->firstWhere('criterion_id', $c->id);
                        if (! $r) {
                            continue 2;
                        }
                        $sum += (float) $r->score;
                    }
                    $per[] = round($sum, 6);
                }
            }
            $out[] = [
                'id' => $p['id'],
                'name' => $p['name'],
                'judges' => count($per),
                'final' => count($per) >= max(1, (int) $s->judge_count) ? self::round(array_sum($per) / count($per), (int) $s->avg_decimals, (string) $s->rounding) : null,
            ];
        }
        usort($out, fn ($a, $b) => ($b['final'] ?? -1) <=> ($a['final'] ?? -1));

        return $out;
    }
}
