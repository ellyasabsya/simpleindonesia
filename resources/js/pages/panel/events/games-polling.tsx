import { Head, Link, router, usePoll } from '@inertiajs/react';
import { ArrowLeft, Download, Maximize, Pencil } from 'lucide-react';
import { useCountdown } from '@/lib/use-countdown';
import { QRCodeSVG } from 'qrcode.react';

type Active = { id: number; question: string; showResults: boolean; remaining: number | null; total: number; options: { id: number; label: string; votes: number | null }[] };

export default function LivePolling({ eventId, eventTitle, active }: { eventId: number; eventTitle: string; active: Active | null }) {
    usePoll(2000, { only: ['active'] });
    const left = useCountdown(active?.remaining ?? null);
    const btn = 'inline-flex h-11 items-center gap-2 rounded-full bg-white/10 px-5 text-sm font-bold transition hover:bg-white/20';
    const link = typeof window === 'undefined' ? '' : `${window.location.origin}/polling/${eventId}`;

    return (
        <div className="flex min-h-screen flex-col bg-gradient-to-br from-slate-950 via-indigo-950 to-teal-900 p-6 text-white">
            <Head title="Live Polling" />
            <header className="flex flex-wrap items-center justify-between gap-3">
                <Link href={`/panel/event/${eventId}/games`} className={btn}><ArrowLeft className="h-4 w-4" /> Keluar</Link>
                <div className="flex flex-wrap gap-3">
                    <Link href={`/panel/event/${eventId}/games/live-polling/kelola`} className={btn}><Pencil className="h-4 w-4" /> Kelola pertanyaan</Link>
                    <a href={`/panel/event/${eventId}/games/live-polling/export`} className={btn}><Download className="h-4 w-4" /> Unduh hasil</a>
                    <button type="button" className={btn} onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())}>
                        <Maximize className="h-4 w-4" /> Layar penuh
                    </button>
                </div>
            </header>
            <main className="flex flex-1 flex-col items-center justify-center gap-10 py-8 lg:flex-row">
                <section className="w-full max-w-4xl text-center">
                    <p className="text-sm font-bold uppercase tracking-[0.3em] text-teal-300">SIMPLE · {eventTitle}</p>
                    {active ? (
                        <>
                            <h1 className="mt-6 text-4xl font-extrabold md:text-5xl">{active.question}</h1>
                            {left !== null && <p className="mt-4 text-3xl font-extrabold text-teal-300">{left > 0 ? `${left} detik` : 'Waktu habis'}</p>}
                            <div className="mt-8 space-y-4 text-left">
                                {active.options.map((o, i) => {
                                    const pct = active.total && o.votes !== null ? Math.round((o.votes / active.total) * 100) : 0;
                                    return (
                                        <div key={o.id} className="relative overflow-hidden rounded-3xl bg-white/10 p-5 text-2xl font-bold">
                                            <div className="absolute inset-y-0 left-0 bg-teal-500/50 transition-all duration-700" style={{ width: `${pct}%` }} />
                                            <div className="relative flex items-center gap-4">
                                                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-teal-400 text-slate-950">{String.fromCharCode(65 + i)}</span>
                                                <span className="flex-1">{o.label}</span>
                                                {o.votes !== null && <span>{o.votes} suara · {pct}%</span>}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                            <p className="mt-6 text-lg text-slate-300">{active.total} peserta sudah menjawab</p>
                            <button type="button" className={`${btn} mt-4`} onClick={() => router.post(`/panel/event/${eventId}/games/live-polling/questions/${active.id}/results`, {}, { preserveScroll: true, preserveState: true })}>
                                {active.showResults ? 'Sembunyikan hasil' : 'Tampilkan hasil'}
                            </button>
                            <div className="mt-4 flex flex-wrap justify-center gap-3">
                                {([['Mulai 30 detik', 30], ['Mulai 60 detik', 60], ['Tanpa batas', null], ['Akhiri', 0]] as const).map(([label, seconds]) => (
                                    <button key={label} type="button" className={btn} onClick={() => router.post(`/panel/event/${eventId}/games/live-polling/questions/${active.id}/timer`, { seconds }, { preserveScroll: true, preserveState: true })}>
                                        {label}
                                    </button>
                                ))}
                            </div>
                        </>
                    ) : (
                        <>
                            <h1 className="mt-3 text-5xl font-extrabold md:text-7xl">Live Polling</h1>
                            <p className="mt-4 text-lg text-slate-300">Belum ada pertanyaan aktif.</p>
                        </>
                    )}
                </section>
                <aside className="shrink-0 text-center">
                    <div className="inline-block rounded-3xl bg-white p-4"><QRCodeSVG value={link} size={220} level="M" /></div>
                    <p className="mt-3 text-lg font-bold">Pindai untuk ikut menjawab</p>
                    <p className="mt-1 break-all text-sm text-slate-300">{link}</p>
                </aside>
            </main>
        </div>
    );
}
