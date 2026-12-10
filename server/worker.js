// Online-Server der Schach-App (Cloudflare Worker, Gratis-Tarif).
// Teile: Schnittstelle /api/… (Konto, Freunde, Rangliste …), Datenbank DB (D1),
// „Lobby“ (ein Durable Object: wer ist da, Einladungen, Gegnersuche), „Partie“ (je Partie ein Durable Object: Züge, Uhr, Chat).
// Die Schachregeln kommen unverändert aus dem SIM-Block von index.html (regeln.js, erzeugt von werkzeug/server-hochladen.mjs).
import { Stellung, VARIANTEN, rätselFehler } from './regeln.js';
// Varianten online: unbekannte Namen werden Normal-Schach; Schach 960 bekommt einen Zufalls-Seed (gleiche Grundreihe für beide)
const VAR = v => typeof v === 'string' && Object.hasOwn(VARIANTEN, v) ? v : 'normal', SEED = v => v === 's960' ? 1 + Math.floor(Math.random() * 2e9) : 1;

const KOPF = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type, authorization', 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS' };
const antwort = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...KOPF, 'content-type': 'application/json; charset=utf-8' } });
const fehler = (text, status = 400) => antwort({ fehler: text }, status);
const ZEITEN = ['3+2', '5', '10', '15+10'];
const START = 1200;

/* ---------- kleine Hilfen ---------- */
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const zufall = n => hex(crypto.getRandomValues(new Uint8Array(n)));
async function sha(text) { return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))); }
// Das Handy streckt das Passwort schon (PBKDF2, 100 000 Runden); hier noch einmal mit eigenem Salz.
async function streck(geheim, salz) { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(geheim), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salz), iterations: 2000 }, k, 256)); }
const gleich = (a, b) => { if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const NAME = /^[A-Za-z0-9ÄÖÜäöüß_\-.]{3,16}$/;
const EMAIL = /^[^\s@<>"',;]{1,64}@[^\s@<>"',;]+\.[a-z]{2,}$/i;
const sechs = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0');
export function elo(a, b, ergebnisA, k = 32) { const e = 1 / (1 + Math.pow(10, (b - a) / 400)); return Math.round(k * (ergebnisA - e)); }
// Schimpfwort-Filter (einfach): Wörter werden durch Sternchen ersetzt
const SCHIMPF = ['arschloch', 'wichser', 'hurensohn', 'fotze', 'missgeburt', 'spast', 'schlampe', 'fuck', 'fucking', 'motherfucker', 'bitch', 'cunt', 'asshole', 'nigger', 'nigga', 'faggot', 'retard', 'whore', 'puta', 'puto', 'pendejo', 'cabrón', 'merde', 'connard', 'salope', 'putain', 'cazzo', 'stronzo', 'vaffanculo', 'caralho', 'porra', 'orospu', 'siktir', 'kurwa', 'chuj', 'блять', 'сука', 'хуй', 'пизда', 'нахуй'];
export function filtere(t) { let s = String(t).slice(0, 200).replace(/[\u0000-\u001f]/g, ' ');
  for (const w of SCHIMPF) s = s.replace(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'giu'), m => '*'.repeat(m.length)); return s.trim(); }

/* ---------- Datenbank ---------- */
const TABELLEN = [
  `CREATE TABLE IF NOT EXISTS nutzer (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, klein TEXT NOT NULL UNIQUE, email TEXT NOT NULL UNIQUE, hash TEXT NOT NULL, salz TEXT NOT NULL, einlade TEXT NOT NULL UNIQUE, wertung INTEGER NOT NULL DEFAULT 1200, partien INTEGER NOT NULL DEFAULT 0, figur INTEGER NOT NULL DEFAULT 2, erstellt INTEGER NOT NULL, zuletzt INTEGER NOT NULL, sicherung TEXT, admin INTEGER NOT NULL DEFAULT 0, gesperrt INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS sitzung (schluessel TEXT PRIMARY KEY, nutzer INTEGER NOT NULL, erstellt INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS freund (a INTEGER NOT NULL, b INTEGER NOT NULL, status TEXT NOT NULL, erstellt INTEGER NOT NULL, PRIMARY KEY (a, b))`,
  `CREATE TABLE IF NOT EXISTS sperre (von INTEGER NOT NULL, an INTEGER NOT NULL, PRIMARY KEY (von, an))`,
  `CREATE TABLE IF NOT EXISTS partie (id TEXT PRIMARY KEY, weiss INTEGER NOT NULL, schwarz INTEGER NOT NULL, sieger INTEGER NOT NULL, grund TEXT NOT NULL, zuege TEXT NOT NULL, zeit TEXT NOT NULL, dw INTEGER NOT NULL, ds INTEGER NOT NULL, ende INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS meldung (id INTEGER PRIMARY KEY AUTOINCREMENT, von INTEGER NOT NULL, an INTEGER NOT NULL, partie TEXT, text TEXT, zeit INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS mailcode (email TEXT NOT NULL, zweck TEXT NOT NULL, hash TEXT NOT NULL, bis INTEGER NOT NULL, versuche INTEGER NOT NULL DEFAULT 0, daten TEXT, fenster INTEGER NOT NULL, anzahl INTEGER NOT NULL, PRIMARY KEY (email, zweck))`,
  `CREATE TABLE IF NOT EXISTS push (endpoint TEXT PRIMARY KEY, nutzer INTEGER NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, sprache TEXT NOT NULL, erstellt INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS push_n ON push (nutzer)`,
  // Fernschach: status offen (Anfrage) | läuft | ende; frist = bis wann der zieht, der dran ist (bei „offen“: bis wann die Anfrage gilt)
  `CREATE TABLE IF NOT EXISTS fern (id TEXT PRIMARY KEY, weiss INTEGER NOT NULL, schwarz INTEGER NOT NULL, von INTEGER NOT NULL, zuege TEXT NOT NULL, tage INTEGER NOT NULL, frist INTEGER NOT NULL, status TEXT NOT NULL, sieger INTEGER, grund TEXT, remis INTEGER NOT NULL DEFAULT -1, dw INTEGER NOT NULL DEFAULT 0, ds INTEGER NOT NULL DEFAULT 0, turnier TEXT, erinnert INTEGER NOT NULL DEFAULT 0, erstellt INTEGER NOT NULL, ende INTEGER)`,
  `CREATE INDEX IF NOT EXISTS fern_w ON fern (weiss)`, `CREATE INDEX IF NOT EXISTS fern_s ON fern (schwarz)`, `CREATE INDEX IF NOT EXISTS fern_f ON fern (status, frist)`,
  // Turnier unter Freunden: jeder gegen jeden als Fernschach. status offen (Einladung) | läuft | ende; Spieler-status eingeladen | ja
  `CREATE TABLE IF NOT EXISTS turnier (id TEXT PRIMARY KEY, name TEXT NOT NULL, ersteller INTEGER NOT NULL, tage INTEGER NOT NULL, status TEXT NOT NULL, sieger INTEGER, erstellt INTEGER NOT NULL, start INTEGER, ende INTEGER)`,
  `CREATE TABLE IF NOT EXISTS turnier_spieler (turnier TEXT NOT NULL, nutzer INTEGER NOT NULL, status TEXT NOT NULL, PRIMARY KEY (turnier, nutzer))`,
  `CREATE INDEX IF NOT EXISTS turnier_n ON turnier_spieler (nutzer)`, `CREATE INDEX IF NOT EXISTS fern_t ON fern (turnier)`,
  // Wochen-Rangliste: woche = ISO-Woche „2026-W50“; tage = Tages-Aufgaben als Bits (Mo = 1 … So = 64); zeit = bestes „Aufgaben auf Zeit“; siege = Online- und Fern-Siege
  `CREATE TABLE IF NOT EXISTS duell (id TEXT PRIMARY KEY, von INTEGER NOT NULL, an INTEGER NOT NULL, seed INTEGER NOT NULL, von_wert INTEGER, an_wert INTEGER, status TEXT NOT NULL, sieger INTEGER, erstellt INTEGER NOT NULL, ende INTEGER)`,
  `CREATE TABLE IF NOT EXISTS woche (woche TEXT NOT NULL, nutzer INTEGER NOT NULL, tage INTEGER NOT NULL DEFAULT 0, zeit INTEGER NOT NULL DEFAULT 0, siege INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (woche, nutzer))`,
  // Ligen: stufe 0 Bronze … 3 Diamant (ohne Zeile = Bronze); liga_wechsel = Auf-/Abstieg einer Woche; liga_lauf merkt sich ausgewertete Wochen
  `CREATE TABLE IF NOT EXISTS liga (nutzer INTEGER PRIMARY KEY, stufe INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS liga_wechsel (woche TEXT NOT NULL, nutzer INTEGER NOT NULL, von INTEGER NOT NULL, nach INTEGER NOT NULL, platz INTEGER NOT NULL, zeit INTEGER NOT NULL, PRIMARY KEY (woche, nutzer))`,
  `CREATE TABLE IF NOT EXISTS liga_lauf (woche TEXT PRIMARY KEY, zeit INTEGER NOT NULL)`,
  // eigene Matt-Rätsel an Freunde: status offen | geloest | falsch; l = Lösung (Zugzahlen, vom Bauer berechnet)
  `CREATE TABLE IF NOT EXISTS raetsel (id TEXT PRIMARY KEY, von INTEGER NOT NULL, an INTEGER NOT NULL, fen TEXT NOT NULL, n INTEGER NOT NULL, l TEXT NOT NULL, status TEXT NOT NULL, erstellt INTEGER NOT NULL, ende INTEGER)`,
  `CREATE TABLE IF NOT EXISTS verein (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, klein TEXT NOT NULL UNIQUE, code TEXT NOT NULL UNIQUE, ersteller INTEGER NOT NULL, erstellt INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS verein_mitglied (nutzer INTEGER PRIMARY KEY, verein INTEGER NOT NULL, seit INTEGER NOT NULL)`, `CREATE INDEX IF NOT EXISTS verein_m ON verein_mitglied (verein)`,
  // Verein gegen Verein: je Woche ein Kampf a gegen b (pa/pb Punkte, sieger = Vereins-Id, -1 Gleichstand, fertig = ausgewertet); Vereins-Chat: die letzten 100 Nachrichten je Verein
  `CREATE TABLE IF NOT EXISTS verein_kampf (woche TEXT NOT NULL, a INTEGER NOT NULL, b INTEGER NOT NULL, pa INTEGER NOT NULL DEFAULT 0, pb INTEGER NOT NULL DEFAULT 0, sieger INTEGER NOT NULL DEFAULT 0, fertig INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (woche, a))`,
  `CREATE INDEX IF NOT EXISTS verein_kampf_b ON verein_kampf (woche, b)`,
  // Blitz-Arena: täglich 19:00–19:30 (Berlin); je Tag und Spieler Punkte, Partien, Siege, Serie; nach dem Ende Platz und Sterne (abgeholt = die App hat sie gutgeschrieben); arena_zeit = Test-Fenster
  `CREATE TABLE IF NOT EXISTS arena (tag TEXT NOT NULL, nutzer INTEGER NOT NULL, punkte INTEGER NOT NULL DEFAULT 0, partien INTEGER NOT NULL DEFAULT 0, siege INTEGER NOT NULL DEFAULT 0, serie INTEGER NOT NULL DEFAULT 0, platz INTEGER NOT NULL DEFAULT 0, sterne INTEGER NOT NULL DEFAULT 0, abgeholt INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (tag, nutzer))`,
  `CREATE TABLE IF NOT EXISTS arena_zeit (tag TEXT PRIMARY KEY, start INTEGER NOT NULL, ende INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS verein_chat (id INTEGER PRIMARY KEY AUTOINCREMENT, verein INTEGER NOT NULL, von INTEGER NOT NULL, sticker INTEGER, text TEXT, zeit INTEGER NOT NULL)`, `CREATE INDEX IF NOT EXISTS verein_chat_v ON verein_chat (verein, id)`,
  `CREATE INDEX IF NOT EXISTS raetsel_v ON raetsel (von)`, `CREATE INDEX IF NOT EXISTS raetsel_a ON raetsel (an)`,
  `CREATE INDEX IF NOT EXISTS partie_w ON partie (weiss, ende)`, `CREATE INDEX IF NOT EXISTS partie_s ON partie (schwarz, ende)`, `CREATE INDEX IF NOT EXISTS nutzer_w ON nutzer (wertung)`
];
let tabellenDa = false;
// spätere Spalten: bei älteren Datenbanken nachrüsten (Fehler „duplicate column“ heißt: schon da)
const SPALTEN = [`ALTER TABLE nutzer ADD COLUMN admin INTEGER NOT NULL DEFAULT 0`, `ALTER TABLE nutzer ADD COLUMN gesperrt INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE partie ADD COLUMN variante TEXT NOT NULL DEFAULT 'normal'`, `ALTER TABLE partie ADD COLUMN seed INTEGER NOT NULL DEFAULT 1`,
  `ALTER TABLE fern ADD COLUMN variante TEXT NOT NULL DEFAULT 'normal'`, `ALTER TABLE fern ADD COLUMN seed INTEGER NOT NULL DEFAULT 1`, `ALTER TABLE turnier ADD COLUMN variante TEXT NOT NULL DEFAULT 'normal'`];
async function tabellen(db) { if (tabellenDa) return; await db.batch(TABELLEN.map(t => db.prepare(t)));
  for (const t of SPALTEN) { try { await db.prepare(t).run(); } catch (e) { if (!/duplicate column/i.test(String(e && e.message))) throw e; } } tabellenDa = true; }
const öffentlich = n => ({ id: n.id, name: n.name, wertung: n.wertung, partien: n.partien, figur: n.figur });
const meins = n => ({ ...öffentlich(n), ...(n.admin ? { admin: true } : {}) });
async function wer(req, env) { const t = (req.headers.get('authorization') || '').replace(/^Bearer /, '') || new URL(req.url).searchParams.get('t') || ''; if (t.length < 20) return null;
  const n = await env.DB.prepare('SELECT n.* FROM sitzung s JOIN nutzer n ON n.id = s.nutzer WHERE s.schluessel = ? AND n.gesperrt = 0').bind(await sha(t)).first(); return n || null; }
async function neueSitzung(env, id) { const t = zufall(24); await env.DB.prepare('INSERT INTO sitzung VALUES (?, ?, ?)').bind(await sha(t), id, Date.now()).run(); return t; }
async function befreundet(env, a, b) { const r = await env.DB.prepare(`SELECT 1 FROM freund WHERE a = ? AND b = ? AND status = 'ja'`).bind(Math.min(a, b), Math.max(a, b)).first(); return !!r; }
async function gesperrt(env, a, b) { return !!(await env.DB.prepare('SELECT 1 FROM sperre WHERE (von = ? AND an = ?) OR (von = ? AND an = ?)').bind(a, b, b, a).first()); }

/* ---------- E-Mail (Resend) ---------- */
// Codes: 6 Ziffern, 15 Minuten gültig, 5 Versuche, höchstens 3 Mails je Adresse und Stunde. Gespeichert wird nur ein Hash.
const MAILTEXT = {
  de: { neu: 'Dein Code für die Schach-App', reset: 'Neues Passwort für die Schach-App', aendern: 'Neue E-Mail für die Schach-App', code: 'Dein Code:', gilt: 'Er gilt 15 Minuten. Gib ihn in der App ein.', nicht: 'Das warst nicht du? Dann ignoriere diese Mail einfach.' },
  en: { neu: 'Your code for the Chess app', reset: 'New password for the Chess app', aendern: 'New e-mail for the Chess app', code: 'Your code:', gilt: 'It is valid for 15 minutes. Enter it in the app.', nicht: 'Not you? Just ignore this e-mail.' } };
async function sendeMail(env, an, zweck, code, sprache) {
  const t = MAILTEXT[sprache] || MAILTEXT.en, betreff = `${code} – ${t[zweck]}`;
  const text = `${t[zweck]}\n\n${t.code} ${code}\n\n${t.gilt}\n\n${t.nicht}`;
  const html = `<div style="font-family:system-ui,sans-serif;max-width:420px;margin:auto;padding:20px;color:#2b1d10"><h2 style="margin:0 0 12px">♞ ${t[zweck]}</h2><p>${t.code}</p>
    <p style="font-size:34px;font-weight:bold;letter-spacing:6px;background:#f3e6cc;border-radius:12px;padding:14px;text-align:center;margin:8px 0">${code}</p><p>${t.gilt}</p><p style="color:#8a7660;font-size:13px">${t.nicht}</p></div>`;
  if (!env.RESEND_API_KEY) return false;
  const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: 'Bearer ' + env.RESEND_API_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ from: env.ABSENDER || 'Schach <chess@wellapps.app>', to: [an], subject: betreff, text, html }) });
  return r.ok; }
async function sendeText(env, an, betreff, text) { if (!env.RESEND_API_KEY) return false;
  const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: 'Bearer ' + env.RESEND_API_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ from: env.ABSENDER || 'Schach <chess@wellapps.app>', to: [an], subject: betreff, text }) }); return r.ok; }
// legt einen Code an und schickt ihn. Antwort: 'ok' | 'zuoft' | 'mail' (Mail ging nicht) – im Testmodus zusätzlich der Code
async function neuerCode(env, body, email, zweck, daten) { const db = env.DB, jetzt = Date.now(), alt = await db.prepare('SELECT * FROM mailcode WHERE email = ? AND zweck = ?').bind(email, zweck).first();
  const neuesFenster = !alt || jetzt - alt.fenster > 3600000; if (!neuesFenster && alt.anzahl >= 3) return { st: 'zuoft' };
  const code = sechs();
  await db.prepare('INSERT OR REPLACE INTO mailcode VALUES (?, ?, ?, ?, 0, ?, ?, ?)').bind(email, zweck, await sha(email + ':' + code), jetzt + 900000, daten ? JSON.stringify(daten) : null, neuesFenster ? jetzt : alt.fenster, neuesFenster ? 1 : alt.anzahl + 1).run();
  if (env.MAIL_TEST || (env.TEST_SCHLUESSEL && body.test === env.TEST_SCHLUESSEL)) return { st: 'ok', test: code };
  return { st: (await sendeMail(env, email, zweck, code, String(body.sprache || 'de'))) ? 'ok' : 'mail' }; }
// prüft einen Code. Antwort: die gespeicherte Zeile oder ein Fehlerwort
async function prüfeCode(env, email, zweck, code) { const db = env.DB, z = await db.prepare('SELECT * FROM mailcode WHERE email = ? AND zweck = ?').bind(email, zweck).first();
  if (!z) return 'code'; if (z.bis < Date.now() || z.versuche >= 5) return 'abgelaufen';
  if (!gleich(await sha(email + ':' + String(code || '').replace(/\D/g, '')), z.hash)) { await db.prepare('UPDATE mailcode SET versuche = versuche + 1 WHERE email = ? AND zweck = ?').bind(email, zweck).run(); return z.versuche + 1 >= 5 ? 'abgelaufen' : 'code'; }
  await db.prepare(`UPDATE mailcode SET hash = '', bis = 0 WHERE email = ? AND zweck = ?`).bind(email, zweck).run(); return z; } // Zeile bleibt für die Mail-Zählung
