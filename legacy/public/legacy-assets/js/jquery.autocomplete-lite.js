/*
 * jquery.autocomplete-lite 0.3 - homemade, 2014
 * usage: $('#input').autocompleteLite({ url: '/x', results: '#div', onSelect: fn })
 *
 * L-017 / L-018: written against jQuery 1.x. It uses .size() and .andSelf(),
 * both removed in jQuery 3, so it only works on the jQuery copy it was attached to.
 */
(function ($) {
  $.fn.autocompleteLite = function (opts) {
    var $input = this;
    var $results = $(opts.results);

    $input.bind('keyup', function () { // .bind is deprecated
      var q = $input.val();
      if (q.length < 2) {
        $results.hide();
        return;
      }
      // L-009: one request per key stroke, never aborted; whichever answer
      // arrives last wins, even if it is for an older search term
      $.getJSON(opts.url, { q: q }, function (rows) {
        var html = '';
        for (var i = 0; i < rows.length; i++) {
          html += '<div class="ac-item" data-id="' + rows[i].id + '">' + rows[i].label + '</div>'; // L-012
        }
        $results.html(html).show();
        if ($results.find('.ac-item').size() === 0) { // L-018: .size() removed in jQuery 3
          $results.html('<div class="ac-empty">Aucun résultat</div>');
        }
        $results.find('.ac-item').andSelf().unbind('click'); // L-018: .andSelf() removed in jQuery 3
        $results.find('.ac-item').bind('click', function () {
          $input.val($(this).text());
          if (opts.onSelect) opts.onSelect($(this).attr('data-id'), $(this).text());
          $results.hide();
        });
      });
    });
    return this;
  };
})(jQuery);
