<?php

namespace App\Models;

use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

class User extends Authenticatable implements MustVerifyEmail
{

    /** Email selalu disimpan huruf kecil tanpa spasi: satu orang, satu akun. */
    public function setEmailAttribute($value): void
    {
        $this->attributes['email'] = is_string($value) ? mb_strtolower(trim($value)) : $value;
    }
    use HasFactory, Notifiable;

    /** Admin utama: selalu akses penuh dan satu-satunya yang boleh mengelola admin lain. */
    public const SUPER_ADMIN_EMAIL = 'simpleindonesia26@gmail.com';

    protected $fillable = ['name', 'email', 'password', 'role', 'phone', 'institution'];

    protected $hidden = ['password', 'remember_token', 'withdrawal_pin', 'pin_attempts', 'pin_locked_until', 'two_factor_secret', 'two_factor_recovery_codes'];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'admin_permissions' => 'array',
        ];
    }

    public function institutions(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(Institution::class);
    }

    public function isAdmin(): bool
    {
        return $this->role === 'admin';
    }

    public function isSuperAdmin(): bool
    {
        return $this->isAdmin() && strtolower((string) $this->email) === self::SUPER_ADMIN_EMAIL;
    }

    /** Boleh membuka path admin ini? null pada admin_permissions = akses penuh. */
    public function canAccessAdminPath(string $path): bool
    {
        if (! $this->isAdmin()) {
            return false;
        }
        if ($this->isSuperAdmin()) {
            return true;
        }

        $path = '/'.ltrim($path, '/');
        if ($path === '/admin' || str_starts_with($path, '/admin/notifications')) {
            return true;
        }
        if (str_starts_with($path, '/admin/kelola-admin')) {
            return false;
        }
        if ($this->admin_permissions === null) {
            return true;
        }

        // Rute yang berada di bawah menu lain.
        foreach (['/admin/penarikan' => '/admin/pendapatan', '/admin/tiket' => '/admin/pesanan-tiket'] as $from => $to) {
            if (str_starts_with($path, $from)) {
                $path = $to.substr($path, strlen($from));
                break;
            }
        }

        foreach ((array) $this->admin_permissions as $href) {
            if ($path === $href || str_starts_with($path, $href.'/') || str_starts_with($path, $href.'-')) {
                return true;
            }
        }

        return false;
    }
}
