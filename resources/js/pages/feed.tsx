import { Link, router, useForm, usePage } from '@inertiajs/react';
import { Award, Bell, Building2, CalendarCheck, CalendarDays, Heart, ImagePlus, LayoutDashboard, MapPin, Sparkles, Ticket, Trash2, TrendingUp, User, UserPlus, Vote, X, Flag } from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useRef } from 'react';
import Avatar, { assetUrl } from '@/components/user/avatar';
import UserLayout from '@/components/user/user-layout';
import { Pager } from '@/lib/pager';

type Who = { name: string; username?: string | null; avatar?: string | null };
type EventCard = { id: number; title: string; poster?: string | null; organizer?: string | null; location?: string | null; starts_at?: string | null; ends_at?: string | null; category?: string | null; status: { key: string; label: string }; href: string };
type Item =
    | { type: 'event'; key: string; at: string; excerpt: string; event: EventCard }
    | { type: 'teman'; key: string; at: string; who: Who; event: { title: string; href: string } }
    | { type: 'aksi'; key: string; at: string; who: Who; verb: string; event: { title: string; href: string } }
    | { type: 'post'; key: string; at: string; id: number; body?: string | null; images: string[]; who: Who; likes: number; liked: boolean; mine: boolean; can_delete: boolean };
type Props = {
    me: { name: string; username?: string | null; avatar?: string | null; pct: number; friends: number; verified: boolean };
    paging: { page: number; pages: number; total: number; size: number };
    feed: Item[];
    upcoming: { id: number; title: string; starts_at: string; location?: string | null; href: string }[];
    votings: { id: number; title: string; status: string; href: string }[];
    popular: { id: number; title: string; organizer?: string | null; href: string }[];
    organizers: { id: number; name: string; logo?: string | null; events: number }[];
    people: { id: number; name: string; username?: string | null; avatar?: string | null; city?: string | null }[];
};

