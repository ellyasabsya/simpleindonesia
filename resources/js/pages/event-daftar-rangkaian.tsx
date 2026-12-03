import FileDrop from '@/components/file-drop';
import TeamSlots from '@/components/team-slots';
import Footer from '@/components/landing/footer';
import AppBar from '@/components/mobile/app-bar';
import { PAGE } from '@/components/mobile/kit/soft';
import { usePhone } from '@/components/mobile/use-phone';
import PageBackground from '@/components/page-background';
import SiteNavbar from '@/components/site-navbar';
import { Head, Link, useForm } from '@inertiajs/react';
import { CheckCircle2, Clock, Copy, Lock, ShieldCheck, XCircle } from 'lucide-react';
import { useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';

type Item = {
    id: number;
    title: string;
    slug: string;
    poster: string | null;
    starts_at: string | null;
    ends_at: string | null;
    location: string | null;
    fee: number;
    state: 'open' | 'mine' | 'special' | 'closed';
    reason: string | null;
    status: string | null;
    categories: { id: number; name: string; label: string }[];
    team: boolean;
    size: number;
};
type Props = {
    event: { id: number; title: string; poster: string | null; starts_at: string | null; ends_at: string | null; location: string | null };
    items: Item[];
    bank: { name: string | null; number: string; holder: string | null } | null;
    user: { name: string; email: string };
    prefill: { phone: string; school: string };
    justSent: boolean;
    backUrl: string;
    fields: { key: string; label: string; type: string; required: boolean; options: string[] }[];
    registrations: Reg[];
    allDone?: boolean;
    memberForms?: MemberFormT[];
};
type FormData = {
    kegiatan: number[];
    kategori_nama: string;
    kategori: Record<string, string>;
    tim: Record<string, { name: string; category_id: string }[]>;
    contact_name: string;
    contact_phone: string;
    contact_email: string;
    school: string;
    bukti: File | null;
    consent: boolean;
    answers: Record<string, string | string[] | File | null>;
};

const rupiah = (n: number) => 'Rp' + new Intl.NumberFormat('id-ID').format(n);
const shortDate = (s: string | null) => (s ? new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${s}T00:00:00`)) : '');
const card = 'daftar-card rounded-3xl border border-white/70 bg-white/85 shadow-sm backdrop-blur dark:border-white/10 dark:bg-white/5';
const box = 'daftar-box w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-400/30 md:text-sm dark:border-white/10 dark:bg-white/5';
const lbl = 'daftar-lbl mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-slate-500';
const FILE_ACCEPT = '.jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf';
const OK = ['terdaftar', 'disetujui', 'lunas'];
const BAD = ['ditolak', 'dibatalkan', 'batal', 'kedaluwarsa'];

const DAFTAR_CSS = `
[data-mobile-daftar] .daftar-card{border:0;border-radius:24px;background:#fff;box-shadow:0 0 0 1px rgba(15,23,42,.07);backdrop-filter:none}
.dark [data-mobile-daftar] .daftar-card{background:rgba(255,255,255,.04);box-shadow:0 0 0 1px rgba(255,255,255,.1)}
[data-mobile-daftar] .daftar-card.p-6,[data-mobile-daftar] .daftar-card.p-8,[data-mobile-daftar] .daftar-card .p-6{padding:16px}
[data-mobile-daftar] .daftar-box{border:0;border-radius:16px;background:rgba(15,23,42,.045);padding:8px 12px;font-size:16px;min-height:40px;border-radius:12px;box-shadow:none}
.dark [data-mobile-daftar] .daftar-box{background:rgba(255,255,255,.07)}
[data-mobile-daftar] .daftar-box:focus{box-shadow:0 0 0 3px rgba(99,102,241,.25)}
[data-mobile-daftar] .daftar-lbl{font-size:13px;font-weight:500;text-transform:none;letter-spacing:0;color:#475569;padding-left:4px}
.dark [data-mobile-daftar] .daftar-lbl{color:#cbd5e1}
[data-mobile-daftar] h1{font-size:20px;line-height:1.25;font-weight:600}
[data-mobile-daftar] h2{font-size:17px;font-weight:600}
[data-mobile-daftar] .font-extrabold{font-weight:600}
[data-mobile-daftar] .bg-blue-600{background-color:#4f46e5}
[data-mobile-daftar] .bg-blue-50{background-color:rgba(79,70,229,.08)}
[data-mobile-daftar] .text-blue-600,[data-mobile-daftar] .text-blue-700{color:#4338ca}
.dark [data-mobile-daftar] .text-blue-600,.dark [data-mobile-daftar] .text-blue-700{color:#a5b4fc}
[data-mobile-daftar] button[type=submit],[data-mobile-daftar] a.bg-blue-600{background-image:none;background-color:#4f46e5;border-radius:9999px;min-height:40px}
[data-mobile-daftar] [style*="grid-template-columns"]{grid-template-columns:1fr !important;gap:12px}
[data-mobile-daftar] .daftar-lbl{margin-bottom:4px}
[data-mobile-daftar] .daftar-head{padding:14px !important}
[data-mobile-daftar] .daftar-head > div:first-child{gap:12px}
[data-mobile-daftar] .daftar-head img{width:48px;height:48px;border-radius:12px}
[data-mobile-daftar] .daftar-head > div:first-child > span{width:40px;height:40px;border-radius:12px}
[data-mobile-daftar] .daftar-head > div:first-child > span svg{width:20px;height:20px}
[data-mobile-daftar] .daftar-head .dh-kicker{text-transform:none;letter-spacing:0;font-size:12px;font-weight:500}
[data-mobile-daftar] .daftar-head h1{font-size:17px;margin-top:2px}
[data-mobile-daftar] .daftar-head p{font-size:12px;margin-top:2px;line-height:1.3}
[data-mobile-daftar] .daftar-steps{grid-template-columns:none !important;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:8px;margin-top:12px;padding-top:12px}
[data-mobile-daftar] .daftar-steps .ds-row{margin-top:6px;gap:6px}
[data-mobile-daftar] .daftar-steps .ds-n{width:20px;height:20px;font-size:11px}
[data-mobile-daftar] .daftar-steps .ds-t{font-size:11px;font-weight:600;line-height:1.2}
[data-mobile-daftar] .daftar-steps .ds-sub{display:none}
[data-mobile-daftar] .daftar-card .dsec-h{padding:12px 14px !important;gap:10px}
[data-mobile-daftar] .dsec-n{width:24px;height:24px;border-radius:8px;font-size:12px}
[data-mobile-daftar] .dsec-h h2{font-size:15px;line-height:1.25}
[data-mobile-daftar] .dsec-h p{font-size:12px;line-height:1.3}
[data-mobile-daftar] .daftar-card .dsec-b{padding:12px 14px !important;display:flex;flex-direction:column;gap:10px}
[data-mobile-daftar] .dsec-b > *{margin:0 !important}
[data-mobile-daftar] .dsec-b .grid{gap:10px}
[data-mobile-daftar] .dsec-b .p-4{padding:10px}
[data-mobile-daftar] .daftar-form{gap:12px}
[data-mobile-daftar] .daftar-form > div:first-child{display:flex;flex-direction:column;gap:12px}
[data-mobile-daftar] .daftar-form > div:first-child > *{margin:0 !important}
[data-mobile-daftar] .daftar-card .p-5{padding:12px 14px}
[data-mobile-daftar] .daftar-card .text-lg{font-size:15px}
`;

function Section({ n, title, hint, children }: { n: number; title: string; hint: string; children: ReactNode }) {
    return (
        <section className={card}>
            <div className="dsec-h flex items-start gap-4 border-b border-slate-100 p-5 sm:p-6 dark:border-white/10">
                <span className="dsec-n flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-sm font-extrabold text-white">{n}</span>
                <div>
                    <h2 className="text-lg font-extrabold">{title}</h2>
                    <p className="text-sm text-slate-500">{hint}</p>
                </div>
            </div>
            <div className="dsec-b space-y-4 p-5 sm:p-6">{children}</div>
        </section>
    );
}

type MemberFormT = {
    team_id: number; team: string; title: string | null; completed: boolean;
    fields: { key: string; label: string; type: string; required: boolean; options: string[] }[];
    values: Record<string, unknown>;
};
type MemberAns = string | string[] | File | null;

function MemberFormCard({ eventId, mf }: { eventId: number; mf: MemberFormT }) {
    const init: Record<string, MemberAns> = {};
    mf.fields.forEach((f) => {
        const v = mf.values[f.key];
        init[f.key] = f.type === 'checkbox' ? (Array.isArray(v) ? (v as string[]) : []) : f.type === 'file' ? null : v == null ? '' : String(v);
    });
    const form = useForm<{ answers: Record<string, MemberAns> }>({ answers: init });
    const set = (k: string, v: MemberAns) => form.setData('answers', { ...form.data.answers, [k]: v });
    const err = (k: string) => (form.errors as Record<string, string | undefined>)[`answers.${k}`];
    const txt = (k: string) => String(form.data.answers[k] ?? '');
    const submit = (e: { preventDefault: () => void }) => {
        e.preventDefault();
        form.post(`/events/${eventId}/daftar-rangkaian/tim/${mf.team_id}/data-anggota`, { preserveScroll: true, forceFormData: true });
    };

    return (
        <div className={`${card} space-y-4 p-5`}>
            <div>
                <div className="flex flex-wrap items-center gap-2">
                    <b className="text-base">Data tambahan untuk Anda</b>
                    {mf.completed && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700"><CheckCircle2 className="h-3 w-3" />Sudah diisi</span>}
                </div>
                <p className="mt-1 text-sm text-slate-500">Tim {mf.team}{mf.title ? ` · ${mf.title}` : ''}. Panitia meminta data berikut dari setiap anggota tim.</p>
            </div>
            <form onSubmit={submit} className="space-y-4">
                {mf.fields.map((f) => {
                    const saved = mf.values[f.key] as { name?: string } | undefined;
                    return (
                        <div key={f.key}>
                            <label className={lbl}>{f.label}{f.required ? ' *' : ''}</label>
                            {f.type === 'textarea' ? (
                                <textarea className={box} rows={3} value={txt(f.key)} onChange={(e) => set(f.key, e.target.value)} />
                            ) : f.type === 'select' ? (
                                <select className={box} value={txt(f.key)} onChange={(e) => set(f.key, e.target.value)}>
                                    <option value="">Pilih...</option>
                                    {f.options.map((o) => <option key={o} value={o}>{o}</option>)}
                                </select>
                            ) : f.type === 'checkbox' ? (
                                <div className="flex flex-wrap gap-4">
                                    {f.options.map((o) => {
                                        const cur = (form.data.answers[f.key] as string[]) ?? [];
                                        return (
                                            <label key={o} className="flex items-center gap-2 text-sm">
                                                <input type="checkbox" checked={cur.includes(o)} onChange={(e) => set(f.key, e.target.checked ? [...cur, o] : cur.filter((x) => x !== o))} />
                                                {o}
                                            </label>
                                        );
                                    })}
                                </div>
                            ) : f.type === 'file' ? (
                                <div className="space-y-1">
                                    <input type="file" accept={FILE_ACCEPT} onChange={(e) => set(f.key, e.target.files?.[0] ?? null)} className="text-sm" />
                                    {saved?.name && <p className="text-xs text-slate-500">Berkas tersimpan: {saved.name}. Pilih berkas baru untuk menggantinya.</p>}
                                </div>
                            ) : (
                                <input className={box} type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text'} value={txt(f.key)} onChange={(e) => set(f.key, e.target.value)} />
                            )}
                            {err(f.key) && <p className="mt-1 text-xs font-semibold text-rose-600">{err(f.key)}</p>}
                        </div>
                    );
                })}
                <button type="submit" disabled={form.processing} className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-60">
                    {form.processing ? 'Menyimpan...' : mf.completed ? 'Perbarui data' : 'Kirim data'}
                </button>
            </form>
        </div>
    );
}

function StatusBadge({ status }: { status: string }) {
    if (OK.includes(status)) return <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700"><CheckCircle2 className="h-3 w-3" />Sudah daftar</span>;
    if (BAD.includes(status)) return <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-700"><XCircle className="h-3 w-3" />Ditolak / ditutup</span>;
    return <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-700"><Clock className="h-3 w-3" />Menunggu verifikasi</span>;
}

function Steps({ active, done }: { active: number; done?: boolean }) {
    const steps = [['Data & Bayar', 'Pilih kegiatan dan transfer'], ['Verifikasi', 'Ditinjau panitia'], ['Terdaftar', 'Selesai']];
    return (
        <div className="daftar-steps grid gap-4" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
            {steps.map(([t, s], i) => (
                <div key={t}>
                    <div className={`h-1 rounded-full ${i <= active ? 'bg-blue-600' : 'bg-slate-200 dark:bg-white/10'}`} />
                    <div className="ds-row mt-3 flex items-center gap-3">
                        <span className={`ds-n flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${i <= active ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-600'}`}>{done && i === 2 ? '✓' : i + 1}</span>
                        <div>
                            <div className="ds-t text-sm font-extrabold">{t}</div>
                            <div className="ds-sub text-xs text-slate-500">{i === active ? (done && i === 2 ? 'Selesai' : 'Anda di sini') : i < active ? 'Selesai' : s}</div>
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
}

type Reg = {
    event_id: number;
    reg_id: number;
    title: string | null;
    status: string;
    note: string | null;
    amount: number;
    at: string;
    category: string | null;
    is_team: boolean;
    size: number;
    completed: boolean;
    fields: Props['fields'];
    values: Record<string, unknown>;
    teams: { id: number; name: string; category: string | null; status: string; note: string | null; members: { name: string; phone: string }[] }[];
};
type Ans = Record<string, string | string[] | File | null>;

function StatusPanel({ eventId, regs, canAdd, onAdd }: { eventId: number; regs: Reg[]; canAdd: boolean; onAdd: () => void }) {
    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-extrabold">Status pendaftaran Anda</h2>
                {canAdd && (
                    <button type="button" onClick={onAdd} className="rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-4 py-2.5 text-sm font-bold text-white shadow hover:opacity-90">
                        Daftar kegiatan lain
                    </button>
                )}
            </div>
            {regs.map((r) => (
                <div key={r.event_id} className={`${card} space-y-3 p-5`}>
                    <div className="flex flex-wrap items-center gap-2">
                        <b className="text-base">{r.title}</b>
                        {!r.is_team && <StatusBadge status={r.status} />}
                    </div>
                    <div className="space-y-1 text-sm text-slate-600 dark:text-slate-300">
                        <div className="flex justify-between"><span className="text-slate-500">Dikirim</span><span className="font-semibold">{r.at}</span></div>
                        {r.category && <div className="flex justify-between"><span className="text-slate-500">Kategori</span><span className="font-semibold">{r.category}</span></div>}
                        {r.amount > 0 && <div className="flex justify-between"><span className="text-slate-500">Tagihan</span><span className="font-extrabold text-blue-600">{rupiah(r.amount)}</span></div>}
                    </div>
                    {!r.is_team && BAD.includes(r.status) && r.note && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">Alasan dari panitia: {r.note}</p>}
                    {!r.is_team && !OK.includes(r.status) && !BAD.includes(r.status) && <p className="text-sm text-slate-500">Panitia sedang memeriksa data dan bukti transfer Anda. Buka halaman ini lagi untuk melihat statusnya.</p>}
                    {r.is_team && r.teams.map((t) => (
                        <div key={t.id} className="rounded-2xl border border-slate-200 p-3 dark:border-white/10">
                            <div className="flex flex-wrap items-center gap-2">
                                <b className="text-sm">{t.name}</b>
                                {t.category && <span className="text-xs text-slate-500">({t.category})</span>}
                                <StatusBadge status={t.status} />
                            </div>
                            {BAD.includes(t.status) && t.note && <p className="mt-2 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">Alasan dari panitia: {t.note}</p>}
                            {!OK.includes(t.status) && !BAD.includes(t.status) && <p className="mt-2 text-xs text-slate-500">Data anggota dan data tambahan bisa diisi setelah tim disetujui panitia.</p>}
                            {OK.includes(t.status) && <TeamSlots eventId={eventId} teamId={t.id} />}
                        </div>
                    ))}
                </div>
            ))}
        </div>
    );
}

export default function EventDaftarRangkaian({ event, items, bank, user, prefill, justSent, backUrl, fields, registrations, allDone, memberForms = [] }: Props) {
    const phone = usePhone();
    const form = useForm<FormData>({
        kegiatan: [],
        kategori_nama: '',
        kategori: {},
        tim: {},
        contact_name: user.name ?? '',
        contact_phone: prefill.phone ?? '',
        contact_email: user.email ?? '',
        school: prefill.school ?? '',
        bukti: null,
        consent: false,
        answers: {},
    });
    const [fileErr, setFileErr] = useState('');
    const [copied, setCopied] = useState(false);
    const [showForm, setShowForm] = useState(false);
    const errs = form.errors as unknown as Record<string, string | undefined>;
    const err = (k: string) => {
        const m = (k === 'bukti' && fileErr) || errs[k];
        return m ? <p className="mt-1 text-xs font-semibold text-rose-600">{m}</p> : null;
    };
    const d = form.data;

    const norm = (x: string) => x.trim().toLowerCase();
    const catNames = items.flatMap((i) => i.categories.map((c) => c.name)).filter((n, k, a) => a.findIndex((x) => norm(x) === norm(n)) === k);
    const needCat = catNames.length > 0;
    const no = needCat ? 1 : 0;
    const fits = (i: Item, name: string) => i.categories.length === 0 || i.categories.some((c) => norm(c.name) === norm(name));
    const shown = items.filter((i) => i.state === 'mine' || !needCat || (!!d.kategori_nama && fits(i, d.kategori_nama)));
    const open = shown.filter((i) => i.state === 'open');
    const selected = open.filter((i) => d.kegiatan.includes(i.id));
    const defCat = (i: Item) => (i.categories.length === 1 ? String(i.categories[0].id) : '');
    const teamsOf = (i: Item) => d.tim[String(i.id)] ?? [{ name: '', category_id: defCat(i) }];
    const total = selected.reduce((s, i) => s + i.fee * (i.team ? i.size * teamsOf(i).length : 1), 0);
    const missingCat = (needCat && !d.kategori_nama) || selected.some((i) => i.team && teamsOf(i).some((t) => !t.name.trim()));
    const needFields = fields.length > 0 && selected.some((i) => !i.team);
    const mine = items.filter((i) => i.state === 'mine');
    const hasMine = registrations.length > 0;
    const active = mine.length === 0 ? 0 : mine.every((i) => OK.includes(i.status ?? '')) ? 2 : 1;
    const identOk = !!d.contact_name.trim() && !!d.contact_phone.trim() && !!d.contact_email.trim();
    const waitingRegs = registrations.filter((r) => !OK.includes(r.status) && !BAD.includes(r.status));
    const waiting = justSent && waitingRegs.length > 0;
    const waitTotal = waitingRegs.reduce((a, r) => a + r.amount, 0);
    const waitCats = Array.from(new Set(waitingRegs.flatMap((r) => [r.category, ...r.teams.map((t) => t.category)]).filter((x): x is string => !!x))).join(', ');

    const setAns = (k: string, v: string | string[] | File | null) => form.setData('answers', { ...d.answers, [k]: v });
    const fieldInput = (f: Props['fields'][number]) => {
        const val = d.answers[f.key];
        const str = typeof val === 'string' ? val : '';
        if (f.type === 'textarea') return <textarea className={box} rows={3} maxLength={3000} value={str} onChange={(e) => setAns(f.key, e.target.value)} />;
        if (f.type === 'select')
            return (
                <select className={box} value={str} onChange={(e) => setAns(f.key, e.target.value)}>
                    <option value="">Pilih...</option>
                    {f.options.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
            );
        if (f.type === 'checkbox') {
            const cur = Array.isArray(val) ? val : [];
            return (
                <div className="space-y-1.5">
                    {f.options.map((o) => (
                        <label key={o} className="flex items-center gap-2 text-sm">
                            <input type="checkbox" checked={cur.includes(o)} onChange={(e) => setAns(f.key, e.target.checked ? [...cur, o] : cur.filter((x) => x !== o))} /> {o}
                        </label>
                    ))}
                </div>
            );
        }
        if (f.type === 'file')
            return (
                <FileDrop
                    file={val instanceof File ? val : null}
                    accept={FILE_ACCEPT}
                    onChange={(e: ChangeEvent<HTMLInputElement>) => {
                        const file = e.target.files?.[0] ?? null;
                        if (file && file.size > 5 * 1024 * 1024) {
                            e.target.value = '';
                            setAns(f.key, null);
                            return;
                        }
                        setAns(f.key, file);
                    }}
                    onClear={() => setAns(f.key, null)}
                    invalid={!!errs[`answers.${f.key}`]}
                    title="Klik untuk unggah berkas"
                />
            );
        return <input className={box} type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text'} maxLength={255} value={str} onChange={(e) => setAns(f.key, e.target.value)} />;
    };

    const toggle = (id: number) => {
        const it = items.find((x) => x.id === id);
        const on = d.kegiatan.includes(id);
        form.setData((p) => ({
            ...p,
            kegiatan: on ? p.kegiatan.filter((x) => x !== id) : [...p.kegiatan, id],
            tim: it?.team && !on && !p.tim[String(id)] ? { ...p.tim, [String(id)]: [{ name: '', category_id: it.categories.length === 1 ? String(it.categories[0].id) : '' }] } : p.tim,
        }));
    };
    const pickKategori = (name: string) =>
        form.setData((p) => ({
            ...p,
            kategori_nama: name,
            kegiatan: p.kegiatan.filter((id) => {
                const it = items.find((x) => x.id === id);
                return !!it && fits(it, name);
            }),
        }));
    const setTim = (id: number, rows: { name: string; category_id: string }[]) => form.setData('tim', { ...d.tim, [String(id)]: rows });
    const pickFile = (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0] ?? null;
        if (file && file.size > 5 * 1024 * 1024) {
            setFileErr('Ukuran berkas maksimal 5 MB.');
            e.target.value = '';
            form.setData('bukti', null);
            return;
        }
        setFileErr('');
        form.setData('bukti', file);
    };
    const submit = (e: FormEvent) => {
        e.preventDefault();
        form.post(`/events/${event.id}/daftar-rangkaian`, {
            preserveScroll: true,
            forceFormData: true,
            onSuccess: () => {
                form.reset('kegiatan', 'bukti', 'consent');
                setShowForm(false);
                window.scrollTo({ top: 0 });
            },
        });
    };
    const copy = async (t: string) => {
        try {
            await navigator.clipboard.writeText(t);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            /* abaikan */
        }
    };
    const when = [shortDate(event.starts_at), event.ends_at && event.ends_at !== event.starts_at ? shortDate(event.ends_at) : ''].filter(Boolean).join(' – ');

    return (
        <div data-mobile-daftar={phone ? '' : undefined} className={'relative min-h-screen overflow-x-hidden ' + (phone ? PAGE : '')}>
            {phone && (
                <>
                    <style>{DAFTAR_CSS}</style>
                    <AppBar title="Pendaftaran" back={backUrl} />
                </>
            )}
            <Head title={`Daftar ${event.title}`} />
            {!phone && <PageBackground />}
            {!phone && <SiteNavbar hideMenu />}
            <main className={'relative z-10 mx-auto w-full max-w-7xl ' + (phone ? 'space-y-3 px-3 pt-3 pb-[calc(6rem+env(safe-area-inset-bottom))]' : 'space-y-6 px-6 pb-16 pt-28')}>
                {!phone && (
                    <Link href={backUrl} className="inline-flex items-center gap-2 text-sm font-bold text-slate-600 hover:text-blue-600">← Kembali ke Detail Event</Link>
                )}

                <div className={`${card} daftar-head p-5 sm:p-8`}>
                    <div className="flex items-center gap-4 sm:gap-5">
                        {event.poster && <img src={event.poster} alt="" className="h-16 w-16 shrink-0 rounded-2xl object-cover shadow sm:h-24 sm:w-24" />}
                        <div>
                            <div className="dh-kicker text-xs font-extrabold uppercase tracking-[0.2em] text-blue-600">Formulir pendaftaran</div>
                            <h1 className="mt-1 text-xl font-extrabold sm:text-3xl">{event.title}</h1>
                            <p className="mt-1 text-sm text-slate-500">{[when, event.location].filter(Boolean).join(' · ')}</p>
                        </div>
                    </div>
                </div>

                <div className={`${card} p-5`}><Steps active={active} done={!!allDone && active === 2} /></div>

                {allDone && active === 2 && (
                    <div className={`${card} p-8 text-center`}>
                        <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-600" />
                        <h2 className="mt-4 text-2xl font-extrabold">Pendaftaran selesai</h2>
                        <p className="mx-auto mt-2 max-w-md text-sm text-slate-600 dark:text-slate-300">Anda sudah terdaftar. Sampai jumpa di acara!</p>
                        <div className="mx-auto mt-6 max-w-md space-y-2 rounded-2xl bg-slate-50 p-4 text-left text-sm dark:bg-white/5">
                            <div className="flex justify-between"><span className="text-slate-500">Dikirim</span><span className="font-semibold">{registrations[0]?.at}</span></div>
                            <div className="flex justify-between gap-4"><span className="text-slate-500">Kegiatan</span><span className="text-right font-semibold">{registrations.map((r) => r.title).join(', ')}</span></div>
                            {registrations.reduce((a, r) => a + r.amount, 0) > 0 && <div className="flex justify-between"><span className="text-slate-500">Total tagihan</span><span className="font-extrabold text-blue-600">{rupiah(registrations.reduce((a, r) => a + r.amount, 0))}</span></div>}
                        </div>
                        <a href={backUrl} className="mt-6 inline-block rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-700">Kembali ke halaman event</a>
                    </div>
                )}

                {waiting && (
                    <div className={`${card} p-8 text-center`}>
                        <Clock className="mx-auto h-14 w-14 text-amber-500" />
                        <h2 className="mt-4 text-2xl font-extrabold">Pendaftaran terkirim</h2>
                        <p className="mx-auto mt-2 max-w-md text-sm text-slate-600 dark:text-slate-300">Panitia akan memeriksa data dan bukti transfer Anda. Buka halaman ini lagi untuk melihat statusnya.</p>
                        <div className="mx-auto mt-6 max-w-md space-y-2 rounded-2xl bg-slate-50 p-4 text-left text-sm dark:bg-white/5">
                            <div className="flex justify-between"><span className="text-slate-500">Dikirim</span><span className="font-semibold">{waitingRegs[0]?.at}</span></div>
                            <div className="flex justify-between gap-4"><span className="text-slate-500">Kegiatan</span><span className="text-right font-semibold">{waitingRegs.map((r) => r.title).join(', ')}</span></div>
                            {waitCats && <div className="flex justify-between gap-4"><span className="text-slate-500">Kategori</span><span className="text-right font-semibold">{waitCats}</span></div>}
                            {waitTotal > 0 && <div className="flex justify-between"><span className="text-slate-500">Total tagihan</span><span className="font-extrabold text-blue-600">{rupiah(waitTotal)}</span></div>}
                        </div>
                        <a href={backUrl} className="mt-6 inline-block rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-700">Kembali ke halaman event</a>
                    </div>
                )}

                {typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('undangan') === 'diterima' && (
                    <div className={`${card} flex items-start gap-3 p-5`}>
                        <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
                        <div>
                            <b className="block text-base">Undangan diterima</b>
                            <span className="text-sm text-slate-600 dark:text-slate-300">Anda sudah terdaftar sebagai peserta di tim.</span>
                        </div>
                    </div>
                )}
                {memberForms.map((mf) => <MemberFormCard key={mf.team_id} eventId={event.id} mf={mf} />)}
                {hasMine && !showForm && !waiting && !(allDone && active === 2) && (
                    <StatusPanel eventId={event.id} regs={registrations} canAdd={items.some((i) => i.state === 'open')} onAdd={() => setShowForm(true)} />
                )}
                {hasMine && showForm && (
                    <button type="button" onClick={() => setShowForm(false)} className="text-sm font-bold text-blue-700 underline">← Kembali ke status pendaftaran</button>
                )}
                {(!hasMine || showForm) && (
                <form onSubmit={submit} className="daftar-form grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
                    <div className="space-y-6">
                        {needCat && (
                            <Section n={1} title="Pilih Kategori" hint="Pilih kategori peserta dulu. Kegiatan yang tampil menyesuaikan kategori ini.">
                                <div className="flex flex-wrap gap-2">
                                    {catNames.map((n) => (
                                        <button key={n} type="button" onClick={() => pickKategori(n)} className={`rounded-xl border px-5 py-2.5 text-sm font-bold transition ${norm(d.kategori_nama) === norm(n) ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 bg-white/70 text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-200'}`}>
                                            {n}
                                        </button>
                                    ))}
                                </div>
                                {err('kategori_nama')}
                            </Section>
                        )}

                        <Section n={no + 1} title="Pilih Kegiatan" hint="Centang kegiatan yang ingin diikuti. Total biaya dijumlahkan dari kegiatan terpilih.">
                            {items.length === 0 && <p className="text-sm text-slate-500">Belum ada kegiatan.</p>}
                            {items.length > 0 && needCat && !d.kategori_nama && <p className="text-sm text-slate-500">Pilih kategori dulu. Kegiatan yang tersedia untuk kategori itu akan muncul di sini.</p>}
                            {shown.map((i) => {
                                const checked = d.kegiatan.includes(i.id);
                                const body = (
                                    <>
                                        <div className="h-16 w-14 shrink-0 overflow-hidden rounded-lg bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500">
                                            {i.poster && <img src={i.poster} alt="" className="h-full w-full object-cover object-top" />}
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <b className="text-sm">{i.title}</b>
                                                {i.status && <StatusBadge status={i.status} />}
                                            </div>
                                            <p className="mt-0.5 text-xs text-slate-500">
                                                {[shortDate(i.starts_at), i.location].filter(Boolean).join(' · ')} · <span className="font-bold text-blue-700">{i.fee > 0 ? rupiah(i.fee) + '/orang' : 'Gratis'}</span>{i.team ? ` · ${i.size} orang per tim` : ''}
                                            </p>
                                            {i.state === 'closed' && i.reason && <p className="mt-1 text-xs font-semibold text-slate-500">{i.reason}</p>}
                                            {i.state === 'special' && (
                                                <p className="mt-1 text-xs text-slate-500">
                                                    {i.reason}{' '}
                                                    <a href={`/events/${i.id}/daftar?langsung=1`} className="font-bold text-blue-700 underline">Daftar lewat form khusus</a>
                                                </p>
                                            )}
                                            {i.state === 'mine' && (
                                                <a href={`/events/${i.id}/daftar`} className="mt-1 inline-block text-xs font-bold text-blue-700 underline">Lihat status pendaftaran</a>
                                            )}
                                            {i.state === 'open' && checked && i.team && (
                                                <div className="mt-2 space-y-2" onClick={(e) => e.preventDefault()}>
                                                    {teamsOf(i).map((t, k) => (
                                                        <div key={k} className="rounded-xl border border-slate-200 p-3 dark:border-white/10">
                                                            <div className="mb-2 flex items-center justify-between">
                                                                <span className="text-xs font-extrabold uppercase tracking-wider text-blue-600">Tim {k + 1}</span>
                                                                {teamsOf(i).length > 1 && (
                                                                    <button type="button" onClick={() => setTim(i.id, teamsOf(i).filter((_, j) => j !== k))} className="text-xs font-bold text-rose-600">Hapus</button>
                                                                )}
                                                            </div>
                                                            <input className={box} placeholder="Nama tim" maxLength={120} value={t.name} onChange={(e) => setTim(i.id, teamsOf(i).map((x, j) => (j === k ? { ...x, name: e.target.value } : x)))} />
                                                            {err(`tim.${i.id}.${k}.name`)}
                                                            
                                                        </div>
                                                    ))}
                                                    {err(`tim.${i.id}`)}
                                                    <button type="button" onClick={() => setTim(i.id, [...teamsOf(i), { name: '', category_id: defCat(i) }])} className="text-xs font-bold text-blue-700">+ Tim</button>
                                                </div>
                                            )}
                                            
                                        </div>
                                    </>
                                );
                                return i.state === 'open' ? (
                                    <label key={i.id} className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3 transition ${checked ? 'border-blue-400 bg-blue-50 dark:bg-blue-500/10' : 'border-slate-200 bg-white/70 dark:border-white/10 dark:bg-white/5'}`}>
                                        <input type="checkbox" className="mt-1 h-4 w-4 accent-blue-600" checked={checked} onChange={() => toggle(i.id)} />
                                        {body}
                                    </label>
                                ) : (
                                    <div key={i.id} className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3 opacity-90 dark:border-white/10 dark:bg-white/5">
                                        <span className="mt-1 h-4 w-4 shrink-0" />
                                        {body}
                                    </div>
                                );
                            })}
                            {open.length === 0 && shown.length > 0 && (!needCat || !!d.kategori_nama) && <p className="text-sm font-semibold text-slate-500">Tidak ada kegiatan yang bisa didaftar lewat form ini saat ini.</p>}
                            {err('kegiatan')}
                        </Section>

                        {open.length > 0 && (
                            <Section n={no + 2} title="Identitas Peserta" hint="Diisi sekali untuk semua kegiatan yang dipilih. Pastikan nomor dan email aktif.">
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div>
                                        <label className={lbl}>Nama lengkap *</label>
                                        <input className={box} value={d.contact_name} onChange={(e) => form.setData('contact_name', e.target.value)} maxLength={120} />
                                        {err('contact_name')}
                                    </div>
                                    <div>
                                        <label className={lbl}>Nomor WhatsApp *</label>
                                        <input type="tel" className={box} value={d.contact_phone} onChange={(e) => form.setData('contact_phone', e.target.value)} maxLength={25} placeholder="08xxxxxxxxxx" />
                                        {err('contact_phone')}
                                    </div>
                                </div>
                                <div>
                                    <label className={lbl}>Email *</label>
                                    <input autoCapitalize="none" autoCorrect="off" spellCheck={false} inputMode="email" type="email" className={box} value={d.contact_email} onChange={(e) => form.setData('contact_email', e.target.value)} />
                                    {err('contact_email')}
                                </div>
                                <div>
                                    <label className={lbl}>Sekolah / instansi</label>
                                    <input className={box} value={d.school} onChange={(e) => form.setData('school', e.target.value)} maxLength={120} />
                                    {err('school')}
                                {needFields && (
                                    <div className="mt-4 space-y-4 border-t border-dashed border-slate-200 pt-4 dark:border-white/10">
                                        <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">Data tambahan (diisi sekali untuk semua kegiatan)</p>
                                        {fields.map((f) => (
                                            <div key={f.key}>
                                                <label className={lbl}>{f.label}{f.required ? ' *' : ''}</label>
                                                {fieldInput(f)}
                                                {err(`answers.${f.key}`)}
                                            </div>
                                        ))}
                                    </div>
                                )}
                                </div>
                            </Section>
                        )}

                        {open.length > 0 && total > 0 && (
                            <Section n={no + 3} title="Pembayaran" hint="Transfer sesuai total tagihan, lalu unggah satu bukti transfer untuk semua kegiatan.">
                                {bank ? (
                                    <div className="rounded-2xl bg-blue-50 p-4 text-sm dark:bg-white/5">
                                        <div className="text-xs font-extrabold uppercase tracking-wider text-blue-700">Transfer ke</div>
                                        <div className="mt-1 text-lg font-extrabold">{bank.name}</div>
                                        <div className="mt-1 flex items-center gap-2 font-mono text-base font-bold">
                                            {bank.number}
                                            <button type="button" onClick={() => copy(bank.number)} className="inline-flex items-center gap-1 rounded-lg border border-blue-200 px-2 py-1 font-sans text-xs font-bold text-blue-700">
                                                <Copy className="h-3 w-3" /> {copied ? 'Tersalin' : 'Salin'}
                                            </button>
                                        </div>
                                        {bank.holder && <div className="mt-1 text-slate-600 dark:text-slate-300">a.n. {bank.holder}</div>}
                                        <div className="mt-3 border-t border-blue-100 pt-3">Jumlah transfer: <span className="font-extrabold text-blue-700">{rupiah(total)}</span></div>
                                    </div>
                                ) : (
                                    <p className="text-sm text-slate-500">Total tagihan {rupiah(total)}. Hubungi panitia untuk informasi rekening.</p>
                                )}
                                <div>
                                    <label className={lbl}>Bukti transfer *</label>
                                    <FileDrop file={d.bukti} accept={FILE_ACCEPT} onChange={pickFile} onClear={() => form.setData('bukti', null)} invalid={!!errs.bukti || !!fileErr} title="Klik untuk unggah bukti transfer" />
                                    <p className="mt-1 text-xs text-slate-500">JPG, PNG, WEBP, atau PDF. Maksimal 5 MB.</p>
                                    {err('bukti')}
                                </div>
                            </Section>
                        )}
                    </div>

                    <aside className="lg:sticky lg:top-28 lg:self-start">
                        <div className={card}>
                            <div className="border-b border-slate-100 p-5 text-lg font-extrabold dark:border-white/10">Ringkasan</div>
                            <div className="space-y-3 p-5 text-sm">
                                {selected.length === 0 && <p className="text-slate-500">Belum ada kegiatan dipilih.</p>}
                                {selected.map((i) => (
                                    <div key={i.id} className="flex justify-between gap-3">
                                        <span className="text-slate-600 dark:text-slate-300">{i.title}{i.team ? ` (${teamsOf(i).length} tim × ${i.size} orang)` : ''}</span>
                                        <span className="shrink-0 font-bold">{i.fee > 0 ? rupiah(i.fee * (i.team ? i.size * teamsOf(i).length : 1)) : 'Gratis'}</span>
                                    </div>
                                ))}
                                <div className="flex items-center justify-between border-t border-dashed border-slate-200 pt-3 dark:border-white/10">
                                    <span className="font-bold">Total tagihan</span>
                                    <span className="text-xl font-extrabold text-blue-600">{selected.length === 0 ? '-' : total > 0 ? rupiah(total) : 'Gratis'}</span>
                                </div>
                                <ul className="space-y-2 border-t border-dashed border-slate-200 pt-3 dark:border-white/10">
                                    {([
                                        ['Kegiatan dipilih', selected.length > 0],
                                        ['Kategori & nama tim', selected.length > 0 && !missingCat],
                                        ['Identitas peserta', identOk],
                                        ...(total > 0 ? [['Bukti transfer', !!d.bukti]] : []),
                                    ] as [string, boolean][]).map(([t, ok]) => (
                                        <li key={t} className="flex items-center gap-2">
                                            <span className={`flex h-5 w-5 items-center justify-center rounded-full border text-[10px] ${ok ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-slate-300 text-transparent'}`}>✓</span>
                                            <span className={ok ? 'font-semibold' : 'text-slate-500'}>{t}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                            {open.length > 0 ? (
                                <div className="space-y-3 border-t border-slate-100 p-5 dark:border-white/10">
                                    <label className="flex items-start gap-2 text-sm">
                                        <input type="checkbox" className="mt-1" checked={d.consent} onChange={(e) => form.setData('consent', e.target.checked)} />
                                        <span>Saya setuju data saya digunakan penyelenggara untuk keperluan event ini.</span>
                                    </label>
                                    {err('consent')}
                                    <button type="submit" disabled={form.processing} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 py-3 text-sm font-bold text-white shadow disabled:opacity-60">
                                        <ShieldCheck className="h-4 w-4" /> {form.processing ? 'Mengirim...' : 'Kirim Pendaftaran'}
                                    </button>
                                    <p className="text-center text-xs text-slate-500">{total > 0 ? 'Panitia akan memverifikasi bukti transfer Anda.' : 'Pendaftaran gratis langsung tercatat.'}</p>
                                </div>
                            ) : (
                                <div className="flex items-center gap-2 border-t border-slate-100 p-5 text-sm text-slate-500 dark:border-white/10">
                                    <Lock className="h-4 w-4" /> {needCat && !d.kategori_nama ? 'Pilih kategori dan kegiatan dulu.' : 'Tidak ada kegiatan yang bisa didaftar.'}
                                </div>
                            )}
                        </div>
                    </aside>
                </form>
                )}
            </main>
            {!phone && <Footer />}
        </div>
    );
}
