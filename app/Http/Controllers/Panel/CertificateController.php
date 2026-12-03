<?php

namespace App\Http\Controllers\Panel;

use App\Models\Certificate;
use App\Models\CertificateEvent;
use App\Models\CertificateRecipient;
use App\Models\Event;
use App\Support\CertificateCategories;
use App\Support\CertificateRecipients;
use App\Support\Judging;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Inertia\Response;

/**
 * Sertifikat Digital (Tahap 3): statistik, daftar penerima, riwayat. Hanya membaca.
 * Penerbitan, desain, PDF, notifikasi dan verifikasi menyusul di tahap berikutnya.
 */
class CertificateController extends EventScopedController
{
    private const APPROVED = ['terdaftar'];

    private const PER_PAGE = 25;

    public function index(Request $request, Event $event): Response
    {
        $this->guard($request, $event);

        $category = (string) $request->query('kategori', 'peserta');
        $awardPick = null;
        if (str_starts_with($category, 'award:')) {
            $awardPick = trim(substr($category, 6));
            $category = 'khusus';
        } elseif (! CertificateCategories::valid($category)) {
            $category = 'peserta';
        }
        $search = trim((string) $request->query('cari', ''));

        $issued = Certificate::where('event_id', $event->id)
            ->orderByDesc('revision')
            ->get(['id', 'category', 'recipient_key', 'status', 'revision', 'certificate_number', 'issued_at', 'revoked_at'])
            ->unique(fn ($c) => $c->category.'|'.$c->recipient_key)
            ->keyBy(fn ($c) => $c->category.'|'.$c->recipient_key);

        $all = CertificateRecipients::all($event);

        // Kategori buatan sendiri = penerima manual kategori 'khusus' dengan judul penghargaan.
        $manualIds = $all->where('category', 'khusus')
            ->filter(fn ($r) => str_starts_with($r['key'], 'manual:'))
            ->map(fn ($r) => (int) substr($r['key'], 7))
            ->all();
        $titles = $manualIds ? CertificateRecipient::whereIn('id', $manualIds)->pluck('award_title', 'id') : collect();
        $all = $all->map(function ($r) use ($titles) {
            $t = null;
            if ($r['category'] === 'khusus' && str_starts_with($r['key'], 'manual:')) {
                $t = trim((string) ($titles[(int) substr($r['key'], 7)] ?? ''));
            }
            $r['award_title'] = ($t !== null && $t !== '') ? $t : null;

            return $r;
        });
        $awardTitles = $all->pluck('award_title')->filter()->unique()->sort()->values();
        if ($awardPick !== null && ! $awardTitles->contains($awardPick)) {
            $awardPick = null;
            $category = 'peserta';
        }

        // Statistik per kategori
        $counts = [];
        foreach (CertificateCategories::keys() as $key) {
            $rows = $all->where('category', $key)
                ->filter(fn ($r) => $key !== 'khusus' || empty($r['award_title']));
            $statuses = $rows->map(fn ($r) => $issued->get($key.'|'.$r['key'])?->status ?? 'belum');
            $counts[] = [
                'key' => $key,
                'label' => CertificateCategories::label($key),
                'total' => $rows->count(),
                'issued' => $statuses->filter(fn ($s) => $s === Certificate::ISSUED)->count(),
                'revoked' => $statuses->filter(fn ($s) => $s === Certificate::REVOKED)->count(),
                'manual' => in_array($key, CertificateCategories::MANUAL, true),
            ];
        }

        foreach ($awardTitles as $t) {
            $aRows = $all->where('category', 'khusus')->filter(fn ($r) => ($r['award_title'] ?? null) === $t);
            $aStatuses = $aRows->map(fn ($r) => $issued->get('khusus|'.$r['key'])?->status ?? 'belum');
            $counts[] = [
                'key' => 'award:'.$t,
                'label' => $t,
                'total' => $aRows->count(),
                'issued' => $aStatuses->filter(fn ($s) => $s === Certificate::ISSUED)->count(),
                'revoked' => $aStatuses->filter(fn ($s) => $s === Certificate::REVOKED)->count(),
                'manual' => true,
            ];
        }

        $stats = [
            'recipients' => $all->count(),
            'issued' => $issued->where('status', Certificate::ISSUED)->count(),
            'pending' => $issued->whereIn('status', [Certificate::PENDING, Certificate::FAILED])->count(),
            'revoked' => $issued->where('status', Certificate::REVOKED)->count(),
        ];
        $stats['waiting'] = max(0, $stats['recipients'] - $issued->count());

        // Daftar penerima kategori terpilih (cari + halaman)
        $rows = $all->where('category', $category)
            ->filter(fn ($r) => $awardPick !== null
                ? ($r['award_title'] ?? null) === $awardPick
                : ($category !== 'khusus' || empty($r['award_title'])))
            ->when($search !== '', fn (Collection $c) => $c->filter(
                fn ($r) => str_contains(mb_strtolower($r['name'].' '.$r['code']), mb_strtolower($search))
            ))
            ->sortBy(fn ($r) => mb_strtolower($r['name']))
            ->values();

        $perPage = in_array((int) $request->query('per', 10), [10, 25, 50], true) ? (int) $request->query('per', 10) : 10;
        $page = max(1, (int) $request->query('halaman', 1));
        $pages = max(1, (int) ceil($rows->count() / $perPage));
        $page = min($page, $pages);

        $list = $rows->slice(($page - 1) * $perPage, $perPage)->values()->map(function ($r) use ($issued, $category, $awardPick) {
            $c = $issued->get($category.'|'.$r['key']);

            return [
                'key' => $r['key'],
                'name' => $r['name'],
                'code' => $r['code'],
                'source' => $r['source'],
                'detail' => $awardPick !== null ? null : ($r['detail'] ?? null),
                'status' => $c?->status ?? 'belum',
                'number' => $c?->certificate_number,
                'issued_at' => $c?->issued_at?->toIso8601String(),
            ];
        })->all();

        $history = CertificateEvent::query()
            ->leftJoin('certificates as c', 'c.id', '=', 'certificate_events.certificate_id')
            ->where('certificate_events.event_id', $event->id)
            ->orderByDesc('certificate_events.id')
            ->limit(30)
            ->get(['certificate_events.action', 'certificate_events.created_at', 'c.recipient_name', 'c.category', 'c.certificate_number'])
            ->map(fn ($h) => [
                'action' => $h->action,
                'at' => $h->created_at?->toIso8601String(),
                'name' => $h->recipient_name ?? '-',
                'category' => $h->category ? CertificateCategories::label((string) $h->category) : '-',
                'number' => $h->certificate_number,
            ])->all();

        return $this->render('panel/events/certificates', $event, [
            'kind' => $event->category ?: (($event->competition_type || $event->children()->exists()) ? 'perlombaan' : 'umum'),
            'stats' => $stats,
            'categories' => $counts,
            'active' => $awardPick !== null ? 'award:'.$awardPick : $category,
            'search' => $search,
            'recipients' => $list,
            'paging' => ['page' => $page, 'pages' => $pages, 'total' => $rows->count(), 'per' => $perPage],
            'history' => $history,
        ]);
    }

    /** Halaman "Sertifikat Saya" sementara (diganti penuh di Tahap 7): hanya milik akun yang masuk. */
    public function mine(Request $request)
    {
        $items = Certificate::where('user_id', $request->user()->id)
            ->where('status', Certificate::ISSUED)
            ->with('event:id,title')
            ->orderByDesc('issued_at')
            ->get()
            ->map(fn ($c) => [
                'event' => $c->event?->title ?? '-',
                'label' => 'Sertifikat '.$c->categoryLabel(),
                'name' => $c->recipient_name,
                'url' => null,
            ])->all();

        return view('certificates.mine', ['items' => $items]);
    }

    /* ---------------------------------------------------------------- guard */

    private function guard(Request $request, Event $event): void
    {
        $inst = $request->attributes->get('institution');
        abort_unless($inst && $event->institution_id === $inst->id, 404);
        abort_if($event->parent_id, 404);
        abort_unless(
            $event->status === Event::PUBLISHED && in_array('sertifikat', $event->menus(), true),
            403,
            'Fitur ini tidak termasuk dalam paket event Anda.'
        );
    }

}
