# Herkunft der Bausteine

| Baustein | Herkunft | Lizenz |
| --- | --- | --- |
| `lib/three.module.min.js` | three.js r170 (aus dem Projekt „Arena“) | MIT, siehe `lib/LICENSE-three.txt` |
| Bilder in `bilder/` und `icons/` (Startseite, Tisch, Brett, Figuren, Logo, Holzknopf, Symbol) | vom User mit Bild-KI erzeugt, Vorlagen in `bilder/vorlagen/`, aufbereitet mit `werkzeug/schneide.py` | eigen |
| Kopfbilder `bilder/kopf-*.webp` | aus der eigenen 3D-Ansicht der App gerendert (`werkzeug/bilder-3d.mjs`) | eigen |
| `modelle/figuren.bin` (Formen der 3D-Figuren) | „Chess Set“ von Riley Queen, https://polyhaven.com/a/chess_set – nur die Formen, eigene Farben | CC0 (gemeinfrei) |
| Goldringe, Ersatz-Figuren solange die Formen laden | im Code gezeichnet | eigen |
| Schachregeln, Computer-Gegner, Erklär-Modus | selbst geschrieben | eigen |
| Tages-Aufgaben | vom eigenen Rechner aus Computer-Partien erzeugt (`werkzeug/baue-aufgaben.mjs`) | eigen |
| Schrift in `schrift/` | Nunito von Vernon Adams u. a., über Fontsource (npm `@fontsource/nunito`) | SIL Open Font License 1.1, siehe `schrift/OFL.txt` |
| Quiz, Weisheiten, Eröffnungslinien, Endspiele | selbst geschrieben (Weisheiten ohne Zitate von Personen; alte Volksweisheiten wie „Springer am Rand …“) | eigen |
| Taktik-Aufgaben | vom eigenen Rechner aus Computer-Partien erzeugt (`werkzeug/baue-taktik.mjs`) | eigen |
| Online-Server (`server/`) | selbst geschrieben; läuft bei Cloudflare (Workers, D1, Durable Objects) im kostenlosen Tarif | eigen |
| Benachrichtigungen | Web Push über den Push-Dienst des Handys (Apple, Google oder Mozilla), Inhalt verschlüsselt (RFC 8291), eigener Code | Dienst des Handys |
| Mails (Code, Passwort vergessen) | verschickt über Resend (Plus Five Five, Inc., USA; EU-Standardvertragsklauseln), Konto des Users | Dienst |
| Töne | im Code erzeugt (WebAudio) | eigen |

Die Varianten (Schach 960, Königshügel, Drei-Schach, kleines Brett) sind frei bekannte Spielregeln.
Atomschach, Räuberschach und Horde ebenso. Eröffnungsnamen sind allgemein gebräuchliche Bezeichnungen, die Liste ist selbst geschrieben.
Lektionen, Übersetzungen (`sprachen/`), Marmor- und Ebenholz-Brett: selbst geschrieben bzw. im Code erzeugt (eigen).
