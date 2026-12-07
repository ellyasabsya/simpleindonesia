import { createPortal as hcPortal } from 'react-dom';
import { useEffect as useHcEffect, useRef as useHcRef } from 'react';
import type { ReactNode as HcNode } from 'react';
import { useSyncExternalStore as useFollowStore } from 'react';
import { Link, router, useForm, usePage } from '@inertiajs/react';
import { Award, Bell, Building2, CalendarCheck, CalendarDays, Flag, Heart, ImagePlus, LayoutDashboard, MapPin, MessageCircle, Plus, Sparkles, Ticket, Trash2, TrendingUp, User, UserPlus, Vote, X } from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import Avatar, { assetUrl } from '@/components/user/avatar';
import UserLayout from '@/components/user/user-layout';
import { Pager } from '@/lib/pager';
import { usePhone } from '@/components/mobile/use-phone';

type Who = { name: string; username?: string | null; avatar?: string | null; key?: string | number | null };
type Cmt = { id: number; parent_id: number | null; body: string; at: string; who: Who; mine: boolean; can_delete: boolean };
type EventCard = { id: number; title: string; poster?: string | null; organizer?: string | null; location?: string | null; starts_at?: string | null; ends_at?: string | null; category?: string | null; status: { key: string; label: string }; href: string };
type PostItem = { type: 'post'; key: string; at: string; id: number; body?: string | null; images: string[]; who: Who; likes: number; liked: boolean; mine: boolean; can_delete: boolean; comments: Cmt[]; comments_total?: number; focus?: boolean };
type Item =
    | { type: 'event'; key: string; at: string; excerpt: string; event: EventCard; likes?: number; liked?: boolean; comments?: Cmt[]; comments_total?: number }
    | { type: 'teman'; key: string; at: string; who: Who; event: { title: string; href: string } }
    | { type: 'aksi'; key: string; at: string; who: Who; verb: string; event: { title: string; href: string } }
    | PostItem;
type Person = { id: number; name: string; username?: string | null; avatar?: string | null; city?: string | null; bio?: string | null; followers: number; reason?: string };
type Me = { name: string; username?: string | null; avatar?: string | null; pct: number; friends: number; verified: boolean; followers: number; following: number };
type Props = {
    me: Me;
    mode: 'untuk' | 'terbaru' | 'mengikuti';
    paging: { page: number; pages: number; total: number; size: number };
    feed: Item[];
    upcoming: { id: number; title: string; starts_at: string; location?: string | null; href: string }[];
    votings: { id: number; title: string; status: string; href: string }[];
    popular: { id: number; title: string; organizer?: string | null; href: string }[];
    organizers: { id: number; name: string; logo?: string | null; events: number }[];
    suggest: Person[];
};

const card = 'rounded-3xl border border-slate-200/70 bg-white/85 shadow-sm backdrop-blur dark:border-white/10 dark:bg-slate-900/60';
const solid = 'rounded-3xl border border-slate-200/70 bg-white shadow-sm dark:border-white/10 dark:bg-slate-900';
const row = 'border-b border-slate-200/70 px-5 py-4 dark:border-white/10';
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

type Kartu = { id: number; name: string; username: string; avatar?: string | null; bio?: string | null; city?: string | null; followers: number; following: boolean; isMe: boolean };
const kartuCache = new Map<string, Kartu>();

