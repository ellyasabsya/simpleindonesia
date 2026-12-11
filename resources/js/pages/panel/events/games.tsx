import { Pack, PackOrder, sortPacks } from '@/components/panel/pack-order';
import PanelLayout from '@/components/panel/panel-layout';
import { useSaved } from '@/lib/use-saved';
import { Link, router, usePage } from '@inertiajs/react';
import { BarChart3, CircleHelp, Dices, Gamepad2, Grid3x3, Lock, Image as ImageIcon, Pencil, Play, Settings, X } from 'lucide-react';
import { useState } from 'react';

const GAMES = [
    { name: 'Live Polling', desc: 'Peserta memilih, hasil tampil di layar.', icon: BarChart3, slug: 'live-polling', color: 'from-sky-500 to-blue-700' },
    { name: 'Kuis Cepat', desc: 'Adu cepat menjawab pertanyaan.', icon: CircleHelp, slug: null, color: 'from-amber-400 to-orange-600' },
    { name: 'Roda Keberuntungan', desc: 'Undi doorprize untuk peserta.', icon: Dices, slug: 'spin-wheel', color: 'from-fuchsia-500 to-violet-700' },
    { name: 'Tebak Gambar', desc: 'Tebak jawaban dari potongan gambar.', icon: ImageIcon, slug: null, color: 'from-emerald-400 to-teal-700' },
    { name: 'Bingo', desc: 'Permainan kartu angka bersama peserta.', icon: Grid3x3, slug: null, color: 'from-rose-400 to-red-600' },
];

const gear = 'absolute top-3 right-3 grid h-11 w-11 place-items-center rounded-full bg-white/25 text-white';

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

function PollingSettings({ base, packs, onClose }: { base: string; packs: Pack[]; onClose: () => void }) {
    const [, setPick] = useSaved(`${base}:pack`, 0);
    const [secs, setSecs] = useSaved(`${base}:secs`, 30);
    const [auto, setAuto] = useSaved(`${base}:auto`, true);
    const [qr, setQr] = useSaved(`${base}:qr`, true);
    const [order, setOrder] = useSaved<number[]>(`${base}:packs`, []);

    return (
        <div className="fixed inset-0 z-[10000] grid place-items-center bg-indigo-950/70 p-4 backdrop-blur-md" onClick={onClose}>
            <div role="dialog" aria-label="Pengaturan Live Polling" className="max-h-full w-full max-w-md overflow-y-auto rounded-[2rem] bg-gradient-to-b from-indigo-900 to-violet-950 p-6 text-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
                <div className="mb-5 flex items-center justify-between">
                    <h2 className="text-2xl font-black">Live Polling</h2>
                    <button type="button" aria-label="Tutup" onClick={onClose}><X /></button>
                </div>
                <p className="mb-2 font-bold text-white/70">Waktu per soal</p>
                <div className="grid grid-cols-4 gap-3">
                    {[10, 20, 30, 60].map((d) => (
                        <button key={d} type="button" aria-pressed={secs === d} onClick={() => setSecs(d)}
                            className={`rounded-2xl py-3 transition ${secs === d ? 'scale-105 bg-amber-400 text-slate-900' : 'bg-white/10 hover:bg-white/20'}`}>
                            <span className="block text-3xl font-black">{d}</span>
                            <span className="text-xs font-bold">detik</span>
                        </button>
                    ))}
                </div>
                <div className="mt-5 divide-y divide-white/10 rounded-2xl bg-white/10 px-4">
                    <Switch label="Soal jalan otomatis" on={auto} onChange={setAuto} />
                    <Switch label="QR di layar soal" on={qr} onChange={setQr} />
                </div>
                <PackOrder packs={sortPacks(packs, order)} onChange={setOrder} onPlay={(id) => { setPick(id); router.visit(base); }} />
                <div className="mt-5 grid grid-cols-2 gap-3">
                    <Link href={`${base}/kelola`} className="flex items-center justify-center gap-2 rounded-2xl bg-white/10 py-4 font-bold hover:bg-white/20"><Pencil className="h-5 w-5" /> Kelola soal</Link>
                    <Link href={base} className="flex items-center justify-center gap-2 rounded-2xl bg-amber-400 py-4 font-black text-slate-900"><Play className="h-5 w-5" /> Mainkan</Link>
                </div>
            </div>
        </div>
    );
}

