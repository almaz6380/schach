# CLAUDE.md – „Schach“

**Herkunft: entstanden im Repo `almaz6380/brainstorm` (Ordner `schach/`). Lies zu Beginn einer neuen Sitzung zuerst [`UEBERGABE.md`](UEBERGABE.md).**

Der User ist kein Programmierer, schreibt kurz auf Deutsch und arbeitet **nur am Handy**. Antworten auf Deutsch,
ohne Fachbegriffe, Ergebnisse als Bilder. Immer ehrlich sagen, was nur simuliert geprüft ist.

## Feste Regeln
- Kein Build-Tool: alles in `index.html`. three.js liegt fest in `lib/` (r170). Nichts von fremden Servern.
- **Wiederholbar:** Zwischen `/* SIM-START */` und `/* SIM-END */` kein `Math.random()`, kein `Date`, kein DOM.
  Nur `mulberry32`. Dieser Block läuft auch im Hintergrund-Arbeiter (als Blob) und in den Tests. Marker stehen lassen.
- Keine Kosten, keine Schlüssel, kein fremdes Schachprogramm. Herkunft in `LIZENZEN.md`.
- Deutsch für Texte, Kommentare, Commits. Hochformat, Handy zuerst. `localStorage` mit Präfix `sc_`, in try/catch.

## Dateien
| Datei | Inhalt |
| --- | --- |
| `index.html` | Die ganze App |
| `aufgaben.js` | Tages-Aufgaben (`f` Stellung, `n` Matt in n, `l` Lösung als Zugzahlen), vom Werkzeug erzeugt |
| `werkzeug/baue-aufgaben.mjs` | `node werkzeug/baue-aufgaben.mjs 45 1 ziel.js` – sammelt eindeutige Matt-in-2/3-Stellungen |
| `tests/regeln.test.js` | Regeln (Zählprobe), Varianten, Stufen, Erklär-Modus, Aufgaben – ohne Browser |
| `tests/schach.test.js` | Simuliertes Handy: Menü, Bedienung 2D/3D, Umwandlung, Rochade, alle Varianten, Erklären, Clip, Aufgabe |
| `bilder/` | Startseite, Tisch, Brett (8×8 und 6×6), Logo, Holzknopf, 12 Figuren (`wk` = weißer König … `sb` = schwarzer Bauer) |
| `bilder/vorlagen/` | Original-Bilder des Users; `python3 werkzeug/schneide.py` macht daraus `bilder/` und `icons/` |
| `modelle/figuren.bin`, `.json` | 3D-Formen der sechs Figuren (Poly Haven „Chess Set“, CC0), gemacht mit `werkzeug/baue-figuren.mjs <chess_set_1k.gltf>` |
| `lib/`, `icons/`, `manifest.webmanifest` | three.js, Symbol, Startbildschirm |

## Aussehen „Edles Holz & Gold“ (vom User am 07.12. gewählt)
Walnuss, Ahorn, Messing/Gold, Elfenbein, warmes Licht. Schrift: Georgia (Überschriften, Knöpfe). Knöpfe: Klasse `holz`
(Holzknopf-Bild als `border-image`). Symbole als SVG in `<symbol>` oben in der Seite, keine Emojis.
3D: `Ansicht3D` lädt `modelle/figuren.*` (`this.modell`), Material Elfenbein/Ebenholz mit Lack, Goldringe nach Tabelle `RINGE`, warme Spiegelungen über `PMREMGenerator`. `BILD` hält die geladenen Bilder; fehlt eins, zeichnet die App Brett und Figuren selbst (Ersatz).
Startseite `#menü`: Logo, „SCHACH“, Knöpfe Spielen / Tages-Aufgabe / Zu zweit. Einstellungen im Fenster `#neu`.

## Aufbau von `index.html`
| Baustein | Aufgabe |
| --- | --- |
| `VARIANTEN`, `reihe960`, `geo` | Brettgröße, Aufstellung, Sonderregeln; Tabellen je Brettgröße |
| `Stellung` | Brett beliebiger Größe (bis 8×8). `züge()`, `ziehe(z)`, `zurück()`, `ergebnis()`, `notation(z)` (deutsch: S L T D K), `fen()`, `ausFEN()` |
| Zug als Zahl | `von | nach<<6 | Art<<12 | Umwandlung<<15`; Art 1 Doppelschritt, 2 en passant, 3/4 Rochade (dann ist „nach“ das Turmfeld) |
| `bewerte`, `Rechner` | Bewertung; Suche mit Vertiefung, Tabelle, Nullzug, Ruhesuche. `wähle(st, stufe, rng)` |
| `STUFEN` | Tiefe / Stellungsgrenze / Anteil Zufallszüge je Stufe 1–10 |
| `analysiere`, `folgeAuswerten`, `aufzählung` | Erklär-Modus: Verlust je Zug, Note 0–3, Sätze „Das kostet …“, „Besser war …“ |
| `prüfeMatt`, `auftrag` | Aufgaben prüfen; eine Schnittstelle für Arbeiter und Seite |
| `Ansicht2D`, `Ansicht3D` | zeigen beide den Zustand `A`; `feldBei(x,y)`, `feldMitte(feld)`, `zeichne()` |
| `PROFIL`, `PFERD`, `figurBild` | Figurenformen: Drehkörper in 3D, Schattenriss in 2D |
| `P`, `neuePartie`, `spiele`, `computerZug`, `beende` | Ablauf einer Partie |
| `erkläre`, `starteRück`, `zeigeRück` | Rückblick mit Pfeilen |
| `starteAufgabe`, `aufgabeZug`, `merkeAufgabe` | Tages-Aufgabe; Datum → `aufgabeIndex`, Serie in `sc_serie` |
| `nimmClipAuf` | Partie im Schnelldurchlauf auf 720×1280 zeichnen und mit `MediaRecorder` aufnehmen |
| `window.SC` | Für Tests: `info()`, `tippe`, `feldPunkt`, `neuePartie`, … |

Schalter: `?start`, `?auto` (Computer spielt auch für dich), `?tempo=`, `?variante=normal|s960|huegel|drei|mini`,
`?stufe=`, `?spielerStufe=`, `?seed=`, `?farbe=weiss|schwarz`, `?modus=computer|zwei`, `?ansicht=2d|3d`,
`?tag=2026-12-07` (Datum der Aufgabe), `?analyse=` (Stellungen je Zug im Erklär-Modus), `?neu` (Speicher leeren).

## Arbeitsweise
- Vor jedem Commit: `node tests/regeln.test.js` (mit `SCHNELL=1` kürzer), dann im Ordner `python3 -m http.server 8766 &`
  und `node tests/schach.test.js` (einige Minuten), danach die Bilder in `tests/screenshots/` ansehen.
- Wer an `bewerte`, `STUFEN` oder `Rechner` dreht: Stufen-Zahlen vorher und nachher vergleichen.
- Nach jeder größeren Änderung `UEBERGABE.md` nachführen.
