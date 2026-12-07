// Erzeugt die Tages-Aufgaben: lässt den Computer gegen sich selbst spielen und sammelt Stellungen,
// in denen genau ein Zug in 2 oder 3 Zügen matt setzt. Ergebnis: ../aufgaben.js
// Aufruf: node werkzeug/baue-aufgaben.mjs [Anzahl] [erster Seed]
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const ordner = path.dirname(fileURLToPath(import.meta.url)), html = fs.readFileSync(path.join(ordner, '..', 'index.html'), 'utf8');
const code = html.slice(html.indexOf('/* SIM-START */'), html.indexOf('/* SIM-END */'));
const { Stellung, Rechner, mulberry32, prüfeMatt, MATT, mattIn, material } = new Function(code + '; return { Stellung, Rechner, mulberry32, prüfeMatt, MATT, mattIn, material };')();
const ziel = +process.argv[2] || 150, start = +process.argv[3] || 1, aus = process.argv[4] || path.join(ordner, '..', 'aufgaben.js');
const liste = [], gesehen = new Set(), r = new Rechner(18), zahl = { 2: 0, 3: 0 };
for (let seed = start; liste.length < ziel && seed < start + 20000; seed++) {
  const rng = mulberry32(seed * 31 + 7), st = new Stellung('normal', seed), spieler = [new Rechner(14), new Rechner(14)], stufen = [3 + ((rng() * 4) | 0), 3 + ((rng() * 4) | 0)];
  for (let ply = 0; ply < 160 && !st.ergebnis(); ply++) {
    if (ply >= 16) {
      let x = r.suche(st, { tiefe: 3, knoten: 20000, ohneNull: true });
      if (!(x.wert > MATT - 500)) x = r.suche(st, { tiefe: 5, knoten: 80000, ohneNull: true });
      const n = x.wert > MATT - 500 ? mattIn(x.wert) : 0, wunsch = zahl[2] > zahl[3] * 1.5 ? 3 : 0;
      if ((n === 2 || n === 3) && (!wunsch || n === wunsch) && Math.abs(material(st, st.am)) <= 1000 && !gesehen.has(st.fen().split(' ')[0])) {
        const zs = st.züge(), lös = zs.filter(z => prüfeMatt(st, z, n, r).ok), schneller = zs.filter(z => prüfeMatt(st, z, n - 1, r).ok);
        if (lös.length === 1 && !schneller.length) {
          // Lösungsfolge: eigener Zug, beste Verteidigung, …
          const kopie = Stellung.ausFEN(st.fen()), l = []; let rest = n, z = lös[0], gut = true;
          while (true) { const p = prüfeMatt(kopie, z, rest, r); if (!p.ok) { gut = false; break; } l.push(z); kopie.ziehe(z); rest--; if (kopie.ergebnis()) break; if (!p.antwort) { gut = false; break; } l.push(p.antwort); kopie.ziehe(p.antwort);
            const w = kopie.züge().find(k => prüfeMatt(kopie, k, rest, r).ok); if (!w) { gut = false; break; } z = w; }
          if (gut && kopie.ergebnis() && kopie.ergebnis().grund === 'matt') { gesehen.add(st.fen().split(' ')[0]); liste.push({ f: st.fen(), n, l }); zahl[n]++; console.log(liste.length, 'Matt in', n, st.fen()); break; }
        }
      }
    }
    const z = spieler[st.am].wähle(st, stufen[st.am], rng); if (!z) break; st.ziehe(z);
  }
}
fs.writeFileSync(aus, '// Tages-Aufgaben, erzeugt von werkzeug/baue-aufgaben.mjs – nicht von Hand ändern.\n// f: Stellung, n: Matt in n Zügen, l: Lösungsfolge als Zugzahlen\nvar AUFGABEN = [\n' + liste.map(a => JSON.stringify(a)).join(',\n') + '\n];\n');
console.log('fertig:', liste.length, 'Aufgaben, davon Matt in 2:', zahl[2], 'Matt in 3:', zahl[3]);
