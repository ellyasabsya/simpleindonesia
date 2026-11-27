<?php

namespace App\Http\Controllers;

use App\Models\Promo;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class PromoController extends Controller
{
    /** Promo yang sedang tayang untuk satu halaman: event | tiket | voting. */
    public function data(Request $request): JsonResponse
    {
        $page = (string) $request->query('page');
        abort_unless(in_array($page, ['event', 'tiket', 'voting'], true), 404);

        $today = now(config('app.agenda_timezone', 'Asia/Jakarta'))->toDateString();
        $rows = Promo::where('active', true)
            ->where('show_'.$page, true)
            ->where(fn ($q) => $q->whereNull('starts_at')->orWhereDate('starts_at', '<=', $today))
            ->where(fn ($q) => $q->whereNull('ends_at')->orWhereDate('ends_at', '>=', $today))
            ->orderBy('sort')->orderBy('id')
            ->get(['id', 'title', 'image_path']);

        return response()->json($rows->map(fn (Promo $p) => [
            'id' => $p->id,
            'title' => $p->title,
            'image' => '/storage/'.$p->image_path,
            'href' => '/promo/'.$p->id.'/klik',
        ])->values())->header('Cache-Control', 'no-store');
    }

    /** Hitung klik lalu arahkan ke link promo. */
    public function click(Promo $promo): RedirectResponse
    {
        abort_unless($promo->active, 404);
        $promo->increment('clicks');

        return str_starts_with($promo->url, '/') ? redirect($promo->url) : redirect()->away($promo->url);
    }
}
