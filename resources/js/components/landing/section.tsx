import type { ReactNode } from 'react';

type Props = {
    id: string;
    title: string;
    description: string;
    href?: string;
    linkLabel?: string;
    children?: ReactNode;
    compact?: boolean;
};

export default function Section({ id, title, description, href, linkLabel, children, compact }: Props) {
    return (
        <section id={id} className={`relative flex scroll-mt-20 flex-col justify-start pt-24 ${compact ? 'pb-0' : 'pb-12 min-h-[calc(100svh-5rem)]'}`}>
            <div className="mx-auto w-full max-w-7xl px-6">
                <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <span className="mb-3 block h-1.5 w-14 rounded-full bg-gradient-to-r from-blue-600 via-violet-500 to-pink-500" />
                        <h2 className="title-gradient text-3xl font-extrabold uppercase tracking-tight md:text-4xl">
                            {title}
                        </h2>
                        <p className="mt-3 max-w-2xl text-base md:text-lg text-slate-600 dark:text-slate-300">{description}</p>
                    </div>
                    {href && (
                        <a
                            href={href}
                            className="font-bold text-indigo-700 transition hover:text-pink-500 dark:text-indigo-300 dark:hover:text-pink-300"
                        >
                            {linkLabel} →
                        </a>
                    )}
                </div>

                <div className="mt-8">{children}</div>
            </div>
        </section>
    );
}

export function Placeholder({ label }: { label: string }) {
    return (
        <div className="flex min-h-64 items-center justify-center rounded-3xl border-2 border-dashed border-slate-300 bg-white/60 p-8 text-center text-slate-500 backdrop-blur dark:border-white/15 dark:bg-white/5 dark:text-slate-400">
            {label}
        </div>
    );
}
