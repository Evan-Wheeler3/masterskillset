// The sea that follows you in: a map of 20 cm squares. A square that is dug below the sea fills once a neighbour is full, so water only ever runs in from a coast.
import { EX, EZ, HEAD, hill } from './ground.js'; import { LENGTH } from './rules.js';
export const SQ = .2, SW = Math.round(EX * 2 / SQ), SH = Math.round(EZ * 2 / SQ), DEEP = 2.5; const LINE = -.05, RISE = .16;
export class Sea {
  // last: the chapter that ends at the Gulf. The others end when the canal is LENGTH long
  constructor(ground, last = true) { this.g = ground; this.last = last; this.end = last ? 0 : Math.round((HEAD - LENGTH + EX) / SQ); this.open = new Uint8Array(SW * SH); this.from = new Uint8Array(SW * SH); this.px = new Uint8Array(SW * SH * 2); this.rising = new Map(); this.cols = new Uint8Array(SW); this.need = 0; this.got = 0; this.joined = false; this.fresh = true; this.front = null;
    for (let k = 0; k < SH; k++) for (let i = 0; i < SW; i++) { const x = (i + .5) * SQ - EX, z = (k + .5) * SQ - EZ, h = hill(x, z); if (h < LINE) { const o = i + SW * k; this.open[o] = 1; this.from[o] = x > 0 ? 1 : 2; this.px[o * 2] = 255; this.px[o * 2 + 1] = Math.min(255, -h / DEEP * 255); if (Math.abs(z) < 3) this.cols[i] = 1; } }
    for (let i = 0; i < SW; i++) if (i >= this.end && !this.cols[i]) this.need++; this.east = this.cols.lastIndexOf(0); this.west = this.cols.indexOf(0); }
  // Looks again at the squares round a dig
  probe(x, z, r) { const q = v => Math.floor(v / SQ), i0 = Math.max(0, q(x - r + EX)), i1 = Math.min(SW - 1, q(x + r + EX)), k0 = Math.max(0, q(z - r + EZ)), k1 = Math.min(SH - 1, q(z + r + EZ)); const B = this.box; this.box = B ? [Math.min(B[0], i0), Math.max(B[1], i1), Math.min(B[2], k0), Math.max(B[3], k1)] : [i0, i1, k0, k1]; for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) { const o = i + SW * k, X = (i + .5) * SQ - EX, Z = (k + .5) * SQ - EZ; if (this.g.at(X, LINE, Z) <= .005) continue; const d = this.g.ray(X, LINE + .01, Z, 0, -1, 0, DEEP), deep = Math.min(255, (d < 0 ? DEEP : d) / DEEP * 255); if (deep !== this.px[o * 2 + 1] && hill(X, Z) > LINE) { this.px[o * 2 + 1] = deep; this.fresh = true; } if (!this.open[o]) { this.open[o] = 1; for (const n of this.round(o)) if (this.px[n * 2] > 130) { this.fill(o, this.from[n]); break; } } } }
  round(o) { const i = o % SW, l = []; if (i) l.push(o - 1); if (i < SW - 1) l.push(o + 1); if (o >= SW) l.push(o - SW); if (o < SW * (SH - 1)) l.push(o + SW); return l; }
  fill(o, from) { if (this.from[o]) return; this.from[o] = from; this.rising.set(o, 0); const i = o % SW; if (!this.cols[i]) { this.cols[i] = 1; if (i >= this.end) this.got++; } if (from === 1 && (!this.front || i < this.front.i)) this.front = { i, x: (i + .5) * SQ - EX, z: ((o / SW | 0) + .5) * SQ - EZ }; if (!this.last && i <= this.end) this.joined = true; }
  // Returns how many squares began to fill
  step(dt) { let n = 0; if (!this.rising.size) return 0; this.fresh = true; for (const [o, was] of [...this.rising]) { const v = was + dt / RISE; this.px[o * 2] = Math.min(255, v * 255); if (was <= .5 && v > .5) for (const q of this.round(o)) { if (!this.open[q]) continue; if (!this.from[q]) { this.fill(q, this.from[o]); n++; } else if (this.from[q] !== this.from[o]) this.joined = true; } if (v >= 1) this.rising.delete(o); else this.rising.set(o, v); } return n; }
  settle() { for (let i = 0; i < 20000 && this.rising.size; i++) this.step(.1); }
  get part() { return Math.min(1, this.got / this.need); }
  // Is there water to swim in here
  wet(x, z) { const i = Math.floor((x + EX) / SQ), k = Math.floor((z + EZ) / SQ); return i < 0 || i >= SW ? true : k < 0 || k >= SH ? hill(x, z) < 0 : this.px[(i + SW * k) * 2] > 128; }
}
