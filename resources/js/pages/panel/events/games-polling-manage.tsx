import PanelLayout from '@/components/panel/panel-layout';
import { Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';

type Question = { id: number; question: string; type: string; active: boolean; options: string[] };
type Poll = { id: number; title: string; questions: Question[] };

const card = 'rounded-3xl border border-white/70 bg-white/85 p-5 shadow-sm dark:border-white/10 dark:bg-white/5';
const input = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-slate-900';
const btn = 'rounded-full bg-gradient-to-r from-blue-600 to-violet-600 px-5 py-2 text-sm font-bold text-white disabled:opacity-50';
const ghost = 'rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold dark:border-white/10';

function QuestionForm({ url, initial, onDone }: { url: string; initial?: Question; onDone?: () => void }) {
    const f = useForm({
        question: initial?.question ?? '',
        type: initial?.type ?? 'single',
        options: initial && initial.type !== 'boolean' ? initial.options.join('\n') : '',
    });
    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        f.transform((d) => ({ ...d, options: d.type === 'boolean' ? [] : d.options.split('\n').map((s) => s.trim()).filter(Boolean) }));
        const opt = { preserveScroll: true, onSuccess: () => (initial ? onDone?.() : f.reset()) };
        if (initial) f.put(url, opt);
        else f.post(url, opt);
    };

    return (
        <form onSubmit={submit} className="mt-4 space-y-3 rounded-2xl border border-dashed border-slate-300 p-4 dark:border-white/20">
            <input className={input} placeholder="Tulis pertanyaan" maxLength={300} value={f.data.question} onChange={(e) => f.setData('question', e.target.value)} />
            <select className={input} value={f.data.type} onChange={(e) => f.setData('type', e.target.value)}>
                <option value="single">Pilihan tunggal</option>
                <option value="multiple">Pilihan ganda</option>
                <option value="boolean">Benar atau Salah</option>
            </select>
            {f.data.type !== 'boolean' && (
                <textarea className={input} rows={4} placeholder="Satu pilihan jawaban per baris" value={f.data.options} onChange={(e) => f.setData('options', e.target.value)} />
            )}
            {Object.values(f.errors).map((m) => <p key={m} className="text-xs text-rose-600">{m}</p>)}
            <div className="flex gap-2">
                <button type="submit" className={btn} disabled={f.processing || !f.data.question.trim()}>{initial ? 'Simpan perubahan' : 'Tambah pertanyaan'}</button>
                {initial && <button type="button" className={ghost} onClick={onDone}>Batal</button>}
            </div>
        </form>
    );
}

export default function Manage({ eventId, polls }: { eventId: number; polls: Poll[] }) {
    const base = `/panel/event/${eventId}/games/live-polling`;
    const f = useForm({ title: '' });
    const [editing, setEditing] = useState<number | null>(null);

    return (
        <PanelLayout title="Kelola Pertanyaan">
            <div className="space-y-4 pb-24">
                <Link href={base} className={`${ghost} inline-block bg-white dark:bg-white/5`}>Buka mode presentasi</Link>

                <form onSubmit={(e) => { e.preventDefault(); f.post(`${base}/polls`, { preserveScroll: true, onSuccess: () => f.reset() }); }} className={`${card} flex flex-col gap-3 sm:flex-row`}>
                    <input className={input} placeholder="Judul polling baru" maxLength={150} value={f.data.title} onChange={(e) => f.setData('title', e.target.value)} />
                    <button type="submit" className={`${btn} shrink-0`} disabled={f.processing || !f.data.title.trim()}>Buat polling</button>
                </form>

                {polls.map((p) => (
                    <section key={p.id} className={card}>
                        <h2 className="text-lg font-extrabold">{p.title}</h2>
                        {p.questions.map((q) =>
                            editing === q.id ? (
                                <QuestionForm key={q.id} url={`${base}/questions/${q.id}`} initial={q} onDone={() => setEditing(null)} />
                            ) : (
                                <div key={q.id} className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 p-4 dark:border-white/10">
                                    <div className="min-w-0 flex-1">
                                        <p className="font-bold">{q.question}</p>
                                        <p className="text-sm text-slate-500">{q.options.join(' · ')}</p>
                                    </div>
                                    <button type="button" className={q.active ? btn : ghost} onClick={() => router.post(`${base}/questions/${q.id}/show`, {}, { preserveScroll: true })}>
                                        {q.active ? 'Sembunyikan' : 'Tampilkan'}
                                    </button>
                                    <button type="button" className={ghost} onClick={() => setEditing(q.id)}>Edit</button>
                                    <button type="button" className={`${ghost} text-rose-600`} onClick={() => window.confirm('Hapus pertanyaan ini?') && router.delete(`${base}/questions/${q.id}`, { preserveScroll: true })}>
                                        Hapus
                                    </button>
                                </div>
                            ),
                        )}
                        <QuestionForm url={`${base}/polls/${p.id}/questions`} />
                    </section>
                ))}
            </div>
        </PanelLayout>
    );
}
