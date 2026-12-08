var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// regeln.js
var R = /* @__PURE__ */ (function() {
  function mulberry32(a) {
    return function() {
      a |= 0;
      a = a + 1831565813 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  __name(mulberry32, "mulberry32");
  const WERT = [0, 100, 320, 330, 500, 900, 0];
  const FEN_Z = ".PNBRQK", DE_Z = ["", "", "S", "L", "T", "D", "K"];
  const FIGURNAME = ["", "Bauer", "Springer", "L\xE4ufer", "Turm", "Dame", "K\xF6nig"];
  const MATT = 3e4;
  const VARIANTEN2 = {
    normal: { name: "Normal", kurz: "klassisches Schach", w: 8, h: 8, reihe: "RNBQKBNR" },
    s960: { name: "Schach 960", kurz: "Grundreihe gew\xFCrfelt", w: 8, h: 8, reihe: null },
    huegel: { name: "K\xF6nigsh\xFCgel", kurz: "K\xF6nig in die Mitte gewinnt", w: 8, h: 8, reihe: "RNBQKBNR", h\u00FCgel: true },
    drei: { name: "Drei-Schach", kurz: "dreimal Schach gewinnt", w: 8, h: 8, reihe: "RNBQKBNR", dreiSchach: true },
    mini: { name: "Mini 6\xD76", kurz: "kleines Brett, schnell", w: 6, h: 6, reihe: "RNQKNR", einzelschritt: true, ohneRochade: true, umw: [5, 4, 2] },
    atom: { name: "Atomschach", kurz: "Schlagen l\xE4sst es krachen", w: 8, h: 8, reihe: "RNBQKBNR", atom: true, ohneMaterial: true },
    raeuber: { name: "R\xE4uberschach", kurz: "Schlagzwang \u2013 wer alles verliert, gewinnt", w: 8, h: 8, reihe: "RNBQKBNR", r\u00E4uber: true, ohneRochade: true, ohneMaterial: true, umw: [5, 4, 3, 2, 6] },
    horde: {
      name: "Horde",
      kurz: "36 Bauern gegen ein Heer",
      w: 8,
      h: 8,
      reihe: "RNBQKBNR",
      horde: true,
      ohneMaterial: true,
      start: "rnbqkbnr/pppppppp/8/1PP2PP1/PPPPPPPP/PPPPPPPP/PPPPPPPP/PPPPPPPP w kq - 0 1"
    }
  };
  function reihe960(seed) {
    const r = mulberry32(seed), a = new Array(8).fill("");
    const frei = /* @__PURE__ */ __name(() => {
      const f2 = [];
      for (let i = 0; i < 8; i++) if (!a[i]) f2.push(i);
      return f2;
    }, "frei");
    a[2 * (r() * 4 | 0)] = "B";
    a[2 * (r() * 4 | 0) + 1] = "B";
    let f = frei();
    a[f[r() * 6 | 0]] = "Q";
    f = frei();
    a[f[r() * 5 | 0]] = "N";
    f = frei();
    a[f[r() * 4 | 0]] = "N";
    f = frei();
    a[f[0]] = "R";
    a[f[1]] = "K";
    a[f[2]] = "R";
    return a.join("");
  }
  __name(reihe960, "reihe960");
  const GEO = {};
  function geo(w, h) {
    const key = w + "x" + h;
    if (GEO[key]) return GEO[key];
    const n = w * h, spr = [], k\u00F6n = [], strahl = [], spiegel = new Int8Array(n);
    const SD = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
    const RD = [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [1, -1], [-1, -1], [-1, 1]];
    const drin = /* @__PURE__ */ __name((x, y) => x >= 0 && y >= 0 && x < w && y < h, "drin");
    for (let s = 0; s < n; s++) {
      const f = s % w, r = s / w | 0;
      spiegel[s] = (h - 1 - r) * w + f;
      spr.push(SD.filter(([a, b]) => drin(f + a, r + b)).map(([a, b]) => (r + b) * w + f + a));
      k\u00F6n.push(RD.filter(([a, b]) => drin(f + a, r + b)).map(([a, b]) => (r + b) * w + f + a));
      strahl.push(RD.map(([a, b]) => {
        const o = [];
        let x = f + a, y = r + b;
        while (drin(x, y)) {
          o.push(y * w + x);
          x += a;
          y += b;
        }
        return o;
      }));
    }
    const rng = mulberry32(6048452 + n), z = /* @__PURE__ */ __name(() => rng() * 4294967296 | 0, "z"), feld = /* @__PURE__ */ __name((k) => {
      const a = new Int32Array(k);
      for (let i = 0; i < k; i++) a[i] = z();
      return a;
    }, "feld");
    const g = { w, h, n, spr, k\u00F6n, strahl, spiegel, zLo: feld(16 * n), zHi: feld(16 * n), eLo: feld(n), eHi: feld(n), rLo: feld(4), rHi: feld(4), sLo: z(), sHi: z(), cLo: feld(8), cHi: feld(8) };
    const pst = [], pstE = new Int16Array(n), pstBE = new Int16Array(n), h\u00FCgel = new Uint8Array(n), hDist = new Int8Array(n);
    for (let t = 0; t <= 6; t++) pst.push(new Int16Array(n));
    for (let s = 0; s < n; s++) {
      const f = s % w, r = s / w | 0, mf = Math.abs(f - (w - 1) / 2), mr = Math.abs(r - (h - 1) / 2), md = Math.max(mf, mr), rel = r / (h - 1);
      pst[1][s] = Math.round(rel * 28 + (mf < 1 ? rel * 26 : mf < 2 ? rel * 10 : 0) - (r === 1 && mf < 1 ? 12 : 0));
      pstBE[s] = Math.round(rel * rel * 90);
      pst[2][s] = Math.round(22 - md * 14 - (r === 0 ? 10 : 0));
      pst[3][s] = Math.round(12 - md * 7 - (r === 0 ? 8 : 0));
      pst[4][s] = Math.round((r === h - 2 ? 14 : 0) + (mf < 1 ? 6 : 0));
      pst[5][s] = Math.round(4 - md * 3);
      pst[6][s] = Math.round((r === 0 ? 18 : -22 * r) + (mf > (w - 1) / 2 - 2 ? 14 : -6));
      pstE[s] = Math.round(26 - md * 16);
      h\u00FCgel[s] = mf < 1 && mr < 1 ? 1 : 0;
      hDist[s] = Math.max(Math.ceil(mf - 0.5), Math.ceil(mr - 0.5));
    }
    g.pst = pst;
    g.pstE = pstE;
    g.pstBE = pstBE;
    g.h\u00FCgel = h\u00FCgel;
    g.hDist = hDist;
    return GEO[key] = g;
  }
  __name(geo, "geo");
  const zVon2 = /* @__PURE__ */ __name((z) => z & 63, "zVon"), zNach2 = /* @__PURE__ */ __name((z) => z >> 6 & 63, "zNach"), zArt2 = /* @__PURE__ */ __name((z) => z >> 12 & 7, "zArt"), zUmw2 = /* @__PURE__ */ __name((z) => z >> 15 & 7, "zUmw");
  class Stellung2 {
    static {
      __name(this, "Stellung");
    }
    constructor(vname = "normal", seed = 1, leer = false) {
      const v = VARIANTEN2[vname];
      this.vname = vname;
      this.v = v;
      this.w = v.w;
      this.h = v.h;
      this.geo = geo(v.w, v.h);
      this.b = new Int8Array(this.geo.n);
      this.am = 0;
      this.re = [-1, -1, -1, -1];
      this.ep = -1;
      this.halb = 0;
      this.nr = 1;
      this.sch = [0, 0];
      this.kp = [-1, -1];
      this.lo = 0;
      this.hi = 0;
      this.verlauf = [];
      this.stapel = [];
      this.umw = v.umw || [5, 4, 3, 2];
      this.knall = [];
      if (leer) return;
      if (v.start) {
        const s = Stellung2.ausFEN(v.start, vname);
        this.b = s.b;
        this.re = s.re;
        this.kp = s.kp;
        this.grundreihe = v.reihe;
        this._schl\u00FCssel();
        this.verlauf = [this.key()];
        return;
      }
      const reihe = v.reihe || reihe960(seed), w = this.w, h = this.h;
      this.grundreihe = reihe;
      for (let f = 0; f < w; f++) {
        const t = FEN_Z.indexOf(reihe[f]);
        this.b[f] = t;
        this.b[w + f] = 1;
        this.b[(h - 2) * w + f] = 9;
        this.b[(h - 1) * w + f] = 8 | t;
      }
      this._fertig(true);
    }
    // nach dem Aufstellen: Könige suchen, Rochaderechte setzen, Schlüssel berechnen
    _fertig(rechte) {
      const w = this.w, n = this.geo.n;
      for (let s = 0; s < n; s++) if ((this.b[s] & 7) === 6) this.kp[this.b[s] >> 3] = s;
      if (rechte && !this.v.ohneRochade) for (let c = 0; c < 2; c++) {
        const k = this.kp[c], rang = k - k % w;
        for (let s = k + 1; s < rang + w; s++) if (this.b[s] === (c << 3 | 4)) this.re[c * 2] = s;
        for (let s = k - 1; s >= rang; s--) if (this.b[s] === (c << 3 | 4)) this.re[c * 2 + 1] = s;
      }
      this._schl\u00FCssel();
      this.verlauf = [this.key()];
    }
    _schl\u00FCssel() {
      const g = this.geo;
      let lo = 0, hi = 0;
      for (let s = 0; s < g.n; s++) {
        const p = this.b[s];
        if (p) {
          lo ^= g.zLo[p * g.n + s];
          hi ^= g.zHi[p * g.n + s];
        }
      }
      if (this.am) {
        lo ^= g.sLo;
        hi ^= g.sHi;
      }
      if (this.ep >= 0) {
        lo ^= g.eLo[this.ep];
        hi ^= g.eHi[this.ep];
      }
      for (let i = 0; i < 4; i++) if (this.re[i] >= 0) {
        lo ^= g.rLo[i];
        hi ^= g.rHi[i];
      }
      for (let c = 0; c < 2; c++) {
        const k = c * 4 + Math.min(3, this.sch[c]);
        lo ^= g.cLo[k];
        hi ^= g.cHi[k];
      }
      this.lo = lo;
      this.hi = hi;
    }
    key() {
      return (this.lo >>> 0) + (this.hi & 2097151) * 4294967296;
    }
    static ausFEN(fen, vname = "normal") {
      const st = new Stellung2(vname, 1, true), t = fen.trim().split(/\s+/), w = st.w, h = st.h, zeilen = t[0].split("/");
      for (let i = 0; i < h; i++) {
        let f = 0;
        for (const ch of zeilen[i]) {
          if (ch >= "0" && ch <= "9") f += +ch;
          else {
            const typ = FEN_Z.indexOf(ch.toUpperCase());
            st.b[(h - 1 - i) * w + f] = ch === ch.toUpperCase() ? typ : 8 | typ;
            f++;
          }
        }
      }
      st.am = t[1] === "b" ? 1 : 0;
      for (let s = 0; s < st.geo.n; s++) if ((st.b[s] & 7) === 6) st.kp[st.b[s] >> 3] = s;
      for (const ch of t[2] || "-") {
        if (ch === "-") continue;
        const c = ch === ch.toUpperCase() ? 0 : 1, k = st.kp[c], rang = k - k % w, u = ch.toUpperCase(), turm = c << 3 | 4;
        if (u === "K") {
          for (let s = k + 1; s < rang + w; s++) if (st.b[s] === turm) st.re[c * 2] = s;
        } else if (u === "Q") {
          for (let s = k - 1; s >= rang; s--) if (st.b[s] === turm) st.re[c * 2 + 1] = s;
        } else {
          const s = rang + u.charCodeAt(0) - 65;
          st.re[c * 2 + (s > k ? 0 : 1)] = s;
        }
      }
      st.ep = t[3] && t[3] !== "-" ? t[3].charCodeAt(0) - 97 + (+t[3].slice(1) - 1) * w : -1;
      st.halb = +(t[4] || 0);
      st.nr = +(t[5] || 1);
      if (t[6]) {
        const m = t[6].split("+");
        st.sch = [+m[0] || 0, +m[1] || 0];
      }
      st._schl\u00FCssel();
      st.verlauf = [st.key()];
      return st;
    }
    fen() {
      const w = this.w, h = this.h;
      let s = "";
      for (let r = h - 1; r >= 0; r--) {
        let leer = 0;
        for (let f = 0; f < w; f++) {
          const p = this.b[r * w + f];
          if (!p) leer++;
          else {
            if (leer) {
              s += leer;
              leer = 0;
            }
            const ch = FEN_Z[p & 7];
            s += p >> 3 ? ch.toLowerCase() : ch;
          }
        }
        if (leer) s += leer;
        if (r) s += "/";
      }
      let ro = "";
      for (let i = 0; i < 4; i++) if (this.re[i] >= 0 && this.kp[i >> 1] >= 0) {
        const c = i >> 1, k = this.kp[c], rang = k - k % w, t = this.re[i];
        let aussen = true;
        if (i & 1) {
          for (let x = rang; x < t; x++) if (this.b[x] === (c << 3 | 4)) aussen = false;
        } else {
          for (let x = t + 1; x < rang + w; x++) if (this.b[x] === (c << 3 | 4)) aussen = false;
        }
        const ch = aussen ? i & 1 ? "Q" : "K" : String.fromCharCode(65 + t % w);
        ro += c ? ch.toLowerCase() : ch;
      }
      return [s, this.am ? "b" : "w", ro || "-", this.ep >= 0 ? this.feldName(this.ep) : "-", this.halb, this.nr].join(" ") + (this.v.dreiSchach ? " " + this.sch[0] + "+" + this.sch[1] : "");
    }
    feldName(s) {
      return "abcdefgh"[s % this.w] + ((s / this.w | 0) + 1);
    }
    // Wird das Feld von der Farbe „von“ angegriffen?
    angegriffen(s, von) {
      const b = this.b, g = this.geo, w = this.w, f = s % w, q = von << 3;
      const br = von ? s + w : s - w;
      if (br >= 0 && br < g.n) {
        if (f > 0 && b[br - 1] === (q | 1)) return true;
        if (f < w - 1 && b[br + 1] === (q | 1)) return true;
      }
      let a = g.spr[s];
      for (let i = 0; i < a.length; i++) if (b[a[i]] === (q | 2)) return true;
      a = g.k\u00F6n[s];
      for (let i = 0; i < a.length; i++) if (b[a[i]] === (q | 6)) return true;
      const st = g.strahl[s];
      for (let d = 0; d < 8; d++) {
        const r = st[d], x = d < 4 ? 4 : 3;
        for (let i = 0; i < r.length; i++) {
          const p = b[r[i]];
          if (p) {
            if (p === (q | x) || p === (q | 5)) return true;
            break;
          }
        }
      }
      return false;
    }
    // Steht der König der Farbe c im Schach? (Räuberschach kennt kein Schach, die Horde hat keinen König,
    // im Atomschach schützt die Nähe zum gegnerischen König)
    schachF\u00FCr(c) {
      const k = this.kp[c], v = this.v;
      if (v.r\u00E4uber || k < 0) return false;
      if (v.atom) {
        const g = this.kp[c ^ 1];
        if (g < 0 || this.geo.k\u00F6n[k].includes(g)) return false;
      }
      return this.angegriffen(k, c ^ 1);
    }
    imSchach() {
      return this.schachF\u00FCr(this.am);
    }
    // nach einem Zug von „me“: war er verboten?
    illegal(me) {
      return this.v.atom && this.kp[me] < 0 || this.schachF\u00FCr(me);
    }
    // Ende durch eine Sonderregel der Variante, sonst null
    vorbei() {
      const me = this.am, v = this.v;
      if (v.h\u00FCgel && this.aufH\u00FCgel(me ^ 1)) return { sieger: me ^ 1, grund: "h\xFCgel" };
      if (v.dreiSchach && this.sch[me ^ 1] >= 3) return { sieger: me ^ 1, grund: "dreischach" };
      if (v.atom && this.kp[me] < 0) return { sieger: me ^ 1, grund: "atom" };
      if (v.horde && me === 0) {
        const b = this.b;
        let da = false;
        for (let s = 0; s < b.length; s++) if (b[s] && !(b[s] >> 3)) {
          da = true;
          break;
        }
        if (!da) return { sieger: 1, grund: "horde" };
      }
      return null;
    }
    aufH\u00FCgel(c) {
      return this.geo.h\u00FCgel[this.kp[c]] === 1;
    }
    figuren(c) {
      const b = this.b;
      for (let s = 0; s < b.length; s++) {
        const p = b[s];
        if (p && p >> 3 === c && (p & 7) > 1 && (p & 7) < 6) return true;
      }
      return false;
    }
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
        const p = b[s];
        if (!p || p >> 3 !== me) continue;
        const t = p & 7;
        if (t === 1) {
          const vor = me ? s - w : s + w, rang = s / w | 0, f = s % w, um = (vor / w | 0) === (me ? 0 : h - 1);
          if (b[vor] === 0) {
            if (um) {
              for (let i = 0; i < umw.length; i++) out.push(s | vor << 6 | umw[i] << 15);
            } else if (!nurSchlag) {
              out.push(s | vor << 6);
              if (!this.v.einzelschritt && (rang === (me ? h - 2 : 1) || this.v.horde && !me && rang === 0)) {
                const v2 = me ? vor - w : vor + w;
                if (b[v2] === 0) out.push(s | v2 << 6 | 1 << 12);
              }
            }
          }
          for (let df = -1; df <= 1; df += 2) {
            if (f + df < 0 || f + df >= w) continue;
            const z = vor + df, q = b[z];
            if (q) {
              if (q >> 3 !== me) {
                if (um) {
                  for (let i = 0; i < umw.length; i++) out.push(s | z << 6 | umw[i] << 15);
                } else out.push(s | z << 6);
              }
            } else if (z === this.ep) out.push(s | z << 6 | 2 << 12);
          }
        } else if (t === 2 || t === 6) {
          const a = t === 2 ? g.spr[s] : g.k\u00F6n[s];
          for (let i = 0; i < a.length; i++) {
            const q = b[a[i]];
            if (!q) {
              if (!nurSchlag) out.push(s | a[i] << 6);
            } else if (q >> 3 !== me && !(t === 6 && this.v.atom)) out.push(s | a[i] << 6);
          }
        } else {
          const st = g.strahl[s], d0 = t === 3 ? 4 : 0, d1 = t === 4 ? 4 : 8;
          for (let d = d0; d < d1; d++) {
            const r = st[d];
            for (let i = 0; i < r.length; i++) {
              const z = r[i], q = b[z];
              if (!q) {
                if (!nurSchlag) out.push(s | z << 6);
              } else {
                if (q >> 3 !== me) out.push(s | z << 6);
                break;
              }
            }
          }
        }
      }
      if (!nurSchlag) {
        for (let i = me * 2; i < me * 2 + 2; i++) if (this.re[i] >= 0 && this.kp[me] >= 0 && this._rochadeOk(i)) out.push(this.kp[me] | this.re[i] << 6 | 3 + (i & 1) << 12);
      }
      if (this.v.r\u00E4uber) {
        const sch = out.filter((z) => this.istSchlag(z));
        return sch.length ? sch : nurSchlag ? [] : out;
      }
      return out;
    }
    z\u00FCge() {
      const me = this.am, out = [];
      for (const z of this.pseudo(false)) {
        this.ziehe(z);
        if (!this.illegal(me)) out.push(z);
        this.zur\u00FCck();
      }
      return out;
    }
    ziehe(z) {
      const von = z & 63, nach = z >> 6 & 63, fl = z >> 12 & 7, um = z >> 15 & 7;
      const b = this.b, g = this.geo, n = g.n, w = this.w, me = this.am, p = b[von], re = this.re;
      let ges = fl >= 3 ? 0 : b[nach], lo = this.lo, hi = this.hi;
      this.stapel.push(z, ges, this.ep, re[0], re[1], re[2], re[3], this.halb, lo, hi, this.sch[0], this.sch[1]);
      if (this.ep >= 0) {
        lo ^= g.eLo[this.ep];
        hi ^= g.eHi[this.ep];
        this.ep = -1;
      }
      if (fl >= 3) {
        const rang = von - von % w, kz = rang + (fl === 3 ? w - 2 : 2), tz = rang + (fl === 3 ? w - 3 : 3), t = b[nach];
        lo ^= g.zLo[p * n + von] ^ g.zLo[t * n + nach] ^ g.zLo[p * n + kz] ^ g.zLo[t * n + tz];
        hi ^= g.zHi[p * n + von] ^ g.zHi[t * n + nach] ^ g.zHi[p * n + kz] ^ g.zHi[t * n + tz];
        b[von] = 0;
        b[nach] = 0;
        b[kz] = p;
        b[tz] = t;
        this.kp[me] = kz;
        this.halb++;
      } else {
        if (ges) {
          lo ^= g.zLo[ges * n + nach];
          hi ^= g.zHi[ges * n + nach];
        }
        if (fl === 2) {
          const gs = me ? nach + w : nach - w, gp = b[gs];
          lo ^= g.zLo[gp * n + gs];
          hi ^= g.zHi[gp * n + gs];
          b[gs] = 0;
        }
        const neu = um ? me << 3 | um : p;
        lo ^= g.zLo[p * n + von] ^ g.zLo[neu * n + nach];
        hi ^= g.zHi[p * n + von] ^ g.zHi[neu * n + nach];
        b[von] = 0;
        b[nach] = neu;
        if ((p & 7) === 6) this.kp[me] = nach;
        if (fl === 1) {
          this.ep = von + nach >> 1;
          lo ^= g.eLo[this.ep];
          hi ^= g.eHi[this.ep];
        }
        this.halb = (p & 7) === 1 || ges ? 0 : this.halb + 1;
      }
      if (this.v.atom) {
        const x = [];
        if (ges || fl === 2) for (const s of [nach].concat(g.k\u00F6n[nach])) {
          const q = b[s];
          if (q && (s === nach || (q & 7) !== 1)) {
            x.push(s, q);
            lo ^= g.zLo[q * n + s];
            hi ^= g.zHi[q * n + s];
            b[s] = 0;
            if ((q & 7) === 6) this.kp[q >> 3] = -1;
          }
        }
        this.knall.push(x);
      }
      const k\u00F6n = (p & 7) === 6;
      for (let i = 0; i < 4; i++) if (re[i] >= 0 && (k\u00F6n && i >> 1 === me || re[i] === von || re[i] === nach || b[re[i]] !== (i >> 1 << 3 | 4))) {
        lo ^= g.rLo[i];
        hi ^= g.rHi[i];
        re[i] = -1;
      }
      this.am = me ^ 1;
      lo ^= g.sLo;
      hi ^= g.sHi;
      if (me) this.nr++;
      if (this.v.dreiSchach && this.sch[me] < 3 && this.angegriffen(this.kp[me ^ 1], me)) {
        const k = me * 4 + this.sch[me];
        lo ^= g.cLo[k] ^ g.cLo[k + 1];
        hi ^= g.cHi[k] ^ g.cHi[k + 1];
        this.sch[me]++;
      }
      this.lo = lo;
      this.hi = hi;
      this.verlauf.push((lo >>> 0) + (hi & 2097151) * 4294967296);
    }
    zur\u00FCck() {
      const s = this.stapel, b = this.b, w = this.w;
      if (this.v.atom) {
        const x = this.knall.pop();
        for (let i = 0; i < x.length; i += 2) {
          b[x[i]] = x[i + 1];
          if ((x[i + 1] & 7) === 6) this.kp[x[i + 1] >> 3] = x[i];
        }
      }
      this.sch[1] = s.pop();
      this.sch[0] = s.pop();
      this.hi = s.pop();
      this.lo = s.pop();
      this.halb = s.pop();
      this.re[3] = s.pop();
      this.re[2] = s.pop();
      this.re[1] = s.pop();
      this.re[0] = s.pop();
      this.ep = s.pop();
      const ges = s.pop(), z = s.pop(), von = z & 63, nach = z >> 6 & 63, fl = z >> 12 & 7, um = z >> 15 & 7;
      const me = this.am ^ 1;
      this.am = me;
      if (me) this.nr--;
      this.verlauf.pop();
      if (fl >= 3) {
        const rang = von - von % w, kz = rang + (fl === 3 ? w - 2 : 2), tz = rang + (fl === 3 ? w - 3 : 3), k = b[kz], t = b[tz];
        b[kz] = 0;
        b[tz] = 0;
        b[von] = k;
        b[nach] = t;
        this.kp[me] = von;
        return;
      }
      const p = um ? me << 3 | 1 : b[nach];
      b[von] = p;
      b[nach] = ges;
      if (fl === 2) b[me ? nach + w : nach - w] = (me ^ 1) << 3 | 1;
      if ((p & 7) === 6) this.kp[me] = von;
    }
    // „Aussetzen“ für die Suche
    ziehNull() {
      const g = this.geo;
      this.stapel.push(this.ep, this.lo, this.hi);
      if (this.ep >= 0) {
        this.lo ^= g.eLo[this.ep];
        this.hi ^= g.eHi[this.ep];
        this.ep = -1;
      }
      this.am ^= 1;
      this.lo ^= g.sLo;
      this.hi ^= g.sHi;
      this.verlauf.push(this.key());
    }
    zur\u00FCckNull() {
      const s = this.stapel;
      this.hi = s.pop();
      this.lo = s.pop();
      this.ep = s.pop();
      this.am ^= 1;
      this.verlauf.pop();
    }
    wiederholungen() {
      const v = this.verlauf, k = v[v.length - 1];
      let c = 0;
      for (let i = v.length - 1; i >= 0 && i >= v.length - 1 - this.halb; i -= 2) if (v[i] === k) c++;
      return c;
    }
    zuWenig() {
      let klein = 0;
      const b = this.b;
      for (let s = 0; s < b.length; s++) {
        const t = b[s] & 7;
        if (t === 1 || t === 4 || t === 5) return false;
        if (t === 2 || t === 3) klein++;
      }
      return klein <= 1;
    }
    // null solange gespielt wird, sonst { sieger: 0 Weiß | 1 Schwarz | -1 Remis, grund }
    ergebnis() {
      const me = this.am;
      const vb = this.vorbei();
      if (vb) return vb;
      if (!this.z\u00FCge().length) return this.v.r\u00E4uber ? { sieger: me, grund: "r\xE4uber" } : this.imSchach() ? { sieger: me ^ 1, grund: "matt" } : { sieger: -1, grund: "patt" };
      if (this.wiederholungen() >= 3) return { sieger: -1, grund: "wiederholung" };
      if (this.halb >= 100) return { sieger: -1, grund: "50" };
      if (!this.v.h\u00FCgel && !this.v.dreiSchach && !this.v.ohneMaterial && this.zuWenig()) return { sieger: -1, grund: "material" };
      return null;
    }
    istSchlag(z) {
      const fl = z >> 12 & 7;
      return fl === 2 || fl < 3 && this.b[z >> 6 & 63] !== 0;
    }
    // Feld, auf das man tippt, um den Zug zu machen (bei Rochade das Zielfeld des Königs, wenn er weit genug läuft)
    tippFeld(z) {
      const fl = zArt2(z);
      if (fl < 3) return zNach2(z);
      const von = zVon2(z), rang = von - von % this.w, kz = rang + (fl === 3 ? this.w - 2 : 2);
      return Math.abs(kz - von) >= 2 && this.b[kz] === 0 ? kz : zNach2(z);
    }
    // Wo König und Turm nach einer Rochade stehen
    rochadeZiele(z) {
      const von = zVon2(z), rang = von - von % this.w, kurz = zArt2(z) === 3;
      return { kz: rang + (kurz ? this.w - 2 : 2), tz: rang + (kurz ? this.w - 3 : 3) };
    }
    // Deutsche Kurzschrift, vor dem Zug aufrufen
    notation(z) {
      const von = zVon2(z), nach = zNach2(z), fl = zArt2(z), um = zUmw2(z), t = this.b[von] & 7;
      let s;
      if (fl >= 3) s = fl === 3 ? "0-0" : "0-0-0";
      else {
        const schlag = this.istSchlag(z);
        s = DE_Z[t];
        if (t === 1) {
          if (schlag) s += this.feldName(von)[0];
        } else if (t !== 6) {
          const andere = this.z\u00FCge().filter((o) => o !== z && zNach2(o) === nach && zArt2(o) < 3 && this.b[zVon2(o)] === this.b[von]);
          if (andere.length) s += andere.some((o) => zVon2(o) % this.w === von % this.w) ? andere.some((o) => (zVon2(o) / this.w | 0) === (von / this.w | 0)) ? this.feldName(von) : this.feldName(von)[1] : this.feldName(von)[0];
        }
        s += (schlag ? "x" : "") + this.feldName(nach) + (um ? "=" + DE_Z[um] : "");
      }
      this.ziehe(z);
      const e = this.ergebnis();
      if (e && e.sieger >= 0) s += "#";
      else if (this.imSchach()) s += "+";
      this.zur\u00FCck();
      return s;
    }
    kopie() {
      const st = Stellung2.ausFEN(this.fen(), this.vname);
      st.grundreihe = this.grundreihe;
      return st;
    }
  }
  function z\u00E4hle(st, tiefe) {
    if (tiefe === 0) return 1;
    const zs = st.z\u00FCge();
    if (tiefe === 1) return zs.length;
    let n = 0;
    for (const z of zs) {
      st.ziehe(z);
      n += z\u00E4hle(st, tiefe - 1);
      st.zur\u00FCck();
    }
    return n;
  }
  __name(z\u00E4hle, "z\xE4hle");
  const PHASE = [0, 0, 1, 1, 2, 4, 0], W3 = [0, 130, 480, 0];
  function bewerte(st) {
    const g = st.geo, b = st.b, n = g.n, sp = g.spiegel, pst = g.pst;
    let mg = 0, eg = 0, ph = 0, l0 = 0, l1 = 0;
    for (let s = 0; s < n; s++) {
      const p = b[s];
      if (!p) continue;
      const t = p & 7, c = p >> 3, i = c ? sp[s] : s, a = WERT[t] + pst[t][i], e = WERT[t] + (t === 6 ? g.pstE[i] : t === 1 ? g.pstBE[i] : pst[t][i]);
      ph += PHASE[t];
      if (c) {
        mg -= a;
        eg -= e;
        if (t === 3) l1++;
      } else {
        mg += a;
        eg += e;
        if (t === 3) l0++;
      }
    }
    if (l0 >= 2) {
      mg += 30;
      eg += 40;
    }
    if (l1 >= 2) {
      mg -= 30;
      eg -= 40;
    }
    const voll = n === 64 ? 24 : 16, k = Math.min(ph, voll) / voll;
    let wert = mg * k + eg * (1 - k);
    if (st.v.h\u00FCgel) wert += (g.hDist[st.kp[1]] - g.hDist[st.kp[0]]) * 45 * (1.2 - k);
    if (st.v.dreiSchach) wert += W3[st.sch[0]] - W3[st.sch[1]];
    if (st.v.r\u00E4uber) {
      wert = 0;
      for (let s = 0; s < n; s++) if (b[s]) wert += b[s] >> 3 ? 100 : -100;
    }
    return ((st.am ? -wert : wert) | 0) + 8;
  }
  __name(bewerte, "bewerte");
  const STUFEN = [
    { tiefe: 1, knoten: 300, fehler: 0.55 },
    { tiefe: 1, knoten: 600, fehler: 0.35 },
    { tiefe: 2, knoten: 1500, fehler: 0.24 },
    { tiefe: 2, knoten: 3e3, fehler: 0.15 },
    { tiefe: 3, knoten: 8e3, fehler: 0.09 },
    { tiefe: 3, knoten: 16e3, fehler: 0.05 },
    { tiefe: 4, knoten: 4e4, fehler: 0.02 },
    { tiefe: 5, knoten: 1e5, fehler: 0 },
    { tiefe: 6, knoten: 25e4, fehler: 0 },
    { tiefe: 9, knoten: 6e5, fehler: 0 }
  ];
  class Rechner {
    static {
      __name(this, "Rechner");
    }
    constructor(bits = 17) {
      const k = 1 << bits;
      this.maske = k - 1;
      this.tLo = new Int32Array(k);
      this.tHi = new Int32Array(k);
      this.tZug = new Int32Array(k);
      this.tWert = new Int16Array(k);
      this.tTiefe = new Int8Array(k);
      this.tArt = new Int8Array(k);
      this.hist = new Int32Array(16 * 64);
      this.killer = new Int32Array(128);
    }
    // opt: { tiefe, knoten, ohneNull, streuung } → { zug, wert, tiefe, knoten, pv, kandidaten }
    suche(st, opt) {
      this.st = st;
      this.knoten = 0;
      this.grenze = opt.knoten || 1e9;
      this.stop = false;
      this.ohneNull = !!opt.ohneNull;
      this.hist.fill(0);
      this.killer.fill(0);
      const wurzel = st.z\u00FCge(), streu = opt.streuung || 0, me = st.am;
      if (!wurzel.length) return { zug: 0, wert: st.v.r\u00E4uber ? MATT : st.imSchach() ? -MATT : 0, tiefe: 0, knoten: 0, pv: [], kandidaten: [] };
      let best = wurzel[0], wert = -MATT, erreicht = 0, kandidaten = [best];
      for (let d = 1; d <= opt.tiefe; d++) {
        let b = 0, w = -MATT - 1;
        const werte = [];
        for (let i2 = 0; i2 < wurzel.length; i2++) {
          const z = wurzel[i2];
          st.ziehe(z);
          const x = -this._ab(d - 1, -MATT - 1, -(w - streu - 1), 1, true);
          st.zur\u00FCck();
          if (this.stop) break;
          werte.push(x);
          if (x > w) {
            w = x;
            b = z;
          }
        }
        if (this.stop) {
          if (werte.length) {
            best = b;
            wert = w;
            kandidaten = [b];
          }
          break;
        }
        best = b;
        wert = w;
        erreicht = d;
        kandidaten = wurzel.filter((z, i2) => werte[i2] >= w - streu);
        const i = wurzel.indexOf(b);
        wurzel.splice(i, 1);
        wurzel.unshift(b);
        if (w > MATT - 500 || w < -MATT + 500) {
          if (d >= MATT - Math.abs(w)) break;
        }
      }
      const pv = [best];
      st.ziehe(best);
      let tiefe = 1;
      while (tiefe < 12) {
        const i = st.lo & this.maske;
        if (this.tLo[i] !== st.lo || this.tHi[i] !== st.hi || st.ergebnis()) break;
        const z = this.tZug[i];
        if (!z || !st.z\u00FCge().includes(z)) break;
        pv.push(z);
        st.ziehe(z);
        tiefe++;
      }
      while (tiefe-- > 0) st.zur\u00FCck();
      return { zug: best, wert, tiefe: erreicht, knoten: this.knoten, pv, kandidaten };
    }
    _ab(tiefe, alpha, beta, ply, darfNull) {
      const st = this.st;
      if (++this.knoten > this.grenze) {
        this.stop = true;
        return 0;
      }
      const v = st.v, me = st.am;
      const vb = st.vorbei();
      if (vb) return vb.sieger === me ? MATT - ply : -(MATT - ply);
      if (st.halb >= 100 || st.wiederholungen() >= 2) return 0;
      const imSchach = st.imSchach();
      if (imSchach) tiefe++;
      if (tiefe <= 0) return this._ruhe(alpha, beta, ply);
      const lo = st.lo, hi = st.hi, ti = lo & this.maske;
      let ttZug = 0;
      if (this.tLo[ti] === lo && this.tHi[ti] === hi) {
        ttZug = this.tZug[ti];
        if (this.tTiefe[ti] >= tiefe) {
          let w = this.tWert[ti];
          if (w > MATT - 500) w -= ply;
          else if (w < -MATT + 500) w += ply;
          const art = this.tArt[ti];
          if (art === 0 || art === 1 && w >= beta || art === 2 && w <= alpha) return w;
        }
      }
      if (darfNull && !this.ohneNull && !v.r\u00E4uber && !imSchach && tiefe >= 3 && beta < MATT - 500 && st.figuren(me)) {
        st.ziehNull();
        const w = -this._ab(tiefe - 3, -beta, -beta + 1, ply + 1, false);
        st.zur\u00FCckNull();
        if (this.stop) return 0;
        if (w >= beta && w < MATT - 500) return beta;
      }
      const zs = st.pseudo(false), n = zs.length, pkt = new Int32Array(n), b = st.b, k1 = this.killer[ply * 2], k2 = this.killer[ply * 2 + 1];
      for (let i = 0; i < n; i++) {
        const z = zs[i], nach = z >> 6 & 63, fl = z >> 12 & 7, p = b[z & 63];
        pkt[i] = z === ttZug ? 1e7 : fl === 2 ? 101e3 : fl < 3 && b[nach] ? 1e5 + WERT[b[nach] & 7] * 10 - (p & 7) : z >> 15 ? 9e4 : z === k1 ? 8e4 : z === k2 ? 79e3 : this.hist[p * 64 + nach];
      }
      const alpha0 = alpha;
      let best = -MATT - 1, bz = 0, legal = 0;
      for (let i = 0; i < n; i++) {
        let m = i;
        for (let j = i + 1; j < n; j++) if (pkt[j] > pkt[m]) m = j;
        const z = zs[m];
        zs[m] = zs[i];
        zs[i] = z;
        const pz = pkt[m];
        pkt[m] = pkt[i];
        pkt[i] = pz;
        const ruhig = pz < 9e4 || pz === 1e7 && !st.istSchlag(z) && !(z >> 15), p = b[z & 63];
        st.ziehe(z);
        if (st.illegal(me)) {
          st.zur\u00FCck();
          continue;
        }
        legal++;
        let w;
        if (tiefe >= 3 && legal > 4 && ruhig && !imSchach) {
          w = -this._ab(tiefe - 2, -alpha - 1, -alpha, ply + 1, true);
          if (w > alpha && !this.stop) w = -this._ab(tiefe - 1, -beta, -alpha, ply + 1, true);
        } else w = -this._ab(tiefe - 1, -beta, -alpha, ply + 1, true);
        st.zur\u00FCck();
        if (this.stop) return 0;
        if (w > best) {
          best = w;
          bz = z;
          if (w > alpha) {
            alpha = w;
            if (alpha >= beta) {
              if (ruhig) {
                if (this.killer[ply * 2] !== z) {
                  this.killer[ply * 2 + 1] = this.killer[ply * 2];
                  this.killer[ply * 2] = z;
                }
                const h = p * 64 + (z >> 6 & 63);
                this.hist[h] = Math.min(7e4, this.hist[h] + tiefe * tiefe);
              }
              break;
            }
          }
        }
      }
      if (!legal) return v.r\u00E4uber ? MATT - ply : imSchach ? -(MATT - ply) : 0;
      this.tLo[ti] = lo;
      this.tHi[ti] = hi;
      this.tZug[ti] = bz;
      this.tTiefe[ti] = tiefe;
      this.tArt[ti] = best <= alpha0 ? 2 : best >= beta ? 1 : 0;
      this.tWert[ti] = best > MATT - 500 ? best + ply : best < -MATT + 500 ? best - ply : best;
      return best;
    }
    _ruhe(alpha, beta, ply) {
      const st = this.st, me = st.am;
      if (++this.knoten > this.grenze) {
        this.stop = true;
        return 0;
      }
      const vb = st.vorbei();
      if (vb) return vb.sieger === me ? MATT - ply : -(MATT - ply);
      const zs = st.pseudo(true), n = zs.length, b = st.b, pkt = new Int32Array(n), zwang = st.v.r\u00E4uber && n > 0;
      const stand = bewerte(st);
      if (!zwang) {
        if (stand >= beta || ply > 60) return stand;
        if (stand > alpha) alpha = stand;
      } else if (ply > 60) return stand;
      for (let i = 0; i < n; i++) {
        const z = zs[i];
        pkt[i] = WERT[b[z >> 6 & 63] & 7] * 10 - (b[z & 63] & 7) + (z >> 15 === 5 ? 9e3 : 0);
      }
      let best = zwang ? -MATT - 1 : stand;
      for (let i = 0; i < n; i++) {
        let m = i;
        for (let j = i + 1; j < n; j++) if (pkt[j] > pkt[m]) m = j;
        const z = zs[m];
        zs[m] = zs[i];
        zs[i] = z;
        pkt[m] = pkt[i];
        const um = z >> 15 & 7;
        if (um && um !== 5 && !zwang) continue;
        st.ziehe(z);
        if (st.illegal(me)) {
          st.zur\u00FCck();
          continue;
        }
        const w = -this._ruhe(-beta, -alpha, ply + 1);
        st.zur\u00FCck();
        if (this.stop) return 0;
        if (w > best) {
          best = w;
          if (w > alpha) {
            alpha = w;
            if (alpha >= beta) break;
          }
        }
      }
      return best < -MATT ? stand : best;
    }
    // Zug für eine Spielstufe; rng entscheidet über Zufallszüge und die Abwechslung in der Eröffnung
    w\u00E4hle(st, stufe, rng) {
      const S = STUFEN[Math.max(1, Math.min(10, stufe)) - 1], zs = st.z\u00FCge();
      if (!zs.length) return 0;
      if (rng() < S.fehler) return zs[rng() * zs.length | 0];
      const r = this.suche(st, { tiefe: S.tiefe, knoten: S.knoten, streuung: st.nr <= 5 ? 25 : 0 });
      const k = r.kandidaten.filter((z) => !zUmw2(z) || zUmw2(z) === st.umw[0] || !r.kandidaten.includes(z & 32767 | st.umw[0] << 15));
      return k.length > 1 ? k[rng() * k.length | 0] : k[0] || r.zug;
    }
  }
  function baueStellung2(m) {
    const st = m.fen ? Stellung2.ausFEN(m.fen, m.vname) : new Stellung2(m.vname, m.seed);
    for (const z of m.z\u00FCge || []) st.ziehe(z);
    return st;
  }
  __name(baueStellung2, "baueStellung");
  const mattIn = /* @__PURE__ */ __name((w) => MATT - Math.abs(w) + 1 >> 1, "mattIn");
  function material(st, c) {
    let m = 0;
    const b = st.b;
    for (let s = 0; s < b.length; s++) if (b[s]) m += b[s] >> 3 === c ? WERT[b[s] & 7] : -WERT[b[s] & 7];
    return m;
  }
  __name(material, "material");
  function folgeAuswerten(st, pv, r) {
    const c = st.am, vorher = [[0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0]], nachher = [[0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0]];
    const z\u00E4hl = /* @__PURE__ */ __name((ziel) => {
      const b = st.b;
      for (let s = 0; s < b.length; s++) if (b[s]) ziel[b[s] >> 3][b[s] & 7]++;
    }, "z\xE4hl");
    z\u00E4hl(vorher);
    let n = 0;
    for (const z of pv) {
      if (st.ergebnis() || !st.z\u00FCge().includes(z)) break;
      st.ziehe(z);
      n++;
    }
    for (let i = 0; i < 8 && !st.ergebnis(); i++) {
      const x = r.suche(st, { tiefe: 1, knoten: 4e3 });
      if (!x.zug || !st.istSchlag(x.zug)) break;
      st.ziehe(x.zug);
      n++;
    }
    z\u00E4hl(nachher);
    const mat = material(st, c);
    while (n-- > 0) st.zur\u00FCck();
    const verlust = /* @__PURE__ */ __name((f) => {
      const o = [];
      for (let t = 5; t >= 1; t--) {
        let k = vorher[f][t] - nachher[f][t];
        if (t === 1 && nachher[f][5] > vorher[f][5]) k -= nachher[f][5] - vorher[f][5];
        for (; k > 0; k--) o.push(t);
      }
      return o;
    }, "verlust");
    return { mat: mat - material(st, c), eigene: verlust(c), fremde: verlust(c ^ 1) };
  }
  __name(folgeAuswerten, "folgeAuswerten");
  const ZAHLWORT = ["", "", "zwei", "drei", "vier", "f\xFCnf", "sechs", "sieben", "acht"];
  const EINE = ["", "einen Bauern", "einen Springer", "einen L\xE4ufer", "einen Turm", "die Dame"], MEHRERE = ["", "Bauern", "Springer", "L\xE4ufer", "T\xFCrme", "Damen"];
  function aufz\u00E4hlung(l) {
    const n = [0, 0, 0, 0, 0, 0];
    for (const t of l) n[t]++;
    const o = [];
    for (let t = 5; t >= 1; t--) if (n[t] === 1) o.push(EINE[t]);
    else if (n[t] > 1) o.push(ZAHLWORT[n[t]] + " " + MEHRERE[t]);
    return o.length > 1 ? o.slice(0, -1).join(", ") + " und " + o[o.length - 1] : o[0];
  }
  __name(aufz\u00E4hlung, "aufz\xE4hlung");
  function analysiere(m, melde) {
    const st = baueStellung2({ vname: m.vname, seed: m.seed, fen: m.fen }), r = new Rechner(17), liste = [], N = m.knoten || 3e4, T = m.tiefe || 10;
    for (let i = 0; i < m.z\u00FCge.length; i++) {
      const z = m.z\u00FCge[i];
      if (m.farbe < 0 || st.am === m.farbe) liste.push(bewerteZug(st, z, r, N, T, i));
      st.ziehe(z);
      if (melde) melde((i + 1) / m.z\u00FCge.length);
    }
    return liste;
  }
  __name(analysiere, "analysiere");
  function bewerteZug(st, z, r, N, T, i) {
    const best = r.suche(st, { tiefe: T, knoten: N }), e = { i, farbe: st.am, zug: z, text: st.notation(z), best: best.zug, bestText: st.notation(best.zug), wertBest: best.wert, wertGespielt: best.wert, verlust: 0, satz: "", besser: "" };
    if (best.zug !== z) {
      let pvG = [z];
      st.ziehe(z);
      const erg = st.ergebnis();
      if (erg) e.wertGespielt = erg.sieger < 0 ? 0 : erg.sieger === (st.am ^ 1) ? MATT - 1 : -MATT + 1;
      else {
        const g = r.suche(st, { tiefe: T, knoten: N });
        e.wertGespielt = -g.wert;
        pvG = [z].concat(g.pv);
      }
      st.zur\u00FCck();
      e.verlust = Math.max(0, e.wertBest - e.wertGespielt);
      if (e.verlust >= 50) {
        const a = folgeAuswerten(st, pvG, r), b = folgeAuswerten(st, best.pv, r);
        if (e.wertGespielt < -MATT + 500) {
          const k = mattIn(e.wertGespielt);
          e.satz = k <= 1 ? "Danach ist es sofort Matt." : "Danach kann der Gegner in " + k + " Z\xFCgen matt setzen.";
        } else if (a.eigene.length && a.mat <= -80) e.satz = "Das kostet " + aufz\u00E4hlung(a.eigene) + (a.fremde.length ? " \u2013 zur\xFCck gibt es nur " + aufz\u00E4hlung(a.fremde) + "." : ".");
        else if (e.wertBest > MATT - 500) e.satz = "Hier war mehr drin.";
        else if (b.mat >= 80 && b.fremde.length) e.satz = "Hier wurde eine Gelegenheit verpasst.";
        else e.satz = "Danach steht die Stellung schlechter.";
        if (e.wertBest > MATT - 500) {
          const k = mattIn(e.wertBest);
          e.besser = k <= 1 ? "Mit " + e.bestText + " war sofort Matt." : "Mit " + e.bestText + " war Matt in " + k + " Z\xFCgen m\xF6glich.";
        } else if (b.mat >= 80 && b.fremde.length) e.besser = "Besser war " + e.bestText + ": Das gewinnt " + aufz\u00E4hlung(b.fremde) + (b.eigene.length ? " f\xFCr " + aufz\u00E4hlung(b.eigene) : "") + ".";
        else e.besser = "Besser war " + e.bestText + ".";
        e.sa = e.wertGespielt < -MATT + 500 ? ["matt", mattIn(e.wertGespielt)] : a.eigene.length && a.mat <= -80 ? ["kostet", a.eigene, a.fremde] : e.wertBest > MATT - 500 ? ["mehr"] : b.mat >= 80 && b.fremde.length ? ["verpasst"] : ["schlechter"];
        e.ba = e.wertBest > MATT - 500 ? ["matt", mattIn(e.wertBest)] : b.mat >= 80 && b.fremde.length ? ["gewinnt", b.fremde, b.eigene] : ["besser"];
      }
    }
    e.note = e.verlust >= 300 ? 3 : e.verlust >= 120 ? 2 : e.verlust >= 50 ? 1 : 0;
    return e;
  }
  __name(bewerteZug, "bewerteZug");
  function empfehle(st, r) {
    const c = st.am, l = [], wertNach = /* @__PURE__ */ __name((z, tiefe, knoten) => {
      st.ziehe(z);
      const e = st.ergebnis();
      let w, pv = [];
      if (e) w = e.sieger < 0 ? 0 : e.sieger === c ? MATT - 1 : -MATT + 1;
      else {
        const g = r.suche(st, { tiefe, knoten });
        w = -g.wert;
        pv = g.pv;
      }
      st.zur\u00FCck();
      return { zug: z, wert: w, pv };
    }, "wertNach");
    for (const z of st.z\u00FCge()) l.push(wertNach(z, 4, 6e3));
    l.sort((a, b) => b.wert - a.wert);
    const LEHR = { mitte: 12, rochade: 15, entwickelt: 8 }, rand = /* @__PURE__ */ __name((z) => (st.b[zVon2(z)] & 7) === 2 && [0, st.v.w - 1].includes(zNach2(z) % st.v.w) ? -10 : 0, "rand");
    const top = l.slice(0, 6).map((x) => wertNach(x.zug, 10, 6e4)).map((x) => {
      x.grund = zugGrund(st, x.zug, x.wert, x.pv, r);
      x.rang = x.wert + (LEHR[x.grund[0]] || 0) + rand(x.zug);
      return x;
    });
    return top.sort((a, b) => b.rang - a.rang).slice(0, 3).map((x) => ({ zug: x.zug, wert: x.wert, grund: x.grund }));
  }
  __name(empfehle, "empfehle");
  function zugGrund(st, z, w, pv, r) {
    if (w > MATT - 500) return ["matt", mattIn(w)];
    const f = folgeAuswerten(st, [z].concat(pv), r);
    if (f.mat >= 150 && f.fremde.length) return ["gewinnt", f.fremde];
    if (zArt2(z) >= 3) return ["rochade"];
    const p = st.b[zVon2(z)] & 7, ziel = st.b[zNach2(z)], reihe = zVon2(z) / st.v.w | 0;
    st.ziehe(z);
    const schach = st.imSchach();
    st.zur\u00FCck();
    if (ziel && ziel >> 3 !== st.am) return ["schl\xE4gt", ziel & 7];
    if (schach) return ["schach"];
    if ((p === 2 || p === 3) && reihe === (st.am ? st.v.h - 1 : 0)) return ["entwickelt"];
    if (p === 1 && st.v.w === 8 && (st.am ? [35, 36] : [27, 28]).includes(zNach2(z))) return ["mitte"];
    return ["solide"];
  }
  __name(zugGrund, "zugGrund");
  function pr\u00FCfeMatt(st, z, rest, r) {
    st.ziehe(z);
    const e = st.ergebnis();
    let ok = false, antwort2 = 0;
    if (e) ok = e.grund === "matt";
    else if (rest > 1) {
      const x = r.suche(st, { tiefe: 2 * rest - 2, knoten: 4e5, ohneNull: true });
      ok = x.wert < -MATT + 500 && mattIn(x.wert) <= rest - 1;
      antwort2 = x.zug;
    }
    st.zur\u00FCck();
    return { ok, antwort: antwort2 };
  }
  __name(pr\u00FCfeMatt, "pr\xFCfeMatt");
  let _rechner = null;
  function auftrag(m, melde) {
    if (!_rechner) _rechner = new Rechner(18);
    if (m.art === "zug") {
      const st = baueStellung2(m);
      return { zug: _rechner.w\u00E4hle(st, m.stufe, mulberry32(m.zseed)) };
    }
    if (m.art === "analyse") return { liste: analysiere(m, melde) };
    if (m.art === "matt") {
      const st = baueStellung2(m);
      return pr\u00FCfeMatt(st, m.zug, m.rest, _rechner);
    }
    if (m.art === "bewerte") {
      const st = baueStellung2(m);
      return { e: bewerteZug(st, m.zug, _rechner, m.knoten || 3e4, 10, 0) };
    }
    if (m.art === "empfehlung") {
      const st = baueStellung2(m);
      return { liste: empfehle(st, _rechner) };
    }
    if (m.art === "tipp") {
      const st = baueStellung2(m);
      const x = _rechner.suche(st, { tiefe: 8, knoten: 6e4 });
      return { zug: x.zug };
    }
    return {};
  }
  __name(auftrag, "auftrag");
  return { Stellung: Stellung2, baueStellung: baueStellung2, VARIANTEN: VARIANTEN2, zVon: zVon2, zNach: zNach2, zArt: zArt2, zUmw: zUmw2 };
})();
var { Stellung, baueStellung, VARIANTEN, zVon, zNach, zArt, zUmw } = R;

