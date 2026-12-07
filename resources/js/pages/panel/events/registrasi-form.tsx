import PanelLayout from '@/components/panel/panel-layout';
import { router } from '@inertiajs/react';
import { ClipboardList, Wallet, ArrowDown, ArrowUp, Check, CheckCircle2, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Clock, Download, Paperclip, ScanLine, Plus, Search, Send, SlidersHorizontal, Trash2, Users, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import RegistrationInfoCard from '@/components/panel/registration-info-card';
import RegistrasiFormMobile from '@/components/mobile/pages/registrasi-form-mobile';
import { usePhone } from '@/components/mobile/use-phone';

type FieldType = 'text' | 'textarea' | 'number' | 'select' | 'checkbox' | 'date' | 'file';
type Field = { key: string; label: string; type: FieldType; required: boolean; options: string[]; archived?: boolean; stage?: 'register' | 'after' };
type Item = { key?: string; label: string; type: FieldType; required: boolean; optionsText: string; stage: 'register' | 'after' };
type Row = {
    id: number; source?: 'tiket'; participant_code: string | null; name: string; email: string; phone: string | null; school: string | null; category: string | null;
    status: string; amount: number; proof: boolean; note: string | null; at: string; followup_done: boolean; verified?: boolean;
    teams: { name: string; category: string | null }[]; answers: Record<string, unknown>;
};
type Props = {
    eventId: number; fields: Field[]; message: string; quota: number | null; used: number; fee: number; isTeam: boolean;
    rows: Row[]; link: string; published: boolean; formSentAt?: string | null;
};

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
    terdaftar: { label: 'Disetujui', style: 'bg-emerald-100 text-emerald-800' },
    ditolak: { label: 'Ditolak', style: 'bg-rose-100 text-rose-800' },
    tiket: { label: 'Tiket lunas', style: 'bg-indigo-100 text-indigo-800' },
};
const needsOptions = (t: FieldType) => t === 'select' || t === 'checkbox';
const toItems = (fs: Field[]): Item[] =>
    fs.filter((f) => !f.archived).map((f) => ({ key: f.key, label: f.label, type: f.type, required: f.required, optionsText: (f.options ?? []).join('\n'), stage: 'after' }));
const rupiah = (n: number) => 'Rp' + new Intl.NumberFormat('id-ID').format(n);

const card = 'rounded-3xl border border-white/70 bg-white/80 shadow-sm backdrop-blur dark:border-white/10 dark:bg-white/5';
const field = 'rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30 dark:border-white/10 dark:bg-white/5';
const selectArrow = { backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20' fill='none' stroke='%2364748b' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m5 8 5 5 5-5'/%3E%3C/svg%3E\")", backgroundRepeat: 'no-repeat', backgroundPosition: 'right 0.75rem center', backgroundSize: '1rem' } as const;
const selH = { height: 42, paddingTop: 0, paddingBottom: 0 } as const;
const th = 'border-b border-r border-slate-200 px-3 py-2.5 text-xs font-extrabold text-slate-700 last:border-r-0 dark:border-white/10 dark:text-slate-200';
const td = 'border-b border-r border-slate-100 px-3 py-2.5 align-middle last:border-r-0 dark:border-white/10';
const pgIcon = 'inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30 dark:text-slate-300 dark:hover:bg-white/10';
const pgNum = (on: boolean) => `inline-flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-xs font-extrabold ${on ? 'bg-indigo-700 text-white' : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10'}`;
const PER_PAGE_OPTIONS = [10, 15, 25, 50];
const iconBtn = 'rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-white/10';

type ResponseRow = { key: string; name: string; email: string; sub: string | null; code?: string | null; answers: Record<string, unknown> };

const hasVal = (v: unknown) => !(v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0));
const showVal = (v: unknown) => {
    if (Array.isArray(v)) return v.join(', ');
    if (v && typeof v === 'object') return (v as { name?: string }).name ?? 'Berkas';
    return v == null ? '' : String(v);
};

