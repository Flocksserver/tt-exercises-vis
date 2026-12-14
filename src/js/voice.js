/*
 * voice.js — On-device Spracheingabe via VOSK (experimentell, in der UI so gekennzeichnet).
 *
 * Vosk (Kaldi als WASM, im Web-Worker) mit GRAMMATIK: ein Korpus typischer Diktat-Sätze, aus dem
 * Vosk ein kleines Sprachmodell baut – ausgegeben werden nur Wörter daraus, plausible Wortfolgen
 * werden bevorzugt. Gemessen (synthetische Stimmen, kleines DE-Modell): Wortfehlerrate 27,5 %
 * (alte Wortliste ohne aus/in) -> 9,7 % (Wortliste) -> 2,3 % (Satz-Korpus); ohne Grammatik 58 %.
 * Über den echten Aufnahmepfad (start/stop, simuliertes Mikro): 15/15 DE-Sätze exakt.
 * Gesprochene Kürzel („Vau Ha Te aus Er Ha“ -> VHT aus RH, „eff aitch tee“ -> FHT): echter
 * Aufnahmepfad 10/10 DE; Labor EN 16/18. Normale Sätze dadurch unverändert (15/15).
 * Streaming/Echtzeit, kleines Modell (~46 MB DE), kein GPU. Strikt lokal: kein Cloud, kein Key.
 * Lib (versions-fixiert, SRI-geprüft) + Modell werden ERST beim ersten Mic-Klick geladen; das
 * Modell wird (Cache API) gecacht -> danach offline.
 *
 * API (window.TTV.voice):
 *   isSupported() · normalize(text) · snap(text) · grammar(lang) · isRecording() · toggle(lang,{onStatus,onResult})
 * onStatus(state[, info]) state ∈ 'loading'(info=%)|'ready'|'listening'|'transcribing'|'done'|'error'
 * Klicks während das Modell lädt bzw. die letzte Phrase noch erkannt wird, werden ignoriert.
 */
