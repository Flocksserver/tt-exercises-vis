/*
 * live.js — Live-Zeichnen: ein Assistent (über den TT-Hub-MCP-Server, Tool drill_live_update)
 * schickt die Übung, während der Nutzer spricht; diese Seite zeigt sie sofort an.
 *
 *   /training/?live=482917     sechsstelliger Code aus drill_live_start
 *   /training/?live=           Code eingeben (tt.flocksserver.de/live leitet hierher)
 *
 * Im Live-Modus ist die Seite eine Anzeige: Grafik, Notation, Export, Vollbild. Bearbeiten
 * öffnet den normalen Übungsdesigner mit der Übung in einem neuen Tab.
 *
 * Der Server (tt-hub/mcp/src/live.js) liefert GET /mcp/live/<code> (Stand, 404 bei unbekanntem
 * Code) und /mcp/live/<code>/events (Server-Sent Events „drill“ und „end“).
 */
(function (TTV) {
  'use strict';

  /** "482 917", "482-917" → "482917"; null, wenn es keine sechs Ziffern sind. */
  function normalizeCode(code) {
    var digits = String(code == null ? '' : code).replace(/[\s.\-–]/g, '');
    return /^\d{6}$/.test(digits) ? digits : null;
  }
  function spoken(code) { return code.slice(0, 3) + ' ' + code.slice(3); }

  /** Adresse der Live-API; nur auf localhost per ?liveapi= umlenkbar (Entwicklung). */
  function apiBase(search, hostname) {
    var api = new URLSearchParams(search || '').get('liveapi');
    if (api && /^(localhost|127\.0\.0\.1)$/.test(hostname || '')) return api.replace(/\/?$/, '/');
    return '/mcp/live/';
  }

  var dom = {};
  var code = null, api, source = null, version = -1, state = 'connecting', updatedAt = null;
  var wakeLock = null, retry = null, checking = false;

  function T(k) { return TTV.i18n ? TTV.i18n.t(k) : k; }

  // --- Statusleiste ----------------------------------------------------------

  function render() {
    dom.bar.setAttribute('data-state', state);
    dom.bar.querySelector('.live-code').textContent = code ? T('liveCode').replace('{0}', spoken(code)) : '';
    var text = {
      connecting: T('liveConnecting'),
      waiting: T('liveWaiting'),
      connected: updatedAt ? T('liveUpdated').replace('{0}', updatedAt.toLocaleTimeString()) : T('liveWaiting'),
      reconnecting: T('liveReconnecting'),
      unknown: T('liveUnknown'),
      ended: T('liveEnded')
    }[state] || '';
    dom.bar.querySelector('.live-status').textContent = text;
    dom.bar.querySelector('.live-label').textContent = T('liveLabel');
    if (dom.fullscreen) dom.fullscreen.textContent = T(document.fullscreenElement ? 'liveFullscreenExit' : 'liveFullscreen');
    if (state === 'connected' || state === 'waiting') renderNotation();
  }

  function setState(s) { state = s; render(); }

  // --- Anzeige: Titel, Grafik, Notation, Export ------------------------------

  var drill = null;
  function renderNotation() {
    var hasDrill = !!drill;
    dom.title.hidden = !(drill && drill.title);
    dom.title.textContent = (drill && drill.title) || '';
    dom.notation.hidden = !hasDrill;
    dom.notation.innerHTML = '';
    if (hasDrill) dom.notation.appendChild(TTV.app.notation());
    dom.edit.href = TTV.app.editUrl();
    [dom.edit, dom.print, document.getElementById('btnPng'), document.getElementById('btnSvg'), document.getElementById('btnLink')]
      .forEach(function (b) { if (b) b.classList.toggle('is-disabled', !hasDrill); });
  }

  function show(s) {
    if (s.version === version) return;
    version = s.version;
    drill = s.drill;
    if (drill) {
      TTV.app.applyDrill(drill);
      updatedAt = new Date();
      dom.svg.classList.remove('live-flash');
      void dom.svg.offsetWidth;   // Animation neu starten
      dom.svg.classList.add('live-flash');
      setState('connected');
    } else {
      TTV.app.clear();
      setState('waiting');
    }
  }

  // --- Verbindung ------------------------------------------------------------

  function check(c) {
    return fetch(api + c, { cache: 'no-store' }).then(function (r) {
      if (r.status === 404) return null;
      if (!r.ok) throw new Error('status ' + r.status);
      return r.json();
    });
  }

  function disconnect() {
    clearTimeout(retry);
    if (source) { source.close(); source = null; }
  }

  // Öffnet den Push-Kanal; sein erstes Ereignis ist der aktuelle Stand, eine eigene Abfrage
  // vorher spart sich die Seite (ein Hin und Zurück weniger bis zur ersten Zeichnung).
  function connect() {
    disconnect();
    var received = false;
    source = new EventSource(api + code + '/events');
    source.addEventListener('drill', function (e) { received = true; show(JSON.parse(e.data)); });
    source.addEventListener('end', function () { disconnect(); setState('ended'); });
    source.onerror = function () {
      if (state === 'ended') return;
      if (!received) {
        // noch nichts angekommen: unbekannter Code (404) oder keine Verbindung?
        disconnect();
        check(code).then(function (s) {
          if (!s) showEntry(T('liveUnknownLong'), true, code);
          else { setState('reconnecting'); retry = setTimeout(connect, 2000); }
        }, function () { setState('reconnecting'); retry = setTimeout(connect, 5000); });
        return;
      }
      setState('reconnecting');
      if (source.readyState !== EventSource.CLOSED) return;   // der Browser verbindet selbst neu
      // geschlossen (z. B. 404 nach einem Neustart des Servers): nachsehen, ob es den Code noch gibt
      retry = setTimeout(function () {
        check(code).then(function (s) { if (s) connect(); else setState('unknown'); }, function () { connect(); });
      }, 3000);
    };
  }

  function follow(c, first) {
    code = c;
    version = -1;
    drill = null;
    updatedAt = null;
    document.body.classList.remove('live-entering');
    dom.entry.hidden = true;
    dom.bar.hidden = false;
    setState('connecting');
    keepAwake();
    if (first) show(first);
    connect();
  }

  // --- Code eingeben ---------------------------------------------------------

  function digits(s) { return String(s).replace(/\D/g, '').slice(0, 6); }
  function pretty(d) { return d.length > 3 ? d.slice(0, 3) + ' ' + d.slice(3) : d; }

  function entryMessage(text, error) {
    dom.entryMsg.textContent = text || '';
    dom.entryMsg.classList.toggle('is-error', !!error);
    dom.codeInput.setAttribute('aria-invalid', error ? 'true' : 'false');
  }

  function showEntry(message, error, preset) {
    disconnect();
    document.body.classList.add('live-entering');
    dom.bar.hidden = true;
    dom.entry.hidden = false;
    dom.codeInput.value = pretty(digits(preset || ''));
    entryMessage(message, error);
    dom.codeInput.focus();
  }

  function submitEntry() {
    var c = normalizeCode(dom.codeInput.value);
    if (!c) { entryMessage(T('liveInvalid'), true); return; }
    if (checking) return;
    checking = true;
    entryMessage(T('liveChecking'));
    check(c).then(function (s) {
      checking = false;
      if (!s) { entryMessage(T('liveUnknownLong'), true); return; }
      var q = new URLSearchParams(location.search);
      q.set('live', c);
      history.replaceState(null, '', location.pathname + '?' + q.toString());
      follow(c, s);
    }, function () {
      checking = false;
      entryMessage(T('liveNoConnection'), true);
    });
  }

  // --- Bildschirm an, Vollbild -----------------------------------------------

  // Bildschirm anlassen, solange die Seite live zeigt (z. B. Tablet an der Platte)
  function keepAwake() {
    if (!navigator.wakeLock || document.visibilityState !== 'visible' || wakeLock) return;
    navigator.wakeLock.request('screen').then(function (l) {
      wakeLock = l;
      l.addEventListener('release', function () { wakeLock = null; });
    }, function () { /* nicht erlaubt: egal */ });
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else dom.card.requestFullscreen().catch(function () { /* abgelehnt: egal */ });
  }

  // --- Start -----------------------------------------------------------------

  function start() {
    var param = new URLSearchParams(location.search).get('live');
    if (param == null || !TTV.app) return;
    dom.bar = document.getElementById('liveBar');
    dom.entry = document.getElementById('liveEntry');
    dom.entryMsg = document.getElementById('liveEntryMsg');
    dom.codeInput = document.getElementById('liveCodeInput');
    dom.title = document.getElementById('liveTitle');
    dom.notation = document.getElementById('liveNotation');
    dom.svg = document.getElementById('svgContainer');
    dom.card = document.querySelector('.tool-card');
    dom.edit = document.getElementById('btnEdit');
    dom.print = document.getElementById('btnLivePrint');
    dom.fullscreen = document.getElementById('btnFullscreen');
    if (!dom.bar || !dom.entry) return;

    document.body.classList.add('is-live');
    api = apiBase(location.search, location.hostname);
    document.addEventListener('ttv:lang', render);
    document.addEventListener('visibilitychange', keepAwake);

    dom.bar.querySelector('.live-other').addEventListener('click', function () { showEntry(''); });
    dom.codeInput.addEventListener('input', function () {
      var d = digits(dom.codeInput.value);
      dom.codeInput.value = pretty(d);
      if (d.length === 6) submitEntry(); else entryMessage('');
    });
    dom.entry.addEventListener('submit', function (e) { e.preventDefault(); submitEntry(); });
    dom.print.addEventListener('click', function () { TTV.app.printCard(); });
    if (document.fullscreenEnabled && dom.card.requestFullscreen) {
      dom.fullscreen.addEventListener('click', toggleFullscreen);
      document.addEventListener('fullscreenchange', render);
    } else {
      dom.fullscreen.remove();   // z. B. iPhone: kein Vollbild für Elemente
      dom.fullscreen = null;
    }

    var c = normalizeCode(param);
    if (c) follow(c);
    else showEntry(param ? T('liveInvalid') : '', !!param, param);
  }

  TTV.live = { start: start, normalizeCode: normalizeCode, apiBase: apiBase };
})(window.TTV = window.TTV || {});
