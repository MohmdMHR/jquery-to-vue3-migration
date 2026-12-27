@extends('app.layout')
@section('title', 'Onboarding')
@section('content')
    {{-- Vue island. The link inside is the fallback if the island cannot mount (see app/src/islands/mount.ts). --}}
    <div data-island="onboarding" data-props="{{ json_encode($props ?? new stdClass, JSON_THROW_ON_ERROR) }}">
        <p>Loading… If nothing appears, <a href="/legacy/onboarding" class="underline">use the classic page</a>.</p>
    </div>
@endsection
