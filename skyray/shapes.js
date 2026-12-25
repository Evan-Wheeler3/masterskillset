// Procedural geometry: rocks with matching collision tables, manta rays, a whale, the sea grid.
import * as THREE from 'three';

export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export function rng(s) { return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const perm = new Float32Array(4096); { const r = rng(7); for (let i = 0; i < 4096; i++) perm[i] = r(); }
const lat = (x, y, z) => perm[(x * 73 + y * 1259 + z * 2741) & 4095];
export function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  return mix(mix(mix(lat(i, j, k), lat(i + 1, j, k), u), mix(lat(i, j + 1, k), lat(i + 1, j + 1, k), u), v),
    mix(mix(lat(i, j, k + 1), lat(i + 1, j, k + 1), u), mix(lat(i, j + 1, k + 1), lat(i + 1, j + 1, k + 1), u), v), w);
}
const fbm = (x, y, z, o = 4) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * noise(x, y, z); x *= 2.03; y *= 2.03; z *= 2.03; a *= .5; } return s; };
const ridge = (x, y, z, o = 4) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * (1 - Math.abs(2 * noise(x, y, z) - 1)); x *= 2.1; y *= 2.1; z *= 2.1; a *= .5; } return s; };

function build(pos, idx, info) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  g.computeVertexNormals(); if (info) g.setAttribute('aInfo', new THREE.Float32BufferAttribute(info, 2)); return g;
}

