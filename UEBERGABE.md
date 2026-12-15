# Übergabe – Stand 07.12.2026

Für eine neue Claude-Sitzung ohne Vorwissen. Danach `CLAUDE.md` lesen (Regeln, Aufbau des Codes).

## 1. Mit wem du arbeitest
Der User ist kein Programmierer, schreibt kurz auf Deutsch, arbeitet nur am Handy. Ergebnisse als Bilder zeigen.
Ehrlich sagen, was nur im simulierten Browser geprüft ist. **Auf einem echten Handy lief die App noch nie.**

## 2. Was der User wollte (07.12.)
Frage war: „Eine Schach-App – was tun, um uns herauszuheben?“ Zur Wahl standen ein Mini-Schach-Abenteuer,
Echtzeit-Schach, Schach zum Tippen und ein tägliches Rätsel. Er wählte:
- **normales Schach mit Optionen zu anderen Schachvarianten**
- **zwischen 2D und 3D wählbar**
- dazu **Tages-Aufgabe**, **Clip-Aufnahme**, **Erklär-Modus** (nicht gewählt: eigene Anigosha-Figuren)

## 3. Was fertig ist
- Alle Regeln, geprüft mit Zählproben gegen bekannte Zahlen (auch Schach 960).
- Varianten: Normal, Schach 960, Königshügel, Drei-Schach, Mini 6×6.
- Computer in zehn Stufen (eigener Rechner im Hintergrund), zu zweit an einem Handy, Zurücknehmen, Tipp,
  Brett drehen, Spielstand wird gespeichert.
- 2D-Brett (gezeichnete Figuren) und 3D-Brett (three.js, Figuren als Drehkörper), Knopf oben rechts.
- Erklär-Modus: Noten je Zug (ungenau / Fehler / grober Fehler), Sätze, rote und grüne Pfeile, Sprung zum nächsten Fehler.
- Tages-Aufgabe: 156 Aufgaben Matt in 2 oder 3 mit genau einem Lösungszug, ein Versuch pro Tag, Serie, Teilen als Text.
  Nach 156 Tagen wiederholen sie sich – dann mit dem Werkzeug neue erzeugen.
- Clip: Partie im Hochformat als Video (mp4 oder webm, je nach Gerät), speichern oder teilen.

## 4. Gemessen (Bot gegen Bot, je 20 Partien)
Stufe 3 gegen 1: 100 %, Stufe 5 gegen 3: 95 %, Stufe 7 gegen 5: 80 %, Stufe 8 gegen 6: 100 % der Punkte.
Stufe 10 rechnet etwa eine halbe Sekunde je Zug (auf dem Testrechner; auf dem Handy langsamer).
**Wie stark die Stufen für Menschen sind, ist ungeprüft.**

## 5. Neues Aussehen (07.12.)
Der User fand das erste Design „eine Katastrophe“ und wählte **Edles Holz & Gold**. Er hat 8 Bilder erzeugt
(Prompts siehe Verlauf; Vorlagen in `bilder/vorlagen/`). Eingebaut: Startseite mit Kaminzimmer-Bild und Logo,
Aussehen seit 09.12. abends: „Mitternacht & Glas“ – dunkelblau, Glas-Karten, Akzent Bernstein, Kopfbilder aus der eigenen 3D-Ansicht (`werkzeug/bilder-3d.mjs`), Brett „Modern“ in Klassik-Farben als Vorgabe (Holz, Marmor, Ebenholz wählbar), Elfenbein- und Ebenholz-Figuren.
3D-Figuren: Der User hat Tripo gekündigt. Stattdessen Formen aus dem freien Set „Chess Set“ (Poly Haven, CC0), in Elfenbein/Ebenholz mit Goldringen (364 KB).

## 6. Großer Ausbau (07.12., sechs Etappen)
Der User hat aus allen Vorschlägen **alles** gewählt. Gebaut und jeweils im simulierten Handy geprüft:
1. **Spielen:** Schachuhr (3+2, 5, 10 Min), Statistik, Eröffnungsnamen (119), Atomschach, Räuberschach, Horde
   (Zählproben stimmen mit den bekannten Zahlen überein).
