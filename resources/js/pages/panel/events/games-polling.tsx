import { Share } from '@/components/panel/share';
import { Bubbles, Player, Players } from '@/components/panel/players';
import { Pack, PackOrder, sortPacks } from '@/components/panel/pack-order';
import { useSaved } from '@/lib/use-saved';
import { TILES } from '@/lib/poll-style';
import { DURATIONS, useAutopilot } from '@/lib/use-autopilot';
import { useCountdown } from '@/lib/use-countdown';
import { Head, Link, router, usePoll } from '@inertiajs/react';
import { Home, ArrowLeft, ArrowRight, BarChart3, Crown, Download, Maximize, Minimize, Pause, Pencil, Play, Settings, Square, Users, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useState } from 'react';

type Active = { id: number; question: string; showResults: boolean; remaining: number | null; total: number; options: { id: number; label: string; votes: number | null }[] };
type Props = { isPublic: boolean; players: Player[]; eventId: number; eventTitle: string; active: Active | null; ids: number[]; packOf: Record<number, number>; packs: Pack[] };

const round = 'grid h-12 w-12 place-items-center rounded-full bg-white/15 backdrop-blur transition hover:scale-110 hover:bg-white/30 disabled:opacity-30';
const CSS = `.afab{display:none!important}
@keyframes rise{from{opacity:0;transform:translateY(60px) scale(.8)}60%{transform:translateY(-8px) scale(1.03)}to{opacity:1;transform:none}}
@keyframes beat{from{transform:scale(1.5)}to{transform:scale(1)}}
@keyframes float{50%{transform:translateY(-40px) rotate(180deg)}}
@keyframes bob{50%{transform:translateY(-14px) rotate(-4deg)}}
@keyframes splash{0%{opacity:0;transform:scale(.3) rotate(-8deg)}25%,75%{opacity:1;transform:none}100%{opacity:0;transform:scale(1.4)}}
@keyframes fall{from{transform:translateY(-10vh)}to{transform:translateY(110vh) rotate(720deg)}}
@media(prefers-reduced-motion:reduce){*{animation-duration:.01ms!important}}`;

const tile = 'flex flex-col items-center gap-2 rounded-2xl bg-white/10 p-4 text-sm font-bold transition hover:bg-white/20 disabled:opacity-30';

