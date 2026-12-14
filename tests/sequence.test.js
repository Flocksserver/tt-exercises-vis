'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { loadTTV } = require('./harness');

const TTV = loadTTV();
const S = TTV.sequence;
const split = (t) => S.splitStrokes(TTV.notation.normalize(t));
const techs = (rows) => rows.map((r) => r.a.technik);

test('Auto-Split: mehrteilige Positionen bleiben EIN Schlag', () => {
  [
    'kurzer Aufschlag in kurze RH',
    'RHT aus RH in Mitte VH',
    'VHT aus RH in Mitte der VH',
    'VHT in weite VH',
    'VHT in halber Tisch RH',
    'Block in 2/3 VH',
    'VHT über Ecke VH',
    'VHT aus lang VH in RH',
    'VHT in VH/Mitte',
    'VHT in VH bis Mitte'
  ].forEach((t) => assert.deepEqual(split(t), [t], t));
});

test('Auto-Split: „oder“-Alternativen und Beschreibungen bleiben EIN Schlag', () => {
  [
    'VHT aus VH diagonal oder parallel',
    'VHT oder RHT aus RH in RH',
    'VHT aus VH in RH oder RHT aus RH in RH',
    'VHT gegen Block',
    'VHT mit Topspin in RH',
    '2-3 mal RHK in RH'
  ].forEach((t) => assert.deepEqual(split(t), [t], t));
});

test('Auto-Split: mehrere Schläge ohne Trenner werden getrennt', () => {
  assert.deepEqual(split('vorhand topspin aus vorhand vorhand topspin aus rückhand'), ['VHT aus vorhand', 'VHT aus rückhand']);
  assert.deepEqual(split('VHT aus VH RHS aus RH'), ['VHT aus VH', 'RHS aus RH']);
  assert.deepEqual(split('vorhand aus vorhand vorhand aus rückhand'), ['vorhand aus vorhand', 'vorhand aus rückhand']);
  assert.deepEqual(split('FHT from FH BHT from BH'), ['FHT from FH', 'BHT from BH']);
  assert.deepEqual(split('VHT diagonal RHT parallel'), ['VHT diagonal', 'RHT parallel']);
  // vorangestellte Tiefe gehört zum neuen Schlag
  assert.deepEqual(split('VHT aus VH kurzer Aufschlag in kurze VH'), ['VHT aus VH', 'kurzer Aufschlag in kurze VH']);
});

test('Trenner: Zeile, Komma, ->, und', () => {
  assert.equal(S.build('VHT aus VH, RHT aus RH', '').rows.length, 2);
  assert.equal(S.build('VHT aus VH -> RHT aus RH', '').rows.length, 2);
  assert.equal(S.build('VHT aus VH und RHT aus RH', '').rows.length, 2);
  assert.equal(S.build('VHT aus VH\nRHT aus RH', '').rows.length, 2);
});

test('Beinarbeit: Positionsfolge -> je Position ein Schlag, ×2 erkannt', () => {
  const b = S.build('VH Mitte RH VH Mitte RH', '');
  assert.deepEqual(techs(b.rows), ['VHT', 'VHT', 'RHT']);
  assert.deepEqual(b.groups, [{ start: 0, len: 3, repeat: '2' }]);
  // abschließendes „frei“ = offener letzter Ball, kein Zyklus
  const f = S.build('VH Mitte RH dann frei', '');
  assert.equal(f.rows.length, 3);
  assert.equal(f.rows[2].a.openEnd, true);
  assert.deepEqual(f.groups, []);
});

test('Gruppen-Wiederholung „2x …“', () => {
  const b = S.build('2x VH Mitte RH', '');
  assert.deepEqual(b.groups, [{ start: 0, len: 3, repeat: '2' }]);
  // Einzelschlag mit „2x“ -> Parser-Repeat statt Gruppe
  const s = S.build('2x VHT aus VH', '');
  assert.equal(s.rows[0].a.repeat, '2');
});

test('B-Override nur für Einzelschlag-Elemente', () => {
  const b = S.build('VHT aus VH\nRHT aus RH', 'Block in Mitte\n');
  assert.equal(b.rows[0].b.technik, 'Block');
  assert.equal(b.rows[1].b.type, 'empty');   // leer = Auto-Antwort
});

test('validate läuft über dieselbe Zerlegung wie build (kein versteckter Fehler)', () => {
  const r = S.validate('VHT aus VH VHT aus xyz', '');
  assert.equal(r.valid, false);
  assert.equal(r.code, 'badFrom');
  assert.equal(r.arg, 'xyz');
  assert.equal(S.validate('kurzer Aufschlag in kurze RH', '').valid, true);
  assert.equal(S.validate('VH Mitte RH', 'Block in Mitt').valid, false);   // B wird mitgeprüft
});

test('Sequenz -> Resolver: jeder A-Schlag bekommt eine B-Antwort (auch RHS, BHC)', () => {
  const resolved = TTV.resolver.resolveSequence(S.build('VHT aus VH RHS aus RH', '').rows, { inferReplies: true });
  assert.equal(resolved.length, 2);
  resolved.forEach((row) => assert.ok(row.b && row.b.kind === 'stroke', 'B fehlt'));
  const en = TTV.resolver.resolveSequence(S.build('BHC from BH', '').rows, { inferReplies: true });
  assert.ok(en[0].b && en[0].b.kind === 'stroke');
});
