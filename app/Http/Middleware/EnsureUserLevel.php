<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserLevel
{
    /**
     * Allow the request when the user's role level is at most the given level.
     *
     * Lower level numbers have higher authority (hrd = 1).
     */
    public function handle(Request $request, Closure $next, string $maxLevel): Response
    {
        $user = $request->user();

        abort_if($user === null, 401);

        abort_unless(
            $user->hasLevel((int) $maxLevel),
            403,
            'Anda tidak memiliki akses ke halaman ini.',
        );

        return $next($request);
    }
}