// ---- Towers and islands: a radius for every angle and height, used for the mesh and for collisions alike
const FLOOR = -46, BASE = -9;   // rocks reach the sea bed; their shape above BASE is set by height
export const TOWERS = {
  karst:  { R: 15, H: 62, top: .62, notch: .20, rough: .55, flute: .16, trees: 125, leaf: 2.1, seed: 11 },
  mesa:   { R: 26, H: 78, top: .82, notch: .12, rough: .50, flute: .22, trees: 200, leaf: 2.7, seed: 23, fall: true },
  spire:  { R: 7.5, H: 46, top: .30, notch: .22, rough: .60, flute: .14, trees: 34, leaf: 1.5, seed: 37 },
  stack:  { R: 11, H: 24, top: .60, notch: .24, rough: .60, flute: .12, trees: 70, leaf: 1.8, seed: 51 },
  island: { R: 175, H: 135, top: 0, notch: 0, rough: .9, flute: .25, trees: 0, leaf: 0, seed: 71, ridged: true },
};
function radius(d, a, u) {
  const y = mix(FLOOR, d.H, Math.sin(u * Math.PI / 2)), t = clamp((y - BASE) / (d.H - BASE), 0, 1), cx = Math.cos(a), cz = Math.sin(a), s = d.seed;
  let r;
  if (d.ridged) {
    r = d.R * Math.pow(1 - t, .62); r *= .45 + 1.05 * ridge(cx * 1.5 + s, y / d.H * .9, cz * 1.5 + s, 5);
  } else {
    const dome = t < d.top ? 1 : Math.sqrt(Math.max(0, 1 - Math.pow((t - d.top) / (1 - d.top), 2.3)));
    r = d.R * dome * (1.12 - .2 * t);
    const f = d.R * .055;
    r *= 1 + d.rough * (fbm(cx * f * 1.6 + s, y * .045, cz * f * 1.6 + s, 4) - .47) * 1.5 + d.rough * .28 * (noise(cx * 1.1 + s * 2, y * .02, cz * 1.1) - .5) * 2;
    r *= 1 - d.flute * Math.pow(ridge(cx * 2.6 + s, y * .013, cz * 2.6, 3), 3) * 1.5 * smooth(1, .8, t);
    r *= 1 - d.notch * Math.exp(-Math.pow((y - 1.2) / 3.4, 2));          // the sea has undercut the foot
    r *= 1 + .06 * (noise(s, y * .42, 0) - .5) * 2;                       // ledges
  }
  return [u >= 1 ? 0 : Math.max(r, .05), y];
}
export function makeTower(d) {
  const S = 72, V = 84, table = new Float32Array((V + 1) * S);
  for (let j = 0; j <= V; j++) for (let i = 0; i < S; i++) table[j * S + i] = radius(d, i / S * Math.PI * 2, j / V)[0];
  const at = (a, y) => {
    const t = (y - FLOOR) / (d.H - FLOOR); if (t >= 1 || t < 0) return 0;
    const v = Math.asin(t) / (Math.PI / 2) * V, j = Math.min(v | 0, V - 1); let u = a / (Math.PI * 2) * S; u = ((u % S) + S) % S; const i = u | 0, k = (i + 1) % S;
    return mix(mix(table[j * S + i], table[j * S + k], u - i), mix(table[j * S + S + i], table[j * S + S + k], u - i), v - j);
  };
  const mesh = (s, v) => {
    const pos = [], idx = [], info = [];
    for (let j = 0; j <= v; j++) for (let i = 0; i < s; i++) {
      const a = i / s * Math.PI * 2, [r, y] = radius(d, a, j / v); pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
      let n = 0, m = 0; for (const [da, dy] of [[.22, 0], [-.22, 0], [0, 4], [0, -4], [.4, 6], [-.4, 6]]) { const q = at(a + da, clamp(y + dy, FLOOR, d.H - .01)); m += Math.max(0, q - r * .98) / (d.R * .16); n++; }
      info.push(clamp(1 - m / n * 1.1, .22, 1) * mix(.62, 1, smooth(-2, d.H * .5, y)), 0);
    }
    for (let j = 0; j < v; j++) for (let i = 0; i < s; i++) { const a = j * s + i, b = j * s + (i + 1) % s; idx.push(a, a + s, b, b, a + s, b + s); }
    return build(pos, idx, info);
  };
  const hi = d.ridged ? mesh(96, 36) : mesh(60, 52), lo = d.ridged ? mesh(54, 24) : mesh(24, 23);
  let leaf = null, leafLo = null;
  if (d.trees) {
    const r = rng(d.seed), spots = []; const P = hi.attributes.position, N = hi.attributes.normal;
    for (let k = 0; k < 9000 && spots.length < d.trees; k++) { const i = r() * P.count | 0; if (N.getY(i) > (k > 6000 ? .2 : .45) && P.getY(i) > d.H * .3) spots.push([P.getX(i), P.getY(i), P.getZ(i), d.leaf * (.55 + .85 * r()), r()]); }
    leaf = bushes(spots, 1, d.seed); leafLo = bushes(spots.filter((s, i) => i % 2).map(([x, y, z, s, t]) => [x, y, z, s * 1.35, t]), 0, d.seed);
  }
  return { hi, lo, leaf, leafLo, ring: ring(a => at(a, .4)), fall: d.fall ? waterfall(at, d) : null, at, d };
}
function bushes(spots, detail, seed) {
  const pos = [], idx = [], info = [], ico = new THREE.IcosahedronGeometry(1, detail), q = ico.attributes.position, map = new Map(), uniq = [], tri = [];
  for (let i = 0; i < q.count; i++) { const k = [q.getX(i), q.getY(i), q.getZ(i)].map(x => x.toFixed(3)).join(); if (!map.has(k)) { map.set(k, uniq.length); uniq.push([q.getX(i), q.getY(i), q.getZ(i)]); } tri.push(map.get(k)); }
  for (const [x, y, z, s, t] of spots) {
    const b = pos.length / 3;
    for (const [a, c, e] of uniq) { const w = .62 + .85 * noise(a * 1.7 + t * 50, c * 1.7 + seed, e * 1.7); pos.push(x + a * s * w * 1.12, y + s * .28 + c * s * w * .82, z + e * s * w * 1.12); info.push(clamp(.45 + c * .55, .12, 1), t); }
    for (const i of tri) idx.push(b + i);
  }
  return build(pos, idx, info);
}
function ring(rad) {
  const S = 56, pos = [], edge = [], idx = [], W = [-1.5, 0, 2.2, 5, 9], E = [0, .02, .3, .62, 1];
  for (let j = 0; j < 5; j++) for (let i = 0; i < S; i++) { const a = i / S * Math.PI * 2, r = Math.max(.3, rad(a) + W[j]); pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); edge.push(E[j]); }
  for (let j = 0; j < 4; j++) for (let i = 0; i < S; i++) { const a = j * S + i, b = j * S + (i + 1) % S; idx.push(a, b, a + S, b, b + S, a + S); }
  const g = build(pos, idx); g.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 1)); return g;
}
function waterfall(at, d) {
  const pos = [], uv = [], idx = [], A0 = Math.PI / 2, w = .17, N = 26; let out = 0;
  for (let j = 0; j <= N; j++) {
    const y = mix(d.H * .80, -.4, j / N); let r = 0; for (let k = -2; k <= 2; k++) r = Math.max(r, at(A0 + k * w / 2, y)); out = Math.max(out, r);
    for (let i = 0; i <= 6; i++) { const a = A0 + (i / 6 * 2 - 1) * w * (1 + j / N * .35), q = Math.max(at(a, y), out - .8) + .7; pos.push(Math.cos(a) * q, y, Math.sin(a) * q); uv.push(i / 6, j / N); }
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < 6; i++) { const a = j * 7 + i; idx.push(a, a + 7, a + 1, a + 1, a + 7, a + 8); }
  const g = build(pos, idx); g.setAttribute('aUv', new THREE.Float32BufferAttribute(uv, 2)); return g;
}

