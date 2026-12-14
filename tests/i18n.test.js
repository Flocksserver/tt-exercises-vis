'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { loadI18n } = require('./harness');

test('Standardsprache aus Browser: de bei de-*, sonst en', () => {
  assert.equal(loadI18n('de-DE').lang, 'de');
  assert.equal(loadI18n('de').lang, 'de');
  assert.equal(loadI18n('en-US').lang, 'en');
  assert.equal(loadI18n('fr').lang, 'en');   // Fallback Englisch
  assert.equal(loadI18n('').lang, 'en');
});

test('Umschalten ändert Texte', () => {
  const i = loadI18n('de');
  assert.equal(i.t('addRow'), '+ Zeile');
  i.setLang('en');
  assert.equal(i.lang, 'en');
  assert.equal(i.t('addRow'), '+ Row');
  assert.equal(i.t('exportPng'), 'Export PNG');
});

test('Fehlermeldungen übersetzt + interpoliert', () => {
  const i = loadI18n('en');
  assert.ok(/Invalid start position .Foo./.test(i.error('badFrom', 'Foo')));
  i.setLang('de');
  assert.ok(/Start-Position .Foo./.test(i.error('badFrom', 'Foo')));
  assert.ok(i.error('noTech').length > 0);
});

test('Fehler-Vorschlag-Suffix („Meinten Sie …?“) je Sprache', () => {
  const i = loadI18n('de');
  const de = i.error('badTarget', 'Mittte', 'Mitte');
  assert.ok(/Ungültiges Ziel .Mittte./.test(de));
  assert.ok(/meinten Sie .Mitte./.test(de));
  i.setLang('en');
  const en = i.error('badTarget', 'middl', 'middle');
  assert.ok(/did you mean .middle./.test(en));
  // ohne Vorschlag kein Suffix
  assert.ok(!/meinten|did you mean/.test(i.error('badTarget', 'X')));
});

test('Marker und Beispielnamen je Sprache', () => {
  const i = loadI18n('en');
  assert.equal(i.marker('frei'), 'free');
  assert.equal(i.marker('endlos'), '∞ endless');
  assert.ok(i.exampleName(0).length > 0);
  i.setLang('de');
  assert.equal(i.marker('frei'), 'frei');
  assert.ok(i.exampleName(0).length > 0);
});

test('tech(): EN übersetzt auch deutsche Schlagwörter, DE bleibt unverändert', () => {
  const en = loadI18n('en');
  assert.equal(en.tech('VH-Schupf'), 'FH-push');
  assert.equal(en.tech('VH-Aufschlag'), 'FH-serve');
  assert.equal(en.tech('Schupf'), 'push');
  assert.equal(en.tech('Ballonabwehr'), 'lob');
  assert.equal(en.tech('RHK/RHT'), 'BHC/BHT');
  assert.equal(en.tech('Block'), 'Block');
  const de = loadI18n('de');
  assert.equal(de.tech('VH-Schupf'), 'VH-Schupf');
});

test('EN-Texte ohne deutsche Anführungszeichen und ohne deutsche Begriffe in Beispielnamen', () => {
  const en = loadI18n('en');
  ['noTech', 'badTech', 'badFrom', 'badTarget'].forEach((c) => assert.ok(!/[„“]/.test(en.error(c, 'x').replace(/“x”|“FHT”|“\/”/g, '')), c));
  for (let i = 0; i < 9; i++) assert.ok(!/Mitte|„aus“/.test(en.exampleName(i)), en.exampleName(i));
});

test('Ursprungs-Hinweis lokalisiert (Positionsnamen je Sprache)', () => {
  const de = loadI18n('de');
  assert.equal(de.originWarn('Mitte', 'RHweit'), 'Hinweis: „aus Mitte“ passt nicht zum Ballverlauf – der Ball kommt in weite RH.');
  const en = loadI18n('en');
  assert.equal(en.originWarn('MitteVH', 'RH'), 'Note: “from middle FH” doesn’t match the ball path – the ball arrives at BH.');
});
