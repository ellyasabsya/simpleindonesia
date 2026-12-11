import { useSaved } from '@/lib/use-saved';
import { Head, Link, router, usePoll } from '@inertiajs/react';
import { SpinLobby } from '@/components/panel/spin-lobby';
import { ArrowLeft, Download, Maximize, Trash2, Home, Settings, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

type Entry = { id: number; source_key: string; name: string; number: string | null; category: string | null; is_active: boolean; won: boolean; joined_at: string | null };
type Draw = { id: number; source_key: string; name: string; number: string | null; prize: string | null; drawn_at: string; reset_at: string | null };

const COLORS = ['#d97706', '#1d4ed8', '#be123c', '#047857', '#6d28d9', '#0e7490'];
const point = (deg: number, r: number) => `${r * Math.sin((deg * Math.PI) / 180)} ${-r * Math.cos((deg * Math.PI) / 180)}`;
const btn = 'inline-flex items-center justify-center gap-2 rounded-full bg-white/15 px-5 py-3 font-bold hover:bg-white/25';

export default function Spin({ eventId, eventTitle, entries, draws }: { eventId: number; eventTitle: string; entries: Entry[]; draws: Draw[] }) {
    const base = `/panel/event/${eventId}/games/spin-wheel`;
    usePoll(3000, { only: ['entries', 'draws'] });
    const link = typeof window === 'undefined' ? '' : `${window.location.origin}/roda/${eventId}`;
    const keep = { preserveScroll: true, preserveState: true };
    const [noRepeat, setNoRepeat] = useSaved(`${base}:norepeat`, true);
    const [secs, setSecs] = useSaved(`${base}:secs`, 8);
    const [count, setCount] = useState(1);
    const [prizes, setPrizes] = useSaved<{ name: string; qty: number }[]>(`${base}:prizes`, []);
    const [nama, setNama] = useState('');
    
    const [names, setNames] = useState('');
    const [cari, setCari] = useState('');
    const [panel, setPanel] = useState(() => typeof window !== 'undefined' && window.location.search.includes('pengaturan'));
    const [tab, setTab] = useState(0);
    const [info, setInfo] = useState('');
    const [qrOn, setQrOn] = useSaved(`${base}:qr`, false);
    const [lobby, setLobby] = useState(qrOn);
    const [wheel, setWheel] = useState<{ name: string }[] | null>(null);
    const [angle, setAngle] = useState(0);
    const [spinning, setSpinning] = useState(false);
    const [winners, setWinners] = useState<Draw[]>([]);
    const [error, setError] = useState('');
    const [upto, setUpto] = useState(() => draws[0]?.id ?? 0);
    const run = useRef({ frame: 0, now: 0, from: 0, to: 0, start: 0, ms: 0, tick: 0, last: 0, v: 0, stop: false });
    const audio = useRef<AudioContext | null>(null);
    useEffect(() => () => cancelAnimationFrame(run.current.frame), []);

    const shown = qrOn ? entries.filter((e) => e.joined_at) : entries;
    const eligible = shown.filter((e) => e.is_active && !(noRepeat && e.won));
    const items = wheel ?? (eligible.length ? eligible.slice(0, 24) : Array.from({ length: 12 }, () => ({ name: '★' })));
    const step = 360 / Math.max(items.length, 1);
    const sisa = (p: { name: string; qty: number }) => Math.max(0, p.qty - draws.filter((d) => d.id <= upto && !d.reset_at && d.prize === p.name).length);
    const next = prizes.find((p) => sisa(p) > 0);
    const perSpin = next ? Math.min(count, sisa(next)) : count;
    const tambahHadiah = () => {
        const list = prizes.map((p) => ({ ...p }));
        for (const baris of nama.split('\n')) {
            const m = baris.trim().match(/^(.*?)\s*,\s*(\d+)$/);
            const name = (m ? m[1] : baris).trim().slice(0, 150);
            if (!name) continue;
            const qty = Math.min(500, Math.max(1, m ? Number(m[2]) : 1));
            const ada = list.find((p) => p.name === name);
            if (ada) ada.qty = Math.min(500, ada.qty + qty);
            else list.push({ name, qty });
        }
        setPrizes(list);
        setNama('');
    };
    const geser = (i: number, arah: number) => {
        const list = [...prizes];
        [list[i], list[i + arah]] = [list[i + arah], list[i]];
        setPrizes(list);
    };
    const ubah = (i: number, d: number) => setPrizes(prizes.map((p, j) => (j === i ? { ...p, qty: Math.min(500, Math.max(1, p.qty + d)) } : p)));

const beep = (freq: number, length: number) => {
        const ctx = audio.current;
        if (!ctx) return;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + length);
        osc.connect(gain).connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + length);
    };

    const animate = (won: Draw[], size: number) => {
        const frame = (time: number) => {
            const r = run.current;
            r.start ||= time;
            const t = Math.min(1, (time - r.start) / r.ms);
            // Ancang-ancang 10% pertama, lalu melambat seperti kena gesekan.
            const u = (t - 0.1) / 0.9;
            const ease = r.stop ? 1 - (1 - t) ** 3 : t < 0.1 ? (t * t) / 0.07 : 1 / 7 + (6 / 7) * (1 - (1 - u) ** 3);
            const next = r.from + (r.to - r.from) * ease;
            if (time > r.last) r.v = (next - r.now) / (time - r.last);
            r.last = time;
            r.now = next;
            const tick = Math.floor(r.now / size);
            if (tick !== r.tick) beep(700, 0.04);
            r.tick = tick;
            setAngle(r.now);
            if (t < 1) {
                r.frame = requestAnimationFrame(frame);
                return;
            }
            setSpinning(false);
            setWinners(won);
            setUpto(won[won.length - 1].id);
            beep(1050, 0.8);
        };
        run.current.frame = requestAnimationFrame(frame);
    };

    const spin = () => {
        audio.current ??= new AudioContext();
        const last = draws[0]?.id ?? 0;
        const pool = [...eligible];
        setError('');
        setSpinning(true);
        router.post(`${base}/draw`, { count: perSpin, no_repeat: noRepeat, prize: next?.name ?? '', qr: qrOn }, {
            ...keep,
            onSuccess: (page) => {
                const won = (page.props.draws as Draw[]).filter((d) => d.id > last).reverse();
                if (!won.length) return setSpinning(false);
                // Pemenang sudah ditentukan server, roda hanya menuju ke sana.
                const list: { name: string }[] = pool.filter((e) => e.source_key !== won[0].source_key).sort(() => Math.random() - 0.5).slice(0, 23);
                const at = Math.floor(Math.random() * (list.length + 1));
                list.splice(at, 0, won[0]);
                const size = 360 / list.length;
                const from = run.current.now;
                const to = from + 360 * (secs + Math.floor(Math.random() * 3)) + ((((360 - (at + 0.08 + Math.random() * 0.84) * size - from) % 360) + 360) % 360);
                setWheel(list);
                Object.assign(run.current, { from, to, start: 0, ms: secs * 1000, last: 0, stop: false });
                animate(won, size);
            },
            onError: (e) => { setSpinning(false); setError(Object.values(e).join(' ')); },
        });
    };

    const stop = () => {
        const r = run.current;
        if (r.stop || r.to - r.now <= 1440) return;
        const dist = 720 + ((r.to - r.now) % 360);
        Object.assign(r, { from: r.now, to: r.now + dist, start: 0, stop: true, ms: Math.min(4000, Math.max(1500, (3 * dist) / Math.max(r.v, 0.1))) });
    };

    return (
        <div className="fixed inset-0 z-[9999] flex flex-col items-center gap-4 overflow-y-auto bg-[radial-gradient(ellipse_at_50%_55%,#35207a,#140a3d_55%,#05030f)] p-5 text-white">
            <Head title="Roda Keberuntungan" />
            <style>{'.afab{display:none!important}@keyframes blink{50%{opacity:.25}}@keyframes turn{to{transform:rotate(360deg)}}@keyframes flick{50%{transform:rotate(-14deg)}}@keyframes glow{50%{filter:drop-shadow(0 0 28px #fbbf24)}}@keyframes shine{to{background-position:-200% 0}}@keyframes pop{from{opacity:0;transform:scale(.3)}70%{transform:scale(1.08)}}.fx-beam{animation:turn 40s linear infinite}.fx-idle{animation:turn 30s linear infinite;transform-origin:0 0}.fx-flick{animation:flick .14s linear infinite}.fx-glow{animation:glow 2.4s ease-in-out infinite}.fx-shine{animation:shine 2.5s linear infinite}.fx-pop{animation:pop .7s both}@media(prefers-reduced-motion:reduce){.fx{animation:none!important}}@media(prefers-reduced-motion:reduce){circle{animation:none!important}}@keyframes fall{to{transform:translateY(110vh) rotate(720deg)}}'}</style>
            <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
                <div className="fx fx-beam absolute top-[55%] left-1/2 h-[220vmax] w-[220vmax] -translate-x-1/2 -translate-y-1/2 bg-[repeating-conic-gradient(rgba(255,255,255,0.07)_0deg_7deg,transparent_7deg_24deg)] [mask-image:radial-gradient(closest-side,black,transparent_65%)]" />
                {Array.from({ length: 36 }, (_, i) => (
                    <span key={i} className="fx absolute h-1 w-1 rounded-full bg-amber-100" style={{ left: `${(i * 37) % 100}%`, top: `${(i * 61) % 100}%`, animation: `blink ${1.5 + (i % 5) * 0.5}s ${(i % 7) * 0.3}s infinite` }} />
                ))}
            </div>
            {lobby && <SpinLobby eventId={eventId} eventTitle={eventTitle} link={link} names={[...shown].filter((e) => e.is_active).sort((a, b) => b.id - a.id).map((e) => e.name)} onStart={() => setLobby(false)} onPanel={() => setPanel(true)} />}
            <header className="flex w-full justify-between gap-2">
                <Link href={`/panel/event/${eventId}/games`} className={btn} aria-label="Keluar"><ArrowLeft className="h-5 w-5" /></Link>
                <div className="flex gap-2">
                    <button type="button" className={btn} aria-label="Layar penuh" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())}><Maximize className="h-5 w-5" /></button>
                    {qrOn && <button type="button" className={btn} disabled={spinning} aria-label="Layar QR" title="Layar QR" onClick={() => setLobby(true)}><Home className="h-5 w-5" /></button>}
                    <button type="button" className={btn} disabled={spinning} onClick={() => setPanel(true)} aria-label="Pengaturan" title="Pengaturan"><Settings className="h-5 w-5" /></button>
                </div>
            </header>
            <div className="text-center">
                <h1 className="bg-gradient-to-b from-white via-amber-100 to-amber-400 bg-clip-text pb-1 text-3xl font-black text-transparent md:text-5xl">Roda Keberuntungan</h1>
                <p className="mt-1 text-xl font-bold text-amber-300">{eventTitle}</p>
                {prizes.length > 0 && <p className="mt-2 inline-block rounded-full bg-white/15 px-5 py-2 text-lg font-black">{next ? `Hadiah: ${next.name} (sisa ${sisa(next)})` : 'Semua hadiah sudah diundi'}</p>}
            </div>
            <div className="relative shrink-0">
                <div className={`absolute -top-2 left-1/2 z-10 origin-top -translate-x-1/2 border-x-[24px] border-t-[48px] border-x-transparent border-t-rose-500 drop-shadow-lg `} style={{ transform: `rotate(${spinning ? -18 * Math.max(0, 1 - (((angle % step) + step) % step) / step / 0.3) : 0}deg)` }} />
                <svg viewBox="-115 -115 230 230" className="h-[min(90vw,58vh)] w-[min(90vw,58vh)] fx fx-glow rounded-full shadow-[0_0_90px_rgba(251,191,36,0.45)]">
                    <radialGradient id="shade"><stop offset="55%" stopColor="#000" stopOpacity="0" /><stop offset="100%" stopColor="#000" stopOpacity="0.35" /></radialGradient>
                    <circle r="114" fill="#fbbf24" />
                    <circle r="110" fill="#78350f" />
                    {Array.from({ length: 24 }, (_, i) => (
                        <circle key={i} cx={105 * Math.cos((i * Math.PI) / 12)} cy={105 * Math.sin((i * Math.PI) / 12)} r="3" fill="#fef9c3" style={{ animation: `blink ${spinning ? 0.3 : 1.4}s ${i % 2 ? (spinning ? 0.15 : 0.7) : 0}s infinite` }} />
                    ))}
                    <g>
                    <g transform={`rotate(${angle})`}>
                        <circle r="100" fill={COLORS[0]} />
                        {items.map((e, i) => (
                            <g key={i}>
                                {items.length > 1 && <path d={`M0 0L${point(i * step, 100)}A100 100 0 ${step > 180 ? 1 : 0} 1 ${point((i + 1) * step, 100)}Z`} fill={COLORS[(i === items.length - 1 && i % 6 === 0 ? 3 : i) % 6]} stroke="#fff" strokeWidth="0.8" />}
                                <text transform={`rotate(${(i + 0.5) * step - 90})`} x="93" y="2" textAnchor="end" fontSize={items.length > 16 ? 5 : 7} fontWeight="700" fill="white">{e.name.slice(0, 18)}</text>
                            </g>
                        ))}
                    </g>
                    </g>
                    <circle r="100" fill="url(#shade)" />
                    <circle r="23" fill="#fbbf24" />
                    <circle r="19" fill="#fff" />
                    <image href="/logo-s.png" x="-14" y="-14" width="28" height="28" />
                </svg>
            </div>
            <p className="font-bold">{eligible.length} peserta siap diundi{eligible.length > 24 && <span className="block text-center text-sm font-normal text-white/60">Roda menampilkan 24 nama, semua tetap ikut diundi</span>}</p>
            {error && <p role="alert" className="rounded-xl bg-rose-600 px-4 py-2 font-bold">{error}</p>}
            <button type="button" disabled={!spinning && ((prizes.length > 0 && !next) || (shown.length > 0 && eligible.length < perSpin))} onClick={spinning ? stop : shown.length ? spin : () => { setTab(1); setPanel(true); }} className="fx fx-shine rounded-full bg-[linear-gradient(110deg,#fbbf24_40%,#fff7d6_50%,#fbbf24_60%)] bg-[length:200%_100%] px-20 py-4 text-2xl font-black text-slate-900 shadow-[0_6px_0_rgba(0,0,0,0.3)] disabled:opacity-40">
                {spinning ? 'BERHENTI' : 'MULAI'}
            </button>

            {winners.length > 0 && (
                <div className="fixed inset-0 z-20 grid place-items-center overflow-y-auto bg-indigo-950/90 p-6 text-center">
                    {Array.from({ length: 60 }, (_, i) => (
                        <span key={i} className="pointer-events-none fixed -top-4 h-4 w-2" style={{ left: `${(i * 37) % 100}%`, background: COLORS[i % 6], animation: `fall ${2 + (i % 5) * 0.4}s ${(i % 10) * 0.15}s linear forwards` }} />
                    ))}
                    <div className="fx fx-pop space-y-5">
                        <p className="text-2xl font-bold text-amber-300">{winners[0].prize || 'Selamat kepada'}</p>
                        {winners.map((w) => (
                            <div key={w.id}>
                                <p className={`font-black break-words ${winners.length > 3 ? 'text-3xl' : 'text-5xl md:text-8xl'}`}>{w.name}</p>
                                <p className="text-white/70">{[w.number, new Date(w.drawn_at.replace(' ', 'T') + 'Z').toLocaleString('id-ID')].filter(Boolean).join(', ')}</p>
                            </div>
                        ))}
                        <button type="button" className={btn} onClick={() => { setWinners([]); setWheel(null); }}>Tutup</button>
                    </div>
                </div>
            )}

            {panel && (
                <div className="fixed inset-0 z-30 grid place-items-center bg-indigo-950/70 p-4 backdrop-blur-md" onClick={() => setPanel(false)}>
                    <div role="dialog" aria-label="Pengaturan undian" className="flex max-h-full w-full max-w-lg flex-col gap-4 rounded-[2rem] border border-white/20 bg-gradient-to-b from-indigo-900 to-violet-950 p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-between">
                            <h2 className="text-2xl font-black">Pengaturan undian</h2>
                            <button type="button" aria-label="Tutup" className="grid h-10 w-10 place-items-center rounded-full bg-white/15" onClick={() => setPanel(false)}><X className="h-5 w-5" /></button>
                        </div>
                        <div className="grid shrink-0 grid-cols-4 gap-1 rounded-full bg-black/30 p-1 text-sm font-bold">
                            {([[0, 'Undian'], [3, `Hadiah (${prizes.length})`], [1, `Peserta (${shown.length})`], [2, 'Pemenang']] as [number, string][]).map(([i, label]) => (
                                <button key={i} type="button" aria-pressed={tab === i} onClick={() => setTab(i)} className={`rounded-full py-2 ${tab === i ? 'bg-amber-400 text-slate-900' : 'text-white/70'}`}>{label}</button>
                            ))}
                        </div>
                        <div className="min-h-0 space-y-4 overflow-y-auto">
                            {tab === 0 && (
                                <>
                                    
                                    <div className="flex items-center justify-between rounded-2xl bg-white/10 p-3 font-bold">
                                        Pemenang sekali putar
                                        <div className="flex items-center gap-3">
                                            <button type="button" aria-label="Kurangi" className="h-10 w-10 rounded-full bg-white/15 text-2xl" onClick={() => setCount(Math.max(1, count - 1))}>−</button>
                                            <span className="w-8 text-center text-2xl font-black">{count}</span>
                                            <button type="button" aria-label="Tambah" className="h-10 w-10 rounded-full bg-white/15 text-2xl" onClick={() => setCount(Math.min(50, count + 1))}>+</button>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-3 gap-3">
                                        {[5, 8, 12].map((s) => (
                                            <button key={s} type="button" aria-pressed={secs === s} onClick={() => setSecs(s)} className={`rounded-2xl py-3 ${secs === s ? 'bg-amber-400 text-slate-900' : 'bg-white/10'}`}>
                                                <span className="block text-3xl font-black">{s}</span>
                                                <span className="text-xs font-bold">detik putaran</span>
                                            </button>
                                        ))}
                                    </div>
                                    <button type="button" role="switch" aria-checked={noRepeat} onClick={() => setNoRepeat(!noRepeat)} className="flex w-full items-center justify-between rounded-2xl bg-white/10 p-4 text-left font-bold">
                                        Pemenang tidak diundi lagi
                                        <span className={`h-7 w-12 rounded-full p-1 ${noRepeat ? 'bg-emerald-400' : 'bg-white/25'}`}>
                                            <span className={`block h-5 w-5 rounded-full bg-white transition ${noRepeat ? 'translate-x-5' : ''}`} />
                                        </span>
                                    </button>
                                </>
                            )}
                            {tab === 3 && (
                                <>
                                    <textarea rows={3} aria-label="Daftar hadiah" placeholder={'Satu hadiah per baris, jumlah setelah koma\nPayung, 5\nSepeda, 1'} className="w-full rounded-2xl bg-white/10 px-4 py-3 font-bold placeholder:text-white/40" value={nama} onChange={(e) => setNama(e.target.value)} />
                                    {nama.trim() && <button type="button" className="w-full rounded-full bg-amber-400 py-3 font-black text-slate-900" onClick={tambahHadiah}>Tambah</button>}
                                    {prizes.length > 0 && (
                                        <div className="flex justify-between text-sm text-white/70">
                                            <span>{prizes.length} jenis, sisa {prizes.reduce((n, p) => n + sisa(p), 0)} dari {prizes.reduce((n, p) => n + p.qty, 0)} hadiah</span>
                                            <button type="button" className="font-bold text-rose-300" onClick={() => window.confirm('Hapus semua hadiah?') && setPrizes([])}>Hapus semua</button>
                                        </div>
                                    )}
                                    <ul className="max-h-[40vh] space-y-1 overflow-y-auto">
                                        {prizes.map((p, i) => (
                                            <li key={p.name} className={`flex items-center gap-1 rounded-xl bg-white/10 py-1 pr-1 pl-3 text-sm font-bold ${sisa(p) ? '' : 'opacity-50'}`}>
                                                <span className="min-w-0 flex-1 truncate" title={p.name}>{i + 1}. {p.name}</span>
                                                <button type="button" aria-label={`Kurangi ${p.name}`} className="h-8 w-8 rounded-full bg-white/10" onClick={() => ubah(i, -1)}>−</button>
                                                <span className="w-12 text-center">{sisa(p)}/{p.qty}</span>
                                                <button type="button" aria-label={`Tambah ${p.name}`} className="h-8 w-8 rounded-full bg-white/10" onClick={() => ubah(i, 1)}>+</button>
                                                <button type="button" aria-label={`Naikkan ${p.name}`} disabled={i === 0} className="h-8 w-7 disabled:opacity-20" onClick={() => geser(i, -1)}>↑</button>
                                                <button type="button" aria-label={`Turunkan ${p.name}`} disabled={i === prizes.length - 1} className="h-8 w-7 disabled:opacity-20" onClick={() => geser(i, 1)}>↓</button>
                                                <button type="button" aria-label={`Hapus ${p.name}`} className="p-2 text-rose-300" onClick={() => setPrizes(prizes.filter((x) => x.name !== p.name))}><Trash2 className="h-4 w-4" /></button>
                                            </li>
                                        ))}
                                    </ul>
                                </>
                            )}
                            {tab === 1 && (
                                <>
                                    <div className="grid grid-cols-2 gap-3">
                                        <button type="button" aria-pressed={qrOn} className={`rounded-2xl p-4 font-black ${qrOn ? 'bg-emerald-500' : 'bg-white/10 hover:bg-white/20'}`} onClick={() => { setInfo(''); setQrOn(!qrOn); setLobby(!qrOn); setPanel(qrOn); }}>
                                            Pakai QR: {qrOn ? 'aktif' : 'mati'}<small className="block font-normal text-white/70">Peserta bergabung sendiri</small>
                                        </button>
                                        <button type="button" className={`rounded-2xl p-4 font-black ${!qrOn && entries.some((e) => !e.source_key.startsWith('manual:')) ? 'bg-emerald-500' : 'bg-white/10 hover:bg-white/20'}`} onClick={() => router.post(`${base}/import`, {}, {
                                            ...keep,
                                            onSuccess: (page) => {
                                                setQrOn(false);
                                                setLobby(false);
                                                const n = (page.props.entries as Entry[]).filter((e) => !e.source_key.startsWith('manual:')).length;
                                                setInfo(n ? `${n} peserta event ada di daftar.` : 'Belum ada peserta terdaftar atau tiket lunas di event ini.');
                                            },
                                        })}>
                                            Impor peserta event<small className="block font-normal text-white/60">Semua yang terdaftar</small>
                                        </button>
                                    </div>
                                    {info && <p role="status" className="rounded-2xl bg-amber-400 px-4 py-2 font-bold text-slate-900">{info}</p>}
                                    {shown.length > 10 && <input type="search" aria-label="Cari peserta" placeholder="Cari nama atau nomor" className="w-full rounded-2xl bg-white/10 px-4 py-3 placeholder:text-white/40" value={cari} onChange={(e) => setCari(e.target.value)} />}
                                    <textarea rows={2} aria-label="Nama peserta" placeholder="Tambah nama, satu per baris" className="w-full rounded-2xl bg-white/10 px-4 py-3 placeholder:text-white/40" value={names} onChange={(e) => setNames(e.target.value)} />
                                    {names.trim() && <button type="button" className="w-full rounded-full bg-amber-400 py-3 font-black text-slate-900" onClick={() => router.post(`${base}/entries`, { names }, { ...keep, onSuccess: () => setNames('') })}>Tambah</button>}
                                    <ul className="space-y-2">
                                        {shown.length > 100 && <li className="text-center text-sm text-white/60">Paling banyak 100 nama ditampilkan. Pakai kolom cari.</li>}
                                        {qrOn && !shown.length && <li className="py-4 text-center text-white/60">Belum ada yang memindai.</li>}
{shown.filter((e) => `${e.name} ${e.number ?? ''}`.toLowerCase().includes(cari.toLowerCase())).slice(0, 100).map((e) => (
                                            <li key={e.id} className={`flex items-center gap-3 rounded-2xl bg-white/10 px-4 py-2 ${e.is_active ? '' : 'opacity-50'}`}>
                                                <input type="checkbox" className="h-5 w-5 accent-emerald-400" aria-label={`Aktifkan ${e.name}`} checked={!!e.is_active} onChange={() => router.post(`${base}/entries/${e.id}/toggle`, {}, keep)} />
                                                <span className="min-w-0 flex-1 truncate font-bold">{e.name}<small className="block font-normal text-white/60">{e.category}</small></span>
                                                <button type="button" aria-label={`Hapus ${e.name}`} className="p-2 text-rose-300" onClick={() => window.confirm(`Hapus ${e.name}?`) && router.delete(`${base}/entries/${e.id}`, keep)}><Trash2 className="h-4 w-4" /></button>
                                            </li>
                                        ))}
                                    </ul>
                                </>
                            )}
                            {tab === 2 && (
                                <>
                                    <ul className="space-y-2">
                                        {draws.filter((d) => d.id <= upto).map((d) => (
                                            <li key={d.id} className="rounded-2xl bg-white/10 px-4 py-2 font-bold">{d.name}<small className="block font-normal text-amber-300">{[d.prize, d.reset_at && 'sebelum reset'].filter(Boolean).join(', ')}</small></li>
                                        ))}
                                    </ul>
                                    {!draws.length && <p className="py-6 text-center text-white/60">Belum ada pemenang.</p>}
                                    {entries.some((e) => e.won) && <button type="button" className={`${btn} w-full`} onClick={() => window.confirm('Reset undian? Semua pemenang bisa diundi lagi. Riwayat tetap tersimpan.') && router.post(`${base}/reset`, {}, keep)}>Reset undian</button>}
                                    <a href={`${base}/export`} className={`${btn} w-full`}><Download className="h-4 w-4" /> Ekspor hasil</a>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
