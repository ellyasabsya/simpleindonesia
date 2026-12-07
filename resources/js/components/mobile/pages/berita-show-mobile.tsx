import { Head, Link, router, useForm } from '@inertiajs/react';
import { Check, Flag, Link2, Trash2, X } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import PublicScreen from '../public/public-screen';
import { CARD, FIELD, MUTED, PRESS } from '../kit/soft';

type Article = { id: number; title: string; slug: string; summary: string | null; cover_url: string | null; date: string | null; html: string };
type Comment = { id: number; user_id: number; parent_id?: number | null; name: string; body: string; date: string | null };

type Props = { news: Article; comments: Comment[]; viewer: { id: number } | null };

const PROSE =
    '[&_h1]:mt-6 [&_h1]:text-[22px] [&_h1]:font-semibold [&_h2]:mt-5 [&_h2]:text-[17px] [&_h2]:font-semibold ' +
    '[&_h3]:mt-4 [&_h3]:text-base [&_h3]:font-semibold [&_p]:my-3 [&_p]:leading-relaxed [&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-5 ' +
    '[&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:text-indigo-700 [&_a]:underline dark:[&_a]:text-indigo-300 [&_strong]:font-semibold ' +
    '[&_blockquote]:my-3 [&_blockquote]:border-l-4 [&_blockquote]:border-indigo-300 [&_blockquote]:pl-4 [&_blockquote]:italic [&_img]:my-3 [&_img]:rounded-2xl ' +
    '[&_hr]:my-5 [&_code]:rounded [&_code]:bg-slate-900/[0.06] [&_code]:px-1 dark:[&_code]:bg-white/10';

const tile = 'flex h-11 items-center justify-center gap-1.5 rounded-2xl text-[13px] font-medium text-slate-800 dark:text-slate-100 ' + CARD + ' ' + PRESS;
const heading = 'px-1 text-[12px] font-semibold tracking-[0.2em] text-indigo-700 uppercase dark:text-indigo-300';

function Initial({ name, size }: { name: string; size: number }) {
    const ini = name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '?';
    return (
        <span style={{ width: size, height: size, fontSize: size * 0.4 }} className="flex shrink-0 items-center justify-center rounded-full bg-indigo-600 font-semibold text-white">
            {ini}
        </span>
    );
}

