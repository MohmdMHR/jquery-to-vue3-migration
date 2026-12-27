@extends('legacy.layout')

@section('title', 'Devis')

@section('content')
<h1>Devis <a href="/legacy/quotes/create" class="btn btn-small">Nouveau</a></h1>

<p>
  Filtre :
  <select id="status-filter" onchange="filterStatus(this.value)">
    <option value="">Tous</option>
    <option value="draft">Brouillon</option>
    <option value="sent">Envoyé</option>
    <option value="accepted">Accepté</option>
  </select>
</p>

<table class="grid" id="quotes">
  <thead>
    <tr>
      {{-- L-016: inline onclick, each click downloads every quote again and redraws the table --}}
      <th onclick="sortQuotes('reference')">Référence</th>
      <th>Client</th>
      <th onclick="sortQuotes('created_at')">Date</th>
      <th>Statut</th>
      <th onclick="sortQuotes('total_minor')" class="num">Total TTC</th>
    </tr>
  </thead>
  <tbody>
  @foreach ($quotes as $q)
    <tr>
      <td>{{ $q->reference }}</td>
      <td>{{ $q->customer->name }}</td>{{-- L-011: lazy loaded, one query per row --}}
      <td>{{ $q->created_at->format('d/m/Y') }}</td>
      <td><span class="status status-{{ $q->status }}">{{ $q->status }}</span></td>
      <td class="num">{{ number_format($q->total_minor / 100, 2, '.', ' ') }} DH</td>
    </tr>
  @endforeach
  </tbody>
</table>
@endsection

@section('scripts')
<script src="/legacy-assets/js/quote-calc.js"></script>
<script>
  var SORT_DIR = 'desc'; // L-001

  function sortQuotes(col) {
    SORT_DIR = SORT_DIR == 'desc' ? 'asc' : 'desc';
    $.getJSON('/legacy/ajax/quotes', { sort: col, dir: SORT_DIR }, function (rows) {
      var html = '';
      for (var i = 0; i < rows.length; i++) {
        var r = rows[i];
        html += '<tr><td>' + r.reference + '</td><td>' + r.customer + '</td><td>' + r.date + '</td>'
          + '<td><span class="status status-' + r.status + '">' + r.status + '</span></td>'
          + '<td class="num">' + formatMoney(r.total) + '</td></tr>'; // L-012
      }
      $('#quotes tbody').html(html);
    });
  }

  function filterStatus(s) {
    $('#quotes tbody tr').each(function () {
      // L-020: the server sends 'DRAFT' after a sort and 'draft' on first load, the filter only matches one
      var st = $(this).find('.status').text();
      $(this).toggle(!s || st == s);
    });
  }
</script>
@endsection
