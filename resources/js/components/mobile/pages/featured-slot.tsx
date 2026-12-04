import { useEffect, useRef, useState, type ReactNode } from 'react';

type Promo = { id: number; title: string; image: string; href: string };

/** Slot iklan: carousel promo dari admin. Tanpa promo aktif, tampil kartu emas polos. Selalu item pertama kolom kanan. */
function Gold() {
    return (
        <div
            aria-hidden
            data-ad-slot="featured"
            className="relative aspect-[4/5] w-full overflow-hidden rounded-3xl bg-[linear-gradient(135deg,#fff7c2_0%,#ffd84d_22%,#e6a800_48%,#ffe680_70%,#c98f00_100%)] shadow-[0_8px_24px_rgba(230,168,0,0.45),inset_0_1px_2px_rgba(255,255,255,0.8)] ring-1 ring-amber-200/80"
        >
            <style>{`@keyframes gold-sheen{0%{transform:translateX(-130%) skewX(-20deg)}60%,100%{transform:translateX(330%) skewX(-20deg)}}`}</style>
            <div
                className="absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/70 to-transparent motion-reduce:hidden"
                style={{ animation: 'gold-sheen 3.2s ease-in-out 3' }}
            />
        </div>
    );
}

export default function FeaturedSlot({ page, fallback, className = '', flat = false }: { page?: 'event' | 'tiket' | 'voting'; fallback?: ReactNode; className?: string; flat?: boolean }) {
    const [promos, setPromos] = useState<Promo[]>([]);
    const [loaded, setLoaded] = useState(false);
    const [idx, setIdx] = useState(0);
    const box = useRef<HTMLDivElement>(null);
    const hold = useRef(0);

    useEffect(() => {
        if (!page) return;
        let off = false;
        fetch(`/promo-data?page=${page}`, { headers: { Accept: 'application/json' } })
            .then((r) => (r.ok ? r.json() : []))
            .then((d) => {
                if (!off && Array.isArray(d)) setPromos(d);
            })
            .catch(() => {})
            .finally(() => {
                if (!off) setLoaded(true);
            });
        return () => {
            off = true;
        };
    }, [page]);

    useEffect(() => {
        if (promos.length < 2) return;
        const t = setInterval(() => {
            if (Date.now() < hold.current) return;
            const el = box.current;
            if (!el || el.clientWidth === 0) return;
            const next = (Math.round(el.scrollLeft / el.clientWidth) + 1) % promos.length;
            el.scrollTo({ left: next * el.clientWidth, behavior: 'smooth' });
        }, 5000);
        return () => clearInterval(t);
    }, [promos.length]);

    if (promos.length === 0) {
        if (fallback !== undefined) return loaded ? <>{fallback}</> : null;
        return <Gold />;
    }

    return (
        <div
            data-ad-slot="featured"
            role="region"
            aria-roledescription="carousel"
            aria-label="Promo"
            className={'relative aspect-[4/5] w-full overflow-hidden ' + (flat ? '' : 'rounded-3xl shadow-[0_8px_24px_rgba(230,168,0,0.35)] ring-1 ring-amber-200/80 ') + className}
        >
            <div
                ref={box}
                onScroll={(e) => {
                    const el = e.currentTarget;
                    if (el.clientWidth > 0) setIdx(Math.round(el.scrollLeft / el.clientWidth));
                }}
                onTouchStart={() => {
                    hold.current = Date.now() + 8000;
                }}
                className="flex h-full w-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
                {promos.map((p) => (
                    <a key={p.id} href={p.href} aria-label={p.title} className="block h-full w-full shrink-0 snap-center">
                        <img src={p.image} alt={p.title} loading="lazy" draggable={false} className="h-full w-full object-cover" />
                    </a>
                ))}
            </div>
            {promos.length > 1 && (
                <div className="pointer-events-none absolute right-0 bottom-2 left-0 flex justify-center gap-1.5">
                    {promos.map((p, i) => (
                        <span key={p.id} className={`h-1.5 rounded-full bg-white shadow transition-all ${i === idx ? 'w-4 opacity-100' : 'w-1.5 opacity-60'}`} />
                    ))}
                </div>
            )}
        </div>
    );
}
