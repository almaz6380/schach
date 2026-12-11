// Prüft den Online-Server (server/worker.js) und die Online-Seite der App.
// 1. server/regeln.js passt zum SIM-Block von index.html (sonst: node werkzeug/server-hochladen.mjs)
// 2. Schnittstelle und Live-Partie gegen einen laufenden Server: SCHACH_SERVER (Vorgabe http://localhost:8787, lokal mit „npx wrangler dev“ in server/)
// 3. mit SCHACH_URL (Adresse der App) zusätzlich zwei simulierte Handys: registrieren mit E-Mail-Code, anmelden, Sicherung, Passwort vergessen/ändern, E-Mail ändern, löschen
// Mail-Codes: lokal „npx wrangler dev --var MAIL_TEST:1“ (Server schickt keine Mail, sondern gibt den Code zurück);
// gegen den echten Server TEST_SCHLUESSEL = Secret des Servers (dann ebenso keine Mail, Code in der Antwort).
// Aufruf: node tests/online.test.js
const fs = require('fs'), path = require('path'), wurzel = path.join(__dirname, '..');
const S = (process.env.SCHACH_SERVER || 'http://localhost:8787').replace(/\/$/, ''), APP = process.env.SCHACH_URL;
const TK = process.env.TEST_SCHLUESSEL || ''; let fehler = 0; const ok = (b, t) => { if (b) console.log('  ✓ ' + t); else { fehler++; console.log('  ✗ ' + t); } };
(async () => {
  const { regelnCode } = await import(path.join(wurzel, 'werkzeug', 'server-hochladen.mjs'));
  ok(fs.readFileSync(path.join(wurzel, 'server', 'regeln.js'), 'utf8') === regelnCode(fs.readFileSync(path.join(wurzel, 'index.html'), 'utf8')), 'server/regeln.js passt zu den Regeln in index.html');
  try { await fetch(S + '/'); } catch { console.log(`  – Server ${S} nicht erreichbar: Server-Prüfungen übersprungen`); return ende(); }
  console.log('Server: ' + S);
  const g = 'x'.repeat(64), n = 'T' + Math.floor(Math.random() * 1e6);
  const api = async (p, o, t, m) => { if (o && TK) o.test = TK; if (p === 'registrieren' && o && o.alter === undefined) o.alter = true; const r = await fetch(S + '/api/' + p, { method: m || (o ? 'POST' : 'GET'), headers: t ? { authorization: 'Bearer ' + t } : {}, body: o ? JSON.stringify(o) : undefined }); const x = await r.text(); try { return [r.status, JSON.parse(x)]; } catch { return [r.status, {}]; } };
  const mail = x => x.toLowerCase() + '@example.com', neuKonto = async name => { const [, r] = await api('registrieren', { name, email: mail(name), geheim: g }); return (await api('bestaetigen', { email: mail(name), code: r.test }))[1]; };
  const [s0, r0] = await api('registrieren', { name: n + 'a', email: mail(n + 'a'), geheim: g });
  ok(s0 === 200 && /^\d{6}$/.test(r0.test || ''), 'registrieren: Code geht an die E-Mail (Testmodus: Code in der Antwort)');
  { const [s1, r1] = await api('registrieren', { name: n + 'k', email: mail(n + 'k'), geheim: g, alter: false }); ok(s1 === 400 && r1.fehler === 'alter', 'registrieren: ohne Alters-Bestätigung kein Konto'); }
  ok((await api('registrieren', { name: n + 'z', email: 'keine-mail', geheim: g }))[0] === 400, 'ohne richtige E-Mail kein Konto');
  ok((await api('anmelden', { wer: n + 'a', geheim: g }))[0] === 401, 'vor dem Bestätigen kann man sich nicht anmelden');
  const falsch = String((+r0.test + 1) % 1000000).padStart(6, '0');
  ok((await api('bestaetigen', { email: mail(n + 'a'), code: falsch }))[0] === 401, 'falscher Code wird abgelehnt');
  const [s1, a] = await api('bestaetigen', { email: mail(n + 'a'), code: r0.test }), b = await neuKonto(n + 'b');
  ok(s1 === 200 && a.ich.wertung === 1200 && a.email === mail(n + 'a') && b.schlüssel, 'Code richtig: Konto angelegt, Startwertung 1200');
  ok((await api('bestaetigen', { email: mail(n + 'a'), code: r0.test }))[0] === 401, 'ein Code gilt nur einmal');
  ok((await api('registrieren', { name: n.toLowerCase() + 'A', email: mail(n + 'q'), geheim: g }))[0] === 409, 'derselbe Name (andere Groß-/Kleinschreibung) geht nicht zweimal');
  ok((await api('registrieren', { name: n + 'q', email: mail(n + 'a').toUpperCase(), geheim: g }))[0] === 409, 'dieselbe E-Mail geht nicht zweimal');
  ok((await api('registrieren', { name: 'ab', email: mail('ab'), geheim: g }))[0] === 400, 'zu kurzer Name wird abgelehnt');
  ok((await api('anmelden', { wer: n + 'a', geheim: 'y'.repeat(64) }))[0] === 401 && (await api('anmelden', { wer: n + 'a', geheim: g }))[0] === 200 && (await api('anmelden', { wer: mail(n + 'a'), geheim: g }))[0] === 200, 'anmelden mit Name oder E-Mail: falsches Passwort nein, richtiges ja');
  const [v1, v1o] = await api('vergessen', { wer: 'gibtsnicht' + n }), [v2, v2o] = await api('vergessen', { wer: mail(n + 'a') });
  ok(v1 === 200 && v2 === 200 && v1o.ok && v2o.ok, 'Passwort vergessen: gleiche Antwort, ob es das Konto gibt oder nicht');
  const g2 = 'z'.repeat(64);
  for (let i = 0; i < 5; i++) await api('zuruecksetzen', { wer: n + 'a', code: falsch, geheim: g2 });
  const [z5] = await api('zuruecksetzen', { wer: n + 'a', code: v2o.test, geheim: g2 });
  ok(z5 === 401, 'nach 5 falschen Versuchen gilt auch der richtige Code nicht mehr');
  const [, v3o] = await api('vergessen', { wer: n + 'a' }), [z6, z6o] = await api('zuruecksetzen', { wer: n + 'a', code: v3o.test, geheim: g2 });
  ok(z6 === 200 && z6o.schlüssel && (await api('ich', null, a.schlüssel))[0] === 401 && (await api('anmelden', { wer: n + 'a', geheim: g }))[0] === 401 && (await api('anmelden', { wer: n + 'a', geheim: g2 }))[0] === 200,
    'neuer Code: neues Passwort gilt, altes nicht mehr, alte Anmeldungen sind abgemeldet');
  a.schlüssel = z6o.schlüssel; await api('vergessen', { wer: n + 'a' });
  ok((await api('vergessen', { wer: n + 'a' }))[0] === 200 && !(await api('vergessen', { wer: n + 'a' }))[1].test, 'höchstens 3 Mails pro Stunde');
  const [e1] = await api('email', { email: mail(n + 'neu'), geheim: 'y'.repeat(64) }, a.schlüssel), [, e2] = await api('email', { email: mail(n + 'neu'), geheim: g2 }, a.schlüssel);
  const [e3, e3o] = await api('emailok', { email: mail(n + 'neu'), code: e2.test }, a.schlüssel);
  ok(e1 === 401 && e3 === 200 && e3o.email === mail(n + 'neu') && (await api('anmelden', { wer: mail(n + 'neu'), geheim: g2 }))[0] === 200, 'E-Mail ändern: nur mit Passwort und Code an die neue Adresse');
  await api('sicherung', { daten: { lektionen: [1, 2] } }, a.schlüssel, 'PUT'); ok(JSON.stringify((await api('sicherung', null, a.schlüssel))[1].sicherung) === '{"lektionen":[1,2]}', 'Fortschritt sichern und zurückholen');
  ok((await api('ich', null, 'falsch'.repeat(5)))[0] === 401, 'ohne gültige Anmeldung kein Zugriff');
  ok((await api('freund', { name: n + 'b' }, a.schlüssel))[1].status === 'offen' && (await api('freunde', null, b.schlüssel))[1].liste[0].status === 'anfrage' && (await api('freund', { name: n + 'a' }, b.schlüssel))[1].status === 'ja', 'Freundschaftsanfrage und Annehmen');
  const ws = (p, t) => new Promise((r, f) => { const w = new WebSocket(S.replace(/^http/, 'ws') + p + '?t=' + t); w.q = []; w.onmessage = e => w.q.push(JSON.parse(e.data)); w.onopen = () => r(w); w.onerror = f; });
  const warte = async (w, art) => { for (let i = 0; i < 200; i++) { const k = w.q.findIndex(m => m.art === art); if (k >= 0) return w.q.splice(k, 1)[0]; await new Promise(r => setTimeout(r, 50)); } throw Error('keine Nachricht ' + art); };
  try {
    const la = await ws('/ws', a.schlüssel), lb = await ws('/ws', b.schlüssel); await warte(la, 'hallo'); await warte(lb, 'hallo');
    la.send(JSON.stringify({ art: 'einladen', an: b.ich.id, zeit: '5', farbe: 0 })); const e = await warte(lb, 'einladung'); ok(e.e.von.id === a.ich.id && e.e.zeit === '5', 'Einladung kommt beim Freund sofort an');
    lb.send(JSON.stringify({ art: 'annehmen', nr: e.e.nr })); const pa = await warte(la, 'partie'); await warte(lb, 'partie'); ok(pa.weiss.id === a.ich.id, 'Einladung angenommen: Partie beginnt, Einlader hat Weiß');
    const A = await ws('/ws/partie/' + pa.id, a.schlüssel), B = await ws('/ws/partie/' + pa.id, b.schlüssel); await warte(A, 'zustand'); await warte(B, 'zustand');
    const z = await neuKonto(n + 'z'), y = await neuKonto(n + 'y'); await api('freund', { name: n + 'a' }, z.schlüssel); await api('freund', { name: n + 'z' }, a.schlüssel);
    ok(((await api('freunde', null, z.schlüssel))[1].liste.find(f => f.id === a.ich.id) || {}).spielt === pa.id, 'Zuschauen: Freundesliste zeigt, dass ein Freund gerade spielt');
    ok(await ws('/ws/partie/' + pa.id, y.schlüssel).then(w => (w.close(), false), () => true), 'Zuschauen: Fremde dürfen nicht zuschauen');
    const Zs = await ws('/ws/partie/' + pa.id, z.schlüssel), zz0 = await warte(Zs, 'zustand');
    ok(zz0.ich === -1 && zz0.zuschauer === 1 && (await warte(A, 'zuschauer')).n === 1 && (await warte(B, 'zuschauer')).n === 1, 'Zuschauen: Freund bekommt die Partie, beide Spieler sehen „1 Zuschauer“');
    const R = await import(path.join(wurzel, 'server', 'regeln.js')), st = new R.Stellung('normal', 1), F = s => 'abcdefgh'.indexOf(s[0]) + (s[1] - 1) * 8;
    const Z = (v, z) => st.züge().find(x => R.zVon(x) === F(v) && R.zNach(x) === F(z)) ?? (F(v) | F(z) << 6);
    B.send(JSON.stringify({ art: 'zug', zug: Z('e7', 'e5'), nr: 0 })); ok((await warte(B, 'zustand')).züge.length === 0, 'Schwarz darf nicht zuerst ziehen');
    A.send(JSON.stringify({ art: 'zug', zug: Z('e2', 'e5'), nr: 0 })); ok((await warte(A, 'zustand')).züge.length === 0, 'unerlaubter Zug wird vom Server abgelehnt');
    let nr = 0; for (const [w, v, z] of [[A, 'f2', 'f3'], [B, 'e7', 'e5'], [A, 'g2', 'g4'], [B, 'd8', 'h4']]) { const zz = Z(v, z); w.send(JSON.stringify({ art: 'zug', zug: zz, nr })); await warte(A, 'zug'); await warte(B, 'zug'); await warte(Zs, 'zug'); if (!nr) Zs.send(JSON.stringify({ art: 'zug', zug: Z('e7', 'e5'), nr: 1 })); st.ziehe(zz); nr++; }
    const en = (await warte(A, 'ende')).ende; ok(en.sieger === 1 && en.grund === 'matt' && en.dw === -16 && en.ds === 16, 'Matt erkannt, Wertung ±16');
    ok((await warte(Zs, 'ende')).ende.grund === 'matt' && !Zs.q.some(m => m.art === 'zug'), 'Zuschauen: Zuschauer bekommt das Ende, sein eigener Zugversuch wurde ignoriert');
    let frei = false; for (let i = 0; i < 40 && !frei; i++) { frei = !((await api('freunde', null, z.schlüssel))[1].liste.find(f => f.id === a.ich.id) || {}).spielt; if (!frei) await new Promise(r => setTimeout(r, 100)); } ok(frei, 'Zuschauen: nach dem Ende spielt der Freund nicht mehr');
    B.send(JSON.stringify({ art: 'text', text: 'du arschloch' })); ok((await warte(A, 'chat')).text === 'du *********', 'Chat unter Freunden mit Schimpfwort-Filter');
    ok((await api('partien', null, a.schlüssel))[1].liste[0].grund === 'matt' && (await api('bilanz', null, a.schlüssel))[1].liste[0].niederlage === 1, 'Partie gespeichert, Bilanz stimmt');
    for (const w of [la, lb, A, B, Zs]) w.close();
  } catch (x) { ok(false, 'Live-Partie: ' + x.message); }
  // Benachrichtigungen: Abo anmelden, Server verschlüsselt (RFC 8291), Test entschlüsselt; kein Push, solange man in der App ist
  if ((await api('test/push'))[0] === 200) {
    const c = await neuKonto(n + 'c'), { subtle } = globalThis.crypto, b64 = x => Buffer.from(x).toString('base64url');
    const schl = await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']), auth = crypto.getRandomValues(new Uint8Array(16));
    const ua = new Uint8Array(await subtle.exportKey('raw', schl.publicKey)), ep = 'https://push.example.com/abo/' + n;
    ok((await api('push', { abo: { endpoint: ep, keys: { p256dh: b64(ua), auth: 'kurz' } }, sprache: 'de' }, b.schlüssel))[0] === 400 && (await api('push', { abo: { endpoint: ep, keys: { p256dh: b64(ua), auth: b64(auth) } }, sprache: 'de' }, b.schlüssel))[0] === 200, 'Benachrichtigungen: Abo wird geprüft und gespeichert');
    const hk = async (k, d) => new Uint8Array(await subtle.sign('HMAC', await subtle.importKey('raw', k, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), d)), T = t => new TextEncoder().encode(t), V = (...l) => Uint8Array.from(l.flatMap(x => [...x]));
    const entschlüssele = async b64body => { const body = new Uint8Array(Buffer.from(b64body, 'base64url')), salz = body.slice(0, 16), asPub = body.slice(21, 86);
      const geteilt = new Uint8Array(await subtle.deriveBits({ name: 'ECDH', public: await subtle.importKey('raw', asPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []) }, schl.privateKey, 256));
      const ikm = await hk(await hk(auth, geteilt), V(T('WebPush: info\0'), ua, asPub, [1])), prk = await hk(salz, ikm);
      const cek = (await hk(prk, V(T('Content-Encoding: aes128gcm\0'), [1]))).slice(0, 16), iv = (await hk(prk, V(T('Content-Encoding: nonce\0'), [1]))).slice(0, 12);
      const klar = new Uint8Array(await subtle.decrypt({ name: 'AES-GCM', iv }, await subtle.importKey('raw', cek, 'AES-GCM', false, ['decrypt']), body.slice(86)));
      return JSON.parse(new TextDecoder().decode(klar.slice(0, klar.lastIndexOf(2)))); };
    await api('test/push'); await api('freund', { name: n + 'b' }, c.schlüssel);
    const l1 = (await api('test/push'))[1].liste.filter(x => x.endpoint === ep), m1 = l1.length === 1 && await entschlüssele(l1[0].body).catch(() => null);
    ok(m1 && m1.text === n + 'c möchte dein Freund sein' && m1.url === './#online', 'Freundschaftsanfrage: verschlüsselte Benachrichtigung, entschlüsselt richtig (Deutsch, mit Name)');
    let vapidOk = false; try { const [, t] = /t=([^,]+)/.exec(l1[0].vapid), [k, i, sg] = t.split('.'), pub = /VAPID_OEFFENTLICH = "([^"]+)"/.exec(fs.readFileSync(path.join(wurzel, 'server', 'wrangler.toml'), 'utf8'))[1];
      vapidOk = JSON.parse(Buffer.from(i, 'base64url')).aud === 'https://push.example.com' && await subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, await subtle.importKey('raw', Buffer.from(pub, 'base64url'), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']), Buffer.from(sg, 'base64url'), T(k + '.' + i)); } catch {}
    ok(vapidOk, 'VAPID-Ausweis ist mit dem öffentlichen Schlüssel gültig');
    await api('push', { abo: { endpoint: ep, keys: { p256dh: b64(ua), auth: b64(auth) } }, sprache: 'fr' }, b.schlüssel);
    const lc = await ws('/ws', c.schlüssel); await warte(lc, 'hallo'); await api('freund', { name: n + 'c' }, b.schlüssel);
    const la = await ws('/ws', a.schlüssel); await warte(la, 'hallo'); la.send(JSON.stringify({ art: 'einladen', an: b.ich.id, zeit: '5', farbe: 0 })); await warte(la, 'eingeladen');
    const l2 = (await api('test/push'))[1].liste.filter(x => x.endpoint === ep), m2 = l2.length === 1 && await entschlüssele(l2[0].body).catch(() => null);
    ok(m2 && m2.text === n + 'a te défie pour une partie', 'Einladung: Benachrichtigung in der Sprache des Empfängers (Französisch)');
    const lb = await ws('/ws', b.schlüssel); await warte(lb, 'hallo'); la.send(JSON.stringify({ art: 'einladen', an: b.ich.id, zeit: '3+2', farbe: 0 })); await warte(lb, 'einladung');
    ok(!(await api('test/push'))[1].liste.some(x => x.endpoint === ep), 'kein Push, solange der Empfänger in der App ist');
    for (const w of [la, lb, lc]) w.close(); await new Promise(r => setTimeout(r, 500)); await api('test/push');
    await api('duell/neu', { an: b.ich.id }, a.schlüssel); const l3 = (await api('test/push'))[1].liste.filter(x => x.endpoint === ep), m3 = l3.length === 1 && await entschlüssele(l3[0].body).catch(() => null);
    ok(m3 && m3.text === n + 'a te défie en duel de problèmes' && /^\.\/#duell=/.test(m3.url), 'Rätsel-Duell: Benachrichtigung an den Freund (Französisch, Link zum Duell)');
    const p1 = await neuKonto(n + 'p1'), p2 = await neuKonto(n + 'p2'); await api('woche', { art: 'zeit', wert: 30 }, b.schlüssel); for (const x of [p1, p2]) await api('woche', { art: 'zeit', wert: 1 }, x.schlüssel); await api('test/push');
    await api('test/liga', { nur: [b.ich.id, p1.ich.id, p2.ich.id] }); const l4 = (await api('test/push'))[1].liste.filter(x => x.endpoint === ep), m4 = l4.length === 1 && await entschlüssele(l4[0].body).catch(() => null);
    ok(m4 && m4.text === 'Promu en Ligue Argent ! 🎉' && m4.url === './#woche', 'Liga: Aufstieg kommt als Benachrichtigung (Französisch, Name der Liga übersetzt)');
    for (const x of [p1, p2]) await api('konto', { geheim: g }, x.schlüssel, 'DELETE'); await api('test/push');
    await api('raetsel/neu', { an: b.ich.id, fen: '8/7k/R7/1R6/8/8/8/4K3 w - - 0 1', n: 2, l: [1, 2, 3] }, a.schlüssel); const l5 = (await api('test/push'))[1].liste.filter(x => x.endpoint === ep), m5 = l5.length === 1 && await entschlüssele(l5[0].body).catch(() => null);
    ok(m5 && m5.text === n + 'a t’envoie un problème de mat 🧩' && /^\.\/#raetsel=/.test(m5.url), 'Eigenes Rätsel: Benachrichtigung an den Freund (Französisch, Link zum Rätsel)');
    { const [, vv] = await api('verein/neu', { name: 'Club ' + n.slice(1) + 'p' }, b.schlüssel); await api('test/push'); await api('verein/beitreten', { code: vv.verein.code }, a.schlüssel);
      const l6 = (await api('test/push'))[1].liste.filter(x => x.endpoint === ep), m6 = l6.length === 1 && await entschlüssele(l6[0].body).catch(() => null);
      ok(m6 && m6.text === n + 'a a rejoint ton club 🤝', 'Verein: Benachrichtigung an den Gründer, wenn jemand beitritt (Französisch)');
      const y1 = await neuKonto(n + 'y1'), y2 = await neuKonto(n + 'y2'), yn = 'Gegner ' + n.slice(1), [, yv] = await api('verein/neu', { name: yn }, y1.schlüssel); await api('verein/beitreten', { code: yv.verein.code }, y2.schlüssel);
      await api('woche', { art: 'zeit', wert: 3 }, y1.schlüssel); const nur = [vv.verein.id, yv.verein.id];
      const [, k1] = await api('test/vereinKampf', { nur }), [, gx] = await api('verein', null, b.schlüssel);
      ok(k1.paare.length === 1 && gx.kampf && gx.kampf.gegner.id === yv.verein.id && gx.kampf.wir > gx.kampf.die && gx.kampf.die >= 3, `Vereinskampf: zwei Vereine gepaart, Punktestand live (${gx.kampf && gx.kampf.wir} : ${gx.kampf && gx.kampf.die})`);
      ok((await api('test/vereinKampf', { nur }))[1].paare.length === 0, 'Vereinskampf: pro Woche nur ein Kampf je Verein');
      await api('test/push'); const [, k2] = await api('test/vereinKampf', { nur, alt: gx.woche });
      const l7 = (await api('test/push'))[1].liste.filter(x => x.endpoint === ep), m7 = l7.length === 1 && await entschlüssele(l7[0].body).catch(() => null);
      ok(k2.ergebnis.length === 1 && k2.ergebnis[0].sieger === vv.verein.id && m7 && m7.text === 'Ton club a battu ' + yn + ' ! 🏆', 'Vereinskampf: ausgewertet, Sieger bekommt Benachrichtigung (Französisch): ' + (m7 && m7.text));
      const [, gy] = await api('verein', null, y1.schlüssel); ok(gy.bilanz.length === 1 && gy.bilanz[0].ergebnis === -1 && gy.bilanz[0].gegner === 'Club ' + n.slice(1) + 'p', 'Vereinskampf: Bilanz beim Verlierer');
      const [, k3] = await api('test/vereinKampf', { nur, alt: gx.woche }); ok(!k3.ergebnis.length, 'Vereinskampf: ein zweiter Lauf ändert nichts');
      for (const x of [y1, y2]) await api('konto', { geheim: g }, x.schlüssel, 'DELETE'); await api('verein/verlassen', {}, a.schlüssel); await api('verein/verlassen', {}, b.schlüssel); }
    ok((await api('push', { endpoint: ep }, b.schlüssel, 'DELETE'))[0] === 200, 'Benachrichtigungen ausschalten'); await api('test/push'); await api('freund', { name: n + 'b' }, (await neuKonto(n + 'd')).schlüssel);
    ok(!(await api('test/push'))[1].liste.some(x => x.endpoint === ep), 'ausgeschaltet: keine Benachrichtigung mehr');
    await api('konto', { geheim: g }, c.schlüssel, 'DELETE'); const [, dd] = await api('anmelden', { wer: n + 'd', geheim: g }); await api('konto', { geheim: g }, dd.schlüssel, 'DELETE');
  } else console.log('  – Benachrichtigungen: Server ohne PUSH_TEST, Prüfung übersprungen');
  // Fernschach: nur unter Freunden, Anfrage → Annehmen → Züge abwechselnd (vom Server geprüft), Matt, Zeitüberschreitung, Remis, Rückzug
  { const R = await import(path.join(wurzel, 'server', 'regeln.js')), F = q => 'abcdefgh'.indexOf(q[0]) + (q[1] - 1) * 8;
    const zug = (l, v, z) => { const st = new R.Stellung('normal', 1); for (const x of l) st.ziehe(x); return st.züge().find(x => R.zVon(x) === F(v) && R.zNach(x) === F(z)) ?? (F(v) | F(z) << 6); };
    const e = await neuKonto(n + 'e'); ok((await api('fern/neu', { an: e.ich.id, tage: 3 }, a.schlüssel))[0] === 403, 'Fernschach: nur mit Freunden');
    const [f0, fo] = await api('fern/neu', { an: b.ich.id, tage: 3, farbe: 0 }, a.schlüssel), id = fo.partie && fo.partie.id;
    ok(f0 === 200 && fo.partie.status === 'offen' && fo.partie.weiss.id === a.ich.id && (await api('fern', null, b.schlüssel))[1].liste.some(x => x.id === id), 'Fernschach-Anfrage: steht beim Freund in der Liste');
    ok((await api('fern/zug', { id, zug: zug([], 'e2', 'e4'), nr: 0 }, a.schlüssel))[0] === 409 && (await api('fern/antwort', { id, ja: true }, a.schlüssel))[0] === 409, 'vor dem Annehmen: kein Zug; man kann die eigene Anfrage nicht selbst annehmen');
    const [, an] = await api('fern/antwort', { id, ja: true }, b.schlüssel); ok(an.partie.status === 'läuft' && an.partie.frist > Date.now() + 2.9 * 864e5, 'angenommen: Partie läuft, 3 Tage für den Zug');
    ok((await api('fern/zug', { id, zug: zug([], 'e7', 'e5'), nr: 0 }, b.schlüssel))[0] === 409, 'Schwarz darf nicht zuerst ziehen');
    ok((await api('fern/zug', { id, zug: zug([], 'e2', 'e5'), nr: 0 }, a.schlüssel))[0] === 400, 'unerlaubter Fernzug wird abgelehnt');
    let l = [], letzte; for (const [w, v, z] of [[a, 'f2', 'f3'], [b, 'e7', 'e5'], [a, 'g2', 'g4'], [b, 'd8', 'h4']]) { const zz = zug(l, v, z); letzte = await api('fern/zug', { id, zug: zz, nr: l.length }, w.schlüssel); l.push(zz); }
    const fe = letzte[1].partie; ok(fe.status === 'ende' && fe.sieger === 1 && fe.grund === 'matt' && fe.ds > 0, 'Fernpartie bis Matt: Ende erkannt, Wertung geändert');
    ok((await api('partien', null, b.schlüssel))[1].liste.some(x => x.id === 'f' + id && x.zeit === 'fern'), 'Fernpartie steht in „Letzte Partien“');
    const neuFern = async (tage, farbe = 0) => { const [, o] = await api('fern/neu', { an: b.ich.id, tage, farbe }, a.schlüssel); await api('fern/antwort', { id: o.partie.id, ja: true }, b.schlüssel); return o.partie.id; };
    const id2 = await neuFern(1); l = []; for (const [w, v, z] of [[a, 'e2', 'e4'], [b, 'e7', 'e5']]) { const zz = zug(l, v, z); await api('fern/zug', { id: id2, zug: zz, nr: l.length }, w.schlüssel); l.push(zz); }
    await api('test/frist', { id: id2, frist: 1 }); const z2 = (await api('fern', null, a.schlüssel))[1].liste.find(x => x.id === id2);
    ok(z2 && z2.status === 'ende' && z2.grund === 'zeit' && z2.sieger === 1, 'Frist abgelaufen (stündliche Prüfung): wer dran war, verliert');
    const id3 = await neuFern(7, 1); l = []; for (const [w, v, z] of [[b, 'd2', 'd4'], [a, 'd7', 'd5']]) { const zz = zug(l, v, z); await api('fern/zug', { id: id3, zug: zz, nr: l.length }, w.schlüssel); l.push(zz); }
    await api('fern/remis', { id: id3 }, b.schlüssel); const [, r3] = await api('fern/remis', { id: id3 }, a.schlüssel);
    ok(r3.partie.status === 'ende' && r3.partie.sieger === -1 && r3.partie.grund === 'einigung', 'Remis angeboten und angenommen');
    const [, o4] = await api('fern/neu', { an: b.ich.id, tage: 3 }, a.schlüssel); await api('fern/aufgeben', { id: o4.partie.id }, a.schlüssel);
    ok(!(await api('fern', null, b.schlüssel))[1].liste.some(x => x.id === o4.partie.id), 'Anfrage zurückgezogen: verschwindet beim Freund');
    const [, e1] = await api('anmelden', { wer: n + 'e', geheim: g }); await api('konto', { geheim: g }, e1.schlüssel, 'DELETE');
    // Turnier unter Freunden: einladen, zusagen/absagen, starten (jeder gegen jeden als Fernschach), Tabelle und Sieger
    const c = await neuKonto(n + 'c'), d = await neuKonto(n + 'd'), f = await neuKonto(n + 'f'), einl = (await api('ich', null, a.schlüssel))[1].einlade;
    for (const x of [c, d]) await api('freund', { code: einl }, x.schlüssel);
    ok((await api('turnier/neu', { name: 'X', tage: 3, freunde: [b.ich.id] }, a.schlüssel))[1].fehler === 'turnierzahl', 'Turnier: mindestens 2 Freunde');
    ok((await api('turnier/neu', { name: 'X', tage: 3, freunde: [b.ich.id, f.ich.id] }, a.schlüssel))[0] === 403, 'Turnier: nur mit Freunden');
    const [t0, to] = await api('turnier/neu', { name: 'Familie', tage: 3, freunde: [b.ich.id, c.ich.id, d.ich.id] }, a.schlüssel), tid = to.turnier && to.turnier.id;
    ok(t0 === 200 && to.turnier.status === 'offen' && (await api('turnier', null, c.schlüssel))[1].liste.some(t => t.id === tid && t.spieler.find(s => s.id === c.ich.id).status === 'eingeladen'), 'Turnier angelegt: Einladung steht bei den Freunden');
    ok((await api('turnier/start', { id: tid }, a.schlüssel))[1].fehler === 'turnierwenig', 'Start erst, wenn 3 Spieler zugesagt haben');
    for (const [x, ja] of [[b, true], [c, true], [d, false]]) await api('turnier/antwort', { id: tid, ja }, x.schlüssel);
    ok(!(await api('turnier', null, d.schlüssel))[1].liste.some(t => t.id === tid), 'abgesagt: Turnier verschwindet beim Freund');
    ok((await api('turnier/start', { id: tid }, b.schlüssel))[0] === 403, 'nur wer das Turnier angelegt hat, startet es');
    const [s1, so] = await api('turnier/start', { id: tid }, a.schlüssel), T = so.turnier;
    ok(s1 === 200 && T.status === 'läuft' && T.partien.length === 3 && [a, b, c].every(x => T.partien.filter(p => p.weiss.id === x.ich.id).length === 1), 'gestartet: 3 Partien, jeder einmal mit Weiß');
    ok((await api('fern', null, c.schlüssel))[1].liste.filter(p => p.turnier === tid).length === 2, 'Turnierpartien stehen in der Fernschach-Liste');
    const paar = (x, y) => T.partien.find(p => [p.weiss.id, p.schwarz.id].sort().join() === [x.ich.id, y.ich.id].sort().join()), wer = (p, id) => [a, b, c].find(x => x.ich.id === id);
    const spiel = async (p, folge) => { let l = []; for (const [v, z] of folge) { const w = wer(p, l.length % 2 ? p.schwarz.id : p.weiss.id), zz = zug(l, v, z); await api('fern/zug', { id: p.id, zug: zz, nr: l.length }, w.schlüssel); l.push(zz); } return l; };
    // a schlägt b (Matt), b–c Remis, c lässt gegen a die Frist verstreichen
    const ab = paar(a, b); await spiel(ab, ab.weiss.id === b.ich.id ? [['f2', 'f3'], ['e7', 'e5'], ['g2', 'g4'], ['d8', 'h4']] : [['e2', 'e4'], ['f7', 'f6'], ['d2', 'd4'], ['g7', 'g5'], ['d1', 'h5']]);
    const bc = paar(b, c); await spiel(bc, [['e2', 'e4'], ['e7', 'e5']]); await api('fern/remis', { id: bc.id }, wer(bc, bc.weiss.id).schlüssel); await api('fern/remis', { id: bc.id }, wer(bc, bc.schwarz.id).schlüssel);
    let [, z1] = await api('turnier/' + tid, null, c.schlüssel); ok(z1.turnier.status === 'läuft' && z1.turnier.tabelle[0].id === a.ich.id && z1.turnier.tabelle[0].punkte === 1, 'Zwischenstand: Tabelle nach 2 Partien');
    const ac = paar(a, c); if (ac.weiss.id === a.ich.id) await spiel(ac, [['e2', 'e4']]); await api('test/frist', { id: ac.id, frist: 1 });
    const [, zE] = await api('turnier/' + tid, null, b.schlüssel), E = zE.turnier, acE = E.partien.find(p => p.id === ac.id);
    ok(acE.status === 'ende' && acE.grund === 'zeit' && (acE.sieger === 0) === (acE.weiss.id === a.ich.id), 'Turnier: wer die Frist verstreichen lässt, verliert – auch ohne Zug');
    ok(E.status === 'ende' && E.sieger === a.ich.id && E.tabelle.map(x => x.punkte).join() === '2,0.5,0.5' && E.tabelle[0].siege === 2, 'alle Partien fertig: Turnier beendet, Tabelle 2 · ½ · ½, Sieger steht fest');
    ok((await api('turnier/' + tid, null, d.schlüssel))[0] === 404, 'wer abgesagt hat, sieht das Turnier nicht');
    // Wochen-Rangliste: Tages-Aufgabe zählt einmal am Tag, bestes Zeit-Ergebnis, Siege zählt der Server
    for (const o of [{ art: 'tag' }, { art: 'tag' }, { art: 'zeit', wert: 7 }, { art: 'zeit', wert: 5 }]) await api('woche', o, a.schlüssel);
    ok((await api('woche', { art: 'zeit', wert: 99 }, a.schlüssel))[0] === 400, 'Woche: unglaubwürdiges Zeit-Ergebnis abgelehnt');
    const [, w1] = await api('woche?art=freunde', null, a.schlüssel), wb = (await api('woche', null, b.schlüssel))[1];
    ok(w1.ich.zeit === 7 && [0, 1, 2, 3, 4, 5, 6].filter(i => w1.ich.tage >> i & 1).length === 1 && w1.ich.siege >= 1 && w1.ich.punkte === 3 + 7 + 2 * w1.ich.siege, 'Woche: Tages-Aufgabe 1× gezählt, bestes Zeit-Ergebnis, Siege ×2');
    ok(wb.ich.siege >= 2 && w1.liste.length >= 2 && w1.liste.every((x, i) => !i || w1.liste[i - 1].punkte >= x.punkte) && w1.liste.some(x => x.id === b.ich.id) && w1.platz >= 1, 'Woche (Freunde): Reihenfolge nach Punkten, Platz unter allen');
    ok(/^\d{4}-W\d\d$/.test(w1.woche) && w1.bis > Date.now() && w1.bis - Date.now() <= 7 * 864e5, 'Woche: Wochenname und Ende stimmen');
    // Spielerprofil: Verlauf, Bilanz gegen mich, Freundschaft, Erfolge aus der Sicherung
    await api('sicherung', { daten: { erfolge: { sieg: '2026-12-10', turnier: '2026-12-10' } } }, a.schlüssel, 'PUT');
    const [p0, pa] = await api('spieler/' + a.ich.id, null, b.schlüssel), ia = (await api('ich', null, a.schlüssel))[1].ich;
    ok(p0 === 200 && pa.spieler.name === n + 'a' && pa.verlauf.length >= 2 && pa.verlauf[pa.verlauf.length - 1].w === ia.wertung && pa.verlauf[0].w === 1200, 'Profil: Wertungsverlauf von 1200 bis heute');
    ok(pa.freund === 'ja' && pa.bilanz.niederlage >= 1 && pa.erfolge.includes('turnier') && pa.woche > 0 && pa.partien.length >= 1, 'Profil: Freund, Bilanz gegen mich, Erfolge und Wochenpunkte');
    ok((await api('spieler/' + f.ich.id, null, a.schlüssel))[1].freund === null && (await api('spieler/999999999', null, a.schlüssel))[0] === 404, 'Profil: Fremder ohne Freundschaft; unbekannter Spieler 404');
    for (const x of [c, d, f]) await api('konto', { geheim: g }, x.schlüssel, 'DELETE');
    ok((await api('turnier', null, a.schlüssel))[1].liste.some(t => t.id === tid), 'beendetes Turnier bleibt in der Liste, auch wenn ein Spieler sein Konto löscht'); }
  // Varianten online: Live-Räuberschach (Schlagzwang prüft der Server) und Fernschach 960 – ungewertet, Siege zählen trotzdem für die Woche
  try {
    const R = await import(path.join(wurzel, 'server', 'regeln.js')), F = s => 'abcdefgh'.indexOf(s[0]) + (s[1] - 1) * 8, such = (st, v, z) => st.züge().find(x => R.zVon(x) === F(v) && R.zNach(x) === F(z)) ?? (F(v) | F(z) << 6);
    const wa0 = (await api('ich', null, a.schlüssel))[1].ich.wertung, sg0 = (await api('woche', null, a.schlüssel))[1].ich.siege;
    const la = await ws('/ws', a.schlüssel), lb = await ws('/ws', b.schlüssel); await warte(la, 'hallo'); await warte(lb, 'hallo');
    la.send(JSON.stringify({ art: 'einladen', an: b.ich.id, zeit: '5', farbe: 0, vname: 'raeuber' })); const e = await warte(lb, 'einladung'); ok(e.e.vname === 'raeuber', 'Varianten: Einladung trägt die Variante (Räuberschach)');
    lb.send(JSON.stringify({ art: 'annehmen', nr: e.e.nr })); const pa = await warte(la, 'partie'); await warte(lb, 'partie');
    const A = await ws('/ws/partie/' + pa.id, a.schlüssel), B = await ws('/ws/partie/' + pa.id, b.schlüssel), za = await warte(A, 'zustand'); await warte(B, 'zustand'); ok(za.vname === 'raeuber' && pa.vname === 'raeuber', 'Varianten: Partie läuft als Räuberschach');
    const st = new R.Stellung('raeuber', 1); let nr = 0; for (const [w, v, z] of [[A, 'e2', 'e4'], [B, 'd7', 'd5']]) { const zz = such(st, v, z); w.send(JSON.stringify({ art: 'zug', zug: zz, nr })); await warte(A, 'zug'); await warte(B, 'zug'); st.ziehe(zz); nr++; }
    A.send(JSON.stringify({ art: 'zug', zug: such(st, 'a2', 'a3'), nr: 2 })); ok((await warte(A, 'zustand')).züge.length === 2, 'Varianten: Räuberschach – ohne Schlagen wird der Zug abgelehnt (Schlagzwang)');
    A.send(JSON.stringify({ art: 'zug', zug: such(st, 'e4', 'd5'), nr: 2 })); await warte(A, 'zug'); ok(true, 'Varianten: der Pflicht-Schlagzug wird angenommen');
    B.send(JSON.stringify({ art: 'aufgeben' })); const en = (await warte(A, 'ende')).ende;
    ok(en.sieger === 0 && !en.gewertet && en.dw === 0 && (await api('ich', null, a.schlüssel))[1].ich.wertung === wa0, 'Varianten: ungewertet – Wertung bleibt gleich');
    const pl = (await api('partien', null, a.schlüssel))[1].liste[0], sg1 = (await api('woche', null, a.schlüssel))[1].ich.siege;
    ok(pl.vname === 'raeuber' && pl.dw === 0 && sg1 === sg0 + 1, 'Varianten: steht als Räuberschach in „Letzte Partien“, der Sieg zählt für die Woche');
    for (const w of [la, lb, A, B]) w.close();
    // Fernschach 960: beide bekommen dieselbe gewürfelte Grundreihe
    const [, fo] = await api('fern/neu', { an: b.ich.id, tage: 1, farbe: 0, vname: 's960' }, a.schlüssel), fp = fo.partie;
    ok(fp.vname === 's960' && fp.seed > 0, 'Varianten: Fernschach 960 mit Seed');
    const fb = (await api('fern', null, b.schlüssel))[1].liste.find(x => x.id === fp.id); ok(fb && fb.vname === 's960' && fb.seed === fp.seed, 'Varianten: Freund sieht dieselbe Variante und denselben Seed');
    await api('fern/antwort', { id: fp.id, ja: true }, b.schlüssel); const s9 = new R.Stellung('s960', fp.seed), zz = s9.züge()[0];
    s9.ziehe(zz); const zb = s9.züge()[0]; ok((await api('fern/zug', { id: fp.id, zug: zz, nr: 0 }, a.schlüssel))[0] === 200 && (await api('fern/zug', { id: fp.id, zug: zb, nr: 1 }, b.schlüssel))[0] === 200, 'Varianten: erlaubte 960-Züge werden angenommen');
    const [, fq] = await api('fern/neu', { an: b.ich.id, tage: 1, vname: 'quatsch' }, a.schlüssel); ok(fq.partie.vname === 'normal', 'Varianten: unbekannte Variante wird Normal-Schach'); await api('fern/aufgeben', { id: fq.partie.id }, a.schlüssel);
    const fz = (await api('fern/aufgeben', { id: fp.id }, b.schlüssel))[1].partie; ok(fz.status === 'ende' && fz.sieger === 0 && fz.dw === 0 && fz.ds === 0, 'Varianten: Fernpartie 960 beendet, ungewertet');
  } catch (x) { ok(false, 'Varianten: ' + x.message); }
  // Rätsel-Duell: nur unter Freunden, gleicher Seed für beide, Ergebnis 0–40 je einmal, Sieger zählt für die Woche, Ablauf nach 48 Stunden
  try {
    const [d0, dn] = await api('duell/neu', { an: b.ich.id }, a.schlüssel), du = dn.duell;
    ok(d0 === 200 && du.seed > 0 && du.status === 'offen' && du.an.id === b.ich.id, 'Rätsel-Duell: angelegt, Seed vom Server');
    ok((await api('duell', null, b.schlüssel))[1].liste.some(x => x.id === du.id && x.seed === du.seed), 'Rätsel-Duell: Freund sieht es mit demselben Seed');
    const fr = await neuKonto(n + 'q'); ok((await api('duell/neu', { an: fr.ich.id }, a.schlüssel))[0] === 403, 'Rätsel-Duell: nur mit Freunden');
    ok((await api('duell/ergebnis', { id: du.id, wert: 41 }, a.schlüssel))[0] === 400 && (await api('duell/ergebnis', { id: du.id, wert: -1 }, a.schlüssel))[0] === 400 && (await api('duell/ergebnis', { id: du.id, wert: 3 }, fr.schlüssel))[0] === 404, 'Rätsel-Duell: Ergebnis nur 0–40, Fremde dürfen nicht melden');
    const sg0 = (await api('woche', null, b.schlüssel))[1].ich.siege, [e1, e1o] = await api('duell/ergebnis', { id: du.id, wert: 5 }, a.schlüssel);
    ok(e1 === 200 && e1o.duell.status === 'offen' && (await api('duell/ergebnis', { id: du.id, wert: 9 }, a.schlüssel))[0] === 409, 'Rätsel-Duell: jeder meldet nur einmal');
    const [, e2] = await api('duell/ergebnis', { id: du.id, wert: 7 }, b.schlüssel);
    ok(e2.duell.status === 'ende' && e2.duell.sieger === b.ich.id && (await api('woche', null, b.schlüssel))[1].ich.siege === sg0 + 1, 'Rätsel-Duell: 5 : 7 – Sieger steht fest, +1 Sieg für die Woche');
    const x1 = (await api('duell/neu', { an: b.ich.id }, a.schlüssel))[1].duell, x2 = (await api('duell/neu', { an: b.ich.id }, a.schlüssel))[1].duell; await api('duell/ergebnis', { id: x1.id, wert: 2 }, a.schlüssel);
    await api('test/frist', { duell: x1.id, erstellt: 1 }); await api('test/frist', { duell: x2.id, erstellt: 1 });
    const l = (await api('duell', null, a.schlüssel))[1].liste, y1 = l.find(x => x.id === x1.id);
    ok(y1 && y1.status === 'ende' && y1.sieger === a.ich.id && !l.some(x => x.id === x2.id), 'Rätsel-Duell: nach 48 Stunden gewinnt, wer gespielt hat; ungespielte Duelle verschwinden');
    await api('konto', { geheim: g }, fr.schlüssel, 'DELETE');
  } catch (x) { ok(false, 'Rätsel-Duell: ' + x.message); }
  // Ligen: am Montag steigen die Besten auf, wer keine Punkte hat, steigt ab (im Test nur für die eigenen Testkonten)
  try {
    const L = []; for (let i = 0; i < 5; i++) L.push(await neuKonto(n + 'L' + i)); const ids = L.map(x => x.ich.id);
    for (let i = 0; i < 4; i++) await api('woche', { art: 'zeit', wert: 20 - 5 * i }, L[i].schlüssel);
    const [, w0] = await api('woche?art=liga', null, L[0].schlüssel), pos = ids.slice(0, 4).map(id => w0.liste.findIndex(x => x.id === id));
    ok(w0.liga.stufe === 0 && w0.liga.platz >= 1 && pos.every((p, i) => p >= 0 && (!i || p > pos[i - 1])) && w0.liste.every((x, i) => !i || w0.liste[i - 1].punkte >= x.punkte), 'Liga: alle starten in Bronze, Liste nach Punkten');
    ok((await api('test/liga', {}))[0] === 400, 'Liga: Testweg nur mit genannten Konten');
    const [, t1] = await api('test/liga', { nur: ids }), [, t2] = await api('test/liga', { nur: ids });
    ok(t1.wechsel.length === 1 && t1.wechsel[0].id === ids[0] && t1.wechsel[0].nach === 1 && t1.wechsel[0].platz === 1 && t2.wechsel.length === 0, 'Liga: von 4 Aktiven steigt der Beste auf; ein zweiter Lauf ändert nichts');
    const [, w1] = await api('woche?art=liga', null, L[0].schlüssel), [, sp] = await api('spieler/' + ids[0], null, L[1].schlüssel);
    ok(w1.liga.stufe === 1 && w1.liga.wechsel && w1.liga.wechsel.von === 0 && w1.liga.wechsel.nach === 1 && w1.liste.some(x => x.id === ids[0]) && !w1.liste.some(x => x.id === ids[1]) && sp.liga === 1, 'Liga: jetzt in Silber – Liste, Wechsel-Meldung und Profil stimmen');
    const d = new Date(Date.now() - 7 * 864e5); d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7)); const vor = d.getUTCFullYear() + '-W' + String(Math.ceil(((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7)).padStart(2, '0');
    const [, t3] = await api('test/liga', { woche: vor, nur: [ids[0], ids[4]] });
    ok(t3.wechsel.length === 1 && t3.wechsel[0].id === ids[0] && t3.wechsel[0].nach === 0 && (await api('woche?art=liga', null, L[4].schlüssel))[1].liga.stufe === 0, 'Liga: ohne Punkte steigt man ab, unter Bronze geht es nicht');
    for (const x of L) await api('konto', { geheim: g }, x.schlüssel, 'DELETE');
  } catch (x) { ok(false, 'Liga: ' + x.message); }
  // Eigene Rätsel: nur an Freunde, die Stellung prüft der Server, der Freund meldet einmal, offene verfallen nach 14 Tagen
  try {
    const fen = '8/7k/R7/1R6/8/8/8/4K3 w - - 0 1', neu = (o, t) => api('raetsel/neu', { an: b.ich.id, fen, n: 2, l: [11, 22, 33], ...o }, t || a.schlüssel);
    const [r0, ro] = await neu({}), rt = ro.raetsel;
    ok(r0 === 200 && rt.status === 'offen' && rt.n === 2 && rt.an.id === b.ich.id && (await api('raetsel', null, b.schlüssel))[1].liste.some(x => x.id === rt.id && x.fen === fen && x.l.length === 3), 'Eigenes Rätsel: geschickt, der Freund sieht Stellung und Lösung');
    const fr = await neuKonto(n + 'r'); ok((await api('raetsel/neu', { an: fr.ich.id, fen, n: 2, l: [1, 2, 3] }, a.schlüssel))[0] === 403, 'Eigenes Rätsel: nur an Freunde');
    const fehl = []; for (const f of ['8/7k/R7/1R6/8/8/8/4KK2 w - - 0 1', '4k3/8/8/8/8/8/4r3/4K3 b - - 0 1', '7P/7k/8/8/8/8/8/4K3 w - - 0 1', 'kaputt', '8/7k/R7/1R6/8/8/8/4K3 w KQ - 0 1']) fehl.push((await neu({ fen: f }))[1].fehler);
    ok(fehl.every(x => x === 'fen'), 'Eigenes Rätsel: falsche Stellungen abgelehnt (zwei Könige, Schach für den Falschen, Bauer auf der 8. Reihe, Unsinn, Rochade)');
    ok((await neu({ n: 4, l: [1, 2, 3, 4, 5, 6, 7] }))[0] === 400 && (await neu({ l: [1, 2] }))[0] === 400, 'Eigenes Rätsel: Matt in 1–3 mit passender Lösung');
    ok((await api('raetsel/ergebnis', { id: rt.id, geloest: true }, a.schlüssel))[0] === 404 && (await api('raetsel/ergebnis', { id: rt.id, geloest: 'ja' }, b.schlüssel))[0] === 400, 'Eigenes Rätsel: nur der Empfänger meldet, und nur ja oder nein');
    const [e1, e1o] = await api('raetsel/ergebnis', { id: rt.id, geloest: true }, b.schlüssel);
    ok(e1 === 200 && e1o.raetsel.status === 'geloest' && (await api('raetsel/ergebnis', { id: rt.id, geloest: false }, b.schlüssel))[0] === 409 && (await api('raetsel', null, a.schlüssel))[1].liste.find(x => x.id === rt.id).status === 'geloest', 'Eigenes Rätsel: einmal gelöst, der Bauer sieht es');
    const [, r2] = await neu({}); await api('test/frist', { raetsel: r2.raetsel.id, erstellt: 1 });
    ok(!(await api('raetsel', null, b.schlüssel))[1].liste.some(x => x.id === r2.raetsel.id), 'Eigenes Rätsel: ungelöst nach 14 Tagen weg');
    await api('konto', { geheim: g }, fr.schlüssel, 'DELETE');
  } catch (x) { ok(false, 'Eigenes Rätsel: ' + x.message); }
  // Vereine: gründen, beitreten, Wochenpunkte zusammen, entfernen, verlassen
  try { const vn = 'Klub ' + n.slice(1);
    ok((await api('verein/neu', { name: 'ab' }, a.schlüssel))[0] === 400, 'Verein: zu kurzer Name wird abgelehnt');
    const [v0, vo] = await api('verein/neu', { name: vn }, a.schlüssel), code = vo.verein && vo.verein.code;
    ok(v0 === 200 && vo.verein.name === vn && vo.verein.ersteller === a.ich.id && vo.verein.mitglieder.length === 1, 'Verein: gegründet, der Gründer ist Mitglied');
    const vc = await neuKonto(n + 'v'); ok((await api('verein/neu', { name: vn.toUpperCase() }, vc.schlüssel))[1].fehler === 'vereinvergeben', 'Verein: derselbe Name geht nicht zweimal');
    ok((await api('verein/neu', { name: vn + '2' }, a.schlüssel))[1].fehler === 'schonverein', 'Verein: nur ein Verein pro Spieler');
    const [i0, io] = await api('verein/info', { code }, b.schlüssel); ok(i0 === 200 && io.verein.name === vn && io.verein.mitglieder === 1 && (await api('verein/info', { code: 'nichts' }, b.schlüssel))[0] === 404, 'Verein: Einladungslink zeigt den Verein, falscher Code nicht');
    const [j0, jo] = await api('verein/beitreten', { code }, b.schlüssel); ok(j0 === 200 && jo.verein.mitglieder.length === 2 && (await api('verein/beitreten', { code }, b.schlüssel))[0] === 200, 'Verein: Beitritt per Code (doppelt schadet nicht)');
    await api('woche', { art: 'zeit', wert: 7 }, b.schlüssel); await api('woche', { art: 'zeit', wert: 5 }, a.schlüssel); const [, g1] = await api('verein', null, a.schlüssel);
    { const wa = (await api('woche', null, a.schlüssel))[1].ich.punkte, wb = (await api('woche', null, b.schlüssel))[1].ich.punkte;
      ok(wa >= 5 && wb >= 7 && g1.verein.punkte === wa + wb && g1.rangliste.some(x => x.id === g1.verein.id && x.punkte === wa + wb && x.mitglieder === 2), `Verein: Wochenpunkte der Mitglieder zählen zusammen (${wa} + ${wb} = ${g1.verein.punkte}) und stehen in der Vereins-Rangliste`); }
    ok((await api('spieler/' + b.ich.id, null, a.schlüssel))[1].verein === vn, 'Verein: steht im Spielerprofil');
    { const [c0, co] = await api('verein/chat', { text: 'hallo du arschloch' }, b.schlüssel); await api('verein/chat', { sticker: 3 }, a.schlüssel);
      const [, cl] = await api('verein/chat', null, a.schlüssel);
      ok(c0 === 200 && co.liste[0].text === 'hallo du *********' && cl.liste.length === 2 && cl.liste[1].sticker === 3 && cl.liste[0].name === n + 'b', 'Vereins-Chat: Text mit Filter und Sticker, für alle Mitglieder');
      ok((await api('verein/chat', { sticker: 12 }, a.schlüssel))[0] === 400 && (await api('verein/chat', { text: '  ' }, a.schlüssel))[0] === 400 && (await api('verein/chat', null, vc.schlüssel))[0] === 403, 'Vereins-Chat: falscher Sticker, leerer Text und Fremde werden abgelehnt');
      ok((await api('verein/chatLoeschen', { id: cl.liste[1].id }, b.schlüssel))[0] === 403 && (await api('verein/chatLoeschen', { id: cl.liste[0].id }, a.schlüssel))[1].liste.length === 1, 'Vereins-Chat: Gründer darf löschen, andere nur eigene Nachrichten'); }
    ok((await api('verein/entfernen', { id: a.ich.id }, b.schlüssel))[0] === 403, 'Verein: nur der Gründer darf jemanden entfernen');
    const [k0, ko] = await api('verein/entfernen', { id: b.ich.id }, a.schlüssel); ok(k0 === 200 && ko.verein.mitglieder.length === 1 && !(await api('verein', null, b.schlüssel))[1].verein, 'Verein: Gründer entfernt ein Mitglied');
    await api('verein/beitreten', { code }, b.schlüssel); const [, l1] = await api('verein/verlassen', {}, a.schlüssel);
    ok(!l1.verein && (await api('verein', null, b.schlüssel))[1].verein.ersteller === b.ich.id, 'Verein: verlässt der Gründer den Verein, übernimmt das nächste Mitglied');
    await api('verein/verlassen', {}, b.schlüssel); ok((await api('verein/info', { code }, b.schlüssel))[0] === 404, 'Verein: verlässt der Letzte den Verein, ist er weg');
    await api('konto', { geheim: g }, vc.schlüssel, 'DELETE');
  } catch (x) { ok(false, 'Verein: ' + x.message); }
  // Blitz-Arena: Test-Fenster, automatische Paarung (nicht zweimal derselbe Gegner), Punkte mit Serie, Ende mit Sternen
  try { const [, f0] = await api('test/arena', { tag: n.slice(1), dauer: 600000 }), sp = []; for (const k of [1, 2, 3, 4]) sp.push(await neuKonto(n + 'r' + k));
    const [, a0] = await api('arena', null, sp[0].schlüssel); ok(a0.fenster.offen && a0.fenster.tag === f0.tag && a0.zeit === '3+0', 'Arena: Test-Fenster ist offen (3+0)');
    const L = []; for (const x of sp) { const w = await ws('/ws', x.schlüssel); await warte(w, 'hallo'); L.push(w); }
    const R = await import(path.join(wurzel, 'server', 'regeln.js')), F = q => 'abcdefgh'.indexOf(q[0]) + (q[1] - 1) * 8;
    const rein = async (i, letzter) => { L[i].send(JSON.stringify({ art: 'arenaRein', letzter: letzter ? sp[letzter - 1].ich.id : 0 })); await warte(L[i], 'arenaWartet'); };
    const spiel = async (i, j, erg) => { const pi = await warte(L[i], 'partie'), pj = await warte(L[j], 'partie'); if (pi.id !== pj.id || pi.arena !== f0.tag) throw Error('falsche Paarung ' + i + '-' + j);
      const W = await ws('/ws/partie/' + pi.id, sp[i].schlüssel), V = await ws('/ws/partie/' + pi.id, sp[j].schlüssel), zi = await warte(W, 'zustand'); await warte(V, 'zustand');
      const iWeiss = pi.weiss.id === sp[i].ich.id, ww = iWeiss ? W : V, sw = iWeiss ? V : W, st = new R.Stellung('normal', 1);
      const zug = (w, v, z, nr) => { const zz = st.züge().find(x => R.zVon(x) === F(v) && R.zNach(x) === F(z)); st.ziehe(zz); w.send(JSON.stringify({ art: 'zug', zug: zz, nr })); };
      zug(ww, 'e2', 'e4', 0); await warte(W, 'zug'); await warte(V, 'zug'); zug(sw, 'e7', 'e5', 1); await warte(W, 'zug'); await warte(V, 'zug');
      if (erg === 'remis') { W.send('{"art":"remis"}'); await warte(V, 'remis'); V.send('{"art":"remis"}'); } else (erg === 'i' ? V : W).send('{"art":"aufgeben"}');
      const e = (await warte(W, 'ende')).ende; W.send('{"art":"revanche"}'); await new Promise(r => setTimeout(r, 200)); const rev = V.q.some(m => m.art === 'revanche'); W.close(); V.close(); return { e, zi, rev }; };
    await rein(0); await rein(1); const g1 = spiel(0, 1, 'i'); await rein(2); await rein(3); const g2 = spiel(2, 3, 'remis'); const r1 = await g1; await g2;
    ok(r1.zi.arena === f0.tag && r1.e.arena === f0.tag && r1.e.grund === 'aufgabe' && !r1.rev, 'Arena: zwei Wartende werden sofort gepaart, Partie läuft als Arena-Partie, keine Revanche');
    await rein(0, 2); await rein(1, 1); await new Promise(r => setTimeout(r, 500)); ok(!L[0].q.some(m => m.art === 'partie'), 'Arena: der letzte Gegner wird nicht sofort wieder gepaart');
    await rein(2, 4); const g3 = spiel(0, 2, 'i'); await rein(3, 3); const g4 = spiel(3, 1, 'i'); await g3; await g4;
    await rein(0, 3); await rein(3, 2); const g5 = spiel(0, 3, 'i'); await rein(1, 4); await rein(2, 1); const g6 = spiel(2, 1, 'i'); await g5; await g6;
    const [, a1] = await api('arena', null, sp[0].schlüssel), z = id => a1.liste.find(x => x.id === sp[id].ich.id) || {};
    ok(z(0).punkte === 8 && z(0).siege === 3 && z(0).serie === 3 && a1.liste[0].id === sp[0].ich.id, `Arena: Sieg 2, Sieg 2, dritter Sieg in Folge 4 = 8 Punkte, Platz 1 (${z(0).punkte})`);
    ok(z(2).punkte === 3 && z(3).punkte === 3 && z(1).punkte === 0 && z(1).partien === 3, 'Arena: Remis 1, Niederlage 0');
    await api('test/arena', { tag: n.slice(1), zu: true }); const [, a2] = await api('arena', null, sp[0].schlüssel);
    ok(!a2.fenster.offen && a2.zeigt === f0.tag && a2.ich.platz === 1 && a2.ich.sterne === 50 && a2.preis === 50, 'Arena: nach dem Ende Platz 1 mit 50 ★ zum Abholen');
    ok((await api('arena/abholen', {}, sp[0].schlüssel))[1].sterne === 50 && (await api('arena/abholen', {}, sp[0].schlüssel))[1].sterne === 0, 'Arena: Sterne nur einmal abholen');
    L[1].send(JSON.stringify({ art: 'arenaRein' })); ok(!!(await warte(L[1], 'arenaZu')), 'Arena: nach dem Ende kein Mitmachen mehr');
    for (const w of L) w.close(); for (const x of sp) await api('konto', { geheim: g }, x.schlüssel, 'DELETE');
  } catch (x) { ok(false, 'Arena: ' + x.message); }
  // Admin: Meldung ansehen, Spieler sperren und entsperren
  await api('melden', { id: b.ich.id, partie: 'x', text: 'B: du *****' }, a.schlüssel);
  ok((await api('admin/meldungen', null, b.schlüssel))[0] === 403, 'ohne Admin-Recht keine Meldungen');
  await api('test/admin', { id: a.ich.id }, null);
  const [m1, m1o] = await api('admin/meldungen', null, a.schlüssel), meld = m1 === 200 && m1o.liste.find(x => x.an.id === b.ich.id);
  ok(!!meld && meld.text.includes('B: du') && meld.von.name === n + 'a', 'Admin sieht die Meldung mit Text und Namen');
  ok((await api('admin/sperren', { id: b.ich.id }, a.schlüssel))[0] === 200 && (await api('ich', null, b.schlüssel))[0] === 401, 'gesperrt: alte Anmeldung gilt nicht mehr');
  const [gs, go] = await api('anmelden', { wer: n + 'b', geheim: g });
  ok(gs === 403 && go.fehler === 'gesperrt' && (await api('admin/gesperrt', null, a.schlüssel))[1].liste.some(x => x.id === b.ich.id), 'gesperrt: Anmelden geht nicht, steht in der Sperrliste');
  ok(!(await api('rangliste'))[1].liste.some(x => x.id === b.ich.id), 'gesperrt: nicht in der Rangliste');
  await api('admin/sperren', { id: b.ich.id, an: false }, a.schlüssel); const [es, eo] = await api('anmelden', { wer: n + 'b', geheim: g }); b.schlüssel = eo.schlüssel;
  await api('admin/erledigt', { id: meld && meld.id }, a.schlüssel);
  ok(es === 200 && !(await api('admin/meldungen', null, a.schlüssel))[1].liste.some(x => x.id === (meld && meld.id)), 'entsperrt: Anmelden geht wieder; Meldung erledigt');
  { const [ds, d] = await api('meineDaten', null, a.schlüssel), t = JSON.stringify(d);
    ok(ds === 200 && d.konto.name === n + 'a' && /@example\.com$/.test(d.konto.email) && !('hash' in d.konto) && !('salz' in d.konto) && Array.isArray(d.partien) && d.partien.length > 0 && Array.isArray(d.freunde) && !t.includes(mail(n + 'b')), 'Meine Daten: eigenes Konto, Freunde, Partien – ohne Passwort-Prüfwert und ohne fremde E-Mail');
    ok((await api('meineDaten'))[0] === 401, 'Meine Daten: nur angemeldet'); }
  ok((await api('konto', { geheim: 'y'.repeat(64) }, b.schlüssel, 'DELETE'))[0] === 401, 'Konto löschen nur mit richtigem Passwort');
  await api('konto', { geheim: g2 }, a.schlüssel, 'DELETE'); await api('konto', { geheim: g }, b.schlüssel, 'DELETE');
  ok((await api('ich', null, a.schlüssel))[0] === 401, 'Konto gelöscht: Anmeldung ungültig');
  if (APP) await handys();
  ende();
})();
async function handys() {
  const { chromium } = require('playwright'), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const U = APP + (APP.includes('?') ? '&' : '?') + 'ansicht=2d&neu&server=' + encodeURIComponent(S), fehlerSeite = [];
  const neu = async (hash, loc) => { const p = await (await b.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, locale: loc || 'de-DE' })).newPage(); p.on('pageerror', e => fehlerSeite.push(e.message)); await mitCodes(p); await p.goto(U + (hash || '')); await p.waitForFunction('window.SC && SC.bereit', null, { timeout: 90000 }); return p; };
  const p = await neu(), name = 'Handy' + Math.floor(Math.random() * 1e6), fehlt = q => q.waitForFunction(() => document.getElementById('oFehler').textContent);
  await p.click('#tProfil'); ok(await p.isVisible('#kKontoNeu') && await p.isVisible('#kKontoAn'), 'Reiter „Profil“: Karte „Dein Konto“ mit Konto anlegen / Anmelden');
  await p.click('#kKontoGastLos'); ok(await p.isVisible('#kKontoGast'), '„Als Gast spielen“: kleine Gast-Zeile bleibt im Profil');
  await p.click('#kKontoGast'); ok(await p.isVisible('#oRAn'), 'Gast-Zeile öffnet Anmelden/Registrieren'); await p.click('#oZurück'); await p.click('#tOnline');
  await p.click('#oRNeu'); await p.fill('#oName', name); await p.fill('#oEmail', mailVon(name)); await p.fill('#oPw', 'geheim1'); await p.fill('#oPw2', 'geheim2'); await p.click('#oLos'); ok((await p.textContent('#oFehler')).includes('nicht gleich'), 'ungleiche Passwörter werden bemerkt');
  await p.fill('#oEmail', 'keine-mail'); await p.click('#oLos'); ok((await p.textContent('#oFehler')).includes('E-Mail'), 'falsche E-Mail wird bemerkt');
  await p.fill('#oEmail', mailVon(name)); await p.fill('#oPw2', 'geheim1'); await p.click('#oLos'); ok((await p.textContent('#oFehler')).includes('Alter') && !(await p.$('#oCode')), 'Registrieren: ohne Häkchen beim Alter geht es nicht');
  ok(!!(await p.$('.orecht a[href="impressum.html"]')) && !!(await p.$('.orecht a[href="datenschutz.html"]')), 'Registrieren: Links zu Impressum und Datenschutz'); await p.locator('#oRegeln').scrollIntoViewIfNeeded(); await bildVon(p, '92-registrieren');
  await p.click('#oAlter'); await p.click('#oLos'); ok((await p.textContent('#oFehler')).includes('Nutzungsbedingungen') && !(await p.$('#oCode')), 'Registrieren: ohne Zustimmung zu den Nutzungsbedingungen geht es nicht'); ok(!!(await p.$('#oRegeln + span a[href="nutzung.html"]')), 'Registrieren: Link zu den Nutzungsbedingungen');
  await p.check('#oRegeln'); await p.click('#oLos'); await p.waitForSelector('#oCode'); await bildVon(p, '50-code');
  ok((await p.textContent('#oInhalt')).includes(mailVon(name)), 'Code-Seite nennt die E-Mail');
  await p.fill('#oCode', '000000'); await p.click('#oLos'); await fehlt(p); ok((await p.textContent('#oFehler')).includes('stimmt nicht'), 'falscher Code wird bemerkt');
  await p.fill('#oCode', await letzterCode(p)); await p.click('#oLos'); await p.waitForSelector('#oBild'); ok((await p.textContent('#oInhalt')).includes(name), 'Profil zeigt den Namen');
  await p.click('#oZurück'); ok((await p.textContent('#kKonto')).includes(name), 'Startseite zeigt danach „Angemeldet als“ mit Namen'); await p.click('#tProfil'); await p.click('#kKontoIch'); await p.waitForSelector('#oSichern'); ok(await p.evaluate(() => document.getElementById('tProfil').classList.contains('an')), 'Konto-Ansicht: Reiter „Profil“ leuchtet');
  await p.evaluate(() => { SC.lager.schreib('lektionen', [0, 1, 2]); SC.lager.schreib('rekord', 7); }); await p.click('#oSichern'); await p.waitForTimeout(800);
  const q = await neu(); await q.evaluate(() => SC.lager.schreib('lektionen', [5])); await q.click('#tOnline'); await q.fill('#oName', mailVon(name)); await q.fill('#oPw', 'falsch1'); await q.click('#oLos'); await fehlt(q);
  ok((await q.textContent('#oFehler')).includes('stimmt nicht'), 'zweites Handy: falsches Passwort abgelehnt');
  await q.fill('#oPw', 'geheim1'); await q.click('#oLos'); await q.waitForSelector('#oBild'); await q.waitForTimeout(300);
  ok(JSON.stringify(await q.evaluate(() => [SC.lager.lies('lektionen'), SC.lager.lies('rekord')])) === '[[5,0,1,2],7]', 'zweites Handy: Fortschritt übernommen und mit dem eigenen vereint');
  await q.click('#oZumKonto'); await q.click('#oAbmelden'); await q.waitForSelector('#oVergessen'); await q.click('#oVergessen'); await q.fill('#oName', name); await q.click('#oLos'); await q.waitForSelector('#oCode'); await bildVon(q, '51-vergessen');
  await q.fill('#oCode', await letzterCode(q)); await q.fill('#oPw', 'neues12'); await q.fill('#oPw2', 'neues12'); await q.click('#oLos');
  await q.waitForSelector('#oBild'); ok(true, 'Passwort vergessen: Code aus der Mail, neues Passwort gesetzt');
  await q.click('#oZumKonto'); await q.click('#oEmailNeu'); await q.fill('#oEmail', mailVon(name + 'x')); await q.fill('#oAlt', 'neues12'); await q.click('#oLos'); await q.waitForSelector('#oCode'); await q.fill('#oCode', await letzterCode(q)); await q.click('#oLos');
  await q.waitForSelector('#oPasswort'); ok((await q.textContent('#oInhalt')).includes('@example.com') && (await q.evaluate(() => SC.lager.lies('konto').email)) === mailVon(name + 'x'), 'E-Mail geändert'); await bildVon(q, '52-profil');
  await q.click('#oPasswort'); await q.fill('#oAlt', 'neues12'); await q.fill('#oNeu', 'drittes3'); await q.fill('#oNeu2', 'drittes3'); await q.click('#oLos'); await q.waitForSelector('#oPasswort'); ok(true, 'Passwort geändert');
  await q.click('#oLöschen'); await q.fill('#oAlt', 'falsch'); await q.click('#oLos'); await fehlt(q); ok((await q.textContent('#oFehler')).includes('stimmt nicht'), 'Löschen mit falschem Passwort abgelehnt');
  await q.fill('#oAlt', 'drittes3'); await q.click('#oLos'); await q.waitForSelector('#oRNeu'); ok(true, 'Konto gelöscht');
  await q.click('#oGast'); ok(!(await q.isVisible('#online')) || !(await q.evaluate(() => document.getElementById('online').classList.contains('an'))), '„Ohne Konto weiterspielen (Gast)“ schließt die Online-Seite'); await q.click('#tOnline');
  await p.click('#oZurück'); await p.click('#tOnline'); await p.waitForSelector('#oRNeu', { timeout: 8000 }); ok(true, 'erstes Handy merkt das gelöschte Konto und zeigt wieder Anmelden');
  await q.context().setOffline(true); await q.click('#oZurück'); await q.click('#tOnline'); ok((await q.textContent('#oInhalt')).includes('Internet'), 'ohne Internet: freundlicher Hinweis');
  await freundePartie(b, neu);
  await fremdePartie(b, neu);
  await langeSuche(b, neu);
  await chatPartie(b, neu);
  await pushHandy(b);
  await fernHandys(b, neu);
  await turnierHandys(b, neu);
  await duellHandys(b, neu);
  await rätselHandys(b, neu);
  await vereinHandys(b, neu);
  ok(!fehlerSeite.length, 'keine Fehler in der Seite ' + fehlerSeite.join(' | ')); await b.close();
}
// Etappe 2: Freund per Einladungslink, Herausfordern, Live-Partie bis Matt, Remis, Revanche, Wiederverbinden, Aufgeben
async function freundePartie(b, neu) {
  const F = n => 'abcdefgh'.indexOf(n[0]) + (+n[1] - 1) * 8, r = Math.floor(Math.random() * 1e6), bild = n => process.env.BILDER ? { path: path.join(process.env.BILDER, n + '.png') } : {};
  const reg = async (p, name) => { await p.click('#tOnline'); await p.click('#oRNeu'); await regForm(p, name); await p.waitForSelector('#oFreunde'); };
  const zug = async (p, a, c) => { await p.waitForFunction(() => SC.P.aktiv && SC.P.st.am === SC.P.farbe && !SC.A.anim, null, { timeout: 20000 }); await p.evaluate(([a, c]) => { SC.tippe(a); SC.tippe(c); }, [F(a), F(c)]); await p.waitForFunction(() => !SC.A.anim); };
  const züge = (p, n) => p.waitForFunction(n => SC.P.züge.length === n, n, { timeout: 15000 });
  const A = await neu(); await reg(A, 'Anna' + r); await A.waitForFunction(() => document.querySelector('#oFreunde .oleer'));
  const code = await A.evaluate(async () => { const o = await fetch(SC.SERVER + '/api/freunde', { headers: { authorization: 'Bearer ' + SC.lager.lies('konto').schlüssel } }).then(r => r.json()); return o.einlade; });
  // Ben öffnet den Einladungslink, legt ein Konto an -> sofort befreundet
  const B = await neu('#freund=' + code); await B.waitForSelector('#oRNeu.an', { timeout: 5000 }); ok(true, 'Einladungslink öffnet „Neues Konto“');
  await regForm(B, 'Ben' + r);
  await B.waitForSelector('[data-fordern]', { timeout: 8000 }); ok(true, 'per Link befreundet');
  await A.waitForSelector('[data-fordern]', { timeout: 8000 }); ok((await A.textContent('#oFreunde')).includes('gerade da'), 'Freund wird als „gerade da“ gezeigt');
  // Ben fordert Anna heraus (Ben Schwarz, 5 Min)
  await B.click('[data-fordern]'); await B.click('#oZeit [data-z="5"]'); await B.click('#oFarbe [data-c="1"]'); await B.screenshot(bild('40-herausfordern')); await B.click('#oLos');
  await A.waitForSelector('#oPost.an', { timeout: 8000 }); await A.screenshot(bild('41-einladung')); ok(await A.evaluate(() => { SC.toast('Probe'); const t = document.getElementById('toast').getBoundingClientRect(), p = document.getElementById('oPost').getBoundingClientRect(); return t.top >= p.bottom; }), 'Einblendung liegt unter der Einladung, nicht über ihren Knöpfen'); ok((await A.textContent('#oPostText')).includes('Ben' + r), 'Einladung erscheint oben beim Freund');
  await A.click('#oPostKnöpfe .gold');
  for (const p of [A, B]) await p.waitForFunction(() => SC.P.modus === 'online' && SC.P.aktiv, null, { timeout: 10000 });
  ok(await A.evaluate(() => SC.P.farbe) === 0 && await B.evaluate(() => SC.P.farbe) === 1, 'Partie startet auf beiden Handys mit den gewünschten Farben');
  await zug(A, 'e2', 'e4'); await züge(B, 1); await zug(B, 'e7', 'e5'); await züge(A, 2); await zug(A, 'f1', 'c4'); await züge(B, 3); await zug(B, 'b8', 'c6'); await züge(A, 4);
  ok(await A.evaluate(() => SC.P.st.fen()) === await B.evaluate(() => SC.P.st.fen()), 'beide Handys zeigen dieselbe Stellung');
  // Cem (Freund von Anna) schaut zu
  const C = await neu('#freund=' + code); await C.waitForSelector('#oRNeu.an', { timeout: 5000 }); await regForm(C, 'Cem' + r);
  await C.waitForSelector('[data-schauen]', { timeout: 8000 }); await C.waitForTimeout(2500); await C.$eval('#oFreunde', e => e.scrollIntoView({ block: 'center' })); await C.screenshot(bild('72-freund-spielt')); ok((await C.textContent('#oFreunde')).includes('spielt gerade'), 'Zuschauen: Freundesliste zeigt „spielt gerade · Zuschauen“');
  await C.click('[data-schauen]'); await C.waitForFunction(() => SC.P.modus === 'zuschauen' && SC.P.züge.length === 4, null, { timeout: 10000 });
  ok(await C.evaluate(() => SC.P.st.fen()) === await A.evaluate(() => SC.P.st.fen()), 'Zuschauen: drittes Handy sieht dieselbe Stellung');
  await A.waitForFunction(() => /Zuschauer: 1/.test(document.getElementById('status').textContent), null, { timeout: 5000 }); await A.screenshot(bild('75-spieler-sieht-zuschauer')); ok(true, 'Zuschauen: Spieler sehen „👁 Zuschauer: 1“');
  ok(!(await C.evaluate(() => { const n = SC.P.züge.length; SC.tippe(12); SC.tippe(28); SC.tippe(11); SC.tippe(27); return SC.P.züge.length !== n; })), 'Zuschauen: Zuschauer kann nicht ziehen');
  ok(!(await B.evaluate(() => { const n = SC.P.züge.length; SC.tippe(12); SC.tippe(28); return SC.P.züge.length !== n; })), 'wer nicht am Zug ist, kann nicht ziehen');
  await A.click('#bRemis'); await B.waitForFunction(() => document.getElementById('bRemis').classList.contains('angebot'), null, { timeout: 5000 }); ok(true, 'Remis-Angebot kommt an');
  // Ben geht ins Menü und spielt kurz gegen den Computer – die Online-Partie bleibt
  await B.click('#bMenü'); await B.click('#tOnline'); await B.waitForSelector('#oZurSpiel', { timeout: 5000 }); await B.screenshot(bild('42-laeuft')); ok(true, 'Online-Seite zeigt die laufende Partie');
  await zug(A, 'd1', 'h5'); await züge(C, 5); await C.waitForTimeout(400); await C.screenshot(bild('73-zuschauen')); ok(true, 'Zuschauen: neuer Zug kommt beim Zuschauer an'); await B.click('#oZurSpiel'); await züge(B, 5); ok(await B.evaluate(() => !document.getElementById('menü').classList.contains('an') && SC.P.modus === 'online'), 'Weiterspielen: zurück im Brett mit dem neuen Zug');
  await zug(B, 'g8', 'f6');
  await B.context().setOffline(true); await B.evaluate(() => SC.online().ws.close()); await A.waitForFunction(() => /ist weg/.test(document.getElementById('status').textContent), null, { timeout: 10000 }); await A.screenshot(bild('43-gegner-weg'));
  ok(true, 'Verbindung weg: Gegner sieht den Countdown'); await B.context().setOffline(false);
  await zug(A, 'h5', 'f7'); for (const p of [A, B]) await p.waitForSelector('#ergebnis.an', { timeout: 20000 });
  ok((await A.textContent('#ergText')).includes('+16') && (await B.textContent('#ergText')).includes('-16'), 'Matt: Sieger +16, Verlierer −16'); await A.screenshot(bild('44-gewonnen'));
  await C.waitForSelector('#ergebnis.an', { timeout: 10000 }); await C.screenshot(bild('74-zuschauen-ende')); ok((await C.textContent('#ergTitel')).includes('Anna' + r) && !!(await C.$('#eErklär')), 'Zuschauen: Ergebnis „Anna gewinnt“ mit „Partie erklären“');
  await B.click('#eRevanche'); await A.waitForFunction(() => document.getElementById('eRevanche').textContent.includes('annehmen'), null, { timeout: 5000 }); await A.click('#eRevanche');
  for (const p of [A, B]) await p.waitForFunction(() => SC.P.aktiv && !SC.P.ende && SC.P.züge.length === 0, null, { timeout: 10000 });
  ok(await A.evaluate(() => SC.P.farbe) === 1, 'Revanche mit getauschten Farben');
  await C.waitForFunction(() => SC.P.modus === 'zuschauen' && !SC.P.ende && SC.P.züge.length === 0, null, { timeout: 10000 }); ok(true, 'Zuschauen: bei der Revanche schaut der Zuschauer weiter zu');
  await C.click('#bAufgeben'); await C.waitForSelector('#oFreunde', { timeout: 8000 }); ok(await C.evaluate(() => !SC.online()), 'Zuschauen: „Verlassen“ führt zur Online-Seite und trennt die Verbindung');
  await zug(B, 'd2', 'd4'); await züge(A, 1); await zug(A, 'd7', 'd5'); await züge(B, 2);
  await A.goto(A.url().replace(/&neu/, '')); await A.waitForFunction('window.SC && SC.bereit'); await A.waitForFunction(() => SC.P.modus === 'online' && SC.P.züge.length === 2, null, { timeout: 10000 }); ok(true, 'App neu geöffnet: Partie geht weiter');
  await B.click('#bRemis'); await A.waitForFunction(() => document.getElementById('bRemis').classList.contains('angebot'), null, { timeout: 5000 }); await A.click('#bRemis');
  await A.waitForFunction(() => SC.P.ende, null, { timeout: 5000 }); ok(await A.evaluate(() => SC.P.ende.grund) === 'einigung', 'Remis vereinbart');
  await A.waitForSelector('#eRevanche'); await A.click('#eRevanche'); await B.waitForSelector('#eRevanche:not([disabled])', { timeout: 8000 }); await B.click('#eRevanche');
  for (const p of [A, B]) await p.waitForFunction(() => SC.P.aktiv && !SC.P.ende && SC.P.züge.length === 0, null, { timeout: 10000 });
  await zug(A, 'e2', 'e4'); await züge(B, 1); await zug(B, 'e7', 'e5'); await züge(A, 2);
  await A.click('#bAufgeben'); ok(!(await A.evaluate(() => SC.P.ende)), 'Aufgeben braucht zweimal Tippen'); await A.click('#bAufgeben');
  await B.waitForFunction(() => SC.P.ende, null, { timeout: 5000 }); ok(await B.evaluate(() => SC.P.ende.grund === 'aufgabe' && SC.P.ende.sieger === 1), 'Aufgeben: der andere gewinnt');
  await A.waitForSelector('#eOnline'); await A.click('#eOnline'); await A.waitForTimeout(500); await A.screenshot(bild('45-online-profil'));
  ok((await A.textContent('#oInhalt')).includes('3 Online-Partien'), 'Profil zählt die Online-Partien');
  // Testkonten wieder löschen
  for (const p of [A, B, C]) await p.evaluate(async () => { const k = SC.lager.lies('konto'); await fetch(SC.SERVER + '/api/konto', { method: 'DELETE', headers: { authorization: 'Bearer ' + k.schlüssel }, body: JSON.stringify({ geheim: await SC.strecke('geheim1') }) }); });
}
// Lange Suche: nach 30 s (hier mit tempo=10 nach 3 s) solange gegen den Computer; kommt ein Gegner, wird die Computer-Partie gespeichert
async function langeSuche(b, neu) {
  const r = Math.floor(Math.random() * 1e6), bild = n => process.env.BILDER ? { path: path.join(process.env.BILDER, n + '.png') } : {};
  const reg = async (p, name) => { await p.click('#tOnline'); await p.click('#oRNeu'); await regForm(p, name); await p.waitForSelector('#oSuchen'); };
  const A = await neu('&tempo=10'), B = await neu('&tempo=10'); await reg(A, 'Ida' + r); await reg(B, 'Jan' + r);
  await A.click('#oSuchZeiten [data-z="10"]'); await A.click('#oSuchen'); ok(!(await A.$('#oSuchComp')), 'lange Suche: am Anfang noch kein Computer-Angebot');
  await A.waitForSelector('#oSuchComp', { timeout: 15000 }); ok((await A.textContent('#oGegner')).includes('Gerade sucht niemand'), 'nach 30 s: „Solange gegen den Computer spielen“'); await A.locator('#oGegner').scrollIntoViewIfNeeded(); await A.screenshot(bild('48-lange-suche'));
  await A.click('#oSuchComp'); await A.waitForFunction(() => SC.P.modus === 'computer' && SC.P.aktiv && document.body.classList.contains('suchtNebenbei'), null, { timeout: 10000 });
  ok(await A.isVisible('#suchStreifen') && (await A.textContent('#suchStreifen')).includes('Suche läuft'), 'Computer-Partie läuft, oben steht „Suche läuft“');
  for (let k = 0; k < 2; k++) { await A.waitForFunction(() => SC.P.aktiv && !SC.P.denkt && !SC.A.anim && SC.P.st.am === SC.P.farbe, null, { timeout: 20000 }); await A.evaluate(() => { const z = SC.P.legal.find(z => !SC.zUmw(z)); SC.tippe(SC.zVon(z)); SC.tippe(SC.P.st.tippFeld(z)); }); }
  await A.waitForFunction(() => !SC.P.denkt && !SC.A.anim, null, { timeout: 20000 }); await A.screenshot(bild('49-suche-nebenbei')); const n = await A.evaluate(() => SC.P.züge.length);
  ok(await A.evaluate(() => SC.online() === null || !SC.online()) && n >= 3, 'Computer-Partie mit ' + n + ' Halbzügen');
  await B.click('#oSuchZeiten [data-z="10"]'); await B.click('#oSuchen');
  for (const p of [A, B]) await p.waitForFunction(() => SC.P.modus === 'online' && SC.P.aktiv, null, { timeout: 15000 }); ok(await A.evaluate(() => !document.body.classList.contains('suchtNebenbei')), 'Gegner kommt: die Online-Partie startet sofort');
  const alt = await A.evaluate(() => SC.lager.lies('partie')); ok(alt && alt.modus === 'computer' && alt.züge.length === n, 'die Computer-Partie ist gespeichert (' + n + ' Halbzüge)');
  await A.waitForFunction(() => document.getElementById('toast').textContent.includes('Gegner gefunden'), null, { timeout: 8000 }); ok(true, 'Hinweis „Gegner gefunden: … – deine Computer-Partie ist gespeichert“'); await A.screenshot(bild('49b-gegner-gefunden'));
  await B.click('#bAufgeben'); await B.click('#bAufgeben'); for (const p of [A, B]) await p.waitForSelector('#ergebnis.an', { timeout: 10000 });
  await A.click('#eMenü'); ok(await A.isVisible('#weiter') && (await A.textContent('#weiterText')).includes('Computer'), 'danach: „Partie fortsetzen“ bietet die Computer-Partie an');
  await A.click('#weiter'); ok(await A.evaluate(n => SC.P.modus === 'computer' && SC.P.züge.length === n, n), '… und sie geht mit allen Zügen weiter');
  for (const p of [A, B]) await p.context().close(); }
