// The steel: a bar that heats, cools and moves. No graphics here, so balance.mjs can test it alone.
// Units: millimetres, seconds, degrees Celsius, joules, megapascals.
//
// The bar is a grid of N slices along its length by M cells across its width. Every cell keeps its volume for ever:
// make it thinner and it must become longer or wider, which is what forging is.
//   th  thickness of each cell      dx  length of each slice      off  where the slice's spine side sits (z)
//   ang bend of each slice          T   temperature
export const N = 104, M = 16;
export const STOCK = { w: 24, h: 8 }, TANG = 45, BLADE = 145, TOTAL = TANG + BLADE, HELD = 30;
export const COLD = 750, WORK = 850, HOT = 1180, BURN = 1235;
const { exp, log, min, max, abs, sqrt, hypot, sin, cos } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };

// The knife to aim for: width, and thickness from spine (v = 0) to cutting edge (v = 1), at distance x from the held end
export const goalWidth = x => { const n = mix(STOCK.w, 32, ease((x - TANG) / 9)), t = clamp((x - 136) / (TOTAL - 136)); return n * max(.05, 1 - t ** 2.1); };
export const goalThick = (x, v) => mix(STOCK.h, mix(4.8, 3.2, clamp((x - TANG) / BLADE)) * (1 - .6 * v), ease((x - TANG + 3) / 9));
const goalVolume = () => { let s = 0; for (let x = .25; x < TOTAL; x += .5) for (let j = 0; j < M; j++) s += goalWidth(x) / M * goalThick(x, (j + .5) / M) * .5; return s; };

// Pressure needed to move carbon steel. It roughly triples from bright yellow to dull red.
export const strength = T => min(900, 58 * exp((1100 - T) / 265));
export const NAMES = [[200, 'Cold'], [480, 'Black heat'], [620, 'Faint red'], [740, 'Dark red'], [850, 'Cherry red'], [950, 'Orange red'], [1060, 'Orange'], [1160, 'Yellow orange'], [1240, 'Yellow'], [1e9, 'White: burning']];
export const colourName = T => NAMES.find(n => T < n[0])[1];

export const HAMMER = {
  face: { rx: 15, rz: 15, along: .62, crown: (x, z) => .32 * ((x * x + z * z) / 225) ** 1.6 },
  pein: { rx: 9, rz: 16, along: .86, crown: (x, z) => x * x / 17 + .3 * (z / 16) ** 4 },
};

export class Steel {
  constructor() {
    this.len0 = goalVolume() * 1.02 / (STOCK.w * STOCK.h);
    const c = N * M, F = n => new Float32Array(n);
    this.V = F(c).fill(this.len0 / N * STOCK.w / M * STOCK.h); this.th = F(c).fill(STOCK.h); this.T = F(c).fill(22);
    this.scale = F(c).fill(.35); this.stress = F(c); this.burnt = F(c); this.grain = F(c); this.q = F(c);
    this.dx = F(N).fill(this.len0 / N); this.off = F(N).fill(-STOCK.w / 2); this.ang = F(N);
    this.px = F(N + 1); this.pz = F(N + 1); this.dir = F(N + 1); this.s = F(N + 1); // centre line and arc length
    this.blows = 0; this.coldBlows = 0; this.heats = 0; this.crack = null; this.peak = 22; this.acc = 0;
    this.trace();
  }
  dz(i, j) { const k = i * M + j; return this.V[k] / (this.th[k] * this.dx[i]); }
  width(i) { let w = 0; for (let j = 0; j < M; j++) w += this.dz(i, j); return w; }
  get length() { return this.s[N]; }
  trace() { let a = 0; for (let i = 0; i < N; i++) { const b = a + this.ang[i], m = (a + b) / 2; this.dir[i] = a; this.px[i + 1] = this.px[i] + this.dx[i] * cos(m); this.pz[i + 1] = this.pz[i] + this.dx[i] * sin(m); this.s[i + 1] = this.s[i] + this.dx[i]; a = b; } this.dir[N] = a; }
  // Which slice and cell lies under a point, seen from above. Returns arc length and sideways distance too.
  locate(x, z) { let best = 1e9, i = 0; for (let k = 0; k < N; k++) { const d = hypot(x - (this.px[k] + this.px[k + 1]) / 2, z - (this.pz[k] + this.pz[k + 1]) / 2); if (d < best) { best = d; i = k; } } const a = this.dir[i], X = x - (this.px[i] + this.px[i + 1]) / 2, Z = z - (this.pz[i] + this.pz[i + 1]) / 2; return { i, s: this.s[i] + this.dx[i] / 2 + X * cos(a) + Z * sin(a), z: Z * cos(a) - X * sin(a) }; }
  // Mean temperature, and hottest and coldest cells, of the slices between two arc lengths
  heat(a = TANG - 3, b = 1e9) { let t = 0, n = 0, hi = 0, lo = 1e9; for (let i = 0; i < N; i++) if (this.s[i + 1] > a && this.s[i] < b) for (let j = 0; j < M; j++) { const T = this.T[i * M + j]; t += T * this.dx[i]; n += this.dx[i]; hi = max(hi, T); lo = min(lo, T); } return { mean: n ? t / n : 22, hi, lo }; }

