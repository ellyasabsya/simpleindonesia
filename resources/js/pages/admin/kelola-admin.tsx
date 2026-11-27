import { Head, router, useForm } from '@inertiajs/react';
import { Check, Crown, Eye, EyeOff, KeyRound, Mail, Pencil, Send, ShieldCheck, Trash2, UserPlus, Users, X } from 'lucide-react';
import { FormEvent, useState } from 'react';
import AdminLayout from '@/components/admin/admin-layout';
import { adminMenu } from '@/data/admin-menu';

type Row = { id: number; name: string; email: string; is_super: boolean; is_self: boolean; full: boolean; permissions: string[] };
type Shape = { email: string; full: boolean; permissions: string[] };

const blank: Shape = { email: '', full: true, permissions: [] };
const groups = adminMenu
    .map((g) => ({ title: g.title, items: g.items.filter((i) => i.href !== '/admin' && i.href !== '/admin/kelola-admin') }))
    .filter((g) => g.items.length > 0);
const labelOf: Record<string, string> = Object.fromEntries(groups.flatMap((g) => g.items.map((i) => [i.href, i.label])));

const card = 'rounded-2xl border border-slate-200 bg-white/80 shadow-sm backdrop-blur dark:border-white/10 dark:bg-white/5';
const input =
    'mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30 disabled:bg-slate-50 disabled:opacity-70 dark:border-white/10 dark:bg-white/5';
const label = 'text-[11px] font-bold uppercase tracking-wider text-slate-500';
const ghostBtn =
    'inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 dark:border-white/10 dark:bg-white/10 dark:text-slate-100 dark:hover:bg-white/20';
const primaryBtn =
    'inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:brightness-110 disabled:opacity-60';
const noAuto = { autoCapitalize: 'off', autoCorrect: 'off', spellCheck: false } as const;

function Err({ m }: { m?: string }) {
    return m ? <p className="mt-1.5 text-xs font-semibold text-rose-600">{m}</p> : null;
}

function initials(r: Row) {
    const words = (r.name || r.email).trim().split(/\s+/);
    return ((words[0]?.[0] ?? '') + (words.length > 1 ? (words[1]?.[0] ?? '') : '')).toUpperCase() || '?';
}

function Stat({ icon: Icon, value, text }: { icon: typeof Users; value: number; text: string }) {
    return (
        <div className="flex items-center gap-3 rounded-2xl border border-white/20 bg-white/10 px-4 py-3">
            <Icon className="h-5 w-5 text-white/80" />
            <div>
                <div className="text-xl leading-none font-extrabold tabular-nums">{value}</div>
                <div className="mt-1 text-[11px] font-semibold tracking-wide text-white/75 uppercase">{text}</div>
            </div>
        </div>
    );
}