function KirimButton({ url, fields, rows, sentAt }: { url: string; fields: Field[]; rows: ResponseRow[]; sentAt: string | null }) {
    const [busy, setBusy] = useState(false);
    const cols = fields.filter((f) => !f.archived);
    const required = cols.filter((f) => f.required);
    const filled = (r: ResponseRow) => (required.length ? required.every((f) => hasVal(r.answers[f.key])) : cols.some((f) => hasVal(r.answers[f.key])));
    const done = rows.filter(filled).length;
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
        <button type="button" onClick={send} disabled={busy || cols.length === 0 || rows.length === 0} className="rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-2.5 text-sm font-bold text-white shadow hover:opacity-90 disabled:opacity-50">
                    {busy ? 'Mengirim...' : sentAt ? 'Kirim ulang ke yang belum isi' : 'Kirim ke peserta'}
                </button>
    );
}

function FormPublish({ url, fields, rows, sentAt }: { url: string; fields: Field[]; rows: ResponseRow[]; sentAt: string | null }) {
    const cols = fields.filter((f) => !f.archived);
    const required = cols.filter((f) => f.required);
    const filled = (r: ResponseRow) => (required.length ? required.every((f) => hasVal(r.answers[f.key])) : cols.some((f) => hasVal(r.answers[f.key])));
    const done = rows.filter(filled).length;

    return (
        <div className="order-last space-y-4">
            <div className={`${card} p-5`}>
                <div className="flex flex-wrap items-center gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/30"><Send className="h-5 w-5" /></div>
                    <div className="min-w-0 flex-1">
                        <h3 className="text-base font-extrabold">Kirim form ke peserta</h3>
                        <p className="mt-0.5 text-sm text-slate-500">Simpan form, lalu kirim lewat tombol di atas. Peserta yang disetujui otomatis mendapat notifikasi.</p>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-xs font-bold ${sentAt ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200' : 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200'}`}>{sentAt ? `Terakhir dikirim ${sentAt}` : 'Belum dikirim'}</span>
                </div>
                <div className="mt-4">
                    <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-slate-500"><span>Kemajuan pengisian</span><span>{done} dari {rows.length} sudah mengisi</span></div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all" style={{ width: `${rows.length ? Math.round((done / rows.length) * 100) : 0}%` }} /></div>
                </div>
            </div>
            <div className={`${card} overflow-hidden`}>
                <div className="flex flex-wrap items-center justify-between gap-2 p-5">
                    <h3 className="text-base font-extrabold">Jawaban peserta</h3>
                    <div className="flex items-center gap-3">
                        <span className="text-sm font-semibold text-slate-500">{done} dari {rows.length} sudah mengisi</span>
                        {rows.length > 0 && <a href={url.replace('/form/kirim', '/jawaban/export')} title="Unduh Excel" aria-label="Unduh Excel" className="inline-flex h-[42px] w-[42px] items-center justify-center rounded-xl bg-indigo-900 text-white hover:bg-indigo-800"><Download className="h-4 w-4" /></a>}
                    </div>
                </div>
                {rows.length === 0 ? (
                    <p className="border-t border-slate-200 px-5 py-10 text-center text-sm font-semibold text-slate-500 dark:border-white/10">Belum ada peserta yang disetujui.</p>
                ) : (
                    <div className="overflow-x-auto border-t border-slate-200 dark:border-white/10">
                        <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                            <thead className="bg-slate-50 dark:bg-white/5">
                                <tr>
                                    <th className={`${th} whitespace-nowrap`}>ID peserta</th>
                                    <th className={`${th} whitespace-nowrap`}>Peserta</th>
                                    <th className={`${th} whitespace-nowrap`}>Status isi</th>
                                    {cols.map((f) => <th key={f.key} className={`${th} whitespace-nowrap`}>{f.label}</th>)}
                                </tr>
                            </thead>
                            <tbody>
                                {rows.map((r) => (
                                    <tr key={r.key} className="align-top">
                                        <td className={`${td} whitespace-nowrap font-mono text-xs font-bold text-indigo-700 dark:text-indigo-300`}>{r.code ?? '-'}</td>
                                        <td className={td}>
                                            <div className="font-extrabold">{r.name}</div>
                                            <div className="text-xs text-slate-500">{r.email}{r.sub ? ` · ${r.sub}` : ''}</div>
                                        </td>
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
        </div>
    );
}

export default function RegistrasiForm({ eventId, fields, quota, used, fee, isTeam, rows, published, formSentAt }: Props) {
    const [tab, setTab] = useState<'data' | 'form'>('data');
    const [items, setItems] = useState<Item[]>(() => toItems(fields));
    const [errors, setErrors] = useState<string[]>([]);
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);
    const [q, setQ] = useState('');
    const [st, setSt] = useState('');
    const [kd, setKd] = useState('');
    const [fo, setFo] = useState(false);
    const [sendBusy, setSendBusy] = useState(false);
    const nf = (st ? 1 : 0) + (kd ? 1 : 0);
    const [page, setPage] = useState(1);
    const phone = usePhone();

    const patch = (i: number, p: Partial<Item>) => { setSaved(false); setItems((a) => a.map((x, j) => (j === i ? { ...x, ...p } : x))); };
    const move = (i: number, d: number) => { setSaved(false); setItems((a) => { const j = i + d; if (j < 0 || j >= a.length) return a; const c = [...a]; [c[i], c[j]] = [c[j], c[i]]; return c; }); };
    const add = () => { setSaved(false); setItems((a) => [...a, { label: '', type: 'text', required: false, optionsText: '', stage: 'after' }]); };
    const remove = (i: number) => { setSaved(false); setItems((a) => a.filter((_, j) => j !== i)); };

    const save = () => {
        setErrors([]);
        setSaved(false);
        router.put(
            `/panel/event/${eventId}/registrasi/form`,
            {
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
                onSuccess: (page) => { setItems(toItems((page.props as unknown as Props).fields)); setSaved(true); },
                onError: (e) => setErrors(Object.values(e)),
            },
        );
    };

    const review = (r: Row, status: 'terdaftar' | 'ditolak') => {
        let note: string | null = null;
        if (status === 'ditolak') {
            note = window.prompt('Alasan penolakan (akan terlihat oleh pendaftar):');
            if (note === null) return;
            if (!note.trim()) { window.alert('Alasan penolakan wajib diisi.'); return; }
        }
        router.patch(`/panel/event/${eventId}/registrasi/pendaftar/${r.id}/status`, { status, note }, {
            preserveScroll: true,
            onError: (e) => { const m = Object.values(e)[0]; if (m) window.alert(m); },
        });
    };


    const count = (s: string) => rows.filter((r) => r.status === s).length;
    const tix = rows.filter((r) => r.source === 'tiket').length;
    const incTransfer = rows.filter((r) => r.source !== 'tiket' && r.status === 'terdaftar').reduce((a, r) => a + r.amount, 0);
    const incTiket = rows.filter((r) => r.source === 'tiket').reduce((a, r) => a + r.amount, 0);
    const list = useMemo(() => {
        const k = q.trim().toLowerCase();
        return rows.filter((r) =>
            (!st || r.status === st) &&
            (!kd || (kd === 'pengunjung') === (r.source === 'tiket')) &&
            (!k || [r.name, r.email, r.phone ?? '', r.school ?? '', ...r.teams.map((t) => t.name)].some((v) => v.toLowerCase().includes(k))),
        );
    }, [rows, q, st, kd]);

    const [perPage, setPerPage] = useState(10);
    useEffect(() => { setPage(1); }, [q, st, kd, perPage]);
    const pages = Math.max(1, Math.ceil(list.length / perPage));
    const pg = Math.min(page, pages);
    const view = list.slice((pg - 1) * perPage, pg * perPage);

    const responseRows: ResponseRow[] = rows.filter((r) => r.source !== 'tiket' && r.status === 'terdaftar').map((r) => ({ key: String(r.id), name: r.name, email: r.email, sub: null, code: r.participant_code, answers: r.answers }));

    const formCols = fields.filter((f) => !f.archived);
    const formReq = formCols.filter((f) => f.required);
    const rowFilled = (r: ResponseRow) => (formReq.length ? formReq.every((f) => hasVal(r.answers[f.key])) : formCols.some((f) => hasVal(r.answers[f.key])));
    const formDone = responseRows.filter(rowFilled).length;
    const sendForm = () => {
        const msg = formSentAt
            ? `Kirim ulang pengingat ke peserta yang belum mengisi (${responseRows.length - formDone} orang)?`
            : `Kirim form ini ke ${responseRows.length} peserta yang sudah disetujui? Peserta yang disetujui berikutnya otomatis menerima notifikasi.`;
        if (!confirm(msg)) return;
        router.post(`/panel/event/${eventId}/registrasi/form/kirim`, {}, {
            preserveScroll: true,
            onStart: () => setSendBusy(true),
            onFinish: () => setSendBusy(false),
            onError: (e) => window.alert(Object.values(e)[0] ?? 'Gagal mengirim.'),
        });
    };
    const mobileResponses = responseRows.map((r) => ({ key: r.key, name: r.name, email: r.email, code: r.code ?? null, filled: rowFilled(r), answers: formCols.map((f) => [f.label, showVal(r.answers[f.key])] as [string, string]) }));
    const shown = isTeam ? [] : fields;
    const cell = (v: unknown) => (Array.isArray(v) ? v.join(', ') : v == null ? '' : String(v));
    const show = (r: Row, k: string) => {
        const v = r.answers[k];
        if (v && typeof v === 'object' && !Array.isArray(v) && (v as { file?: boolean }).file) {
            return (
                <a href={`/panel/event/${eventId}/registrasi/berkas/${r.id}/${k}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-indigo-700 underline">
                    <Paperclip className="h-3.5 w-3.5" />{(v as { name: string }).name}
                </a>
            );
        }
        return cell(v);
    };
    const stat = (t: string, v: string, sub: string, Icon: typeof Users, soft: string, text: string) => (
        <div title={sub} className={`group relative min-w-0 overflow-hidden rounded-2xl px-5 py-4 transition hover:-translate-y-0.5 hover:shadow-md ${soft}`}>
            <Icon className={`absolute -bottom-4 -right-3 h-24 w-24 opacity-10 transition group-hover:scale-110 ${text}`} />
            <div className="relative">
                <div className={`break-words text-2xl font-extrabold sm:text-3xl ${text}`}>{v}</div>
                <div className={`mt-1.5 text-sm font-bold ${text}`}>{t}</div>
            </div>
        </div>
    );

    return (
        <PanelLayout title="Registrasi">
            {phone && (
                <RegistrasiFormMobile
                    eventId={eventId} fee={fee} isTeam={isTeam} published={published} quota={quota} used={used + (isTeam ? 0 : tix)}
                    menunggu={count('menunggu')} disetujui={count('terdaftar')} total={rows.length}
                    hasAfter={fields.some((f) => !f.archived && f.stage === 'after')}
                    tab={tab} setTab={setTab} q={q} setQ={setQ} st={st} setSt={setSt} statusMap={STATUS}
                    list={list} view={view} pg={pg} pages={pages} setPage={setPage}
                    shown={shown} answer={show} review={review}
                    onDelete={(r) => { if (confirm(`Hapus pendaftar ${r.name}? Data dan berkasnya ikut terhapus.`)) router.delete(`/panel/event/${eventId}/registrasi/pendaftar/${r.id}`, { preserveScroll: true }); }}
                    items={items} types={TYPES} patch={patch} move={move} add={add} remove={remove}
                    save={save} saving={saving} saved={saved} errors={errors}
                    sentAt={formSentAt ?? null} sendBusy={sendBusy} canSend={formCols.length > 0 && responseRows.length > 0} onSend={sendForm} responses={mobileResponses} formDone={formDone}
                />
            )}
            <div className={phone ? 'hidden' : 'space-y-5'}>
                <RegistrationInfoCard fee={fee} isTeam={isTeam} className={card} footer={<>
                    <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 sm:gap-4">
                    {stat(isTeam ? 'Tim terdaftar' : 'Pendaftar', String(used + (isTeam ? 0 : tix)), `${quota ? `dari kuota ${quota}` : 'tanpa batas kuota'}${!isTeam && tix ? ` · ${tix} dari tiket` : ''}`, Users, 'bg-emerald-50 dark:bg-emerald-500/15', 'text-emerald-700 dark:text-emerald-300')}
                    {stat('Menunggu verifikasi', String(count('menunggu')), 'perlu ditinjau', Clock, 'bg-amber-50 dark:bg-amber-500/15', 'text-amber-700 dark:text-amber-300')}
                    {stat('Disetujui', String(count('terdaftar')), 'sudah terdaftar', CheckCircle2, 'bg-rose-50 dark:bg-rose-500/15', 'text-rose-600 dark:text-rose-300')}
                    {stat('Total pendapatan', rupiah(incTransfer + incTiket), `transfer ${rupiah(incTransfer)} · tiket ${rupiah(incTiket)}`, Wallet, 'bg-indigo-50 dark:bg-indigo-500/15', 'text-indigo-700 dark:text-indigo-300')}
                </div>
                    </>}>
                    {!published && <p className="mt-2 text-xs font-semibold text-amber-700">Event belum terbit, jadi form publik belum bisa dibuka.</p>}
                    </RegistrationInfoCard>

                <div className={`${card} p-4 sm:p-6`}>
                    <div className="mb-4 flex gap-2">
                    {([['data', `Pendaftar (${rows.length})`], ['form', 'Form tambahan']] as const).map(([k, t]) => (
                        <button key={k} type="button" onClick={() => setTab(k)} className={`rounded-xl px-4 py-2 text-sm font-bold ${tab === k ? 'bg-indigo-900 text-white' : 'border border-slate-200 hover:bg-slate-50 dark:border-white/10 dark:hover:bg-white/5'}`}>{t}</button>
                    ))}
                </div>
                {tab === 'data' && (
                    <div>
                        <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-white/10">
                            <div className="flex flex-wrap items-center gap-3 p-4">
                                <h3 className="mr-auto text-lg font-bold">Daftar peserta <span className="text-sm font-semibold text-slate-500">({list.length})</span></h3>
                                <div className="relative">
                                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                    <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama, email, sekolah, atau tim" className={`${field} w-64 pl-9`} />
                                </div>
                                <div className="relative">
                                    <button type="button" onClick={() => setFo((v) => !v)} aria-expanded={fo} className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold ${nf > 0 ? 'border-indigo-300 bg-indigo-50 text-indigo-800 dark:border-indigo-400/40 dark:bg-indigo-500/10 dark:text-indigo-200' : 'border-slate-200 hover:bg-slate-50 dark:border-white/10 dark:hover:bg-white/5'}`}><SlidersHorizontal className="h-4 w-4" /> Filter{nf > 0 ? ` (${nf})` : ''}</button>
                                    {fo && <button type="button" aria-label="Tutup filter" onClick={() => setFo(false)} className="fixed inset-0 z-10 cursor-default" />}
                                    {fo && (
                                        <div className="absolute right-0 z-20 mt-2 w-64 space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-lg dark:border-white/10 dark:bg-slate-900">
                                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">Status
                                                <select value={st} onChange={(e) => setSt(e.target.value)} style={selH} className={`${field} mt-1 w-full`}>
                                                    <option value="">Semua status</option>
                                                    {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                                                </select>
                                            </label>
                                            {tix > 0 && tix < rows.length && (
                                                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">Jenis
                                                    <select value={kd} onChange={(e) => setKd(e.target.value)} aria-label="Filter jenis" style={selH} className={`${field} mt-1 w-full`}>
                                                        <option value="">Semua jenis</option>
                                                        <option value="peserta">Peserta ({rows.length - tix})</option>
                                                        <option value="pengunjung">Pengunjung ({tix})</option>
                                                    </select>
                                                </label>
                                            )}
                                            <button type="button" disabled={nf === 0} onClick={() => { setSt(''); setKd(''); }} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold hover:bg-slate-50 disabled:opacity-40 dark:border-white/10 dark:hover:bg-white/5">Reset filter</button>
                                        </div>
                                    )}
                                </div>
                                <a href={`/panel/event/${eventId}/registrasi/export`} title="Ekspor Excel" aria-label="Ekspor Excel" className="inline-flex h-[42px] w-[42px] items-center justify-center rounded-xl bg-indigo-900 text-white hover:bg-indigo-800"><Download className="h-4 w-4" /></a>
                                <a href={`/panel/event/${eventId}/checkin`} title="Buka scanner" aria-label="Buka scanner" className="inline-flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-slate-200 hover:bg-slate-50 dark:border-white/10 dark:hover:bg-white/5"><ScanLine className="h-4 w-4" /></a>
                            </div>
                            {list.length === 0 ? (
                                <p className="border-t border-slate-200 px-5 py-12 text-center text-sm font-semibold text-slate-500 dark:border-white/10">{rows.length === 0 ? 'Belum ada pendaftar.' : 'Tidak ada data yang cocok.'}</p>
                            ) : (
                                <div className="overflow-x-auto border-t border-slate-200 dark:border-white/10">
                                    <table className="w-full min-w-[960px] border-collapse text-left text-sm">
                                        <thead className="bg-slate-50 dark:bg-white/5">
                                            <tr>
                                                <th className={`${th} whitespace-nowrap`}>ID peserta</th>
                                                <th className={`${th} whitespace-nowrap`}>{isTeam ? 'Penanggung jawab' : 'Peserta'}</th>
                                                <th className={`${th} whitespace-nowrap`}>Sekolah / instansi</th>
                                                <th className={`${th} whitespace-nowrap`}>{isTeam ? 'Tim' : 'Kategori'}</th>
                                                {fee > 0 && <th className={`${th} whitespace-nowrap`}>Tagihan</th>}
                                                {fee > 0 && <th className={`${th} whitespace-nowrap`}>Bukti</th>}
                                                <th className={`${th} whitespace-nowrap`}>Status</th>
                                                <th className={`${th} whitespace-nowrap`}>Waktu</th>
                                                {shown.map((f) => <th key={f.key} className={`${th} whitespace-nowrap`}>{f.label}{f.archived ? ' (arsip)' : ''}</th>)}
                                                <th className={th} />
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                                            {view.map((r) => {
                                                const s = STATUS[r.status] ?? { label: r.status, style: 'bg-slate-200 text-slate-700' };
                                                return (
                                                    <tr key={r.id} className="align-middle transition-colors hover:bg-indigo-50/60 dark:hover:bg-white/5">
                                                        <td className={`${td} whitespace-nowrap font-mono text-[13px] font-bold text-indigo-700 dark:text-indigo-300`}>{r.participant_code ?? '-'}</td>
                                                        <td className={td}><div className="font-extrabold">{r.name}</div><span className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${r.source === 'tiket' ? 'bg-violet-100 text-violet-800' : 'bg-sky-100 text-sky-800'}`}>{r.source === 'tiket' ? 'Pengunjung' : 'Peserta'}</span><div className="text-xs text-slate-500">{r.email}</div>{r.phone && <div className="text-xs text-slate-500">{r.phone}</div>}</td>
                                                        <td className={td}>{r.school ?? ''}</td>
                                                        <td className={td}>
                                                            {isTeam ? r.teams.map((t, i) => <div key={i}>{t.name}{t.category ? <span className="text-xs text-slate-500"> ({t.category})</span> : null}</div>) : r.category ?? ''}
                                                        </td>
                                                        {fee > 0 && <td className={`${td} whitespace-nowrap`}>{rupiah(r.amount)}</td>}
                                                        {fee > 0 && (
                                                            <td className={td}>
                                                                {r.proof ? <a href={`/panel/event/${eventId}/registrasi/bukti/${r.id}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-indigo-700 underline"><Paperclip className="h-3.5 w-3.5" />Lihat</a> : '-'}
                                                            </td>
                                                        )}
                                                        <td className={td}>
                                                            <span className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ${s.style}`}>{s.label}</span>
                                                            {r.status === 'menunggu' && r.verified && <div className="mt-1 text-xs text-slate-500">Menunggu data peserta</div>}
                                                            {r.status === 'ditolak' && r.note && <div className="mt-1 max-w-[200px] text-xs text-slate-500">{r.note}</div>}
                                                            {r.status === 'terdaftar' && !isTeam && fields.some((f) => !f.archived && f.stage === 'after') && <div className="mt-1 text-xs text-slate-500">{r.followup_done ? 'Data lengkap' : 'Menunggu data lanjutan'}</div>}
                                                        </td>
                                                        <td className={`${td} whitespace-nowrap`}>{r.at}</td>
                                                        {shown.map((f) => <td key={f.key} className={td}>{show(r, f.key)}</td>)}
                                                        <td className={`${td} whitespace-nowrap`}>
                                                            {r.source !== 'tiket' && r.status !== 'terdaftar' && <button type="button" className={`${iconBtn} text-emerald-700`} aria-label="Setujui" title="Setujui" onClick={() => review(r, 'terdaftar')}><Check className="h-4 w-4" /></button>}
                                                            {r.source !== 'tiket' && r.status !== 'ditolak' && <button type="button" className={`${iconBtn} text-amber-700`} aria-label="Tolak" title="Tolak" onClick={() => review(r, 'ditolak')}><X className="h-4 w-4" /></button>}
                                                            {r.source !== 'tiket' && <button type="button" className={`${iconBtn} text-rose-600`} aria-label="Hapus pendaftar" title="Hapus" onClick={() => { if (confirm(`Hapus pendaftar ${r.name}? Data dan berkasnya ikut terhapus.`)) router.delete(`/panel/event/${eventId}/registrasi/pendaftar/${r.id}`, { preserveScroll: true }); }}><Trash2 className="h-4 w-4" /></button>}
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
                                    <span className="text-xs font-bold text-slate-500">{list.length} total</span>
                                    <div className="flex flex-wrap items-center gap-1">
                                        <button type="button" className={pgIcon} disabled={pg <= 1} onClick={() => setPage(1)} aria-label="Halaman pertama"><ChevronsLeft className="h-4 w-4" /></button>
                                        <button type="button" className={pgIcon} disabled={pg <= 1} onClick={() => setPage(pg - 1)} aria-label="Sebelumnya"><ChevronLeft className="h-4 w-4" /></button>
                                        {Array.from({ length: Math.min(5, pages) }, (_, k) => Math.max(1, Math.min(pg - 2, pages - 4)) + k).map((n) => (
                                            <button key={n} type="button" onClick={() => setPage(n)} className={pgNum(n === pg)} aria-current={n === pg ? 'page' : undefined}>{n}</button>
                                        ))}
                                        <button type="button" className={pgIcon} disabled={pg >= pages} onClick={() => setPage(pg + 1)} aria-label="Berikutnya"><ChevronRight className="h-4 w-4" /></button>
                                        <button type="button" className={pgIcon} disabled={pg >= pages} onClick={() => setPage(pages)} aria-label="Halaman terakhir"><ChevronsRight className="h-4 w-4" /></button>
                                        <select value={perPage} onChange={(e) => setPerPage(Number(e.target.value))} className={`${field} ml-2 py-1.5`} aria-label="Baris per halaman">
                                            {PER_PAGE_OPTIONS.map((n) => <option key={n} value={n}>{n} per halaman</option>)}
                                        </select>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {tab === 'form' && (
                    <div className="flex flex-col gap-4">
                        <FormPublish url={`/panel/event/${eventId}/registrasi/form/kirim`} fields={fields} rows={responseRows} sentAt={formSentAt ?? null} />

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


                        {errors.length > 0 && (
                            <div className="rounded-2xl border border-rose-300 bg-rose-50 p-4 text-sm font-semibold text-rose-800">
                                {errors.map((e, i) => <div key={i}>{e}</div>)}
                            </div>
                        )}

                        <div data-aksi-form className="flex flex-wrap items-center gap-3">
                            <button type="button" onClick={add} className="inline-flex items-center gap-2 rounded-xl border-2 border-dashed border-indigo-300 px-4 py-2.5 text-sm font-bold text-indigo-700 hover:bg-indigo-50 dark:border-indigo-400/40 dark:text-indigo-300 dark:hover:bg-white/5">
                                <Plus className="h-4 w-4" /> Tambah kolom
                            </button>
                            <div className="ml-auto flex items-center gap-3">
                                {saved && <span className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700"><Check className="h-4 w-4" /> Tersimpan</span>}
                                <button type="button" onClick={save} disabled={saving} className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-sm font-bold text-white shadow hover:opacity-90 disabled:opacity-60">{saving ? 'Menyimpan...' : 'Simpan form'}</button>
                                <KirimButton url={`/panel/event/${eventId}/registrasi/form/kirim`} fields={fields} rows={responseRows} sentAt={formSentAt ?? null} />
                            </div>
                        </div>
                    </div>
                )}
                </div>
            </div>
        </PanelLayout>
    );
}
