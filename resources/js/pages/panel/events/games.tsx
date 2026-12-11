import { Pack, PackOrder, sortPacks } from '@/components/panel/pack-order';
import PanelLayout from '@/components/panel/panel-layout';
import { useSaved } from '@/lib/use-saved';
import { Link, router, usePage } from '@inertiajs/react';
import { BarChart3, CircleHelp, Dices, Grid3x3, Image as ImageIcon, Pencil, Play, Settings, X } from 'lucide-react';
import { useState } from 'react';

const GAMES = [
    { name: 'Live Polling', desc: 'Peserta memilih, hasil tampil di layar.', icon: BarChart3, slug: 'live-polling' },
    { name: 'Kuis Cepat', desc: 'Adu cepat menjawab pertanyaan.', icon: CircleHelp, slug: null },
    { name: 'Roda Keberuntungan', desc: 'Undi doorprize untuk peserta.', icon: Dices, slug: 'spin-wheel' },
    { name: 'Tebak Gambar', desc: 'Tebak jawaban dari potongan gambar.', icon: ImageIcon, slug: null },
    { name: 'Bingo', desc: 'Permainan kartu angka bersama peserta.', icon: Grid3x3, slug: null },
];

const card = 'block h-full rounded-3xl border border-white/70 bg-white/85 p-5 shadow-sm dark:border-white/10 dark:bg-white/5';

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
            <div className="grid gap-4 pb-24 sm:grid-cols-2 xl:grid-cols-4">
                {GAMES.map(({ name, desc, icon: Icon, slug }) => {
                    const body = (
                        <>
                            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-blue-600 to-violet-600 text-white">
                                <Icon className="h-6 w-6" />
                            </span>
                            <h2 className="mt-4 text-base font-extrabold">{name}</h2>
                            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{desc}</p>
                            <span className={`mt-4 inline-block rounded-full px-3 py-1 text-xs font-bold ${slug ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                                {slug ? 'Mainkan' : 'Segera hadir'}
                            </span>
                        </>
                    );

                    return slug ? (
                        <div key={name} className="relative">
                            <Link href={`${base}/${slug}`} className={`${card} transition hover:-translate-y-1 hover:shadow-lg`}>{body}</Link>
                            {slug === 'live-polling' && (
<button type="button" aria-label={`Pengaturan ${name}`} title="Pengaturan" onClick={() => setSettings(true)}
                                className="absolute top-5 right-5 grid h-11 w-11 place-items-center rounded-full bg-slate-100 text-slate-600 transition hover:rotate-90 hover:bg-indigo-600 hover:text-white dark:bg-white/10 dark:text-slate-300">
                                <Settings className="h-5 w-5" />
                            </button>
)}
                        </div>
                    ) : (
                        <div key={name} className={card}>{body}</div>
                    );
                })}
            </div>
            {settings && <PollingSettings base={`${base}/live-polling`} packs={packs} onClose={() => setSettings(false)} />}
        </PanelLayout>
    );
}
