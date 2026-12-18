/*
 * live.js — Live-Zeichnen: ein Assistent (über den TT-Hub-MCP-Server, Tool drill_live_update)
 * schickt die Übung, während der Nutzer spricht; diese Seite zeichnet sie sofort neu.
 *
 *   /training/?live=482917     sechsstelliger Code aus drill_live_start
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

  var bar, code, api, source, version = -1, state = 'connecting', updatedAt = null, wakeLock = null, retry = null;

  function T(k) { return TTV.i18n ? TTV.i18n.t(k) : k; }

  function render() {
    if (!bar) return;
    bar.setAttribute('data-state', state);
    bar.querySelector('.live-code').textContent = code ? T('liveCode').replace('{0}', spoken(code)) : '';
    var text = {
      connecting: T('liveConnecting'),
      waiting: T('liveWaiting'),
      connected: updatedAt ? T('liveUpdated').replace('{0}', updatedAt.toLocaleTimeString()) : T('liveWaiting'),
      reconnecting: T('liveReconnecting'),
      unknown: T('liveUnknown'),
      ended: T('liveEnded'),
      invalid: T('liveInvalid')
    }[state];
    bar.querySelector('.live-status').textContent = text;
    bar.querySelector('.live-other').textContent = T('liveOther');
    bar.querySelector('.live-label').textContent = T('liveLabel');
  }

  function setState(s) { state = s; render(); }

  function show(s) {
    if (s.version === version) return;
    version = s.version;
    if (s.drill) {
      TTV.app.applyDrill(s.drill);
      updatedAt = new Date();
      var svg = document.getElementById('svgContainer');
      if (svg) {
        svg.classList.remove('live-flash');
        void svg.offsetWidth;   // Animation neu starten
        svg.classList.add('live-flash');
      }
      setState('connected');
    } else {
      TTV.app.clear();
      setState('waiting');
    }
  }

  function check() {
    return fetch(api + code, { cache: 'no-store' }).then(function (r) {
      if (r.status === 404) return null;
      if (!r.ok) throw new Error('status ' + r.status);
      return r.json();
    });
  }

  function connect() {
    clearTimeout(retry);
    if (source) source.close();
    source = new EventSource(api + code + '/events');
    source.addEventListener('drill', function (e) { show(JSON.parse(e.data)); });
    source.addEventListener('end', function () { source.close(); setState('ended'); });
    source.onerror = function () {
      if (state === 'ended') return;
      setState('reconnecting');
      if (source.readyState !== EventSource.CLOSED) return;   // der Browser verbindet selbst neu
      // geschlossen (z. B. 404 nach einem Neustart des Servers): nachsehen, ob es den Code noch gibt
      retry = setTimeout(function () {
        check().then(function (s) { if (s) connect(); else setState('unknown'); }, function () { connect(); });
      }, 3000);
    };
  }

  // Bildschirm anlassen, solange die Seite live zeigt (z. B. Tablet an der Platte)
  function keepAwake() {
    if (!navigator.wakeLock || document.visibilityState !== 'visible' || wakeLock) return;
    navigator.wakeLock.request('screen').then(function (l) {
      wakeLock = l;
      l.addEventListener('release', function () { wakeLock = null; });
    }, function () { /* nicht erlaubt: egal */ });
  }

  function start() {
    var param = new URLSearchParams(location.search).get('live');
    if (param == null) return;
    bar = document.getElementById('liveBar');
    if (!bar || !TTV.app) return;
    document.body.classList.add('is-live');
    bar.hidden = false;
    document.addEventListener('ttv:lang', render);
    code = normalizeCode(param);
    if (!code) { setState('invalid'); return; }
    api = apiBase(location.search, location.hostname);
    setState('connecting');
    keepAwake();
    document.addEventListener('visibilitychange', keepAwake);
    begin();
  }

  function begin() {
    check().then(function (s) {
      if (!s) { setState('unknown'); return; }
      show(s);
      connect();
    }, function () { setState('reconnecting'); retry = setTimeout(begin, 5000); });
  }

  TTV.live = { start: start, normalizeCode: normalizeCode, apiBase: apiBase };
})(window.TTV = window.TTV || {});
