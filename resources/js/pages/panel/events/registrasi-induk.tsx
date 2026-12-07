import PanelLayout from '@/components/panel/panel-layout';
import RegistrasiIndukMobile from '@/components/mobile/pages/registrasi-induk-mobile';
import { usePhone } from '@/components/mobile/use-phone';
import { Link, router, usePage } from '@inertiajs/react';
import { ArrowDown, ArrowUp, Check, CheckCircle2, ChevronLeft, ChevronRight, Clock, Download, Layers, Paperclip, ScanLine, Plus, Search, Ticket, Trash2, Users, Wallet, X, ChevronsLeft, ChevronsRight } from 'lucide-react';
import RegistrationInfoCard from '@/components/panel/registration-info-card';
import { useMemo, useState } from 'react';

type FieldType = 'text' | 'textarea' | 'number' | 'select' | 'checkbox' | 'date' | 'file';

type Field = { key: string; label: string; type: FieldType; required: boolean; options: string[]; archived?: boolean; stage?: 'register' | 'after' };
type Item = { key?: string; label: string; type: FieldType; required: boolean; optionsText: string; stage: 'register' | 'after' };
type Sub = {
    id: number; title: string; ticket: boolean; fee: number; published: boolean; isTeam: boolean; quota: number | null;
    fields: Field[]; formChoice?: string | null; message: string; count: number; summary: { orders: number; sold: number; pending: number }; net?: number;
};
type Row = {
    kind: 'form' | 'tiket'; id: number | null; sub_id: number; sub: string; reg_id: string | null; name: string; email: string; phone: string | null;
    school: string | null; category: string | null; status: string; amount: number; proof: boolean; note: string | null; at: string; followup_done: boolean;
    teams: { name: string; category: string | null; pid?: string | null }[]; answers: Record<string, unknown>; is_team?: boolean; members_ok?: number | null; members_size?: number | null;
    order: string | null; buyer: string | null; type: string | null; code: string | null; contact: string | null; support: string | null;
};
type TeamMember = { no: number; name: string; email: string; phone: string | null; role: string };
type TeamCard = { id: number; name: string; code: string | null; sub: string | null; category: string | null; school: string | null; accepted: number; size: number; members: TeamMember[] };
type Props = { subs: Sub[]; rows: Row[]; participants?: ResponseRow[]; teams?: TeamCard[]; form: { fields: Field[]; sentAt: string | null; message: string } };

const selectArrow = { backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20' fill='none' stroke='%2364748b' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m5 8 5 5 5-5'/%3E%3C/svg%3E\")", backgroundRepeat: 'no-repeat', backgroundPosition: 'right 0.75rem center', backgroundSize: '1rem' } as const;

const td = 'border-b border-r border-slate-100 px-3 py-2.5 align-middle last:border-r-0 dark:border-white/10';

const selH = { height: 42, paddingTop: 0, paddingBottom: 0 } as const;

const pgIcon = 'inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30 dark:text-slate-300 dark:hover:bg-white/10';

const pgNum = (on: boolean) => `inline-flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-xs font-extrabold ${on ? 'bg-indigo-700 text-white' : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10'}`;

const PER_PAGE_OPTIONS = [10, 15, 25, 50];

const PER_PAGE = 25;
const TYPES: { value: FieldType; label: string }[] = [
    { value: 'text', label: 'Teks pendek' },
    { value: 'textarea', label: 'Teks panjang' },
    { value: 'number', label: 'Angka' },
    { value: 'select', label: 'Pilihan (dropdown)' },
    { value: 'checkbox', label: 'Pilihan ganda (centang)' },
    { value: 'date', label: 'Tanggal' },
    { value: 'file', label: 'Unggah file / foto' },
];
const STATUS: Record<string, { label: string; style: string }> = {
    menunggu: { label: 'Menunggu verifikasi', style: 'bg-amber-100 text-amber-800' },
    terdaftar: { label: 'Terdaftar', style: 'bg-emerald-100 text-emerald-800' },
    ditolak: { label: 'Ditolak', style: 'bg-rose-100 text-rose-800' },
    batal: { label: 'Dibatalkan', style: 'bg-slate-200 text-slate-700' },
};
const needsOptions = (t: FieldType) => t === 'select' || t === 'checkbox';
const toItems = (fs: Field[]): Item[] =>
    fs.filter((f) => !f.archived).map((f) => ({ key: f.key, label: f.label, type: f.type, required: f.required, optionsText: (f.options ?? []).join('\n'), stage: 'after' }));
const rupiah = (n: number) => 'Rp' + new Intl.NumberFormat('id-ID').format(n);

const card = 'rounded-3xl border border-white/70 bg-white/80 shadow-sm backdrop-blur dark:border-white/10 dark:bg-white/5';
const field = 'rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30 dark:border-white/10 dark:bg-white/5';
const iconBtn = 'rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-white/10';
const th = 'border-b border-r border-slate-200 px-3 py-2.5 text-xs font-extrabold text-slate-700 last:border-r-0 dark:border-white/10 dark:text-slate-200';
const pill = 'whitespace-nowrap rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700 dark:bg-white/10 dark:text-indigo-200';

type ResponseRow = { key: string; name: string; email: string; sub: string | null; team: string | null; school: string | null; answers: Record<string, unknown> };

const hasVal = (v: unknown) => !(v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0));
const showVal = (v: unknown) => {
    if (Array.isArray(v)) return v.join(', ');
    if (v && typeof v === 'object') return (v as { name?: string }).name ?? 'Berkas';
    return v == null ? '' : String(v);
};

