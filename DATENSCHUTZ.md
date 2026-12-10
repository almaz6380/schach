# Datenschutz – Verzeichnis und Checkliste

Stand 10.12.2026. Keine Rechtsberatung: eine Übersicht für den Betreiber. Die öffentlichen Texte sind
`datenschutz.html` und `impressum.html` (Angaben übernommen aus „Vikings“, Repo Unleashed-Kingdom).

## Verantwortlicher
Josef Gallab (Einzelunternehmen), Oberhofenweg 21b, 6380 St. Johann in Tirol, Österreich, mahjong@wellbooked.at.
Aufsicht: Österreichische Datenschutzbehörde.

## Verzeichnis der Verarbeitungstätigkeiten (Art. 30 DSGVO, kurz)

| Verarbeitung | Daten | Zweck / Rechtsgrundlage | Speicherdauer | Empfänger |
|---|---|---|---|---|
| Konto | Name, E-Mail, Passwort-Prüfwert (PBKDF2, schon auf dem Handy gestreckt), Bild, Wertung, Sicherung des Fortschritts | Online spielen, Fortschritt mitnehmen – Art. 6 (1) b | bis „Konto löschen“ | Cloudflare (AV) |
| Bestätigungs-Codes | E-Mail, Code-Hash | Konto bestätigen, Passwort vergessen – Art. 6 (1) b | 15 Minuten | Resend (AV), Cloudflare |
| Online-Partien, Fernschach, Turniere, Duelle, Rätsel | Spieler-Ids, Züge, Ergebnis, Zeit | Spielbetrieb – Art. 6 (1) b | bis Kontolöschung (offene Rätsel 14 Tage, Anfragen 7 Tage) | Cloudflare |
| Ranglisten: Woche, Liga, Verein, Arena | Punkte, Platz | Spielbetrieb – Art. 6 (1) b | bis Kontolöschung | Cloudflare; sichtbar für alle Spieler |
| Freunde, Sperren | Ids, Status | Spielbetrieb – Art. 6 (1) b | bis Kontolöschung | Cloudflare |
| Partie-Chat | Text/Sticker | Spielbetrieb – Art. 6 (1) b | **nicht gespeichert** (nur weitergereicht) | Gegner |
| Vereins-Chat | Absender, Zeit, Text/Sticker | Spielbetrieb – Art. 6 (1) b | höchstens 30 Tage, höchstens 100 je Verein | Vereinsmitglieder |
| Meldungen | Melder, Gemeldeter, letzte Nachrichten | Missbrauch prüfen – Art. 6 (1) f | bis bearbeitet, höchstens 90 Tage | Admin |
| Benachrichtigungen | Push-Adresse, Sprache | Benachrichtigen – Art. 6 (1) a (Einwilligung) | bis Ausschalten/Abmelden oder ungültig | Push-Dienst des Geräts (Apple/Google/Mozilla) |
| Anmeldung | Hash des Anmelde-Schlüssels | angemeldet bleiben – Art. 6 (1) b | bis Abmelden/Kontolöschung/Passwort neu | Cloudflare |
| Auslieferung der App | IP, Zeit, Seite (Server-Protokolle) | Bereitstellung – Art. 6 (1) f | nach GitHub-Vorgaben | GitHub Pages |

IP-Adressen speichert der eigene Server nicht. Auf dem Gerät liegen nur `sc_`-Einträge und der Offline-Speicher; keine Cookies, keine Analyse.

## Rechte der Nutzer – wie umgesetzt
- **Auskunft/Übertragbarkeit:** Profil → „Meine Daten herunterladen“ (`GET /api/meineDaten`, JSON, ohne Passwort-Prüfwert).
- **Löschung:** Profil → „Konto löschen“ löscht alles sofort (siehe `konto` DELETE in `server/worker.js`).
- **Berichtigung:** E-Mail und Passwort im Profil änderbar; der Name auf Anfrage per Mail.
- **Mindestalter:** Häkchen beim Registrieren (14 AT / 16 DE), der Server lehnt ohne `alter: true` ab.

## Auftragsverarbeiter (AVV/DPA) – Checkliste für den Betreiber
- [ ] **Cloudflare** (Server, Datenbank D1, Durable Objects): Der Data Processing Addendum ist Teil der Cloudflare-Bedingungen
      (cloudflare.com/cloudflare-customer-dpa). Einmal ansehen und als PDF ablegen. Die Datenbank liegt derzeit in
      Nordamerika (bei Bedarf später eine neue D1-Datenbank mit EU-Speicherort anlegen und umziehen).
- [ ] **Resend** (Mails): Den DPA von Resend (resend.com/legal/dpa) annehmen bzw. herunterladen und ablegen.
- [ ] **GitHub Pages**: kein AV nötig für die reine Auslieferung; in der Datenschutzerklärung genannt.
- [ ] Push-Dienste: wählt das Gerät selbst, kein AV; in der Datenschutzerklärung genannt.
- [ ] Kontakt-Adresse prüfen: derzeit dieselbe wie bei „Vikings“ (mahjong@wellbooked.at). Ändern in `impressum.html`, `datenschutz.html` und `BETREIBER` in `index.html`.