const codeAntwort = r => r.st === 'zuoft' ? fehler('zuoft', 429) : r.st === 'mail' ? fehler('mail', 503) : antwort({ ok: true, ...(r.test ? { test: r.test } : {}) });
const suchNutzer = (db, wer) => { wer = String(wer || '').trim().toLowerCase(); return db.prepare(wer.includes('@') ? 'SELECT * FROM nutzer WHERE email = ?' : 'SELECT * FROM nutzer WHERE klein = ?').bind(wer).first(); };
const anmeldeAntwort = async (env, n) => antwort({ schlüssel: await neueSitzung(env, n.id), ich: meins(n), email: n.email, sicherung: n.sicherung ? JSON.parse(n.sicherung) : null });
/* ---------- Benachrichtigungen (Web Push, RFC 8291 + VAPID) ---------- */
// Der Server verschlüsselt die Nachricht für das Handy und schickt sie an dessen Push-Dienst (Apple, Google, Mozilla).
const PUSHTEXT = {
  de: { einladung: '{0} fordert dich zu einer Partie heraus', anfrage: '{0} möchte dein Freund sein', dran: 'Du bist am Zug gegen {0}', frist: 'Nur noch 12 Stunden für deinen Zug gegen {0}', fern: '{0} lädt dich zu Fernschach ein', turnier: 'Turnier „{0}“ beginnt – deine Partien warten', turnierEinl: '{0} lädt dich zu einem Turnier ein', duell: '{0} fordert dich zum Rätsel-Duell heraus', duellFertig: '{0} hat euer Rätsel-Duell gespielt', ligaAuf: "Aufgestiegen in die {0}-Liga! 🎉", ligaAb: "Neue Woche: Du spielst jetzt in der {0}-Liga", ligen: ["Bronze", "Silber", "Gold", "Diamant"], raetsel: "{0} schickt dir ein Matt-Rätsel 🧩", raetselGeloest: "{0} hat dein Rätsel gelöst", raetselFalsch: "{0} hat dein Rätsel nicht geknackt", vereinNeu: "{0} ist deinem Verein beigetreten 🤝", vereinSieg: "Dein Verein hat gegen {0} gewonnen! 🏆", vereinNiederlage: "Dein Verein hat gegen {0} verloren – neue Woche, neues Glück", vereinRemis: "Unentschieden gegen {0} – neue Woche, neuer Kampf", arenaPlatz: "Blitz-Arena vorbei: Du bist auf Platz {0}! 🏆 Hol dir deine Sterne ab." },
  en: { einladung: '{0} challenges you to a game', anfrage: '{0} wants to be your friend', dran: "It's your move against {0}", frist: 'Only 12 hours left for your move against {0}', fern: '{0} invites you to correspondence chess', turnier: 'Tournament “{0}” has started – your games are waiting', turnierEinl: '{0} invites you to a tournament', duell: '{0} challenges you to a puzzle duel', duellFertig: '{0} has played your puzzle duel', ligaAuf: "Promoted to the {0} League! 🎉", ligaAb: "New week: you now play in the {0} League", ligen: ["Bronze", "Silver", "Gold", "Diamond"], raetsel: "{0} sent you a mate puzzle 🧩", raetselGeloest: "{0} solved your puzzle", raetselFalsch: "{0} couldn't crack your puzzle", vereinNeu: "{0} joined your club 🤝", vereinSieg: "Your club beat {0}! 🏆", vereinNiederlage: "Your club lost to {0} – new week, new chance", vereinRemis: "Draw against {0} – new week, new match", arenaPlatz: "Blitz Arena is over: you finished in place {0}! 🏆 Collect your stars." },
  es: { einladung: '{0} te desafía a una partida', anfrage: '{0} quiere ser tu amigo', dran: 'Te toca mover contra {0}', frist: 'Solo quedan 12 horas para tu jugada contra {0}', fern: '{0} te invita a ajedrez por correspondencia', turnier: 'El torneo «{0}» ha empezado: tus partidas te esperan', turnierEinl: '{0} te invita a un torneo', duell: '{0} te reta a un duelo de problemas', duellFertig: '{0} ha jugado vuestro duelo de problemas', ligaAuf: "¡Has subido a la Liga {0}! 🎉", ligaAb: "Nueva semana: ahora juegas en la Liga {0}", ligen: ["Bronce", "Plata", "Oro", "Diamante"], raetsel: "{0} te envía un problema de mate 🧩", raetselGeloest: "{0} ha resuelto tu problema", raetselFalsch: "{0} no ha podido resolver tu problema", vereinNeu: "{0} se ha unido a tu club 🤝", vereinSieg: "¡Tu club ha ganado a {0}! 🏆", vereinNiederlage: "Tu club ha perdido contra {0}: nueva semana, nueva oportunidad", vereinRemis: "Empate contra {0}: nueva semana, nuevo duelo", arenaPlatz: "La Arena Blitz ha terminado: ¡has quedado en el puesto {0}! 🏆 Recoge tus estrellas." },
  fr: { einladung: '{0} te défie pour une partie', anfrage: '{0} veut être ton ami', dran: 'À toi de jouer contre {0}', frist: 'Plus que 12 heures pour jouer contre {0}', fern: '{0} t’invite à une partie par correspondance', turnier: 'Le tournoi « {0} » a commencé – tes parties t’attendent', turnierEinl: '{0} t’invite à un tournoi', duell: '{0} te défie en duel de problèmes', duellFertig: '{0} a joué votre duel de problèmes', ligaAuf: "Promu en Ligue {0} ! 🎉", ligaAb: "Nouvelle semaine : tu joues maintenant en Ligue {0}", ligen: ["Bronze", "Argent", "Or", "Diamant"], raetsel: "{0} t’envoie un problème de mat 🧩", raetselGeloest: "{0} a résolu ton problème", raetselFalsch: "{0} n’a pas réussi ton problème", vereinNeu: "{0} a rejoint ton club 🤝", vereinSieg: "Ton club a battu {0} ! 🏆", vereinNiederlage: "Ton club a perdu contre {0} – nouvelle semaine, nouvelle chance", vereinRemis: "Match nul contre {0} – nouvelle semaine, nouveau match", arenaPlatz: "L’Arène Blitz est terminée : tu finis à la place {0} ! 🏆 Récupère tes étoiles." },
  it: { einladung: '{0} ti sfida a una partita', anfrage: '{0} vuole essere tuo amico', dran: 'Tocca a te contro {0}', frist: 'Restano solo 12 ore per la tua mossa contro {0}', fern: '{0} ti invita a una partita per corrispondenza', turnier: 'Il torneo «{0}» è iniziato: le tue partite ti aspettano', turnierEinl: '{0} ti invita a un torneo', duell: '{0} ti sfida a un duello di problemi', duellFertig: '{0} ha giocato il vostro duello di problemi', ligaAuf: "Promosso nella Lega {0}! 🎉", ligaAb: "Nuova settimana: ora giochi nella Lega {0}", ligen: ["Bronzo", "Argento", "Oro", "Diamante"], raetsel: "{0} ti manda un problema di matto 🧩", raetselGeloest: "{0} ha risolto il tuo problema", raetselFalsch: "{0} non è riuscito a risolvere il tuo problema", vereinNeu: "{0} si è unito al tuo club 🤝", vereinSieg: "Il tuo club ha battuto {0}! 🏆", vereinNiederlage: "Il tuo club ha perso contro {0}: nuova settimana, nuova occasione", vereinRemis: "Pareggio contro {0}: nuova settimana, nuova sfida", arenaPlatz: "L’Arena Blitz è finita: sei arrivato al posto {0}! 🏆 Ritira le tue stelle." },
  pt: { einladung: '{0} desafia você para uma partida', anfrage: '{0} quer ser seu amigo', dran: 'É sua vez contra {0}', frist: 'Só restam 12 horas para sua jogada contra {0}', fern: '{0} convida você para xadrez por correspondência', turnier: 'O torneio “{0}” começou – suas partidas esperam', turnierEinl: '{0} convida você para um torneio', duell: '{0} desafia você para um duelo de problemas', duellFertig: '{0} jogou o duelo de problemas de vocês', ligaAuf: "Você subiu para a Liga {0}! 🎉", ligaAb: "Nova semana: agora você joga na Liga {0}", ligen: ["Bronze", "Prata", "Ouro", "Diamante"], raetsel: "{0} enviou um problema de mate para você 🧩", raetselGeloest: "{0} resolveu o seu problema", raetselFalsch: "{0} não conseguiu resolver o seu problema", vereinNeu: "{0} entrou no teu clube 🤝", vereinSieg: "O teu clube venceu {0}! 🏆", vereinNiederlage: "O teu clube perdeu para {0} – nova semana, nova chance", vereinRemis: "Empate contra {0} – nova semana, novo desafio", arenaPlatz: "A Arena Blitz terminou: ficaste em {0}.º lugar! 🏆 Recolhe as tuas estrelas." },
  tr: { einladung: '{0} seni bir oyuna davet ediyor', anfrage: '{0} arkadaşın olmak istiyor', dran: '{0} karşısında sıra sende', frist: '{0} karşısındaki hamlen için sadece 12 saat kaldı', fern: '{0} seni yazışmalı satranca davet ediyor', turnier: '“{0}” turnuvası başladı – oyunların seni bekliyor', turnierEinl: '{0} seni bir turnuvaya davet ediyor', duell: '{0} seni bulmaca düellosuna davet ediyor', duellFertig: '{0} bulmaca düellonuzu oynadı', ligaAuf: "{0} Ligi'ne yükseldin! 🎉", ligaAb: "Yeni hafta: Artık {0} Ligi'nde oynuyorsun", ligen: ["Bronz", "Gümüş", "Altın", "Elmas"], raetsel: "{0} sana bir mat bulmacası gönderdi 🧩", raetselGeloest: "{0} bulmacanı çözdü", raetselFalsch: "{0} bulmacanı çözemedi", vereinNeu: "{0} kulübüne katıldı 🤝", vereinSieg: "Kulübün {0} kulübünü yendi! 🏆", vereinNiederlage: "Kulübün {0} kulübüne kaybetti – yeni hafta, yeni şans", vereinRemis: "{0} ile berabere – yeni hafta, yeni maç", arenaPlatz: "Blitz Arena bitti: {0}. oldun! 🏆 Yıldızlarını al." },
  pl: { einladung: '{0} wyzywa cię na partię', anfrage: '{0} chce być twoim znajomym', dran: 'Twój ruch w partii z {0}', frist: 'Zostało tylko 12 godzin na ruch w partii z {0}', fern: '{0} zaprasza cię na partię korespondencyjną', turnier: 'Turniej „{0}” się zaczął – twoje partie czekają', turnierEinl: '{0} zaprasza cię na turniej', duell: '{0} wyzywa cię na pojedynek zadań', duellFertig: '{0} rozegrał wasz pojedynek zadań', ligaAuf: "Awans do ligi: {0}! 🎉", ligaAb: "Nowy tydzień: grasz teraz w lidze: {0}", ligen: ["Brąz", "Srebro", "Złoto", "Diament"], raetsel: "{0} wysyła ci zadanie z matem 🧩", raetselGeloest: "{0} rozwiązał twoje zadanie", raetselFalsch: "{0} nie rozwiązał twojego zadania", vereinNeu: "{0} dołączył do twojego klubu 🤝", vereinSieg: "Twój klub pokonał {0}! 🏆", vereinNiederlage: "Twój klub przegrał z {0} – nowy tydzień, nowa szansa", vereinRemis: "Remis z {0} – nowy tydzień, nowy mecz", arenaPlatz: "Arena Blitz zakończona: zająłeś miejsce {0}! 🏆 Odbierz swoje gwiazdki." },
  ru: { einladung: '{0} вызывает тебя на партию', anfrage: '{0} хочет добавить тебя в друзья', dran: 'Твой ход в партии с {0}', frist: 'Осталось всего 12 часов на ход в партии с {0}', fern: '{0} приглашает тебя в шахматы по переписке', turnier: 'Турнир «{0}» начался — твои партии ждут', turnierEinl: '{0} приглашает тебя на турнир', duell: '{0} вызывает тебя на дуэль задач', duellFertig: '{0} сыграл вашу дуэль задач', ligaAuf: "Повышение: лига «{0}»! 🎉", ligaAb: "Новая неделя: теперь ты играешь в лиге «{0}»", ligen: ["Бронза", "Серебро", "Золото", "Алмаз"], raetsel: "{0} прислал тебе задачу на мат 🧩", raetselGeloest: "{0} решил твою задачу", raetselFalsch: "{0} не смог решить твою задачу", vereinNeu: "{0} вступил в твой клуб 🤝", vereinSieg: "Твой клуб победил «{0}»! 🏆", vereinNiederlage: "Твой клуб проиграл «{0}» — новая неделя, новый шанс", vereinRemis: "Ничья с «{0}» — новая неделя, новый матч", arenaPlatz: "Блиц-арена окончена: ты на {0}-м месте! 🏆 Забери свои звёзды." },
  uk: { einladung: '{0} викликає тебе на партію', anfrage: '{0} хоче додати тебе в друзі', dran: 'Твій хід у партії з {0}', frist: 'Лишилося лише 12 годин на хід у партії з {0}', fern: '{0} запрошує тебе в шахи листуванням', turnier: 'Турнір «{0}» почався — твої партії чекають', turnierEinl: '{0} запрошує тебе на турнір', duell: '{0} викликає тебе на дуель задач', duellFertig: '{0} зіграв вашу дуель задач', ligaAuf: "Підвищення: ліга «{0}»! 🎉", ligaAb: "Новий тиждень: тепер ти граєш у лізі «{0}»", ligen: ["Бронза", "Срібло", "Золото", "Діамант"], raetsel: "{0} надіслав тобі задачу на мат 🧩", raetselGeloest: "{0} розв’язав твою задачу", raetselFalsch: "{0} не зміг розв’язати твою задачу", vereinNeu: "{0} приєднався до твого клубу 🤝", vereinSieg: "Твій клуб переміг «{0}»! 🏆", vereinNiederlage: "Твій клуб програв «{0}» — новий тиждень, новий шанс", vereinRemis: "Нічия з «{0}» — новий тиждень, новий матч", arenaPlatz: "Бліц-арена завершилася: ти на {0}-му місці! 🏆 Забери свої зірки." },
  zh: { einladung: '{0} 向你发起对局挑战', anfrage: '{0} 想加你为好友', dran: '轮到你对 {0} 走棋了', frist: '你对 {0} 的这步棋只剩 12 小时', fern: '{0} 邀请你下通讯棋', turnier: '比赛“{0}”开始了——你的对局在等你', turnierEinl: '{0} 邀请你参加比赛', duell: '{0} 向你发起谜题对决', duellFertig: '{0} 已完成你们的谜题对决', ligaAuf: "晋级到{0}联赛！🎉", ligaAb: "新的一周：你现在在{0}联赛", ligen: ["青铜", "白银", "黄金", "钻石"], raetsel: "{0} 给你发来一道将杀题 🧩", raetselGeloest: "{0} 解开了你的题", raetselFalsch: "{0} 没能解开你的题", vereinNeu: "{0} 加入了你的俱乐部 🤝", vereinSieg: "你的俱乐部战胜了{0}！🏆", vereinNiederlage: "你的俱乐部输给了{0}——新的一周，新的机会", vereinRemis: "与{0}战平——新的一周，新的比赛", arenaPlatz: "闪电竞技场结束：你获得第 {0} 名！🏆 快去领取星星。" },
  ja: { einladung: '{0}さんが対局を申し込んでいるよ', anfrage: '{0}さんが友だちになりたいって', dran: '{0}さんとの対局、きみの番だよ', frist: '{0}さんとの対局、あと12時間で指してね', fern: '{0}さんが通信チェスに招待しているよ', turnier: '大会「{0}」が始まったよ。対局が待ってるよ', turnierEinl: '{0}さんが大会に招待しているよ', duell: '{0}さんがパズル対決を申し込んでいるよ', duellFertig: '{0}さんがパズル対決をプレイしたよ', ligaAuf: "{0}リーグに昇格！🎉", ligaAb: "新しい週：今は{0}リーグでプレイ中", ligen: ["ブロンズ", "シルバー", "ゴールド", "ダイヤモンド"], raetsel: "{0}さんからメイト問題が届きました 🧩", raetselGeloest: "{0}さんがあなたの問題を解きました", raetselFalsch: "{0}さんはあなたの問題を解けませんでした", vereinNeu: "{0}さんがあなたのクラブに参加しました 🤝", vereinSieg: "あなたのクラブが{0}に勝ちました！🏆", vereinNiederlage: "あなたのクラブは{0}に負けました。新しい週、新しいチャンス", vereinRemis: "{0}と引き分け。新しい週、新しい対戦", arenaPlatz: "ブリッツ・アリーナ終了：あなたは{0}位！🏆 スターを受け取ってね。" },
  ar: { einladung: '{0} يتحدّاك في مباراة', anfrage: '{0} يريد أن يكون صديقك', dran: 'دورك في اللعب ضد {0}', frist: 'بقيت 12 ساعة فقط لنقلتك ضد {0}', fern: '{0} يدعوك إلى الشطرنج بالمراسلة', turnier: 'بدأت بطولة «{0}» – مبارياتك بانتظارك', turnierEinl: '{0} يدعوك إلى بطولة', duell: '{0} يتحداك في مبارزة ألغاز', duellFertig: '{0} لعب مبارزة الألغاز بينكما', ligaAuf: "تمت ترقيتك إلى دوري {0}! 🎉", ligaAb: "أسبوع جديد: أنت الآن في دوري {0}", ligen: ["البرونز", "الفضة", "الذهب", "الماس"], raetsel: "{0} أرسل لك لغز كش مات 🧩", raetselGeloest: "{0} حلّ لغزك", raetselFalsch: "{0} لم يتمكن من حل لغزك", vereinNeu: "انضم {0} إلى ناديك 🤝", vereinSieg: "فاز ناديك على {0}! 🏆", vereinNiederlage: "خسر ناديك أمام {0} – أسبوع جديد وفرصة جديدة", vereinRemis: "تعادل مع {0} – أسبوع جديد ومباراة جديدة", arenaPlatz: "انتهت ساحة البلتز: حللت في المركز {0}! 🏆 استلم نجومك." },
  hi: { einladung: '{0} ने तुम्हें एक बाज़ी के लिए चुनौती दी है', anfrage: '{0} तुम्हारा दोस्त बनना चाहता है', dran: '{0} के ख़िलाफ़ तुम्हारी चाल है', frist: '{0} के ख़िलाफ़ तुम्हारी चाल के लिए सिर्फ़ 12 घंटे बचे हैं', fern: '{0} ने तुम्हें पत्राचार शतरंज के लिए बुलाया है', turnier: 'टूर्नामेंट “{0}” शुरू हो गया – तुम्हारी बाज़ियाँ इंतज़ार कर रही हैं', turnierEinl: '{0} ने तुम्हें एक टूर्नामेंट में बुलाया है', duell: '{0} ने तुम्हें पहेली मुक़ाबले की चुनौती दी', duellFertig: '{0} ने तुम्हारा पहेली मुक़ाबला खेल लिया', ligaAuf: "{0} लीग में पहुँच गए! 🎉", ligaAb: "नया हफ़्ता: अब तुम {0} लीग में खेल रहे हो", ligen: ["कांस्य", "रजत", "स्वर्ण", "हीरा"], raetsel: "{0} ने तुम्हें एक मात पहेली भेजी है 🧩", raetselGeloest: "{0} ने तुम्हारी पहेली हल कर दी", raetselFalsch: "{0} तुम्हारी पहेली हल नहीं कर पाया", vereinNeu: "{0} तुम्हारे क्लब में शामिल हुआ 🤝", vereinSieg: "तुम्हारे क्लब ने {0} को हरा दिया! 🏆", vereinNiederlage: "तुम्हारा क्लब {0} से हार गया – नया हफ़्ता, नया मौक़ा", vereinRemis: "{0} के साथ बराबरी – नया हफ़्ता, नया मुक़ाबला", arenaPlatz: "ब्लिट्ज़ एरीना ख़त्म: तुम {0}वें स्थान पर रहे! 🏆 अपने सितारे ले लो।" } };
