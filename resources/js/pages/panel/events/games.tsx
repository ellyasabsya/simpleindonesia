import PanelLayout from '@/components/panel/panel-layout';
import { Link, usePage } from '@inertiajs/react';
import { BarChart3, CircleHelp, Dices, Grid3x3, Image as ImageIcon } from 'lucide-react';

const GAMES = [
    { name: 'Live Polling', desc: 'Peserta memilih, hasil tampil di layar.', icon: BarChart3, slug: 'live-polling' },
    { name: 'Kuis Cepat', desc: 'Adu cepat menjawab pertanyaan.', icon: CircleHelp, slug: null },
    { name: 'Roda Keberuntungan', desc: 'Undi doorprize untuk peserta.', icon: Dices, slug: null },
    { name: 'Tebak Gambar', desc: 'Tebak jawaban dari potongan gambar.', icon: ImageIcon, slug: null },
    { name: 'Bingo', desc: 'Permainan kartu angka bersama peserta.', icon: Grid3x3, slug: null },
];

const card = 'block rounded-3xl border border-white/70 bg-white/85 p-5 shadow-sm dark:border-white/10 dark:bg-white/5';

export default function Games() {
    const base = usePage().url.split('?')[0].replace(/\/+$/, '');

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
                        <Link key={name} href={`${base}/${slug}`} className={`${card} transition hover:-translate-y-1 hover:shadow-lg`}>{body}</Link>
                    ) : (
                        <div key={name} className={card}>{body}</div>
                    );
                })}
            </div>
        </PanelLayout>
    );
}
