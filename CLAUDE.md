# CLAUDE.md – „Schach“

**Herkunft: entstanden im Repo `almaz6380/brainstorm` (Ordner `schach/`). Lies zu Beginn einer neuen Sitzung zuerst [`UEBERGABE.md`](UEBERGABE.md).**

Der User ist kein Programmierer, schreibt kurz auf Deutsch und arbeitet **nur am Handy**. Antworten auf Deutsch,
ohne Fachbegriffe, Ergebnisse als Bilder. Immer ehrlich sagen, was nur simuliert geprüft ist.

## Feste Regeln
- Kein Build-Tool: alles in `index.html`. three.js liegt fest in `lib/` (r170). Nichts von fremden Servern –
  einzige Ausnahme: der **eigene** Online-Server in `server/` (Cloudflare, Gratis-Tarif); er selbst schickt Mails über Resend und Benachrichtigungen über den Push-Dienst des Handys (Apple/Google/Mozilla)
  (`api.resend.com`, Absender `chess@wellapps.app`). Alles außer „Online“ läuft ohne Internet.
- **Wiederholbar:** Zwischen `/* SIM-START */` und `/* SIM-END */` kein `Math.random()`, kein `Date`, kein DOM.
  Nur `mulberry32`. Dieser Block läuft auch im Hintergrund-Arbeiter (als Blob) und in den Tests. Marker stehen lassen.
- Keine Kosten, keine Schlüssel, kein fremdes Schachprogramm. Herkunft in `LIZENZEN.md`.
- Deutsch für Kommentare, Commits und als Schlüssel aller Texte. Hochformat, Handy zuerst. `localStorage` mit Präfix `sc_`, in try/catch.
- **Jeder sichtbare Text** läuft über `tx('deutscher Text', …)` (Platzhalter `{0}`, `{1}`) oder steht im HTML mit `data-t`.
  Neuer Text → in **alle 13** `sprachen/xx.js` eintragen; `node tests/sprachen.test.js` meldet, was fehlt.
  Gleiche deutsche Wörter mit verschiedener Bedeutung: `tx('Schach|Gebot')` (alles ab `|` wird auf Deutsch nicht gezeigt).
- **Neue Datei** → in `sw.js` in `DATEIEN` eintragen und `VERSION` erhöhen, sonst fehlt sie ohne Internet.

## Store-App „Chess University“ (de „Schach Universität“) und wellapps.app (11.12.2026)
- **Store-App** „Chess University“ (Google Play und App Store, `at.gallab.schach`, Team JU8STVD4SJ; Apple-SKU `chess-academy`).
  Name auf dem Handy: `values/strings.xml` + `values-de/` (Android), `Info.plist` + `{en,de}.lproj/InfoPlist.strings` (iOS).
  Capacitor: Capacitor-Hülle in `android/`, `ios/`,
  `capacitor.config.json`, `package.json`. Die App bringt die Dateien selbst mit (`webDir: paket`, gebaut mit
  `node werkzeug/paket.mjs`, nicht im Repo). Das ist nur die Verpackung – die App selbst bleibt ohne Build-Tool.
  In der App: `IN_APP` (Capacitor) → kein Service Worker, keine Web-Benachrichtigungen (Hinweis auf die Web-Version),
  Teilen-Links und Rechtstexte zeigen auf https://almaz6380.github.io/schach/, Links mit `target=_blank` öffnen im Browser.
- Symbole/Startbild: `assets/` → `npx capacitor-assets generate --android --ios …` (Farben `#180E09`, `#0F172A`).
- Bauen: `.github/workflows/android.yml` (Push auf main baut nur; hochladen nur per Knopf mit `upload`) und `ios.yml`
  (nur per Knopf). Store-Einträge: `store.yml` mit `scripts/asc.py`, `scripts/play-upload.py` (Kopien aus wellapps.app),
  Texte `store/texte/{de,en}.json`, Bilder `store/bilder/` (iOS 1320×2868, Android 1080×1920, Feature-Grafik 1024×500).
- **Echte Store-Builds laufen in almaz6380/Loonpop** (Actions → „Schach Android“ / „Schach iOS“, nur per Knopf). Dort
  liegen die Schlüssel; die Läufe holen `main` aus diesem Repo. Die Schlüssel werden nicht hierher kopiert – die
  Workflows hier bauen deshalb nur mit Debug-Schlüssel (Probe, ob alles baut). iOS holt das Profil „schach AppStore“
  selbst (`scripts/profil-holen.py`), dafür muss die App in App Store Connect angelegt sein.
- **Nie hochladen oder einreichen ohne Josefs ausdrückliches „ja“.**
- Store-Einträge pflegen: Loonpop-Workflow **„Schach Store“** (`schach-store.yml`, Kopie von `store.yml` hier, holt `main`):
  `play-texte`, `play-bilder`, `apple-texte`, `apple-bilder`, `apple-pflicht`, `apple-build <nr>`, `apple-einreichen`, `status`.
  Bundle-ID bei Apple: Loonpop-Workflow „Schach Bundle-ID“ (Linux, ohne Mac).
