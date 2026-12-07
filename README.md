# Schach

Schach fürs Handy als **eine HTML-Datei**: ohne Anmeldung, ohne Werbung, ohne Server, ohne Schlüssel.

## Was die App von den großen Schach-Seiten abhebt
- **Erklär-Modus in einfachen Worten:** Nach der Partie zeigt die App deinen größten Fehler mit roten und grünen
  Pfeilen und einem Satz wie „Das kostet die Dame – besser war Sf6“. Ohne Zahlen-Kauderwelsch.
- **Varianten mit einem Tipp:** Normal, Schach 960, Königshügel, Drei-Schach und Mini 6×6.
- **2D oder 3D**, jederzeit umschaltbar (Knopf oben rechts).
- **Tages-Aufgabe:** jeden Tag ein Matt in 2 oder 3, für alle gleich, ein Versuch, Serie wird gezählt, Ergebnis teilbar.
- **Clip-Aufnahme:** die eigene Partie als Video im Hochformat (720×1280) für TikTok und Reels.

## Spielen
Spielen: **https://almaz6380.github.io/schach/** (sobald GitHub Pages eingeschaltet ist).


Lokal: im Ordner `python3 -m http.server 8766` starten und `http://localhost:8766/` öffnen.

## Bedienung
- Figur antippen, dann Zielfeld antippen. Im flachen Brett geht auch Ziehen mit dem Finger.
- Rochade: König auf sein Zielfeld tippen (bei Schach 960 auf den Turm, wenn der König nur einen Schritt geht).
- Unten: **Zurück** (nimmt deinen und den Computerzug zurück), **Tipp** (grüner Pfeil), **Drehen**, **Aufgeben**.
- Die laufende Partie wird gespeichert und lässt sich im Menü fortsetzen.

## Varianten
| Variante | Regel |
| --- | --- |
| Normal | klassisches Schach mit allen Regeln (Rochade, en passant, Umwandlung, Patt, dreifache Wiederholung, 50 Züge) |
| Schach 960 | Grundreihe zufällig gemischt; Läufer auf verschiedenen Farben, König zwischen den Türmen |
| Königshügel | gewinnt auch, wer seinen König auf eines der vier goldenen Mittelfelder bringt |
| Drei-Schach | gewinnt auch, wer dem Gegner dreimal Schach gibt |
| Mini 6×6 | kleines Brett ohne Läufer, Bauern gehen nur einen Schritt, keine Rochade |

## Computer
Eigener Schach-Rechner (kein fremdes Programm), zehn Stufen. Er rechnet im Hintergrund, damit nichts ruckelt.