const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const ub64 = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((t.length + 3) % 4)), c => c.charCodeAt(0));
const verbinde = (...l) => { const n = l.reduce((s, x) => s + x.length, 0), o = new Uint8Array(n); let i = 0; for (const x of l) { o.set(x, i); i += x.length; } return o; };
async function hmac(schlüssel, daten) { const k = await crypto.subtle.importKey('raw', schlüssel, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return new Uint8Array(await crypto.subtle.sign('HMAC', k, daten)); }
const txt = t => new TextEncoder().encode(t);
// RFC 8291: Nachricht für genau dieses Abo verschlüsseln (aes128gcm)
export async function verschlüssele(p256dh, auth, nachricht) {
  const ua = ub64(p256dh), geheim = ub64(auth), eigen = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', eigen.publicKey)), uaKey = await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const geteilt = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, eigen.privateKey, 256));
  const ikm = await hmac(await hmac(geheim, geteilt), verbinde(txt('WebPush: info\0'), ua, asPub, new Uint8Array([1])));
  const salz = crypto.getRandomValues(new Uint8Array(16)), prk = await hmac(salz, ikm);
  const cek = (await hmac(prk, verbinde(txt('Content-Encoding: aes128gcm\0'), new Uint8Array([1])))).slice(0, 16), nonce = (await hmac(prk, verbinde(txt('Content-Encoding: nonce\0'), new Uint8Array([1])))).slice(0, 12);
  const k = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const inhalt = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, k, verbinde(txt(nachricht), new Uint8Array([2]))));
  return verbinde(salz, new Uint8Array([0, 0, 16, 0, 65]), asPub, inhalt); }
