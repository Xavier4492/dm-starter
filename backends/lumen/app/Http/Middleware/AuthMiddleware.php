<?php

namespace App\Http\Middleware;

use Closure;

class AuthMiddleware
{
    public function handle($request, Closure $next)
    {
        // ⚠️ Remplacez par votre SSO (JWT/session).
        $userId = $request->header('x-user-id');
        if (!$userId) {
            return response()->json(['error' => 'unauthorized'], 401);
        }
        $request->attributes->set('user', [
            'id' => $userId,
            'displayName' => $request->header('x-user-name', 'user-'.$userId),
        ]);
        return $next($request);
    }
}
