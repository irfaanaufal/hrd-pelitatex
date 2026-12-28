<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserHasPageAccess
{
    /**
     * Ensure the authenticated user has access to the requested operational page.
     */
    public function handle(Request $request, Closure $next, string $permission): Response
    {
        $user = $request->user();

        abort_if($user === null, 401);

        abort_unless(
            $user->canAccessPage($permission),
            403,
            'Anda tidak memiliki hak akses untuk halaman ini.',
        );

        return $next($request);
    }
}
