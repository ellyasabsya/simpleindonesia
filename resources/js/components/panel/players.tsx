import { Download, Users, X } from 'lucide-react';
import { useState } from 'react';

export type Player = { id: number; name: string; avatar?: string | null; joined: string; answered: number };

export function Players({ players, href }: { players: Player[]; href: string }) {
    const [open, setOpen] = useState(false);

    return (
        <>
            <div className="flex max-w-3xl flex-wrap justify-center gap-2">
                <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-2 rounded-full bg-black/30 px-5 py-2 font-black">
                    <Users className="h-5 w-5" /> {players.length} pemain
                </button>
            </div>
            {open && (
                <div className="fixed inset-0 z-50 grid place-items-center bg-indigo-950/80 p-4" onClick={() => setOpen(false)}>
                    <div className="flex max-h-full w-full max-w-2xl flex-col gap-4 rounded-3xl bg-white p-5 text-left text-slate-900" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-between gap-3">
                            <h2 className="text-xl font-black">Data pemain ({players.length})</h2>
                            <a href={href} className="ml-auto inline-flex items-center gap-2 rounded-full bg-indigo-600 px-4 py-2 text-sm font-bold text-white"><Download className="h-4 w-4" /> Unduh</a>
                            <button type="button" aria-label="Tutup" onClick={() => setOpen(false)}><X /></button>
                        </div>
                        <div className="overflow-y-auto">
                            <table className="w-full text-sm">
                                <thead className="text-left text-slate-500"><tr><th className="p-2">No</th><th className="p-2">Nama</th><th className="p-2">Bergabung</th><th className="p-2">Dijawab</th></tr></thead>
                                <tbody className="divide-y divide-slate-100">
                                    {players.map((p, i) => (
                                        <tr key={p.id}><td className="p-2">{i + 1}</td><td className="p-2 font-bold">{p.name}</td><td className="p-2">{p.joined}</td><td className="p-2">{p.answered}</td></tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}

const MOVE = '@keyframes join{from{opacity:0;transform:scale(0) rotate(-180deg)}70%{transform:scale(1.3)}to{opacity:1;transform:none}}@keyframes drift{25%{transform:translate(35px,-30px) rotate(6deg)}50%{transform:translate(-15px,-55px) rotate(-5deg)}75%{transform:translate(-35px,-15px) rotate(4deg)}}';
const RING = ['ring-amber-300', 'ring-cyan-300', 'ring-rose-400', 'ring-emerald-300'];

export function Bubbles({ players }: { players: Player[] }) {
    const [broken, setBroken] = useState<number[]>([]);

    return (
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
            <style>{MOVE}</style>
            {players.slice(-40).map((p) => (
                <div key={p.id} className="absolute" style={{ left: `${(p.id * 37) % 88 + 3}%`, top: `${(p.id * 53) % 72 + 12}%`, animation: 'join .8s both' }}>
                    <div className="flex w-24 flex-col items-center gap-1" style={{ animation: `drift ${7 + (p.id % 5)}s ease-in-out infinite` }}>
                        {p.avatar && !broken.includes(p.id) ? (
                            <img src={p.avatar} alt="" onError={() => setBroken((b) => [...b, p.id])} className={`h-20 w-20 rounded-full object-cover shadow-2xl ring-4 ${RING[p.id % 4]}`} />
                        ) : (
                            <span className={`grid h-20 w-20 place-items-center rounded-full bg-white text-3xl font-black text-indigo-700 shadow-2xl ring-4 ${RING[p.id % 4]}`}>{p.name.charAt(0).toUpperCase()}</span>
                        )}
                        <span className="max-w-full truncate rounded-full bg-black/40 px-3 py-0.5 text-sm font-bold">{p.name}</span>
                    </div>
                </div>
            ))}
        </div>
    );
}
