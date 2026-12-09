// Baut die Kopfbilder (bilder/kopf-*.webp) aus der eigenen 3D-Ansicht der App: nichts Fremdes, keine Lizenzfragen.
// Ablauf: Playwright öffnet die App in 3D, stellt eine Stellung auf, setzt Kamera und Licht und speichert das Bild;
// danach macht werkzeug/bilder-3d-nach.py daraus die fertigen Bilder (Unschärfe, Auslaufen in den Grund, webp).
// Aufruf (App lokal unter http://localhost:8766/): node werkzeug/bilder-3d.mjs [adresse]
import fs from 'fs'; import os from 'os'; import path from 'path'; import { execFileSync } from 'child_process'; import { createRequire } from 'module'; import { fileURLToPath } from 'url';
const { chromium } = createRequire(import.meta.url)('playwright');
const ordner = path.dirname(fileURLToPath(import.meta.url)), adresse = process.argv[2] || 'http://localhost:8766/', roh = fs.mkdtempSync(path.join(os.tmpdir(), 'kopf-'));
const GRUND = 0x0F172A, LICHT = [-7, 3.5, 1];
// Felder: x = Linie − 3,5, z = 3,5 − Reihe (a1 unten links); kam/ziel in Brett-Einheiten
const SZENEN = [
  { name: 'kopf-start', fen: '8/8/4k3/2p5/3QK3/8/8/8 w - - 0 1', w: 1170, h: 660, kam: [2.6, 1.15, 3.2], ziel: [-0.1, 0.55, -0.6], fov: 28 },
  { name: 'kopf-akademie', fen: '8/8/8/8/3N4/8/8/8 w - - 0 1', w: 1170, h: 660, kam: [1.1, 1.0, 2.6], ziel: [-0.5, 0.45, 0.5], fov: 30 },
  { name: 'kopf-online', fen: '8/8/2k5/8/4K3/8/8/8 w - - 0 1', w: 1170, h: 660, kam: [-1.4, 1.1, 3.6], ziel: [-0.4, 0.5, -1.0], fov: 32 },
];
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 390, height: 780 }, serviceWorkers: 'block' })).newPage();
p.on('pageerror', e => console.log('Fehler in der App:', e.message));
await p.goto(adresse + 'index.html?neu&ohneSpeicher&ansicht=3d'); await p.waitForFunction('window.SC && SC.bereit', null, { timeout: 90000 });
for (const s of SZENEN) {
  await p.evaluate(s => SC.neuePartie({ modus: 'zwei', vname: 'normal', seed: 1, fen: s.fen }), s);
  await p.waitForFunction(() => SC.drei() && SC.drei().modell, null, { timeout: 90000 }); await p.waitForTimeout(1500);
  const url = await p.evaluate(([s, grund, licht]) => { const r = SC.drei(); r.größe = () => {}; r.px = 1;
    r.R.setPixelRatio(1); r.R.setSize(s.w, s.h, false); r.R.setClearColor(grund, 1); r.R.toneMappingExposure = .78;
    r.sonne.position.set(...licht); r.sonne.intensity = 3.6; r.marken.visible = false;
    const k = r.kamera; k.clearViewOffset(); k.fov = s.fov; k.aspect = s.w / s.h; k.updateProjectionMatrix(); k.position.set(...s.kam); k.lookAt(...s.ziel); k.updateMatrixWorld(true);
    r.zeichne(performance.now(), true); r.R.render(r.szene, r.kamera); return r.cv.toDataURL('image/png'); }, [s, GRUND, LICHT]);
  fs.writeFileSync(path.join(roh, s.name + '.png'), Buffer.from(url.split(',')[1], 'base64')); console.log('gerendert:', s.name);
}
await b.close();
execFileSync('python3', [path.join(ordner, 'bilder-3d-nach.py'), roh, path.join(ordner, '..', 'bilder')], { stdio: 'inherit' });
