import { Head, Link, usePoll } from '@inertiajs/react';
import { ArrowLeft, Maximize, Pencil } from 'lucide-react';

type Props = { eventId: number; eventTitle: string; active: { question: string; options: string[] } | null };

export default function LivePolling({ eventId, eventTitle, active }: Props) {
    usePoll(3000, { only: ['active'] });
    const btn = 'inline-flex h-11 items-center gap-2 rounded-full bg-white/10 px-5 text-sm font-bold transition hover:bg-white/20';

    return (
        <div className="flex min-h-screen flex-col bg-gradient-to-br from-slate-950 via-indigo-950 to-teal-900 p-6 text-white">
            <Head title="Live Polling" />
            <header className="flex flex-wrap items-center justify-between gap-3">
                <Link href={`/panel/event/${eventId}/games`} className={btn}><ArrowLeft className="h-4 w-4" /> Keluar</Link>
                <div className="flex gap-3">
                    <Link href={`/panel/event/${eventId}/games/live-polling/kelola`} className={btn}><Pencil className="h-4 w-4" /> Kelola pertanyaan</Link>
                    <button type="button" className={btn} onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())}>
                        <Maximize className="h-4 w-4" /> Layar penuh
                    </button>
                </div>
            </header>
            <main className="flex flex-1 flex-col items-center justify-center text-center">
                <p className="text-sm font-bold uppercase tracking-[0.3em] text-teal-300">SIMPLE · {eventTitle}</p>
                {active ? (
                    <>
                        <h1 className="mt-6 max-w-5xl text-4xl font-extrabold md:text-6xl">{active.question}</h1>
                        <div className="mt-10 grid w-full max-w-4xl gap-4 sm:grid-cols-2">
                            {active.options.map((o, i) => (
                                <div key={o} className="flex items-center gap-4 rounded-3xl bg-white/10 p-5 text-left text-2xl font-bold">
                                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-teal-400 text-slate-950">{String.fromCharCode(65 + i)}</span>
                                    {o}
                                </div>
                            ))}
                        </div>
                    </>
                ) : (
                    <>
                        <h1 className="mt-3 text-5xl font-extrabold md:text-7xl">Live Polling</h1>
                        <p className="mt-4 text-lg text-slate-300">Belum ada pertanyaan aktif.</p>
                    </>
                )}
            </main>
        </div>
    );
}
