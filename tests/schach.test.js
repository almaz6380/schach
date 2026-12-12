// Prüft die Schach-App im simulierten Handy (Playwright, ohne Grafikkarte).
// Vorher im Ordner des Spiels starten:  python3 -m http.server 8766
// Aufruf:  node tests/schach.test.js
// Ohne Grafikkarte läuft die 3D-Ansicht langsam; die Prüfungen warten deshalb auf Ergebnisse statt auf feste Zeiten.
const { chromium } = require('playwright');
const path = require('path');
const URL = process.env.SCHACH_URL || 'http://localhost:8766/index.html';
const SHOTS = path.join(__dirname, 'screenshots');
let fehler = 0; const ok = (bed, text) => { console.log((bed ? '  ✓ ' : '  ✗ ') + text); if (!bed) fehler++; };

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, locale: 'de-DE' });
  const neu = async (query, behalten) => { const page = behalten || await ctx.newPage(); if (!behalten) { page.fehler = []; page.on('pageerror', e => page.fehler.push(e.message + ' @ ' + (e.stack || '').split('\n')[1])); page.on('console', m => { if (m.type() === 'error') page.fehler.push(m.text()); }); }
    await page.goto(URL + '?' + query); await page.waitForFunction('window.SC && SC.bereit', null, { timeout: 90000 }); return page; };
  const info = page => page.evaluate(() => SC.info());
  const warte = (page, f, arg, ms = 90000) => page.waitForFunction(f, arg, { timeout: ms }).then(() => true).catch(() => false);
  const bild = (page, name) => page.screenshot({ path: path.join(SHOTS, name + '.png'), timeout: 90000 });
  const ruhe = page => warte(page, () => !SC.A.anim && !SC.P.denkt);
  const gedreht = page => warte(page, () => !SC.A.drehLauf && !SC.A.drehBald, null, 20000);
  const tipp = async (page, feld) => { await gedreht(page); const p = await page.evaluate(f => SC.feldPunkt(f), feld); await page.mouse.click(p.x, p.y); await page.waitForTimeout(60); };
  const F = name => 'abcdefgh'.indexOf(name[0]) + (+name[1] - 1) * 8;
  const zieh = async (page, von, nach) => { await tipp(page, F(von)); await tipp(page, F(nach)); };

  console.log('Start und Menü');
  let page = await neu('neu&ansicht=2d');
  ok(page.fehler.length === 0, 'keine Fehler beim Laden' + (page.fehler.length ? ': ' + page.fehler[0] : ''));
  ok(await page.isVisible('#mSpielen') && await page.isVisible('#mOnline') && await page.isVisible('#mZwei') && await page.isVisible('#leiste'), 'Startseite „Spielen“ mit Computer, Online, Zu zweit und Leiste erscheint');
  ok(await warte(page, () => ['brett', 'brett6', 'wk', 'wd', 'wt', 'wl', 'ws', 'wb', 'sk', 'sd', 'st', 'sl', 'ss', 'sb'].every(n => SC.BILD[n]), null, 20000), 'alle 14 Bilder (Bretter, Figuren) sind geladen');
  ok((await page.$$('#wVariante button')).length === 8, 'acht Varianten zur Auswahl');
  await bild(page, '1-menue');
  await page.click('#mSpielen'); ok(await page.isVisible('#los'), '„Spielen“ öffnet das Fenster „Neue Partie“'); await bild(page, '1b-neue-partie');
  await page.click('[data-variante=mini]'); await page.click('[data-modus=zwei]'); ok(await page.evaluate(() => SC.E.vname === 'mini' && SC.E.modus === 'zwei') && !(await page.isVisible('#stufe')), 'Variante und Spielart lassen sich wählen, Stufe verschwindet bei „Zu zweit“');
  await page.click('[data-variante=normal]'); await page.click('[data-modus=computer]'); await page.click('#stMinus'); await page.click('#stMinus'); ok(await page.evaluate(() => SC.E.stufe === 1), 'Stufe lässt sich verstellen');
  await page.click('#los'); ok((await info(page)).aktiv && !(await page.isVisible('#menü')), 'Partie startet');

  console.log('Bedienung auf dem flachen Brett');
  await tipp(page, F('e2')); let i = await info(page); ok(i.wahl === F('e2') && i.ziele.includes(F('e3')) && i.ziele.includes(F('e4')), 'Antippen wählt die Figur und zeigt ihre Felder');
  await bild(page, '2-auswahl-2d');
  await tipp(page, F('e4')); ok(await warte(page, () => SC.info().züge >= 2 && !SC.P.denkt), 'Zug wird gemacht, der Computer antwortet'); i = await info(page); ok(i.texte[0] === 'e4', 'Zugliste zeigt e4');
  await ruhe(page); await page.click('#bZurück'); i = await info(page); ok(i.züge === 0 && i.amZug === 0, '„Zurück“ nimmt beide Züge zurück');
  { const a = await page.evaluate(f => SC.feldPunkt(f), F('g1')), b = await page.evaluate(f => SC.feldPunkt(f), F('f3')); await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 3 }); await page.mouse.move(b.x, b.y, { steps: 3 }); await page.mouse.up(); }
  ok(await warte(page, () => SC.info().texte[0] === 'Sf3'), 'Figur lässt sich auch mit dem Finger ziehen'); await warte(page, () => SC.info().züge >= 2 && !SC.P.denkt); await ruhe(page);
  await tipp(page, F('a7')); ok((await info(page)).wahl === -1, 'fremde Figuren lassen sich nicht wählen');
  await page.click('#bDreh'); ok(await page.evaluate(() => SC.A.drehLauf) && await gedreht(page) && (await info(page)).dreh === true, 'Brett dreht sich sichtbar herum'); await page.click('#bDreh'); await gedreht(page);
  await page.click('#bTipp'); ok(await warte(page, () => SC.A.pfeile.length === 1), 'Tipp zeigt einen Pfeil');

  console.log('3D-Ansicht');
  await page.evaluate(() => SC.setzeAnsicht('3d')); ok((await info(page)).ansicht === '3d' && await page.isVisible('#c3') && !(await page.isVisible('#c2')), 'Umschalten auf 3D');
  ok(await warte(page, () => !!(SC.drei() && SC.drei().modell && SC.drei().modell[2]), null, 30000), 'echte 3D-Figuren (Poly Haven) sind geladen');
  await page.waitForTimeout(800);
  { const n = (await info(page)).züge; await zieh(page, 'd2', 'd4'); ok(await warte(page, k => SC.info().züge >= k + 2 && !SC.P.denkt, n), 'Ziehen durch Antippen klappt auch in 3D'); i = await info(page); ok(i.texte[n] === 'd4', 'der richtige Zug wurde erkannt (' + i.texte[n] + ')'); }
  await ruhe(page); await tipp(page, F('c1')); await page.waitForTimeout(500); await bild(page, '3-auswahl-3d');
  ok(await page.evaluate(() => { const c = document.getElementById('c3'), k = document.createElement('canvas'); k.width = k.height = 64; const x = k.getContext('2d'); SC.drei().zeichne(performance.now(), true); x.drawImage(c, 0, 0, 64, 64); const d = x.getImageData(0, 0, 64, 64).data; let bunt = 0; for (let j = 3; j < d.length; j += 4) if (d[j] > 200) bunt++; return bunt > 1200; }), '3D-Bild ist wirklich gezeichnet');
  await page.evaluate(() => SC.setzeAnsicht('2d')); ok((await info(page)).ansicht === '2d', 'zurück auf das flache Brett');
  ok(page.fehler.length === 0, 'bis hierhin keine Fehler' + (page.fehler.length ? ': ' + page.fehler[0] : ''));

  console.log('Spielstand bleibt erhalten');
  { const n = (await info(page)).züge; page = await neu('ansicht=2d', page); ok(await page.isVisible('#weiter'), 'nach dem Neuladen gibt es „Partie fortsetzen“'); await page.click('#weiter'); ok((await info(page)).züge === n, 'die Partie geht mit ' + n + ' Zügen weiter'); }

  console.log('Umwandlung und Rochade');
  await page.evaluate(() => SC.neuePartie({ modus: 'zwei', vname: 'normal', seed: 1, fen: '4k3/P7/8/8/8/8/8/R3K2R w KQ - 0 1' }));
  await zieh(page, 'a7', 'a8'); ok(await page.isVisible('#umwandlung') && (await page.$$('#umwandlung button')).length === 4, 'Umwandlung fragt nach der Figur'); await bild(page, '4-umwandlung');
  await page.click('#umwandlung [data-umw="2"]'); await ruhe(page); i = await info(page); ok(i.fen.startsWith('N3k3'), 'gewählte Figur (Springer) steht auf dem Brett');
  await zieh(page, 'e8', 'e7'); await ruhe(page); await zieh(page, 'e1', 'g1'); await ruhe(page); i = await info(page); ok(i.texte[2] === '0-0' && / w | b /.test(i.fen) && i.fen.includes('R4RK1'), 'kurze Rochade durch Tippen auf das Zielfeld des Königs');

  console.log('Schachuhr, Eröffnungen, Statistik');
  page = await neu('neu&tempo=60&ansicht=2d', page);
  await page.click('#mSpielen'); await page.click('[data-modus=zwei]'); await page.click('[data-zeit="3+2"]'); await page.click('#los');
  ok(await page.isVisible('#sUnten .uhr') && /^(3:00|2:[45]\d)$/.test(await page.textContent('#sUnten .uhr')), 'Uhren erscheinen mit 3:00');
  await zieh(page, 'e2', 'e4'); await ruhe(page); await zieh(page, 'c7', 'c5'); await ruhe(page);
  ok((await page.textContent('#status small')) === 'Sizilianische Verteidigung', 'Eröffnung wird erkannt: ' + await page.textContent('#status small'));
  ok(await warte(page, () => SC.info().ende && SC.info().ende.grund === 'zeit', null, 30000), 'wer nicht zieht, verliert auf Zeit'); i = await info(page); ok(i.ende.sieger === 1, 'Weiß war am Zug und hat verloren');
  await warte(page, () => document.getElementById('ergebnis').classList.contains('an')); await bild(page, '4b-zeit');
  await page.click('#eMenü'); await page.click('#sStat'); ok((await page.textContent('#statInhalt')).includes('Normal') && (await page.textContent('#statInhalt')).includes('Partien zu zweit'), 'Statistik zählt die Partie'); await bild(page, '4c-statistik');
  await page.click('#statZurück');

  console.log('Ganze Partien in allen Varianten (Computer gegen Computer, beschleunigt)');
  for (const v of ['normal', 's960', 'huegel', 'drei', 'mini', 'atom', 'raeuber', 'horde']) {
    page = await neu(`start&auto&tempo=25&variante=${v}&stufe=4&spielerStufe=2&seed=11&ansicht=2d`, page);
    const fertig = await warte(page, () => !!SC.info().ende, null, 180000); i = await info(page);
    ok(fertig && page.fehler.length === 0, `${i.vname}: Partie endet nach ${Math.ceil(i.züge / 2)} Zügen (${i.ende && i.ende.grund})` + (page.fehler.length ? ' FEHLER ' + page.fehler[0] : ''));
    if (v === 'huegel') await bild(page, '5-koenigshuegel');
    if (v === 'mini') { await page.evaluate(() => { document.getElementById('ergebnis').classList.remove('an'); SC.setzeAnsicht('3d'); }); await page.waitForTimeout(700); await bild(page, '6-mini-3d'); await page.evaluate(() => SC.setzeAnsicht('2d')); }
  }

  console.log('Erklär-Modus');
  page = await neu('start&auto&tempo=25&variante=normal&stufe=5&spielerStufe=1&seed=4&ansicht=2d', page);
  await warte(page, () => !!SC.info().ende, null, 180000); ok(await warte(page, () => document.getElementById('ergebnis').classList.contains('an')), 'Ergebnis-Fenster erscheint'); await bild(page, '7-ergebnis');
  await page.click('#eErklär'); ok(await warte(page, () => !!document.getElementById('zZüge'), null, 180000), 'Auswertung läuft durch, das Zeugnis erscheint');
  { const t = await page.textContent('#ergText'); ok(/Genauigkeit/.test(t) && /\d+ %/.test(t) && /Brillant|Sehr gut|Gut|Befriedigend|Ausbaufähig|Weiter üben/.test(t) && await page.isVisible('#zFehler'), 'Zeugnis zeigt Genauigkeit, Note und den größten Fehler: ' + t.replace(/\s+/g, ' ').slice(0, 120)); }
  ok(await page.evaluate(() => SC.P.modus === 'zwei' ? /Weiß.*Schwarz/.test(document.getElementById('ergText').textContent) : SC.lager.lies('zeugnisse', []).length === 1), 'zu zweit: Note für Weiß und Schwarz, sonst wird die Genauigkeit gemerkt'); await bild(page, '7b-zeugnis');
  ok(await page.evaluate(() => SC.P.modus !== 'computer' || (SC.kiste().length > 0 && SC.kiste().length <= 3 && /Übungskiste/.test(document.getElementById('ergText').textContent))), 'eigene Fehler kommen in die Übungskiste (' + await page.evaluate(() => SC.kiste().length) + ')');
  await page.click('#zZüge'); ok(await warte(page, () => SC.info().rück >= 0, null, 20000), '„Zug für Zug ansehen“ öffnet den Rückblick');
  i = await info(page); const grob = i.analyse.filter(e => e.note >= 2); ok(grob.length > 0, `Stufe 1 hat Fehler gemacht, die gefunden wurden (${grob.length})`);
  const text = await page.textContent('#rückText'); ok(/Besser war|Matt/.test(text) && SC_pfeile(await page.evaluate(() => SC.A.pfeile.length)), 'größter Fehler wird mit Satz und zwei Pfeilen gezeigt: ' + text.replace(/\s+/g, ' ').slice(0, 110));
  await bild(page, '8-erklaeren');
  { const p0 = i.rück; await page.click('#rVor1'); ok((await info(page)).rück === p0 + 1, 'Zug vor'); await page.click('#rVor0'); await page.click('#rVor0'); ok((await info(page)).rück === p0 - 1, 'Zug zurück'); await page.click('#rFehler'); ok((await info(page)).rück !== p0 - 1 || grob.length === 1, 'nächster Fehler'); }
  await page.evaluate(() => SC.setzeAnsicht('3d')); await page.waitForTimeout(900); await bild(page, '9-erklaeren-3d'); await page.evaluate(() => SC.setzeAnsicht('2d'));
  await page.click('#rFertig'); ok(await page.isVisible('#ergebnis') && (await info(page)).rück === -1, '„Fertig“ führt zurück zum Ergebnis');

  console.log('Clip-Aufnahme');
  await page.click('#eClip'); ok(await warte(page, () => SC.info().clipLäuft), 'Aufnahme startet'); await page.waitForTimeout(1500); await bild(page, '10-clip-laeuft');
  ok(await warte(page, () => !!SC.info().clip, null, 180000), 'Aufnahme wird fertig'); i = await info(page); ok(i.clip && i.clip.größe > 20000, `Clip-Datei ist da (${i.clip && i.clip.name}, ${i.clip && Math.round(i.clip.größe / 1024)} KB)`); ok(await page.isVisible('#eClipLink'), 'Knopf „Clip speichern“ erscheint');

  console.log('Tages-Aufgabe');
  page = await neu('neu&tag=2026-12-07&ansicht=2d', page);
  ok((await page.textContent('#mTagText')).includes('Matt in'), 'Menü kündigt die Aufgabe an: ' + await page.textContent('#mTagText'));
  await page.click('#tRaetsel'); await page.click('#mTag'); i = await info(page); ok(i.modus === 'aufgabe' && i.aufgabe.rest >= 2, 'Aufgabe startet: Matt in ' + i.aufgabe.rest); await bild(page, '11-aufgabe');
  const lös = await page.evaluate(() => { const a = SC.AUFG[SC.aufgabeIndex('2026-12-07')]; const st = SC.Stellung.ausFEN(a.f), o = []; a.l.forEach((z, k) => { if (k % 2 === 0) o.push([SC.zVon(z), st.tippFeld(z), SC.zUmw(z)]); st.ziehe(z); }); return o; });
  for (let k = 0; k < lös.length; k++) { const n = (await info(page)).züge; await warte(page, () => !SC.P.denkt && !SC.A.anim); await tipp(page, lös[k][0]); await tipp(page, lös[k][1]); if (lös[k][2]) await page.click(`#umwandlung [data-umw="${lös[k][2]}"]`);
    await warte(page, m => SC.info().züge >= m + (SC.info().aufgabe.zu ? 1 : 2) && !SC.P.denkt, n, 60000); }
  i = await info(page); ok(i.aufgabe.zu && i.aufgabe.gelöst, 'die richtige Lösung wird als gelöst erkannt');
  ok(await warte(page, () => document.getElementById('ergebnis').classList.contains('an')) && (await page.textContent('#ergTitel')).includes('Gelöst'), 'Ergebnis „Gelöst“ erscheint'); await bild(page, '12-aufgabe-geloest');
  await page.evaluate(() => { navigator.share = undefined; }); await page.click('#eTeilen'); ok((await page.evaluate(() => SC.P.geteilt || '')).includes('✅'), 'Teilen-Text: ' + (await page.evaluate(() => SC.P.geteilt)).replace(/\n/g, ' | '));
  await page.click('#eMenü'); ok((await page.textContent('#mTagText')).includes('gelöst'), 'Menü merkt sich: heute gelöst');
  await page.click('#tRaetsel'); await page.click('#mTag'); ok((await info(page)).aufgabe.üben, 'ein zweiter Durchgang am selben Tag zählt nur als Übung');
  page = await neu('tag=2026-12-08&ansicht=2d', page); ok((await page.textContent('#mTagText')).includes('Serie 1') || (await page.textContent('#mTagText')).includes('Matt in'), 'am nächsten Tag gibt es eine neue Aufgabe');
  ok(await page.evaluate(() => SC.aufgabeIndex('2026-12-07') !== SC.aufgabeIndex('2026-12-08')), 'andere Aufgabe als am Vortag');
  await page.click('#tRaetsel'); await page.click('#mTag'); const falsch = await page.evaluate(() => { const a = SC.AUFG[SC.aufgabeIndex('2026-12-08')], st = SC.P.st; const z = SC.P.legal.find(z => z !== a.l[0] && !SC.zUmw(z) && SC.zArt(z) < 3 && (() => { st.ziehe(z); const e = st.ergebnis(); st.zurück(); return !e; })()); return [SC.zVon(z), st.tippFeld(z)]; });
  await tipp(page, falsch[0]); await tipp(page, falsch[1]); ok(await warte(page, () => SC.info().aufgabe.zu, null, 60000) && !(await info(page)).aufgabe.gelöst, 'ein falscher Zug beendet den Versuch');
  ok(await warte(page, () => document.getElementById('ergebnis').classList.contains('an'), null, 60000), 'danach wird die Lösung vorgespielt und das Ergebnis gezeigt'); await page.click('#eMenü');
  ok((await page.textContent('#mTagText')).includes('nicht geschafft'), 'Menü merkt sich: heute nicht geschafft');

  console.log('Aussehen, Gefühl, Erfolge');
  page = await neu('ansicht=3d', page);
  await page.click('#sEinst'); ok((await page.$$('#wStil button')).length === 4, 'vier Bretter zur Wahl'); await page.click('[data-stil=marmor]');
  ok(await page.evaluate(() => document.body.dataset.stil === 'marmor' && SC.E.stil === 'marmor'), 'Marmor-Brett ist gewählt'); await bild(page, '18-einstellungen'); await page.click('#einstZurück');
  await page.evaluate(() => SC.neuePartie({ modus: 'zwei', vname: 'normal', seed: 1 })); await warte(page, () => SC.drei() && SC.drei().modell, null, 60000); await page.waitForTimeout(800);
  { const r = await page.evaluate(() => { const b = document.getElementById('brett').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; });
    await page.mouse.move(r.x, r.y); await page.mouse.down(); for (let k = 1; k <= 8; k++) await page.mouse.move(r.x + k * 12, r.y); await page.mouse.up();
    ok(await page.evaluate(() => SC.drei().azi > .3 && SC.info().züge === 0), 'Wischen dreht das 3D-Brett, ohne einen Zug zu machen'); await page.waitForTimeout(600); await bild(page, '19-marmor-gedreht'); }
  await page.click('#bDreh'); ok(await page.evaluate(() => SC.drei().azi === 0), '„Drehen“ stellt den Blick zurück'); await gedreht(page); await page.click('#bDreh'); await gedreht(page); await page.waitForTimeout(300);
  await zieh(page, 'e2', 'e4'); ok((await info(page)).züge === 1, 'Ziehen in 3D klappt weiterhin');
  await page.click('#bAufgeben'); ok(await warte(page, () => !!SC.lager.lies('erfolge', {}).partie, null, 10000), 'Erfolg „Erste Partie“ wird nach dem Aufgeben freigeschaltet'); await page.waitForTimeout(400); await bild(page, '19b-erfolg');
  await page.evaluate(() => SC.zumMenü()); await page.click('#sErfolge'); ok((await page.$$('#listeInhalt .erfolg')).length >= 20, 'Erfolge-Seite zeigt alle Abzeichen'); await bild(page, '20-erfolge'); await page.click('#listeZurück');
  await page.click('#sEinst'); await page.click('[data-stil=flach]'); await page.click('#einstZurück');

  console.log('Ohne Internet und Teilen');
  page = await neu('neu&ansicht=2d', page);
  const anzahl = await page.evaluate(async () => { await navigator.serviceWorker.ready; for (let k = 0; k < 60; k++) { const n = await caches.keys(); if (n.length) { const c = await caches.open(n[0]); const l = (await c.keys()).length; if (l >= 29) return l; } await new Promise(r => setTimeout(r, 500)); } return 0; });
  ok(anzahl >= 29, `alle Dateien sind auf dem Handy gespeichert (${anzahl})`);
  await ctx.setOffline(true); await page.reload(); await page.waitForFunction('window.SC && SC.bereit', null, { timeout: 30000 }).catch(() => {});
  ok(await page.evaluate(() => !!(window.SC && SC.bereit)) && await warte(page, () => ['brett', 'wk', 'sk'].every(n => SC.BILD[n]), null, 15000), 'im Flugmodus startet die App trotzdem, mit allen Bildern');
  await page.click('#mZwei'); await page.click('#los'); await zieh(page, 'e2', 'e4'); ok((await info(page)).züge === 1, 'und man kann ohne Internet spielen'); await bild(page, '21-flugmodus');
  await ctx.setOffline(false);
  await zieh(page, 'e7', 'e5'); await ruhe(page); await page.evaluate(() => { navigator.share = undefined; Object.defineProperty(navigator, 'clipboard', { value: undefined }); }); await page.click('#bTeilen');
  const link = await page.evaluate(() => SC.P.geteilt); ok(/#p=normal\.\d+\.[0-9a-z-]+$/.test(link || ''), 'Teilen erzeugt einen Link: ' + (link || '').split('/').pop());
  await page.goto(link); await page.waitForFunction('window.SC && SC.bereit', null, { timeout: 60000 });
  ok(await page.isVisible('#geteilt') && (await page.textContent('#geteiltText')).includes('2 Halbzüge'), 'Link öffnet die geteilte Partie: ' + await page.textContent('#geteiltText')); await bild(page, '22-geteilt');
  await page.click('#gZwei'); i = await info(page); ok(i.züge === 2 && i.texte.join(' ') === 'e4 e5', 'Partie geht mit denselben Zügen weiter');

  console.log('Lernen');
  page = await neu('neu&tempo=30&seed=5&ansicht=2d', page);
  await page.click('#mLernen'); await page.click('#lSchule'); ok((await page.$$('#listeInhalt button')).length >= 12, 'Schachschule zeigt die Lektionen'); await bild(page, '13-schachschule');
  await page.click('#listeInhalt [data-nr="0"]'); ok((await page.textContent('#schuleText')).includes('Turm'), 'Lektion 1 erklärt den Turm');
  await zieh(page, 'a1', 'b1'); ok((await info(page)).züge === 0, 'ein falscher Zug wird nicht ausgeführt');
  await zieh(page, 'a1', 'a6'); ok(await warte(page, () => document.getElementById('ergebnis').classList.contains('an'), null, 20000) && await page.evaluate(() => SC.lager.lies('lektionen', []).includes(0)), 'richtiger Zug beendet die Lektion und wird gemerkt');
  await page.click('#eNächste'); ok((await page.textContent('#schuleText')).includes('Läufer'), '„Nächste Lektion“ führt weiter'); await bild(page, '14-lektion');
  await page.click('#leListe'); await page.click('#listeInhalt [data-nr="11"]'); await zieh(page, 'c4', 'd6'); await warte(page, () => SC.info().züge === 2 && !SC.P.denkt, null, 20000); await ruhe(page); await zieh(page, 'd6', 'b7');
  ok(await warte(page, () => document.getElementById('ergebnis').classList.contains('an'), null, 20000), 'Lektion mit Antwortzug (Gabel) lässt sich lösen');
  await page.evaluate(() => SC.zumMenü()); await page.click('#tRaetsel'); await page.click('#rArchiv'); ok((await page.$$('#listeInhalt button')).length === (await page.evaluate(() => SC.AUFG.length)), 'Archiv zeigt alle Aufgaben'); await bild(page, '15-archiv');
  await page.click('#listeInhalt [data-nr="5"]'); i = await info(page); ok(i.modus === 'aufgabe' && (await page.textContent('#status small')).includes('Aufgabe 6'), 'Aufgabe 6 startet aus dem Archiv');
  await page.click('#bAufgeben'); ok(await warte(page, () => document.getElementById('ergebnis').classList.contains('an'), null, 30000) && await page.isVisible('#eNächste'), 'Lösung wird gezeigt, „Nächste Aufgabe“ wird angeboten');
  await page.evaluate(() => SC.zumMenü()); await page.click('#tRaetsel'); await page.click('#kZeit'); ok((await page.textContent('#status small')).includes('Auf Zeit'), 'Aufgaben auf Zeit starten'); await bild(page, '16-auf-zeit');
  ok(await warte(page, () => document.getElementById('ergebnis').classList.contains('an') && document.getElementById('ergTitel').textContent.includes('Zeit'), null, 30000), 'nach Ablauf der Zeit kommt die Auswertung');
  await page.evaluate(() => { SC.E.gefahr = true; SC.neuePartie({ modus: 'zwei', vname: 'normal', seed: 1, fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4' }); });
  ok(await page.evaluate(() => SC.A.gefahr.slice().sort((a, b) => a - b).join()) === [28, 39].join(), 'Gefahren-Hilfe markiert die bedrohte Dame und den ungedeckten Bauern'); await bild(page, '17-gefahr');

  console.log('Akademie');
  page = await neu('neu&ansicht=2d&seed=4', page);
  await page.click('#mLernen'); ok((await page.textContent('#kWeisText')).length > 10, 'Akademie zeigt die Weisheit des Tages: ' + await page.textContent('#kWeisText')); ok(await page.isVisible('#lernen') && (await page.textContent('#aRangName')) === 'Bauer' && (await page.$$('#aKacheln .akachel')).length >= 5, 'Leiste „Lernen“ öffnet die Akademie mit Rang und Kacheln'); await bild(page, '31-akademie');
  await page.click('#lQuiz'); ok(await page.isVisible('#quiz') && (await page.$$('#qAntworten button')).length === 4, 'Quiz startet mit vier Antworten');
  { let richtig = 0, brett = 0; for (let n = 0; n < 10; n++) { const k = await page.evaluate(n => { const f = SC.quiz().fragen[SC.quiz().nr]; const r = f.antw.findIndex(a => a.ok); return n % 3 === 2 ? (r + 1) % 4 : r; }, n);
      if (await page.evaluate(() => !!SC.quiz().fragen[SC.quiz().nr].fen)) brett++; await page.click(`#qAntworten [data-k="${k}"]`); if (n % 3 !== 2) richtig++;
      if (n === 2) { ok(await page.isVisible('#qAntworten .falsch') && await page.isVisible('#qAntworten .richtig') && (await page.textContent('#qErkl')).includes('Leider falsch'), 'falsche Antwort wird rot, die richtige grün gezeigt, mit Erklärung'); await bild(page, '32-quiz'); }
      await page.click('#qWeiter'); }
    ok(brett === 3, 'drei Fragen zeigen eine Stellung auf dem Brett');
    ok(await page.isVisible('#ergebnis') && (await page.textContent('#ergText')).includes(richtig + ' von 10'), 'Quiz-Auswertung: ' + await page.textContent('#ergText'));
    ok(await page.evaluate(r => SC.lager.lies('quiz', {}).richtig === r && SC.lager.lies('quiz', {}).runden === 1, richtig), 'Quiz-Ergebnis wird gemerkt'); }
  await page.click('#eAkademie'); ok((await page.textContent('#aRangText')).includes('7 Punkte'), 'richtige Antworten bringen Punkte für den Rang');
  await page.click('#lWeis'); ok((await page.$$('#listeInhalt .weisheit')).length >= 40 && await page.isVisible('#listeInhalt .heute'), 'Weisheiten-Liste mit der Weisheit des Tages oben');
  await page.click('#listeZurück'); ok(await page.isVisible('#lernen'), '„Zurück“ führt zur Akademie'); await page.click('#lZurück'); ok(await page.isVisible('#menü') && !(await page.isVisible('#lernen')), 'Pfeil oben führt zur Startseite');

  console.log('Trainingspartie');
  await page.click('#mLernen'); await page.click('#lTraining'); ok(await page.isVisible('#los') && (await page.textContent('#neuTitel')) === 'Trainingspartie' && !(await page.isVisible('#wVariante')), 'Kachel „Trainingspartie“ öffnet den Startdialog ohne Varianten');
  await page.click('#los'); i = await info(page); ok(i.aktiv && await page.evaluate(() => SC.P.training) && await page.isVisible('#trainer'), 'Trainingspartie startet mit Trainer-Feld');
  await page.click('#bTipp'); ok(await warte(page, () => SC.A.pfeile.length === 3, null, 60000) && (await page.$$('#trainer .empf')).length === 3, 'Tipp zeigt die drei besten Züge als Pfeile mit Begründung: ' + (await page.textContent('#trainerText'))); await bild(page, '33-training-empfehlung');
  await page.evaluate(() => SC.neuePartie({ modus: 'computer', training: true, vname: 'normal', seed: 1, farbe: 0, stufe: 1, fen: 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 2' }));
  await zieh(page, 'd1', 'g4'); ok(await warte(page, () => SC.P.halt, null, 60000) && (await page.textContent('#trainerText')).includes('Dame') && await page.isVisible('#trZurück'), 'Dame eingestellt: der Trainer warnt („' + (await page.textContent('#trainerText')).slice(0, 40) + '…“) und der Computer wartet');
  await ruhe(page); ok((await info(page)).züge === 1 && await page.evaluate(() => SC.A.pfeile.length === 2), 'roter Pfeil für den Fehler, grüner für den besseren Zug'); await bild(page, '34-training-warnung');
  await page.click('#trZurück'); i = await info(page); ok(i.züge === 0 && !(await page.evaluate(() => SC.P.halt)) && (await page.textContent('#trainerText')).includes('Zurückgenommen'), '„Zurücknehmen“ stellt die Stellung wieder her');
  await zieh(page, 'e4', 'd5'); ok(await warte(page, () => SC.info().züge >= 2 && !SC.P.denkt, null, 60000) && (await page.textContent('#trainerText')).includes('✓'), 'guter Zug wird gelobt, der Computer antwortet');
  await ruhe(page); await page.click('#bZurück'); ok((await info(page)).züge === 0, 'auch mit „Zurück“ unten lässt sich beliebig zurücknehmen');
  await page.evaluate(() => SC.zumMenü()); ok(!(await page.isVisible('#weiter')), 'Trainingspartien werden nicht als „Partie fortsetzen“ gespeichert');

  console.log('Eröffnungstraining');
  await page.click('#mLernen'); await page.click('#lEröff'); ok((await page.$$('#listeInhalt [data-o]')).length === 24, 'Liste mit 12 Eröffnungen und 24 Linien'); await bild(page, '35-eroeffnungen');
  await page.click('#listeInhalt [data-o="0"][data-l="0"]'); ok((await page.textContent('#schuleText')).includes('Italienische Partie'), 'Linie „Giuoco Piano“ startet mit Erklärung');
  await zieh(page, 'e2', 'e4'); ok(await warte(page, () => SC.info().züge === 2 && !SC.P.denkt, null, 20000) && (await info(page)).texte[1] === 'e5', 'richtiger Zug, der Computer antwortet mit dem Zug der Linie (e5)'); await ruhe(page);
  await zieh(page, 'b1', 'c3'); ok((await info(page)).züge === 2 && (await page.textContent('#schuleText')).includes('Sf3') && await page.evaluate(() => SC.A.pfeile.length === 1), 'falscher Zug wird nicht gespielt, der richtige (Sf3) wird gezeigt'); await bild(page, '36-eroeffnung-falsch');
  for (const [a, b] of [['g1', 'f3'], ['f1', 'c4'], ['c2', 'c3'], ['d2', 'd3'], ['e1', 'g1']]) { await zieh(page, a, b); await warte(page, () => !SC.P.denkt && !SC.A.anim, null, 20000); }
  ok(await warte(page, () => document.getElementById('ergebnis').classList.contains('an'), null, 20000) && await page.evaluate(() => SC.lager.lies('eroeffnung', {})['0-0'] === 2), 'Linie zu Ende gespielt: gelernt, mit 2 von 3 Sternen (ein Fehler)');
  ok(await page.evaluate(() => { const w = SC.lager.lies('eroeffWdh', {})['0-0']; return w && w.s === 0; }) && (await page.textContent('#ergText')).includes('Wiederholung: morgen') && await page.isVisible('#eWeiter'), 'mit Fehler: Wiederholung morgen, „Ab hier weiterspielen“ wird angeboten');
  await page.click('#eListe'); await page.click('#listeInhalt [data-o="6"][data-l="0"]'); ok(await warte(page, () => SC.info().züge === 1 && SC.info().texte[0] === 'e4' && !SC.P.denkt, null, 20000), 'mit Schwarz beginnt der Computer (1. e4)');
  await ruhe(page); await zieh(page, 'c7', 'c5'); ok(await warte(page, () => SC.info().züge === 3, null, 20000), 'Sizilianisch: c5 wird angenommen');
  await page.evaluate(() => SC.zumMenü());

  console.log('Taktik und Endspiele');
  const zug = async z => { for (const f of [z & 63, (z >> 6) & 63]) await tipp(page, f); };
  await page.click('#mLernen'); await page.click('#lTaktik'); ok((await page.$$('#listeInhalt .raster button')).length === await page.evaluate(() => SC.TAKTIK.length) && (await page.textContent('#listeInhalt')).includes('Gabel'), 'Taktik-Liste nach Motiven (Gabel …)'); await bild(page, '37-taktik-liste');
  await page.click('#listeInhalt [data-nr="0"]'); { const t = await page.evaluate(() => SC.P.taktik.a); ok((await info(page)).modus === 'taktik' && (await page.textContent('#status')).includes('gewinnt Material'), 'Taktik-Aufgabe 1 startet'); await bild(page, '38-taktik');
    await zug(await page.evaluate(l0 => SC.P.legal.find(z => z !== l0 && (z & 63) !== (l0 & 63)), t.l[0])); ok((await info(page)).züge === 0, 'falscher Zug wird nicht ausgeführt');
    await zug(t.l[0]); ok(await warte(page, () => document.getElementById('ergebnis').classList.contains('an'), null, 30000) && await page.evaluate(() => SC.lager.lies('taktik', []).includes(0)), 'richtiger Zug: die Folge läuft ab, Aufgabe gelöst: ' + await page.textContent('#ergText')); }
  await page.click('#eListe'); await page.click('#listeZurück'); ok(await page.isVisible('#lernen'), '„Zurück“ aus der Liste führt in die Akademie');
  await page.click('#lEnd'); ok((await page.$$('#listeInhalt button')).length >= 5, 'Endspiele zur Auswahl'); await page.click('#listeInhalt [data-nr="1"]');
  ok(await page.isVisible('#trainer') && (await page.textContent('#trainer')).includes('Zwei Türme'), 'Endspiel „Zwei Türme“ startet mit Ziel'); await bild(page, '39-endspiel');
  for (let n = 0; n < 20 && !(await page.evaluate(() => !!SC.P.ende)); n++) { await ruhe(page); const z = await page.evaluate(async () => (await SC.frage({ art: 'tipp', vname: 'normal', fen: SC.P.fen, züge: SC.P.züge.slice() })).zug); await zug(z); await warte(page, k => SC.P.ende || (SC.info().züge > k && !SC.P.denkt), n * 2 + 1, 60000); }
  ok(await warte(page, () => document.getElementById('ergebnis').classList.contains('an'), null, 30000) && (await page.textContent('#ergTitel')).includes('Geschafft') && await page.evaluate(() => SC.lager.lies('endspiel', {})[1] >= 1), 'mit den Tipps ist der König matt: ' + await page.textContent('#ergText'));
  ok(!(await page.evaluate(() => SC.lager.lies('statistik', null))), 'Endspiele zählen nicht in der Statistik');
  await page.evaluate(() => SC.zumMenü());

  console.log('Brett dreht sich zu zweit');
  page = await neu('neu&ansicht=2d', page);
  await page.click('#mZwei'); ok(await page.isVisible('#hDreh') && await page.evaluate(() => document.getElementById('hDreh').classList.contains('an')), 'Schalter „Brett dreht sich mit“ ist da und an'); await bild(page, '30-schalter-drehen');
  await page.click('#los'); await zieh(page, 'e2', 'e4'); ok(await gedreht(page) && (await info(page)).dreh === true, 'nach Weiß dreht sich das Brett zu Schwarz');
  await zieh(page, 'e7', 'e5'); ok(await gedreht(page) && (await info(page)).dreh === false && (await info(page)).züge === 2, 'nach Schwarz dreht es sich zurück, beide Züge kamen an');
  await page.evaluate(() => SC.zumMenü()); await page.click('#mZwei'); await page.click('#hDreh'); await page.click('#los'); await zieh(page, 'd2', 'd4'); await ruhe(page); await page.waitForTimeout(600);
  ok((await info(page)).dreh === false && !(await page.evaluate(() => SC.A.drehLauf)), 'Schalter aus: das Brett bleibt stehen');
  await page.evaluate(() => { SC.E.autoDreh = true; });

  console.log('Computer-Gegner mit Charakter');
  page = await neu('neu&ansicht=2d', page);
  await page.click('#mSpielen'); await page.click('[data-ga="gegner"]');
  ok((await page.$$('#wGegner .gkarte')).length === 8 && (await page.$$('#wGegner .gkarte.zu')).length === 7 && !(await page.isVisible('#stufe')), '8 Gegner-Karten, nur Bauer Ben ist frei, die Stufen-Wahl ist versteckt');
  ok(await page.evaluate(() => { const c = document.querySelector('#wGegner canvas').getContext('2d').getImageData(0, 0, 96, 96).data; let n = 0; for (let i = 3; i < c.length; i += 4) n += c[i] > 0; return n > 5000; }), 'Porträt von Ben ist gezeichnet');
  await page.click('[data-g="max"]'); ok(await page.evaluate(() => SC.gegnerWahl().id === 'ben'), 'gesperrter Gegner lässt sich nicht wählen');
  await page.evaluate(() => { document.getElementById('toast').className = ''; document.getElementById('wGegner').scrollIntoView({ block: 'center' }); }); await page.waitForTimeout(300); await bild(page, '40-gegner-wahl');
  await page.click('[data-farbe="weiss"]'); await page.click('#los');
  ok(await warte(page, () => SC.P.gegner && SC.P.gegner.id === 'ben' && SC.P.stufe === 1, null, 10000), 'Partie gegen Bauer Ben startet mit Stufe 1');
  ok(await warte(page, () => { const b = document.querySelector('.streifen .sagt.an'); return b && b.textContent.includes('Ben'); }, null, 10000), 'Ben begrüßt dich in einer Sprechblase');
  ok((await page.textContent('#sOben')).includes('Bauer Ben'), 'Streifen zeigt den Namen statt „Computer · Stufe“'); await page.evaluate(() => document.querySelector('.streifen .sagt').classList.add('an')); await page.waitForTimeout(300); await bild(page, '41-gegner-spricht');
  await zieh(page, 'e2', 'e4'); ok(await warte(page, () => SC.P.züge.length === 2, null, 30000), 'Ben antwortet mit einem Zug');
  await page.evaluate(() => SC.zumMenü()); ok((await page.textContent('#weiterText')).includes('Bauer Ben'), '„Partie fortsetzen“ nennt den Gegner');
  // Sieg gegen Ben (Matt in 1 aufgebaut) schaltet Lea frei
  await page.evaluate(() => SC.neuePartie({ modus: 'computer', vname: 'normal', seed: 1, fen: '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', farbe: 0, stufe: 1, gegner: 'ben', zeit: '0' }));
  await zieh(page, 'a1', 'a8'); ok(await warte(page, () => document.getElementById('ergebnis').classList.contains('an'), null, 15000) && (await page.textContent('#ergebnis')).includes('Nächster Gegner: Lea Vorsicht'), 'Sieg: „Du hast Bauer Ben besiegt! Nächster Gegner: Lea Vorsicht.“');
  ok(await page.evaluate(() => SC.lager.lies('gegner', 0) === 1 && SC.lager.lies('gegnerStat', {}).ben[0] === 1), 'Lea ist freigeschaltet, Bilanz gegen Ben zählt den Sieg'); await bild(page, '42-gegner-besiegt');
  await page.click('#eHöher'); ok(await warte(page, () => SC.P.gegner && SC.P.gegner.id === 'lea' && SC.P.stufe === 2 && SC.P.züge.length === 0, null, 10000), '„Gegen Lea Vorsicht spielen“ startet die nächste Partie');
  { const z = await page.evaluate(async () => { const fen = 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', r = {};
      for (const stil of [null, 'bauer', 'angriff', 'springer', 'läufer', 'turm', 'dame', 'vorsicht']) { const a = await SC.frage({ art: 'zug', vname: 'normal', seed: 1, fen, züge: [], stufe: 4, stil, zseed: 7 }); r[stil || 'ohne'] = a.zug; }
      const st = SC.Stellung.ausFEN(fen), legal = st.züge(); return { r, alle: Object.values(r).every(z => legal.includes(z)) }; });
    ok(z.alle && new Set(Object.values(z.r)).size >= 3, 'gleiche Stellung, verschiedene Stile wählen verschiedene, aber erlaubte Züge: ' + new Set(Object.values(z.r)).size + ' verschiedene'); }
  await page.evaluate(() => { SC.lager.schreib('gegner', 0); SC.lager.schreib('gegnerStat', {}); SC.E.gegnerArt = 'stufe'; SC.zumMenü(); });

  console.log('Tagesziele, Sterne und Sammlung');
  page = await neu('neu&ansicht=2d&tag=2026-12-11', page);
  { const z = await page.evaluate(() => SC.zieleHeute()); ok(z.ids.length === 3 && new Set(z.ids).size === 3 && (await page.$$('#kZiele .ziel')).length === 3, 'Startseite zeigt 3 verschiedene Tagesziele: ' + z.ids.join(', '));
    const z2 = await page.evaluate(() => { localStorage.removeItem('sc_ziele'); return SC.zieleHeute().ids; }); ok(z2.join() === z.ids.join(), 'am selben Tag immer dieselben Ziele');
    await page.evaluate(id => SC.ziel(id), z.ids[0]); const d = await page.evaluate(() => SC.zieleHeute());
    ok(d.n[z.ids[0]] === 1 && (await page.textContent('#kZiele')).length > 0, 'Fortschritt wird gezählt');
    await page.evaluate(ids => { for (const id of ids) SC.ziel(id, 9); }, z.ids); await page.waitForTimeout(400);
    ok(await page.evaluate(() => SC.sterne() > 25 && !!SC.lager.lies('erfolge', {}).fleiss), 'alle drei geschafft: Sterne mit Bonus und Erfolg „Fleißig“ (' + await page.evaluate(() => SC.sterne()) + ' ★)');
    const vorher = await page.evaluate(() => SC.sterne()); await page.evaluate(ids => SC.ziel(ids[0]), z.ids); ok(await page.evaluate(() => SC.sterne()) === vorher, 'ein fertiges Ziel bringt keine Sterne mehr');
    ok((await page.textContent('#kSterneZahl')) === String(vorher), 'Sterne stehen oben auf der Startseite'); }
  await page.evaluate(() => document.getElementById('kZiele').scrollIntoView({ block: 'center' })); await bild(page, '43-tagesziele');
  await page.evaluate(() => SC.sterneBuchen(0, SC.sterne() - 70)); await page.click('#kSterne'); ok(await page.isVisible('#liste') && (await page.$$('.sitem')).length === 13, 'Sammlung zeigt 7 Bretter und 6 Figuren-Farben');
  await page.click('[data-k="ozean"]'); ok(await page.evaluate(() => SC.E.stil === 'flach' && !SC.besitz().bretter.length), 'zu wenig Sterne: Ozean (80 ★) bleibt gesperrt');
  await page.click('[data-k="smaragd"]'); ok(await page.evaluate(() => SC.E.stil === 'smaragd' && SC.sterne() === 10 && SC.besitz().bretter.includes('smaragd') && !!SC.lager.lies('erfolge', {}).sammler), 'Smaragd für 60 ★ gekauft und gleich benutzt, Erfolg „Sammler“');
  await page.evaluate(() => SC.sterneBuchen(100)); await page.click('[data-k="bernstein"]'); ok(await page.evaluate(() => SC.E.figuren === 'bernstein'), 'Figuren „Bernstein“ gekauft'); await bild(page, '44-sammlung');
  await page.click('#listeZurück'); await page.click('#sEinst'); ok((await page.$$('#wStil .stilwahl')).length === 5 && (await page.$$('#wFiguren button')).length === 2, 'Einstellungen zeigen nur eigene Bretter und Figuren');
  await page.click('#einstZurück'); await page.click('#mZwei'); await page.click('#los'); await zieh(page, 'e2', 'e4'); await ruhe(page); await bild(page, '45-smaragd-bernstein');
  await page.evaluate(() => { SC.E.stil = 'flach'; SC.E.figuren = 'klassisch'; SC.lager.schreib('einst', SC.E); SC.zumMenü(); });

  console.log('Eigene Fehler üben');
  page = await neu('neu&ansicht=2d&tag=2026-12-11', page);
  const kZug = (fen, von, nach) => page.evaluate(([fen, von, nach]) => SC.Stellung.ausFEN(fen).züge().find(z => (z & 63) === von && ((z >> 6) & 63) === nach), [fen, F(von), F(nach)]);
  { const fen = '6k1/5ppp/8/8/8/8/8/RR4K1 w - - 0 1', b = await kZug(fen, 'a1', 'a8'), z = await kZug(fen, 'a1', 'a2');
    await page.evaluate(([fen, b, z]) => { const h = Math.round(Date.UTC(2026, 11, 11) / 864e5); SC.lager.schreib('fehlerKiste', [{ id: 'x1', f: fen, z, b, v: 2000, d: '2026-12-08', nr: 31, s: 0, fällig: h }, { id: 'x2', f: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', z: 0, b: 0, v: 400, d: '2026-12-09', nr: 4, s: 2, fällig: h + 5 }]); SC.zumMenü(); }, [fen, b, z]); await page.click('#tRaetsel');
    ok(await page.isVisible('#kFehler') && (await page.textContent('#kFehlerText')).includes('Eine Stellung'), 'Reiter „Rätsel“ zeigt „Eigene Fehler üben“ mit einer fälligen Stellung');
    await page.evaluate(() => document.getElementById('kFehler').scrollIntoView({ block: 'center' })); await bild(page, '46-fehler-start');
    await page.click('#kFehler'); ok(await warte(page, () => SC.P.modus === 'taktik' && SC.P.taktik.kiste && SC.A.pfeile.length === 1, null, 10000) && (await page.textContent('#status')).includes('besseren Zug'), 'Stellung startet, der eigene Fehler ist rot eingezeichnet');
    await page.evaluate(() => document.getElementById('toast').className = ''); await bild(page, '47-fehler-aufgabe');
    await zieh(page, 'a1', 'a2'); ok((await info(page)).züge === 0 && (await page.textContent('#toast')).includes('aus deiner Partie'), 'derselbe Zug wie in der Partie wird abgelehnt');
    await zieh(page, 'b1', 'b8'); ok(await warte(page, () => document.getElementById('ergebnis').classList.contains('an'), null, 30000) && (await info(page)).züge === 1, 'anderer, gleich guter Zug (Tb8#) wird angenommen');
    ok(await page.evaluate(() => { const x = SC.kiste().find(y => y.id === 'x1'); return x.s === 0 && x.fällig === Math.round(Date.UTC(2026, 11, 12) / 864e5); }) && (await page.textContent('#ergText')).includes('morgen'), 'mit einem Fehlversuch: kommt morgen wieder');
    await page.evaluate(() => { const k = SC.kiste(); k[0].s = 3; k[0].fällig = 0; SC.lager.schreib('fehlerKiste', k); SC.starteFehler('x1'); });
    await zieh(page, 'a1', 'a8'); ok(await warte(page, () => document.getElementById('ergebnis').classList.contains('an'), null, 30000) && (await page.textContent('#ergText')).includes('Gelernt'), 'vierte richtige Lösung: gelernt');
    ok(await page.evaluate(() => SC.kiste().length === 1 && SC.lager.lies('fehlerGelernt', 0) === 1 && !!SC.lager.lies('erfolge', {}).fehler), 'Fehler verlässt die Kiste, Zähler „gelernt“ und Erfolg');
    await page.click('#eListe'); ok(await page.isVisible('#liste') && (await page.$$('.fkiste .fitem')).length === 1 && (await page.textContent('#listeText')).includes('Gelernt: 1'), 'Liste „Eigene Fehler“ mit Mini-Brett'); await page.evaluate(() => { document.getElementById('toast').className = ''; document.getElementById('erfolgBanner').classList.remove('an'); }); await page.waitForTimeout(400); await bild(page, '48-fehler-liste'); }
  // Wiederholung im Eröffnungstraining
  await page.evaluate(() => { SC.lager.schreib('eroeffnung', { '0-0': 3, '6-0': 2 }); SC.lager.schreib('eroeffWdh', { '0-0': { s: 1, f: 0 }, '6-0': { s: 0, f: 99999999 } }); SC.zeigeEröffnungen(); });
  ok(await page.isVisible('#eWdhLos') && (await page.textContent('#eWdhLos')).includes('1 fällig') && (await page.$$('.efällig')).length === 1, 'Eröffnungen: „Wiederholen: 1 fällig“ und Markierung an der Linie'); await page.evaluate(() => { document.getElementById('toast').className = ''; document.getElementById('erfolgBanner').classList.remove('an'); }); await page.waitForTimeout(400); await bild(page, '49-eroeffnung-wdh');
  await page.click('#eWdhLos'); for (const [a, b] of [['e2', 'e4'], ['g1', 'f3'], ['f1', 'c4'], ['c2', 'c3'], ['d2', 'd3'], ['e1', 'g1']]) { await warte(page, () => !SC.P.denkt && !SC.A.anim, null, 20000); await zieh(page, a, b); }
  ok(await warte(page, () => document.getElementById('ergebnis').classList.contains('an'), null, 20000) && await page.evaluate(() => SC.lager.lies('eroeffWdh', {})['0-0'].s === 2) && (await page.textContent('#ergText')).includes('in 4 Tagen'), 'fehlerfrei wiederholt: nächste Wiederholung in 4 Tagen');
  await page.click('#eWeiter'); ok(await warte(page, () => SC.P.modus === 'computer' && SC.P.züge.length === 12 && SC.P.farbe === 0, null, 10000), '„Ab hier gegen den Computer weiterspielen“ übernimmt die 12 Halbzüge');
  await page.evaluate(() => SC.zumMenü());

  console.log('Startseite');
  page = await neu('neu&ansicht=2d', page);
  ok(await page.isVisible('#spielKarten') && await page.isVisible('#leiste') && (await page.textContent('#verlauf')).includes('Noch keine Partie'), 'Startseite: Spiel-Karten, Leiste unten, noch keine Partien');
  ok(await page.evaluate(() => { const c = document.getElementById('miniTag').getContext('2d').getImageData(0, 0, 240, 240).data; let n = 0; for (let i = 3; i < c.length; i += 4) n += c[i] > 0; return n > 50000; }), 'kleines Brett der Tages-Aufgabe ist gezeichnet');
  await bild(page, '28-startseite-leer');
  await page.click('#mZwei'); await page.click('#los'); await zieh(page, 'e2', 'e4'); await ruhe(page); await zieh(page, 'e7', 'e5'); await ruhe(page);
  await page.evaluate(() => SC.zumMenü()); ok(await page.isVisible('#weiter') && (await page.textContent('#weiterText')).includes('Zu zweit'), '„Partie fortsetzen“ zeigt die laufende Partie');
  await page.click('#weiter'); await page.click('#bAufgeben'); await warte(page, () => document.getElementById('ergebnis').classList.contains('an'), null, 10000); await page.evaluate(() => SC.zumMenü());
  ok((await page.$$('#verlauf .vzeile')).length === 1 && (await page.textContent('#verlauf')).includes('Zu zweit'), 'die Partie steht unter „Letzte Partien“');
  ok(await page.evaluate(() => [...document.querySelectorAll('.kachel b')].map(b => b.textContent).join(' ')) !== '', 'Kacheln mit Zahlen sind da');
  await page.click('#tRaetsel'); ok(await page.isVisible('#raetsel') && await page.isVisible('#kTag') && await page.isVisible('#rKacheln') && await page.evaluate(() => document.getElementById('tRaetsel').classList.contains('an')), 'Reiter „Rätsel“: Tages-Aufgabe, Auf Zeit, Archiv; Reiter leuchtet'); await bild(page, '29b-raetsel');
  await page.click('#rArchiv'); ok(await page.isVisible('#liste') && (await page.textContent('#listeTitel')) === 'Aufgaben-Archiv', '… daraus das Archiv');
  await page.click('#listeZurück'); ok(!(await page.isVisible('#liste')) && await page.isVisible('#raetsel'), '„Zurück“ führt wieder zum Reiter „Rätsel“');
  await page.click('#tProfil'); ok(await page.isVisible('#profil') && await page.isVisible('#kKonto') && await page.isVisible('#pEinst'), 'Reiter „Profil“: Konto, Statistik, Erfolge, Sammlung, Einstellungen'); await bild(page, '29c-profil');
  await page.click('#pStat'); ok(await page.isVisible('#statistik') && !(await page.isVisible('#leiste')), '… daraus die Statistik (Leiste ist dann weg)'); await page.click('#statZurück'); ok(await page.isVisible('#profil') && await page.isVisible('#leiste'), '… zurück zum Profil');
  await page.click('#pErfolge'); ok(await page.isVisible('#liste') && (await page.textContent('#listeTitel')) === 'Erfolge', '… und die Erfolge'); await page.click('#listeZurück'); ok(await page.isVisible('#profil'), '… zurück zum Profil');
  await page.click('#pEinst'); ok(await page.isVisible('#einst'), '… und die Einstellungen'); await page.click('#einstZurück');
  await page.click('#tSpielen'); ok(await page.isVisible('#menü') && !(await page.isVisible('#profil')), 'Reiter „Spielen“ führt zur Startseite');
  await page.evaluate(() => document.getElementById('menü').scrollTo(0, 0)); await bild(page, '29-startseite-voll');
  await page.click('#tRaetsel'); await page.click('#kTag canvas'); ok((await info(page)).modus === 'aufgabe', 'Tipp auf die Karte startet die Tages-Aufgabe'); await page.evaluate(() => SC.zumMenü());

  console.log('Ansicht 2D/3D');
  page = await neu('neu', page);
  ok((await info(page)).ansicht === '2d' && !(await page.evaluate(() => SC.drei())) && !(await page.$('#bAnsicht')), 'frischer Start: flaches 2D-Brett, 3D noch nicht geladen, oben kein Umschalt-Knopf');
  await page.click('#sEinst'); ok(await page.evaluate(() => document.getElementById('sAnsicht2d').classList.contains('an')), 'Einstellungen: „Ansicht“ mit 2D markiert'); await bild(page, '29d-einst-ansicht');
  await page.click('#sAnsicht3d'); ok((await info(page)).ansicht === '3d' && await page.evaluate(() => document.getElementById('sAnsicht3d').classList.contains('an')), 'Tipp auf „3D“ schaltet auf 3D'); await page.click('#einstZurück');
  page = await neu('', page); ok((await info(page)).ansicht === '3d', 'die Wahl 3D bleibt nach dem Neuladen');
  await page.evaluate(() => { const e = SC.lager.lies('einst', {}); delete e.ansichtV; e.ansicht = '3d'; SC.lager.schreib('einst', e); }); page = await neu('', page);
  ok((await info(page)).ansicht === '2d', 'altes gespeichertes 3D wird einmalig auf 2D umgestellt');

  console.log('Sprachen');
  ok(await page.evaluate(() => document.documentElement.lang === 'de' && document.querySelector('#mSpielen b').textContent === 'Gegen den Computer'), 'mit deutschem Handy ist alles auf Deutsch');
  const fremd = []; page.on('pageerror', e => fremd.push(e.message));
  await page.goto(URL + '?neu&ansicht=2d&sprache=en'); await page.waitForFunction('window.SC && SC.bereit', null, { timeout: 90000 });
  ok(await page.evaluate(() => document.documentElement.lang === 'en' && document.querySelector('#mSpielen b').textContent === 'Against the computer'), 'Englisch: Startseite zeigt „Against the computer“'); await bild(page, '23-englisch-menue');
  await page.click('#mZwei'); await page.click('#los'); await zieh(page, 'g1', 'f3'); await zieh(page, 'e7', 'e5'); await ruhe(page);
  ok((await page.textContent('#zugliste')).includes('Nf3'), 'Englisch: Züge mit englischen Buchstaben (Nf3)');
  ok(/to move|turn/i.test(await page.textContent('#status')), 'Englisch: Anzeige oben: ' + await page.textContent('#status')); await bild(page, '24-englisch-partie');
  { const wörter = await page.evaluate(() => { SC.zumMenü(); const t = []; for (const id of ['menü', 'neu', 'einst', 'lernen', 'raetsel', 'profil']) { const el = document.getElementById(id); const war = el.classList.contains('an'); el.classList.add('an'); t.push(el.innerText); if (!war) el.classList.remove('an'); } return t.join(' ').match(/[A-Za-zÄÖÜäöüß]*[äöüßÄÖÜ][A-Za-zäöüß]*|\b(?:und|der|die|das|Zug|gegen|Stufe|Partie)\b/g) || []; });
    ok(wörter.filter(w => w !== 'Deutsch').length === 0, 'Englisch: keine deutschen Wörter mehr im Menü' + (wörter.length ? ': ' + [...new Set(wörter)].join(', ') : '')); }
  await page.click('#sEinst'); ok((await page.$$('#wSprache button')).length === 14, '14 Sprachen zur Wahl'); await bild(page, '25-sprachwahl');
  await Promise.all([page.waitForNavigation(), page.click('[data-sprache=ar]')]); await page.waitForFunction('window.SC && SC.bereit', null, { timeout: 90000 });
  ok(await page.evaluate(() => document.documentElement.dir === 'rtl' && SC.E.sprache === 'ar'), 'Arabisch gewählt: Seite läuft von rechts nach links und bleibt gespeichert'); await bild(page, '26-arabisch-menue');
  await page.click('#mZwei'); await page.click('#los'); await zieh(page, 'e2', 'e4'); ok((await info(page)).züge === 1, 'Arabisch: Brett bedienbar wie gewohnt'); await ruhe(page); await bild(page, '27-arabisch-partie');
  await page.evaluate(() => SC.zumMenü()); await page.click('#sEinst'); await Promise.all([page.waitForNavigation(), page.click('[data-sprache=de]')]); await page.waitForFunction('window.SC && SC.bereit', null, { timeout: 90000 });
  ok(await page.evaluate(() => document.documentElement.lang === 'de' && document.documentElement.dir === 'ltr'), 'zurück auf Deutsch');
  ok(fremd.length === 0, 'keine Fehler beim Sprachwechsel' + (fremd.length ? ': ' + fremd.join(' | ') : ''));
  { const st = await page.evaluate(async () => Promise.all(['impressum.html', 'datenschutz.html'].map(async u => { const r = await fetch(u); const t = await r.text(); return r.status === 200 && t.includes('Josef Gallab') && t.includes('6380 St. Johann'); })));
    ok(st.every(Boolean) && (await page.$$('#einst .orecht a')).length === 3, 'Impressum und Datenschutzerklärung erreichbar (Links in den Einstellungen)');
    ok(await page.evaluate(async () => { const r = await fetch('nutzung.html'); const t = await r.text(); return r.status === 200 && t.includes('Keine Toleranz') && t.includes('blockieren'); }) && !!(await page.$('#einst .orecht a[href="nutzung.html"]')), 'Nutzungsbedingungen erreichbar (keine Toleranz, Blockieren/Melden)'); }
  ok(page.fehler.length === 0, 'keine Fehler im ganzen Durchlauf' + (page.fehler.length ? ': ' + page.fehler.join(' | ') : ''));

  await browser.close();
  if (fehler) { console.error(`\n${fehler} Prüfung(en) fehlgeschlagen`); process.exit(1); } else console.log('\nAlles in Ordnung');
})();
function SC_pfeile(n) { return n === 2; }
