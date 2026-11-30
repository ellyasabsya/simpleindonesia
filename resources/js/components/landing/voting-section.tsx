import { usePage } from '@inertiajs/react';
import { Card, type EventCard } from './event-section';
import Section from './section';

export default function VotingSection() {
    const { votings = [] } = usePage<{ votings?: EventCard[] }>().props;

    return (
        <Section
            id="voting"
            title="E-Voting"
            description="Dukung peserta favoritmu lewat voting online yang transparan dan real-time."
            href="/voting"
            linkLabel="Lihat Semua Voting"
            compact
        >
            {votings.length === 0 ? (
                <div className="rounded-3xl border border-slate-200 bg-white/70 px-6 py-10 text-center backdrop-blur dark:border-white/10 dark:bg-white/5">
                    <p className="text-lg font-extrabold text-slate-900 dark:text-white">Voting segera tersedia</p>
                    <p className="mx-auto mt-1 max-w-md text-sm text-slate-600 dark:text-slate-300">Fitur voting siap dipakai untuk event Anda. Peserta bisa didukung secara online, transparan, dan real-time.</p>
                </div>
            ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {votings.slice(0, 4).map((v) => (
                        <Card key={v.id} event={v} />
                    ))}
                </div>
            )}
        </Section>
    );
}