// Etappe 3: Gegner suchen (Fremde), Rangliste, Bilanz, letzte Partien ansehen und erklären
async function fremdePartie(b, neu) {
  const F = n => 'abcdefgh'.indexOf(n[0]) + (+n[1] - 1) * 8, r = Math.floor(Math.random() * 1e6), bild = n => process.env.BILDER ? { path: path.join(process.env.BILDER, n + '.png') } : {};
  const reg = async (p, name) => { await p.click('#tOnline'); await p.click('#oRNeu'); await regForm(p, name); await p.waitForSelector('#oSuchen'); };
  const zug = async (p, a, c) => { await p.waitForFunction(() => SC.P.aktiv && SC.P.st.am === SC.P.farbe && !SC.A.anim, null, { timeout: 20000 }); await p.evaluate(([a, c]) => { SC.tippe(a); SC.tippe(c); }, [F(a), F(c)]); await p.waitForFunction(() => !SC.A.anim); };
  const A = await neu(), B = await neu(); await reg(A, 'Cleo' + r); await reg(B, 'Dino' + r);
  await A.click('#oSuchen'); await A.waitForSelector('#oSuchAbbr'); await A.screenshot(bild('46-sucht')); ok((await A.textContent('#oGegner')).includes('Suche'), 'Gegner suchen: Suchkarte mit Uhr');
  await B.click('#oSuchZeiten [data-z="3+2"]'); await B.click('#oSuchen'); await B.waitForTimeout(1500); ok(await B.evaluate(() => SC.P.modus !== 'online'), 'andere Bedenkzeit: kein Treffer');
  await B.click('#oSuchAbbr'); await B.waitForSelector('#oSuchen'); await B.click('#oSuchZeiten [data-z="5"]'); await B.click('#oSuchen');
  for (const p of [A, B]) await p.waitForFunction(() => SC.P.modus === 'online' && SC.P.aktiv, null, { timeout: 15000 }); ok(true, 'gleiche Bedenkzeit: beide finden sich');
  const w = (await A.evaluate(() => SC.P.farbe)) === 0 ? A : B, s = w === A ? B : A;
  await zug(w, 'f2', 'f3'); await s.waitForFunction(() => SC.P.züge.length === 1); await zug(s, 'e7', 'e5'); await w.waitForFunction(() => SC.P.züge.length === 2);
  await zug(w, 'g2', 'g4'); await s.waitForFunction(() => SC.P.züge.length === 3); await zug(s, 'd8', 'h4');
  for (const p of [A, B]) await p.waitForSelector('#ergebnis.an', { timeout: 15000 });
  ok(!!(await s.$('#eFreund')), 'nach der Partie gegen Fremde: „Als Freund hinzufügen“');
  await s.click('#eFreund'); await s.waitForTimeout(800); await w.click('#eOnline'); await w.waitForSelector('[data-ja]', { timeout: 8000 }); await w.click('[data-ja]');
  await w.waitForFunction(() => /Bilanz: 0 Siege · 0 Remis · 1 Niederlagen/.test(document.getElementById('oFreunde').textContent), null, { timeout: 8000 }); ok(true, 'Bilanz gegen den Freund stimmt');
  await w.waitForFunction(() => document.querySelectorAll('#oRang .orang').length === 2, null, { timeout: 8000 });
  ok(/1\.Dino\d+1216.*2\.Cleo\d+1184|1\.Cleo\d+1216.*2\.Dino\d+1184/.test((await w.textContent('#oRang')).replace(/\s/g, '')), 'Rangliste Freunde: Sieger 1216 vor Verlierer 1184');
  await w.click('#oRangReiter [data-r="alle"]'); await w.waitForFunction(() => /Platz/.test(document.getElementById('oRang').textContent), null, { timeout: 8000 });
  ok((await w.textContent('#oRang')).includes(await w.evaluate(() => SC.lager.lies('konto').name)), 'Rangliste Alle enthält mich'); await w.evaluate(() => document.getElementById('oRang').scrollIntoView()); await w.screenshot(bild('47-rangliste'));
  await w.waitForSelector('.opartie'); ok((await w.textContent('#oPartien')).includes('Niederlage'), 'letzte Online-Partien: Niederlage mit −16');
  await w.click('.opartie'); await w.waitForSelector('#ergebnis.an'); ok(await w.evaluate(() => SC.P.modus === 'ansicht' && SC.P.züge.length === 4), 'Partie öffnet sich zum Ansehen');
  await w.click('#eErklär'); await w.waitForSelector('#zZüge', { timeout: 60000 }); ok((await w.textContent('#ergText')).includes('Genauigkeit'), 'Zeugnis der Online-Partie'); await w.click('#zZüge'); await w.waitForFunction(() => document.body.classList.contains('rück'), null, { timeout: 60000 }); await w.screenshot(bild('48-erklaert')); ok(true, '„Partie erklären“ läuft');
  ok(await w.evaluate(() => SC.lager.lies('statistik', null) === null), 'Online-Partien zählen nicht in die Statistik gegen den Computer');
  for (const p of [A, B]) await p.evaluate(async () => { const k = SC.lager.lies('konto'); await fetch(SC.SERVER + '/api/konto', { method: 'DELETE', headers: { authorization: 'Bearer ' + k.schlüssel }, body: JSON.stringify({ geheim: await SC.strecke('geheim1') }) }); });
}
// Etappe 4: Chat – Sticker übersetzt, Text bei Fremden erst nach beidseitigem Erlauben, Filter, Stumm, Melden, Blockieren
async function chatPartie(b, neu) {
  const r = Math.floor(Math.random() * 1e6), bild = n => process.env.BILDER ? { path: path.join(process.env.BILDER, n + '.png') } : {};
  const reg = async (p, name) => { await p.click('#tOnline'); await p.click('#oRNeu'); await regForm(p, name); await p.waitForSelector('#oSuchen'); };
  const A = await neu(), B = await neu('', 'en-US'); await reg(A, 'Emil' + r); await reg(B, 'Fina' + r);
  await A.click('#oSuchen'); await B.click('#oSuchen'); for (const p of [A, B]) await p.waitForFunction(() => SC.P.modus === 'online' && SC.P.aktiv && SC.online() && SC.online().gegner, null, { timeout: 15000 });
  await A.click('#bChat'); await A.waitForSelector('#chat.an'); ok(!(await A.$('#chatEingabe')), 'Fremde: zuerst nur Sticker, kein Textfeld');
  await A.click('#chatSticker [data-s="1"]'); await B.waitForFunction(() => document.getElementById('bChat').classList.contains('neu'), null, { timeout: 5000 }); ok((await B.textContent('#bChat .zähler')) === '1', 'Sticker kommt an: Zähler am Chat-Knopf');
  await B.click('#bChat'); const soll = await B.evaluate(() => (window.SPRACHEN && SPRACHEN.en && SPRACHEN.en['Guter Zug!']) || 'Guter Zug!');
  ok(soll !== 'Guter Zug!' && (await B.textContent('#chatListe')).includes(soll), 'Sticker erscheint beim englischen Handy auf Englisch: ' + soll);
  await B.evaluate(() => SC.online().ws.send(JSON.stringify({ art: 'text', text: 'hallo' }))); await A.waitForTimeout(700); ok(!(await A.textContent('#chatListe')).includes('hallo'), 'Server lässt freien Text vor dem Erlauben nicht durch');
  await A.click('#chatErlauben'); await B.waitForFunction(() => SC.online().textAn.some(x => x), null, { timeout: 5000 });
  ok(!(await B.$('#chatEingabe')), 'nur einer hat erlaubt: noch kein Textfeld'); await B.click('#chatErlauben'); for (const p of [A, B]) await p.waitForSelector('#chatEingabe', { timeout: 5000 }); ok(true, 'beide erlauben: Textfeld da');
  await A.fill('#chatEingabe', 'Viel Spaß, du Arschloch'); await A.press('#chatEingabe', 'Enter'); await B.waitForFunction(() => /Viel Spaß/.test(document.getElementById('chatListe').textContent), null, { timeout: 5000 });
  ok((await B.textContent('#chatListe')).includes('Viel Spaß, du *********'), 'Text kommt an, Schimpfwort durch Sternchen ersetzt'); await A.screenshot(bild('49-chat'));
  await B.click('#chatStumm'); await A.click('#chatSticker [data-s="4"]'); await B.waitForTimeout(800); ok(!(await B.$('#chatListe .cnach')), 'stummgeschaltet: keine Nachrichten mehr');
  await B.click('#chatMelden'); await B.waitForFunction(() => document.getElementById('chatMelden').disabled, null, { timeout: 5000 }); ok(true, 'Melden angenommen');
  await B.click('#chatSperren'); ok(!(await B.evaluate(() => document.getElementById('chatSperren').disabled)), 'Blockieren fragt erst nach'); await B.click('#chatSperren');
  await B.waitForFunction(() => document.getElementById('chatSperren').disabled, null, { timeout: 5000 }); ok(true, 'blockiert');
  await A.click('#chatSticker [data-s="0"]'); await A.click('#chatZu'); await B.click('#chatZu'); await B.click('#bAufgeben'); await B.click('#bAufgeben'); for (const p of [A, B]) await p.waitForSelector('#ergebnis.an', { timeout: 10000 });
  ok(!(await A.$('#chat.an')), 'Partie zu Ende: Chat schließt sich');
  for (const p of [A, B]) { await p.click('#eOnline'); await p.waitForSelector('#oSuchen'); } await A.click('#oSuchen'); await B.click('#oSuchen'); await A.waitForTimeout(5000);
  ok(!(await A.evaluate(() => SC.P.modus === 'online' && SC.P.aktiv && !SC.P.ende)), 'nach dem Blockieren findet die Gegnersuche die beiden nicht zusammen');
  await A.click('#oSuchAbbr'); await B.click('#oSuchAbbr');
  const fr = await A.evaluate(async n => { const k = SC.lager.lies('konto'); const r = await fetch(SC.SERVER + '/api/freund', { method: 'POST', headers: { authorization: 'Bearer ' + k.schlüssel }, body: JSON.stringify({ name: n }) }); return r.status; }, 'Fina' + r);
  ok(fr === 403, 'nach dem Blockieren keine Freundschaftsanfrage möglich');
  // Fina wird Admin, sieht die Meldung über Emil in der App, sperrt ihn und entsperrt ihn wieder
  const id = async p => p.evaluate(() => SC.lager.lies('konto').ich.id), finaId = await id(B), emilId = await id(A);
  await fetch(S + '/api/test/admin', { method: 'POST', body: JSON.stringify({ id: finaId, test: TK }) });
  await B.click('#oZurück'); await B.click('#tProfil'); await B.click('#pKonto'); await B.waitForSelector('#oAdmin', { timeout: 8000 }); await B.click('#oAdmin');
  await B.waitForSelector('.omeldung', { timeout: 8000 }); ok((await B.textContent('#oMeld')).includes('Emil' + r) && (await B.textContent('#oMeld')).includes('Viel Spaß'), 'Admin-Seite zeigt die Meldung über Emil mit Chat (auch nach Stummschalten)'); await B.screenshot(bild('53-admin'));
  await B.click(`[data-sperren="${emilId}"]`); await B.click(`[data-sperren="${emilId}"]`); await B.waitForSelector(`[data-entsperren="${emilId}"]`, { timeout: 8000 }); ok(true, 'Sperren in der App: Emil steht bei „Gesperrte Spieler“');
  await A.click('#oZurück'); await A.click('#tOnline'); await A.waitForSelector('#oRNeu, #oRAn', { timeout: 8000 }); ok(true, 'Emils Handy: gesperrt, zurück bei Anmelden');
  await A.fill('#oName', 'Emil' + r); await A.fill('#oPw', 'geheim1'); await A.click('#oLos'); await A.waitForFunction(() => document.getElementById('oFehler').textContent); ok((await A.textContent('#oFehler')).includes('gesperrt'), 'Anmelden zeigt „gesperrt“');
  await B.click(`[data-entsperren="${emilId}"]`); await B.waitForFunction(() => !document.querySelector('[data-entsperren]'), null, { timeout: 8000 });
  await A.click('#oLos'); await A.waitForSelector('#oBild', { timeout: 8000 }); ok(true, 'entsperrt: Emil kommt wieder rein');
  for (const p of [A, B]) await p.evaluate(async () => { const k = SC.lager.lies('konto'); await fetch(SC.SERVER + '/api/konto', { method: 'DELETE', headers: { authorization: 'Bearer ' + k.schlüssel }, body: JSON.stringify({ geheim: await SC.strecke('geheim1') }) }); });
}
// Fernschach in der App: herausfordern (Fernschach, 1 Tag), annehmen, abwechselnd ziehen – der Freund ist dabei nicht im Spiel,
// sondern sieht die Partie in seiner Liste; Matt beendet sie mit Wertung
async function fernHandys(b, neu) {
  const F = n => 'abcdefgh'.indexOf(n[0]) + (+n[1] - 1) * 8, r = Math.floor(Math.random() * 1e6);
  const reg = async (p, name) => { await p.click('#tOnline'); await p.click('#oRNeu'); await regForm(p, name); await p.waitForSelector('#oFern'); };
  const zug = async (p, a, c) => { await p.waitForFunction(() => SC.P.modus === 'fern' && SC.P.aktiv && SC.P.st.am === SC.P.farbe && !SC.A.anim, null, { timeout: 15000 }); await p.evaluate(([a, c]) => { SC.tippe(a); SC.tippe(c); }, [F(a), F(c)]); };
  const A = await neu(), B = await neu(); await reg(A, 'Ilka' + r); await reg(B, 'Jan' + r);
  const code = await A.evaluate(async () => (await fetch(SC.SERVER + '/api/freunde', { headers: { authorization: 'Bearer ' + SC.lager.lies('konto').schlüssel } }).then(r => r.json())).einlade);
  await B.evaluate(async c => fetch(SC.SERVER + '/api/freund', { method: 'POST', headers: { authorization: 'Bearer ' + SC.lager.lies('konto').schlüssel }, body: JSON.stringify({ code: c }) }), code);
  await A.click('#oZurück'); await A.click('#tOnline'); await A.waitForSelector('[data-fordern]', { timeout: 8000 }); await A.click('[data-fordern]');
  await A.click('#oArt [data-a="fern"]'); await A.click('#oTage [data-tage="1"]'); await A.click('#oFarbe [data-c="0"]'); await bildVon(A, '60-fern-herausfordern');
  ok((await A.textContent('#oInhalt')).includes('1 Tag für seinen Zug'), 'Herausfordern: Fernschach mit Zeit pro Zug'); await A.click('#oLos');
  await A.waitForFunction(() => document.getElementById('oFern') && document.getElementById('oFern').textContent.includes('wartet auf Antwort'), null, { timeout: 8000 }); ok(true, 'eigene Anfrage steht in der Fernschach-Liste');
  await B.waitForSelector('#oFern [data-ja]', { timeout: 8000 }); ok((await B.textContent('#oFern')).includes('lädt dich zu Fernschach ein'), 'Freund sieht die Anfrage sofort (ohne neu zu laden)'); await B.locator('#oFern').scrollIntoViewIfNeeded(); await bildVon(B, '61-fern-anfrage');
  await B.click('#oFern [data-ja]'); await B.waitForFunction(() => SC.P.modus === 'fern', null, { timeout: 8000 }); ok(await B.evaluate(() => SC.P.farbe === 1 && !document.getElementById('bChat').offsetParent && !SC.P.uhr), 'angenommen: Brett öffnet sich (Schwarz, ohne Uhr und ohne Chat)');
  await A.waitForSelector('#oFern [data-zeige].dran', { timeout: 8000 }); await A.click('#oFern [data-zeige].dran');
  await zug(A, 'f2', 'f3'); await A.waitForFunction(() => document.querySelector('.toast, #toast') && /geschickt/.test(document.body.textContent), null, { timeout: 8000 }).catch(() => {});
  await B.waitForFunction(() => SC.P.züge.length === 1, null, { timeout: 8000 }); ok(true, 'Zug kommt beim Freund an, der die Partie offen hat');
  await zug(B, 'e7', 'e5'); await A.waitForFunction(() => SC.P.züge.length === 2, null, { timeout: 8000 }); await bildVon(A, '62-fern-brett');
  ok((await A.textContent('body')).includes('pro Zug'), 'Brett zeigt „Fernschach · 1 Tag pro Zug · noch …“');
  await B.evaluate(() => SC.zumMenü()); await zug(A, 'g2', 'g4');
  await B.waitForFunction(() => /dran in 1 Fernpartie/.test(document.getElementById('kKonto').textContent), null, { timeout: 8000 }); ok(true, 'Startseite: „Du bist dran in 1 Fernpartie“'); await bildVon(B, '63-fern-start');
  await B.click('#mOnline'); await B.click('#oFern [data-zeige].dran'); await zug(B, 'd8', 'h4');
  await B.waitForSelector('#ergebnis.an', { timeout: 8000 }); await A.waitForSelector('#ergebnis.an', { timeout: 8000 });
  ok((await A.textContent('#ergTitel')).includes('Verloren') && (await B.textContent('#ergTitel')).includes('Gewonnen'), 'Matt: beide sehen das Ergebnis'); await bildVon(B, '64-fern-ende');
  // Variante wählen: Schach 960 als Fernschach – beide Handys zeigen dieselbe gewürfelte Grundreihe
  for (const p of [A, B]) await p.click('#eOnline');
  await A.waitForSelector('[data-fordern]', { timeout: 8000 }); await A.click('[data-fordern]'); await A.click('#oArt [data-a="fern"]'); await A.click('#oVar [data-v="s960"]');
  ok((await A.textContent('#oInhalt')).includes('nicht für die Wertung'), 'Herausfordern: Variante wählbar, Hinweis „ungewertet“'); await A.locator('#oVar').scrollIntoViewIfNeeded(); await bildVon(A, '76-variante-waehlen'); await A.click('#oLos');
  await B.waitForSelector('#oFern [data-ja]', { timeout: 8000 }); ok((await B.textContent('#oFern')).includes('Schach 960'), 'Anfrage nennt die Variante'); await B.click('#oFern [data-ja]');
  await B.waitForFunction(() => SC.P.modus === 'fern' && SC.P.vname === 's960', null, { timeout: 8000 }); await A.waitForSelector('#oFern [data-zeige]', { timeout: 8000 });
  await A.click('#oFern [data-zeige]'); await A.waitForFunction(() => SC.P.modus === 'fern' && SC.P.vname === 's960', null, { timeout: 8000 });
  const fa = await A.evaluate(() => SC.P.st.fen()), fb = await B.evaluate(() => SC.P.st.fen());
  ok(fa === fb && !fa.startsWith('rnbqkbnr/'), 'Schach 960: beide Handys haben dieselbe gewürfelte Grundreihe'); ok((await A.textContent('#status')).includes('Schach 960'), 'Brett nennt die Variante'); await bildVon(A, '77-fern-960'); }
