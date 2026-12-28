<?php

use App\Http\Middleware\EnsureExactUserLevel;
use App\Http\Middleware\EnsureUserHasPageAccess;
use App\Http\Middleware\EnsureUserLevel;
use App\Http\Middleware\HandleAppearance;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\SecurityHeaders;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->encryptCookies(except: ['appearance', 'sidebar_state']);
        $middleware->validateCsrfTokens(except: ['iclock/*', 'zk/*', 'api/*']);

        $middleware->web(append: [
            HandleAppearance::class,
            HandleInertiaRequests::class,
            AddLinkHeadersForPreloadedAssets::class,
            SecurityHeaders::class,
        ]);

        $middleware->alias([
            'level' => EnsureUserLevel::class,
            'level-exact' => EnsureExactUserLevel::class,
            'page.access' => EnsureUserHasPageAccess::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );

        $exceptions->respond(function (Response $response, \Throwable $exception, Request $request) {
            $status = $response->getStatusCode();

            if (
                $status < 400
                || $status === 422
                || $request->is('api/*', 'build/*', 'storage/*', 'iclock/*', 'up')
                || $request->expectsJson()
            ) {
                return $response;
            }

            if ($status >= 500 && $status !== 503 && app()->hasDebugModeEnabled()) {
                return $response;
            }

            try {
                return Inertia::render('error', [
                    'status' => $status,
                ])
                    ->toResponse($request)
                    ->setStatusCode($status);
            } catch (\Throwable) {
                return $response;
            }
        });
    })->create();