2. **Lernen:** Schachschule (14 Lektionen), Aufgaben-Archiv, Aufgaben auf Zeit, Gefahren-Hilfe.
3. **Aussehen:** 3D drehen/zoomen, gleitende und fallende Figuren, Explosion, kippender König; Bretter Marmor und Ebenholz;
   Vibration (geht im iPhone-Browser nicht), neue Klänge; 21 Erfolge.
4. **Praktisch:** läuft ohne Internet (`sw.js`), Partie als Link teilen.
5. **Sprachen:** 14 Sprachen inkl. Arabisch von rechts nach links, Figurenbuchstaben je Sprache.
   **Maschinell übersetzt, nicht gegengelesen.** Eröffnungsnamen gibt es nur deutsch und englisch (andere Sprachen zeigen englisch).
6. Anleitungen nachgeführt.

Danach: **neue Startseite** nach einem Bildschirmfoto seiner gewohnten Schach-App („mehr in diese Richtung“):
Karten, Kacheln mit Zahlen, letzte Partien, großer Knopf „Neue Partie“, Leiste unten – im eigenen Stil, ohne fremde Bilder/Namen.

## 7. Lernakademie (07./08.12.)
Wunsch: „Schach Lernakademie mit empfohlenen Zügen, zurücknehmen, puzzles, quizzes, Weisheiten, Eröffnungstrainings etc.“ – alle vier Vorschläge gewählt.
Die Leiste „Lernen“ öffnet jetzt eine ganze Seite mit Rang (Bauer → König) und Kacheln: Trainingspartie (Trainer mit drei Empfehlungen,
Warnung bei Fehlern, Zurücknehmen), Eröffnungen (12 Eröffnungen, 24 Linien, Sterne), Taktik (114 erzeugte Aufgaben), Endspiele (6),
Schachschule, Quiz (40 Fragen + Stellungsfragen), Archiv, Auf Zeit, Weisheiten (48, eine täglich auf der Startseite). Alles in 13 Sprachen (maschinell).

