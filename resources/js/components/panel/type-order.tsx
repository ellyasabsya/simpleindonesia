import { ArrowUp, Play } from 'lucide-react';

export const TYPE_ORDER = ['single', 'multiple', 'boolean'];
export const NAMES: Record<string, string> = { single: 'Pilihan ganda', multiple: 'Pilih banyak', boolean: 'Benar / Salah' };

type Props = { order: string[]; counts: Record<string, number>; onChange: (v: string[]) => void; onPlay: (t: string) => void };

export function TypeOrder({ order, counts, onChange, onPlay }: Props) {
    const games = order.filter((t) => counts[t]);
    const up = (i: number) => onChange(order.map((t) => (t === games[i] ? games[i - 1] : t === games[i - 1] ? games[i] : t)));
    const round = 'grid h-9 w-9 place-items-center rounded-full disabled:opacity-20';

    return (
        <div className="mt-5">
            <p className="mb-2 font-bold text-white/70">{games.length ? 'Urutan game' : 'Belum ada soal. Buat dulu lewat Kelola soal.'}</p>
            {games.map((t, i) => (
                <div key={t} className="mb-2 flex items-center gap-3 rounded-2xl bg-white/10 p-3">
                    <span className="flex-1 font-bold">
                        Game {i + 1}: {NAMES[t]}
                        <small className="block font-normal text-white/60">{counts[t]} soal</small>
                    </span>
                    <button type="button" aria-label={`Naikkan ${NAMES[t]}`} disabled={i === 0} onClick={() => up(i)} className={`${round} bg-white/15`}><ArrowUp className="h-4 w-4" /></button>
                    <button type="button" aria-label={`Mainkan ${NAMES[t]}`} onClick={() => onPlay(t)} className={`${round} bg-amber-400 text-slate-900`}><Play className="h-4 w-4" /></button>
                </div>
            ))}
        </div>
    );
}
