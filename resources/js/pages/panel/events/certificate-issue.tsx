import PanelLayout from '@/components/panel/panel-layout';
import { router, usePage } from '@inertiajs/react';
import { CheckCircle2, Download, Loader2, Palette, Plus, Search, Send, Users, X } from 'lucide-react';
import { ArrowLeft } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

type Cat = { key: string; label: string; total: number; issued: number; revoked: number; failed: number; waiting: number };
type Tpl = { id: number; name: string; orientation: string };
type Batch = { id: number; category: string; status: string; total: number; done: number; failed: number; created_at: string | null; finished_at: string | null };
type Recent = { id: number; name: string; category: string; number: string; issued_at: string | null };
type Rec = { key: string; category: string; name: string; code: string; source: string; email: string | null; detail: string | null; status: string; manual_id: number | null; award_title?: string | null };
type Props = { eventId: number; kind: string; categories: Cat[]; templates: Tpl[]; batches: Batch[]; recent: Recent[]; recipients: Rec[]; queue: string };

const card = 'rounded-2xl border border-white/70 bg-white/85 p-3 shadow-sm md:rounded-3xl md:p-6 md:backdrop-blur dark:border-white/10 dark:bg-white/5';
const select =
    'h-10 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-base outline-none md:h-auto md:text-sm focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30 dark:border-white/10 dark:bg-slate-900';
const field =
    'h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-base outline-none md:h-auto md:py-2 md:text-sm focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30 dark:border-white/10 dark:bg-slate-900';

// Tab yang selalu tampil, walau masih kosong: juri dan panitia diisi manual.
const KIND_TABS: Record<string, string[]> = {
    seminar: ['peserta', 'pemateri', 'moderator', 'panitia'],
    perlombaan: ['peserta', 'juri', 'panitia'],
    umum: ['peserta', 'panitia'],
};

const BATCH: Record<string, { text: string; cls: string }> = {
    queued: { text: 'Antre', cls: 'bg-slate-100 text-slate-600' },
    running: { text: 'Berjalan', cls: 'bg-amber-100 text-amber-700' },
    done: { text: 'Selesai', cls: 'bg-emerald-100 text-emerald-700' },
    failed: { text: 'Gagal', cls: 'bg-red-100 text-red-700' },
};

const ROW: Record<string, { text: string; cls: string }> = {
    belum: { text: 'Belum terbit', cls: 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300' },
    pending: { text: 'Diproses', cls: 'bg-amber-100 text-amber-700' },
    issued: { text: 'Sudah terbit', cls: 'bg-emerald-100 text-emerald-700' },
    revoked: { text: 'Dicabut', cls: 'bg-red-100 text-red-700' },
    failed: { text: 'Gagal, diulang', cls: 'bg-red-100 text-red-700' },
};

const selectable = (r: Rec) => r.status !== 'issued' && r.status !== 'revoked';

// Kategori buatan sendiri = penerima kategori 'khusus' dengan judul penghargaan.
const awardOf = (r: Rec): string | null => (r.category === 'khusus' && r.award_title ? r.award_title : null);
const inTab = (r: Rec, key: string): boolean =>
    key.startsWith('award:') ? awardOf(r) === key.slice(6) : key === 'khusus' ? r.category === 'khusus' && !r.award_title : r.category === key;

const initials = (name: string) =>
    name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0] ?? '')
        .join('')
        .toUpperCase() || '?';

const fmt = (iso: string | null) =>
    iso ? new Date(iso).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'medium', timeStyle: 'short' }) : '-';

const step = (n: number, text: string) => (
    <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <span className="grid h-6 w-6 place-items-center rounded-full bg-indigo-600 text-xs font-bold text-white">{n}</span>
        {text}
    </h3>
);

