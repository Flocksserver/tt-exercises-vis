/*
 * i18n.js — Zweisprachigkeit DE/EN.
 * Standard = Browsersprache (alles Nicht-Deutsche -> Englisch), umschaltbar über die TT-Hub-Kopfzeile (shell/tt-shell.js),
 * Auswahl in localStorage gemerkt. Statische Texte über [data-i18n]/[data-i18n-html];
 * dynamische Teile (Beispiele, SVG-Marker, Fehler) reagieren auf das 'ttv:lang'-Event.
 */
(function (TTV) {
  'use strict';

  var DICT = {
    de: {
      htmlLang: 'de',
      docTitle: 'Tischtennis-Übungsdesigner',
      appName: 'Übungsdesigner',
      title: 'Tischtennis-Übungsdesigner',
      tagline: 'Übungen aus einfacher Textnotation als Tisch-Grafik zeichnen – und als PNG oder SVG exportieren.',
      toolTitle: 'Übung erstellen',
      intro: 'Jede Zeile ist ein Ballwechsel-Schritt. <strong>Spieler A</strong> steht vorne, <strong>Spieler B</strong> hinten. Schreibe pro Feld z. B. <code>VHT aus VH in Mitte</code> – das <code>aus …</code> darf entfallen (<code>VHT in RH</code>), der Ursprung wird dann aus dem Ballverlauf abgeleitet. Mit <code>Frei</code> bzw. <code>endlos</code> endet/läuft die Rally.',
      examplesLabel: 'Beispiele:',
      modeTable: 'Tabelle',
      modeSequence: 'Sequenz',
      seqIntro: 'Tippe die Schläge von <strong>Spieler A</strong> als Sequenz – ein Schlag pro Zeile, mit <code>-&gt;</code>, Komma bzw. <code>und</code> getrennt oder einfach hintereinander (Trennung automatisch bei jeder neuen Technik); eine Gruppe wiederholen mit <code>2x …</code>. <strong>Spieler B</strong> wird automatisch ergänzt (Topspin→Block, Konter→Konter, Block→Topspin …) – optional unten überschreibbar.',
      seqAlabel: 'Spieler A – Sequenz',
      seqBlabel: 'Spieler B – optional',
      seqPlaceholderA: 'VHT aus VH diagonal\nVHT aus Mitte in RH\nRHT aus RH in VH',
      seqPlaceholderB: '(leer = automatische Antwort)',
      colA: 'Spieler A <span class="muted">(vorne)</span>',
      colB: 'Spieler B <span class="muted">(hinten)</span>',
      colZ: 'Zuspieler <span class="muted">(Balleimer)</span>',
      addRow: '+ Zeile',
      reset: 'Zurücksetzen',
      balleimer: 'Balleimer (Zuspiel)',
      exportPng: 'PNG exportieren',
      exportSvg: 'SVG exportieren',
      copyLink: 'Link kopieren',
      cardSummary: 'Trainingskarte drucken',
      cardIntro: 'Für den Ausdruck: A4 quer mit Grafik, Notation und deinen Angaben. Alle Felder sind optional.',
      cardTitle: 'Titel',
      cardDuration: 'Dauer',
      cardDurationPh: 'z. B. 2 × 5 Minuten',
      cardGoal: 'Ziel und Hinweise',
      cardGoalPh: 'z. B. Beinarbeit, kurze Schritte, Ball früh nehmen',
      printCard: 'Trainingskarte drucken',
      cardUntitled: 'Übung',
      cardA: 'Spieler A (vorne)',
      cardB: 'Spieler B (hinten)',
      cardZ: 'Zuspieler',
      cardSeq: 'Sequenz Spieler A',
      cardSeqB: 'Spieler B',
      cardFooter: 'Erstellt mit dem Übungsdesigner von TT-Hub',
      linkCopied: 'Link kopiert ✓',
      liveLabel: 'Live',
      liveCode: 'Code {0}',
      liveConnecting: 'verbinde …',
      liveWaiting: 'verbunden',
      liveUpdated: 'aktualisiert um {0}',
      liveReconnecting: 'Verbindung unterbrochen – verbinde neu …',
      liveUnknown: 'Code nicht gefunden oder abgelaufen',
      liveEnded: 'beendet',
      liveInvalid: 'Ein Live-Code hat sechs Ziffern',
      liveOther: 'Anderer Code',
      liveEmpty: 'Die Übung erscheint hier, sobald dein Assistent sie schickt.',
      liveEntryTag: 'Live-Zeichnen',
      liveEntryTitle: 'Code eingeben',
      liveEntryIntro: 'Beschreib deinem Assistenten eine Übung – er nennt dir einen Code mit sechs Ziffern. Hier eingeben, und die Übung wird gezeichnet, während du sprichst.',
      liveEntryHow: 'Dein Assistent braucht dafür den MCP-Server von TT-Hub (<a href="/#ki">flocksserver.de/mcp</a>).',
      liveCodeLabel: 'Code',
      liveWatch: 'Live ansehen',
      liveChecking: 'Suche …',
      liveUnknownLong: 'Diesen Code gibt es nicht (mehr). Frag deinen Assistenten nach einem neuen.',
      liveNoConnection: 'Keine Verbindung. Bitte gleich noch einmal versuchen.',
      liveFullscreen: 'Vollbild',
      liveFullscreenExit: 'Vollbild beenden',
      liveEdit: 'Bearbeiten',
      linkInBar: 'Link steht in der Adresszeile',
      svgEmpty: 'Trage oben eine Übung ein – die Visualisierung erscheint hier.',
      svgAlt: 'Diagramm der Tischtennis-Übung',
      legendTitle: 'Notation &amp; Legende',
      legBasics: '<h3>Grundmuster</h3>' +
        '<p class="syntax"><code>[N&nbsp;mal] <b>TECHNIK</b> [Richtung] [aus [Tiefe] <b>POS</b>] in [Tiefe] <b>ZIEL</b></code></p>' +
        '<ul class="legend-list">' +
        '<li><b>TECHNIK</b> – ein Wort; Varianten mit „/“ (<code>RHK/RHT</code>). Auch <code>Aufschlag</code>/<code>AS</code>, <code>Block</code>, <code>Schupf</code>, <code>Flip</code>.</li>' +
        '<li><b>POSITION</b> – <code>VH</code>, <code>RH</code>, <code>weite/tiefe VH/RH</code> (weiter außen), <code>Mitte</code>, <code>Mitte VH/RH</code>, <code>ganzer Tisch</code>, <code>halber Tisch RH/VH</code>.</li>' +
        '<li><code>in</code> = Ziel (auch <code>auf</code>), <code>aus</code> = Start (optional).</li>' +
        '<li><code>Frei</code> beendet, <code>endlos</code> = Dauerübung.</li></ul>',
      legExt: '<h3>Erweiterungen</h3><ul class="legend-list">' +
        '<li><b>Ohne „aus“:</b> nur das Ziel (<code>RHK/RHT in RH</code>); Start = Schlaghand (RH/VH) bzw. letzter Ball. Passt ein angegebenes <code>aus …</code> nicht zum Ballverlauf, erscheint ein <b>Hinweis</b> (gezeichnet wird trotzdem).</li>' +
        '<li><b>Ohne Ziel &amp; Richtung:</b> gilt automatisch als <code>diagonal</code> aus der Schlaghand (<code>VHT</code> = <code>VHT aus VH diagonal</code>).</li>' +
        '<li><b>Richtung:</b> <code>diagonal</code> / <code>parallel</code> – Ziel wird abgeleitet.</li>' +
        '<li><b>Tiefe:</b> <code>kurz</code> / <code>halblang</code> / <code>lang</code> (z. B. <code>in kurze Mitte</code>).</li>' +
        '<li><b>Alternativen:</b> Ziel <code>… in Mitte oder RH</code>, Ursprung <code>aus Mitte oder RH …</code> oder ganze Schläge <code>VHT aus VH in RH oder RHT aus RH in RH</code>.</li>' +
        '<li><b>Bereich:</b> <code>… in VH bis Mitte</code>.</li>' +
        '<li><b>Variabel:</b> <code>unregelmäßig</code> · <b>Wiederholung:</b> <code>2-3 mal …</code> / <code>(2x)</code>.</li></ul>',
      legGraphic: '<h3>Grafik</h3><ul class="legend-list">' +
        '<li><span class="swatch swatch-a"></span> Ball von <b>A</b> · <span class="swatch swatch-b"></span> Ball von <b>B</b> · <span class="swatch swatch-feed"></span> Zuspiel (Balleimer).</li>' +
        '<li>Gleiche Strecke hin &amp; zurück = <b>eine Linie, zwei Spitzen</b>; Farbwechsel am Netz (blau = A’s Ball auf B-Seite, rot = B’s Ball auf A-Seite).</li>' +
        '<li>Gestrichelt = Alternative (<code>oder</code>) bzw. Zuspiel.</li>' +
        '<li>Schattierte Fläche = Bereich (<code>bis</code>), <code>ganzer Tisch</code> oder <code>unregelmäßig</code>.</li>' +
        '<li>Tiefe am Tisch: Netz = <b>kurz</b>, Mitte = <b>halblang</b>, Grundlinie = <b>lang</b>.</li>' +
        '<li>Lange Übungen werden auf mehrere Zeilen umbrochen (bis 6 Tische je Zeile).</li></ul>',
      exportFail: 'PNG-Export fehlgeschlagen. Bitte versuche den SVG-Export.',
      voiceBtn: 'Diktieren',
      voiceExp: 'experimentell',
      voiceLoading: 'Sprachmodell lädt…',
      voiceListening: 'Höre zu… (Klick zum Stoppen)',
      voiceTranscribing: 'Erkenne…',
      voiceError: 'Spracheingabe nicht möglich.',
      feedbackTitle: 'Mitmachen & Feedback',
      fbUse: 'Nutzt du das Tool und hilft es dir? – Gib mir dazu gerne Rückmeldung.',
      fbBug: 'Hast du einen Fehler gefunden oder vermisst du ein Feature? – Gib mir gerne Rückmeldung.',
      fbSupport: 'Willst du meine Arbeit unterstützen? – Schau doch unten bei <strong>„Buy me a coffee“</strong> vorbei.',
      fbDev: 'Bist du Developer:in und willst das Projekt woanders nutzen oder erweitern? – Feel free, unter der <a href="https://github.com/Flocksserver/tt-exercises-vis">MIT-Lizenz</a>.',
      fbHow: 'Rückmeldung per <a href="mailto:flocksserver@gmail.com?subject=TT-Übungsdesigner">Mail</a> oder in den <a href="https://github.com/Flocksserver/tt-exercises-vis/issues">GitHub-Issues</a>.',
      marker: { frei: 'frei', endlos: '∞ endlos' },
      depth: { kurz: 'kurz', halblang: 'halblang', lang: 'lang' },
      pos: { VH: 'VH', RH: 'RH', Mitte: 'Mitte', MitteVH: 'Mitte VH', MitteRH: 'Mitte RH', VHweit: 'weite VH', RHweit: 'weite RH' },
      originWarn: 'Hinweis: „aus {0}“ passt nicht zum Ballverlauf – der Ball kommt in {1}.',
      aria: { playerA: 'Spieler A', playerB: 'Spieler B', removeRow: 'Zeile {0} entfernen' },
      errors: {
        noTech: 'Es fehlt die Technik (z. B. „VHT“).',
        badTech: 'Ungültige Technik „{0}“ (ein Wort, „/“ für Varianten erlaubt).',
        badFrom: 'Ungültige Start-Position „{0}“. Erlaubt: VH, RH, Mitte …',
        badTarget: 'Ungültiges Ziel „{0}“. Erlaubt: VH, RH, Mitte, ganzer Tisch …'
      },
      errorSuffix: ' — meinten Sie „{0}“?',
      examples: ['RH-Konter (endlos)', 'Block-Wechsel (Beinarbeit)', 'Diagonal & Parallel', 'Ohne „aus“ (Ballverlauf)', 'VH-Beinarbeit (Mitte↔VH)', 'Kurzes Spiel → Eröffnung', 'Wechselpunkt & ganzer Tisch', 'Variabel & Wiederholung', 'Balleimer (Zuspiel)']
    },
    en: {
      htmlLang: 'en',
      docTitle: 'Table Tennis Drill Designer',
      appName: 'Drill Designer',
      title: 'Table Tennis Drill Designer',
      tagline: 'Turn simple text notation into table-tennis diagrams – and export them as PNG or SVG.',
      toolTitle: 'Create a drill',
      intro: 'Each row is one rally step. <strong>Player A</strong> is at the front, <strong>Player B</strong> at the back. Per field write e.g. <code>FHT from FH to middle</code> – the <code>from …</code> part is optional (<code>FHT to BH</code>); the origin is then inferred from the ball path. <code>free</code> or <code>endless</code> ends/continues the rally.',
      examplesLabel: 'Examples:',
      modeTable: 'Table',
      modeSequence: 'Sequence',
      seqIntro: 'Type <strong>Player A</strong>’s strokes as a sequence – one per line, separated by <code>-&gt;</code>, a comma or <code>and</code>, or simply run together (split automatically at each new technique); repeat a group with <code>2x …</code>. <strong>Player B</strong> is filled in automatically (topspin→block, counter→counter, block→topspin …) – optionally overridden below.',
      seqAlabel: 'Player A – sequence',
      seqBlabel: 'Player B – optional',
      seqPlaceholderA: 'FHT from FH diagonal\nFHT from middle to BH\nBHT from BH to FH',
      seqPlaceholderB: '(empty = automatic reply)',
      colA: 'Player A <span class="muted">(front)</span>',
      colB: 'Player B <span class="muted">(back)</span>',
      colZ: 'Feeder <span class="muted">(multiball)</span>',
      addRow: '+ Row',
      reset: 'Reset',
      balleimer: 'Ball feeder (multiball)',
      exportPng: 'Export PNG',
      exportSvg: 'Export SVG',
      copyLink: 'Copy link',
      cardSummary: 'Print a training card',
      cardIntro: 'For printing: A4 landscape with diagram, notation and your notes. All fields are optional.',
      cardTitle: 'Title',
      cardDuration: 'Duration',
      cardDurationPh: 'e.g. 2 × 5 minutes',
      cardGoal: 'Goal and notes',
      cardGoalPh: 'e.g. footwork, small steps, take the ball early',
      printCard: 'Print training card',
      cardUntitled: 'Drill',
      cardA: 'Player A (front)',
      cardB: 'Player B (back)',
      cardZ: 'Feeder',
      cardSeq: 'Sequence player A',
      cardSeqB: 'Player B',
      cardFooter: 'Made with the TT-Hub Drill Designer',
      linkCopied: 'Link copied ✓',
      liveLabel: 'Live',
      liveCode: 'Code {0}',
      liveConnecting: 'connecting …',
      liveWaiting: 'connected',
      liveUpdated: 'updated at {0}',
      liveReconnecting: 'connection lost – reconnecting …',
      liveUnknown: 'Code not found or expired',
      liveEnded: 'ended',
      liveInvalid: 'A live code has six digits',
      liveOther: 'Other code',
      liveEmpty: 'The drill appears here as soon as your assistant sends it.',
      liveEntryTag: 'Live drawing',
      liveEntryTitle: 'Enter the code',
      liveEntryIntro: 'Describe a drill to your assistant – it tells you a six-digit code. Enter it here and the drill is drawn while you talk.',
      liveEntryHow: 'Your assistant needs the TT-Hub MCP server for this (<a href="/#ki">flocksserver.de/mcp</a>).',
      liveCodeLabel: 'Code',
      liveWatch: 'Watch live',
      liveChecking: 'Looking …',
      liveUnknownLong: 'This code does not exist (any more). Ask your assistant for a new one.',
      liveNoConnection: 'No connection. Please try again in a moment.',
      liveFullscreen: 'Full screen',
      liveFullscreenExit: 'Exit full screen',
      liveEdit: 'Edit',
      linkInBar: 'Link is in the address bar',
      svgEmpty: 'Enter a drill above – the diagram appears here.',
      svgAlt: 'Table-tennis drill diagram',
      legendTitle: 'Notation &amp; legend',
      legBasics: '<h3>Basic pattern</h3>' +
        '<p class="syntax"><code>[N&nbsp;times] <b>TECHNIQUE</b> [direction] [from [depth] <b>POS</b>] to [depth] <b>TARGET</b></code></p>' +
        '<ul class="legend-list">' +
        '<li><b>TECHNIQUE</b> – one word; variants with “/” (<code>FHC/FHT</code>). Also <code>serve</code>, <code>push</code>, <code>block</code>, <code>flip</code>.</li>' +
        '<li><b>POSITION</b> – <code>FH</code> (forehand), <code>BH</code> (backhand), <code>wide FH/BH</code> (further out), <code>middle</code>, <code>middle FH/BH</code>, <code>whole table</code>, <code>half table FH/BH</code>.</li>' +
        '<li><code>to</code> = target (also <code>in</code>), <code>from</code> = origin (optional).</li>' +
        '<li><code>free</code> ends, <code>endless</code> = continuous drill.</li></ul>',
      legExt: '<h3>Extensions</h3><ul class="legend-list">' +
        '<li><b>Without “from”:</b> target only (<code>FHC/FHT to BH</code>); origin = playing hand (FH/BH) or last ball. If a given <code>from …</code> doesn’t match the ball path, a <b>hint</b> appears (the diagram is still drawn).</li>' +
        '<li><b>No target &amp; direction:</b> defaults to <code>diagonal</code> from the playing hand (<code>FHT</code> = <code>FHT from FH diagonal</code>).</li>' +
        '<li><b>Direction:</b> <code>diagonal</code> / <code>parallel</code> – target is derived.</li>' +
        '<li><b>Depth:</b> <code>short</code> / <code>half-long</code> / <code>long</code>, e.g. <code>to short middle</code>.</li>' +
        '<li><b>Alternatives:</b> target <code>… to middle or BH</code>, origin <code>from middle or BH …</code> or whole strokes <code>FHT from FH to BH or BHT from BH to BH</code>.</li>' +
        '<li><b>Range:</b> <code>… to FH through middle</code>.</li>' +
        '<li><b>Variable:</b> <code>irregular</code> · <b>Repetition:</b> <code>2-3 times …</code> / <code>(2x)</code>.</li></ul>',
      legGraphic: '<h3>Diagram</h3><ul class="legend-list">' +
        '<li><span class="swatch swatch-a"></span> ball from <b>A</b> · <span class="swatch swatch-b"></span> ball from <b>B</b> · <span class="swatch swatch-feed"></span> feed (multiball).</li>' +
        '<li>Same line there &amp; back = <b>one line, two heads</b>; colour switches at the net (blue = A’s ball on B’s side, red = B’s ball on A’s side).</li>' +
        '<li>Dashed = alternative (<code>or</code>) or feed.</li>' +
        '<li>Shaded area = range (<code>through</code>), <code>whole table</code> or <code>irregular</code>.</li>' +
        '<li>Depth on the table: net = <b>short</b>, middle = <b>half-long</b>, baseline = <b>long</b>.</li>' +
        '<li>Long drills wrap onto several rows (up to 6 tables per row).</li></ul>',
      exportFail: 'PNG export failed. Please try the SVG export.',
      voiceBtn: 'Dictate',
      voiceExp: 'experimental',
      voiceLoading: 'Loading speech model…',
      voiceListening: 'Listening… (click to stop)',
      voiceTranscribing: 'Transcribing…',
      voiceError: 'Voice input failed.',
      feedbackTitle: 'Get involved & feedback',
      fbUse: 'Using the tool and finding it helpful? – I\'d love to hear from you.',
      fbBug: 'Found a bug or missing a feature? – Let me know.',
      fbSupport: 'Want to support my work? – Check out <strong>“Buy me a coffee”</strong> below.',
      fbDev: 'A developer who wants to reuse or extend the project elsewhere? – Feel free, under the <a href="https://github.com/Flocksserver/tt-exercises-vis">MIT licence</a>.',
      fbHow: 'Reach me by <a href="mailto:flocksserver@gmail.com?subject=TT%20Drill%20Designer">email</a> or via <a href="https://github.com/Flocksserver/tt-exercises-vis/issues">GitHub issues</a>.',
      marker: { frei: 'free', endlos: '∞ endless' },
      depth: { kurz: 'short', halblang: 'half-long', lang: 'long' },
      pos: { VH: 'FH', RH: 'BH', Mitte: 'middle', MitteVH: 'middle FH', MitteRH: 'middle BH', VHweit: 'wide FH', RHweit: 'wide BH' },
      originWarn: 'Note: “from {0}” doesn’t match the ball path – the ball arrives at {1}.',
      aria: { playerA: 'Player A', playerB: 'Player B', removeRow: 'Remove row {0}' },
      errors: {
        noTech: 'Technique is missing (e.g. “FHT”).',
        badTech: 'Invalid technique “{0}” (one word, “/” for variants).',
        badFrom: 'Invalid start position “{0}”. Allowed: FH, BH, middle …',
        badTarget: 'Invalid target “{0}”. Allowed: FH, BH, middle, whole table …'
      },
      errorSuffix: ' — did you mean “{0}”?',
      examples: ['BH counter (endless)', 'Block switch (footwork)', 'Diagonal & parallel', 'Without “from” (ball path)', 'FH footwork (middle↔FH)', 'Short game → opening', 'Crossover & whole table', 'Variable & repetition', 'Ball feeder (multiball)']
    }
  };

  function fmt(s, arg, arg1) {
    return String(s).replace('{0}', arg != null ? arg : '').replace('{1}', arg1 != null ? arg1 : '');
  }
  function detect() {
    try {
      var l = (navigator.language || (navigator.languages || [])[0] || 'en').toLowerCase();
      return l.indexOf('de') === 0 ? 'de' : 'en';
    } catch (e) { return 'en'; }
  }
  function stored() { try { return localStorage.getItem('ttv-lang'); } catch (e) { return null; } }

  var lang = (stored() === 'de' || stored() === 'en') ? stored() : detect();

  function t(key) { return (DICT[lang] && DICT[lang][key]) != null ? DICT[lang][key] : (DICT.de[key] || key); }
  function error(code, arg, suggestion) {
    var msg = fmt((DICT[lang].errors && DICT[lang].errors[code]) || DICT.de.errors[code] || code, arg);
    if (suggestion) msg += fmt(DICT[lang].errorSuffix || DICT.de.errorSuffix, suggestion);
    return msg;
  }
  function marker(kind) { return (DICT[lang].marker || DICT.de.marker)[kind]; }
  function depthWord(d) { return (DICT[lang].depth || DICT.de.depth)[d] || d; }
  function posWord(p) { return (DICT[lang].pos || DICT.de.pos)[p] || p; }
  // Weicher Logik-Hinweis (blockiert nichts): expliziter Ursprung passt nicht zum Ballort.
  function originWarn(got, expected) { return fmt(t('originWarn'), posWord(got), posWord(expected)); }
  // Technik-Kürzel an die UI-Sprache anpassen (EN: VH->FH, RH->BH, Konter K->Counter C,
  // deutsche Schlagwörter -> englisch, z. B. „VH-Schupf“ -> „FH-push“, „Ballonabwehr“ -> „lob“).
  var TECH_EN = { schupf: 'push', aufschlag: 'serve', konter: 'counter', ballonabwehr: 'lob', 'rückschlag': 'return', schuss: 'smash' };
  function tech(t) {
    if (lang !== 'en' || t == null) return t;
    return String(t).split('/').map(function (v) {
      v = v.replace(/^VH/, 'FH').replace(/^RH/, 'BH').replace(/^(FH|BH)(.*)K$/, '$1$2C');
      return v.replace(/(^|-)([A-Za-zÄÖÜäöüß]+)$/, function (m, pre, w) { var e = TECH_EN[w.toLowerCase()]; return e ? pre + e : m; });
    }).join('/');
  }
  function aria(key, arg) { return fmt((DICT[lang].aria || DICT.de.aria)[key] || key, arg); }
  function exampleName(i) { var a = DICT[lang].examples; return (a && a[i]) || DICT.de.examples[i]; }

  function apply() {
    document.documentElement.setAttribute('lang', t('htmlLang'));
    document.title = t('docTitle');
    [].forEach.call(document.querySelectorAll('[data-i18n]'), function (el) { el.textContent = t(el.getAttribute('data-i18n')); });
    [].forEach.call(document.querySelectorAll('[data-i18n-html]'), function (el) { el.innerHTML = t(el.getAttribute('data-i18n-html')); });
    [].forEach.call(document.querySelectorAll('[data-i18n-placeholder]'), function (el) { el.setAttribute('placeholder', t(el.getAttribute('data-i18n-placeholder'))); });
    document.dispatchEvent(new CustomEvent('ttv:lang', { detail: { lang: lang } }));
  }

  function setLang(l) {
    if (l !== 'de' && l !== 'en') return;
    lang = l;
    try { localStorage.setItem('ttv-lang', l); } catch (e) { /* ignore */ }
    apply();
  }

  TTV.i18n = {
    get lang() { return lang; },
    t: t, error: error, marker: marker, depthWord: depthWord, posWord: posWord, originWarn: originWarn, tech: tech, aria: aria, exampleName: exampleName,
    setLang: setLang, apply: apply
  };
})(window.TTV = window.TTV || {});
