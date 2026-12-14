'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { loadTTV } = require('./harness');

const TTV = loadTTV();
const P = TTV.notation.parseCell;
const R = TTV.resolver.resolveSequence;

function seq(rows) {
  return R(rows.map(r => ({ a: P(r[0]), b: P(r[1] === undefined ? '' : r[1]) })));
}
const s0 = cell => cell.shots[0];   // erster shot einer Zelle

test('deriveTarget: diagonal hält Seite, parallel spiegelt', () => {
  const d = TTV.resolver.deriveTarget;
  assert.equal(d('VH', 'diagonal'), 'VH');
  assert.equal(d('RH', 'diagonal'), 'RH');
  assert.equal(d('VH', 'parallel'), 'RH');
  assert.equal(d('RH', 'parallel'), 'VH');
  assert.equal(d('Mitte', 'parallel'), 'Mitte');
  // weite Außen-Positionen spiegeln aufeinander
  assert.equal(d('VHweit', 'diagonal'), 'VHweit');
  assert.equal(d('VHweit', 'parallel'), 'RHweit');
  assert.equal(d('RHweit', 'parallel'), 'VHweit');
});

test('Default diagonal: bloße Technik -> diagonal aus Schlaghand', () => {
  // Spieler A: „VHT“ -> aus VH, diagonal -> Ziel VH (kreuzt optisch)
  const res = seq([['VHT', '']]);
  const sh = s0(res[0].a);
  assert.deepEqual(sh.from, { pos: 'VH', depth: 'lang' });
  assert.equal(sh.arrows.length, 1);
  assert.equal(sh.arrows[0].to.pos, 'VH');
  // RHB -> aus RH diagonal -> RH
  assert.equal(s0(seq([['RHB', '']])[0].a).arrows[0].to.pos, 'RH');
  // „frei“ am Ende: kein Default-Pfeil
  assert.equal(s0(seq([['VHT aus Mitte frei', '']])[0].a).arrows.length, 0);
});

test('„über Ecke“ ohne Seite -> diagonal an die Außenkante (weit)', () => {
  // VHT aus VH über ecke == VHT aus VH in weite VH
  assert.equal(s0(seq([['VHT aus VH über ecke', '']])[0].a).arrows[0].to.pos, 'VHweit');
  // aus RH -> diagonal -> RHweit
  assert.equal(s0(seq([['RHT aus RH über Ecke raus', '']])[0].a).arrows[0].to.pos, 'RHweit');
  // ohne „über“: „in ecke“ / „in eine Ecke“ ebenfalls -> weit diagonal
  assert.equal(s0(seq([['VHT aus VH in ecke', '']])[0].a).arrows[0].to.pos, 'VHweit');
  assert.equal(s0(seq([['RHT aus RH in eine Ecke', '']])[0].a).arrows[0].to.pos, 'RHweit');
});

test('Sequenz-Modus: inferReplies leitet Spieler B ab', () => {
  // Topspin -> Block; Landung VH -> VHB
  var r = R([{ a: P('VHT aus VH diagonal'), b: { type: 'empty' } }], { inferReplies: true });
  assert.equal(r[0].b.kind, 'stroke');
  assert.equal(s0(r[0].b).label, 'VHB');
  // ohne Flag bleibt B leer
  assert.equal(R([{ a: P('VHT aus VH diagonal'), b: { type: 'empty' } }])[0].b, null);
  // Konter -> Konter (Landung RH -> RHK)
  assert.equal(s0(R([{ a: P('RHK aus RH in RH'), b: { type: 'empty' } }], { inferReplies: true })[0].b).label, 'RHK');
  // frei -> keine Ableitung
  assert.equal(R([{ a: P('frei'), b: { type: 'empty' } }], { inferReplies: true })[0].b, null);
  // explizites B wird NICHT überschrieben
  assert.equal(s0(R([{ a: P('VHT aus VH diagonal'), b: P('Schupf in RH') }], { inferReplies: true })[0].b).label, 'Schupf');
  // Kette: A2-Ursprung kommt aus dem (inferierten) B1
  var ch = R([{ a: P('VHT aus VH diagonal'), b: { type: 'empty' } }, { a: P('VHT'), b: { type: 'empty' } }], { inferReplies: true });
  assert.equal(s0(ch[1].a).from.pos, 'VH');
});

test('Bruchzone wird zu Anteil-Band (lx)', () => {
  // 2/3 VH: lx von 1/3 bis 1 (Sicht A)
  const z = s0(seq([['Block in 2/3 VH', '']])[0].a).zone;
  assert.ok(z, 'Zone vorhanden');
  assert.ok(Math.abs(z.from.lx - (1 / 3)) < 1e-9 || Math.abs(z.to.lx - (1 / 3)) < 1e-9, 'eine Kante bei 1/3');
  assert.ok(z.from.lx === 1 || z.to.lx === 1, 'eine Kante an der VH-Außenlinie');
  // 1/2 RH: lx 0..0.5
  const z2 = s0(seq([['Block in 1/2 RH', '']])[0].a).zone;
  assert.equal(z2.from.lx, 0);
  assert.ok(Math.abs(z2.to.lx - 0.5) < 1e-9);
});

test('erster Schlag ohne aus: Ursprung aus Schlaghand', () => {
  const res = seq([['RHK/RHT in RH', 'RHB in RH']]);
  assert.deepEqual(s0(res[0].a).from, { pos: 'RH', depth: 'lang' });   // RH-Technik -> RH
});