- **Produktionsstart 11.12.2026** (Josef: „schick beide in Produktion“): Play versionCode 3 im Track production
  (erst als Entwurf; seit 15.12. ist die App bei Play angelegt, neue Versionen gehen ohne `entwurf` direkt an alle – Claude veröffentlicht selbst, Josef will keine Handarbeit in der Play Console); Apple Build 3, Version 1.0.
  Apple: eingereicht (WAITING_FOR_REVIEW), ohne Festland-China (`OHNE_LAENDER` in `scripts/asc.py`: AIGC-Erklärung/ICP).
- Stand und offene Punkte (was auf Josef wartet, Store 1.0.1): siehe `UEBERGABE.md` Abschnitt 9.
- Apple 1.2 (Chat): Nutzungsbedingungen `nutzung.html` (keine Toleranz für anstößige Inhalte) müssen beim Registrieren
  angehakt werden (`#oRegeln`); Melden, Blockieren, Stummschalten und Konto löschen gibt es in der App.
- **wellapps.app:** Spiel Nr. 19 „Schach Akademie“ (Konto kontakt@wellapps.app). Neue Version: `node werkzeug/paket.mjs`,
  dann in brainstorm `plattform/`: `UPDATE=19 node tools/einstellen.mjs /pfad/schach/paket kontakt@wellapps.app …`.
  Die Plattform erlaubt Spiel 19 Verbindungen zum Schach-Server (`SPIEL_VERBINDUNGEN` in `plattform/wrangler.toml`).
  Eingebettet (`EINGEBETTET`): wie in der Store-App kein Service Worker und keine Benachrichtigungen.

## Dateien
| Datei | Inhalt |
| --- | --- |
| `index.html` | Die ganze App |
| `impressum.html`, `datenschutz.html` | Impressum und Datenschutzerklärung (Deutsch, Betreiber wie bei „Vikings“: Josef Gallab, St. Johann in Tirol). Bei neuen Daten oder Diensten die Datenschutzerklärung, den Kurztext `DATENSCHUTZ()` in `index.html` und `DATENSCHUTZ.md` (Verzeichnis, Checkliste AVV) mitziehen. |
| `sprachen/xx.js` | Texte für 13 Sprachen (en es fr it pt tr pl ru uk zh ja ar hi): `SPRACHEN.xx = { "deutscher Text": "…", lektionen: [...] }`. Maschinell übersetzt |
| `eroeffnungen.js` | 119 Eröffnungen `[deutscher Name, englischer Name, Züge in englischer Kurzschrift]` |
| `lektionen.js` | 14 Lektionen der Schachschule `{fen, z: 'Zug Zug|Alternative', de: {titel, text, tipp, fertig}}` |
| `weisheiten.js`, `quiz.js` | 48 Weisheiten; 40 Quizfragen `{f, a: [richtige zuerst, …], e}`. Übersetzungen in `sprachen/xx.js` unter `weisheiten`, `quiz` |
| `eroeffnungstraining.js` | 12 Eröffnungen `{farbe, linien: ['e4 e5 …'], de: {n, i, l: [Liniennamen]}}`, Übersetzung unter `training` |
| `taktik.js` | 114 Taktik-Aufgaben `{f, l: Lösung als Zugzahlen, m: Motiv, g: gewonnene Figuren}`, vom Werkzeug erzeugt |
| `werkzeug/baue-taktik.mjs` | `node werkzeug/baue-taktik.mjs 60 1 ziel.js` – sammelt Stellungen, in denen genau ein Zug Material gewinnt |
| `server/worker.js` | Online-Server: Schnittstelle `/api/…` (Konto mit E-Mail-Code, Passwort vergessen, Freunde, Rangliste, Bilanz), Datenbank D1 `schach-eu` (EU-Jurisdiktion; Lobby und Partien ebenfalls in der EU über `EU`/`PAR`), `Lobby` (wer ist da, Einladungen, Gegnersuche), `Partie` (Züge prüfen, Uhr, Chat, Elo). Adresse `https://schach.j-gallab.workers.dev`, in der App mit `?server=…` änderbar |
| `server/regeln.js` | **Erzeugt** aus dem SIM-Block: nach jeder Regeländerung `node werkzeug/server-hochladen.mjs` (mit `hoch` auch hochladen) |
| `sw.js` | Hilfsprogramm für den Betrieb ohne Internet (speichert alle Dateien, lädt im Hintergrund nach) |
| `aufgaben.js` | 365 Tages-Aufgaben (`f` Stellung, `n` Matt in n, `l` Lösung als Zugzahlen), vom Werkzeug erzeugt. Neue immer hinten anhängen (Archiv merkt sich Nummern); das Rätsel-Duell nimmt nur die ersten 156 (`DUELL_AUFGABEN`) |
| `get.html` | Teilen-Link: iPhone → App Store, Android → Google Play, sonst Web-Version (Schalter `IOS_LIVE`/`ANDROID_LIVE`) |
| `bilder/wellapps/` | Symbole für „Mehr von WellApps“ im Profil (`WELLAPPS`, `wellAppsHtml`); Liste in allen Apps gleich |
| `werkzeug/paket.mjs` | `node werkzeug/paket.mjs` – baut `paket/` (nur die App-Dateien, ohne tests/server/werkzeug/Doku) für wellapps.app und die Store-App. `paket/` steht nicht im Repo. Die App erkennt `IN_APP` (Store-App, Capacitor) und `EINGEBETTET` (iframe, z. B. wellapps.app): Teilen-Links zeigen dann auf die Web-Adresse, Push und Service Worker sind dort aus |
| `werkzeug/baue-aufgaben.mjs` | `node werkzeug/baue-aufgaben.mjs 45 1 ziel.js` – sammelt eindeutige Matt-in-2/3-Stellungen |
| `tests/regeln.test.js` | Regeln (Zählprobe), Varianten, Stufen, Erklär-Modus, Aufgaben – ohne Browser |
| `tests/schach.test.js` | Simuliertes Handy: Menü, Bedienung 2D/3D, Umwandlung, Rochade, alle Varianten, Erklären, Clip, Aufgaben, Uhr, Lernen, Erfolge, Flugmodus, Teilen, Sprachen |
| `tests/online.test.js` | Server-Schnittstelle; zwei simulierte Handys: Konto, Freunde, Live-Partie, Gegnersuche, Rangliste, Chat, Blockieren. Lokal: in `server/` `npx wrangler dev --var MAIL_TEST:1` (keine Mails, Code steht in der Antwort), dann `SCHACH_URL=http://localhost:8766/index.html node tests/online.test.js`; gegen den echten Server mit `SCHACH_SERVER=https://schach.j-gallab.workers.dev TEST_SCHLUESSEL=…` (vorher als Secret setzen, danach löschen) Benachrichtigungen: zusätzlich `--var PUSH_TEST:1`. Testdaten auf dem echten Server löschen: `werkzeug/testdaten-loeschen.sql` |
| `tests/sprachen.test.js` | Sucht alle Texte in `index.html` und prüft, dass jede Sprachdatei sie (mit denselben Platzhaltern) und alle Lektionen hat |
| `bilder/` | Holzbrett (8×8 und 6×6, Stil „Holz & Gold“), 12 Figuren (`wk` = weißer König … `sb` = schwarzer Bauer) |
| `bilder/vorlagen/` | Original-Bilder des Users; `python3 werkzeug/schneide.py` macht daraus `bilder/` und `icons/` |
| `modelle/figuren.bin`, `.json` | 3D-Formen der sechs Figuren (Poly Haven „Chess Set“, CC0), gemacht mit `werkzeug/baue-figuren.mjs <chess_set_1k.gltf>` |
| `lib/`, `icons/`, `manifest.webmanifest` | three.js, Symbol, Startbildschirm |