  // Heat flow. Radiation and contact use real physical constants; `fire` heats faster than real life (see FIRE_SPEED).
  step(dt, fire = null, rest = false) { this.acc = min(this.acc + dt, .5); while (this.acc >= .05) { this.acc -= .05; this.tick(.05, fire, rest); } }
  tick(dt, fire, rest) {
    const { T, q, th, dx } = this, c4 = t => ((t + 273) / 1000) ** 4, RC = 5.3; // RC: heat capacity, J per cubic cm per degree
    for (let i = 0; i < N; i++) {
      const f = fire ? fire((this.s[i] + this.s[i + 1]) / 2) : 0;
      for (let j = 0; j < M; j++) {
        const k = i * M + j, t = T[k], h = th[k] / 1000; let w = -(c4(t) - c4(22)) * 45.4 - .020 * (t - 22); // kW per square metre, each face
        let r = 2 * w; if (rest) r -= .05 * max(0, t - 60);
        if (f > 0) r = mix(r, 2 * FIRE_SPEED * ((c4(FIRE_T) - c4(t)) * 45.4 + .06 * (FIRE_T - t)), f);
        q[k] = r / (RC * 1000 * h) * (j === 0 || j === M - 1 ? 1.12 : 1);
        if (i === N - 1) q[k] *= 1.3;
        const dzz = this.dz(i, j), a = 6.2, cx = min(.2 / dt, a / (dx[i] * dx[i])), cz = min(.2 / dt, a / (dzz * dzz));
        if (i) q[k] += (T[k - M] - t) * cx; if (i < N - 1) q[k] += (T[k + M] - t) * cx; if (j) q[k] += (T[k - 1] - t) * cz; if (j < M - 1) q[k] += (T[k + 1] - t) * cz;
      }
    }
    for (let k = 0; k < T.length; k++) {
      const t = T[k] = clamp(T[k] + q[k] * dt, 20, 1420);
      if (t > 650) this.scale[k] = min(1, this.scale[k] + dt * .035 * exp((t - 1000) / 260));
      if (t > 1050) this.grain[k] += dt * exp((t - 1150) / 70) * .02;
      if (t > BURN) this.burnt[k] = min(1, this.burnt[k] + dt * (t - BURN) / 420);
      if (t > this.peak) this.peak = t;
    }
  }

