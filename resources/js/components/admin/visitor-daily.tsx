import { usePage } from '@inertiajs/react';
import { Users } from 'lucide-react';

type Day = { date: string; visitors: number; pages: number };
type Month = { label: string; value: string; note: string };

export default function VisitorDaily() {
    const props = usePage().props as any;
    const days = (props.visitorDaily ?? []) as Day[];
    const months = (props.visitorMonthly ?? []) as Month[];
    const week = days.slice(0, 7);
    const sum = (list: Day[], key: 'visitors' | 'pages') => list.reduce((t, d) => t + d[key], 0);
    const max = Math.max(1, ...days.map((d) => d.visitors));
    const bars: (Day | null)[] = [...Array(Math.max(0, 30 - days.length)).fill(null), ...[...days].reverse()];
    const stats = [
        { label: 'Hari ini', value: days[0]?.visitors ?? 0, note: `${days[0]?.pages ?? 0} halaman` },
        { label: '7 hari', value: sum(week, 'visitors'), note: `${sum(week, 'pages')} halaman` },
        { label: 'Bulan ini', value: months[0]?.value ?? 0, note: 'pengunjung unik' },
    ];

    return (
        <section className="rounded-3xl border border-white/70 bg-white/80 p-4 shadow-sm backdrop-blur max-md:mb-24 md:mb-20 md:p-6 dark:border-white/10 dark:bg-slate-900/60">
            <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-violet-600 text-white">
                    <Users className="h-5 w-5" />
                </span>
                <div>
                    <h3 className="text-base font-bold">Pengunjung website</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Tanpa admin</p>
                </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 md:gap-4">
                {stats.map((s) => (
                    <div key={s.label} className="rounded-2xl bg-indigo-50/80 p-3 md:p-4 dark:bg-white/5">
                        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{s.label}</p>
                        <p className="mt-1 text-2xl font-extrabold tabular-nums text-indigo-700 md:text-3xl dark:text-indigo-300">{s.value}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{s.note}</p>
                    </div>
                ))}
            </div>

            <p className="mt-6 text-xs font-semibold text-slate-500 dark:text-slate-400">30 hari terakhir</p>
            <div className="mt-2 flex h-36 items-end gap-0.5 md:gap-1.5">
                {bars.map((d, i) => (
                    <div key={i} className="flex h-full flex-1 items-end overflow-hidden rounded-md bg-slate-100/80 dark:bg-white/5" title={d ? `${d.date}: ${d.visitors} orang, ${d.pages} halaman` : 'Belum dicatat'}>
                        {d && d.visitors > 0 && (
                            <div className="w-full rounded-md bg-gradient-to-t from-blue-600 to-violet-500" style={{ height: `${Math.max(6, (d.visitors / max) * 100)}%` }} />
                        )}
                    </div>
                ))}
            </div>
            <div className="mt-2 flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span>30 hari lalu</span>
                <span>Hari ini</span>
            </div>

            {months.length > 1 && (
                <ul className="mt-5 divide-y divide-slate-100 text-sm dark:divide-white/10">
                    {months.map((m) => (
                        <li key={m.label} className="flex justify-between py-2">
                            <span>{m.label.replace('Pengunjung ', '')}</span>
                            <b className="tabular-nums">{m.value} orang</b>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}
