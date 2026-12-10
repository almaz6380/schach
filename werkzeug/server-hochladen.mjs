// Baut und lädt den Online-Server hoch (Cloudflare, Gratis-Tarif).
// 1. schneidet die Schachregeln (SIM-Block) aus index.html und schreibt server/regeln.js
// 2. lädt server/ mit wrangler hoch (legt die Datenbank beim ersten Mal an)
// Aufruf:  node werkzeug/server-hochladen.mjs          → nur regeln.js erzeugen
//          node werkzeug/server-hochladen.mjs hoch     → erzeugen und hochladen
// Zum Hochladen braucht es einen Cloudflare-Zugang (CLOUDFLARE_API_TOKEN oder vorher „npx wrangler login“).
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { execSync } from 'child_process';
const ordner = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), html = fs.readFileSync(path.join(ordner, 'index.html'), 'utf8');
export function regelnCode(h) { const code = h.slice(h.indexOf('/* SIM-START */'), h.indexOf('/* SIM-END */') + 13);
  return '// ERZEUGT von werkzeug/server-hochladen.mjs aus dem SIM-Block von index.html – nicht von Hand ändern.\n' +
    'const R = (function () {\n' + code + '\nreturn { Stellung, baueStellung, VARIANTEN, zVon, zNach, zArt, zUmw, rätselFehler };\n})();\n' +
    'export const { Stellung, baueStellung, VARIANTEN, zVon, zNach, zArt, zUmw, rätselFehler } = R;\n'; }
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  fs.writeFileSync(path.join(ordner, 'server', 'regeln.js'), regelnCode(html)); console.log('server/regeln.js geschrieben');
  if (process.argv[2] === 'hoch') {
    const sv = path.join(ordner, 'server'), toml = fs.readFileSync(path.join(sv, 'wrangler.toml'), 'utf8');
    if (/database_id = "LEER"/.test(toml)) { // erstes Mal: Datenbank anlegen und ihre Nummer eintragen
      const aus = execSync('npx wrangler d1 create schach', { cwd: sv, encoding: 'utf8' }); const id = (aus.match(/[0-9a-f]{8}-[0-9a-f-]{27}/) || [])[0];
      if (!id) throw new Error('Datenbank-Nummer nicht gefunden:\n' + aus); fs.writeFileSync(path.join(sv, 'wrangler.toml'), toml.replace('database_id = "LEER"', `database_id = "${id}"`)); }
    execSync('npx wrangler deploy', { cwd: sv, stdio: 'inherit' });
  }
}
