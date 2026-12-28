<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureExactUserLevel
{
    /**
     * Allow the request only when the user holds the exact specified role level.
     */
    public function handle(Request $request, Closure $next, string $level): Response
    {
        $user = $request->user();

        abort_if($user === null, 401);

        abort_unless(
            $user->isExactLevel((int) $level),
            403,
            'Hanya role level '.$level.' yang memiliki hak akses untuk pengaturan ini.',
        );

        return $next($request);
    }
}
