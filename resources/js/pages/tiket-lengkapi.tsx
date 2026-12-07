import { Head, useForm } from '@inertiajs/react';
import { CheckCircle2 } from 'lucide-react';
import type { FormEvent } from 'react';

type Field = { key: string; label: string; type: 'text' | 'textarea' | 'number' | 'select' | 'checkbox' | 'date' | 'file'; required: boolean; options?: string[] };
type Props = { eventTitle: string; holderName: string; fields: Field[]; answers: Record<string, string | string[]>; completed: boolean; saveUrl: string };

const input = 'w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30';

export default function TiketLengkapi({ eventTitle, holderName, fields, answers, completed, saveUrl }: Props) {
    const form = useForm<{ answers: Record<string, string | string[]> }>({ answers: { ...answers } });
    const errors = form.errors as Record<string, string>;
    const set = (k: string, v: string | string[]) => form.setData('answers', { ...form.data.answers, [k]: v });
    const submit = (e: FormEvent) => { e.preventDefault(); form.post(saveUrl, { preserveScroll: true }); };

    return (
        <div className="min-h-screen bg-slate-100 px-4 py-8">
            <Head title={`Lengkapi data - ${eventTitle}`} />
            <div className="mx-auto max-w-xl space-y-4">
                <div className="rounded-3xl bg-white p-5 shadow-sm">
                    <p className="text-sm font-semibold text-indigo-700">{eventTitle}</p>
                    <h1 className="mt-1 text-xl font-extrabold text-slate-900">Lengkapi data peserta</h1>
                    <p className="mt-1 text-sm text-slate-600">Untuk: <span className="font-bold">{holderName}</span></p>
                    {completed && (
                        <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-sm font-semibold text-emerald-800"><CheckCircle2 className="h-4 w-4" /> Data sudah terkirim. Anda boleh mengubahnya.</p>
                    )}
                </div>
                <form onSubmit={submit} className="space-y-4 rounded-3xl bg-white p-5 shadow-sm">
                    {fields.map((f) => {
                        const val = form.data.answers[f.key];
                        const err = errors['answers.' + f.key];
                        return (
                            <div key={f.key} className="space-y-1.5">
                                <label className="block text-sm font-bold text-slate-800">{f.label}{f.required && <span className="text-rose-600"> *</span>}</label>
                                {f.type === 'textarea' && <textarea rows={3} value={typeof val === 'string' ? val : ''} onChange={(e) => set(f.key, e.target.value)} className={input} />}
                                {(f.type === 'text' || f.type === 'number' || f.type === 'date') && <input type={f.type} value={typeof val === 'string' || typeof val === 'number' ? String(val) : ''} onChange={(e) => set(f.key, e.target.value)} className={input} />}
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
                                                <label key={o} className="flex items-center gap-2 text-base text-slate-800">
                                                    <input type="checkbox" className="size-4" checked={cur.includes(o)} onChange={(e) => set(f.key, e.target.checked ? [...cur, o] : cur.filter((x) => x !== o))} /> {o}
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
            </div>
        </div>
    );
}
