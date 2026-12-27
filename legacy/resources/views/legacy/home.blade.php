@extends('legacy.layout')

@section('title', 'Accueil')

@section('content')
<h1>Espace Pro</h1>
<p class="intro">Bienvenue. Choisissez une application.</p>

<div class="tiles">
  <a class="tile" href="/legacy/quotes/create">
    <h2>Outil de devis</h2>
    <p>{{ $quoteCount }} devis</p>
  </a>
  <a class="tile" href="/legacy/portal">
    <h2>Espace client</h2>
    <p>Profil, devis, notifications</p>
  </a>
  <a class="tile" href="/legacy/onboarding">
    <h2>Ouverture de compte</h2>
    <p>{{ $onboardingCount }} dossiers</p>
  </a>
</div>

<p class="small muted">Demo legacy application (deliberately broken, see legacy/ISSUES.md). Fictional data.</p>
@endsection