// VAPID: kurzer Ausweis (JWT, ES256), damit der Push-Dienst weiß, dass die Nachricht von unserem Server kommt
async function vapid(env, endpoint) { const p = JSON.parse(env.VAPID_PRIVAT), k = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', d: p.d, x: p.x, y: p.y, ext: true }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const kopf = b64u(txt(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))), inhalt = b64u(txt(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'mailto:chess@wellapps.app' })));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, txt(kopf + '.' + inhalt)); return `vapid t=${kopf}.${inhalt}.${b64u(sig)}, k=${env.VAPID_OEFFENTLICH}`; }
// an alle Handys eines Spielers; art = Schlüssel in PUSHTEXT, name füllt {0}; url öffnet die App an der richtigen Stelle
async function sendePush(env, nutzer, art, name, url, tag) {
  if (!env.VAPID_PRIVAT && !env.PUSH_TEST) return 0; let n = 0;
  const abos = (await env.DB.prepare('SELECT * FROM push WHERE nutzer = ?').bind(nutzer).all()).results;
  for (const a of abos) { const t = PUSHTEXT[a.sprache] || PUSHTEXT.en, nachricht = JSON.stringify({ titel: '♞ Schach', text: (t[art] || PUSHTEXT.en[art]).replace('{0}', typeof name === 'function' ? name(t) : name), url: url || './', tag: tag || art });
    try { const body = await verschlüssele(a.p256dh, a.auth, nachricht);
      // Testmodus: nicht senden, sondern in der Datenbank ablegen (Lobby und Worker teilen sich keinen Speicher)
      if (env.PUSH_TEST) { await env.DB.prepare('CREATE TABLE IF NOT EXISTS pushtest (endpoint TEXT, body TEXT, vapid TEXT)').run(); await env.DB.prepare('INSERT INTO pushtest VALUES (?, ?, ?)').bind(a.endpoint, b64u(body), env.VAPID_PRIVAT ? await vapid(env, a.endpoint) : '').run(); n++; continue; }
      const r = await fetch(a.endpoint, { method: 'POST', headers: { authorization: await vapid(env, a.endpoint), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '86400', urgency: 'high' }, body });
      if (r.status === 404 || r.status === 410) await env.DB.prepare('DELETE FROM push WHERE endpoint = ?').bind(a.endpoint).run(); else if (r.ok) n++; } catch {} }
  return n; }
/* ---------- Fernschach: ein Zug pro Tag(en), nur unter Freunden ---------- */
const TAG = 86400000, FERNTAGE = [1, 3, 7];
async function fernLies(db, wo, ...werte) { const l = (await db.prepare(`SELECT f.*, w.name AS wn, w.figur AS wf, w.wertung AS ww, s.name AS sn, s.figur AS sf, s.wertung AS sw FROM fern f LEFT JOIN nutzer w ON w.id = f.weiss LEFT JOIN nutzer s ON s.id = f.schwarz WHERE ${wo}`).bind(...werte).all()).results;
  return l.map(f => ({ id: f.id, weiss: { id: f.weiss, name: f.wn || '?', figur: f.wf || 2, wertung: f.ww || 0 }, schwarz: { id: f.schwarz, name: f.sn || '?', figur: f.sf || 2, wertung: f.sw || 0 }, von: f.von, züge: JSON.parse(f.zuege), tage: f.tage, frist: f.frist,
    status: f.status, sieger: f.sieger, grund: f.grund, remis: f.remis, dw: f.dw, ds: f.ds, turnier: f.turnier, erstellt: f.erstellt, ende: f.ende, vname: f.variante || 'normal', seed: f.seed || 1 })); }
const fernSag = (env, an, id) => anLobby(env, '/sag', { an, nachricht: { art: 'fern', id } });
async function fernEnde(env, f, sieger, grund) { const r = await werte(env, 'f' + f.id, f.weiss, f.schwarz, sieger, grund, JSON.parse(f.zuege), 'fern', f.variante || 'normal', f.seed || 1);
  await env.DB.prepare("UPDATE fern SET status = 'ende', sieger = ?, grund = ?, remis = -1, dw = ?, ds = ?, ende = ? WHERE id = ?").bind(sieger, grund, r.dw, r.ds, Date.now(), f.id).run();
  for (const id of [f.weiss, f.schwarz]) await fernSag(env, id, f.id); if (f.turnier) await turnierPrüfe(env, f.turnier); return r; }
// stündlich (Cron) und im Test: Frist abgelaufen → wer dran war, verliert; 12 Stunden vorher Erinnerung; alte Anfragen verfallen
async function fernUhr(env) { const db = env.DB, jetzt = Date.now(); await tabellen(db);
  for (const f of (await db.prepare("SELECT * FROM fern WHERE status = 'läuft' AND frist < ?").bind(jetzt).all()).results) { const z = JSON.parse(f.zuege), am = z.length % 2, st = new Stellung(VAR(f.variante), f.seed || 1); for (const x of z) st.ziehe(x);
    const kurz = z.length < 2 && !f.turnier; await fernEnde(env, f, kurz ? -1 : nurKönig(st, am ^ 1) ? -1 : am ^ 1, kurz ? 'abbruch' : 'zeit'); }
  await db.prepare("DELETE FROM fern WHERE status = 'offen' AND frist < ?").bind(jetzt).run(); await db.prepare('DELETE FROM meldung WHERE zeit < ?').bind(jetzt - 90 * 86400000).run(); await duellUhr(env); await ligaUhr(env); await vereinUhr(env); await arenaApi(new Request('https://x/'), env, '', {}, { id: 0 }); await db.prepare("DELETE FROM raetsel WHERE status = 'offen' AND erstellt < ?").bind(jetzt - 14 * TAG).run();
  for (const f of (await db.prepare("SELECT f.*, w.name AS wn, s.name AS sn FROM fern f LEFT JOIN nutzer w ON w.id = f.weiss LEFT JOIN nutzer s ON s.id = f.schwarz WHERE f.status = 'läuft' AND f.erinnert = 0 AND f.frist < ?").bind(jetzt + 12 * 3600000).all()).results) {
    const am = JSON.parse(f.zuege).length % 2; await db.prepare('UPDATE fern SET erinnert = 1 WHERE id = ?').bind(f.id).run();
    await sendePush(env, am ? f.schwarz : f.weiss, 'frist', am ? f.wn : f.sn, './#fern=' + f.id, 'fern' + f.id); } }
async function fernApi(req, env, was, body, ich) { const db = env.DB, jetzt = Date.now();
  if (!was && req.method === 'GET') return antwort({ liste: await fernLies(db, "(f.weiss = ? OR f.schwarz = ?) AND (f.status != 'ende' OR f.ende > ?) ORDER BY f.status = 'ende', f.frist LIMIT 60", ich.id, ich.id, jetzt - 14 * TAG) });
  if (was === 'neu') { const an = await db.prepare('SELECT * FROM nutzer WHERE id = ?').bind(+body.an || 0).first(), tage = +body.tage;
    if (!an || an.id === ich.id) return fehler('unbekannt', 404); if (!FERNTAGE.includes(tage)) return fehler('tage');
    if (!(await db.prepare("SELECT 1 FROM freund WHERE a = ? AND b = ? AND status = 'ja'").bind(Math.min(ich.id, an.id), Math.max(ich.id, an.id)).first()) || await gesperrt(env, ich.id, an.id)) return fehler('freund', 403);
    if ((await db.prepare("SELECT COUNT(*) AS n FROM fern WHERE (weiss = ? OR schwarz = ?) AND status != 'ende'").bind(ich.id, ich.id).first()).n >= 30) return fehler('zuviel', 429);
    const weiss = body.farbe === 0 ? true : body.farbe === 1 ? false : Math.random() < .5, id = zufall(8), v = VAR(body.vname);
    await db.prepare("INSERT INTO fern (id, weiss, schwarz, von, zuege, tage, frist, status, erstellt, variante, seed) VALUES (?, ?, ?, ?, '[]', ?, ?, 'offen', ?, ?, ?)").bind(id, weiss ? ich.id : an.id, weiss ? an.id : ich.id, ich.id, tage, jetzt + 7 * TAG, jetzt, v, SEED(v)).run();
    await fernSag(env, an.id, id); if (!(await istDa(env, an.id))) await sendePush(env, an.id, 'fern', ich.name, './#fern=' + id, 'fern' + id);
    return antwort({ ok: true, partie: (await fernLies(db, 'f.id = ?', id))[0] }); }
  const f = await db.prepare('SELECT * FROM fern WHERE id = ?').bind(String(body.id || '')).first(), farbe = !f ? -1 : f.weiss === ich.id ? 0 : f.schwarz === ich.id ? 1 : -1;
  if (farbe < 0) return fehler('unbekannt', 404); const geg = farbe ? f.weiss : f.schwarz, fertig = async () => antwort({ ok: true, partie: (await fernLies(db, 'f.id = ?', f.id))[0] || null });
  if (f.status === 'offen') {
    if (was === 'antwort' && f.von !== ich.id && body.ja) { await db.prepare("UPDATE fern SET status = 'läuft', frist = ?, erinnert = 0 WHERE id = ? AND status = 'offen'").bind(jetzt + f.tage * TAG, f.id).run();
      await fernSag(env, geg, f.id); if (geg === f.weiss && !(await istDa(env, geg))) await sendePush(env, geg, 'dran', ich.name, './#fern=' + f.id, 'fern' + f.id); return fertig(); }
    if ((was === 'antwort' && f.von !== ich.id) || was === 'aufgeben') { await db.prepare('DELETE FROM fern WHERE id = ?').bind(f.id).run(); await fernSag(env, geg, f.id); return antwort({ ok: true, partie: null }); }
    return fehler('status', 409); }
  if (f.status !== 'läuft') return fehler('status', 409); const züge = JSON.parse(f.zuege);
  if (was === 'zug') { if (züge.length % 2 !== farbe || body.nr !== züge.length) return fehler('dran', 409);
    const st = new Stellung(VAR(f.variante), f.seed || 1); for (const z of züge) st.ziehe(z); if (!st.züge().includes(body.zug)) return fehler('zug');
    st.ziehe(body.zug); züge.push(body.zug);
    const r = await db.prepare('UPDATE fern SET zuege = ?, frist = ?, erinnert = 0, remis = CASE WHEN remis = ? THEN -1 ELSE remis END WHERE id = ? AND zuege = ?').bind(JSON.stringify(züge), jetzt + f.tage * TAG, farbe ^ 1, f.id, f.zuege).run();
    if (!r.meta.changes) return fehler('dran', 409); const e = st.ergebnis();
    if (e) await fernEnde(env, { ...f, zuege: JSON.stringify(züge) }, e.sieger, e.grund);
    else { await fernSag(env, geg, f.id); if (!(await istDa(env, geg))) await sendePush(env, geg, 'dran', ich.name, './#fern=' + f.id, 'fern' + f.id); }
    return fertig(); }
  if (was === 'remis') { if (züge.length < 2) return fehler('früh'); if (f.remis === (farbe ^ 1)) await fernEnde(env, f, -1, 'einigung');
    else { await db.prepare('UPDATE fern SET remis = ? WHERE id = ?').bind(farbe, f.id).run(); await fernSag(env, geg, f.id); } return fertig(); }
  if (was === 'remisNein') { if (f.remis === (farbe ^ 1)) { await db.prepare('UPDATE fern SET remis = -1 WHERE id = ?').bind(f.id).run(); await fernSag(env, geg, f.id); } return fertig(); }
  if (was === 'aufgeben') { const kurz = züge.length < 2 && !f.turnier; await fernEnde(env, f, kurz ? -1 : farbe ^ 1, kurz ? 'abbruch' : 'aufgabe'); return fertig(); }
  return fehler('unbekannt', 404); }

/* ---------- Eigene Rätsel: Matt in 1–3, selbst gebaut, an einen Freund; der löst es einmal ---------- */
async function rätselLies(db, wo, ...werte) { const l = (await db.prepare(`SELECT r.*, a.name AS vn, a.figur AS vf, b.name AS an_n, b.figur AS af FROM raetsel r LEFT JOIN nutzer a ON a.id = r.von LEFT JOIN nutzer b ON b.id = r.an WHERE ${wo}`).bind(...werte).all()).results;
  return l.map(r => ({ id: r.id, von: { id: r.von, name: r.vn || '?', figur: r.vf || 2 }, an: { id: r.an, name: r.an_n || '?', figur: r.af || 2 }, fen: r.fen, n: r.n, l: JSON.parse(r.l), status: r.status, erstellt: r.erstellt, ende: r.ende })); }
const rätselSag = (env, an, id) => anLobby(env, '/sag', { an, nachricht: { art: 'raetsel', id } });
/* ---------- Vereine: bis zu 30 Spieler, Wochenpunkte aller Mitglieder zählen zusammen ---------- */
const VEREIN_MAX = 30;
const vereinSag = async (env, verein, ohne, art = 'verein') => { for (const m of (await env.DB.prepare('SELECT nutzer FROM verein_mitglied WHERE verein = ?').bind(verein).all()).results) if (m.nutzer !== ohne) await anLobby(env, '/sag', { an: m.nutzer, nachricht: { art } }); };
async function vereinListe(db, woche, n = 50) { return (await db.prepare(`SELECT v.id, v.name, COUNT(m.nutzer) AS mitglieder, COALESCE(SUM(${PUNKTE}), 0) AS punkte FROM verein v JOIN verein_mitglied m ON m.verein = v.id JOIN nutzer n ON n.id = m.nutzer AND n.gesperrt = 0 LEFT JOIN woche w ON w.nutzer = m.nutzer AND w.woche = ? GROUP BY v.id ORDER BY punkte DESC, v.id LIMIT ?`).bind(woche, n).all()).results; }
// verlassen (auch beim Konto-Löschen): wer gegründet hat, gibt den Verein an das älteste Mitglied weiter; der letzte schließt ihn
async function vereinVerlassen(env, id) { const db = env.DB, m = await db.prepare('SELECT * FROM verein_mitglied WHERE nutzer = ?').bind(id).first(); if (!m) return;
  await db.prepare('DELETE FROM verein_mitglied WHERE nutzer = ?').bind(id).run(); const v = await db.prepare('SELECT * FROM verein WHERE id = ?').bind(m.verein).first(); if (!v) return;
  const rest = await db.prepare('SELECT nutzer FROM verein_mitglied WHERE verein = ? ORDER BY seit LIMIT 1').bind(v.id).first();
  if (!rest) return db.batch([db.prepare('DELETE FROM verein WHERE id = ?').bind(v.id), db.prepare('DELETE FROM verein_chat WHERE verein = ?').bind(v.id)]); if (v.ersteller === id) await db.prepare('UPDATE verein SET ersteller = ? WHERE id = ?').bind(rest.nutzer, v.id).run(); await vereinSag(env, v.id, id); }
const vereinPunkte = async (db, woche, verein) => (await db.prepare(`SELECT COALESCE(SUM(${PUNKTE}), 0) AS p FROM verein_mitglied m JOIN nutzer n ON n.id = m.nutzer AND n.gesperrt = 0 LEFT JOIN woche w ON w.nutzer = m.nutzer AND w.woche = ? WHERE m.verein = ?`).bind(woche, verein).first()).p;
const kampfVon = (db, woche, verein) => db.prepare('SELECT k.*, va.name AS an, vb.name AS bn FROM verein_kampf k LEFT JOIN verein va ON va.id = k.a LEFT JOIN verein vb ON vb.id = k.b WHERE k.woche = ? AND (k.a = ? OR k.b = ?)').bind(woche, verein, verein).first();
// stündlich (Cron): Kämpfe der letzten Woche auswerten (Push an alle Mitglieder), dann Vereine ohne Kampf in dieser Woche paaren – ähnlich stark, nicht zweimal hintereinander derselbe Gegner
// im Test nur mit den genannten Vereinen (nur) und frei wählbaren Wochen
async function vereinUhr(env, o = {}) { const db = env.DB, jetzt = Date.now(), woche = o.woche || isoWoche(jetzt), alt = o.alt || isoWoche(jetzt - 7 * TAG), nur = o.nur || null, ergebnis = [];
  for (const k of (await db.prepare('SELECT * FROM verein_kampf WHERE woche = ? AND fertig = 0').bind(alt).all()).results) { if (nur && !(nur.includes(k.a) && nur.includes(k.b))) continue;
    const pa = await vereinPunkte(db, alt, k.a), pb = await vereinPunkte(db, alt, k.b), sieger = pa > pb ? k.a : pb > pa ? k.b : -1;
    if (!(await db.prepare('UPDATE verein_kampf SET pa = ?, pb = ?, sieger = ?, fertig = 1 WHERE woche = ? AND a = ? AND fertig = 0').bind(pa, pb, sieger, alt, k.a).run()).meta.changes) continue;
    ergebnis.push({ a: k.a, b: k.b, pa, pb, sieger }); const name = async id => ((await db.prepare('SELECT name FROM verein WHERE id = ?').bind(id).first()) || { name: '?' }).name;
    for (const [ich, geg] of [[k.a, k.b], [k.b, k.a]]) { const gn = await name(geg);
      for (const m of (await db.prepare('SELECT nutzer FROM verein_mitglied WHERE verein = ?').bind(ich).all()).results) { await anLobby(env, '/sag', { an: m.nutzer, nachricht: { art: 'verein' } }); await sendePush(env, m.nutzer, sieger === ich ? 'vereinSieg' : sieger < 0 ? 'vereinRemis' : 'vereinNiederlage', gn, './#online', 'vereinKampf'); } } }
  const frei = (await db.prepare(`SELECT v.id, COALESCE((SELECT CASE WHEN k.a = v.id THEN k.pa ELSE k.pb END FROM verein_kampf k WHERE k.woche = ? AND (k.a = v.id OR k.b = v.id)), 0) AS stark,
      (SELECT CASE WHEN k.a = v.id THEN k.b ELSE k.a END FROM verein_kampf k WHERE k.woche = ? AND (k.a = v.id OR k.b = v.id)) AS letzter
    FROM verein v WHERE (SELECT COUNT(*) FROM verein_mitglied m JOIN nutzer n ON n.id = m.nutzer AND n.gesperrt = 0 WHERE m.verein = v.id) >= 2 AND NOT EXISTS (SELECT 1 FROM verein_kampf k WHERE k.woche = ? AND (k.a = v.id OR k.b = v.id)) ORDER BY stark DESC, v.id`).bind(alt, alt, woche).all()).results.filter(v => !nur || nur.includes(v.id));
  const paare = [];
  while (frei.length >= 2) { const a = frei.shift(); let j = frei.findIndex(b => b.id !== a.letzter && b.letzter !== a.id); if (j < 0) j = 0; const b = frei.splice(j, 1)[0]; paare.push([a.id, b.id]); }
  for (const [a, b] of paare) { await db.prepare('INSERT OR IGNORE INTO verein_kampf (woche, a, b) VALUES (?, ?, ?)').bind(woche, a, b).run(); for (const v of [a, b]) await vereinSag(env, v, 0); }
  if (!nur) await db.prepare('DELETE FROM verein_chat WHERE zeit < ?').bind(jetzt - 30 * TAG).run();
  return { ergebnis, paare }; }
async function vereinApi(req, env, was, body, ich) { const db = env.DB, jetzt = Date.now(), woche = isoWoche(jetzt);
  const meins = async () => { const m = await db.prepare('SELECT v.* FROM verein_mitglied m JOIN verein v ON v.id = m.verein WHERE m.nutzer = ?').bind(ich.id).first(), rang = await vereinListe(db, woche), alt = (await vereinListe(db, isoWoche(jetzt - 7 * TAG), 1))[0];
    const o = { ok: true, woche, bis: wochenEnde(jetzt), rangliste: rang, letzte: alt && alt.punkte > 0 ? alt : null, verein: null };
    if (m) { const mitglieder = (await db.prepare(`SELECT n.id, n.name, n.figur, n.wertung, COALESCE(${PUNKTE}, 0) AS punkte, mg.seit FROM verein_mitglied mg JOIN nutzer n ON n.id = mg.nutzer LEFT JOIN woche w ON w.nutzer = mg.nutzer AND w.woche = ? WHERE mg.verein = ? AND n.gesperrt = 0 ORDER BY punkte DESC, mg.seit`).bind(woche, m.id).all()).results;
      const punkte = mitglieder.reduce((a, x) => a + x.punkte, 0), platz = (await db.prepare(`SELECT COUNT(*) AS n FROM (SELECT v.id, COALESCE(SUM(${PUNKTE}), 0) AS p FROM verein v JOIN verein_mitglied m ON m.verein = v.id JOIN nutzer n ON n.id = m.nutzer AND n.gesperrt = 0 LEFT JOIN woche w ON w.nutzer = m.nutzer AND w.woche = ? GROUP BY v.id) WHERE p > ? OR (p = ? AND id < ?)`).bind(woche, punkte, punkte, m.id).first()).n + 1;
      o.verein = { id: m.id, name: m.name, code: m.code, ersteller: m.ersteller, punkte, platz, mitglieder };
      const k = await kampfVon(db, woche, m.id); if (k) { const wir = k.a === m.id; o.kampf = { gegner: { id: wir ? k.b : k.a, name: (wir ? k.bn : k.an) || '?' }, wir: punkte, die: await vereinPunkte(db, woche, wir ? k.b : k.a) }; }
      o.bilanz = (await db.prepare('SELECT k.*, va.name AS an, vb.name AS bn FROM verein_kampf k LEFT JOIN verein va ON va.id = k.a LEFT JOIN verein vb ON vb.id = k.b WHERE k.fertig = 1 AND (k.a = ? OR k.b = ?) ORDER BY k.woche DESC LIMIT 8').bind(m.id, m.id).all()).results
        .map(k => { const wir = k.a === m.id; return { woche: k.woche, gegner: (wir ? k.bn : k.an) || '?', wir: wir ? k.pa : k.pb, die: wir ? k.pb : k.pa, ergebnis: k.sieger === m.id ? 1 : k.sieger < 0 ? 0 : -1 }; }); }
    return antwort(o); };
  if (!was && req.method === 'GET') return meins();
  if (was === 'info') { const v = await db.prepare('SELECT v.id, v.name, (SELECT COUNT(*) FROM verein_mitglied m WHERE m.verein = v.id) AS mitglieder FROM verein v WHERE v.code = ?').bind(String(body.code || '').slice(0, 20)).first(); return v ? antwort({ ok: true, verein: v }) : fehler('unbekannt', 404); }
  const dabei = await db.prepare('SELECT verein FROM verein_mitglied WHERE nutzer = ?').bind(ich.id).first();
  if (was === 'neu') { const name = filtere(body.name || '').replace(/\s+/g, ' ').trim(); if (name.length < 3 || name.length > 24 || name.includes('*')) return fehler('vereinname'); if (dabei) return fehler('schonverein', 409);
    const code = zufall(5); try { await db.batch([db.prepare('INSERT INTO verein (name, klein, code, ersteller, erstellt) VALUES (?, ?, ?, ?, ?)').bind(name, name.toLowerCase(), code, ich.id, jetzt), db.prepare('INSERT INTO verein_mitglied (nutzer, verein, seit) SELECT ?, id, ? FROM verein WHERE code = ?').bind(ich.id, jetzt, code)]); }
    catch { return fehler('vereinvergeben', 409); } return meins(); }
  if (was === 'beitreten') { const v = await db.prepare('SELECT * FROM verein WHERE code = ?').bind(String(body.code || '').slice(0, 20)).first(); if (!v) return fehler('unbekannt', 404);
    if (dabei) { if (dabei.verein === v.id) return meins(); return fehler('schonverein', 409); }
    if ((await db.prepare('SELECT COUNT(*) AS n FROM verein_mitglied WHERE verein = ?').bind(v.id).first()).n >= VEREIN_MAX) return fehler('vereinvoll', 409);
    await db.prepare('INSERT INTO verein_mitglied (nutzer, verein, seit) VALUES (?, ?, ?)').bind(ich.id, v.id, jetzt).run(); await vereinSag(env, v.id, ich.id);
    if (!(await istDa(env, v.ersteller))) await sendePush(env, v.ersteller, 'vereinNeu', ich.name, './#online', 'verein'); return meins(); }
  if (was === 'verlassen') { await vereinVerlassen(env, ich.id); return meins(); }
  if (was === 'entfernen') { const v = dabei && await db.prepare('SELECT * FROM verein WHERE id = ?').bind(dabei.verein).first(), id = +body.id || 0;
    if (!v || v.ersteller !== ich.id) return fehler('nichterlaubt', 403); if (id === ich.id || !(await db.prepare('SELECT 1 FROM verein_mitglied WHERE nutzer = ? AND verein = ?').bind(id, v.id).first())) return fehler('unbekannt', 404);
    await db.prepare('DELETE FROM verein_mitglied WHERE nutzer = ?').bind(id).run(); await anLobby(env, '/sag', { an: id, nachricht: { art: 'verein' } }); await vereinSag(env, v.id, ich.id); return meins(); }
  if (was === 'chat' || was === 'chatLoeschen') { if (!dabei) return fehler('nichterlaubt', 403); const vid = dabei.verein;
    const liste = async () => antwort({ ok: true, liste: (await db.prepare('SELECT c.id, c.von, n.name, c.sticker, c.text, c.zeit FROM verein_chat c LEFT JOIN nutzer n ON n.id = c.von WHERE c.verein = ? ORDER BY c.id DESC LIMIT 60').bind(vid).all()).results.reverse(),
      ersteller: ((await db.prepare('SELECT ersteller FROM verein WHERE id = ?').bind(vid).first()) || {}).ersteller });
    if (req.method === 'GET') return liste();
    if (was === 'chatLoeschen') { const c = await db.prepare('SELECT * FROM verein_chat WHERE id = ? AND verein = ?').bind(+body.id || 0, vid).first(), v = await db.prepare('SELECT ersteller FROM verein WHERE id = ?').bind(vid).first();
      if (!c) return fehler('unbekannt', 404); if (c.von !== ich.id && v.ersteller !== ich.id) return fehler('nichterlaubt', 403);
      await db.prepare('DELETE FROM verein_chat WHERE id = ?').bind(c.id).run(); await vereinSag(env, vid, 0, 'vchat'); return liste(); }
    const st = Number.isInteger(body.sticker) && body.sticker >= 0 && body.sticker < 12 ? body.sticker : null, text = st === null ? filtere(body.text || '').trim() : null;
    if (st === null && !text) return fehler('leer');
    if ((await db.prepare('SELECT COUNT(*) AS n FROM verein_chat WHERE von = ? AND zeit > ?').bind(ich.id, jetzt - 60000).first()).n >= 15) return fehler('zuviel', 429);
    await db.prepare('INSERT INTO verein_chat (verein, von, sticker, text, zeit) VALUES (?, ?, ?, ?, ?)').bind(vid, ich.id, st, text, jetzt).run();
    await db.prepare('DELETE FROM verein_chat WHERE verein = ? AND id <= (SELECT MAX(id) - 100 FROM verein_chat WHERE verein = ?)').bind(vid, vid).run();
    await vereinSag(env, vid, ich.id, 'vchat'); return liste(); }
  return fehler('unbekannt', 404); }

async function rätselApi(req, env, was, body, ich) { const db = env.DB, jetzt = Date.now();
  if (!was && req.method === 'GET') return antwort({ liste: await rätselLies(db, "(r.von = ? OR r.an = ?) AND (r.status = 'offen' OR r.ende > ?) ORDER BY r.status != 'offen', r.erstellt DESC LIMIT 40", ich.id, ich.id, jetzt - 14 * TAG) });
  if (was === 'neu') { const an = await db.prepare('SELECT * FROM nutzer WHERE id = ?').bind(+body.an || 0).first(), fen = String(body.fen || '').slice(0, 100), n = body.n, l = body.l;
    if (!an || an.id === ich.id) return fehler('unbekannt', 404); if (!(await befreundet(env, ich.id, an.id)) || await gesperrt(env, ich.id, an.id)) return fehler('freund', 403);
    if (rätselFehler(fen)) return fehler('fen'); if (![1, 2, 3].includes(n) || !Array.isArray(l) || l.length !== 2 * n - 1 || !l.every(z => Number.isInteger(z) && z > 0 && z < 2 ** 20)) return fehler('loesung');
    if ((await db.prepare("SELECT COUNT(*) AS n FROM raetsel WHERE von = ? AND status = 'offen'").bind(ich.id).first()).n >= 20) return fehler('zuviel', 429);
    const id = zufall(8); await db.prepare("INSERT INTO raetsel (id, von, an, fen, n, l, status, erstellt) VALUES (?, ?, ?, ?, ?, ?, 'offen', ?)").bind(id, ich.id, an.id, fen, n, JSON.stringify(l), jetzt).run();
    await rätselSag(env, an.id, id); if (!(await istDa(env, an.id))) await sendePush(env, an.id, 'raetsel', ich.name, './#raetsel=' + id, 'raetsel' + id);
    return antwort({ ok: true, raetsel: (await rätselLies(db, 'r.id = ?', id))[0] }); }
  if (was === 'ergebnis') { const r = await db.prepare('SELECT * FROM raetsel WHERE id = ?').bind(String(body.id || '')).first();
    if (!r || r.an !== ich.id) return fehler('unbekannt', 404); if (typeof body.geloest !== 'boolean') return fehler('wert');
    if (!(await db.prepare("UPDATE raetsel SET status = ?, ende = ? WHERE id = ? AND status = 'offen'").bind(body.geloest ? 'geloest' : 'falsch', jetzt, r.id).run()).meta.changes) return fehler('schon', 409);
    await rätselSag(env, r.von, r.id); if (!(await istDa(env, r.von))) await sendePush(env, r.von, body.geloest ? 'raetselGeloest' : 'raetselFalsch', ich.name, './#raetsel=' + r.id, 'raetsel' + r.id);
    return antwort({ ok: true, raetsel: (await rätselLies(db, 'r.id = ?', r.id))[0] }); }
  return fehler('unbekannt', 404); }

/* ---------- Rätsel-Duell: beide lösen 3 Minuten lang dieselben Aufgaben (gleicher Seed), wann sie wollen; 48 Stunden Zeit ---------- */
const DUELLZEIT = 48 * 3600000;
async function duellLies(db, wo, ...werte) { const l = (await db.prepare(`SELECT d.*, a.name AS vn, a.figur AS vf, b.name AS an_n, b.figur AS af FROM duell d LEFT JOIN nutzer a ON a.id = d.von LEFT JOIN nutzer b ON b.id = d.an WHERE ${wo}`).bind(...werte).all()).results;
  return l.map(d => ({ id: d.id, von: { id: d.von, name: d.vn || '?', figur: d.vf || 2 }, an: { id: d.an, name: d.an_n || '?', figur: d.af || 2 }, seed: d.seed, vonWert: d.von_wert, anWert: d.an_wert, status: d.status, sieger: d.sieger, erstellt: d.erstellt, bis: d.erstellt + DUELLZEIT, ende: d.ende })); }
const duellSag = (env, an, id) => anLobby(env, '/sag', { an, nachricht: { art: 'duell', id } });
// entschieden: mehr gelöste Aufgaben gewinnt (wer nicht gespielt hat, zählt als −1); Gleichstand → −1
async function duellEnde(env, d, vw, aw) { const v = vw ?? -1, a = aw ?? -1, sieger = v > a ? d.von : a > v ? d.an : -1;
  const r = await env.DB.prepare("UPDATE duell SET status = 'ende', sieger = ?, ende = ? WHERE id = ? AND status = 'offen'").bind(sieger, Date.now(), d.id).run();
  if (r.meta.changes && sieger > 0) await wocheSieg(env.DB, sieger); return sieger; }
async function duellUhr(env) { const db = env.DB;
  for (const d of (await db.prepare("SELECT * FROM duell WHERE status = 'offen' AND erstellt < ?").bind(Date.now() - DUELLZEIT).all()).results) {
    if (d.von_wert === null && d.an_wert === null) { await db.prepare('DELETE FROM duell WHERE id = ?').bind(d.id).run(); continue; }
    await duellEnde(env, d, d.von_wert, d.an_wert); for (const id of [d.von, d.an]) await duellSag(env, id, d.id); } }
async function duellApi(req, env, was, body, ich) { const db = env.DB, jetzt = Date.now();
  if (!was && req.method === 'GET') return antwort({ liste: await duellLies(db, "(d.von = ? OR d.an = ?) AND (d.status = 'offen' OR d.ende > ?) ORDER BY d.status = 'ende', d.erstellt DESC LIMIT 40", ich.id, ich.id, jetzt - 14 * TAG) });
  if (was === 'neu') { const an = await db.prepare('SELECT * FROM nutzer WHERE id = ?').bind(+body.an || 0).first();
    if (!an || an.id === ich.id) return fehler('unbekannt', 404); if (!(await befreundet(env, ich.id, an.id)) || await gesperrt(env, ich.id, an.id)) return fehler('freund', 403);
    if ((await db.prepare("SELECT COUNT(*) AS n FROM duell WHERE (von = ? OR an = ?) AND status = 'offen'").bind(ich.id, ich.id).first()).n >= 10) return fehler('zuviel', 429);
    const id = zufall(8); await db.prepare("INSERT INTO duell (id, von, an, seed, status, erstellt) VALUES (?, ?, ?, ?, 'offen', ?)").bind(id, ich.id, an.id, 1 + Math.floor(Math.random() * 2e9), jetzt).run();
    await duellSag(env, an.id, id); if (!(await istDa(env, an.id))) await sendePush(env, an.id, 'duell', ich.name, './#duell=' + id, 'duell' + id);
    return antwort({ ok: true, duell: (await duellLies(db, 'd.id = ?', id))[0] }); }
  if (was === 'ergebnis') { const d = await db.prepare('SELECT * FROM duell WHERE id = ?').bind(String(body.id || '')).first(), wert = body.wert;
    if (!d || (d.von !== ich.id && d.an !== ich.id)) return fehler('unbekannt', 404); if (d.status !== 'offen') return fehler('status', 409);
    if (!Number.isInteger(wert) || wert < 0 || wert > 40) return fehler('wert');
    const spalte = d.von === ich.id ? 'von_wert' : 'an_wert', r = await db.prepare(`UPDATE duell SET ${spalte} = ? WHERE id = ? AND ${spalte} IS NULL`).bind(wert, d.id).run();
    if (!r.meta.changes) return fehler('schon', 409); const geg = d.von === ich.id ? d.an : d.von, vw = d.von === ich.id ? wert : d.von_wert, aw = d.an === ich.id ? wert : d.an_wert;
    if (vw !== null && aw !== null) await duellEnde(env, d, vw, aw);
    await duellSag(env, geg, d.id); if (!(await istDa(env, geg))) await sendePush(env, geg, 'duellFertig', ich.name, './#duell=' + d.id, 'duell' + d.id);
    return antwort({ ok: true, duell: (await duellLies(db, 'd.id = ?', d.id))[0] }); }
  return fehler('unbekannt', 404); }

/* ---------- Turniere unter Freunden: 3–8 Spieler, jeder gegen jeden als Fernschach ---------- */
const TURNIER_MAX = 8;
async function turnierLies(db, id) {
  const t = await db.prepare('SELECT t.*, n.name AS ename FROM turnier t LEFT JOIN nutzer n ON n.id = t.ersteller WHERE t.id = ?').bind(id).first(); if (!t) return null;
  const sp = (await db.prepare('SELECT s.nutzer, s.status, n.name, n.figur, n.wertung FROM turnier_spieler s LEFT JOIN nutzer n ON n.id = s.nutzer WHERE s.turnier = ? ORDER BY s.rowid').bind(id).all()).results;
  return { id: t.id, name: t.name, ersteller: { id: t.ersteller, name: t.ename || '?' }, tage: t.tage, vname: t.variante || 'normal', status: t.status, sieger: t.sieger, erstellt: t.erstellt, start: t.start, ende: t.ende,
    spieler: sp.map(s => ({ id: s.nutzer, name: s.name || '?', figur: s.figur || 2, wertung: s.wertung || 0, status: s.status })) }; }
// Tabelle: Sieg 1 Punkt, Remis ½; bei Gleichstand zählen die Siege, dann der direkte Vergleich
export function turnierTabelle(spieler, partien) {
  const z = new Map(spieler.filter(s => s.status === 'ja').map(s => [s.id, { id: s.id, name: s.name, figur: s.figur, punkte: 0, siege: 0, remis: 0, nieder: 0, gespielt: 0, offen: 0 }]));
  for (const p of partien) { const w = z.get(p.weiss.id), s = z.get(p.schwarz.id); if (!w || !s) continue; if (p.status !== 'ende') { w.offen++; s.offen++; continue; }
    w.gespielt++; s.gespielt++; if (p.sieger < 0) { w.punkte += .5; s.punkte += .5; w.remis++; s.remis++; } else { const g = p.sieger === 0 ? w : s, v = p.sieger === 0 ? s : w; g.punkte++; g.siege++; v.nieder++; } }
  const direkt = (a, b) => { const p = partien.find(p => p.status === 'ende' && p.sieger >= 0 && ((p.weiss.id === a.id && p.schwarz.id === b.id) || (p.weiss.id === b.id && p.schwarz.id === a.id)));
    return !p ? 0 : (p.sieger === 0 ? p.weiss.id : p.schwarz.id) === a.id ? -1 : 1; };
  return [...z.values()].sort((a, b) => b.punkte - a.punkte || b.siege - a.siege || direkt(a, b)); }
async function turnierVoll(db, id) { const t = await turnierLies(db, id); if (!t) return null; if (t.status === 'offen') return { ...t, partien: [], tabelle: [] };
  const partien = await fernLies(db, 'f.turnier = ? ORDER BY f.erstellt', id); return { ...t, partien, tabelle: turnierTabelle(t.spieler, partien) }; }
const turnierSag = async (env, t, ausser) => { for (const s of t.spieler) if (s.id !== ausser) await anLobby(env, '/sag', { an: s.id, nachricht: { art: 'turnier', id: t.id } }); };
// nach jeder beendeten Turnierpartie: sind alle fertig, steht der Sieger fest
async function turnierPrüfe(env, id) { const db = env.DB, t = await turnierVoll(db, id); if (!t || t.status !== 'läuft' || t.partien.some(p => p.status !== 'ende')) return;
  const sieger = t.tabelle.length ? t.tabelle[0].id : null;
  const r = await db.prepare("UPDATE turnier SET status = 'ende', sieger = ?, ende = ? WHERE id = ? AND status = 'läuft'").bind(sieger, Date.now(), id).run(); if (r.meta.changes) await turnierSag(env, t); }
async function turnierApi(req, env, was, body, ich) { const db = env.DB, jetzt = Date.now();
  if (!was && req.method === 'GET') { const ids = (await db.prepare("SELECT t.id FROM turnier t JOIN turnier_spieler s ON s.turnier = t.id WHERE s.nutzer = ? AND (t.status != 'ende' OR t.ende > ?) ORDER BY t.status = 'ende', t.erstellt DESC LIMIT 20").bind(ich.id, jetzt - 30 * TAG).all()).results;
    const liste = []; for (const x of ids) { const t = await turnierVoll(db, x.id); if (t) liste.push(t); } return antwort({ liste }); }
  if (was === 'neu') { const name = filtere(body.name || '').slice(0, 30).trim(), tage = +body.tage, freunde = [...new Set((Array.isArray(body.freunde) ? body.freunde : []).map(Number))].filter(id => id && id !== ich.id);
    if (!name) return fehler('turniername'); if (!FERNTAGE.includes(tage)) return fehler('tage');
    if (freunde.length < 2 || freunde.length > TURNIER_MAX - 1) return fehler('turnierzahl');
    for (const id of freunde) if (!(await befreundet(env, ich.id, id)) || await gesperrt(env, ich.id, id)) return fehler('freund', 403);
    if ((await db.prepare("SELECT COUNT(*) AS n FROM turnier WHERE ersteller = ? AND status != 'ende'").bind(ich.id).first()).n >= 5) return fehler('turnierzuviel', 429);
    const id = zufall(8);
    await db.batch([db.prepare("INSERT INTO turnier (id, name, ersteller, tage, status, erstellt, variante) VALUES (?, ?, ?, ?, 'offen', ?, ?)").bind(id, name, ich.id, tage, jetzt, VAR(body.vname)),
      db.prepare("INSERT INTO turnier_spieler VALUES (?, ?, 'ja')").bind(id, ich.id), ...freunde.map(f => db.prepare("INSERT INTO turnier_spieler VALUES (?, ?, 'eingeladen')").bind(id, f))]);
    const t = await turnierVoll(db, id); await turnierSag(env, t, ich.id);
    for (const f of freunde) if (!(await istDa(env, f))) await sendePush(env, f, 'turnierEinl', ich.name, './#turnier=' + id, 'turnier' + id);
    return antwort({ ok: true, turnier: t }); }
  const t = await turnierLies(db, String(was === 'antwort' || was === 'start' || was === 'loeschen' ? body.id || '' : was)), mich = t && t.spieler.find(s => s.id === ich.id);
  if (!t || !mich) return fehler('unbekannt', 404);
  if (req.method === 'GET') return antwort({ turnier: await turnierVoll(db, t.id) });
  if (t.status !== 'offen') return fehler('status', 409);
  if (was === 'antwort') { if (mich.status !== 'eingeladen') return fehler('status', 409);
    if (body.ja) await db.prepare("UPDATE turnier_spieler SET status = 'ja' WHERE turnier = ? AND nutzer = ?").bind(t.id, ich.id).run();
    else await db.prepare('DELETE FROM turnier_spieler WHERE turnier = ? AND nutzer = ?').bind(t.id, ich.id).run();
    await turnierSag(env, t, ich.id); return antwort({ ok: true, turnier: body.ja ? await turnierVoll(db, t.id) : null }); }
  if (t.ersteller.id !== ich.id) return fehler('ersteller', 403);
  if (was === 'loeschen') { await db.batch([db.prepare('DELETE FROM turnier_spieler WHERE turnier = ?').bind(t.id), db.prepare('DELETE FROM turnier WHERE id = ?').bind(t.id)]); await turnierSag(env, t, ich.id); return antwort({ ok: true, turnier: null }); }
  if (was === 'start') { const sp = t.spieler.filter(s => s.status === 'ja'); if (sp.length < 3) return fehler('turnierwenig');
    // jeder gegen jeden; Farben ausgeglichen (bei ungerader Zahl gleich oft Weiß und Schwarz, sonst höchstens 1 Unterschied)
    const seed = SEED(t.vname), neu = []; for (let i = 0; i < sp.length; i++) for (let j = i + 1; j < sp.length; j++) { const [w, s] = (i + j) % 2 ? [sp[j], sp[i]] : [sp[i], sp[j]];
      neu.push(db.prepare("INSERT INTO fern (id, weiss, schwarz, von, zuege, tage, frist, status, turnier, erstellt, variante, seed) VALUES (?, ?, ?, ?, '[]', ?, ?, 'läuft', ?, ?, ?, ?)").bind(zufall(8), w.id, s.id, ich.id, t.tage, jetzt + t.tage * TAG, t.id, jetzt, t.vname, seed)); }
    const r = await db.prepare("UPDATE turnier SET status = 'läuft', start = ? WHERE id = ? AND status = 'offen'").bind(jetzt, t.id).run(); if (!r.meta.changes) return fehler('status', 409);
    await db.batch([db.prepare("DELETE FROM turnier_spieler WHERE turnier = ? AND status != 'ja'").bind(t.id), ...neu]);
    await turnierSag(env, t, ich.id); for (const s of sp) if (s.id !== ich.id && !(await istDa(env, s.id))) await sendePush(env, s.id, 'turnier', t.name, './#turnier=' + t.id, 'turnier' + t.id);
    return antwort({ ok: true, turnier: await turnierVoll(db, t.id) }); }
  return fehler('unbekannt', 404); }

/* ---------- Wochen-Rangliste: Tages-Aufgabe ×3 (je Tag einmal) + bestes „Aufgaben auf Zeit“ + Online-/Fern-Siege ×2 ---------- */
// Woche nach ISO (Montag bis Sonntag, Zeit UTC), z. B. „2026-W50“
export function isoWoche(t = Date.now()) { const d = new Date(t); d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7)); // Donnerstag dieser Woche
  const j = d.getUTCFullYear(); return j + '-W' + String(Math.ceil(((d - Date.UTC(j, 0, 1)) / TAG + 1) / 7)).padStart(2, '0'); }
