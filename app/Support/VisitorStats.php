<?php

namespace App\Support;

use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class VisitorStats
{
    private const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

    public static function tiles(): array
    {
        $rows = DB::table('daily_visitors')
            ->selectRaw('SUBSTR(day, 1, 7) as month, COUNT(DISTINCT visitor_hash) as visitors, SUM(views) as pages')
            ->groupByRaw('SUBSTR(day, 1, 7)')
            ->orderByRaw('SUBSTR(day, 1, 7) DESC')
            ->limit(6)
            ->get()
            ->keyBy('month');

        $months = $rows->keys()->prepend(now('Asia/Jakarta')->format('Y-m'))->unique()->take(6);

        return $months->map(function (string $month) use ($rows) {
            [$year, $number] = explode('-', $month);

            return [
                'label' => 'Pengunjung '.self::MONTHS[(int) $number - 1].' '.$year,
                'value' => (string) (int) ($rows[$month]->visitors ?? 0),
                'note' => (int) ($rows[$month]->pages ?? 0).' halaman dibuka, tanpa admin',
            ];
        })->values()->all();
    }

    public static function daily(): array
    {
        $today = Carbon::parse(now('Asia/Jakarta')->toDateString());
        $first = DB::table('daily_visitors')->min('day');
        $start = $first ? Carbon::parse(substr($first, 0, 10)) : $today->copy();
        $limit = $today->copy()->subDays(29);
        if ($start->lt($limit)) {
            $start = $limit;
        }

        $rows = DB::table('daily_visitors')
            ->selectRaw('day, COUNT(*) as visitors, SUM(views) as pages')
            ->where('day', '>=', $start->toDateString())
            ->groupBy('day')
            ->get()
            ->keyBy(fn ($r) => substr($r->day, 0, 10));

        $list = [];
        for ($d = $today->copy(); $d->gte($start); $d->subDay()) {
            $row = $rows->get($d->toDateString());
            $list[] = [
                'date' => $d->day.' '.self::MONTHS[$d->month - 1].' '.$d->year,
                'visitors' => (int) ($row->visitors ?? 0),
                'pages' => (int) ($row->pages ?? 0),
            ];
        }

        return $list;
    }
}
