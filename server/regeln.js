// ERZEUGT von werkzeug/server-hochladen.mjs aus dem SIM-Block von index.html – nicht von Hand ändern.
const R = (function () {
/* SIM-START */
// Alles zwischen den Markern ist reine Rechnung: kein Zufall außer mulberry32, keine Uhr, keine Seite.
// Dieser Block läuft unverändert auch im Hintergrund-Arbeiter und in den Tests.
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// Figuren: 1 Bauer, 2 Springer, 3 Läufer, 4 Turm, 5 Dame, 6 König; Schwarz zusätzlich +8
const WERT = [0, 100, 320, 330, 500, 900, 0];
const FEN_Z = '.PNBRQK', DE_Z = ['', '', 'S', 'L', 'T', 'D', 'K'];
const FIGURNAME = ['', 'Bauer', 'Springer', 'Läufer', 'Turm', 'Dame', 'König'];
const MATT = 30000;

const VARIANTEN = {
  normal: { name: 'Normal', kurz: 'klassisches Schach', w: 8, h: 8, reihe: 'RNBQKBNR' },
  s960: { name: 'Schach 960', kurz: 'Grundreihe gewürfelt', w: 8, h: 8, reihe: null },
  huegel: { name: 'Königshügel', kurz: 'König in die Mitte gewinnt', w: 8, h: 8, reihe: 'RNBQKBNR', hügel: true },
  drei: { name: 'Drei-Schach', kurz: 'dreimal Schach gewinnt', w: 8, h: 8, reihe: 'RNBQKBNR', dreiSchach: true },
  mini: { name: 'Mini 6×6', kurz: 'kleines Brett, schnell', w: 6, h: 6, reihe: 'RNQKNR', einzelschritt: true, ohneRochade: true, umw: [5, 4, 2] },
  atom: { name: 'Atomschach', kurz: 'Schlagen lässt es krachen', w: 8, h: 8, reihe: 'RNBQKBNR', atom: true, ohneMaterial: true },
  raeuber: { name: 'Räuberschach', kurz: 'Schlagzwang – wer alles verliert, gewinnt', w: 8, h: 8, reihe: 'RNBQKBNR', räuber: true, ohneRochade: true, ohneMaterial: true, umw: [5, 4, 3, 2, 6] },
  horde: { name: 'Horde', kurz: '36 Bauern gegen ein Heer', w: 8, h: 8, reihe: 'RNBQKBNR', horde: true, ohneMaterial: true,
    start: 'rnbqkbnr/pppppppp/8/1PP2PP1/PPPPPPPP/PPPPPPPP/PPPPPPPP/PPPPPPPP w kq - 0 1' },
};

// Grundreihe für Schach 960: Läufer auf verschiedenen Farben, König zwischen den Türmen
function reihe960(seed) {
  const r = mulberry32(seed), a = new Array(8).fill('');
  const frei = () => { const f = []; for (let i = 0; i < 8; i++) if (!a[i]) f.push(i); return f; };
  a[2 * ((r() * 4) | 0)] = 'B'; a[2 * ((r() * 4) | 0) + 1] = 'B';
  let f = frei(); a[f[(r() * 6) | 0]] = 'Q'; f = frei(); a[f[(r() * 5) | 0]] = 'N'; f = frei(); a[f[(r() * 4) | 0]] = 'N';
  f = frei(); a[f[0]] = 'R'; a[f[1]] = 'K'; a[f[2]] = 'R'; return a.join('');
}

// Tabellen je Brettgröße: Sprungziele, Strahlen, Feldwerte, Zufallszahlen für den Stellungsschlüssel
const GEO = {};
function geo(w, h) {
  const key = w + 'x' + h; if (GEO[key]) return GEO[key];
  const n = w * h, spr = [], kön = [], strahl = [], spiegel = new Int8Array(n);
  const SD = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
  const RD = [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [1, -1], [-1, -1], [-1, 1]]; // 0–3 gerade, 4–7 schräg
  const drin = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  for (let s = 0; s < n; s++) {
    const f = s % w, r = (s / w) | 0; spiegel[s] = (h - 1 - r) * w + f;
    spr.push(SD.filter(([a, b]) => drin(f + a, r + b)).map(([a, b]) => (r + b) * w + f + a));
    kön.push(RD.filter(([a, b]) => drin(f + a, r + b)).map(([a, b]) => (r + b) * w + f + a));
    strahl.push(RD.map(([a, b]) => { const o = []; let x = f + a, y = r + b; while (drin(x, y)) { o.push(y * w + x); x += a; y += b; } return o; }));
  }
  const rng = mulberry32(0x5C4AC4 + n), z = () => (rng() * 4294967296) | 0, feld = k => { const a = new Int32Array(k); for (let i = 0; i < k; i++) a[i] = z(); return a; };
  const g = { w, h, n, spr, kön, strahl, spiegel, zLo: feld(16 * n), zHi: feld(16 * n), eLo: feld(n), eHi: feld(n), rLo: feld(4), rHi: feld(4), sLo: z(), sHi: z(), cLo: feld(8), cHi: feld(8) };
  // Feldwerte aus Sicht von Weiß (Reihe 0 ist die eigene Grundreihe)
  const pst = [], pstE = new Int16Array(n), pstBE = new Int16Array(n), hügel = new Uint8Array(n), hDist = new Int8Array(n);
  for (let t = 0; t <= 6; t++) pst.push(new Int16Array(n));
  for (let s = 0; s < n; s++) {
    const f = s % w, r = (s / w) | 0, mf = Math.abs(f - (w - 1) / 2), mr = Math.abs(r - (h - 1) / 2), md = Math.max(mf, mr), rel = r / (h - 1);
    pst[1][s] = Math.round(rel * 28 + (mf < 1 ? rel * 26 : mf < 2 ? rel * 10 : 0) - (r === 1 && mf < 1 ? 12 : 0));
    pstBE[s] = Math.round(rel * rel * 90);
    pst[2][s] = Math.round(22 - md * 14 - (r === 0 ? 10 : 0));
    pst[3][s] = Math.round(12 - md * 7 - (r === 0 ? 8 : 0));
    pst[4][s] = Math.round((r === h - 2 ? 14 : 0) + (mf < 1 ? 6 : 0));
    pst[5][s] = Math.round(4 - md * 3);
    pst[6][s] = Math.round((r === 0 ? 18 : -22 * r) + (mf > (w - 1) / 2 - 2 ? 14 : -6));
    pstE[s] = Math.round(26 - md * 16);
    hügel[s] = mf < 1 && mr < 1 ? 1 : 0; hDist[s] = Math.max(Math.ceil(mf - 0.5), Math.ceil(mr - 0.5));
  }
  g.pst = pst; g.pstE = pstE; g.pstBE = pstBE; g.hügel = hügel; g.hDist = hDist;
  return GEO[key] = g;
}

// Zug als Zahl: von | nach<<6 | Art<<12 | Umwandlung<<15
// Art: 0 normal, 1 Doppelschritt, 2 en passant, 3 kurze Rochade, 4 lange Rochade (bei Rochade ist „nach“ das Turmfeld)
const zVon = z => z & 63, zNach = z => (z >> 6) & 63, zArt = z => (z >> 12) & 7, zUmw = z => (z >> 15) & 7;

class Stellung {
  constructor(vname = 'normal', seed = 1, leer = false) {
    const v = VARIANTEN[vname]; this.vname = vname; this.v = v; this.w = v.w; this.h = v.h; this.geo = geo(v.w, v.h);
    this.b = new Int8Array(this.geo.n); this.am = 0; this.re = [-1, -1, -1, -1]; this.ep = -1; this.halb = 0; this.nr = 1;
    this.sch = [0, 0]; this.kp = [-1, -1]; this.lo = 0; this.hi = 0; this.verlauf = []; this.stapel = []; this.umw = v.umw || [5, 4, 3, 2];
    this.knall = [];
    if (leer) return;
    if (v.start) { const s = Stellung.ausFEN(v.start, vname); this.b = s.b; this.re = s.re; this.kp = s.kp; this.grundreihe = v.reihe; this._schlüssel(); this.verlauf = [this.key()]; return; }
    const reihe = v.reihe || reihe960(seed), w = this.w, h = this.h; this.grundreihe = reihe;
    for (let f = 0; f < w; f++) { const t = FEN_Z.indexOf(reihe[f]); this.b[f] = t; this.b[w + f] = 1; this.b[(h - 2) * w + f] = 9; this.b[(h - 1) * w + f] = 8 | t; }
    this._fertig(true);
  }
  // nach dem Aufstellen: Könige suchen, Rochaderechte setzen, Schlüssel berechnen
  _fertig(rechte) {
    const w = this.w, n = this.geo.n;
    for (let s = 0; s < n; s++) if ((this.b[s] & 7) === 6) this.kp[this.b[s] >> 3] = s;
    if (rechte && !this.v.ohneRochade) for (let c = 0; c < 2; c++) { const k = this.kp[c], rang = k - k % w;
      for (let s = k + 1; s < rang + w; s++) if (this.b[s] === (c << 3 | 4)) this.re[c * 2] = s;
      for (let s = k - 1; s >= rang; s--) if (this.b[s] === (c << 3 | 4)) this.re[c * 2 + 1] = s; }
    this._schlüssel(); this.verlauf = [this.key()];
  }
  _schlüssel() {
    const g = this.geo; let lo = 0, hi = 0;
    for (let s = 0; s < g.n; s++) { const p = this.b[s]; if (p) { lo ^= g.zLo[p * g.n + s]; hi ^= g.zHi[p * g.n + s]; } }
    if (this.am) { lo ^= g.sLo; hi ^= g.sHi; }
    if (this.ep >= 0) { lo ^= g.eLo[this.ep]; hi ^= g.eHi[this.ep]; }
    for (let i = 0; i < 4; i++) if (this.re[i] >= 0) { lo ^= g.rLo[i]; hi ^= g.rHi[i]; }
    for (let c = 0; c < 2; c++) { const k = c * 4 + Math.min(3, this.sch[c]); lo ^= g.cLo[k]; hi ^= g.cHi[k]; }
    this.lo = lo; this.hi = hi;
  }
  key() { return (this.lo >>> 0) + (this.hi & 0x1FFFFF) * 4294967296; }

  static ausFEN(fen, vname = 'normal') {
    const st = new Stellung(vname, 1, true), t = fen.trim().split(/\s+/), w = st.w, h = st.h, zeilen = t[0].split('/');
    for (let i = 0; i < h; i++) { let f = 0; for (const ch of zeilen[i]) { if (ch >= '0' && ch <= '9') f += +ch; else { const typ = FEN_Z.indexOf(ch.toUpperCase()); st.b[(h - 1 - i) * w + f] = ch === ch.toUpperCase() ? typ : 8 | typ; f++; } } }
    st.am = t[1] === 'b' ? 1 : 0;
    for (let s = 0; s < st.geo.n; s++) if ((st.b[s] & 7) === 6) st.kp[st.b[s] >> 3] = s;
    for (const ch of (t[2] || '-')) { if (ch === '-') continue; const c = ch === ch.toUpperCase() ? 0 : 1, k = st.kp[c], rang = k - k % w, u = ch.toUpperCase(), turm = c << 3 | 4;
      if (u === 'K') { for (let s = k + 1; s < rang + w; s++) if (st.b[s] === turm) st.re[c * 2] = s; }
      else if (u === 'Q') { for (let s = k - 1; s >= rang; s--) if (st.b[s] === turm) st.re[c * 2 + 1] = s; }
      else { const s = rang + u.charCodeAt(0) - 65; st.re[c * 2 + (s > k ? 0 : 1)] = s; } }
    st.ep = t[3] && t[3] !== '-' ? (t[3].charCodeAt(0) - 97) + (+t[3].slice(1) - 1) * w : -1;
    st.halb = +(t[4] || 0); st.nr = +(t[5] || 1);
    if (t[6]) { const m = t[6].split('+'); st.sch = [+m[0] || 0, +m[1] || 0]; }
    st._schlüssel(); st.verlauf = [st.key()]; return st;
  }
  fen() {
    const w = this.w, h = this.h; let s = '';
    for (let r = h - 1; r >= 0; r--) { let leer = 0; for (let f = 0; f < w; f++) { const p = this.b[r * w + f]; if (!p) leer++; else { if (leer) { s += leer; leer = 0; } const ch = FEN_Z[p & 7]; s += p >> 3 ? ch.toLowerCase() : ch; } } if (leer) s += leer; if (r) s += '/'; }
    let ro = ''; for (let i = 0; i < 4; i++) if (this.re[i] >= 0 && this.kp[i >> 1] >= 0) { const c = i >> 1, k = this.kp[c], rang = k - k % w, t = this.re[i]; let aussen = true;
      if (i & 1) { for (let x = rang; x < t; x++) if (this.b[x] === (c << 3 | 4)) aussen = false; } else { for (let x = t + 1; x < rang + w; x++) if (this.b[x] === (c << 3 | 4)) aussen = false; }
      const ch = aussen ? (i & 1 ? 'Q' : 'K') : String.fromCharCode(65 + t % w); ro += c ? ch.toLowerCase() : ch; }
    return [s, this.am ? 'b' : 'w', ro || '-', this.ep >= 0 ? this.feldName(this.ep) : '-', this.halb, this.nr].join(' ') + (this.v.dreiSchach ? ' ' + this.sch[0] + '+' + this.sch[1] : '');
  }
  feldName(s) { return 'abcdefgh'[s % this.w] + (((s / this.w) | 0) + 1); }

  // Wird das Feld von der Farbe „von“ angegriffen?
  angegriffen(s, von) {
    const b = this.b, g = this.geo, w = this.w, f = s % w, q = von << 3;
    const br = von ? s + w : s - w; // Reihe, aus der ein Bauer dieser Farbe schlagen würde
    if (br >= 0 && br < g.n) { if (f > 0 && b[br - 1] === (q | 1)) return true; if (f < w - 1 && b[br + 1] === (q | 1)) return true; }
    let a = g.spr[s]; for (let i = 0; i < a.length; i++) if (b[a[i]] === (q | 2)) return true;
    a = g.kön[s]; for (let i = 0; i < a.length; i++) if (b[a[i]] === (q | 6)) return true;
    const st = g.strahl[s];
    for (let d = 0; d < 8; d++) { const r = st[d], x = d < 4 ? 4 : 3; for (let i = 0; i < r.length; i++) { const p = b[r[i]]; if (p) { if (p === (q | x) || p === (q | 5)) return true; break; } } }
    return false;
  }
  // Steht der König der Farbe c im Schach? (Räuberschach kennt kein Schach, die Horde hat keinen König,
  // im Atomschach schützt die Nähe zum gegnerischen König)
  schachFür(c) { const k = this.kp[c], v = this.v; if (v.räuber || k < 0) return false;
    if (v.atom) { const g = this.kp[c ^ 1]; if (g < 0 || this.geo.kön[k].includes(g)) return false; }
    return this.angegriffen(k, c ^ 1); }
  imSchach() { return this.schachFür(this.am); }
  // nach einem Zug von „me“: war er verboten?
  illegal(me) { return this.v.atom && this.kp[me] < 0 || this.schachFür(me); }
  // Ende durch eine Sonderregel der Variante, sonst null
  vorbei() { const me = this.am, v = this.v;
    if (v.hügel && this.aufHügel(me ^ 1)) return { sieger: me ^ 1, grund: 'hügel' };
    if (v.dreiSchach && this.sch[me ^ 1] >= 3) return { sieger: me ^ 1, grund: 'dreischach' };
    if (v.atom && this.kp[me] < 0) return { sieger: me ^ 1, grund: 'atom' };
    if (v.horde && me === 0) { const b = this.b; let da = false; for (let s = 0; s < b.length; s++) if (b[s] && !(b[s] >> 3)) { da = true; break; } if (!da) return { sieger: 1, grund: 'horde' }; }
    return null; }
  aufHügel(c) { return this.geo.hügel[this.kp[c]] === 1; }
  figuren(c) { const b = this.b; for (let s = 0; s < b.length; s++) { const p = b[s]; if (p && (p >> 3) === c && (p & 7) > 1 && (p & 7) < 6) return true; } return false; }

  _rochadeOk(i) {
    const me = i >> 1, w = this.w, b = this.b, ks = this.kp[me], ts = this.re[i], rang = ks - ks % w;
    const kz = rang + (i & 1 ? 2 : w - 2), tz = rang + (i & 1 ? 3 : w - 3);
    const lo = Math.min(ks, ts, kz, tz), hi = Math.max(ks, ts, kz, tz);
    for (let s = lo; s <= hi; s++) if (s !== ks && s !== ts && b[s]) return false;
    const a = Math.min(ks, kz), e = Math.max(ks, kz);
    for (let s = a; s <= e; s++) if (this.angegriffen(s, me ^ 1)) return false;
    return true;
  }
  // Alle Züge ohne Prüfung, ob der eigene König danach im Schach steht
  pseudo(nurSchlag) {
    const out = [], b = this.b, me = this.am, w = this.w, h = this.h, g = this.geo, n = g.n, umw = this.umw;
    for (let s = 0; s < n; s++) {
      const p = b[s]; if (!p || (p >> 3) !== me) continue; const t = p & 7;
      if (t === 1) {
        const vor = me ? s - w : s + w, rang = (s / w) | 0, f = s % w, um = ((vor / w) | 0) === (me ? 0 : h - 1);
        if (b[vor] === 0) {
          if (um) { for (let i = 0; i < umw.length; i++) out.push(s | vor << 6 | umw[i] << 15); }
          else if (!nurSchlag) { out.push(s | vor << 6);
            if (!this.v.einzelschritt && (rang === (me ? h - 2 : 1) || this.v.horde && !me && rang === 0)) { const v2 = me ? vor - w : vor + w; if (b[v2] === 0) out.push(s | v2 << 6 | 1 << 12); } }
        }
        for (let df = -1; df <= 1; df += 2) { if (f + df < 0 || f + df >= w) continue; const z = vor + df, q = b[z];
          if (q) { if ((q >> 3) !== me) { if (um) { for (let i = 0; i < umw.length; i++) out.push(s | z << 6 | umw[i] << 15); } else out.push(s | z << 6); } }
          else if (z === this.ep) out.push(s | z << 6 | 2 << 12); }
      } else if (t === 2 || t === 6) {
        const a = t === 2 ? g.spr[s] : g.kön[s];
        for (let i = 0; i < a.length; i++) { const q = b[a[i]]; if (!q) { if (!nurSchlag) out.push(s | a[i] << 6); } else if ((q >> 3) !== me && !(t === 6 && this.v.atom)) out.push(s | a[i] << 6); }
      } else {
        const st = g.strahl[s], d0 = t === 3 ? 4 : 0, d1 = t === 4 ? 4 : 8;
        for (let d = d0; d < d1; d++) { const r = st[d]; for (let i = 0; i < r.length; i++) { const z = r[i], q = b[z];
          if (!q) { if (!nurSchlag) out.push(s | z << 6); } else { if ((q >> 3) !== me) out.push(s | z << 6); break; } } }
      }
    }
    if (!nurSchlag) for (let i = me * 2; i < me * 2 + 2; i++) if (this.re[i] >= 0 && this.kp[me] >= 0 && this._rochadeOk(i)) out.push(this.kp[me] | this.re[i] << 6 | (3 + (i & 1)) << 12);
    if (this.v.räuber) { const sch = out.filter(z => this.istSchlag(z)); return sch.length ? sch : nurSchlag ? [] : out; }
    return out;
  }
  züge() { const me = this.am, out = []; for (const z of this.pseudo(false)) { this.ziehe(z); if (!this.illegal(me)) out.push(z); this.zurück(); } return out; }

  ziehe(z) {
    const von = z & 63, nach = (z >> 6) & 63, fl = (z >> 12) & 7, um = (z >> 15) & 7;
    const b = this.b, g = this.geo, n = g.n, w = this.w, me = this.am, p = b[von], re = this.re;
    let ges = fl >= 3 ? 0 : b[nach], lo = this.lo, hi = this.hi;
    this.stapel.push(z, ges, this.ep, re[0], re[1], re[2], re[3], this.halb, lo, hi, this.sch[0], this.sch[1]);
    if (this.ep >= 0) { lo ^= g.eLo[this.ep]; hi ^= g.eHi[this.ep]; this.ep = -1; }
    if (fl >= 3) {
      const rang = von - von % w, kz = rang + (fl === 3 ? w - 2 : 2), tz = rang + (fl === 3 ? w - 3 : 3), t = b[nach];
      lo ^= g.zLo[p * n + von] ^ g.zLo[t * n + nach] ^ g.zLo[p * n + kz] ^ g.zLo[t * n + tz];
      hi ^= g.zHi[p * n + von] ^ g.zHi[t * n + nach] ^ g.zHi[p * n + kz] ^ g.zHi[t * n + tz];
      b[von] = 0; b[nach] = 0; b[kz] = p; b[tz] = t; this.kp[me] = kz; this.halb++;
    } else {
      if (ges) { lo ^= g.zLo[ges * n + nach]; hi ^= g.zHi[ges * n + nach]; }
      if (fl === 2) { const gs = me ? nach + w : nach - w, gp = b[gs]; lo ^= g.zLo[gp * n + gs]; hi ^= g.zHi[gp * n + gs]; b[gs] = 0; }
      const neu = um ? (me << 3 | um) : p;
      lo ^= g.zLo[p * n + von] ^ g.zLo[neu * n + nach]; hi ^= g.zHi[p * n + von] ^ g.zHi[neu * n + nach];
      b[von] = 0; b[nach] = neu;
      if ((p & 7) === 6) this.kp[me] = nach;
      if (fl === 1) { this.ep = (von + nach) >> 1; lo ^= g.eLo[this.ep]; hi ^= g.eHi[this.ep]; }
      this.halb = ((p & 7) === 1 || ges) ? 0 : this.halb + 1;
    }
    if (this.v.atom) { const x = [];
      if (ges || fl === 2) for (const s of [nach].concat(g.kön[nach])) { const q = b[s]; if (q && (s === nach || (q & 7) !== 1)) {
        x.push(s, q); lo ^= g.zLo[q * n + s]; hi ^= g.zHi[q * n + s]; b[s] = 0; if ((q & 7) === 6) this.kp[q >> 3] = -1; } }
      this.knall.push(x); }
    const kön = (p & 7) === 6;
    for (let i = 0; i < 4; i++) if (re[i] >= 0 && ((kön && (i >> 1) === me) || re[i] === von || re[i] === nach || b[re[i]] !== ((i >> 1) << 3 | 4))) { lo ^= g.rLo[i]; hi ^= g.rHi[i]; re[i] = -1; }
    this.am = me ^ 1; lo ^= g.sLo; hi ^= g.sHi; if (me) this.nr++;
    if (this.v.dreiSchach && this.sch[me] < 3 && this.angegriffen(this.kp[me ^ 1], me)) { const k = me * 4 + this.sch[me]; lo ^= g.cLo[k] ^ g.cLo[k + 1]; hi ^= g.cHi[k] ^ g.cHi[k + 1]; this.sch[me]++; }
    this.lo = lo; this.hi = hi; this.verlauf.push((lo >>> 0) + (hi & 0x1FFFFF) * 4294967296);
  }
  zurück() {
    const s = this.stapel, b = this.b, w = this.w;
    if (this.v.atom) { const x = this.knall.pop(); for (let i = 0; i < x.length; i += 2) { b[x[i]] = x[i + 1]; if ((x[i + 1] & 7) === 6) this.kp[x[i + 1] >> 3] = x[i]; } }
    this.sch[1] = s.pop(); this.sch[0] = s.pop(); this.hi = s.pop(); this.lo = s.pop(); this.halb = s.pop();
    this.re[3] = s.pop(); this.re[2] = s.pop(); this.re[1] = s.pop(); this.re[0] = s.pop(); this.ep = s.pop();
    const ges = s.pop(), z = s.pop(), von = z & 63, nach = (z >> 6) & 63, fl = (z >> 12) & 7, um = (z >> 15) & 7;
    const me = this.am ^ 1; this.am = me; if (me) this.nr--; this.verlauf.pop();
    if (fl >= 3) { const rang = von - von % w, kz = rang + (fl === 3 ? w - 2 : 2), tz = rang + (fl === 3 ? w - 3 : 3), k = b[kz], t = b[tz];
      b[kz] = 0; b[tz] = 0; b[von] = k; b[nach] = t; this.kp[me] = von; return; }
    const p = um ? (me << 3 | 1) : b[nach]; b[von] = p; b[nach] = ges;
    if (fl === 2) b[me ? nach + w : nach - w] = (me ^ 1) << 3 | 1;
    if ((p & 7) === 6) this.kp[me] = von;
  }
  // „Aussetzen“ für die Suche
  ziehNull() { const g = this.geo; this.stapel.push(this.ep, this.lo, this.hi); if (this.ep >= 0) { this.lo ^= g.eLo[this.ep]; this.hi ^= g.eHi[this.ep]; this.ep = -1; }
    this.am ^= 1; this.lo ^= g.sLo; this.hi ^= g.sHi; this.verlauf.push(this.key()); }
  zurückNull() { const s = this.stapel; this.hi = s.pop(); this.lo = s.pop(); this.ep = s.pop(); this.am ^= 1; this.verlauf.pop(); }

  wiederholungen() { const v = this.verlauf, k = v[v.length - 1]; let c = 0; for (let i = v.length - 1; i >= 0 && i >= v.length - 1 - this.halb; i -= 2) if (v[i] === k) c++; return c; }
  zuWenig() { let klein = 0; const b = this.b; for (let s = 0; s < b.length; s++) { const t = b[s] & 7; if (t === 1 || t === 4 || t === 5) return false; if (t === 2 || t === 3) klein++; } return klein <= 1; }
  // null solange gespielt wird, sonst { sieger: 0 Weiß | 1 Schwarz | -1 Remis, grund }
  ergebnis() {
    const me = this.am;
    const vb = this.vorbei(); if (vb) return vb;
    if (!this.züge().length) return this.v.räuber ? { sieger: me, grund: 'räuber' } : this.imSchach() ? { sieger: me ^ 1, grund: 'matt' } : { sieger: -1, grund: 'patt' };
    if (this.wiederholungen() >= 3) return { sieger: -1, grund: 'wiederholung' };
    if (this.halb >= 100) return { sieger: -1, grund: '50' };
    if (!this.v.hügel && !this.v.dreiSchach && !this.v.ohneMaterial && this.zuWenig()) return { sieger: -1, grund: 'material' };
    return null;
  }
  istSchlag(z) { const fl = (z >> 12) & 7; return fl === 2 || (fl < 3 && this.b[(z >> 6) & 63] !== 0); }
  // Feld, auf das man tippt, um den Zug zu machen (bei Rochade das Zielfeld des Königs, wenn er weit genug läuft)
  tippFeld(z) { const fl = zArt(z); if (fl < 3) return zNach(z); const von = zVon(z), rang = von - von % this.w, kz = rang + (fl === 3 ? this.w - 2 : 2);
    return Math.abs(kz - von) >= 2 && this.b[kz] === 0 ? kz : zNach(z); }
  // Wo König und Turm nach einer Rochade stehen
  rochadeZiele(z) { const von = zVon(z), rang = von - von % this.w, kurz = zArt(z) === 3; return { kz: rang + (kurz ? this.w - 2 : 2), tz: rang + (kurz ? this.w - 3 : 3) }; }
  // Deutsche Kurzschrift, vor dem Zug aufrufen
  notation(z) {
    const von = zVon(z), nach = zNach(z), fl = zArt(z), um = zUmw(z), t = this.b[von] & 7; let s;
    if (fl >= 3) s = fl === 3 ? '0-0' : '0-0-0';
    else { const schlag = this.istSchlag(z); s = DE_Z[t];
      if (t === 1) { if (schlag) s += this.feldName(von)[0]; }
      else if (t !== 6) { const andere = this.züge().filter(o => o !== z && zNach(o) === nach && zArt(o) < 3 && this.b[zVon(o)] === this.b[von]);
        if (andere.length) s += andere.some(o => zVon(o) % this.w === von % this.w) ? (andere.some(o => ((zVon(o) / this.w) | 0) === ((von / this.w) | 0)) ? this.feldName(von) : this.feldName(von)[1]) : this.feldName(von)[0]; }
      s += (schlag ? 'x' : '') + this.feldName(nach) + (um ? '=' + DE_Z[um] : ''); }
    this.ziehe(z); const e = this.ergebnis(); if (e && e.sieger >= 0) s += '#'; else if (this.imSchach()) s += '+'; this.zurück(); return s;
  }
  kopie() { const st = Stellung.ausFEN(this.fen(), this.vname); st.grundreihe = this.grundreihe; return st; }
}
// Zählprobe: Anzahl aller Zugfolgen bis zur Tiefe
function zähle(st, tiefe) { if (tiefe === 0) return 1; const zs = st.züge(); if (tiefe === 1) return zs.length; let n = 0; for (const z of zs) { st.ziehe(z); n += zähle(st, tiefe - 1); st.zurück(); } return n; }

// Bewertung aus Sicht dessen, der am Zug ist
const PHASE = [0, 0, 1, 1, 2, 4, 0], W3 = [0, 130, 480, 0];
function bewerte(st) {
  const g = st.geo, b = st.b, n = g.n, sp = g.spiegel, pst = g.pst; let mg = 0, eg = 0, ph = 0, l0 = 0, l1 = 0;
  for (let s = 0; s < n; s++) { const p = b[s]; if (!p) continue; const t = p & 7, c = p >> 3, i = c ? sp[s] : s, a = WERT[t] + pst[t][i], e = WERT[t] + (t === 6 ? g.pstE[i] : t === 1 ? g.pstBE[i] : pst[t][i]);
    ph += PHASE[t]; if (c) { mg -= a; eg -= e; if (t === 3) l1++; } else { mg += a; eg += e; if (t === 3) l0++; } }
  if (l0 >= 2) { mg += 30; eg += 40; } if (l1 >= 2) { mg -= 30; eg -= 40; }
  const voll = n === 64 ? 24 : 16, k = Math.min(ph, voll) / voll; let wert = mg * k + eg * (1 - k);
  if (st.v.hügel) wert += (g.hDist[st.kp[1]] - g.hDist[st.kp[0]]) * 45 * (1.2 - k);
  if (st.v.dreiSchach) wert += W3[st.sch[0]] - W3[st.sch[1]];
  if (st.v.räuber) { wert = 0; for (let s = 0; s < n; s++) if (b[s]) wert += b[s] >> 3 ? 100 : -100; }
  return ((st.am ? -wert : wert) | 0) + 8;
}

// Zehn Stufen: Suchtiefe, Grenze der durchgerechneten Stellungen, Anteil absichtlicher Zufallszüge
const STUFEN = [
  { tiefe: 1, knoten: 300, fehler: 0.55 }, { tiefe: 1, knoten: 600, fehler: 0.35 }, { tiefe: 2, knoten: 1500, fehler: 0.24 },
  { tiefe: 2, knoten: 3000, fehler: 0.15 }, { tiefe: 3, knoten: 8000, fehler: 0.09 }, { tiefe: 3, knoten: 16000, fehler: 0.05 },
  { tiefe: 4, knoten: 40000, fehler: 0.02 }, { tiefe: 5, knoten: 100000, fehler: 0 }, { tiefe: 6, knoten: 250000, fehler: 0 }, { tiefe: 9, knoten: 600000, fehler: 0 },
];

class Rechner {
  constructor(bits = 17) { const k = 1 << bits; this.maske = k - 1; this.tLo = new Int32Array(k); this.tHi = new Int32Array(k); this.tZug = new Int32Array(k); this.tWert = new Int16Array(k);
    this.tTiefe = new Int8Array(k); this.tArt = new Int8Array(k); this.hist = new Int32Array(16 * 64); this.killer = new Int32Array(128); }
  // opt: { tiefe, knoten, ohneNull, streuung } → { zug, wert, tiefe, knoten, pv, kandidaten }
  suche(st, opt) {
    this.st = st; this.knoten = 0; this.grenze = opt.knoten || 1e9; this.stop = false; this.ohneNull = !!opt.ohneNull; this.hist.fill(0); this.killer.fill(0);
    const wurzel = st.züge(), streu = opt.streuung || 0, me = st.am;
    if (!wurzel.length) return { zug: 0, wert: st.v.räuber ? MATT : st.imSchach() ? -MATT : 0, tiefe: 0, knoten: 0, pv: [], kandidaten: [] };
    let best = wurzel[0], wert = -MATT, erreicht = 0, kandidaten = [best];
    for (let d = 1; d <= opt.tiefe; d++) {
      let b = 0, w = -MATT - 1; const werte = [];
      for (let i = 0; i < wurzel.length; i++) { const z = wurzel[i];
        st.ziehe(z); const x = -this._ab(d - 1, -MATT - 1, -(w - streu - 1), 1, true); st.zurück();
        if (this.stop) break; werte.push(x); if (x > w) { w = x; b = z; } }
      if (this.stop) { if (werte.length) { best = b; wert = w; kandidaten = [b]; } break; }
      best = b; wert = w; erreicht = d; kandidaten = wurzel.filter((z, i) => werte[i] >= w - streu);
      const i = wurzel.indexOf(b); wurzel.splice(i, 1); wurzel.unshift(b);
      if (w > MATT - 500 || w < -MATT + 500) { if (d >= (MATT - Math.abs(w))) break; }
    }
    // Hauptfolge aus der Tabelle lesen
    const pv = [best]; st.ziehe(best); let tiefe = 1;
    while (tiefe < 12) { const i = st.lo & this.maske; if (this.tLo[i] !== st.lo || this.tHi[i] !== st.hi || st.ergebnis()) break; const z = this.tZug[i]; if (!z || !st.züge().includes(z)) break; pv.push(z); st.ziehe(z); tiefe++; }
    while (tiefe-- > 0) st.zurück();
    return { zug: best, wert, tiefe: erreicht, knoten: this.knoten, pv, kandidaten };
  }
  _ab(tiefe, alpha, beta, ply, darfNull) {
    const st = this.st;
    if (++this.knoten > this.grenze) { this.stop = true; return 0; }
    const v = st.v, me = st.am;
    const vb = st.vorbei(); if (vb) return vb.sieger === me ? MATT - ply : -(MATT - ply);
    if (st.halb >= 100 || st.wiederholungen() >= 2) return 0;
    const imSchach = st.imSchach(); if (imSchach) tiefe++;
    if (tiefe <= 0) return this._ruhe(alpha, beta, ply);
    const lo = st.lo, hi = st.hi, ti = lo & this.maske; let ttZug = 0;
    if (this.tLo[ti] === lo && this.tHi[ti] === hi) { ttZug = this.tZug[ti];
      if (this.tTiefe[ti] >= tiefe) { let w = this.tWert[ti]; if (w > MATT - 500) w -= ply; else if (w < -MATT + 500) w += ply; const art = this.tArt[ti];
        if (art === 0 || (art === 1 && w >= beta) || (art === 2 && w <= alpha)) return w; } }
    if (darfNull && !this.ohneNull && !v.räuber && !imSchach && tiefe >= 3 && beta < MATT - 500 && st.figuren(me)) {
      st.ziehNull(); const w = -this._ab(tiefe - 3, -beta, -beta + 1, ply + 1, false); st.zurückNull(); if (this.stop) return 0; if (w >= beta && w < MATT - 500) return beta; }
    const zs = st.pseudo(false), n = zs.length, pkt = new Int32Array(n), b = st.b, k1 = this.killer[ply * 2], k2 = this.killer[ply * 2 + 1];
    for (let i = 0; i < n; i++) { const z = zs[i], nach = (z >> 6) & 63, fl = (z >> 12) & 7, p = b[z & 63];
      pkt[i] = z === ttZug ? 1e7 : fl === 2 ? 101000 : (fl < 3 && b[nach]) ? 100000 + WERT[b[nach] & 7] * 10 - (p & 7) : (z >> 15) ? 90000 : z === k1 ? 80000 : z === k2 ? 79000 : this.hist[p * 64 + nach]; }
    const alpha0 = alpha; let best = -MATT - 1, bz = 0, legal = 0;
    for (let i = 0; i < n; i++) {
      let m = i; for (let j = i + 1; j < n; j++) if (pkt[j] > pkt[m]) m = j;
      const z = zs[m]; zs[m] = zs[i]; zs[i] = z; const pz = pkt[m]; pkt[m] = pkt[i]; pkt[i] = pz;
      const ruhig = pz < 90000 || pz === 1e7 && !st.istSchlag(z) && !(z >> 15), p = b[z & 63];
      st.ziehe(z);
      if (st.illegal(me)) { st.zurück(); continue; }
      legal++; let w;
      if (tiefe >= 3 && legal > 4 && ruhig && !imSchach) { w = -this._ab(tiefe - 2, -alpha - 1, -alpha, ply + 1, true); if (w > alpha && !this.stop) w = -this._ab(tiefe - 1, -beta, -alpha, ply + 1, true); }
      else w = -this._ab(tiefe - 1, -beta, -alpha, ply + 1, true);
      st.zurück(); if (this.stop) return 0;
      if (w > best) { best = w; bz = z; if (w > alpha) { alpha = w; if (alpha >= beta) {
        if (ruhig) { if (this.killer[ply * 2] !== z) { this.killer[ply * 2 + 1] = this.killer[ply * 2]; this.killer[ply * 2] = z; } const h = p * 64 + ((z >> 6) & 63); this.hist[h] = Math.min(70000, this.hist[h] + tiefe * tiefe); }
        break; } } }
    }
    if (!legal) return v.räuber ? MATT - ply : imSchach ? -(MATT - ply) : 0;
    this.tLo[ti] = lo; this.tHi[ti] = hi; this.tZug[ti] = bz; this.tTiefe[ti] = tiefe; this.tArt[ti] = best <= alpha0 ? 2 : best >= beta ? 1 : 0;
    this.tWert[ti] = best > MATT - 500 ? best + ply : best < -MATT + 500 ? best - ply : best;
    return best;
  }
  _ruhe(alpha, beta, ply) {
    const st = this.st, me = st.am;
    if (++this.knoten > this.grenze) { this.stop = true; return 0; }
    const vb = st.vorbei(); if (vb) return vb.sieger === me ? MATT - ply : -(MATT - ply);
    const zs = st.pseudo(true), n = zs.length, b = st.b, pkt = new Int32Array(n), zwang = st.v.räuber && n > 0;
    const stand = bewerte(st); if (!zwang) { if (stand >= beta || ply > 60) return stand; if (stand > alpha) alpha = stand; } else if (ply > 60) return stand;
    for (let i = 0; i < n; i++) { const z = zs[i]; pkt[i] = WERT[b[(z >> 6) & 63] & 7] * 10 - (b[z & 63] & 7) + ((z >> 15) === 5 ? 9000 : 0); }
    let best = zwang ? -MATT - 1 : stand;
    for (let i = 0; i < n; i++) {
      let m = i; for (let j = i + 1; j < n; j++) if (pkt[j] > pkt[m]) m = j;
      const z = zs[m]; zs[m] = zs[i]; zs[i] = z; pkt[m] = pkt[i];
      const um = z >> 15 & 7; if (um && um !== 5 && !zwang) continue;
      st.ziehe(z); if (st.illegal(me)) { st.zurück(); continue; }
      const w = -this._ruhe(-beta, -alpha, ply + 1); st.zurück(); if (this.stop) return 0;
      if (w > best) { best = w; if (w > alpha) { alpha = w; if (alpha >= beta) break; } }
    }
    return best < -MATT ? stand : best;
  }
  // Zug für eine Spielstufe; rng entscheidet über Zufallszüge und die Abwechslung in der Eröffnung
  // Zug für eine Spielstufe; stil = Charakter eines Computer-Gegners (wählt unter fast gleich guten Zügen den passenden)
  wähle(st, stufe, rng, stil) {
    const S = STUFEN[Math.max(1, Math.min(10, stufe)) - 1], zs = st.züge(); if (!zs.length) return 0;
    if (rng() < S.fehler) { if (!stil) return zs[(rng() * zs.length) | 0];
      let b = 0, bw = -1e9; for (let i = 0; i < 3; i++) { const z = zs[(rng() * zs.length) | 0], w = this.stilWert(st, z, stil) + rng(); if (w > bw) { bw = w; b = z; } } return b; }
    const r = this.suche(st, { tiefe: S.tiefe, knoten: S.knoten, streuung: Math.max(st.nr <= 5 ? 25 : 0, stil ? (stufe >= 7 ? 15 : 30) : 0) });
    // Bei gleich guten Umwandlungen immer die Dame nehmen
    const k = r.kandidaten.filter(z => !zUmw(z) || zUmw(z) === st.umw[0] || !r.kandidaten.includes((z & 0x7FFF) | st.umw[0] << 15));
    if (stil && k.length > 1) { let b = k[0], bw = -1e9; for (const z of k) { const w = this.stilWert(st, z, stil) + rng() * .8; if (w > bw) { bw = w; b = z; } } return b; }
    return k.length > 1 ? k[(rng() * k.length) | 0] : (k[0] || r.zug);
  }
  // wie gut ein Zug zum Stil passt: Bauern schieben, vorsichtig tauschen, angreifen, Springer, Läufer, Türme, Dame
  stilWert(st, z, stil) { const von = zVon(z), nach = zNach(z), p = st.b[von] & 7, opfer = st.istSchlag(z) ? (st.b[nach] & 7) || 1 : 0, vor = ((nach >> 3) - (von >> 3)) * (st.am ? -1 : 1);
    st.ziehe(z); const schach = st.imSchach(); st.zurück();
    if (stil === 'bauer') return (p === 1 ? 3 : 0) + vor * .3;
    if (stil === 'vorsicht') return (opfer ? 2 : 0) - vor * .5 - (p === 6 ? 1 : 0);
    if (stil === 'angriff') return (schach ? 3 : 0) + (opfer ? 2 : 0) + vor * .5;
    if (stil === 'springer') return p === 2 ? 3 : 0;
    if (stil === 'läufer') return p === 3 ? 3 : 0;
    if (stil === 'turm') return p === 4 ? 3 : 0;
    if (stil === 'dame') return (p === 5 ? 2.5 : 0) + (schach ? 2 : 0) + (opfer ? 1 : 0);
    return 0; }
}

function baueStellung(m) { const st = m.fen ? Stellung.ausFEN(m.fen, m.vname) : new Stellung(m.vname, m.seed); for (const z of (m.züge || [])) st.ziehe(z); return st; }
const mattIn = w => (MATT - Math.abs(w) + 1) >> 1; // Züge bis zum Matt aus einem Suchwert
function material(st, c) { let m = 0; const b = st.b; for (let s = 0; s < b.length; s++) if (b[s]) m += (b[s] >> 3) === c ? WERT[b[s] & 7] : -WERT[b[s] & 7]; return m; }
// Spielt eine Zugfolge und hängt lohnende Schlagzüge an, bis Ruhe herrscht; liefert, was jede Seite dabei verliert
function folgeAuswerten(st, pv, r) {
  const c = st.am, vorher = [[0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0]], nachher = [[0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0]];
  const zähl = ziel => { const b = st.b; for (let s = 0; s < b.length; s++) if (b[s]) ziel[b[s] >> 3][b[s] & 7]++; };
  zähl(vorher); let n = 0;
  for (const z of pv) { if (st.ergebnis() || !st.züge().includes(z)) break; st.ziehe(z); n++; }
  for (let i = 0; i < 8 && !st.ergebnis(); i++) { const x = r.suche(st, { tiefe: 1, knoten: 4000 }); if (!x.zug || !st.istSchlag(x.zug)) break; st.ziehe(x.zug); n++; }
  zähl(nachher); const mat = material(st, c); while (n-- > 0) st.zurück();
  const verlust = f => { const o = []; for (let t = 5; t >= 1; t--) { let k = vorher[f][t] - nachher[f][t]; if (t === 1 && nachher[f][5] > vorher[f][5]) k -= nachher[f][5] - vorher[f][5]; for (; k > 0; k--) o.push(t); } return o; };
  return { mat: mat - material(st, c), eigene: verlust(c), fremde: verlust(c ^ 1) };
}
const ZAHLWORT = ['', '', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht'];
const EINE = ['', 'einen Bauern', 'einen Springer', 'einen Läufer', 'einen Turm', 'die Dame'], MEHRERE = ['', 'Bauern', 'Springer', 'Läufer', 'Türme', 'Damen'];
function aufzählung(l) { const n = [0, 0, 0, 0, 0, 0]; for (const t of l) n[t]++; const o = [];
  for (let t = 5; t >= 1; t--) if (n[t] === 1) o.push(EINE[t]); else if (n[t] > 1) o.push(ZAHLWORT[n[t]] + ' ' + MEHRERE[t]);
  return o.length > 1 ? o.slice(0, -1).join(', ') + ' und ' + o[o.length - 1] : o[0]; }
// Geht eine Partie durch und bewertet die Züge einer Farbe (farbe −1: beide). Liefert je Zug den Verlust und einen Satz dazu.
function analysiere(m, melde) {
  const st = baueStellung({ vname: m.vname, seed: m.seed, fen: m.fen }), r = new Rechner(17), liste = [], N = m.knoten || 30000, T = m.tiefe || 10;
  for (let i = 0; i < m.züge.length; i++) {
    const z = m.züge[i];
    if (m.farbe < 0 || st.am === m.farbe) liste.push(bewerteZug(st, z, r, N, T, i));
    st.ziehe(z); if (melde) melde((i + 1) / m.züge.length);
  }
  return liste;
}
// Bewertet einen Zug in der Stellung st: Verlust gegenüber dem besten Zug, Note und ein Satz dazu (Erklär-Modus und Trainer)
function bewerteZug(st, z, r, N, T, i) {
      const best = r.suche(st, { tiefe: T, knoten: N }), e = { i, farbe: st.am, zug: z, text: st.notation(z), best: best.zug, bestText: st.notation(best.zug), wertBest: best.wert, wertGespielt: best.wert, verlust: 0, satz: '', besser: '' };
      if (best.zug !== z) {
        let pvG = [z];
        st.ziehe(z); const erg = st.ergebnis();
        if (erg) e.wertGespielt = erg.sieger < 0 ? 0 : erg.sieger === (st.am ^ 1) ? MATT - 1 : -MATT + 1;
        else { const g = r.suche(st, { tiefe: T, knoten: N }); e.wertGespielt = -g.wert; pvG = [z].concat(g.pv); }
        st.zurück();
        e.verlust = Math.max(0, e.wertBest - e.wertGespielt);
        if (e.verlust >= 50) {
          const a = folgeAuswerten(st, pvG, r), b = folgeAuswerten(st, best.pv, r);
          if (e.wertGespielt < -MATT + 500) { const k = mattIn(e.wertGespielt); e.satz = k <= 1 ? 'Danach ist es sofort Matt.' : 'Danach kann der Gegner in ' + k + ' Zügen matt setzen.'; }
          else if (a.eigene.length && a.mat <= -80) e.satz = 'Das kostet ' + aufzählung(a.eigene) + (a.fremde.length ? ' – zurück gibt es nur ' + aufzählung(a.fremde) + '.' : '.');
          else if (e.wertBest > MATT - 500) e.satz = 'Hier war mehr drin.';
          else if (b.mat >= 80 && b.fremde.length) e.satz = 'Hier wurde eine Gelegenheit verpasst.';
          else e.satz = 'Danach steht die Stellung schlechter.';
          if (e.wertBest > MATT - 500) { const k = mattIn(e.wertBest); e.besser = k <= 1 ? 'Mit ' + e.bestText + ' war sofort Matt.' : 'Mit ' + e.bestText + ' war Matt in ' + k + ' Zügen möglich.'; }
          else if (b.mat >= 80 && b.fremde.length) e.besser = 'Besser war ' + e.bestText + ': Das gewinnt ' + aufzählung(b.fremde) + (b.eigene.length ? ' für ' + aufzählung(b.eigene) : '') + '.';
          else e.besser = 'Besser war ' + e.bestText + '.';
          // dieselben Aussagen als Bausteine, damit die Seite sie in jeder Sprache bilden kann
          e.sa = e.wertGespielt < -MATT + 500 ? ['matt', mattIn(e.wertGespielt)] : a.eigene.length && a.mat <= -80 ? ['kostet', a.eigene, a.fremde] : e.wertBest > MATT - 500 ? ['mehr'] : b.mat >= 80 && b.fremde.length ? ['verpasst'] : ['schlechter'];
          e.ba = e.wertBest > MATT - 500 ? ['matt', mattIn(e.wertBest)] : b.mat >= 80 && b.fremde.length ? ['gewinnt', b.fremde, b.eigene] : ['besser'];
        }
      }
      e.note = e.verlust >= 300 ? 3 : e.verlust >= 120 ? 2 : e.verlust >= 50 ? 1 : 0; // 3 grober Fehler, 2 Fehler, 1 ungenau
      return e;
}
// Trainer: die drei besten Züge, erst grob für alle Züge, dann gründlich für die sechs besten; mit einem Grund je Zug
function empfehle(st, r) {
  const c = st.am, l = [], wertNach = (z, tiefe, knoten) => { st.ziehe(z); const e = st.ergebnis(); let w, pv = [];
    if (e) w = e.sieger < 0 ? 0 : e.sieger === c ? MATT - 1 : -MATT + 1; else { const g = r.suche(st, { tiefe, knoten }); w = -g.wert; pv = g.pv; } st.zurück(); return { zug: z, wert: w, pv }; };
  for (const z of st.züge()) l.push(wertNach(z, 4, 6000));
  l.sort((a, b) => b.wert - a.wert);
  // bei fast gleich guten Zügen die lehrreichen nach vorn: Mitte, Entwicklung, Rochade; Springer am Rand nach hinten
  const LEHR = { mitte: 12, rochade: 15, entwickelt: 8 }, rand = z => (st.b[zVon(z)] & 7) === 2 && [0, st.v.w - 1].includes(zNach(z) % st.v.w) ? -10 : 0;
  const top = l.slice(0, 6).map(x => wertNach(x.zug, 10, 60000)).map(x => { x.grund = zugGrund(st, x.zug, x.wert, x.pv, r); x.rang = x.wert + (LEHR[x.grund[0]] || 0) + rand(x.zug); return x; });
  return top.sort((a, b) => b.rang - a.rang).slice(0, 3).map(x => ({ zug: x.zug, wert: x.wert, grund: x.grund }));
}
function zugGrund(st, z, w, pv, r) {
  if (w > MATT - 500) return ['matt', mattIn(w)];
  const f = folgeAuswerten(st, [z].concat(pv), r); if (f.mat >= 150 && f.fremde.length) return ['gewinnt', f.fremde];
  if (zArt(z) >= 3) return ['rochade'];
  const p = st.b[zVon(z)] & 7, ziel = st.b[zNach(z)], reihe = (zVon(z) / st.v.w) | 0; st.ziehe(z); const schach = st.imSchach(); st.zurück();
  if (ziel && (ziel >> 3) !== st.am) return ['schlägt', ziel & 7];
  if (schach) return ['schach'];
  if ((p === 2 || p === 3) && reihe === (st.am ? st.v.h - 1 : 0)) return ['entwickelt'];
  if (p === 1 && st.v.w === 8 && (st.am ? [35, 36] : [27, 28]).includes(zNach(z))) return ['mitte'];
  return ['solide'];
}
// Prüft einen Zug in einer Matt-Aufgabe: Führt er noch in „rest“ Zügen zum Matt? Liefert auch die beste Antwort des Gegners.
function prüfeMatt(st, z, rest, r) {
  st.ziehe(z); const e = st.ergebnis(); let ok = false, antwort = 0;
  if (e) ok = e.grund === 'matt';
  else if (rest > 1) { const x = r.suche(st, { tiefe: 2 * rest - 2, knoten: 400000, ohneNull: true }); ok = x.wert < -MATT + 500 && mattIn(x.wert) <= rest - 1; antwort = x.zug; }
  st.zurück(); return { ok, antwort };
}
// Selbst gebaute Rätsel-Stellung (Normal-Schach, ohne Rochade und en passant) prüfen: null = in Ordnung, sonst der Grund
function rätselFehler(fen) {
  const t = String(fen || '').trim().split(' '); if (t.length !== 6 || !/^[wb]$/.test(t[1]) || t[2] !== '-' || t[3] !== '-' || !/^\d{1,3}$/.test(t[4]) || !/^\d{1,3}$/.test(t[5])) return 'form';
  const z = t[0].split('/'); if (z.length !== 8 || z.some(r => !/^[1-8pnbrqkPNBRQK]+$/.test(r) || [...r].reduce((n, ch) => n + (ch >= '1' && ch <= '8' ? +ch : 1), 0) !== 8)) return 'form';
  const st = Stellung.ausFEN(fen), n = [0, 0];
  for (let s = 0; s < 64; s++) { const p = st.b[s]; if (!p) continue; if ((p & 7) === 6) n[p >> 3]++; if ((p & 7) === 1 && (s < 8 || s >= 56)) return 'bauer'; }
  if (n[0] !== 1 || n[1] !== 1) return 'könig';
  if (st.schachFür(st.am ^ 1)) return 'schach';
  return st.ergebnis() ? 'ende' : null; }
// kürzestes erzwungenes Matt bis „max“ Züge suchen; Lösung: Angreifer setzt matt, Verteidiger wehrt sich am längsten
function findeMatt(st, r, max = 3) { if (st.ergebnis()) return null;
  for (let n = 1; n <= max; n++) { const x = r.suche(st, { tiefe: 2 * n - 1, knoten: 800000, ohneNull: true }); if (!(x.wert > MATT - 500 && mattIn(x.wert) <= n)) continue;
    const k = mattIn(x.wert), l = []; for (let i = 0; i < 2 * k - 1; i++) { const y = i ? r.suche(st, { tiefe: 2 * k - 1 - i, knoten: 400000, ohneNull: true }) : x; if (!y.zug) break; l.push(y.zug); st.ziehe(y.zug); }
    for (let i = 0; i < l.length; i++) st.zurück(); return { n: k, l }; }
  return null; }
// Eine Schnittstelle für Arbeiter und Seite
let _rechner = null;
function auftrag(m, melde) {
  if (!_rechner) _rechner = new Rechner(18);
  if (m.art === 'zug') { const st = baueStellung(m); return { zug: _rechner.wähle(st, m.stufe, mulberry32(m.zseed), m.stil || null) }; }
  if (m.art === 'analyse') return { liste: analysiere(m, melde) };
  if (m.art === 'matt') { const st = baueStellung(m); return prüfeMatt(st, m.zug, m.rest, _rechner); }
  if (m.art === 'mattsuche') { const st = baueStellung(m); return findeMatt(st, _rechner, 3) || { n: 0, l: [] }; }
  if (m.art === 'bewerte') { const st = baueStellung(m); return { e: bewerteZug(st, m.zug, _rechner, m.knoten || 30000, 10, 0) }; }
  if (m.art === 'empfehlung') { const st = baueStellung(m); return { liste: empfehle(st, _rechner) }; }
  if (m.art === 'tipp') { const st = baueStellung(m); const x = _rechner.suche(st, { tiefe: 8, knoten: 60000 }); return { zug: x.zug }; }
  return {};
}
/* SIM-END */
return { Stellung, baueStellung, VARIANTEN, zVon, zNach, zArt, zUmw, rätselFehler };
})();
export const { Stellung, baueStellung, VARIANTEN, zVon, zNach, zArt, zUmw, rätselFehler } = R;