function HoverCard({ k, children, className = '' }: { k: string | number; children: HcNode; className?: string }) {
    const key = String(k);
    const box = useHcRef<HTMLSpanElement>(null);
    const timer = useHcRef<number | undefined>(undefined);
    const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number } | null>(null);
    const [data, setData] = useState<Kartu | null>(kartuCache.get(key) ?? null);
    const [failed, setFailed] = useState(false);

    const open = () => {
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => {
            const r = box.current?.getBoundingClientRect();
            if (!r) return;
            const left = Math.max(8, Math.min(r.left, window.innerWidth - 320 - 8));
            const below = window.innerHeight - r.bottom > 280;
            setFailed(false);
            setPos(below ? { left, top: r.bottom + 8 } : { left, bottom: window.innerHeight - r.top + 8 });
            const hit = kartuCache.get(key);
            if (hit) {
                setData(hit);
                return;
            }
            fetch(`/u/${encodeURIComponent(key)}/kartu`, { headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' }, credentials: 'same-origin' })
                .then((res) => (res.ok ? res.json() : Promise.reject(new Error('gagal'))))
                .then((d: Kartu) => {
                    kartuCache.set(key, d);
                    followStore.set(d.id, d.following);
                    setData(d);
                })
                .catch(() => setFailed(true));
        }, 350);
    };
    const keep = () => window.clearTimeout(timer.current);
    const close = () => {
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setPos(null), 200);
    };
    useHcEffect(() => () => window.clearTimeout(timer.current), []);

    return (
        <span ref={box} onMouseEnter={open} onMouseLeave={close} className={className}>
            {children}
            {pos && !failed && hcPortal(
                <div
                    onMouseEnter={keep}
                    onMouseLeave={close}
                    onClick={(e) => e.stopPropagation()}
                    style={{ position: 'fixed', left: pos.left, top: pos.top, bottom: pos.bottom, width: 320, zIndex: 80 }}
                    className="rounded-3xl border border-slate-200 bg-white p-5 text-slate-900 shadow-2xl dark:border-white/10 dark:bg-slate-900 dark:text-white"
                >
                    {data ? (
                        <>
                            <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <p className="truncate text-lg font-extrabold">{data.name}</p>
                                    {data.username && <p className="truncate text-sm text-slate-500 dark:text-slate-400">@{data.username}</p>}
                                </div>
                                <Avatar name={data.name} src={data.avatar} className="h-14 w-14 shrink-0 rounded-full text-lg" />
                            </div>
                            {data.bio && <p className="mt-3 text-sm leading-snug">{data.bio}</p>}
                            <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">{data.followers} pengikut{data.city ? ` · ${data.city}` : ''}</p>
                            <div className="mt-4 flex gap-2">
                                {!data.isMe && <FollowBtn id={data.id} className="flex-1" />}
                                <Link href={`/u/${data.username || data.id}`} className="flex-1 rounded-full border border-slate-300 px-4 py-2 text-center text-sm font-bold hover:bg-slate-50 dark:border-white/20 dark:hover:bg-white/10">Lihat profil</Link>
                            </div>
                        </>
                    ) : (
                        <p className="py-6 text-center text-sm text-slate-500">Memuat…</p>
                    )}
                </div>,
                document.body,
            )}
        </span>
    );
}

function Name({ who }: { who: Who }) {
    const k = who.key ?? who.username;
    return k ? <HoverCard k={k}><Link href={`/u/${k}`} className="font-extrabold hover:underline">{who.name}</Link></HoverCard> : <b className="font-extrabold">{who.name}</b>;
}

const followStore = {
    ids: new Set<number>(),
    subs: new Set<() => void>(),
    snap: 0,
    has(id: number) { return this.ids.has(id); },
    set(id: number, on: boolean) { if (on) this.ids.add(id); else this.ids.delete(id); this.snap++; this.subs.forEach((f) => f()); },
    subscribe: (cb: () => void) => { followStore.subs.add(cb); return () => { followStore.subs.delete(cb); }; },
};

function FollowBtn({ id, className = '' }: { id: number; className?: string }) {
    useFollowStore(followStore.subscribe, () => followStore.snap, () => 0);
    const [err, setErr] = useState(false);
    const done = followStore.has(id);
    const click = () => {
        const next = !done;
        followStore.set(id, next);
        setErr(false);
        router.post(`/ikuti/${id}`, {}, {
            preserveScroll: true,
            only: ['me'],
            onError: () => { followStore.set(id, !next); setErr(true); },
        });
    };
    return (
        <button type="button" onClick={click} title={err ? 'Gagal, coba lagi' : undefined} className={`rounded-full px-4 py-2 text-sm font-bold transition ${done ? 'border border-slate-300 bg-white text-slate-700 hover:border-rose-300 hover:text-rose-600 dark:border-white/20 dark:bg-transparent dark:text-white' : 'bg-indigo-600 text-white hover:bg-indigo-700'} ${err ? 'ring-2 ring-rose-400' : ''} ${className}`}>
            {done ? 'Mengikuti' : 'Ikuti'}
        </button>
    );
}