// ---- Sea arch: a rough tube bent over the course
export const ARCH = { W: 31, H: 41 };
export function makeArch() {
  const K = 48, curve = [];
  for (let k = 0; k <= K; k++) {
    const a = mix(-.30, Math.PI + .30, k / K), c = Math.cos(a), s = Math.sin(a);
    const x = ARCH.W * Math.sign(c) * Math.pow(Math.abs(c), .8), y = s > 0 ? ARCH.H * Math.pow(s, .85) : s * 150, z = 5 * Math.sin(a * 2.1 + .6);
    curve.push({ p: new THREE.Vector3(x + 3 * (noise(k * .2, 3, 1) - .5), y, z), r: mix(12.5, 6.2, smooth(-.1, .95, s)) * (.86 + .3 * noise(k * .23, 9, 4)) });
  }
  const at = (t) => { const f = clamp(t, 0, 1) * K, i = Math.min(f | 0, K - 1), a = curve[i], b = curve[i + 1]; return { p: a.p.clone().lerp(b.p, f - i), r: mix(a.r, b.r, f - i) }; };
  const HN = 80, HS = 36, rows = [];
  const mesh = (n, s) => {
    const pos = [], idx = [], info = [];
    for (let j = 0; j <= n; j++) {
      const row = n === HN ? { rad: [] } : null, { p, r } = at(j / n), T = at(j / n + .01).p.sub(at(j / n - .01).p).normalize(), Z = new THREE.Vector3(0, 0, 1), U = new THREE.Vector3().crossVectors(Z, T).normalize(), W = new THREE.Vector3().crossVectors(T, U); if (row) rows.push(Object.assign(row, { p, T, U, W }));
      for (let i = 0; i < s; i++) {
        const a = i / s * Math.PI * 2, c = Math.cos(a), e = Math.sin(a), q = p.clone().addScaledVector(U, c).addScaledVector(W, e);
        const f = 1 + .75 * (fbm(q.x * .075 + c, q.y * .075, q.z * .075 + e, 4) - .47) * 1.4 - .16 * Math.pow(ridge(q.x * .05 + c * 1.4, q.y * .05, e * 1.4, 3), 3);
        const v = p.clone().addScaledVector(U, c * r * f).addScaledVector(W, e * r * f * 1.25); pos.push(v.x, v.y, v.z); if (row) row.rad.push(v.distanceTo(p));
        info.push(clamp(.5 + (f - .8) * 1.3, .3, 1) * mix(.65, 1, smooth(-2, 26, v.y)) * (v.y < p.y ? .8 : 1), 0);
      }
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < s; i++) { const a = j * s + i, b = j * s + (i + 1) % s; idx.push(a, b, a + s, b, b + s, a + s); }
    return build(pos, idx, info);
  };
  const hi = mesh(HN, HS), lo = mesh(36, 16), r = rng(5), spots = [], P = hi.attributes.position, N = hi.attributes.normal;
  for (let k = 0; k < 9000 && spots.length < 170; k++) { const i = r() * P.count | 0; if (N.getY(i) > .5 && P.getY(i) > 16) spots.push([P.getX(i), P.getY(i), P.getZ(i), 1.9 * (.5 + .9 * r()), r()]); }
  // Foam rings round both feet
  const foot = curve.filter((c, i) => i && (c.p.y > 0) !== (curve[i - 1].p.y > 0)).map(c => ({ x: c.p.x, z: c.p.z, r: c.r })), pos = [], idx = [], edge = [];
  for (const f of foot) { const g = ring(a => f.r * 1.0), b = pos.length / 3, p = g.attributes.position; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i) + f.x, 0, p.getZ(i) * 1.2 + f.z); edge.push(g.attributes.aEdge.getX(i)); } for (const i of g.index.array) idx.push(b + i); }
  const rg = build(pos, idx); rg.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 1));
  return { hi, lo, leaf: bushes(spots, 1, 5), leafLo: bushes(spots.filter((s, i) => i % 2), 0, 5), ring: rg, curve, clear(x, y, z) {   // metres to the drawn surface, negative inside
    let best = 99; for (const w of rows) { const dx = x - w.p.x, dy = y - w.p.y, dz = z - w.p.z, t = dx * w.T.x + dy * w.T.y + dz * w.T.z; if (Math.abs(t) > 4.5) continue; const a = dx * w.U.x + dy * w.U.y + dz * w.U.z, b = dx * w.W.x + dy * w.W.y + dz * w.W.z, d = Math.hypot(a, b); if (d > 30) continue; let i = Math.atan2(b / 1.25, a) / (Math.PI * 2) * HS; i = (i + HS) % HS; const k = i | 0, r = mix(w.rad[k], w.rad[(k + 1) % HS], i - k), q = d - r + Math.max(0, Math.abs(t) - 2) * .4; if (q < best) best = q; } return best; } };
}

