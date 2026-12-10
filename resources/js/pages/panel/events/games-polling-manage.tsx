import PanelLayout from '@/components/panel/panel-layout';
import { Link, router, useForm } from '@inertiajs/react';
import { Pencil, Play, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';

type Question = { id: number; question: string; type: string; options: string[] };
type Poll = { id: number; title: string; questions: Question[] };

const card = 'rounded-3xl border border-white/70 bg-white/90 p-5 shadow-sm dark:border-white/10 dark:bg-white/5';
const input = 'w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm dark:border-white/10 dark:bg-slate-900';
const btn = 'inline-flex h-11 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-blue-600 to-violet-600 px-5 text-sm font-bold text-white disabled:opacity-50';
const icon = 'grid h-10 w-10 shrink-0 place-items-center rounded-full border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:text-slate-300';
const TYPES = [['single', 'Pilih satu'], ['multiple', 'Pilih banyak'], ['boolean', 'Benar / Salah']];

function QuestionForm({ url, initial, onClose }: { url: string; initial?: Question; onClose: () => void }) {
    const f = useForm({ question: initial?.question ?? '', type: initial?.type ?? 'single', options: initial && initial.type !== 'boolean' ? initial.options : ['', ''] });
    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        f.transform((d) => ({ ...d, options: d.type === 'boolean' ? [] : d.options.map((s) => s.trim()).filter(Boolean) }));
        const opt = { preserveScroll: true, onSuccess: onClose };
        if (initial) f.put(url, opt);
        else f.post(url, opt);
    };
    const set = (i: number, v: string) => f.setData('options', f.data.options.map((o, j) => (j === i ? v : o)));

    return (
        <form onSubmit={submit} className="mt-3 space-y-3 rounded-2xl border-2 border-indigo-300 p-4">
            <input autoFocus className={`${input} text-base font-bold`} placeholder="Tulis soalnya di sini" maxLength={300} value={f.data.question} onChange={(e) => f.setData('question', e.target.value)} />
            <div className="flex flex-wrap gap-2">
                {TYPES.map(([k, label]) => (
                    <button key={k} type="button" onClick={() => f.setData('type', k)} className={`rounded-full px-4 py-2 text-sm font-bold ${f.data.type === k ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300'}`}>{label}</button>
                ))}
            </div>
            {f.data.type !== 'boolean' && (
                <div className="space-y-2">
                    {f.data.options.map((o, i) => (
                        <div key={i} className="flex gap-2">
                            <input className={input} placeholder={`Jawaban ${i + 1}`} maxLength={150} value={o} onChange={(e) => set(i, e.target.value)} />
                            {f.data.options.length > 2 && <button type="button" aria-label="Hapus jawaban" className={icon} onClick={() => f.setData('options', f.data.options.filter((_, j) => j !== i))}><X className="h-4 w-4" /></button>}
                        </div>
                    ))}
                    {f.data.options.length < 8 && <button type="button" className="text-sm font-bold text-indigo-600" onClick={() => f.setData('options', [...f.data.options, ''])}>+ Tambah jawaban</button>}
                </div>
            )}
            {Object.values(f.errors).map((m) => <p key={m} className="text-xs text-rose-600">{m}</p>)}
            <div className="flex gap-2">
                <button type="submit" className={btn} disabled={f.processing || !f.data.question.trim()}>Simpan soal</button>
                <button type="button" className="px-4 text-sm font-semibold text-slate-500" onClick={onClose}>Batal</button>
            </div>
        </form>
    );
}

export default function Manage({ eventId, polls }: { eventId: number; polls: Poll[] }) {
    const base = `/panel/event/${eventId}/games/live-polling`;
    const f = useForm({ title: '' });
    const [open, setOpen] = useState<string | null>(null);
    const close = () => setOpen(null);

    return (
        <PanelLayout title="Kelola Soal">
            <div className="mx-auto max-w-3xl space-y-4 pb-24">
                <Link href={base} className={`${btn} h-14 w-full text-base`}><Play className="h-5 w-5" /> Mainkan</Link>
                {[...polls].reverse().map((p) => (
                    <section key={p.id} className={card}>
                        <h2 className="text-lg font-extrabold">{p.title} <span className="text-sm font-semibold text-slate-400">· {p.questions.length} soal</span></h2>
                        {p.questions.map((q, i) =>
                            open === `q${q.id}` ? (
                                <QuestionForm key={q.id} url={`${base}/questions/${q.id}`} initial={q} onClose={close} />
                            ) : (
                                <div key={q.id} className="mt-3 flex items-center gap-3 rounded-2xl bg-slate-50 p-3 dark:bg-white/5">
                                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-indigo-600 text-sm font-black text-white">{i + 1}</span>
                                    <p className="min-w-0 flex-1 truncate font-bold">{q.question}</p>
                                    <button type="button" aria-label="Edit" className={icon} onClick={() => setOpen(`q${q.id}`)}><Pencil className="h-4 w-4" /></button>
                                    <button type="button" aria-label="Hapus" className={`${icon} text-rose-600`} onClick={() => window.confirm('Hapus soal ini?') && router.delete(`${base}/questions/${q.id}`, { preserveScroll: true })}><Trash2 className="h-4 w-4" /></button>
                                </div>
                            ),
                        )}
                        {open === `new${p.id}` ? (
                            <QuestionForm url={`${base}/polls/${p.id}/questions`} onClose={close} />
                        ) : (
                            <button type="button" onClick={() => setOpen(`new${p.id}`)} className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-indigo-300 text-sm font-bold text-indigo-600"><Plus className="h-4 w-4" /> Soal baru</button>
                        )}
                    </section>
                ))}
                <form onSubmit={(e) => { e.preventDefault(); f.post(`${base}/polls`, { preserveScroll: true, onSuccess: () => f.reset() }); }} className={`${card} flex flex-col gap-3 sm:flex-row`}>
                    <input className={input} placeholder="Nama paket soal baru" maxLength={150} value={f.data.title} onChange={(e) => f.setData('title', e.target.value)} />
                    <button type="submit" className={`${btn} shrink-0`} disabled={f.processing || !f.data.title.trim()}>Buat paket</button>
                </form>
            </div>
        </PanelLayout>
    );
}
