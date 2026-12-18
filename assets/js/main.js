/* American Eagle Septic — form handling + small enhancements.
   The form works without JavaScript: it is a plain POST to the Vision endpoint
   and the visitor comes back with ?submitted=1. JS only upgrades it to an
   inline confirmation, which is shown ONLY on confirmed receipt. */
(function () {
  'use strict';

  var ENDPOINT = 'https://vision.leadrai.com/api/forms/8e6abe3d0a325ade625ec53957fbc872';

  var form = document.getElementById('estimateForm');
  var statusBox = document.getElementById('formStatus');
  var errorBox = document.getElementById('formError');
  var submitBtn = document.getElementById('submitBtn');
  var pageField = document.getElementById('pageField');

  /* current page url, so the visitor returns to the right place */
  if (pageField) pageField.value = window.location.href;

  var yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ---- confirmation after a plain (no-JS) submission ---- */
  function showConfirmation(scroll) {
    if (!statusBox) return;
    statusBox.hidden = false;
    if (form) form.hidden = true;
    if (scroll) {
      try {
        statusBox.scrollIntoView({ block: 'center', behavior: 'smooth' });
      } catch (e) {
        statusBox.scrollIntoView();
      }
    }
  }

  try {
    if (new URLSearchParams(window.location.search).get('submitted') === '1') {
      showConfirmation(false);
    }
  } catch (e) { /* older browsers: plain page simply shows the form */ }

  if (!form) return;

  /* ---- validation with visible, per-field messages ---- */
  var FIELDS = [
    { id: 'f-name', label: 'your name' },
    { id: 'f-phone', label: 'a callback number' },
    { id: 'f-loc', label: 'the service location' },
    { id: 'f-req', label: 'your request' }
  ];

  function clearFieldError(el) {
    el.removeAttribute('aria-invalid');
    el.removeAttribute('aria-describedby');
    var msg = el.parentNode.querySelector('.field-error');
    if (msg) msg.parentNode.removeChild(msg);
  }

  function setFieldError(el, text) {
    clearFieldError(el);
    var id = el.id + '-error';
    var msg = document.createElement('p');
    msg.className = 'field-error';
    msg.id = id;
    msg.textContent = text;
    el.setAttribute('aria-invalid', 'true');
    el.setAttribute('aria-describedby', id);
    el.parentNode.appendChild(msg);
  }

  FIELDS.forEach(function (f) {
    var el = document.getElementById(f.id);
    if (el) el.addEventListener('input', function () { clearFieldError(el); });
  });

  var request = document.getElementById('f-req');
  var serviceCue = document.getElementById('serviceCue');
  var generated = '';
  var messages = {
    pumping: 'I’d like an estimate for pumping my septic tank.',
    inspection: 'I’d like to have my septic system inspected.',
    repair: 'I’d like an estimate for a septic repair.',
    maintenance: 'I’d like an estimate for routine septic system maintenance.',
    unsure: 'I’m not sure what service I need. Please call me to discuss the symptoms.'
  };

  function showChoice(label, preserved, service) {
    serviceCue.hidden = false;
    serviceCue.querySelector('p').textContent = label + (preserved
      ? ' — We kept your wording. Check that your request below describes the service you want.'
      : service === 'unsure' ? ' — Tell us what you noticed and when it started.'
      : ' — You can edit your request below.');
  }

  var selected;
  request.addEventListener('input', function () {
    if (!generated) return;
    generated = '';
    showChoice(selected, true);
  });

  document.querySelectorAll('[data-service]').forEach(function (link) {
    link.addEventListener('click', function (event) {
      if (form.hidden || submitBtn.disabled || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      var service = link.getAttribute('data-service');
      selected = link.textContent.trim();
      var preserved = request.value.trim() !== '' && request.value !== generated;
      if (!preserved) {
        generated = messages[service];
        request.value = generated;
        clearFieldError(request);
      }
      showChoice(selected, preserved, service);
    });
  });

  function validate() {
    var firstBad = null;
    FIELDS.forEach(function (f) {
      var el = document.getElementById(f.id);
      if (!el) return;
      var value = el.value.trim();
      if (!value) {
        setFieldError(el, 'Please enter ' + f.label + '.');
        if (!firstBad) firstBad = el;
        return;
      }
      if (f.id === 'f-phone' && (value.replace(/\D/g, '').length < 10)) {
        setFieldError(el, 'Please enter a 10-digit phone number we can call back.');
        if (!firstBad) firstBad = el;
        return;
      }
      clearFieldError(el);
    });
    return firstBad;
  }

  function showError(text) {
    if (!errorBox) return;
    errorBox.textContent = text;
    errorBox.hidden = false;
  }

  function hideError() {
    if (!errorBox) return;
    errorBox.hidden = true;
    errorBox.textContent = '';
  }

  form.addEventListener('submit', function (event) {
    hideError();

    var firstBad = validate();
    if (firstBad) {
      event.preventDefault();
      firstBad.focus();
      return;
    }

    /* no fetch support: let the plain POST happen */
    if (typeof window.fetch !== 'function' || typeof FormData !== 'function') return;

    event.preventDefault();

    if (pageField) pageField.value = window.location.href;

    var data = {};
    new FormData(form).forEach(function (value, key) {
      data[key] = typeof value === 'string' ? value.trim() : value;
    });
    data._page = window.location.href;

    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending…';

    fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(data)
    })
      .then(function (response) {
        return response.json().then(
          function (json) { return { ok: response.ok, json: json }; },
          function () { return { ok: response.ok, json: null }; }
        );
      })
      .then(function (result) {
        /* success ONLY on confirmed receipt */
        if (result.ok && result.json && result.json.ok === true) {
          showConfirmation(true);
          return;
        }
        throw new Error('not confirmed');
      })
      .catch(function () {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Send estimate request';
        showError('We could not confirm your request went through. Please try again, or call (346) 218-2590 and we will take the details over the phone.');
      });
  });
})();
