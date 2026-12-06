import { Link, router, usePage } from '@inertiajs/react';
import { Award, Bell, Building2, CalendarCheck, CalendarDays, LayoutDashboard, MapPin, Sparkles, Ticket, TrendingUp, User, UserPlus, Vote } from 'lucide-react';
import Avatar, { assetUrl } from '@/components/user/avatar';
import UserLayout from '@/components/user/user-layout';
import { Pager } from '@/lib/pager';

type EventCard = { id: number; title: string; poster?: string | null; organizer?: string | null; location?: string | null; starts_at?: string | null; ends_at?: string | null; category?: string | null; status: { key: string; label: string }; href: string };
type Item =
    | { type: 'event'; key: string; at: string; excerpt: string; event: EventCard }
    | { type: 'teman'; key: string; at: string; who: { name: string; username?: string | null; avatar?: string | null }; event: { title: string; href: string } };
type Props = {
    me: { name: string; username?: string | null; avatar?: string | null; pct: number; friends: number };
    paging: { page: number; pages: number; total: number; size: number };
    feed: Item[];
    upcoming: { id: number; title: string; starts_at: string; location?: string | null; href: string }[];
    votings: { id: number; title: string; status: string; href: string }[];
    popular: { id: number; title: string; organizer?: string | null; href: string }[];
    organizers: { id: number; name: string; logo?: string | null; events: number }[];
    people: { id: number; name: string; username?: string | null; avatar?: string | null; city?: string | null }[];
};

const card = 'rounded-3xl border border-slate-200/70 bg-white/80 shadow-sm backdrop-blur dark:border-white/10 dark:bg-slate-900/60';
const NAV = [
    { label: 'Beranda', href: '/dashboard', icon: LayoutDashboard },
    { label: 'Event', href: '/events', icon: CalendarDays },
    { label: 'Event saya', href: '/event-saya', icon: CalendarCheck },
    { label: 'Tiket saya', href: '/tiket', icon: Ticket },
    { label: 'Voting', href: '/voting', icon: Vote },
    { label: 'Sertifikat', href: '/sertifikat-saya', icon: Award },
    { label: 'Profil', href: '/profil', icon: User },
];