export default function Games() {
    const base = usePage().url.split('?')[0].replace(/\/+$/, '');
    const [settings, setSettings] = useState(false);
    const packs = (usePage().props.packs ?? []) as Pack[];

    return (
        <PanelLayout title="Games">
            <div className="mb-5 flex items-center gap-4 rounded-3xl bg-gradient-to-r from-indigo-950 via-violet-800 to-fuchsia-700 p-6 text-white shadow-lg">
                <Gamepad2 className="h-12 w-12 shrink-0 -rotate-12 text-amber-300" />
                <div>
                    <h2 className="text-2xl font-black md:text-3xl">Arena Games</h2>
                    <p className="text-sm text-white/80">Pilih permainan untuk memeriahkan acara.</p>
                </div>
            </div>
            <div className="grid gap-5 pb-24 sm:grid-cols-2 xl:grid-cols-4">
                {GAMES.map(({ name, desc, icon: Icon, slug, color }) => (
                    <div key={name} className={`group relative flex flex-col overflow-hidden rounded-3xl bg-white shadow-md dark:bg-white/5 ${slug ? 'transition hover:-translate-y-2 hover:shadow-2xl' : ''}`}>
                        <div className={`relative grid h-36 place-items-center overflow-hidden bg-gradient-to-br ${color} ${slug ? '' : 'saturate-50'}`}>
                            <span className="absolute -bottom-10 -left-8 h-28 w-28 rounded-full bg-white/15" />
                            <span className="absolute -top-8 right-10 h-20 w-20 rounded-full bg-white/10" />
                            <Icon className="relative h-16 w-16 text-white drop-shadow-lg transition group-hover:scale-110 group-hover:-rotate-6" />
                        </div>
                        {slug === 'live-polling' && (
                            <button type="button" aria-label={`Pengaturan ${name}`} title="Pengaturan" onClick={() => setSettings(true)} className={`${gear} transition hover:rotate-90 hover:bg-white/40`}>
                                <Settings className="h-5 w-5" />
                            </button>
                        )}
                        {slug === 'spin-wheel' && (
                            <Link href={`${base}/${slug}?pengaturan=1`} aria-label={`Pengaturan ${name}`} title="Pengaturan" className={`${gear} transition hover:rotate-90 hover:bg-white/40`}>
                                <Settings className="h-5 w-5" />
                            </Link>
                        )}
                        {!slug && (
                            <button type="button" disabled aria-label={`Pengaturan ${name} belum tersedia`} title="Segera hadir" className={`${gear} opacity-50`}>
                                <Settings className="h-5 w-5" />
                            </button>
                        )}
                        <div className="flex flex-1 flex-col p-5">
                            <h2 className="text-lg font-black">{name}</h2>
                            <p className="mt-1 mb-4 flex-1 text-sm text-slate-500 dark:text-slate-400">{desc}</p>
                            {slug ? (
                                <Link href={`${base}/${slug}`} className={`flex items-center justify-center gap-2 rounded-full bg-gradient-to-r ${color} py-3 font-black text-white shadow-md hover:brightness-110`}>
                                    <Play className="h-5 w-5 fill-current" /> Mainkan
                                </Link>
                            ) : (
                                <span className="flex items-center justify-center gap-2 rounded-full bg-slate-100 py-3 font-bold text-slate-400 dark:bg-white/10">
                                    <Lock className="h-4 w-4" /> Segera hadir
                                </span>
                            )}
                        </div>
                    </div>
                ))}
            </div>
            {settings && <PollingSettings base={`${base}/live-polling`} packs={packs} onClose={() => setSettings(false)} />}
        </PanelLayout>
    );
}