// ---- Manta ray
const spline = (pts, x) => { let i = 0; while (i < pts.length - 2 && x > pts[i + 1][0]) i++; const p = k => pts[clamp(k, 0, pts.length - 1)], [x1, b] = p(i), [x2, c] = p(i + 1), a = p(i - 1)[1], d = p(i + 2)[1], t = clamp((x - x1) / (x2 - x1), 0, 1);
  return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); };
const LEAD = [[0, -2.15], [.13, -2.1], [.26, -1.55], [.5, -1.1], [.75, -.3], [1, 1.35]], TAIL = [[0, 2.35], [.12, 2.1], [.26, 1.3], [.5, .78], [.78, .9], [1, 1.5]];
export const SPAN = 4.2;
export function makeRay(ns = 56, nc = 18) {
  const pos = [], idx = [], ray = [];
  for (const side of [1, 0]) {
    const b = pos.length / 3;
    for (let i = 0; i <= ns; i++) for (let j = 0; j <= nc; j++) {
      const s = i / ns * 2 - 1, a = Math.abs(s), c = .5 - .5 * Math.cos(j / nc * Math.PI), l = spline(LEAD, a), z = mix(l, spline(TAIL, a), c);
      const th = (.74 * Math.exp(-a * a / .026) + .30 * Math.exp(-a * a / .16) + .05 * (1 - a)) * Math.pow(c, .5) * Math.pow(1 - c, .8) * 1.75;
      pos.push(s * SPAN, side ? th : -th * .62, z); ray.push(s, c, side, 0);
    }
    for (let i = 0; i < ns; i++) for (let j = 0; j < nc; j++) { const a = b + i * (nc + 1) + j, d = a + nc + 1; side ? idx.push(a, a + 1, d, d, a + 1, d + 1) : idx.push(a, d, a + 1, d, d + 1, a + 1); }
  }
  const tube = (path, rad, n, part) => {
    const b = pos.length / 3, S = 7;
    for (let k = 0; k <= n; k++) { const [x, y, z, sx = 1] = path(k / n), r = rad(k / n); for (let i = 0; i < S; i++) { const a = i / S * 6.2832; pos.push(x + Math.cos(a) * r * sx, y + Math.sin(a) * r, z); ray.push(0, k / n, 1, part); } }
    for (let k = 0; k < n; k++) for (let i = 0; i < S; i++) { const a = b + k * S + i, c = b + k * S + (i + 1) % S; idx.push(a, c, a + S, c, c + S, a + S); }
  };
  tube(t => [0, .04, 2.1 + t * 5.6], t => .085 * (1 - t) + .010, 22, 1);
  for (const m of [-1, 1]) tube(t => [m * (.62 - .20 * t * t), -.02 - .30 * t * t, -1.75 - 1.05 * t], t => .24 * (1 - t * .65), 8, 2);
  const g = build(pos, idx); g.setAttribute('aRay', new THREE.Float32BufferAttribute(ray, 4)); return g;
}

