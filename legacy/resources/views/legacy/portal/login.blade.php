@extends('legacy.layout')

@section('title', 'Connexion espace client')

@section('content')
<h1>Espace client</h1>
<form method="post" action="/legacy/login" class="box login">
  @csrf
  <p><input type="text" name="email" placeholder="Email" value="{{ old('email') }}"></p>{{-- L-023 --}}
  <p><input type="password" name="password" placeholder="Mot de passe"></p>
  <p><input type="submit" class="btn" value="Connexion"></p>
  @if (! app()->environment('production') || config('features.demo_logins') === true)
  <p class="small muted">Local demo account: portal@example.test / password</p>{{-- only where the account exists (R15-sec-03) --}}
  @endif
</form>
@endsection
