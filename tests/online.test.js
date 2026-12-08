// Prüft den Online-Server (server/worker.js) und die Online-Seite der App.
// 1. server/regeln.js passt zum SIM-Block von index.html (sonst: node werkzeug/server-hochladen.mjs)
// 2. Schnittstelle und Live-Partie gegen einen laufenden Server: SCHACH_SERVER (Vorgabe http://localhost:8787, lokal mit „npx wrangler dev“ in server/)
// 3. mit SCHACH_URL (Adresse der App) zusätzlich zwei simulierte Handys: registrieren, Code, anmelden, Sicherung, Passwort vergessen/ändern, löschen
// Aufruf: node tests/online.test.js
const fs = require('fs'), path = require('path'), wurzel = path.join(__dirname, '..');
const S = (process.env.SCHACH_SERVER || 'http://localhost:8787').replace(/\/$/, ''), APP = process.env.SCHACH_URL;
let fehler = 0; const ok = (b, t) => { if (b) console.log('  ✓ ' + t); else { fehler++; console.log('  ✗ ' + t); } };
(async () => {
  const { regelnCode } = await import(path.join(wurzel, 'werkzeug', 'server-hochladen.mjs'));
  ok(fs.readFileSync(path.join(wurzel, 'server', 'regeln.js'), 'utf8') === regelnCode(fs.readFileSync(path.join(wurzel, 'index.html'), 'utf8')), 'server/regeln.js passt zu den Regeln in index.html');
  try { await fetch(S + '/'); } catch { console.log(`  – Server ${S} nicht erreichbar: Server-Prüfungen übersprungen`); return ende(); }
  console.log('Server: ' + S);
  const g = 'x'.repeat(64), n = 'T' + Math.floor(Math.random() * 1e6);
  const api = async (p, o, t, m) => { const r = await fetch(S + '/api/' + p, { method: m || (o ? 'POST' : 'GET'), headers: t ? { authorization: 'Bearer ' + t } : {}, body: o ? JSON.stringify(o) : undefined }); const x = await r.text(); try { return [r.status, JSON.parse(x)]; } catch { return [r.status, {}]; } };
  const [s1, a] = await api('registrieren', { name: n + 'a', geheim: g }), [, b] = await api('registrieren', { name: n + 'b', geheim: g });
  ok(s1 === 200 && a.ich.wertung === 1200 && /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(a.code), 'registrieren: Startwertung 1200 und Wiederherstellungs-Code');
  ok((await api('registrieren', { name: n.toLowerCase() + 'A', geheim: g }))[0] === 409, 'derselbe Name (andere Groß-/Kleinschreibung) geht nicht zweimal');
  ok((await api('registrieren', { name: 'ab', geheim: g }))[0] === 400, 'zu kurzer Name wird abgelehnt');
  ok((await api('anmelden', { name: n + 'a', geheim: 'y'.repeat(64) }))[0] === 401 && (await api('anmelden', { name: n + 'a', geheim: g }))[0] === 200, 'anmelden: falsches Passwort nein, richtiges ja');
  ok((await api('wiederherstellen', { name: n + 'a', code: 'AAAA-BBBB-CCCC', geheim: g }))[0] === 401 && (await api('wiederherstellen', { name: n + 'a', code: a.code.toLowerCase(), geheim: g }))[0] === 200, 'Wiederherstellungs-Code: falsch nein, richtig ja');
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
    const R = await import(path.join(wurzel, 'server', 'regeln.js')), st = new R.Stellung('normal', 1), F = s => 'abcdefgh'.indexOf(s[0]) + (s[1] - 1) * 8;
    const Z = (v, z) => st.züge().find(x => R.zVon(x) === F(v) && R.zNach(x) === F(z)) ?? (F(v) | F(z) << 6);
    B.send(JSON.stringify({ art: 'zug', zug: Z('e7', 'e5'), nr: 0 })); ok((await warte(B, 'zustand')).züge.length === 0, 'Schwarz darf nicht zuerst ziehen');
    A.send(JSON.stringify({ art: 'zug', zug: Z('e2', 'e5'), nr: 0 })); ok((await warte(A, 'zustand')).züge.length === 0, 'unerlaubter Zug wird vom Server abgelehnt');
    let nr = 0; for (const [w, v, z] of [[A, 'f2', 'f3'], [B, 'e7', 'e5'], [A, 'g2', 'g4'], [B, 'd8', 'h4']]) { const zz = Z(v, z); w.send(JSON.stringify({ art: 'zug', zug: zz, nr })); await warte(A, 'zug'); await warte(B, 'zug'); st.ziehe(zz); nr++; }
    const en = (await warte(A, 'ende')).ende; ok(en.sieger === 1 && en.grund === 'matt' && en.dw === -16 && en.ds === 16, 'Matt erkannt, Wertung ±16');
    B.send(JSON.stringify({ art: 'text', text: 'du arschloch' })); ok((await warte(A, 'chat')).text === 'du *********', 'Chat unter Freunden mit Schimpfwort-Filter');
    ok((await api('partien', null, a.schlüssel))[1].liste[0].grund === 'matt' && (await api('bilanz', null, a.schlüssel))[1].liste[0].niederlage === 1, 'Partie gespeichert, Bilanz stimmt');
    for (const w of [la, lb, A, B]) w.close();
  } catch (x) { ok(false, 'Live-Partie: ' + x.message); }
  ok((await api('konto', { geheim: 'y'.repeat(64) }, b.schlüssel, 'DELETE'))[0] === 401, 'Konto löschen nur mit richtigem Passwort');
  for (const k of [a, b]) await api('konto', { geheim: g }, k.schlüssel, 'DELETE');
  ok((await api('ich', null, a.schlüssel))[0] === 401, 'Konto gelöscht: Anmeldung ungültig');
  if (APP) await handys();
  ende();
})();
async function handys() {
  const { chromium } = require('playwright'), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const U = APP + (APP.includes('?') ? '&' : '?') + 'ansicht=2d&neu&server=' + encodeURIComponent(S), fehlerSeite = [];
  const neu = async () => { const p = await (await b.newContext({ viewport: { width: 390, height: 780 }, locale: 'de-DE' })).newPage(); p.on('pageerror', e => fehlerSeite.push(e.message)); await p.goto(U); await p.waitForFunction('window.SC && SC.bereit', null, { timeout: 90000 }); return p; };
  const p = await neu(), name = 'Handy' + Math.floor(Math.random() * 1e6), fehlt = q => q.waitForFunction(() => document.getElementById('oFehler').textContent);
  await p.click('#tOnline'); ok(await p.isVisible('#oRAn'), 'Online-Seite zeigt Anmelden/Registrieren');
  await p.click('#oRNeu'); await p.fill('#oName', name); await p.fill('#oPw', 'geheim1'); await p.fill('#oPw2', 'geheim2'); await p.click('#oLos'); ok((await p.textContent('#oFehler')).includes('nicht gleich'), 'ungleiche Passwörter werden bemerkt');
  await p.fill('#oPw2', 'geheim1'); await p.click('#oLos'); await p.waitForSelector('#oCodeText'); const code = await p.textContent('#oCodeText'); ok(/^\w{4}-\w{4}-\w{4}$/.test(code), 'Wiederherstellungs-Code wird gezeigt');
  await p.click('#oWeiter'); await p.waitForSelector('#oBild'); ok((await p.textContent('#oInhalt')).includes(name), 'Profil zeigt den Namen');
  await p.evaluate(() => { SC.lager.schreib('lektionen', [0, 1, 2]); SC.lager.schreib('rekord', 7); }); await p.click('#oSichern'); await p.waitForTimeout(800);
  const q = await neu(); await q.evaluate(() => SC.lager.schreib('lektionen', [5])); await q.click('#tOnline'); await q.fill('#oName', name); await q.fill('#oPw', 'falsch1'); await q.click('#oLos'); await fehlt(q);
  ok((await q.textContent('#oFehler')).includes('stimmt nicht'), 'zweites Handy: falsches Passwort abgelehnt');
  await q.fill('#oPw', 'geheim1'); await q.click('#oLos'); await q.waitForSelector('#oBild'); await q.waitForTimeout(300);
  ok(JSON.stringify(await q.evaluate(() => [SC.lager.lies('lektionen'), SC.lager.lies('rekord')])) === '[[5,0,1,2],7]', 'zweites Handy: Fortschritt übernommen und mit dem eigenen vereint');
  await q.click('#oAbmelden'); await q.waitForSelector('#oVergessen'); await q.click('#oVergessen'); await q.fill('#oName', name); await q.fill('#oCode', code.toLowerCase()); await q.fill('#oPw', 'neues12'); await q.fill('#oPw2', 'neues12'); await q.click('#oLos');
  await q.waitForSelector('#oBild'); ok(true, 'Passwort vergessen: mit dem Code neues Passwort gesetzt');
  await q.click('#oPasswort'); await q.fill('#oAlt', 'neues12'); await q.fill('#oNeu', 'drittes3'); await q.fill('#oNeu2', 'drittes3'); await q.click('#oLos'); await q.waitForSelector('#oBild'); ok(true, 'Passwort geändert');
  await q.click('#oLöschen'); await q.fill('#oAlt', 'falsch'); await q.click('#oLos'); await fehlt(q); ok((await q.textContent('#oFehler')).includes('stimmt nicht'), 'Löschen mit falschem Passwort abgelehnt');
  await q.fill('#oAlt', 'drittes3'); await q.click('#oLos'); await q.waitForSelector('#oRNeu'); ok(true, 'Konto gelöscht');
  await p.click('#oZurück'); await p.click('#tOnline'); await p.waitForSelector('#oRNeu', { timeout: 8000 }); ok(true, 'erstes Handy merkt das gelöschte Konto und zeigt wieder Anmelden');
  await q.context().setOffline(true); await q.click('#oZurück'); await q.click('#tOnline'); ok((await q.textContent('#oInhalt')).includes('Internet'), 'ohne Internet: freundlicher Hinweis');
  ok(!fehlerSeite.length, 'keine Fehler in der Seite ' + fehlerSeite.join(' | ')); await b.close();
}
function ende() { console.log(fehler ? `\n${fehler} Fehler` : '\nAlles in Ordnung'); process.exit(fehler ? 1 : 0); }