## 8. Online spielen (08.12., vier Etappen)
Wunsch: gegen Freunde (Einladung in der App) und Fremde spielen, richtiges Konto, Chat mit Text und Stickern, Bilanz, Rangliste.
Eigener Gratis-Server bei Cloudflare (`server/`, Plan in CLAUDE.md-Tabelle). **Etappe 1 fertig:** Reiter „Online“, Registrieren (Name + Passwort,
keine E-Mail), Wiederherstellungs-Code, Anmelden auf jedem Handy mit Sicherung des Fortschritts, Passwort ändern, Abmelden, Konto löschen.
**Etappe 2 fertig:** Freunde (Namenssuche, Einladungslink `#freund=CODE`, Anfragen annehmen), „gerade da“-Punkt,
Herausfordern (Bedenkzeit, Farbe), Einladung als Fenster oben, Live-Partie als Modus `online` (Server prüft Züge, führt die Uhr;
Remis anbieten/annehmen, Aufgeben mit zweimal Tippen, Revanche mit getauschten Farben, Wiederverbinden auch nach App-Neustart über `sc_online`).
Herzschlag: Handy schickt alle 10 s „ping“; 30 s still = weg, nach 60 s weg verliert man.
**Etappe 3 fertig:** „Gegner suchen“ (3+2/5/10, Wertungsfenster wächst), „Als Freund hinzufügen“ nach Partien gegen Fremde,
Rangliste (Freunde/Alle + eigener Platz), Bilanz je Freund, letzte Online-Partien ansehen und erklären (Modus `ansicht`, zählt nirgends).
**Etappe 4 fertig:** Chat in der Partie (Knopf „Chat“ mit Zähler): 12 Sticker (nur die Nummer geht über den Server, jedes Handy zeigt seine Sprache),
freier Text bis 200 Zeichen – unter Freunden sofort, bei Fremden erst wenn beide „Text erlauben“ –, Schimpfwort-Filter auf dem Server,
Stummschalten (nur am eigenen Handy), Blockieren (`/api/sperren`: keine Anfragen, Einladungen, gemeinsame Gegnersuche), Melden (Tabelle `meldung`
mit Chatverlauf; ansehen z. B. mit `npx wrangler d1 execute schach-eu --remote --command "SELECT * FROM meldung"` im Ordner `server/`).
Chat wird nicht gespeichert. **Damit ist „Online spielen“ komplett.**
**E-Mail (08.12., Wunsch des Users wie in seinen anderen Apps):** Registrieren mit Name, E-Mail, Passwort → 6-stelliger Code per Mail → Konto.
Anmelden mit Name oder E-Mail. „Passwort vergessen?“ → Code per Mail → neues Passwort (alte Anmeldungen enden). E-Mail im Profil änderbar (Passwort + Code).
Der Wiederherstellungs-Code ist weggefallen. Konto anlegen/anmelden geht direkt von der Startseite (Karte „Dein Konto“ ganz oben; „Als Gast spielen“ macht sie klein). Codes: 15 Min gültig, 5 Versuche, höchstens 3 Mails je Adresse und Stunde (Tabelle `mailcode`).
Mails schickt der Server über **Resend**, Absender `Schach <chess@wellapps.app>` (`[vars] ABSENDER` in `server/wrangler.toml`).
Der Schlüssel ist das Secret `RESEND_API_KEY`: im Cloudflare-Dashboard → Workers & Pages → schach → Settings → Variables and Secrets (nie ins Repo).
Die Domain `wellapps.app` muss in Resend bestätigt sein. Ohne Schlüssel antwortet der Server „mail“ (503), die App sagt „Mail konnte nicht verschickt werden“.
**Admin (08.12.):** Spalten `nutzer.admin`/`gesperrt`. Admins sehen im Profil „Meldungen (Admin)“: Meldungen mit Chatverlauf, „Spieler sperren“ (Anmeldung weg, nicht mehr in Rangliste/Suche), „Erledigt“, Liste „Gesperrte Spieler“ mit „Entsperren“. Neue Meldung → Mail an alle Admins. Admin wird man per `npx wrangler d1 execute schach-eu --remote --command "UPDATE nutzer SET admin = 1 WHERE klein = 'name'"` in `server/`.
Aufräumen nach Tests: alle Konten mit `@example.com` löschen mit `werkzeug/testdaten-loeschen.sql` (Aufruf steht in der Datei).
**Fernschach (08.12.):** Tabelle `fern` (status offen → läuft → ende). Nur unter Freunden, 1/3/7 Tage pro Zug, höchstens 30 offene/laufende je Konto; Anfragen verfallen nach 7 Tagen. Der Server prüft jeden Zug mit `regeln.js`, Ende wie live (`st.ergebnis()`), Wertung über dieselbe Funktion `werte()` wie Live-Partien; beendete Partien stehen mit `zeit = 'fern'` in `partie`. Stündlicher Cron (`[triggers]` in `wrangler.toml`, `scheduled()` → `fernUhr`): Frist vorbei → wer dran war, verliert (nur König übrig beim Gegner: Remis); 12 Stunden vorher Erinnerung per Push. Test: `/api/test/frist` (nur `MAIL_TEST`/Test-Schlüssel).
**Benachrichtigungen (08.12.):** Web Push ohne fremden Dienst außer dem Push-Dienst des Handys. Schlüsselpaar (VAPID): öffentlicher Teil in `server/wrangler.toml` (`VAPID_OEFFENTLICH`) und in `index.html` (`VAPID`), privater Teil nur als Cloudflare-Secret `VAPID_PRIVAT` (lokal in `server/.dev.vars`, nicht im Repo). Tabelle `push` (ein Eintrag je Handy, höchstens 5 je Konto). Anlässe bisher: Einladung zur Live-Partie, Freundschaftsanfrage – nur wenn der Empfänger nicht in der App ist. Abos, die der Push-Dienst mit 404/410 ablehnt, werden gelöscht. iPhone: erst ab iOS 16.4 und nur, wenn die App vom Home-Bildschirm geöffnet wird. Lokal testen mit `--var PUSH_TEST:1`.
Tests: lokal `--var MAIL_TEST:1`; gegen den echten Server ein Secret `TEST_SCHLUESSEL` setzen und als Umgebungsvariable mitgeben, danach wieder löschen.
Datenbank-Nummer steht in `server/wrangler.toml`. Testkonten nach Prüfungen gegen den echten Server löscht der Test selbst.