const wochenEnde = (t = Date.now()) => { const d = new Date(t); d.setUTCHours(0, 0, 0, 0); return d.getTime() + (7 - (d.getUTCDay() + 6) % 7) * TAG; };
const BITS = [0, 1, 2, 3, 4, 5, 6].map(i => `((w.tage >> ${i}) & 1)`).join(' + '), PUNKTE = `(3 * (${BITS}) + w.zeit + 2 * w.siege)`;
const FREUNDE_VON = `(n.id = ? OR n.id IN (SELECT CASE WHEN a = ? THEN b ELSE a END FROM freund WHERE (a = ? OR b = ?) AND status = 'ja'))`;
async function wocheListe(db, woche, ich, freunde, n = 100) { const w = freunde ? [ich, ich, ich, ich] : [];
  return (await db.prepare(`SELECT n.id, n.name, n.figur, w.tage, w.zeit, w.siege, ${PUNKTE} AS punkte FROM woche w JOIN nutzer n ON n.id = w.nutzer WHERE w.woche = ? AND n.gesperrt = 0 AND ${PUNKTE} > 0 ${freunde ? 'AND ' + FREUNDE_VON : ''} ORDER BY punkte DESC, w.siege DESC, n.klein LIMIT ${n}`).bind(woche, ...w).all()).results; }
async function wocheSieg(db, nutzer) { await db.prepare('INSERT INTO woche (woche, nutzer, siege) VALUES (?, ?, 1) ON CONFLICT (woche, nutzer) DO UPDATE SET siege = siege + 1').bind(isoWoche(), nutzer).run(); }
async function wocheApi(req, env, body, ich) { const db = env.DB, jetzt = Date.now(), woche = isoWoche(jetzt);
  if (req.method === 'POST') { const art = body.art;
    if (art === 'tag') { const bit = 1 << ((new Date(jetzt).getUTCDay() + 6) % 7); await db.prepare('INSERT INTO woche (woche, nutzer, tage) VALUES (?, ?, ?) ON CONFLICT (woche, nutzer) DO UPDATE SET tage = tage | excluded.tage').bind(woche, ich.id, bit).run(); }
    else if (art === 'zeit') { const wert = Math.round(+body.wert); if (!(wert >= 0 && wert <= 40)) return fehler('wert'); // mehr als 40 Matt-Aufgaben in 3 Minuten schafft niemand
      await db.prepare('INSERT INTO woche (woche, nutzer, zeit) VALUES (?, ?, ?) ON CONFLICT (woche, nutzer) DO UPDATE SET zeit = MAX(zeit, excluded.zeit)').bind(woche, ich.id, wert).run(); }
    else return fehler('art'); }
  const art = new URL(req.url).searchParams.get('art'), freunde = art === 'freunde', liga = await ligaIch(db, woche, ich.id), liste = art === 'liga' ? liga.liste : await wocheListe(db, woche, ich.id, freunde), letzte = (await wocheListe(db, isoWoche(jetzt - 7 * TAG), ich.id, freunde, 1))[0] || null;
  const mein = await db.prepare(`SELECT w.tage, w.zeit, w.siege, ${PUNKTE} AS punkte FROM woche w WHERE w.woche = ? AND w.nutzer = ?`).bind(woche, ich.id).first() || { tage: 0, zeit: 0, siege: 0, punkte: 0 };
  const platz = mein.punkte > 0 ? (await db.prepare(`SELECT COUNT(*) AS n FROM woche w JOIN nutzer n ON n.id = w.nutzer WHERE w.woche = ? AND n.gesperrt = 0 AND (${PUNKTE} > ? OR (${PUNKTE} = ? AND w.siege > ?))`).bind(woche, mein.punkte, mein.punkte, mein.siege).first()).n + 1 : 0;
  delete liga.liste; return antwort({ ok: true, woche, bis: wochenEnde(jetzt), liste, ich: mein, platz, liga, letzte: letzte ? { id: letzte.id, name: letzte.name, punkte: letzte.punkte } : null }); }

/* ---------- Ligen: Bronze 0, Silber 1, Gold 2, Diamant 3 – jeden Montag Auf- und Abstieg nach den Wochenpunkten ---------- */
const LIGEN = 4;
// je Liga: die besten 20 % der aktiven Spieler steigen auf (mindestens einer, ab 3 Aktiven), die schwächsten 20 % ab; wer 0 Punkte hat, steigt ab
const ligaZonen = (stufe, aktiv) => ({ auf: stufe < LIGEN - 1 && aktiv >= 3 ? Math.max(1, Math.floor(aktiv * .2)) : 0, ab: stufe > 0 && aktiv >= 3 ? Math.floor(aktiv * .2) : 0 });
async function ligaListe(db, woche, stufe, ich) {
  return (await db.prepare(`SELECT n.id, n.name, n.figur, COALESCE(w.tage, 0) AS tage, COALESCE(w.zeit, 0) AS zeit, COALESCE(w.siege, 0) AS siege, COALESCE(${PUNKTE}, 0) AS punkte FROM nutzer n LEFT JOIN liga l ON l.nutzer = n.id LEFT JOIN woche w ON w.nutzer = n.id AND w.woche = ? WHERE n.gesperrt = 0 AND COALESCE(l.stufe, 0) = ? AND (l.nutzer IS NOT NULL OR w.nutzer IS NOT NULL OR n.id = ?) ORDER BY punkte DESC, siege DESC, n.klein LIMIT 200`).bind(woche, stufe, ich).all()).results; }
const ligaStufe = async (db, id) => ((await db.prepare('SELECT stufe FROM liga WHERE nutzer = ?').bind(id).first()) || { stufe: 0 }).stufe;
// meine Liga: Stufe, Mitspieler, Zonen, Platz und der letzte Auf-/Abstieg (eine Woche lang)
async function ligaIch(db, woche, ich) { const stufe = await ligaStufe(db, ich), liste = await ligaListe(db, woche, stufe, ich), aktiv = liste.filter(n => n.punkte > 0).length, i = liste.findIndex(n => n.id === ich);
  const wechsel = await db.prepare('SELECT woche, von, nach, platz FROM liga_wechsel WHERE nutzer = ? AND zeit > ? ORDER BY zeit DESC LIMIT 1').bind(ich, Date.now() - 7 * TAG).first();
  return { stufe, ...ligaZonen(stufe, aktiv), aktiv, platz: i >= 0 && liste[i].punkte > 0 ? i + 1 : 0, wechsel: wechsel || null, liste }; }
// stündlich (Cron): wertet die letzte Woche einmal aus; im Test nur für die genannten Konten (nur)
async function ligaUhr(env, woche = isoWoche(Date.now() - 7 * TAG), nur = null) { const db = env.DB, jetzt = Date.now();
  if (!(await db.prepare('INSERT OR IGNORE INTO liga_lauf (woche, zeit) VALUES (?, ?)').bind(nur ? woche + ':' + nur.join(',') : woche, jetzt).run()).meta.changes) return [];
  const wechsel = []; // erst alle Ligen ansehen, dann schreiben – sonst würde ein Aufsteiger in der nächsten Liga noch einmal gewertet
  for (let s = 0; s < LIGEN; s++) { let l = await ligaListe(db, woche, s, 0); if (nur) l = l.filter(n => nur.includes(n.id));
    const aktiv = l.filter(n => n.punkte > 0).length, z = ligaZonen(s, aktiv);
    l.forEach((n, i) => { const nach = n.punkte <= 0 ? Math.max(0, s - 1) : i < z.auf ? s + 1 : i >= aktiv - z.ab ? s - 1 : s; if (nach !== s) wechsel.push({ id: n.id, von: s, nach, platz: i + 1 }); }); }
  for (let i = 0; i < wechsel.length; i += 40) await db.batch(wechsel.slice(i, i + 40).flatMap(w => [db.prepare('INSERT INTO liga (nutzer, stufe) VALUES (?, ?) ON CONFLICT (nutzer) DO UPDATE SET stufe = excluded.stufe').bind(w.id, w.nach),
    db.prepare('INSERT OR REPLACE INTO liga_wechsel (woche, nutzer, von, nach, platz, zeit) VALUES (?, ?, ?, ?, ?, ?)').bind(woche, w.id, w.von, w.nach, w.platz, jetzt)]));
  for (const w of wechsel) await sendePush(env, w.id, w.nach > w.von ? 'ligaAuf' : 'ligaAb', t => (t.ligen || PUSHTEXT.en.ligen)[w.nach], './#woche', 'liga');
  return wechsel; }
/* ---------- Blitz-Arena: jeden Abend 30 Minuten 3+0, wer fertig ist, bekommt sofort den nächsten Gegner ---------- */
const ARENA_STUNDE = 19, ARENA_DAUER = 30 * 60000, ARENA_ZEIT = '3+0', ARENA_STERNE = [50, 30, 20];
function berlinVersatz(t) { const p = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Berlin', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(t));
  const g = k => +p.find(x => x.type === k).value; return Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute'), g('second')) - Math.floor(t / 1000) * 1000; }
// das Fenster von heute (oder, wenn es vorbei ist, von morgen); ein Test-Fenster in arena_zeit geht vor
async function arenaFenster(db, t = Date.now()) { const test = await db.prepare('SELECT * FROM arena_zeit WHERE ende > ? ORDER BY start DESC LIMIT 1').bind(t - 2 * 3600000).first();
  if (test && t < test.ende + 3600000) return { tag: test.tag, start: test.start, ende: test.ende, offen: t >= test.start && t < test.ende, test: true };
  const heute = d => { const v = berlinVersatz(d), b = new Date(d + v), s = Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate(), ARENA_STUNDE) - v; return { tag: new Date(s + v).toISOString().slice(0, 10), start: s, ende: s + ARENA_DAUER }; };
  let f = heute(t); if (t >= f.ende) f = heute(t + 86400000); return { ...f, offen: t >= f.start && t < f.ende }; }
// Sieg 2 Punkte, ab dem dritten Sieg in Folge 4 (🔥), Remis 1, Niederlage 0
async function arenaErgebnis(env, tag, weiss, schwarz, sieger, züge) { const db = env.DB; if (züge < 2) return;
  for (const [id, c] of [[weiss, 0], [schwarz, 1]]) { const alt = await db.prepare('SELECT serie FROM arena WHERE tag = ? AND nutzer = ?').bind(tag, id).first(), serie = alt ? alt.serie : 0, sieg = sieger === c, remis = sieger < 0;
    const plus = sieg ? (serie >= 2 ? 4 : 2) : remis ? 1 : 0;
    await db.prepare('INSERT INTO arena (tag, nutzer, punkte, partien, siege, serie) VALUES (?, ?, ?, 1, ?, ?) ON CONFLICT (tag, nutzer) DO UPDATE SET punkte = punkte + excluded.punkte, partien = partien + 1, siege = siege + excluded.siege, serie = excluded.serie')
      .bind(tag, id, plus, sieg ? 1 : 0, sieg ? serie + 1 : 0).run(); } }
const arenaListe = async (db, tag, n = 50) => (await db.prepare('SELECT a.nutzer AS id, n.name, n.figur, n.wertung, a.punkte, a.partien, a.siege, a.serie, a.platz, a.sterne FROM arena a JOIN nutzer n ON n.id = a.nutzer AND n.gesperrt = 0 WHERE a.tag = ? ORDER BY a.punkte DESC, a.siege DESC, a.partien, n.klein LIMIT ?').bind(tag, n).all()).results;
// nach dem Ende einmal: Plätze 1–3 bekommen Sterne (die App holt sie ab), alle Teilnehmer einen Push mit ihrem Platz
async function arenaAbschluss(env, f) { const db = env.DB; if (Date.now() < f.ende + 3 * 60000) return; // laufende Partien dürfen noch zu Ende gehen
  if (!(await db.prepare('INSERT OR IGNORE INTO liga_lauf (woche, zeit) VALUES (?, ?)').bind('arena-' + f.tag, Date.now()).run()).meta.changes) return;
  const l = (await arenaListe(db, f.tag, 1000)).filter(x => x.partien > 0);
  for (let i = 0; i < l.length; i += 40) await db.batch(l.slice(i, i + 40).map((x, j) => db.prepare('UPDATE arena SET platz = ?, sterne = ? WHERE tag = ? AND nutzer = ?').bind(i + j + 1, x.punkte > 0 ? ARENA_STERNE[i + j] || 0 : 0, f.tag, x.id)));
  for (const [i, x] of l.slice(0, 3).entries()) if (x.punkte > 0) await sendePush(env, x.id, 'arenaPlatz', String(i + 1), './#online', 'arena'); }
async function arenaApi(req, env, was, body, ich) { const db = env.DB, jetzt = Date.now(); let f = await arenaFenster(db, jetzt);
  // das zuletzt vorbei gegangene Fenster (gestern oder ein Test-Fenster) abschließen
  const vorbei = f.offen ? null : f.test ? (jetzt >= f.ende ? f : null) : { tag: new Date(f.start - 86400000 + berlinVersatz(f.start)).toISOString().slice(0, 10), start: f.start - 86400000, ende: f.ende - 86400000 };
  if (vorbei) await arenaAbschluss(env, vorbei);
  if (was === 'abholen') { const r = (await db.prepare('SELECT COALESCE(SUM(sterne), 0) AS n FROM arena WHERE nutzer = ? AND abgeholt = 0 AND sterne > 0').bind(ich.id).first()).n;
    await db.prepare('UPDATE arena SET abgeholt = 1 WHERE nutzer = ? AND abgeholt = 0 AND sterne > 0').bind(ich.id).run(); return antwort({ ok: true, sterne: r }); }
  const tag = f.offen || !vorbei ? f.tag : vorbei.tag, liste = await arenaListe(db, f.offen ? f.tag : tag), mein = liste.find(x => x.id === ich.id) || await db.prepare('SELECT punkte, partien, siege, serie, platz, sterne FROM arena WHERE tag = ? AND nutzer = ?').bind(tag, ich.id).first() || null;
  const offen = (await db.prepare('SELECT COALESCE(SUM(sterne), 0) AS n FROM arena WHERE nutzer = ? AND abgeholt = 0 AND sterne > 0').bind(ich.id).first()).n;
  return antwort({ ok: true, fenster: { tag: f.tag, start: f.start, ende: f.ende, offen: f.offen }, zeigt: f.offen ? f.tag : tag, liste, ich: mein, platz: mein ? liste.findIndex(x => x.id === ich.id) + 1 : 0, preis: offen, zeit: ARENA_ZEIT }); }
