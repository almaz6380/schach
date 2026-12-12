# Schach

Schach fürs Handy als **eine HTML-Datei**: ohne Anmeldung, ohne Werbung, ohne Server, ohne Schlüssel.
Läuft nach dem ersten Öffnen auch **ohne Internet** und spricht **14 Sprachen**.

## Aufbau
Leiste unten mit 5 Reitern: **Spielen** (gegen den Computer, online, zu zweit) · **Lernen** (Akademie) · **Rätsel** (Tages-Aufgabe, auf Zeit, Archiv, Duelle) · **Online** (Freunde, Turniere, Vereine, Arena) · **Profil** (Statistik, Erfolge, Sammlung, Einstellungen, Konto).
Findet die Gegnersuche länger als 30 Sekunden niemanden, kann man solange gegen den Computer spielen – kommt ein Gegner, wird die Computer-Partie gespeichert und die Online-Partie beginnt.

## Was die App von den großen Schach-Seiten abhebt
- **Erklär-Modus in einfachen Worten:** Nach der Partie zeigt die App deinen größten Fehler mit roten und grünen
  Pfeilen und einem Satz wie „Das kostet die Dame – besser war Sf6“. Ohne Zahlen-Kauderwelsch.
- **Acht Varianten mit einem Tipp:** Normal, Schach 960, Königshügel, Drei-Schach, Mini 6×6, Atomschach, Räuberschach, Horde.
- **2D (Vorgabe) oder 3D**, umschaltbar in den Einstellungen unter „Ansicht“. In 3D: mit einem Finger drehen, mit zwei Fingern zoomen;
  Figuren gleiten, geschlagene fallen, beim Matt kippt der König.
- **Lernakademie** (Leiste „Lernen“) mit Rang von Bauer bis König:
  - **Trainingspartie:** der Trainer zeigt die drei besten Züge als Pfeile, warnt bei Fehlern („Das kostet die Dame“) und lässt beliebig zurücknehmen.
  - **Eröffnungstraining:** 12 Eröffnungen, 24 Linien, mit Sternen und Wiederholung.
  - **Taktik:** 114 Aufgaben (Gabel, ungedeckte Figur …). **Endspiele:** 6 Grundendspiele gegen die stärkste Stufe.
  - **Quiz:** 40 Wissensfragen und Stellungsfragen. **Weisheiten:** 48 Merksätze, eine davon täglich in der Akademie.
- **Außerdem:** Schachschule (14 Lektionen zum Mitmachen), Aufgaben-Archiv (156 Matt-Aufgaben), Aufgaben auf Zeit (3 Minuten),
  Tages-Aufgabe mit Serie. Auf Wunsch zeigt die Gefahren-Hilfe bedrohte Figuren rot.
- **Schachuhr** (3+2, 5, 10 Minuten), **Statistik** je Stufe und Variante, **Eröffnungsnamen** während der Partie, **22 Erfolge**.
- **Aussehen:** dunkles Mitternachtsblau mit Glas-Karten, Knöpfe in Bernstein, große 3D-Figuren-Bilder oben. Brett in klassischem Creme und Braun. **Vier Bretter:** Modern (flach, Vorgabe), Holz & Gold, Marmor, Ebenholz. Vibration (nicht auf dem iPhone) und Klänge.
- **Teilen:** Partie als Link (der Empfänger spielt weiter oder sieht zu), Clip als Video im Hochformat (720×1280).

## Wo es die App gibt
- Im Browser: https://almaz6380.github.io/schach/ (auch zum Home-Bildschirm hinzufügen)
- Auf wellapps.app als Spiel „Schach Akademie“
- Als App „Chess University“ (deutsch „Schach Universität“) für Android und iPhone (in Vorbereitung)

## Spielen
**https://almaz6380.github.io/schach/**

Lokal: im Ordner `python3 -m http.server 8766` starten und `http://localhost:8766/` öffnen.

## Online
**Tagesziele und Sammlung:** Jeden Tag gibt es auf der Startseite drei kleine Ziele (z. B. „Löse die Tages-Aufgabe“, „Spiele 2 Partien“). Dafür gibt es Sterne ★, mit denen man in der **Sammlung** neue Bretter und Figuren-Farben freischaltet.

**Datenschutz:** Impressum und Datenschutzerklärung sind in der App verlinkt (Einstellungen, Registrieren, Profil). Im Profil gibt es „Meine Daten herunterladen“ und „Konto löschen“. Übersicht und Checkliste für den Betreiber: `DATENSCHUTZ.md`.

**Eigene Fehler üben:** Fehler aus den eigenen Partien landen nach „Partie erklären“ in einer Übungskiste und kommen nach 1, 3, 7 und 21 Tagen wieder – bis man sie viermal richtig gelöst hat. Auch die Eröffnungslinien kommen zur Wiederholung, und nach einer Linie kann man ab dort gegen den Computer weiterspielen.

**Partie-Zeugnis:** „Partie erklären“ zeigt zuerst ein Zeugnis: Genauigkeit in Prozent, eine Note mit Sternen, wie viele beste Züge, Fehler und grobe Fehler es gab, dazu den besten Moment und den größten Fehler.

**Computer-Gegner mit Charakter:** Unter „Neue Partie“ → „Gegner mit Charakter“ warten 8 erfundene Gegner – von Bauer Ben (spielt am liebsten Bauern) bis Großmeister Karl. Jeder hat seinen eigenen Stil und redet in kleinen Sprechblasen. Wer einen besiegt, schaltet den nächsten frei.

