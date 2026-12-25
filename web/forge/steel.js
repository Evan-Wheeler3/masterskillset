// The steel, without graphics, so balance.mjs can test it alone. Millimetres, seconds, degrees Celsius.
// Heat flows for real (at game speed). Hammering is guided: every design is a row of stages from bar to blade, and each blow
// moves the steel under it toward the next stage. Volume is kept throughout, so thinner still means longer or wider.
export const N = 104, M = 16, TANG = 45, HELD = 30;
export const COLD = 760, WORK = 860, READY = 1030, BURN = 1222;
const { exp, log, min, max, abs, round } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const lerp = (pts, x) => { let i = 0; while (i < pts.length - 2 && x > pts[i + 1][0]) i++; const a = pts[i], b = pts[i + 1]; return mix(a[1], b[1], ease((x - a[0]) / (b[0] - a[0])) * .5 + clamp((x - a[0]) / (b[0] - a[0])) * .5); };
export const NAMES = [[200, 'Cold'], [480, 'Black heat'], [620, 'Faint red'], [740, 'Dark red'], [850, 'Cherry red'], [950, 'Orange red'], [1060, 'Orange'], [1160, 'Yellow orange'], [1222, 'Yellow'], [1e9, 'White: burning']];
export const colourName = T => NAMES.find(n => T < n[0])[1];

// Outline: top (spine) and bottom (edge) of the finished shape, by distance from the held end. th: thickness there; v is 0 at the spine, 1 at the edge.
const tang = (x, w, f) => mix(w, f, ease((x - TANG + 4) / 8));
export const DESIGNS = {
  knife: { name: 'Hunting knife', L: 190, w: 24, h: 9, price: 40, steps: ['Forge the point', 'Draw it out', 'Hammer the bevel'],
    top: x => -tang(x, 11, 14) + 9 * ease((x - 145) / 46), bot: x => tang(x, 11, 16) - 21 * clamp((x - 120) / 70) ** 2.3, th: (x, v) => tang(x, 7, 4.6 - x * .006) * (1 - .66 * v * ease((x - 42) / 9)) },
  cleaver: { name: 'Kitchen cleaver', L: 190, w: 34, h: 10, price: 65, cost: 90, steps: ['Square the end', 'Spread it wide', 'Hammer the bevel'],
    top: x => -tang(x, 11, 23) + 5 * ease((x - 180) / 10), bot: x => tang(x, 11, 33) - 7 * ease((x - 176) / 14), th: (x, v) => tang(x, 7, 4.2) * (1 - .68 * v * ease((x - 42) / 9)) },
  dagger: { name: 'Dagger', L: 225, w: 24, h: 9, price: 85, cost: 180, both: true, steps: ['Forge the point', 'Draw it out', 'Bevel both edges'],
    top: x => -tang(x, 9, 15) * dag(x), bot: x => tang(x, 9, 15) * dag(x), th: (x, v) => tang(x, 7, 5.6 - x * .007) * (1 - .66 * abs(v * 2 - 1) ** 1.3 * ease((x - 42) / 9)) },
  axe: { name: 'Bearded axe', L: 150, w: 36, h: 17, price: 110, cost: 320, axe: true, steps: ['Start the flare', 'Spread the beard', 'Thin the edge'],
    top: x => -lerp([[0, 18], [44, 17], [80, 19], [132, 30], [150, 20]], x), bot: x => lerp([[0, 18], [44, 17], [66, 22], [92, 48], [136, 64], [150, 50]], x), th: x => mix(16, 2, ease((x - 30) / 122) * .75 + clamp((x - 36) / 114) * .25) },
  sword: { name: 'Short sword', L: 310, w: 26, h: 11, price: 160, cost: 550, both: true, steps: ['Forge the point', 'Draw it out', 'Bevel both edges'],
    top: x => -leaf(x), bot: x => leaf(x), th: (x, v) => tang(x, 7, 6.2 - x * .006) * (1 - .66 * abs(v * 2 - 1) ** 1.3 * ease((x - 42) / 9)) },
};
const dag = x => max(.04, 1 - .30 * clamp((x - 50) / 130) - .70 * clamp((x - 165) / 60) ** 1.7);
const leaf = x => x < TANG - 4 ? 9 : mix(9, lerp([[41, 18], [130, 14.5], [225, 19], [270, 14], [310, .8]], x), ease((x - TANG + 4) / 8));

