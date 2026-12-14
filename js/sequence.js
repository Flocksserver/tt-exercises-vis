/*
 * sequence.js — Sequenz-Eingabe: Freitext von Spieler A (und optional B) -> Tabellen-Zeilen.
 *
 * Reine Logik ohne DOM (separat testbar). app.js ruft nur build() und validate() auf –
 * BEIDE laufen über dieselbe Zerlegung, damit jeder angezeigte Tisch auch validiert ist.
 *
 *   build(aText, bText)    -> { rows:[{a,b}], groups:[{start,len,repeat}] }
 *   validate(aText, bText) -> { valid:true } | { valid:false, code, arg, suggestion, message }
 *
 * Zerlegung eines Textes:
 *   1) Elemente: Zeile, Komma, Semikolon, „|“, „->“, „→“, „ - “, „und“/„and“.
 *   2) Element = reine Positionsfolge („VH Mitte RH“) -> Beinarbeit, je Position ein Schlag.
 *   3) sonst: mehrere Schläge ohne Trenner an Technik-Grenzen („VHT aus VH RHT aus RH“).
 *      Positionen nach aus/in/oder/bis … werden dabei KOMPLETT gelesen („in kurze RH“,
 *      „in Mitte VH“, „in halber Tisch RH“, „in 2/3 VH“) und nie zerschnitten.
 *   4) „2x …“ vor einer Gruppe bzw. eine N-mal identische Folge -> einmal zeichnen + „×N“.
 */
