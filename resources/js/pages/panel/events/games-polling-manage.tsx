import PanelLayout from '@/components/panel/panel-layout';
import { Link, router, useForm } from '@inertiajs/react';
import { Pencil, Play, Plus, Search, Trash2, X } from 'lucide-react';
import { useState } from 'react';

type Question = { id: number; question: string; type: string; options: string[] };
type Poll = { id: number; title: string; questions: Question[] };

const input = 'w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm dark:border-white/10 dark:bg-slate-900';
const btn = 'inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-blue-600 to-violet-600 px-5 text-sm font-bold text-white disabled:opacity-50';
const pill = (on: boolean) => `shrink-0 rounded-full px-4 py-1.5 text-sm font-bold ${on ? 'bg-indigo-600 text-white' : 'bg-white text-slate-600 dark:bg-white/10 dark:text-slate-300'}`;
const TYPES: Record<string, string> = { single: 'Pilihan ganda', multiple: 'Pilih banyak', boolean: 'Benar / Salah' };

function Editor({ url, initial, onClose }: { url: string; initial?: Question; onClose: () => void }) {
    const f = useForm({ question: initial?.question ?? '', type: initial?.type ?? 'single', options: initial && initial.type !== 'boolean' ? initial.options : ['', ''] });
    const [saved, setSaved] = useState(0);
    const save = (again: boolean) => {
        f.transform((d) => ({ ...d, options: d.type === 'boolean' ? [] : d.options.map((s) => s.trim()).filter(Boolean) }));
        const opt = {
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => {
                if (!again) return onClose();
                f.setData({ question: '', type: f.data.type, options: ['', ''] });
                setSaved((n) => n + 1);
            },
        };
        if (initial) f.put(url, opt);
        else f.post(url, opt);
    };

    return (
        <div className="fixed inset-0 z-[10000] grid place-items-center bg-slate-900/60 p-4">
            <form onSubmit={(e) => { e.preventDefault(); save(false); }} className="max-h-full w-full max-w-lg space-y-3 overflow-y-auto rounded-3xl bg-white p-5 dark:bg-slate-900">
                <div className="flex items-center justify-between">
                    <h2 className="text-lg font-extrabold">{initial ? 'Edit soal' : 'Soal baru'}</h2>
                    <button type="button" aria-label="Tutup" onClick={onClose}><X /></button>
                </div>
                {saved > 0 && <p className="text-sm font-bold text-emerald-600">{saved} soal tersimpan</p>}
                <textarea key={saved} autoFocus rows={2} maxLength={300} className={`${input} text-base font-bold`} placeholder="Tulis soalnya di sini" value={f.data.question} onChange={(e) => f.setData('question', e.target.value)} />
                <div className="flex flex-wrap gap-2">
                    {Object.entries(TYPES).map(([k, label]) => (
                        <button key={k} type="button" className={`${pill(f.data.type === k)} border border-slate-200 dark:border-white/10`} onClick={() => f.setData('type', k)}>{label}</button>
                    ))}
                </div>
                {f.data.type !== 'boolean' && (
                    <>
                        {f.data.options.map((o, i) => (
                            <div key={i} className="flex items-center gap-2">
                                <input className={input} placeholder={`Jawaban ${i + 1}`} maxLength={150} value={o} onChange={(e) => f.setData('options', f.data.options.map((x, j) => (j === i ? e.target.value : x)))} />
                                {f.data.options.length > 2 && <button type="button" aria-label="Hapus jawaban" onClick={() => f.setData('options', f.data.options.filter((_, j) => j !== i))}><X className="h-4 w-4" /></button>}
                            </div>
                        ))}
                        {f.data.options.length < 8 && <button type="button" className="text-sm font-bold text-indigo-600" onClick={() => f.setData('options', [...f.data.options, ''])}>+ Tambah jawaban</button>}
                    </>
                )}
                {Object.values(f.errors).map((m) => <p key={m} className="text-xs text-rose-600">{m}</p>)}
                <div className="flex flex-wrap justify-end gap-2">
                    {!initial && <button type="button" className="px-4 text-sm font-bold text-indigo-600 disabled:opacity-40" disabled={f.processing || !f.data.question.trim()} onClick={() => save(true)}>Simpan & tambah lagi</button>}
                    <button type="submit" className={btn} disabled={f.processing || !f.data.question.trim()}>Simpan</button>
                </div>
            </form>
        </div>
    );
}

