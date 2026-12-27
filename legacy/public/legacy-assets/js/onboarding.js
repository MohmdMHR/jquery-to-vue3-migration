/* onboarding.js - wizard ouverture de compte */

// L-040: wizard state lives on window, a refresh wipes it (L-043)
window.ONBOARDING = {
  step: 0,
  data: {}
};

// L-041: magic strings - ids here, other names in validateStep() below
var STEPS = ['step_company', 'step_ident', 'step_contact', 'step_review'];

// L-055: yet another price formatter
function planPrice(p) {
  return isNaN(parseFloat(p)) ? p : parseFloat(p).toFixed(2) + ' DH HT/mois';
}

function renderPlans() {
  var html = '';
  for (var k in PLANS) {
    html += '<div class="plan" onclick="choosePlan(\'' + k + '\', this)"><b>' + PLANS[k].label + '</b><br>' + planPrice(PLANS[k].price) + '</div>';
  }
  $('#plans').html(html);
}

function choosePlan(k, el) {
  ONBOARDING.data.plan = k;
  $('.plan').removeClass('selected');
  $(el).addClass('selected'); // L-024 / L-050: div selection, colour only, no radio semantics
}

function collect() {
  ONBOARDING.data.company_name = $('#company_name').val();
  ONBOARDING.data.legal_form = $('#legal_form').val();
  ONBOARDING.data.ice = $('#ice').val();
  ONBOARDING.data.contact_name = $('#contact_name').val();
  ONBOARDING.data.email = $('#contact_email').val();
  ONBOARDING.data.phone = $('#contact_phone').val();
  ONBOARDING.data.accepted_terms = $('#terms').is(':checked') ? '1' : '0';
}

function validateStep(name) {
  // L-041: 'company' / 'ident' / 'contact' never match the ids in STEPS ('step_company'...),
  // only the ICE branch works because somebody added the 'step_ident' alias later
  switch (name) {
    case 'company':
      if (!ONBOARDING.data.company_name) return 'Raison sociale obligatoire';
      break;
    case 'step_ident':
    case 'ident':
      // L-045: the only ICE check in the whole app
      if (!/^[0-9]{15}$/.test(ONBOARDING.data.ice)) return 'ICE invalide (15 chiffres)';
      break;
    case 'contact':
      if (!ONBOARDING.data.email || ONBOARDING.data.email.indexOf('@') < 0) return 'Email invalide';
      if (ONBOARDING.data.accepted_terms != '1') return 'Veuillez accepter les conditions'; // L-048
      break;
  }
  return null;
}

function showStep(i) {
  $('.wstep').hide();
  $('#' + STEPS[i]).show(); // L-042: focus stays on the button that is now hidden
  $('#steps .step').removeClass('current');
  $('#s' + (i + 1)).addClass('current');
  ONBOARDING.step = i;
  if (STEPS[i] == 'step_review') renderReview();
}

function nextStep() {
  collect();
  var err = validateStep(STEPS[ONBOARDING.step]);
  if (err) {
    $('#wizard-msg').html('<span class="err">' + err + '</span>'); // L-050: red text only
    return;
  }
  $('#wizard-msg').html('');
  showStep(ONBOARDING.step + 1); // L-044: no history entry, the back button leaves the page
}

function prevStep() {
  showStep(ONBOARDING.step - 1);
}

function renderReview() {
  var d = ONBOARDING.data;
  $('#review').html( // L-047 pattern: user input as HTML
    '<p>Société : <b>' + d.company_name + '</b> (' + d.legal_form + ')</p>' +
    '<p>ICE : ' + d.ice + '</p>' +
    '<p>Contact : ' + d.contact_name + ' - ' + d.email + ' - ' + d.phone + '</p>' +
    '<p>Offre : ' + (d.plan ? PLANS[d.plan].label : '<i>aucune</i>') + '</p>'
  );
}

function submitOnboarding() {
  // L-049: no guard, double click = two applications
  // L-046: callback pyramid, errors of the inner calls are swallowed
  $.post('/legacy/ajax/onboarding/check-company', { company_name: ONBOARDING.data.company_name }, function (r1) {
    if (r1.exists) {
      $('#wizard-msg').html('<span class="err">Cette société a déjà un dossier</span>');
    } else {
      $.post('/legacy/ajax/onboarding/check-email', { email: ONBOARDING.data.email }, function (r2) {
        if (r2.exists) {
          $('#wizard-msg').html('<span class="err">Email déjà utilisé</span>');
        } else {
          $.post('/legacy/ajax/onboarding/submit', ONBOARDING.data, function (r3) {
            if (r3.ok) {
              $.getJSON('/legacy/ajax/onboarding/confirmation/' + r3.id, function (r4) {
                $('.wstep').hide();
                $('#wizard-msg').html('<div class="alert alert-success">' + r4.message + '</div>'); // L-047
              });
            }
          });
        }
      });
    }
  });
}

$(function () {
  renderPlans();
  showStep(0);
});
