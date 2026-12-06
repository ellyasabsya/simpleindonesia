import { Link } from '@inertiajs/react';
import type { ReactNode } from 'react';
import { PRESS } from './kit/soft';

type Props = { onClick?: () => void; href?: string; circle?: boolean; label: string; children: ReactNode };

/** Tombol ikon di app bar: satu gaya untuk iOS dan Android. */
export default function AppBarButton({ onClick, href, circle, label, children }: Props) {
    if (href) {
        return (
            <Link
                href={href}
                aria-label={label}
                className={(circle ? 'bg-white shadow-sm ring-1 ring-indigo-100 dark:bg-white/10 dark:ring-white/10 ' : '') + 'flex size-10 items-center justify-center rounded-full text-indigo-700 dark:text-indigo-300 [&_svg]:size-[22px] ' + PRESS}
            >
                {children}
            </Link>
        );
    }
    return (
        <button
            type="button"
            onClick={onClick}
            aria-label={label}
            className={'flex size-10 items-center justify-center rounded-full text-indigo-700 dark:text-indigo-300 [&_svg]:size-[22px] ' + PRESS}
        >
            {children}
        </button>
    );
}