function Composer({ me }: { me: Me }) {
    const form = useForm<{ body: string; photos: File[] }>({ body: '', photos: [] });
    const fileRef = useRef<HTMLInputElement>(null);
    const previews = useMemo(() => form.data.photos.map((f) => URL.createObjectURL(f)), [form.data.photos]);
    useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);
    const first = me.name.split(' ')[0];
    const can = form.data.body.trim().length > 0 || form.data.photos.length > 0;
    const error = Object.values(form.errors)[0];

    if (!me.verified) {
        return (
            <div className="flex flex-wrap items-center gap-3 px-5 py-4">
                <Avatar name={me.name} src={me.avatar} className="h-11 w-11 rounded-full text-base" />
                <p className="min-w-0 flex-1 text-sm text-slate-600 dark:text-slate-300">Verifikasi email Anda untuk menulis kiriman dan komentar. Anda tetap bisa membaca dan menyukai.</p>
                <Link href="/email/verify" className="rounded-full bg-indigo-600 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-700">Verifikasi email</Link>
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
        <div className="flex gap-3 px-5 py-4">
            <Avatar name={me.name} src={me.avatar} className="h-11 w-11 rounded-full text-base" />
            <div className="min-w-0 flex-1">
                <textarea
                    id="composer"
                    value={form.data.body}
                    onChange={(e) => form.setData('body', e.target.value)}
                    onInput={(e) => { const t = e.currentTarget; t.style.height = 'auto'; t.style.height = `${t.scrollHeight}px`; }}
                    rows={1}
                    maxLength={1000}
                    placeholder={`Apa yang baru, ${first}?`}
                    className="max-h-32 w-full resize-none overflow-y-auto bg-transparent pt-2 text-[16px] leading-relaxed outline-none placeholder:text-slate-400"
                />
                {previews.length > 0 && (
                    <div className="mt-2 flex gap-2">
                        {previews.map((u, i) => (
                            <div key={u} className="relative h-16 w-16 overflow-hidden rounded-xl">
                                <img src={u} alt="" className="h-full w-full object-cover" />
                                <button type="button" aria-label="Hapus foto" onClick={() => form.setData('photos', form.data.photos.filter((_, k) => k !== i))} className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"><X className="h-3 w-3" /></button>
                            </div>
                        ))}
                    </div>
                )}
                {error && <p className="mt-2 text-sm text-rose-500">{error}</p>}
                <div className="mt-2 flex items-center justify-between">
                    <div>
                        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => pick(e.target.files)} />
                        <button type="button" disabled={form.data.photos.length >= 4} onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-bold text-slate-500 transition hover:bg-slate-100 disabled:opacity-40 dark:hover:bg-white/10"><ImagePlus className="h-5 w-5" /> {form.data.photos.length > 0 ? `${form.data.photos.length}/4` : 'Foto'}</button>
                    </div>
                    <div className="flex items-center gap-3">
                        {form.data.body.length > 800 && <span className="text-xs text-slate-400">{form.data.body.length}/1000</span>}
                        <button type="button" disabled={!can || form.processing} onClick={submit} className="rounded-full bg-gradient-to-r from-indigo-800 via-blue-600 to-violet-600 px-6 py-2 text-sm font-extrabold text-white shadow-md transition hover:brightness-110 disabled:opacity-40">{form.processing ? 'Mengirim…' : 'Kirim'}</button>
                    </div>
                </div>
            </div>
        </div>
    );
}

function CommentRow({ c, canReply, onReply, nested, events }: { c: Cmt; canReply: boolean; onReply: (c: Cmt) => void; nested?: boolean; events?: boolean }) {
    const del = () => { if (confirm('Hapus komentar ini?')) router.delete(events ? `/komentar/${c.id}` : `/komentar-kiriman/${c.id}`, { preserveScroll: true, only: ['feed'] }); };
    const report = () => { if (confirm('Laporkan komentar ini ke admin?')) router.post(events ? `/komentar/${c.id}/lapor` : `/komentar-kiriman/${c.id}/lapor`, {}, { preserveScroll: true, only: ['feed'] }); };
    return (
        <div className="flex gap-3">
            <Avatar name={c.who.name} src={c.who.avatar} className={`${nested ? 'h-8 w-8' : 'h-9 w-9'} shrink-0 rounded-full text-xs`} />
            <div className="min-w-0 flex-1">
                <p className="text-sm"><Name who={c.who} /> <span className="text-[13px] text-slate-500 dark:text-slate-400">{ago(c.at)}</span></p>
                <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{c.body}</p>
                <div className="mt-1 flex items-center gap-3 text-[13px] font-bold text-slate-500">
                    {canReply && <button onClick={() => onReply(c)} className="hover:text-indigo-600">Jawab</button>}
                    {c.can_delete && <button onClick={del} className="hover:text-rose-600">Hapus</button>}
                    {!c.mine && <button onClick={report} className="inline-flex items-center gap-1 hover:text-amber-600"><Flag className="h-3.5 w-3.5" /> Lapor</button>}
                </div>
            </div>
        </div>
    );
}

