/*
 * quote-calc.js  -  price maths for the quote screen
 * (moved out of quote-create.js in 2015 so the list page can reuse it)
 *
 * Everything is global on purpose, other pages call these directly.
 *
 *   parseMoney(value)                      -> Number   "1 234,50" / "12.5" / 12.5  ->  float
 *   calcLineTotal(qty, unitPrice, discPct) -> String   line total HT, toFixed(2)
 *   calcQuoteTotals(lines, quoteDiscPct)   -> Object   { subtotal, vat, totalBeforeDiscount, discount, total }
 *                                                      every value is a String with 2 decimals
 *        lines = [{ qty: '2', price: '10.05', discount: '0', vat: '20' }, ...]
 *        (vat is sent by the page but not used, see VAT_RATE)
 *   formatMoney(value)                     -> String   "1 234.50 DH"
 *
 * No dependency on jQuery so it can run anywhere.
 */
(function (window) {
  // TVA - always 20% (L-005: products also have 0/7/10/14% rates, ignored here)
  var VAT_RATE = 0.2;

  window.VAT_RATE = VAT_RATE; // L-001: global state on window

  window.parseMoney = function (value) {
    if (value === null || value === undefined) return 0;
    // L-002: money handled as float from the start
    var n = parseFloat(String(value).replace(/\s/g, '').replace(',', '.'));
    return isNaN(n) ? 0 : n;
  };

  window.calcLineTotal = function (qty, unitPrice, discPct) {
    var q = window.parseMoney(qty); // L-006: negative and fractional quantities pass through
    var p = window.parseMoney(unitPrice);
    var d = window.parseMoney(discPct); // L-007: discount not clamped, 150% gives a negative line
    var gross = q * p;
    var total = gross - (gross * d) / 100;
    return total.toFixed(2); // L-003: toFixed rounding (1.005 -> "1.00") at every step
  };

  window.calcQuoteTotals = function (lines, quoteDiscPct) {
    var subtotal = 0;
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i];
      // L-003: each line rounded to a string, parsed back, then summed as floats
      subtotal += parseFloat(window.calcLineTotal(l.qty, l.price, l.discount));
    }
    subtotal = subtotal.toFixed(2);

    var vat = (parseFloat(subtotal) * VAT_RATE).toFixed(2); // L-005
    var totalBeforeDiscount = (parseFloat(subtotal) + parseFloat(vat)).toFixed(2);

    // L-004: the quote discount is taken off the amount INCLUDING VAT, so the
    // VAT line on the PDF no longer matches the discounted net amount
    var discount = ((parseFloat(totalBeforeDiscount) * window.parseMoney(quoteDiscPct)) / 100).toFixed(2);
    var total = (parseFloat(totalBeforeDiscount) - parseFloat(discount)).toFixed(2);

    return {
      subtotal: subtotal,
      vat: vat,
      totalBeforeDiscount: totalBeforeDiscount,
      discount: discount,
      total: total
    };
  };

  window.formatMoney = function (value) {
    var parts = window.parseMoney(value).toFixed(2).split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    return parts.join('.') + ' DH';
  };
})(window);
