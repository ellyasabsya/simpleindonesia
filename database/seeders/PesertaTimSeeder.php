<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/** Data uji: mengisi SEMUA slot tim yang sudah disetujui dengan peserta palsu (email @seed.test). */
class PesertaTimSeeder extends Seeder
{
    public function run(): void
    {
        DB::table('team_invitations')->where('email', 'like', '%@seed.test')->delete();

        $teams = DB::table('registration_teams as t')
            ->join('event_registrations as r', 'r.id', '=', 't.event_registration_id')
            ->join('events as c', 'c.id', '=', 'r.event_id')
            ->where('t.status', 'terdaftar')
            ->where('c.competition_type', 'team')
            ->orderBy('t.id')
            ->get(['t.id', 't.name', 't.participant_category_id as cat', 'r.event_id', 'r.user_id as owner', 'c.team_size']);

        if ($teams->isEmpty()) {
            $this->command->warn('Tidak ada tim berstatus terdaftar. Setujui tim dulu di panel.');

            return;
        }

        foreach ($teams as $t) {
            $size = max(1, (int) $t->team_size);
            $cat = (int) ($t->cat ?? 0);

            // Undangan "menunggu" milik email asli dihapus supaya slotnya bisa diisi penuh
            DB::table('team_invitations')->where('registration_team_id', $t->id)->where('status', 'menunggu')->delete();
            $busy = DB::table('team_invitations')->where('registration_team_id', $t->id)->where('status', 'diterima')->pluck('slot')->all();

            for ($slot = 1; $slot <= $size; $slot++) {
                if (in_array($slot, $busy, true)) {
                    continue;
                }
                $email = 'peserta'.$t->id.'s'.$slot.'@seed.test';
                $user = DB::table('users')->where('email', $email)->first();
                $uid = $user->id ?? DB::table('users')->insertGetId([
                    'name' => 'Peserta '.Str::title($t->name).' '.$slot,
                    'email' => $email,
                    'password' => Hash::make('password'),
                    'email_verified_at' => now(),
                    'phone' => '0812000'.str_pad((string) ($t->id * 10 + $slot), 5, '0', STR_PAD_LEFT),
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);

                DB::table('team_invitations')->insert([
                    'registration_team_id' => $t->id,
                    'event_id' => $t->event_id,
                    'participant_category_id' => $cat,
                    'slot' => $slot,
                    'email' => $email,
                    'user_id' => $uid,
                    'token' => Str::random(48),
                    'status' => 'diterima',
                    'invited_by' => $t->owner,
                    'accepted_at' => now(),
                    'active_key' => 't'.$t->id.'s'.$slot,
                    'person_key' => 'e'.$t->event_id.'c'.$cat.':'.$email,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }

            $m = [];
            $acc = DB::table('team_invitations as i')->join('users as u', 'u.id', '=', 'i.user_id')
                ->where('i.registration_team_id', $t->id)->where('i.status', 'diterima')
                ->orderBy('i.slot')->get(['i.slot', 'u.name', 'u.phone']);
            for ($n = 0; $n < $size; $n++) {
                $m[$n] = ['name' => '', 'phone' => ''];
            }
            foreach ($acc as $a) {
                $m[$a->slot - 1] = ['name' => (string) $a->name, 'phone' => (string) $a->phone];
            }
            DB::table('registration_teams')->where('id', $t->id)->update(['members' => json_encode(array_values($m), JSON_UNESCAPED_UNICODE), 'updated_at' => now()]);

            $this->command->info('Tim #'.$t->id.' ('.$t->name.'): '.$acc->count().' / '.$size.' terisi');
        }

        // Uji pengaman: peserta tim A dimasukkan ke tim B (lomba + kategori sama), dengan slot dan active_key berbeda
        $a = $teams->first();
        $b = $teams->first(fn ($x) => $x->id !== $a->id && $x->event_id === $a->event_id && (int) ($x->cat ?? 0) === (int) ($a->cat ?? 0));
        if ($b) {
            $email = 'peserta'.$a->id.'s2@seed.test';
            try {
                DB::table('team_invitations')->insert([
                    'registration_team_id' => $b->id, 'event_id' => $b->event_id, 'participant_category_id' => (int) ($b->cat ?? 0),
                    'slot' => 99, 'email' => $email, 'token' => Str::random(48), 'status' => 'menunggu',
                    'active_key' => 'uji-'.Str::random(8), 'person_key' => 'e'.$b->event_id.'c'.(int) ($b->cat ?? 0).':'.$email,
                    'created_at' => now(), 'updated_at' => now(),
                ]);
                $this->command->error('MASALAH: email sama lolos masuk dua tim di lomba dan kategori yang sama.');
                DB::table('team_invitations')->where('slot', 99)->delete();
            } catch (UniqueConstraintViolationException $e) {
                $this->command->info('OK: pengaman database menolak peserta ganda di lomba + kategori yang sama.');
            }
        } else {
            $this->command->warn('Tidak ada dua tim di lomba + kategori yang sama, uji peserta ganda dilewati.');
        }
    }
}
