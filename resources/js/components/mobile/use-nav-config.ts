import { usePage } from '@inertiajs/react';
import { DashboardIcon, HomeIcon } from './home-icon';
import {
    BuildingIcon,
    CalendarIcon,
    PersonIcon,
    TicketIcon,
    VoteIcon,
    WalletIcon,
} from './nav-icons';
import type { NavConfig, NavItem, NavVariant } from './nav-types';

// ============================================================
// DAFTAR MENU BOTTOM NAV. Ubah di sini saja: berlaku untuk iOS
// dan Android sekaligus. Tombol bulat di tengah = `home`.
// ============================================================

const PUBLIC: NavConfig = {
    home: { label: 'Home', href: '/', icon: HomeIcon, exact: true },
    left: [
        { label: 'Event', href: '/events', icon: CalendarIcon },
        { label: 'Tiket', href: '/tickets', icon: TicketIcon },
    ],
    right: [
        { label: 'Voting', href: '/voting', icon: VoteIcon },
        { label: 'Saya', href: '/login', icon: PersonIcon },
    ],
};

const USER_HOME: NavItem = {
    label: 'Beranda',
    href: '/dashboard',
    icon: DashboardIcon,
};
const USER_LEFT: NavItem[] = [
    { label: 'Event', href: '/events', icon: CalendarIcon },
    { label: 'Tiket', href: '/tickets', icon: TicketIcon },
];
const USER_RIGHT: NavItem[] = [
    { label: 'Profil', href: '/profil', icon: PersonIcon },
];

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

const AREA_KEY = 'area-nav';

// Area aktif: halaman utama (publik) atau Beranda (pengguna). Diingat selama tab terbuka.
function currentArea(url: string): 'publik' | 'user' {
    const path = url.split('?')[0];
    let area: 'publik' | 'user' | null = null;

    if (path === '/dashboard') {
        area = 'user';
    } else if (/[?&]publik=1(&|$)/.test(url)) {
        area = 'publik';
    }

    if (typeof window === 'undefined') {
        return area ?? 'user';
    }

    try {
        if (area) {
            sessionStorage.setItem(AREA_KEY, area);
        } else {
            area = sessionStorage.getItem(AREA_KEY) === 'publik' ? 'publik' : 'user';
        }
    } catch {
        area = area ?? 'user';
    }

    return area;
}

export function useNavConfig(variant: NavVariant, hasPanel?: boolean): NavConfig {
    const page = usePage<{
        panelPerms?: string[] | null;
        panelOwner?: boolean;
        auth?: { user?: unknown } | null;
    }>();
    const shared = page.props;
    const publicView = /[?&]publik=1(&|$)/.test(page.url);
    const loggedIn = Boolean(shared.auth?.user);
    const kind: NavVariant =
        variant === 'panel' ? 'panel' : !loggedIn ? 'public' : currentArea(page.url) === 'publik' ? 'public' : 'user';

    if (kind === 'public') {
        const base: NavConfig = publicView || loggedIn ? { ...PUBLIC, home: { ...PUBLIC.home, href: '/?publik=1' } } : PUBLIC;
        // "Saya": tamu ke halaman masuk, yang sudah login ke halaman akun.
        if (!shared.auth?.user) {
            return base;
        }

        return {
            ...base,
            right: base.right.map((i) =>
                i.label === 'Saya' ? { ...i, href: '/profil' } : i,
            ),
        };
    }

    if (kind === 'user') {
        const last: NavItem = hasPanel
            ? { label: 'Lembaga', href: '/panel', icon: BuildingIcon }
            : { label: 'Lembaga', href: '/lembaga/daftar', icon: BuildingIcon };

        return {
            home: USER_HOME,
            left: USER_LEFT,
            right: [last, ...USER_RIGHT],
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
