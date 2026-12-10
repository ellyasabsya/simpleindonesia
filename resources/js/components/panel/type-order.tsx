import { ArrowUp } from 'lucide-react';

export const TYPE_ORDER = ['single', 'multiple', 'boolean'];
const NAMES: Record<string, string> = { single: 'Pilihan ganda (pilih satu)', multiple: 'Pilih banyak', boolean: 'Benar / Salah' };

export function TypeOrder({ order, onChange }: { order: string[]; onChange: (v: string[]) => void }) {
    const up = (i: number) => onChange(order.map((t, j) => (j === i - 1 ? order[i] : j === i ? order[i - 1] : t)));

    return (
        <div className="mt-5">
            <p className="mb-2 font-bold text-white/70">Urutan jenis soal</p>
            {order.map((t, i) => (
                <div key={t} className="mb-2 flex items-center gap-3 rounded-2xl bg-white/10 p-3">
                    <span className="grid h-8 w-8 place-items-center rounded-full bg-amber-400 font-black text-slate-900">{i + 1}</span>
                    <span className="flex-1 font-bold">{NAMES[t]}</span>
                    <button type="button" aria-label={`Naikkan ${NAMES[t]}`} disabled={i === 0} onClick={() => up(i)} className="grid h-9 w-9 place-items-center rounded-full bg-white/15 disabled:opacity-20">
                        <ArrowUp className="h-4 w-4" />
                    </button>
                </div>
            ))}
        </div>
    );
}