const istDa = async (env, id) => (await (await lobby(env).fetch('https://lobby/da?ids=' + id)).json()).includes(id);
// Live-Räume nur in der EU (Jurisdiktion „eu“). Die lokale Prüfumgebung (wrangler dev, MAIL_TEST) kann das nicht nachbilden.
const EU = (env, ns) => (env.MAIL_TEST ? ns : ns.jurisdiction('eu')), PAR = env => EU(env, env.PARTIE);
const lobby = env => { const ns = EU(env, env.LOBBY); return ns.get(ns.idFromName('lobby')); };
const anLobby = (env, pfad, o) => lobby(env).fetch('https://lobby' + pfad, { method: 'POST', body: JSON.stringify(o) });

/* ---------- Schnittstelle ---------- */
async function api(req, env, pfad) {
  const db = env.DB; await tabellen(db); const jetzt = Date.now(); let body = {};
  if (req.method !== 'GET') { try { const t = await req.text(); if (t.length > 300000) return fehler('zu groß', 413); body = t ? JSON.parse(t) : {}; } catch { return fehler('kaputt'); } }

  // Neues Konto in 2 Schritten: registrieren (schickt Code an die E-Mail) → bestaetigen (legt das Konto an)
  if (pfad === 'registrieren') { const name = String(body.name || '').trim(), email = String(body.email || '').trim().toLowerCase(), geheim = String(body.geheim || '');
    if (!NAME.test(name)) return fehler('name'); if (!EMAIL.test(email) || email.length > 120) return fehler('email'); if (geheim.length < 32) return fehler('geheim'); if (body.alter !== true) return fehler('alter');
    if (await db.prepare('SELECT 1 FROM nutzer WHERE klein = ?').bind(name.toLowerCase()).first()) return fehler('vergeben', 409);
    if (await db.prepare('SELECT 1 FROM nutzer WHERE email = ?').bind(email).first()) return fehler('emailvergeben', 409);
    const salz = zufall(16);
    return codeAntwort(await neuerCode(env, body, email, 'neu', { name, salz, hash: await streck(geheim, salz), figur: [1, 2, 3, 4, 5, 6].includes(body.figur) ? body.figur : 2 })); }
  if (pfad === 'bestaetigen') { const email = String(body.email || '').trim().toLowerCase(), z = await prüfeCode(env, email, 'neu', body.code);
    if (typeof z === 'string') return fehler(z, 401); const d = JSON.parse(z.daten);
    if (await db.prepare('SELECT 1 FROM nutzer WHERE klein = ?').bind(d.name.toLowerCase()).first()) return fehler('vergeben', 409);
    if (await db.prepare('SELECT 1 FROM nutzer WHERE email = ?').bind(email).first()) return fehler('emailvergeben', 409);
    const r = await db.prepare('INSERT INTO nutzer (name, klein, email, hash, salz, einlade, wertung, figur, erstellt, zuletzt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(d.name, d.name.toLowerCase(), email, d.hash, d.salz, zufall(6), START, d.figur, jetzt, jetzt).run();
    return anmeldeAntwort(env, await db.prepare('SELECT * FROM nutzer WHERE id = ?').bind(r.meta.last_row_id).first()); }
  // Anmelden mit Name oder E-Mail
  if (pfad === 'anmelden') { const n = await suchNutzer(db, body.wer || body.name);
    if (!n) { await streck('x', 'y'); return fehler('falsch', 401); } if (!gleich(await streck(String(body.geheim || ''), n.salz), n.hash)) return fehler('falsch', 401);
    if (n.gesperrt) return fehler('gesperrt', 403);
    await db.prepare('UPDATE nutzer SET zuletzt = ? WHERE id = ?').bind(jetzt, n.id).run(); return anmeldeAntwort(env, n); }
  // Passwort vergessen: Antwort ist immer gleich – so kann niemand ausprobieren, welche Konten es gibt
  if (pfad === 'vergessen') { const n = await suchNutzer(db, body.wer); let r = { st: 'ok' }; if (n) r = await neuerCode(env, body, n.email, 'reset');
    return r.st === 'mail' ? fehler('mail', 503) : antwort({ ok: true, ...(r.test ? { test: r.test } : {}) }); }
  if (pfad === 'zuruecksetzen') { const n = await suchNutzer(db, body.wer); if (!n) return fehler('code', 401); if (n.gesperrt) return fehler('gesperrt', 403); if (String(body.geheim || '').length < 32) return fehler('geheim');
    const z = await prüfeCode(env, n.email, 'reset', body.code); if (typeof z === 'string') return fehler(z, 401);
    await db.batch([db.prepare('UPDATE nutzer SET hash = ?, zuletzt = ? WHERE id = ?').bind(await streck(body.geheim, n.salz), jetzt, n.id), db.prepare('DELETE FROM sitzung WHERE nutzer = ?').bind(n.id)]);
    return anmeldeAntwort(env, n); }

  if (pfad === 'test/push' && env.PUSH_TEST) { await db.prepare('CREATE TABLE IF NOT EXISTS pushtest (endpoint TEXT, body TEXT, vapid TEXT)').run(); const l = (await db.prepare('SELECT * FROM pushtest').all()).results; await db.prepare('DELETE FROM pushtest').run(); return antwort({ liste: l }); }
  // nur für Prüfungen: Frist einer Fernpartie verschieben und die stündliche Prüfung sofort laufen lassen
  if (pfad === 'test/frist' && (env.MAIL_TEST || (env.TEST_SCHLUESSEL && body.test === env.TEST_SCHLUESSEL))) { if (body.id) await db.prepare('UPDATE fern SET frist = ? WHERE id = ?').bind(+body.frist || 0, String(body.id)).run(); if (body.duell) await db.prepare('UPDATE duell SET erstellt = ? WHERE id = ?').bind(+body.erstellt || 0, String(body.duell)).run(); if (body.raetsel) await db.prepare('UPDATE raetsel SET erstellt = ? WHERE id = ?').bind(+body.erstellt || 0, String(body.raetsel)).run(); await fernUhr(env); return antwort({ ok: true }); }
  // nur für Prüfungen: Liga-Wechsel einer Woche für die genannten Konten auslösen (echte Konten bleiben unberührt)
  if (pfad === 'test/liga' && (env.MAIL_TEST || (env.TEST_SCHLUESSEL && body.test === env.TEST_SCHLUESSEL))) { const nur = Array.isArray(body.nur) ? body.nur.map(Number).filter(Boolean) : []; if (!nur.length) return fehler('nur');
    return antwort({ ok: true, wechsel: await ligaUhr(env, String(body.woche || isoWoche()), nur) }); }
  // nur für Prüfungen: ein Arena-Fenster ab jetzt (dauer ms) öffnen oder schließen
  if (pfad === 'test/arena' && (env.MAIL_TEST || (env.TEST_SCHLUESSEL && body.test === env.TEST_SCHLUESSEL))) { const tag = 'test-' + String(body.tag || zufall(6)).slice(0, 20), start = jetzt + (+body.ab || 0), ende = start + Math.min(+body.dauer || 60000, 3600000);
    await db.prepare('INSERT OR REPLACE INTO arena_zeit (tag, start, ende) VALUES (?, ?, ?)').bind(tag, start, ende).run(); if (body.zu) await db.prepare('UPDATE arena_zeit SET ende = ? WHERE tag = ?').bind(jetzt - 3 * 60000 - 1, tag).run();
    return antwort({ ok: true, tag, start, ende }); }
  // nur für Prüfungen: Vereinskämpfe für die genannten Vereine auswerten (alt) und paaren (woche)
  if (pfad === 'test/vereinKampf' && (env.MAIL_TEST || (env.TEST_SCHLUESSEL && body.test === env.TEST_SCHLUESSEL))) { const nur = Array.isArray(body.nur) ? body.nur.map(Number).filter(Boolean) : []; if (!nur.length) return fehler('nur');
    return antwort({ ok: true, ...(await vereinUhr(env, { nur, woche: body.woche ? String(body.woche) : undefined, alt: body.alt ? String(body.alt) : undefined })) }); }
  // nur für Prüfungen (lokal mit MAIL_TEST oder mit dem Test-Schlüssel): Konto zum Admin machen
  if (pfad === 'test/admin' && (env.MAIL_TEST || (env.TEST_SCHLUESSEL && body.test === env.TEST_SCHLUESSEL))) { await db.prepare('UPDATE nutzer SET admin = ? WHERE id = ?').bind(body.an === false ? 0 : 1, +body.id || 0).run(); return antwort({ ok: true }); }
  if (pfad === 'rangliste' && req.method === 'GET' && new URL(req.url).searchParams.get('art') !== 'freunde') {
    const l = await db.prepare('SELECT id, name, wertung, partien, figur FROM nutzer WHERE partien > 0 AND gesperrt = 0 ORDER BY wertung DESC, partien DESC LIMIT 100').all(); return antwort({ liste: l.results }); }

  // ab hier nur mit Anmeldung
  const ich = await wer(req, env); if (!ich) return fehler('anmelden', 401);
  if (jetzt - ich.zuletzt > 60000) await db.prepare('UPDATE nutzer SET zuletzt = ? WHERE id = ?').bind(jetzt, ich.id).run();

  if (pfad === 'ich') return antwort({ ich: meins(ich), einlade: ich.einlade, email: ich.email });
  // E-Mail ändern: Passwort + Code an die neue Adresse
  if (pfad === 'email') { const email = String(body.email || '').trim().toLowerCase(); if (!EMAIL.test(email) || email.length > 120) return fehler('email');
    if (!gleich(await streck(String(body.geheim || ''), ich.salz), ich.hash)) return fehler('falsch', 401);
    if (await db.prepare('SELECT 1 FROM nutzer WHERE email = ?').bind(email).first()) return fehler('emailvergeben', 409);
    return codeAntwort(await neuerCode(env, body, email, 'aendern', { id: ich.id })); }
  if (pfad === 'emailok') { const email = String(body.email || '').trim().toLowerCase(), z = await prüfeCode(env, email, 'aendern', body.code); if (typeof z === 'string') return fehler(z, 401);
    if (JSON.parse(z.daten).id !== ich.id) return fehler('code', 401); if (await db.prepare('SELECT 1 FROM nutzer WHERE email = ?').bind(email).first()) return fehler('emailvergeben', 409);
    await db.prepare('UPDATE nutzer SET email = ? WHERE id = ?').bind(email, ich.id).run(); return antwort({ ok: true, email }); }
  if (pfad === 'abmelden') { if (body.endpoint) await db.prepare('DELETE FROM push WHERE endpoint = ? AND nutzer = ?').bind(String(body.endpoint), ich.id).run(); await db.prepare('DELETE FROM sitzung WHERE schluessel = ?').bind(await sha((req.headers.get('authorization') || '').replace(/^Bearer /, ''))).run(); return antwort({ ok: true }); }
  if (pfad === 'passwort') { if (!gleich(await streck(String(body.alt || ''), ich.salz), ich.hash)) return fehler('falsch', 401); if (String(body.geheim || '').length < 32) return fehler('geheim');
    await db.prepare('UPDATE nutzer SET hash = ? WHERE id = ?').bind(await streck(body.geheim, ich.salz), ich.id).run(); return antwort({ ok: true }); }
  if (pfad === 'push') { const abo = body.abo || {}, ep = String(abo.endpoint || body.endpoint || '');
    if (req.method === 'DELETE') { await db.prepare('DELETE FROM push WHERE endpoint = ? AND nutzer = ?').bind(ep, ich.id).run(); return antwort({ ok: true }); }
    if (!/^https:\/\/[^\s]{10,500}$/.test(ep) || !abo.keys || !/^[\w-]{80,100}$/.test(abo.keys.p256dh || '') || !/^[\w-]{16,30}$/.test(abo.keys.auth || '')) return fehler('abo');
    const sprache = PUSHTEXT[body.sprache] ? body.sprache : 'en';
    await db.batch([db.prepare('INSERT OR REPLACE INTO push VALUES (?, ?, ?, ?, ?, ?)').bind(ep, ich.id, abo.keys.p256dh, abo.keys.auth, sprache, jetzt),
      db.prepare('DELETE FROM push WHERE nutzer = ? AND endpoint NOT IN (SELECT endpoint FROM push WHERE nutzer = ? ORDER BY erstellt DESC LIMIT 5)').bind(ich.id, ich.id)]);
    return antwort({ ok: true }); }
  if (pfad === 'fern' || pfad.startsWith('fern/')) return fernApi(req, env, pfad.slice(5), body, ich);
  if (pfad === 'turnier' || pfad.startsWith('turnier/')) return turnierApi(req, env, pfad.slice(8), body, ich);
  if (pfad === 'duell' || pfad.startsWith('duell/')) return duellApi(req, env, pfad.slice(6), body, ich);
  if (pfad === 'raetsel' || pfad.startsWith('raetsel/')) return rätselApi(req, env, pfad.slice(8), body, ich);
  if (pfad === 'woche') return wocheApi(req, env, body, ich);
  if (pfad === 'arena' || pfad.startsWith('arena/')) return arenaApi(req, env, pfad.slice(6), body, ich);
  if (pfad === 'verein' || pfad.startsWith('verein/')) return vereinApi(req, env, pfad.slice(7), body, ich);
  if (pfad === 'figur') { if (![1, 2, 3, 4, 5, 6].includes(body.figur)) return fehler('figur'); await db.prepare('UPDATE nutzer SET figur = ? WHERE id = ?').bind(body.figur, ich.id).run(); return antwort({ ok: true }); }
  if (pfad === 'konto' && req.method === 'DELETE') { if (!gleich(await streck(String(body.geheim || ''), ich.salz), ich.hash)) return fehler('falsch', 401);
    await vereinVerlassen(env, ich.id); await db.prepare('DELETE FROM verein_chat WHERE von = ?').bind(ich.id).run(); await db.prepare('DELETE FROM arena WHERE nutzer = ?').bind(ich.id).run(); const turniere = (await db.prepare('SELECT turnier FROM turnier_spieler WHERE nutzer = ?').bind(ich.id).all()).results.map(x => x.turnier);
    await db.batch([db.prepare('DELETE FROM turnier_spieler WHERE nutzer = ?').bind(ich.id), db.prepare('DELETE FROM woche WHERE nutzer = ?').bind(ich.id), db.prepare('DELETE FROM duell WHERE von = ? OR an = ?').bind(ich.id, ich.id), db.prepare('DELETE FROM liga WHERE nutzer = ?').bind(ich.id), db.prepare('DELETE FROM raetsel WHERE von = ? OR an = ?').bind(ich.id, ich.id), db.prepare('DELETE FROM liga_wechsel WHERE nutzer = ?').bind(ich.id),
      db.prepare("DELETE FROM turnier_spieler WHERE turnier IN (SELECT id FROM turnier WHERE ersteller = ? AND status = 'offen')").bind(ich.id), db.prepare("DELETE FROM turnier WHERE ersteller = ? AND status = 'offen'").bind(ich.id)]);
    await db.batch([db.prepare('DELETE FROM sitzung WHERE nutzer = ?').bind(ich.id), db.prepare('DELETE FROM freund WHERE a = ? OR b = ?').bind(ich.id, ich.id), db.prepare('DELETE FROM sperre WHERE von = ? OR an = ?').bind(ich.id, ich.id),
      db.prepare('DELETE FROM partie WHERE weiss = ? OR schwarz = ?').bind(ich.id, ich.id), db.prepare('DELETE FROM meldung WHERE von = ?').bind(ich.id), db.prepare('DELETE FROM mailcode WHERE email = ?').bind(ich.email), db.prepare('DELETE FROM push WHERE nutzer = ?').bind(ich.id), db.prepare('DELETE FROM fern WHERE weiss = ? OR schwarz = ?').bind(ich.id, ich.id), db.prepare('DELETE FROM nutzer WHERE id = ?').bind(ich.id)]);
    for (const t of turniere) await turnierPrüfe(env, t); // ohne seine Partien kann ein Turnier jetzt fertig sein
    await anLobby(env, '/weg', { id: ich.id }); return antwort({ ok: true }); }
  // Auskunft (Art. 15/20 DSGVO): alle eigenen Daten, ohne Passwort-Prüfwert, Salz und Anmelde-Schlüssel
  if (pfad === 'meineDaten') { const id = ich.id, alle = async (sql, ...b) => (await db.prepare(sql).bind(...b).all()).results, { hash, salz, ...konto } = ich;
    if (konto.sicherung) try { konto.sicherung = JSON.parse(konto.sicherung); } catch {}
    return antwort({ stand: new Date().toISOString(), konto,
      freunde: await alle('SELECT f.a, f.b, f.status, f.erstellt, n.name FROM freund f LEFT JOIN nutzer n ON n.id = (CASE WHEN f.a = ? THEN f.b ELSE f.a END) WHERE f.a = ? OR f.b = ?', id, id, id),
      blockiert: await alle('SELECT s.an, n.name FROM sperre s LEFT JOIN nutzer n ON n.id = s.an WHERE s.von = ?', id),
      partien: await alle('SELECT * FROM partie WHERE weiss = ? OR schwarz = ? ORDER BY ende', id, id), fernschach: await alle('SELECT * FROM fern WHERE weiss = ? OR schwarz = ?', id, id),
      turniere: await alle('SELECT t.*, s.status AS mein_status FROM turnier_spieler s JOIN turnier t ON t.id = s.turnier WHERE s.nutzer = ?', id),
      duelle: await alle('SELECT * FROM duell WHERE von = ? OR an = ?', id, id), raetsel: await alle('SELECT * FROM raetsel WHERE von = ? OR an = ?', id, id),
      woche: await alle('SELECT * FROM woche WHERE nutzer = ?', id), liga: await alle('SELECT * FROM liga WHERE nutzer = ?', id), ligaWechsel: await alle('SELECT * FROM liga_wechsel WHERE nutzer = ?', id),
      verein: await alle('SELECT m.seit, v.name, v.ersteller FROM verein_mitglied m JOIN verein v ON v.id = m.verein WHERE m.nutzer = ?', id),
      vereinChat: await alle('SELECT verein, sticker, text, zeit FROM verein_chat WHERE von = ?', id), arena: await alle('SELECT * FROM arena WHERE nutzer = ?', id),
      meldungen: await alle('SELECT an, partie, text, zeit FROM meldung WHERE von = ?', id), benachrichtigungen: await alle('SELECT endpoint, sprache, erstellt FROM push WHERE nutzer = ?', id) }); }
  if (pfad === 'sicherung') { if (req.method === 'PUT') { const t = JSON.stringify(body.daten || {}); if (t.length > 200000) return fehler('zu groß', 413); await db.prepare('UPDATE nutzer SET sicherung = ? WHERE id = ?').bind(t, ich.id).run(); return antwort({ ok: true }); }
    return antwort({ sicherung: ich.sicherung ? JSON.parse(ich.sicherung) : null }); }

  if (pfad === 'suche') { const q = String(new URL(req.url).searchParams.get('name') || '').toLowerCase().replace(/[%_]/g, ''); if (q.length < 2) return antwort({ liste: [] });
    const l = await db.prepare('SELECT id, name, wertung, partien, figur FROM nutzer WHERE klein LIKE ? AND id != ? AND gesperrt = 0 ORDER BY klein = ? DESC, partien DESC LIMIT 10').bind(q + '%', ich.id, q).all(); return antwort({ liste: l.results }); }
  if (pfad === 'freunde') {
    const roh = (await db.prepare(`SELECT n.id, n.name, n.wertung, n.partien, n.figur, n.zuletzt, f.status, f.a, f.b FROM freund f JOIN nutzer n ON n.id = CASE WHEN f.a = ? THEN f.b ELSE f.a END WHERE f.a = ? OR f.b = ?`).bind(ich.id, ich.id, ich.id).all()).results;
    const da = await (await lobby(env).fetch('https://lobby/da?ids=' + roh.map(x => x.id).join(','))).json(), spielt = {};
    for (const p of await (await lobby(env).fetch('https://lobby/laeuft')).json()) { spielt[p.weiss.id] = p.id; spielt[p.schwarz.id] = p.id; }
    return antwort({ liste: roh.map(x => ({ id: x.id, name: x.name, wertung: x.wertung, partien: x.partien, figur: x.figur, zuletzt: x.zuletzt, da: da.includes(x.id), spielt: spielt[x.id] || null, status: x.status === 'ja' ? 'ja' : x.status === String(ich.id) ? 'gefragt' : 'anfrage' })), einlade: ich.einlade }); }
  if (pfad === 'freund') { // anfragen (name) / per Einladungscode (code) / annehmen, ablehnen, entfernen (id)
    let an = null;
    if (body.code) { an = await db.prepare('SELECT * FROM nutzer WHERE einlade = ?').bind(String(body.code)).first(); if (!an) return fehler('code', 404); }
    else if (body.name) { an = await db.prepare('SELECT * FROM nutzer WHERE klein = ?').bind(String(body.name).toLowerCase()).first(); if (!an) return fehler('unbekannt', 404); }
    else if (body.id) an = await db.prepare('SELECT * FROM nutzer WHERE id = ?').bind(+body.id).first();
    if (!an || an.id === ich.id) return fehler('unbekannt', 404);
    const a = Math.min(ich.id, an.id), b = Math.max(ich.id, an.id), alt = await db.prepare('SELECT * FROM freund WHERE a = ? AND b = ?').bind(a, b).first();
    if (body.tun === 'entfernen' || body.tun === 'ablehnen') { await db.prepare('DELETE FROM freund WHERE a = ? AND b = ?').bind(a, b).run(); return antwort({ ok: true }); }
    if (await gesperrt(env, ich.id, an.id)) return fehler('gesperrt', 403);
    // Code, Annehmen oder Gegenanfrage ⇒ Freunde; sonst offene Anfrage (status = Id dessen, der gefragt hat)
    const ja = body.code || (alt && alt.status === String(an.id)) || (alt && alt.status === 'ja');
    await db.prepare('INSERT OR REPLACE INTO freund VALUES (?, ?, ?, ?)').bind(a, b, ja ? 'ja' : String(ich.id), jetzt).run();
    await anLobby(env, '/sag', { an: an.id, nachricht: { art: ja ? 'freund' : 'anfrage', von: öffentlich(ich) } });
    if (!ja && !(await istDa(env, an.id))) await sendePush(env, an.id, 'anfrage', ich.name, './#online', 'anfrage' + ich.id);
    return antwort({ ok: true, freund: öffentlich(an), status: ja ? 'ja' : 'offen' }); }
  if (pfad === 'sperren') { const an = +body.id; if (!an || an === ich.id) return fehler('unbekannt');
    await db.batch([db.prepare('INSERT OR IGNORE INTO sperre VALUES (?, ?)').bind(ich.id, an), db.prepare('DELETE FROM freund WHERE a = ? AND b = ?').bind(Math.min(ich.id, an), Math.max(ich.id, an))]); return antwort({ ok: true }); }
  if (pfad === 'melden') { const text = String(body.text || '').slice(0, 2000), an = await db.prepare('SELECT name FROM nutzer WHERE id = ?').bind(+body.id || 0).first();
    await db.prepare('INSERT INTO meldung (von, an, partie, text, zeit) VALUES (?, ?, ?, ?, ?)').bind(ich.id, +body.id || 0, String(body.partie || '').slice(0, 40), text, jetzt).run();
    // Hinweis-Mail an die Admins (höchstens eine je Meldung; schlägt sie fehl, bleibt die Meldung trotzdem gespeichert)
    // keine Mail bei Prüfungen (lokal MAIL_TEST oder Anfrage mit dem Test-Schlüssel) – sonst bekämen echte Admins Test-Meldungen
    if (!env.MAIL_TEST && !(env.TEST_SCHLUESSEL && body.test === env.TEST_SCHLUESSEL)) { const admins = (await db.prepare('SELECT email FROM nutzer WHERE admin = 1').all()).results;
      for (const a of admins) { try { await sendeText(env, a.email, `Schach: neue Meldung über ${an ? an.name : '?'}`, `${ich.name} hat ${an ? an.name : '?'} gemeldet.\n\n${text}\n\nAnsehen: App → Online → Meldungen (Admin)`); } catch {} } }
    return antwort({ ok: true }); }
  // Admin: Meldungen ansehen, erledigen, Spieler sperren/entsperren
  if (pfad.startsWith('admin/')) { if (!ich.admin) return fehler('admin', 403); const was = pfad.slice(6);
    if (was === 'meldungen') { const l = await db.prepare('SELECT m.*, a.name AS vname, b.name AS aname, b.gesperrt AS agesperrt FROM meldung m LEFT JOIN nutzer a ON a.id = m.von LEFT JOIN nutzer b ON b.id = m.an ORDER BY m.zeit DESC LIMIT 100').all();
      return antwort({ liste: l.results.map(m => ({ id: m.id, von: { id: m.von, name: m.vname || '?' }, an: { id: m.an, name: m.aname || '?', gesperrt: !!m.agesperrt }, text: m.text, zeit: m.zeit })) }); }
    if (was === 'erledigt') { await db.prepare('DELETE FROM meldung WHERE id = ?').bind(+body.id || 0).run(); return antwort({ ok: true }); }
    if (was === 'gesperrt') { const l = await db.prepare('SELECT id, name, wertung, partien, figur FROM nutzer WHERE gesperrt = 1 ORDER BY klein').all(); return antwort({ liste: l.results }); }
    if (was === 'sperren') { const id = +body.id || 0; if (!id || id === ich.id) return fehler('unbekannt');
      if (body.an === false) { await db.prepare('UPDATE nutzer SET gesperrt = 0 WHERE id = ?').bind(id).run(); return antwort({ ok: true }); }
      await db.batch([db.prepare('UPDATE nutzer SET gesperrt = 1 WHERE id = ? AND admin = 0').bind(id), db.prepare('DELETE FROM sitzung WHERE nutzer = ?').bind(id)]);
      await anLobby(env, '/weg', { id }); return antwort({ ok: true }); }
    return fehler('unbekannt', 404); }
  if (pfad === 'rangliste') { const l = await db.prepare(`SELECT id, name, wertung, partien, figur FROM nutzer WHERE id = ? OR id IN (SELECT CASE WHEN a = ? THEN b ELSE a END FROM freund WHERE (a = ? OR b = ?) AND status = 'ja') ORDER BY wertung DESC`).bind(ich.id, ich.id, ich.id, ich.id).all(); return antwort({ liste: l.results }); }
  if (pfad === 'platz') { const r = await db.prepare('SELECT COUNT(*) AS n FROM nutzer WHERE partien > 0 AND gesperrt = 0 AND wertung > ?').bind(ich.wertung).first(); return antwort({ platz: ich.partien ? r.n + 1 : 0 }); }
  if (pfad === 'partien') { const l = await db.prepare(`SELECT p.*, w.name AS wname, s.name AS sname FROM partie p LEFT JOIN nutzer w ON w.id = p.weiss LEFT JOIN nutzer s ON s.id = p.schwarz WHERE p.weiss = ? OR p.schwarz = ? ORDER BY p.ende DESC LIMIT 30`).bind(ich.id, ich.id).all();
    return antwort({ liste: l.results.map(p => ({ id: p.id, weiss: p.weiss, schwarz: p.schwarz, wname: p.wname || '?', sname: p.sname || '?', sieger: p.sieger, grund: p.grund, züge: JSON.parse(p.zuege), zeit: p.zeit, dw: p.dw, ds: p.ds, ende: p.ende, vname: p.variante || 'normal', seed: p.seed || 1 })) }); }
  if (pfad === 'bilanz') { const l = await db.prepare(`SELECT CASE WHEN weiss = ? THEN schwarz ELSE weiss END AS gegner, SUM(CASE WHEN sieger = -1 THEN 0 WHEN (sieger = 0 AND weiss = ?) OR (sieger = 1 AND schwarz = ?) THEN 1 ELSE 0 END) AS s,
      SUM(CASE WHEN sieger = -1 THEN 1 ELSE 0 END) AS r, COUNT(*) AS n FROM partie WHERE weiss = ? OR schwarz = ? GROUP BY gegner`).bind(ich.id, ich.id, ich.id, ich.id, ich.id).all();
    return antwort({ liste: l.results.map(x => ({ id: x.gegner, sieg: x.s, remis: x.r, niederlage: x.n - x.s - x.r })) }); }
  // Spielerprofil: öffentliche Angaben, Wertungsverlauf, letzte Partien, Bilanz mit mir, Woche, Erfolge
  if (pfad.startsWith('spieler/')) { const id = +pfad.slice(8) || 0, n = await db.prepare('SELECT * FROM nutzer WHERE id = ? AND gesperrt = 0').bind(id).first(); if (!n) return fehler('unbekannt', 404);
    const roh = (await db.prepare(`SELECT p.*, w.name AS wname, s.name AS sname FROM partie p LEFT JOIN nutzer w ON w.id = p.weiss LEFT JOIN nutzer s ON s.id = p.schwarz WHERE p.weiss = ? OR p.schwarz = ? ORDER BY p.ende DESC LIMIT 50`).bind(id, id).all()).results;
    // Verlauf rückwärts aus der heutigen Wertung: vor jeder Partie war sie um deren Änderung kleiner
    let w = n.wertung; const verlauf = [{ w, t: Date.now() }]; for (const p of roh) { if ((p.variante || 'normal') !== 'normal') continue; w -= p.weiss === id ? p.dw : p.ds; verlauf.push({ w, t: p.ende }); } verlauf.reverse();
    const b = await db.prepare(`SELECT SUM(CASE WHEN sieger >= 0 AND ((sieger = 0 AND weiss = ?) OR (sieger = 1 AND schwarz = ?)) THEN 1 ELSE 0 END) AS s, SUM(CASE WHEN sieger = -1 THEN 1 ELSE 0 END) AS r, COUNT(*) AS n FROM partie WHERE (weiss = ? AND schwarz = ?) OR (weiss = ? AND schwarz = ?)`).bind(ich.id, ich.id, ich.id, id, id, ich.id).first();
    const fr = id === ich.id ? 'ich' : (await db.prepare('SELECT status FROM freund WHERE a = ? AND b = ?').bind(Math.min(ich.id, id), Math.max(ich.id, id)).first() || {}).status;
    const wo = await db.prepare(`SELECT w.tage, w.zeit, w.siege, ${PUNKTE} AS punkte FROM woche w WHERE w.woche = ? AND w.nutzer = ?`).bind(isoWoche(), id).first();
    let erfolge = {}; try { erfolge = (JSON.parse(n.sicherung || '{}') || {}).erfolge || {}; } catch {}
    return antwort({ spieler: { ...öffentlich(n), erstellt: n.erstellt, zuletzt: n.zuletzt }, verlauf, partien: roh.slice(0, 10).map(p => ({ id: p.id, weiss: p.weiss, schwarz: p.schwarz, wname: p.wname || '?', sname: p.sname || '?', sieger: p.sieger, grund: p.grund, züge: JSON.parse(p.zuege), zeit: p.zeit, dw: p.dw, ds: p.ds, ende: p.ende, vname: p.variante || 'normal', seed: p.seed || 1 })),
      bilanz: { sieg: b.s || 0, remis: b.r || 0, niederlage: (b.n || 0) - (b.s || 0) - (b.r || 0) }, freund: fr === 'ja' || fr === 'ich' ? fr : fr ? (fr === String(ich.id) ? 'gefragt' : 'anfrage') : null,
      spielt: fr === 'ja' ? ((await (await lobby(env).fetch('https://lobby/laeuft')).json()).find(p => p.weiss.id === id || p.schwarz.id === id) || {}).id || null : null,
      woche: wo ? wo.punkte : 0, liga: await ligaStufe(db, id), verein: ((await db.prepare('SELECT v.name FROM verein_mitglied m JOIN verein v ON v.id = m.verein WHERE m.nutzer = ?').bind(id).first()) || {}).name || null, erfolge: Object.keys(erfolge).filter(k => typeof k === 'string' && k.length < 20).slice(0, 50) }); }
  return fehler('unbekannt', 404);
}

export default {
  async scheduled(ev, env, ctx) { ctx.waitUntil(fernUhr(env)); },
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { headers: KOPF });
    try {
      if (url.pathname.startsWith('/api/')) return await api(req, env, url.pathname.slice(5));
      if (url.pathname === '/ws' || url.pathname.startsWith('/ws/partie/')) {
        if (req.headers.get('upgrade') !== 'websocket') return fehler('websocket', 426);
        await tabellen(env.DB); const ich = await wer(req, env); if (!ich) return fehler('anmelden', 401);
        const h = new Headers(req.headers); h.set('x-nutzer', JSON.stringify(öffentlich(ich)));
        const ziel = url.pathname === '/ws' ? lobby(env) : PAR(env).get(PAR(env).idFromName(url.pathname.slice(11)));
        return ziel.fetch(new Request(req, { headers: h }));
      }
      if (url.pathname === '/') return new Response('Schach-Server läuft.', { headers: { ...KOPF, 'content-type': 'text/plain; charset=utf-8' } });
      return fehler('unbekannt', 404);
    } catch (e) { return fehler('server: ' + (e && e.message), 500); }
  }
};