test('Rückkehr ohne aus: Ursprung = Ballort (nicht Hand)', () => {
  const res = seq([['VHT aus VH in Mitte', 'VHB in VH']]);
  assert.deepEqual(s0(res[0].b).from, { pos: 'Mitte', depth: 'lang' });
  assert.deepEqual(s0(res[0].b).arrows[0].to, { pos: 'VH', depth: 'lang' });
});

test('Ballverlauf-Kette über mehrere Reihen', () => {
  const res = seq([
    ['RHK/RHT in RH', 'RHB in Mitte der VH'],
    ['VHT in RH', 'frei']
  ]);
  assert.deepEqual(s0(res[1].a).from, { pos: 'MitteVH', depth: 'lang' });
});

test('Richtung leitet Ziel ab, wenn kein in', () => {
  const res = seq([['VHT aus RH parallel', 'frei']]);
  assert.equal(s0(res[0].a).arrows.length, 1);
  assert.equal(s0(res[0].a).arrows[0].to.pos, 'VH');   // RH parallel -> VH
});

test('Richtungs-Alternativen -> ein Pfeil je Richtung (gestrichelt)', () => {
  const res = seq([['VHT aus VH diagonal oder parallel', 'frei']]);
  const a = s0(res[0].a);
  assert.equal(a.arrows.length, 2);
  assert.deepEqual(a.arrows.map(x => x.to.pos).sort(), ['RH', 'VH']);  // diagonal->VH, parallel->RH
  assert.ok(a.arrows.every(x => x.dashed));
});

test('unregelmäßig ohne Ziel -> Zone über ganzen Tisch', () => {
  const res = seq([['Block unregelmäßig', 'frei']]);
  assert.ok(s0(res[0].a).zone, 'Zone gesetzt');
  assert.equal(s0(res[0].a).variable, true);
});

test('ganzer Tisch -> Zone VH..RH', () => {
  const res = seq([['VHT in ganzer Tisch', 'frei']]);
  assert.deepEqual(s0(res[0].a).zone, { from: { pos: 'VH', depth: 'lang' }, to: { pos: 'RH', depth: 'lang' } });
});

test('Bereich (bis) -> Zone mit den zwei Positionen', () => {
  const res = seq([['VHT aus VH in VH bis Mitte', 'frei']]);
  assert.equal(s0(res[0].a).zone.from.pos, 'VH');
  assert.equal(s0(res[0].a).zone.to.pos, 'Mitte');
});

test('oder: mehrere Pfeile, erste markiert Folgeposition', () => {
  const res = seq([['VHT aus VH in Mitte oder RH', 'Block in VH']]);
  assert.equal(s0(res[0].a).arrows.length, 2);
  assert.deepEqual(s0(res[0].b).from, { pos: 'Mitte', depth: 'lang' });
});

test('Ursprungs-oder: froms-Liste + kein Logik-Fehler (variabel)', () => {
  const rows = [
    { a: P('VHT aus VH diagonal'), b: P('Block in Mitte oder RH') },
    { a: P('VHT aus Mitte oder RH in VH bis Mitte'), b: P('frei') }
  ];
  const res = TTV.resolver.resolveWithIssues(rows);
  assert.deepEqual(s0(res.rows[1].a).froms.map(f => f.pos), ['Mitte', 'RH']);
  assert.deepEqual(res.issues, []);
});

test('Stroke-Alternativen: zwei shots mit eigener Technik/Ursprung/Ziel', () => {
  const res = seq([['VHT aus VH in RH oder RHT aus RH in RH', 'Block in VH oder RH']]);
  const a = res[0].a;
  assert.equal(a.shots.length, 2);
  assert.deepEqual(s0(a).from, { pos: 'VH', depth: 'lang' });
  assert.deepEqual(s0(a).arrows[0].to, { pos: 'RH', depth: 'lang' });
  assert.deepEqual(a.shots[1].from, { pos: 'RH', depth: 'lang' });
  assert.deepEqual(a.shots[1].arrows[0].to, { pos: 'RH', depth: 'lang' });
  assert.equal(s0(a).label, 'VHT');
  assert.equal(a.shots[1].label, 'RHT');
  // alle Alternativen gestrichelt
  assert.ok(a.shots.every(sh => sh.arrows.every(ar => ar.dashed)));
});

test('frei/endlos werden als Marker durchgereicht', () => {
  const res = seq([['VHT aus VH in RH', 'frei'], ['endlos', '']]);
  assert.equal(res[0].b.kind, 'frei');
  assert.equal(res[1].a.kind, 'endlos');
});

test('Fehlerzellen werden zu null (nicht gezeichnet)', () => {
  const res = seq([['VHT aus Foo in RH', 'frei']]);
  assert.equal(res[0].a, null);
});

test('Ursprungs-Hinweis: widersprüchliches „aus“ wird gemeldet, „weite VH“ ≈ „VH“ nicht', () => {
  const rows = (a, b) => [{ a: P(a), b: P(b) }];
  const iss = TTV.resolver.findOriginIssues(rows('VHT aus VH in RH', 'RHB aus Mitte in VH'));
  assert.deepEqual(iss.map(i => [i.row, i.player, i.expected, i.got]), [[0, 'B', 'RH', 'Mitte']]);
  assert.equal(TTV.resolver.findOriginIssues(rows('VHT aus VH in weite VH', 'VHB aus VH')).length, 0);
  assert.equal(TTV.resolver.findOriginIssues(rows('VHT aus VH in VH', 'VHB aus weite VH')).length, 0);
});
