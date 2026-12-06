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
        } else {
            DB::table('follows')->insertOrIgnore(['follower_id' => $me->id, 'followed_id' => $user->id, 'created_at' => now(), 'updated_at' => now()]);
        }

        return back();
    }
}
