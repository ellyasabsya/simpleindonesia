import { useCountdown } from '@/lib/use-countdown';
import { TILES } from '@/lib/poll-style';
import { Head, Link, router, usePoll } from '@inertiajs/react';
import { ArrowLeft, ArrowRight, BarChart3, Crown, Download, Maximize, Pencil, Play, Square, Timer, Users } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

type Active = { id: number; question: string; showResults: boolean; remaining: number | null; total: number; options: { id: number; label: string; votes: number | null }[] };
type Props = { eventId: number; eventTitle: string; active: Active | null; ids: number[] };

const chip = 'inline-flex h-11 items-center gap-2 rounded-full bg-white/15 px-5 text-sm font-bold backdrop-blur transition hover:bg-white/25';
const big = 'inline-flex h-14 items-center gap-2 rounded-2xl px-6 text-base font-extrabold shadow-[0_6px_0_rgba(0,0,0,0.25)] transition active:translate-y-1 active:shadow-none disabled:opacity-40';
const CSS = '@keyframes pop{from{opacity:0;transform:scale(.8)}to{opacity:1;transform:scale(1)}}@keyframes fall{from{transform:translateY(-10vh) rotate(0)}to{transform:translateY(110vh) rotate(720deg)}}';

export default function LivePolling({ eventId, eventTitle, active, ids }: Props) {
    usePoll(2000, { only: ['active', 'ids'] });
    const left = useCountdown(active?.remaining ?? null);
    const base = `/panel/event/${eventId}/games/live-polling`;
    const link = typeof window === 'undefined' ? '' : `${window.location.origin}/polling/${eventId}`;
    const index = active ? ids.indexOf(active.id) : -1;
    const post = (path: string, data: Record<string, number | null> = {}) => router.post(`${base}/questions/${path}`, data, { preserveScroll: true, preserveState: true });
    const top = Math.max(0, ...(active?.options.map((o) => o.votes ?? 0) ?? []));

    return (
        <div className="relative flex min-h-screen flex-col overflow-hidden bg-gradient-to-br from-indigo-700 via-violet-700 to-fuchsia-700 p-5 text-white">
            <Head title="Live Polling" />
            <style>{CSS}</style>
            <div className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-cyan-400/30 blur-3xl" />
            <div className="pointer-events-none absolute -right-24 -bottom-24 h-96 w-96 rounded-full bg-amber-400/30 blur-3xl" />
            {active?.showResults && top > 0 && Array.from({ length: 40 }, (_, i) => (
                <span key={`${active.id}-${i}`} className={`pointer-events-none absolute top-0 z-20 h-3 w-2 ${TILES[i % TILES.length].bg}`}
                    style={{ left: `${(i * 37) % 100}%`, transform: 'translateY(-10vh)', animation: `fall ${2 + (i % 5) * 0.4}s ${(i % 10) * 0.15}s linear 1 forwards` }} />
            ))}

            <header className="relative z-10 flex flex-wrap items-center justify-between gap-3">
                <Link href={`/panel/event/${eventId}/games`} className={chip}><ArrowLeft className="h-4 w-4" /> Keluar</Link>
                <div className="flex flex-wrap gap-2">
                    <Link href={`${base}/kelola`} className={chip}><Pencil className="h-4 w-4" /> Kelola soal</Link>
                    <a href={`${base}/export`} className={chip}><Download className="h-4 w-4" /> Unduh</a>
                    <button type="button" className={chip} onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())}>
                        <Maximize className="h-4 w-4" /> Layar penuh
                    </button>
                </div>
            </header>

            {!active ? (
                <main className="relative z-10 flex flex-1 flex-col items-center justify-center gap-8 py-8 text-center">
                    <p className="text-sm font-bold uppercase tracking-[0.3em] text-amber-300">{eventTitle}</p>
                    <h1 className="text-6xl font-black tracking-tight drop-shadow-[0_6px_0_rgba(0,0,0,0.25)] md:text-8xl">LIVE POLLING</h1>
                    <div className="rounded-[2rem] bg-white p-5 shadow-2xl"><QRCodeSVG value={link} size={240} level="M" /></div>
                    <p className="text-xl font-bold">Pindai untuk bergabung<span className="mt-1 block text-sm font-normal text-white/70">{link}</span></p>
                    <button type="button" disabled={!ids.length} className={`${big} h-20 bg-amber-400 px-14 text-2xl text-slate-900`} onClick={() => post(`${ids[0]}/show`)}>
                        <Play className="h-7 w-7" /> MULAI GAME
                    </button>
                    <p className="text-white/80">{ids.length ? `${ids.length} soal siap dimainkan` : 'Belum ada soal. Buat dulu lewat Kelola soal.'}</p>
                </main>
            ) : (
                <main key={active.id} className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-6 py-6" style={{ animation: 'pop .35s ease-out' }}>
                    <div className="flex items-center justify-between gap-4">
                        <span className="rounded-full bg-black/25 px-5 py-2 text-lg font-extrabold">Soal {index + 1} / {ids.length}</span>
                        <div className={`grid h-28 w-28 place-items-center rounded-full border-8 text-4xl font-black ${left === 0 ? 'border-rose-400 bg-rose-600' : left !== null && left <= 10 ? 'animate-pulse border-amber-300 bg-rose-500' : 'border-white/40 bg-black/25'}`}>
                            {left ?? '∞'}
                        </div>
                        <span className="inline-flex items-center gap-2 rounded-full bg-black/25 px-5 py-2 text-lg font-extrabold"><Users className="h-5 w-5" /> {active.total}</span>
                    </div>
                    <h1 className="rounded-3xl bg-white px-8 py-8 text-center text-3xl font-black text-slate-900 shadow-2xl md:text-5xl">{active.question}</h1>
                    <div className="grid gap-4 md:grid-cols-2">
                        {active.options.map((o, i) => {
                            const { bg, Shape } = TILES[i % TILES.length];
                            const pct = active.total && o.votes !== null ? Math.round((o.votes / active.total) * 100) : 0;
                            const win = o.votes !== null && top > 0 && o.votes === top;
                            return (
                                <div key={o.id} className={`relative overflow-hidden rounded-3xl ${bg} p-6 shadow-[0_8px_0_rgba(0,0,0,0.25)] ${win ? 'ring-8 ring-amber-300' : ''}`}>
                                    <div className="absolute inset-y-0 left-0 bg-black/25 transition-all duration-1000" style={{ width: `${pct}%` }} />
                                    <div className="relative flex items-center gap-4 text-2xl font-extrabold md:text-3xl">
                                        <Shape className="h-10 w-10 shrink-0 fill-white" />
                                        <span className="flex-1">{o.label}</span>
                                        {win && <Crown className="h-9 w-9 fill-amber-300 text-amber-300" />}
                                        {o.votes !== null && <span className="text-right">{pct}%<small className="block text-sm">{o.votes} suara</small></span>}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-3">
                        <button type="button" disabled={index <= 0} className={`${big} bg-white/20`} onClick={() => post(`${ids[index - 1]}/show`)}><ArrowLeft className="h-5 w-5" /> Sebelumnya</button>
                        <button type="button" className={`${big} bg-white text-indigo-700`} onClick={() => post(`${active.id}/timer`, { seconds: 30 })}><Timer className="h-5 w-5" /> 30 detik</button>
                        <button type="button" className={`${big} bg-rose-500`} onClick={() => post(`${active.id}/timer`, { seconds: 0 })}><Square className="h-5 w-5 fill-white" /> Stop</button>
                        <button type="button" className={`${big} bg-cyan-400 text-slate-900`} onClick={() => post(`${active.id}/results`)}><BarChart3 className="h-5 w-5" /> {active.showResults ? 'Tutup hasil' : 'Lihat hasil'}</button>
                        {index < ids.length - 1 ? (
                            <button type="button" className={`${big} bg-amber-400 text-slate-900`} onClick={() => post(`${ids[index + 1]}/show`)}>Berikutnya <ArrowRight className="h-5 w-5" /></button>
                        ) : (
                            <button type="button" className={`${big} bg-amber-400 text-slate-900`} onClick={() => post(`${active.id}/show`)}>Selesai</button>
                        )}
                    </div>
                    <div className="flex items-center justify-center gap-3 text-sm">
                        <div className="rounded-xl bg-white p-2"><QRCodeSVG value={link} size={80} level="M" /></div>
                        <span>Baru datang? Pindai untuk ikut<br /><span className="text-white/70">{link}</span></span>
                    </div>
                </main>
            )}
        </div>
    );
}
