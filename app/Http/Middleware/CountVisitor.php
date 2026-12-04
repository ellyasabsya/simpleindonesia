<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

class CountVisitor
{
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        try {
            $this->count($request, $response);
        } catch (\Throwable $e) {
            report($e);
        }

        return $response;
    }

    private function count(Request $request, Response $response): void
    {
        $now = now('Asia/Jakarta');
        $saved = $request->cookie('simple_vid');
        $id = is_string($saved) && $saved !== ''
            ? $saved
            : hash_hmac('sha256', $request->ip().'|'.$request->userAgent(), config('app.key'));
        $hash = hash_hmac('sha256', $now->format('Y-m').'|'.$id, config('app.key'));

        if ($request->user()?->isAdmin() || $request->session()->has('admin_view_user')) {
            DB::table('daily_visitors')->where('visitor_hash', $hash)->delete();
            $response->headers->setCookie(cookie('simple_skip_stats', '1', 525600));

            return;
        }

        $agent = strtolower((string) $request->userAgent());

        if ($request->cookie('simple_skip_stats')
            || ! $request->isMethod('GET')
            || $response->getStatusCode() !== 200
            || $request->is('admin', 'admin/*', 'up')
            || $request->headers->has('X-Inertia-Partial-Data')
            || $request->headers->get('Purpose') === 'prefetch'
            || $agent === ''
            || preg_match('/bot|crawl|spider|curl|wget|python|monitor|headless|facebookexternalhit/', $agent)) {
            return;
        }

        if (! $response->headers->has('X-Inertia')
            && ! str_contains((string) $response->headers->get('Content-Type'), 'text/html')) {
            return;
        }

        $row = ['day' => $now->toDateString(), 'visitor_hash' => $hash];
        DB::table('daily_visitors')->insertOrIgnore($row);
        DB::table('daily_visitors')->where($row)->increment('views');
        $response->headers->setCookie(cookie('simple_vid', $id, 525600));
    }
}