function Switch({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
    return (
        <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex w-full items-center justify-between py-4 text-left font-bold">
            {label}
            <span className={`h-8 w-14 rounded-full p-1 transition ${on ? 'bg-emerald-400' : 'bg-white/25'}`}>
                <span className={`block h-6 w-6 rounded-full bg-white shadow transition ${on ? 'translate-x-6' : ''}`} />
            </span>
        </button>
    );
}

export default function LivePolling({ isPublic, players, eventId, eventTitle, active, ids: raw, packOf, packs }: Props) {
    usePoll(2000, { only: ['players', 'active', 'ids', 'packOf', 'packs'] });
    const left = useCountdown(active?.remaining ?? null);
    const base = `/panel/event/${eventId}/games/live-polling`;
    const link = typeof window === 'undefined' ? '' : `${window.location.origin}/polling/${eventId}`;
    const [order, setOrder] = useSaved<number[]>(`${base}:packs`, []);
    const games = sortPacks(packs, order);
    const [pick, setPick] = useSaved(`${base}:pack`, 0);
    const current = active ? packOf[active.id] : games.some((g) => g.id === pick) ? pick : games[0]?.id;
    const ids = raw.filter((id) => packOf[id] === current);
    const nextGame = games[games.findIndex((g) => g.id === current) + 1]?.id ?? games[0]?.id ?? 0;
    const game = useAutopilot(base, active, ids, left);
    const [menu, setMenu] = useState(false);
    const [qr, setQr] = useSaved(`${base}:qr`, true);
    const [full, setFull] = useState(false);

    useEffect(() => {
        const sync = () => setFull(!!document.fullscreenElement);
        sync();
        document.addEventListener('fullscreenchange', sync);
        return () => document.removeEventListener('fullscreenchange', sync);
    }, []);

    const index = active ? ids.indexOf(active.id) : -1;
    const top = Math.max(0, ...(active?.options.map((o) => o.votes ?? 0) ?? []));
    const post = (path: string, data: Record<string, number> = {}) => router.post(`${base}/questions/${path}`, data, { preserveScroll: true, preserveState: true });
    const go = (path: string, data: Record<string, number> = {}) => { setMenu(false); post(path, data); };

    return (
        <div className="fixed inset-0 z-[9999] flex flex-col overflow-x-hidden overflow-y-auto bg-gradient-to-br from-indigo-700 via-violet-700 to-fuchsia-700 p-5 text-white">
            <Head title="Live Polling" />
            <style>{CSS}</style>
            {TILES.map(({ bg, Shape }, i) => (
                <div key={bg} className="pointer-events-none absolute opacity-15" style={{ left: `${(i * 13 + 3) % 92}%`, top: `${(i * 29 + 12) % 80}%`, animation: `float ${5 + (i % 4)}s ease-in-out infinite` }}>
                    <Shape className="h-14 w-14 fill-white" />
                </div>
            ))}

            <header className="relative z-10 flex justify-between">
                <Link href={`/panel/event/${eventId}/games`} className={round} aria-label="Keluar" title="Keluar"><ArrowLeft /></Link>
                <div className="flex gap-2">
                    <button type="button" className={round} aria-label={full ? 'Keluar layar penuh' : 'Layar penuh'} title={full ? 'Keluar layar penuh' : 'Layar penuh'}
                        onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())}>
                        {full ? <Minimize /> : <Maximize />}
                    </button>
                    {active && (
                        <button type="button" className={round} aria-label="Ke lobi" title="Ke lobi" onClick={() => { if (game.running) game.toggle(); post(`${active.id}/show`); }}><Home /></button>
                    )}
                    <button type="button" className={round} aria-label="Pengaturan" title="Pengaturan" onClick={() => setMenu(true)}><Settings /></button>
                </div>
            </header>

            {!active && <Bubbles players={players} />}

            {!active ? (
                <main className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center gap-[3.5vh] py-3">
                    <div className="text-center">
                        <h1 className="text-5xl font-black drop-shadow-[0_5px_0_rgba(0,0,0,0.3)] lg:text-6xl">Live Polling</h1>
                        <p className="mt-2 text-2xl font-bold text-amber-300">{eventTitle}</p>
                    </div>

                    <div className="w-full max-w-4xl overflow-hidden rounded-[2.5rem] border border-white/20 bg-white/10 shadow-2xl">
                    <div className="flex flex-col items-center justify-center gap-8 p-8 md:flex-row md:gap-12">
                        <div className="shrink-0 rounded-3xl bg-white p-5 shadow-xl">
                            <QRCodeSVG value={link} size={420} className="h-[min(38vh,420px)] w-[min(38vh,420px)] max-w-full" />
                        </div>
                        <div className="flex w-full max-w-sm flex-col gap-4 text-center md:text-left">
                            <p className="text-3xl font-black">Pindai dan ikut main<span className="mt-1 block break-all text-sm font-normal text-white/70">{link}</span></p>
                            <ol className="list-inside list-decimal space-y-1 text-lg font-bold">
                                <li>Buka kamera HP</li>
                                <li>Arahkan ke kode QR</li>
                                <li>{isPublic ? "Masuk dengan akun SIMPLE" : "Masuk dengan akun peserta terdaftar"}</li>
                            </ol>
                            <Share link={link} title={eventTitle} base={base} isPublic={isPublic} />
                        </div>
                    </div>

                    <div className="flex w-full flex-wrap items-center justify-center gap-4 bg-black/25 px-8 py-4 md:flex-nowrap">
                        <div className="flex max-h-[14vh] min-w-0 flex-1 flex-wrap gap-2 overflow-y-auto">
                            {games.map((g, i) => (
                                <button key={g.id} type="button" aria-pressed={g.id === current} onClick={() => setPick(g.id)} className={`rounded-2xl px-4 py-3 font-black ${g.id === current ? 'bg-amber-400 text-slate-900' : 'bg-white/15'}`}>
                                    Game {i + 1}: {g.title} ({g.n})
                                </button>
                            ))}
                            {!ids.length && <p className="self-center px-2">Belum ada soal. Buat lewat tombol pengaturan.</p>}
                        </div>
                        <Players players={players} href={`${base}/players`} />
                        <button type="button" disabled={!ids.length} onClick={game.start} className="inline-flex h-14 shrink-0 items-center gap-3 rounded-full bg-amber-400 px-12 text-2xl font-black text-slate-900 shadow-[0_5px_0_rgba(0,0,0,0.3)] active:translate-y-1 active:shadow-none disabled:opacity-40">
                            <Play className="h-6 w-6 fill-slate-900" /> Mulai
                        </button>
                    </div>
                    </div>
                </main>
            ) : (
                <main key={active.id} className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-6 py-4">
                    <div className="grid grid-cols-3 items-center text-xl font-black">
                        <span>{index + 1} / {ids.length}</span>
                        <div className="justify-self-center rounded-full p-2" style={{ background: `conic-gradient(${left !== null && left <= 5 ? '#fb7185' : '#fcd34d'} ${left === null ? 360 : (left / game.secs) * 360}deg, #0004 0)` }}>
                            <div className="grid h-24 w-24 place-items-center rounded-full bg-violet-900 text-4xl">
                                <span key={left} style={{ animation: 'beat .4s' }}>{left ?? game.secs}</span>
                            </div>
                        </div>
                        <span className="flex items-center gap-2 justify-self-end"><Users /> {active.total}</span>
                    </div>
                    <h1 className="rounded-3xl bg-white px-8 py-10 text-center text-3xl font-black text-slate-900 shadow-2xl md:text-5xl" style={{ animation: 'rise .5s both' }}>{active.question}</h1>
                    <div className="grid gap-5 md:grid-cols-2">
                        {active.options.map((o, i) => {
                            const { bg, Shape } = TILES[i % TILES.length];
                            const pct = active.total && o.votes !== null ? Math.round((o.votes / active.total) * 100) : 0;
                            const win = top > 0 && o.votes === top;
                            return (
                                <div key={o.id} className={`relative overflow-hidden rounded-3xl ${bg} px-7 py-9 shadow-[0_8px_0_rgba(0,0,0,0.25)] ${win ? 'ring-8 ring-amber-300' : ''}`} style={{ animation: `rise .6s ${0.3 + i * 0.15}s both` }}>
                                    <div className="absolute inset-y-0 left-0 bg-black/25 transition-all duration-1000" style={{ width: `${pct}%` }} />
                                    <div className="relative flex items-center gap-5 text-3xl font-black">
                                        <Shape className="h-12 w-12 shrink-0 fill-white" />
                                        <span className="flex-1">{o.label}</span>
                                        {win && <Crown className="h-10 w-10 animate-bounce fill-amber-300 text-amber-300" />}
                                        {o.votes !== null && <span>{pct}%</span>}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                    <div className="flex items-center justify-center gap-4">
                        <button type="button" className={`${round} !h-16 !w-16`} aria-label={game.running ? 'Jeda' : 'Jalankan otomatis'} title={game.running ? 'Jeda' : 'Jalankan otomatis'} onClick={game.toggle}>
                            {game.running ? <Pause /> : <Play />}
                        </button>
                        {!game.running && (
                            <button type="button" className={`${round} !h-16 !w-16`} aria-label={index < ids.length - 1 ? 'Berikutnya' : 'Selesai'} title={index < ids.length - 1 ? 'Berikutnya' : 'Selesai'} onClick={() => { if (index === ids.length - 1) setPick(nextGame); post(`${ids[index + 1] ?? active.id}/show`); }}>
                                <ArrowRight />
                            </button>
                        )}
                    </div>
                    {qr && (
                        <div className="fixed bottom-4 left-4 rounded-2xl bg-white p-2"><QRCodeSVG value={link} size={88} /></div>
                    )}
                </main>
            )}

            {active && !active.showResults && (
                <div key={`splash-${active.id}`} className="pointer-events-none fixed inset-0 z-30 grid place-items-center" style={{ animation: 'splash 1.6s both' }}>
                    <span className="rounded-3xl bg-amber-400 px-14 py-8 text-6xl font-black text-slate-900 shadow-2xl md:text-8xl">Soal {index + 1}!</span>
                </div>
            )}
            {active?.showResults && top > 0 && Array.from({ length: 50 }, (_, i) => (
                <span key={`${active.id}-${i}`} className={`pointer-events-none fixed top-0 z-20 h-4 w-2 ${TILES[i % TILES.length].bg}`}
                    style={{ left: `${(i * 37) % 100}%`, transform: 'translateY(-10vh)', animation: `fall ${2 + (i % 5) * 0.4}s ${(i % 10) * 0.15}s linear forwards` }} />
            ))}
            {game.done && (
                <button type="button" onClick={() => { game.setDone(false); setPick(nextGame); if (active) post(`${active.id}/show`); }} className="fixed inset-0 z-40 grid place-items-center bg-indigo-950/85">
                    <span className="text-6xl font-black md:text-8xl" style={{ animation: 'rise .8s both' }}>🏆 Game selesai!<small className="mt-4 block text-xl">Klik untuk menutup</small></span>
                </button>
            )}

            {menu && (
                <div className="fixed inset-0 z-50 grid place-items-center bg-indigo-950/70 p-4 backdrop-blur-md" onClick={() => setMenu(false)}>
                    <div role="dialog" aria-label="Pengaturan game" className="max-h-full w-full max-w-md overflow-y-auto rounded-[2rem] border border-white/20 bg-gradient-to-b from-indigo-900 to-violet-950 p-6 shadow-2xl" style={{ animation: 'rise .35s both' }} onClick={(e) => e.stopPropagation()}>
                        <div className="mb-5 flex items-center justify-between">
                            <h2 className="text-2xl font-black">Pengaturan game</h2>
                            <button type="button" aria-label="Tutup" className={round} onClick={() => setMenu(false)}><X /></button>
                        </div>
                        <p className="mb-2 font-bold text-white/70">{game.running ? 'Jeda dulu untuk mengubah waktu' : 'Waktu per soal'}</p>
                        <div className="grid grid-cols-4 gap-3">
                            {DURATIONS.map((d) => (
                                <button key={d} type="button" aria-pressed={game.secs === d} disabled={game.running} onClick={() => game.setSecs(d)}
                                    className={`rounded-2xl py-3 transition disabled:opacity-50 ${game.secs === d ? 'scale-105 bg-amber-400 text-slate-900 shadow-[0_5px_0_rgba(0,0,0,0.3)]' : 'bg-white/10 hover:bg-white/20'}`}>
                                    <span className="block text-3xl font-black">{d}</span>
                                    <span className="text-xs font-bold">detik</span>
                                </button>
                            ))}
                        </div>
                        <div className="mt-5 divide-y divide-white/10 rounded-2xl bg-white/10 px-4">
                            {!active && <Switch label="Soal jalan otomatis" on={game.auto} onChange={game.setAuto} />}
                            <Switch label="QR di layar soal" on={qr} onChange={setQr} />
                        </div>
                        {!active && <PackOrder packs={games} onChange={setOrder} onPlay={(id) => { setPick(id); setMenu(false); }} />}
                        <div className="mt-5 grid grid-cols-2 gap-3">
                            {active && (
                                <>
                                    <button type="button" className={tile} onClick={() => go(`${active.id}/results`)}><BarChart3 /> {active.showResults ? 'Tutup hasil' : 'Lihat hasil'}</button>
                                    <button type="button" className={tile} onClick={() => go(`${active.id}/timer`, { seconds: 0 })}><Square /> Stop waktu</button>
                                    <button type="button" className={tile} disabled={index <= 0} onClick={() => go(`${ids[index - 1]}/show`)}><ArrowLeft /> Soal sebelumnya</button>
                                </>
                            )}
                            <Link href={`${base}/kelola`} className={tile}><Pencil /> Kelola soal</Link>
                            <a href={`${base}/export`} className={tile}><Download /> Unduh hasil</a>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
