import NotificationBell from '@/components/user/notification-bell';
import { Link, router, usePage } from '@inertiajs/react';
import { Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/lib/auth';

const navLinks = [
    { label: 'Hero', id: 'hero' },
    { label: 'Event', id: 'event' },
    { label: 'Tiket', id: 'tiket' },
    { label: 'Voting', id: 'voting' },
    { label: 'Paket', id: 'paket' },
    { label: 'Berita', id: 'berita' },
];

const pageLinks: Record<string, string> = { event: '/events', tiket: '/tickets', voting: '/voting', paket: '/paket', berita: '/berita' };
const hrefFor = (id: string) => (id === 'hero' ? '/' : (pageLinks[id] ?? `/#${id}`));

// Navbar sama persis dengan beranda; menu mengarah ke halaman daftar atau section di beranda
export default function SiteNavbar({ active, hideMenu = false }: { active?: string; hideMenu?: boolean }) {
    const path = usePage().url.split('?')[0].split('#')[0];
    const byPath = Object.entries(pageLinks).find(([, href]) => path === href || path.startsWith(href + '/'))?.[0];
    const current = byPath ?? active;
    const [scrolled, setScrolled] = useState(false);
    const { dark, toggle } = useTheme();
    const { user, dashboardUrl } = useAuth();

    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 16);
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    return (
        <header
            className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
                scrolled
                    ? 'border-b border-slate-200/70 bg-white/90 shadow-sm backdrop-blur-lg dark:border-white/10 dark:bg-indigo-950/60'
                    : 'border-b border-transparent bg-transparent'
            }`}
        >
            <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-6">
                <Link href="/" className="flex items-center gap-3">
                    <img src="/logo-s-sm.png" alt="SIMPLE" className="h-10 w-10 shrink-0 object-contain" />
                    <span className="text-xl font-extrabold tracking-[0.2em] text-indigo-900 dark:text-white">SIMPLE</span>
                </Link>

                <nav className={`${hideMenu ? 'hidden' : 'hidden md:flex'} rounded-full bg-white/60 p-1.5 shadow-sm backdrop-blur dark:bg-white/10`}>
                    {navLinks.map((link) => (
                        <a
                            key={link.id}
                            href={hrefFor(link.id)}
                            onClick={(e) => {
                                e.preventDefault();
                                router.visit(hrefFor(link.id));
                            }}
                            className={`rounded-full px-5 py-2 text-sm font-semibold transition ${
                                link.id === current
                                    ? 'bg-white text-indigo-900 shadow dark:bg-indigo-500/30 dark:text-white'
                                    : 'text-slate-600 hover:text-indigo-900 dark:text-slate-300 dark:hover:text-white'
                            }`}
                        >
                            {link.label}
                        </a>
                    ))}
                </nav>

                <div className="flex items-center gap-3">
                    <NotificationBell />
                    <button
                        onClick={toggle}
                        aria-label="Ganti tema"
                        className="flex h-11 w-11 items-center justify-center rounded-full bg-white/70 text-slate-700 shadow-sm transition hover:bg-white dark:bg-white/10 dark:text-slate-200 dark:hover:bg-white/20"
                    >
                        {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
                    </button>
                    <Link
                        href={user ? dashboardUrl : '/login'}
                        className="rounded-full bg-indigo-900 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-900/20 transition hover:bg-indigo-800 dark:bg-indigo-500 dark:hover:bg-indigo-400"
                    >
                        {user ? 'Dashboard' : 'Masuk'}
                    </Link>
                </div>
            </div>
        </header>
    );
}