**Turniere und Wochen-Rangliste (10.12.):** Tabellen `turnier` (status offen → läuft → ende, `sieger`) und `turnier_spieler` (eingeladen/ja). Anlegen nur mit 2–7 Freunden, höchstens 5 offene/laufende je Ersteller; Start durch den Ersteller ab 3 Zusagen, wer nicht zugesagt hat, fliegt raus. Start legt alle Paarungen als `fern` (status läuft, Spalte `turnier`) an, Farben ausgeglichen. In Turnierpartien zählt auch ohne Zug: Frist vorbei oder Aufgeben = verloren (sonst bliebe die Tabelle hängen); gewertet (Elo) wird wie immer erst ab 2 Zügen. Sind alle Partien fertig, setzt `turnierPrüfe` den Sieger. Push: `turnierEinl`, `turnier` (Link `#turnier=ID`).
Tabelle `woche (woche, nutzer, tage, zeit, siege)`: `tage` = Bits Mo…So der gelösten Tages-Aufgaben, `zeit` = bestes Zeit-Ergebnis der Woche (Server nimmt höchstens 40 an), `siege` zählt `werte()`. Punkte = 3 × Tage + Zeit + 2 × Siege. Woche nach ISO in UTC. Schummeln ist nicht ganz ausgeschlossen (Tages-Aufgabe und Zeit meldet das Handy).

**Spielerprofil und Zuschauen (10.12. abends):** `GET /api/spieler/{id}` (gesperrte → 404). Die Lobby speichert laufende Live-Partien unter `läuft` (Storage, älter als 4 h wird vergessen); `starte()`, Revanche und `Partie.beende()` halten das aktuell, Freunde bekommen `{art:'spielt'}`. Zuschauer verbinden sich mit `/ws/partie/{id}` wie Spieler (Tag `zuschauer`, Farbe −1); 403 für Nicht-Freunde, 429 ab 20. Chat, Sticker und `textAn` gehen nur an die Spieler (`spieler()`).

**Varianten online (10.12. abends):** Einladung (`vname`), `fern/neu` und `turnier/neu` nehmen eine Variante; der Server würfelt den Seed (nur 960, beim Turnier einer für alle Partien) und prüft jeden Zug mit `new Stellung(variante, seed)`. `werte()` rechnet für Varianten keine Elo (dw = ds = 0, `gewertet: false`), zählt aber Partie, Bilanz und Wochen-Sieg. Der Wertungsverlauf im Profil lässt Varianten weg.

**Rätsel-Duell (10.12. spätabends):** Tabelle `duell` (von, an, seed, von_wert, an_wert, status `offen`/`ende`, sieger, -1 = Gleichstand). `duellApi` in `server/worker.js`: GET Liste, `neu` (nur Freunde, max. 10 offen), `ergebnis` (0–40, einmal). `duellUhr` im stündlichen Cron beendet Duelle nach 48 h. In der App spielt `starteZeit({seed})` die feste Liste `zeitListe(seed)`; `duellZeitEnde` meldet das Ergebnis. Abschnitt „Rätsel-Duelle“ auf der Online-Seite, Knopf im Spielerprofil, dritter Reiter beim Herausfordern.