/* ---------- Lobby: wer ist da, Einladungen, Gegnersuche ---------- */
export class Lobby {
  constructor(state, env) { this.state = state; this.env = env; this.einl = null; state.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); }
  socks(id) { return this.state.getWebSockets('n' + id); }
  sag(id, o) { const t = JSON.stringify(o); for (const ws of this.socks(id)) { try { ws.send(t); } catch {} } }
  da(id) { return this.socks(id).length > 0; }
  async einladungen() { if (!this.einl) this.einl = (await this.state.storage.get('einl')) || []; const jetzt = Date.now(); this.einl = this.einl.filter(e => jetzt - e.seit < 24 * 3600e3); return this.einl; }
  async merke() { await this.state.storage.put('einl', this.einl); }
  // laufende Live-Partien (für „Zuschauen“): älter als 4 Stunden = vergessen
  async läuft() { if (!this.lf) this.lf = (await this.state.storage.get('läuft')) || {}; const alt = Date.now() - 4 * 3600e3; for (const [k, v] of Object.entries(this.lf)) if (v.seit < alt) delete this.lf[k]; return this.lf; }
  async merkeLäuft() { await this.state.storage.put('läuft', this.lf); }
  // Freunde, die gerade in der App sind, erfahren: jemand spielt (oder nicht mehr)
  async sagFreunden(ids) { for (const id of ids) { const fr = (await this.env.DB.prepare("SELECT CASE WHEN a = ? THEN b ELSE a END AS f FROM freund WHERE (a = ? OR b = ?) AND status = 'ja'").bind(id, id, id).all()).results;
    for (const f of fr) if (this.da(f.f)) this.sag(f.f, { art: 'spielt', id }); } }
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/da') return Response.json((url.searchParams.get('ids') || '').split(',').filter(Boolean).map(Number).filter(id => this.da(id)));
    if (url.pathname === '/sag') { const o = await req.json(); this.sag(o.an, o.nachricht); return Response.json({ ok: true }); }
    if (url.pathname === '/laeuft') { const l = await this.läuft(); if (req.method === 'POST') { const o = await req.json(); l[o.id] = o; await this.merkeLäuft(); await this.sagFreunden([o.weiss.id, o.schwarz.id]); } return Response.json(Object.values(l)); }
    if (url.pathname === '/ende') { const o = await req.json(), l = await this.läuft(), p = l[o.id]; if (p) { delete l[o.id]; await this.merkeLäuft(); await this.sagFreunden([p.weiss.id, p.schwarz.id]); } return Response.json({ ok: true }); }
    if (url.pathname === '/arena') { this.arenaSag(); return Response.json({ ok: true }); }
    if (url.pathname === '/weg') { const o = await req.json(); for (const ws of this.socks(o.id)) ws.close(1000, 'weg'); const l = await this.einladungen(); this.einl = l.filter(e => e.von.id !== o.id && e.an !== o.id); await this.merke(); return Response.json({ ok: true }); }
    const ich = JSON.parse(req.headers.get('x-nutzer')), paar = new WebSocketPair();
    this.state.acceptWebSocket(paar[1], ['n' + ich.id]); paar[1].serializeAttachment({ ich });
    const offen = (await this.einladungen()).filter(e => e.an === ich.id || e.von.id === ich.id);
    paar[1].send(JSON.stringify({ art: 'hallo', einladungen: offen }));
    return new Response(null, { status: 101, webSocket: paar[0] });
  }
  async webSocketMessage(ws, roh) {
    let m; try { m = JSON.parse(roh); } catch { return; } const { ich } = ws.deserializeAttachment(), env = this.env;
    if (m.art === 'ping') return ws.send('{"art":"pong"}');
    if (m.art === 'einladen') { const an = +m.an; if (!ZEITEN.includes(m.zeit) || !an || an === ich.id) return;
      if (!(await befreundet(env, ich.id, an)) || (await gesperrt(env, ich.id, an))) return ws.send(JSON.stringify({ art: 'fehler', text: 'keinFreund' }));
      const l = await this.einladungen(), neu = { nr: zufall(6), von: ich, an, zeit: m.zeit, farbe: [0, 1].includes(m.farbe) ? m.farbe : -1, vname: VAR(m.vname), seit: Date.now() };
      this.einl = l.filter(x => !(x.von.id === ich.id && x.an === an)).concat([neu]); await this.merke(); this.sag(an, { art: 'einladung', e: neu });
      if (!this.da(an)) await sendePush(env, an, 'einladung', ich.name, './#online', 'einladung' + ich.id); this.sag(ich.id, { art: 'eingeladen', e: neu }); return; }
    if (m.art === 'annehmen' || m.art === 'ablehnen' || m.art === 'zurückziehen') { const l = await this.einladungen(), e = l.find(x => x.nr === m.nr); if (!e) return ws.send(JSON.stringify({ art: 'fehler', text: 'weg' }));
      if ((m.art === 'zurückziehen' ? e.von.id : e.an) !== ich.id) return;
      if (m.art === 'annehmen' && !this.da(e.von.id)) return ws.send(JSON.stringify({ art: 'fehler', text: 'nichtDa', name: e.von.name }));
      this.einl = l.filter(x => x !== e); await this.merke();
      if (m.art !== 'annehmen') { this.sag(e.von.id, { art: 'abgelehnt', nr: e.nr, von: ich }); this.sag(e.an, { art: 'abgelehnt', nr: e.nr, von: ich }); return; }
      const frisch = await this.env.DB.prepare('SELECT * FROM nutzer WHERE id = ?').bind(e.von.id).first(); if (!frisch) return;
      const weissIstEinlader = e.farbe === 0 ? true : e.farbe === 1 ? false : Math.random() < .5;
      await this.starte(weissIstEinlader ? öffentlich(frisch) : ich, weissIstEinlader ? ich : öffentlich(frisch), e.zeit, true, e.vname || 'normal'); return; }
    if (m.art === 'suchen') { if (!ZEITEN.includes(m.zeit)) return; ws.serializeAttachment({ ich, sucht: { zeit: m.zeit, seit: Date.now() }, lebt: Date.now() }); ws.send(JSON.stringify({ art: 'sucht' })); await this.paare(); return; }
    if (m.art === 'abbrechen') { ws.serializeAttachment({ ich }); ws.send(JSON.stringify({ art: 'abgebrochen' })); return; }
    if (m.art === 'arenaRein') { const f = await arenaFenster(env.DB); if (!f.offen) return ws.send(JSON.stringify({ art: 'arenaZu' })); const a = ws.deserializeAttachment() || {};
      ws.serializeAttachment({ ich, arena: { tag: f.tag, seit: Date.now(), letzter: m.letzter || 0 }, lebt: Date.now() }); ws.send(JSON.stringify({ art: 'arenaWartet', tag: f.tag })); await this.paareArena(); return; }
    if (m.art === 'arenaRaus') { ws.serializeAttachment({ ich }); ws.send(JSON.stringify({ art: 'arenaPause' })); return; }
  }
  // lebt noch? Das Handy schickt alle 10 s „ping“ – wer 30 s still ist, hat die Verbindung verloren (z. B. App im Hintergrund abgeschossen)
  lebt(ws, jetzt) { const t = this.state.getWebSocketAutoResponseTimestamp(ws), a = ws.deserializeAttachment() || {}; return Math.max(t ? t.getTime() : 0, a.lebt || 0) > jetzt - 30000; }
  // Gegnersuche: gleiche Bedenkzeit, Wertungsabstand wächst mit der Wartezeit
  async paare() {
    const jetzt = Date.now(), alle = this.state.getWebSockets().map(ws => ({ ws, a: ws.deserializeAttachment() })).filter(x => x.a && x.a.sucht);
    for (const x of alle) if (!this.lebt(x.ws, jetzt)) { try { x.ws.close(1000, 'still'); } catch {} }
    const wartend = alle.filter(x => this.lebt(x.ws, jetzt));
    const vergeben = new Set();
    for (let i = 0; i < wartend.length; i++) { const x = wartend[i]; if (vergeben.has(x.a.ich.id)) continue;
      for (let j = i + 1; j < wartend.length; j++) { const y = wartend[j]; if (vergeben.has(y.a.ich.id) || y.a.ich.id === x.a.ich.id || y.a.sucht.zeit !== x.a.sucht.zeit) continue;
        const grenze = 100 + 25 * Math.min((jetzt - x.a.sucht.seit) / 1000, (jetzt - y.a.sucht.seit) / 1000);
        if (Math.abs(x.a.ich.wertung - y.a.ich.wertung) > grenze) continue; if (await gesperrt(this.env, x.a.ich.id, y.a.ich.id)) continue;
        vergeben.add(x.a.ich.id); vergeben.add(y.a.ich.id);
        for (const s of this.socks(x.a.ich.id).concat(this.socks(y.a.ich.id))) { const a = s.deserializeAttachment(); if (a && a.sucht) s.serializeAttachment({ ich: a.ich }); }
        const w = Math.random() < .5; await this.starte(w ? x.a.ich : y.a.ich, w ? y.a.ich : x.a.ich, x.a.sucht.zeit, false); break; } }
    if (wartend.length - vergeben.size > 1) await this.state.storage.setAlarm(Date.now() + 2000);
  }
  // Arena: alle Wartenden nach Punkten sortiert paaren, möglichst nicht gegen den letzten Gegner; nach dem Ende niemand mehr
  async paareArena() { const jetzt = Date.now(), f = await arenaFenster(this.env.DB, jetzt);
    let w = this.state.getWebSockets().map(ws => ({ ws, a: ws.deserializeAttachment() })).filter(x => x.a && x.a.arena && this.lebt(x.ws, jetzt));
    if (!f.offen) { for (const x of w) { x.ws.serializeAttachment({ ich: x.a.ich }); try { x.ws.send(JSON.stringify({ art: 'arenaZu' })); } catch {} } return; }
    const ids = new Set(), eins = []; for (const x of w) if (x.a.arena.tag === f.tag && !ids.has(x.a.ich.id)) { ids.add(x.a.ich.id); eins.push(x); } w = eins; if (w.length < 2) return;
    const pkt = {}; for (const r of (await this.env.DB.prepare('SELECT nutzer, punkte FROM arena WHERE tag = ?').bind(f.tag).all()).results) pkt[r.nutzer] = r.punkte;
    w.sort((x, y) => (pkt[y.a.ich.id] || 0) - (pkt[x.a.ich.id] || 0) || x.a.arena.seit - y.a.arena.seit);
    while (w.length >= 2) { const x = w.shift(); let j = w.findIndex(y => y.a.ich.id !== x.a.arena.letzter && x.a.ich.id !== y.a.arena.letzter); if (j < 0) { if (w.length > 1 || jetzt - x.a.arena.seit < 15000) continue; j = 0; } // gleicher Gegner nur, wenn es nach 15 s keinen anderen gibt
      const y = w.splice(j, 1)[0]; if (await gesperrt(this.env, x.a.ich.id, y.a.ich.id)) continue;
      for (const s of this.socks(x.a.ich.id).concat(this.socks(y.a.ich.id))) { const a = s.deserializeAttachment(); if (a && a.arena) s.serializeAttachment({ ich: a.ich }); }
      const n = await this.env.DB.prepare('SELECT * FROM nutzer WHERE id IN (?, ?)').bind(x.a.ich.id, y.a.ich.id).all(), frisch = id => öffentlich(n.results.find(r => r.id === id) || (id === x.a.ich.id ? x.a.ich : y.a.ich));
      const weiss = Math.random() < .5; await this.starte(frisch(weiss ? x.a.ich.id : y.a.ich.id), frisch(weiss ? y.a.ich.id : x.a.ich.id), ARENA_ZEIT, false, 'normal', f.tag); }
    if (w.length) await this.state.storage.setAlarm(Date.now() + 3000); }
  // nach jeder Arena-Partie: alle, die gerade in der Arena sind, laden die Tabelle neu
  arenaSag() { for (const ws of this.state.getWebSockets()) { const a = ws.deserializeAttachment(); if (a && a.ich) try { ws.send('{"art":"arena"}'); } catch {} } }
  async alarm() { await this.paare(); await this.paareArena(); }
  async starte(weiss, schwarz, zeit, freunde, vname = 'normal', arena = null) {
    const id = zufall(10), stub = PAR(this.env).get(PAR(this.env).idFromName(id)), seed = SEED(vname);
    await stub.fetch('https://partie/start', { method: 'POST', body: JSON.stringify({ id, weiss, schwarz, zeit, freunde, vname, seed, arena }) });
    for (const n of [weiss, schwarz]) this.sag(n.id, { art: 'partie', id, weiss, schwarz, zeit, vname, arena });
    (await this.läuft())[id] = { id, weiss, schwarz, zeit, vname, seit: Date.now() }; await this.merkeLäuft(); await this.sagFreunden([weiss.id, schwarz.id]);
    return id;
  }
  async webSocketClose(ws) { try { ws.close(); } catch {} }
  async webSocketError(ws) { try { ws.close(); } catch {} }
}

