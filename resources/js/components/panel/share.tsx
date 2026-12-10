import { router } from '@inertiajs/react';
import { Bell } from 'lucide-react';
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

    return (
        <div className="flex flex-col items-center gap-2 text-sm">
            <button type="button" disabled={busy} onClick={invite} className="inline-flex items-center gap-2 rounded-full bg-emerald-500 px-8 py-3 text-base font-black disabled:opacity-50">
                <Bell className="h-5 w-5" /> {busy ? 'Mengirim...' : 'Undang peserta'}
            </button>
            {info && <p className="font-bold text-amber-300">{info}</p>}
            <div className="flex gap-4 text-white/80 underline">
                <button type="button" onClick={copy}>Salin tautan</button>
                <a href={`https://wa.me/?text=${encodeURIComponent(`Ayo ikut game di ${title}: ${link}`)}`} target="_blank" rel="noreferrer">Kirim lewat WhatsApp</a>
            </div>
            <label className="flex items-center gap-2 font-bold">
                <input type="checkbox" className="h-4 w-4" checked={isPublic} onChange={(e) => router.post(`${base}/audience`, { public: e.target.checked }, keep)} />
                Terbuka untuk semua akun SIMPLE
            </label>
        </div>
    );
}
