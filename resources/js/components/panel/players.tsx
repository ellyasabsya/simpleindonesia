import { Download, Users, X } from 'lucide-react';
import { useState } from 'react';

export type Player = { id: number; name: string; joined: string; answered: number };

export function Players({ players, href }: { players: Player[]; href: string }) {
    const [open, setOpen] = useState(false);

    return (
        <>
            <div className="flex max-w-3xl flex-wrap justify-center gap-2">
                <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-2 rounded-full bg-black/30 px-5 py-2 font-black">
                    <Users className="h-5 w-5" /> {players.length} pemain
                </button>
                {players.slice(-12).map((p) => (
                    <span key={p.id} className="rounded-full bg-white px-4 py-2 font-bold text-indigo-800" style={{ animation: 'rise .5s both' }}>{p.name}</span>
                ))}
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