function FormPublish({ url, fields, rows, sentAt }: { url: string; fields: Field[]; rows: ResponseRow[]; sentAt: string | null }) {
    const [busy, setBusy] = useState(false);
    const cols = fields.filter((f) => !f.archived);
    const required = cols.filter((f) => f.required);
    const filled = (r: ResponseRow) => (required.length ? required.every((f) => hasVal(r.answers[f.key])) : cols.some((f) => hasVal(r.answers[f.key])));
    const done = rows.filter(filled).length;
    const hasTeam = rows.some((r) => !!r.team);
    const canSend = cols.length > 0 && rows.length > 0;
    const send = () => {
        const msg = sentAt
            ? `Kirim ulang pengingat ke peserta yang belum mengisi (${rows.length - done} orang)?`
            : `Kirim form ini ke ${rows.length} peserta yang sudah disetujui? Peserta yang disetujui berikutnya otomatis menerima notifikasi.`;
        if (!confirm(msg)) return;
        router.post(url, {}, {
            preserveScroll: true,
            onStart: () => setBusy(true),
            onFinish: () => setBusy(false),
            onError: (e) => window.alert(Object.values(e)[0] ?? 'Gagal mengirim.'),
        });
    };

    return (
        <div className="order-last space-y-4">
            <div className={`${card} flex flex-wrap items-center gap-4 p-5`}>
                <div className="min-w-0 flex-1">
                    <h3 className="text-base font-extrabold">Kirim form ke peserta</h3>
                    <p className="mt-1 text-sm text-slate-500">
                        {cols.length === 0
                            ? 'Tambahkan minimal satu kolom lalu simpan form. Setelah itu form bisa dikirim ke peserta.'
                            : 'Simpan form dulu bila ada perubahan, lalu kirim. Peserta yang sudah disetujui menerima notifikasi untuk mengisinya. Pada lomba tim, setiap anggota mengisi datanya sendiri.'}
                        {cols.length > 0 && (sentAt ? ` Terakhir dikirim ${sentAt}.` : ' Form belum dikirim.')}
                    </p>
                </div>
                <button type="button" onClick={send} disabled={busy || !canSend} className="rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-2.5 text-sm font-bold text-white shadow hover:opacity-90 disabled:opacity-50">
                    {busy ? 'Mengirim...' : sentAt ? 'Kirim ulang ke yang belum isi' : 'Kirim ke peserta'}
                </button>
            </div>
            {sentAt && (
                <div className={`${card} overflow-hidden`}>
                    <div className="flex flex-wrap items-center justify-between gap-2 p-5">
                        <h3 className="text-base font-extrabold">Jawaban peserta</h3>
                        <span className="text-sm font-semibold text-slate-500">{done} dari {rows.length} sudah mengisi</span>
                    </div>
                    {rows.length === 0 ? (
                        <p className="border-t border-slate-200 px-5 py-10 text-center text-sm font-semibold text-slate-500 dark:border-white/10">Belum ada peserta yang disetujui.</p>
                    ) : (
                        <div className="overflow-x-auto border-t border-slate-200 dark:border-white/10">
                            <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                                <thead className="bg-slate-50 dark:bg-white/5">
                                    <tr>
                                        <th className={`${th} whitespace-nowrap`}>Peserta</th>
                                        {hasTeam && <th className={`${th} whitespace-nowrap`}>Tim</th>}
                                        <th className={`${th} whitespace-nowrap`}>Instansi</th>
                                        <th className={`${th} whitespace-nowrap`}>Sub-event</th>
                                        <th className={`${th} whitespace-nowrap`}>Status isi</th>
                                        {cols.map((f) => <th key={f.key} className={`${th} whitespace-nowrap`}>{f.label}</th>)}
                                    </tr>
                                </thead>
                                <tbody>
                                    {rows.map((r) => (
                                        <tr key={r.key} className="align-top">
                                            <td className={td}>
                                                <div className="font-extrabold">{r.name}</div>
                                                <div className="text-xs text-slate-500">{r.email}</div>
                                            </td>
                                            {hasTeam && <td className={`${td} whitespace-nowrap font-semibold`}>{r.team ?? '-'}</td>}
                                            <td className={td}>{r.school ?? '-'}</td>
                                            <td className={`${td} whitespace-nowrap`}>{r.sub ?? '-'}</td>
                                            <td className={`${td} whitespace-nowrap`}>
                                                <span className={`rounded-full px-3 py-1 text-xs font-bold ${filled(r) ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>{filled(r) ? 'Sudah isi' : 'Belum isi'}</span>
                                            </td>
                                            {cols.map((f) => <td key={f.key} className={td}>{showVal(r.answers[f.key])}</td>)}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

function TeamManagement({ teams, parentId }: { teams: TeamCard[]; parentId: number | string }) {
    const [q, setQ] = useState('');
    const [page, setPage] = useState(1);
    const [perPage, setPerPage] = useState(10);
    const [fo, setFo] = useState(false);
    const [fSub, setFSub] = useState('');
    const [fCat, setFCat] = useState('');
    const [fDone, setFDone] = useState('');
    const subOpts = Array.from(new Set(teams.map((t) => t.sub).filter(Boolean) as string[]));
    const catOpts = Array.from(new Set(teams.map((t) => t.category).filter(Boolean) as string[]));
    const nFilter = (fSub ? 1 : 0) + (fCat ? 1 : 0) + (fDone ? 1 : 0);
    const k = q.trim().toLowerCase();
    const list = teams.filter((t) => (!fSub || t.sub === fSub) && (!fCat || t.category === fCat) && (!fDone || (fDone === 'lengkap') === (t.accepted >= t.size)) && (!k || [t.name, t.sub ?? '', t.school ?? '', t.code ?? '', ...t.members.flatMap((m) => [m.name, m.email])].some((v) => v.toLowerCase().includes(k))));
    const pages = Math.max(1, Math.ceil(list.length / perPage));
    const pg = Math.min(page, pages);
    const view = list.slice((pg - 1) * perPage, pg * perPage);
    const start = (pg - 1) * perPage;

    return (
        <div className={`${card} overflow-hidden`}>
            <div className="flex flex-wrap items-center gap-3 p-4">
                <h3 className="mr-auto text-lg font-bold">Manajemen Tim <span className="text-sm font-semibold text-slate-500">({list.length})</span></h3>
                <div className="relative">
                    <button type="button" onClick={() => setFo((v) => !v)} aria-expanded={fo} className={`${field} inline-flex h-[42px] items-center gap-2 font-bold`}>
                        Filter
                        {nFilter > 0 && <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-indigo-700 px-1.5 text-[11px] font-extrabold text-white">{nFilter}</span>}
                    </button>
                    {fo && (
                        <>
                            <div className="fixed inset-0 z-10" onClick={() => setFo(false)} />
                            <div className="absolute right-0 top-full z-20 mt-2 w-72 space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xl dark:border-white/10 dark:bg-slate-900">
                                {subOpts.length > 1 && (
                                    <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-500">Sub-event
                                        <select value={fSub} onChange={(e) => { setFSub(e.target.value); setPage(1); }} className={`${field} mt-1 w-full normal-case tracking-normal`}>
                                            <option value="">Semua sub-event</option>
                                            {subOpts.map((x) => <option key={x} value={x}>{x} · {teams.filter((t) => t.sub === x).length}</option>)}
                                        </select>
                                    </label>
                                )}
                                {catOpts.length > 1 && (
                                    <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-500">Kategori
                                        <select value={fCat} onChange={(e) => { setFCat(e.target.value); setPage(1); }} className={`${field} mt-1 w-full normal-case tracking-normal`}>
                                            <option value="">Semua kategori</option>
                                            {catOpts.map((x) => <option key={x} value={x}>{x} · {teams.filter((t) => t.category === x).length}</option>)}
                                        </select>
                                    </label>
                                )}
                                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-500">Kelengkapan
                                    <select value={fDone} onChange={(e) => { setFDone(e.target.value); setPage(1); }} className={`${field} mt-1 w-full normal-case tracking-normal`}>
                                        <option value="">Semua</option>
                                        <option value="lengkap">Tim lengkap · {teams.filter((t) => t.accepted >= t.size).length}</option>
                                        <option value="menunggu">Menunggu anggota · {teams.filter((t) => t.accepted < t.size).length}</option>
                                    </select>
                                </label>
                                <div className="flex items-center justify-between pt-1">
                                    <button type="button" onClick={() => { setFSub(''); setFCat(''); setFDone(''); setPage(1); }} className="text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200">Reset</button>
                                    <button type="button" onClick={() => setFo(false)} className="rounded-lg bg-indigo-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-800">Selesai</button>
                                </div>
                            </div>
                        </>
                    )}
                </div>
                <a href={`/panel/event/${parentId}/registrasi/export-tim`} className="inline-flex items-center gap-2 rounded-xl bg-indigo-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-800"><Download className="h-4 w-4" /> Ekspor Excel</a>
                <div className="relative min-w-[220px]">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Cari tim, anggota, atau sekolah" className={`${field} w-full pl-9`} />
                </div>
            </div>
            {list.length === 0 ? (
                <p className="border-t border-slate-200 px-5 py-12 text-center text-sm font-semibold text-slate-500 dark:border-white/10">{teams.length === 0 ? 'Belum ada tim yang disetujui.' : 'Tidak ada tim yang cocok.'}</p>
            ) : (
                <div className="overflow-x-auto border-t border-slate-200 dark:border-white/10">
                    <table className="w-full min-w-[960px] border-collapse text-left text-sm">
                        <thead className="bg-slate-50 dark:bg-white/5">
                            <tr>
                                <th className={`${th} w-12`}>No</th>
                                <th className={`${th} whitespace-nowrap`}>ID tim</th>
                                <th className={`${th} whitespace-nowrap`}>Nama tim</th>
                                <th className={`${th} whitespace-nowrap`}>Sub-event</th>
                                <th className={`${th} whitespace-nowrap`}>Kategori</th>
                                <th className={`${th} whitespace-nowrap`}>Sekolah / instansi</th>
                                <th className={`${th} whitespace-nowrap`}>Anggota</th>
                                <th className={`${th} whitespace-nowrap`}>Kelengkapan</th>
                            </tr>
                        </thead>
                        <tbody>
                            {view.map((t, i) => {
                                const full = t.accepted >= t.size;
                                return (
                                    <tr key={t.id} className="align-top">
                                        <td className={td}>{start + i + 1}</td>
                                        <td className={`${td} whitespace-nowrap font-mono text-[13px] font-bold text-indigo-700 dark:text-indigo-300`}>{t.code ?? '-'}</td>
                                        <td className={`${td} font-extrabold`}>{t.name}</td>
                                        <td className={`${td} whitespace-nowrap`}>{t.sub ?? '-'}</td>
                                        <td className={td}>{t.category ? <span className={pill}>{t.category}</span> : '-'}</td>
                                        <td className={td}>{t.school ?? '-'}</td>
                                        <td className={td}>
                                            {t.members.map((m) => (
                                                <div key={m.no} className="py-0.5">
                                                    <span className="font-semibold">{m.no}. {m.name}</span>
                                                    <span className="ml-2 text-xs text-slate-500">{m.role}</span>
                                                    <div className="text-xs text-slate-500">{[m.email, m.phone].filter(Boolean).join(' · ')}</div>
                                                </div>
                                            ))}
                                        </td>
                                        <td className={`${td} whitespace-nowrap`}>
                                            <span className={`rounded-full px-3 py-1 text-xs font-bold ${full ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                                                {full ? 'Tim lengkap' : 'Menunggu anggota'} · {t.accepted}/{t.size}
                                            </span>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
            {list.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 dark:border-white/10">
                    <span className="text-xs font-bold text-slate-500">{list.length} tim</span>
                    <div className="flex flex-wrap items-center gap-1">
                        <button type="button" className={pgIcon} disabled={pg <= 1} onClick={() => setPage(1)} aria-label="Halaman pertama"><ChevronsLeft className="h-4 w-4" /></button>
                        <button type="button" className={pgIcon} disabled={pg <= 1} onClick={() => setPage(pg - 1)} aria-label="Sebelumnya"><ChevronLeft className="h-4 w-4" /></button>
                        {Array.from({ length: Math.min(5, pages) }, (_, n) => Math.max(1, Math.min(pg - 2, pages - 4)) + n).map((n) => (
                            <button key={n} type="button" onClick={() => setPage(n)} className={pgNum(n === pg)} aria-current={n === pg ? 'page' : undefined}>{n}</button>
                        ))}
                        <button type="button" className={pgIcon} disabled={pg >= pages} onClick={() => setPage(pg + 1)} aria-label="Berikutnya"><ChevronRight className="h-4 w-4" /></button>
                        <button type="button" className={pgIcon} disabled={pg >= pages} onClick={() => setPage(pages)} aria-label="Halaman terakhir"><ChevronsRight className="h-4 w-4" /></button>
                        <select value={perPage} onChange={(e) => { setPerPage(Number(e.target.value)); setPage(1); }} className={`${field} ml-2 py-1.5`} aria-label="Baris per halaman">
                            {PER_PAGE_OPTIONS.map((n) => <option key={n} value={n}>{n} per halaman</option>)}
                        </select>
                    </div>
                </div>
            )}
        </div>
    );
}

function TeamProgress({ r }: { r: Row }) {
    if (r.status !== 'terdaftar' || !r.members_size) return null;
    const ok = r.members_ok === r.members_size;
    return (
        <div className={`mt-1 text-xs font-semibold ${ok ? 'text-emerald-600' : 'text-amber-600'}`}>
            {ok ? 'Tim lengkap' : 'Menunggu anggota'} · {r.members_ok ?? 0}/{r.members_size}
        </div>
    );
}

export default function RegistrasiInduk({ subs, rows, form: formDef, participants = [], teams = [] }: Props) {
    const [sub, setSub] = useState('');
    const [tab, setTab] = useState<'data' | 'form'>('data');
    const [showTeams, setShowTeams] = useState(false);
    const [fo, setFo] = useState(false);
    const [q, setQ] = useState('');
    const [st, setSt] = useState('');
    const [tp, setTp] = useState('');
    const [cat, setCat] = useState('');
    const [page, setPage] = useState(1);
    const [perPage, setPerPage] = useState<number>((PER_PAGE_OPTIONS as readonly number[]).includes(PER_PAGE) ? PER_PAGE : PER_PAGE_OPTIONS[0]);
    const [items, setItems] = useState<Item[]>(() => toItems(formDef.fields));
    const [errors, setErrors] = useState<string[]>([]);
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);
    const phone = usePhone();

    const cur = subs.find((s) => String(s.id) === sub) ?? null;
    const mode: 'all' | 'ticket' | 'form' = !cur ? 'all' : cur.ticket ? 'ticket' : 'form';
    const parentId = usePage().url.match(/\/panel\/event\/(\d+)/)?.[1] ?? '';
    const scanId = cur ? String(cur.id) : parentId;

    const scoped = useMemo(() => rows.filter((r) => !sub || String(r.sub_id) === sub), [rows, sub]);
    const count = (s: string) => scoped.filter((r) => r.status === s).length;
    const open = (rs: Row[]) => rs.filter((r) => r.status !== 'ditolak' && r.status !== 'batal').length;
    const statuses = useMemo(() => Array.from(new Set(scoped.map((r) => r.status))), [scoped]);
    const catLabel = (r: Row) => {
        const c = r.category ?? '';
        if (!c) return '';
        const i = c.lastIndexOf(' - ');
        return r.kind === 'tiket' && i >= 0 ? c.slice(i + 3).trim() : c;
    };
    const cats = useMemo(() => {
        const m = new Map<string, number>();
        scoped.forEach((r) => { const l = catLabel(r); if (l) m.set(l, (m.get(l) ?? 0) + 1); });
        return Array.from(m, ([name, n]) => ({ name, n }));
    }, [scoped]);
    const catSel = cats.some((c) => c.name === cat) ? cat : '';
    const ticketTypes = useMemo(() => Array.from(new Set(scoped.map((r) => r.type).filter(Boolean) as string[])), [scoped]);

    const list = useMemo(() => {
        const k = q.trim().toLowerCase();
        return scoped.filter((r) =>
            (!st || r.status === st) &&
            (!tp || r.type === tp) &&
            (!catSel || catLabel(r) === catSel) &&
            (!k || [r.reg_id ?? '', r.name, r.email, r.phone ?? '', r.school ?? '', r.sub, r.category ?? '', r.buyer ?? '', r.order ?? '', r.code ?? '', ...r.teams.map((t) => t.name)].some((v) => v.toLowerCase().includes(k))),
        );
    }, [scoped, q, st, tp, catSel]);

    const pages = Math.max(1, Math.ceil(list.length / perPage));
    const pg = Math.min(page, pages);
    const view = list.slice((pg - 1) * perPage, pg * perPage);
    const from = list.length === 0 ? 0 : (pg - 1) * perPage + 1;
    const to = Math.min(pg * perPage, list.length);

    const shown = cur && !cur.ticket && !cur.isTeam ? cur.fields : [];
    const hasAfter = !!cur && cur.fields.some((f) => !f.archived && f.stage === 'after');
    const cell = (v: unknown) => (Array.isArray(v) ? v.join(', ') : v == null ? '' : String(v));
    const showAnswer = (r: Row, k: string) => {
        const v = r.answers[k];
        if (v && typeof v === 'object' && !Array.isArray(v) && (v as { file?: boolean }).file) {
            return (
                <a href={`/panel/event/${r.sub_id}/registrasi/berkas/${r.id}/${k}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-indigo-700 underline">
                    <Paperclip className="h-3.5 w-3.5" />{(v as { name: string }).name}
                </a>
            );
        }
        return cell(v);
    };

    const statCard = (label: string, value: string, note: string, Icon: typeof Users, bg: string, fg: string) => (
        <div key={label} className={`${card} flex items-center gap-4 p-5`}>
            <span className={`flex size-11 shrink-0 items-center justify-center rounded-2xl ${bg} ${fg}`}><Icon className="size-5" /></span>
            <div className="min-w-0">
                <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500">{label}</div>
                <div className="text-2xl font-extrabold">{value}</div>
                <div className="text-xs text-slate-500">{note}</div>
            </div>
        </div>
    );

    const renderStats = () => (
        <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 sm:gap-4">
            {statCard(cur?.isTeam ? 'Tim terdaftar' : 'Pendaftar', String(open(scoped)), cur?.quota ? `dari kuota ${cur.quota}` : sub ? 'sub-event ini' : 'dari semua sub-event', Users, 'bg-emerald-50 dark:bg-emerald-500/15', 'text-emerald-700 dark:text-emerald-300')}
            {statCard('Menunggu verifikasi', String(count('menunggu')), 'perlu ditinjau', Clock, 'bg-amber-50 dark:bg-amber-500/15', 'text-amber-700 dark:text-amber-300')}
            {statCard('Disetujui', String(count('terdaftar')), 'sudah terdaftar', CheckCircle2, 'bg-rose-50 dark:bg-rose-500/15', 'text-rose-600 dark:text-rose-300')}
            {statCard('Pendapatan bersih', rupiah(subs.filter((s) => !sub || String(s.id) === sub).reduce((t, s) => t + (s.net ?? 0), 0)), 'transfer terverifikasi + tiket peserta, setelah bagi hasil', Wallet, 'bg-indigo-50 dark:bg-indigo-500/15', 'text-indigo-700 dark:text-indigo-300')}
        </div>
    );

    const chip = (on: boolean) =>
        `whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${on ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm' : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300 dark:border-white/10 dark:bg-white/5 dark:text-slate-300'}`;

    const pickSub = (v: string) => {
        setSub(v); setSt(''); setTp(''); setQ(''); setPage(1); setTab('data'); setErrors([]); setSaved(false);
    };

    const patch = (i: number, p: Partial<Item>) => { setSaved(false); setItems((a) => a.map((x, j) => (j === i ? { ...x, ...p } : x))); };
    const move = (i: number, d: number) => { setSaved(false); setItems((a) => { const j = i + d; if (j < 0 || j >= a.length) return a; const c = [...a]; [c[i], c[j]] = [c[j], c[i]]; return c; }); };
    const add = () => { setSaved(false); setItems((a) => [...a, { label: '', type: 'text', required: false, optionsText: '', stage: 'after' }]); };
    const remove = (i: number) => { setSaved(false); setItems((a) => a.filter((_, j) => j !== i)); };

    const save = () => {
        
        setErrors([]);
        setSaved(false);
        router.put(
            `/panel/event/${parentId}/registrasi/form`,
            {
                message: formDef.message,
                fields: items.map((f) => ({
                    key: f.key ?? null,
                    stage: f.stage,
                    label: f.label.trim(),
                    type: f.type,
                    required: f.required,
                    options: needsOptions(f.type) ? f.optionsText.split('\n').map((s) => s.trim()).filter(Boolean) : [],
                })),
            },
            {
                preserveScroll: true,
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
                onSuccess: (p) => {
                    setItems(toItems((p.props as unknown as Props).form.fields));
                    setSaved(true);
                },
                onError: (e) => setErrors(Object.values(e)),
            },
        );
    };

    const doReview = (r: Row, status: 'terdaftar' | 'ditolak') => {
        let note: string | null = null;
        if (status === 'ditolak') {
            note = window.prompt('Alasan penolakan (akan terlihat oleh pendaftar):');
            if (note === null) return;
            if (!note.trim()) { window.alert('Alasan penolakan wajib diisi.'); return; }
        }
        router.patch(`/panel/event/${r.sub_id}/registrasi/pendaftar/${r.id}/status`, { status, note }, { preserveScroll: true, onError: (e) => { const m = Object.values(e)[0]; if (m) window.alert(m); } });
    };

    // Setujui: modal berisi semua pendaftaran dari akun yang sama, panitia memilih mana yang disetujui.
    const [bulk, setBulk] = useState<Row[] | null>(null);
    const [bulkPick, setBulkPick] = useState<Set<string>>(new Set());
    const [bulkBusy, setBulkBusy] = useState(false);
    const teamIdOf = (r: Row) => (r as unknown as { team_id?: number | null }).team_id ?? null;
    const rowKey = (r: Row) => `${r.sub_id}-${r.id}-${teamIdOf(r) ?? 0}`;
    const groupKey = (r: Row) => {
        const u = (r as unknown as { user_id?: number | null }).user_id;
        return u ? `u${u}` : `e${r.email.trim().toLowerCase()}`;
    };
    const openBulk = (target: Row) => {
        const k = groupKey(target);
        const group = rows.filter((x) => x.kind === 'form' && groupKey(x) === k && x.status !== 'ditolak' && x.status !== 'batal');
        const list = group.some((x) => rowKey(x) === rowKey(target)) ? group : [target, ...group];
        setBulk(list);
        setBulkPick(new Set([rowKey(target)]));
    };
    const approveRows = (list: Row[]) => {
        const [r, ...rest] = list;
        if (!r) { setBulkBusy(false); setBulk(null); return; }
        const tid = teamIdOf(r);
        const url = tid ? `/panel/event/${r.sub_id}/registrasi/tim/${tid}/status` : `/panel/event/${r.sub_id}/registrasi/pendaftar/${r.id}/status`;
        router.patch(url, { status: 'terdaftar', note: null }, {
            preserveScroll: true,
            onSuccess: () => approveRows(rest),
            onError: (e) => { setBulkBusy(false); window.alert(Object.values(e)[0] ?? 'Gagal menyetujui. Coba lagi.'); },
        });
    };
    const review = (r: Row, status: 'terdaftar' | 'ditolak') => {
        if (status === 'terdaftar' && r.kind === 'form') { openBulk(r); return; }
        doReview(r, status);
    };

    const stat = (t: string, v: string, s: string) => (
        <div className={`${card} p-5`}>
            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500">{t}</div>
            <div className="mt-2 text-3xl font-extrabold">{v}</div>
            <div className="mt-1 text-xs text-slate-500">{s}</div>
        </div>
    );
    const badge = (s: string) => {
        const x = STATUS[s] ?? { label: s || '-', style: 'bg-slate-200 text-slate-700' };
        return <span className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ${x.style}`}>{x.label}</span>;
    };

    const unpublished = subs.filter((s) => !s.published);
    const tabList: ['data' | 'tim' | 'form', string][] = [
        ['data', `Pendaftar (${open(scoped)})`],
        ...(teams.length > 0 ? [['tim', `Manajemen Tim (${teams.length})`] as ['tim', string]] : []),
        ['form', 'Form tambahan'],
    ];

    return (
        <PanelLayout title="Registrasi">
            {bulk && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="setujui-massal-judul" onClick={() => !bulkBusy && setBulk(null)}>
                    <div className="max-h-full w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl sm:p-7 dark:bg-slate-900" onClick={(e) => e.stopPropagation()}>
                        <h2 id="setujui-massal-judul" className="text-xl font-extrabold">Setujui pendaftaran</h2>
                        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                            Pendaftaran dari <b>{bulk.find((x) => x.email)?.email ?? '-'}</b>. Centang yang ingin disetujui sekarang. Yang sudah disetujui tidak bisa dicentang.
                        </p>
                        <div className="mt-4 space-y-2">
                            {bulk.map((r) => {
                                const k = rowKey(r);
                                const done = r.status === 'terdaftar';
                                const on = done || bulkPick.has(k);
                                return (
                                    <label key={k} className={`flex items-center gap-3 rounded-2xl border p-3 transition ${done ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'} ${on ? 'border-emerald-400 bg-emerald-50 dark:border-emerald-400/40 dark:bg-emerald-500/10' : 'border-slate-200 dark:border-white/10'}`}>
                                        <input type="checkbox" checked={on} disabled={done || bulkBusy} onChange={() => setBulkPick((prev) => { const n = new Set(prev); if (n.has(k)) n.delete(k); else n.add(k); return n; })} />
                                        <div className="min-w-0 flex-1">
                                            <div className="font-extrabold">{r.is_team && r.teams.length > 0 ? r.teams[0].name : r.name}</div>
                                            <div className="text-xs text-slate-500">{r.sub} · <span className="font-mono">{r.reg_id ?? '-'}</span> · oleh {r.name}</div>
                                        </div>
                                        <div className="flex flex-col items-end gap-1">
                                            {badge(r.status)}<TeamProgress r={r} />
                                            <span className="whitespace-nowrap text-xs font-semibold">{r.amount > 0 ? rupiah(r.amount) : '-'}</span>
                                        </div>
                                    </label>
                                );
                            })}
                        </div>
                        <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
                            <button type="button" disabled={bulkBusy} onClick={() => setBulk(null)} className="rounded-xl px-3 py-2 text-sm font-bold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10">Batal</button>
                            <button type="button" disabled={bulkBusy || bulkPick.size === 0} onClick={() => { setBulkBusy(true); approveRows(bulk.filter((r) => r.status !== 'terdaftar' && bulkPick.has(rowKey(r)))); }} className="rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-2.5 text-sm font-bold text-white shadow hover:opacity-90 disabled:opacity-60">
                                {bulkBusy ? 'Menyetujui...' : `Setujui ${bulkPick.size} terpilih`}
                            </button>
                        </div>
                    </div>
                </div>
            )}
            <div className="space-y-5">
                {phone && (
                    <RegistrasiIndukMobile
                        mode={mode} cur={cur} subs={subs} rows={rows} scoped={scoped} list={list} view={view} scanId={scanId}
                        sub={sub} pickSub={pickSub} tab={tab} setTab={setTab}
                        q={q} setQ={(v) => { setQ(v); setPage(1); }}
                        st={st} setSt={(v) => { setSt(v); setPage(1); }}
                        tp={tp} setTp={(v) => { setTp(v); setPage(1); }}
                        catSel={catSel} setCat={(v) => { setCat(v); setPage(1); }} cats={cats}
                        statuses={statuses} ticketTypes={ticketTypes}
                        pg={pg} pages={pages} setPage={setPage}
                        openAll={open(rows)} openScoped={open(scoped)} menunggu={count('menunggu')} terdaftar={count('terdaftar')}
                        unpublished={unpublished} shown={shown} hasAfter={hasAfter} catLabel={catLabel}
                        answer={showAnswer} review={review}
                        onDelete={(r) => { if (confirm(`Hapus pendaftar ${r.name}? Data dan berkasnya ikut terhapus.`)) router.delete(`/panel/event/${r.sub_id}/registrasi/pendaftar/${r.id}`, { preserveScroll: true }); }}
                    />
                )}
                <div className={phone ? 'hidden' : 'space-y-5'}>
                {mode === 'form' && cur ? (
                    <RegistrationInfoCard fee={cur.fee} isTeam={cur.isTeam} className={card} footer={renderStats()}>
                        {!cur.published && <p className="mt-2 text-xs font-semibold text-amber-700">Sub-event belum terbit, jadi form publik belum bisa dibuka.</p>}
                    </RegistrationInfoCard>
                ) : (
                    <div className={`${card} flex flex-wrap items-start justify-between gap-4 p-6`}>
                        <div className="flex items-start gap-4">
                            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-lg shadow-violet-500/30">
                                {mode === 'ticket' ? <Ticket className="size-6" /> : <Layers className="size-6" />}
                            </span>
                            <div>
                                <h2 className="text-xl font-bold">{mode === 'ticket' ? `Pendaftaran lewat pembelian tiket · ${cur?.title}` : 'Registrasi semua sub-event'}</h2>
                                <p className="mt-1 text-sm text-slate-500">
                                    {mode === 'ticket' ? 'Peserta terdaftar saat membeli tiket, dan setiap pemegang tiket adalah peserta.' : 'Pendaftar dari seluruh sub-event. Pilih sub-event di filter untuk mengelolanya.'}
                                </p>
                                {mode === 'all' && unpublished.length > 0 && <p className="mt-2 text-xs font-semibold text-amber-700">Belum terbit: {unpublished.map((x) => x.title).join(', ')}.</p>}
                            </div>
                        </div>
                        {mode === 'ticket' && cur && (
                            <Link href={`/panel/event/${cur.id}/tiket`} className="rounded-xl bg-indigo-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-800">Atur jenis & harga tiket</Link>
                        )}
                        <div className="w-full basis-full space-y-5">{renderStats()}</div>
                    </div>
                )}

                <div className={`${card} p-4 sm:p-6`}>
                    <div className="mb-4 flex gap-2">
                    {tabList.map(([k, t]) => {
                        const off = false;
                        return (
                            <button key={k} type="button" disabled={off} title={undefined} onClick={() => { if (k === 'tim') { setShowTeams(true); } else { setShowTeams(false); setTab(k); } }}
                                className={`rounded-xl px-4 py-2 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-40 ${(showTeams ? 'tim' : tab) === k ? 'bg-indigo-900 text-white' : 'border border-slate-200 hover:bg-slate-50 dark:border-white/10 dark:hover:bg-white/5'}`}>{t}</button>
                        );
                    })}
                </div>

                {tab === 'data' && !showTeams && (
                    <div>
                        <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-white/10">
                        <div className="space-y-4 p-4">
                            <div className="flex flex-wrap items-center gap-3">
                                <h3 className="mr-auto text-lg font-bold">Daftar peserta <span className="text-sm font-semibold text-slate-500">({list.length})</span></h3>
                                <div className="relative">
                                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                    <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder={mode === 'ticket' ? 'Cari ID, nama, pembeli, kode' : 'Cari ID, nama, sekolah, sub-event'} className={`${field} w-64 pl-9`} />
                                </div>
                                <div className="relative">
                                    <button type="button" onClick={() => setFo((v) => !v)} aria-expanded={fo} style={selH} className={`${field} inline-flex items-center gap-2 font-bold`}>
                                        Filter
                                        {(sub ? 1 : 0) + (st ? 1 : 0) + (tp ? 1 : 0) > 0 && (
                                            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-indigo-700 px-1.5 text-[11px] font-extrabold text-white">{(sub ? 1 : 0) + (st ? 1 : 0) + (tp ? 1 : 0)}</span>
                                        )}
                                    </button>
                                    {fo && (
                                        <>
                                            <div className="fixed inset-0 z-10" onClick={() => setFo(false)} />
                                            <div className="absolute right-0 top-full z-20 mt-2 w-72 space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xl dark:border-white/10 dark:bg-slate-900">
                                                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-500">Sub-event
                                                    <select value={sub} onChange={(e) => pickSub(e.target.value)} className={`${field} mt-1 w-full normal-case tracking-normal`}>
                                                        <option value="">Semua sub-event · {open(rows)}</option>
                                                        {subs.map((c) => <option key={c.id} value={String(c.id)}>{c.title} · {c.count}</option>)}
                                                    </select>
                                                </label>
                                                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-500">Status
                                                    <select value={st} onChange={(e) => { setSt(e.target.value); setPage(1); }} className={`${field} mt-1 w-full normal-case tracking-normal`}>
                                                        <option value="">Semua status</option>
                                                        {statuses.map((x) => <option key={x} value={x}>{STATUS[x]?.label ?? x}</option>)}
                                                    </select>
                                                </label>
                                                {mode === 'ticket' && (
                                                    <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-500">Jenis tiket
                                                        <select value={tp} onChange={(e) => { setTp(e.target.value); setPage(1); }} className={`${field} mt-1 w-full normal-case tracking-normal`}>
                                                            <option value="">Semua jenis tiket</option>
                                                            {ticketTypes.map((t) => <option key={t} value={t}>{t}</option>)}
                                                        </select>
                                                    </label>
                                                )}
                                                <div className="flex items-center justify-between pt-1">
                                                    <button type="button" onClick={() => { pickSub(''); setSt(''); setTp(''); setPage(1); }} className="text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200">Reset</button>
                                                    <button type="button" onClick={() => setFo(false)} className="rounded-lg bg-indigo-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-800">Selesai</button>
                                                </div>
                                            </div>
                                        </>
                                    )}
                                </div>
                                {(mode === 'form' || mode === 'all') && (
                                    <a href={`/panel/event/${cur ? cur.id : parentId}/registrasi/export`} className="inline-flex items-center gap-2 rounded-xl bg-indigo-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-800"><Download className="h-4 w-4" /> Ekspor Excel</a>
                                )}
                                <a href={`/panel/event/${scanId}/checkin`} title="Buka scanner" aria-label="Buka scanner" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold hover:bg-slate-50 dark:border-white/10 dark:hover:bg-white/5"><ScanLine className="h-4 w-4" /><span className="sr-only">Buka scanner</span></a>
                            </div>
                            {cats.length > 1 && (
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="mr-1 text-xs font-extrabold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">Kategori</span>
                                    <button type="button" onClick={() => { setCat(''); setPage(1); }} className={chip(catSel === '')}>Semua kategori · {scoped.length}</button>
                                    {cats.map((c) => (
                                        <button key={c.name} type="button" onClick={() => { setCat(c.name); setPage(1); }} className={chip(catSel === c.name)}>{c.name} · {c.n}</button>
                                    ))}
                                </div>
                            )}
                        </div>

                        {view.length === 0 ? (
                            <p className="border-t border-slate-200 px-5 py-12 text-center text-sm font-semibold text-slate-500 dark:border-white/10">
                                {rows.length === 0 ? 'Belum ada pendaftar di sub-event mana pun.' : scoped.length === 0 ? (mode === 'ticket' ? 'Belum ada pembelian tiket.' : 'Belum ada pendaftar.') : 'Tidak ada data yang cocok.'}
                            </p>
                        ) : (
                            <div className="overflow-x-auto border-t border-slate-200 dark:border-white/10">
                                {(mode === 'all' || mode === 'form') && (
                                    <table className="w-full min-w-[1080px] border-collapse text-left text-sm">
                                        <thead className="bg-slate-50 dark:bg-white/5">
                                            <tr>
                                                <th className={`${th} whitespace-nowrap`}>ID Peserta</th><th className={`${th} whitespace-nowrap`}>Peserta</th><th className={`${th} whitespace-nowrap`}>Sub-event</th><th className={`${th} whitespace-nowrap`}>Sekolah / instansi</th><th className={`${th} whitespace-nowrap`}>Jenis / kategori</th><th className={`${th} whitespace-nowrap`}>Tagihan</th><th className={`${th} whitespace-nowrap`}>Bukti</th><th className={`${th} whitespace-nowrap`}>Status</th><th className={`${th} whitespace-nowrap`}>Waktu</th>{shown.map((f) => <th key={f.key} className={`${th} whitespace-nowrap`}>{f.label}{f.archived ? ' (arsip)' : ''}</th>)}<th className={th} />
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                                            {view.map((r, i) => (
                                                <tr key={`${r.sub_id}-${r.kind}-${r.id ?? r.reg_id ?? i}-${(r as unknown as { team_id?: number | null }).team_id ?? 0}-${i}`} className="align-top transition-colors hover:bg-indigo-50/60 dark:hover:bg-white/5">
                                                    <td className={`${td} whitespace-nowrap font-mono text-[13px] font-bold text-indigo-700 dark:text-indigo-300`}>{r.is_team && r.teams.length > 0 ? r.teams.map((t, j) => <div key={j} className="flex h-8 items-center">{t.pid ?? <span className="font-sans font-semibold text-slate-400">-</span>}</div>) : (r.reg_id ?? <span className="font-sans font-semibold text-slate-400">-</span>)}</td>
                                                    <td className={td}>
                                                        {r.is_team && r.teams.length > 0
                                                            ? <>{r.teams.map((t, j) => <div key={j} className="flex h-8 items-center font-extrabold">{t.name}</div>)}<div className="text-xs font-semibold text-slate-500">Didaftarkan oleh {r.name}</div></>
                                                            : <span className="font-extrabold">{r.name}</span>}
                                                    </td>
                                                    <td className={`${td} font-semibold`}>{r.sub}</td>
                                                    <td className={td}>{r.school ?? ''}</td>
                                                    <td className={td}>{r.is_team && r.teams.length > 0 ? r.teams.map((t, j) => <div key={j} className="flex h-8 items-center">{t.category ? <span className={pill}>{t.category}</span> : <span className="text-xs text-slate-400">-</span>}</div>) : r.category ? <span className={pill}>{catLabel(r)}</span> : r.teams.length > 0 ? `${r.teams.length} tim` : ''}</td>
                                                    <td className={`${td} whitespace-nowrap`}>{r.amount > 0 ? rupiah(r.amount) : '-'}</td>
                                                    <td className={td}>
                                                        {r.kind === 'form' && r.proof ? <a href={`/panel/event/${r.sub_id}/registrasi/bukti/${r.id}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-indigo-700 underline"><Paperclip className="h-3.5 w-3.5" />Lihat</a> : '-'}
                                                    </td>
                                                    <td className={td}>
                                                        {badge(r.status)}<TeamProgress r={r} />
                                                        {r.status === 'ditolak' && r.note && <div className="mt-1 max-w-[200px] text-xs text-slate-500">{r.note}</div>}
                                                    </td>
                                                    <td className={`${td} whitespace-nowrap`}>{r.at}</td>
                                                    {shown.map((f) => <td key={f.key} className={td}>{showAnswer(r, f.key)}</td>)}
                                                    <td className={`${td} whitespace-nowrap`}>
                                                        {r.kind === 'form' && r.status !== 'terdaftar' && <button type="button" className={`${iconBtn} text-emerald-700`} aria-label="Setujui" title="Setujui" onClick={() => review(r, 'terdaftar')}><Check className="h-4 w-4" /></button>}
                                                        {r.kind === 'form' && r.status !== 'ditolak' && <button type="button" className={`${iconBtn} text-amber-700`} aria-label="Tolak" title="Tolak" onClick={() => review(r, 'ditolak')}><X className="h-4 w-4" /></button>}
                                                        {mode === 'form' && r.kind === 'form' && <button type="button" className={`${iconBtn} text-rose-600`} aria-label="Hapus pendaftar" title="Hapus" onClick={() => { if (confirm(`Hapus pendaftar ${r.name}? Data dan berkasnya ikut terhapus.`)) router.delete(`/panel/event/${r.sub_id}/registrasi/pendaftar/${r.id}`, { preserveScroll: true }); }}><Trash2 className="h-4 w-4" /></button>}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                )}

                                {mode === 'ticket' && (
                                    <table className="w-full min-w-[860px] text-left text-sm">
                                        <thead className="bg-slate-50 dark:bg-white/5">
                                            <tr className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                                                <th className="w-[210px] px-5 py-3">ID Peserta</th><th className={th}>Peserta</th><th className={th}>Jenis</th><th className={th}>Pembeli</th><th className={th}>Status</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                                            {view.map((r, i) => (
                                                <tr key={`${r.order}-${i}`} className="align-top">
                                                    <td className="px-5 py-3.5 font-mono text-[13px] font-bold text-indigo-700 dark:text-indigo-300">{r.reg_id ?? <span className="font-sans font-semibold text-slate-400">-</span>}</td>
                                                    <td className="px-3 py-3.5">
                                                        <div className="font-extrabold">{r.name}</div>
                                                        <div className="text-xs text-slate-500">{r.code ?? `Pesanan ${r.order}`}</div>
                                                        {r.contact && <div className="text-xs text-slate-500">{r.contact}</div>}
                                                        {r.support && <div className="text-xs font-semibold text-indigo-700">Mendukung: {r.support}</div>}
                                                    </td>
                                                    <td className="px-3 py-3.5"><span className={pill}>{r.type}</span></td>
                                                    <td className="px-3 py-3.5"><div className="font-semibold">{r.buyer}</div><div className="text-xs text-slate-500">{r.email}</div></td>
                                                    <td className="px-3 py-3.5">{badge(r.status)}<TeamProgress r={r} /></td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                )}

                                                            </div>
                        )}

                        {list.length > 0 && (
                            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 dark:border-white/10">
                                <span className="text-xs font-bold text-slate-500">{from}-{to} dari {list.length}</span>
                                <div className="flex flex-wrap items-center gap-1">
                                    <button type="button" className={pgIcon} disabled={pg <= 1} onClick={() => setPage(1)} aria-label="Halaman pertama"><ChevronsLeft className="h-4 w-4" /></button>
                                    <button type="button" className={pgIcon} disabled={pg <= 1} onClick={() => setPage(pg - 1)} aria-label="Sebelumnya"><ChevronLeft className="h-4 w-4" /></button>
                                    {Array.from({ length: Math.min(5, pages) }, (_, k) => Math.max(1, Math.min(pg - 2, pages - 4)) + k).map((n) => (
                                        <button key={n} type="button" onClick={() => setPage(n)} className={pgNum(n === pg)} aria-current={n === pg ? 'page' : undefined}>{n}</button>
                                    ))}
                                    <button type="button" className={pgIcon} disabled={pg >= pages} onClick={() => setPage(pg + 1)} aria-label="Berikutnya"><ChevronRight className="h-4 w-4" /></button>
                                    <button type="button" className={pgIcon} disabled={pg >= pages} onClick={() => setPage(pages)} aria-label="Halaman terakhir"><ChevronsRight className="h-4 w-4" /></button>
                                    <select value={perPage} onChange={(e) => { setPerPage(Number(e.target.value)); setPage(1); }} className={`${field} ml-2 py-1.5`} aria-label="Baris per halaman">
                                        {PER_PAGE_OPTIONS.map((n) => <option key={n} value={n}>{n} per halaman</option>)}
                                    </select>
                                </div>
                            </div>
                        )}
                    </div>
                    </div>
                )}

                {showTeams && <TeamManagement teams={teams} parentId={parentId} />}

                {tab === 'form' && !showTeams && (
                    <div className="flex flex-col gap-4">
                        <FormPublish url={`/panel/event/${parentId}/registrasi/form/kirim`} fields={formDef.fields} rows={participants} sentAt={formDef.sentAt} />
                        {items.map((f, i) => (
                            <div key={f.key ?? `new-${i}`} className={`${card} space-y-3 p-5`}>
                                <div className="flex flex-wrap items-center gap-2">
                                    <input value={f.label} onChange={(e) => patch(i, { label: e.target.value })} placeholder="Label kolom, misalnya Nama sekolah" maxLength={120} className={`${field} h-11 min-w-0 flex-1`} />
                                    <select value={f.type} onChange={(e) => patch(i, { type: e.target.value as FieldType })} className={`${field} h-11 appearance-none pr-9`} style={selectArrow}>
                                        {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                                    </select>
                                    
                                    <label className="flex h-11 items-center gap-2 text-sm font-semibold">
                                        <input type="checkbox" checked={f.required} onChange={(e) => patch(i, { required: e.target.checked })} /> Wajib
                                    </label>
                                    <button type="button" className={`${iconBtn} !h-11 !w-11`} disabled={i === 0} onClick={() => move(i, -1)} aria-label="Naik"><ArrowUp className="h-4 w-4" /></button>
                                    <button type="button" className={`${iconBtn} !h-11 !w-11`} disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label="Turun"><ArrowDown className="h-4 w-4" /></button>
                                    <button type="button" className={`${iconBtn} !h-11 !w-11 text-rose-600`} onClick={() => remove(i)} aria-label="Hapus"><Trash2 className="h-4 w-4" /></button>
                                </div>
                                {needsOptions(f.type) && (
                                    <textarea value={f.optionsText} onChange={(e) => patch(i, { optionsText: e.target.value })} rows={3} placeholder={'Satu pilihan per baris\nContoh:\nSD\nSMP\nSMA'} className={`${field} w-full`} />
                                )}
                                {f.type === 'file' && <p className="text-xs text-slate-500">Pendaftar bisa mengunggah JPG, PNG, WEBP, atau PDF, maksimal 5 MB per berkas. Berkas tersimpan privat dan hanya bisa dibuka dari tab Pendaftar.</p>}
                            </div>
                        ))}

                        <button type="button" onClick={add} className="inline-flex items-center gap-2 rounded-xl border-2 border-dashed border-indigo-300 px-4 py-3 text-sm font-bold text-indigo-700 hover:bg-indigo-50 dark:border-indigo-400/40 dark:text-indigo-300 dark:hover:bg-white/5">
                            <Plus className="h-4 w-4" /> Tambah kolom
                        </button>

                        {errors.length > 0 && (
                            <div className="rounded-2xl border border-rose-300 bg-rose-50 p-4 text-sm font-semibold text-rose-800">
                                {errors.map((e, i) => <div key={i}>{e}</div>)}
                            </div>
                        )}

                        <div className="flex items-center gap-3">
                            <button type="button" onClick={save} disabled={saving} className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-sm font-bold text-white shadow hover:opacity-90 disabled:opacity-60">{saving ? 'Menyimpan...' : 'Simpan form'}</button>
                            {saved && <span className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700"><Check className="h-4 w-4" /> Tersimpan</span>}
                        </div>
                    </div>
                )}
                </div>
                </div>
            </div>
        </PanelLayout>
    );
}
