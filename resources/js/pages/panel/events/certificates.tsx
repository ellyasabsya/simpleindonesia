import PanelLayout from '@/components/panel/panel-layout';
import { router } from '@inertiajs/react';
import { Award, CheckCircle2, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Clock, Search, ShieldOff, Users, X } from 'lucide-react';
import { useEffect, useState } from 'react';

type Stats = { recipients: number; issued: number; pending: number; revoked: number; waiting: number };
type Cat = { key: string; label: string; total: number; issued: number; revoked: number; manual: boolean };
type Row = { key: string; name: string; code: string; source: string; detail: string | null; status: string; number: string | null; issued_at: string | null };
type Hist = { action: string; at: string | null; name: string; category: string; number: string | null };
type Props = {
    kind: string;
    stats: Stats;
    categories: Cat[];
    active: string;
    search: string;
    recipients: Row[];
    paging: { page: number; pages: number; total: number; per: number };
    history: Hist[];
};

const card = 'rounded-2xl border border-white/70 bg-white/85 p-3 shadow-sm md:rounded-3xl md:p-6 md:backdrop-blur dark:border-white/10 dark:bg-white/5';
const input =
    'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 pl-9 text-base outline-none md:text-sm focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30 dark:border-white/10 dark:bg-white/5';
const pgBtn =
    'flex h-11 min-w-11 items-center justify-center rounded-lg md:h-9 md:min-w-9 border border-slate-200 bg-white px-2 text-sm font-semibold transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10 dark:bg-white/5';

const STATUS: Record<string, { text: string; cls: string }> = {
    belum: { text: 'Belum terbit', cls: 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300' },
    pending: { text: 'Diproses', cls: 'bg-amber-100 text-amber-700' },
    issued: { text: 'Terbit', cls: 'bg-emerald-100 text-emerald-700' },
    revoked: { text: 'Tidak berlaku', cls: 'bg-red-100 text-red-700' },
    failed: { text: 'Gagal', cls: 'bg-red-100 text-red-700' },
};
const ACTION: Record<string, string> = {
    issued: 'Diterbitkan',
    notified: 'Notifikasi terkirim',
    revoked: 'Dicabut',
    reissued: 'Diterbitkan ulang',
    failed: 'Gagal',
};

const fmt = (iso: string | null) =>
    iso ? new Date(iso).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'medium', timeStyle: 'short' }) : '-';

const KIND_TABS: Record<string, string[]> = {
    seminar: ['peserta', 'pemateri', 'moderator', 'panitia'],
    perlombaan: ['peserta', 'juri', 'panitia'],
    umum: ['peserta', 'panitia'],
};

const pageList = (cur: number, total: number): (number | '…')[] => {
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
    const nums = Array.from(new Set([1, total, cur - 1, cur, cur + 1].filter((n) => n >= 1 && n <= total))).sort((a, b) => a - b);
    const out: (number | '…')[] = [];
    nums.forEach((n, i) => {
        if (i > 0 && n - nums[i - 1] > 1) out.push('…');
        out.push(n);
    });
    return out;
};

