import { router } from '@inertiajs/react';
import { ArrowDown, ArrowUp, Check, Plus, Send, Trash2 } from 'lucide-react';
import { useState } from 'react';

type FieldType = 'text' | 'textarea' | 'number' | 'select' | 'checkbox' | 'date' | 'file';
export type FormField = { key: string; label: string; type: FieldType; required: boolean; options: string[]; archived?: boolean };
export type FormResponse = { key: string; name: string; email: string; code: string | null; answers: Record<string, unknown> };
type Item = { key?: string; label: string; type: FieldType; required: boolean; optionsText: string };

const TYPES: { value: FieldType; label: string }[] = [
    { value: 'text', label: 'Teks pendek' },
    { value: 'textarea', label: 'Teks panjang' },
    { value: 'number', label: 'Angka' },
    { value: 'select', label: 'Pilihan (dropdown)' },
    { value: 'checkbox', label: 'Pilihan ganda (centang)' },
    { value: 'date', label: 'Tanggal' },
];
const needsOptions = (t: FieldType) => t === 'select' || t === 'checkbox';
const toItems = (fs: FormField[]): Item[] =>
    fs.filter((f) => !f.archived).map((f) => ({ key: f.key, label: f.label, type: f.type, required: f.required, optionsText: (f.options ?? []).join('\n') }));
const hasVal = (v: unknown) => !(v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0));
const showVal = (v: unknown) => {
    if (Array.isArray(v)) return v.join(', ');
    if (v && typeof v === 'object') return (v as { name?: string }).name ?? 'Berkas';
    return v == null ? '' : String(v);
};

const card = 'rounded-3xl border border-white/70 bg-white/80 shadow-sm backdrop-blur dark:border-white/10 dark:bg-white/5';
const field = 'rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30 dark:border-white/10 dark:bg-white/5';
const iconBtn = 'rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-white/10';
const th = 'border-b border-r border-slate-200 px-3 py-2.5 text-xs font-extrabold text-slate-700 last:border-r-0 dark:border-white/10 dark:text-slate-200';
const td = 'border-b border-r border-slate-100 px-3 py-2.5 align-middle last:border-r-0 dark:border-white/10';

