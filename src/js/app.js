/*
 * app.js — UI: Eingabe-Tabelle, Live-Validierung, Auto-Render, Beispiele, Export.
 */
(function (TTV) {
  'use strict';

  var MAX_ROWS = 10;
  var MIN_ROWS = 1;

  // Standard-Übung und Beispielkatalog kommen aus examples.js (separat testbar).
  var EXAMPLES = TTV.examples.EXAMPLES;

  function isEn() { return TTV.i18n && TTV.i18n.lang === 'en'; }
  function exRows(ex) { return (isEn() && ex.rowsEn) ? ex.rowsEn : ex.rows; }
  function defaultRows() { return (isEn() && TTV.examples.DEFAULT_ROWS_EN) ? TTV.examples.DEFAULT_ROWS_EN : TTV.examples.DEFAULT_ROWS; }

  var pristine = null;   // 'default' | Beispiel-Objekt | null (vom Nutzer bearbeitet)

  var state = [];
  var mode = 'table';        // 'table' | 'sequence'
  var seqPristine = true;    // Sequenz-Textfeld noch unverändert (für Sprachwechsel-Neuladen)
  var renderTimer = null;
  var dom = {};

  function debouncedRender() {
    if (renderTimer) clearTimeout(renderTimer);
    renderTimer = setTimeout(renderNow, 180);
  }

  // --- Sequenz-Modus (Zerlegung & Zyklen in sequence.js) -----------------

  // Standard-Sequenz aus examples.js (authentische CampMappe-Übung), je Sprache.
  function defaultSeqText() {
    return (isEn() && TTV.examples.DEFAULT_SEQ_EN) ? TTV.examples.DEFAULT_SEQ_EN : TTV.examples.DEFAULT_SEQ;
  }

  // Fehleranzeige über DIESELBE Zerlegung wie das Rendering (kein stiller Fehler-Tisch).
  function validateSeq() {
    var r = TTV.sequence.validate(dom.seqA.value, dom.seqB.value);
    dom.seqError.textContent = r.valid ? '' : errText(r);
  }

  function setMode(m) {
    mode = m;
    dom.panelTable.hidden = m !== 'table';
    dom.panelSequence.hidden = m !== 'sequence';
    [].forEach.call(dom.modeBtns, function (b) {
      var on = b.getAttribute('data-mode-btn') === m;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;                 // Roving tabindex (ARIA Tabs-Muster)
    });
    renderNow();
  }

  // Sprache mit der TT-Hub-Kopfzeile (shell/tt-shell.js) koppeln: deren
  // DE/EN-Umschalter ersetzt die frueheren Flaggen. Beide Richtungen, ohne Schleife.
  function bridgeShellLang() {
    var shell = window.TTShell;
    if (!shell || !TTV.i18n) return;
    window.addEventListener('tt-lang', function (e) {
      if (e.detail && e.detail.lang !== TTV.i18n.lang) TTV.i18n.setLang(e.detail.lang);
    });
    document.addEventListener('ttv:lang', function (e) {
      if (e.detail && shell.getLang() !== e.detail.lang) shell.setLang(e.detail.lang);
    });
    if (shell.hasPreference()) {
      if (shell.getLang() !== TTV.i18n.lang) TTV.i18n.setLang(shell.getLang());
    } else if (shell.getLang() !== TTV.i18n.lang) {
      shell.setLang(TTV.i18n.lang);
    }
  }

  function buildParsedRows() {
    var rows = [];
    var balleimer = dom.multiball.checked;
    state.forEach(function (row, i) {
      var pa = TTV.notation.parseCell(row.a);
      var pb = balleimer ? { type: 'empty' } : TTV.notation.parseCell(row.b);
      if (pa.type === 'empty' && pb.type === 'empty') return;
      rows.push({ a: pa, b: pb, src: i });   // src = Tabellenzeile (Leerzeilen werden übersprungen)
    });
    return rows;
  }

  function T(k) { return TTV.i18n ? TTV.i18n.t(k) : k; }
  function errText(res) { return res.valid ? '' : (TTV.i18n ? TTV.i18n.error(res.code, res.arg, res.suggestion) : res.message); }

  function emptyHint() {
    var hint = document.createElement('p');
    hint.className = 'svg-empty';
    hint.textContent = T(document.body.classList.contains('is-live') ? 'liveEmpty' : 'svgEmpty');
    return hint;
  }

  function renderNow() {
    if (mode === 'sequence') validateSeq();
    var seqMode = mode === 'sequence';
    var balleimer = seqMode ? dom.seqMultiball.checked : dom.multiball.checked;
    var built = seqMode ? TTV.sequence.build(dom.seqA.value, dom.seqB.value) : null;
    var parsedRows = seqMode ? built.rows : buildParsedRows();
    dom.svgContainer.innerHTML = '';
    if (!seqMode) clearWarnings();
    if (parsedRows.length === 0) { dom.svgContainer.appendChild(emptyHint()); return; }
    var opts = balleimer ? { multiball: true, feeder: 'B' } : {};
    if (seqMode && built.groups.length) opts.repeatGroups = built.groups;   // „×N"-Klammern
    // B nur ableiten, wenn kein Balleimer (im Balleimer-Modus fällt Spieler B weg).
    var res = TTV.resolver.resolveWithIssues(parsedRows, {
      inferReplies: seqMode && !balleimer,
      repeatGroups: seqMode ? built.groups : null   // letzter Zyklus-Ball loopt zurück zum Start
    });
    if (!seqMode) showWarnings(res.issues, parsedRows);
    dom.svgContainer.appendChild(TTV.renderer.render(res.rows, opts));
  }

  // Weiche Logik-Hinweise (Tabelle): expliziter Ursprung („aus …“), der nicht zum Ballverlauf
  // passt. Blockiert nichts – gezeichnet wird trotzdem; harte Syntaxfehler haben Vorrang.
  function cellOf(row, key) {
    var tr = dom.rowsBody.children[row];
    return tr ? tr.querySelector('.cell-input[data-key="' + key + '"]') : null;
  }
  function clearWarnings() {
    dom.rowsBody.querySelectorAll('.cell-warn').forEach(function (w) { w.textContent = ''; });
    dom.rowsBody.querySelectorAll('.cell-input.warn').forEach(function (i) { i.classList.remove('warn'); });
  }
  function showWarnings(issues, parsedRows) {
    (issues || []).forEach(function (is) {
      var pr = parsedRows[is.row]; if (!pr) return;
      var input = cellOf(pr.src, is.player === 'A' ? 'a' : 'b');
      if (!input || input.classList.contains('invalid')) return;
      input.classList.add('warn');
      input.parentNode.querySelector('.cell-warn').textContent = TTV.i18n ? TTV.i18n.originWarn(is.got, is.expected) : '';
    });
  }

  function currentSvg() { return dom.svgContainer.querySelector('svg'); }

  // --- Trainingskarte (Druckansicht, CSS @media print) ------------------

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  // Titel: eigener Titel, sonst Name des unveränderten Beispiels, sonst „Übung“.
  function cardTitle() {
    var own = dom.cardTitle.value.trim();
    if (own) return own;
    if (mode === 'table' && pristine && pristine !== 'default') {
      var idx = EXAMPLES.indexOf(pristine);
      if (idx >= 0 && TTV.i18n) return TTV.i18n.exampleName(idx);
    }
    return T('cardUntitled');
  }

  function cardNotation() {
    var box = el('div', 'pc-notation');
    var d = currentDrill();
    if (d.mode === 'sequence') {
      box.appendChild(el('h2', null, T('cardSeq')));
      box.appendChild(el('pre', null, d.seqA.trim()));
      if (!d.multiball && d.seqB.trim()) {
        box.appendChild(el('h2', null, T('cardSeqB')));
        box.appendChild(el('pre', null, d.seqB.trim()));
      }
      return box;
    }
    var table = el('table');
    var head = el('tr');
    head.appendChild(el('th', null, '#'));
    head.appendChild(el('th', null, T('cardA')));
    if (!d.multiball) head.appendChild(el('th', null, T('cardB')));
    table.appendChild(head);
    d.rows.forEach(function (r, i) {
      if (!r.a.trim() && (d.multiball || !r.b.trim())) return;
      var tr = el('tr');
      tr.appendChild(el('td', null, String(i + 1)));
      tr.appendChild(el('td', null, r.a));
      if (!d.multiball) tr.appendChild(el('td', null, r.b));
      table.appendChild(tr);
    });
    box.appendChild(table);
    if (d.multiball) box.appendChild(el('p', 'pc-meta', T('cardZ') + ': ' + T('balleimer')));
    return box;
  }

  // Eigene IDs für die Kopie: sonst zeigen url(#…)-Verweise (Pfeilspitzen, Clip-Pfade) auf die
  // Originale im ausgeblendeten Teil der Seite, und Linien fehlen im Druck.
  function uniqueIds(root, prefix) {
    var map = {};
    [root].concat([].slice.call(root.querySelectorAll('[id]'))).forEach(function (n) {
      if (!n.id) return;
      map[n.id] = prefix + n.id;
      n.id = map[n.id];
    });
    [root].concat([].slice.call(root.querySelectorAll('*'))).forEach(function (n) {
      [].slice.call(n.attributes).forEach(function (at) {
        var v = at.value.replace(/url\(#([^)]+)\)/g, function (m, id) { return map[id] ? 'url(#' + map[id] + ')' : m; });
        if (/^#/.test(v) && map[v.slice(1)]) v = '#' + map[v.slice(1)];
        if (v !== at.value) n.setAttribute(at.name, v);
      });
    });
    return root;
  }

  // Baut die Druckansicht aus dem aktuellen Stand (auch bei Strg+P über „beforeprint“).
  function buildPrintCard() {
    var area = dom.printArea;
    area.innerHTML = '';
    var svg = currentSvg();
    if (!svg) return false;
    var head = el('header', 'pc-head');
    head.appendChild(el('h1', null, cardTitle()));
    var dur = dom.cardDuration.value.trim();
    if (dur) head.appendChild(el('span', 'pc-duration', '⏱ ' + dur));
    area.appendChild(head);
    var fig = el('div', 'pc-figure');
    var clone = uniqueIds(svg.cloneNode(true), 'pc-');
    fig.appendChild(clone);
    area.appendChild(fig);
    var body = el('div', 'pc-body');
    body.appendChild(cardNotation());
    var goal = dom.cardGoal.value.trim();
    if (goal) {
      var g = el('div', 'pc-goal');
      g.appendChild(el('h2', null, T('cardGoal')));
      g.appendChild(el('p', null, goal));
      body.appendChild(g);
    }
    area.appendChild(body);
    area.appendChild(el('footer', 'pc-foot', T('cardFooter') + ' · tt.flocksserver.de/training'));
    return true;
  }

  function printCard() {
    if (buildPrintCard()) window.print();
  }

  // --- Teilen per Link (Deep-Link, Format in link.js) -------------------

  function currentDrill() {
    if (mode === 'sequence') {
      return { mode: 'sequence', seqA: dom.seqA.value, seqB: dom.seqB.value, multiball: dom.seqMultiball.checked };
    }
    return { mode: 'table', rows: state, multiball: dom.multiball.checked };
  }

  function shareUrl() {
    var q = TTV.link.encode(currentDrill());
    return location.origin + location.pathname + (q ? '?' + q : '');
  }

  var linkTimer = null;
  function copyLink() {
    var url = shareUrl();
    // Adresszeile zeigt die Übung (Fallback ohne Zwischenablage); live bleibt ?live=CODE stehen
    if (!document.body.classList.contains('is-live')) history.replaceState(null, '', url);
    function feedback(key) {
      dom.btnLink.textContent = T(key);
      if (linkTimer) clearTimeout(linkTimer);
      linkTimer = setTimeout(function () { dom.btnLink.textContent = T('copyLink'); }, 2500);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { feedback('linkCopied'); }, function () { feedback('linkInBar'); });
    } else {
      feedback('linkInBar');
    }
  }

  // Übung aus dem Link laden; true, wenn der Link eine enthielt.
  function loadFromLink() {
    var d = TTV.link && TTV.link.decode(location.search);
    if (!d) return false;
    applyDrill(d);
    return true;
  }

  // Zeigt eine Übung im Format von link.js (auch vom Live-Zeichnen, live.js); title optional.
  function applyDrill(d) {
    if (d.title != null && dom.cardTitle) dom.cardTitle.value = d.title;
    if (d.mode === 'sequence') {
      dom.seqA.value = d.seqA;
      dom.seqB.value = d.seqB;
      seqPristine = false;
      dom.seqMultiball.checked = d.multiball;
      dom.panelSequence.classList.toggle('hide-b', d.multiball);
      setMode('sequence');
    } else {
      loadRows(d.rows || [], { multiball: d.multiball }, null);   // null: bei Sprachwechsel nicht überschreiben
      setMode('table');
    }
  }

  // --- Eingabe-Tabelle --------------------------------------------------

  function makeCell(rowIndex, key) {
    var wrap = document.createElement('td');
    var input = document.createElement('input');
    input.type = 'text';
    input.className = 'tt-input cell-input';
    input.setAttribute('data-key', key);
    input.value = state[rowIndex][key];
    input.setAttribute('autocomplete', 'off');
    input.setAttribute('spellcheck', 'false');
    input.setAttribute('aria-label', (TTV.i18n ? TTV.i18n.aria(key === 'a' ? 'playerA' : 'playerB') : key) + ' ' + (rowIndex + 1));

    var err = document.createElement('span');
    err.className = 'cell-error';
    err.setAttribute('aria-live', 'polite');
    var warn = document.createElement('span');
    warn.className = 'cell-warn';
    warn.setAttribute('aria-live', 'polite');

    input.addEventListener('input', function () {
      state[rowIndex][key] = input.value;
      pristine = null;   // Nutzer hat bearbeitet -> bei Sprachwechsel nicht überschreiben
      var res = TTV.notation.validateCell(input.value);
      if (res.valid) { input.classList.remove('invalid'); err.textContent = ''; }
      else { input.classList.add('invalid'); err.textContent = errText(res); }
      debouncedRender();
    });

    wrap.appendChild(input);
    wrap.appendChild(err);
    wrap.appendChild(warn);
    return wrap;
  }

  function rebuildTable() {
    dom.rowsBody.innerHTML = '';
    state.forEach(function (row, i) {
      var tr = document.createElement('tr');

      var num = document.createElement('td');
      num.className = 'row-num';
      num.textContent = (i + 1);
      tr.appendChild(num);

      tr.appendChild(makeCell(i, 'a'));
      tr.appendChild(makeCell(i, 'b'));

      var actions = document.createElement('td');
      actions.className = 'row-actions';
      var remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'tt-btn tt-btn--icon';
      remove.textContent = '✕';
      var rmLabel = TTV.i18n ? TTV.i18n.aria('removeRow', i + 1) : 'remove';
      remove.title = rmLabel;
      remove.setAttribute('aria-label', rmLabel);
      remove.disabled = state.length <= MIN_ROWS;
      remove.addEventListener('click', function () { removeRow(i); });
      actions.appendChild(remove);
      tr.appendChild(actions);

      dom.rowsBody.appendChild(tr);
    });
    dom.addRow.disabled = state.length >= MAX_ROWS;
    revalidateAll();
  }

  function revalidateAll() {
    dom.rowsBody.querySelectorAll('.cell-input').forEach(function (input) {
      var res = TTV.notation.validateCell(input.value);
      var err = input.parentNode.querySelector('.cell-error');
      if (res.valid) { input.classList.remove('invalid'); err.textContent = ''; }
      else { input.classList.add('invalid'); err.textContent = errText(res); }
    });
  }

  function addRow() {
    if (state.length >= MAX_ROWS) return;
    state.push({ a: '', b: '' });
    rebuildTable();
  }

  function removeRow(i) {
    if (state.length <= MIN_ROWS) return;
    state.splice(i, 1);
    rebuildTable();
    renderNow();
  }

  function loadRows(rows, opts, source) {
    state = rows.map(function (r) { return { a: r.a || '', b: r.b || '' }; });
    if (state.length === 0) state = [{ a: '', b: '' }];
    dom.multiball.checked = !!(opts && opts.multiball);
    pristine = source !== undefined ? source : null;
    updateBalleimer();
    rebuildTable();
    renderNow();
  }

  function updateBalleimer() {
    // Im Balleimer-Modus nur die Spalte „Spieler A“ – das Zuspiel ergibt sich aus A's Position.
    if (dom.table) dom.table.classList.toggle('hide-b', dom.multiball.checked);
    if (dom.headB) dom.headB.innerHTML = T(dom.multiball.checked ? 'colZ' : 'colB');
  }

  function buildExampleButtons() {
    EXAMPLES.forEach(function (ex, idx) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tt-chip';
      btn.addEventListener('click', function () { loadRows(exRows(ex), { multiball: ex.multiball }, ex); });
      dom.examples.appendChild(btn);
    });
    setExampleNames();
  }

  function setExampleNames() {
    var btns = dom.examples.querySelectorAll('.tt-chip');
    EXAMPLES.forEach(function (ex, idx) {
      if (btns[idx]) btns[idx].textContent = TTV.i18n ? TTV.i18n.exampleName(idx) : ex.name;
    });
  }

  function setYear() {
    var y = document.getElementById('year');
    if (y) y.textContent = new Date().getFullYear();
  }

  function onLangChange() {
    setExampleNames();
    setYear();
    if (dom.seqA && seqPristine) dom.seqA.value = defaultSeqText();   // Sequenz mit-übersetzen
    // unveränderte Standard-/Beispiel-Inhalte in der neuen Sprache neu laden
    if (pristine === 'default') loadRows(defaultRows(), {}, 'default');
    else if (pristine) loadRows(exRows(pristine), { multiball: pristine.multiball }, pristine);
    else { updateBalleimer(); revalidateAll(); renderNow(); }
  }

  function init() {
    dom.rowsBody = document.getElementById('rowsBody');
    dom.addRow = document.getElementById('addRow');
    dom.examples = document.getElementById('examples');
    dom.svgContainer = document.getElementById('svgContainer');
    dom.multiball = document.getElementById('multiball');
    dom.table = document.querySelector('.input-table');
    dom.headB = document.getElementById('headB');
    dom.seqA = document.getElementById('seqA');
    dom.seqB = document.getElementById('seqB');
    dom.seqError = document.getElementById('seqError');
    dom.panelTable = document.getElementById('panel-table');
    dom.panelSequence = document.getElementById('panel-sequence');
    dom.seqMultiball = document.getElementById('seqMultiball');
    dom.modeTabs = document.getElementById('modeTabs');
    dom.modeBtns = document.querySelectorAll('[data-mode-btn]');

    dom.addRow.addEventListener('click', addRow);
    [].forEach.call(dom.modeBtns, function (b) {
      b.addEventListener('click', function () { setMode(b.getAttribute('data-mode-btn')); });
    });
    // Pfeiltasten-Navigation zwischen den Tabs (ARIA Tabs-Muster)
    dom.modeTabs.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      var btns = [].slice.call(dom.modeBtns), i = btns.indexOf(document.activeElement);
      if (i < 0) return;
      var ni = e.key === 'ArrowRight' ? (i + 1) % btns.length : (i - 1 + btns.length) % btns.length;
      setMode(btns[ni].getAttribute('data-mode-btn')); btns[ni].focus(); e.preventDefault();
    });
    dom.seqA.addEventListener('input', function () { seqPristine = false; debouncedRender(); });
    dom.seqB.addEventListener('input', function () { seqPristine = false; debouncedRender(); });
    dom.seqMultiball.addEventListener('change', function () {
      dom.panelSequence.classList.toggle('hide-b', dom.seqMultiball.checked);   // B-Feld ausblenden
      renderNow();
    });

    // Spracheingabe (Experiment) – nur einblenden, wenn der Browser sie unterstützt.
    dom.voiceRow = document.getElementById('voiceRow');
    dom.btnVoice = document.getElementById('btnVoice');
    dom.voiceStatus = document.getElementById('voiceStatus');
    if (TTV.voice && TTV.voice.isSupported() && dom.voiceRow) {
      dom.voiceRow.hidden = false;
      dom.btnVoice.addEventListener('click', function () {
        TTV.voice.toggle(isEn() ? 'en' : 'de', {
          onStatus: function (state, info) {
            if (state === 'loading') {
              dom.voiceStatus.textContent = T('voiceLoading') + (typeof info === 'number' ? ' ' + info + ' %' : '');
            } else if (state === 'ready') {
              dom.voiceStatus.textContent = TTV.voice.isRecording() ? T('voiceListening') : '';
            } else {
              var k = { listening: 'voiceListening', transcribing: 'voiceTranscribing', error: 'voiceError' }[state];
              dom.voiceStatus.textContent = k ? T(k) : '';
            }
            dom.btnVoice.classList.toggle('recording', TTV.voice.isRecording());
          },
          onResult: function (text) {
            if (!text) return;
            dom.seqA.value = text; seqPristine = false;
            dom.seqA.dispatchEvent(new Event('input', { bubbles: true }));
          }
        });
      });
    }
    dom.multiball.addEventListener('change', function () { updateBalleimer(); renderNow(); });
    dom.printArea = document.getElementById('printArea');
    dom.cardTitle = document.getElementById('cardTitle');
    dom.cardGoal = document.getElementById('cardGoal');
    dom.cardDuration = document.getElementById('cardDuration');
    document.getElementById('btnPrint').addEventListener('click', printCard);
    window.addEventListener('beforeprint', buildPrintCard);
    dom.btnLink = document.getElementById('btnLink');
    dom.btnLink.addEventListener('click', copyLink);
    document.getElementById('btnPng').addEventListener('click', function () {
      TTV.exporter.exportPNG(currentSvg(), 'tt-uebung.png', 3);
    });
    document.getElementById('btnSvg').addEventListener('click', function () {
      TTV.exporter.exportSVG(currentSvg(), 'tt-uebung.svg');
    });
    document.getElementById('btnReset').addEventListener('click', function () {
      // Zurücksetzen = Eingaben LÖSCHEN (kein Beispiel wiederherstellen).
      if (mode === 'sequence') {
        dom.seqA.value = ''; dom.seqB.value = ''; seqPristine = false;
        dom.seqMultiball.checked = false; dom.panelSequence.classList.remove('hide-b');
        renderNow();
      } else {
        loadRows([], { multiball: false }, null);   // eine leere Zeile
      }
    });

    // Reaktion auf Sprachwechsel (Umschalter sitzt in der TT-Hub-Kopfzeile)
    document.addEventListener('ttv:lang', onLangChange);

    buildExampleButtons();
    dom.seqA.value = defaultSeqText();   // Sequenz-Feld vorbefüllen (Standard-Übung)
    loadRows(defaultRows(), {}, 'default');
    loadFromLink();
    if (TTV.i18n) TTV.i18n.apply(); else { setYear(); }
    bridgeShellLang();
    TTV.app = {
      applyDrill: applyDrill,
      clear: function () { applyDrill({ mode: 'table', rows: [], multiball: false, title: '' }); },
      notation: cardNotation,     // die Übung als Text (Tabelle bzw. Sequenz), wie auf der Trainingskarte
      printCard: printCard,
      editUrl: function () { var q = TTV.link.encode(currentDrill()); return location.pathname + (q ? '?' + q : ''); }
    };
    if (TTV.live) TTV.live.start();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window.TTV = window.TTV || {});
