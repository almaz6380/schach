-- Testdaten löschen (alle Konten mit @example.com). Aufruf in server/: npx wrangler d1 execute schach --remote --file ../werkzeug/testdaten-loeschen.sql -y
DELETE FROM fern WHERE weiss IN (SELECT id FROM nutzer WHERE email LIKE '%@example.com') OR schwarz IN (SELECT id FROM nutzer WHERE email LIKE '%@example.com');
DELETE FROM push WHERE nutzer IN (SELECT id FROM nutzer WHERE email LIKE '%@example.com');
DELETE FROM sitzung WHERE nutzer IN (SELECT id FROM nutzer WHERE email LIKE '%@example.com');
DELETE FROM freund WHERE a IN (SELECT id FROM nutzer WHERE email LIKE '%@example.com') OR b IN (SELECT id FROM nutzer WHERE email LIKE '%@example.com');
DELETE FROM sperre WHERE von IN (SELECT id FROM nutzer WHERE email LIKE '%@example.com') OR an IN (SELECT id FROM nutzer WHERE email LIKE '%@example.com');
DELETE FROM partie WHERE weiss IN (SELECT id FROM nutzer WHERE email LIKE '%@example.com') OR schwarz IN (SELECT id FROM nutzer WHERE email LIKE '%@example.com');
DELETE FROM meldung WHERE von IN (SELECT id FROM nutzer WHERE email LIKE '%@example.com') OR an IN (SELECT id FROM nutzer WHERE email LIKE '%@example.com');
DELETE FROM mailcode WHERE email LIKE '%@example.com';
DELETE FROM woche WHERE nutzer IN (SELECT id FROM nutzer WHERE email LIKE '%@example.com');
DELETE FROM duell WHERE von IN (SELECT id FROM nutzer WHERE email LIKE '%@example.com') OR an IN (SELECT id FROM nutzer WHERE email LIKE '%@example.com');
DELETE FROM raetsel WHERE von IN (SELECT id FROM nutzer WHERE email LIKE '%@example.com') OR an IN (SELECT id FROM nutzer WHERE email LIKE '%@example.com');
DELETE FROM liga WHERE nutzer IN (SELECT id FROM nutzer WHERE email LIKE '%@example.com');
DELETE FROM liga_wechsel WHERE nutzer IN (SELECT id FROM nutzer WHERE email LIKE '%@example.com');
DELETE FROM liga_lauf WHERE woche LIKE '%:%';
DELETE FROM turnier_spieler WHERE nutzer IN (SELECT id FROM nutzer WHERE email LIKE '%@example.com') OR turnier IN (SELECT id FROM turnier WHERE ersteller IN (SELECT id FROM nutzer WHERE email LIKE '%@example.com'));
DELETE FROM turnier WHERE ersteller IN (SELECT id FROM nutzer WHERE email LIKE '%@example.com') OR id NOT IN (SELECT turnier FROM turnier_spieler);
DELETE FROM nutzer WHERE email LIKE '%@example.com';