const ago = (iso: string) => {
    const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
    if (s < 3600) return `${Math.max(1, Math.floor(s / 60))} menit lalu`;
    if (s < 86400) return `${Math.floor(s / 3600)} jam lalu`;
    if (s < 86400 * 30) return `${Math.floor(s / 86400)} hari lalu`;
    return new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
};
const shortDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const tone = (k: string) => (k === 'berlangsung' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300' : k === 'segera' ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-500/20 dark:text-indigo-300' : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300');

function EventPost({ it }: { it: Extract<Item, { type: 'event' }> }) {
    const e = it.event;
    const poster = assetUrl(e.poster);
    return (
        <article className={`${card} p-5`}>
            <div className="flex items-center gap-3">
                <Avatar name={e.organizer ?? 'SIMPLE'} src={null} className="h-11 w-11 rounded-full text-base" />
                <div className="min-w-0 flex-1">
                    <p className="truncate font-extrabold">{e.organizer ?? 'Penyelenggara'}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{ago(it.at)} · event baru</p>
                </div>
                <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${tone(e.status.key)}`}>{e.status.label}</span>
            </div>
            <Link href={e.href} className="mt-3 block">
                <h3 className="text-lg font-extrabold leading-snug">{e.title}</h3>
                {it.excerpt && <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{it.excerpt}</p>}
                {poster && <img src={poster} alt={e.title} loading="lazy" className="mt-3 max-h-96 w-full rounded-2xl object-cover" />}
            </Link>
            <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                {e.category && <span className="rounded-full bg-indigo-50 px-3 py-1 text-indigo-700 dark:bg-white/10 dark:text-indigo-200">{e.category}</span>}
                {e.starts_at && <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 dark:bg-white/10"><CalendarDays className="h-3.5 w-3.5" /> {shortDate(e.starts_at)}</span>}
                {e.location && <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 dark:bg-white/10"><MapPin className="h-3.5 w-3.5" /> {e.location}</span>}
            </div>
        </article>
    );
}

function FriendPost({ it }: { it: Extract<Item, { type: 'teman' }> }) {
    return (
        <article className={`${card} flex items-center gap-3 p-4`}>
            <Avatar name={it.who.name} src={it.who.avatar} className="h-11 w-11 rounded-full text-base" />
            <p className="min-w-0 flex-1 text-sm">
                {it.who.username ? <Link href={`/u/${it.who.username}`} className="font-extrabold hover:underline">{it.who.name}</Link> : <b>{it.who.name}</b>} mendaftar di{' '}
                <Link href={it.event.href} className="font-extrabold text-indigo-700 hover:underline dark:text-indigo-300">{it.event.title}</Link>
                <span className="block text-xs text-slate-500 dark:text-slate-400">{ago(it.at)}</span>
            </p>
        </article>
    );
}

function Box({ title, icon: Icon, children }: { title: string; icon: typeof Bell; children: React.ReactNode }) {
    return (
        <section className={`${card} p-5`}>
            <h2 className="mb-3 flex items-center gap-2 text-base font-extrabold"><Icon className="h-4 w-4 text-indigo-600 dark:text-indigo-300" /> {title}</h2>
            <div className="space-y-3">{children}</div>
        </section>
    );
}

export default function Feed({ me, paging = { page: 1, pages: 1, total: 0, size: 8 }, feed = [], upcoming = [], votings = [], popular = [], organizers = [], people = [] }: Props) {
    const pg = usePage().props as { userHasPanel?: boolean; unread?: number };
    const panel = Boolean(pg.userHasPanel);
    return (
        <UserLayout title="Beranda" hasPanel={panel}>
            <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)_300px]">
                <aside className="hidden lg:block">
                    <nav className={`${card} sticky top-28 space-y-1 p-3`}>
                        {NAV.map((n) => {
                            const Icon = n.icon;
                            const on = n.href === '/dashboard';
                            return (
                                <Link key={n.href} href={n.href} className={`flex items-center gap-3 rounded-2xl px-4 py-2.5 text-[15px] font-bold transition ${on ? 'bg-indigo-50 text-indigo-700 dark:bg-white/10 dark:text-white' : 'hover:bg-slate-100 dark:hover:bg-white/5'}`}>
                                    <Icon className="h-5 w-5" /> {n.label}
                                </Link>
                            );
                        })}
                        <Link href={panel ? '/panel' : '/lembaga/daftar'} className="flex items-center gap-3 rounded-2xl px-4 py-2.5 text-[15px] font-bold transition hover:bg-slate-100 dark:hover:bg-white/5">
                            <Building2 className="h-5 w-5" /> {panel ? 'Panel Lembaga' : 'Daftarkan Lembaga'}
                        </Link>
                        <Link href={panel ? '/panel/ajukan' : '/lembaga/daftar'} className="mt-2 flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-800 via-blue-600 to-violet-600 px-4 py-3 text-sm font-extrabold text-white shadow-md hover:brightness-110">
                            <Sparkles className="h-4 w-4" /> Buat event
                        </Link>
                    </nav>
                </aside>

                <main className="min-w-0 space-y-4">
                    <div className="flex gap-2 overflow-x-auto pb-1 lg:hidden">
                        {NAV.map((n) => (
                            <Link key={n.href} href={n.href} className="shrink-0 rounded-full border border-slate-200 bg-white/80 px-4 py-2 text-sm font-bold dark:border-white/10 dark:bg-white/5">{n.label}</Link>
                        ))}
                    </div>

                    <div className={`${card} flex items-center gap-3 p-4`}>
                        <Avatar name={me.name} src={me.avatar} className="h-11 w-11 rounded-full text-base" />
                        <Link href={panel ? '/panel/ajukan' : '/lembaga/daftar'} className="flex-1 rounded-full bg-slate-100 px-4 py-2.5 text-sm text-slate-500 hover:bg-slate-200 dark:bg-white/10 dark:text-slate-400">Punya acara? Ajukan event Anda</Link>
                    </div>

                    {me.pct < 100 && (
                        <div className={`${card} flex flex-wrap items-center gap-3 p-4`}>
                            <div className="min-w-0 flex-1">
                                <p className="font-extrabold">Lengkapi profil Anda · {me.pct}%</p>
                                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10"><span className="block h-full rounded-full bg-indigo-600" style={{ width: `${Math.max(me.pct, 4)}%` }} /></div>
                            </div>
                            <Link href="/profil/edit" className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-700">Lengkapi</Link>
                        </div>
                    )}

                    {upcoming.length > 0 && (
                        <div className={`${card} p-4`}>
                            <p className="mb-2 flex items-center gap-2 text-sm font-extrabold"><Ticket className="h-4 w-4 text-amber-500" /> Tiket Anda akan datang</p>
                            <div className="space-y-2">
                                {upcoming.map((u) => (
                                    <Link key={u.id} href={u.href} className="flex items-center justify-between gap-3 rounded-2xl bg-amber-50 px-4 py-3 text-sm dark:bg-amber-500/10">
                                        <span className="min-w-0"><b className="block truncate">{u.title}</b><span className="text-xs text-slate-500 dark:text-slate-400">{[shortDate(u.starts_at), u.location].filter(Boolean).join(' · ')}</span></span>
                                        <span className="shrink-0 text-xs font-bold text-amber-700 dark:text-amber-300">Lihat tiket</span>
                                    </Link>
                                ))}
                            </div>
                        </div>
                    )}

                    {feed.length === 0 ? (
                        <div className={`${card} flex flex-col items-center gap-3 p-10 text-center`}>
                            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 dark:bg-white/10"><CalendarDays className="h-6 w-6 text-indigo-500" /></span>
                            <p className="text-lg font-extrabold">Belum ada kabar</p>
                            <p className="max-w-sm text-sm text-slate-500 dark:text-slate-400">Event baru dan aktivitas teman akan muncul di sini. Mulai dengan menjelajahi event.</p>
                            <Link href="/events" className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-700">Jelajahi event</Link>
                        </div>
                    ) : (
                        feed.map((it) => (it.type === 'event' ? <EventPost key={it.key} it={it} /> : <FriendPost key={it.key} it={it} />))
                    )}
                    <Pager page={paging.page} pages={paging.pages} total={paging.total} size={paging.size} setPage={(n) => router.get('/dashboard', { page: n }, { preserveState: true, only: ['feed', 'paging'] })} />
                </main>

                <aside className="hidden space-y-4 lg:block">
                    <div className="sticky top-28 space-y-4">
                        {votings.length > 0 && (
                            <Box title="Voting dibuka" icon={Vote}>
                                {votings.map((v) => (
                                    <Link key={v.id} href={v.href} className="block text-sm"><b className="line-clamp-2">{v.title}</b><span className="text-xs text-slate-500 dark:text-slate-400">{v.status}</span></Link>
                                ))}
                            </Box>
                        )}
                        {popular.length > 0 && (
                            <Box title="Sedang ramai" icon={TrendingUp}>
                                {popular.map((p) => (
                                    <Link key={p.id} href={p.href} className="block text-sm"><b className="line-clamp-2">{p.title}</b>{p.organizer && <span className="text-xs text-slate-500 dark:text-slate-400">{p.organizer}</span>}</Link>
                                ))}
                            </Box>
                        )}
                        {organizers.length > 0 && (
                            <Box title="Penyelenggara aktif" icon={Building2}>
                                {organizers.map((o) => (
                                    <div key={o.id} className="flex items-center gap-3 text-sm">
                                        <Avatar name={o.name} src={o.logo} className="h-9 w-9 rounded-full text-sm" />
                                        <span className="min-w-0 flex-1"><b className="block truncate">{o.name}</b><span className="text-xs text-slate-500 dark:text-slate-400">{o.events} event tayang</span></span>
                                    </div>
                                ))}
                            </Box>
                        )}
                        {people.length > 0 && (
                            <Box title="Mungkin Anda kenal" icon={UserPlus}>
                                {people.map((p) => (
                                    <div key={p.id} className="flex items-center gap-3 text-sm">
                                        <Avatar name={p.name} src={p.avatar} className="h-9 w-9 rounded-full text-sm" />
                                        <span className="min-w-0 flex-1"><b className="block truncate">{p.name}</b><span className="block truncate text-xs text-slate-500 dark:text-slate-400">{p.city ?? 'Satu event dengan Anda'}</span></span>
                                        <button onClick={() => router.post('/teman', { code: p.username ?? String(p.id) }, { preserveScroll: true })} className="shrink-0 rounded-full border border-slate-300 px-3 py-1 text-xs font-bold hover:bg-slate-100 dark:border-white/20 dark:hover:bg-white/10">Tambah</button>
                                    </div>
                                ))}
                            </Box>
                        )}
                    </div>
                </aside>
            </div>
        </UserLayout>
    );
}