/** Detail berita HP: sampul, judul, isi, bagikan, komentar dengan balasan. */
export default function BeritaShowMobile({ news, comments, viewer }: Props) {
    const [url, setUrl] = useState('');
    const [copied, setCopied] = useState(false);
    const [replyTo, setReplyTo] = useState<{ id: number; name: string } | null>(null);
    useEffect(() => setUrl(window.location.href), []);
    const { data, setData, post, processing, errors, reset } = useForm<{ body: string; parent_id: number | null }>({ body: '', parent_id: null });

    const text = encodeURIComponent(news.title);
    const u = encodeURIComponent(url);
    const share = [
        { label: 'WhatsApp', href: 'https://wa.me/?text=' + text + '%20' + u },
        { label: 'Facebook', href: 'https://www.facebook.com/sharer/sharer.php?u=' + u },
        { label: 'X', href: 'https://twitter.com/intent/tweet?url=' + u + '&text=' + text },
    ];

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            /* abaikan */
        }
    };
    const startReply = (c: Comment) => {
        setReplyTo({ id: c.id, name: c.name });
        setData('parent_id', c.id);
    };
    const cancelReply = () => {
        setReplyTo(null);
        setData('parent_id', null);
    };
    const submit = (e: FormEvent) => {
        e.preventDefault();
        if (processing || data.body.trim() === '') return;
        post('/berita/' + news.slug + '/komentar', {
            preserveScroll: true,
            onSuccess: () => {
                reset();
                setReplyTo(null);
            },
        });
    };

    const roots = comments.filter((c) => !c.parent_id);
    const repliesOf = (id: number) => comments.filter((c) => c.parent_id === id);

    const row = (c: Comment, isReply: boolean) => (
        <div key={c.id} className={isReply ? 'flex gap-2.5 pt-3' : 'flex gap-3'}>
            <Initial name={c.name} size={isReply ? 28 : 36} />
            <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                    <span className="truncate text-sm font-semibold">{c.name}</span>
                    <span className={'shrink-0 text-[12px] ' + MUTED}>{c.date}</span>
                </div>
                <p className="mt-0.5 text-[15px] leading-snug break-words whitespace-pre-line">{c.body}</p>
                {viewer && (
                    <div className="mt-1.5 flex items-center gap-4">
                        <button type="button" onClick={() => startReply(c)} className={'text-[13px] font-medium text-indigo-700 dark:text-indigo-300 ' + PRESS}>
                            Jawab
                        </button>
                        {viewer.id !== c.user_id && (
                            <button
                                type="button"
                                onClick={() => confirm('Laporkan komentar ini ke admin?') && router.post('/berita/komentar/' + c.id + '/lapor', {}, { preserveScroll: true })}
                                className={'inline-flex items-center gap-1 text-[13px] text-amber-600 dark:text-amber-400 ' + PRESS}
                            >
                                <Flag className="size-3.5" />
                                Lapor
                            </button>
                        )}
                        {viewer.id === c.user_id && (
                            <button
                                type="button"
                                onClick={() => confirm('Hapus komentar ini?') && router.delete('/berita/komentar/' + c.id, { preserveScroll: true })}
                                className={'inline-flex items-center gap-1 text-[13px] text-rose-600 dark:text-rose-400 ' + PRESS}
                            >
                                <Trash2 className="size-3.5" />
                                Hapus
                            </button>
                        )}
                    </div>
                )}
            </div>
        </div>
    );

    return (
        <>
            <Head title={news.title} />
            <PublicScreen title="Berita" back="/berita">
                <article className="space-y-3">
                    {news.cover_url && <img src={news.cover_url} alt="" className="aspect-[16/9] w-full rounded-3xl object-cover" />}
                    {news.date && <p className={'px-1 text-[12px] font-medium ' + MUTED}>{news.date}</p>}
                    <h1 className="px-1 text-[22px] leading-tight font-semibold tracking-tight break-words">{news.title}</h1>
                    {news.summary && <p className={'px-1 text-base leading-relaxed ' + MUTED}>{news.summary}</p>}
                    <div className={'px-1 text-base break-words text-slate-800 dark:text-slate-100 ' + PROSE} dangerouslySetInnerHTML={{ __html: news.html }} />
                </article>

                <section className="space-y-2">
                    <h2 className={heading}>Bagikan</h2>
                    <div className="grid grid-cols-4 gap-2">
                        {share.map((s) => (
                            <a key={s.label} href={s.href} target="_blank" rel="noreferrer" className={tile}>
                                {s.label}
                            </a>
                        ))}
                        <button type="button" onClick={copy} className={tile}>
                            {copied ? <Check className="size-4" /> : <Link2 className="size-4" />}
                            {copied ? 'Tersalin' : 'Salin'}
                        </button>
                    </div>
                </section>

                <section className="space-y-3">
                    <h2 className={heading}>Komentar · {comments.length}</h2>
                    {viewer ? (
                        <form onSubmit={submit} className={'space-y-2 rounded-3xl p-3 ' + CARD}>
                            {replyTo && (
                                <div className="flex items-center justify-between rounded-2xl bg-indigo-50 px-3 py-1.5 text-[13px] text-indigo-700 dark:bg-white/10 dark:text-indigo-200">
                                    <span className="truncate">Membalas {replyTo.name}</span>
                                    <button type="button" aria-label="Batal membalas" onClick={cancelReply} className={PRESS}>
                                        <X className="size-4" />
                                    </button>
                                </div>
                            )}
                            <textarea
                                value={data.body}
                                onChange={(e) => setData('body', e.target.value)}
                                rows={2}
                                maxLength={1000}
                                placeholder={replyTo ? 'Tulis balasan...' : 'Tulis komentar...'}
                                className={'w-full resize-none rounded-2xl p-3 text-base outline-none ' + FIELD}
                            />
                            {errors.body && <p className="px-1 text-sm text-rose-600 dark:text-rose-400">{errors.body}</p>}
                            <div className="flex items-center justify-between">
                                <span className={'px-1 text-xs ' + MUTED}>{data.body.length}/1000</span>
                                <button
                                    type="submit"
                                    disabled={processing || data.body.trim() === ''}
                                    className={'h-10 rounded-full bg-indigo-600 px-6 text-[15px] font-semibold text-white disabled:opacity-40 dark:bg-indigo-500 ' + PRESS}
                                >
                                    Kirim
                                </button>
                            </div>
                        </form>
                    ) : (
                        <p className={'px-1 text-sm ' + MUTED}>
                            <Link href="/login" className="font-medium text-indigo-700 dark:text-indigo-300">
                                Masuk
                            </Link>{' '}
                            untuk menulis komentar.
                        </p>
                    )}

                    {roots.length === 0 ? (
                        <p className={'rounded-3xl px-4 py-5 text-center text-sm ' + CARD + ' ' + MUTED}>Belum ada komentar. Jadilah yang pertama.</p>
                    ) : (
                        <div className={'divide-y divide-slate-900/[0.07] overflow-hidden rounded-3xl dark:divide-white/10 ' + CARD}>
                            {roots.map((c) => (
                                <div key={c.id} className="px-4 py-3.5">
                                    {row(c, false)}
                                    {repliesOf(c.id).length > 0 && (
                                        <div className="mt-1 ml-[18px] border-l-2 border-indigo-100 pl-3 dark:border-white/10">
                                            {repliesOf(c.id).map((r) => row(r, true))}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </section>
            </PublicScreen>
        </>
    );
}