## Aussehen „Mitternacht & Glas“ (von Ragnar am 09.12. abends gewählt: Galerie-Design 1 + Brett von Design 4, Variante A „3D-Figuren“)
Dunkel: Grund `--grund` #0F172A, Karten aus Glas `--fläche` rgba(30,41,59,.5) mit `backdrop-filter: var(--glas-blur)` und Rand `--glas-rand`, Linien `--linie`, Text `--elfenbein` (#F1F5F9), leise `--leise` (#94A3B8),
Akzent Bernstein `--gold` #F59E0B (`--gold2` #D97706) mit dunkler Schrift `--auf-akzent`, Rot `--rot`. Brett „Modern“ in Klassik-Farben `--feld-hell` #F0D9B5 / `--feld-dunkel` #B58863 (JS liest sie mit `CSSV()`).
Die alten Variablennamen (gold, elfenbein) sind geblieben, damit Regeln und JS gleich bleiben. Die Glas-Regeln stehen gesammelt am Ende des `<style>`; ohne `backdrop-filter` gibt es deckend `--fläche-voll`.
Hintergrund liegt in `body::before`; `#menü` und `.seite` sind durchsichtig, darum versteckt die Klasse `body.menüAn`/`body.seiteAn` (gesetzt per MutationObserver) das Brett darunter.
Kopfbilder `bilder/kopf-start|akademie|online.webp` stammen aus der eigenen 3D-Ansicht: neu bauen mit `node werkzeug/bilder-3d.mjs` (App lokal auf Port 8766, Nachbearbeitung `werkzeug/bilder-3d-nach.py`).
Einblendungen (`toast()`) erscheinen oben unter der Kopfzeile, ein Tipp schließt sie; sie dürfen nie Knöpfe verdecken. Schrift „Rund & kräftig“ (vom User am 07.12. gewählt): Nunito aus `schrift/` (Latein, Latein-Erweiterung, Kyrillisch), `--serif` = SchriftH (800, Überschriften, Knöpfe), `--sans` = SchriftT (700, Text). Für CJK, Arabisch und Hindi nimmt das Handy seine eigene Schrift. Knöpfe: Klasse `holz`
(Glas-Knopf, Name ist historisch), `button.gold` = Bernstein-Hauptknopf, `.wahl`/`.wahl.an` = Auswahl Glas/Bernstein. Symbole als SVG in `<symbol>` oben in der Seite, keine Emojis.
Ansicht: Vorgabe 2D; 3D wählt man in den Einstellungen (`#sAnsicht2d`/`#sAnsicht3d`, kein Knopf mehr oben am Brett). `E.ansichtV` stellt altes gespeichertes 3D einmalig auf 2D. `?ansicht=3d` geht weiter.
3D: `Ansicht3D` lädt `modelle/figuren.*` (`this.modell`), Material Elfenbein/Ebenholz mit Lack, Goldringe nach Tabelle `RINGE`, warme Spiegelungen über `PMREMGenerator`. `BILD` hält die geladenen Bilder; fehlt eins, zeichnet die App Brett und Figuren selbst (Ersatz).
Gliederung (11.12., Ragnars Wahl): **Leiste unten mit 5 Reitern** `<nav id="leiste">` (global, `position: fixed`): Spielen `#tSpielen` · Lernen `#mLernen` · Rätsel `#tRaetsel` · Online `#tOnline` · Profil `#tProfil`.
Sichtbar nur, wenn Startseite oder eine Reiter-Seite offen ist und kein `.fenster` (Klasse `body.leisteAn`, gesetzt vom MutationObserver ganz unten); `leisteMarke()` lässt den aktiven Reiter leuchten.
`zeigeSeite(id)` zeigt eine Reiter-Seite (`SEITEN` = lernen, online, raetsel, profil; `null` = Startseite) und schließt die anderen samt Listen/Fenstern; Seiten stehen im DOM direkt nach `#menü`, also unter allen Fenstern.
- **Spielen** = Startseite `#menü`: Kopfleiste (Logo, Serie `#kSerie`, Sterne, Erfolge `#sErfolge`, Zahnrad `#sEinst`), Karten `#spielKarten`: „Gegen den Computer“ `#mSpielen` (groß), „Online spielen“ `#mOnline` (Untertitel `#mOnlineText` mit Wertung/„du bist dran“), „Zu zweit“ `#mZwei`; dann Tagesziele, `#weiter` (Partie fortsetzen), Kacheln `#kacheln`, „Letzte Partien“ `#verlauf` (`sc_verlauf`).
- **Lernen** = Akademie `#lernen` (`zeigeLernen`): Rang, Weisheit des Tages `#kWeis`, Kacheln.
- **Rätsel** = `#raetsel` (`zeigeRätselSeite`): Tages-Aufgabe `#kTag`, Auf Zeit `#kZeit`, Eigene Fehler `#kFehler`, Kacheln `#rKacheln` (Archiv, Taktik, Duelle, Rätsel von Freunden, Rätsel bauen – Online-Teile ohne Konto → Anmelden).
- **Online** = `#online` (`zeigeOnline`), ohne Konto-Einstellungen.
- **Profil** = `#profil` (`zeigeProfilSeite`): Konto-Karte `#kKonto`, Reihen `#pReihen` (Statistik, Erfolge, Sammlung, Einstellungen, „Konto & Datenschutz“ → `zeigeOnline('konto')` = `zeigeKontoSeite`: Benachrichtigungen, Sicherung, E-Mail, Passwort, Abmelden, Löschen, Meine Daten; `KONTO_ANSICHT` = Online-Ansichten, die zum Profil gehören).
**Lange Suche:** nach `SUCH_LANGE` (30 s, mit `?tempo=` kürzer) bietet die Suchkarte „Solange gegen den Computer spielen“ (`solangeComputer`: setzt eine gespeicherte Computer-Partie fort oder startet eine neue). Die Suche läuft über die Lobby weiter, Streifen `#suchStreifen` (Klasse `body.suchtNebenbei`) über dem Brett. Kommt `partie`, wird die Computer-Partie gespeichert (`speicherePartie`), Hinweis „Gegner gefunden …“, danach weiter über „Partie fortsetzen“. Kein Computer gibt sich als Mensch aus.
`zeichneStartseite()` füllt alles, `miniBrett(canvas, stellung, dreh)` zeichnet die kleinen Bretter.
Fenster: `#neu` (neue Partie), `#lernen`, `#liste` (Archiv, Lektionen, Erfolge), `#einst` (Brett, Ton, Vibration, Sprache), `#statistik`, `#geteilt`.
Bretter `STILE` (flach = Vorgabe „Modern“ in den Klassik-Farben #F0D9B5/#B58863, holz, marmor, ebenholz): flach, Marmor und Ebenholz zeichnet `maleBrett` selbst. Wer noch `holz` gespeichert hatte, bekam einmal `flach` (Merker `E.stilV`).

## Aufbau von `index.html`
| Baustein | Aufgabe |
| --- | --- |
| `VARIANTEN`, `reihe960`, `geo` | Brettgröße, Aufstellung, Sonderregeln (`atom`, `räuber`, `horde`/`start`, `hügel`, `dreiSchach`); Tabellen je Brettgröße |
| `Stellung` | Brett beliebiger Größe (bis 8×8). `züge()`, `ziehe(z)`, `zurück()`, `ergebnis()`, `vorbei()`, `notation(z)` (deutsch: S L T D K), `fen()`, `ausFEN()`. Atom: Explosionen auf `this.knall` |
| Zug als Zahl | `von | nach<<6 | Art<<12 | Umwandlung<<15`; Art 1 Doppelschritt, 2 en passant, 3/4 Rochade (dann ist „nach“ das Turmfeld) |
| `bewerte`, `Rechner` | Bewertung; Suche mit Vertiefung, Tabelle, Nullzug, Ruhesuche. `wähle(st, stufe, rng)` |
| `STUFEN` | Tiefe / Stellungsgrenze / Anteil Zufallszüge je Stufe 1–10 |
| `analysiere`, `folgeAuswerten`, `aufzählung` | Erklär-Modus: Verlust je Zug, Note 0–3, deutsche Sätze `e.satz`/`e.besser` und dieselben Aussagen als Bausteine `e.sa`/`e.ba`, aus denen `satzText`/`besserText` jede Sprache bilden |
| `prüfeMatt`, `auftrag` | Aufgaben prüfen; eine Schnittstelle für Arbeiter und Seite |
| `Ansicht2D`, `Ansicht3D` | zeigen beide den Zustand `A`; `feldBei(x,y)`, `feldMitte(feld)`, `zeichne()` |
| `PROFIL`, `PFERD`, `figurBild` | Figurenformen: Drehkörper in 3D, Schattenriss in 2D |
| `P`, `neuePartie`, `spiele`, `computerZug`, `beende` | Ablauf einer Partie |
| `erkläre`, `starteRück`, `zeigeRück` | Rückblick mit Pfeilen |
| `starteAufgabe`, `aufgabeZug`, `merkeAufgabe` | Tages-Aufgabe; Datum → `aufgabeIndex`, Serie in `sc_serie` |
| `nimmClipAuf` | Partie im Schnelldurchlauf auf 720×1280 zeichnen und mit `MediaRecorder` aufnehmen |
| `tx`, `zeigZug`, `lekT`, `übersetzeSeite` | Sprache: Text holen, Figurenbuchstaben je Sprache (`FIGBUCHST`), Lektionstexte, `data-t` füllen. Die Sprache wählt ein kleines Skript ganz oben (gespeichert → `?sprache=` → Handy → Englisch) und lädt `sprachen/xx.js` |
| `neueUhr`, `uhrTick` | Schachuhr (läuft mit `performance.now()`, außerhalb des SIM-Blocks) |
| `merkeStatistik`, `ERÖFF`/`eröffnung` | Statistik (`sc_statistik`), Name der Eröffnung |
| `starteLektion`, `zeigeArchiv`, `starteZeit`, `gefahren` | Schachschule (`sc_lektionen`), Archiv, auf Zeit (`sc_rekord`), Gefahren-Hilfe |
| `dreheBrett`, `passeDrehung` | Brett sichtbar herumdrehen (3D: `drehStart`, 2D: Web-Animation am Canvas); zu zweit automatisch zum Spieler am Zug, Schalter `E.autoDreh`. Während der Drehung sind Tipps gesperrt (`A.drehLauf`, `A.drehBald`) |
| `zeigeLernen`, `akademiePunkte`, `RÄNGE` | Akademie-Seite `#lernen` (ganze Seite) mit Kacheln `#aKacheln` |
| `starteQuiz`, `antworte`, `quizEnde` | Quiz im Fenster `#quiz` (`sc_quiz`); `weisheitIndex`, `zeigeWeisheiten` |
| `trainingZug`, `empfehlung`, `trainer` | Trainingspartie (`P.training`): Auftrag `bewerte` (→ `bewerteZug`) nach jedem Zug, `empfehlung` (→ `empfehle`, drei beste Züge mit Grund); bei Fehler `P.halt` |
| `starteLinie`, `eröffnungZug` | Eröffnungstraining (Modus `eröffnung`, nutzt das Schachschul-Feld), Sterne in `sc_eroeffnung` |
| `starteTaktik`, `taktikZug`, `ENDSPIELE`, `starteEndspiel` | Taktik (Modus `taktik`, `sc_taktik`), Endspiele (Computer Stufe 10, `P.endspiel`, `sc_endspiel`). Training und Endspiele zählen nicht in Statistik/Erfolgen (`übung()`) |
| `ERFOLGE`, `erfolg(id)` | 22 Abzeichen (`sc_erfolge`), Einblendung oben |
| `partieLink`, `liesLink` | Partie teilen: `#p=<Variante>.<Seed>.<Züge zur Basis 36 mit ->[.<Stellung>]` |
| `KONTO`, `rufe`, `strecke`, `sichere`/`übernimm` | Online-Konto (`sc_konto` = Name + Anmelde-Schlüssel, nie das Passwort), Aufruf der Schnittstelle, Passwort-Streckung (PBKDF2) auf dem Handy, Fortschritt sichern/vereinen |
| `zeigeAdmin` | Ansicht `admin` (nur `ich.admin`): Meldungen, Sperren/Entsperren über `/api/admin/…`. Test-Endpunkt `/api/test/admin` nur mit `MAIL_TEST` oder Test-Schlüssel |
| `pushAn`, `pushAus`, `zeigePush` | Benachrichtigungen (Web Push): Schalter im Profil (`#oPush`, `sc_push`), Abo an `/api/push`; iPhone nur vom Home-Bildschirm. Server: `sendePush` (RFC 8291 + VAPID, Texte `PUSHTEXT` im Worker, nur wenn der Empfänger nicht in der App ist). `sw.js` zeigt sie an |
| `FS`, `ladeFern`, `zeigeFern`, `öffneFern`, `fernZug`, `fernNachricht` | Fernschach (Modus `fern`, ohne Uhr/Chat): Liste `#oFern` im Profil, Herausfordern „Live/Fernschach“ (1/3/7 Tage pro Zug, nur Freunde), Züge per `/api/fern/zug`; Server `fernApi`, Cron `fernUhr` (stündlich: Frist → Zeitverlust, 12 h vorher Erinnerung). Link `#fern=ID` |
| `TU`, `ladeTurniere`, `zeigeTurniere`, `öffneTurnier`, `zeigeTurnier`, `zeigeTurnierNeu` | Turniere unter Freunden (3–8 Spieler, jeder gegen jeden als Fernschach): Liste `#oTurniere` im Profil, Ansichten `turnierNeu`/`turnier`; Server `turnierApi`, Tabellen `turnier`/`turnier_spieler`, Partien in `fern` mit Spalte `turnier`; `turnierTabelle` (Sieg 1, Remis ½, dann Siege, dann direktes Duell). Link `#turnier=ID`, Erfolg `turnier` |
| `W`, `wocheMelde`, `wocheSende`, `ladeWoche`, `zeigeWoche` | Wochen-Rangliste (Reiter „Woche“ in der Rangliste, Freunde/Alle): Tages-Aufgabe ×3 (einmal am Tag), bestes „Aufgaben auf Zeit“ (≤ 40), Online-/Fern-Siege ×2 (zählt der Server in `werte()`). ISO-Woche in UTC (`isoWoche`). Was offline gelöst wird, wartet in `sc_wocheOffen`. Startseite: „Woche: Platz …“ |
| `öffneSpieler`, `zeigeSpieler`, `maleKurve` | Spielerprofil (Ansicht `spieler`): Tipp auf ein Element mit `data-spieler` (Freunde, Rangliste, Woche, Turnier, Suche). Server `GET /api/spieler/{id}`: Wertung, Verlauf (rückwärts aus `dw`/`ds`), letzte 10 Partien, Bilanz mit mir, Wochenpunkte, Erfolge, `freund`, `spielt` (nur bei Freunden). |
| `starteZuschauen`, `zuschauNachricht`, `zuschauEnde`, `verlasseZuschauen` | Zuschauen (Modus `zuschauen`): Live-Partie eines Freundes über dasselbe `G`/`verbindePartie`, Brett von Weiß, keine Züge, kein Chat, Knöpfe Drehen/Verlassen. Server: Lobby merkt laufende Partien (`/laeuft`, `/ende`, Nachricht `spielt` an Freunde), Partie-DO lässt nur Freunde eines Spielers zu (höchstens 20), Spieler bekommen `{art:'zuschauer', n}`. Pfade der DOs ohne Umlaute (werden sonst %-kodiert)! |
| `vOk`, `vText`, `vPlus`, `vKnöpfe` | Varianten online (Live, Fernschach, Turnier): Auswahl beim Herausfordern und Turnier-Anlegen. Server: `VAR()` prüft den Namen, `SEED()` würfelt nur für Schach 960; Partie-DO und `fern` bauen `new Stellung(variante, seed)`. Spalten `variante`/`seed` in `partie` und `fern`, `variante` in `turnier` (per `ALTER TABLE`). Nur Normal-Schach ist gewertet; Varianten zählen in Bilanz, Partien und Woche. Gegnersuche bleibt Normal. |
| `ladeDuelle`, `zeigeDuelle`, `starteDuell`, `duellZeitEnde`, `zeitListe` | Rätsel-Duell unter Freunden (zeitversetzt): `duell/neu {an}` (nur Freunde, höchstens 10 offene), Seed vom Server; `zeitListe(seed)` baut 60 feste Aufgaben, damit beide dieselben bekommen. `duell/ergebnis {id, wert}` (0–40, je Spieler einmal). Sieger bekommt +1 Sieg in `woche`, Erfolg „Duellant“. Nach 48 h (Cron `duellUhr`): wer nicht gespielt hat, zählt −1; hat keiner gespielt, wird es gelöscht. Push `duell`/`duellFertig`, Link `#duell=ID`. |
| `LIGA`, `ligaN`, `ligaHtml`, `ligaFeier` | Ligen (Bronze 0 … Diamant 3) im Reiter „Woche“ → „Liga“. Server: Tabellen `liga`, `liga_wechsel`, `liga_lauf`; `ligaUhr` im stündlichen Cron wertet die Vorwoche einmal aus (beste 20 % der Aktiven auf, mindestens einer ab 3 Aktiven; schwächste 20 % und alle ohne Punkte ab, nie unter Bronze), Push `ligaAuf`/`ligaAb` mit Link `#woche`. `GET woche` liefert immer `liga` (Stufe, Zonen, Platz, letzter Wechsel); `?art=liga` die Mitspieler. Testweg `test/liga {nur, woche}` nur für genannte Konten. Erfolge „Aufsteiger“, „Diamant“. |
| `zeigeBauen`, `bauNeu`, `bauFen`, `ladeRätsel`, `zeigeRätsel`, `starteRätsel`, `rätselMelde` | Eigene Rätsel an Freunde: Brett-Editor (Figurenleiste, Tippen setzt/entfernt, „Weiß/Schwarz zieht“), Prüfung mit `rätselFehler(fen)` (SIM-Block, auch auf dem Server über `regeln.js`: ein König je Seite, keine Bauern auf Reihe 1/8, Gegner nicht im Schach, ohne Rochade/en passant) und `findeMatt` im Arbeiter (`mattsuche`, Matt in 1–3 mit Lösung). Server: Tabelle `raetsel`, `raetsel/neu` (nur Freunde, max. 20 offene), `raetsel/ergebnis {id, geloest}` (nur Empfänger, einmal), offene verfallen nach 14 Tagen. Gelöst wird im Aufgaben-Modus mit `art: 'freund'` (ein Versuch). Push `raetsel`/`raetselGeloest`/`raetselFalsch`, Link `#raetsel=ID`. Erfolg „Rätselmeister“. |
| `GEGNER`, `zeichneGegner`, `gegnerBild`, `sage`, `gegnerEnde` | Computer-Gegner mit Charakter (offline): 8 erfundene Gegner als Leiter (Bauer Ben St. 1 … Großmeister Karl St. 10), je mit Stil (`stil` an `Rechner.wähle`: unter fast gleich guten Zügen gewinnt der mit dem besten `stilWert`), Porträt (zur Laufzeit aus `figurBild` gemalt) und 6 Sprüchen (`sätze()`, über `tx`). Menü „Nach Stufe / Gegner mit Charakter“. Sprechblase `.sagt` am Streifen des Computers (Start, Schach, Figur verloren, Dame verloren, Ende). Ein Sieg schaltet den nächsten frei: `sc_gegner` (Index), Bilanz je Gegner in `sc_gegnerStat`. Erfolg „Gipfelstürmer“ (alle 8). |
| `ZIELE`, `zieleHeute`, `ziel`, `sterne`, `sterneBuchen`, `zeichneZiele` | Tagesziele: jeden Tag 3 von 9 Zielen (aus dem Datum gewürfelt, `sc_ziele`), jedes bringt Sterne, alle drei +25 extra (Erfolg „Fleißig“). `ziel(id)` wird an den passenden Stellen aufgerufen (Partie-Ende, Aufgaben, Taktik, Quiz, Erklären). Sterne in `sc_sterne` als `{verdient, ausgegeben}`, damit die Sicherung (größere Zahl gewinnt) nichts doppelt zählt. |
| `BRETTER`, `FIGUREN`, `zeigeSammlung`, `besitz`, `getönt`, `setzeFiguren` | Sammlung: 6 Bretter (flache Farben, auch in 3D) und 5 Figuren-Farben (nur 2D: die Figurenbilder werden mit `multiply`/`screen` eingefärbt) für Sterne. Besitz in `sc_sammlung`, Einstellungen zeigen nur eigene Sachen. `E.figuren` wählt die Farbe. |
| `zeigeZeugnis`, `bewerteSeite`, `zugGenau` | Partie-Zeugnis nach „Partie erklären“: Genauigkeit je Zug aus dem Verlust an Gewinnchance (wie große Schachseiten) und dem Bauernwert-Verlust, gemittelt aus Durchschnitt und harmonischem Mittel; Note (Brillant … Weiter üben) mit Sternen, Zahlen (beste/gut/ungenau/Fehler/grob), bester Moment, größter Fehler. Zu zweit: Note für beide Seiten. Verlauf in `sc_zeugnisse`, Erfolg „Brillant“ ab 90 %. |
| `ladeVerein`, `zeigeVerein`, `vereinPerLink`, `teileVerein` | Vereine: bis 30 Spieler, ein Verein je Spieler. Server: Tabellen `verein`, `verein_mitglied`; `verein` (GET), `verein/neu {name}`, `verein/info {code}`, `verein/beitreten {code}`, `verein/verlassen`, `verein/entfernen {id}` (nur Gründer). Wochenpunkte aller Mitglieder werden addiert, Vereins-Rangliste der Woche. Verlässt der Gründer den Verein, übernimmt das älteste Mitglied; der Letzte schließt ihn. Link `#verein=CODE`, Push `vereinNeu` an den Gründer. Erfolge „Vereinsmitglied“, „Vereinsmeister“. |
| `kiste`, `sammleFehler`, `starteFehler`, `zeigeFehlerKiste` | Eigene Fehler üben (offline): „Partie erklären“ legt je Partie bis zu 3 eigene Fehler/grobe Fehler (Normal-Schach, nicht bei Partien zu zweit) in `sc_fehlerKiste` (höchstens 60). Geübt wird im Taktik-Modus mit `taktik.kiste`: richtig ist der beste Zug oder einer, der höchstens 50 Centipawns schlechter ist (Prüfung im Arbeiter, `bewerte`); der Zug aus der Partie wird eigens abgelehnt. Wiederholung nach 1, 3, 7, 21 Tagen; nach 4 Treffern in Folge gelernt (`sc_fehlerGelernt`). Startseite `#kFehler`, Akademie-Kachel, Tagesziel `fehler`, Erfolg 🔁. |
| `linieFällig`, `WDH_ABSTAND` | Eröffnungs-Trainer: Wiederholung je Linie in `sc_eroeffWdh` (nach 1, 4, 10, 30 Tagen), Knopf „Wiederholen: N fällig“, nach einer Linie „Ab hier gegen den Computer weiterspielen“. Tagesziel `eröffnung`, Erfolg 📖 (alle Linien 3 ★). |
| `vereinChatHtml`, `ladeVereinChat`, `vereinFeier` | Vereinskampf und Vereins-Chat. Server: `verein_kampf` – `vereinUhr` im Cron wertet einmal je Woche die Vorwoche aus (Summe der Wochenpunkte, Push `vereinSieg`/`vereinNiederlage`/`vereinRemis`) und paart Vereine ab 2 Mitgliedern nach Stärke (nicht zweimal hintereinander derselbe Gegner). `verein` (GET) liefert `kampf` und `bilanz`. `verein_chat`: `verein/chat` (GET/POST, Sticker 0–11 oder Text mit Filter, 15 je Minute, die letzten 100, Lobby `vchat`), `verein/chatLoeschen` (eigene, Gründer alle). Testweg `test/vereinKampf {nur, woche, alt}`. Erfolg „Kampfgeist“. |
| `AR`, `ladeArena`, `zeigeArena`, `arenaRein` | Blitz-Arena: jeden Abend 19:00–19:30 (Berlin), 3+0. Lobby `arenaRein`/`arenaRaus`, `paareArena` paart sofort nach Punkten (nicht gleich wieder derselbe Gegner, außer nach 15 s Warten). Partie-DO mit `arena`, keine Revanche. Wertung Sieg 2, ab dem dritten Sieg in Folge 4, Remis 1 (Tabelle `arena`). Ende: `arenaAbschluss` (Sperre `arena-TAG` in `liga_lauf`) gibt 50/30/20 ★, die App holt sie mit `arena/abholen`; Push `arenaPlatz`. Testfenster `test/arena {tag, dauer, ab, zu}` (Tabelle `arena_zeit`). Erfolg „Arena-Champion“. |
| `DATENSCHUTZ`, `BETREIBER`, `RECHT` | Kurztext zum Datenschutz (Registrieren, Profil), Links „Impressum · Datenschutz“ (Registrieren, Profil, Einstellungen). Registrieren nur mit Häkchen beim Alter (`alter: true`, sonst Server-Fehler `alter`). Profil → „Meine Daten herunterladen“ = `GET /api/meineDaten` (alle eigenen Daten als JSON, ohne Passwort-Prüfwert/Salz). Offene Meldungen werden nach 90 Tagen gelöscht (Cron). |
| `appTeilen`, `TEILEN_STERNE`, `heuteGeteilt` | Profil → „App teilen“: einmal am Tag 25 ★ (`sc_teilenTag`), nur nach echtem Teilen; App über `@capacitor/share`, Browser `navigator.share`, sonst Zwischenablage |
| `zeichneKonto` | Karte `#kKonto` oben im Reiter „Profil“: angemeldet → Name/Wertung (öffnet „Konto & Datenschutz“); sonst „Konto anlegen“/„Anmelden“/„Als Gast spielen“ (`sc_gast` → kleine Gast-Zeile) |
| `zeigeOnline`, `O` | Online-Seite `#online` (Ansichten anmelden/registrieren/vergessen/code/profil/suche/fordern/passwort/email/löschen). `O.warte` = worauf die Code-Seite wartet (neu/reset/aendern) |
| `L`, `verbindeLobby`, `lobbyNachricht` | Lobby-Verbindung: Einladungen (`#oPost`), Freundschaften, Gegnersuche (`L.sucht`), Herzschlag „ping“ alle 10 s |
| `G`, `starteOnline`, `partieNachricht`, `onlineZug` | Live-Partie (Modus `online`, `sc_online` = laufende Partie): Server prüft Züge und führt die Uhr; Remis, Revanche, `onlineErgebnis`. Modus `ansicht` = alte Online-Partie ansehen |
| `STICKER`, `zeigeChat`, `chatNachricht` | Chat `#chat`: Sticker per Nummer, Text (Fremde: `G.textAn` beide), Stumm/Blockieren/Melden |
| `window.SC` | Für Tests: `info()`, `tippe`, `feldPunkt`, `neuePartie`, … |

Schalter: `?start`, `?auto` (Computer spielt auch für dich), `?tempo=`, `?variante=normal|s960|huegel|drei|mini`,
`?stufe=`, `?spielerStufe=`, `?seed=`, `?farbe=weiss|schwarz`, `?modus=computer|zwei`, `?ansicht=2d|3d`,
`?tag=2026-12-07` (Datum der Aufgabe), `?analyse=` (Stellungen je Zug im Erklär-Modus), `?neu` (Speicher leeren),
`?zeit=3+2|5|10` (Bedenkzeit), `?sprache=en` (Sprache), `?ohneSpeicher` (ohne Offline-Hilfsprogramm), Link `#p=…` (geteilte Partie),
`?server=http://localhost:8787` (anderer Online-Server, z. B. lokal mit `wrangler dev`), Link `#freund=<Code>` (Einladungslink).
Varianten-Namen für `?variante=` zusätzlich: `atom`, `raeuber`, `horde`.

## Arbeitsweise
- Vor jedem Commit: `node tests/regeln.test.js` (mit `SCHNELL=1` kürzer), `node tests/sprachen.test.js`, dann im Ordner `python3 -m http.server 8766 &`
  und `node tests/schach.test.js` (einige Minuten), danach die Bilder in `tests/screenshots/` ansehen.
- Wer an `bewerte`, `STUFEN` oder `Rechner` dreht: Stufen-Zahlen vorher und nachher vergleichen.
- Nach jeder größeren Änderung `UEBERGABE.md` nachführen.