function Comments({ postId, comments, verified, events = false }: { postId: number; comments: Cmt[]; verified: boolean; events?: boolean }) {
    const [text, setText] = useState('');
    const [reply, setReply] = useState<Cmt | null>(null);
    const [err, setErr] = useState('');
    const [busy, setBusy] = useState(false);
    const roots = comments.filter((c) => !c.parent_id);
    const kids = (id: number) => comments.filter((c) => c.parent_id === id);
    const send = () => {
        if (!text.trim() || busy) return;
        setBusy(true);
        setErr('');
        router.post(events ? `/events/${postId}/komentar` : `/kiriman/${postId}/komentar`, { body: text, parent_id: reply?.id ?? null }, {
            preserveScroll: true,
            only: ['feed'],
            onSuccess: () => { setText(''); setReply(null); },
            onError: (e) => setErr(String(Object.values(e)[0] ?? 'Komentar gagal dikirim.')),
            onFinish: () => setBusy(false),
        });
    };
    return (
        <div className="mt-3 space-y-4 rounded-2xl bg-slate-50 p-4 dark:bg-white/5">
            {roots.length === 0 && <p className="text-sm text-slate-500 dark:text-slate-400">Belum ada komentar. Jadilah yang pertama.</p>}
            {roots.map((c) => (
                <div key={c.id} className="space-y-3">
                    <CommentRow c={c} canReply={verified} onReply={setReply} events={events} />
                    {kids(c.id).length > 0 && (
                        <div className="ml-6 space-y-3 border-l-2 border-slate-200 pl-4 dark:border-white/10">
                            {kids(c.id).map((k) => <CommentRow key={k.id} c={k} nested canReply={verified} onReply={() => setReply(c)} events={events} />)}
                        </div>
                    )}
                </div>
            ))}
            {verified ? (
                <div>
                    {reply && (
                        <p className="mb-2 flex items-center gap-2 text-xs font-bold text-indigo-700 dark:text-indigo-300">Membalas {reply.who.name} <button onClick={() => setReply(null)} aria-label="Batal membalas"><X className="h-3.5 w-3.5" /></button></p>
                    )}
                    <div className="flex items-end gap-2 max-md:flex-col max-md:items-stretch">
                        <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} rows={1} placeholder={reply ? 'Tulis jawaban…' : 'Tulis komentar…'} className="min-h-[2.5rem] min-w-0 flex-1 resize-none rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm outline-none focus:border-indigo-500 dark:border-white/10 dark:bg-slate-900" />
                        <button onClick={send} disabled={!text.trim() || busy} className="shrink-0 rounded-full bg-indigo-600 px-4 max-md:self-end py-2 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-40">Kirim</button>
                    </div>
                    {err && <p className="mt-1 text-xs text-rose-500">{err}</p>}
                </div>
            ) : (
                <p className="text-xs text-slate-500">Verifikasi email Anda untuk menulis komentar.</p>
            )}
        </div>
    );
}

