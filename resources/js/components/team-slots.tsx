import { router } from '@inertiajs/react';
import { Check, Clock, Plus, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

type Slot = { slot: number; status: 'kosong' | 'menunggu' | 'diterima'; email: string | null; name: string | null };

export default function TeamSlots({ eventId, teamId }: { eventId: number; teamId: number }) {
    const base = `/events/${eventId}/daftar-rangkaian/tim/${teamId}/undangan`;
    const [slots, setSlots] = useState<Slot[]>([]);
    const [openSlot, setOpenSlot] = useState<number | null>(null);
    const [email, setEmail] = useState('');
    const [busy, setBusy] = useState(false);
    const [msg, setMsg] = useState('');
    const [hint, setHint] = useState<'' | 'akun' | 'tanpa_akun' | 'self'>('');

    useEffect(() => {
        setHint('');
        const v = email.trim();
        if (openSlot === null || !/^\S+@\S+\.\S+$/.test(v)) return;
        const ctl = new AbortController();
        const id = setTimeout(() => {
            fetch(`${base}/cek?email=${encodeURIComponent(v)}`, { headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' }, credentials: 'same-origin', signal: ctl.signal })
                .then((r) => (r.ok ? r.json() : null))
                .then((j) => { if (j && ['akun', 'tanpa_akun', 'self'].includes(j.status)) setHint(j.status); })
                .catch(() => undefined);
        }, 500);
        return () => { clearTimeout(id); ctl.abort(); };
    }, [email, openSlot, base]);

    const load = useCallback(() => {
        fetch(base, { headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' }, credentials: 'same-origin' })
            .then((r) => (r.ok ? r.json() : null))
            .then((j) => { if (j) setSlots(j.slots as Slot[]); })
            .catch(() => undefined);
    }, [base]);
    useEffect(() => { load(); }, [load]);

    const send = () => {
        if (openSlot === null) return;
        setMsg('');
        router.post(base, { slot: openSlot, email }, {
            preserveScroll: true,
            preserveState: true,
            onStart: () => setBusy(true),
            onFinish: () => setBusy(false),
            onSuccess: () => { setOpenSlot(null); setEmail(''); load(); },
            onError: (e) => setMsg(String(Object.values(e)[0] ?? 'Gagal mengirim undangan.')),
        });
    };
    const cancel = (slot: number) => {
        if (!confirm('Batalkan undangan ini?')) return;
        router.delete(`${base}/${slot}`, {
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => load(),
            onError: (e) => window.alert(String(Object.values(e)[0] ?? 'Gagal membatalkan.')),
        });
    };

    const done = slots.filter((s) => s.status === 'diterima').length;
    const full = slots.length > 0 && done === slots.length;

    return (
        <div className={`mt-3 space-y-3 ${full ? 'rounded-2xl border border-emerald-300 bg-emerald-50/50 p-3 dark:border-emerald-400/40 dark:bg-emerald-500/5' : ''}`}>
            <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-blue-600">Peserta tim</span>
                {full
                    ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-extrabold text-emerald-700"><Check className="h-3.5 w-3.5" />Tim lengkap {done} / {slots.length}</span>
                    : <span className="text-xs font-semibold text-slate-500">{done} / {slots.length} sudah bergabung</span>}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {slots.map((s) => {
                    if (s.status === 'diterima') {
                        return (
                            <div key={s.slot} className="flex min-h-24 flex-col justify-between rounded-2xl border border-emerald-300 bg-emerald-50 p-3 dark:border-emerald-400/40 dark:bg-emerald-500/10">
                                <span className="flex items-center gap-1 text-[11px] font-extrabold text-emerald-700"><Check className="h-3.5 w-3.5" />Slot {s.slot}</span>
                                <div className="min-w-0"><div className="truncate text-sm font-extrabold">{s.name ?? s.email}</div><div className="truncate text-[11px] text-slate-500">{s.email}</div></div>
                            </div>
                        );
                    }
                    if (s.status === 'menunggu') {
                        return (
                            <div key={s.slot} className="flex min-h-24 flex-col justify-between rounded-2xl border border-amber-300 bg-amber-50 p-3 dark:border-amber-400/40 dark:bg-amber-500/10">
                                <div className="flex items-center justify-between">
                                    <span className="flex items-center gap-1 text-[11px] font-extrabold text-amber-700"><Clock className="h-3.5 w-3.5" />Slot {s.slot}</span>
                                    <button type="button" onClick={() => cancel(s.slot)} className="rounded-md p-1 text-rose-600 hover:bg-rose-50" aria-label="Batalkan undangan"><X className="h-3.5 w-3.5" /></button>
                                </div>
                                <div className="min-w-0"><div className="truncate text-xs font-bold">{s.email}</div><div className="text-[11px] text-amber-700">Menunggu konfirmasi</div></div>
                            </div>
                        );
                    }
                    return (
                        <button key={s.slot} type="button" onClick={() => { setOpenSlot(s.slot); setEmail(''); setMsg(''); }} className={`flex min-h-24 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed p-3 text-center transition ${openSlot === s.slot ? 'border-blue-500 bg-blue-50 dark:bg-blue-500/10' : 'border-slate-300 hover:border-blue-400 hover:bg-blue-50/60 dark:border-white/15'}`}>
                            <Plus className="h-5 w-5 text-blue-600" />
                            <span className="text-xs font-extrabold">Slot {s.slot}</span>
                            <span className="text-[11px] text-slate-500">Klik untuk undang</span>
                        </button>
                    );
                })}
            </div>
            {full && (
                <div className="flex items-start gap-3 rounded-2xl bg-emerald-100 p-4 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200">
                    <Check className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
                    <div>
                        <b className="block text-base">Tim lengkap</b>
                        <span className="text-sm">Semua anggota sudah bergabung. Tim ini siap bertanding.</span>
                    </div>
                </div>
            )}
            {openSlot !== null && (
                <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-3 dark:border-blue-400/30 dark:bg-white/5">
                    <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-slate-500">Email peserta untuk slot {openSlot}</label>
                    <div className="flex flex-wrap gap-2">
                        <input autoCapitalize="none" autoCorrect="off" spellCheck={false} inputMode="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@email.com" className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-400/30 md:text-sm dark:border-white/10 dark:bg-white/5" />
                        <button type="button" disabled={busy || !email.trim()} onClick={send} className="rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-4 py-2.5 text-sm font-bold text-white shadow disabled:opacity-60">{busy ? 'Mengirim...' : 'Kirim undangan'}</button>
                        <button type="button" disabled={busy} onClick={() => { setOpenSlot(null); setMsg(''); }} className="rounded-xl px-3 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-100">Batal</button>
                    </div>
                    {msg && <p className="mt-2 text-xs font-semibold text-rose-600">{msg}</p>}
                    {hint === 'akun' && <p className="mt-2 text-xs font-semibold text-emerald-700">Email ini punya akun SIMPLE. Undangan masuk ke notifikasi mereka dan ke emailnya.</p>}
                    {hint === 'tanpa_akun' && <p className="mt-2 text-xs font-semibold text-amber-700">Email ini belum punya akun SIMPLE. Undangan tetap dikirim lewat email, dan bisa diterima setelah mereka mendaftar dengan email ini.</p>}
                    {hint === 'self' && <p className="mt-2 text-xs font-semibold text-rose-600">Ini email Anda sendiri.</p>}
                    {hint === '' && <p className="mt-2 text-xs text-slate-500">Ketik email lengkap, sistem akan mengecek apakah sudah punya akun SIMPLE.</p>}
                </div>
            )}
        </div>
    );
}
