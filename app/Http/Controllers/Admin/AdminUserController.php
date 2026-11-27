<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class AdminUserController extends Controller
{
    public function index(Request $request): Response
    {
        $admins = User::where('role', 'admin')->orderBy('name')->get()->map(fn (User $u) => [
            'id' => $u->id,
            'name' => $u->name,
            'email' => $u->email,
            'is_super' => $u->isSuperAdmin(),
            'is_self' => $u->id === $request->user()->id,
            'full' => $u->admin_permissions === null,
            'permissions' => $u->admin_permissions ?? [],
        ])->values();

        return Inertia::render('admin/kelola-admin', ['admins' => $admins]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email:rfc', 'max:150'],
        ] + $this->accessRules($request), $this->messages());

        $email = strtolower(trim($data['email']));
        $perms = $this->perms($request, $data);
        $user = User::whereRaw('lower(email) = ?', [$email])->first();

        if ($user) {
            if ($user->isAdmin()) {
                throw ValidationException::withMessages(['email' => 'Akun ini sudah menjadi admin.']);
            }
            $user->forceFill(['role' => 'admin', 'admin_permissions' => $perms])->save();

            return back()->with('success', $user->email.' dijadikan admin. Akun ini sudah terdaftar, jadi kata sandi lamanya tetap berlaku.');
        }

        $new = new User();
        $new->forceFill([
            'name' => \Illuminate\Support\Str::title(str_replace(['.', '_', '-'], ' ', \Illuminate\Support\Str::before($email, '@'))),
            'email' => $email,
            'password' => \Illuminate\Support\Str::random(40),
            'role' => 'admin',
            'admin_permissions' => $perms,
            'email_verified_at' => now(),
        ])->save();

        return back()->with('success', $this->sendLink($new, 'Admin baru ditambahkan. '));
    }

    /** Kirim ulang link untuk mengatur kata sandi. */
    public function invite(User $user): RedirectResponse
    {
        abort_unless($user->isAdmin(), 404);
        if ($user->isSuperAdmin()) {
            throw ValidationException::withMessages(['password' => 'Kata sandi admin utama diubah lewat form Ubah kata sandi Anda.']);
        }

        return back()->with('success', $this->sendLink($user));
    }

    private function sendLink(User $user, string $prefix = ''): string
    {
        try {
            $status = \Illuminate\Support\Facades\Password::sendResetLink(['email' => $user->email]);
            if ($status === \Illuminate\Support\Facades\Password::RESET_LINK_SENT) {
                return $prefix.'Link untuk mengatur kata sandi dikirim ke '.$user->email.'.';
            }
            if ($status === \Illuminate\Support\Facades\Password::RESET_THROTTLED) {
                return $prefix.'Link baru saja dikirim. Tunggu semenit sebelum mengirim ulang.';
            }
        } catch (\Throwable $e) {
            report($e);
        }

        return $prefix.'Email belum terkirim. Gunakan tombol Reset kata sandi, atau minta orangnya masuk dengan Google.';
    }

    public function update(Request $request, User $user): RedirectResponse
    {
        abort_unless($user->isAdmin(), 404);
        if ($user->isSuperAdmin()) {
            throw ValidationException::withMessages(['permissions' => 'Admin utama selalu punya akses penuh.']);
        }

        $data = $request->validate($this->accessRules($request), $this->messages());
        $user->forceFill(['admin_permissions' => $this->perms($request, $data)])->save();

        return back()->with('success', 'Hak akses disimpan.');
    }

    /** Cabut peran admin. Akun dan datanya tetap ada sebagai pengguna biasa. */
    public function destroy(Request $request, User $user): RedirectResponse
    {
        abort_unless($user->isAdmin(), 404);
        if ($user->isSuperAdmin()) {
            throw ValidationException::withMessages(['hapus' => 'Admin utama tidak bisa dihapus.']);
        }
        if ($user->id === $request->user()->id) {
            throw ValidationException::withMessages(['hapus' => 'Anda tidak bisa menghapus akun Anda sendiri.']);
        }

        $user->forceFill(['role' => 'user', 'admin_permissions' => null])->save();

        return back()->with('success', 'Akses admin dicabut. Akun tetap ada sebagai pengguna biasa.');
    }

    /** Admin utama mengubah kata sandinya sendiri. */
    public function password(Request $request): RedirectResponse
    {
        abort_unless($request->user()->isSuperAdmin(), 403);

        $data = $request->validate([
            'current_password' => ['required', 'current_password'],
            'password' => ['required', 'string', 'min:8', 'max:100', 'confirmed', 'different:current_password'],
        ], [
            'current_password.required' => 'Isi kata sandi lama.',
            'current_password.current_password' => 'Kata sandi lama salah.',
            'password.required' => 'Isi kata sandi baru.',
            'password.min' => 'Kata sandi baru minimal 8 karakter.',
            'password.confirmed' => 'Konfirmasi kata sandi tidak sama.',
            'password.different' => 'Kata sandi baru harus berbeda dari yang lama.',
        ]);

        $request->user()->forceFill(['password' => $data['password']])->save();

        return back()->with('success', 'Kata sandi Anda diperbarui.');
    }

    /** Admin utama mengatur ulang kata sandi admin lain. */
    public function resetPassword(Request $request, User $user): RedirectResponse
    {
        abort_unless($user->isAdmin(), 404);
        if ($user->isSuperAdmin()) {
            throw ValidationException::withMessages(['password' => 'Kata sandi admin utama diubah lewat form Ubah kata sandi Anda.']);
        }

        $data = $request->validate([
            'password' => ['required', 'string', 'min:8', 'max:100'],
        ], [
            'password.required' => 'Isi kata sandi baru.',
            'password.min' => 'Kata sandi baru minimal 8 karakter.',
        ]);

        $user->forceFill(['password' => $data['password']])->save();

        return back()->with('success', 'Kata sandi '.$user->email.' diatur ulang.');
    }

    private function accessRules(Request $request): array
    {
        return [
            'full' => ['boolean'],
            'permissions' => [Rule::requiredIf(! $request->boolean('full')), 'array'],
            'permissions.*' => ['string', 'regex:#^/admin/[a-z0-9-]+$#'],
        ];
    }

    private function perms(Request $request, array $data): ?array
    {
        if ($request->boolean('full')) {
            return null;
        }

        return array_values(array_unique(array_filter(
            $data['permissions'] ?? [],
            fn ($p) => $p !== '/admin/kelola-admin',
        )));
    }

    private function messages(): array
    {
        return [
            'email.required' => 'Isi email admin.',
            'email.email' => 'Format email tidak valid.',
            'password.min' => 'Kata sandi minimal 8 karakter.',
            'permissions.required' => 'Pilih minimal satu menu, atau centang Akses penuh.',
            'permissions.*.regex' => 'Menu tidak valid.',
        ];
    }
}
