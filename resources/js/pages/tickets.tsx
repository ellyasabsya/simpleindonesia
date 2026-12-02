import { Head, router, usePage } from '@inertiajs/react';
import { Search, Ticket } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import Footer from '@/components/landing/footer';
import TicketBuyModal from '@/components/landing/ticket-buy-modal';
import TicketSeriesModal from '@/components/landing/ticket-series-modal';
import TicketCardVertical, { type TicketCardProps } from '@/components/landing/ticket-card-vertical';
import PageBackground from '@/components/page-background';
import SiteNavbar from '@/components/site-navbar';
import TiketBar from '@/components/mobile/pages/tiket-bar';
import TiketMobile from '@/components/mobile/pages/tiket-mobile';
import PublicScreen from '@/components/mobile/public/public-screen';
import { usePhone } from '@/components/mobile/use-phone';

type Row = Omit<TicketCardProps, 'startsAt' | 'endsAt' | 'ticketName' | 'validUntil'> & {
    id: number; series?: boolean; starts_at: string; ends_at: string; ticket_name: string; valid_until: string; poster: string | null;
};

const glass =
    'border border-white/70 bg-white/80 shadow-sm backdrop-blur dark:border-white/10 dark:bg-slate-900/60';

export default function Tickets() {
    const [rows, setRows] = useState<Row[] | null>(null);
    const [q, setQ] = useState('');
    const [cat, setCat] = useState('');
    const [buying, setBuying] = useState<number | null>(() => {
        const v = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('beli') : null;
        return v && /^\d+$/.test(v) ? Number(v) : null;
    });
    const loggedIn = Boolean((usePage().props as { auth?: { user?: unknown } }).auth?.user);
    const openBuy = (id: number) => {
        if (!loggedIn) {
            // Belum masuk: muat halaman beli lewat server, yang mengarahkan ke login lalu kembali ke sini.
            router.visit(`/tickets?beli=${id}`);
            return;
        }
        setBuying(id);
        window.history.replaceState(null, '', `/tickets?beli=${id}`);
    };
    const closeBuy = () => { setBuying(null); window.history.replaceState(null, '', '/tickets'); };

    useEffect(() => {
        fetch('/tiket-data', { headers: { Accept: 'application/json' } })
            .then((r) => r.json())
            .then(setRows)
            .catch(() => setRows([]));
    }, []);

    const total = rows?.length ?? 0;

    const cats = useMemo(() => {
        const m = new Map<string, number>();
        (rows ?? []).forEach((r) => r.category && m.set(r.category, (m.get(r.category) ?? 0) + 1));
        return [...m.entries()];
    }, [rows]);

    const list = (rows ?? []).filter(
        (r) => (!cat || r.category === cat) && `${r.title} ${r.location}`.toLowerCase().includes(q.trim().toLowerCase()),
    );

    const phone = usePhone();
    const modal =
        buying !== null && rows !== null && (rows.find((r) => r.id === buying)?.series
            ? <TicketSeriesModal eventId={buying} onClose={closeBuy} />
            : <TicketBuyModal eventId={buying} onClose={closeBuy} />);

    if (phone) {
        return (
            <>
                <Head title="Semua Tiket - SIMPLE" />
                <PublicScreen title="Semua Tiket" bar={<TiketBar q={q} setQ={setQ} cats={cats} cat={cat} setCat={setCat} />}>
                    <TiketMobile rows={rows} list={list} total={total} onBuy={openBuy} />
                </PublicScreen>
                {modal}
            </>
        );
    }

    const pill = (active: boolean) =>
        `inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-5 py-2.5 text-sm font-bold transition ${
            active
                ? 'bg-gradient-to-r from-indigo-800 to-violet-600 text-white shadow-md shadow-indigo-900/25'
                : 'bg-white text-slate-600 hover:bg-indigo-50 hover:text-indigo-800 dark:bg-white/10 dark:text-slate-200 dark:hover:bg-white/15'
        }`;
    const count = (active: boolean) =>
        `rounded-full px-2 py-0.5 text-xs ${active ? 'bg-white/25 text-white' : 'bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-300'}`;

    return (
        <>
            <Head title="Semua Tiket - SIMPLE" />
            <div className="relative min-h-screen text-slate-900 transition-colors dark:text-white">
                <PageBackground />
                <SiteNavbar />

                <div className="relative z-10">
                    <main className="mx-auto max-w-7xl px-6 pb-24 pt-32">
                        <section className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
                            <div>
                                <div className="h-1.5 w-24 rounded-full bg-gradient-to-r from-indigo-600 via-violet-500 to-pink-500" />
                                <h1 className="title-gradient mt-5 text-3xl font-extrabold uppercase tracking-tight md:text-4xl">
                                    Semua Tiket
                                </h1>
                                <p className="mt-4 max-w-2xl text-lg text-slate-600 md:text-xl dark:text-slate-300">
                                    Beli tiket event yang sudah dibuka penjualannya.
                                </p>
                            </div>
                            <span className={`inline-flex w-fit items-center gap-2.5 rounded-full px-5 py-3 text-sm font-bold text-slate-700 dark:text-slate-100 ${glass}`}>
                                <Ticket className="h-5 w-5 text-orange-500" />
                                {total} event
                            </span>
                        </section>

                        <section className={`mt-10 flex flex-col gap-3 rounded-2xl p-3 lg:flex-row lg:items-center lg:gap-4 ${glass}`}>
                            <div className="relative w-full lg:max-w-sm">
                                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="search"
                                    value={q}
                                    onChange={(e) => setQ(e.target.value)}
                                    placeholder="Cari event atau lokasi..."
                                    className="h-12 w-full rounded-xl border border-slate-200 bg-white/90 pl-11 pr-4 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15 dark:border-white/10 dark:bg-slate-900/70 dark:text-white"
                                />
                            </div>
                            <div className="hidden h-6 w-px bg-slate-200 lg:block dark:bg-white/10" />
                            <div className="flex gap-2 overflow-x-auto pb-1 lg:flex-1 lg:pb-0 [scrollbar-width:none]">
                                <button onClick={() => setCat('')} className={pill(!cat)}>
                                    Semua <span className={count(!cat)}>{total}</span>
                                </button>
                                {cats.map(([c, n]) => (
                                    <button key={c} onClick={() => setCat(c)} className={pill(cat === c)}>
                                        {c} <span className={count(cat === c)}>{n}</span>
                                    </button>
                                ))}
                            </div>
                        </section>

                        {rows === null ? (
                            <p className="mt-10 py-16 text-center text-sm text-slate-400">Memuat tiket...</p>
                        ) : list.length === 0 ? (
                            <p className="mt-10 rounded-2xl border border-dashed border-slate-300 py-16 text-center text-sm text-slate-500 dark:border-white/15 dark:text-slate-400">
                                {total === 0 ? 'Belum ada event dengan tiket yang dibuka.' : 'Tidak ada tiket yang cocok.'}
                            </p>
                        ) : (
                            <>
                                <p className="mt-10 text-sm font-semibold text-slate-500 dark:text-slate-400">
                                    Menampilkan {list.length} dari {total} event
                                </p>
                                <div className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-6">
                                    {list.map((r) => (
                                        <TicketCardVertical
                                            key={r.id}
                                            href={r.href}
                                            onBuy={() => openBuy(r.id)}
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
                            </>
                        )}
                    </main>
                    <Footer />
                    {buying !== null && rows !== null && (rows.find((r) => r.id === buying)?.series
                        ? <TicketSeriesModal eventId={buying} onClose={closeBuy} />
                        : <TicketBuyModal eventId={buying} onClose={closeBuy} />)}
                </div>
            </div>
        </>
    );
}

// patch-248