// Turnier und Wochen-Rangliste in der App: anlegen (Name, Freunde, Zeit pro Zug), Einladung kommt sofort an, zusagen, starten, Tabelle, eigene Partie öffnen
async function turnierHandys(b, neu) {
  const r = Math.floor(Math.random() * 1e6), reg = async (p, name) => { await p.click('#tOnline'); await p.click('#oRNeu'); await regForm(p, name); await p.waitForSelector('#oTurniere'); };
  const mit = (p, pfad, o) => p.evaluate(async ([pfad, o]) => (await fetch(SC.SERVER + '/api/' + pfad, { method: o ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + SC.lager.lies('konto').schlüssel }, body: o ? JSON.stringify(o) : undefined })).json(), [pfad, o]);
  const zuOnline = async p => { if (await p.isVisible('#oZurück')) await p.click('#oZurück'); if (!(await p.isVisible('#kKontoIch')) && !(await p.isVisible('#tOnline'))) { await p.screenshot({ path: '/tmp/claude-0/s/661461949910/scratchpad/tu/dbg.png' }); console.log(await p.evaluate(() => [document.body.className, [...document.querySelectorAll('.an')].map(x => x.id || x.className).join(',')])); } await p.click(await p.isVisible('#kKontoIch') ? '#kKontoIch' : '#tOnline'); };
  const A = await neu(), B = await neu(); await reg(A, 'Kim' + r); await reg(B, 'Lou' + r);
  const code = (await mit(A, 'freunde')).einlade; await mit(B, 'freund', { code });
  // dritter Spieler nur über die Schnittstelle
  const api = async (p, o, t) => { if (o && TK) o.test = TK; if (p === 'registrieren' && o) o.alter = true; return (await fetch(S + '/api/' + p, { method: o ? 'POST' : 'GET', headers: t ? { authorization: 'Bearer ' + t } : {}, body: o ? JSON.stringify(o) : undefined })).json(); };
  const mName = 'Mia' + r, c0 = await api('registrieren', { name: mName, email: mailVon(mName), geheim: 'm'.repeat(64) }), C = await api('bestaetigen', { email: mailVon(mName), code: c0.test }); await api('freund', { code }, C.schlüssel);
  await zuOnline(A); await A.waitForSelector('#oTurnierNeu'); ok((await A.textContent('#oTurniere')).includes('Noch kein Turnier'), 'Profil: Abschnitt „Turniere“ mit Erklärung');
  await A.click('#oTurnierNeu'); await A.waitForSelector('#tuWer .tuwahl'); ok(await A.isDisabled('#oLos'), 'Turnier anlegen: erst ab 2 Freunden möglich');
  await A.fill('#tuName', 'Winterpokal'); for (const id of await A.$$eval('#tuWer .tuwahl', l => l.map(x => x.dataset.id))) await A.click(`#tuWer [data-id="${id}"]`);
  await A.click('#tuTage [data-tage="1"]'); ok((await A.inputValue('#tuName')) === 'Winterpokal' && !(await A.isDisabled('#oLos')), 'Name bleibt beim Auswählen, Knopf wird frei'); await bildVon(A, '65-turnier-anlegen');
  await A.click('#oLos'); await A.waitForSelector('#tuStart'); ok(await A.isDisabled('#tuStart'), 'angelegt: Starten erst nach Zusagen');
  await B.waitForFunction(() => document.getElementById('oTurniere') && document.getElementById('oTurniere').textContent.includes('Winterpokal'), null, { timeout: 8000 }); ok((await B.textContent('#oTurniere')).includes('Einladung von Kim' + r), 'Freund sieht die Turnier-Einladung sofort');
  await B.locator('#oTurniere').scrollIntoViewIfNeeded(); await bildVon(B, '66-turnier-einladung');
  await B.click('#oTurniere [data-tu]'); await B.click('#tuJa'); ok(await B.waitForFunction(() => document.getElementById('tuSeite') && document.getElementById('tuSeite').textContent.includes('Du bist dabei'), null, { timeout: 8000 }).then(() => true, () => false), 'zugesagt: „Du bist dabei“');
  const tid = (await mit(A, 'turnier')).liste[0].id; await api('turnier/antwort', { id: tid, ja: true }, C.schlüssel);
  await A.waitForFunction(() => document.getElementById('tuStart') && !document.getElementById('tuStart').disabled, null, { timeout: 8000 }); ok(true, 'Ersteller sieht die Zusagen sofort, Starten wird frei'); await bildVon(A, '67-turnier-offen');
  await A.click('#tuStart'); await A.waitForSelector('.tukopf'); ok((await A.textContent('#tuSeite')).includes('Noch 3 von 3 Partien offen'), 'gestartet: Tabelle und 3 offene Partien');
  await B.waitForSelector('.tukopf', { timeout: 8000 }); ok(true, 'Freund sieht den Start sofort'); await bildVon(B, '68-turnier-tabelle');
  // eigene Turnierpartie öffnen; die Partie steht auch in der Fernschach-Liste mit Turniernamen
  const dran = await B.$('#tuMein .opartie.dran') || await A.$('#tuMein .opartie.dran'), P = dran && (await dran.ownerFrame()).page(); ok(!!dran, 'eigene Partien: „Du bist dran“ ist markiert');
  await dran.click(); await P.waitForFunction(() => SC.P.modus === 'fern' && SC.P.aktiv, null, { timeout: 8000 }); ok(true, 'Turnierpartie öffnet sich auf dem Brett');
  await P.evaluate(() => SC.zumMenü()); await P.click('#mOnline'); await P.waitForFunction(() => document.getElementById('oFern').textContent.includes('Winterpokal'), null, { timeout: 8000 }); ok(true, 'Fernschach-Liste nennt das Turnier');
  // Wochen-Rangliste: Punkte melden (Tages-Aufgabe, Zeit), Reiter „Woche“, Platz auf der Startseite
  await mit(A, 'woche', { art: 'tag' }); await mit(A, 'woche', { art: 'zeit', wert: 6 }); await mit(B, 'woche', { art: 'zeit', wert: 4 });
  await zuOnline(A); await A.click('#oRangReiter [data-r="woche"]'); await A.waitForFunction(() => document.querySelector('#oRang .ligakopf') && document.getElementById('oRang').textContent.includes('Deine Punkte: 9'), null, { timeout: 8000 });
  ok((await A.textContent('#oRang .ligakopf')).includes('Bronze-Liga'), 'Reiter „Woche“ zeigt zuerst die eigene Liga (Bronze)');
  await A.locator('#oRangReiter').scrollIntoViewIfNeeded(); await bildVon(A, '83-liga');
  await A.click('#oWocheReiter [data-w="freunde"]'); await A.waitForFunction(() => !document.querySelector('#oRang .ligakopf') && document.getElementById('oRang').textContent.includes('Deine Punkte: 9'), null, { timeout: 8000 });
  const zeilen = await A.$$eval('#oRang .orang', l => l.map(x => x.textContent)); ok(zeilen.length >= 2 && zeilen[0].includes('Kim' + r) && zeilen[1].includes('Lou' + r), 'Reiter „Woche“: Freunde nach Punkten (9 vor 4)');
  await A.locator('#oRangReiter').scrollIntoViewIfNeeded(); await bildVon(A, '69-woche');
  // Tipp auf einen Namen öffnet das Spielerprofil
  await A.click(`#oRang [data-spieler]:text("Lou${r}")`); await A.waitForSelector('#spSeite .ktitel'); ok((await A.textContent('#spSeite')).includes('Lou' + r) && (await A.textContent('#spSeite')).includes('Herausfordern'), 'Tipp auf einen Namen: Spielerprofil mit „Herausfordern“');
  await bildVon(A, '70-spielerprofil'); await A.click('#oAbbr'); await A.waitForSelector('#oRangReiter'); ok(true, 'Profil: „Zurück“ führt zur Online-Seite');
  await A.click('#oZurück'); await A.waitForFunction(() => /Bronze-Liga · Platz \d+ · 9 Punkte/.test(document.getElementById('kKonto').textContent), null, { timeout: 8000 }); ok(true, 'Startseite: „🥉 Bronze-Liga · Platz … · 9 Punkte“ in der Konto-Karte');
  await A.evaluate(() => SC.ligaFeier({ woche: '2026-W01', von: 0, nach: 1, platz: 2 })); await A.waitForSelector('#ligaFenster.an'); ok((await A.textContent('#ligaFenster')).includes('Silber-Liga') && await A.evaluate(() => !!SC.lager.lies('erfolge', {}).aufsteiger), 'Aufstieg: Fenster „Aufgestiegen!“ mit neuer Liga, Erfolg „Aufsteiger“');
  await A.waitForTimeout(3200); await bildVon(A, '84-aufstieg'); await A.click('#ligaOk'); await A.evaluate(() => SC.ligaFeier({ woche: '2026-W01', von: 0, nach: 1, platz: 2 })); ok(!(await A.$('#ligaFenster.an')), 'Aufstieg wird nur einmal gefeiert');
  // Tages-Aufgabe in der App lösen meldet sich selbst bei der Wochen-Rangliste
  const vorher = (await mit(B, 'woche')).ich.tage; await B.evaluate(() => { SC.zumMenü(); SC.lager.schreib('tag', null); SC.starteAufgabe(); });
  const lös = await B.evaluate(() => { const a = SC.P.aufgabe.a, st = SC.Stellung.ausFEN(a.f), o = []; a.l.forEach((z, k) => { if (k % 2 === 0) o.push([SC.zVon(z), st.tippFeld(z), SC.zUmw(z)]); st.ziehe(z); }); return o; });
  for (const [v, z, u] of lös) { await B.waitForFunction(() => SC.P.aufgabe.zu || (!SC.P.denkt && !SC.A.anim && SC.P.st.am === SC.P.farbe), null, { timeout: 30000 }); if (await B.evaluate(() => SC.P.aufgabe.zu)) break;
    await B.evaluate(([v, z]) => { SC.tippe(v); SC.tippe(z); }, [v, z]); if (u) await B.click(`#umwandlung [data-umw="${u}"]`); }
  await B.waitForFunction(() => SC.P.aufgabe.gelöst, null, { timeout: 30000 });
  let nachher = 0; for (let i = 0; i < 40 && !nachher; i++) { await B.waitForTimeout(200); nachher = (await mit(B, 'woche')).ich.tage; }
  ok(vorher === 0 && nachher > 0 && !(await B.evaluate(() => SC.lager.lies('wocheOffen', []).length)), 'Tages-Aufgabe in der App gelöst: zählt sofort für die Woche');
}
// Benachrichtigungen in der App: Schalter im Profil. Ein simuliertes Handy hat keinen echten Push-Dienst –
// (und Chromium ohne Fenster sagt bei der Erlaubnis immer Nein) – darum liefert ein Ersatz Erlaubnis und Abo (mit echtem Schlüssel), der Rest (Erlaubnis, Server-Anmeldung, Ausschalten) läuft wie auf dem Handy.
// Rätsel-Duell in der App: im Profil herausfordern, beide bekommen dieselben Aufgaben, Ergebnis und Sieger
async function duellHandys(b, neu) {
  const r = Math.floor(Math.random() * 1e6), reg = async (p, name) => { await p.click('#tOnline'); await p.click('#oRNeu'); await regForm(p, name); await p.waitForSelector('#oDuelle'); };
  const mit = (p, pfad, o) => p.evaluate(async ([pfad, o]) => (await fetch(SC.SERVER + '/api/' + pfad, { method: o ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + SC.lager.lies('konto').schlüssel }, body: o ? JSON.stringify(o) : undefined })).json(), [pfad, o]);
  const löse = async P => { const l = await P.evaluate(() => { const a = SC.P.aufgabe.a, st = SC.Stellung.ausFEN(a.f), o = []; a.l.forEach((z, k) => { if (k % 2 === 0) o.push([SC.zVon(z), st.tippFeld(z), SC.zUmw(z)]); st.ziehe(z); }); return o; });
    for (const [v, z, u] of l) { await P.waitForFunction(() => SC.P.aufgabe.zu || (!SC.P.denkt && !SC.A.anim && SC.P.st.am === SC.P.farbe), null, { timeout: 30000 }); if (await P.evaluate(() => SC.P.aufgabe.zu)) break;
      await P.evaluate(([v, z]) => { SC.tippe(v); SC.tippe(z); }, [v, z]); if (u) await P.click(`#umwandlung [data-umw="${u}"]`); }
    await P.waitForFunction(() => SC.P.zeitLauf && SC.P.zeitLauf.gelöst >= 1, null, { timeout: 30000 }); };
  const A = await neu(), B = await neu(); await reg(A, 'Ole' + r); await reg(B, 'Pia' + r);
  ok((await A.textContent('#oDuelle')).includes('Noch kein Rätsel-Duell'), 'Profil: Abschnitt „Rätsel-Duelle“ mit Erklärung');
  const code = (await mit(A, 'freunde')).einlade; await mit(B, 'freund', { code });
  await A.waitForSelector(`#oFreunde [data-spieler]`, { timeout: 8000 }); await A.click('#oFreunde [data-spieler]'); await A.waitForSelector('#spDuell', { timeout: 8000 }); await A.click('#spDuell');
  await A.waitForSelector('#oArt [data-a="duell"].an'); ok((await A.textContent('#oInhalt')).includes('48 Stunden'), 'Spielerprofil → „Rätsel-Duell“: Herausfordern mit Regel'); await bildVon(A, '78-duell-herausfordern'); await A.click('#oLos');
  await A.waitForSelector('#oDuelle [data-spiel]', { timeout: 8000 }); await B.waitForSelector('#oDuelle [data-spiel]', { timeout: 8000 }); ok(true, 'Freund sieht das Duell sofort');
  await B.waitForTimeout(1000); await B.$eval('#oDuelle', e => e.scrollIntoView({ block: 'center' })); await bildVon(B, '79-duell-liste');
  // Ole spielt: löst eine Aufgabe, dann ist die Zeit um
  await A.click('#oDuelle [data-spiel]'); await A.waitForFunction(() => SC.P.modus === 'aufgabe' && SC.P.zeitLauf && SC.P.zeitLauf.duell, null, { timeout: 8000 });
  const fa = await A.evaluate(() => SC.P.aufgabe.a.f); ok((await A.textContent('#status')).includes('Rätsel-Duell'), 'Duell läuft: Zeit und gelöste Aufgaben oben'); await A.waitForTimeout(600); await bildVon(A, '80-duell-laeuft');
  await löse(A); await A.evaluate(() => { SC.P.zeitLauf.bis = performance.now() + 200; }); await A.waitForSelector('#ergebnis.an', { timeout: 10000 });
  await A.waitForFunction(() => /dran/.test(document.getElementById('ergText').textContent), null, { timeout: 8000 }); ok(true, 'nach 3 Minuten: Ergebnis geschickt, „Jetzt ist Pia dran“');
  ok((await mit(A, 'duell')).liste[0].vonWert === 1, 'Server hat Oles Ergebnis (1)');
  // Pia spielt dieselben Aufgaben, löst keine
  await B.click('#oDuelle [data-spiel]'); await B.waitForFunction(() => SC.P.modus === 'aufgabe' && SC.P.zeitLauf && SC.P.zeitLauf.duell, null, { timeout: 8000 });
  ok(await B.evaluate(() => SC.P.aufgabe.a.f) === fa, 'beide bekommen dieselbe erste Aufgabe');
  ok(await B.evaluate(s => JSON.stringify(SC.zeitListe(s)), (await mit(B, 'duell')).liste[0].seed) === await A.evaluate(s => JSON.stringify(SC.zeitListe(s)), (await mit(A, 'duell')).liste[0].seed), 'beide bekommen dieselbe Reihenfolge der Aufgaben');
  await B.evaluate(() => { SC.P.zeitLauf.bis = performance.now() + 200; }); await B.waitForFunction(() => document.getElementById('ergebnis').classList.contains('an') && /Verloren/.test(document.getElementById('ergTitel').textContent), null, { timeout: 10000 });
  ok((await B.textContent('#ergText')).includes('0 : 1'), 'Pia: „Verloren“, 0 : 1'); await bildVon(B, '81-duell-ergebnis');
  await A.waitForFunction(() => SC.lager.lies('erfolge', {}).duell, null, { timeout: 8000 }); ok(true, 'Ole bekommt Bescheid und den Erfolg „Duellant“');
  await A.click('#eOnline'); await A.waitForFunction(() => document.getElementById('oDuelle') && /Sieg/.test(document.getElementById('oDuelle').textContent), null, { timeout: 8000 });
  ok((await A.textContent('#oDuelle')).includes('1 : 0'), 'Liste: „Sieg 1 : 0“'); await A.waitForTimeout(1500); await A.$eval('#oDuelle', e => e.scrollIntoView({ block: 'center' })); await bildVon(A, '82-duell-sieg');
}
// Eigenes Rätsel in der App: im Spielerprofil „Rätsel schicken“, Stellung im Editor bauen, Matt-Prüfung, Freund löst, Bauer sieht es
async function vereinHandys(b, neu) {
  const F = q => 'abcdefgh'.indexOf(q[0]) + (+q[1] - 1) * 8, r = Math.floor(Math.random() * 1e6), reg = async (p, name) => { await p.click('#tOnline'); await p.click('#oRNeu'); await regForm(p, name); await p.waitForSelector('#oVerein #vGruenden'); };
  const A = await neu(), B = await neu(); await reg(A, 'Uli' + r); await reg(B, 'Vera' + r);
  ok((await A.textContent('#oVerein')).includes('Gründe einen Verein'), 'Profil: Abschnitt „Mein Verein“ mit „Verein gründen“');
  await A.fill('#vName', 'Springer ' + r); await A.click('#vGruenden'); await A.waitForSelector('#oVerein .vkopf', { timeout: 8000 });
  const code = await A.evaluate(() => SC.verein().daten.verein.code); ok(!!code && (await A.textContent('#oVerein')).includes('Springer ' + r), 'Verein in der App gegründet');
  { const u = B.url().split('#')[0].replace(/([?&])neu(&|$)/, '$1'); await B.goto(u + (u.includes('?') ? '&' : '?') + 'v=1#verein=' + code); } await B.waitForFunction('window.SC && SC.bereit'); await B.waitForFunction(() => SC.verein().daten && SC.verein().daten.verein, null, { timeout: 10000 });
  ok(await B.evaluate(() => !!SC.lager.lies('erfolge', {}).verein), 'Einladungslink: B ist dem Verein beigetreten (Erfolg „Vereinsmitglied“)');
  await A.waitForFunction(() => SC.verein().daten.verein.mitglieder.length === 2, null, { timeout: 10000 }); ok(true, 'A sieht das neue Mitglied sofort');
  await A.evaluate(async () => { const k = SC.lager.lies('konto'); await fetch(SC.SERVER + '/api/woche', { method: 'POST', headers: { authorization: 'Bearer ' + k.schlüssel }, body: JSON.stringify({ art: 'zeit', wert: 9 }) }); await SC.ladeVerein(); });
  await A.waitForTimeout(3500); await A.evaluate(() => { for (const id of ['toast', 'erfolgBanner']) document.getElementById(id).classList.remove('an'); document.getElementById('oVerein').scrollIntoView({ block: 'start' }); document.getElementById('oInhalt').scrollBy && document.getElementById('oInhalt').scrollBy(0, -60); }); await A.waitForTimeout(300); await bildVon(A, '88-verein');
  ok((await A.textContent('#oVerein')).includes('9 Punkte'), 'Vereinspunkte in der App: ' + (await A.textContent('#oVerein .vkopf small')));
  await B.evaluate(() => { SC.zumMenü(); document.getElementById('tOnline').click(); }); await B.waitForSelector('#vEingabe', { timeout: 10000 }); await B.fill('#vEingabe', 'Hallo Verein!'); await B.click('#vSenden');
  ok(await A.waitForFunction(() => SC.verein().chat && SC.verein().chat.liste.some(m => m.text === 'Hallo Verein!'), null, { timeout: 10000 }).then(() => true, () => false) && (await A.textContent('#vChat')).includes('Hallo Verein!'), 'Vereins-Chat: Nachricht kommt sofort beim anderen Mitglied an');
  await A.click('[data-vs="8"]'); await B.waitForFunction(() => SC.verein().chat.liste.some(m => m.sticker === 8), null, { timeout: 10000 }); ok(true, 'Vereins-Chat: Sticker');
  await A.evaluate(() => { for (const id of ['toast', 'erfolgBanner']) document.getElementById(id).classList.remove('an'); document.getElementById('vChat').scrollIntoView({ block: 'center' }); }); await A.waitForTimeout(300); await bildVon(A, '89-verein-chat');
  // Arena in der App: Test-Fenster, beide machen mit, B gibt auf, A sieht „Nächster Gegner“ und die Tabelle
  const tag = 'h' + r; await fetch(S + '/api/test/arena', { method: 'POST', body: JSON.stringify({ tag, dauer: 600000, test: TK }) });
  for (const p of [A, B]) { await p.evaluate(() => { SC.zumMenü(); document.getElementById('tOnline').click(); }); await p.waitForSelector('#oArenaLos', { timeout: 10000 }); await p.waitForFunction(() => document.getElementById('oArena').textContent.includes('Läuft jetzt'), null, { timeout: 10000 }); }
  await A.evaluate(() => document.getElementById('oArena').scrollIntoView({ block: 'center' })); await A.waitForTimeout(200); await bildVon(A, '90-arena-karte');
  for (const p of [A, B]) { await p.click('#oArenaLos'); await p.waitForSelector('#arRein', { timeout: 10000 }); await p.click('#arRein'); }
  ok(await A.waitForFunction(() => SC.P.modus === 'online' && SC.P.aktiv, null, { timeout: 15000 }).then(() => true, () => false) && await B.waitForFunction(() => SC.P.modus === 'online' && SC.P.aktiv, null, { timeout: 15000 }).then(() => true, () => false), 'Arena: beide machen mit und bekommen sofort eine Partie');
  const azug = async (p, a, c) => { await p.waitForFunction(() => SC.P.aktiv && SC.P.st.am === SC.P.farbe && !SC.A.anim, null, { timeout: 20000 }); await p.evaluate(([a, c]) => { SC.tippe(a); SC.tippe(c); }, [F(a), F(c)]); await p.waitForFunction(() => !SC.A.anim); };
  const [W, Sw] = (await A.evaluate(() => SC.P.farbe)) === 0 ? [A, B] : [B, A]; await azug(W, 'e2', 'e4'); await azug(Sw, 'e7', 'e5'); await Sw.waitForFunction(() => SC.P.züge.length === 2);
  await B.evaluate(() => { document.getElementById('bAufgeben').click(); document.getElementById('bAufgeben').click(); });
  ok(await A.waitForSelector('#eArena', { timeout: 15000 }).then(() => true, () => false) && !(await A.$('#eRevanche')), 'Arena: nach der Partie „Nächster Gegner“ statt Revanche');
  await A.click('#eArenaTab'); await A.waitForFunction(r => document.getElementById('arSeite') && document.getElementById('arSeite').textContent.includes('Uli' + r), r, { timeout: 10000 }).catch(() => {});
  ok((await A.textContent('#arSeite')).includes('Uli' + r) && (await A.textContent('#arSeite')).includes('Du: 2 Punkte · Platz 1'), 'Arena-Tabelle in der App: Sieger mit 2 Punkten auf Platz 1');
  await A.evaluate(() => { for (const id of ['toast', 'erfolgBanner']) document.getElementById(id).classList.remove('an'); document.getElementById('oInhalt').scrollTop = 0; }); await A.waitForTimeout(300); await bildVon(A, '91-arena');
  await fetch(S + '/api/test/arena', { method: 'POST', body: JSON.stringify({ tag, zu: true, test: TK }) });
  for (const p of [A, B]) await p.evaluate(async () => { const k = SC.lager.lies('konto'); await fetch(SC.SERVER + '/api/konto', { method: 'DELETE', headers: { authorization: 'Bearer ' + k.schlüssel }, body: JSON.stringify({ geheim: await SC.strecke('geheim1') }) }); });
  for (const p of [A, B]) await p.context().close(); }
