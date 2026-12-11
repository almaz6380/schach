// Baut den Ordner `paket/` mit genau den Dateien, die die App braucht – für wellapps.app (Hochladen als Spiel)
// und als Inhalt der Store-App (Capacitor, webDir). Aufruf: node werkzeug/paket.mjs
// Ohne Tests, Server, Werkzeuge und Entwickler-Doku; LIZENZEN.md und die Lizenztexte kommen mit.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const wurzel = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const ziel = path.join(wurzel, 'paket');
const weg = /^(tests|server|werkzeug|android|ios|store|scripts|assets|node_modules|paket)\//;
const ohne = new Set(['.gitignore', 'CLAUDE.md', 'README.md', 'UEBERGABE.md', 'DATENSCHUTZ.md', 'package.json', 'package-lock.json', 'capacitor.config.json']);
const dateien = execFileSync('git', ['ls-files'], { cwd: wurzel, encoding: 'utf8' }).split('\n').filter(f => f && !weg.test(f) && !ohne.has(f) && !f.startsWith('.'));
fs.rmSync(ziel, { recursive: true, force: true });
let groesse = 0;
for (const f of dateien) {
  const von = path.join(wurzel, f), nach = path.join(ziel, f);
  fs.mkdirSync(path.dirname(nach), { recursive: true }); fs.copyFileSync(von, nach); groesse += fs.statSync(von).size;
}
console.log(`paket/: ${dateien.length} Dateien, ${(groesse / 1048576).toFixed(1)} MB`);