// Cut a shape into slices of the given share of its volume; every cell across a slice holds the same volume
function slice(share, V, top, bot, th, L) {
  const K = 900, cum = new Float64Array(K + 1), area = x => { let a = 0; for (let j = 0; j < 12; j++) a += th(x, (j + .5) / 12); return a / 12 * max(.8, bot(x) - top(x)); };
  for (let k = 0; k < K; k++) cum[k + 1] = cum[k] + area((k + .5) / K * L) * L / K; const f = V / cum[K], dx = new Float32Array(N), T = new Float32Array(N * M), off = new Float32Array(N); let k = 0, x0 = 0, s = 0;
  for (let i = 0; i < N; i++) { s += share[i]; while (k < K - 1 && cum[k + 1] < s * cum[K]) k++; const x1 = i === N - 1 ? L : (k + clamp((s * cum[K] - cum[k]) / (cum[k + 1] - cum[k]))) / K * L, x = (x0 + x1) / 2; dx[i] = max(.05, x1 - x0); off[i] = top(x); x0 = x1; let v = 0, tot = 0; for (let j = 0; j < 48; j++) tot += th(x, (j + .5) / 48); let j = 0, a = 0; for (let q = 0; q < 48; q++) { a += th(x, (q + .5) / 48); while (j < M && a >= (j + .5) / M * tot) T[i * M + j++] = th(x, (q + .5) / 48); } while (j < M) T[i * M + j++] = th(x, 1); }
  return { dx, th: T, off, f };
}
function fit(V, make) { let lo = 20, hi = 700; for (let n = 0; n < 34; n++) { const L = (lo + hi) / 2, s = make(L); let a = 0; for (let k = 0; k < 300; k++) { const x = (k + .5) / 300 * L; let t = 0; for (let j = 0; j < 8; j++) t += s.th(x, (j + .5) / 8); a += t / 8 * max(.8, s.bot(x) - s.top(x)) * L / 300; } a > V ? hi = L : lo = L; } return { ...make(lo), L: lo }; }

