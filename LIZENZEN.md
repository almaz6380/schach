# Herkunft der Bausteine

| Baustein | Herkunft | Lizenz |
| --- | --- | --- |
| `lib/three.module.min.js` | three.js r170 (aus dem Projekt „Arena“) | MIT, siehe `lib/LICENSE-three.txt` |
| Bilder in `bilder/` und `icons/` (Startseite, Tisch, Brett, Figuren, Logo, Holzknopf, Symbol) | vom User mit Bild-KI erzeugt, Vorlagen in `bilder/vorlagen/`, aufbereitet mit `werkzeug/schneide.py` | eigen |
| 3D-Figuren, Ersatz-Figuren ohne Bilder | im Code gezeichnet | eigen |
| Schachregeln, Computer-Gegner, Erklär-Modus | selbst geschrieben | eigen |
| Tages-Aufgaben | vom eigenen Rechner aus Computer-Partien erzeugt (`werkzeug/baue-aufgaben.mjs`) | eigen |
| Töne | im Code erzeugt (WebAudio) | eigen |

Die Varianten (Schach 960, Königshügel, Drei-Schach, kleines Brett) sind frei bekannte Spielregeln.
