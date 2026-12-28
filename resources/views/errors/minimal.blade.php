@php
    $code = isset($exception) && method_exists($exception, 'getStatusCode')
        ? $exception->getStatusCode()
        : 500;
@endphp
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>{{ $code }} - @yield('title', 'Terjadi Kesalahan')</title>
    <link rel="icon" type="image/png" href="/images/logo.png">
    <style>
        * { box-sizing: border-box; }
        body {
            margin: 0;
            min-height: 100vh;
            position: relative;
            overflow: hidden;
            font-family: 'Poppins', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            background-color: #E4E4E1;
            background-image:
                radial-gradient(at top center, rgba(255, 255, 255, 0.03) 0%, rgba(0, 0, 0, 0.03) 100%),
                linear-gradient(to top, rgba(255, 255, 255, 0.1) 0%, rgba(143, 152, 157, 0.60) 100%);
            background-blend-mode: normal, multiply;
        }
        .cage {
            position: absolute;
            inset: 0;
            background: repeating-linear-gradient(90deg, transparent, transparent 56px, #6f7376 56px, #181617 70px);
            z-index: 2;
            pointer-events: none;
            animation: close 3s linear forwards;
        }
        @media (min-width: 640px) {
            .cage {
                background: repeating-linear-gradient(90deg, transparent, transparent 80px, #6f7376 80px, #181617 100px);
            }
        }
        h1 {
            position: fixed;
            inset: 0;
            z-index: 1;
            margin: 0;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: clamp(7rem, 26vw, 21rem);
            font-weight: 800;
            color: #000000;
            line-height: 0;
            letter-spacing: -0.04em;
            user-select: none;
        }
        span {
            position: relative;
        }
        span::after {
            content: attr(data-code);
            position: absolute;
            top: 0;
            bottom: -0.26em;
            left: 0.11em;
            transform: scaleY(0.6) rotateX(-75deg) skewX(-10deg);
            transform-origin: 50% 100%;
            opacity: 0.2;
            line-height: 1;
        }
        @keyframes close {
            0% { transform: translateX(-75%); }
            100% { transform: translateX(0%); }
        }
    </style>
</head>
<body>
    <div class="cage" aria-hidden="true"></div>
    <h1><span data-code="{{ $code }}">{{ $code }}</span></h1>
</body>
</html>