Reiter „Online“: Konto mit Name, E-Mail und Passwort. Die E-Mail wird mit einem 6-stelligen Code bestätigt; „Passwort vergessen?“ schickt einen Code per Mail (über Resend). Mit Freunden geht auch **Fernschach**: ein Zug pro Tag (1, 3 oder 7 Tage pro Zug), das Handy sagt Bescheid, wenn man dran ist. Im Profil lassen sich Benachrichtigungen einschalten (Herausforderung, Freundschaftsanfrage, Fernschach) – auch wenn die App zu ist. **Turniere unter Freunden:** 3 bis 8 Spieler, jeder gegen jeden als Fernschach, mit Tabelle und Sieger. Die **Wochen-Rangliste** zählt Tages-Aufgaben, „Aufgaben auf Zeit“ und Online-Siege und beginnt jeden Montag neu. Dazu gibt es **Ligen** (Bronze, Silber, Gold, Diamant): Am Montag steigen die Besten auf, wer keine Punkte hat, steigt ab. Tipp auf einen Namen öffnet das Spielerprofil (Wertungskurve, Bilanz, Erfolge, letzte Partien). Spielt ein Freund gerade live, kann man **zuschauen**. Gegen Freunde (live, als Fernschach oder im Turnier) gehen auch alle **Varianten** – sie sind ungewertet, Siege zählen aber für die Woche. Beim **Rätsel-Duell** löst jeder, wann er will, 3 Minuten lang dieselben Matt-Aufgaben – wer mehr schafft, gewinnt (48 Stunden Zeit). **Eigene Rätsel:** Stellung auf einem leeren Brett aufbauen – die App prüft, ob es wirklich ein Matt in 1 bis 3 Zügen ist – und an einen Freund schicken; er hat einen Versuch. **Vereine:** Mit Freunden einen Verein gründen (bis 30 Spieler) – die Wochenpunkte aller Mitglieder zählen zusammen, mit eigener Vereins-Rangliste. Beitreten geht über einen Einladungslink. Jede Woche spielt jeder Verein gegen einen ähnlich starken Verein (**Vereinskampf**), und im **Vereins-Chat** gehen Sticker und kurze Nachrichten. **Blitz-Arena:** jeden Abend 19:00–19:30 – 3 Minuten je Partie, nach jeder Partie kommt sofort der nächste Gegner; die besten drei bekommen Sterne.
Ohne Konto spielt man als Gast (alles außer Online). Fortschritt auf jedem Handy.
Freunde per Name oder Einladungslink, herausfordern und live spielen (Uhr, Remis, Aufgeben, Revanche).
„Gegner suchen“ findet Fremde mit ähnlicher Wertung (Elo, Start 1200). Rangliste, Bilanz gegen jeden Freund, letzte Partien mit Erklär-Modus.
Chat in der Partie mit Stickern (in jeder Sprache) und Text – bei Fremden erst, wenn beide ihn erlauben; Stummschalten, Blockieren, Melden.
Der Server ist selbst geschrieben (`server/`) und läuft kostenlos bei Cloudflare.

## Bedienung
- Figur antippen, dann Zielfeld antippen. Im flachen Brett geht auch Ziehen mit dem Finger.
- Rochade: König auf sein Zielfeld tippen (bei Schach 960 auf den Turm, wenn der König nur einen Schritt geht).
- Unten: **Zurück** (nimmt deinen und den Computerzug zurück), **Tipp** (grüner Pfeil), **Drehen**, **Teilen**, **Aufgeben**.
- Die laufende Partie wird gespeichert und lässt sich im Menü fortsetzen.

## Sprachen
Deutsch, Englisch, Spanisch, Französisch, Italienisch, Portugiesisch, Türkisch, Polnisch, Russisch, Ukrainisch,
Chinesisch, Japanisch, Arabisch (von rechts nach links), Hindi. Die App nimmt die Sprache des Handys; umstellen unter
Einstellungen → Sprache. Die Figurenbuchstaben der Züge folgen der Sprache (z. B. Nf3 auf Englisch).
**Die Übersetzungen sind maschinell und noch nicht von Muttersprachlern gegengelesen.**

## Varianten
| Variante | Regel |
| --- | --- |
| Normal | klassisches Schach mit allen Regeln (Rochade, en passant, Umwandlung, Patt, dreifache Wiederholung, 50 Züge) |
| Schach 960 | Grundreihe zufällig gemischt; Läufer auf verschiedenen Farben, König zwischen den Türmen |
| Königshügel | gewinnt auch, wer seinen König auf eines der vier goldenen Mittelfelder bringt |
| Drei-Schach | gewinnt auch, wer dem Gegner dreimal Schach gibt |
| Mini 6×6 | kleines Brett ohne Läufer, Bauern gehen nur einen Schritt, keine Rochade |
| Atomschach | beim Schlagen explodiert alles ringsum außer Bauern; wessen König in die Luft fliegt, verliert |
| Räuberschach | Schlagzwang; wer keine Figuren oder keine Züge mehr hat, gewinnt; der König ist eine normale Figur |
| Horde | Weiß hat 36 Bauern und gewinnt durch Matt, Schwarz muss alle Bauern schlagen |

## Computer
Eigener Schach-Rechner (kein fremdes Programm), zehn Stufen. Er rechnet im Hintergrund, damit nichts ruckelt.
