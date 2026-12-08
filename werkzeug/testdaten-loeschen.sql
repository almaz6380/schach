-- Testdaten löschen (alle Konten mit @example.com). Aufruf in server/: npx wrangler d1 execute schach --remote --file ../werkzeug/testdaten-loeschen.sql -y
DELETE FROM fern WHERE weiss IN (SELECT id FROM nutzer WHERE email LIKE '%@example.com') OR schwarz IN (SELECT id FROM nutzer WHERE email LIKE '%@example.com');
DELETE FROM push WHERE nutzer IN (SELECT id FROM nutzer WHERE email LIKE '%@example.com');
DELETE FROM sitzung WHERE nutzer IN (SELECT id FROM nutzer WHERE email LIKE '%@example.com');
DELETE FROM freund WHERE a IN (SELECT id FROM nutzer WHERE email LIKE '%@example.com') OR b IN (SELECT id FROM nutzer WHERE email LIKE '%@example.com');
DELETE FROM sperre WHERE von IN (SELECT id FROM nutzer WHERE email LIKE '%@example.com') OR an IN (SELECT id FROM nutzer WHERE email LIKE '%@example.com');
DELETE FROM partie WHERE weiss IN (SELECT id FROM nutzer WHERE email LIKE '%@example.com') OR schwarz IN (SELECT id FROM nutzer WHERE email LIKE '%@example.com');
DELETE FROM meldung WHERE von IN (SELECT id FROM nutzer WHERE email LIKE '%@example.com') OR an IN (SELECT id FROM nutzer WHERE email LIKE '%@example.com');
DELETE FROM mailcode WHERE email LIKE '%@example.com';
DELETE FROM nutzer WHERE email LIKE '%@example.com';
