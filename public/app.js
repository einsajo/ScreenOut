/*
 * ScreenOut dashboard client. Dumb renderer (docs/DESIGN.md §7):
 * all state transitions arrive over /ws/dashboard; this file owns only
 * form input, the client-side countdown tick (anchored to server endsAt),
 * and DOM updates.
 *
 * TODO(M4): implement full state machine per docs/DESIGN.md §3 and the
 * dossier reveal per §4, driven by these server events:
 *   { type:"call.status", status:"countdown"|"ringing"|"connected"|"in_progress"|"completed"|"failed", sessionId, endsAt?, tail? }
 *   { type:"call.telemetry", chip:"physical"|"farfield"|"news" }
 *   { type:"call.reveal", dossier:{...} }
 */
(function () {
  'use strict';

  var phoneInput = document.getElementById('phone');
  var fireButton = document.getElementById('fire');
  var formError = document.getElementById('form-error');
  var consolePanel = document.getElementById('console');
  var stateLine = document.getElementById('state-line');
  var callerLine = document.getElementById('caller-line');
  var timerLine = document.getElementById('timer-line');
  var chips = document.getElementById('chips');
  var lineStateValue = document.getElementById('line-state-value');
  var lineDot = document.getElementById('line-dot');

  var selectedTriggerId = null;
  var countdownEndsAt = null;

  // --- trigger selection ---
  document.querySelectorAll('.trigger').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('.trigger').forEach(function (b) { b.setAttribute('aria-checked', 'false'); });
      btn.setAttribute('aria-checked', 'true');
      selectedTriggerId = btn.getAttribute('data-trigger-id');
      fireButton.disabled = false;
    });
  });

  // --- fire ---
  fireButton.addEventListener('click', function () {
    formError.hidden = true;
    if (!selectedTriggerId) return;
    fetch('/api/trigger', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ phone: phoneInput.value, triggerId: selectedTriggerId }),
    })
      .then(function (res) { return res.json().then(function (body) { return { ok: res.ok, body: body }; }); })
      .then(function (r) {
        if (!r.ok) {
          formError.textContent = r.body.error || 'The line did not pick up. Try again.';
          formError.hidden = false;
          return;
        }
        countdownEndsAt = Date.now() + r.body.countdownSeconds * 1000;
        setState('countdown');
        setInputsLocked(true);
      })
      .catch(function () {
        formError.textContent = 'The line did not pick up. Check your connection.';
        formError.hidden = false;
      });
  });

  // --- rendering ---
  function setState(state, detail) {
    consolePanel.setAttribute('data-state', state);
    lineStateValue.textContent = state.toUpperCase().replace('_', ' ');
    lineDot.className = 'dot' + (state === 'in_progress' ? ' live' : state === 'ringing' || state === 'countdown' ? ' ringing' : '');
    chips.hidden = !(state === 'in_progress' || state === 'connected');

    switch (state) {
      case 'countdown':
        stateLine.textContent = 'ScreenOut line routing… step away from your screen.';
        callerLine.textContent = 'Caller: —';
        break;
      case 'ringing':
        stateLine.textContent = 'Calling ' + (detail && detail.tail ? '•••' + detail.tail : '…');
        callerLine.textContent = 'Caller: —';
        break;
      case 'connected':
      case 'in_progress':
        stateLine.textContent = 'on the line';
        callerLine.textContent = 'Caller: [UNKNOWN — LISTENING...]';
        break;
      case 'idle':
      default:
        stateLine.textContent = 'idle';
        callerLine.textContent = 'Caller: —';
        timerLine.textContent = '--:--';
        setInputsLocked(false);
    }
  }

  function setInputsLocked(locked) {
    phoneInput.disabled = locked;
    fireButton.disabled = locked;
    document.querySelectorAll('.trigger').forEach(function (b) { b.disabled = locked; });
  }

  // countdown tick, anchored to the server's endsAt (survives jitter)
  setInterval(function () {
    if (consolePanel.getAttribute('data-state') === 'countdown' && countdownEndsAt) {
      var remaining = Math.max(0, Math.ceil((countdownEndsAt - Date.now()) / 1000));
      timerLine.textContent = 'ScreenOut line routing in ' + remaining + 's… step away from your screen.';
      if (remaining === 0) countdownEndsAt = null;
    }
  }, 250);

  // --- server events ---
  var ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws/dashboard');
  ws.onmessage = function (event) {
    try {
      var msg = JSON.parse(event.data);
      if (msg.type === 'call.status') {
        if (msg.status === 'completed' || msg.status === 'failed') {
          setState('idle');
        } else {
          setState(msg.status, msg);
        }
      }
      // TODO(M4): call.telemetry → chip .hit; call.reveal → dossier (DESIGN §4).
    } catch (e) { /* ignore malformed frames */ }
  };
})();
