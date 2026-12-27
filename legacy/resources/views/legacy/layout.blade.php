<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="csrf-token" content="{{ csrf_token() }}">
<title>@yield('title', 'Espace Pro') - Demo Co.</title>
<link rel="stylesheet" href="/legacy-assets/css/legacy.css">
@yield('styles')
{{-- L-053: render-blocking scripts in <head>, no bundling, no minification of our own code --}}
{{-- L-054: jQuery 1.12.4 is end of life (CVE-2015-9251, CVE-2019-11358, CVE-2020-11022, CVE-2020-11023) --}}
<script src="/legacy-assets/vendor/jquery-1.12.4.min.js"></script>
<script>
  $.ajaxSetup({ headers: { 'X-CSRF-TOKEN': $('meta[name="csrf-token"]').attr('content') } });
  var APP_USER = {!! json_encode(Auth::user() ? ['id' => Auth::user()->id, 'name' => Auth::user()->name] : null) !!}; // L-001
</script>
</head>
<body>
<div id="header">
  <div class="logo">DEMO<span>CO</span></div>
  <ul id="menu">
    <li><a href="/legacy">Accueil</a></li>
    <li><a href="/legacy/quotes">Devis</a></li>
    <li><a href="/legacy/quotes/create">Nouveau devis</a></li>
    <li><a href="/legacy/portal">Espace client</a></li>
    <li><a href="/legacy/onboarding">Ouverture de compte</a></li>
  </ul>
</div>

<div id="content">
  @if (session('error'))
    <div class="alert alert-error">{{ session('error') }}</div>
  @endif
  @yield('content')
</div>

<div id="footer">
  &copy; 2016 Demo Co. - <span class="small">v2.3.1</span>
</div>
@yield('scripts')
</body>
</html>
