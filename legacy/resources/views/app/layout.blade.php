<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>@yield('title') · Demo business systems</title>
    @vite(['resources/js/islands.ts'])
</head>
<body class="min-h-screen bg-surface">
    <a href="#main" class="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:rounded focus:bg-surface focus:p-2">Skip to content</a>
    <header class="border-b border-border">
        <nav aria-label="Systems" class="mx-auto flex max-w-5xl flex-wrap items-center gap-1 p-3">
            <a href="/" class="mr-4 font-semibold">Demo systems</a>
            @foreach ([['/quotes/create', 'New quote'], ['/quotes', 'Quotes'], ['/portal', 'Customer portal'], ['/onboarding', 'Onboarding']] as [$href, $label])
                <a href="{{ $href }}" class="rounded px-3 py-2 text-sm font-medium hover:bg-surface-muted" @if (request()->is(ltrim($href, '/'))) aria-current="page" @endif>{{ $label }}</a>
            @endforeach
            @auth
                <form method="POST" action="/legacy/logout" class="ml-auto">
                    @csrf
                    <button type="submit" class="rounded px-3 py-2 text-sm font-medium hover:bg-surface-muted">Sign out</button>
                </form>
            @endauth
        </nav>
    </header>
    <main id="main" class="p-4 md:p-8">
        @yield('content')
    </main>
</body>
</html>