  // One blow. turn: quarter turns of the bar (0 and 2 flat, 1 and 3 on edge). s: arc length, z: sideways position (flat only). E: joules.
  strike(s, z, E, tool = 'face', turn = 0) {
    this.blows++; const edge = turn & 1, h = HAMMER[tool], out = edge ? this.upset(s, E, h, turn === 1 ? 0 : 1) : this.squash(s, z, E, h);
    if (out.T < COLD) { this.coldBlows++; if (out.i >= 0) for (let i = max(0, out.i - 3); i < min(N, out.i + 4); i++) for (let j = 0; j < M; j++) { const k = i * M + j; this.stress[k] += E / 12 * .13 * clamp((COLD + 60 - out.T) / 260); if (this.stress[k] > 1 && !this.crack && out.T < COLD) { this.crack = { i: out.i, side: edge ? (turn === 1 ? 0 : 1) : 1 }; out.cracked = true; } } }
    this.trace(); return out;
  }
  // Flat blow: the hammer sinks to the depth where the work done on the steel uses up its energy, so high spots are hit first
  squash(s, z, E, h) {
    const { th, T, V, dx } = this, hit = []; let top = 0, Tm = 0, wt = 0, ci = -1;
    const iw = this.at(s), w = this.width(iw), mid = this.off[iw] + w / 2, lean = clamp((z - mid) / (w / 2 + 1), -1, 1), tilt = Math.sign(lean) * ease((abs(lean) - .3) / .6) * .085;
    for (let i = 0; i < N; i++) {
      const x = (this.s[i] + this.s[i + 1]) / 2 - s; if (abs(x) > h.rx) continue; let zz = this.off[i];
      for (let j = 0; j < M; j++) { const d = this.dz(i, j), Z = zz + d / 2 - z; zz += d; if (abs(Z) > h.rz) continue; const k = i * M + j, up = h.crown(x, Z) - tilt * Z; hit.push([k, up, d * dx[i], i]); top = max(top, th[k] - up); const g = exp(-(x * x + Z * Z) / 50); Tm += T[k] * g; wt += g; }
    }
    if (!hit.length || wt < 1e-6) return { miss: true, T: 22, i: -1, moved: 0 };
    ci = iw; Tm /= wt;
    const work = H => { let e = 0; for (const [k, up, a] of hit) { const n = max(1.1, H + up); if (n < th[k]) e += strength(T[k]) * (1 + 1.1 / th[k]) * a * (th[k] - n) / 1000; } return e; };
    let lo = top - 3.5, hi = top; for (let n = 0; n < 22; n++) { const m = (lo + hi) / 2; work(m) > E ? lo = m : hi = m; }
    const rows = new Map(); let moved = 0;
    for (const [k, up, a, i] of hit) { const n = max(1.1, hi + up); if (n < th[k]) { const e = log(th[k] / n); moved += a * (th[k] - n); let r = rows.get(i); if (!r) rows.set(i, r = []); r.push([k % M, e, n]); T[k] -= min(45, 90 / th[k]) * clamp((T[k] - 100) / 900); this.scale[k] *= .25; } }
    for (const [i, r] of rows) {
      const old = [], w0 = this.width(i); let zc = this.off[i], acc = 0; for (let j = 0; j < M; j++) { old.push(acc); acc += this.dz(i, j); }
      const jc = clamp(old.findLastIndex(v => v + zc <= z), 0, M - 1); let ex = 0, sz = 0, slope = 0, vt = 0, zz = 0;
      for (const [j, e] of r) ex += V[i * M + j] * e; for (let j = 0; j < M; j++) vt += V[i * M + j];
      for (const [j, e] of r) { const Z = old[j] - w0 / 2; slope += e * Z * w0 / M; } slope *= 12 / w0 ** 3; // steel that lengthens on one side only bends the bar
      dx[i] *= exp(h.along * ex / vt); this.ang[i] -= slope * h.along * .2 * dx[i];
      for (const [j, , n] of r) th[i * M + j] = n;
      for (let j = 0; j < jc; j++) zz += this.dz(i, j); // the steel under the hammer stays put and pushes both sides outward
      this.off[i] = zc + old[jc] - zz;
    }
    this.relax(); return { T: Tm, i: ci, moved, depth: top - hi };
  }
  // Blow on the narrow side: side 0 is the spine, 1 the cutting edge. First straightens a bend, then narrows the bar.
  upset(s, E, h, side) {
    const { th, T, V, dx } = this, i0 = this.at(s); if (s > this.length + 6 || s < HELD - 5) return { miss: true, T: 22, i: -1, moved: 0 };
    let bend = 0, Tm = 0, n = 0; for (let i = 0; i < N; i++) { const d = abs((this.s[i] + this.s[i + 1]) / 2 - s); if (d < 26) { bend += this.ang[i]; if (d < 8) { for (let j = 0; j < M; j++) Tm += T[i * M + j]; n += M; } } } Tm /= n || 1; if (!n) return { miss: true, T: 22, i: -1, moved: 0 };
    const hump = side ? -bend : bend; let bent = 0; // a hump toward the hammer is pushed flat
    if (hump > .004) { const need = strength(Tm) / 58 * 5 * min(1, hump / .1), f = min(1, E / need) * min(1, .09 / hump); for (let i = 0; i < N; i++) if (abs((this.s[i] + this.s[i + 1]) / 2 - s) < 26) this.ang[i] *= 1 - f; bent = hump * f; E = max(0, E - need * .9); }
    const near = clamp((s - (this.length - 34)) / 30), tilt = near * .6, hit = []; let top = 0; // toward the tip the hammer is leaned over, to draw a taper
    for (let i = 0; i < N; i++) { const x = (this.s[i] + this.s[i + 1]) / 2 - s; if (abs(x) > h.rx) continue; const w = this.width(i), up = h.crown(x, 0) - tilt * x; let t = 0, tt = 0; for (let j = 0; j < M; j++) { t += th[i * M + j]; tt += T[i * M + j]; } hit.push([i, w, up, t / M * dx[i], strength(tt / M)]); top = max(top, w - up); }
    const work = H => { let e = 0; for (const [, w, up, a, st] of hit) { const m = max(1.6, H + up); if (m < w) e += st * 1.35 * a * (w - m) / 1000; } return e; };
    let lo = top - 9, hi = top; for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; work(m) > E ? lo = m : hi = m; } let moved = 0;
    if (E > .05) for (const [i, w, up, a] of hit) {
      const m = max(1.6, hi + up); if (m >= w) continue; const e = log(w / m); moved += a * (w - m); let sum = 0; const g = [];
      for (let j = 0; j < M; j++) { const v = side ? 1 - (j + .5) / M : (j + .5) / M; g[j] = (.45 + .9 * (1 - v) ** 2) * (STOCK.h / th[i * M + j]) ** .3; sum += g[j] / M; T[i * M + j] -= 7; }
      dx[i] *= exp(.42 * e); for (let j = 0; j < M; j++) th[i * M + j] *= exp(.58 * e * g[j] / sum);
      const w2 = this.width(i), k = w2 / m; for (let j = 0; j < M; j++) th[i * M + j] *= k; // exact volume
      this.off[i] += (w - m) * (side ? .32 : .68); this.scale[i * M + (side ? M - 1 : 0)] *= .3;
    }
    this.relax(); return { T: Tm, i: i0, moved, bent, depth: top - hi };
  }
  at(s) { let i = 0; while (i < N - 1 && this.s[i + 1] < s) i++; return i; }
  // Neighbouring slices are one piece of steel, so steps between them even out
  relax() { const { dx, off, th } = this; const d = dx.slice(), o = off.slice(); for (let i = 1; i < N - 1; i++) { off[i] = o[i] * .7 + (o[i - 1] + o[i + 1]) * .15; } let t = 0, u = 0; for (let i = 0; i < N; i++) t += d[i]; for (let i = 1; i < N - 1; i++) dx[i] = d[i] * .84 + (d[i - 1] + d[i + 1]) * .08; for (let i = 0; i < N; i++) u += dx[i]; for (let i = 0; i < N; i++) dx[i] *= t / u; }

  // How close the bar is to the knife. Every part is 0 to 1.
  measure() {
    let we = 0, te = 0, be = 0, n = 0, bn = 0, tip = 0, thick = 0, tn = 0, bev = 0, vn = 0; const L = this.length;
    for (let i = 0; i < N; i++) {
      const x = (this.s[i] + this.s[i + 1]) / 2; if (x < TANG + 4) continue; const d = this.dx[i], w = this.width(i), g = goalWidth(x);
      if (x < TOTAL) { we += abs(w - g) * d; n += d; } else we += w * d;
      let z = 0; for (let j = 0; j < M; j++) { const a = this.dz(i, j), v = (z + a / 2) / w; z += a; const t = this.th[i * M + j]; te += abs(t - goalThick(x, v)) * a * d; tn += a * d; if (v < .5) { thick += t * a * d; vn += a * d; } }
      if (x < L - 26) { const e = (this.th[i * M + M - 1] + this.th[i * M + M - 2]) / 2, p = (this.th[i * M] + this.th[i * M + 1] + this.th[i * M + 2]) / 3; bev += clamp((1 - e / p) / .52) * d; bn += d; }
    }
    tip = this.width(N - 1); const mean = thick / vn; let bend = 0, X = this.px[N], Z = this.pz[N], q = hypot(X, Z); for (let i = 0; i <= N; i++) bend = max(bend, abs(this.px[i] * Z - this.pz[i] * X) / q);
    return { length: L, tip, thick: mean, bend, point: clamp((STOCK.w - tip) / (STOCK.w - 5)), drawn: clamp((L - this.len0) / (TOTAL - 7 - this.len0)), bevel: bn ? bev / bn : 0,
      outline: clamp(1 - (we / max(n, 1)) / 11), section: clamp(1 - (te / tn - .15) / 2.6), size: clamp(1 - abs(L - TOTAL) / 45), straight: clamp(1 - (bend - 1) / 14) };
  }
  report() {
    let b = 0, g = 0; for (let k = TANG * M; k < N * M; k++) { b = max(b, this.burnt[k]); g = max(g, this.grain[k]); }
    const m = this.measure(), care = clamp(1 - this.coldBlows * .035 - (this.crack ? .5 : 0)) , heat = clamp(1 - b * 1.2 - max(0, g - .6) * .25);
    return { ...m, burnt: b, grain: g, care, fire: heat, score: Math.round(100 * (m.outline * .24 + m.section * .24 + m.size * .12 + m.straight * .14 + care * .12 + heat * .14) * (this.crack ? .7 : 1) * (b > .5 ? .75 : 1)) };
  }
}
export const FIRE_T = 1285, FIRE_SPEED = 4.6;
// How much of the fire a point on the bar feels, when the bar's held end is pushed in by `push` (0 to 1)
export const fireAt = push => { const from = mix(130, 10, push); return s => ease((s - from) / 22); };
