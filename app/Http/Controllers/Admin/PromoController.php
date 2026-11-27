<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Promo;
use App\Support\ImageUploader;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class PromoController extends Controller
{
    public function index(): Response
    {
        $today = now(config('app.agenda_timezone', 'Asia/Jakarta'))->toDateString();

        $promos = Promo::orderBy('sort')->orderBy('id')->get()->map(function (Promo $p) use ($today) {
            $start = $p->starts_at ? substr((string) $p->starts_at, 0, 10) : null;
            $end = $p->ends_at ? substr((string) $p->ends_at, 0, 10) : null;
            if (! $p->active) {
                $status = ['key' => 'nonaktif', 'label' => 'Nonaktif'];
            } elseif ($start && $start > $today) {
                $status = ['key' => 'terjadwal', 'label' => 'Terjadwal'];
            } elseif ($end && $end < $today) {
                $status = ['key' => 'berakhir', 'label' => 'Berakhir'];
            } else {
                $status = ['key' => 'tayang', 'label' => 'Tayang'];
            }

            return [
                'id' => $p->id,
                'title' => $p->title,
                'image_url' => '/storage/'.$p->image_path,
                'url' => $p->url,
                'show_event' => $p->show_event,
                'show_tiket' => $p->show_tiket,
                'show_voting' => $p->show_voting,
                'starts_at' => $start,
                'ends_at' => $end,
                'sort' => (int) $p->sort,
                'active' => $p->active,
                'clicks' => (int) $p->clicks,
                'status' => $status,
            ];
        })->values();

        return Inertia::render('admin/promo', ['promos' => $promos]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate($this->rules(true), $this->messages());
        $this->check($request, $data);

        Promo::create([
            'title' => trim($data['title']),
            'image_path' => ImageUploader::store($request->file('image'), 'promos', 'image', 1000),
            'url' => $this->cleanUrl($data['url']),
            'show_event' => $request->boolean('show_event'),
            'show_tiket' => $request->boolean('show_tiket'),
            'show_voting' => $request->boolean('show_voting'),
            'starts_at' => $data['starts_at'] ?? null,
            'ends_at' => $data['ends_at'] ?? null,
            'sort' => (int) ($data['sort'] ?? 0),
            'active' => $request->boolean('active'),
        ]);

        return back()->with('success', 'Promo ditambahkan.');
    }

    public function update(Request $request, Promo $promo): RedirectResponse
    {
        $data = $request->validate($this->rules(false), $this->messages());
        $this->check($request, $data);

        $attrs = [
            'title' => trim($data['title']),
            'url' => $this->cleanUrl($data['url']),
            'show_event' => $request->boolean('show_event'),
            'show_tiket' => $request->boolean('show_tiket'),
            'show_voting' => $request->boolean('show_voting'),
            'starts_at' => $data['starts_at'] ?? null,
            'ends_at' => $data['ends_at'] ?? null,
            'sort' => (int) ($data['sort'] ?? 0),
            'active' => $request->boolean('active'),
        ];
        $old = null;
        if ($request->hasFile('image')) {
            $old = $promo->image_path;
            $attrs['image_path'] = ImageUploader::store($request->file('image'), 'promos', 'image', 1000);
        }
        $promo->update($attrs);
        if ($old) {
            Storage::disk('public')->delete($old);
        }

        return back()->with('success', 'Promo disimpan.');
    }

    public function toggle(Promo $promo): RedirectResponse
    {
        $promo->update(['active' => ! $promo->active]);

        return back()->with('success', $promo->active ? 'Promo diaktifkan.' : 'Promo dinonaktifkan.');
    }

    public function destroy(Promo $promo): RedirectResponse
    {
        $path = $promo->image_path;
        $promo->delete();
        if ($path) {
            Storage::disk('public')->delete($path);
        }

        return back()->with('success', 'Promo dihapus.');
    }

    private function rules(bool $creating): array
    {
        return [
            'title' => ['required', 'string', 'max:120'],
            'image' => [$creating ? 'required' : 'nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:4096'],
            'url' => ['required', 'string', 'max:500', 'regex:/^(https?:\/\/[^\s]+|\/(?!\/)[^\s]*)$/i'],
            'starts_at' => ['nullable', 'date_format:Y-m-d'],
            'ends_at' => ['nullable', 'date_format:Y-m-d'],
            'sort' => ['nullable', 'integer', 'min:0', 'max:9999'],
        ];
    }

    /** Rapikan link: spasi dibuang, skema (Http:// dst.) dijadikan huruf kecil. */
    private function cleanUrl(string $url): string
    {
        return preg_replace_callback('/^https?/i', fn ($m) => strtolower($m[0]), trim($url));
    }

    private function messages(): array
    {
        return [
            'title.required' => 'Isi judul promo (hanya untuk admin).',
            'image.required' => 'Pilih gambar promo.',
            'image.image' => 'File harus berupa gambar.',
            'image.mimes' => 'Gambar harus berformat JPG, PNG, atau WebP.',
            'image.max' => 'Ukuran gambar maksimal 4 MB.',
            'url.required' => 'Isi link tujuan promo.',
            'url.regex' => 'Link harus diawali https://, http://, atau / (halaman di dalam situs ini).',
            'starts_at.date_format' => 'Format tanggal mulai tidak valid.',
            'ends_at.date_format' => 'Format tanggal akhir tidak valid.',
        ];
    }

    private function check(Request $request, array $data): void
    {
        if (! $request->boolean('show_event') && ! $request->boolean('show_tiket') && ! $request->boolean('show_voting')) {
            throw ValidationException::withMessages(['show_event' => 'Pilih minimal satu halaman tempat promo tampil.']);
        }
        if (! empty($data['starts_at']) && ! empty($data['ends_at']) && $data['ends_at'] < $data['starts_at']) {
            throw ValidationException::withMessages(['ends_at' => 'Tanggal akhir tidak boleh sebelum tanggal mulai.']);
        }
    }
}
