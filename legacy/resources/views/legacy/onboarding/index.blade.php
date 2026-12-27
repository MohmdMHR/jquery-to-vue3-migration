@extends('legacy.layout')

@section('title', 'Ouverture de compte')

@section('content')
<h1>Ouverture de compte professionnel</h1>

{{-- L-050: step indicator is decoration only, nothing announced to screen readers --}}
<div id="steps">
  <span class="step current" id="s1">1. Société</span>
  <span class="step" id="s2">2. Identification</span>
  <span class="step" id="s3">3. Contact & offre</span>
  <span class="step" id="s4">4. Récapitulatif</span>
</div>

<div id="wizard-msg"></div>

<div class="wstep" id="step_company">
  <h2>Votre société</h2>
  <p><input type="text" id="company_name" placeholder="Raison sociale"></p>
  <p>
    <select id="legal_form">
      <option value="">Forme juridique</option>
      <option>SARL</option><option>SA</option><option>SAS</option><option value="AE">Auto-entrepreneur</option>
    </select>
  </p>
  <div class="btn" onclick="nextStep()">Suivant</div>
</div>

<div class="wstep" id="step_ident" style="display:none">
  <h2>Identification</h2>
  <p><input type="text" id="ice" placeholder="ICE (15 chiffres)"></p>
  <span class="hint">L'ICE figure sur vos factures</span>
  <br>
  <div class="btn btn-grey" onclick="prevStep()">Précédent</div>
  <div class="btn" onclick="nextStep()">Suivant</div>
</div>

<div class="wstep" id="step_contact" style="display:none">
  <h2>Contact et offre</h2>
  <p><input type="text" id="contact_name" placeholder="Nom du contact"></p>
  <p><input type="text" id="contact_email" placeholder="Email"></p>
  <p><input type="text" id="contact_phone" placeholder="Téléphone"></p>
  <div id="plans"></div>
  <p><input type="checkbox" id="terms"> J'accepte les conditions générales</p>{{-- L-023: text is not a label --}}
  <div class="btn btn-grey" onclick="prevStep()">Précédent</div>
  <div class="btn" onclick="nextStep()">Suivant</div>
</div>

<div class="wstep" id="step_review" style="display:none">
  <h2>Récapitulatif</h2>
  <div id="review"></div>
  <div class="btn btn-grey" onclick="prevStep()">Précédent</div>
  <div class="btn" id="submit-btn" onclick="submitOnboarding()">Envoyer mon dossier</div>
</div>
@endsection

@section('scripts')
<script>
  // L-051: config injected unescaped into an inline script
  var PLANS = {!! json_encode($plans) !!};
</script>
<script src="/legacy-assets/js/onboarding.js"></script>
@endsection