**Ligen (11.12.):** Tabellen `liga` (Stufe je Nutzer, ohne Zeile = Bronze), `liga_wechsel` (Auf-/Abstieg je Woche), `liga_lauf` (ausgewertete Wochen; Testläufe mit „:“ im Namen). `ligaUhr` läuft im Cron, wertet die Vorwoche genau einmal aus und schreibt erst, nachdem alle Ligen berechnet sind. Die App zeigt die Liga im Reiter „Woche“, auf der Konto-Karte und im Profil und feiert einen Wechsel einmal (`sc_ligaGesehen`).

**Eigene Rätsel (11.12.):** `rätselFehler` steht im SIM-Block und wird über `werkzeug/server-hochladen.mjs` mit nach `server/regeln.js` exportiert, damit App und Server dieselbe Stellungsprüfung haben. Die Lösung (`l`) berechnet die App des Bauers mit `findeMatt` und schickt sie mit; der Server prüft nur Form und Länge. Der Empfänger löst im normalen Aufgaben-Modus (`art: 'freund'`), `merkeAufgabe` meldet das Ergebnis. Bricht er ab, bleibt das Rätsel offen.

**Computer-Gegner mit Charakter (11.12.):** Nur App, kein Server. `GEGNER` in `index.html`; der Stil geht als `stil` an den Rechen-Arbeiter (`Rechner.wähle`, `stilWert` im SIM-Block). Die Stärke bleibt die der Stufe, der Stil wählt nur unter fast gleich guten Zügen. Die Porträts sind keine Bilddateien, sondern werden aus den Figurenbildern gemalt. Freischaltung in `sc_gegner`, Bilanz in `sc_gegnerStat`; Partie speichert `gegner`.

**Datenschutz (10.12.):** `impressum.html`/`datenschutz.html` (Betreiberangaben aus „Vikings“ übernommen), Alters-Häkchen beim Registrieren (Server verlangt `alter: true`), `GET /api/meineDaten`, Meldungen höchstens 90 Tage. Offen beim Betreiber: Cloudflare- und Resend-DPA ablegen – siehe `DATENSCHUTZ.md`. Seit 10.12. liegt alles in der EU: Datenbank `schach-eu` (D1, `--jurisdiction eu`, die alte `schach` in Nordamerika ist gelöscht), Lobby und Partien als Durable Objects mit `jurisdiction('eu')` (Helfer `EU`/`PAR` in `server/worker.js`; lokal mit `MAIL_TEST` ohne Jurisdiktion, weil `wrangler dev` sie nicht nachbildet).

**Fehler üben, Eröffnungs-Wiederholung, Vereinskampf, Arena:** Fehler-Kiste und Wiederholungen laufen nur in der App (`sc_fehlerKiste`, `sc_fehlerGelernt`, `sc_eroeffWdh`, gesichert mit dem Konto). Server: Tabellen `verein_kampf`, `verein_chat`, `arena`, `arena_zeit` (alle auch in `werkzeug/testdaten-loeschen.sql` und bei der Kontolöschung). Vereinskampf und Arena-Abschluss laufen im stündlichen Cron; die Arena-Paarung macht der Lobby-DO (Alarm alle 3 s). Testwege `test/vereinKampf` und `test/arena` gehen nur mit `MAIL_TEST` oder `TEST_SCHLUESSEL`.

**Tagesziele, Sammlung, Zeugnis, Vereine (11.12.):** Tagesziele und Sammlung laufen nur in der App (`ZIELE`, `BRETTER`, `FIGUREN`); Sterne und Sammlung werden mit dem Konto gesichert. Die Figuren-Farben gibt es nur in 2D, die 3D-Figuren bleiben, wie sie sind. Das Zeugnis rechnet aus der vorhandenen Analyse (`analysiere` im SIM-Block), es braucht keinen neuen Rechner-Code. Vereine: `vereinApi` in `server/worker.js`, Tabellen `verein`/`verein_mitglied` (auch in `werkzeug/testdaten-loeschen.sql`); die Vereinspunkte sind die Summe der Wochenpunkte (`PUNKTE`) der heutigen Mitglieder.

