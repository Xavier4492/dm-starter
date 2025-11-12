<?php

namespace App\Http\Middleware;

use Closure;

class CorsMiddleware
{
    public function handle($request, Closure $next)
    {
        $response = $next($request);
        $origin = env('CORS_ALLOW_ORIGIN', '*');
        $headers = [
            'Access-Control-Allow-Origin' => $origin,
            'Access-Control-Allow-Credentials' => 'true',
            'Access-Control-Allow-Methods' => 'GET, POST, OPTIONS',
            'Access-Control-Allow-Headers' => 'Content-Type, X-Requested-With, X-User-Id, X-User-Name, X-Matrix-Access-Token'
        ];
        foreach ($headers as $k => $v) {
            $response->headers->set($k, $v);
        }
        if ($request->getMethod() === 'OPTIONS') {
            $response->setStatusCode(204);
        }
        return $response;
    }
}
