// The valley: one watershed from High Tarn to the sea, computed once at load into 2 m grids.
// Water is a level per cell, so creeks, falls, lakes and sea are one surface with one set of questions.
export const N = 641, STEP = 2, HALF = 640;
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v); }
export const fbm = (x, y, o = 4) => { let s = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y); t += a; a *= .5; x = x * 2.03 + 17.1; y = y * 2.03 - 9.7; } return s / t; };

export const ZONES = {
  creek: { id: 1, name: 'Fern Creek', note: 'Quick, clear water under the birches' }, falls: { id: 2, name: 'Fallwater', note: 'Cold steps down from the tarn' },
  lake: { id: 3, name: 'Mirror Lake', note: 'Still, deep, and older than the maps' }, river: { id: 4, name: 'Silver River', note: 'Wide bends and long glides' },
  marsh: { id: 5, name: 'Lily Marsh', note: 'Warm water, lily pads, big shapes' }, tarn: { id: 6, name: 'High Tarn', note: 'Snowmelt and silence' },
  gorge: { id: 7, name: 'Old Gorge', note: 'Fast green water between the cliffs' }, sea: { id: 8, name: 'Saltmouth', note: 'Where the river meets the tide' } };
export const ZONE = Object.keys(ZONES).reduce((a, k) => (a[ZONES[k].id] = k, a), []);
export const HOME = { x: 152, z: -36 };
// x, z, level, half width, depth
const RIVERS = [
  ['falls', [[-262, -418, 78, 5, 1.6], [-228, -384, 77, 4.5, 1.2], [-206, -352, 75.5, 5, 1.2], [-196, -338, 58, 5.5, 2.6], [-176, -312, 56, 7, 2.6], [-150, -262, 48, 5, 1.4], [-98, -222, 39, 5, 1.5], [-84, -168, 31, 5.5, 1.6], [-44, -128, 24, 6, 1.8], [-24, -84, 22, 8, 2.4]]],
  ['creek', [[352, -412, 66, 3.5, .9], [318, -352, 58, 4.5, 1.2], [252, -318, 50, 5, 1.3], [226, -256, 42, 5, 1.5], [168, -228, 36, 5, 1.4], [156, -172, 30, 5.5, 1.6], [172, -122, 26.5, 5.5, 1.7], [138, -88, 24, 6, 1.8], [104, -32, 22, 8, 2.2], [84, -12, 22, 10, 3]]],
  ['river', [[66, 74, 22, 11, 3], [86, 104, 21.6, 7, 2.2], [104, 136, 20.4, 9, 2.6], [78, 184, 18, 11, 3], [18, 214, 16, 11, 2.6], [12, 268, 13.6, 12, 3.4], [76, 304, 11, 12, 3], [148, 342, 9, 13, 3.6], [142, 400, 6, 13, 3], [84, 444, 3, 15, 3.4], [92, 506, .8, 20, 3.6], [104, 560, 0, 30, 5]]],
  ['marsh', [[-98, 26, 22, 9, 2.2], [-148, 52, 22, 7, 1.7], [-186, 92, 22, 9, 1.8], [-222, 126, 22, 14, 2]]],
  ['gorge', [[476, -262, 74, 5, 1.6], [452, -196, 66, 6, 2.4], [470, -122, 56, 6, 2.6], [430, -58, 47, 7, 3.4], [446, 22, 38, 7, 3.6], [404, 92, 30, 7.5, 4.2], [420, 164, 23, 7.5, 3.6], [352, 226, 17, 8, 3.4], [278, 262, 13, 9, 3], [214, 306, 10.4, 10, 3], [156, 338, 9, 12, 3.4]]] ];
