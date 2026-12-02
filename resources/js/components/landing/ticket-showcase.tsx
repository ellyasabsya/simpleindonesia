import { useEffect, useState } from 'react';
import TicketCardVertical, { type TicketCardProps } from './ticket-card-vertical';

type Row = Omit<TicketCardProps, 'startsAt' | 'endsAt' | 'ticketName' | 'validUntil'> & {
    id: number; starts_at: string; ends_at: string; ticket_name: string; valid_until: string; poster: string | null;
};

export default function TicketShowcase() {
    const [rows, setRows] = useState<Row[] | null>(null);

    useEffect(() => {
        fetch('/tiket-data', { headers: { Accept: 'application/json' } })
            .then((r) => r.json())
            .then(setRows)
            .catch(() => setRows([]));
    }, []);

    if (rows === null) return <p className="py-10 text-center text-sm text-neutral-400">Memuat tiket...</p>;
    if (rows.length === 0)
        return (
            <div className="rounded-3xl border border-slate-200 bg-white/70 px-6 py-10 text-center backdrop-blur dark:border-white/10 dark:bg-white/5">
                <p className="text-lg font-extrabold text-slate-900 dark:text-white">Belum ada tiket yang dijual</p>
                <p className="mx-auto mt-1 max-w-md text-sm text-slate-600 dark:text-slate-300">Tiket event akan muncul di sini begitu penyelenggara membukanya.</p>
            </div>
        );

    return (
        <div className="grid w-full grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-5">
            {rows.map((r) => (
                <TicketCardVertical
                    key={r.id}
                    href={r.href}
                    title={r.title}
                    poster={r.poster}
                    startsAt={r.starts_at}
                    endsAt={r.ends_at}
                    location={r.location}
                    ticketName={r.ticket_name}
                    price={r.price} feeApplies={(r as { fee_applies?: boolean }).fee_applies}
                    validUntil={r.valid_until}
                    available={r.available}
                    category={r.category}
                />
            ))}
        </div>
    );
}
