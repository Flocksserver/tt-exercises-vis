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
  de: 'vorhand rückhand topspin block konter flip schub schuss aufschlag mitte weite tiefe ganzer tisch kurz kurze kurzer halblang lang lange langer diagonal parallel aus in auf oder bis mal zwei drei vier fünf dann danach und frei endlos über ecke zweimal dreimal v h r t b k s f er ha te be ka es',
  en: 'forehand backhand topspin block counter flip push smash serve middle wide whole table short long diagonal parallel from to or through times two three four five then and free endless f h b t c ef bee tee see'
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

test('gesprochene Kürzel: Buchstaben -> VHT/RH/FHB …', () => {
  const N = (x) => V.normalize(V.snap(x));
  assert.equal(N('v h t aus v h in mitte'), 'VHT aus VH in mitte');
  assert.equal(N('zwei mal r h s aus r h'), '2 mal RHS aus RH');
  assert.equal(N('v h topspin aus r h'), 'VH topspin aus RH');
  assert.equal(N('f h t from f h to b h'), 'FHT from FH to BH');
  assert.equal(N('b h c parallel'), 'BHC parallel');
  // Silben-Form („Er Ha Es“, „bee aitch see“) gleichwertig
  assert.equal(N('er ha es aus er ha'), 'RHS aus RH');
  assert.equal(N('v ha te in mitte'), 'VHT in mitte');
  assert.equal(N('bee h see parallel'), 'BHC parallel');
  // b/f vor „h“ = nächste Seite, nicht Technik-Buchstabe
  assert.equal(N('v h t aus v h b h b in b h'), 'VHT aus VH BHB in BH');
  // einzelne Rest-Buchstaben = Rauschen
  assert.equal(N('vorhand t mitte'), 'vorhand mitte');
  // normale Wörter/Kürzel bleiben unberührt
  assert.equal(V.normalize('VHT in eine Ecke'), 'VHT in eine Ecke');
});

test('Grammatik enthält Kürzel-Sätze (DE + EN)', () => {
  assert.ok(V.grammar('de').includes('v h t aus v h'));
  assert.ok(V.grammar('de').some((p) => p.startsWith('r h s ')));
  assert.ok(V.grammar('en').includes('f h t from f h'));
});
