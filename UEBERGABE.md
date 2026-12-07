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
Holzknöpfe, Holztisch, Ahorn-Walnuss-Brett (2D und als 3D-Textur), Elfenbein- und Ebenholz-Figuren im 2D-Brett.
Die 3D-Figuren sind noch einfache Drehkörper aus dem Code (nur umgefärbt).

## 6. Offen / nächste Schritte
1. **Rückmeldung vom echten Handy:** Läuft 3D flüssig? Sind die Stufen passend? Funktioniert die Clip-Aufnahme
   (auf iPhones ist `MediaRecorder` mit mp4 erst ab neueren Versionen da)?
2. **3D-Figuren** als echte Modelle (z. B. Tripo) im Stil der Elfenbein/Ebenholz-Bilder.
3. Später möglich: eigene Figurensätze (z. B. Anigosha-Figuren), online gegen Freunde, weitere Varianten
   (Räuberschach, Atomschach brauchen eigene Zugregeln), Offline-Betrieb.
