import { useSaved } from '@/lib/use-saved';
import { Head, Link, router, usePoll } from '@inertiajs/react';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowLeft, Download, Maximize, Trash2, Users, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

type Entry = { id: number; source_key: string; name: string; number: string | null; category: string | null; is_active: boolean; won: boolean };
type Draw = { id: number; source_key: string; name: string; number: string | null; prize: string | null; drawn_at: string };

const COLORS = ['#f59e0b', '#0ea5e9', '#e11d48', '#10b981', '#8b5cf6', '#f97316'];
const point = (deg: number, r: number) => `${r * Math.sin((deg * Math.PI) / 180)} ${-r * Math.cos((deg * Math.PI) / 180)}`;
const btn = 'inline-flex items-center justify-center gap-2 rounded-full bg-white/15 px-5 py-3 font-bold hover:bg-white/25';
const field = 'w-full rounded-xl bg-white px-3 py-2 text-slate-900';

export default function Spin({ eventId, eventTitle, entries, draws }: { eventId: number; eventTitle: string; entries: Entry[]; draws: Draw[] }) {
    const base = `/panel/event/${eventId}/games/spin-wheel`;
    usePoll(3000, { only: ['entries', 'draws'] });
    const link = typeof window === 'undefined' ? '' : `${window.location.origin}/roda/${eventId}`;
    const keep = { preserveScroll: true, preserveState: true };
    const [noRepeat, setNoRepeat] = useSaved(`${base}:norepeat`, true);
    const [secs, setSecs] = useSaved(`${base}:secs`, 8);
    const [count, setCount] = useState(1);
    const [prize, setPrize] = useState('');
    const [names, setNames] = useState('');
    const [panel, setPanel] = useState(false);
    const [wheel, setWheel] = useState<{ name: string }[] | null>(null);
    const [angle, setAngle] = useState(0);
    const [spinning, setSpinning] = useState(false);
    const [winners, setWinners] = useState<Draw[]>([]);
    const [error, setError] = useState('');
    const [upto, setUpto] = useState(() => draws[0]?.id ?? 0);
    const run = useRef({ frame: 0, now: 0, from: 0, to: 0, start: 0, ms: 0, tick: 0 });
    const audio = useRef<AudioContext | null>(null);
    useEffect(() => () => cancelAnimationFrame(run.current.frame), []);

    const eligible = entries.filter((e) => e.is_active && !(noRepeat && e.won));
    const items = wheel ?? (eligible.length ? eligible.slice(0, 24) : Array.from({ length: 12 }, () => ({ name: '★' })));
    const step = 360 / Math.max(items.length, 1);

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
            r.now = r.from + (r.to - r.from) * (1 - (1 - t) ** 4);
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
        router.post(`${base}/draw`, { count, no_repeat: noRepeat, prize }, {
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
                const to = from + 360 * secs + ((((360 - (at + 0.5) * size - from) % 360) + 360) % 360);
                setWheel(list);
                Object.assign(run.current, { from, to, start: 0, ms: secs * 1000 });
                animate(won, size);
            },
            onError: (e) => { setSpinning(false); setError(Object.values(e).join(' ')); },
        });
    };

    const stop = () => {
        const r = run.current;
        if (r.to - r.now > 720) Object.assign(r, { from: r.now, to: r.now + 360 + ((r.to - r.now) % 360), start: 0, ms: 1500 });
    };

    return (
        <div className="fixed inset-0 z-[9999] flex flex-col items-center gap-4 overflow-y-auto bg-gradient-to-br from-indigo-950 via-violet-900 to-fuchsia-900 p-5 text-white">
            <Head title="Roda Keberuntungan" />
            <style>{'.afab{display:none!important}@keyframes blink{50%{opacity:.25}}@media(prefers-reduced-motion:reduce){circle{animation:none!important}}@keyframes fall{to{transform:translateY(110vh) rotate(720deg)}}'}</style>
            <div className="flex flex-col items-center gap-2 text-center max-lg:order-last lg:fixed lg:top-1/2 lg:left-10 lg:-translate-y-1/2">
                <div className="rounded-3xl bg-white p-4 shadow-2xl ring-4 ring-amber-300">
                    <QRCodeSVG value={link} size={260} className="h-[min(30vh,260px)] w-[min(30vh,260px)]" />
                </div>
                <p className="text-xl font-black">Pindai untuk ikut undian</p>
            </div>
            <header className="flex w-full justify-between gap-2">
                <Link href={`/panel/event/${eventId}/games`} className={btn} aria-label="Keluar"><ArrowLeft className="h-5 w-5" /></Link>
                <div className="flex gap-2">
                    <button type="button" className={btn} aria-label="Layar penuh" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())}><Maximize className="h-5 w-5" /></button>
                    <button type="button" className={btn} disabled={spinning} onClick={() => setPanel(true)}><Users className="h-5 w-5" /> Peserta dan hasil</button>
                </div>
            </header>
            <div className="text-center">
                <h1 className="text-3xl font-black drop-shadow-[0_5px_0_rgba(0,0,0,0.35)] md:text-5xl">Roda Keberuntungan</h1>
                <p className="mt-1 text-xl font-bold text-amber-300">{eventTitle}</p>
            </div>
            <div className="relative shrink-0">
                <div className="absolute -top-2 left-1/2 z-10 -translate-x-1/2 border-x-[24px] border-t-[48px] border-x-transparent border-t-rose-500 drop-shadow-lg" />
                <svg viewBox="-115 -115 230 230" className="h-[min(90vw,58vh)] w-[min(90vw,58vh)] rounded-full shadow-[0_0_90px_rgba(251,191,36,0.45)]">
                    <radialGradient id="shade"><stop offset="55%" stopColor="#000" stopOpacity="0" /><stop offset="100%" stopColor="#000" stopOpacity="0.35" /></radialGradient>
                    <circle r="114" fill="#fbbf24" />
                    <circle r="110" fill="#78350f" />
                    {Array.from({ length: 24 }, (_, i) => (
                        <circle key={i} cx={105 * Math.cos((i * Math.PI) / 12)} cy={105 * Math.sin((i * Math.PI) / 12)} r="3" fill="#fef9c3" style={{ animation: `blink ${spinning ? 0.3 : 1.4}s ${i % 2 ? (spinning ? 0.15 : 0.7) : 0}s infinite` }} />
                    ))}
                    <g transform={`rotate(${angle})`}>
                        <circle r="100" fill={COLORS[0]} />
                        {items.map((e, i) => (
                            <g key={i}>
                                {items.length > 1 && <path d={`M0 0L${point(i * step, 100)}A100 100 0 ${step > 180 ? 1 : 0} 1 ${point((i + 1) * step, 100)}Z`} fill={COLORS[(i === items.length - 1 && i % 6 === 0 ? 3 : i) % 6]} stroke="#fff" strokeWidth="0.8" />}
                                <text transform={`rotate(${(i + 0.5) * step - 90})`} x="93" y="2" textAnchor="end" fontSize={items.length > 16 ? 5 : 7} fontWeight="700" fill="white">{e.name.slice(0, 18)}</text>
                            </g>
                        ))}
                    </g>
                    <circle r="100" fill="url(#shade)" />
                    <circle r="23" fill="#fbbf24" />
                    <circle r="19" fill="#fff" />
                    <text y="2.5" textAnchor="middle" fontSize="8" fontWeight="900" fill="#4c1d95">SIMPLE</text>
                </svg>
            </div>
            <p className="font-bold">{eligible.length} peserta siap diundi</p>
            {error && <p role="alert" className="rounded-xl bg-rose-600 px-4 py-2 font-bold">{error}</p>}
            <button type="button" disabled={!spinning && entries.length > 0 && eligible.length < count} onClick={spinning ? stop : entries.length ? spin : () => setPanel(true)} className="rounded-full bg-amber-400 px-16 py-4 text-2xl font-black text-slate-900 shadow-[0_6px_0_rgba(0,0,0,0.3)] disabled:opacity-40">
                {spinning ? 'BERHENTI' : entries.length ? 'MULAI PUTAR' : 'TAMBAH PESERTA'}
            </button>

            {winners.length > 0 && (
                <div className="fixed inset-0 z-20 grid place-items-center overflow-y-auto bg-indigo-950/90 p-6 text-center">
                    {Array.from({ length: 60 }, (_, i) => (
                        <span key={i} className="pointer-events-none fixed -top-4 h-4 w-2" style={{ left: `${(i * 37) % 100}%`, background: COLORS[i % 6], animation: `fall ${2 + (i % 5) * 0.4}s ${(i % 10) * 0.15}s linear forwards` }} />
                    ))}
                    <div className="space-y-5">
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
                <aside className="fixed inset-y-0 right-0 z-30 w-full max-w-md space-y-3 overflow-y-auto bg-indigo-950 p-5 shadow-2xl">
                    <div className="flex items-center justify-between"><h2 className="text-xl font-black">Pengaturan undian</h2><button type="button" aria-label="Tutup" onClick={() => setPanel(false)}><X /></button></div>
                    <label className="block">Hadiah<input className={field} maxLength={150} value={prize} onChange={(e) => setPrize(e.target.value)} /></label>
                    <label className="block">Jumlah pemenang<input type="number" min={1} max={50} className={field} value={count} onChange={(e) => setCount(Math.min(50, Math.max(1, Number(e.target.value) || 1)))} /></label>
                    <label className="block">Lama putaran<select className={field} value={secs} onChange={(e) => setSecs(Number(e.target.value))}>{[5, 8, 12].map((s) => <option key={s} value={s}>{s} detik</option>)}</select></label>
                    <label className="flex gap-2"><input type="checkbox" checked={noRepeat} onChange={(e) => setNoRepeat(e.target.checked)} /> Pemenang tidak diundi lagi</label>
                    <button type="button" className={`${btn} w-full`} onClick={() => router.post(`${base}/import`, {}, keep)}>Impor dari registrasi</button>
                    <textarea className={field} rows={3} placeholder="Tambah nama, satu per baris" value={names} onChange={(e) => setNames(e.target.value)} />
                    <button type="button" className={`${btn} w-full`} disabled={!names.trim()} onClick={() => router.post(`${base}/entries`, { names }, { ...keep, onSuccess: () => setNames('') })}>Tambah</button>
                    <h3 className="font-black">Peserta ({entries.length})</h3>
                    <ul className="max-h-64 overflow-y-auto">
                        {entries.map((e) => (
                            <li key={e.id} className="flex items-center gap-2 py-1">
                                <input type="checkbox" aria-label={`Aktifkan ${e.name}`} checked={!!e.is_active} onChange={() => router.post(`${base}/entries/${e.id}/toggle`, {}, keep)} />
                                <span className="flex-1 truncate">{e.name} <small className="text-white/60">{e.category}</small></span>
                                <button type="button" aria-label={`Hapus ${e.name}`} onClick={() => window.confirm(`Hapus ${e.name}?`) && router.delete(`${base}/entries/${e.id}`, keep)}><Trash2 className="h-4 w-4" /></button>
                            </li>
                        ))}
                    </ul>
                    <div className="flex items-center justify-between"><h3 className="font-black">Riwayat pemenang</h3><a href={`${base}/export`} className={btn}><Download className="h-4 w-4" /> Ekspor</a></div>
                    <ul>{draws.filter((d) => d.id <= upto).map((d) => <li key={d.id} className="py-1">{d.name} <small className="text-white/60">{d.prize}</small></li>)}</ul>
                </aside>
            )}
        </div>
    );
}
