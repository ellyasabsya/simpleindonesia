import { ArrowUp, Play } from 'lucide-react';

export type Pack = { id: number; title: string; n: number };

export function sortPacks(packs: Pack[], order: number[]) {
    const at = (id: number) => (order.includes(id) ? order.indexOf(id) : order.length);
    return [...packs].sort((a, b) => at(a.id) - at(b.id) || a.id - b.id);
}

type Props = { packs: Pack[]; onChange: (order: number[]) => void; onPlay: (id: number) => void };

export function PackOrder({ packs, onChange, onPlay }: Props) {
    const ids = packs.map((p) => p.id);
    const up = (i: number) => onChange(ids.map((id, j) => (j === i - 1 ? ids[i] : j === i ? ids[i - 1] : id)));
    const round = 'grid h-9 w-9 shrink-0 place-items-center rounded-full disabled:opacity-20';

    return (
        <div className="mt-5">
            <p className="mb-2 font-bold text-white/70">{packs.length ? 'Urutan game' : 'Belum ada soal. Buat dulu lewat Kelola soal.'}</p>
            {packs.map((p, i) => (
                <div key={p.id} className="mb-2 flex items-center gap-3 rounded-2xl bg-white/10 p-3">
                    <span className="min-w-0 flex-1 truncate font-bold">
                        Game {i + 1}: {p.title}
                        <small className="block font-normal text-white/60">{p.n} soal</small>
                    </span>
                    <button type="button" aria-label={`Naikkan ${p.title}`} disabled={i === 0} onClick={() => up(i)} className={`${round} bg-white/15`}><ArrowUp className="h-4 w-4" /></button>
                    <button type="button" aria-label={`Mainkan ${p.title}`} onClick={() => onPlay(p.id)} className={`${round} bg-amber-400 text-slate-900`}><Play className="h-4 w-4" /></button>
                </div>
            ))}
        </div>
    );
}
