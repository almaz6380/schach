// Prüft die Schachregeln, die Varianten und den Computer-Gegner ohne Browser.
// Aufruf: node tests/regeln.test.js        (mit SCHNELL=1 werden die langen Stufen-Vergleiche gekürzt)
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const a = html.indexOf('/* SIM-START */'), b = html.indexOf('/* SIM-END */');
if (a < 0 || b < 0) { console.error('SIM-Marker fehlen'); process.exit(1); }
const code = html.slice(a, b);
for (const verboten of ['Math.random', 'Date', 'document', 'window']) if (new RegExp('\\b' + verboten.replace('.', '\\.') + '\\b').test(code)) { console.error('Im SIM-Block verboten: ' + verboten); process.exit(1); }
const S = new Function(code + '; return { folgeAuswerten, VARIANTEN, Stellung, Rechner, zähle, bewerte, mulberry32, analysiere, prüfeMatt, auftrag, reihe960, MATT, mattIn, zVon, zNach, zArt, zUmw, STUFEN };')();
const { VARIANTEN, Stellung, Rechner, zähle, mulberry32, analysiere, prüfeMatt, reihe960, MATT, mattIn } = S;
let fehler = 0; const ok = (bed, text) => { console.log((bed ? '  ✓ ' : '  ✗ ') + text); if (!bed) fehler++; };
const zug = (st, text) => { const z = st.züge().find(z => st.notation(z).replace(/[+#]/g, '') === text); if (!z) throw new Error('Zug nicht gefunden: ' + text + ' in ' + st.fen()); st.ziehe(z); return z; };
const spiele = (st, texte) => texte.split(' ').map(t => zug(st, t));

console.log('Zählprobe (alle Zugfolgen gegen bekannte Zahlen)');
const proben = [
  ['Grundstellung', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', [20, 400, 8902, 197281]],
  ['Prüfstellung 2 (Rochade, en passant)', 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', [48, 2039, 97862]],
  ['Prüfstellung 3 (Endspiel)', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', [14, 191, 2812, 43238]],
  ['Prüfstellung 4 (Umwandlung)', 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', [6, 264, 9467]],
  ['Prüfstellung 5', 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', [44, 1486, 62379]],
  ['Schach 960, Prüfstellung', 'bqnb1rkr/pp3ppp/3ppn2/2p5/5P2/P2P4/NPP1P1PP/BQ1BNRKR w HFhf - 2 9', [21, 528, 12189]],
];
for (const [name, fen, soll] of proben) { const st = Stellung.ausFEN(fen); const ist = soll.map((_, i) => zähle(st, i + 1)); ok(ist.join() === soll.join(), name + ': ' + ist.join(' / ')); }
for (const [vn, soll] of [['atom', [20, 400, 8902, 197326]], ['raeuber', [20, 400, 8067, 153299]], ['horde', [8, 128, 1274, 23310]]]) {
  const st = new Stellung(vn); const ist = soll.map((_, i) => zähle(st, i + 1)); ok(ist.join() === soll.join(), VARIANTEN[vn].name + ', Grundstellung: ' + ist.join(' / ')); }
for (const vn of ['atom', 'raeuber', 'horde']) { const st = new Stellung(vn); const f0 = st.fen(), k0 = st.key(), rng = mulberry32(3); let gut = true;
  for (let i = 0; i < 200; i++) { const zs = st.züge(); if (!zs.length || st.ergebnis()) break; st.ziehe(zs[(rng() * zs.length) | 0]); const k = st.key(); st._schlüssel(); if (st.key() !== k) gut = false; }
  while (st.stapel.length) st.zurück(); ok(gut && st.fen() === f0 && st.key() === k0, VARIANTEN[vn].name + ': Zufallspartie vor und zurück bleibt stimmig'); }
{ let st = new Stellung('atom'); spiele(st, 'Sf3 f6 Sg5 d6 Sxh7'); ok(!st.b[62] && !st.b[63] && !st.b[55] && st.b[54] === 9, 'Atomschach: Schlagen sprengt die Nachbarn weg, Bauern bleiben stehen');
  st = Stellung.ausFEN('4k3/8/8/8/8/8/3q4/4K3 w - - 0 1', 'atom'); ok(!st.züge().some(z => st.notation(z) === 'Kxd2'), 'Atomschach: der König darf nicht schlagen');
  st = Stellung.ausFEN('4k3/4r3/8/8/8/8/8/4RK2 b - - 0 1', 'atom'); spiele(st, 'Txe1'); const e = st.ergebnis(); ok(e && e.sieger === 1 && e.grund === 'atom', 'Atomschach: Explosion neben dem König gewinnt'); }
{ const st = Stellung.ausFEN('4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1', 'raeuber'); ok(st.züge().length === 1, 'Räuberschach: Schlagzwang');
  const s2 = Stellung.ausFEN('8/8/8/8/8/8/8/k6P b - - 0 1', 'raeuber'); s2.b[0] = 0; ok(s2.ergebnis().sieger === 1, 'Räuberschach: wer nichts mehr hat, gewinnt'); }
{ const st = Stellung.ausFEN('4k3/8/8/8/8/8/8/P7 b - - 0 1', 'horde'); spiele(st, 'Kd7'); ok(st.züge().some(z => st.notation(z) === 'a3'), 'Horde: Bauern dürfen von der ersten Reihe zwei Felder ziehen');
  const s2 = Stellung.ausFEN('4k3/8/8/8/8/8/1q6/P7 b - - 0 1', 'horde'); spiele(s2, 'Dxa1'); ok(s2.ergebnis().grund === 'horde', 'Horde: alle weißen Bauern geschlagen ⇒ Schwarz gewinnt'); }
{ const st = new Stellung('normal'); const f0 = st.fen(), k0 = st.key(); const rng = mulberry32(7); let gut = true;
  for (let i = 0; i < 300; i++) { const zs = st.züge(); if (!zs.length || st.ergebnis()) break; st.ziehe(zs[(rng() * zs.length) | 0]); const k = st.key(); st._schlüssel(); if (st.key() !== k) gut = false; if (Stellung.ausFEN(st.fen()).fen() !== st.fen()) gut = false; }
  while (st.stapel.length) st.zurück(); ok(gut, 'Stellungsschlüssel und Stellungstext bleiben über 300 Zufallszüge stimmig'); ok(st.fen() === f0 && st.key() === k0, 'alle Züge zurückgenommen ⇒ wieder Grundstellung'); }

console.log('Eröffnungen und Schachschule');
{ const win = {}; new Function('window', fs.readFileSync(path.join(__dirname, '..', 'eroeffnungen.js'), 'utf8') + fs.readFileSync(path.join(__dirname, '..', 'lektionen.js'), 'utf8'))(win);
  const de = m => m.replace(/^O-O-O/, '0-0-0').replace(/^O-O/, '0-0').replace(/^N/, 'S').replace(/^B/, 'L').replace(/^R/, 'T').replace(/^Q/, 'D').replace(/=([NBRQ])/, (_, x) => '=' + 'SLTD'['NBRQ'.indexOf(x)]).replace(/[+#]/g, '');
  const geht = (st, m) => { const z = st.züge().find(z => st.notation(z).replace(/[+#]/g, '') === de(m)); if (z) st.ziehe(z); return !!z; };
  ok(win.ERÖFFNUNGEN.every(([n, , z]) => { const st = new Stellung('normal'); return z.split(' ').every(m => geht(st, m)); }), win.ERÖFFNUNGEN.length + ' Eröffnungen: alle Zugfolgen sind gültig');
  ok(win.LEKTIONEN.every(l => { const st = Stellung.ausFEN(l.fen); return l.z.split(' ').every(x => x.split('|').every(m => { const k = st.kopie(); return geht(k, m); }) && geht(st, x.split('|')[0])); }), win.LEKTIONEN.length + ' Lektionen: alle Züge sind erlaubt');
  { const w2 = {}; new Function('window', fs.readFileSync(path.join(__dirname, '..', 'eroeffnungstraining.js'), 'utf8'))(w2); const T = w2.ERÖFFNUNGSTRAINING, schlecht = [];
    for (const o of T) for (const l of o.linien) { const st = new Stellung('normal'); for (const m of l.split(' ')) if (!geht(st, m)) { schlecht.push(o.de.n + ': ' + m); break; } }
    ok(!schlecht.length && T.every(o => o.linien.length === o.de.l.length && o.linien.every(l => l.split(' ').length % 2 === 0)), T.length + ' Eröffnungen im Training, ' + T.reduce((n, o) => n + o.linien.length, 0) + ' Linien: alle Züge sind erlaubt' + (schlecht.length ? ' – falsch: ' + schlecht.join(', ') : '')); } }

console.log('Quiz und Weisheiten');
{ const win = {}; new Function('window', fs.readFileSync(path.join(__dirname, '..', 'quiz.js'), 'utf8') + fs.readFileSync(path.join(__dirname, '..', 'weisheiten.js'), 'utf8'))(win);
  ok(win.QUIZ.length >= 30 && win.QUIZ.every(q => q.f && q.e && q.a.length === 4 && new Set(q.a).size === 4 && q.a.every(a => a.trim())), win.QUIZ.length + ' Quizfragen: jede mit Erklärung und vier verschiedenen Antworten');
  ok(win.WEISHEITEN.length >= 40 && new Set(win.WEISHEITEN).size === win.WEISHEITEN.length, win.WEISHEITEN.length + ' Weisheiten, keine doppelt'); }

console.log('Regeln');
{ let st = new Stellung('normal'); spiele(st, 'f3 e5 g4 Dh4'); const e = st.ergebnis(); ok(e && e.sieger === 1 && e.grund === 'matt', 'Narrenmatt wird erkannt');
  st = Stellung.ausFEN('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'); ok(st.ergebnis().grund === 'patt', 'Patt wird erkannt');
  st = new Stellung('normal'); spiele(st, 'Sf3 Sf6 Sg1 Sg8 Sf3 Sf6 Sg1'); ok(!st.ergebnis(), 'zweimal dieselbe Stellung: noch kein Remis'); spiele(st, 'Sg8'); ok(st.ergebnis().grund === 'wiederholung', 'dreimal dieselbe Stellung: Remis');
  st = Stellung.ausFEN('8/8/4k3/8/8/3NK3/8/8 w - - 0 1'); ok(st.ergebnis().grund === 'material', 'König und Springer gegen König: Remis');
  st = Stellung.ausFEN('8/8/4k3/8/8/3RK3/8/8 w - - 99 80'); spiele(st, 'Td4'); ok(st.ergebnis().grund === '50', '50 Züge ohne Bauernzug und Schlagen: Remis');
  st = new Stellung('normal'); spiele(st, 'e4 e5 Sf3 Sc6 Lc4 Lc5 0-0'); ok(st.b[6] === 6 && st.b[5] === 4 && st.b[4] === 0 && st.b[7] === 0, 'kurze Rochade stellt König und Turm richtig');
  st = new Stellung('normal'); spiele(st, 'e4 a6 e5 d5 exd6'); ok(st.b[35] === 0 && st.b[43] === 1, 'Schlagen im Vorbeigehen nimmt den Bauern weg');
  st = Stellung.ausFEN('8/4P1k1/8/8/8/8/8/4K3 w - - 0 1'); ok(st.züge().filter(z => S.zUmw(z)).length === 4, 'Umwandlung bietet vier Figuren'); spiele(st, 'e8=D'); ok(st.b[60] === 5, 'Umwandlung in die Dame');
}

console.log('Varianten');
{ let gut = true; const gesehen = new Set();
  for (let s = 1; s <= 400; s++) { const r = reihe960(s); gesehen.add(r); const l = [...r].map((c, i) => c === 'B' ? i : -1).filter(i => i >= 0), t = [...r].map((c, i) => c === 'R' ? i : -1).filter(i => i >= 0), k = r.indexOf('K');
    if ([...r].sort().join('') !== 'BBKNNQRR' || (l[0] + l[1]) % 2 === 0 || !(t[0] < k && k < t[1])) gut = false; }
  ok(gut, 'Schach 960: 400 Grundreihen gültig (Läufer verschiedenfarbig, König zwischen den Türmen)'); ok(gesehen.size > 250, 'Schach 960: ' + gesehen.size + ' verschiedene Grundreihen aus 400 Seeds');
  let st = new Stellung('s960', 11), n = 0; const rng = mulberry32(3); let roch = 0;
  for (let p = 0; p < 300; p++) { st = new Stellung('s960', p + 1); for (let i = 0; i < 60; i++) { const zs = st.züge(); if (!zs.length) break; const ro = zs.filter(z => S.zArt(z) >= 3); const z = ro.length ? ro[0] : zs[(rng() * zs.length) | 0]; const c = st.am;
      if (S.zArt(z) >= 3) { roch++; st.ziehe(z); const rang = c ? 56 : 0, kurz = S.zArt(z) === 3; if (st.b[rang + (kurz ? 6 : 2)] !== (c << 3 | 6) || st.b[rang + (kurz ? 5 : 3)] !== (c << 3 | 4) || st.kp[c] !== rang + (kurz ? 6 : 2)) n++; st.zurück(); st.ziehe(z); } else st.ziehe(z); } }
  ok(roch > 100 && n === 0, 'Schach 960: ' + roch + ' Rochaden, König und Turm landen immer auf den richtigen Feldern');
  st = new Stellung('huegel'); spiele(st, 'e4 e5 Ke2 a6 Ke3 a5'); ok(!st.ergebnis(), 'Königshügel: unterwegs läuft die Partie weiter');
  st = Stellung.ausFEN('4k3/8/8/8/8/3K4/8/8 w - - 0 1', 'huegel'); spiele(st, 'Kd4'); let e = st.ergebnis(); ok(e && e.sieger === 0 && e.grund === 'hügel', 'Königshügel: König in der Mitte gewinnt');
  st = new Stellung('drei'); spiele(st, 'e4 e5 Lb5 a6 Lxd7 Kxd7 Dg4 Ke8 Dxc8'); ok(!st.ergebnis() && st.sch[0] === 2, 'Drei-Schach: zwei Schachs gezählt, Partie läuft'); st = Stellung.ausFEN('4k3/8/8/8/8/8/8/R3K3 w - - 0 1 2+0', 'drei'); spiele(st, 'Ta8'); e = st.ergebnis(); ok(e && e.sieger === 0 && e.grund === 'dreischach', 'Drei-Schach: das dritte Schach gewinnt');
  ok(Stellung.ausFEN(st.fen(), 'drei').sch.join() === st.sch.join(), 'Drei-Schach: Zähler steht im Stellungstext');
  st = new Stellung('mini'); ok(st.züge().length === 10 && st.fen().startsWith('rnqknr/pppppp/6/6/PPPPPP/RNQKNR w - -'), 'Mini 6×6: Aufstellung ohne Läufer, 10 Züge, keine Rochade, kein Doppelschritt');
  ok(zähle(st, 3) > 1000, 'Mini 6×6: Zählprobe läuft durch (' + zähle(st, 3) + ' Folgen in 3 Zügen)');
  st = Stellung.ausFEN('6/4P1/6/6/6/K4k w - - 0 1', 'mini'); ok(st.züge().filter(z => S.zUmw(z)).map(z => S.zUmw(z)).sort().join() === '2,4,5', 'Mini 6×6: Umwandlung in Dame, Turm oder Springer');
}

console.log('Computer-Gegner');
function partie(vname, stufeW, stufeS, seed, max = 300) {
  const st = new Stellung(vname, seed), r = [new Rechner(15), new Rechner(15)], rng = [mulberry32(seed * 7 + 1), mulberry32(seed * 7 + 2)], züge = []; let e = null;
  while (!(e = st.ergebnis()) && züge.length < max) { const z = r[st.am].wähle(st, st.am ? stufeS : stufeW, rng[st.am]); if (!st.züge().includes(z)) return { ungültig: true, züge }; züge.push(z); st.ziehe(z); }
  return { sieger: e ? e.sieger : -1, grund: e ? e.grund : 'abbruch', züge, fen: st.fen() };
}
function vergleich(vname, a, b, n) { let pa = 0, bad = 0, lang = 0; for (let i = 0; i < n; i++) { const w = i % 2 === 0, p = partie(vname, w ? a : b, w ? b : a, 100 + i); if (p.ungültig) bad++; lang += p.züge.length; if (p.sieger < 0) pa += 0.5; else if ((p.sieger === 0) === w) pa++; } return { quote: pa / n, bad, lang: lang / n }; }
{ const p1 = partie('normal', 4, 4, 5), p2 = partie('normal', 4, 4, 5), p3 = partie('normal', 4, 4, 6);
  ok(p1.züge.join() === p2.züge.join(), 'gleicher Seed ⇒ gleiche Partie'); ok(p1.züge.join() !== p3.züge.join(), 'anderer Seed ⇒ andere Partie');
  const r = new Rechner(16);
  let st = Stellung.ausFEN('6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1'); let x = r.suche(st, { tiefe: 3, knoten: 50000 }); ok(st.notation(x.zug) === 'Ta8#', 'findet Matt in 1: ' + st.notation(x.zug));
  st = Stellung.ausFEN('r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4'); x = r.suche(st, { tiefe: 3, knoten: 50000 }); ok(st.notation(x.zug) === 'Dxf7#', 'findet das Schäfermatt: ' + st.notation(x.zug));
  st = Stellung.ausFEN('2r3k1/5ppp/8/8/8/8/5PPP/1R4K1 b - - 0 1'); x = r.suche(st, { tiefe: 5, knoten: 100000 }); ok(x.wert < MATT - 500, 'kein falsches Matt gemeldet');
  st = Stellung.ausFEN('kbK5/pp6/1P6/8/8/8/8/R7 w - - 0 1'); x = r.suche(st, { tiefe: 5, knoten: 200000, ohneNull: true }); ok(x.wert > MATT - 500 && mattIn(x.wert) === 2 && st.notation(x.zug) === 'Ta6', 'findet Matt in 2 mit stillem Zug: ' + st.notation(x.zug));
  st = Stellung.ausFEN('4k3/8/8/3q4/8/2N5/8/4K3 w - - 0 1'); x = r.suche(st, { tiefe: 3, knoten: 20000 }); ok(st.notation(x.zug) === 'Sxd5', 'schlägt die ungedeckte Dame');
  st = Stellung.ausFEN('4k3/8/8/8/3K4/8/8/8 w - - 0 1', 'huegel'); st = Stellung.ausFEN('4k3/8/8/8/8/2K5/8/8 w - - 0 1', 'huegel'); x = r.suche(st, { tiefe: 3, knoten: 20000 }); ok(x.wert > MATT - 500, 'Königshügel: sieht den Gewinnzug in die Mitte (' + st.notation(x.zug) + ')');
}
const schnell = !!process.env.SCHNELL, N = schnell ? 6 : 20; let t0 = process.hrtime.bigint();
for (const [x, y, min] of [[3, 1, 0.7], [5, 3, 0.65], [7, 5, 0.6], [8, 6, 0.55]]) { const v = vergleich('normal', x, y, N); console.log(`  Stufe ${x} gegen Stufe ${y}: ${Math.round(v.quote * 100)} % der Punkte, ${Math.round(v.lang / 2)} Züge je Partie`); ok(v.bad === 0 && v.quote >= min, `Stufe ${x} ist stärker als Stufe ${y}`); }
for (const vn of Object.keys(VARIANTEN)) { const v = vergleich(vn, 5, 2, schnell ? 4 : 10); ok(v.bad === 0 && v.quote >= 0.6, `${VARIANTEN[vn].name}: Partien laufen sauber zu Ende, Stufe 5 holt ${Math.round(v.quote * 100)} % gegen Stufe 2 (${Math.round(v.lang / 2)} Züge)`); }
console.log('  Dauer der Vergleiche: ' + Number((process.hrtime.bigint() - t0) / 1000000000n) + ' s');
{ const st = new Stellung('normal'); spiele(st, 'e4 e5 Sf3 Sc6 Lc4 Sf6 Sg5 d5 exd5 Sxd5 Sxf7 Kxf7'); const r = new Rechner(18), t = process.hrtime.bigint(); const x = r.suche(st, { tiefe: 9, knoten: 600000 });
  console.log(`  Stufe 10 im Mittelspiel: Tiefe ${x.tiefe}, ${x.knoten} Stellungen, ${Number((process.hrtime.bigint() - t) / 1000000n)} ms auf diesem Rechner`); }

console.log('Erklär-Modus');
{ let st = new Stellung('normal'); const z = spiele(st, 'e4 e5 Sf3 Sc6 Lc4 Sf6 d3 Le7 Lg5 0-0 Sc3 d6 Dd2 Sa5 Lxf6 Lxf6 Sd5 Sxc4 dxc4 Le6 0-0-0 Dd7 h4 Dc6 Sxf6 gxf6 Dh6 Dxc4 Dxf6 Dxa2');
  // eingebauter Fehler: Schwarz stellt im 7. Zug nichts ein, aber Weiß lässt im nächsten Test die Dame stehen
  st = new Stellung('normal'); const p = spiele(st, 'e4 e5 Dh5 Sc6 Lc4 Sf6 Dxf7'); let l = analysiere({ vname: 'normal', seed: 1, züge: p, farbe: 1, knoten: 20000 });
  const schlimm = l.slice().sort((a, b) => b.verlust - a.verlust)[0]; ok(schlimm.text === 'Sf6' && schlimm.note === 3, 'findet den Fehler, der das Schäfermatt zulässt: ' + schlimm.text + ' – ' + schlimm.satz + ' ' + schlimm.besser);
  st = new Stellung('normal'); const q = spiele(st, 'e4 d5 exd5 Dxd5 Sc3 Dd4 Sf3 Dg4 h3 Dg6 d4 Dxc2 Dxc2'); l = analysiere({ vname: 'normal', seed: 1, züge: q, farbe: 1, knoten: 20000 });
  const s2 = l.slice().sort((a, b) => b.verlust - a.verlust)[0]; ok(s2.text === 'Dxc2' && /Dame/.test(s2.satz), 'findet den Damenverlust: ' + s2.text + ' – ' + s2.satz + ' ' + s2.besser);
  l = analysiere({ vname: 'normal', seed: 1, züge: q, farbe: 0, knoten: 20000 }); ok(l.every(e => e.note < 3), 'Weiß hat in derselben Partie keinen groben Fehler');
  st = Stellung.ausFEN('6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1'); const m = [st.züge().find(z => st.notation(z) === 'Kf1')]; l = analysiere({ vname: 'normal', fen: st.fen(), züge: m, farbe: 0, knoten: 20000 }); ok(/sofort Matt/.test(l[0].besser), 'verpasstes Matt in 1: ' + l[0].satz + ' ' + l[0].besser);
}

console.log('Matt-Aufgaben');
{ const r = new Rechner(16); let st = Stellung.ausFEN('kbK5/pp6/1P6/8/8/8/8/R7 w - - 0 1');
  const gut = st.züge().filter(z => prüfeMatt(st, z, 2, r).ok).map(z => st.notation(z)); ok(gut.join() === 'Ta6', 'Matt in 2: genau ein Lösungszug (' + gut.join() + ')');
  const a = prüfeMatt(st, st.züge().find(z => st.notation(z) === 'Ta6'), 2, r); ok(a.antwort !== 0, 'liefert die Antwort des Verteidigers'); }

console.log('Tages-Aufgaben');
{ const AUFGABEN = new Function(fs.readFileSync(path.join(__dirname, '..', 'aufgaben.js'), 'utf8') + '; return AUFGABEN;')(), r = new Rechner(17);
  let gut = 0; for (const a of AUFGABEN) { const st = Stellung.ausFEN(a.f); let ok1 = a.l.length === 2 * a.n - 1; for (const z of a.l) { if (!st.züge().includes(z)) { ok1 = false; break; } st.ziehe(z); } const e = st.ergebnis(); if (ok1 && e && e.grund === 'matt') gut++; }
  ok(AUFGABEN.length >= 100 && gut === AUFGABEN.length, `${AUFGABEN.length} Aufgaben, jede Lösung ist gültig und endet im Matt (${gut})`);
  const probe = AUFGABEN.filter((_, i) => i % Math.ceil(AUFGABEN.length / (process.env.SCHNELL ? 4 : 12)) === 0); let eindeutig = 0;
  for (const a of probe) { const st = Stellung.ausFEN(a.f); if (st.züge().filter(z => prüfeMatt(st, z, a.n, r).ok).length === 1) eindeutig++; }
  ok(eindeutig === probe.length, `Stichprobe: ${eindeutig} von ${probe.length} Aufgaben haben genau einen Lösungszug`); }

console.log('Taktik und Endspiele');
{ const T = new Function('window', fs.readFileSync(path.join(__dirname, '..', 'taktik.js'), 'utf8') + '; return window.TAKTIK;')({}), r = new Rechner(17); let gut = 0;
  for (const a of T) { const st = Stellung.ausFEN(a.f); let ok1 = !st.ergebnis(); for (const z of a.l) { if (!st.züge().includes(z)) { ok1 = false; break; } st.ziehe(z); }
    if (ok1 && S.folgeAuswerten(Stellung.ausFEN(a.f), a.l, r).mat >= 200 && a.g.length && ['gabel', 'abzug', 'ungedeckt', 'schach', 'material'].includes(a.m)) gut++; }
  ok(T.length >= 100 && gut === T.length, `${T.length} Taktik-Aufgaben: Lösung gültig und gewinnt Material (${gut})`);
  const probe = T.filter((_, i) => i % Math.ceil(T.length / (process.env.SCHNELL ? 3 : 8)) === 0); let eindeutig = 0;
  for (const a of probe) { const st = Stellung.ausFEN(a.f), best = r.suche(st, { tiefe: 6, knoten: 50000 }); let zweit = -1e9;
    for (const z of st.züge()) if (z !== a.l[0]) { st.ziehe(z); const w = -r.suche(st, { tiefe: 5, knoten: 15000 }).wert; st.zurück(); zweit = Math.max(zweit, w); }
    if (best.zug === a.l[0] && zweit <= best.wert - 150) eindeutig++; }
  ok(eindeutig === probe.length, `Stichprobe: ${eindeutig} von ${probe.length} Taktik-Aufgaben haben genau einen guten Zug`);
  const ES = [...html.matchAll(/\{ fen: '([^']+)', ziel: '(matt|dame)'/g)].map(m => [m[1], m[2]]);
  ok(ES.length >= 5 && ES.every(([f, z]) => { const st = Stellung.ausFEN(f); return !st.ergebnis() && st.züge().length > 0 && st.am === 0 && Stellung.ausFEN(st.fen()).fen() === st.fen(); }), ES.length + ' Endspiele: gültige Stellungen, Weiß am Zug');
  ok(ES.filter(([, z]) => z === 'matt').every(([f]) => r.suche(Stellung.ausFEN(f), { tiefe: 7, knoten: 80000 }).wert > 500), 'Endspiele mit Matt-Ziel sind für Weiß klar gewonnen'); }

if (fehler) { console.error(`\n${fehler} Prüfung(en) fehlgeschlagen`); process.exit(1); } else console.log('\nAlles in Ordnung');