// x, z, radius x, radius z, level, depth, shore wobble
const LAKES = [['lake', -8, 0, 108, 80, 22, 15, 15], ['tarn', -318, -462, 66, 52, 78, 12, 8], ['marsh', -282, 168, 72, 60, 22, 2.1, 20], ['marsh', -360, 92, 38, 30, 22, 1.8, 11], ['marsh', -214, 238, 34, 28, 22, 2.6, 9], ['falls', -180, -318, 14, 13, 56, 3.6, 2]];
const ISLE = { x: -42, z: 14, r: 19 };
export const PATHS = [
  [[152, -36], [142, 8], [116, 50], [104, 84], [72, 114], [40, 142], [-20, 176], [-90, 150], [-140, 104], [-196, 58], [-262, 78]],
  [[104, 84], [128, 116], [136, 170], [118, 232], [140, 286], [186, 356], [172, 430], [128, 470], [138, 512]],
  [[152, -36], [184, -70], [200, -112], [206, -150], [204, -214], [262, -266], [296, -322], [330, -372]],
  [[152, -36], [230, -30], [318, -48], [396, -46], [412, 20], [376, 88], [382, 150]],
  [[152, -36], [136, -52], [108, -74], [90, -108], [64, -142], [0, -166], [-54, -186], [-66, -226], [-118, -278], [-150, -336], [-186, -396], [-238, -446], [-256, -470]] ];
export const BRIDGES = [];

export const H = new Float32Array(N * N), W = new Float32Array(N * N), FX = new Float32Array(N * N), FZ = new Float32Array(N * N), D = new Float32Array(N * N), P = new Float32Array(N * N), Z = new Uint8Array(N * N);
export const COL = new Uint8Array(N * N * 4), GR = new Uint8Array(N * N * 4);
let seg = [];
function spline() {
  for (const [zone, pts] of RIVERS) {
    const out = [], n = pts.length; let run = 0;
    for (let i = 0; i < n - 1; i++) {
      const p = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(n - 1, i + 2)]], L = Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]), k = Math.max(2, Math.round(L / 3));
      for (let j = 0; j < k; j++) { const t = j / k, c = d => .5 * (2 * p[1][d] + (p[2][d] - p[0][d]) * t + (2 * p[0][d] - 5 * p[1][d] + 4 * p[2][d] - p[3][d]) * t * t + (3 * p[1][d] - p[0][d] - 3 * p[2][d] + p[3][d]) * t * t * t);
        out.push({ x: c(0), z: c(1), l: mix(p[1][2], p[2][2], t), w: mix(p[1][3], p[2][3], smooth(0, 1, t)), d: mix(p[1][4], p[2][4], t), s: run += L / k }); }
    }
    const e = pts[n - 1]; out.push({ x: e[0], z: e[1], l: e[2], w: e[3], d: e[4], s: run + 3 });
    // Pools and riffles: flat stretches joined by short quick drops, deepest in the flats
    const A = 34, raw = out.map(o => o.l), at = s => { let i = out.findIndex(o => o.s >= s); return i < 0 ? raw[raw.length - 1] : raw[i]; };
    out.forEach((o, i) => { const q = o.s / A, f = q - Math.floor(q), a = at(Math.floor(q) * A), b = at((Math.floor(q) + 1) * A);
      if (i > 3 && i < out.length - 4) { o.l = mix(o.l, mix(a, b, smooth(.62, .98, f)), .85); o.d *= .72 + .75 * Math.sin(Math.PI * clamp(f / .72)) ** 1; o.w *= 1 + .22 * Math.sin(f * 6.28 + 1); } });
    for (let i = 0; i < out.length; i++) out[i].l = i ? Math.min(out[i].l, out[i - 1].l) : out[i].l;
    for (let i = 0; i < out.length - 1; i++) seg.push({ a: out[i], b: out[i + 1], zone: ZONES[zone].id });
  }
}
const segDist = (s, x, z) => { const dx = s.b.x - s.a.x, dz = s.b.z - s.a.z, t = clamp(((x - s.a.x) * dx + (z - s.a.z) * dz) / (dx * dx + dz * dz)); return [Math.hypot(x - s.a.x - dx * t, z - s.a.z - dz * t) - mix(s.a.w, s.b.w, t), t]; };
const lakeDist = (l, x, z) => { const a = Math.atan2(z - l[2], x - l[1]); return (Math.hypot((x - l[1]) / l[3], (z - l[2]) / l[4]) - 1) * Math.min(l[3], l[4]) + (noise(Math.cos(a) * 2.2 + l[1], Math.sin(a) * 2.2 + l[2]) - .5) * l[7]; };
const pathLines = PATHS.flatMap(p => p.slice(1).map((q, i) => [p[i], q]));
const pathDist = (x, z) => { let m = 1e9; for (const [a, b] of pathLines) { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); if (d < m) m = d; } return m; };

