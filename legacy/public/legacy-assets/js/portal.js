/* portal.js - espace client */

var HANDLERS = 0; // debug counter added while chasing the "save fires 5 times" bug (L-030)
var NOTIF_TIMERS = []; // L-037

// L-055: third copy of the money formatter (see quote-calc.js formatMoney, onboarding.js)
function formatDH(v) {
  return parseFloat(v).toFixed(2).replace('.', ',') + ' DH';
}

function showTab(name) {
  $('.tab').removeClass('active');
  $('.tab[data-tab="' + name + '"]').addClass('active');
  $('.panel').hide();
  $('#panel-' + name).show();
  bindPanel(name); // L-030: called on every switch, handlers pile up
}

function bindPanel(name) {
  if (name == 'profile') {
    // L-030: .on() again on each visit, never .off(): after 4 visits one click saves 4 times
    $('#save-profile').on('click', saveProfile);
    HANDLERS++;
  }
  if (name == 'activity') {
    loadNotificationsSidebar();
    // L-037: a new polling timer every time the tab is opened, never cleared
    NOTIF_TIMERS.push(setInterval(loadNotificationsSidebar, 30000));
    HANDLERS++;
  }
  $('#handler-count').text(HANDLERS);
}

function saveProfile() {
  var phone = $('#phone').val();
  // L-028: the browser accepts "06 12 34 56 78" or "0612345678"; the server wants "+2126XXXXXXXX"
  if (!/^0[67][0-9 ]{8,12}$/.test(phone) && !/^\+212[67][0-9]{8}$/.test(phone)) {
    $('#profile-msg').html('<span class="err">Téléphone invalide</span>'); // L-050 style: colour only
    return;
  }
  // L-029: email format only checked here
  if ($('#email').val().indexOf('@') < 0) {
    $('#profile-msg').html('<span class="err">Email invalide</span>');
    return;
  }
  $.post('/legacy/ajax/portal/profile', {
    name: $('#name').val(),
    company: $('#company').val(),
    email: $('#email').val(),
    phone: phone,
    city: $('#city').val()
  }, function (res) {
    $('#profile-msg').html(res.ok ? '<span class="ok">' + res.msg + '</span>' : '<span class="err">' + res.msg + '</span>');
  });
}

// L-032: copy 1 (header widget)
function loadNotificationsHeader() {
  $.getJSON('/legacy/ajax/portal/notifications', function (rows) {
    var html = '';
    for (var i = 0; i < rows.length; i++) {
      html += '<div class="notif">' + rows[i].html + ' <small>' + rows[i].date + '</small></div>'; // L-036
    }
    $('#notifications').html(html); // L-034: duplicate id, only the first element is found
    $('#notif-count').text(rows.length);
  });
}

// L-032: copy 2 (sidebar widget), pasted from copy 1 and changed a bit
function loadNotificationsSidebar() {
  $.getJSON('/legacy/ajax/portal/notifications', function (rows) {
    var html = '<ul>';
    for (var i = 0; i < rows.length; i++) {
      html += '<li>' + rows[i].date + ' - ' + rows[i].html + '</li>'; // L-036
    }
    html += '</ul>';
    $('.notif-list').html(html);
    $('#notif-count').html(rows.length); // updates the header counter too
  });
}

$(function () {
  // L-031: click only, no keyboard
  $('#tabs .tab').click(function () {
    showTab($(this).attr('data-tab'));
  });
  showTab('profile');
  loadNotificationsHeader();
  NOTIF_TIMERS.push(setInterval(loadNotificationsHeader, 30000)); // L-037
});
