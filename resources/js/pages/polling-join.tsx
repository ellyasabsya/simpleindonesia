import { useCountdown } from '@/lib/use-countdown';
import { Head, useForm, usePoll } from '@inertiajs/react';
import { CheckCircle2 } from 'lucide-react';

type Active = { id: number; question: string; type: string; options: { id: number; label: string }[]; answered: boolean; remaining: number | null };

function Answer({ eventId, active }: { eventId: number; active: Active }) {
    const f = useForm<{ question_id: number; options: number[] }>({ question_id: active.id, options: [] });
    const left = useCountdown(active.remaining);
    const closed = left === 0;
    const multi = active.type === 'multiple';
    const pick = (id: number) =>
        f.setData('options', !multi ? [id] : f.data.options.includes(id) ? f.data.options.filter((x) => x !== id) : [...f.data.options, id]);

    return (
        <form onSubmit={(e) => { e.preventDefault(); f.post(`/polling/${eventId}`, { preserveScroll: true }); }} className="space-y-3">
            <h1 className="text-xl font-extrabold">{active.question}</h1>
            {left !== null && <p className="font-bold text-teal-600">{closed ? 'Polling sudah ditutup.' : `Sisa waktu ${left} detik`}</p>}
            {multi && <p className="text-sm text-slate-500">Boleh memilih lebih dari satu.</p>}
            {active.options.map((o) => (
                <button key={o.id} type="button" disabled={closed} aria-pressed={f.data.options.includes(o.id)} onClick={() => pick(o.id)}
                    className={`block min-h-14 w-full rounded-2xl border-2 px-4 py-3 text-left font-bold disabled:opacity-50 ${f.data.options.includes(o.id) ? 'border-teal-500 bg-teal-50 text-teal-800' : 'border-slate-200 bg-white'}`}>
                    {o.label}
                </button>
            ))}
            {Object.values(f.errors).map((m) => <p key={m} className="text-sm text-rose-600">{m}</p>)}
            <button type="submit" disabled={closed || f.processing || f.data.options.length === 0} className="h-14 w-full rounded-2xl bg-indigo-900 font-bold text-white disabled:opacity-40">
                Kirim Jawaban
            </button>
        </form>
    );
}

export default function PollingJoin({ eventId, eventTitle, active }: { eventId: number; eventTitle: string; active: Active | null }) {
    usePoll(3000, { only: ['active'] });

    return (
        <div className="min-h-screen bg-slate-50 p-5 text-slate-900">
            <Head title="Live Polling" />
            <div className="mx-auto max-w-md">
                <p className="mb-5 text-xs font-bold uppercase tracking-[0.2em] text-teal-600">SIMPLE · {eventTitle}</p>
                {!active ? (
                    <p className="rounded-2xl bg-white p-6 text-center text-slate-500 shadow-sm">Menunggu pertanyaan dari panitia…</p>
                ) : active.answered ? (
                    <div className="rounded-2xl bg-white p-6 text-center shadow-sm">
                        <CheckCircle2 className="mx-auto h-12 w-12 text-teal-500" />
                        <p className="mt-3 font-bold">Jawaban Anda sudah terkirim.</p>
                        <p className="mt-1 text-sm text-slate-500">Tunggu pertanyaan berikutnya.</p>
                    </div>
                ) : (
                    <Answer key={active.id} eventId={eventId} active={active} />
                )}
            </div>
        </div>
    );
}
