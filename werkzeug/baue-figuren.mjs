// Holt die sechs Figurenformen aus dem freien Schachset „Chess Set“ von Riley Queen (Poly Haven, CC0)
// und speichert nur die Formen (Punkte, Richtungen, Dreiecke) als kleine Datei für die App.
// Vorher die glTF-Datei samt .bin herunterladen, z. B. von https://polyhaven.com/a/chess_set (1k reicht).
// Aufruf: node werkzeug/baue-figuren.mjs /pfad/zu/chess_set_1k.gltf
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const ordner = path.dirname(fileURLToPath(import.meta.url)), datei = process.argv[2];
const g = JSON.parse(fs.readFileSync(datei, 'utf8')), bin = fs.readFileSync(path.join(path.dirname(datei), g.buffers[0].uri));
const FELD = 0.058; // Kantenlänge eines Feldes im Original (Meter)
const MASS = 0.8;   // Figuren etwas kleiner als im Original, damit sie im Handy-Bild nicht zu hoch werden
const TYPEN = { b: 'piece_pawn_white_01', s: 'piece_knight_white_01', l: 'piece_bishop_white_01', t: 'piece_rook_white_01', d: 'piece_queen_white', k: 'piece_king_white' };
const lies = (nr) => { const a = g.accessors[nr], bv = g.bufferViews[a.bufferView], n = { SCALAR: 1, VEC3: 3, VEC2: 2, VEC4: 4 }[a.type];
  const T = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array, 5121: Uint8Array }[a.componentType], stride = bv.byteStride || n * T.BYTES_PER_ELEMENT, off = (bv.byteOffset || 0) + (a.byteOffset || 0), out = new Float64Array(a.count * n);
  const dv = new DataView(bin.buffer, bin.byteOffset);
  for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) { const o = off + i * stride + k * T.BYTES_PER_ELEMENT;
    out[i * n + k] = T === Float32Array ? dv.getFloat32(o, true) : T === Uint16Array ? dv.getUint16(o, true) : T === Uint32Array ? dv.getUint32(o, true) : dv.getUint8(o); }
  return out; };
const kopf = {}, teile = []; let pos = 0;
for (const [typ, name] of Object.entries(TYPEN)) {
  const knoten = g.nodes.find(n => n.name === name), mesh = g.meshes[knoten.mesh];
  let P = [], N = [], I = [];
  for (const prim of mesh.primitives) { const p = lies(prim.attributes.POSITION), nn = lies(prim.attributes.NORMAL), idx = prim.indices !== undefined ? lies(prim.indices) : p.map((_, i) => i).filter(i => i < p.length / 3);
    const basis = P.length / 3; P.push(...p); N.push(...nn); for (const i of idx) I.push(i + basis); }
  // Fuß auf 0, Mitte auf 0, in Feldgrößen umrechnen
  let minY = 1e9, sx = 0, sz = 0, n = P.length / 3; for (let i = 0; i < n; i++) { minY = Math.min(minY, P[i * 3 + 1]); sx += P[i * 3]; sz += P[i * 3 + 2]; }
  // Mitte aus dem Fuß bestimmen (der unterste Ring ist rund, der Kopf des Springers nicht)
  let bx = [1e9, -1e9], bz = [1e9, -1e9]; for (let i = 0; i < n; i++) if (P[i * 3 + 1] < minY + 0.004) { bx = [Math.min(bx[0], P[i * 3]), Math.max(bx[1], P[i * 3])]; bz = [Math.min(bz[0], P[i * 3 + 2]), Math.max(bz[1], P[i * 3 + 2])]; }
  const cx = (bx[0] + bx[1]) / 2, cz = (bz[0] + bz[1]) / 2, f = MASS / FELD;
  for (let i = 0; i < n; i++) { P[i * 3] = (P[i * 3] - cx) * f; P[i * 3 + 1] = (P[i * 3 + 1] - minY) * f; P[i * 3 + 2] = (P[i * 3 + 2] - cz) * f; }
  let h = 0, r = 0; for (let i = 0; i < n; i++) { h = Math.max(h, P[i * 3 + 1]); r = Math.max(r, Math.hypot(P[i * 3], P[i * 3 + 2])); }
  kopf[typ] = { punkte: n, dreiecke: I.length / 3, höhe: +h.toFixed(3) };
  teile.push(Float32Array.from(P), Float32Array.from(N), Uint16Array.from(I));
  console.log(typ, name, n, 'Punkte', I.length / 3, 'Dreiecke, Höhe', h.toFixed(2), 'Felder, Radius', r.toFixed(2));
}
// Datei: für jede Figur Punkte, Richtungen (je 3 × float32), dann Dreiecke (uint16, auf 4 Byte aufgefüllt)
const stücke = []; for (const t of teile) { const b = Buffer.from(t.buffer); stücke.push(b); if (b.length % 4) stücke.push(Buffer.alloc(4 - b.length % 4)); }
fs.writeFileSync(path.join(ordner, '..', 'modelle', 'figuren.bin'), Buffer.concat(stücke));
fs.writeFileSync(path.join(ordner, '..', 'modelle', 'figuren.json'), JSON.stringify({ quelle: 'Chess Set von Riley Queen, Poly Haven, CC0', reihenfolge: Object.keys(TYPEN), figuren: kopf }, null, 1));
console.log('fertig:', Buffer.concat(stücke).length, 'Byte');
