import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import PageBackground from '@/components/page-background';
import UserLayout from '@/components/user/user-layout';
import { useState } from 'react';
import type { FormEvent } from 'react';

type Field = { key: string; label: string; type: 'text' | 'textarea' | 'number' | 'select' | 'checkbox' | 'date' | 'file'; required: boolean; options?: string[] };
type Props = { eventTitle: string; holderName: string; fields: Field[]; answers: Record<string, string | string[]>; completed: boolean; saveUrl: string };

const input = 'w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30';

const mask = (t: string) => t.slice(0, 2) + '•'.repeat(Math.min(Math.max(t.length - 2, 4), 10));

export default function TiketLengkapi({ eventTitle, holderName, fields, answers, completed, saveUrl }: Props) {
    const form = useForm<{ answers: Record<string, string | string[]> }>({ answers: { ...answers } });
    const errors = form.errors as Record<string, string>;
    const [editing, setEditing] = useState(false);
    const set = (k: string, v: string | string[]) => form.setData('answers', { ...form.data.answers, [k]: v });
    const submit = (e: FormEvent) => { e.preventDefault(); form.post(saveUrl, { preserveScroll: true, onSuccess: () => setEditing(false) }); };

    const user = usePage<{ auth?: { user?: unknown } }>().props.auth?.user;
    const body = (
            <div className="mx-auto max-w-3xl space-y-4">
                <Link href={user ? '/tiket' : '/'} className="inline-flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-slate-800 dark:text-slate-300">
                    <ArrowLeft className="h-4 w-4" /> Kembali
                </Link>
                <div className="rounded-3xl bg-white p-5 shadow-sm">
                    <p className="text-sm font-semibold text-indigo-700">{eventTitle}</p>
                    <h1 className="mt-1 text-xl font-extrabold text-slate-900">Lengkapi data peserta</h1>
                    <p className="mt-1 text-sm text-slate-600">Untuk: <span className="font-bold">{holderName}</span></p>
                    {completed && (
                        <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-sm font-semibold text-emerald-800"><CheckCircle2 className="h-4 w-4" /> Data sudah terkirim. Anda boleh mengubahnya.</p>
                    )}
                </div>
                {completed && !editing ? (
                    <div className="space-y-4 rounded-3xl bg-white p-5 shadow-sm">
                        <p className="text-sm text-slate-500">Demi keamanan, data yang sudah dikirim ditampilkan tersamar.</p>
                        {fields.map((f) => {
                            const v = answers[f.key];
                            const text = Array.isArray(v) ? v.join(', ') : v == null ? '' : String(v);
                            const hide = ['text', 'textarea', 'number', 'date'].includes(f.type);
                            return (
                                <div key={f.key}>
                                    <p className="text-sm font-bold text-slate-500">{f.label}</p>
                                    <p className="mt-0.5 break-all text-base font-semibold text-slate-900">{text ? (hide ? mask(text) : text) : '-'}</p>
                                </div>
                            );
                        })}
                        <button type="button" onClick={() => { form.setData('answers', { ...answers }); setEditing(true); }} className="w-full rounded-xl border border-indigo-200 bg-indigo-50 px-5 py-3 text-base font-bold text-indigo-700 hover:bg-indigo-100">Ubah data</button>
                    </div>
                ) : (
                <form onSubmit={submit} className="space-y-4 rounded-3xl bg-white p-5 shadow-sm">
                    {fields.map((f) => {
                        const val = form.data.answers[f.key];
                        const err = errors['answers.' + f.key];
                        return (
                            <div key={f.key} className="space-y-1.5">
                                <label className="block text-sm font-bold text-slate-800">{f.label}{f.required && <span className="text-rose-600"> *</span>}</label>
                                {f.type === 'textarea' && <textarea rows={3} value={typeof val === 'string' ? val : ''} onChange={(e) => set(f.key, e.target.value)} className={input} />}
                                {(f.type === 'text' || f.type === 'number' || f.type === 'date') && <input type={f.type === 'number' || (f.type === 'date' && typeof val === 'string' && val.includes('•')) ? 'text' : f.type} inputMode={f.type === 'number' ? 'numeric' : undefined} maxLength={/\bNIK\b/i.test(f.label ?? '') ? 16 : undefined} onFocus={(e) => { if (e.target.value.includes('•')) { if (f.type === 'date') { set(f.key, ''); } else { const t = e.target; setTimeout(() => t.select(), 0); } } }} value={typeof val === 'string' || typeof val === 'number' ? String(val) : ''} onChange={(e) => set(f.key, e.target.value)} className={input} />}
                                {f.type === 'select' && (
                                    <select value={typeof val === 'string' ? val : ''} onChange={(e) => set(f.key, e.target.value)} className={input}>
                                        <option value="">Pilih</option>
                                        {(f.options ?? []).map((o) => <option key={o} value={o}>{o}</option>)}
                                    </select>
                                )}
                                {f.type === 'checkbox' && (
                                    <div className="space-y-1.5">
                                        {(f.options ?? []).map((o) => {
                                            const cur = Array.isArray(val) ? val : [];
                                            return (
                                                <label key={o} className="flex items-center gap-2 py-1.5 text-base text-slate-800">
                                                    <input type="checkbox" className="size-5" checked={cur.includes(o)} onChange={(e) => set(f.key, e.target.checked ? [...cur, o] : cur.filter((x) => x !== o))} /> {o}
                                                </label>
                                            );
                                        })}
                                    </div>
                                )}
                                {err && <p className="text-sm font-semibold text-rose-600">{err}</p>}
                            </div>
                        );
                    })}
                    <button type="submit" disabled={form.processing} className="w-full rounded-xl bg-indigo-600 px-5 py-3 text-base font-bold text-white hover:bg-indigo-700 disabled:opacity-60">{form.processing ? 'Mengirim...' : completed ? 'Perbarui data' : 'Kirim data'}</button>
                </form>
                )}
            </div>
    );

    if (user) {
        return <UserLayout title="Lengkapi data" hasPanel={false}>{body}</UserLayout>;
    }

    return (
        <>
            <Head title={`Lengkapi data - ${eventTitle}`} />
            <PageBackground />
            <div className="relative min-h-screen px-4 py-8">
                <div className="mx-auto mb-6 max-w-3xl">
                    <Link href="/" className="inline-flex items-center gap-3">
                        <img src="/logo-s-sm.png" alt="SIMPLE" className="h-10 w-10 shrink-0 object-contain" />
                        <span className="text-xl font-extrabold tracking-[0.2em] text-indigo-900 dark:text-white">SIMPLE</span>
                    </Link>
                </div>
                {body}
            </div>
        </>
    );
}