async function rätselHandys(b, neu) {
  const r = Math.floor(Math.random() * 1e6), reg = async (p, name) => { await p.click('#tOnline'); await p.click('#oRNeu'); await regForm(p, name); await p.waitForSelector('#oRaetsel'); };
  const mit = (p, pfad, o) => p.evaluate(async ([pfad, o]) => (await fetch(SC.SERVER + '/api/' + pfad, { method: o ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + SC.lager.lies('konto').schlüssel }, body: o ? JSON.stringify(o) : undefined })).json(), [pfad, o]);
  const A = await neu(), B = await neu(); await reg(A, 'Rui' + r); await reg(B, 'Sam' + r);
  ok((await A.textContent('#oRaetsel')).includes('Noch keine Rätsel'), 'Profil: Abschnitt „Rätsel von Freunden“ mit Knopf „Rätsel bauen“');
  const code = (await mit(A, 'freunde')).einlade; await mit(B, 'freund', { code });
  await A.waitForSelector('#oFreunde [data-spieler]', { timeout: 8000 }); await A.click('#oFreunde [data-spieler]'); await A.waitForSelector('#spRaetsel', { timeout: 8000 }); await A.click('#spRaetsel');
  await A.waitForSelector('#bauSeite'); const status = t => A.waitForFunction(t => document.getElementById('bauStatus').textContent.includes(t), t, { timeout: 15000 });
  await status('schon vorbei'); ok(true, 'Editor: zwei nackte Könige – „Partie schon vorbei“');
  ok(await A.evaluate(() => document.querySelector('#bauAn .wahl.an') !== null), 'Editor: der Freund aus dem Profil ist schon ausgewählt');
  const box = await A.$eval('#bauBrett', e => { const r = e.getBoundingClientRect(); return { w: r.width, h: r.height }; }), feld = async q => A.click('#bauBrett', { position: { x: ('abcdefgh'.indexOf(q[0]) + .5) / 8 * box.w, y: (8 - q[1] + .5) / 8 * box.h } });
  await A.click('#bauLeer'); await status('genau einen König'); ok(true, 'Editor: „Leeren“ – ohne Könige geht es nicht');
  await A.click('#bauLeiste [data-p="6"]'); await feld('e1'); await A.click('#bauLeiste [data-p="14"]'); await feld('h7'); await A.click('#bauLeiste [data-p="4"]'); await feld('a6'); await feld('b5');
  await status('Weiß setzt in 2 Zügen matt ✓'); ok(await A.evaluate(() => !document.getElementById('bauLos').disabled && SC.bau().matt.n === 2), 'Editor: König, König, zwei Türme getippt – „Weiß setzt in 2 Zügen matt ✓“, Schicken frei');
  await feld('b5'); await status('Kein Matt in 3'); ok(await A.evaluate(() => document.getElementById('bauLos').disabled), 'nochmal tippen nimmt den Turm weg: kein Matt, Schicken gesperrt'); await feld('b5'); await status('in 2 Zügen matt');
  await A.$eval('#bauBrett', e => e.scrollIntoView({ block: 'center' })); await bildVon(A, '85-raetsel-bauen');
  await A.click('#bauLos'); await A.waitForSelector('#oRaetsel', { timeout: 8000 }); await A.waitForFunction(() => /Wartet auf/.test(document.getElementById('oRaetsel').textContent), null, { timeout: 8000 }); ok(true, 'geschickt: in der Liste „Wartet auf …“');
  await B.waitForSelector('#oRaetsel [data-loesen]', { timeout: 8000 }); ok(true, 'Freund sieht das Rätsel sofort'); await B.click('#oRaetsel [data-loesen]');
  await B.waitForFunction(() => SC.P.modus === 'aufgabe' && SC.P.aufgabe.art === 'freund', null, { timeout: 8000 }); ok((await B.textContent('#status')).includes('Rui' + r), 'Rätsel läuft: oben steht, von wem es ist');
  await B.waitForTimeout(600); await bildVon(B, '86-raetsel-loesen');
  const l = await B.evaluate(() => { const a = SC.P.aufgabe.a, st = SC.Stellung.ausFEN(a.f), o = []; a.l.forEach((z, k) => { if (k % 2 === 0) o.push([SC.zVon(z), st.tippFeld(z)]); st.ziehe(z); }); return o; });
  for (const [v, z] of l) { await B.waitForFunction(() => SC.P.aufgabe.zu || (!SC.P.denkt && !SC.A.anim && SC.P.st.am === SC.P.farbe), null, { timeout: 30000 }); if (await B.evaluate(() => SC.P.aufgabe.zu)) break; await B.evaluate(([v, z]) => { SC.tippe(v); SC.tippe(z); }, [v, z]); }
  await B.waitForSelector('#ergebnis.an', { timeout: 15000 }); ok((await B.textContent('#ergText')).includes('Rui' + r) && await B.$('#eBauen'), 'gelöst: „Du hast das Matt in 2 von … gefunden“, Knopf „Eigenes Rätsel zurückschicken“');
  await A.waitForFunction(() => /hat es gelöst/.test(document.getElementById('oRaetsel').textContent) && SC.lager.lies('erfolge', {}).raetsel, null, { timeout: 8000 }); ok(true, 'Bauer bekommt Bescheid und den Erfolg „Rätselmeister“');
  await A.waitForTimeout(3000); await A.$eval('#oRaetsel', e => e.scrollIntoView({ block: 'center' })); await bildVon(A, '87-raetsel-geloest');
  await B.click('#eBauen'); await B.waitForSelector('#bauSeite'); ok(await B.evaluate(() => document.querySelector('#bauAn .wahl.an').textContent) === 'Rui' + r, '„Zurückschicken“ öffnet den Editor mit dem Bauer als Empfänger');
}
async function pushHandy(b) {
  const k = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']), p256dh = Buffer.from(await crypto.subtle.exportKey('raw', k.publicKey)).toString('base64url');
  const ctx = await b.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, locale: 'de-DE' });
  await ctx.addInitScript(([p256dh]) => { let abo = null; const mach = () => ({ endpoint: 'https://push.example.com/handy/' + p256dh.slice(0, 12), toJSON() { return { endpoint: this.endpoint, keys: { p256dh, auth: 'QUJDREVGR0hJSktMTU5PUA' } }; }, unsubscribe: async () => { abo = null; return true; } });
    let erlaubt = 'default'; Object.defineProperty(Notification, 'permission', { get: () => erlaubt }); Notification.requestPermission = async () => (erlaubt = 'granted');
    if (window.PushManager) { PushManager.prototype.subscribe = async function () { return abo = abo || mach(); }; PushManager.prototype.getSubscription = async () => abo; } }, [p256dh]);
  const p = await ctx.newPage(), fehl = []; p.on('pageerror', e => fehl.push(e.message)); await mitCodes(p);
  await p.goto(APP + (APP.includes('?') ? '&' : '?') + 'ansicht=2d&neu&server=' + encodeURIComponent(S)); await p.waitForFunction('window.SC && SC.bereit', null, { timeout: 90000 });
  await p.click('#tOnline'); await p.click('#oRNeu'); await regForm(p, 'Gerd' + Math.floor(Math.random() * 1e6)); await p.click('#oZumKonto'); await p.waitForSelector('#oPushKnopf');
  await p.waitForLoadState('networkidle'); await p.waitForTimeout(300); ok((await p.textContent('#oPush')).includes('auch wenn die App zu ist'), 'Profil: Karte „Benachrichtigungen“ mit Erklärung');
  const [an] = await Promise.all([p.waitForResponse(r => /\/api\/push$/.test(r.url()) && r.request().method() === 'POST'), p.click('#oPushKnopf')]);
  await p.waitForFunction(() => document.getElementById('oPush').textContent.includes('sind an'));
  ok(an.status() === 200 && await p.evaluate(() => SC.lager.lies('push')), 'einschalten: Erlaubnis, Abo beim Server angemeldet'); await p.locator('#oPush').scrollIntoViewIfNeeded(); await bildVon(p, '53-benachrichtigungen');
  const [aus] = await Promise.all([p.waitForResponse(r => /\/api\/push$/.test(r.url()) && r.request().method() === 'DELETE'), p.click('#oPushKnopf')]);
  ok(aus.status() === 200 && !(await p.evaluate(() => SC.lager.lies('push'))), 'ausschalten: Abo beim Server abgemeldet');
  const q = await (await b.newContext({ viewport: { width: 390, height: 780 }, locale: 'de-DE', userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' })).newPage();
  await q.addInitScript(() => { delete window.PushManager; }); await mitCodes(q); await q.goto(APP + (APP.includes('?') ? '&' : '?') + 'ansicht=2d&neu&server=' + encodeURIComponent(S)); await q.waitForFunction('window.SC && SC.bereit', null, { timeout: 90000 });
  await q.click('#tOnline'); await q.click('#oRNeu'); await regForm(q, 'Hela' + Math.floor(Math.random() * 1e6)); await q.click('#oZumKonto'); await q.waitForSelector('#oPush p'); await q.waitForLoadState('networkidle'); await q.waitForTimeout(300);
  ok((await q.textContent('#oPush')).includes('Home-Bildschirm'), 'iPhone im Browser: Anleitung „Zum Home-Bildschirm“'); await q.locator('#oPush').scrollIntoViewIfNeeded(); await bildVon(q, '54-iphone-hinweis');
  ok(!fehl.length, 'Benachrichtigungen: keine Fehler in der Seite ' + fehl.join(' | ')); }
// Mail-Codes: Anfragen bekommen den Test-Schlüssel, Antworten mit Code werden gemerkt (statt in ein Postfach zu schauen)
const mailVon = name => name.toLowerCase() + '@example.com', bildVon = (p, n) => process.env.BILDER ? p.screenshot({ path: path.join(process.env.BILDER, n + '.png') }) : null;
async function mitCodes(p) { p.codes = [];
  await p.route(/\/api\/(registrieren|vergessen|email|melden)$/, async r => { const d = JSON.parse(r.request().postData() || '{}'); if (TK) d.test = TK; const a = await r.fetch({ postData: JSON.stringify(d) }); const o = await a.json().catch(() => ({})); if (o.test) p.codes.push(o.test); await r.fulfill({ response: a, json: o }); }); }
async function letzterCode(p) { for (let i = 0; i < 100 && !p.codes.length; i++) await new Promise(r => setTimeout(r, 50)); return p.codes.pop() || 'kein Code'; }
async function regForm(p, name) { await p.fill('#oName', name); await p.fill('#oEmail', mailVon(name)); await p.fill('#oPw', 'geheim1'); await p.fill('#oPw2', 'geheim1');
  await p.check('#oAlter'); await p.check('#oRegeln'); await p.click('#oLos');
  await p.waitForSelector('#oCode'); await p.fill('#oCode', await letzterCode(p)); await p.click('#oLos'); }
function ende() { console.log(fehler ? `\n${fehler} Fehler` : '\nAlles in Ordnung'); process.exit(fehler ? 1 : 0); }
