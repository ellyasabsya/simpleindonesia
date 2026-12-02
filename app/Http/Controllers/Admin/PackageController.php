<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Package;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class PackageController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/paket', [
            'packages' => Package::orderBy('sort_order')->orderBy('id')->get(),
            'fee_applies' => \App\Models\Setting::onlineFeeApplies(),
            'catalog' => [
                'modules' => config('features.modules'),
                'groups' => config('features.groups'),
                'features' => config('features.features'),
                'payment_types' => config('features.payment_types'),
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $this->validated($request);
        $data['slug'] = $this->uniqueSlug($data['name']);
        $data['sort_order'] = (int) Package::max('sort_order') + 1;

        Package::create($data);

        return back()->with('success', 'Paket berhasil ditambahkan.');
    }

    public function update(Request $request, Package $package): RedirectResponse
    {
        $data = $this->validated($request);

        if ($data['name'] !== $package->name) {
            $data['slug'] = $this->uniqueSlug($data['name'], $package->id);
        }

        $package->update($data);

        return back()->with('success', 'Paket berhasil diperbarui.');
    }

    public function destroy(Package $package): RedirectResponse
    {
        // Setelah tabel event ada, paket yang sudah dipakai hanya boleh dinonaktifkan.
        $package->delete();

        return back()->with('success', 'Paket berhasil dihapus.');
    }

    private function validated(Request $request): array
    {
        $catalog = config('features');

        $data = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'payment_type' => ['required', 'in:'.implode(',', array_keys($catalog['payment_types']))],
            'share_percent' => ['nullable', 'required_if:payment_type,revenue_share', 'numeric', 'min:0', 'max:100'],
            'price' => ['nullable', 'required_if:payment_type,upfront', 'integer', 'min:0'],
            'modules' => ['array'],
            'modules.*' => ['in:'.implode(',', array_keys($catalog['modules']))],
            'features' => ['array'],
            'features.*' => ['in:'.implode(',', array_keys($catalog['features']))],
            'description' => ['nullable', 'string', 'max:500'],
            'badge' => ['nullable', 'string', 'max:40'],
            'kicker' => ['nullable', 'string', 'max:60'],
            'is_featured' => ['boolean'],
            'is_active' => ['boolean'],
            'event_type' => ['sometimes', 'in:single,series'],
            'included_sub_events' => ['nullable', 'integer', 'min:0', 'max:50'],
            'max_participant_categories' => ['nullable', 'integer', 'min:1', 'max:100'],
            'extra_sub_event_price' => ['nullable', 'integer', 'min:0'],
            'assessment_addon_price' => ['nullable', 'integer', 'min:0'],
            'certificate_addon_price' => ['nullable', 'integer', 'min:0'],
            'custom_addons' => ['nullable', 'array', 'max:20'],
            'custom_addons.*.key' => ['nullable', 'string', 'max:60'],
            'custom_addons.*.label' => ['required', 'string', 'max:60'],
            'custom_addons.*.hint' => ['nullable', 'string', 'max:160'],
            'custom_addons.*.price' => ['required', 'integer', 'min:0'],
            'custom_addons.*.unit' => ['required', 'in:once,per_event'],
            'custom_addons.*.features' => ['nullable', 'array'],
            'custom_addons.*.features.*' => ['in:'.implode(',', array_keys($catalog['features']))],
        ], [
            'name.required' => 'Nama paket wajib diisi.',
            'share_percent.required_if' => 'Persentase bagi hasil wajib diisi.',
            'price.required_if' => 'Harga paket wajib diisi.',
        ]);

        // Pengaman: harga add-on hanya boleh aktif kalau fitur & menunya benar-benar ada.
        foreach (config('addons') as $def) {
            $col = $def['price_column'];
            if (! empty($def['legacy']) || ($data[$col] ?? null) === null) {
                continue;
            }
            foreach ($def['features'] as $f) {
                if (empty($catalog['features'][$f]['menu'])) {
                    throw \Illuminate\Validation\ValidationException::withMessages([
                        $col => "Add-on {$def['label']} belum terhubung ke menu ($f). Harga tidak bisa diaktifkan.",
                    ]);
                }
            }
        }

        $custom = null;
        if ($request->has('custom_addons')) {
            $custom = [];
            $used = [];
            foreach ((array) ($data['custom_addons'] ?? []) as $a) {
                $fx = array_values(array_unique((array) ($a['features'] ?? [])));
                foreach ($fx as $f) {
                    if (empty($catalog['features'][$f]['menu'])) {
                        throw \Illuminate\Validation\ValidationException::withMessages([
                            'custom_addons' => "Add-on {$a['label']}: fitur $f belum terhubung ke menu.",
                        ]);
                    }
                }
                $key = (string) ($a['key'] ?? '');
                if (! preg_match('/^x_[a-z0-9_]{1,40}$/', $key)) {
                    $key = 'x_'.(Str::slug($a['label'], '_') ?: 'addon');
                }
                $base = $key;
                $i = 2;
                while (in_array($key, $used, true)) {
                    $key = $base.'_'.$i++;
                }
                $used[] = $key;
                $custom[] = [
                    'key' => $key,
                    'label' => trim($a['label']),
                    'hint' => trim((string) ($a['hint'] ?? '')),
                    'price' => (int) $a['price'],
                    'unit' => $a['unit'],
                    'features' => $fx,
                ];
            }
        }

        $modules = array_values($data['modules'] ?? []);

        // Fitur grup non-umum hanya sah kalau modulnya dicentang
        $features = collect($data['features'] ?? [])
            ->filter(fn ($key) => in_array($catalog['features'][$key]['group'], array_merge(['umum'], $modules), true))
            ->values()
            ->all();

        return [
            'name' => $data['name'],
            'payment_type' => $data['payment_type'],
            'share_percent' => $data['payment_type'] === 'revenue_share' ? $data['share_percent'] : null,
            'price' => $data['payment_type'] === 'upfront' ? $data['price'] : null,
            'modules' => $modules,
            'features' => $features,
            'description' => $data['description'] ?? null,
            'is_active' => $data['is_active'] ?? true,
            ...($custom !== null ? ['custom_addons' => $custom] : []),
            // hanya kolom add-on yang benar-benar dikirim form; yang tidak dikirim (misal form mobile) tidak disentuh
            ...(array_key_exists('event_type', $data) ? [
                'event_type' => $data['event_type'],
                'included_sub_events' => (int) ($data['included_sub_events'] ?? 0),
            ] : []),
            ...array_intersect_key($data, array_flip(['max_participant_categories', 'extra_sub_event_price', 'assessment_addon_price', 'certificate_addon_price'])),
        ];
    }

    private function uniqueSlug(string $name, ?int $ignoreId = null): string
    {
        $base = Str::slug($name) ?: 'paket';
        $slug = $base;
        $i = 2;

        while (Package::where('slug', $slug)->when($ignoreId, fn ($q) => $q->where('id', '!=', $ignoreId))->exists()) {
            $slug = $base.'-'.$i++;
        }

        return $slug;
    }
}
