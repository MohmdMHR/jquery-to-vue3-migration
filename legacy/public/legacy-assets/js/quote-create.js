/* quote-create.js - Nouveau devis */

// L-017: the second jQuery does not have the CSRF setup from the layout (it lives on
// the first copy), so it is repeated here. Two copies, two ajax configs, two event systems.
$.ajaxSetup({ headers: { 'X-CSRF-TOKEN': $('meta[name="csrf-token"]').attr('content') } });

// customer search (old plugin, old jQuery: see jq1 in the Blade view)
jq1('#customer').autocompleteLite({
  url: '/legacy/ajax/customers',
  results: '#customer-results',
  onSelect: function (id, label) {
    $('#customer_id').val(id);
    QUOTE_STATE.customer = label; // L-001
  }
});

function productOptions() {
  var html = '<option value="">--</option>';
  for (var i = 0; i < QUOTE_STATE.products.length; i++) {
    var p = QUOTE_STATE.products[i];
    html += '<option value="' + p.id + '">' + p.sku + ' - ' + p.name + '</option>';
  }
  return html;
}

function addLine() {
  QUOTE_STATE.lineCount++;
  // L-022: clone keeps id="qty", id="price"... for every line
  var $row = $('#line-template').clone().removeAttr('style').attr('id', 'line-' + QUOTE_STATE.lineCount);
  $row.find('.product').html(productOptions());
  $('#lines tbody').append($row);

  // L-030 style: handlers bound per row, never removed when the row is deleted
  $row.find('.product').on('change', function () {
    loadPrice($row);
  });
  $row.find('.qty, .discount').on('keyup change', function () {
    recalc();
  });
}

function removeLine(el) {
  $(el).closest('tr').remove();
  recalc();
}

function loadPrice($row, done) {
  var id = $row.find('.product').val();
  if (!id) return;
  // L-010: one request per line (and refreshPrices() calls this for every line)
  $.getJSON('/legacy/ajax/product-price/' + id, function (data) {
    $row.find('.price').val(data.price);
    $row.find('.desc').html(data.name); // L-012: product name rendered as HTML
    $row.attr('data-vat', data.vat); // stored, never used (L-005)
    recalc();
    if (done) done();
  });
}

function refreshPrices() {
  $('#lines tbody tr.line').not('#line-template').each(function () {
    loadPrice($(this));
  });
}

// L-008: the DOM is the source of truth, everything is read back from the inputs
function readLines() {
  var lines = [];
  $('#lines tbody tr.line').not('#line-template').each(function () {
    var $r = $(this);
    if (!$r.find('.product').val()) return;
    lines.push({
      product_id: $r.find('.product').val(),
      name: $r.find('.desc').text(),
      qty: $r.find('.qty').val(),
      price: $r.find('.price').val(),
      discount: $r.find('.discount').val(),
      vat: $r.attr('data-vat'),
      total: $r.find('.total').val()
    });
  });
  return lines;
}

function recalc() {
  $('#lines tbody tr.line').not('#line-template').each(function () {
    var $r = $(this);
    $r.find('.total').val(calcLineTotal($r.find('.qty').val(), $r.find('.price').val(), $r.find('.discount').val()));
  });
  var t = calcQuoteTotals(readLines(), $('#quote_discount').val());
  $('#subtotal').val(t.subtotal);
  $('#vat').val(t.vat);
  $('#total_before').val(t.totalBeforeDiscount);
  $('#discount_amount').val(t.discount);
  $('#grand_total').val(t.total);
}

function quickProduct() {
  $.post('/legacy/ajax/products', { name: $('#qp_name').val(), price: $('#qp_price').val() }, function (p) {
    QUOTE_STATE.products.push({ id: p.id, name: p.name, sku: 'NEW' });
    $('#lines .product').each(function () {
      var v = $(this).val();
      $(this).html(productOptions()).val(v);
    });
    $('#message').html('Produit <b>' + p.name + '</b> créé'); // L-012
  });
}

function saveQuote() {
  // L-013: no guard, a double click sends two quotes
  // L-014: totals are read from the inputs and sent to the server, which stores them
  var data = {
    customer_id: $('#customer_id').val(),
    discount: $('#quote_discount').val(),
    subtotal: $('#subtotal').val(),
    vat: $('#vat').val(),
    discount_amount: $('#discount_amount').val(),
    total: $('#grand_total').val(),
    status: 'Draft', // L-020
    lines: readLines()
  };
  $.post('/legacy/ajax/quotes', data, function (res) {
    if (res.ok) {
      $('#message').attr('class', 'alert alert-success').html(res.msg); // L-012 pattern again
    } else {
      $('#message').attr('class', 'alert alert-error').html(res.msg);
    }
  }); // L-026: no .fail(): on a 500 or a network error nothing happens and the user clicks again
}

$(function () {
  addLine();
});
