import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';

export function usePaged<T>(items: T[], size: number) {
    const [page, setPage] = useState(1);
    const pages = Math.max(1, Math.ceil(items.length / size));
    const cur = Math.min(page, pages);
    useEffect(() => { setPage(1); }, [items.length]);
    return { rows: items.slice((cur - 1) * size, cur * size), page: cur, pages, setPage, total: items.length, size };
}

const arrow = 'flex h-10 shrink-0 items-center justify-center gap-1 rounded-xl px-3 text-sm font-semibold transition active:scale-95 disabled:pointer-events-none disabled:opacity-35';
const arrowOn = 'bg-gradient-to-r from-indigo-800 via-blue-600 to-violet-600 text-white shadow-sm';
const num = 'flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-xs font-bold transition';

export function Pager({ page, pages, total, size, setPage }: { page: number; pages: number; total: number; size: number; setPage: (n: number) => void }) {
    if (pages <= 1) return null;
    const from = (page - 1) * size + 1;
    const to = Math.min(page * size, total);
    const pct = Math.round((page / pages) * 100);
    const nums = Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 1);
    return (
        <nav aria-label="Navigasi halaman" className="mt-6">
            <div className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-slate-900/[0.06] dark:bg-white/5 dark:ring-white/10">
                <div className="flex items-center justify-between gap-3">
                    <button type="button" aria-label="Halaman sebelumnya" disabled={page === 1} onClick={() => setPage(page - 1)} className={`${arrow} ${page === 1 ? 'bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-300' : arrowOn}`}>
                        <ChevronLeft className="size-4" />
                        <span className="hidden sm:inline">Sebelumnya</span>
                    </button>
                    <div className="min-w-0 text-center">
                        <p className="text-sm leading-tight font-semibold">Halaman {page} <span className="font-normal text-slate-400">dari {pages}</span></p>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{from}–{to} dari {total}</p>
                    </div>
                    <button type="button" aria-label="Halaman berikutnya" disabled={page === pages} onClick={() => setPage(page + 1)} className={`${arrow} ${page === pages ? 'bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-300' : arrowOn}`}>
                        <span className="hidden sm:inline">Berikutnya</span>
                        <ChevronRight className="size-4" />
                    </button>
                </div>
                <div className="mt-3 hidden items-center justify-center gap-1 sm:flex">
                    {nums.map((n, i) => (
                        <span key={n} className="flex items-center gap-1">
                            {i > 0 && n - nums[i - 1] > 1 && <span className="px-1 text-slate-400">…</span>}
                            <button type="button" aria-current={n === page ? 'page' : undefined} onClick={() => setPage(n)} className={`${num} ${n === page ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200 dark:bg-white/10 dark:text-indigo-200 dark:ring-white/20' : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/10'}`}>{n}</button>
                        </span>
                    ))}
                </div>
                <div className="mt-3 h-1 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10" role="progressbar" aria-valuemin={1} aria-valuemax={pages} aria-valuenow={page}>
                    <div className="h-full rounded-full bg-gradient-to-r from-indigo-800 via-blue-600 to-violet-600 transition-all duration-300" style={{ width: `${pct}%` }} />
                </div>
            </div>
        </nav>
    );
}
