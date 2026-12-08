import { usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';
import AppBar from '../app-bar';
import type { AppBarProps } from '../app-bar-types';
import MobileBottomNav from '../bottom-nav';
import Screen from '../screen';
import UserLayout from '@/components/user/user-layout';
import NotificationBell from '@/components/user/notification-bell';

type Props = Pick<AppBarProps, 'title' | 'back' | 'actions' | 'large'> & {
    /** Ganti app bar bawaan dengan bar khusus (mis. pencarian di halaman Semua Event). */
    bar?: ReactNode;
    children: ReactNode;
};

/** Kerangka HP untuk halaman publik: app bar + bottom nav yang sama dengan halaman peserta. */
export default function PublicScreen({ title, back, actions, large, bar, children }: Props) {
    const { auth } = usePage<{ auth?: { user?: unknown } }>().props;

    // Sudah login, tanpa bar khusus dan tanpa Kembali ke dalam: pakai bar yang sama dengan Home.
    if (auth?.user && !bar && (!back || back === '/')) {
        return <UserLayout title={title ?? 'Home'}>{children}</UserLayout>;
    }

    return (
        <>
            <Screen bottomNav bar={bar ?? <AppBar title={title} back={back} actions={auth?.user ? <>{actions}<NotificationBell /></> : actions} large={large} />}>
                {children}
            </Screen>
            <MobileBottomNav variant={auth?.user ? 'user' : 'public'} />
        </>
    );
}