export class Steel {
  constructor(kind = 'knife') {
    const d = this.design = DESIGNS[kind], c = N * M, F = n => new Float32Array(n); this.kind = kind; let V = 0; const share = [], e = d.L / N;
    for (let i = 0; i < N; i++) { let a = 0; const x = (i + .5) * e; for (let j = 0; j < 24; j++) a += d.th(x, (j + .5) / 24) / 24; share.push(a * max(.8, d.bot(x) - d.top(x)) * e); V += share[i]; } for (let i = 0; i < N; i++) share[i] /= V;
    const { w, h } = d, len0 = this.len0 = V / (w * h), flat = { top: () => -w / 2, bot: () => w / 2, th: () => h, L: len0 };
    const point = fit(V, L => { const n = kind === 'cleaver' ? .8 : .24, t = x => mix(1, n, clamp((x - L + 26) / 26) ** 1.3); return d.axe ? { top: x => -mix(w / 2, w / 2 + 3, ease((x - 40) / 40)), bot: x => mix(w / 2, 34, ease((x - 38) / (L - 38))), th: x => mix(h, h * .72, ease((x - 36) / (L - 36))) } : { top: x => -w / 2 * t(x), bot: x => w / 2 * t(x), th: () => h }; });
    const drawn = fit(V, L => { const k = x => x < TANG ? x : TANG + (x - TANG) * (d.L - TANG) / (L - TANG); return { top: x => d.top(k(x)), bot: x => d.bot(k(x)), th: x => d.axe ? max(4.6, d.th(k(x))) : d.th(k(x), d.both ? .5 : 0) }; });
    const all = [flat, point, drawn, { ...d, th: d.th }]; this.stage = all.map(s => slice(share, V, s.top, s.bot, s.th, s.L));
    this.V = F(c); for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) this.V[i * M + j] = share[i] * V / M;
    this.weight = [0, 1, 2].map(k => { const a = this.stage[k], b = this.stage[k + 1], o = F(N); let m = 0; for (let i = 0; i < N; i++) { let t = 0; for (let j = 0; j < M; j++) t += abs(log(b.th[i * M + j] / a.th[i * M + j])) / M; o[i] = t + abs(log(b.dx[i] / a.dx[i])); if (this.stage[3].dx[i] && i < N * HELD / d.L) o[i] = 0; m = max(m, o[i]); } for (let i = 0; i < N; i++) o[i] /= m; return o; });
    this.p = F(c); this.rough = F(c); this.th = F(c).fill(h); this.T = F(c).fill(22); this.scale = F(c).fill(.35); this.q = F(c); this.polish = F(N); this.burnt = 0;
    this.dx = F(N); this.off = F(N); this.px = F(N + 1); this.pz = F(N + 1); this.dir = F(N + 1); this.s = F(N + 1); this.phase = 0; this.blows = 0; this.heats = 1; this.acc = 0; this.form();
  }
  dz(i, j) { const k = i * M + j; return this.V[k] / (this.th[k] * this.dx[i]); }
  width(i) { let w = 0; for (let j = 0; j < M; j++) w += this.dz(i, j); return w; }
  get length() { return this.s[N]; }
  at(s) { let i = 0; while (i < N - 1 && this.s[i + 1] < s) i++; return i; }
  form() { // the shape from how far each cell has come
    for (let i = 0; i < N; i++) { let m = 0; for (let j = 0; j < M; j++) { const k = i * M + j, p = this.p[k], a = min(2, p | 0), t = p - a; m += p / M; this.th[k] = exp(mix(log(this.stage[a].th[k]), log(this.stage[a + 1].th[k]), t)) * (1 + this.rough[k] * (1 - this.polish[i])); } const a = min(2, m | 0), t = m - a; this.dx[i] = exp(mix(log(this.stage[a].dx[i]), log(this.stage[a + 1].dx[i]), t)); this.off[i] = mix(this.stage[a].off[i], this.stage[a + 1].off[i], t); }
    for (let i = 0; i < N; i++) { this.s[i + 1] = this.s[i] + this.dx[i]; this.px[i + 1] = this.s[i + 1]; }
  }
  heat(a = TANG - 5, b = 1e9) { let t = 0, n = 0, hi = 0; for (let i = 0; i < N; i++) if (this.s[i + 1] > a && this.s[i] < b) for (let j = 0; j < M; j += 3) { const T = this.T[i * M + j]; t += T * this.dx[i]; n += this.dx[i]; hi = max(hi, T); } return { mean: n ? t / n : 22, hi }; }
  // fire: how hard it burns, 0 to about 1.5. cool: speed of cooling at the anvil compared with real life.
  step(dt, fire = 0, cool = 1.1) { this.acc = min(this.acc + dt, .5); while (this.acc >= .05) { this.acc -= .05; this.tick(.05, fire, cool); } }
  tick(dt, fire, cool) {
    const top = 1240 + 24 * clamp((fire - .5) / .5), { T, q, th, dx } = this, c4 = t => ((t + 273) / 1000) ** 4;
    for (let i = 0; i < N; i++) { const f = fire * ease(((this.s[i] + this.s[i + 1]) / 2 - 6) / 20); for (let j = 0; j < M; j++) {
      const k = i * M + j, t = T[k], h = th[k] / 1000; let r = -((c4(t) - c4(22)) * 45.4 + .02 * (t - 22)) * 2 * cool; if (f > 0) r = 2 * f * 19 * ((c4(top) - c4(t)) * 45.4 + .09 * (top - t)) * min(1.6, (th[k] / 6) ** .6);
      q[k] = clamp(r / (5300 * h), -400, 900); const dzz = this.dz(i, j), cx = min(4, 14 / (dx[i] * dx[i])), cz = min(4, 14 / (dzz * dzz));
      if (i) q[k] += (T[k - M] - t) * cx; if (i < N - 1) q[k] += (T[k + M] - t) * cx; if (j) q[k] += (T[k - 1] - t) * cz; if (j < M - 1) q[k] += (T[k + 1] - t) * cz; } }
    let b = 0; for (let k = 0; k < T.length; k++) { const t = T[k] = clamp(T[k] + q[k] * dt, 20, 1400); if (t > 650) this.scale[k] = min(1, this.scale[k] + dt * .06 * exp((t - 1000) / 260)); if (t > BURN) b++; } this.burnt = min(1, this.burnt + b / T.length * dt * .35);
  }
  // Work left at each place in this phase, and the best place to hit next: { s, z }
  left(i) { let m = 0; for (let j = 0; j < M; j++) m += clamp(this.phase + 1 - this.p[i * M + j]); return m / M * this.weight[this.phase][i]; }
  get done() { let a = 0, b = 0; for (let i = 0; i < N; i++) { const w = this.weight[this.phase][i]; a += w; b += this.left(i); } return a ? 1 - b / a : 1; }
  spot(last = -99, r = .5) {
    let best = -1, bi = N - 1; for (let i = 0; i < N; i++) { const x = (this.s[i] + this.s[i + 1]) / 2; let v = 0; for (let k = max(0, i - 6); k < min(N, i + 7); k++) v += this.left(k); v *= (abs(x - last) < 16 ? .72 : 1) * clamp((this.T[i * M + 8] - 740) / 160, .05, 1); if (v > best) { best = v; bi = i; } }
    const w = this.width(bi); let z = this.off[bi] + w / 2; if (this.phase === 2 && !this.design.axe) { let a = 0, b = 0; for (let j = 0; j < 5; j++) { a += this.p[bi * M + j]; b += this.p[bi * M + M - 1 - j]; } z = this.design.both && a < b ? this.off[bi] + w * .24 : this.off[bi] + w * .76; } else if (this.design.axe || this.kind === 'cleaver') z = this.off[bi] + w * (.32 + .36 * r); return { s: min((this.s[bi] + this.s[bi + 1]) / 2, this.length - 5), z };
  }
  // One blow at arc length s, sideways z. power about 1; good: how clean it was, 0 to 1. onEdge: the bar stands on its side.
  strike(s, z, power, good, onEdge) {
    this.blows++; const i0 = this.at(s), T = this.heat(s - 9, s + 9).mean, soft = clamp((T - 640) / 290, .06, 1), R = 14 + 7 * power, lim = this.phase + 1; let moved = 0;
    for (let i = 0; i < N; i++) { const x = (this.s[i] + this.s[i + 1]) / 2 - s; if (abs(x) > R * 2) continue; let zz = this.off[i]; const gx = exp(-((x / R) ** 4)); for (let j = 0; j < M; j++) { const k = i * M + j, d = this.dz(i, j), Z = zz + d / 2 - z; zz += d; const gz = onEdge ? 1 : (this.phase === 2 ? .3 + .7 * exp(-((Z / 17) ** 4)) : .6 + .4 * exp(-((Z / 24) ** 4))), a = [.36, .74, .78][this.phase] * power * soft * gx * gz, was = this.p[k]; this.p[k] = min(lim, max(was, was + a)); moved += this.p[k] - was; if (gx > .5) { this.scale[k] *= .3; T > 700 && (this.T[k] -= 6); } this.rough[k] = clamp(this.rough[k] * (1 - .5 * gx * good) + (Math.sin(i * 1.7 + this.blows * 5) * .5 + (Math.random() - .5)) * .05 * gx * (1.15 - good), -.14, .14); } }
    const next = this.done > .9; if (next) { for (let k = 0; k < this.p.length; k++) this.p[k] = max(this.p[k], lim); } this.form(); return { T, soft, moved, i: i0, next };
  }
}