const card = 'rounded-3xl border border-slate-200/70 bg-white/85 shadow-sm backdrop-blur dark:border-white/10 dark:bg-slate-900/60';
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
    if (s < 60) return 'baru saja';
    if (s < 3600) return `${Math.floor(s / 60)} menit lalu`;
    if (s < 86400) return `${Math.floor(s / 3600)} jam lalu`;
    if (s < 86400 * 30) return `${Math.floor(s / 86400)} hari lalu`;
    return new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
};
const shortDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const tone = (k: string) => (k === 'berlangsung' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300' : k === 'segera' ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-500/20 dark:text-indigo-300' : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300');

function Name({ who }: { who: Who }) {
    return who.username ? <Link href={`/u/${who.username}`} className="font-extrabold hover:underline">{who.name}</Link> : <b className="font-extrabold">{who.name}</b>;
}

function Composer({ me }: { me: Props['me'] }) {
    const form = useForm<{ body: string; photos: File[] }>({ body: '', photos: [] });
    const fileRef = useRef<HTMLInputElement>(null);
    const previews = useMemo(() => form.data.photos.map((f) => URL.createObjectURL(f)), [form.data.photos]);
    useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);
    const first = me.name.split(' ')[0];
    const can = form.data.body.trim().length > 0 || form.data.photos.length > 0;
    const error = Object.values(form.errors)[0];

    if (!me.verified) {
        return (
            <div className={`${card} flex flex-wrap items-center gap-3 p-5`}>
                <Avatar name={me.name} src={me.avatar} className="h-12 w-12 rounded-full text-lg" />
                <p className="min-w-0 flex-1 text-sm text-slate-600 dark:text-slate-300">Verifikasi email Anda untuk mulai menulis kiriman. Anda tetap bisa membaca dan menyukai kiriman.</p>
                <Link href="/email/verify" className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-700">Verifikasi email</Link>
            </div>
        );
    }

    const pick = (files: FileList | null) => {
        if (!files) return;
        form.setData('photos', [...form.data.photos, ...Array.from(files)].slice(0, 4));
        if (fileRef.current) fileRef.current.value = '';
    };
    const submit = () => {
        if (!can || form.processing) return;
        form.post('/kiriman', { forceFormData: true, preserveScroll: true, onSuccess: () => form.reset() });
    };

    return (
        <div className={`${card} p-5`}>
            <div className="flex gap-3">
                <Avatar name={me.name} src={me.avatar} className="h-12 w-12 rounded-full text-lg" />
                <div className="min-w-0 flex-1">
                    <textarea
                        value={form.data.body}
                        onChange={(e) => form.setData('body', e.target.value)}
                        onInput={(e) => { const t = e.currentTarget; t.style.height = 'auto'; t.style.height = `${t.scrollHeight}px`; }}
                        rows={2}
                        maxLength={1000}
                        placeholder={`Apa yang baru, ${first}?`}
                        className="w-full resize-none bg-transparent pt-2 text-[17px] leading-relaxed outline-none placeholder:text-slate-400"
                    />
                    {previews.length > 0 && (
                        <div className={`mt-2 grid gap-2 ${previews.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}>
                            {previews.map((u, i) => (
                                <div key={u} className="relative overflow-hidden rounded-2xl">
                                    <img src={u} alt="" className="h-full max-h-64 w-full object-cover" />
                                    <button type="button" aria-label="Hapus foto" onClick={() => form.setData('photos', form.data.photos.filter((_, k) => k !== i))} className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"><X className="h-4 w-4" /></button>
                                </div>
                            ))}
                        </div>
                    )}
                    {error && <p className="mt-2 text-sm text-rose-500">{error}</p>}
                    <div className="mt-3 flex items-center justify-between border-t border-slate-200/70 pt-3 dark:border-white/10">
                        <div className="flex items-center gap-1">
                            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => pick(e.target.files)} />
                            <button type="button" disabled={form.data.photos.length >= 4} onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-bold text-indigo-700 transition hover:bg-indigo-50 disabled:opacity-40 dark:text-indigo-300 dark:hover:bg-white/10"><ImagePlus className="h-5 w-5" /> Foto {form.data.photos.length > 0 && `(${form.data.photos.length}/4)`}</button>
                        </div>
                        <div className="flex items-center gap-3">
                            <span className="text-xs text-slate-400">{form.data.body.length}/1000</span>
                            <button type="button" disabled={!can || form.processing} onClick={submit} className="rounded-full bg-gradient-to-r from-indigo-800 via-blue-600 to-violet-600 px-6 py-2 text-sm font-extrabold text-white shadow-md transition hover:brightness-110 disabled:opacity-40">{form.processing ? 'Mengirim…' : 'Kirim'}</button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

function PostCard({ it }: { it: Extract<Item, { type: 'post' }> }) {
    const imgs = it.images;
    const del = () => { if (confirm('Hapus kiriman ini?')) router.delete(`/kiriman/${it.id}`, { preserveScroll: true }); };
    const report = () => { if (confirm('Laporkan kiriman ini ke admin?')) router.post(`/kiriman/${it.id}/lapor`, {}, { preserveScroll: true }); };
    return (
        <article className={`${card} p-5`}>
            <div className="flex items-center gap-3">
                <Avatar name={it.who.name} src={it.who.avatar} className="h-11 w-11 rounded-full text-base" />
                <div className="min-w-0 flex-1">
                    <p className="truncate"><Name who={it.who} /></p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{ago(it.at)}</p>
                </div>
                {it.can_delete && <button onClick={del} aria-label="Hapus kiriman" className="rounded-full p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"><Trash2 className="h-4 w-4" /></button>}
                {!it.mine && <button onClick={report} aria-label="Laporkan kiriman" className="rounded-full p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"><Flag className="h-4 w-4" /></button>}
            </div>
            {it.body && <p className="mt-3 whitespace-pre-wrap break-words text-[16px] leading-relaxed">{it.body}</p>}
            {imgs.length > 0 && (
                <div className={`mt-3 grid gap-2 ${imgs.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}>
                    {imgs.map((u) => <img key={u} src={u} alt="" loading="lazy" className={`w-full rounded-2xl object-cover ${imgs.length === 1 ? 'max-h-[28rem]' : 'h-48'}`} />)}
                </div>
            )}
            <div className="mt-3 flex items-center gap-4 border-t border-slate-200/70 pt-3 dark:border-white/10">
                <button onClick={() => router.post(`/kiriman/${it.id}/suka`, {}, { preserveScroll: true, only: ['feed'] })} className={`inline-flex items-center gap-2 text-sm font-bold transition ${it.liked ? 'text-rose-600' : 'text-slate-500 hover:text-rose-500'}`}>
                    <Heart className={`h-5 w-5 ${it.liked ? 'fill-rose-600' : ''}`} /> {it.likes > 0 ? it.likes : 'Suka'}
                </button>
            </div>
        </article>
    );
}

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

function ActivityPost({ who, verb, event, at }: { who: Who; verb: string; event: { title: string; href: string }; at: string }) {
    return (
        <article className={`${card} flex items-center gap-3 p-4`}>
            <Avatar name={who.name} src={who.avatar} className="h-11 w-11 rounded-full text-base" />
            <p className="min-w-0 flex-1 text-sm">
                <Name who={who} /> {verb}{' '}
                <Link href={event.href} className="font-extrabold text-indigo-700 hover:underline dark:text-indigo-300">{event.title}</Link>
                <span className="block text-xs text-slate-500 dark:text-slate-400">{ago(at)}</span>
            </p>
        </article>
    );
}

function Box({ title, icon: Icon, children }: { title: string; icon: typeof Bell; children: ReactNode }) {
    return (
        <section className={`${card} p-5`}>
            <h2 className="mb-3 flex items-center gap-2 text-base font-extrabold"><Icon className="h-4 w-4 text-indigo-600 dark:text-indigo-300" /> {title}</h2>
            <div className="space-y-3">{children}</div>
        </section>
    );
}

export default function Feed({ me, paging = { page: 1, pages: 1, total: 0, size: 8 }, feed = [], upcoming = [], votings = [], popular = [], organizers = [], people = [] }: Props) {
    const pg = usePage().props as { userHasPanel?: boolean };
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

                    <Composer me={me} />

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
                            <p className="max-w-sm text-sm text-slate-500 dark:text-slate-400">Jadilah yang pertama menulis kiriman, atau jelajahi event.</p>
                            <Link href="/events" className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-700">Jelajahi event</Link>
                        </div>
                    ) : (
                        feed.map((it) =>
                            it.type === 'post' ? <PostCard key={it.key} it={it} />
                            : it.type === 'event' ? <EventPost key={it.key} it={it} />
                            : <ActivityPost key={it.key} who={it.who} at={it.at} event={it.event} verb={it.type === 'aksi' ? it.verb : 'mendaftar di'} />,
                        )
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