export function build() {
  spline();
  const M = 41, C = 32, coarse = new Float32Array(M * M * 2), cand = [];
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {     // far field: blended water level and which streams are near
    const x = i * C - HALF, z = j * C - HALF; let sw = 0, sl = 0, m = 1e9; const ds = seg.map(s => segDist(s, x, z)[0]);
    ds.forEach((d, k) => { const w = 1 / Math.max(2, d) ** 3; sw += w; sl += w * seg[k].a.l; m = Math.min(m, d); });
    for (const l of LAKES) { const d = lakeDist(l, x, z), w = 12 / Math.max(2, d) ** 3; sw += w; sl += w * l[5]; m = Math.min(m, d); }
    coarse[(j * M + i) * 2] = sl / sw; cand.push(seg.filter((s, k) => ds[k] < Math.max(48, m + 48)));
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, x = i * STEP - HALF, z = j * STEP - HALF, ci = Math.min(M - 1, Math.round((x + HALF) / C)), cj = Math.min(M - 1, Math.round((z + HALF) / C));
    let d = 1e9, l = 0, dep = 1, wid = 5, zone = 0, fx = 0, fz = 0; const wob = (noise(x * .16, z * .16) - .5) * 2.6 + (noise(x * .05 + 9, z * .05) - .5) * 3;
    for (const s of cand[cj * M + ci]) { let [q, t] = segDist(s, x, z); if (q < d) { d = q; l = mix(s.a.l, s.b.l, t); dep = mix(s.a.d, s.b.d, t); wid = mix(s.a.w, s.b.w, t); zone = s.zone; const n = Math.hypot(s.b.x - s.a.x, s.b.z - s.a.z), sl = (s.a.l - s.b.l) / n, v = (.5 + Math.min(2.6, sl * 9)) * Math.min(1, 9 / wid + .25); fx = (s.b.x - s.a.x) / n * v; fz = (s.b.z - s.a.z) / n * v; } }
    if (d < 1e8) d += wob;
    for (const w of LAKES) { const q = lakeDist(w, x, z); if (q < d) { const e = d; d = q; const b = smooth(0, 7, e - q); l = mix(l, w[5], b); dep = mix(dep, w[6], b); wid = Math.min(w[3], w[4]); zone = ZONES[w[0]].id; fx *= .15; fz *= .15; } }
    const sea = 536 + (fbm(x * .012, 3) - .5) * 60 - z; if (sea < d) { const b = smooth(0, 16, d - sea); d = sea; l = mix(l, 0, b); dep = mix(dep, 16, b); wid = 70; zone = 8; fx *= .3; fz *= .3; }
    const flowIn = clamp(-d / wid * 2.2 + .2); FX[k] = fx * flowIn; FZ[k] = fz * flowIn; D[k] = d; Z[k] = zone; W[k] = l;
    const gx = (x + HALF) / C, gz = (z + HALF) / C, i0 = Math.min(M - 2, gx | 0), j0 = Math.min(M - 2, gz | 0), u = gx - i0, v = gz - j0, c = (a, b) => coarse[((j0 + b) * M + i0 + a) * 2], far = mix(mix(c(0, 0), c(1, 0), u), mix(c(0, 1), c(1, 1), u), v);
    let h;
    if (d < 0) { const e = clamp(-d / wid), prof = zone === 3 || zone === 6 || zone === 8 ? smooth(0, .75, e) * .9 + e * .1 : Math.pow(Math.min(1, e * 1.35), .7); h = l - .08 - dep * prof * (.82 + .36 * noise(x * .22, z * .22)); }
    else {
      const base = mix(l, Math.max(l * .6, far), smooth(3, 26, d)), north = smooth(120, -420, z), hill = Math.pow(smooth(6, 130, d), 1.15);
      h = base + .16 * Math.min(1, d) + 1 * smooth(.4, 5, d) + hill * (fbm(x * .009, z * .009, 5) - .18) * mix(17, 52, north) + smooth(4, 40, d) * (fbm(x * .035 + 5, z * .035, 3) - .4) * 3.2;
      const edge = smooth(430, 650, Math.abs(x) + (fbm(z * .01, x * .01) - .5) * 120) * smooth(620, 420, z) * 92 + smooth(-440, -660, z + (fbm(x * .011, 7) - .5) * 130) * 105;
      h += edge * smooth(4, 80, d) * (.55 + .8 * fbm(x * .017, z * .017 + 40, 4));
      if (zone === 7) h += smooth(3.5, 10, d) * (9 + 9 * noise(x * .04, z * .04)) * smooth(-300, -180, z) * smooth(300, 200, z) * smooth(70, 26, d);
      if (zone === 2 && z < -318) h += smooth(3, 8, d) * 7 * smooth(60, 20, Math.hypot(x + 192, z + 336));
      if (zone === 5) h = mix(h, l + .5 + noise(x * .1, z * .1), smooth(70, 10, d) * .75);
    }
    if (zone === 3) { const q = Math.hypot(x - ISLE.x, z - ISLE.z) + (noise(x * .13, z * .13) - .5) * 9; if (q < ISLE.r * 1.9) { h = Math.max(h, mix(l - 6, l + 3.4, smooth(ISLE.r * 1.8, ISLE.r * .25, q))); D[k] = Math.max(d, (ISLE.r - q) * .7); } }
    H[k] = h;
  }
  // Soften paths and the home clearing so they are walkable
  const S = H.slice();
  for (let j = 3; j < N - 3; j++) for (let i = 3; i < N - 3; i++) {
    const k = j * N + i, x = i * STEP - HALF, z = j * STEP - HALF, p = P[k] = pathDist(x, z), q = Math.hypot(x - HOME.x, z - HOME.z);
    if (p < 9 && D[k] > .5) { let s = 0; for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) s += S[k + b * N + a]; H[k] = mix(H[k], Math.max(W[k] + .35, s / 49), smooth(9, 3, p) * smooth(.5, 3, D[k])); }
    if (q < 40 && D[k] > 0) H[k] = mix(H[k], 25.2, smooth(40, 17, q) * smooth(0, 9, D[k]));
  }
  for (const [x, z] of [[86, 104], [122, -63]]) { let b = null, m = 1e9; for (const s of seg) { const q = Math.hypot(s.a.x - x, s.a.z - z); if (q < m) { m = q; b = s; } } BRIDGES.push({ x: b.a.x, z: b.a.z, a: Math.atan2(b.b.z - b.a.z, b.b.x - b.a.x), y: b.a.l + .75, len: 21, w: 3.4 }); }
  for (let k = 0; k < N * N; k++) if (D[k] > 3.4) W[k] = Math.min(W[k], H[k] - 1.5);
  paint();
}
const srgb = h => [h >> 16 & 255, h >> 8 & 255, h & 255];
function paint() {
  const c = { grass: 0x6fa348, lush: 0x4f8a44, dry: 0x93a653, moss: 0x66803f, sand: 0xdcc894, peb: 0x96938a, rock: 0x918b84, rock2: 0x716d6c, snow: 0xf2f6fb, path: 0xc2a070, mud: 0x6f5f41, bed: 0x75796a, deep: 0x3c5a4c };
  for (const k in c) c[k] = srgb(c[k]); const o = [0, 0, 0], to = (q, t) => { t = clamp(t); for (let i = 0; i < 3; i++) o[i] += (q[i] - o[i]) * t; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, x = i * STEP - HALF, z = j * STEP - HALF, h = H[k], d = D[k], wet = W[k] - h, sl = Math.hypot(H[k + (i < N - 1)] - H[k - (i > 0)], H[k + (j < N - 1 ? N : 0)] - H[k - (j ? N : 0)]) / 4;
    const a = fbm(x * .02, z * .02, 3), b = noise(x * .11, z * .11); o[0] = c.grass[0]; o[1] = c.grass[1]; o[2] = c.grass[2];
    to(c.lush, smooth(.4, .7, a)); to(c.dry, smooth(.58, .8, fbm(x * .03 + 50, z * .03, 2)) * .75); if (Z[k] === 5) to(c.moss, .5 * smooth(40, 0, d));
    const alp = smooth(74, 100, h + b * 14); to(c.dry, alp * .55);
    let g = 1 - smooth(.55, .95, sl), rock = smooth(.6, 1, sl + (b - .5) * .25); to(b > .5 ? c.rock : c.rock2, rock);
    const snow = smooth(98, 118, h + b * 16) * (1 - smooth(1, 1.6, sl)); to(c.snow, snow);
    const beach = smooth(2.6, .5, d + (b - .5) * 2.2) * (Z[k] === 8 ? 1 : .85); to(Z[k] === 8 || Z[k] === 3 ? c.sand : c.peb, Z[k] === 8 ? smooth(16, 6, d + (b - .5) * 5) : beach);
    const p = smooth(2.1, 1, P[k] + (b - .5) * 1.1) * smooth(0, 2, d); to(c.path, p * .9);
    const home = smooth(9, 4, Math.hypot(x - HOME.x, z - HOME.z) + b * 4); to(c.path, home * .6);
    if (wet > 0) { to(Z[k] === 5 ? c.mud : Z[k] === 8 ? c.sand : c.bed, smooth(0, .3, wet)); to(b > .55 ? c.peb : c.bed, .5); to(c.deep, smooth(1, 7, wet) * .8); }
    const v = 1 + (noise(x * .5, z * .5) - .5) * .14; for (let q = 0; q < 3; q++) COL[k * 4 + q] = clamp(o[q] * v, 0, 255); COL[k * 4 + 3] = 255;
    g *= (1 - snow) * (1 - p) * (1 - home * .8) * (d > .3 ? smooth(.4, 3, d) : 0) * (1 - rock); if (Z[k] === 8) g *= smooth(8, 17, d);
    GR[k * 4] = 255 * clamp(g); GR[k * 4 + 1] = 255 * clamp(g * smooth(.5, .74, fbm(x * .028 + 80, z * .028 + 12, 2)) * 1.2);
    GR[k * 4 + 2] = 255 * fbm(x * .017 + 7, z * .017, 2); GR[k * 4 + 3] = 255 * clamp(.55 + .6 * a + smooth(9, 2, d) * .4 - alp * .5);
  }
}
const bil = (A, x, z) => { const gx = clamp((x + HALF) / STEP, 0, N - 1.001), gz = clamp((z + HALF) / STEP, 0, N - 1.001), i = gx | 0, j = gz | 0, u = gx - i, v = gz - j, k = j * N + i; return u + v < 1 ? A[k] + (A[k + 1] - A[k]) * u + (A[k + N] - A[k]) * v : A[k + N + 1] + (A[k + N] - A[k + N + 1]) * (1 - u) + (A[k + 1] - A[k + N + 1]) * (1 - v); };
const cell = (x, z) => clamp(Math.round((z + HALF) / STEP), 0, N - 1) * N + clamp(Math.round((x + HALF) / STEP), 0, N - 1);
export const height = (x, z) => bil(H, x, z), level = (x, z) => bil(W, x, z), depth = (x, z) => bil(W, x, z) - bil(H, x, z), shore = (x, z) => bil(D, x, z), path = (x, z) => bil(P, x, z);
export const flow = (x, z) => [bil(FX, x, z), bil(FZ, x, z)], zoneAt = (x, z) => ZONE[Z[cell(x, z)]], grassAt = (x, z) => GR[cell(x, z) * 4] / 255;
export const slope = (x, z) => Math.hypot(height(x + 1, z) - height(x - 1, z), height(x, z + 1) - height(x, z - 1)) / 2;
export const surface = (x, z) => Math.max(height(x, z), level(x, z));