// ---- Humpback-like whale, 24 m long, nose toward -Z
export function makeWhale() {
  const pos = [], idx = [], N = 60, S = 32, prof = [[0, .05], [.05, .75], [.15, 1.6], [.32, 2.5], [.48, 2.35], [.65, 1.45], [.8, .68], [.93, .3], [1, .12]];
  for (let j = 0; j <= N; j++) { const t = j / N, r = Math.max(spline(prof, t), .02), z = -12 + 23 * t;
    for (let i = 0; i < S; i++) { const a = i / S * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); let y = s * r * (s < 0 ? 1.08 : .86) + (t < .2 ? .35 * (1 - t / .2) : 0); if (s > .9) y += .75 * Math.exp(-Math.pow((t - .66) / .035, 2)); pos.push(c * r * mix(1, .55, smooth(.7, 1, t)), y, z); } }
  for (let j = 0; j < N; j++) for (let i = 0; i < S; i++) { const a = j * S + i, b = j * S + (i + 1) % S; idx.push(a, a + S, b, b, a + S, b + S); }
  const fin = (fn, th, n = 14, m = 6) => { for (const sd of [1, -1]) { const b = pos.length / 3; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const c = j / m, p = fn(i / n, c); pos.push(p[0], p[1] + sd * th * (1 - i / n * .8) * Math.sqrt(c) * (1 - c) * 2.4, p[2]); }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = b + i * (m + 1) + j, d = a + m + 1; idx.push(a, a + 1, d, d, a + 1, d + 1); } } };
  for (const s of [-1, 1]) {
    fin((t, c) => [s * (1.7 + 7.0 * t), -.9 - 1.9 * t * t, mix(-5.2 + 3.2 * t * t, -3.1 + 2.2 * t + .35 * Math.sin(t * 20) * (1 - t), c) + .16 * Math.sin(t * 34) * (1 - c)], .32);
    fin((t, c) => [s * 4.2 * t, .15 * Math.sin(t * 3), mix(9.6 + 2.3 * Math.pow(t, 1.4), 11.6 + 1.0 * Math.sin(t * 3) * .7 + .8 * t, c)], .28);
  }
  return build(pos, idx);
}

// A disc of water centred on the camera, dense nearby and reaching the horizon
export function makeSea(rings, segs, far = 12800) {
  const pos = [], idx = [];
  for (let j = 0; j <= rings; j++) { const r = .8 * Math.pow(far / .8, j / rings) ; for (let i = 0; i <= segs; i++) { const a = mix(-1.9, 1.9, i / segs); pos.push(Math.sin(a) * r, 0, -Math.cos(a) * r + 6); } }
  for (let j = 0; j < rings; j++) for (let i = 0; i < segs; i++) { const a = j * (segs + 1) + i, b = a + segs + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}

// Tiling 3D noise for the clouds: R billows, G finer billows
export function cloudVolume(n = 64) {
  const out = new Uint8Array(n * n * n * 2), r = rng(99);
  const worley = f => { const p = new Float32Array(f * f * f * 3).map(() => r()), o = new Float32Array(n * n * n); let q = 0;
    for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = x / n * f, Y = y / n * f, Z = z / n * f, i = X | 0, j = Y | 0, k = Z | 0; let m = 9;
      for (let c = -1; c < 2; c++) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const e = 3 * (((i + a + f) % f) + f * (((j + b + f) % f) + f * ((k + c + f) % f))), dx = i + a + p[e] - X, dy = j + b + p[e + 1] - Y, dz = k + c + p[e + 2] - Z, d = dx * dx + dy * dy + dz * dz; if (d < m) m = d; }
      o[q++] = 1 - Math.min(1, Math.sqrt(m)); } return o; };
  const a = worley(4), b = worley(8), c = worley(16);
  for (let i = 0; i < n * n * n; i++) { out[i * 2] = 255 * clamp((a[i] * .58 + b[i] * .28 + c[i] * .14 - .22) * 1.55, 0, 1); out[i * 2 + 1] = 255 * clamp(1 - (b[i] * .6 + c[i] * .4), 0, 1); }
  return out;
}
