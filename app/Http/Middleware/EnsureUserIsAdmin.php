<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserIsAdmin
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user || ! $user->isAdmin()) {
            abort(403, 'Hanya admin yang boleh mengakses halaman ini.');
        }
        if (! $user->canAccessAdminPath($request->path())) {
            abort(403, 'Anda tidak punya akses ke menu ini.');
        }

        return $next($request);
    }
}
