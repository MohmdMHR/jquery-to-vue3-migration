@extends('app.layout')
@section('title', 'Home')
@section('content')
<div class="mx-auto max-w-3xl">
    <h1 class="mb-2 text-2xl font-semibold">jQuery + Blade → Vue 3 migration demo</h1>
    <p class="mb-6 text-ink-600">Portfolio project. Every page exists twice: the legacy jQuery version and the Vue 3 island that replaces it behind a feature flag. No real company or customer data.</p>
    <div class="overflow-x-auto">{{-- long URLs must not widen the page at 320 px (R15-ux-05) --}}
    <table class="w-full text-left text-sm">
        <caption class="sr-only">Pages and their cutover flags</caption>
        <thead><tr><th scope="col" class="py-2">System</th><th scope="col">New (flagged)</th><th scope="col">Legacy</th><th scope="col">Flag</th></tr></thead>
        <tbody>
        @foreach ([['Sales quoting', '/quotes/create', '/legacy/quotes/create', 'quotes.vue'], ['Quote list', '/quotes', '/legacy/quotes', 'quotes.vue'], ['Customer portal', '/portal', '/legacy/portal', 'portal.vue'], ['Onboarding', '/onboarding', '/legacy/onboarding', 'onboarding.vue']] as [$name, $new, $old, $flag])
            <tr class="border-t border-border">
                <td class="py-2">{{ $name }}</td>
                <td><a class="underline" href="{{ $new }}">{{ $new }}</a></td>
                <td><a class="underline" href="{{ $old }}">{{ $old }}</a></td>
                <td><code>{{ $flag }}</code>: {{ $flags[$flag] ? 'Vue' : 'legacy' }}</td>
            </tr>
        @endforeach
        </tbody>
    </table>
    </div>
    @if (! app()->environment('production') || config('features.demo_logins') === true){{-- only where the accounts exist (R16-sec-02) --}}
    <p class="mt-6 text-sm text-ink-600">Demo accounts (demo only, never on a public host): quoting tool <code>staff@example.test</code>, customer portal <code>portal@example.test</code>, password <code>password</code>. Roll back a page: <code>php artisan flags:set quotes.vue off</code>.</p>
    @endif
</div>
@endsection