export default function CertificateIssue({ eventId, kind, categories, templates, batches: initial, recent, recipients, queue }: Props) {
    const base = `/panel/event/${eventId}/sertifikat`;
    const errors = (usePage().props as { errors?: Record<string, string> }).errors ?? {};

    const baseTabs = KIND_TABS[kind] ?? KIND_TABS.umum;
    const [extra, setExtra] = useState<string[]>([]);
    const [localAwards, setLocalAwards] = useState<string[]>([]);
    const [menuOpen, setMenuOpen] = useState(false);
    const [newName, setNewName] = useState('');
    const [newErr, setNewErr] = useState('');
    const visible = categories.filter((c) => baseTabs.includes(c.key) || extra.includes(c.key) || recipients.some((r) => inTab(r, c.key)));
    const addable = categories.filter((c) => c.key !== 'peserta' && !visible.some((v) => v.key === c.key));
    const awardTitles = Array.from(new Set([...recipients.map(awardOf).filter((x): x is string => !!x), ...localAwards]));
    const tabCount = (key: string) => {
        const rs = recipients.filter((r) => inTab(r, key));
        const waiting = rs.filter(selectable).length;
        return waiting > 0 ? waiting : rs.length;
    };
    const tabs: { key: string; label: string; kind: 'base' | 'extra' | 'award' }[] = [
        ...visible.map((c) => ({ key: c.key, label: c.label, kind: (extra.includes(c.key) && !baseTabs.includes(c.key) ? 'extra' : 'base') as 'base' | 'extra' })),
        ...awardTitles.map((t) => ({ key: 'award:' + t, label: t, kind: 'award' as const })),
    ];
    const first = visible.find((c) => c.waiting > 0)?.key ?? visible[0]?.key ?? 'peserta';
    const [category, setCategory] = useState(first);
    const [templateId, setTemplateId] = useState<string>(templates[0] ? String(templates[0].id) : '');
    const [batches, setBatches] = useState<Batch[]>(initial);
    const [busy, setBusy] = useState(false);
    const [q, setQ] = useState('');
    const [picked, setPicked] = useState<Set<string>>(new Set());
    const [showAdd, setShowAdd] = useState(false);
    const [adding, setAdding] = useState(false);
    const [form, setForm] = useState({ category: 'panitia', name: '', email: '', award_title: '' });

    useEffect(() => setBatches(initial), [initial]);

    const rows = useMemo(() => recipients.filter((r) => inTab(r, category)), [recipients, category]);

    useEffect(() => {
        setPicked(new Set(rows.filter(selectable).map((r) => r.key)));
    }, [rows]);

    const active = batches.some((b) => b.status === 'queued' || b.status === 'running');

    useEffect(() => {
        if (!active) return;
        const t = setInterval(async () => {
            try {
                const res = await fetch(`${base}/terbitkan/progres`, { headers: { Accept: 'application/json' }, credentials: 'same-origin' });
                if (!res.ok) return;
                const json = (await res.json()) as { batches: Batch[] };
                setBatches(json.batches);
                if (!json.batches.some((b) => b.status === 'queued' || b.status === 'running')) {
                    router.reload();
                }
            } catch {
                /* abaikan, coba lagi pada putaran berikutnya */
            }
        }, 3000);
        return () => clearInterval(t);
    }, [active, base]);

    const isAward = category.startsWith('award:');
    const awardTitle = isAward ? category.slice(6) : '';
    const realCategory = isAward ? 'khusus' : category;
    const cat = categories.find((c) => c.key === realCategory);
    const needle = q.trim().toLowerCase();
    const shown = needle ? rows.filter((r) => `${r.name} ${r.code} ${r.email ?? ''}`.toLowerCase().includes(needle)) : rows;
    const shownSelectable = shown.filter(selectable);
    const allChecked = shownSelectable.length > 0 && shownSelectable.every((r) => picked.has(r.key));
    const chosen = rows.filter((r) => selectable(r) && picked.has(r.key));
    const count = chosen.length;
    const manualCategory = ['juri', 'panitia', 'pemateri', 'moderator', 'khusus'].includes(realCategory);

    const toggle = (key: string) =>
        setPicked((prev) => {
            const next = new Set(prev);
            if (next.has(key)) next.delete(key);
            else next.add(key);
            return next;
        });

    const toggleAll = () =>
        setPicked((prev) => {
            const next = new Set(prev);
            shownSelectable.forEach((r) => (allChecked ? next.delete(r.key) : next.add(r.key)));
            return next;
        });

    const start = () => {
        if (!templateId || count === 0) return;
        setBusy(true);
        router.post(
            `${base}/terbitkan`,
            { category: realCategory, template_id: Number(templateId), keys: chosen.map((r) => r.key) },
            { preserveScroll: true, onFinish: () => setBusy(false) },
        );
    };

    const openAdd = () => {
        setForm((f) => ({ ...f, category: realCategory, award_title: isAward ? awardTitle : f.award_title }));
        setShowAdd(true);
    };

    const pickExtra = (key: string) => {
        setExtra((e) => (e.includes(key) ? e : [...e, key]));
        setCategory(key);
        setQ('');
        setMenuOpen(false);
        setForm((f) => ({ ...f, category: key }));
        setShowAdd(true);
        window.setTimeout(() => document.getElementById('form-tambah-penerima')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
    };

    const addRecipient = () => {
        setAdding(true);
        router.post(`${base}/terbitkan/penerima`, form, {
            preserveScroll: true,
            onSuccess: () => {
                setCategory(form.category === 'khusus' && form.award_title.trim() ? 'award:' + form.award_title.trim() : form.category);
                setForm({ ...form, name: '', email: '' });
            },
            onFinish: () => setAdding(false),
        });
    };

    const centerTab = (key: string) => {
        const el = document.querySelector<HTMLElement>('[data-tab="' + key.replace(/"/g, '\\"') + '"]');
        const box = el?.closest<HTMLElement>('.overflow-x-auto');
        if (!el || !box) return;
        const left = box.scrollLeft + el.getBoundingClientRect().left - box.getBoundingClientRect().left - box.clientWidth / 2 + el.clientWidth / 2;
        box.scrollTo({ left, behavior: 'smooth' });
    };

    const createAward = () => {
        const t = newName.trim().replace(/\s+/g, ' ');
        if (t === '') { setNewErr('Isi nama kategori.'); return; }
        if (t.length > 150) { setNewErr('Maksimal 150 karakter.'); return; }
        if (categories.some((c) => c.label.toLowerCase() === t.toLowerCase())) { setNewErr('Nama ini sudah dipakai kategori bawaan. Pilih dari daftar bawaan.'); return; }
        if (awardTitles.some((x) => x.toLowerCase() === t.toLowerCase())) { setNewErr('Kategori ini sudah ada.'); return; }
        setNewErr('');
        setNewName('');
        setLocalAwards((a) => [...a, t]);
        window.setTimeout(() => centerTab('award:' + t), 60);
        setCategory('award:' + t);
        setQ('');
        setMenuOpen(false);
        setForm((f) => ({ ...f, category: 'khusus', award_title: t }));
        setShowAdd(true);
        window.setTimeout(() => document.getElementById('form-tambah-penerima')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
    };

    const removeTab = (key: string, kind: 'base' | 'extra' | 'award') => {
        if (kind === 'extra') {
            setExtra((e) => e.filter((k) => k !== key));
            if (category === key) setCategory(visible[0]?.key ?? 'peserta');
            return;
        }
        if (kind !== 'award') return;
        const title = key.slice(6);
        const list = recipients.filter((r) => awardOf(r) === title);
        if (list.some((r) => r.status !== 'belum')) {
            window.alert(`Kategori "${title}" tidak bisa dihapus karena ada penerimanya yang sertifikatnya sudah diproses atau terbit.`);
            return;
        }
        if (!window.confirm(list.length > 0 ? `Hapus kategori "${title}" beserta ${list.length} penerimanya?` : `Hapus kategori "${title}"?`)) return;
        const ids = list.map((r) => r.manual_id).filter((x): x is number => x !== null);
        const finish = () => {
            setLocalAwards((a) => a.filter((x) => x !== title));
            if (category === key) setCategory(visible[0]?.key ?? 'peserta');
        };
        const next = (i: number) => {
            if (i >= ids.length) { finish(); return; }
            router.delete(`${base}/terbitkan/penerima/${ids[i]}`, { preserveScroll: true, onSuccess: () => next(i + 1) });
        };
        next(0);
    };

    const removeRecipient = (r: Rec) => {
        if (r.manual_id === null || !window.confirm(`Hapus ${r.name} dari daftar penerima?`)) return;
        router.delete(`${base}/terbitkan/penerima/${r.manual_id}`, { preserveScroll: true });
    };

    const noHistory = batches.length === 0 && recent.length === 0;

    return (
        <PanelLayout title="Terbitkan Sertifikat">
            <div className="space-y-3 pb-24 md:space-y-6 md:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <a
                        href={base}
                        onClick={(e) => { e.preventDefault(); router.visit(base); }}
                        className="group inline-flex h-10 items-center gap-2 rounded-full border border-slate-200 bg-white pl-2 pr-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
                    >
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-100 text-indigo-600 transition group-hover:-translate-x-0.5">
                            <ArrowLeft size={14} />
                        </span>
                        Kembali ke Sertifikat Digital
                    </a>
                    <a
                        href={`${base}/desain`}
                        onClick={(e) => { e.preventDefault(); router.visit(`${base}/desain`); }}
                        aria-label="Buka desainer" title="Buka desainer" className="inline-flex h-10 w-10 shrink-0 items-center justify-center gap-2 rounded-full border border-slate-200 bg-white text-sm hover:bg-slate-50 sm:w-auto sm:px-4 md:h-auto md:rounded-xl md:px-3 md:py-2 dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/5"
                    >
                        <Palette className="h-4 w-4" /><span className="hidden sm:inline">Buka desainer</span>
                    </a>
                </div>

                {queue === 'sync' && (
                    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 md:p-4">
                        Antrean masih berjalan serentak (sync), sehingga penerbitan massal dikerjakan saat Anda menunggu dan bisa terputus. Ubah QUEUE_CONNECTION ke database dan jalankan worker.
                    </div>
                )}

                <div className={card}>
                    <h2 className="mb-4 text-[17px] font-semibold md:text-base">Terbitkan sertifikat</h2>
                    {templates.length === 0 ? (
                        <p className="text-sm text-slate-600 dark:text-slate-300">Belum ada template. Buat dan simpan template di desainer dahulu.</p>
                    ) : (
                        <div className="space-y-5">
                            <section>
                                {step(1, 'Pilih penerima')}

                                {/* Tab kategori penerima */}
                                <div className="-mx-3 overflow-x-auto px-3 pb-1 [scrollbar-width:none] md:mx-0 md:overflow-visible md:px-0">
                                    <div role="tablist" className="inline-flex items-center gap-1 rounded-full bg-slate-100 p-1 dark:bg-white/10">
                                        {tabs.map((t) => {
                                            const on = category === t.key;
                                            const canRemove = t.kind === 'award' || (t.kind === 'extra' && recipients.every((r) => !inTab(r, t.key)));
                                            return (
                                                <div key={t.key} className={`inline-flex h-11 shrink-0 items-center rounded-full transition md:h-9 ${on ? 'bg-white shadow-sm dark:bg-slate-900' : ''}`}>
                                                    <button
                                                        type="button"
                                                        role="tab"
                                                        data-tab={t.key}
                                                        aria-selected={on}
                                                        onClick={() => { setCategory(t.key); setQ(''); centerTab(t.key); }}
                                                        className={`inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-full pl-4 md:h-9 text-sm font-semibold ${canRemove ? 'pr-1' : 'pr-4'} ${on ? 'text-indigo-700 dark:text-indigo-300' : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'}`}
                                                    >
                                                        {t.label}
                                                        <span className={`rounded-full px-2 py-0.5 text-[11px] ${on ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200' : 'bg-white/70 text-slate-500 dark:bg-white/10'}`}>{tabCount(t.key)}</span>
                                                    </button>
                                                    {canRemove && (
                                                        <button
                                                            type="button"
                                                            aria-label={`Hapus kategori ${t.label}`}
                                                            title={t.kind === 'award' ? 'Hapus kategori' : 'Sembunyikan tab'}
                                                            onClick={() => removeTab(t.key, t.kind)}
                                                            className="mr-1 inline-flex h-9 w-9 items-center justify-center rounded-full md:h-6 md:w-6 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                                        >
                                                            <X className="h-3.5 w-3.5" />
                                                        </button>
                                                    )}
                                                </div>
                                            );
                                        })}
                                        <button
                                            type="button"
                                            aria-label="Tambah kategori penerima"
                                            title="Tambah kategori"
                                            aria-expanded={menuOpen}
                                            onClick={() => setMenuOpen((v) => !v)}
                                            className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition md:h-9 md:w-9 ${menuOpen ? 'bg-white text-indigo-700 shadow-sm dark:bg-slate-900' : 'text-slate-500 hover:bg-white hover:text-indigo-700 dark:hover:bg-slate-900'}`}
                                        >
                                            <Plus className={`h-4 w-4 transition ${menuOpen ? 'rotate-45' : ''}`} />
                                        </button>
                                    </div>
                                </div>
                                {menuOpen && (
                                    <div className="mt-2 space-y-3 rounded-2xl border border-dashed border-slate-300 p-3 dark:border-white/20">
                                        {addable.length > 0 && (
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="text-xs font-medium text-slate-500">Kategori bawaan:</span>
                                                {addable.map((c) => (
                                                    <button
                                                        key={c.key}
                                                        type="button"
                                                        onClick={() => pickExtra(c.key)}
                                                        className="inline-flex h-11 items-center gap-1.5 rounded-full border md:h-9 border-slate-200 bg-white px-3 text-sm font-medium hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-white/10 dark:bg-white/5"
                                                    >
                                                        <Plus className="h-3.5 w-3.5" /> {c.label}
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                        <div>
                                            <label className="mb-1 block text-xs font-medium text-slate-500">Atau buat kategori sendiri</label>
                                            <div className="flex flex-col gap-2 sm:flex-row">
                                                <input
                                                    className={field + ' !text-base md:!text-sm'}
                                                    value={newName}
                                                    maxLength={150}
                                                    placeholder="Contoh: Juara Harapan 1, Best Costume"
                                                    onChange={(e) => { setNewName(e.target.value); setNewErr(''); }}
                                                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); createAward(); } }}
                                                />
                                                <button
                                                    type="button"
                                                    onClick={createAward}
                                                    disabled={newName.trim() === ''}
                                                    className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-slate-900 md:h-10 px-5 text-sm font-medium text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-slate-900"
                                                >
                                                    <Plus className="h-4 w-4" /> Buat
                                                </button>
                                            </div>
                                            {newErr && <p className="mt-1 text-xs text-red-600">{newErr}</p>}
                                            <p className="mt-1 text-xs text-slate-500">Nama ini tercetak di sertifikat sebagai nama kategori penerima.</p>
                                        </div>
                                    </div>
                                )}
                                <p className="mt-2 text-xs text-slate-500">
                                    {category === 'peserta'
                                        ? ''
                                        : manualCategory
                                          ? 'Kategori ini ditambahkan manual lewat tombol Tambah penerima.'
                                          : 'Penerima kategori ini muncul otomatis, atau tambahkan manual.'}
                                </p>

                                {rows.length > 0 ? (
                                    <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 dark:border-white/10">
                                        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 bg-slate-50/70 p-3 dark:border-white/10 dark:bg-white/5">
                                            <label className="flex items-center gap-2 text-sm font-medium">
                                                <input type="checkbox" className="h-4 w-4 accent-indigo-600" checked={allChecked} disabled={shownSelectable.length === 0} onChange={toggleAll} />
                                                Pilih semua
                                            </label>
                                            <span className="text-xs text-slate-500">{count} dipilih dari {rows.length}</span>
                                            <div className="relative ml-auto w-full sm:w-64">
                                                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                                <input className={`${field} pl-9`} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama, kode, atau email" />
                                            </div>
                                        </div>
                                        <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto dark:divide-white/10">
                                            {shown.length === 0 && <li className="px-4 py-4 text-sm text-slate-500">Tidak ada nama yang cocok.</li>}
                                            {shown.map((r) => {
                                                const st = ROW[r.status] ?? ROW.belum;
                                                const ok = selectable(r);
                                                const sub = [r.code, isAward ? null : r.detail, r.email].filter(Boolean).join(' · ');
                                                return (
                                                    <li key={r.key} className="flex items-center gap-3 px-3 py-2.5 text-sm hover:bg-slate-50/70 dark:hover:bg-white/5">
                                                        <input
                                                            type="checkbox"
                                                            className="h-4 w-4 shrink-0 accent-indigo-600"
                                                            disabled={!ok}
                                                            checked={ok && picked.has(r.key)}
                                                            onChange={() => toggle(r.key)}
                                                            aria-label={`Pilih ${r.name}`}
                                                        />
                                                        <span className="hidden h-9 w-9 shrink-0 place-items-center rounded-full bg-indigo-50 text-xs font-bold text-indigo-600 sm:grid dark:bg-indigo-500/20 dark:text-indigo-300">
                                                            {initials(r.name)}
                                                        </span>
                                                        <div className="min-w-0 flex-1">
                                                            <div className="truncate font-medium">{r.name}</div>
                                                            <div className="truncate text-xs text-slate-500">{sub}</div>
                                                        </div>
                                                        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${st.cls}`}>{st.text}</span>
                                                        {r.manual_id !== null && r.status === 'belum' && (
                                                            <button type="button" onClick={() => removeRecipient(r)} className="shrink-0 rounded-full p-1 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label={`Hapus ${r.name}`}>
                                                                <X className="h-4 w-4" />
                                                            </button>
                                                        )}
                                                    </li>
                                                );
                                            })}
                                        </ul>
                                    </div>
                                ) : (
                                    <div className="mt-4 flex flex-col items-center gap-2 rounded-2xl border border-dashed border-slate-300 px-4 py-8 text-center dark:border-white/20">
                                        <Users className="h-8 w-8 text-slate-300" />
                                        <p className="text-sm text-slate-500">
                                            {manualCategory ? `Belum ada ${(isAward ? awardTitle : cat?.label)?.toLowerCase() ?? 'penerima'}. Tambahkan namanya satu per satu.` : 'Belum ada penerima di kategori ini.'}
                                        </p>
                                    </div>
                                )}
                                {errors.recipient && <p className="mt-2 text-sm text-red-600">{errors.recipient}</p>}

                                <button type="button" onClick={openAdd} className="mt-3 inline-flex h-10 items-center gap-1.5 rounded-full border border-slate-200 px-4 text-sm font-medium hover:bg-slate-50 md:h-auto md:py-1.5 dark:border-white/10 dark:hover:bg-white/5">
                                    <Plus className="h-4 w-4" /> Tambah penerima
                                </button>

                                {showAdd && (
                                    <div id="form-tambah-penerima" className="mt-3 grid gap-3 rounded-2xl border border-dashed border-slate-300 p-3 sm:grid-cols-2 dark:border-white/20">
                                        <div>
                                            <label className="mb-1 block text-xs font-medium text-slate-500">Sebagai</label>
                                            <select className={select} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                                                {categories.filter((c) => c.key !== 'peserta').map((c) => (
                                                    <option key={c.key} value={c.key}>{c.label}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="mb-1 block text-xs font-medium text-slate-500">Nama lengkap</label>
                                            <input className={field} value={form.name} maxLength={150} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Nama di sertifikat" />
                                            {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name}</p>}
                                        </div>
                                        <div>
                                            <label className="mb-1 block text-xs font-medium text-slate-500">Email (opsional)</label>
                                            <input className={field} type="email" value={form.email} maxLength={255} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="Untuk kirim notifikasi" />
                                            {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
                                        </div>
                                        {form.category === 'khusus' && (
                                            <div>
                                                <label className="mb-1 block text-xs font-medium text-slate-500">Judul penghargaan</label>
                                                <input className={field} value={form.award_title} maxLength={150} onChange={(e) => setForm({ ...form, award_title: e.target.value })} placeholder="Contoh: Peserta Terfavorit" />
                                            </div>
                                        )}
                                        <div className="flex gap-2 sm:col-span-2">
                                            <button type="button" disabled={adding || form.name.trim() === ''} onClick={addRecipient} className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-slate-900 px-5 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50 md:h-auto md:rounded-xl md:py-2 dark:bg-white dark:text-slate-900">
                                                {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Simpan penerima
                                            </button>
                                            <button type="button" onClick={() => setShowAdd(false)} className="inline-flex h-10 items-center rounded-full px-4 text-sm text-slate-600 hover:bg-slate-100 md:h-auto md:py-2 dark:text-slate-300 dark:hover:bg-white/10">
                                                Tutup
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </section>

                            {/* Bilah aksi: template + tombol terbitkan, selalu terlihat saat daftar panjang */}
                            <section className="md:sticky md:bottom-3 md:z-10 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur md:p-4 dark:border-white/10 dark:bg-slate-900/95">
                                <div className="flex flex-col gap-3 md:flex-row md:items-end">
                                    <div className="md:max-w-sm md:flex-1">
                                        <label className="mb-1 block text-xs font-medium text-slate-500">Template sertifikat</label>
                                        <select className={select} value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
                                            {templates.map((t) => (
                                                <option key={t.id} value={t.id}>
                                                    {t.name} ({t.orientation === 'portrait' ? 'tegak' : 'mendatar'})
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={start}
                                        disabled={busy || active || count === 0 || !templateId}
                                        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-indigo-600 px-6 text-sm font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 md:h-10 md:w-auto md:rounded-xl"
                                    >
                                        {busy || active ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                                        Terbitkan {count} sertifikat
                                    </button>
                                </div>
                                {errors.template_id && <p className="mt-2 text-sm text-red-600">{errors.template_id}</p>}
                                {errors.category && <p className="mt-2 text-sm text-red-600">{errors.category}</p>}
                                {cat && cat.failed > 0 && (
                                    <p className="mt-2 text-sm text-red-600">{cat.failed} sertifikat gagal. Tekan Terbitkan lagi untuk mengulang, nomor yang sama dipakai kembali.</p>
                                )}
                                <p className="mt-2 text-xs text-slate-500">
                                    Hanya nama yang dicentang yang diproses. Yang sudah terbit atau dicabut tidak dibuat ulang, dan menekan tombol dua kali tidak menggandakan sertifikat.
                                </p>
                            </section>
                        </div>
                    )}
                </div>

                <div className={card}>
                    <h2 className="mb-3 text-[17px] font-semibold md:mb-4 md:text-base">Riwayat penerbitan</h2>
                    {noHistory && <p className="text-sm text-slate-500">Belum ada penerbitan.</p>}

                    {batches.length > 0 && (
                        <div className="space-y-2 md:space-y-3">
                            {batches.map((b) => {
                                const pct = b.total ? Math.round(((b.done + b.failed) / b.total) * 100) : 0;
                                const st = BATCH[b.status] ?? BATCH.queued;
                                return (
                                    <div key={b.id} className="rounded-2xl border border-slate-200 p-3 md:p-4 dark:border-white/10">
                                        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                                            <span className="font-medium">{b.category}</span>
                                            <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${st.cls}`}>{st.text}</span>
                                        </div>
                                        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                                            <div className="h-full rounded-full bg-indigo-500 transition-all" style={{ width: `${pct}%` }} />
                                        </div>
                                        <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-slate-500">
                                            <span>{b.done} terbit · {b.failed} gagal · dari {b.total}</span>
                                            <span>{fmt(b.finished_at ?? b.created_at)}</span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    {recent.length > 0 && (
                        <>
                            <h3 className="mt-5 mb-1 text-sm font-semibold">Sertifikat terbit terbaru</h3>
                            <ul className="divide-y divide-slate-100 dark:divide-white/10">
                                {recent.map((r) => (
                                    <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5 text-sm md:py-2">
                                        <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                                            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                                            <span className="font-medium">{r.name}</span>
                                            <span className="w-full pl-6 text-[11px] text-slate-600 md:w-auto md:pl-0 md:text-sm md:text-slate-500 dark:text-slate-300">{r.category} · {r.number}</span>
                                        </span>
                                        <a href={`${base}/berkas/${r.id}`} className="inline-flex h-10 items-center gap-1 text-indigo-600 hover:underline md:h-auto">
                                            <Download className="h-4 w-4" /> Unduh
                                        </a>
                                    </li>
                                ))}
                            </ul>
                        </>
                    )}
                </div>
            </div>
        </PanelLayout>
    );
}