const StatusBadge = ({ status }: { status: string }) => {
    const s = STATUS[status] ?? STATUS.belum;
    return (
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold ${s.cls}`}>
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
            {s.text}
        </span>
    );
};

export default function Certificates({ kind, stats, categories, active, search, recipients, paging, history }: Props) {
    const [q, setQ] = useState(search);
    const baseTabs = KIND_TABS[kind] ?? KIND_TABS.umum;
    const visible = categories.filter((c) => c.total > 0 || baseTabs.includes(c.key));

    const go = (params: Record<string, string | number>) =>
        router.get(window.location.pathname, params, { preserveState: true, preserveScroll: true, replace: true });

    const toPage = (halaman: number) => go({ kategori: active, cari: search, per: paging.per, halaman });

    // Cari otomatis setelah berhenti mengetik
    useEffect(() => {
        if (q === search) return;
        const t = setTimeout(() => go({ kategori: active, cari: q, per: paging.per }), 400);
        return () => clearTimeout(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [q]);

    // Geser strip tab supaya tab aktif terlihat di tengah (penting di HP)
    useEffect(() => {
        const el = document.querySelector<HTMLElement>('[data-tab="' + active.replace(/"/g, '\\"') + '"]');
        const box = el?.closest<HTMLElement>('.overflow-x-auto');
        if (!el || !box) return;
        const left = box.scrollLeft + el.getBoundingClientRect().left - box.getBoundingClientRect().left - box.clientWidth / 2 + el.clientWidth / 2;
        box.scrollTo({ left, behavior: 'smooth' });
    }, [active]);

    const cards = [
        { label: 'Penerima', value: stats.recipients, icon: Users, cls: 'text-indigo-600' },
        { label: 'Sudah terbit', value: stats.issued, icon: CheckCircle2, cls: 'text-emerald-600' },
        { label: 'Belum terbit', value: stats.waiting + stats.pending, icon: Clock, cls: 'text-amber-600' },
        { label: 'Dicabut', value: stats.revoked, icon: ShieldOff, cls: 'text-red-600' },
    ];

    const from = paging.total === 0 ? 0 : (paging.page - 1) * paging.per + 1;
    const to = Math.min(paging.page * paging.per, paging.total);

    return (
        <PanelLayout title="Sertifikat Digital">
            <div className="space-y-3 pb-24 md:space-y-6 md:pb-0">
                {/* sertifikat-tahap5-tombol */}
                <div className="grid grid-cols-2 gap-2 md:flex md:flex-wrap md:justify-end">
                    {[['desain', 'Desainer'], ['terbitkan', 'Terbitkan sertifikat']].map(([path, label]) => (
                        <a
                            key={path}
                            href={`${window.location.pathname}/${path}`}
                            onClick={(e) => { e.preventDefault(); router.visit(`${window.location.pathname}/${path}`); }}
                            className="flex h-10 items-center justify-center rounded-full border border-slate-200 bg-white px-4 text-sm font-medium hover:bg-slate-50 md:h-auto md:rounded-xl md:py-2 dark:border-white/10 dark:bg-white/5"
                        >
                            {label}
                        </a>
                    ))}
                </div>
                <div className="grid grid-cols-2 gap-2 md:gap-4 lg:grid-cols-4">
                    {cards.map((c) => (
                        <div key={c.label} className={card}>
                            <c.icon size={20} className={`${c.cls} hidden md:block`} />
                            <p className="text-xl font-semibold tabular-nums md:mt-3 md:text-3xl md:font-extrabold">{c.value}</p>
                            <p className="text-xs font-bold uppercase tracking-widest text-slate-500">{c.label}</p>
                        </div>
                    ))}
                </div>

                <section className={card}>
                    <div className="flex items-center gap-2">
                        <Award size={18} className="text-violet-600" />
                        <h2 className="text-[17px] font-semibold md:text-lg md:font-bold">Penerima</h2>
                    </div>

                    <div className="-mx-3 mt-3 overflow-x-auto px-3 pb-1 [scrollbar-width:none] md:mx-0 md:mt-4 md:px-0">
                        <div className="inline-flex gap-1 rounded-full border border-slate-200 bg-slate-100/70 p-1 dark:border-white/10 dark:bg-white/5">
                            {visible.map((c) => (
                                <button
                                    key={c.key}
                                    type="button"
                                    onClick={() => go({ kategori: c.key, cari: q, per: paging.per })}
                                    data-tab={c.key}
                                    className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition ${
                                        active === c.key
                                            ? 'bg-white text-indigo-700 shadow-sm dark:bg-white/15 dark:text-white'
                                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                                    }`}
                                >
                                    {c.label}
                                    <span
                                        className={`rounded-full px-2 py-0.5 text-xs font-bold tabular-nums ${
                                            active === c.key ? 'bg-indigo-100 text-indigo-700' : 'bg-white text-slate-500 dark:bg-white/10 dark:text-slate-300'
                                        }`}
                                    >
                                        {c.total}
                                    </span>
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                        <p className="text-sm text-slate-500">
                            <b className="text-slate-700 dark:text-slate-200">{paging.total}</b> penerima
                            {search ? <> untuk “{search}”</> : ' di kategori ini'}
                        </p>
                        <form
                            className="relative w-full md:w-80"
                            onSubmit={(e) => {
                                e.preventDefault();
                                go({ kategori: active, cari: q, per: paging.per });
                            }}
                        >
                            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input className={input + ' pr-9'} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama atau kode…" />
                            {q && (
                                <button
                                    type="button"
                                    aria-label="Hapus pencarian"
                                    onClick={() => setQ('')}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-white/10"
                                >
                                    <X size={14} />
                                </button>
                            )}
                        </form>
                    </div>

                    {recipients.length === 0 ? (
                        <p className="mt-6 text-sm text-slate-500">
                            {categories.find((c) => c.key === active)?.manual
                                ? 'Kategori ini diisi manual oleh penyelenggara. Belum ada penerima.'
                                : 'Belum ada penerima di kategori ini.'}
                        </p>
                    ) : (
                        <>
                            {/* HP: kartu */}
                            <div className="mt-3 space-y-2 md:hidden">
                                {recipients.map((r) => (
                                    <div key={'m-' + r.key} className="rounded-2xl border border-slate-200 p-3 dark:border-white/10">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <div className="truncate text-sm font-semibold">{r.name}</div>
                                                <div className="break-words text-[11px] text-slate-600 dark:text-slate-300">
                                                    {r.code} · {r.source}{r.detail ? ` · ${r.detail}` : ''}
                                                </div>
                                            </div>
                                            <StatusBadge status={r.status} />
                                        </div>
                                        <p className="mt-1.5 truncate text-[11px] text-slate-600 dark:text-slate-300">Nomor sertifikat: {r.number ?? '-'}</p>
                                    </div>
                                ))}
                            </div>

                            {/* Desktop: tabel */}
                            <div className="mt-4 hidden overflow-hidden rounded-2xl border border-slate-200 md:block dark:border-white/10">
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-sm">
                                        <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-widest text-slate-500 dark:bg-white/5">
                                            <tr>
                                                <th className="w-14 px-4 py-3">No</th>
                                                <th className="px-4 py-3">Nama</th>
                                                <th className="px-4 py-3">Kode</th>
                                                <th className="px-4 py-3">Sumber</th>
                                                <th className="px-4 py-3">Nomor sertifikat</th>
                                                <th className="px-4 py-3">Status</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                                            {recipients.map((r, i) => (
                                                <tr key={r.key} className="transition hover:bg-indigo-50/50 dark:hover:bg-white/5">
                                                    <td className="px-4 py-3 tabular-nums text-slate-400">{(paging.page - 1) * paging.per + i + 1}</td>
                                                    <td className="px-4 py-3">
                                                        <div className="flex items-center gap-3">
                                                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
                                                                {(r.name || '?').trim().charAt(0).toUpperCase()}
                                                            </span>
                                                            <span className="font-semibold">{r.name}</span>
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600 dark:bg-white/10 dark:text-slate-300">{r.code}</span>
                                                    </td>
                                                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                                                        {r.source}
                                                        {r.detail && <span className="ml-2 rounded-full bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-700">{r.detail}</span>}
                                                    </td>
                                                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{r.number ?? '-'}</td>
                                                    <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            {/* Paginasi */}
                            <div className="mt-4 flex flex-col gap-3 text-sm text-slate-500 md:flex-row md:items-center md:justify-between">
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                                    <span>
                                        Menampilkan <b className="text-slate-700 dark:text-slate-200">{from}–{to}</b> dari{' '}
                                        <b className="text-slate-700 dark:text-slate-200">{paging.total}</b> penerima
                                    </span>
                                    <label className="flex items-center gap-2">
                                        <span>Per halaman</span>
                                        <select
                                            value={paging.per}
                                            onChange={(e) => go({ kategori: active, cari: search, per: Number(e.target.value), halaman: 1 })}
                                            className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-sm font-semibold dark:border-white/10 dark:bg-white/5"
                                        >
                                            {[10, 25, 50].map((n) => (
                                                <option key={n} value={n}>{n}</option>
                                            ))}
                                        </select>
                                    </label>
                                </div>
                                <div className="flex flex-wrap items-center justify-center gap-1.5 md:justify-end">
                                    <button type="button" aria-label="Halaman pertama" className={`${pgBtn} hidden sm:flex`} disabled={paging.page <= 1} onClick={() => toPage(1)}>
                                        <ChevronsLeft size={16} />
                                    </button>
                                    <button type="button" aria-label="Sebelumnya" className={pgBtn} disabled={paging.page <= 1} onClick={() => toPage(paging.page - 1)}>
                                        <ChevronLeft size={16} />
                                    </button>
                                    {pageList(paging.page, paging.pages).map((n, i) =>
                                        n === '…' ? (
                                            <span key={'e' + i} className="hidden px-1 text-slate-400 sm:inline">…</span>
                                        ) : (
                                            <button
                                                key={n}
                                                type="button"
                                                onClick={() => toPage(n)}
                                                className={`${pgBtn} hidden sm:flex ${n === paging.page ? '!border-transparent !bg-indigo-600 text-white hover:!bg-indigo-600' : ''}`}
                                            >
                                                {n}
                                            </button>
                                        ),
                                    )}
                                    <span className="px-2 text-sm font-semibold text-slate-600 sm:hidden dark:text-slate-300">{paging.page} / {paging.pages}</span>
                                    <button type="button" aria-label="Berikutnya" className={pgBtn} disabled={paging.page >= paging.pages} onClick={() => toPage(paging.page + 1)}>
                                        <ChevronRight size={16} />
                                    </button>
                                    <button type="button" aria-label="Halaman terakhir" className={`${pgBtn} hidden sm:flex`} disabled={paging.page >= paging.pages} onClick={() => toPage(paging.pages)}>
                                        <ChevronsRight size={16} />
                                    </button>
                                </div>
                            </div>
                        </>
                    )}
                </section>

                <section className={card}>
                    <h2 className="text-[17px] font-semibold md:text-lg md:font-bold">Riwayat</h2>
                    {history.length === 0 ? (
                        <p className="mt-3 text-sm text-slate-500">Belum ada aktivitas penerbitan.</p>
                    ) : (
                        <ul className="mt-3 divide-y divide-slate-100 text-sm dark:divide-white/10">
                            {history.map((h, i) => (
                                <li key={i} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                                    <span>
                                        <b>{ACTION[h.action] ?? h.action}</b> · {h.name} <span className="text-slate-400">({h.category})</span>
                                        {h.number && <span className="text-slate-400"> · {h.number}</span>}
                                    </span>
                                    <span className="text-xs text-slate-500">{fmt(h.at)}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </div>
        </PanelLayout>
    );
}