/** Form tambahan untuk event tiket: jawaban disimpan per pemegang tiket peserta, diisi oleh pembeli. */
export default function FormTambahan({ eventId, fields, sentAt, responses }: { eventId: number; fields: FormField[]; sentAt: string | null; responses: FormResponse[] }) {
    const [items, setItems] = useState<Item[]>(() => toItems(fields));
    const [errors, setErrors] = useState<string[]>([]);
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);
    const [busy, setBusy] = useState(false);

    const patch = (i: number, p: Partial<Item>) => { setSaved(false); setItems((a) => a.map((x, j) => (j === i ? { ...x, ...p } : x))); };
    const move = (i: number, d: number) => { setSaved(false); setItems((a) => { const j = i + d; if (j < 0 || j >= a.length) return a; const c = [...a]; [c[i], c[j]] = [c[j], c[i]]; return c; }); };
    const add = () => { setSaved(false); setItems((a) => [...a, { label: '', type: 'text', required: false, optionsText: '' }]); };
    const remove = (i: number) => { setSaved(false); setItems((a) => a.filter((_, j) => j !== i)); };

    const save = () => {
        setErrors([]);
        setSaved(false);
        router.put(
            `/panel/event/${eventId}/registrasi/form`,
            {
                fields: items.map((f) => ({
                    key: f.key ?? null,
                    stage: 'after',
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
                onSuccess: (page) => { setItems(toItems((page.props as unknown as { fields: FormField[] }).fields)); setSaved(true); },
                onError: (e) => setErrors(Object.values(e)),
            },
        );
    };

    const cols = fields.filter((f) => !f.archived);
    const required = cols.filter((f) => f.required);
    const filled = (r: FormResponse) => (required.length ? required.every((f) => hasVal(r.answers[f.key])) : cols.some((f) => hasVal(r.answers[f.key])));
    const done = responses.filter(filled).length;

    const send = () => {
        const msg = sentAt
            ? `Kirim ulang pengingat ke pembeli yang pemegang tiketnya belum mengisi (${responses.length - done} orang)?`
            : `Kirim form ini ke pembeli dari ${responses.length} pemegang tiket peserta? Pembeli berikutnya otomatis menerima notifikasi.`;
        if (!confirm(msg)) return;
        router.post(`/panel/event/${eventId}/registrasi/form/kirim`, {}, {
            preserveScroll: true,
            onStart: () => setBusy(true),
            onFinish: () => setBusy(false),
            onError: (e) => window.alert(Object.values(e)[0] ?? 'Gagal mengirim.'),
        });
    };

    return (
        <div className="space-y-4">
            <div className="space-y-3">
                {items.length === 0 && <p className="rounded-2xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm font-semibold text-slate-500 dark:border-white/15">Belum ada kolom. Tambahkan kolom yang harus diisi untuk tiap pemegang tiket.</p>}
                {items.map((f, i) => (
                    <div key={f.key ?? `baru-${i}`} className="space-y-3 rounded-2xl border border-slate-200 p-4 dark:border-white/10">
                        <div className="flex flex-wrap items-center gap-3">
                            <input value={f.label} onChange={(e) => patch(i, { label: e.target.value })} placeholder="Nama kolom, misalnya Ukuran kaos" className={`${field} min-w-[200px] flex-1`} />
                            <select value={f.type} onChange={(e) => patch(i, { type: e.target.value as FieldType })} className={field}>
                                {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                            </select>
                            <label className="flex items-center gap-2 text-sm font-semibold">
                                <input type="checkbox" checked={f.required} onChange={(e) => patch(i, { required: e.target.checked })} /> Wajib
                            </label>
                            <button type="button" className={iconBtn} disabled={i === 0} onClick={() => move(i, -1)} aria-label="Naik"><ArrowUp className="h-4 w-4" /></button>
                            <button type="button" className={iconBtn} disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label="Turun"><ArrowDown className="h-4 w-4" /></button>
                            <button type="button" className={`${iconBtn} text-rose-600`} onClick={() => remove(i)} aria-label="Hapus"><Trash2 className="h-4 w-4" /></button>
                        </div>
                        {needsOptions(f.type) && (
                            <textarea value={f.optionsText} onChange={(e) => patch(i, { optionsText: e.target.value })} rows={3} placeholder={'Satu pilihan per baris\nContoh:\nS\nM\nL'} className={`${field} w-full`} />
                        )}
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
                        <button type="button" onClick={send} disabled={busy || cols.length === 0 || responses.length === 0} className="rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-2.5 text-sm font-bold text-white shadow hover:opacity-90 disabled:opacity-50">{busy ? 'Mengirim...' : sentAt ? 'Kirim ulang ke yang belum isi' : 'Kirim ke peserta'}</button>
                    </div>
                </div>
            </div>

            <div className={`${card} p-5`}>
                <div className="flex flex-wrap items-center gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/30"><Send className="h-5 w-5" /></div>
                    <div className="min-w-0 flex-1">
                        <h3 className="text-base font-extrabold">Kirim form ke peserta</h3>
                        <p className="mt-0.5 text-sm text-slate-500">Jawaban disimpan per pemegang tiket peserta dan diisi oleh pembeli tiketnya.</p>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-xs font-bold ${sentAt ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200' : 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200'}`}>{sentAt ? `Terakhir dikirim ${sentAt}` : 'Belum dikirim'}</span>
                </div>
                <div className="mt-4">
                    <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-slate-500"><span>Kemajuan pengisian</span><span>{done} dari {responses.length} sudah mengisi</span></div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all" style={{ width: `${responses.length ? Math.round((done / responses.length) * 100) : 0}%` }} /></div>
                </div>
            </div>

            <div className={`${card} overflow-hidden`}>
                <div className="flex flex-wrap items-center justify-between gap-2 p-5">
                    <h3 className="text-base font-extrabold">Jawaban peserta</h3>
                    <span className="text-sm font-semibold text-slate-500">{done} dari {responses.length} sudah mengisi</span>
                </div>
                {responses.length === 0 ? (
                    <p className="border-t border-slate-200 px-5 py-10 text-center text-sm font-semibold text-slate-500 dark:border-white/10">Belum ada pemegang tiket peserta.</p>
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
                                {responses.map((r) => (
                                    <tr key={r.key} className="align-top">
                                        <td className={`${td} whitespace-nowrap font-mono text-xs font-bold text-indigo-700 dark:text-indigo-300`}>{r.code ?? '-'}</td>
                                        <td className={td}>
                                            <div className="font-extrabold">{r.name}</div>
                                            <div className="text-xs text-slate-500">Pembeli: {r.email}</div>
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