function PostCard({ it, verified }: { it: PostItem; verified: boolean }) {
    const [open, setOpen] = useState(Boolean(it.focus));
    const imgs = it.images;
    const del = () => { if (confirm('Hapus kiriman ini?')) router.delete(`/kiriman/${it.id}`, { preserveScroll: true }); };
    const report = () => { if (confirm('Laporkan kiriman ini ke admin?')) router.post(`/kiriman/${it.id}/lapor`, {}, { preserveScroll: true }); };
    return (
        <article className={row}>
            <div className="flex gap-3">
                <Avatar name={it.who.name} src={it.who.avatar} className="h-11 w-11 rounded-full text-base" />
                <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                        <p className="min-w-0 flex-1"><span className="block truncate"><Name who={it.who} /></span><span className="block text-[13px] text-slate-500 dark:text-slate-400">{ago(it.at)}</span></p>
                        {it.can_delete && <button onClick={del} aria-label="Hapus kiriman" className="rounded-full p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"><Trash2 className="h-4 w-4" /></button>}
                        {!it.mine && <button onClick={report} aria-label="Laporkan kiriman" className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"><Flag className="h-4 w-4" /></button>}
                    </div>
                    {it.body && <p className="mt-1 whitespace-pre-wrap break-words text-[16px] leading-relaxed">{it.body}</p>}
                    {imgs.length > 0 && (
                        <div className={`mt-3 flex gap-2 ${imgs.length > 1 ? 'overflow-x-auto pb-1' : ''}`}>
                            {imgs.map((u) => <img key={u} src={u} alt="" loading="lazy" className={`rounded-2xl border border-slate-200/70 dark:border-white/10 ${imgs.length === 1 ? 'h-auto max-h-[32rem] w-auto max-w-full' : 'h-64 w-auto max-w-none shrink-0'}`} />)}
                        </div>
                    )}
                    <div className="mt-3 flex items-center gap-6">
                        <button onClick={() => router.post(`/kiriman/${it.id}/suka`, {}, { preserveScroll: true, only: ['feed'] })} className={`inline-flex items-center gap-2 text-sm font-bold transition ${it.liked ? 'text-rose-600' : 'text-slate-500 hover:text-rose-500'}`}>
                            <Heart className={`h-5 w-5 ${it.liked ? 'fill-rose-600' : ''}`} /> {it.likes > 0 ? it.likes : ''}
                        </button>
                        <button onClick={() => setOpen((o) => !o)} className={`inline-flex items-center gap-2 text-sm font-bold transition ${open ? 'text-indigo-600' : 'text-slate-500 hover:text-indigo-600'}`}>
                            <MessageCircle className="h-5 w-5" /> {(it.comments_total ?? it.comments.length) > 0 ? (it.comments_total ?? it.comments.length) : 'Komentar'}
                        </button>
                    </div>
                    {open && <Comments postId={it.id} comments={it.comments} verified={verified} />}
                </div>
            </div>
        </article>
    );
}

function EventPost({ it, verified }: { it: Extract<Item, { type: 'event' }>; verified: boolean }) {
    const [open, setOpen] = useState(false);
    const e = it.event;
    const comments = it.comments ?? [];
    const total = it.comments_total ?? comments.length;
    const poster = assetUrl(e.poster);
    return (
        <article className={row}>
            <div className="flex gap-3">
                <Avatar name={e.organizer ?? 'SIMPLE'} src={null} className="h-11 w-11 rounded-full text-base" />
                <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                        <p className="min-w-0 flex-1 truncate"><b className="font-extrabold">{e.organizer ?? 'Penyelenggara'}</b> <span className="text-sm text-slate-500 dark:text-slate-400">{ago(it.at)} · event baru</span></p>
                        <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${tone(e.status.key)}`}>{e.status.label}</span>
                    </div>
                    <Link href={e.href} className="mt-1 block">
                        <h3 className="text-[17px] font-extrabold leading-snug">{e.title}</h3>
                        {it.excerpt && <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{it.excerpt}</p>}
                        {poster && <img src={poster} alt={e.title} loading="lazy" className="mt-3 block h-auto max-h-[440px] w-auto max-w-full rounded-2xl border border-slate-200/70 object-contain dark:border-white/10" />}
                    </Link>
                    <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                        {e.category && <span className="rounded-full bg-slate-100 px-3 py-1 dark:bg-white/10">{e.category}</span>}
                        {e.starts_at && <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 dark:bg-white/10"><CalendarDays className="h-3.5 w-3.5" /> {shortDate(e.starts_at)}</span>}
                        {e.location && <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 dark:bg-white/10"><MapPin className="h-3.5 w-3.5" /> {e.location}</span>}
                    </div>
                    <div className="mt-3 flex items-center gap-6">
                        <button onClick={() => router.post(`/events/${e.id}/suka`, {}, { preserveScroll: true, only: ['feed'] })} className={`inline-flex items-center gap-2 text-sm font-bold transition ${it.liked ? 'text-rose-600' : 'text-slate-500 hover:text-rose-500'}`}>
                            <Heart className={`h-5 w-5 ${it.liked ? 'fill-rose-600' : ''}`} /> {(it.likes ?? 0) > 0 ? it.likes : ''}
                        </button>
                        <button onClick={() => setOpen((o) => !o)} className={`inline-flex items-center gap-2 text-sm font-bold transition ${open ? 'text-indigo-600' : 'text-slate-500 hover:text-indigo-600'}`}>
                            <MessageCircle className="h-5 w-5" /> {total > 0 ? total : 'Komentar'}
                        </button>
                    </div>
                    {open && <Comments postId={e.id} comments={comments} verified={verified} events />}
                </div>
            </div>
        </article>
    );
}

function ActivityPost({ who, verb, event, at }: { who: Who; verb: string; event: { title: string; href: string }; at: string }) {
    return (
        <article className={`${row} flex items-center gap-3`}>
            <Avatar name={who.name} src={who.avatar} className="h-11 w-11 rounded-full text-base" />
            <p className="min-w-0 flex-1 text-sm">
                <Name who={who} /> {verb}{' '}
                <Link href={event.href} className="font-extrabold text-indigo-700 hover:underline dark:text-indigo-300">{event.title}</Link>
                <span className="block text-[13px] text-slate-500 dark:text-slate-400">{ago(at)}</span>
            </p>
        </article>
    );
}

function Suggested({ people }: { people: Person[] }) {
    if (people.length === 0) return null;
    return (
        <section className={`${row} hover:bg-transparent dark:hover:bg-transparent`}>
            <h2 className="mb-3 font-extrabold">Disarankan untuk Anda</h2>
            <div className="-mx-1 flex items-stretch gap-3 overflow-x-auto px-1 pb-2">
                {people.map((p) => (
                    <div key={p.id} className="flex w-40 shrink-0 flex-col items-center rounded-3xl bg-slate-100/80 p-4 text-center dark:bg-white/5">
                        <Avatar name={p.name} src={p.avatar} className="h-16 w-16 rounded-full text-xl" />
                        <HoverCard k={p.username || p.id} className="mt-2 block w-full min-w-0"><b className="block truncate text-sm">{p.name}</b></HoverCard>
                        <span className="mt-0.5 block h-4 w-full truncate text-xs leading-4 text-slate-500 dark:text-slate-400">{p.reason ?? '\u00a0'}</span>
                        <span className="mb-3 mt-0.5 block h-4 w-full truncate text-xs leading-4 text-slate-400">{p.followers} pengikut</span>
                        <FollowBtn id={p.id} className="mt-auto w-full" />
                    </div>
                ))}
            </div>
        </section>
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

import { Newspaper as BeritaIcon, Package as PaketIcon } from 'lucide-react';

function HomeShortcuts({ me }: { me: Me }) {
    const tile = 'flex h-14 w-16 shrink-0 flex-col items-center justify-center gap-1 rounded-2xl bg-white/15 text-[12px] font-medium text-white ring-1 ring-white/20 active:opacity-70';
    return (
        <div className="pb-3 lg:hidden">
            <div className="flex items-center gap-3 rounded-3xl bg-gradient-to-r from-indigo-800 via-blue-600 to-violet-600 px-4 py-3 text-white shadow-md">
                <Avatar name={me.name} src={me.avatar} className="size-11 shrink-0 rounded-full text-base ring-2 ring-white/40" />
                <div className="min-w-0 flex-1">
                    <p className="text-xs text-white/80">Selamat datang kembali</p>
                    <p className="truncate text-[17px] leading-tight font-semibold">{me.name.split(' ')[0]}</p>
                </div>
                <Link href="/berita" className={tile}>
                    <BeritaIcon className="size-5" strokeWidth={1.75} />
                    Berita
                </Link>
                <Link href="/paket" className={tile}>
                    <PaketIcon className="size-5" strokeWidth={1.75} />
                    Paket
                </Link>
            </div>
        </div>
    );
}

export default function Feed({ me, mode, paging = { page: 1, pages: 1, total: 0, size: 8 }, feed = [], upcoming = [], votings = [], popular = [], organizers = [], suggest = [] }: Props) {
    const pg = usePage().props as { userHasPanel?: boolean };
    const panel = Boolean(pg.userHasPanel);
    const scroller = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const mq = window.matchMedia('(min-width: 1024px)');
        const apply = () => { document.documentElement.style.overflow = mq.matches ? 'hidden' : ''; };
        apply();
        mq.addEventListener('change', apply);
        return () => { mq.removeEventListener('change', apply); document.documentElement.style.overflow = ''; };
    }, []);
    useEffect(() => { scroller.current?.scrollTo({ top: 0 }); }, [paging.page, mode]);
    const phone = usePhone();
    const stickyRef = useRef<HTMLDivElement>(null);
    const listRef = useRef<HTMLDivElement>(null);
    // HP: tinggi bar judul diukur langsung, supaya bagian tetap menempel persis tanpa bergeser.
    useEffect(() => {
        const bar = document.querySelector('[data-mobile-screen]')?.firstElementChild as HTMLElement | null;
        const el = stickyRef.current;
        if (!phone || !bar || !el) {
            return;
        }
        const apply = () => { el.style.top = `${Math.round(bar.getBoundingClientRect().height)}px`; };
        apply();
        const ro = new ResizeObserver(apply);
        ro.observe(bar);
        return () => ro.disconnect();
    }, [phone]);
    const firstPage = useRef(true);
    // HP: ganti halaman atau tab menggulir ke awal daftar kiriman, tepat di bawah bagian yang menempel.
    useEffect(() => {
        if (firstPage.current) {
            firstPage.current = false;
            return;
        }
        const list = listRef.current;
        const bar = stickyRef.current;
        if (!phone || !list || !bar) {
            return;
        }
        const target = list.getBoundingClientRect().top + window.scrollY - bar.getBoundingClientRect().bottom;
        window.scrollTo({ top: Math.max(target, 0) });
    }, [paging.page, mode]);

    const items = feed.map((it) =>
        it.type === 'post' ? <PostCard key={it.key} it={it} verified={me.verified} />
        : it.type === 'event' ? <EventPost key={it.key} it={it} verified={me.verified} />
        : <ActivityPost key={it.key} who={it.who} at={it.at} event={it.event} verb={it.type === 'aksi' ? it.verb : 'mendaftar di'} />,
    );
    if (suggest.length > 0 && mode === 'untuk') items.splice(Math.min(3, items.length), 0, <Suggested key="saran" people={suggest} />);

    const tab = (active: boolean) => `flex-1 py-3 text-center text-sm font-extrabold transition ${active ? 'border-b-2 border-indigo-600 text-indigo-700 dark:text-white' : 'border-b-2 border-transparent text-slate-500 hover:bg-slate-50 dark:hover:bg-white/5'}`;
    const navItem = (on: boolean) => `flex items-center gap-3 rounded-2xl px-4 py-2.5 text-[15px] font-bold transition ${on ? 'bg-indigo-50 text-indigo-700 dark:bg-white/10 dark:text-white' : 'hover:bg-slate-100 dark:hover:bg-white/5'}`;

    return (
        <UserLayout title="Home" hasPanel={panel}>
            <div className="grid gap-6 lg:h-[calc(100vh-7rem)] lg:grid-cols-[230px_minmax(0,1fr)_320px] lg:grid-rows-[minmax(0,1fr)]">
                <aside className="hidden lg:block lg:h-full lg:min-h-0">
                    <div className="flex h-full flex-col gap-4 overflow-y-auto pb-6 [scrollbar-width:none]">
                        <Link href={panel ? '/panel' : '/lembaga/daftar'} className="flex items-center gap-3 rounded-3xl bg-gradient-to-r from-indigo-800 via-blue-600 to-violet-600 p-4 text-white shadow-md transition hover:brightness-110">
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/20"><Building2 className="h-6 w-6" /></span>
                            <span className="min-w-0">
                                <b className="block leading-tight">{panel ? 'Panel Lembaga' : 'Daftarkan Lembaga'}</b>
                                <span className="text-xs text-white/80">{panel ? 'Kelola event Anda' : 'Mulai selenggarakan event'}</span>
                            </span>
                        </Link>
                        <nav className={`${card} space-y-1 p-3`}>
                            {NAV.map((n) => {
                                const Icon = n.icon;
                                return (
                                    <Link key={n.href} href={n.href} className={navItem(n.href === '/dashboard')}>
                                        <Icon className="h-5 w-5" /> {n.label}
                                    </Link>
                                );
                            })}
                            <Link href={panel ? '/panel/ajukan' : '/lembaga/daftar'} className={navItem(false)}>
                                <Sparkles className="h-5 w-5" /> Buat event
                            </Link>
                        </nav>
                        <div className={`${card} mt-auto p-4`}>
                            <Link href="/profil" className="flex items-center gap-3">
                                <Avatar name={me.name} src={me.avatar} className="h-12 w-12 rounded-full text-lg" />
                                <span className="min-w-0"><b className="block truncate">{me.name}</b>{me.username && <span className="block truncate text-xs text-slate-500">@{me.username}</span>}</span>
                            </Link>
                            <div className="mt-3 flex gap-4 text-sm">
                                <span><b>{me.followers}</b> <span className="text-slate-500">pengikut</span></span>
                                <span><b>{me.following}</b> <span className="text-slate-500">mengikuti</span></span>
                            </div>
                            {me.pct < 100 && (
                                <Link href="/profil/edit" className="mt-3 block">
                                    <span className="text-xs font-bold text-slate-600 dark:text-slate-300">Profil {me.pct}% lengkap</span>
                                    <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10"><span className="block h-full rounded-full bg-indigo-600" style={{ width: `${Math.max(me.pct, 4)}%` }} /></span>
                                </Link>
                            )}
                            <button onClick={() => { scroller.current?.scrollTo({ top: 0, behavior: 'smooth' }); document.getElementById('composer')?.focus(); }} className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-300 py-2.5 text-sm font-extrabold hover:bg-slate-100 dark:border-white/20 dark:hover:bg-white/10">
                                <Plus className="h-4 w-4" /> Tulis kiriman
                            </button>
                        </div>
                    </div>
                </aside>

                <main className="min-w-0 lg:flex lg:h-full lg:min-h-0 lg:flex-col">
                    {phone ? (
                        <>
                            <div ref={stickyRef} className="sticky top-14 z-20 -mx-4 -mt-4 bg-[#f4f6fc] px-4 pt-1 [backface-visibility:hidden] [transform:translateZ(0)] dark:bg-[#0a0c1a]">
                                <HomeShortcuts me={me} />
                                <div className="pb-3">
                                    <div className={`${solid} overflow-hidden`}>
                                        <div className="flex border-b border-slate-200/70 dark:border-white/10">
                                <Link href="/dashboard" className={tab(mode === 'untuk')}>Untuk Anda</Link>
                                <Link href="/dashboard?feed=terbaru" className={tab(mode === 'terbaru')}>Terbaru</Link>
                                <Link href="/dashboard?feed=mengikuti" className={tab(mode === 'mengikuti')}>Mengikuti</Link>
                            </div>
                                    </div>
                                </div>
                            </div>
                            <div className="pb-3">
                                <div className={`${solid} overflow-hidden`}>
                                    <Composer me={me} />
                                </div>
                            </div>
                        </>
                    ) : (
                        <>
                            <HomeShortcuts me={me} />
                            <div className="pb-3 lg:shrink-0">
                                <div className={`${solid} overflow-hidden`}>
                                    <div className="flex border-b border-slate-200/70 dark:border-white/10">
                                <Link href="/dashboard" className={tab(mode === 'untuk')}>Untuk Anda</Link>
                                <Link href="/dashboard?feed=terbaru" className={tab(mode === 'terbaru')}>Terbaru</Link>
                                <Link href="/dashboard?feed=mengikuti" className={tab(mode === 'mengikuti')}>Mengikuti</Link>
                            </div>
                                    <Composer me={me} />
                                </div>
                            </div>
                        </>
                    )}

                    <div ref={scroller} className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pb-10 lg:[scrollbar-width:none] lg:[mask-image:linear-gradient(to_bottom,black_calc(100%-32px),transparent)]">
                        <div ref={listRef} className={`${card} overflow-hidden`}>
                            {me.pct < 100 && (
                                <div className={`${row} flex flex-wrap items-center gap-3 lg:hidden`}>
                                    <p className="min-w-0 flex-1 text-sm font-extrabold">Lengkapi profil Anda · {me.pct}%</p>
                                    <Link href="/profil/edit" className="rounded-full border border-slate-300 px-4 py-1.5 text-sm font-bold dark:border-white/20">Lengkapi</Link>
                                </div>
                            )}
                            {upcoming.length > 0 && (
                                <div className={row}>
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
                            {items.length === 0 ? (
                                <div className="flex flex-col items-center gap-3 p-10 text-center">
                                    <p className="text-lg font-extrabold">{mode === 'mengikuti' ? 'Belum ada kiriman dari yang Anda ikuti' : 'Belum ada kabar'}</p>
                                    <p className="max-w-sm text-sm text-slate-500 dark:text-slate-400">{mode === 'mengikuti' ? 'Ikuti beberapa akun dari kotak saran, lalu kiriman mereka muncul di sini.' : 'Jadilah yang pertama menulis kiriman, atau jelajahi event.'}</p>
                                    <Link href={mode === 'mengikuti' ? '/dashboard' : '/events'} className="rounded-full bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-700">{mode === 'mengikuti' ? 'Lihat Untuk Anda' : 'Jelajahi event'}</Link>
                                </div>
                            ) : items}
                            <div className="px-5 py-4"><Pager page={paging.page} pages={paging.pages} total={paging.total} size={paging.size} setPage={(n) => router.get('/dashboard', mode !== 'untuk' ? { page: n, feed: mode } : { page: n }, { preserveState: true, only: ['feed', 'paging'] })} /></div>
                        </div>
                    </div>
                <div className="space-y-4 pb-6 pt-4 lg:hidden">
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
                                        <Avatar name={o.name} src={o.logo} className="h-10 w-10 rounded-full text-sm" />
                                        <span className="min-w-0 flex-1"><b className="block truncate">{o.name}</b><span className="text-xs text-slate-500 dark:text-slate-400">{o.events} event tayang</span></span>
                                    </div>
                                ))}
                            </Box>
                        )}
                    </div>
                </main>

                <aside className="hidden lg:block lg:h-full lg:min-h-0">
                    <div className="h-full space-y-4 overflow-y-auto pb-10 [scrollbar-width:none] [mask-image:linear-gradient(to_bottom,black_calc(100%-32px),transparent)]">
                        {suggest.length > 0 && (
                            <Box title="Saran untuk diikuti" icon={UserPlus}>
                                {suggest.slice(0, 5).map((p) => (
                                    <div key={p.id} className="flex items-start gap-3 text-sm">
                                        <Avatar name={p.name} src={p.avatar} className="h-10 w-10 shrink-0 rounded-full text-sm" />
                                        <span className="min-w-0 flex-1">
                                            <HoverCard k={p.username || p.id} className="block min-w-0"><Link href={`/u/${p.username || p.id}`} className="block truncate font-extrabold hover:underline">{p.name}</Link></HoverCard>
                                            <span className="line-clamp-2 text-xs text-slate-500 dark:text-slate-400">{p.reason}</span>
                                            <span className="text-xs text-slate-400">{p.followers} pengikut</span>
                                        </span>
                                        <FollowBtn id={p.id} className="shrink-0 !px-3 !py-1 !text-xs" />
                                    </div>
                                ))}
                            </Box>
                        )}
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
                                        <Avatar name={o.name} src={o.logo} className="h-10 w-10 rounded-full text-sm" />
                                        <span className="min-w-0 flex-1"><b className="block truncate">{o.name}</b><span className="text-xs text-slate-500 dark:text-slate-400">{o.events} event tayang</span></span>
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
