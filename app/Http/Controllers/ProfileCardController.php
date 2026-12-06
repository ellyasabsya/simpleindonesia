<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class ProfileCardController extends Controller
{
    public function __invoke(Request $request, string $key)
    {
        $person = User::where('username', $key)->when(ctype_digit($key), fn ($q) => $q->orWhere('id', $key))->firstOrFail();
        $me = $request->user();

        return response()->json([
            'id' => (int) $person->id,
            'name' => $person->name,
            'username' => (string) $person->username,
            'avatar' => $person->avatar,
            'bio' => filled($person->bio) ? Str::limit(trim((string) $person->bio), 140) : null,
            'city' => filled($person->city) ? trim((string) $person->city) : null,
            'followers' => DB::table('follows')->where('followed_id', $person->id)->count(),
            'following' => DB::table('follows')->where('follower_id', $me->id)->where('followed_id', $person->id)->exists(),
            'isMe' => $me->id === $person->id,
        ]);
    }
}
