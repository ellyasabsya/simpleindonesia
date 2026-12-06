<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class FollowController extends Controller
{
    public function toggle(Request $request, User $user): RedirectResponse
    {
        $me = $request->user();
        abort_if((int) $me->id === (int) $user->id, 403);

        $row = DB::table('follows')->where('follower_id', $me->id)->where('followed_id', $user->id);
        if ($row->exists()) {
            $row->delete();
            self::syncFriendship((int) $me->id, (int) $user->id);
        } else {
            self::follow($me, $user);
        }

        return back();
    }

    /** Ikuti satu arah. Mengembalikan true bila baru mengikuti. */
    public static function follow(User $me, User $user): bool
    {
        $added = DB::table('follows')->insertOrIgnore(['follower_id' => $me->id, 'followed_id' => $user->id, 'created_at' => now(), 'updated_at' => now()]) > 0;
        self::syncFriendship((int) $me->id, (int) $user->id);
        if ($added) {
            try {
                $user->notify(new \App\Notifications\FriendAdded($me));
            } catch (\Throwable $e) {
                report($e);
            }
        }

        return $added;
    }

    /** Teman = saling mengikuti. Catatan friendships dijaga mengikuti follows. */
    public static function syncFriendship(int $a, int $b): void
    {
        $ab = DB::table('follows')->where('follower_id', $a)->where('followed_id', $b)->exists();
        $ba = DB::table('follows')->where('follower_id', $b)->where('followed_id', $a)->exists();
        if ($ab && $ba) {
            foreach ([[$a, $b], [$b, $a]] as [$x, $y]) {
                DB::table('friendships')->insertOrIgnore(['user_id' => $x, 'friend_id' => $y, 'status' => 'accepted', 'created_at' => now(), 'updated_at' => now()]);
                DB::table('friendships')->where('user_id', $x)->where('friend_id', $y)->update(['status' => 'accepted']);
            }
        } else {
            DB::table('friendships')
                ->where(fn ($q) => $q->where('user_id', $a)->where('friend_id', $b))
                ->orWhere(fn ($q) => $q->where('user_id', $b)->where('friend_id', $a))
                ->delete();
        }
    }
}