(function (TTV) {
  'use strict';

  var LIB = 'https://cdn.jsdelivr.net/npm/vosk-browser@0.0.5/dist/vosk.js';
  // Subresource Integrity: der Browser führt die Lib nur aus, wenn sie Byte-genau dieser Version
  // entspricht (Schutz gegen manipulierte CDN-Auslieferung). Bei Versions-Update neu berechnen:
  // curl -s <LIB> | openssl dgst -sha384 -binary | openssl base64 -A
  var LIB_SRI = 'sha384-awOQQGMk/kZXYmAnuMBviyeRMevpXAXw8RX26LU20MMFlmGj7tp41wmP9MevbIEj';
  var MODELS = {
    de: 'https://ccoreilly.github.io/vosk-browser/models/vosk-model-small-de-0.15.tar.gz',
    en: 'https://ccoreilly.github.io/vosk-browser/models/vosk-model-small-en-us-0.15.tar.gz'
  };
  // ── Grammatik ──
  // Vosk baut aus der Grammatik-Liste ein kleines N-Gramm-Sprachmodell: jeder Eintrag ist ein Satz.
  // Darum übergeben wir keinen Wort-Haufen, sondern einen Korpus typischer Diktat-Sätze
  // („vorhand topspin aus vorhand in mitte“, „zwei mal vorhand mitte rückhand“ …). So lernt das
  // Modell plausible Wortfolgen (Seite→Schlag, aus→Position, zwei→mal), Abweichungen bleiben
  // über Backoff möglich. Alle Wörter stehen im Wortschatz des jeweiligen kleinen Modells
  // (geprüft gegen Gr.fst). „schupf“ fehlt im DE-Modell -> gesprochen als „schub“ erkannt und in
  // normalize() zurück auf „schupf“ gemappt.
  var LEX = {
    de: {
      side: ['vorhand', 'rückhand'],
      type: ['topspin', 'block', 'konter', 'flip', 'schub', 'schuss', 'aufschlag'],
      pos: ['vorhand', 'rückhand', 'mitte', 'mitte vorhand', 'mitte rückhand', 'weite vorhand', 'weite rückhand', 'tiefe vorhand', 'tiefe rückhand', 'ganzer tisch'],
      // („halblange“ fehlt im Modell -> nur „halblang“)
      depth: ['kurze', 'halblang', 'lange'], dir: ['diagonal', 'parallel'],
      from: 'aus', to: ['in', 'auf'], or: 'oder', range: 'bis', times: 'mal', num: ['zwei', 'drei', 'vier', 'fünf'],
      join: ['dann', 'danach', 'und'], free: 'frei', endless: 'endlos', corner: 'über ecke',
      extra: ['zweimal vorhand mitte rückhand', 'dreimal vorhand topspin diagonal', 'kurzer aufschlag in kurze mitte', 'langer aufschlag in lange rückhand', 'tiefe vorhand mitte rückhand'],
      // Gesprochene Kürzel („Vau Ha Te aus Er Ha“): das Modell kennt die Buchstaben als Wörter
      // (v h r t b k s f) UND als Silben (er ha te be ka es; „vau“/„ef“ fehlen). Beide Formen im
      // Korpus erkennen am besten (gemessen); normalize() fügt sie zu VHT/RH … zusammen.
      abbrSide: ['v h', 'r h'], abbrTech: ['t', 'b', 'k', 's', 'f'],
      syl: { r: 'er', h: 'ha', t: 'te', b: 'be', k: 'ka', s: 'es' }
    },
    en: {
      side: ['forehand', 'backhand'],
      type: ['topspin', 'block', 'counter', 'flip', 'push', 'smash', 'serve'],
      pos: ['forehand', 'backhand', 'middle', 'middle forehand', 'middle backhand', 'wide forehand', 'wide backhand', 'whole table'],
      depth: ['short', 'long'], dir: ['diagonal', 'parallel'],
      from: 'from', to: ['to'], or: 'or', range: 'through', times: 'times', num: ['two', 'three', 'four', 'five'],
      join: ['then', 'and'], free: 'free', endless: 'endless', corner: null,
      extra: ['short serve to short forehand', 'long serve to long backhand'],
      abbrSide: ['f h', 'b h'], abbrTech: ['t', 'b', 'c', 'f'],   // „eff aitch tee“ -> FHT
      syl: { f: 'ef', b: 'bee', t: 'tee', c: 'see' }
    }
  };

  // Korpus deterministisch aus Vorlagen erzeugen (rotierende Kombinationen statt Kreuzprodukt:
  // jede sinnvolle Wortfolge kommt vor, ohne dass einzelne Muster die Statistik dominieren).
  function corpus(lang) {
    var L = LEX[lang] || LEX.de, out = [], P = L.pos, i, n = 0;
    function pick(arr) { return arr[(n++) % arr.length]; }
    var strokes = [];
    L.side.forEach(function (s) { strokes.push(s); L.type.forEach(function (t) { strokes.push(s + ' ' + t); }); });
    L.type.forEach(function (t) { strokes.push(t); });
    strokes.forEach(function (st) {
      out.push(st);
      L.dir.forEach(function (d) { out.push(st + ' ' + d); out.push(st + ' ' + L.from + ' ' + pick(P) + ' ' + d); });
      P.forEach(function (p) { out.push(st + ' ' + L.from + ' ' + p); out.push(st + ' ' + pick(L.to) + ' ' + p); });
      L.depth.forEach(function (dp) { out.push(st + ' ' + pick(L.to) + ' ' + dp + ' ' + pick(P)); });
      out.push(st + ' ' + L.from + ' ' + pick(P) + ' ' + pick(L.to) + ' ' + pick(P));
      out.push(st + ' ' + pick(L.to) + ' ' + pick(P) + ' ' + L.or + ' ' + pick(P));
      out.push(st + ' ' + pick(L.to) + ' ' + pick(P) + ' ' + L.range + ' ' + pick(P));
      out.push(pick(L.num) + ' ' + L.times + ' ' + st + ' ' + L.from + ' ' + pick(P));
      out.push(st + ' ' + L.from + ' ' + pick(P) + ' ' + L.free);
      if (L.corner) out.push(st + ' ' + L.corner);
    });
    // mehrere Schläge hintereinander (mit und ohne Bindewort)
    for (i = 0; i < strokes.length; i++) {
      var a = strokes[i], b = strokes[(i * 7 + 3) % strokes.length];
      out.push(a + ' ' + L.from + ' ' + pick(P) + ' ' + b + ' ' + L.from + ' ' + pick(P));
      out.push(a + ' ' + pick(L.to) + ' ' + pick(P) + ' ' + pick(L.join) + ' ' + b + ' ' + pick(L.to) + ' ' + pick(P));
    }
    // Beinarbeit: Positionsfolgen, optional mit Wiederholung und freiem Ende
    for (i = 0; i < P.length * 3; i++) {
      var fw = pick(P) + ' ' + pick(P) + ' ' + pick(P);
      out.push(fw);
      out.push(fw + ' ' + pick(L.join) + ' ' + L.free);
      out.push(pick(L.num) + ' ' + L.times + ' ' + fw);
    }
    out.push(L.free); out.push(L.endless);
    return out.concat(L.extra, abbrCorpus(L));
  }

  // Sätze mit gesprochenen Kürzeln: Technik als Buchstaben („v h t“) bzw. Seite + Schlagwort
  // („v h topspin“), Positionen als Buchstaben oder ausgeschrieben gemischt.
  function abbrCorpus(L) {
    var out = [], n = 0, i, mid = L.pos[2];
    function pick(arr) { return arr[(n++) % arr.length]; }
    var P2 = L.abbrSide.concat([mid]), PX = P2.concat(L.pos.slice(0, 2));
    var strokes = [];
    L.abbrSide.forEach(function (s) {
      L.abbrTech.forEach(function (t) { strokes.push(s + ' ' + t); });
      L.type.forEach(function (t) { strokes.push(s + ' ' + t); });
    });
    strokes.forEach(function (st) {
      out.push(st);
      L.dir.forEach(function (d) { out.push(st + ' ' + d); });
      out.push(st + ' ' + L.from + ' ' + pick(PX));
      out.push(st + ' ' + pick(L.to) + ' ' + pick(PX));
      out.push(st + ' ' + L.from + ' ' + pick(P2) + ' ' + pick(L.to) + ' ' + pick(P2));
      out.push(st + ' ' + L.from + ' ' + pick(P2) + ' ' + pick(L.dir));
      out.push(st + ' ' + pick(L.to) + ' ' + pick(L.depth) + ' ' + pick(P2));
      out.push(st + ' ' + pick(L.to) + ' ' + pick(P2) + ' ' + L.or + ' ' + pick(P2));
      out.push(pick(L.num) + ' ' + L.times + ' ' + st + ' ' + pick(L.dir));
    });
    for (i = 0; i < strokes.length; i++) {
      var a = strokes[i], b = strokes[(i * 5 + 2) % strokes.length];
      out.push(a + ' ' + L.from + ' ' + pick(P2) + ' ' + b + ' ' + L.from + ' ' + pick(P2));
      out.push(a + ' ' + pick(L.to) + ' ' + pick(P2) + ' ' + pick(L.join) + ' ' + b);
    }
    for (i = 0; i < 9; i++) {
      var fw = pick(P2) + ' ' + pick(P2) + ' ' + pick(P2);
      out.push(fw); out.push(fw + ' ' + pick(L.join) + ' ' + L.free);
    }
    // dieselben Sätze nochmal mit Silben statt Einzelbuchstaben
    return out.concat(out.map(function (p) { return p.split(' ').map(function (w) { return L.syl[w] || w; }).join(' '); }));
  }
  function grammar(lang) { return corpus(lang).concat(['[unk]']); }
  function lexWords(lang) {
    var seen = {};
    corpus(lang).join(' ').split(' ').forEach(function (w) { if (w) seen[w] = true; });
    return Object.keys(seen);
  }

  var libP = null, models = {}, audioCtx = null, source = null, proc = null,
    stream = null, recording = false, starting = false, cb = {};

  function hasAC() { return !!(window.AudioContext || window.webkitAudioContext); }
  function isSupported() {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && hasAC() && typeof WebAssembly !== 'undefined';
  }
  function isRecording() { return recording; }

  // ── Wortschatz-Snapping + Normalisierung (Sicherheitsnetz zusätzlich zur Grammatik) ──
  var NUM = { zwei: 2, drei: 3, vier: 4, fünf: 5, fuenf: 5, sechs: 6, sieben: 7, acht: 8, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 };
  function normalize(text) {
    var t = String(text == null ? '' : text).trim();
    t = t.replace(/[.!?,;]+/g, ' ');
    t = t.replace(/\b([a-zäöüß]+)\s*mal\b/gi, function (m, w) { var n = NUM[w.toLowerCase()]; return n ? (n + ' mal') : m; });
    t = t.replace(/\b[a-zäöüß]+\b/gi, function (w) { var n = NUM[w.toLowerCase()]; return n != null ? String(n) : w; });
    t = t.replace(/\bschub\b/gi, 'schupf');   // DE-Modell kennt „schupf“ nicht -> als „schub“ erkannt
    return joinLetters(t.replace(/\s+/g, ' ').trim());
  }
  // Buchstaben-Kürzel zusammenfügen: „v h t aus r h“ -> „VHT aus RH“, „f h b“ -> „FHB“.
  // Ein Technik-Buchstabe b/f, auf den „h“ folgt, beginnt die NÄCHSTE Seite („aus v h b h b“ =
  // „aus VH BHB“). Übrig gebliebene Einzelbuchstaben sind Erkennungsrauschen und fliegen raus.
  var SYL_BACK = {};
  Object.keys(LEX).forEach(function (l) { var m = LEX[l].syl; Object.keys(m).forEach(function (k) { SYL_BACK[m[k]] = k; }); });
  function joinLetters(t) {
    var toks = t ? t.split(' ').map(function (w) { return SYL_BACK[w.toLowerCase()] || w; }) : [], out = [];
    for (var i = 0; i < toks.length; i++) {
      var a = toks[i].toLowerCase(), b = (toks[i + 1] || '').toLowerCase();
      if (/^[vrfb]$/.test(a) && b === 'h') {
        var side = a.toUpperCase() + 'H', c = (toks[i + 2] || '').toLowerCase(), d = (toks[i + 3] || '').toLowerCase();
        if (/^[tkcbfs]$/.test(c) && !(/^[fb]$/.test(c) && d === 'h')) { out.push(side + c.toUpperCase()); i += 2; }
        else { out.push(side); i += 1; }
        continue;
      }
      if (/^[a-zäöüß]$/i.test(a)) continue;
      out.push(toks[i]);
    }
    return out.join(' ');
  }
  // Snap-Vokabular = alle Grammatik-Wörter (beide Sprachen) + Kürzel/Schreibvarianten. Exakte
  // Treffer bleiben immer; unscharf eingerastet wird nur auf Wörter ab 4 Zeichen (sonst würde
  // z. B. „hand“ zu „and“ und zerlegte die Sequenz).
  var VOCAB = lexWords('de').concat(lexWords('en'), 'schupf vh rh fh bh rueckhand mid weit tief fuenf sechs sieben acht six seven eight'.split(' '));
  var EXACT = {}; VOCAB.forEach(function (w) { EXACT[w] = true; });
  var FUZZY = VOCAB.filter(function (w) { return w.length >= 4; });
  var ALIAS = { vorderhand: 'vorhand', vorder: 'vorhand', rück: 'rückhand', rueck: 'rückhand', mittel: 'mitte', mitter: 'mitte', mitt: 'mitte' };
  function lev(a, b) {
    var m = a.length, n = b.length; if (!m) return n; if (!n) return m;
    var prev = [], cur = [], i, j; for (j = 0; j <= n; j++) prev[j] = j;
    for (i = 1; i <= m; i++) { cur[0] = i; for (j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1)); var t = prev; prev = cur; cur = t; }
    return prev[n];
  }
  function snap(text) {
    var toks = String(text == null ? '' : text).toLowerCase().split(/\s+/), out = [];
    for (var k = 0; k < toks.length; k++) {
      var w = toks[k].replace(/[^a-zäöüß0-9]/g, ''); if (!w) continue;
      if (/^\d+$/.test(w)) { out.push(w); continue; }
      if (EXACT[w]) { out.push(w); continue; }
      if (ALIAS[w]) { out.push(ALIAS[w]); continue; }
      var best = null, bd = 99; for (var i = 0; i < FUZZY.length; i++) { var d = lev(w, FUZZY[i]); if (d < bd) { bd = d; best = FUZZY[i]; } }
      if (best && bd <= Math.max(1, Math.floor(w.length / 3))) out.push(best);
    }
    return out.join(' ');
  }

  function loadLib() {
    if (window.Vosk) return Promise.resolve(window.Vosk);
    if (libP) return libP;
    libP = new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = LIB; s.integrity = LIB_SRI; s.crossOrigin = 'anonymous';
      s.onload = function () { res(window.Vosk); };
      s.onerror = function () { libP = null; rej(new Error('lib')); };   // erneuter Versuch möglich
      document.head.appendChild(s);
    });
    return libP;
  }

  // Modell-tar.gz mit Fortschritt laden (Cache API -> 2. Mal sofort/offline), als Blob-URL.
  async function modelUrl(url, onPct) {
    try {
      var cache = await caches.open('ttv-vosk');
      var hit = await cache.match(url);
      if (hit) { if (onPct) onPct(100); return URL.createObjectURL(await hit.blob()); }
      var resp = await fetch(url);
      var total = +resp.headers.get('content-length') || 0, loaded = 0, chunks = [];
      var reader = resp.body.getReader();
      for (;;) { var r = await reader.read(); if (r.done) break; chunks.push(r.value); loaded += r.value.length; if (total && onPct) onPct(Math.min(100, Math.round(loaded / total * 100))); }
      var blob = new Blob(chunks);
      try { await cache.put(url, new Response(blob, { headers: { 'content-type': 'application/gzip' } })); } catch (e) { /* ignore */ }
      return URL.createObjectURL(blob);
    } catch (e) { return url; }   // Fallback: direkte URL, Lib lädt selbst (ohne %)
  }

  // Modell je Sprache genau EINMAL laden (Promise wird gemerkt; Fehlschlag darf erneut versucht werden).
  function ensureModel(lang, onStatus) {
    if (models[lang]) return models[lang];
    models[lang] = (async function () {
      var Vosk = await loadLib();
      if (onStatus) onStatus('loading', 0);
      var url = MODELS[lang] || MODELS.de;
      var src = await modelUrl(url, function (p) { if (onStatus) onStatus('loading', p); });
      var model;
      try { model = await Vosk.createModel(src); }
      catch (e) { if (src !== url) model = await Vosk.createModel(url); else throw e; }
      if (onStatus) onStatus('ready');
      return model;
    })();
    models[lang].catch(function () { delete models[lang]; });
    return models[lang];
  }

  // Ein Recognizer pro Diktat. Wichtig (vosk-browser 0.0.5): rec.on() filtert NICHT nach
  // Recognizer – jeder Listener sieht die Nachrichten ALLER Recognizer desselben Modells. Darum
  // nach recognizerId filtern. Abschluss über rec.remove(): der Worker antwortet mit
  // FinalResult() als 'result'-Event (in Reihenfolge NACH allen Audio-Chunks) -> letzte Phrase
  // vollständig, ohne Stille-Trick. Grammatik bauen kostet ~0,1 s (gemessen), egal.
  var session = null;
  function listen(sess) {
    var id = sess.rec.id;
    sess.rec.on('result', function (m) {
      if (!m || m.recognizerId !== id) return;
      if (m.result && m.result.text) sess.acc += ' ' + m.result.text;
      sess.partial = '';
      if (sess.closing) sess.finish();
    });
    sess.rec.on('partialresult', function (m) {
      if (m && m.recognizerId === id && m.result) sess.partial = m.result.partial || '';
    });
  }
  // Audio als KOPIE senden: die Lib überträgt (transfer) den Puffer an den Worker; der
  // Original-Puffer gehört dem Browser-Audiograph.
  function feed(rec, samples, rate) { rec.acceptWaveformFloat(new Float32Array(samples), rate); }

  function start(lang, opts) {
    if (recording || starting || session) return;
    starting = true;
    cb = opts || {};
    ensureModel(lang, cb.onStatus).then(function (model) {
      return navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then(function (s) {
        stream = s; recording = true; starting = false;
        var AC = window.AudioContext || window.webkitAudioContext; audioCtx = new AC();
        var sess = session = { rec: new model.KaldiRecognizer(audioCtx.sampleRate, JSON.stringify(grammar(lang))), acc: '', partial: '', closing: false, cb: cb };
        listen(sess);
        source = audioCtx.createMediaStreamSource(s);
        proc = audioCtx.createScriptProcessor(4096, 1, 1);
        proc.onaudioprocess = function (e) { try { feed(sess.rec, e.inputBuffer.getChannelData(0), e.inputBuffer.sampleRate); } catch (err) { /* ignore */ } };
        source.connect(proc); proc.connect(audioCtx.destination);
        if (cb.onStatus) cb.onStatus('listening');
      });
    }).catch(function (e) { recording = false; starting = false; session = null; if (cb.onStatus) cb.onStatus('error', e); });
  }

  function stop() {
    if (!recording || !session) return;
    recording = false;
    var sess = session;
    try { if (proc) { proc.disconnect(); proc.onaudioprocess = null; } if (source) source.disconnect(); } catch (e) { /* ignore */ }
    if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
    if (audioCtx && audioCtx.close) { try { audioCtx.close(); } catch (e) { /* ignore */ } }
    audioCtx = null; proc = null; source = null;
    if (sess.cb.onStatus) sess.cb.onStatus('transcribing');
    var done = false, timer = null;
    sess.finish = function () {
      if (done) return;
      done = true; clearTimeout(timer);
      if (session === sess) session = null;
      var text = normalize(snap((sess.acc + ' ' + sess.partial).trim()));
      if (sess.cb.onStatus) sess.cb.onStatus('done');
      if (text && sess.cb.onResult) sess.cb.onResult(text);
    };
    sess.closing = true;
    // Fallback, falls der Worker nicht antwortet: abgeschlossene Phrasen + letzter Zwischenstand
    timer = setTimeout(sess.finish, 3000);
    try { sess.rec.remove(); } catch (e) { sess.finish(); }
  }

  function toggle(lang, opts) { if (recording) stop(); else start(lang, opts); }

  TTV.voice = { isSupported: isSupported, isRecording: isRecording, normalize: normalize, snap: snap, grammar: grammar, toggle: toggle, start: start, stop: stop };
})(window.TTV = window.TTV || {});
