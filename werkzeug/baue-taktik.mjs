// Erzeugt die Taktik-Aufgaben: lässt den Computer gegen sich selbst spielen und sammelt Stellungen,
// in denen genau ein Zug deutlich Material gewinnt (kein Matt in wenigen Zügen). Ergebnis: ../taktik.js
// Aufruf: node werkzeug/baue-taktik.mjs [Anzahl] [erster Seed]
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const ordner = path.dirname(fileURLToPath(import.meta.url)), html = fs.readFileSync(path.join(ordner, '..', 'index.html'), 'utf8');
const code = html.slice(html.indexOf('/* SIM-START */'), html.indexOf('/* SIM-END */'));
const { Stellung, Rechner, mulberry32, MATT, material, folgeAuswerten, zVon, zNach, WERT } = new Function(code + '; return { Stellung, Rechner, mulberry32, MATT, material, folgeAuswerten, zVon, zNach, WERT };')();
const ziel = +process.argv[2] || 120, start = +process.argv[3] || 1, aus = process.argv[4] || path.join(ordner, '..', 'taktik.js');
const liste = [], gesehen = new Set(), r = new Rechner(18), zahl = {};

// Was greift die Figur auf feld (Farbe c) danach an? Liefert die Felder angegriffener gegnerischer Figuren.
function ziele(st, feld, c) { const am = st.am, ep = st.ep; st.am = c; st.ep = -1; const o = []; for (const z of st.pseudo(true)) if (zVon(z) === feld && st.b[zNach(z)]) o.push(zNach(z)); st.am = am; st.ep = ep; return o; }
// Motiv bestimmen: Gabel, Abzug, ungedeckte Figur, Schach mit Folgen, sonst Material
function motiv(st, z) {
  const c = st.am, ziel = st.b[zNach(z)], geschützt = ziel ? st.angegriffen(zNach(z), c ^ 1) : true, typ = st.b[zVon(z)] & 7;
  st.ziehe(z); let m = 'material';
  const t = ziele(st, zNach(z), c).filter(f => (st.b[f] & 7) === 6 || WERT[st.b[f] & 7] > WERT[typ] || !st.angegriffen(f, c ^ 1));
  const schach = st.imSchach(), selbst = schach && ziele(st, zNach(z), c).some(f => (st.b[f] & 7) === 6);
  if (t.length >= 2 && typ !== 6) m = 'gabel'; else if (schach && !selbst) m = 'abzug'; else if (ziel && !geschützt) m = 'ungedeckt'; else if (schach) m = 'schach';
  st.zurück(); return m;
}

for (let seed = start; liste.length < ziel && seed < start + 20000; seed++) {
  const rng = mulberry32(seed * 53 + 11), st = new Stellung('normal', seed), spieler = [new Rechner(14), new Rechner(14)], stufen = [2 + ((rng() * 4) | 0), 2 + ((rng() * 4) | 0)];
  let letzter = 0;
  for (let ply = 0; ply < 140 && !st.ergebnis(); ply++) {
    if (ply >= 12 && Math.abs(material(st, st.am)) <= 150) {
      const x = r.suche(st, { tiefe: 6, knoten: 50000 });
      if (x.zug && x.wert < MATT - 500 && x.wert >= 180) {
        const f = folgeAuswerten(st, x.pv, r);
        const einfach = letzter && st.b[zNach(letzter)] && zNach(x.zug) === zNach(letzter) && st.istSchlag(x.zug); // nur Zurückschlagen
        if (f.mat >= 200 && f.fremde.length && !einfach && !gesehen.has(st.fen().split(' ')[0])) {
          // eindeutig: jeder andere Zug ist mindestens 200 schlechter
          let zweit = -Infinity; for (const z of st.züge()) { if (z === x.zug) continue; st.ziehe(z); const e = st.ergebnis(); const w = e ? (e.sieger < 0 ? 0 : MATT) : -r.suche(st, { tiefe: 5, knoten: 15000 }).wert; st.zurück(); if (w > zweit) zweit = w; if (zweit > x.wert - 200) break; }
          const nach = (() => { st.ziehe(x.zug); const g = r.suche(st, { tiefe: 6, knoten: 50000 }); st.zurück(); return -g.wert; })();
          const m = motiv(st, x.zug), anteil = (zahl[m] || 0) / Math.max(1, liste.length);
          if (zweit <= x.wert - 200 && nach >= 180 && !(m === 'ungedeckt' && anteil > .3) && !(m === 'material' && anteil > .35)) {
            gesehen.add(st.fen().split(' ')[0]); const l = x.pv.slice(0, 5);
            const g = f.fremde.slice(); for (const t of f.eigene) { const i = g.indexOf(t); if (i >= 0) g.splice(i, 1); } // Gewinn unterm Strich
            if (!g.length) continue; liste.push({ f: st.fen(), l, m, g }); zahl[m] = (zahl[m] || 0) + 1;
            console.log(liste.length, m, st.fen(), st.notation(x.zug), x.wert, zweit);
          }
        }
      }
    }
    const z = spieler[st.am].wähle(st, stufen[st.am], rng); if (!z) break; st.ziehe(z); letzter = z;
  }
}
const sort = ['gabel', 'abzug', 'ungedeckt', 'schach', 'material'];
liste.sort((a, b) => sort.indexOf(a.m) - sort.indexOf(b.m));
fs.writeFileSync(aus, '// Taktik-Aufgaben, erzeugt mit werkzeug/baue-taktik.mjs: f = Stellung, l = Lösung (erster Zug eindeutig, danach die beste Fortsetzung), m = Motiv, g = gewonnenes Material (1 Bauer … 5 Dame)\n' +
  'window.TAKTIK = [\n' + liste.map(a => '  ' + JSON.stringify(a)).join(',\n') + '\n];\n');
console.log('fertig:', liste.length, JSON.stringify(zahl));
