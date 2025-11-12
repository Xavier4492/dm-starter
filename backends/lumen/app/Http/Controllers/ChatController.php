<?php

namespace App\Http\Controllers;

use App\Models\Block;
use App\Models\Dm;
use App\Models\Report;
use App\Services\SynapseClient;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class ChatController extends Controller
{
    private function getMatrixToken(Request $req): string
    {
        $token = $req->header('x-matrix-access-token');
        if (!$token) abort(400, 'missing_matrix_token');
        $syn = new SynapseClient(env('SYNAPSE_BASE_URL'));
        $who = $syn->whoami($token);
        // Optionnel: vérifier la correspondance avec $req->user
        return $token;
    }

    public function open(Request $req)
    {
        $this->validate($req, [
            'buyerId' => 'required|string',
            'sellerId' => 'required|string',
            'adId' => 'required|string',
        ]);
        $me = $req->attributes->get('user')['id'];
        $buyerId = $req->input('buyerId');
        $sellerId = $req->input('sellerId');
        $adId = $req->input('adId');

        if ($me !== $buyerId && $me !== $sellerId) abort(403, 'not_participant');
        $existing = Dm::where(['buyer_id'=>$buyerId,'seller_id'=>$sellerId,'ad_id'=>$adId])->first();
        if ($existing) return response()->json(['roomId' => $existing->room_id]);

        $token = $this->getMatrixToken($req);
        $server = env('SYNAPSE_SERVER_NAME', 'localhost');
        $ns = env('MATRIX_USER_NS', 'owapp');
        $other = $me === $buyerId ? $sellerId : $buyerId;
        $otherMx = "@{$ns}_{$other}:{$server}";

        $syn = new SynapseClient(env('SYNAPSE_BASE_URL'));
        $roomId = $syn->createDmRoom($token, $otherMx, $adId);

        Dm::create([
            'id' => (string) Str::uuid(),
            'room_id' => $roomId,
            'buyer_id' => $buyerId,
            'seller_id' => $sellerId,
            'ad_id' => $adId,
        ]);

        return response()->json(['roomId' => $roomId]);
    }

    public function sendText(Request $req)
    {
        $this->validate($req, [
            'roomId' => 'required|string',
            'text' => 'required|string|max:5000'
        ]);
        $token = $this->getMatrixToken($req);

        // anti-spam / blocage (exemple simple)
        $me = $req->attributes->get('user')['id'];
        $blocked = Block::where(['blocker_id'=>$me, 'blocked_id'=>$me])->exists(); // à adapter pour votre logique
        if ($blocked) abort(429, 'blocked');

        $syn = new SynapseClient(env('SYNAPSE_BASE_URL'));
        $syn->sendText($token, $req->input('roomId'), $req->input('text'));
        return response()->json(['ok' => true]);
    }

    public function uploadImage(Request $req)
    {
        $this->validate($req, [
            'roomId' => 'required|string',
            'file' => 'required|file|mimes:jpeg,png,gif,webp|max:10240' // 10MB
        ]);
        $token = $this->getMatrixToken($req);

        $file = $req->file('file');
        $raw = file_get_contents($file->getRealPath());
        $syn = new SynapseClient(env('SYNAPSE_BASE_URL'));
        $mxc = $syn->uploadMedia($token, $file->getMimeType(), $file->getClientOriginalName(), $raw);
        $syn->sendImage($token, $req->input('roomId'), $mxc, $file->getClientOriginalName());

        return response()->json(['ok' => true, 'mxc' => $mxc]);
    }

    public function report(Request $req)
    {
        $this->validate($req, [
            'roomId' => 'required|string',
            'reason' => 'required|string|max:1000',
            'messageId' => 'string|nullable'
        ]);
        Report::create([
            'id' => (string) \Ramsey\Uuid\Uuid::uuid4(),
            'room_id' => $req->input('roomId'),
            'message_id' => $req->input('messageId'),
            'reporter_id' => $req->attributes->get('user')['id'],
            'reason' => $req->input('reason'),
        ]);
        return response()->json(['ok' => true]);
    }

    public function block(Request $req)
    {
        $this->validate($req, [ 'targetUserId' => 'required|string' ]);
        Block::firstOrCreate([
            'id' => (string) \Ramsey\Uuid\Uuid::uuid4(),
            'blocker_id' => $req->attributes->get('user')['id'],
            'blocked_id' => $req->input('targetUserId'),
        ]);
        return response()->json(['ok' => true]);
    }

    public function adminRedact(Request $req)
    {
        if (!env('MODERATOR_ACCESS_TOKEN')) abort(403, 'no_moderator_token');
        $this->validate($req, [
            'roomId' => 'required|string',
            'eventId' => 'required|string',
            'reason' => 'string|nullable'
        ]);
        $syn = new SynapseClient(env('SYNAPSE_BASE_URL'));
        $syn->redactEvent(env('MODERATOR_ACCESS_TOKEN'), $req->input('roomId'), $req->input('eventId'), $req->input('reason') ?? 'moderation');
        return response()->json(['ok' => true]);
    }
}
