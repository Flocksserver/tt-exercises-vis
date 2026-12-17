# 🏓 Tischtennis-Übungsdesign-Visualisierer

> Übungen aus einfacher Textnotation als saubere Tisch-Grafik zeichnen — und als PNG oder SVG exportieren.

**[▶️ Live-Demo](https://flocksserver.github.io/tt-exercises-vis/)** · 🇩🇪 Deutsch · [🇬🇧 English](README.md) · MIT-Lizenz

![Beispiel: drei Tische mit Vorhand-/Rückhand-Topspin-Pfeilen](assets/preview.de.svg)

Trainer:innen und Spieler:innen notieren Übungen in einer knappen Kurzform wie
`VHT aus VH in Mitte`. Dieses Tool liest die Kurzform und zeichnet sie — ein kleiner Tisch pro
Ballwechsel-Schritt, mit farbigen Ballweg-Pfeilen für beide Spieler. Übung tippen, sofort sehen,
für den Trainingsplan exportieren.

Kein Account, keine Installation, kein Build — eine einzige statische Seite, komplett im Browser.

## Highlights

- **Text → Grafik, live.** Notation tippen, die Tisch-Ansicht aktualisiert sich sofort.
- **Zwei Eingabearten.** Eine **Tabelle** (ein Ballwechsel-Schritt je Zeile) oder eine freie
  **Sequenz** — die Schläge von Spieler A tippen (eine je Zeile, oder mit `->` / Komma getrennt),
  Spieler B wird automatisch ergänzt.
- **Spracheingabe (on‑device, experimentell).** Spieler-A-Sequenz per Mikrofon diktieren — die Erkennung läuft
  **lokal im Browser** (Vosk via WebAssembly, geführt von einer Grammatik typischer Übungs-Sätze),
  keine Cloud, kein API-Key. Auch gesprochene Kürzel klappen („Vau Ha Te aus Er Ha“ → `VHT aus RH`).
  Optional; das Modell lädt beim ersten Klick und funktioniert danach offline. Die Bibliothek ist
  versions-fixiert und per Integritäts-Hash (SRI) geprüft.
- **Plausibilitäts-Hinweise.** Widerspricht ein explizites `aus …` dem Ballverlauf (der Ball kommt
  in die RH, in der Zelle steht aber `aus Mitte`), zeigt die Zelle einen sanften Hinweis — gezeichnet
  wird trotzdem.
- **Versteht echte Coaching-Kurzform.** Das `aus …` (Ursprung) darf entfallen — der Ursprung wird
  aus der **Ballverlauf-Kette** (letzter Landepunkt) bzw. der Schlaghand abgeleitet.
- **Reiche Notation:** Richtungen (`diagonal` / `parallel`), Tiefen (`kurz` / `halblang` / `lang`),
  Zonen (`ganzer Tisch`, `halber Tisch RH`, `Mitte VH`), Wiederholungen (`2-3 mal`) und
  **Alternativen** mit `oder` — bei Technik, Ursprung, Ziel, Richtung oder ganzen Schlägen.
- **Tippfehler-tolerant.** Vertippt bei Position, Keyword oder Richtung? Die Fehlermeldung nennt
  den nächsten gültigen Begriff – *„meinten Sie ‚Mitte‘?"* (nur Vorschlag, keine stille Korrektur).
- **Schlaue Pfeile.** Spielen beide dieselbe Linie, verschmelzen die Pfeile zu einer Linie mit
  zwei Spitzen und Farbverlauf, der am Netz wechselt.
- **Balleimer-Modus** (Multiball) für Beinarbeits-Übungen mit Zuspiel.
- **Export** als **PNG** oder **SVG**.
- **Zweisprachig** (Deutsch / Englisch) per DE/EN-Umschalter in der TT-Hub-Kopfzeile — Standard = Browsersprache.
- **Keine Abhängigkeiten, kein Build.** Reines HTML/CSS/Vanilla-JS, durch 100+ Tests abgesichert.

## Notation

Pro Tabellenzeile ein Ballwechsel-Schritt. **Spieler A** steht vorne, **Spieler B** hinten.

```
[N mal] TECHNIK [Richtung] [aus [Tiefe] POSITION] in [Tiefe] ZIEL
Frei | endlos

Richtung = diagonal | parallel
Tiefe    = kurz | halblang | lang
POSITION = VH | RH | weite/tiefe VH/RH | Mitte | Mitte VH/RH | ganzer Tisch | halber Tisch VH/RH
ZIEL     = POSITION [oder [Tiefe] POSITION] …   |   POSITION bis POSITION
```

- **TECHNIK** — ein Wort (z. B. `VHT`, `RHB`, `Schupf`, `Block`, `Aufschlag`); Varianten mit `/`.
- **`aus …` ist optional** — weglassen (`VHT in RH`), der Ursprung kommt aus dem Ballverlauf.
- **Ziel & Richtung sind ebenfalls optional** — ein bloßes `VHT` gilt als **diagonal aus der Schlaghand** (also `VHT` ≡ `VHT aus VH diagonal`); der Ursprung folgt weiter dem Ballverlauf, wenn bekannt.
- **Bruchzonen** — `Block in 2/3 VH`, `¾ VH-Tisch`: schattiertes Band über den Bruchteil zur Seite hin.
- **`Frei`** beendet die Rally, **`endlos`** = Dauerübung.
- **Zweisprachige Notation.** Deutsche **und** englische Schlüsselwörter sind austauschbar —
  `VH/RH` oder `FH/BH`, `aus/from`, `in/to`, `oder/or`, `bis/through`, `mal/times`,
  `ganzer Tisch / whole table` … Viele Kurzformen und Synonyme werden ebenfalls erkannt.

### Beispiele

| Eingabe | Bedeutung |
| --- | --- |
| `VHT aus VH in Mitte` | Vorhand-Topspin aus der Vorhand in die Mitte |
| `RHK/RHT in RH` | Rückhand-Konter **oder** -Topspin in die RH (Ursprung aus dem Ballverlauf) |
| `VHT aus VH diagonal` | Vorhand-Topspin diagonal (Ziel wird abgeleitet) |
| `VHT aus VH diagonal oder parallel` | … diagonal **oder** längs (beides gezeigt) |
| `kurzer Aufschlag in kurze RH` | Kurzer Aufschlag, der kurz in die RH gelegt wird |
| `VHT in VH bis Mitte` | Zielzone zwischen Vorhand und Mitte |
| `2-3 mal RHK in RH` | Schritt 2- bis 3-mal wiederholen |
| `VHT aus VH in RH oder RHT aus RH in RH` | Spieler A spielt einen von zwei kompletten Schlägen |

## Trainingskarte drucken

Unter **Trainingskarte drucken** lassen sich Titel, Dauer und Ziel eintragen (alles optional).
Gedruckt wird A4 quer mit Grafik, Notation und deinen Angaben; Strg+P druckt dieselbe Karte.

## Übung als Link teilen

**Link kopieren** legt die aktuelle Übung in die URL. Wer den Link öffnet, sieht die Übung gezeichnet.
Die Notation versteht beide Sprachen, deshalb enthält der Link keine Sprache.

| Modus | Link |
|---|---|
| Tabelle | `?a=VHT+aus+VH+diagonal&b=Block+in+Mitte&a=…&b=…` (Paare aus Spieler A und B, in Reihenfolge) |
| Sequenz | `?seq=VH+Mitte+RH&seqb=…` (`seqb` optional) |
| Balleimer | zusätzlich `&mb=1` |

Gelesen werden höchstens 10 Zeilen und 200 Zeichen pro Feld. `?lang=en` stellt die Sprache ein.

## Grafik-Legende

- Blauer Pfeil = **Spieler A**, roter Pfeil = **Spieler B**, grau gestrichelt = **Zuspiel** (Balleimer).
- Gleiche Strecke hin & zurück = **eine Linie, zwei Spitzen**; Farbwechsel am Netz.
- Gestrichelt = Alternative (`oder`) bzw. Zuspiel.
- Schattierte Fläche = Bereich (`bis`), `ganzer Tisch` oder `unregelmäßig`.
- Tiefe am Tisch: Netz = kurz, Mitte = halblang, Grundlinie = lang.
- Lange Übungen werden auf mehrere Zeilen umbrochen (bis zu 6 Tische je Zeile); eine
  Wiederhol-Klammer (`×N`) läuft über den Umbruch weiter. Labels von Alternativen, die sich
  überlappen würden, werden zusammengefasst (`VHT / VHB`).

## Lokal starten

Statische Seite — über einen lokalen Webserver öffnen (die Module laden per HTTP):

```bash
cd src
python3 -m http.server 8000
# http://localhost:8000
```

## Tests

Abhängigkeitsfreie Unit-Tests mit Node (winziges DOM-Stub für den Renderer):

```bash
npm test          # oder: node --test tests/*.test.js
```

Abgedeckt: Notation-Parser, Geometrie, Resolver (Ballverlauf-Kette), Default-Antworten,
Sequenz-Zerlegung, Renderer (inkl. Zeilen-Umbruch, Label-Zusammenfassung), Beispiele,
Sprach-Grammatik (gegen den Wortschatz des Sprachmodells geprüft) und -Nachbearbeitung,
Plausibilitäts-Hinweise und i18n.

## Projektstruktur

```
src/
├── index.html          One-Pager (Werkzeug + Legende)
├── css/style.css     nur werkzeugeigene Styles
├── shell/            TT-Hub-Designsystem, übernommen aus Flocksserver/tt-hub:
│                     tokens.css, ui.css, fonts/ (Roboto), tt-shell.js (Kopf-/Fußzeile)
└── js/
    ├── i18n.js         Zweisprachigkeit DE/EN
    ├── notation.js     Parser & Validator (Grammatik + Synonyme im LEXICON)
    ├── geometry.js     Tisch- und Positions-Koordinaten (Tiefen + Zonen)
    ├── resolver.js     Ballverlauf-Kette + Richtungs-Ableitung
    ├── replies.js      Default-Antworten des Gegners (Topspin→Block, Konter→Konter …)
    ├── sequence.js     Sequenz-Eingabe: Zerlegung, Beinarbeit, Wiederholungen (ohne DOM)
    ├── renderer.js     SVG-Zeichnung (Tisch, Pfeile, Zonen, Balleimer, Labels)
    ├── export.js       PNG-/SVG-Export
    ├── examples.js     Standard-Übung + Beispielkatalog (DE/EN)
    ├── link.js         Übung als teilbarer Link (ohne DOM)
    ├── voice.js        On-device-Diktat (Vosk, lädt erst beim ersten Klick)
    └── app.js          UI, Live-Validierung, Auto-Render
tests/                  Node-Testsuite
```

## Unterstützen

Wenn dir das Tool hilft, kannst du die Weiterentwicklung unterstützen:

<a href="https://www.buymeacoffee.com/flocksservK"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" height="44"></a>

## Entstehung

Mit viel Liebe zum Sport und KI gebaut. 🏓🤖

## Lizenz

[MIT](LICENSE) — frei für jeden Zweck (privat und kommerziell). Von Marcel Kaufmann.
Ursprünglich ein Homepage-Experiment von 2015, von Grund auf neu gebaut.
