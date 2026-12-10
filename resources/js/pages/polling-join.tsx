import { useCountdown } from '@/lib/use-countdown';
import { TILES } from '@/lib/poll-style';
import { Head, useForm, usePoll } from '@inertiajs/react';
import { Check, Hourglass, PartyPopper } from 'lucide-react';

type Active = { id: number; question: string; type: string; options: { id: number; label: string }[]; answered: boolean; remaining: number | null; showResults: boolean; total: number; votes: Record<number, number> | null };

function Results({ active }: { active: Active }) {
    return (
        <div className="space-y-4">
            <h1 className="rounded-3xl bg-white p-5 text-center text-xl font-black text-slate-900">{active.question}</h1>
            {active.options.map((o, i) => {
                const { bg, Shape } = TILES[i % TILES.length];
                const pct = active.total ? Math.round(((active.votes?.[o.id] ?? 0) / active.total) * 100) : 0;
                return (
                    <div key={o.id} className={`relative overflow-hidden rounded-2xl ${bg} px-5 py-4`}>
                        <div className="absolute inset-y-0 left-0 bg-black/25 transition-all duration-1000" style={{ width: `${pct}%` }} />
                        <div className="relative flex items-center gap-3 text-lg font-extrabold">
                            <Shape className="h-6 w-6 shrink-0 fill-white" />
                            <span className="flex-1">{o.label}</span>
                            <span>{pct}%</span>
                        </div>
                    </div>
                );
            })}
            <p className="text-center font-bold">{active.total} jawaban masuk</p>
        </div>
    );
}

function Answer({ eventId, active }: { eventId: number; active: Active }) {
    const f = useForm<{ question_id: number; options: number[] }>({ question_id: active.id, options: [] });
    const left = useCountdown(active.remaining);
    const closed = left === 0;
    const multi = active.type === 'multiple';
    const pick = (id: number) =>
        f.setData('options', !multi ? [id] : f.data.options.includes(id) ? f.data.options.filter((x) => x !== id) : [...f.data.options, id]);

    return (
        <form onSubmit={(e) => { e.preventDefault(); f.post(`/polling/${eventId}`, { preserveScroll: true }); }} className="space-y-4">
            {left !== null && <p className="mx-auto w-fit rounded-full bg-black/25 px-5 py-2 text-lg font-black">{closed ? 'Waktu habis' : `${left} detik`}</p>}
            <h1 className="rounded-3xl bg-white p-5 text-center text-xl font-black text-slate-900 shadow-xl">{active.question}</h1>
            {multi && <p className="text-center text-sm text-white/80">Boleh pilih lebih dari satu.</p>}
            {active.options.map((o, i) => {
                const { bg, Shape } = TILES[i % TILES.length];
                const on = f.data.options.includes(o.id);
                return (
                    <button key={o.id} type="button" disabled={closed} aria-pressed={on} onClick={() => pick(o.id)}
                        className={`flex min-h-20 w-full items-center gap-4 rounded-2xl ${bg} px-5 py-4 text-left text-lg font-extrabold shadow-[0_6px_0_rgba(0,0,0,0.25)] transition active:translate-y-1 disabled:opacity-50 ${on ? 'scale-[1.03] ring-4 ring-white' : f.data.options.length ? 'opacity-60' : ''}`}>
                        <Shape className="h-8 w-8 shrink-0 fill-white" />
                        <span className="flex-1">{o.label}</span>
                        {on && <Check className="h-7 w-7" />}
                    </button>
                );
            })}
            {Object.values(f.errors).map((m) => <p key={m} className="rounded-xl bg-rose-600 p-3 text-sm">{m}</p>)}
            <button type="submit" disabled={closed || f.processing || !f.data.options.length} className="h-16 w-full rounded-2xl bg-amber-400 text-lg font-black text-slate-900 shadow-[0_6px_0_rgba(0,0,0,0.25)] disabled:opacity-40">
                KIRIM JAWABAN
            </button>
        </form>
    );
}

export default function PollingJoin({ eventId, eventTitle, active, players }: { eventId: number; eventTitle: string; active: Active | null; players: number }) {
    usePoll(3000, { only: ['active', 'players'] });

    return (
        <div className="min-h-screen bg-gradient-to-br from-indigo-700 via-violet-700 to-fuchsia-700 p-5 text-white">
            <Head title="Live Polling" />
            <div className="mx-auto max-w-md pb-8">
                <p className="mb-5 text-center text-xs font-bold uppercase tracking-[0.2em] text-amber-300">{eventTitle}</p>
                {!active ? (
                    <div className="mt-24 text-center"><Hourglass className="mx-auto h-20 w-20 animate-bounce" /><p className="mt-6 text-2xl font-black">Siap-siap!</p><p className="mt-2 text-white/80">Menunggu soal dari panitia.</p><p className="mt-4 text-lg font-black">{players} pemain bergabung</p></div>
                ) : active.showResults ? (
                    <Results active={active} />
                ) : active.answered ? (
                    <div className="mt-24 text-center"><PartyPopper className="mx-auto h-20 w-20 animate-bounce text-amber-300" /><p className="mt-6 text-2xl font-black">Jawaban masuk!</p><p className="mt-2 text-white/80">Hasil muncul di sini setelah waktu habis.</p></div>
                ) : (
                    <Answer key={active.id} eventId={eventId} active={active} />
                )}
            </div>
        </div>
    );
}