(function (TTV) {
  'use strict';

  function lc(s) { return String(s == null ? '' : s).toLowerCase(); }
  function N() { return TTV.notation; }

  function splitSeq(text) {
    return String(text || '').split(/\r?\n|[,;|]|->|→|\s-\s|\s+(?:und|and)\s+/i)
      .map(function (s) { return s.trim(); }).filter(Boolean);
  }

  // Ist das Token (allein) eine Position? (VH, Mitte, RH-Bereich, VH-Mitte, VH/Mitte …)
  var _barePos = {};
  function barePos(tok) {
    if (Object.prototype.hasOwnProperty.call(_barePos, tok)) return _barePos[tok];
    var r = N().parseCell('Zz in ' + tok);
    var ok = r.type === 'stroke' && r.target && r.target.kind === 'positions' && r.target.list.length === 1;
    return (_barePos[tok] = ok ? r.target.list[0].pos : null);
  }

  // Nach diesen Wörtern folgt ein Positions-Slot (bzw. eine Technik-Alternative) – kein neuer Schlag.
  var OPENER = /^(aus|from|in|auf|über|ueber|to|into|on|over|oder|or|bis|through|thru|der|of)$/i;
  // „VHT gegen Block“, „mit Topspin“: Schlagwort ist hier Beschreibung, kein neuer Schlag.
  var NO_SPLIT_AFTER = /^(aus|from|in|auf|über|ueber|to|into|on|over|oder|or|bis|through|thru|der|of|gegen|against|vs|mit|with|nach|after)$/i;
  // Struktur nach einer bloßen Seite, die einen neuen Schlag erkennen lässt („… vorhand aus rückhand“).
  var STRUCTURE = /^(aus|from|in|auf|über|ueber|to|into|on|over|diagonal|parallel|cross|crosscourt|straight|longline)$/i;
  var STROKE_WORD = /^(topspin|block|konter|counter|schupf|schub|push|flip|flick|aufschlag|serve|er[öo]ffnung|ballonabwehr|lob|r[üu]ckschlag|schuss|smash)$/i;
  var SIDE_WORD = /^(vh|rh|fh|bh|vorhand|forehand|r[üu]ckhand|rueckhand|backhand)$/i;

  // Eindeutiges Technik-Token: Kürzel (VHT, RHS, BHC …), „VH-Flip“, „VHT/RHT“ oder Schlagwort.
  function isSlashPos(tok) { return String(tok).indexOf('/') !== -1 && String(tok).split('/').every(barePos); }
  function isTechToken(tok) {
    var w = lc(tok);
    if (SIDE_WORD.test(w) || barePos(tok) || isSlashPos(tok)) return false;
    return /^(vh|rh|fh|bh)[a-zäöüß]{1,4}$/.test(w) || /^(vh|rh|fh|bh)[a-zäöüß]*[-\/][a-zäöüß]/.test(w) || STROKE_WORD.test(w);
  }

  // Beginnt bei Token i ein neuer Schlag?
  function startsStroke(toks, i) {
    var prev = lc(toks[i - 1]);
    if (i > 0 && NO_SPLIT_AFTER.test(prev)) return false;
    if (isTechToken(toks[i])) return true;
    // bloße Seite als Technik nur, wenn danach Schlag-Struktur kommt („vorhand aus …“)
    return SIDE_WORD.test(lc(toks[i])) && STRUCTURE.test(lc(toks[i + 1]));
  }

  // Mehrere Schläge in einem Element ohne Trenner zerlegen.
  function splitStrokes(text) {
    var toks = String(text || '').split(/\s+/).filter(Boolean);
    var strokes = [], cur = [], hasTech = false;
    for (var i = 0; i < toks.length; i++) {
      var tok = toks[i];
      if (startsStroke(toks, i)) {
        if (hasTech && cur.length) {
          // „… kurzer Aufschlag“: eine direkt vorangehende Tiefe gehört zum NEUEN Schlag
          var carry = [];
          if (cur.length > 1 && N().depthOf(cur[cur.length - 1]) && !OPENER.test(lc(cur[cur.length - 2]))) carry.push(cur.pop());
          strokes.push(cur.join(' ')); cur = carry;
        }
        hasTech = true;
      }
      cur.push(tok);
      // Positions-Slot vollständig übernehmen: [Tiefe] POSITION (mehrteilig, inkl. Artikel)
      if (OPENER.test(lc(tok))) {
        var j = i + 1;
        if (N().depthOf(toks[j] || '')) j++;
        var p = isSlashPos(toks[j] || '') ? { n: 1 } : N().positionAt(toks, j);
        if (p) { for (var k = i + 1; k < j + p.n && k < toks.length; k++) cur.push(toks[k]); i = Math.min(j + p.n, toks.length) - 1; }
      }
    }
    if (cur.length) strokes.push(cur.join(' '));
    return strokes;
  }

  // Ein Sequenz-Element zu (ggf. mehreren) geparsten Schlägen expandieren.
  function expandItem(itemText) {
    // „dann/danach/then“ sind nur Bindewörter (z. B. „… dann frei“) -> entfernen.
    var t = itemText.trim().replace(/^\s*(dann|danach|then)\s+/i, '');
    if (/^(frei|free|endlos|endless)$/i.test(t)) return [N().parseCell(t)];   // alleinstehender Marker
    var all = t.split(/\s+/).filter(Boolean).filter(function (x) { return !/^(dann|danach|then)$/i.test(x); });
    // abschließendes „frei/free“ gehört zum LETZTEN Schlag (der ist offen)
    var openLast = all.length > 1 && /^(frei|free)$/i.test(all[all.length - 1]);
    var posToks = openLast ? all.slice(0, -1) : all;
    // reine Positionsfolge (Beinarbeit): Vorhand aus VH/Mitte (umlaufen), Rückhand aus RH,
    // jeweils diagonal auf die Schlaghand-Seite
    if (posToks.length && posToks.every(function (x) { return barePos(x); })) {
      return posToks.map(function (tok, idx) {
        var hand = TTV.replies.handForLanding(barePos(tok));
        var last = idx === posToks.length - 1;
        var text = (last && openLast) ? (hand + 'T aus ' + tok + ' frei') : (hand + 'T aus ' + tok + ' in ' + hand);
        return N().parseCell(text);
      });
    }
    return splitStrokes(N().normalize(all.join(' '))).map(function (s) { return N().parseCell(s); });
  }

  function items(aText, bText) {
    var a = String(aText || ''), b = String(bText || '');
    // mehrzeilig: ein Element je Zeile, B Zeile-für-Zeile (leere B-Zeile = Auto-Antwort)
    if (/\n/.test(a) || /\n/.test(b)) return { a: a.split(/\r?\n/), b: b.split(/\r?\n/) };
    return { a: splitSeq(a), b: splitSeq(b) };
  }

  var GROUP_RE = /^\(?\s*(\d+(?:-\d+)?)\s*(?:x|mal|times)\s*\)?\s+(.+)$/i;

  // Rohe Zeilen (vor Zyklus-Erkennung) + explizite „2x …“-Gruppen.
  function rawRows(aText, bText) {
    var it = items(aText, bText), rows = [], groups = [];
    it.a.forEach(function (aTxt, i) {
      aTxt = String(aTxt).trim();
      if (!aTxt) return;
      var gm = aTxt.match(GROUP_RE);
      var repeat = gm ? gm[1] : null;
      var expanded = expandItem(gm ? gm[2] : aTxt);
      if (repeat && expanded.length <= 1) { repeat = null; expanded = expandItem(aTxt); } // Einzelschlag -> Parser-Repeat
      var bTxt = String(it.b[i] || '').trim();
      var start = rows.length;
      expanded.forEach(function (pa) {
        // B-Override nur bei Einzelschlag-Elementen; expandierte Folgen bekommen Auto-Antwort
        var pb = (expanded.length === 1 && bTxt) ? N().parseCell(bTxt) : { type: 'empty' };
        if (pa.type === 'empty' && pb.type === 'empty') return;
        rows.push({ a: pa, b: pb });
      });
      if (repeat && rows.length - start > 1) groups.push({ start: start, len: rows.length - start, repeat: repeat });
    });
    return { rows: rows, groups: groups };
  }

  // Schlag-Signatur (Technik/Ursprung/Richtung/Regel/Ziel) – „frei“-Schläge nur über Technik+Ursprung.
  function aSig(a) {
    var t = a.target, tk = t ? (t.kind + ':' + ((t.list || []).map(function (x) { return x.pos; }).join(',')) + (t.range ? t.range.from + '>' + t.range.to : '') + (t.spec || '')) : '';
    return [a.technik, a.from ? a.from.pos : '', (a.directions || []).join(','), a.regular || '', tk].join('|');
  }
  function aHand(a) { return a.technik + '|' + (a.from ? a.from.pos : ''); }
  function sameCycleStroke(x, y) { return (x.openEnd || y.openEnd) ? aHand(x) === aHand(y) : aSig(x) === aSig(y); }
  function originKey(a) { return a.from ? a.from.pos : ''; }

  // Kleinste Periode p (mit n/p >= 2 gleichen Blöcken) finden; sonst null.
  function detectCycle(rows) {
    var n = rows.length;
    if (n < 2) return null;
    for (var p = 1; p <= n / 2; p++) {
      if (n % p) continue;
      var ok = true;
      for (var i = p; i < n && ok; i++) {
        var a = rows[i].a, b = rows[i % p].a;
        if (!a || a.type !== 'stroke' || !b || b.type !== 'stroke' || !sameCycleStroke(a, b)) ok = false;
      }
      if (ok) return { base: p, reps: n / p };
    }
    return null;
  }

  // Wiederholung mit Ursprungswechsel: gleiche aufeinanderfolgende Schläge zu einem „N×“-Loop
  // bündeln; wechselt danach der Ursprung, einen Übergangs-Tisch einfügen (B spielt dort zur
  // nächsten Position). „2x aus VH, 2x aus Mitte“ -> [VH] [Übergang VH→Mitte] [2× Mitte].
  function splitTransitions(rows) {
    var merged = [];
    rows.forEach(function (r) {
      var last = merged[merged.length - 1];
      if (last && r.a && r.a.type === 'stroke' && last.a && last.a.type === 'stroke' &&
          !last.a.openEnd && !r.a.openEnd && aSig(r.a) === aSig(last.a)) {
        last.__n = (last.__n || 1) + 1;
      } else { if (r.a && r.a.type === 'stroke') r.__n = 1; merged.push(r); }
    });
    merged.forEach(function (r) { if (r.__n > 1 && r.a && !r.a.repeat) r.a.repeat = String(r.__n); delete r.__n; });
    var out = [];
    for (var i = 0; i < merged.length; i++) {
      var r = merged[i], nx = merged[i + 1]; out.push(r);
      var rep = r.a && r.a.type === 'stroke' && r.a.repeat && /^\d+$/.test(String(r.a.repeat)) && +r.a.repeat > 1;
      if (rep && nx && nx.a && nx.a.type === 'stroke' && originKey(r.a) !== originKey(nx.a)) {
        var n = +r.a.repeat;
        var tr = {}; for (var k in r.a) tr[k] = r.a[k]; tr.repeat = null;   // der N-te Ball = Übergang
        r.a.repeat = (n - 1) > 1 ? String(n - 1) : null;                   // Loop zeigt einen weniger
        out.push({ a: tr, b: { type: 'empty' } });
      }
    }
    return out;
  }

  function build(aText, bText) {
    var raw = rawRows(aText, bText), rows = raw.rows, groups = raw.groups;
    // Ist die GANZE Folge N-mal derselbe Zyklus -> einmal zeichnen + „×N“. Endet sie mit einem
    // FREIEN Ball, nicht zusammenfassen (alle Ballwege zeichnen, letzter Ball frei).
    var lastA = rows.length ? rows[rows.length - 1].a : null;
    var endsFree = lastA && (lastA.openEnd || lastA.type === 'frei');
    if (!groups.length && !endsFree) {
      var cyc = detectCycle(rows);
      if (cyc) groups = [{ start: 0, len: (rows = rows.slice(0, cyc.base)).length, repeat: String(cyc.reps) }];
      else rows = splitTransitions(rows);
    }
    return { rows: rows, groups: groups };
  }

  // Erster Fehler auf GENAU den Schlägen, die auch gezeichnet werden.
  function validate(aText, bText) {
    var rows = rawRows(aText, bText).rows;
    for (var i = 0; i < rows.length; i++) {
      var cells = [rows[i].a, rows[i].b];
      for (var c = 0; c < 2; c++) {
        var r = cells[c];
        if (r && r.type === 'error') return { valid: false, code: r.code, arg: r.arg, suggestion: r.suggestion || null, message: r.message };
      }
    }
    // B-Elemente ohne passendes A-Element (z. B. mehr B- als A-Zeilen) ebenfalls prüfen
    var it = items(aText, bText);
    for (var k = 0; k < it.b.length; k++) {
      var v = N().validateCell(it.b[k]);
      if (!v.valid) return v;
    }
    return { valid: true, message: '' };
  }

  TTV.sequence = {
    build: build, validate: validate,
    // intern, für Tests
    splitSeq: splitSeq, splitStrokes: splitStrokes, expandItem: expandItem, detectCycle: detectCycle
  };
})(window.TTV = window.TTV || {});