// worker.js
var KOPF = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, authorization", "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS" };
var antwort = /* @__PURE__ */ __name((o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...KOPF, "content-type": "application/json; charset=utf-8" } }), "antwort");
var fehler = /* @__PURE__ */ __name((text, status = 400) => antwort({ fehler: text }, status), "fehler");
var ZEITEN = ["3+2", "5", "10", "15+10"];
var START = 1200;
var hex = /* @__PURE__ */ __name((b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join(""), "hex");
var zufall = /* @__PURE__ */ __name((n) => hex(crypto.getRandomValues(new Uint8Array(n))), "zufall");
async function sha(text) {
  return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
}
__name(sha, "sha");
async function streck(geheim, salz) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(geheim), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(salz), iterations: 2e3 }, k, 256));
}
__name(streck, "streck");
var gleich = /* @__PURE__ */ __name((a, b) => {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}, "gleich");
var NAME = /^[A-Za-z0-9ÄÖÜäöüß_\-.]{3,16}$/;
var EMAIL = /^[^\s@<>"',;]{1,64}@[^\s@<>"',;]+\.[a-z]{2,}$/i;
var sechs = /* @__PURE__ */ __name(() => String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e6).padStart(6, "0"), "sechs");
function elo(a, b, ergebnisA, k = 32) {
  const e = 1 / (1 + Math.pow(10, (b - a) / 400));
  return Math.round(k * (ergebnisA - e));
}
__name(elo, "elo");
var SCHIMPF = ["arschloch", "wichser", "hurensohn", "fotze", "missgeburt", "spast", "schlampe", "fuck", "fucking", "motherfucker", "bitch", "cunt", "asshole", "nigger", "nigga", "faggot", "retard", "whore", "puta", "puto", "pendejo", "cabr\xF3n", "merde", "connard", "salope", "putain", "cazzo", "stronzo", "vaffanculo", "caralho", "porra", "orospu", "siktir", "kurwa", "chuj", "\u0431\u043B\u044F\u0442\u044C", "\u0441\u0443\u043A\u0430", "\u0445\u0443\u0439", "\u043F\u0438\u0437\u0434\u0430", "\u043D\u0430\u0445\u0443\u0439"];
function filtere(t) {
  let s = String(t).slice(0, 200).replace(/[\u0000-\u001f]/g, " ");
  for (const w of SCHIMPF) s = s.replace(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "giu"), (m) => "*".repeat(m.length));
  return s.trim();
}
__name(filtere, "filtere");
var TABELLEN = [
  `CREATE TABLE IF NOT EXISTS nutzer (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, klein TEXT NOT NULL UNIQUE, email TEXT NOT NULL UNIQUE, hash TEXT NOT NULL, salz TEXT NOT NULL, einlade TEXT NOT NULL UNIQUE, wertung INTEGER NOT NULL DEFAULT 1200, partien INTEGER NOT NULL DEFAULT 0, figur INTEGER NOT NULL DEFAULT 2, erstellt INTEGER NOT NULL, zuletzt INTEGER NOT NULL, sicherung TEXT, admin INTEGER NOT NULL DEFAULT 0, gesperrt INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS sitzung (schluessel TEXT PRIMARY KEY, nutzer INTEGER NOT NULL, erstellt INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS freund (a INTEGER NOT NULL, b INTEGER NOT NULL, status TEXT NOT NULL, erstellt INTEGER NOT NULL, PRIMARY KEY (a, b))`,
  `CREATE TABLE IF NOT EXISTS sperre (von INTEGER NOT NULL, an INTEGER NOT NULL, PRIMARY KEY (von, an))`,
  `CREATE TABLE IF NOT EXISTS partie (id TEXT PRIMARY KEY, weiss INTEGER NOT NULL, schwarz INTEGER NOT NULL, sieger INTEGER NOT NULL, grund TEXT NOT NULL, zuege TEXT NOT NULL, zeit TEXT NOT NULL, dw INTEGER NOT NULL, ds INTEGER NOT NULL, ende INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS meldung (id INTEGER PRIMARY KEY AUTOINCREMENT, von INTEGER NOT NULL, an INTEGER NOT NULL, partie TEXT, text TEXT, zeit INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS mailcode (email TEXT NOT NULL, zweck TEXT NOT NULL, hash TEXT NOT NULL, bis INTEGER NOT NULL, versuche INTEGER NOT NULL DEFAULT 0, daten TEXT, fenster INTEGER NOT NULL, anzahl INTEGER NOT NULL, PRIMARY KEY (email, zweck))`,
  `CREATE INDEX IF NOT EXISTS partie_w ON partie (weiss, ende)`,
  `CREATE INDEX IF NOT EXISTS partie_s ON partie (schwarz, ende)`,
  `CREATE INDEX IF NOT EXISTS nutzer_w ON nutzer (wertung)`
];
var tabellenDa = false;
var SPALTEN = [`ALTER TABLE nutzer ADD COLUMN admin INTEGER NOT NULL DEFAULT 0`, `ALTER TABLE nutzer ADD COLUMN gesperrt INTEGER NOT NULL DEFAULT 0`];
async function tabellen(db) {
  if (tabellenDa) return;
  await db.batch(TABELLEN.map((t) => db.prepare(t)));
  for (const t of SPALTEN) {
    try {
      await db.prepare(t).run();
    } catch (e) {
      if (!/duplicate column/i.test(String(e && e.message))) throw e;
    }
  }
  tabellenDa = true;
}
__name(tabellen, "tabellen");
var \u00F6ffentlich = /* @__PURE__ */ __name((n) => ({ id: n.id, name: n.name, wertung: n.wertung, partien: n.partien, figur: n.figur }), "\xF6ffentlich");
var meins = /* @__PURE__ */ __name((n) => ({ ...\u00F6ffentlich(n), ...n.admin ? { admin: true } : {} }), "meins");
async function wer(req, env) {
  const t = (req.headers.get("authorization") || "").replace(/^Bearer /, "") || new URL(req.url).searchParams.get("t") || "";
  if (t.length < 20) return null;
  const n = await env.DB.prepare("SELECT n.* FROM sitzung s JOIN nutzer n ON n.id = s.nutzer WHERE s.schluessel = ? AND n.gesperrt = 0").bind(await sha(t)).first();
  return n || null;
}
__name(wer, "wer");
async function neueSitzung(env, id) {
  const t = zufall(24);
  await env.DB.prepare("INSERT INTO sitzung VALUES (?, ?, ?)").bind(await sha(t), id, Date.now()).run();
  return t;
}
__name(neueSitzung, "neueSitzung");
async function befreundet(env, a, b) {
  const r = await env.DB.prepare(`SELECT 1 FROM freund WHERE a = ? AND b = ? AND status = 'ja'`).bind(Math.min(a, b), Math.max(a, b)).first();
  return !!r;
}
__name(befreundet, "befreundet");
async function gesperrt(env, a, b) {
  return !!await env.DB.prepare("SELECT 1 FROM sperre WHERE (von = ? AND an = ?) OR (von = ? AND an = ?)").bind(a, b, b, a).first();
}
__name(gesperrt, "gesperrt");
var MAILTEXT = {
  de: { neu: "Dein Code f\xFCr die Schach-App", reset: "Neues Passwort f\xFCr die Schach-App", aendern: "Neue E-Mail f\xFCr die Schach-App", code: "Dein Code:", gilt: "Er gilt 15 Minuten. Gib ihn in der App ein.", nicht: "Das warst nicht du? Dann ignoriere diese Mail einfach." },
  en: { neu: "Your code for the Chess app", reset: "New password for the Chess app", aendern: "New e-mail for the Chess app", code: "Your code:", gilt: "It is valid for 15 minutes. Enter it in the app.", nicht: "Not you? Just ignore this e-mail." }
};
async function sendeMail(env, an, zweck, code, sprache) {
  const t = MAILTEXT[sprache] || MAILTEXT.en, betreff = `${code} \u2013 ${t[zweck]}`;
  const text = `${t[zweck]}

${t.code} ${code}

${t.gilt}

${t.nicht}`;
  const html = `<div style="font-family:system-ui,sans-serif;max-width:420px;margin:auto;padding:20px;color:#2b1d10"><h2 style="margin:0 0 12px">\u265E ${t[zweck]}</h2><p>${t.code}</p>
    <p style="font-size:34px;font-weight:bold;letter-spacing:6px;background:#f3e6cc;border-radius:12px;padding:14px;text-align:center;margin:8px 0">${code}</p><p>${t.gilt}</p><p style="color:#8a7660;font-size:13px">${t.nicht}</p></div>`;
  if (!env.RESEND_API_KEY) return false;
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: "Bearer " + env.RESEND_API_KEY, "content-type": "application/json" },
    body: JSON.stringify({ from: env.ABSENDER || "Schach <chess@wellapps.app>", to: [an], subject: betreff, text, html })
  });
  return r.ok;
}
__name(sendeMail, "sendeMail");
async function sendeText(env, an, betreff, text) {
  if (!env.RESEND_API_KEY) return false;
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: "Bearer " + env.RESEND_API_KEY, "content-type": "application/json" },
    body: JSON.stringify({ from: env.ABSENDER || "Schach <chess@wellapps.app>", to: [an], subject: betreff, text })
  });
  return r.ok;
}
__name(sendeText, "sendeText");
async function neuerCode(env, body, email, zweck, daten) {
  const db = env.DB, jetzt = Date.now(), alt = await db.prepare("SELECT * FROM mailcode WHERE email = ? AND zweck = ?").bind(email, zweck).first();
  const neuesFenster = !alt || jetzt - alt.fenster > 36e5;
  if (!neuesFenster && alt.anzahl >= 3) return { st: "zuoft" };
  const code = sechs();
  await db.prepare("INSERT OR REPLACE INTO mailcode VALUES (?, ?, ?, ?, 0, ?, ?, ?)").bind(email, zweck, await sha(email + ":" + code), jetzt + 9e5, daten ? JSON.stringify(daten) : null, neuesFenster ? jetzt : alt.fenster, neuesFenster ? 1 : alt.anzahl + 1).run();
  if (env.MAIL_TEST || env.TEST_SCHLUESSEL && body.test === env.TEST_SCHLUESSEL) return { st: "ok", test: code };
  return { st: await sendeMail(env, email, zweck, code, String(body.sprache || "de")) ? "ok" : "mail" };
}
__name(neuerCode, "neuerCode");
async function pr\u00FCfeCode(env, email, zweck, code) {
  const db = env.DB, z = await db.prepare("SELECT * FROM mailcode WHERE email = ? AND zweck = ?").bind(email, zweck).first();
  if (!z) return "code";
  if (z.bis < Date.now() || z.versuche >= 5) return "abgelaufen";
  if (!gleich(await sha(email + ":" + String(code || "").replace(/\D/g, "")), z.hash)) {
    await db.prepare("UPDATE mailcode SET versuche = versuche + 1 WHERE email = ? AND zweck = ?").bind(email, zweck).run();
    return z.versuche + 1 >= 5 ? "abgelaufen" : "code";
  }
  await db.prepare(`UPDATE mailcode SET hash = '', bis = 0 WHERE email = ? AND zweck = ?`).bind(email, zweck).run();
  return z;
}
__name(pr\u00FCfeCode, "pr\xFCfeCode");
var codeAntwort = /* @__PURE__ */ __name((r) => r.st === "zuoft" ? fehler("zuoft", 429) : r.st === "mail" ? fehler("mail", 503) : antwort({ ok: true, ...r.test ? { test: r.test } : {} }), "codeAntwort");
var suchNutzer = /* @__PURE__ */ __name((db, wer2) => {
  wer2 = String(wer2 || "").trim().toLowerCase();
  return db.prepare(wer2.includes("@") ? "SELECT * FROM nutzer WHERE email = ?" : "SELECT * FROM nutzer WHERE klein = ?").bind(wer2).first();
}, "suchNutzer");
var anmeldeAntwort = /* @__PURE__ */ __name(async (env, n) => antwort({ schl\u00FCssel: await neueSitzung(env, n.id), ich: meins(n), email: n.email, sicherung: n.sicherung ? JSON.parse(n.sicherung) : null }), "anmeldeAntwort");
var lobby = /* @__PURE__ */ __name((env) => env.LOBBY.get(env.LOBBY.idFromName("lobby")), "lobby");
var anLobby = /* @__PURE__ */ __name((env, pfad, o) => lobby(env).fetch("https://lobby" + pfad, { method: "POST", body: JSON.stringify(o) }), "anLobby");
async function api(req, env, pfad) {
  const db = env.DB;
  await tabellen(db);
  const jetzt = Date.now();
  let body = {};
  if (req.method !== "GET") {
    try {
      const t = await req.text();
      if (t.length > 3e5) return fehler("zu gro\xDF", 413);
      body = t ? JSON.parse(t) : {};
    } catch {
      return fehler("kaputt");
    }
  }
  if (pfad === "registrieren") {
    const name = String(body.name || "").trim(), email = String(body.email || "").trim().toLowerCase(), geheim = String(body.geheim || "");
    if (!NAME.test(name)) return fehler("name");
    if (!EMAIL.test(email) || email.length > 120) return fehler("email");
    if (geheim.length < 32) return fehler("geheim");
    if (await db.prepare("SELECT 1 FROM nutzer WHERE klein = ?").bind(name.toLowerCase()).first()) return fehler("vergeben", 409);
    if (await db.prepare("SELECT 1 FROM nutzer WHERE email = ?").bind(email).first()) return fehler("emailvergeben", 409);
    const salz = zufall(16);
    return codeAntwort(await neuerCode(env, body, email, "neu", { name, salz, hash: await streck(geheim, salz), figur: [1, 2, 3, 4, 5, 6].includes(body.figur) ? body.figur : 2 }));
  }
  if (pfad === "bestaetigen") {
    const email = String(body.email || "").trim().toLowerCase(), z = await pr\u00FCfeCode(env, email, "neu", body.code);
    if (typeof z === "string") return fehler(z, 401);
    const d = JSON.parse(z.daten);
    if (await db.prepare("SELECT 1 FROM nutzer WHERE klein = ?").bind(d.name.toLowerCase()).first()) return fehler("vergeben", 409);
    if (await db.prepare("SELECT 1 FROM nutzer WHERE email = ?").bind(email).first()) return fehler("emailvergeben", 409);
    const r = await db.prepare("INSERT INTO nutzer (name, klein, email, hash, salz, einlade, wertung, figur, erstellt, zuletzt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(d.name, d.name.toLowerCase(), email, d.hash, d.salz, zufall(6), START, d.figur, jetzt, jetzt).run();
    return anmeldeAntwort(env, await db.prepare("SELECT * FROM nutzer WHERE id = ?").bind(r.meta.last_row_id).first());
  }
  if (pfad === "anmelden") {
    const n = await suchNutzer(db, body.wer || body.name);
    if (!n) {
      await streck("x", "y");
      return fehler("falsch", 401);
    }
    if (!gleich(await streck(String(body.geheim || ""), n.salz), n.hash)) return fehler("falsch", 401);
    if (n.gesperrt) return fehler("gesperrt", 403);
    await db.prepare("UPDATE nutzer SET zuletzt = ? WHERE id = ?").bind(jetzt, n.id).run();
    return anmeldeAntwort(env, n);
  }
  if (pfad === "vergessen") {
    const n = await suchNutzer(db, body.wer);
    let r = { st: "ok" };
    if (n) r = await neuerCode(env, body, n.email, "reset");
    return r.st === "mail" ? fehler("mail", 503) : antwort({ ok: true, ...r.test ? { test: r.test } : {} });
  }
  if (pfad === "zuruecksetzen") {
    const n = await suchNutzer(db, body.wer);
    if (!n) return fehler("code", 401);
    if (n.gesperrt) return fehler("gesperrt", 403);
    if (String(body.geheim || "").length < 32) return fehler("geheim");
    const z = await pr\u00FCfeCode(env, n.email, "reset", body.code);
    if (typeof z === "string") return fehler(z, 401);
    await db.batch([db.prepare("UPDATE nutzer SET hash = ?, zuletzt = ? WHERE id = ?").bind(await streck(body.geheim, n.salz), jetzt, n.id), db.prepare("DELETE FROM sitzung WHERE nutzer = ?").bind(n.id)]);
    return anmeldeAntwort(env, n);
  }
  if (pfad === "test/admin" && (env.MAIL_TEST || env.TEST_SCHLUESSEL && body.test === env.TEST_SCHLUESSEL)) {
    await db.prepare("UPDATE nutzer SET admin = ? WHERE id = ?").bind(body.an === false ? 0 : 1, +body.id || 0).run();
    return antwort({ ok: true });
  }
  if (pfad === "rangliste" && req.method === "GET" && new URL(req.url).searchParams.get("art") !== "freunde") {
    const l = await db.prepare("SELECT id, name, wertung, partien, figur FROM nutzer WHERE partien > 0 AND gesperrt = 0 ORDER BY wertung DESC, partien DESC LIMIT 100").all();
    return antwort({ liste: l.results });
  }
  const ich = await wer(req, env);
  if (!ich) return fehler("anmelden", 401);
  if (jetzt - ich.zuletzt > 6e4) await db.prepare("UPDATE nutzer SET zuletzt = ? WHERE id = ?").bind(jetzt, ich.id).run();
  if (pfad === "ich") return antwort({ ich: meins(ich), einlade: ich.einlade, email: ich.email });
  if (pfad === "email") {
    const email = String(body.email || "").trim().toLowerCase();
    if (!EMAIL.test(email) || email.length > 120) return fehler("email");
    if (!gleich(await streck(String(body.geheim || ""), ich.salz), ich.hash)) return fehler("falsch", 401);
    if (await db.prepare("SELECT 1 FROM nutzer WHERE email = ?").bind(email).first()) return fehler("emailvergeben", 409);
    return codeAntwort(await neuerCode(env, body, email, "aendern", { id: ich.id }));
  }
  if (pfad === "emailok") {
    const email = String(body.email || "").trim().toLowerCase(), z = await pr\u00FCfeCode(env, email, "aendern", body.code);
    if (typeof z === "string") return fehler(z, 401);
    if (JSON.parse(z.daten).id !== ich.id) return fehler("code", 401);
    if (await db.prepare("SELECT 1 FROM nutzer WHERE email = ?").bind(email).first()) return fehler("emailvergeben", 409);
    await db.prepare("UPDATE nutzer SET email = ? WHERE id = ?").bind(email, ich.id).run();
    return antwort({ ok: true, email });
  }
  if (pfad === "abmelden") {
    await db.prepare("DELETE FROM sitzung WHERE schluessel = ?").bind(await sha((req.headers.get("authorization") || "").replace(/^Bearer /, ""))).run();
    return antwort({ ok: true });
  }
  if (pfad === "passwort") {
    if (!gleich(await streck(String(body.alt || ""), ich.salz), ich.hash)) return fehler("falsch", 401);
    if (String(body.geheim || "").length < 32) return fehler("geheim");
    await db.prepare("UPDATE nutzer SET hash = ? WHERE id = ?").bind(await streck(body.geheim, ich.salz), ich.id).run();
    return antwort({ ok: true });
  }
  if (pfad === "figur") {
    if (![1, 2, 3, 4, 5, 6].includes(body.figur)) return fehler("figur");
    await db.prepare("UPDATE nutzer SET figur = ? WHERE id = ?").bind(body.figur, ich.id).run();
    return antwort({ ok: true });
  }
  if (pfad === "konto" && req.method === "DELETE") {
    if (!gleich(await streck(String(body.geheim || ""), ich.salz), ich.hash)) return fehler("falsch", 401);
    await db.batch([
      db.prepare("DELETE FROM sitzung WHERE nutzer = ?").bind(ich.id),
      db.prepare("DELETE FROM freund WHERE a = ? OR b = ?").bind(ich.id, ich.id),
      db.prepare("DELETE FROM sperre WHERE von = ? OR an = ?").bind(ich.id, ich.id),
      db.prepare("DELETE FROM partie WHERE weiss = ? OR schwarz = ?").bind(ich.id, ich.id),
      db.prepare("DELETE FROM meldung WHERE von = ?").bind(ich.id),
      db.prepare("DELETE FROM mailcode WHERE email = ?").bind(ich.email),
      db.prepare("DELETE FROM nutzer WHERE id = ?").bind(ich.id)
    ]);
    await anLobby(env, "/weg", { id: ich.id });
    return antwort({ ok: true });
  }
  if (pfad === "sicherung") {
    if (req.method === "PUT") {
      const t = JSON.stringify(body.daten || {});
      if (t.length > 2e5) return fehler("zu gro\xDF", 413);
      await db.prepare("UPDATE nutzer SET sicherung = ? WHERE id = ?").bind(t, ich.id).run();
      return antwort({ ok: true });
    }
    return antwort({ sicherung: ich.sicherung ? JSON.parse(ich.sicherung) : null });
  }
  if (pfad === "suche") {
    const q = String(new URL(req.url).searchParams.get("name") || "").toLowerCase().replace(/[%_]/g, "");
    if (q.length < 2) return antwort({ liste: [] });
    const l = await db.prepare("SELECT id, name, wertung, partien, figur FROM nutzer WHERE klein LIKE ? AND id != ? AND gesperrt = 0 ORDER BY klein = ? DESC, partien DESC LIMIT 10").bind(q + "%", ich.id, q).all();
    return antwort({ liste: l.results });
  }
  if (pfad === "freunde") {
    const roh = (await db.prepare(`SELECT n.id, n.name, n.wertung, n.partien, n.figur, n.zuletzt, f.status, f.a, f.b FROM freund f JOIN nutzer n ON n.id = CASE WHEN f.a = ? THEN f.b ELSE f.a END WHERE f.a = ? OR f.b = ?`).bind(ich.id, ich.id, ich.id).all()).results;
    const da = await (await lobby(env).fetch("https://lobby/da?ids=" + roh.map((x) => x.id).join(","))).json();
    return antwort({ liste: roh.map((x) => ({ id: x.id, name: x.name, wertung: x.wertung, partien: x.partien, figur: x.figur, zuletzt: x.zuletzt, da: da.includes(x.id), status: x.status === "ja" ? "ja" : x.status === String(ich.id) ? "gefragt" : "anfrage" })), einlade: ich.einlade });
  }
  if (pfad === "freund") {
    let an = null;
    if (body.code) {
      an = await db.prepare("SELECT * FROM nutzer WHERE einlade = ?").bind(String(body.code)).first();
      if (!an) return fehler("code", 404);
    } else if (body.name) {
      an = await db.prepare("SELECT * FROM nutzer WHERE klein = ?").bind(String(body.name).toLowerCase()).first();
      if (!an) return fehler("unbekannt", 404);
    } else if (body.id) an = await db.prepare("SELECT * FROM nutzer WHERE id = ?").bind(+body.id).first();
    if (!an || an.id === ich.id) return fehler("unbekannt", 404);
    const a = Math.min(ich.id, an.id), b = Math.max(ich.id, an.id), alt = await db.prepare("SELECT * FROM freund WHERE a = ? AND b = ?").bind(a, b).first();
    if (body.tun === "entfernen" || body.tun === "ablehnen") {
      await db.prepare("DELETE FROM freund WHERE a = ? AND b = ?").bind(a, b).run();
      return antwort({ ok: true });
    }
    if (await gesperrt(env, ich.id, an.id)) return fehler("gesperrt", 403);
    const ja = body.code || alt && alt.status === String(an.id) || alt && alt.status === "ja";
    await db.prepare("INSERT OR REPLACE INTO freund VALUES (?, ?, ?, ?)").bind(a, b, ja ? "ja" : String(ich.id), jetzt).run();
    await anLobby(env, "/sag", { an: an.id, nachricht: { art: ja ? "freund" : "anfrage", von: \u00F6ffentlich(ich) } });
    return antwort({ ok: true, freund: \u00F6ffentlich(an), status: ja ? "ja" : "offen" });
  }
  if (pfad === "sperren") {
    const an = +body.id;
    if (!an || an === ich.id) return fehler("unbekannt");
    await db.batch([db.prepare("INSERT OR IGNORE INTO sperre VALUES (?, ?)").bind(ich.id, an), db.prepare("DELETE FROM freund WHERE a = ? AND b = ?").bind(Math.min(ich.id, an), Math.max(ich.id, an))]);
    return antwort({ ok: true });
  }
  if (pfad === "melden") {
    const text = String(body.text || "").slice(0, 2e3), an = await db.prepare("SELECT name FROM nutzer WHERE id = ?").bind(+body.id || 0).first();
    await db.prepare("INSERT INTO meldung (von, an, partie, text, zeit) VALUES (?, ?, ?, ?, ?)").bind(ich.id, +body.id || 0, String(body.partie || "").slice(0, 40), text, jetzt).run();
    if (!env.MAIL_TEST) {
      const admins = (await db.prepare("SELECT email FROM nutzer WHERE admin = 1").all()).results;
      for (const a of admins) {
        try {
          await sendeText(env, a.email, `Schach: neue Meldung \xFCber ${an ? an.name : "?"}`, `${ich.name} hat ${an ? an.name : "?"} gemeldet.

${text}

Ansehen: App \u2192 Online \u2192 Meldungen (Admin)`);
        } catch {
        }
      }
    }
    return antwort({ ok: true });
  }
  if (pfad.startsWith("admin/")) {
    if (!ich.admin) return fehler("admin", 403);
    const was = pfad.slice(6);
    if (was === "meldungen") {
      const l = await db.prepare("SELECT m.*, a.name AS vname, b.name AS aname, b.gesperrt AS agesperrt FROM meldung m LEFT JOIN nutzer a ON a.id = m.von LEFT JOIN nutzer b ON b.id = m.an ORDER BY m.zeit DESC LIMIT 100").all();
      return antwort({ liste: l.results.map((m) => ({ id: m.id, von: { id: m.von, name: m.vname || "?" }, an: { id: m.an, name: m.aname || "?", gesperrt: !!m.agesperrt }, text: m.text, zeit: m.zeit })) });
    }
    if (was === "erledigt") {
      await db.prepare("DELETE FROM meldung WHERE id = ?").bind(+body.id || 0).run();
      return antwort({ ok: true });
    }
    if (was === "gesperrt") {
      const l = await db.prepare("SELECT id, name, wertung, partien, figur FROM nutzer WHERE gesperrt = 1 ORDER BY klein").all();
      return antwort({ liste: l.results });
    }
    if (was === "sperren") {
      const id = +body.id || 0;
      if (!id || id === ich.id) return fehler("unbekannt");
      if (body.an === false) {
        await db.prepare("UPDATE nutzer SET gesperrt = 0 WHERE id = ?").bind(id).run();
        return antwort({ ok: true });
      }
      await db.batch([db.prepare("UPDATE nutzer SET gesperrt = 1 WHERE id = ? AND admin = 0").bind(id), db.prepare("DELETE FROM sitzung WHERE nutzer = ?").bind(id)]);
      await anLobby(env, "/weg", { id });
      return antwort({ ok: true });
    }
    return fehler("unbekannt", 404);
  }
  if (pfad === "rangliste") {
    const l = await db.prepare(`SELECT id, name, wertung, partien, figur FROM nutzer WHERE id = ? OR id IN (SELECT CASE WHEN a = ? THEN b ELSE a END FROM freund WHERE (a = ? OR b = ?) AND status = 'ja') ORDER BY wertung DESC`).bind(ich.id, ich.id, ich.id, ich.id).all();
    return antwort({ liste: l.results });
  }
  if (pfad === "platz") {
    const r = await db.prepare("SELECT COUNT(*) AS n FROM nutzer WHERE partien > 0 AND gesperrt = 0 AND wertung > ?").bind(ich.wertung).first();
    return antwort({ platz: ich.partien ? r.n + 1 : 0 });
  }
  if (pfad === "partien") {
    const l = await db.prepare(`SELECT p.*, w.name AS wname, s.name AS sname FROM partie p LEFT JOIN nutzer w ON w.id = p.weiss LEFT JOIN nutzer s ON s.id = p.schwarz WHERE p.weiss = ? OR p.schwarz = ? ORDER BY p.ende DESC LIMIT 30`).bind(ich.id, ich.id).all();
    return antwort({ liste: l.results.map((p) => ({ id: p.id, weiss: p.weiss, schwarz: p.schwarz, wname: p.wname || "?", sname: p.sname || "?", sieger: p.sieger, grund: p.grund, z\u00FCge: JSON.parse(p.zuege), zeit: p.zeit, dw: p.dw, ds: p.ds, ende: p.ende })) });
  }
  if (pfad === "bilanz") {
    const l = await db.prepare(`SELECT CASE WHEN weiss = ? THEN schwarz ELSE weiss END AS gegner, SUM(CASE WHEN sieger = -1 THEN 0 WHEN (sieger = 0 AND weiss = ?) OR (sieger = 1 AND schwarz = ?) THEN 1 ELSE 0 END) AS s,
      SUM(CASE WHEN sieger = -1 THEN 1 ELSE 0 END) AS r, COUNT(*) AS n FROM partie WHERE weiss = ? OR schwarz = ? GROUP BY gegner`).bind(ich.id, ich.id, ich.id, ich.id, ich.id).all();
    return antwort({ liste: l.results.map((x) => ({ id: x.gegner, sieg: x.s, remis: x.r, niederlage: x.n - x.s - x.r })) });
  }
  return fehler("unbekannt", 404);
}
__name(api, "api");
var worker_default = {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { headers: KOPF });
    try {
      if (url.pathname.startsWith("/api/")) return await api(req, env, url.pathname.slice(5));
      if (url.pathname === "/ws" || url.pathname.startsWith("/ws/partie/")) {
        if (req.headers.get("upgrade") !== "websocket") return fehler("websocket", 426);
        await tabellen(env.DB);
        const ich = await wer(req, env);
        if (!ich) return fehler("anmelden", 401);
        const h = new Headers(req.headers);
        h.set("x-nutzer", JSON.stringify(\u00F6ffentlich(ich)));
        const ziel = url.pathname === "/ws" ? lobby(env) : env.PARTIE.get(env.PARTIE.idFromName(url.pathname.slice(11)));
        return ziel.fetch(new Request(req, { headers: h }));
      }
      if (url.pathname === "/") return new Response("Schach-Server l\xE4uft.", { headers: { ...KOPF, "content-type": "text/plain; charset=utf-8" } });
      return fehler("unbekannt", 404);
    } catch (e) {
      return fehler("server: " + (e && e.message), 500);
    }
  }
};
var Lobby = class {
  static {
    __name(this, "Lobby");
  }
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.einl = null;
    state.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }
  socks(id) {
    return this.state.getWebSockets("n" + id);
  }
  sag(id, o) {
    const t = JSON.stringify(o);
    for (const ws of this.socks(id)) {
      try {
        ws.send(t);
      } catch {
      }
    }
  }
  da(id) {
    return this.socks(id).length > 0;
  }
  async einladungen() {
    if (!this.einl) this.einl = await this.state.storage.get("einl") || [];
    const jetzt = Date.now();
    this.einl = this.einl.filter((e) => jetzt - e.seit < 24 * 36e5);
    return this.einl;
  }
  async merke() {
    await this.state.storage.put("einl", this.einl);
  }
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === "/da") return Response.json((url.searchParams.get("ids") || "").split(",").filter(Boolean).map(Number).filter((id) => this.da(id)));
    if (url.pathname === "/sag") {
      const o = await req.json();
      this.sag(o.an, o.nachricht);
      return Response.json({ ok: true });
    }
    if (url.pathname === "/weg") {
      const o = await req.json();
      for (const ws of this.socks(o.id)) ws.close(1e3, "weg");
      const l = await this.einladungen();
      this.einl = l.filter((e) => e.von.id !== o.id && e.an !== o.id);
      await this.merke();
      return Response.json({ ok: true });
    }
    const ich = JSON.parse(req.headers.get("x-nutzer")), paar = new WebSocketPair();
    this.state.acceptWebSocket(paar[1], ["n" + ich.id]);
    paar[1].serializeAttachment({ ich });
    const offen = (await this.einladungen()).filter((e) => e.an === ich.id || e.von.id === ich.id);
    paar[1].send(JSON.stringify({ art: "hallo", einladungen: offen }));
    return new Response(null, { status: 101, webSocket: paar[0] });
  }
  async webSocketMessage(ws, roh) {
    let m;
    try {
      m = JSON.parse(roh);
    } catch {
      return;
    }
    const { ich } = ws.deserializeAttachment(), env = this.env;
    if (m.art === "ping") return ws.send('{"art":"pong"}');
    if (m.art === "einladen") {
      const an = +m.an;
      if (!ZEITEN.includes(m.zeit) || !an || an === ich.id) return;
      if (!await befreundet(env, ich.id, an) || await gesperrt(env, ich.id, an)) return ws.send(JSON.stringify({ art: "fehler", text: "keinFreund" }));
      const l = await this.einladungen(), neu = { nr: zufall(6), von: ich, an, zeit: m.zeit, farbe: [0, 1].includes(m.farbe) ? m.farbe : -1, seit: Date.now() };
      this.einl = l.filter((x) => !(x.von.id === ich.id && x.an === an)).concat([neu]);
      await this.merke();
      this.sag(an, { art: "einladung", e: neu });
      this.sag(ich.id, { art: "eingeladen", e: neu });
      return;
    }
    if (m.art === "annehmen" || m.art === "ablehnen" || m.art === "zur\xFCckziehen") {
      const l = await this.einladungen(), e = l.find((x) => x.nr === m.nr);
      if (!e) return ws.send(JSON.stringify({ art: "fehler", text: "weg" }));
      if ((m.art === "zur\xFCckziehen" ? e.von.id : e.an) !== ich.id) return;
      if (m.art === "annehmen" && !this.da(e.von.id)) return ws.send(JSON.stringify({ art: "fehler", text: "nichtDa", name: e.von.name }));
      this.einl = l.filter((x) => x !== e);
      await this.merke();
      if (m.art !== "annehmen") {
        this.sag(e.von.id, { art: "abgelehnt", nr: e.nr, von: ich });
        this.sag(e.an, { art: "abgelehnt", nr: e.nr, von: ich });
        return;
      }
      const frisch = await this.env.DB.prepare("SELECT * FROM nutzer WHERE id = ?").bind(e.von.id).first();
      if (!frisch) return;
      const weissIstEinlader = e.farbe === 0 ? true : e.farbe === 1 ? false : Math.random() < 0.5;
      await this.starte(weissIstEinlader ? \u00F6ffentlich(frisch) : ich, weissIstEinlader ? ich : \u00F6ffentlich(frisch), e.zeit, true);
      return;
    }
    if (m.art === "suchen") {
      if (!ZEITEN.includes(m.zeit)) return;
      ws.serializeAttachment({ ich, sucht: { zeit: m.zeit, seit: Date.now() }, lebt: Date.now() });
      ws.send(JSON.stringify({ art: "sucht" }));
      await this.paare();
      return;
    }
    if (m.art === "abbrechen") {
      ws.serializeAttachment({ ich });
      ws.send(JSON.stringify({ art: "abgebrochen" }));
      return;
    }
  }
  // lebt noch? Das Handy schickt alle 10 s „ping“ – wer 30 s still ist, hat die Verbindung verloren (z. B. App im Hintergrund abgeschossen)
  lebt(ws, jetzt) {
    const t = this.state.getWebSocketAutoResponseTimestamp(ws), a = ws.deserializeAttachment() || {};
    return Math.max(t ? t.getTime() : 0, a.lebt || 0) > jetzt - 3e4;
  }
  // Gegnersuche: gleiche Bedenkzeit, Wertungsabstand wächst mit der Wartezeit
  async paare() {
    const jetzt = Date.now(), alle = this.state.getWebSockets().map((ws) => ({ ws, a: ws.deserializeAttachment() })).filter((x) => x.a && x.a.sucht);
    for (const x of alle) if (!this.lebt(x.ws, jetzt)) {
      try {
        x.ws.close(1e3, "still");
      } catch {
      }
    }
    const wartend = alle.filter((x) => this.lebt(x.ws, jetzt));
    const vergeben = /* @__PURE__ */ new Set();
    for (let i = 0; i < wartend.length; i++) {
      const x = wartend[i];
      if (vergeben.has(x.a.ich.id)) continue;
      for (let j = i + 1; j < wartend.length; j++) {
        const y = wartend[j];
        if (vergeben.has(y.a.ich.id) || y.a.ich.id === x.a.ich.id || y.a.sucht.zeit !== x.a.sucht.zeit) continue;
        const grenze = 100 + 25 * Math.min((jetzt - x.a.sucht.seit) / 1e3, (jetzt - y.a.sucht.seit) / 1e3);
        if (Math.abs(x.a.ich.wertung - y.a.ich.wertung) > grenze) continue;
        if (await gesperrt(this.env, x.a.ich.id, y.a.ich.id)) continue;
        vergeben.add(x.a.ich.id);
        vergeben.add(y.a.ich.id);
        for (const s of this.socks(x.a.ich.id).concat(this.socks(y.a.ich.id))) {
          const a = s.deserializeAttachment();
          if (a && a.sucht) s.serializeAttachment({ ich: a.ich });
        }
        const w = Math.random() < 0.5;
        await this.starte(w ? x.a.ich : y.a.ich, w ? y.a.ich : x.a.ich, x.a.sucht.zeit, false);
        break;
      }
    }
    if (wartend.length - vergeben.size > 1) await this.state.storage.setAlarm(Date.now() + 2e3);
  }
  async alarm() {
    await this.paare();
  }
  async starte(weiss, schwarz, zeit, freunde) {
    const id = zufall(10), stub = this.env.PARTIE.get(this.env.PARTIE.idFromName(id));
    await stub.fetch("https://partie/start", { method: "POST", body: JSON.stringify({ id, weiss, schwarz, zeit, freunde }) });
    for (const n of [weiss, schwarz]) this.sag(n.id, { art: "partie", id, weiss, schwarz, zeit });
    return id;
  }
  async webSocketClose(ws) {
    try {
      ws.close();
    } catch {
    }
  }
  async webSocketError(ws) {
    try {
      ws.close();
    } catch {
    }
  }
};
var AUSZEIT = 6e4;
var Partie = class {
  static {
    __name(this, "Partie");
  }
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.p = null;
    state.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }
  async lade() {
    if (!this.p) this.p = await this.state.storage.get("p");
    return this.p;
  }
  async merke() {
    await this.state.storage.put("p", this.p);
  }
  stellung() {
    const st = new Stellung("normal", 1);
    for (const z of this.p.z\u00FCge) st.ziehe(z);
    return st;
  }
  // Zeit abgelaufen, aber der Gegner hat nur König (+ höchstens eine Leichtfigur): unentschieden
  nurK\u00F6nig(c) {
    const b = this.stellung().b;
    let n = 0;
    for (const f of b) if (f && f >> 3 === c && (f & 7) !== 6) {
      if ((f & 7) !== 2 && (f & 7) !== 3) return false;
      n++;
    }
    return n <= 1;
  }
  farbeVon(id) {
    return this.p.weiss.id === id ? 0 : this.p.schwarz.id === id ? 1 : -1;
  }
  alle(o) {
    const t = JSON.stringify(o);
    for (const ws of this.state.getWebSockets()) {
      try {
        ws.send(t);
      } catch {
      }
    }
  }
  an(farbe, o) {
    const t = JSON.stringify(o);
    for (const ws of this.state.getWebSockets("f" + farbe)) {
      try {
        ws.send(t);
      } catch {
      }
    }
  }
  // Uhr: rest[am] läuft seit p.seit
  uhr() {
    const p = this.p, r = p.rest.slice();
    if (!p.ende && p.z\u00FCge.length >= 2) r[p.z\u00FCge.length % 2] -= Date.now() - p.seit;
    return r;
  }
  zustand(farbe) {
    const p = this.p;
    return { art: "zustand", id: p.id, weiss: p.weiss, schwarz: p.schwarz, zeit: p.zeit, z\u00FCge: p.z\u00FCge, rest: this.uhr(), am: p.z\u00FCge.length % 2, ende: p.ende, ich: farbe, remis: p.remis, revanche: p.revanche, freunde: p.freunde, textAn: p.textAn, neu: p.neu || null };
  }
  async stelleWecker() {
    const p = this.p;
    if (p.ende) return this.state.storage.deleteAlarm();
    const am = p.z\u00FCge.length % 2, zeiten = [];
    if (p.z\u00FCge.length >= 2) zeiten.push(p.seit + p.rest[am]);
    else zeiten.push(p.seit + 12e4);
    if (p.weg[am]) zeiten.push(p.weg[am] + AUSZEIT);
    if (!p.weg[0] || !p.weg[1]) zeiten.push(Date.now() + 15e3);
    await this.state.storage.setAlarm(Math.min(...zeiten));
  }
  // Wer 30 s lang keinen Herzschlag („ping“) geschickt hat, gilt als weg – so merkt der Server auch abgerissene Mobilfunk-Verbindungen
  async pr\u00FCfeHerz() {
    const p = this.p, jetzt = Date.now();
    for (const f of [0, 1]) {
      if (p.weg[f]) continue;
      const socks = this.state.getWebSockets("f" + f);
      const lebt = socks.filter((ws) => {
        const t = this.state.getWebSocketAutoResponseTimestamp(ws), a = ws.deserializeAttachment() || {};
        return Math.max(t ? t.getTime() : 0, a.seit || 0) > jetzt - 3e4;
      });
      if (lebt.length) continue;
      for (const ws of socks) {
        try {
          ws.close(1e3, "still");
        } catch {
        }
      }
      p.weg[f] = jetzt;
      await this.merke();
      this.an(f ^ 1, { art: "gegnerWeg", seit: jetzt });
    }
  }
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === "/start") {
      const o = await req.json();
      const [m, plus] = o.zeit.split("+").map(Number);
      this.p = { id: o.id, weiss: o.weiss, schwarz: o.schwarz, zeit: o.zeit, freunde: !!o.freunde, plus: (plus || 0) * 1e3, rest: [m * 6e4, m * 6e4], z\u00FCge: [], seit: Date.now(), ende: null, remis: -1, revanche: [false, false], textAn: [false, false], weg: [Date.now(), Date.now()] };
      await this.merke();
      await this.stelleWecker();
      return Response.json({ ok: true });
    }
    await this.lade();
    if (!this.p) return new Response("keine Partie", { status: 404 });
    const ich = JSON.parse(req.headers.get("x-nutzer")), farbe = this.farbeVon(ich.id), paar = new WebSocketPair();
    this.state.acceptWebSocket(paar[1], farbe < 0 ? ["zuschauer"] : ["f" + farbe]);
    paar[1].serializeAttachment({ ich, farbe, seit: Date.now() });
    if (farbe >= 0 && this.p.weg[farbe]) {
      this.p.weg[farbe] = 0;
      await this.merke();
      await this.stelleWecker();
      this.an(farbe ^ 1, { art: "gegnerDa" });
    }
    paar[1].send(JSON.stringify(this.zustand(farbe)));
    return new Response(null, { status: 101, webSocket: paar[0] });
  }
  async beende(sieger, grund) {
    const p = this.p;
    if (p.ende) return;
    p.rest = this.uhr().map((x) => Math.max(0, x));
    let dw = 0, ds = 0;
    if (p.z\u00FCge.length >= 2) {
      const w = await this.env.DB.prepare("SELECT wertung FROM nutzer WHERE id = ?").bind(p.weiss.id).first(), s = await this.env.DB.prepare("SELECT wertung FROM nutzer WHERE id = ?").bind(p.schwarz.id).first();
      if (w && s) {
        const e = sieger < 0 ? 0.5 : sieger === 0 ? 1 : 0;
        dw = elo(w.wertung, s.wertung, e);
        ds = elo(s.wertung, w.wertung, 1 - e);
        await this.env.DB.batch([
          this.env.DB.prepare("UPDATE nutzer SET wertung = MAX(100, wertung + ?), partien = partien + 1 WHERE id = ?").bind(dw, p.weiss.id),
          this.env.DB.prepare("UPDATE nutzer SET wertung = MAX(100, wertung + ?), partien = partien + 1 WHERE id = ?").bind(ds, p.schwarz.id),
          this.env.DB.prepare("INSERT OR REPLACE INTO partie VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(p.id, p.weiss.id, p.schwarz.id, sieger, grund, JSON.stringify(p.z\u00FCge), p.zeit, dw, ds, Date.now())
        ]);
      }
    }
    p.ende = { sieger, grund, dw, ds, gewertet: p.z\u00FCge.length >= 2 };
    p.remis = -1;
    await this.merke();
    await this.state.storage.deleteAlarm();
    this.alle({ art: "ende", ende: p.ende, rest: p.rest });
  }
  async alarm() {
    await this.lade();
    const p = this.p;
    if (!p || p.ende) return;
    await this.pr\u00FCfeHerz();
    const am = p.z\u00FCge.length % 2, jetzt = Date.now();
    if (p.z\u00FCge.length < 2 && jetzt - p.seit >= 12e4) return this.beende(-1, "abbruch");
    if (p.z\u00FCge.length >= 2 && this.uhr()[am] <= 0) {
      return this.beende(this.nurK\u00F6nig(am ^ 1) ? -1 : am ^ 1, "zeit");
    }
    if (p.weg[am] && jetzt - p.weg[am] >= AUSZEIT) return this.beende(p.z\u00FCge.length < 2 ? -1 : am ^ 1, p.z\u00FCge.length < 2 ? "abbruch" : "weg");
    await this.stelleWecker();
  }
  async webSocketMessage(ws, roh) {
    let m;
    try {
      m = JSON.parse(roh);
    } catch {
      return;
    }
    await this.lade();
    const p = this.p, a = ws.deserializeAttachment(), { ich, farbe } = a;
    a.seit = Date.now();
    ws.serializeAttachment(a);
    if (m.art === "ping") return ws.send('{"art":"pong"}');
    if (farbe < 0) return;
    if (m.art === "zug") {
      if (p.ende) return;
      const am = p.z\u00FCge.length % 2;
      if (am !== farbe || m.nr !== p.z\u00FCge.length) return ws.send(JSON.stringify(this.zustand(farbe)));
      const st = this.stellung();
      if (!st.z\u00FCge().includes(m.zug)) return ws.send(JSON.stringify(this.zustand(farbe)));
      const jetzt = Date.now();
      if (p.z\u00FCge.length >= 2) {
        p.rest[am] -= jetzt - p.seit;
        if (p.rest[am] <= 0) {
          p.rest[am] = 0;
          await this.merke();
          return this.beende(this.nurK\u00F6nig(am ^ 1) ? -1 : am ^ 1, "zeit");
        }
        p.rest[am] += p.plus;
      }
      p.seit = jetzt;
      p.z\u00FCge.push(m.zug);
      if (p.remis === (farbe ^ 1)) p.remis = -1;
      st.ziehe(m.zug);
      await this.merke();
      this.alle({ art: "zug", zug: m.zug, nr: p.z\u00FCge.length, rest: p.rest, am: p.z\u00FCge.length % 2 });
      const e = st.ergebnis();
      if (e) return this.beende(e.sieger, e.grund);
      return this.stelleWecker();
    }
    if (m.art === "aufgeben") {
      if (!p.ende) return this.beende(p.z\u00FCge.length < 2 ? -1 : farbe ^ 1, p.z\u00FCge.length < 2 ? "abbruch" : "aufgabe");
      return;
    }
    if (m.art === "remis") {
      if (p.ende) return;
      if (p.remis === (farbe ^ 1)) return this.beende(-1, "einigung");
      p.remis = farbe;
      await this.merke();
      return this.alle({ art: "remis", von: farbe });
    }
    if (m.art === "remisNein") {
      if (p.remis === (farbe ^ 1)) {
        p.remis = -1;
        await this.merke();
        this.alle({ art: "remisNein", von: farbe });
      }
      return;
    }
    if (m.art === "revanche") {
      if (!p.ende || p.neu) return;
      p.revanche[farbe] = true;
      await this.merke();
      if (p.revanche[0] && p.revanche[1]) {
        const id = zufall(10), stub = this.env.PARTIE.get(this.env.PARTIE.idFromName(id));
        await stub.fetch("https://partie/start", { method: "POST", body: JSON.stringify({ id, weiss: p.schwarz, schwarz: p.weiss, zeit: p.zeit, freunde: p.freunde }) });
        p.neu = id;
        await this.merke();
        return this.alle({ art: "partie", id, weiss: p.schwarz, schwarz: p.weiss, zeit: p.zeit });
      }
      return this.alle({ art: "revanche", von: farbe });
    }
    if (m.art === "textAn") {
      p.textAn[farbe] = !!m.an;
      await this.merke();
      return this.alle({ art: "textAn", textAn: p.textAn });
    }
    if (m.art === "sticker") {
      const nr = +m.nr;
      if (!(nr >= 0 && nr < 20)) return;
      return this.alle({ art: "chat", von: farbe, sticker: nr, zeit: Date.now() });
    }
    if (m.art === "text") {
      if (!p.freunde && !(p.textAn[0] && p.textAn[1])) return ws.send('{"art":"fehler","text":"textAus"}');
      const t = filtere(m.text || "");
      if (!t) return;
      const jetzt = Date.now();
      p.chatZeit = p.chatZeit || [0, 0];
      if (jetzt - p.chatZeit[farbe] < 700) return;
      p.chatZeit[farbe] = jetzt;
      return this.alle({ art: "chat", von: farbe, text: t, zeit: jetzt });
    }
  }
  async webSocketClose(ws) {
    await this.weg(ws);
  }
  async webSocketError(ws) {
    await this.weg(ws);
  }
  async weg(ws) {
    const a = ws.deserializeAttachment();
    try {
      ws.close();
    } catch {
    }
    await this.lade();
    const p = this.p;
    if (!p || !a || a.farbe < 0 || p.ende) return;
    if (this.state.getWebSockets("f" + a.farbe).filter((s) => s !== ws && s.readyState === 1).length) return;
    p.weg[a.farbe] = Date.now();
    await this.merke();
    await this.stelleWecker();
    this.an(a.farbe ^ 1, { art: "gegnerWeg", seit: p.weg[a.farbe] });
  }
};

// ../../../../root/.npm/_npx/32026684e21afda6/node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// ../../../../root/.npm/_npx/32026684e21afda6/node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    const body = JSON.stringify(error);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-ZLjZi4/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = worker_default;

// ../../../../root/.npm/_npx/32026684e21afda6/node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-ZLjZi4/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  Lobby,
  Partie,
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default,
  elo,
  filtere
};
//# sourceMappingURL=worker.js.map
