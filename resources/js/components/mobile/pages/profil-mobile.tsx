import { router } from '@inertiajs/react';
import { CalendarDays, Check, MapPin, Pencil, UserPlus, Users } from 'lucide-react';
import { Pager } from '@/lib/pager';
import { SocialChips } from '@/lib/socials';
import Button from '../kit/button';
import { CARD, FIELD, MUTED } from '../kit/soft';

type P = { id: number; name: string; username?: string | null; avatar?: string | null; bio?: string | null; city?: string | null; socials?: Record<string, string> };
type PostRow = { id: number; body?: string | null; at: string; images: string[]; likes: number };
type Props = {
    person: P;
    isMe: boolean;
    isFriend: boolean;
    since: string | null;
    joined: string | null;
    friendsCount: number;
    follow?: { following: boolean; followers: number; following_count: number };
    posts?: PostRow[];
    postsPaging?: { page: number; total: number; size: number };
};

const chip = 'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ' + FIELD;
const day = (s: string) => new Date(s).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

/** Profil orang lain untuk HP. Dibungkus UserLayout oleh halamannya. */
export default function ProfilMobile({ person, isMe, isFriend, since, joined, friendsCount, follow, posts = [], postsPaging }: Props) {
    const ini = person.name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '?';

    return (
        <div className="space-y-5 pb-4">
            <div className="flex flex-col items-center text-center">
                {person.avatar ? (
                    <img src={person.avatar} alt={person.name} className="size-[88px] rounded-full object-cover" />
                ) : (
                    <span className="flex size-[88px] items-center justify-center rounded-full bg-indigo-600 text-[32px] font-semibold text-white">{ini}</span>
                )}
                <h1 className="mt-3 text-[22px] leading-tight font-semibold tracking-tight">{person.name}</h1>
                {person.username && <p className={'text-sm ' + MUTED}>@{person.username}</p>}
                {person.bio && <p className={'mt-2 max-w-xs text-[13px] leading-relaxed ' + MUTED}>{person.bio}</p>}
                {follow && (
                    <p className="mt-3 flex gap-5 text-sm">
                        <span><b>{follow.followers}</b> <span className={MUTED}>pengikut</span></span>
                        <span><b>{follow.following_count}</b> <span className={MUTED}>mengikuti</span></span>
                    </p>
                )}
                <div className="mt-3 flex flex-wrap justify-center gap-2">
                    {person.city && (
                        <span className={chip}>
                            <MapPin className="size-3.5 text-indigo-600 dark:text-indigo-300" />
                            {person.city}
                        </span>
                    )}
                    {joined && (
                        <span className={chip}>
                            <CalendarDays className="size-3.5 text-indigo-600 dark:text-indigo-300" />
                            Bergabung {joined}
                        </span>
                    )}
                    <span className={chip}>
                        <Users className="size-3.5 text-indigo-600 dark:text-indigo-300" />
                        {follow?.followers ?? 0} pengikut · {follow?.following_count ?? 0} mengikuti
                    </span>
                </div>
                <div className="mt-2 flex flex-wrap justify-center gap-2">
                    <SocialChips socials={person.socials} />
                </div>
            </div>

            {isMe ? (
                <Button full href="/profil/edit" icon={Pencil}>
                    Edit profil
                </Button>
            ) : (
                <div className="space-y-3">
                    <Button full icon={UserPlus} onClick={() => router.post(`/ikuti/${person.id}`, {}, { preserveScroll: true })}>
                        {follow?.following ? 'Mengikuti' : 'Ikuti'}
                    </Button>
                    {isFriend && (
                        <p className={'flex items-center justify-center gap-2 rounded-3xl px-4 py-3 text-sm font-medium text-emerald-700 dark:text-emerald-300 ' + CARD}>
                            <Check className="size-4" />
                            Saling mengikuti{since ? ' sejak ' + since : ''}
                        </p>
                    )}
                </div>
            )}

            <section className="space-y-3">
                <h2 className="text-base font-semibold">Kiriman</h2>
                {posts.length === 0 ? (
                    <p className={'rounded-3xl px-4 py-8 text-center text-sm ' + CARD + ' ' + MUTED}>Belum ada kiriman.</p>
                ) : (
                    posts.map((p) => (
                        <article key={p.id} className={'rounded-3xl p-4 ' + CARD}>
                            <p className={'text-xs ' + MUTED}>{day(p.at)}</p>
                            {p.body && <p className="mt-1 text-sm leading-relaxed break-words whitespace-pre-wrap">{p.body}</p>}
                            {p.images.length > 0 && (
                                <div className={'mt-3 flex gap-2 ' + (p.images.length > 1 ? 'overflow-x-auto pb-1' : '')}>
                                    {p.images.map((u) => (
                                        <img key={u} src={u} alt="" loading="lazy" className={'rounded-2xl ' + (p.images.length === 1 ? 'h-auto max-h-96 w-auto max-w-full' : 'h-56 w-auto max-w-none shrink-0')} />
                                    ))}
                                </div>
                            )}
                            {p.likes > 0 && <p className="mt-2 text-xs font-semibold text-rose-600">{p.likes} suka</p>}
                        </article>
                    ))
                )}
                {postsPaging && postsPaging.total > postsPaging.size && (
                    <Pager
                        page={postsPaging.page}
                        pages={Math.ceil(postsPaging.total / postsPaging.size)}
                        total={postsPaging.total}
                        size={postsPaging.size}
                        setPage={(n) => router.get(`/u/${person.username || person.id}`, { page: n }, { preserveScroll: true, only: ['posts', 'postsPaging'] })}
                    />
                )}
            </section>
        </div>
    );
}