export default function Manage({ eventId, polls }: { eventId: number; polls: Poll[] }) {
    const base = `/panel/event/${eventId}/games/live-polling`;
    const list = [...polls].reverse();
    const [tab, setTab] = useState<number | null>(null);
    const poll = list.find((p) => p.id === tab) ?? list[0];
    const [search, setSearch] = useState('');
    const [type, setType] = useState('');
    const [edit, setEdit] = useState<Question | 'new' | null>(null);
    const [naming, setNaming] = useState(false);
    const f = useForm({ title: '' });
    const rows = (poll?.questions ?? []).map((q, i) => ({ ...q, no: i + 1 }))
        .filter((q) => (!type || q.type === type) && q.question.toLowerCase().includes(search.toLowerCase()));

    return (
        <PanelLayout title="Kelola Soal">
            <div className="mx-auto max-w-4xl space-y-3 pb-24">
                <div className="flex items-center gap-2 overflow-x-auto">
                    {list.map((p) => (
                        <button key={p.id} type="button" className={pill(p.id === poll?.id)} onClick={() => setTab(p.id)}>{p.title} ({p.questions.length})</button>
                    ))}
                    <button type="button" className="shrink-0 px-2 text-sm font-bold text-indigo-600" onClick={() => setNaming(!naming)}>+ Paket</button>
                    <Link href={base} className={`${btn} ml-auto`}><Play className="h-4 w-4" /> Mainkan</Link>
                </div>
                {(naming || !poll) && (
                    <form className="flex gap-2" onSubmit={(e) => {
                        e.preventDefault();
                        f.post(`${base}/polls`, { preserveState: true, onSuccess: (page) => { setTab((page.props.polls as Poll[])[0].id); setNaming(false); f.reset(); } });
                    }}>
                        <input autoFocus className={input} placeholder="Nama paket soal baru" maxLength={150} value={f.data.title} onChange={(e) => f.setData('title', e.target.value)} />
                        <button type="submit" className={btn} disabled={f.processing || !f.data.title.trim()}>Buat</button>
                    </form>
                )}
                {poll && (
                    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-white/10 dark:bg-white/5">
                        <div className="flex flex-wrap gap-2 border-b border-slate-200 p-3 dark:border-white/10">
                            <label className="relative min-w-40 flex-1">
                                <Search className="absolute top-3 left-3 h-4 w-4 text-slate-400" />
                                <input className={`${input} !pl-9`} placeholder="Cari soal" value={search} onChange={(e) => setSearch(e.target.value)} />
                            </label>
                            <select aria-label="Jenis soal" className={`${input} !w-auto`} value={type} onChange={(e) => setType(e.target.value)}>
                                <option value="">Semua jenis</option>
                                {Object.entries(TYPES).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                            </select>
                            <button type="button" className={btn} onClick={() => setEdit('new')}><Plus className="h-4 w-4" /> Soal</button>
                        </div>
                        <ul className="max-h-[60vh] divide-y divide-slate-100 overflow-y-auto dark:divide-white/10">
                            {rows.map((q) => (
                                <li key={q.id} className="flex items-center gap-3 px-3 py-1.5 text-sm hover:bg-indigo-50 dark:hover:bg-white/5">
                                    <span className="w-7 text-right font-bold text-slate-400">{q.no}</span>
                                    <button type="button" className="min-w-0 flex-1 truncate py-1 text-left font-semibold" onClick={() => setEdit(q)}>{q.question}</button>
                                    <span className="hidden rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-500 sm:inline dark:bg-white/10">{TYPES[q.type]}</span>
                                    <button type="button" aria-label="Edit" className="p-2 text-slate-500" onClick={() => setEdit(q)}><Pencil className="h-4 w-4" /></button>
                                    <button type="button" aria-label="Hapus" className="p-2 text-rose-500" onClick={() => window.confirm('Hapus soal ini?') && router.delete(`${base}/questions/${q.id}`, { preserveScroll: true, preserveState: true })}><Trash2 className="h-4 w-4" /></button>
                                </li>
                            ))}
                            {!rows.length && <li className="p-6 text-center text-sm text-slate-400">{poll.questions.length ? 'Tidak ada soal yang cocok.' : 'Paket ini belum punya soal.'}</li>}
                        </ul>
                    </section>
                )}
            </div>
            {edit && poll && (
                <Editor url={edit === 'new' ? `${base}/polls/${poll.id}/questions` : `${base}/questions/${edit.id}`} initial={edit === 'new' ? undefined : edit} onClose={() => setEdit(null)} />
            )}
        </PanelLayout>
    );
}
