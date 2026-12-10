import { router } from '@inertiajs/react';
import { Bell, Copy, Globe, Send } from 'lucide-react';
import { useState } from 'react';

export function Share({ link, title, base, isPublic }: { link: string; title: string; base: string; isPublic: boolean }) {
    const [info, setInfo] = useState('');
    const [busy, setBusy] = useState(false);
    const keep = { preserveScroll: true, preserveState: true };
    const invite = () => {
        setBusy(true);
        router.post(`${base}/invite`, {}, {
            ...keep,
            onSuccess: (page) => setInfo((page.props.flash as { success?: string })?.success ?? ''),
            onError: (e) => setInfo(Object.values(e).join(' ')),
            onFinish: () => setBusy(false),
        });
    };
    const copy = () => {
        if (!navigator.clipboard) return void window.prompt('Salin tautan ini', link);
        navigator.clipboard.writeText(link).then(() => setInfo('Tautan tersalin.'));
    };
    const small = 'flex items-center justify-center gap-2 rounded-xl bg-white/15 py-2.5 transition hover:bg-white/25';

    return (
        <div className="w-full max-w-sm space-y-2 rounded-3xl border border-white/20 bg-indigo-950/40 p-3 text-sm font-bold shadow-xl backdrop-blur">
            <button type="button" disabled={busy} onClick={invite} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-400 py-3 text-base font-black text-slate-900 shadow-[0_4px_0_rgba(0,0,0,0.25)] active:translate-y-0.5 active:shadow-none disabled:opacity-50">
                <Bell className="h-5 w-5" /> {busy ? 'Mengirim...' : 'Undang peserta'}
            </button>
            <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={copy} className={small}><Copy className="h-4 w-4" /> Salin tautan</button>
                <a href={`https://wa.me/?text=${encodeURIComponent(`Ayo ikut game di ${title}: ${link}`)}`} target="_blank" rel="noreferrer" className={small}><Send className="h-4 w-4" /> WhatsApp</a>
            </div>
            <button type="button" role="switch" aria-checked={isPublic} onClick={() => router.post(`${base}/audience`, { public: !isPublic }, keep)} className="flex w-full items-center gap-2 px-2 py-1 text-left">
                <Globe className="h-4 w-4" />
                <span className="flex-1">Terbuka untuk semua akun SIMPLE</span>
                <span className={`h-6 w-11 rounded-full p-0.5 transition ${isPublic ? 'bg-emerald-400' : 'bg-white/25'}`}>
                    <span className={`block h-5 w-5 rounded-full bg-white shadow transition ${isPublic ? 'translate-x-5' : ''}`} />
                </span>
            </button>
            {info && <p role="status" className="rounded-xl bg-amber-400 px-3 py-2 text-slate-900">{info}</p>}
        </div>
    );
}
