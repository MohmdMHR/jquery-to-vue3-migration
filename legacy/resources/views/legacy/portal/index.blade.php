@extends('legacy.layout')

@section('title', 'Espace client')

@section('styles')
<link rel="stylesheet" href="/legacy-assets/css/portal.css">
@endsection

@section('content')
<h1>Bonjour {{ $customer->name }}
  <span id="notif-count" class="badge">0</span>
</h1>

{{-- L-034: <div> inside <span>, duplicate id "notifications" further down --}}
<span class="header-notifs"><div id="notifications" class="notif-box"></div></span>

{{-- L-031: tabs are divs, no role="tablist", not reachable with the keyboard --}}
<div id="tabs">
  <div class="tab active" data-tab="profile">Mon profil</div>
  <div class="tab" data-tab="quotes">Mes devis</div>
  <div class="tab" data-tab="activity">Activité</div>
</div>
<p class="small muted">Handlers attached: <span id="handler-count">0</span></p>

<div id="panel-profile" class="panel">
  <div id="profile-msg"></div>{{-- L-038: no aria-live, screen readers hear nothing --}}
  {{-- L-033: no labels; L-034: <p> wrapping block elements and an unclosed <p> --}}
  <p><input type="text" id="name" value="{{ $customer->name }}" placeholder="Nom"></p>
  <p><input type="text" id="company" value="{{ $customer->company }}" placeholder="Société"></p>
  <p><input type="text" id="email" value="{{ $customer->email }}" placeholder="Email"></p>
  <p><input type="text" id="phone" value="{{ $customer->phone }}" placeholder="Téléphone (06...)">
  <p><input type="text" id="city" value="{{ $customer->city }}" placeholder="Ville"></p>
  <div class="btn" id="save-profile">Enregistrer</div>{{-- L-024: div as button --}}
</div>

<div id="panel-quotes" class="panel" style="display:none">
  <table class="grid">
    <tr><th>Référence</th><th>Date</th><th>Statut</th><th class="num">Total</th></tr>
    @foreach ($quotes as $q)
    <tr>
      <td>{{ $q->reference }}</td>
      <td>{{ $q->created_at->format('d/m/Y') }}</td>
      <td>{{ $q->status }}</td>
      <td class="num">{{ number_format($q->total_minor / 100, 2, ',', ' ') }} DH</td>
    </tr>
    @endforeach
  </table>
</div>

<div id="panel-activity" class="panel" style="display:none">
  {{-- L-032: second copy of the notifications widget (sidebar version) --}}
  {{-- L-034: duplicate id --}}
  <div id="notifications" class="notif-list"></div>
  <a href="#"><p>Voir tout <a href="/legacy/portal">ici</a></p></a>{{-- L-034: nested <a>, <p> inside <a> --}}
</div>

<form method="post" action="/legacy/logout">@csrf<input type="submit" class="link" value="Déconnexion"></form>
@endsection

@section('scripts')
<script>
  var CUSTOMER = {!! json_encode($customer) !!}; // L-001, L-019: whole model dumped into the page
</script>
<script src="/legacy-assets/js/portal.js"></script>
@endsection