/* ---------- Partie: Züge prüfen, Uhr führen, Chat weitergeben, Ergebnis speichern ---------- */
// Wertung ändern und Partie ins Archiv (Tabelle partie) – für Live- und Fernpartien gleich. Unter 2 Zügen: nicht gewertet.
async function werte(env, id, weiss, schwarz, sieger, grund, züge, zeit, vname = 'normal', seed = 1) { const db = env.DB; let dw = 0, ds = 0; if (züge.length < 2) return { dw, ds, gewertet: false };
  const w = await db.prepare('SELECT wertung FROM nutzer WHERE id = ?').bind(weiss).first(), s = await db.prepare('SELECT wertung FROM nutzer WHERE id = ?').bind(schwarz).first();
  if (!w || !s) return { dw, ds, gewertet: false }; const gewertet = vname === 'normal'; // Varianten sind ungewertet, zählen aber in Bilanz, Partien und Woche
  if (gewertet) { const e = sieger < 0 ? .5 : sieger === 0 ? 1 : 0; dw = elo(w.wertung, s.wertung, e); ds = elo(s.wertung, w.wertung, 1 - e); }
  await db.batch([db.prepare('UPDATE nutzer SET wertung = MAX(100, wertung + ?), partien = partien + 1 WHERE id = ?').bind(dw, weiss), db.prepare('UPDATE nutzer SET wertung = MAX(100, wertung + ?), partien = partien + 1 WHERE id = ?').bind(ds, schwarz),
    db.prepare('INSERT OR REPLACE INTO partie (id, weiss, schwarz, sieger, grund, zuege, zeit, dw, ds, ende, variante, seed) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(id, weiss, schwarz, sieger, grund, JSON.stringify(züge), zeit, dw, ds, Date.now(), vname, seed)]);
  if (sieger >= 0) await wocheSieg(db, sieger === 0 ? weiss : schwarz); // zählt für die Wochen-Rangliste
  return { dw, ds, gewertet }; }
// Zeit abgelaufen, aber der Gegner hat nur König (+ höchstens eine Leichtfigur): unentschieden
function nurKönig(st, c) { let n = 0; for (const f of st.b) if (f && (f >> 3) === c && (f & 7) !== 6) { if ((f & 7) !== 2 && (f & 7) !== 3) return false; n++; } return n <= 1; }
const AUSZEIT = 60000; // so lange darf man weg sein, wenn man am Zug ist
export class Partie {
  constructor(state, env) { this.state = state; this.env = env; this.p = null; state.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); }
  async lade() { if (!this.p) this.p = await this.state.storage.get('p'); return this.p; }
  async merke() { await this.state.storage.put('p', this.p); }
  stellung() { const st = new Stellung(this.p.vname || 'normal', this.p.seed || 1); for (const z of this.p.züge) st.ziehe(z); return st; }
  // Zeit abgelaufen, aber der Gegner hat nur König (+ höchstens eine Leichtfigur): unentschieden
  nurKönig(c) { return nurKönig(this.stellung(), c); }
  farbeVon(id) { return this.p.weiss.id === id ? 0 : this.p.schwarz.id === id ? 1 : -1; }
  alle(o) { const t = JSON.stringify(o); for (const ws of this.state.getWebSockets()) { try { ws.send(t); } catch {} } }
  an(farbe, o) { const t = JSON.stringify(o); for (const ws of this.state.getWebSockets('f' + farbe)) { try { ws.send(t); } catch {} } }
  // Uhr: rest[am] läuft seit p.seit
  uhr() { const p = this.p, r = p.rest.slice(); if (!p.ende && p.züge.length >= 2) r[p.züge.length % 2] -= Date.now() - p.seit; return r; }
  zustand(farbe) { const p = this.p; return { art: 'zustand', id: p.id, weiss: p.weiss, schwarz: p.schwarz, zeit: p.zeit, vname: p.vname || 'normal', seed: p.seed || 1, züge: p.züge, rest: this.uhr(), am: p.züge.length % 2, ende: p.ende, ich: farbe, remis: p.remis, revanche: p.revanche, freunde: p.freunde, textAn: p.textAn, neu: p.neu || null, arena: p.arena || null }; }
  async stelleWecker() { const p = this.p; if (p.ende) return this.state.storage.deleteAlarm();
    const am = p.züge.length % 2, zeiten = [];
    if (p.züge.length >= 2) zeiten.push(p.seit + p.rest[am]);
    else zeiten.push(p.seit + 120000); // wer den ersten Zug nicht in 2 Minuten macht: Partie fällt aus
    if (p.weg[am]) zeiten.push(p.weg[am] + AUSZEIT);
    if (!p.weg[0] || !p.weg[1]) zeiten.push(Date.now() + 15000); // Herzschlag prüfen
    await this.state.storage.setAlarm(Math.min(...zeiten)); }
  // Wer 30 s lang keinen Herzschlag („ping“) geschickt hat, gilt als weg – so merkt der Server auch abgerissene Mobilfunk-Verbindungen
  async prüfeHerz() { const p = this.p, jetzt = Date.now();
    for (const f of [0, 1]) { if (p.weg[f]) continue; const socks = this.state.getWebSockets('f' + f);
      const lebt = socks.filter(ws => { const t = this.state.getWebSocketAutoResponseTimestamp(ws), a = ws.deserializeAttachment() || {}; return Math.max(t ? t.getTime() : 0, a.seit || 0) > jetzt - 30000; });
      if (lebt.length) continue; for (const ws of socks) { try { ws.close(1000, 'still'); } catch {} }
      p.weg[f] = jetzt; await this.merke(); this.an(f ^ 1, { art: 'gegnerWeg', seit: jetzt }); } }
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/start') { const o = await req.json(); const [m, plus] = o.zeit.split('+').map(Number);
      this.p = { id: o.id, weiss: o.weiss, schwarz: o.schwarz, zeit: o.zeit, vname: VAR(o.vname), seed: o.seed || 1, freunde: !!o.freunde, plus: (plus || 0) * 1000, rest: [m * 60000, m * 60000], züge: [], seit: Date.now(), ende: null, remis: -1, revanche: [false, false], textAn: [false, false], weg: [Date.now(), Date.now()], arena: o.arena || null };
      await this.merke(); await this.stelleWecker(); return Response.json({ ok: true }); }
    await this.lade(); if (!this.p) return new Response('keine Partie', { status: 404 });
    const ich = JSON.parse(req.headers.get('x-nutzer')), farbe = this.farbeVon(ich.id), paar = new WebSocketPair();
    if (farbe < 0) { // Zuschauer: nur Freunde eines der beiden, höchstens 20
      if (!(await befreundet(this.env, ich.id, this.p.weiss.id)) && !(await befreundet(this.env, ich.id, this.p.schwarz.id))) return new Response('nur Freunde', { status: 403 });
      if (this.state.getWebSockets('zuschauer').length >= 20) return new Response('voll', { status: 429 }); }
    this.state.acceptWebSocket(paar[1], farbe < 0 ? ['zuschauer'] : ['f' + farbe]); paar[1].serializeAttachment({ ich, farbe, seit: Date.now() });
    if (farbe >= 0 && this.p.weg[farbe]) { this.p.weg[farbe] = 0; await this.merke(); await this.stelleWecker(); this.an(farbe ^ 1, { art: 'gegnerDa' }); }
    paar[1].send(JSON.stringify({ ...this.zustand(farbe), zuschauer: this.zahlZuschauer() }));
    if (farbe < 0) this.sagZuschauer();
    return new Response(null, { status: 101, webSocket: paar[0] });
  }
  zahlZuschauer(ohne) { return this.state.getWebSockets('zuschauer').filter(ws => ws !== ohne && ws.readyState <= 1).length; }
  sagZuschauer(plus = 0, ohne) { const o = { art: 'zuschauer', n: this.zahlZuschauer(ohne) + plus }; this.an(0, o); this.an(1, o); }
  spieler(o) { this.an(0, o); this.an(1, o); } // Chat geht nur an die beiden Spieler, nicht an Zuschauer
  async beende(sieger, grund) {
    const p = this.p; if (p.ende) return; p.rest = this.uhr().map(x => Math.max(0, x));
    const { dw, ds, gewertet } = await werte(this.env, p.id, p.weiss.id, p.schwarz.id, sieger, grund, p.züge, p.zeit, p.vname || 'normal', p.seed || 1);
    if (p.arena) { try { await arenaErgebnis(this.env, p.arena, p.weiss.id, p.schwarz.id, sieger, p.züge.length); } catch {} }
    p.ende = { sieger, grund, dw, ds, gewertet, arena: p.arena || null }; p.remis = -1; await this.merke(); await this.state.storage.deleteAlarm();
    this.alle({ art: 'ende', ende: p.ende, rest: p.rest });
    try { await anLobby(this.env, '/ende', { id: p.id }); if (p.arena) await anLobby(this.env, '/arena', {}); } catch {}
  }
  async alarm() { await this.lade(); const p = this.p; if (!p || p.ende) return; await this.prüfeHerz(); const am = p.züge.length % 2, jetzt = Date.now();
    if (p.züge.length < 2 && jetzt - p.seit >= 120000) return this.beende(-1, 'abbruch');
    if (p.züge.length >= 2 && this.uhr()[am] <= 0) { return this.beende(this.nurKönig(am ^ 1) ? -1 : am ^ 1, 'zeit'); }
    if (p.weg[am] && jetzt - p.weg[am] >= AUSZEIT) return this.beende(p.züge.length < 2 ? -1 : am ^ 1, p.züge.length < 2 ? 'abbruch' : 'weg');
    await this.stelleWecker(); }
  async webSocketMessage(ws, roh) {
    let m; try { m = JSON.parse(roh); } catch { return; } await this.lade(); const p = this.p, a = ws.deserializeAttachment(), { ich, farbe } = a; a.seit = Date.now(); ws.serializeAttachment(a);
    if (m.art === 'ping') return ws.send('{"art":"pong"}');
    if (farbe < 0) return;
    if (m.art === 'zug') { if (p.ende) return; const am = p.züge.length % 2; if (am !== farbe || m.nr !== p.züge.length) return ws.send(JSON.stringify(this.zustand(farbe)));
      const st = this.stellung(); if (!st.züge().includes(m.zug)) return ws.send(JSON.stringify(this.zustand(farbe)));
      const jetzt = Date.now(); if (p.züge.length >= 2) { p.rest[am] -= jetzt - p.seit; if (p.rest[am] <= 0) { p.rest[am] = 0; await this.merke(); return this.beende(this.nurKönig(am ^ 1) ? -1 : am ^ 1, 'zeit'); } p.rest[am] += p.plus; }
      p.seit = jetzt; p.züge.push(m.zug); if (p.remis === (farbe ^ 1)) p.remis = -1; st.ziehe(m.zug); await this.merke();
      this.alle({ art: 'zug', zug: m.zug, nr: p.züge.length, rest: p.rest, am: p.züge.length % 2 });
      const e = st.ergebnis(); if (e) return this.beende(e.sieger, e.grund); return this.stelleWecker(); }
    if (m.art === 'aufgeben') { if (!p.ende) return this.beende(p.züge.length < 2 ? -1 : farbe ^ 1, p.züge.length < 2 ? 'abbruch' : 'aufgabe'); return; }
    if (m.art === 'remis') { if (p.ende) return; if (p.remis === (farbe ^ 1)) return this.beende(-1, 'einigung'); p.remis = farbe; await this.merke(); return this.alle({ art: 'remis', von: farbe }); }
    if (m.art === 'remisNein') { if (p.remis === (farbe ^ 1)) { p.remis = -1; await this.merke(); this.alle({ art: 'remisNein', von: farbe }); } return; }
    if (m.art === 'revanche') { if (!p.ende || p.neu || p.arena) return; p.revanche[farbe] = true; await this.merke();
      if (p.revanche[0] && p.revanche[1]) { const id = zufall(10), stub = PAR(this.env).get(PAR(this.env).idFromName(id));
        await stub.fetch('https://partie/start', { method: 'POST', body: JSON.stringify({ id, weiss: p.schwarz, schwarz: p.weiss, zeit: p.zeit, freunde: p.freunde, vname: p.vname || 'normal', seed: SEED(p.vname) }) });
        p.neu = id; await this.merke(); try { await anLobby(this.env, '/laeuft', { id, weiss: p.schwarz, schwarz: p.weiss, zeit: p.zeit, vname: p.vname || 'normal', seit: Date.now() }); } catch {}
        return this.alle({ art: 'partie', id, weiss: p.schwarz, schwarz: p.weiss, zeit: p.zeit, vname: p.vname || 'normal' }); }
      return this.alle({ art: 'revanche', von: farbe }); }
    if (m.art === 'textAn') { p.textAn[farbe] = !!m.an; await this.merke(); return this.spieler({ art: 'textAn', textAn: p.textAn }); }
    if (m.art === 'sticker') { const nr = +m.nr; if (!(nr >= 0 && nr < 20)) return; return this.spieler({ art: 'chat', von: farbe, sticker: nr, zeit: Date.now() }); }
    if (m.art === 'text') { if (!p.freunde && !(p.textAn[0] && p.textAn[1])) return ws.send('{"art":"fehler","text":"textAus"}');
      const t = filtere(m.text || ''); if (!t) return; const jetzt = Date.now(); p.chatZeit = p.chatZeit || [0, 0];
      if (jetzt - p.chatZeit[farbe] < 700) return; p.chatZeit[farbe] = jetzt; return this.spieler({ art: 'chat', von: farbe, text: t, zeit: jetzt }); }
  }
  async webSocketClose(ws) { await this.weg(ws); }
  async webSocketError(ws) { await this.weg(ws); }
  async weg(ws) { const a = ws.deserializeAttachment(); try { ws.close(); } catch {} await this.lade(); const p = this.p; if (p && a && a.farbe < 0) return this.sagZuschauer(0, ws); if (!p || !a || a.farbe < 0 || p.ende) return;
    if (this.state.getWebSockets('f' + a.farbe).filter(s => s !== ws && s.readyState === 1).length) return;
    p.weg[a.farbe] = Date.now(); await this.merke(); await this.stelleWecker(); this.an(a.farbe ^ 1, { art: 'gegnerWeg', seit: p.weg[a.farbe] }); }
}
