<?php

namespace App\Http\Controllers;

use App\Models\UserMap;
use App\Services\CryptoService;
use App\Services\SynapseClient;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class AuthController extends Controller
{
    public function matrixToken(Request $req)
    {
        $user = $req->attributes->get('user');
        $platformId = $user['id'];
        $displayName = $user['displayName'] ?? $user['id'];

        $server = env('SYNAPSE_SERVER_NAME', 'localhost');
        $localpart = env('MATRIX_USER_NS', 'owapp') . '_' . $platformId;
        $mxUserId = "@{$localpart}:{$server}";

        $crypto = new CryptoService(env('ENCRYPTION_KEY'));
        $syn = new SynapseClient(env('SYNAPSE_BASE_URL'));

        $map = UserMap::find($platformId);
        if (!$map) {
            $password = Str::random(32);
            $syn->adminCreateUser($mxUserId, $password, $displayName);
            $enc = $crypto->encrypt($password);
            $map = UserMap::create([
                'platform_user_id' => $platformId,
                'mx_user_id' => $mxUserId,
                'mx_password_enc' => $enc,
                'display_name' => $displayName,
            ]);
        }
        $password = $crypto->decrypt($map->mx_password_enc);
        $token = $syn->loginWithPassword($mxUserId, $password);

        return response()->json([ 'accessToken' => $token, 'mxUserId' => $mxUserId ]);
    }
}
