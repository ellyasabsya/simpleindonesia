import { CheckCheck, CircleDot, ListChecks, ToggleRight } from 'lucide-react';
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

const card = 'rounded-3xl border border-white/70 bg-white/90 shadow-sm dark:border-white/10 dark:bg-white/5';

export default function Manage({ eventId, polls }: { eventId: number; polls: Poll[] }) {
    const base = `/panel/event/${eventId}/games/live-polling`;
    const list = [...polls].reverse();
    const [tab, setTab] = useState<number | null>(null);
    const poll = list.find((p) => p.id === tab) ?? list[0];
    const [search, setSearch] = useState('');
    const [type, setType] = useState('');
    const [per, setPer] = useState(10);
    const [page, setPage] = useState(1);
    const [edit, setEdit] = useState<Question | 'new' | null>(null);
    const [naming, setNaming] = useState(false);
    const f = useForm({ title: '' });
    const all = list.flatMap((p) => p.questions);
    const rows = (poll?.questions ?? []).map((q, i) => ({ ...q, no: i + 1 }))
        .filter((q) => (!type || q.type === type) && q.question.toLowerCase().includes(search.toLowerCase()));
    const pages = Math.max(1, Math.ceil(rows.length / per));
    const now = Math.min(page, pages);
    const stats = [
        { label: 'Total soal', n: all.length, Icon: ListChecks, color: 'text-indigo-600' },
        { label: 'Pilihan ganda', n: all.filter((q) => q.type === 'single').length, Icon: CircleDot, color: 'text-emerald-600' },
        { label: 'Pilih banyak', n: all.filter((q) => q.type === 'multiple').length, Icon: CheckCheck, color: 'text-amber-600' },
        { label: 'Benar / Salah', n: all.filter((q) => q.type === 'boolean').length, Icon: ToggleRight, color: 'text-rose-600' },
    ];
    const hapusPaket = (p: Poll) =>
        window.confirm(`Hapus paket "${p.title}"? ${p.questions.length} soal beserta jawaban peserta ikut terhapus.`) &&
        router.delete(`${base}/polls/${p.id}`, { preserveScroll: true, preserveState: true, onSuccess: () => setTab(null) });

    return (
        <PanelLayout title="Kelola Soal">
            <div className="w-full space-y-5 pb-24">
                <div className="flex justify-end gap-2">
                    <button type="button" className="rounded-xl border border-slate-200 bg-white px-5 py-2 text-sm font-semibold dark:border-white/10 dark:bg-white/5" onClick={() => setNaming(!naming)}>Paket baru</button>
                    <Link href={base} className={btn}><Play className="h-4 w-4" /> Mainkan</Link>
                </div>
                {(naming || !poll) && (
                    <form className="flex gap-2" onSubmit={(e) => {
                        e.preventDefault();
                        f.post(`${base}/polls`, { preserveState: true, onSuccess: (res) => { setTab((res.props.polls as Poll[])[0].id); setNaming(false); f.reset(); } });
                    }}>
                        <input autoFocus className={input} placeholder="Nama paket soal baru" maxLength={150} value={f.data.title} onChange={(e) => f.setData('title', e.target.value)} />
                        <button type="submit" className={btn} disabled={f.processing || !f.data.title.trim()}>Buat</button>
                    </form>
                )}
                <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
                    {stats.map(({ label, n, Icon, color }) => (
                        <div key={label} className={`${card} p-5`}>
                            <Icon className={`h-5 w-5 ${color}`} />
                            <p className="mt-3 text-3xl font-black">{n}</p>
                            <p className="text-sm text-slate-500">{label}</p>
                        </div>
                    ))}
                </div>
                {poll && (
                    <section className={`${card} space-y-4 p-5`}>
                        <div className="flex gap-2 overflow-x-auto">
                            {list.map((p) => (
                                <div key={p.id} className={`${pill(p.id === poll.id)} flex items-center gap-2 border border-slate-200 dark:border-white/10`}>
                                    <button type="button" onClick={() => { setTab(p.id); setPage(1); }}>{p.title} ({p.questions.length})</button>
                                    <button type="button" aria-label={`Hapus paket ${p.title}`} title="Hapus paket" className="opacity-60 hover:opacity-100" onClick={() => hapusPaket(p)}><Trash2 className="h-4 w-4" /></button>
                                </div>
                            ))}
                        </div>
                        <div className="flex flex-wrap justify-end gap-2">
                            <label className="relative min-w-40 flex-1">
                                <Search className="absolute top-3 left-3 h-4 w-4 text-slate-400" />
                                <input className={`${input} !pl-9`} placeholder="Cari soal" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
                            </label>
                            <select aria-label="Jenis soal" className={`${input} !w-auto`} value={type} onChange={(e) => { setType(e.target.value); setPage(1); }}>
                                <option value="">Semua jenis</option>
                                {Object.entries(TYPES).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                            </select>
                            <button type="button" className={btn} onClick={() => setEdit('new')}><Plus className="h-4 w-4" /> Soal</button>
                        </div>
                        <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-white/10">
                            <table className="w-full text-sm">
                                <thead className="bg-slate-50 text-left text-slate-500 dark:bg-white/5">
                                    <tr><th className="w-16 p-3">No</th><th className="p-3">Soal</th><th className="p-3">Jenis</th><th className="w-28 p-3">Aksi</th></tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                                    {rows.slice((now - 1) * per, now * per).map((q) => (
                                        <tr key={q.id}>
                                            <td className="p-3 text-slate-400">{q.no}</td>
                                            <td className="p-3 font-semibold">{q.question}</td>
                                            <td className="p-3 whitespace-nowrap text-slate-500">{TYPES[q.type]}</td>
                                            <td className="p-3 whitespace-nowrap">
                                                <button type="button" aria-label="Edit" className="p-1.5 text-slate-500" onClick={() => setEdit(q)}><Pencil className="h-4 w-4" /></button>
                                                <button type="button" aria-label="Hapus soal" className="p-1.5 text-rose-500" onClick={() => window.confirm('Hapus soal ini?') && router.delete(`${base}/questions/${q.id}`, { preserveScroll: true, preserveState: true })}><Trash2 className="h-4 w-4" /></button>
                                            </td>
                                        </tr>
                                    ))}
                                    {!rows.length && <tr><td colSpan={4} className="p-6 text-center text-slate-400">Belum ada soal.</td></tr>}
                                </tbody>
                            </table>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-500">
                            <label>Per halaman{' '}
                                <select className="rounded-lg border border-slate-200 bg-white px-2 py-1 dark:border-white/10 dark:bg-slate-900" value={per} onChange={(e) => { setPer(Number(e.target.value)); setPage(1); }}>
                                    {[10, 25, 50].map((n) => <option key={n}>{n}</option>)}
                                </select>
                            </label>
                            <div className="flex items-center gap-2">
                                <button type="button" className={`${pill(false)} border border-slate-200 disabled:opacity-40`} disabled={now <= 1} onClick={() => setPage(now - 1)}>Sebelumnya</button>
                                <span>{now} / {pages}</span>
                                <button type="button" className={`${pill(false)} border border-slate-200 disabled:opacity-40`} disabled={now >= pages} onClick={() => setPage(now + 1)}>Berikutnya</button>
                            </div>
                        </div>
                    </section>
                )}
            </div>
            {edit && poll && (
                <Editor url={edit === 'new' ? `${base}/polls/${poll.id}/questions` : `${base}/questions/${edit.id}`} initial={edit === 'new' ? undefined : edit} onClose={() => setEdit(null)} />
            )}
        </PanelLayout>
    );
}
