// Prüft die Sprachdateien: Jede Sprache hat jeden Text der App, alle Platzhalter {0} {1} … und alle Lektionen.
// Aufruf: node tests/sprachen.test.js   (mit --liste werden nur die Schlüssel ausgegeben)
const fs = require('fs'), path = require('path');
const wurzel = path.join(__dirname, '..'), h = fs.readFileSync(path.join(wurzel, 'index.html'), 'utf8');

function schlüssel() {
  const k = new Set(), add = s => { if (s && s.trim() && !s.includes('\n')) k.add(s); };
  for (const m of h.matchAll(/\btx\('((?:[^'\\\n]|\\.)*)'/g)) add(m[1].replace(/\\'/g, "'"));
  // tx(Bedingung ? 'A' : x ? 'B' : 'C', …): das erste Argument ausschneiden und alle Texte darin nehmen
  for (const m of h.matchAll(/\btx\(/g)) {
    let i = m.index + 3, tiefe = 0, arg = '';
    for (; i < h.length; i++) { const c = h[i];
      if (c === "'" || c === '`') { let j = i + 1; while (j < h.length && h[j] !== c) j += h[j] === '\\' ? 2 : 1; arg += h.slice(i, j + 1); i = j; continue; }
      if ('([{'.includes(c)) tiefe++; else if (')]}'.includes(c)) { if (!tiefe) break; tiefe--; } else if (c === ',' && !tiefe) break;
      arg += c; }
    arg = arg.replace(/[=!]==\s*'(?:[^'\\]|\\.)*'/g, ''); // Vergleiche wie P.modus === 'computer' sind keine Texte
    if (arg.includes('?')) for (const x of arg.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)) add(x[1]);
  }
  for (const m of h.matchAll(/\btx\(\[([^\]]*)\]/g)) for (const x of m[1].matchAll(/'((?:[^'\\]|\\.)*)'/g)) add(x[1]);
  for (const m of h.matchAll(/\btx\(\{([^}]*)\}/g)) for (const x of m[1].matchAll(/'((?:[^'\\]|\\.)*)'/g)) add(x[1]);
  for (const m of h.matchAll(/<[^>]*\bdata-t\b[^>]*>([^<]*)</g)) add(m[1].trim());
  const ev = re => { const m = re.exec(h); if (!m) throw new Error('nicht gefunden: ' + re); return eval('(' + m[1] + ')'); };
  Object.values(ev(/const GRUND = (\{[^\n]*\});/)).forEach(add);
  ev(/const NOTE = (\[[^\]]*\])/).forEach(add);
  ev(/const STUFENNAME = (\[[^\]]*\])/).forEach(add);
  Object.values(ev(/const STILE = (\{[^}]*\})/)).forEach(add);
  ev(/const EINE = (\[[^\]]*\])/).forEach(add); ev(/MEHRERE = (\[[^\]]*\])/).forEach(add);
  for (const m of h.matchAll(/^  \w+: \{ name: '([^']*)', kurz: '([^']*)'/gm)) { add(m[1]); add(m[2]); }
  for (const m of h.matchAll(/^  \['\w+', '[^']*', '([^']*)', '([^']*)'\],$/gm)) { add(m[1]); add(m[2]); }
  return [...k].sort();
}
const K = schlüssel();
if (process.argv.includes('--liste')) { console.log(JSON.stringify(K, null, 1)); process.exit(0); }

global.window = {}; require(path.join(wurzel, 'lektionen.js')); const LEKT = window.LEKTIONEN;
const SPRACHEN = ['en', 'es', 'fr', 'it', 'pt', 'tr', 'pl', 'ru', 'uk', 'zh', 'ja', 'ar', 'hi'];
let fehler = 0; const schlecht = t => { fehler++; console.log('  ✗ ' + t); };
const platz = s => (s.match(/\{\d\}/g) || []).sort().join('');
console.log(`${K.length} Texte, ${LEKT.length} Lektionen`);
for (const sp of SPRACHEN) {
  const datei = path.join(wurzel, 'sprachen', sp + '.js');
  if (!fs.existsSync(datei)) { schlecht(sp + ': Datei fehlt'); continue; }
  global.SPRACHEN = window.SPRACHEN = {}; delete require.cache[datei]; require(datei); const T = window.SPRACHEN[sp];
  if (!T) { schlecht(sp + ': SPRACHEN.' + sp + ' fehlt'); continue; }
  const vorher = fehler;
  for (const k of K) { if (typeof T[k] !== 'string' || !T[k].trim()) schlecht(`${sp}: fehlt „${k}“`); else if (platz(T[k]) !== platz(k)) schlecht(`${sp}: Platzhalter stimmen nicht bei „${k}“`); }
  for (const k in T) if (k !== 'lektionen' && !K.includes(k)) schlecht(`${sp}: überflüssig „${k}“`);
  const L = T.lektionen || [];
  if (L.length !== LEKT.length) schlecht(`${sp}: ${L.length} statt ${LEKT.length} Lektionen`);
  L.forEach((l, i) => { for (const f of ['titel', 'text', 'tipp', 'fertig']) if (!l || typeof l[f] !== 'string' || !l[f].trim()) schlecht(`${sp}: Lektion ${i + 1} ohne ${f}`); });
  if (fehler === vorher) console.log(`  ✓ ${sp}: vollständig`);
}
console.log(fehler ? `\n${fehler} Fehler` : '\nAlles in Ordnung'); process.exit(fehler ? 1 : 0);