// Everything that grows or lies about. Returns { type: [x, y, z, yaw, scale, tint, ...] }
export function scatter() {
  const r = rng(11), out = {}, trunks = new Map(), key = (x, z) => (x >> 3) + ',' + (z >> 3);
  const add = (t, x, z, s, y, yaw = r() * 6.283, tint = r()) => (out[t] ||= []).push(x, y ?? height(x, z), z, yaw, s, tint);
  const solid = (x, z, rad) => { const k = key(x, z); (trunks.get(k) || trunks.set(k, []).get(k)).push([x, z, rad]); };
  const near = (x, z, q) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const t of trunks.get(key(x + a * 8, z + b * 8)) || []) if (Math.hypot(t[0] - x, t[1] - z) < q) return true; return false; };
  const clear = (x, z, q) => Math.hypot(x - HOME.x, z - HOME.z) > q && !BRIDGES.some(b => Math.hypot(b.x - x, b.z - z) < 15);
  for (let n = 0; n < 34000; n++) {
    const x = (r() - .5) * 1272, z = (r() - .5) * 1272, d = shore(x, z); if (d < 2.6 || !clear(x, z, 21) || path(x, z) < 3.2) continue;
    const h = height(x, z), sl = slope(x, z), f = fbm(x * .013 + 31, z * .013, 3), zo = zoneAt(x, z); if (sl > .85 || h > 122 || zo === 'sea' && d < 14) continue;
    const dense = smooth(.36, .56, f) + smooth(12, 3, d) * .16 + smooth(480, 600, Math.max(Math.abs(x), -z)) * .5; if (r() > dense * (zo === 'marsh' && d < 40 ? .4 : 1)) continue;
    const high = smooth(38, 70, h + f * 20), wetb = smooth(14, 3, d); let t;
    if (r() < high) t = r() < .7 ? 'pine' : 'fir'; else if (r() < wetb * .6) t = zo === 'marsh' || zo === 'lake' ? (r() < .55 ? 'weeping' : 'willow') : r() < .7 ? 'birch' : 'willow';
    else { const q = noise(x * .02 + 3, z * .02); t = q < .34 ? 'pine' : q < .52 ? 'birch' : r() < .16 ? 'maple' : 'elm'; }
    const s = .75 + r() * .6, sp = (t === 'pine' || t === 'fir' || t === 'birch' ? 3.6 : 6) * s; if (near(x, z, sp)) continue;
    add(t, x, z, s, h - .12 - sl * .3); solid(x, z, .45 * s);
    if (r() < .3) { const a = r() * 6.3, q = 1.6 + r() * 2; const X = x + Math.cos(a) * q, Zz = z + Math.sin(a) * q; add(high > .5 || r() < .7 ? 'fern' : r() < .5 ? 'redshroom' : 'mushroom', X, Zz, .7 + r() * .7); }
  }
  for (let n = 0; n < 22000; n++) {
    const x = (r() - .5) * 1272, z = (r() - .5) * 1272, d = shore(x, z), zo = zoneAt(x, z), dep = depth(x, z), h = height(x, z), sl = slope(x, z); if (!clear(x, z, 15) || path(x, z) < 1.8) continue;
    if (d < 1.6 && d > -3 && dep < 1.4 && zo !== 'sea' && zo !== 'lake' && r() < (zo === 'marsh' ? .02 : .5)) { const s = .3 + r() * r() * 1.5, t = r() < .72 ? 'boulder' : 'boulder2'; add(t, x, z, s, h - .3 * s); if (s > .6) solid(x, z, .7 * s); }
    else if (sl > .6 && r() < .22) { const s = .8 + r() * 2.2; add('boulder2', x, z, s, h - .6 * s); if (s > .8) solid(x, z, 1.1 * s); }
    else if (d > 3 && r() < .035) { const s = .5 + r() * 1.1; add(r() < .5 ? 'rocks' : 'boulder', x, z, s, h - .15 * s); solid(x, z, .7 * s); }
    else if (d > 5 && fbm(x * .013 + 31, z * .013, 3) > .5 && r() < .13) add('fern', x, z, .8 + r() * .8);
    else if (d > 4 && r() < .02) { const q = r(); add(q < .5 ? 'stump' : 'logs', x, z, .8 + r() * .4); if (q < .5) solid(x, z, .5); }
  }
  // Reed beds and lily pads follow still, shallow water
  for (let n = 0; n < 60000; n++) {
    const m = n % 3, x = m ? -290 + (r() - .5) * 260 : -8 + (r() - .5) * 260, z = m ? 160 + (r() - .5) * 230 : (r() - .5) * 200, d = shore(x, z), dep = depth(x, z), c = fbm(x * .045 + 2, z * .045, 2), zo = zoneAt(x, z);
    if (d > 1 || dep > 1.7) continue;
    if (dep < .75 && c > .52 && r() < (zo === 'marsh' ? .55 : .3)) add(r() < .6 ? 'cattail' : 'cattail2', x, z, .8 + r() * .7, height(x, z) - .1);
    else if (zo === 'marsh' && dep > .45 && c < .5 && c > .34 && r() < .4) add(r() < .16 ? 'lotus' : 'lilypad', x, z, .7 + r() * .9, level(x, z) + .01);
  }
  return { items: out, trunks, key };
}
