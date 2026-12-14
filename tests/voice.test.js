'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), vm = require('vm'), path = require('path');

// voice.js isoliert laden (window-Stub; navigator/MediaRecorder werden nur in Funktionen genutzt).
function loadVoice() {
  const ctx = {}; ctx.window = ctx; ctx.navigator = {};
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'js', 'voice.js'), 'utf8'), ctx, { filename: 'voice.js' });
  return ctx.window.TTV.voice;
}
const V = loadVoice();

test('normalize: Satzzeichen entfernen, Wortliste zu Sequenz', () => {
  assert.equal(V.normalize('Vorhand Mitte Rückhand danach frei.'), 'Vorhand Mitte Rückhand danach frei');
  assert.equal(V.normalize('Vorhand, Mitte, Rückhand'), 'Vorhand Mitte Rückhand');
});

test('normalize: Zahlwörter -> Ziffern (auch „zweimal")', () => {
  assert.equal(V.normalize('zwei mal Vorhand aus VH'), '2 mal Vorhand aus VH');
  assert.equal(V.normalize('zweimal VHT'), '2 mal VHT');
  assert.equal(V.normalize('drei mal Rückhand'), '3 mal Rückhand');
});

test('normalize: Artikel „eine" bleibt (kein Zahlwort)', () => {
  assert.equal(V.normalize('VHT in eine Ecke'), 'VHT in eine Ecke');
});

test('snap: Whisper-Murks an erlaubte Wörter einrasten, Füllwörter raus', () => {
  // Mishears -> kanonische Wörter
  assert.equal(V.snap('Vorderhand Mitte rück hand'), 'vorhand mitte rückhand');
  assert.equal(V.snap('mitter middle'), 'mitte middle');
  // Tippnahe Fehler einrasten
  assert.equal(V.snap('diagonl parralel'), 'diagonal parallel');
  // Füllwörter (nicht im Vokabular) werden verworfen
  assert.equal(V.snap('also dann spiele ich frei'), 'dann frei');
  // erlaubte Sequenz bleibt erhalten (inkl. „über ecke")
  assert.equal(V.snap('vorhand mitte rückhand über ecke'), 'vorhand mitte rückhand über ecke');
});

test('snap+normalize: gesprochener Satz -> Sequenz', () => {
  assert.equal(V.normalize(V.snap('Vorhand Mitte Rückhand danach frei.')), 'vorhand mitte rückhand danach frei');
  assert.equal(V.normalize(V.snap('zwei mal Vorhand danach Mitte')), '2 mal vorhand danach mitte');
});

test('isSupported ist ohne Browser-APIs false (kein Crash beim Laden)', () => {
  assert.equal(typeof V.isSupported, 'function');
  assert.equal(V.isSupported(), false);
});

const words = (lang) => [...new Set(V.grammar(lang).filter((p) => p !== '[unk]').join(' ').split(' '))];

test('Grammatik: jedes Korpus-Wort übersteht snap unverändert (inkl. aus/in/oder/bis)', () => {
  const all = words('de').concat(words('en'));
  ['aus', 'in', 'oder', 'bis', 'from', 'to', 'or', 'through'].forEach((w) => assert.ok(all.includes(w), w));
  all.forEach((w) => assert.equal(V.snap(w), w, w));
});

test('Grammatik: Korpus aus Sätzen, endet mit [unk], kompakt', () => {
  ['de', 'en'].forEach((l) => {
    const g = V.grammar(l);
    assert.equal(g[g.length - 1], '[unk]');
    assert.ok(g.includes(l === 'de' ? 'vorhand topspin aus vorhand' : 'forehand topspin from forehand'));
    assert.ok(JSON.stringify(g).length < 60000, 'Grammatik bleibt klein (wird pro Aufnahme an den Worker geschickt)');
  });
});

// Wortschatz der kleinen Vosk-Modelle (vosk-model-small-de-0.15 / -en-us-0.15), geprüft gegen die
// Symboltabelle in graph/Gr.fst. Wörter außerhalb ignoriert Kaldi STILL – daher dieser Snapshot.
// Neues Grammatik-Wort? -> erst im Modell prüfen, dann hier ergänzen.
const MODEL_VOCAB = {
  de: 'vorhand rückhand topspin block konter flip schub schuss aufschlag mitte weite tiefe ganzer tisch kurz kurze kurzer halblang lang lange langer diagonal parallel aus in auf oder bis mal zwei drei vier fünf dann danach und frei endlos über ecke zweimal dreimal',
  en: 'forehand backhand topspin block counter flip push smash serve middle wide whole table short long diagonal parallel from to or through times two three four five then and free endless'
};
test('Grammatik: nur Wörter aus dem Modell-Wortschatz (schupf -> schub)', () => {
  ['de', 'en'].forEach((l) => {
    const vocab = new Set(MODEL_VOCAB[l].split(' '));
    words(l).forEach((w) => assert.ok(vocab.has(w), l + ': „' + w + '“ nicht im Modell-Wortschatz'));
  });
  assert.ok(!words('de').includes('schupf'), '„schupf“ fehlt im DE-Modell');
  assert.equal(V.normalize(V.snap('rückhand schub in kurze rückhand')), 'rückhand schupf in kurze rückhand');
});

test('snap: kurze Wörter rasten nicht unscharf ein („hand“ wird nicht zu „and“)', () => {
  assert.equal(V.snap('hand'), '');
  assert.equal(V.normalize(V.snap('Vorhand Topspin aus Vorhand in Mitte')), 'vorhand topspin aus vorhand in mitte');
});
