import type { FormField, FormResponse } from '@/components/panel/form-tambahan';
import { router } from '@inertiajs/react';
import { ArrowDown, ArrowUp, Check, Plus, Send, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { CARD, FIELD, GROUP, MUTED, PRESS } from '../kit/soft';

type FieldType = 'text' | 'textarea' | 'number' | 'select' | 'checkbox' | 'date' | 'file';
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

const sel = 'h-10 min-w-0 rounded-xl px-3 text-base ' + FIELD;
const mini = 'flex size-9 shrink-0 items-center justify-center rounded-full disabled:opacity-30 ' + FIELD + ' ' + PRESS;

/** Form tambahan HP untuk event tiket: jawaban per pemegang tiket peserta, diisi oleh pembeli. */
export default function FormTambahanMobile({ eventId, fields, sentAt, responses }: { eventId: number; fields: FormField[]; sentAt: string | null; responses: FormResponse[] }) {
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
            '/panel/event/' + eventId + '/registrasi/form',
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
            ? 'Kirim ulang pengingat ke pembeli yang pemegang tiketnya belum mengisi (' + (responses.length - done) + ' orang)?'
            : 'Kirim form ini ke pembeli dari ' + responses.length + ' pemegang tiket peserta? Pembeli berikutnya otomatis menerima notifikasi.';
        if (!confirm(msg)) return;
        router.post('/panel/event/' + eventId + '/registrasi/form/kirim', {}, {
            preserveScroll: true,
            onStart: () => setBusy(true),
            onFinish: () => setBusy(false),
            onError: (e) => window.alert(Object.values(e)[0] ?? 'Gagal mengirim.'),
        });
    };

    return (
        <section className="space-y-2">
            {items.length === 0 && <p className={'rounded-2xl px-4 py-6 text-center text-sm ' + CARD + ' ' + MUTED}>Belum ada kolom. Tambahkan kolom yang harus diisi tiap pemegang tiket.</p>}
            {items.map((f, i) => (
                <div key={f.key ?? 'new-' + i} className={'space-y-2 rounded-2xl p-3 ' + CARD}>
                    <input value={f.label} onChange={(e) => patch(i, { label: e.target.value })} placeholder="Label kolom, misalnya Ukuran kaos" maxLength={120} className={'h-10 w-full rounded-xl px-3 text-base outline-none ' + FIELD} />
                    <select value={f.type} onChange={(e) => patch(i, { type: e.target.value as FieldType })} className={sel + ' w-full'}>
                        {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </select>
                    {needsOptions(f.type) && (
                        <textarea value={f.optionsText} onChange={(e) => patch(i, { optionsText: e.target.value })} rows={3} placeholder={'Satu pilihan per baris\nContoh:\nS\nM\nL'} className={'w-full rounded-xl px-3 py-2 text-base outline-none ' + FIELD} />
                    )}
                    <div className="flex items-center gap-2">
                        <label className="mr-auto flex items-center gap-2 text-[13px] font-medium">
                            <input type="checkbox" checked={f.required} onChange={(e) => patch(i, { required: e.target.checked })} className="size-4" /> Wajib
                        </label>
                        <button type="button" className={mini} disabled={i === 0} onClick={() => move(i, -1)} aria-label="Naik"><ArrowUp className="size-4" /></button>
                        <button type="button" className={mini} disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label="Turun"><ArrowDown className="size-4" /></button>
                        <button type="button" className={'flex size-9 shrink-0 items-center justify-center rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-300 ' + PRESS} onClick={() => remove(i)} aria-label="Hapus"><Trash2 className="size-4" /></button>
                    </div>
                </div>
            ))}

            {errors.length > 0 && (
                <div className="space-y-0.5 rounded-2xl bg-rose-500/10 p-3 text-xs font-medium text-rose-700 dark:text-rose-300">
                    {errors.map((e, i) => <div key={i}>{e}</div>)}
                </div>
            )}

            <div data-aksi-form className="space-y-2">
                <div className="flex items-center gap-2">
                    <button type="button" onClick={add} className={'flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full border-2 border-dashed border-indigo-300 text-[13px] font-medium text-indigo-700 dark:border-indigo-400/40 dark:text-indigo-300 ' + PRESS}>
                        <Plus className="size-4" /> Tambah kolom
                    </button>
                    <button type="button" onClick={save} disabled={saving} className={'h-10 flex-1 rounded-full bg-indigo-600 text-sm font-medium text-white disabled:opacity-60 dark:bg-indigo-500 ' + PRESS}>{saving ? 'Menyimpan...' : 'Simpan form'}</button>
                </div>
                {saved && <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-300"><Check className="size-4" /> Tersimpan</span>}
            </div>

            <div className={'space-y-3 rounded-3xl p-4 ' + CARD}>
                <div className="flex items-center gap-3">
                    <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/30"><Send className="size-5" /></div>
                    <div className="min-w-0 flex-1">
                        <div className="text-[15px] font-semibold">Kirim form ke peserta</div>
                        <span className={'mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ' + (sentAt ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' : 'bg-amber-500/10 text-amber-800 dark:text-amber-200')}>{sentAt ? 'Terakhir dikirim ' + sentAt : 'Belum dikirim'}</span>
                    </div>
                </div>
                <div>
                    <div className="mb-1 flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400"><span>Kemajuan pengisian</span><span>{done} dari {responses.length} sudah mengisi</span></div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500" style={{ width: (responses.length ? Math.round((done / responses.length) * 100) : 0) + '%' }} /></div>
                </div>
                <button type="button" onClick={send} disabled={busy || cols.length === 0 || responses.length === 0} className={'flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 text-sm font-medium text-white disabled:opacity-50 ' + PRESS}><Send className="size-4" /> {busy ? 'Mengirim...' : sentAt ? 'Kirim ulang ke yang belum isi' : 'Kirim ke peserta'}</button>
            </div>

            <div className={GROUP}>
                <div className="px-4 py-3 text-[15px] font-semibold">Jawaban peserta</div>
                {responses.length === 0 && <p className={'px-4 py-6 text-center text-sm ' + MUTED}>Belum ada pemegang tiket peserta.</p>}
                {responses.map((r) => (
                    <div key={r.key} className="space-y-1.5 px-4 py-3">
                        <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                                {r.code && <div className="font-mono text-xs font-bold text-indigo-700 dark:text-indigo-300">{r.code}</div>}
                                <div className="truncate text-sm font-semibold">{r.name}</div>
                                <div className={'truncate text-xs ' + MUTED}>Pembeli: {r.email}</div>
                            </div>
                            <span className={'shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ' + (filled(r) ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' : 'bg-amber-500/10 text-amber-800 dark:text-amber-200')}>{filled(r) ? 'Sudah isi' : 'Belum isi'}</span>
                        </div>
                        {cols.map((f) => [f.label, showVal(r.answers[f.key])] as [string, string]).filter(([, v]) => v !== '').map(([l, v]) => (
                            <div key={l} className="flex justify-between gap-3 text-xs"><span className={MUTED}>{l}</span><span className="min-w-0 break-words text-right font-medium">{v}</span></div>
                        ))}
                    </div>
                ))}
            </div>
        </section>
    );
}
