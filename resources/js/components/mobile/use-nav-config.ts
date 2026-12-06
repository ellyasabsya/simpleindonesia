import { usePage } from '@inertiajs/react';
import { HomeIcon } from './home-icon';
import { CalendarIcon, PersonIcon, TicketIcon, VoteIcon, WalletIcon } from './nav-icons';
import type { NavConfig, NavItem, NavVariant } from './nav-types';

// ============================================================
// DAFTAR MENU BOTTOM NAV. Ubah di sini saja: berlaku untuk iOS
// dan Android sekaligus. Tombol bulat di tengah = `home`.
// Satu menu untuk semua orang: Event, Tiket, Home, Voting, Profil.
// ============================================================

const PANEL_HOME: NavItem = {
    label: 'Ringkasan',
    href: '/panel',
    icon: HomeIcon,
    exact: true,
};
const PANEL_LEFT: NavItem[] = [
    {
        label: 'Event',
        href: '/panel/event',
        icon: CalendarIcon,
        need: ['events', 'checkin'],
    },
    {
        label: 'Pendapatan',
        href: '/panel/pendapatan',
        icon: WalletIcon,
        need: ['finance', 'withdraw'],
    },
];

export function useNavConfig(variant: NavVariant, _hasPanel?: boolean): NavConfig {
    const page = usePage<{
        panelPerms?: string[] | null;
        panelOwner?: boolean;
        auth?: { user?: unknown } | null;
    }>();
    const shared = page.props;

    if (variant !== 'panel') {
        const loggedIn = Boolean(shared.auth?.user);

        return {
            home: { label: 'Home', href: loggedIn ? '/dashboard' : '/', icon: HomeIcon, exact: true },
            left: [
                { label: 'Event', href: '/events', icon: CalendarIcon },
                { label: 'Tiket', href: '/tickets', icon: TicketIcon },
            ],
            right: [
                { label: 'Voting', href: '/voting', icon: VoteIcon },
                { label: 'Profil', href: loggedIn ? '/profil' : '/login', icon: PersonIcon },
            ],
        };
    }

    // Panel: menu disaring sesuai izin; tombol "Menu" ditambahkan oleh tampilan.
    const perms = shared.panelPerms ?? null;
    const owner = Boolean(shared.panelOwner);

    const items = PANEL_LEFT.filter(
        (i) => owner || perms === null || !i.need || i.need.some((p) => perms.includes(p)),
    );
    const half = Math.ceil(items.length / 2);

    return {
        home: PANEL_HOME,
        left: items.slice(0, half),
        right: items.slice(half),
    };
}
