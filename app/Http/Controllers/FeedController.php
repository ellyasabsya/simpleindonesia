<?php

namespace App\Http\Controllers;

use App\Models\Event;
use App\Models\Post;
use App\Models\PostComment;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Inertia;

class FeedController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();

        if ($request->query('source') === 'pwa') {
            session()->forget('admin_view_user');
        }
        if ($user->isAdmin() && ! session('admin_view_user')) {
            return redirect('/admin');
        }
        if ($request->query('tab')) {
            return redirect('/profil?tab='.urlencode((string) $request->query('tab')));
        }

        $mode = in_array($request->query('feed'), ['mengikuti', 'terbaru'], true) ? $request->query('feed') : 'untuk';
        $tz = config('app.agenda_timezone', 'Asia/Jakarta');
        $today = now($tz)->toDateString();
        $home = app(HomeController::class);

        $friendIds = DB::table('follows as a')->join('follows as b', fn ($j) => $j->on('b.follower_id', '=', 'a.followed_id')->on('b.followed_id', '=', 'a.follower_id'))->where('a.follower_id', $user->id)->pluck('a.followed_id')->map(fn ($v) => (int) $v)->all();
        $followingIds = DB::table('follows')->where('follower_id', $user->id)->pluck('followed_id')->map(fn ($v) => (int) $v)->all();

        $who = fn ($name, $username, $avatar, $uid) => ['name' => $name, 'username' => $username, 'avatar' => $avatar, 'key' => $username ?: (int) $uid];

        $feed = [];

        $events = Event::main()->where('status', Event::PUBLISHED)->whereDate('ends_at', '>=', $today)
            ->with(['institution', 'children'])->latest('id')->limit(40)->get();
        $evIds = $events->pluck('id')->all();
        $evLikes = $evIds ? DB::table('event_likes')->whereIn('event_id', $evIds)->selectRaw('event_id, count(*) as n')->groupBy('event_id')->pluck('n', 'event_id')->all() : [];
        $evLiked = $evIds ? DB::table('event_likes')->where('user_id', $user->id)->whereIn('event_id', $evIds)->pluck('event_id')->map(fn ($v) => (int) $v)->all() : [];
        $evComments = [];
        if ($evIds) {
            foreach (\App\Models\EventComment::with('user:id,name,username,avatar')->whereIn('event_id', $evIds)->orderBy('id')->get() as $c) {
                $mine = (int) $c->user_id === (int) $user->id;
                $evComments[$c->event_id][] = [
                    'id' => $c->id,
                    'parent_id' => $c->parent_id,
                    'body' => $c->body,
                    'at' => Carbon::parse($c->created_at)->toIso8601String(),
                    'who' => $who($c->user?->name ?? 'Pengguna', $c->user?->username, $c->user?->avatar, $c->user_id),
                    'mine' => $mine,
                    'can_delete' => $mine,
                ];
            }
        }
        foreach ($events as $e) {
            $card = $home->card($e);
            $feed[] = [
                'type' => 'event',
                'key' => 'e'.$e->id,
                'at' => Carbon::parse($e->created_at)->toIso8601String(),
                'excerpt' => Str::limit(trim(strip_tags((string) $e->description)), 160),
                'likes' => (int) ($evLikes[$e->id] ?? 0),
                'liked' => in_array($e->id, $evLiked, true),
                'comments_total' => count($evComments[$e->id] ?? []),
                'comments' => array_slice($evComments[$e->id] ?? [], -50),
                'event' => $card + ['href' => '/events/'.($e->slug ?: $e->id)],
            ];
        }

        if ($friendIds) {
            $acts = DB::table('event_registrations as r')
                ->join('users as u', 'u.id', '=', 'r.user_id')
                ->join('events as e', 'e.id', '=', 'r.event_id')
                ->whereIn('r.user_id', $friendIds)->whereIn('r.status', ['terdaftar', 'menunggu'])
                ->orderByDesc('r.id')->limit(20)
                ->get(['r.id', 'r.created_at', 'u.id as uid', 'u.name', 'u.username', 'u.avatar', 'e.id as event_id', 'e.title']);
            foreach ($acts as $a) {
                $feed[] = [
                    'type' => 'teman',
                    'key' => 't'.$a->id,
                    'uid' => (int) $a->uid,
                    'at' => Carbon::parse($a->created_at)->toIso8601String(),
                    'who' => $who($a->name, $a->username, $a->avatar, $a->uid),
                    'event' => ['title' => $a->title, 'href' => '/events/'.$a->event_id],
                ];
            }
        }

        $focus = (int) $request->query('kiriman');
        $posts = Post::with(['user:id,name,username,avatar', 'images'])->withCount('likes')->latest('id')->limit(60)->get();
        if ($focus && ! $posts->contains('id', $focus)) {
            $extra = Post::with(['user:id,name,username,avatar', 'images'])->withCount('likes')->find($focus);
            if ($extra) {
                $posts->push($extra);
            }
        }
        $likedIds = $posts->isEmpty() ? [] : DB::table('post_likes')->where('user_id', $user->id)->whereIn('post_id', $posts->pluck('id'))->pluck('post_id')->all();
        foreach ($posts as $p) {
            $feed[] = [
                'type' => 'post',
                'key' => 'p'.$p->id,
                'uid' => (int) $p->user_id,
                'at' => Carbon::parse($p->created_at)->toIso8601String(),
                'id' => (int) $p->id,
                'body' => $p->body,
                'images' => $p->images->map(fn ($i) => '/storage/'.$i->path)->values()->all(),
                'who' => $who($p->user?->name ?? 'Pengguna', $p->user?->username, $p->user?->avatar, $p->user_id),
                'likes' => (int) $p->likes_count,
                'liked' => in_array($p->id, $likedIds, true),
                'mine' => (int) $p->user_id === (int) $user->id,
                'can_delete' => (int) $p->user_id === (int) $user->id || $user->isAdmin(),
                'comments' => [],
                'focus' => $focus === (int) $p->id,
            ];
        }

        $aksi = function (string $key, $row, string $verb) use (&$feed, $who) {
            $feed[] = [
                'type' => 'aksi',
                'key' => $key,
                'uid' => (int) $row->uid,
                'at' => Carbon::parse($row->at ?? now())->toIso8601String(),
                'who' => $who($row->name, $row->username, $row->avatar, $row->uid),
                'verb' => $verb,
                'event' => ['title' => $row->title, 'href' => '/events/'.$row->event_id],
            ];
        };
        $cols = ['u.id as uid', 'u.name', 'u.username', 'u.avatar', 'e.id as event_id', 'e.title'];
        foreach (DB::table('event_registrations as r')->join('users as u', 'u.id', '=', 'r.user_id')->join('events as e', 'e.id', '=', 'r.event_id')
            ->where('r.status', 'terdaftar')->where('e.status', Event::PUBLISHED)
            ->when($friendIds, fn ($q) => $q->whereNotIn('r.user_id', $friendIds))
            ->orderByDesc('r.id')->limit(15)->get(array_merge($cols, ['r.id as rid', 'r.created_at as at'])) as $r) {
            $aksi('a'.$r->rid, $r, 'menjadi peserta di');
        }
        foreach (DB::table('judges as j')->join('users as u', 'u.id', '=', 'j.user_id')->join('events as e', 'e.id', '=', 'j.event_id')
            ->where('j.active', 1)->where('j.category_id', '!=', -1)->whereNotNull('j.user_id')->where('e.status', Event::PUBLISHED)
            ->groupBy('j.user_id', 'j.event_id', 'u.id', 'u.name', 'u.username', 'u.avatar', 'e.id', 'e.title')
            ->orderByDesc(DB::raw('max(j.id)'))->limit(10)
            ->get(array_merge($cols, [DB::raw('max(j.id) as jid'), DB::raw('max(j.created_at) as at')])) as $r) {
            $aksi('j'.$r->jid, $r, 'menjadi juri di');
        }
        foreach (DB::table('judge_invitations as i')->join('users as u', 'u.id', '=', 'i.user_id')->join('events as e', 'e.id', '=', 'i.event_id')
            ->where('i.status', 'menunggu')->where('e.status', Event::PUBLISHED)
            ->orderByDesc('i.id')->limit(8)->get(array_merge($cols, ['i.id as iid', 'i.created_at as at'])) as $r) {
            $aksi('i'.$r->iid, $r, 'diundang menjadi juri di');
        }

        if ($mode === 'mengikuti') {
            $ids = array_merge([(int) $user->id], $followingIds);
            $feed = array_values(array_filter($feed, fn ($i) => in_array($i['uid'] ?? 0, $ids, true)));
        }
        $rank = function (array $items) use ($user, $friendIds, $followingIds) {
            $now = time();
            $fr = array_flip(array_map('intval', $friendIds));
            $fo = array_flip($followingIds);
            foreach ($items as $k => $i) {
                $h = max(0, ($now - strtotime($i['at'])) / 3600);
                $s = 100 / (1 + $h / 12);
                if ($h < 3) {
                    $s += 50;
                }
                $s += match ($i['type']) {
                    'post' => 10,
                    'event' => 8,
                    'aksi' => -15,
                    default => 0,
                };
                $uid = (int) ($i['uid'] ?? 0);
                if ($uid) {
                    if ($uid === (int) $user->id) {
                        $s += 20;
                    }
                    if (isset($fo[$uid])) {
                        $s += 40;
                    }
                    if (isset($fr[$uid])) {
                        $s += 15;
                    }
                }
                if ($i['type'] === 'post' && $h < 72) {
                    $s += min((int) ($i['likes'] ?? 0), 20) * 1.5;
                }
                $items[$k]['_s'] = $s;
            }
            usort($items, fn ($a, $b) => $b['_s'] <=> $a['_s']);
            $out = [];
            $recent = [];
            while ($items) {
                $pick = null;
                foreach ($items as $k => $i) {
                    $a = $i['uid'] ?? 'x'.$i['type'];
                    $sameA = count(array_filter($recent, fn ($r) => $r[0] === $a));
                    $sameT = $i['type'] === 'aksi' ? count(array_filter($recent, fn ($r) => $r[1] === 'aksi')) : 0;
                    if ($sameA < 2 && $sameT < 1) {
                        $pick = $k;
                        break;
                    }
                }
                $pick ??= array_key_first($items);
                $i = $items[$pick];
                unset($items[$pick]);
                $out[] = $i;
                $recent[] = [$i['uid'] ?? 'x'.$i['type'], $i['type']];
                $recent = array_slice($recent, -5);
            }

            return array_map(function ($i) {
                unset($i['_s']);

                return $i;
            }, $out);
        };
        if ($mode === 'untuk') {
            $feed = $rank($feed);
        } else {
            usort($feed, fn ($a, $b) => strcmp($b['at'], $a['at']));
        }

        if ($focus && $mode === 'untuk') {
            $pin = null;
            foreach ($feed as $k => $i) {
                if (! empty($i['focus'])) {
                    $pin = $i;
                    unset($feed[$k]);
                }
            }
            if ($pin) {
                $feed = array_values($feed);
                array_unshift($feed, $pin);
            }
        }

        $per = 8;
        $total = count($feed);
        $pages = max(1, (int) ceil($total / $per));
        $page = min(max(1, (int) $request->query('page', 1)), $pages);
        $slice = array_slice($feed, ($page - 1) * $per, $per);

        $postIds = array_values(array_map(fn ($i) => $i['id'], array_filter($slice, fn ($i) => $i['type'] === 'post')));
        $byPost = [];
        if ($postIds) {
            foreach (PostComment::with('user:id,name,username,avatar')->whereIn('post_id', $postIds)->orderBy('id')->get() as $c) {
                $mine = (int) $c->user_id === (int) $user->id;
                $byPost[$c->post_id][] = [
                    'id' => (int) $c->id,
                    'parent_id' => $c->parent_id ? (int) $c->parent_id : null,
                    'body' => $c->body,
                    'at' => Carbon::parse($c->created_at)->toIso8601String(),
                    'who' => $who($c->user?->name ?? 'Pengguna', $c->user?->username, $c->user?->avatar, $c->user_id),
                    'mine' => $mine,
                    'can_delete' => $mine || $user->isAdmin(),
                ];
            }
        }
        foreach ($slice as $k => $it) {
            if ($it['type'] === 'post') {
                $all = $byPost[$it['id']] ?? [];
                $slice[$k]['comments_total'] = count($all);
                $slice[$k]['comments'] = array_slice($all, -50);
            }
        }

        $upcoming = DB::table('ticket_orders as o')->join('events as e', 'e.id', '=', 'o.event_id')
            ->where('o.status', 'lunas')
            ->where(function ($q) use ($user) {
                $q->where('o.user_id', $user->id);
                if ($user->email_verified_at) {
                    $q->orWhereRaw('LOWER(TRIM(o.buyer_email)) = ?', [mb_strtolower(trim($user->email))]);
                }
            })
            ->whereDate('e.ends_at', '>=', $today)->orderBy('e.starts_at')->limit(3)
            ->get(['o.id', 'e.id as event_id', 'e.title', 'e.starts_at', 'e.location'])
            ->map(fn ($r) => ['id' => (int) $r->id, 'title' => $r->title, 'starts_at' => substr((string) $r->starts_at, 0, 10), 'location' => $r->location, 'href' => '/tiket'])
            ->values()->all();

        $popular = Event::main()->where('status', Event::PUBLISHED)->whereDate('ends_at', '>=', $today)
            ->with(['institution', 'children'])
            ->orderByDesc(DB::raw('(select count(*) from event_registrations r where r.event_id = events.id or r.event_id in (select c.id from events c where c.parent_id = events.id))'))
            ->orderByDesc('id')->limit(4)->get()
            ->map(fn ($e) => ['id' => $e->id, 'title' => $e->title, 'organizer' => $e->institution?->name, 'href' => '/events/'.($e->slug ?: $e->id)])
            ->values()->all();

        $organizers = DB::table('institutions as i')->join('events as e', 'e.institution_id', '=', 'i.id')
            ->where('i.status', 'approved')->where('e.status', Event::PUBLISHED)->whereNull('e.parent_id')
            ->groupBy('i.id', 'i.name', 'i.logo_path')->orderByDesc(DB::raw('count(*)'))->limit(12)
            ->get(['i.id', 'i.name', 'i.logo_path', DB::raw('count(*) as n')])
            ->map(fn ($r) => ['id' => (int) $r->id, 'name' => $r->name, 'logo' => $r->logo_path ? '/storage/'.$r->logo_path : null, 'events' => (int) $r->n])
            ->values()->all();

        $mineId = (int) $user->id;
        $suggest = DB::table('users as u')->where('u.role', 'user')
            ->whereNotIn('u.id', array_merge([$mineId], $followingIds))
            ->selectRaw('u.id, u.name, u.username, u.avatar, u.bio, u.city, (select count(*) from follows f where f.followed_id = u.id) as followers')
            ->orderByRaw('(select count(*) from event_registrations r1 where r1.user_id = u.id and r1.event_id in (select r2.event_id from event_registrations r2 where r2.user_id = '.$mineId.')) desc')
            ->orderByDesc('u.id')->limit(80)->get()
            ->map(fn ($u) => ['id' => (int) $u->id, 'name' => $u->name, 'username' => $u->username, 'avatar' => $u->avatar, 'bio' => $u->bio, 'city' => $u->city, 'followers' => (int) $u->followers])
            ->values()->all();

        $seed = (string) crc32($mineId.'|'.now($tz)->toDateString());
        $cand = collect($suggest);
        $shared = $cand->isEmpty() ? [] : DB::table('event_registrations as a')
            ->join('event_registrations as b', 'b.event_id', '=', 'a.event_id')
            ->where('b.user_id', $mineId)->whereIn('a.user_id', $cand->pluck('id')->all())
            ->groupBy('a.user_id')->selectRaw('a.user_id, count(distinct a.event_id) as n')->pluck('n', 'user_id')->all();
        $myCity = mb_strtolower(trim((string) $user->city));
        $suggest = $cand->map(function ($p) use ($shared, $myCity, $seed) {
            $p['_s'] = ($shared[$p['id']] ?? 0) * 3
                + ($myCity !== '' && mb_strtolower(trim((string) $p['city'])) === $myCity ? 4 : 0)
                + min(log(1 + $p['followers']), 3) * 2
                + ($p['avatar'] ? 1 : 0) + ($p['bio'] ? 1 : 0)
                + (crc32($seed.'|'.$p['id']) % 1000) / 1000 * 5;

            $n = (int) ($shared[$p['id']] ?? 0);
            $sameCity = $myCity !== '' && mb_strtolower(trim((string) $p['city'])) === $myCity;
            $p['reason'] = $n > 0
                ? ($n === 1 ? 'Satu event dengan Anda' : $n.' event yang sama dengan Anda')
                : (filled($p['bio']) ? Str::limit(trim((string) $p['bio']), 40)
                : (filled($p['username']) ? '@'.$p['username']
                : (filled($p['city']) ? trim((string) $p['city']) : null)));
            return $p;
        })->sortByDesc('_s')->take(6)->map(function ($p) {
            unset($p['_s']);

            return $p;
        })->values()->all();
        $organizers = collect($organizers)
            ->sortByDesc(fn ($o) => $o['events'] * 2 + (crc32($seed.'|o'.$o['id']) % 1000) / 1000 * 4)
            ->take(4)->values()->all();

        $socials = json_decode((string) ($user->socials ?? '[]'), true) ?: [];
        $checks = [(bool) $user->avatar, (bool) $user->bio, (bool) $user->city, (bool) $user->phone, (bool) $user->birth_date, (bool) array_filter($socials)];

        return Inertia::render('feed', [
            'me' => [
                'name' => $user->name,
                'username' => $user->username,
                'avatar' => $user->avatar,
                'pct' => (int) round(count(array_filter($checks)) / count($checks) * 100),
                'friends' => count($friendIds),
                'verified' => $user->hasVerifiedEmail(),
                'followers' => DB::table('follows')->where('followed_id', $user->id)->count(),
                'following' => count($followingIds),
            ],
            'mode' => $mode,
            'feed' => $slice,
            'paging' => ['page' => $page, 'pages' => $pages, 'total' => $total, 'size' => $per],
            'upcoming' => $upcoming,
            'votings' => $home->latestVotings(3)->map(fn ($v) => ['id' => $v['id'], 'title' => $v['title'], 'status' => $v['status']['label'], 'href' => $v['href']])->values()->all(),
            'popular' => $popular,
            'organizers' => $organizers,
            'suggest' => $suggest,
        ]);
    }
}