**Update 15.12.2026 (Josefs Wahl):** (1) Tages-Aufgaben von 156 auf 365 aufgefüllt (`werkzeug/baue-aufgaben.mjs`, Seeds 10001/20001/30001/40001; neue hinten angehängt, damit gelöste Nummern im Archiv bleiben). Das Rätsel-Duell nimmt weiter nur die ersten 156 (`DUELL_AUFGABEN`), sonst bekämen alte und neue App-Versionen verschiedene Listen. Die Tages-Aufgabe des Tages wechselt mit dem Update einmal (Formel hängt an der Anzahl). (2) Profil → „App teilen“: einmal am Tag (Ortsdatum, `sc_teilenTag`) 25 ★, nur nach echtem Teilen (Abbruch gibt nichts). In der App über `@capacitor/share` (neu in `package.json`), im Browser `navigator.share`, sonst Zwischenablage. Link `get.html`: iPhone → App Store, Android → Google Play, sonst Web; Schalter `IOS_LIVE`/`ANDROID_LIVE` oben in der Datei (Android steht auf false, bis die App bei Play live ist – dann umstellen). (3) Profil → „Mehr von WellApps“ (`WELLAPPS`, `wellAppsHtml`, Symbole `bilder/wellapps/`, Liste gleich wie in allen Apps, Quelle `Tagebuch/docs/wellapps-liste.json`; Daily Journal nur auf Android).

## 9. Offen / nächste Schritte
0. **Wartet auf Josef (Stand 15.12. abends):**
   - wellapps.app: Spiel 19, neue Version 25 im `/admin` freigeben (365 Rätsel, App teilen, Mehr von WellApps).
   - Store 1.0.1 ist raus: Apple 1.0 war schon im Store (seit 11.12.); 1.0.1 / Build 4 eingereicht (WAITING_FOR_REVIEW).
     Google: versionCode 4 (1.0.1) per Play-API auf `completed` gesetzt (an alle, Google prüft selbst). Die App ist bei
     Google noch nicht sichtbar (Prüfung läuft). Sobald play.google.com/store/apps/details?id=at.gallab.schach antwortet,
     in `get.html` `ANDROID_LIVE = true` setzen.
     **Josef will, dass Claude selbst veröffentlicht** – nie mehr „Entwurf, bitte in der Play Console abschicken“.
     Seit vc3 `completed` ist, braucht `Schach Android` kein `entwurf` mehr (upload an, track production).
   - Neuer Modus `apple-version <nummer>` in Loonpop `schach-store.yml` liegt nur auf dem Loonpop-Zweig
     `claude/zealous-planck-ix3dj2` (dort gestartet mit `ref` = Zweig); bei Gelegenheit nach Loonpop-main übernehmen.
   - Apple lehnt ★ in „Was ist neu“ ab – in `store/texte/*.json` (`neu`) keine Sonderzeichen wie ★.
1. **Rückmeldung vom echten Handy:** Läuft 3D flüssig? Sind die Stufen passend? Funktioniert die Clip-Aufnahme
   (auf iPhones ist `MediaRecorder` mit mp4 erst ab neueren Versionen da)? Klappt der Flugmodus?
2. Übersetzungen von Muttersprachlern gegenlesen lassen (vor allem ar, hi, zh, ja).
3. **Online mit echten Freunden ausprobieren:** Mobilfunk, App im Hintergrund (nach 60 s weg = verloren), Einladungslink über WhatsApp.
   Gemeldete Chats ab und zu ansehen (siehe Abschnitt 8). Gratis-Kontingent von Cloudflare reicht für kleine Runden; bei vielen Spielern prüfen.
4. Später möglich: eigene Figurensätze, schönere Bilder für Marmor/Ebenholz. Turniere im K.-o.-System oder für Fremde.