export default function KelolaAdmin({ admins }: { admins: Row[] }) {
    const form = useForm<Shape>(blank);
    const pwForm = useForm({ current_password: '', password: '', password_confirmation: '' });
    const [editing, setEditing] = useState<Row | null>(null);
    const [showPw, setShowPw] = useState(false);
    const [resetId, setResetId] = useState<number | null>(null);
    const [resetPw, setResetPw] = useState('');
    const [resetErr, setResetErr] = useState('');

    const fullCount = admins.filter((a) => a.is_super || a.full).length;

    const reset = () => {
        form.setData(blank);
        form.clearErrors();
        setEditing(null);
    };

    const edit = (r: Row) => {
        form.setData({ email: r.email, full: r.full, permissions: r.permissions });
        form.clearErrors();
        setEditing(r);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const toggleMenu = (href: string) =>
        form.setData('permissions', form.data.permissions.includes(href) ? form.data.permissions.filter((h) => h !== href) : [...form.data.permissions, href]);

    const toggleGroup = (hrefs: string[]) => {
        const all = hrefs.every((h) => form.data.permissions.includes(h));
        form.setData('permissions', all ? form.data.permissions.filter((h) => !hrefs.includes(h)) : Array.from(new Set([...form.data.permissions, ...hrefs])));
    };

    const submit = (e: FormEvent) => {
        e.preventDefault();
        const opts = { preserveScroll: true, onSuccess: reset };
        if (editing) {
            form.patch(`/admin/kelola-admin/${editing.id}`, opts);
        } else {
            form.post('/admin/kelola-admin', opts);
        }
    };

    const submitPw = (e: FormEvent) => {
        e.preventDefault();
        pwForm.patch('/admin/kelola-admin/kata-sandi', { preserveScroll: true, onSuccess: () => pwForm.reset() });
    };

    const closeReset = () => {
        setResetId(null);
        setResetPw('');
        setResetErr('');
    };

    const doReset = (r: Row) => {
        setResetErr('');
        router.patch(`/admin/kelola-admin/${r.id}/kata-sandi`, { password: resetPw }, {
            preserveScroll: true,
            onSuccess: closeReset,
            onError: (e) => setResetErr(String(Object.values(e)[0])),
        });
    };

    const remove = (r: Row) => {
        if (confirm(`Cabut akses admin ${r.email}? Akunnya tetap ada sebagai pengguna biasa.`)) {
            router.delete(`/admin/kelola-admin/${r.id}`, { preserveScroll: true, onError: (e) => alert(String(Object.values(e)[0])) });
        }
    };

    return (
        <AdminLayout title="Kelola Admin">
            <Head title="Kelola Admin" />
            <div className="w-full space-y-5">
                <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-700 via-blue-600 to-violet-600 px-6 py-6 text-white shadow-lg shadow-indigo-500/20 sm:px-7">
                    <div className="pointer-events-none absolute -top-16 -right-12 h-52 w-52 rounded-full bg-white/10" />
                    <div className="relative">
                        <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-semibold tracking-[0.25em] uppercase">
                            <span className="h-1.5 w-1.5 rounded-full bg-amber-300" /> Sistem
                        </span>
                        <h2 className="mt-3 text-2xl font-extrabold">Kelola Admin</h2>
                        <p className="mt-1 max-w-2xl text-sm text-white/85">Tambah atau cabut admin dan atur menu yang boleh dibuka tiap admin. Halaman ini hanya bisa dibuka admin utama.</p>
                        <div className="mt-5 grid grid-cols-3 gap-3 sm:max-w-md">
                            <Stat icon={Users} value={admins.length} text="Admin" />
                            <Stat icon={ShieldCheck} value={fullCount} text="Akses penuh" />
                            <Stat icon={KeyRound} value={admins.length - fullCount} text="Terbatas" />
                        </div>
                    </div>
                </div>

                <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start">
                    <div className="space-y-3">
                        <h3 className="px-1 text-xs font-bold tracking-[0.2em] text-slate-400 uppercase">Daftar admin</h3>
                        {admins.map((r) => (
                            <div key={r.id} className={`${card} p-4 transition ${editing?.id === r.id ? 'ring-2 ring-indigo-400' : ''}`}>
                                <div className="flex items-start gap-3">
                                    <div
                                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-extrabold text-white shadow-sm ${r.is_super ? 'bg-gradient-to-br from-amber-400 to-orange-500' : 'bg-gradient-to-br from-indigo-500 to-violet-600'}`}
                                    >
                                        {initials(r)}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <span className="text-base font-extrabold">{r.name}</span>
                                            {r.is_super && (
                                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                                                    <Crown className="h-3 w-3" /> Admin utama
                                                </span>
                                            )}
                                            {r.is_self && <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">Anda</span>}
                                        </div>
                                        <div className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-500">
                                            <Mail className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">{r.email}</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-bold">
                                    {r.is_super || r.full ? (
                                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-0.5 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-300">
                                            <Check className="h-3 w-3" /> Akses penuh
                                        </span>
                                    ) : r.permissions.length === 0 ? (
                                        <span className="rounded-md bg-rose-100 px-2 py-0.5 text-rose-700">Belum ada menu</span>
                                    ) : (
                                        <>
                                            {r.permissions.slice(0, 6).map((h) => (
                                                <span key={h} className="rounded-md bg-indigo-50 px-2 py-0.5 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-200">
                                                    {labelOf[h] ?? h}
                                                </span>
                                            ))}
                                            {r.permissions.length > 6 && <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-600 dark:bg-white/10">+{r.permissions.length - 6} lagi</span>}
                                        </>
                                    )}
                                </div>

                                {resetId === r.id && (
                                    <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-3 dark:bg-white/5">
                                        <input
                                            type="text"
                                            autoComplete="off"
                                            {...noAuto}
                                            className={`${input} !mt-0 max-w-[240px] flex-1`}
                                            value={resetPw}
                                            onChange={(e) => setResetPw(e.target.value)}
                                            placeholder="Kata sandi baru (min. 8)"
                                        />
                                        <button type="button" onClick={() => doReset(r)} className={ghostBtn}>Simpan</button>
                                        <button type="button" onClick={closeReset} className={ghostBtn}>Batal</button>
                                        {resetErr && <p className="w-full text-xs font-semibold text-rose-600">{resetErr}</p>}
                                    </div>
                                )}

                                {!r.is_super && (
                                    <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3 dark:border-white/10">
                                        <button type="button" onClick={() => router.post(`/admin/kelola-admin/${r.id}/undang`, {}, { preserveScroll: true })} className={ghostBtn}>
                                            <Send className="h-3.5 w-3.5" /> Kirim link
                                        </button>
                                        <button type="button" onClick={() => { setResetId(r.id); setResetPw(''); setResetErr(''); }} className={ghostBtn}>
                                            <KeyRound className="h-3.5 w-3.5" /> Reset sandi
                                        </button>
                                        <button type="button" onClick={() => edit(r)} className={ghostBtn}>
                                            <Pencil className="h-3.5 w-3.5" /> Ubah akses
                                        </button>
                                        {!r.is_self && (
                                            <button type="button" onClick={() => remove(r)} className={`${ghostBtn} !text-rose-600 sm:ml-auto`}>
                                                <Trash2 className="h-3.5 w-3.5" /> Hapus
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>

                    <div className="space-y-5">
                        <form onSubmit={submit} className={`${card} space-y-4 p-5`}>
                            <div className="flex items-center justify-between gap-3">
                                <h3 className="flex items-center gap-2 text-base font-extrabold">
                                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600">
                                        <UserPlus className="h-4 w-4" />
                                    </span>
                                    {editing ? 'Ubah akses' : 'Tambah admin'}
                                </h3>
                                {editing && (
                                    <button type="button" onClick={reset} className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-800">
                                        <X className="h-3.5 w-3.5" /> Batal
                                    </button>
                                )}
                            </div>

                            <div>
                                <div className={label}>Email</div>
                                <input
                                    type="email"
                                    {...noAuto}
                                    className={input}
                                    disabled={!!editing}
                                    value={form.data.email}
                                    onChange={(e) => form.setData('email', e.target.value)}
                                    placeholder="nama@gmail.com"
                                />
                                <Err m={form.errors.email} />
                                {!editing && (
                                    <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                                        Akun baru dibuat otomatis dan link untuk mengatur kata sandi dikirim ke email ini. Kalau email sudah terdaftar, kata sandi lamanya tetap berlaku.
                                    </p>
                                )}
                            </div>

                            <div>
                                <div className={label}>Hak akses menu</div>
                                <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-white/10">
                                    {[
                                        { v: true, t: 'Akses penuh' },
                                        { v: false, t: 'Pilih menu' },
                                    ].map((o) => (
                                        <button
                                            key={o.t}
                                            type="button"
                                            onClick={() => form.setData('full', o.v)}
                                            className={`rounded-lg px-3 py-2 text-sm font-bold transition ${form.data.full === o.v ? 'bg-white text-indigo-700 shadow-sm dark:bg-slate-800 dark:text-indigo-300' : 'text-slate-500'}`}
                                        >
                                            {o.t}
                                        </button>
                                    ))}
                                </div>

                                {!form.data.full && (
                                    <div className="mt-3 space-y-3">
                                        {groups.map((g) => {
                                            const hrefs = g.items.map((i) => i.href);
                                            const all = hrefs.every((h) => form.data.permissions.includes(h));
                                            return (
                                                <div key={g.title}>
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-[11px] font-bold tracking-[0.2em] text-slate-400 uppercase">{g.title}</span>
                                                        <button type="button" onClick={() => toggleGroup(hrefs)} className="text-[11px] font-bold text-indigo-600 hover:underline">
                                                            {all ? 'Kosongkan' : 'Pilih semua'}
                                                        </button>
                                                    </div>
                                                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                                                        {g.items.map((i) => {
                                                            const on = form.data.permissions.includes(i.href);
                                                            return (
                                                                <button
                                                                    key={i.href}
                                                                    type="button"
                                                                    onClick={() => toggleMenu(i.href)}
                                                                    className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-bold transition ${on ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm' : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300 dark:border-white/10 dark:bg-white/5 dark:text-slate-200'}`}
                                                                >
                                                                    {on && <Check className="h-3 w-3" />} {i.label}
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                        <p className="text-xs text-slate-500">{form.data.permissions.length} menu dipilih.</p>
                                    </div>
                                )}
                                <Err m={form.errors.permissions} />
                                <p className="mt-2 text-xs text-slate-500">Dashboard selalu bisa dibuka. Kelola Admin hanya untuk admin utama.</p>
                            </div>

                            <button type="submit" disabled={form.processing} className={`${primaryBtn} w-full`}>
                                {form.processing ? 'Menyimpan…' : editing ? 'Simpan akses' : 'Tambah admin'}
                            </button>
                        </form>

                        <form onSubmit={submitPw} className={`${card} space-y-3 p-5`}>
                            <div className="flex items-center justify-between">
                                <h3 className="flex items-center gap-2 text-base font-extrabold">
                                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
                                        <KeyRound className="h-4 w-4" />
                                    </span>
                                    Ubah kata sandi Anda
                                </h3>
                                <button type="button" onClick={() => setShowPw((v) => !v)} className="text-slate-400 hover:text-slate-700" aria-label="Tampilkan atau sembunyikan kata sandi">
                                    {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                </button>
                            </div>
                            <div>
                                <div className={label}>Kata sandi lama</div>
                                <input type={showPw ? 'text' : 'password'} autoComplete="current-password" {...noAuto} className={input} value={pwForm.data.current_password} onChange={(e) => pwForm.setData('current_password', e.target.value)} />
                                <Err m={pwForm.errors.current_password} />
                            </div>
                            <div>
                                <div className={label}>Kata sandi baru</div>
                                <input type={showPw ? 'text' : 'password'} autoComplete="new-password" {...noAuto} className={input} value={pwForm.data.password} onChange={(e) => pwForm.setData('password', e.target.value)} placeholder="min. 8 karakter" />
                                <Err m={pwForm.errors.password} />
                            </div>
                            <div>
                                <div className={label}>Ulangi kata sandi baru</div>
                                <input type={showPw ? 'text' : 'password'} autoComplete="new-password" {...noAuto} className={input} value={pwForm.data.password_confirmation} onChange={(e) => pwForm.setData('password_confirmation', e.target.value)} />
                            </div>
                            <button type="submit" disabled={pwForm.processing} className={`${primaryBtn} w-full`}>
                                {pwForm.processing ? 'Menyimpan…' : 'Simpan kata sandi'}
                            </button>
                        </form>
                    </div>
                </div>
            </div>
        </AdminLayout>
    );
}
