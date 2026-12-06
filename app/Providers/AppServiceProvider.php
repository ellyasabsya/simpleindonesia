<?php

namespace App\Providers;

use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // Lokal memakai SQLite, yang tidak punya CONVERT_TZ milik MySQL. Daftarkan padanannya.
        if (config('database.default') === 'sqlite') {
            $convertTz = function ($dt, $from, $to) {
                if ($dt === null) {
                    return null;
                }
                try {
                    return (new \DateTimeImmutable((string) $dt, new \DateTimeZone((string) $from)))
                        ->setTimezone(new \DateTimeZone((string) $to))
                        ->format('Y-m-d H:i:s');
                } catch (\Throwable $e) {
                    return $dt;
                }
            };
            $pdo = \Illuminate\Support\Facades\DB::connection()->getPdo();
            if ($pdo instanceof \Pdo\Sqlite) {
                $pdo->createFunction('CONVERT_TZ', $convertTz, 3);
            } else {
                $pdo->sqliteCreateFunction('CONVERT_TZ', $convertTz, 3);
            }
        }

        \Inertia\Inertia::share('flash', fn () => ['success' => session('success'), 'error' => session('error')]);
        \Inertia\Inertia::share('panelPerms', fn () => request()->attributes->get('panel_perms'));
        \Inertia\Inertia::share('panelOwner', fn () => (bool) request()->attributes->get('is_owner'));
        \Inertia\Inertia::share('unread', fn () => auth()->check() ? auth()->user()->unreadNotifications()->count() : 0);
        \Inertia\Inertia::share('notifications', fn () => auth()->check()
            ? auth()->user()->notifications()->latest()->limit(10)->get()->map(fn ($n) => [
                'id' => $n->id, 'text' => $n->data['text'] ?? trim(($n->data['title'] ?? '').' — '.($n->data['message'] ?? ''), ' —'), 'url' => $n->data['url'] ?? null,
                'read' => $n->read_at !== null, 'at' => $n->created_at->toIso8601String(),
            ])->all()
            : []);
        \Inertia\Inertia::share('friends', fn () => request()->is('dashboard', 'profil') && auth()->check()
            ? DB::table('follows')->join('users', 'users.id', '=', 'follows.follower_id')
                ->where('follows.followed_id', auth()->id())->orderByDesc('follows.created_at')->limit(200)
                ->get(['users.id', 'users.name', 'users.avatar', 'users.city', 'users.username', 'follows.created_at as since'])
            : []);
        \Inertia\Inertia::share('followingList', fn () => request()->is('dashboard', 'profil') && auth()->check()
            ? DB::table('follows')->join('users', 'users.id', '=', 'follows.followed_id')
                ->where('follows.follower_id', auth()->id())->orderByDesc('follows.created_at')->limit(200)
                ->get(['users.id', 'users.name', 'users.avatar', 'users.city', 'users.username', 'follows.created_at as since'])
            : []);
        \Inertia\Inertia::share('profile', fn () => ($u = auth()->user())
            ? array_merge($u->only(['username', 'avatar', 'bio', 'city', 'phone', 'birth_date', 'created_at']), ['socials' => json_decode($u->socials ?? '[]', true) ?: (object) []])
            : null);
        \Illuminate\Support\Facades\RateLimiter::for('juri', fn (\Illuminate\Http\Request $request) => [
            \Illuminate\Cache\RateLimiting\Limit::perMinute(60)->by('juri-token:'.$request->route('token')),
            \Illuminate\Cache\RateLimiting\Limit::perMinute(300)->by('juri-ip:'.$request->ip()),
        ]);
        $this->configureDefaults();
    }

    /**
     * Configure default behaviors for production-ready applications.
     */
    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);

        DB::prohibitDestructiveCommands(
            app()->isProduction(),
        );

        Password::defaults(fn (): ?Password => app()->isProduction()
            ? Password::min(8)
                ->mixedCase()
                ->letters()
                ->numbers()
                ->symbols()
                ->uncompromised()
            : null,
        );
    }
}
