<?php

namespace App\Services;

use GuzzleHttp\Client;
use Illuminate\Support\Str;

class SynapseClient
{
    private Client $http;
    private string $base;

    public function __construct(string $baseUrl)
    {
        $this->base = rtrim($baseUrl, '/');
        $this->http = new Client([ 'base_uri' => $this->base, 'timeout' => 10 ]);
    }

    // -------- Admin --------

    public function adminCreateUser(string $mxUserId, string $password, ?string $displayName = null): void
    {
        $this->http->request('PUT', '/_synapse/admin/v2/users/'.rawurlencode($mxUserId), [
            'headers' => [ 'Authorization' => 'Bearer '.env('MODERATOR_ACCESS_TOKEN') ],
            'json' => [
                'password' => $password,
                'displayname' => $displayName,
                'admin' => false,
                'deactivated' => false
            ]
        ]);
    }

    // -------- Client --------

    public function loginWithPassword(string $user, string $password): string
    {
        $res = $this->http->request('POST', '/_matrix/client/v3/login', [
            'json' => [
                'type' => 'm.login.password',
                'identifier' => ['type' => 'm.id.user', 'user' => $user],
                'password' => $password
            ]
        ]);
        $j = json_decode((string)$res->getBody(), true);
        return $j['access_token'];
    }

    public function whoami(string $accessToken): array
    {
        $res = $this->http->request('GET', '/_matrix/client/v3/account/whoami', [
            'headers' => [ 'Authorization' => 'Bearer '.$accessToken ]
        ]);
        return json_decode((string)$res->getBody(), true);
    }

    public function createDmRoom(string $asUserToken, string $inviteUserId, ?string $adId = null): string
    {
        $res = $this->http->request('POST', '/_matrix/client/v3/createRoom', [
            'headers' => [ 'Authorization' => 'Bearer '.$asUserToken ],
            'json' => [
                'preset' => 'trusted_private_chat',
                'invite' => [$inviteUserId],
                'is_direct' => true,
                'initial_state' => $adId ? [[
                    'type' => 'org.owapp.ad',
                    'state_key' => '',
                    'content' => [ 'adId' => $adId ]
                ]] : []
            ]
        ]);
        $j = json_decode((string)$res->getBody(), true);
        return $j['room_id'];
    }

    public function sendText(string $asUserToken, string $roomId, string $text): void
    {
        $txn = (string) Str::uuid();
        $this->http->request('PUT', '/_matrix/client/v3/rooms/'.rawurlencode($roomId)."/send/m.room.message/$txn", [
            'headers' => [ 'Authorization' => 'Bearer '.$asUserToken ],
            'json' => [ 'msgtype' => 'm.text', 'body' => $text ]
        ]);
    }

    public function uploadMedia(string $asUserToken, string $contentType, string $filename, string $raw): string
    {
        $res = $this->http->request('POST', "/_matrix/media/v3/upload?filename=".rawurlencode($filename), [
            'headers' => [ 'Authorization' => 'Bearer '.$asUserToken, 'Content-Type' => $contentType ],
            'body' => $raw
        ]);
        $j = json_decode((string)$res->getBody(), true);
        return $j['content_uri']; // mxc://...
    }

    public function sendImage(string $asUserToken, string $roomId, string $mxcUri, string $filename = 'image'): void
    {
        $txn = (string) Str::uuid();
        $this->http->request('PUT', '/_matrix/client/v3/rooms/'.rawurlencode($roomId)."/send/m.room.message/$txn", [
            'headers' => [ 'Authorization' => 'Bearer '.$asUserToken ],
            'json' => [
                'msgtype' => 'm.image',
                'body' => $filename,
                'url' => $mxcUri,
                'info' => [ 'mimetype' => 'image/*' ]
            ]
        ]);
    }

    public function redactEvent(string $modToken, string $roomId, string $eventId, string $reason = 'moderation'): void
    {
        $txn = (string) Str::uuid();
        $this->http->request('PUT', '/_matrix/client/v3/rooms/'.rawurlencode($roomId)."/redact/".rawurlencode($eventId)."/$txn", [
            'headers' => [ 'Authorization' => 'Bearer '.$modToken ],
            'json' => [ 'reason' => $reason ]
        ]);
    }
}
