/*
 * link.js — Übung als teilbarer Link (Deep-Link), reine Logik ohne DOM.
 *
 * Tabelle:  ?a=VHT+aus+VH+diagonal&b=Block+in+Mitte&a=…&b=…   (Paare in Reihenfolge)
 * Sequenz:  ?seq=VH+Mitte+RH&seqb=…                           (seqb optional)
 * Balleimer: zusätzlich &mb=1 (dann ohne b bzw. seqb)
 *
 * Die Notation ist zweisprachig, deshalb trägt der Link keine Sprache; die UI-Sprache
 * bleibt die des Empfängers (bzw. ?lang= der TT-Hub-Kopfzeile).
 */
(function (TTV) {
  'use strict';

  var MAX_ROWS = 10;
  var MAX_CELL = 200;
  var MAX_SEQ = 2000;

  function clip(s, n) { return String(s == null ? '' : s).slice(0, n); }

  /**
   * drill: { mode: 'table', rows: [{a, b}], multiball } oder { mode: 'sequence', seqA, seqB, multiball }
   * Liefert den Query-String ohne „?“; leer, wenn es nichts zu teilen gibt.
   */
  function encode(drill) {
    var p = new URLSearchParams();
    if (drill.mode === 'sequence') {
      if (!String(drill.seqA || '').trim()) return '';
      p.append('seq', clip(drill.seqA, MAX_SEQ));
      if (!drill.multiball && String(drill.seqB || '').trim()) p.append('seqb', clip(drill.seqB, MAX_SEQ));
    } else {
      var rows = (drill.rows || []).slice(0, MAX_ROWS);
      while (rows.length && !String(rows[rows.length - 1].a || '').trim() &&
             (drill.multiball || !String(rows[rows.length - 1].b || '').trim())) rows.pop();
      if (!rows.length) return '';
      rows.forEach(function (r) {
        p.append('a', clip(r.a, MAX_CELL));
        if (!drill.multiball) p.append('b', clip(r.b, MAX_CELL));
      });
    }
    if (drill.multiball) p.append('mb', '1');
    return p.toString();
  }

  /** Liest eine Übung aus location.search; null, wenn der Link keine enthält. */
  function decode(search) {
    var p = new URLSearchParams(search || '');
    var multiball = p.get('mb') === '1';
    if (p.has('seq')) {
      return {
        mode: 'sequence',
        seqA: clip(p.get('seq'), MAX_SEQ),
        seqB: multiball ? '' : clip(p.get('seqb'), MAX_SEQ),
        multiball: multiball
      };
    }
    var as = p.getAll('a');
    if (!as.length) return null;
    var bs = p.getAll('b');
    return {
      mode: 'table',
      rows: as.slice(0, MAX_ROWS).map(function (a, i) {
        return { a: clip(a, MAX_CELL), b: multiball ? '' : clip(bs[i], MAX_CELL) };
      }),
      multiball: multiball
    };
  }

  TTV.link = { encode: encode, decode: decode, MAX_ROWS: MAX_ROWS };
})(window.TTV = window.TTV || {});
