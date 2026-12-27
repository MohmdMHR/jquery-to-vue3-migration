@extends('legacy.layout')

@section('title', 'Nouveau devis')

@section('content')
<h1>Nouveau devis</h1>

<div id="message"></div>

<div class="box">
  <div class="row">
    {{-- L-023: no <label for>, the placeholder is the only label --}}
    <input type="text" id="customer" placeholder="Client (tapez un nom)" autocomplete="off" style="width:350px">
    <input type="hidden" id="customer_id">
    <div id="customer-results" class="ac-results"></div>
  </div>
</div>

<table class="grid" id="lines">
  <thead>
    <tr><th>Produit</th><th>Désignation</th><th>Qté</th><th>PU HT</th><th>Remise %</th><th>Total HT</th><th></th></tr>
  </thead>
  <tbody>
    {{-- L-022: template row with fixed ids, cloned for each line -> duplicate ids in the DOM --}}
    <tr id="line-template" class="line" style="display:none">
      <td>
        <select id="product" class="product"><option value="">--</option></select>
      </td>
      <td class="desc"></td>
      <td><input type="text" id="qty" class="qty" value="1" size="4"></td>
      <td><input type="text" id="price" class="price" value="0.00" size="8" readonly></td>
      <td><input type="text" id="discount" class="discount" value="0" size="4"></td>
      <td><input type="text" id="total" class="total" value="0.00" size="10" readonly></td>
      <td><span class="del" onclick="removeLine(this)">x</span></td>
    </tr>
  </tbody>
</table>

{{-- L-024: div used as a button, not focusable, no keyboard access --}}
<div class="btn btn-small" onclick="addLine()">+ Ajouter une ligne</div>
<div class="btn btn-small btn-grey" onclick="refreshPrices()">Recalculer les prix</div>

<div class="box quick-product">
  <b>Produit rapide</b>
  <input type="text" id="qp_name" placeholder="Nom du produit">
  <input type="text" id="qp_price" placeholder="Prix HT" size="8">
  <div class="btn btn-small btn-grey" onclick="quickProduct()">Créer</div>
</div>

<div class="totals" id="totals">
  <p>Total HT : <input type="text" id="subtotal" value="0.00" readonly></p>
  <p>TVA 20% : <input type="text" id="vat" value="0.00" readonly></p>
  <p>Total TTC : <input type="text" id="total_before" value="0.00" readonly></p>
  <p>Remise devis % : <input type="text" id="quote_discount" value="0" size="4" onchange="recalc()"></p>
  <p>Remise : <input type="text" id="discount_amount" value="0.00" readonly></p>
  <p class="grand">Net à payer : <input type="text" id="grand_total" value="0.00" readonly>
</div>

<a href="#" class="btn" id="save" onclick="saveQuote(); return false;">Enregistrer le devis</a>
@endsection

@section('scripts')
<script src="/legacy-assets/js/quote-calc.js"></script>
<script src="/legacy-assets/js/jquery.autocomplete-lite.js"></script>
<script>
  // the autocomplete plugin only works with the old jQuery, keep a handle on it
  var jq1 = jQuery; // L-017
  // L-019: unescaped JSON in an inline script; with JSON_UNESCAPED_SLASHES a product
  // name containing a closing script tag ends this block early and runs what follows
  window.QUOTE_STATE = { // L-001
    products: {!! json_encode($products, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) !!},
    lineCount: 0,
    saving: false
  };
</script>
{{-- L-017: jQuery 3 added later for the date picker of the new "validity" field, loaded on top of 1.12 --}}
<script src="/legacy-assets/vendor/jquery-3.7.1.min.js"></script>
<script src="/legacy-assets/js/quote-create.js"></script>
@endsection
