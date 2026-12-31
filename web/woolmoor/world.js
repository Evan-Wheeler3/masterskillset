// The land: an island of felt with four regions, its colours, sea, sky, weather of light, and scattered scenery.
import * as T from 'three';
import { U, Q, felt, fbm, noise, mix, clamp, smooth, rng, Scatter } from './felt.js';
import { PROPS } from './models.js';

export const SIZE = 640, N = 320, CELL = SIZE / N;
export const VILLAGE = { x: 0, z: 95 };
export const LANDS = [ // the four moth-eaten lands, in blight order
  { id: 'russet', name: 'Russet Wood', x: 190, z: -10, r: 118, y: 11, thread: 'Ember thread', col: '#e0622a' },
  { id: 'fen', name: 'Plum Fen', x: -190, z: 10, r: 118, y: 3.2, thread: 'Plum thread', col: '#a45cc4' },
  { id: 'peaks', name: 'Fleece Peaks', x: 0, z: -190, r: 112, y: 36, thread: 'Frost thread', col: '#6fc6e0' },
  { id: 'keep', name: 'The Threadbare', x: 178, z: -190, r: 88, y: 23, thread: '', col: '#f0c34b' },
];
export const [RUSSET, FEN, PEAKS, KEEP] = LANDS;
const PADS = [[0, 95, 30, 5], [190, -10, 24, 11], [-190, 10, 22, 3.2], [0, -190, 22, 36], [178, -190, 30, 23], [62, 118, 12, 6.5], [-70, 150, 9, 5]];
export const PATHS = [
  [[14, 88, 5], [48, 66, 7], [84, 58, 8], [112, 30, 9.5], [146, 14, 12], [170, -4, 11]],
  [[-14, 90, 5], [-52, 72, 6], [-92, 62, 5], [-126, 34, 3.5], [-158, 24, 2.6], [-172, 14, 3.2]],
  [[2, 74, 5], [16, 40, 5.5], [22, -4, 6], [12, -46, 9], [22, -88, 15], [-6, -122, 23], [14, -150, 31], [4, -172, 36]],
  [[200, -30, 11], [214, -70, 12], [196, -110, 15], [182, -140, 19], [180, -164, 23]],
  [[0, 116, 5], [-8, 150, 5], [6, 186, 3], [4, 222, 1.2]],
];
const seg = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)); return [Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t), mix(a[2], b[2], t)]; };
export function pathAt(x, z) { let d = 1e9, y = 0; for (const p of PATHS) for (let i = 0; i < p.length - 1; i++) { const s = seg(x, z, p[i], p[i + 1]); if (s[0] < d) [d, y] = s; } return [d + (noise(x * .2, z * .2) - .5) * 1.2, y]; }
const near = (L, x, z) => smooth(L.r * 1.08, L.r * .62, Math.hypot(x - L.x, z - L.z) + (fbm(x * .03 + 7, z * .03, 2) - .5) * 40);

function rawHeight(x, z) {
  const R = Math.hypot(x, z) + (fbm(x * .015 + 3, z * .015 + 8, 3) - .5) * 70, n = fbm(x * .013 + 20, z * .013 + 20, 4);
  let h = 1.5 + n * 11 + fbm(x * .05, z * .05, 2) * 1.6;
  const fen = near(FEN, x, z); if (fen > 0) h = mix(h, -1.5 + fbm(x * .045 + 50, z * .045, 3) * 6, fen);
  h += near(RUSSET, x, z) * (fbm(x * .024, z * .024 + 30, 3) * 13 - 1);
  const dp = Math.hypot(x - PEAKS.x, z - PEAKS.z), pk = smooth(140, 45, dp); if (pk > 0) h += pk * (20 + (1 - Math.abs(fbm(x * .017 + 9, z * .017, 4) * 2 - 1)) ** 3 * 62 + smooth(20, 70, dp) * 10);
  h += smooth(105, 40, Math.hypot(x - KEEP.x, z - KEEP.z)) * 17;
  const lake = Math.hypot(x + 48, z + 4); h = mix(h, -4.5, smooth(40, 20, lake + (n - .5) * 24));
  return mix(-9, h, smooth(302, 246, R));
}
let H, GN;
export async function buildLand(tick) {
  const W = N + 1; H = new Float32Array(W * W); GN = new Float32Array(W * W * 3);
  for (let j = 0; j < W; j++) {
    for (let i = 0; i < W; i++) {
      const x = i * CELL - SIZE / 2, z = j * CELL - SIZE / 2; let h = rawHeight(x, z);
      const [d, y] = pathAt(x, z); if (d < 30) h = mix(h, y, smooth(30, 5, d));
      for (const [a, b, r, y] of PADS) { const q = Math.hypot(x - a, z - b); if (q < r * 1.7) h = mix(h, y, smooth(r * 1.7, r * .85, q)); }
      H[j * W + i] = h;
    }
    if (j % 40 === 0) await tick(j / W * .4);
  }
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const h = (a, b) => H[clamp(b, 0, N) * W + clamp(a, 0, N)], x = h(i - 1, j) - h(i + 1, j), z = h(i, j - 1) - h(i, j + 1), l = Math.hypot(x, 4, z), k = (j * W + i) * 3; GN[k] = x / l; GN[k + 1] = 4 / l; GN[k + 2] = z / l; }
  const half = new Uint16Array(W * W); for (let i = 0; i < half.length; i++) half[i] = T.DataUtils.toHalfFloat(H[i]);
  const ht = new T.DataTexture(half, W, W, T.RedFormat, T.HalfFloatType); ht.minFilter = ht.magFilter = T.LinearFilter; ht.needsUpdate = true; U.uHeights.value = ht;
  // colour map; alpha says how long the fuzz grows
  const S = 1024, px = new Uint8Array(S * S * 4), c = new T.Color(), d = new T.Color(), set = (hex, k) => k > 0 && c.lerp(d.set(hex), clamp(k)); T.ColorManagement.enabled = false;
  for (let j = 0; j < S; j++) {
    for (let i = 0; i < S; i++) {
      const x = (i + .5) / S * SIZE - SIZE / 2, z = (j + .5) / S * SIZE - SIZE / 2, h = groundY(x, z), k = (j * S + i) * 4; let fz = 1;
      if (h < -3) { px.set([176, 160, 120, 90], k); continue; }
      const p1 = noise(x * .045, z * .045), p2 = noise(x * .16 + 30, z * .16), ny = normalAt(x, z).y;
      c.set('#7f9c50'); set('#a8b268', smooth(.45, .7, p1)); set('#5f8757', smooth(.6, .8, p2) * .7); set('#cdbf72', smooth(.72, .9, noise(x * .03 + 60, z * .03)) * .8);
      const ru = near(RUSSET, x, z), fe = near(FEN, x, z), pk = smooth(140, 80, Math.hypot(x - PEAKS.x, z - PEAKS.z)), ke = near(KEEP, x, z);
      if (ru) { set('#c98a35', ru); set('#b9562c', ru * smooth(.45, .7, p1)); set('#dfae4a', ru * smooth(.6, .75, p2)); set('#7c7a35', ru * smooth(.68, .85, noise(x * .07, z * .07 + 90)) * .8); }
      if (fe) { set('#7f5a92', fe); set('#a4668f', fe * smooth(.45, .7, p1)); set('#4f7d72', fe * smooth(.55, .75, p2)); }
      if (pk) { set('#6f9a72', pk * .7); const sn = smooth(17, 27, h + (p2 - .5) * 9); set('#f4f1ea', sn * pk); set('#d5e3ee', sn * pk * smooth(.5, .75, p1) * .8); }
      if (ke) { set('#8f8279', ke); set('#a59a8b', ke * smooth(.5, .7, p2)); set('#6d5f5c', ke * smooth(.55, .75, p1)); fz -= ke * .35; }
      const rock = smooth(.8, .68, ny); set(p2 > .5 ? '#a49a90' : '#8d857f', rock); fz -= rock * .45;
      const sand = smooth(1.7, .7, h + (p2 - .5)) * (1 - fe * .8); set('#ecd9a4', sand); fz -= sand * .45;
      const pd = Math.min(pathAt(x, z)[0], ...[[0, 95, 13]].map(([a, b, r]) => Math.hypot(x - a, z - b) - r + 2)), path = smooth(2.9, 2.1, pd); set(p2 > .5 ? '#d9bb87' : '#cfad78', path); fz = mix(fz, .42, path);
      px[k] = c.r * 255; px[k + 1] = c.g * 255; px[k + 2] = c.b * 255; px[k + 3] = clamp(fz, .3, 1) * 255;
    }
    if (j % 128 === 0) await tick(.4 + j / S * .3);
  }
  T.ColorManagement.enabled = true;
  const gt = new T.DataTexture(px, S, S); gt.colorSpace = T.SRGBColorSpace; gt.magFilter = T.LinearFilter; gt.minFilter = T.LinearMipmapLinearFilter; gt.generateMipmaps = true; gt.anisotropy = 4; gt.needsUpdate = true; U.uGround.value = gt;
  return { px, S };
}
const cell = (x, z) => { const u = clamp((x + SIZE / 2) / CELL, 0, N - .001), v = clamp((z + SIZE / 2) / CELL, 0, N - .001), i = u | 0, j = v | 0; return [j * (N + 1) + i, u - i, v - j]; };
export function groundY(x, z) { const [k, u, v] = cell(x, z), W = N + 1; return u + v < 1 ? H[k] + (H[k + 1] - H[k]) * u + (H[k + W] - H[k]) * v : H[k + W + 1] + (H[k + W] - H[k + W + 1]) * (1 - u) + (H[k + 1] - H[k + W + 1]) * (1 - v); }
const _n = new T.Vector3();
export function normalAt(x, z) { const [k, u, v] = cell(x, z), W = N + 1, f = o => mix(mix(GN[k * 3 + o], GN[k * 3 + 3 + o], u), mix(GN[(k + W) * 3 + o], GN[(k + W) * 3 + 3 + o], u), v); return _n.set(f(0), f(1), f(2)).normalize(); }

const quads = (n, W = n + 1) => { const ix = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * W + i; ix.push(k, k + W, k + 1, k + 1, k + W, k + W + 1); } return ix; };
export class Land {
  constructor(scene) {
    const mat = felt({ tile: .33, defs: ['TERRAIN'] }), C = N / 8, W = N + 1, ix = quads(C);
    for (let b = 0; b < 8; b++) for (let a = 0; a < 8; a++) {
      const p = [], n = []; for (let j = 0; j <= C; j++) for (let i = 0; i <= C; i++) { const k = (b * C + j) * W + a * C + i; p.push((a * C + i) * CELL - SIZE / 2, H[k], (b * C + j) * CELL - SIZE / 2); n.push(GN[k * 3], GN[k * 3 + 1], GN[k * 3 + 2]); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setIndex(ix); const m = new T.Mesh(g, mat); m.receiveShadow = true; m.renderOrder = 1; scene.add(m);
    }
    // the carpet of shells that follows you
    const P = this.P = 36, V = (P + 1) ** 2, g = this.g = new T.InstancedBufferGeometry(), n = Q.shells, mats = []; g.setIndex(quads(P)); this.p = new Float32Array(V * 3); this.nn = new Float32Array(V * 3);
    for (let j = 0; j <= P; j++) for (let i = 0; i <= P; i++) mats.push(.2, smooth(1, .55, Math.hypot(i - P / 2, j - P / 2) / (P / 2)));
    g.setAttribute('position', new T.BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.BufferAttribute(this.nn, 3)); g.setAttribute('aMat', new T.Float32BufferAttribute(mats, 2)); g.setAttribute('aShell', new T.InstancedBufferAttribute(Float32Array.from({ length: n }, (_, i) => (n - i) / n), 1)); g.instanceCount = n;
    this.patch = new T.Mesh(g, felt({ tile: .33, defs: ['TERRAIN', 'SHELL', 'PATCH', 'SWAY'] })); this.patch.frustumCulled = false; this.patch.receiveShadow = true; scene.add(this.patch);
    // the sea
    const w = new T.PlaneGeometry(760, 760, 150, 150).rotateX(-Math.PI / 2), sea = this.sea = new T.Mesh(w, felt({ tile: .24, defs: ['WATER'] })); sea.renderOrder = 2; sea.frustumCulled = false; sea.receiveShadow = true; scene.add(sea);
    const SW = 5.0666667, sg = new T.InstancedBufferGeometry(), pl = new T.PlaneGeometry(SW * 14, SW * 14, 14, 14).rotateX(-Math.PI / 2), am = []; sg.index = pl.index; sg.setAttribute('position', pl.attributes.position); sg.setAttribute('normal', pl.attributes.normal);
    for (let i = 0; i < 225; i++) am.push(.3, smooth(1, .5, Math.hypot(i % 15 - 7, (i / 15 | 0) - 7) / 7)); sg.setAttribute('aMat', new T.Float32BufferAttribute(am, 2)); const sn = Math.max(5, n >> 1); sg.setAttribute('aShell', new T.InstancedBufferAttribute(Float32Array.from({ length: sn }, (_, i) => (sn - i) / sn), 1)); sg.instanceCount = sn;
    this.surf = new T.Mesh(sg, felt({ tile: .24, defs: ['WATER', 'SHELL', 'PATCH'] })); this.surf.frustumCulled = false; this.SW = SW; scene.add(this.surf);
  }
  follow(x, z) {
    const { P, SW } = this, W = N + 1, a = Math.round((x + SIZE / 2) / CELL) - P / 2, b = Math.round((z + SIZE / 2) / CELL) - P / 2;
    this.surf.position.set(Math.round(x / SW) * SW, 0, Math.round(z / SW) * SW); if (a === this.a && b === this.b) return; this.a = a; this.b = b;
    for (let j = 0, q = 0; j <= P; j++) for (let i = 0; i <= P; i++, q += 3) { const k = clamp(b + j, 0, N) * W + clamp(a + i, 0, N); this.p[q] = (a + i) * CELL - SIZE / 2; this.p[q + 1] = H[k]; this.p[q + 2] = (b + j) * CELL - SIZE / 2; this.nn.set(GN.subarray(k * 3, k * 3 + 3), q); }
    this.g.attributes.position.needsUpdate = this.g.attributes.normal.needsUpdate = true;
  }
}

// ---- Things to bump into, in 8 m buckets
const HASH = new Map(), key = (x, z) => (Math.floor(x / 8) + 99) * 1000 + Math.floor(z / 8) + 99;
export const solid = (x, z, r, top = 99) => { const o = { x, z, r, top }; for (const k of new Set([[-r, -r], [r, -r], [-r, r], [r, r], [0, 0]].map(([a, b]) => key(x + a, z + b)))) HASH.has(k) ? HASH.get(k).push(o) : HASH.set(k, [o]); return o; };
export function bump(p, r, y = 0) { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const o of HASH.get(key(p.x + a * 8, p.z + b * 8)) ?? []) { const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), m = o.r + r; if (d < m && d > 1e-4 && y < o.top) { p.x = o.x + dx / d * m; p.z = o.z + dz / d * m; } } }

export const BUTTONS = [], CAMPS = [], LAMBS = [[-62, 34], [92, 104], [-118, 122], [128, -58], [40, -96]].map(([x, z]) => ({ x, z }));
export const SPOOLS = [['Buttonbrook', 12, 104, '#c8413a'], ['Lakeside', 26, 14, '#3f9fb5'], ['Russet Wood', 150, 8, '#e8a13a'], ['Plum Fen', -152, 30, '#a45cc4'], ['Fleece Peaks', 22, -146, '#d5e3ee'], ['The Threadbare', 188, -146, '#8d8479'], ['Wether Strand', 12, 206, '#5e9c5a']].map(([name, x, z, c]) => ({ name, x, z, c }));
export const HOUSES = [[-17, 84, .9, '#fbeedd'], [18, 78, -.8, '#dbeaf0'], [-21, 107, 1.9, '#f7d9cf'], [22, 113, -2.1, '#eef0cf'], [-4, 118, 3.0, '#e7dcf0']];
export function scatter(scene, tick) {
  const R = rng(41), S = {}, make = (n, o = {}) => S[n] = new Scatter(scene, { ...o, hi: PROPS[n](o.q ?? .8), lo: o.lo ? PROPS[n](o.lo) : null });
  const tree = { q: .8, lo: .36, near: 30, hiDist: 46, strays: 260, long: .9, shells: .85, puff: 1.5, sway: 1 };
  for (const n of ['oak', 'maple', 'tall', 'pine', 'shroom', 'snag']) make(n, tree);
  make('bush', { lo: .45, near: 20, hiDist: 30, far: 150, strays: 130, puff: 1.4, shells: .7, sway: 1 }); make('rock', { lo: .45, near: 18, hiDist: 34, puff: 1.2, shells: .6, strays: 80 }); make('yarn', { lo: .5, near: 24, hiDist: 40, strays: 260 });
  make('toad', { far: 48, near: 13, shells: .6 }); make('daisy', { q: .7, far: 42, near: 12, shells: .5, strays: 40 }); make('blades', { q: .8, far: 40, near: 9, shells: .4, shadow: false }); make('reed', { far: 80, near: 12, shells: .5 });
  make('stitch', { far: 70, near: 12, shells: .5, shadow: false }); make('fence', { far: 130, near: 16, shells: .5 }); make('house', { q: 1, near: 34, strays: 1200, puff: 1.4, tile: .6 }); make('lamp', { far: 170, near: 16, strays: 60 }); make('spool', { near: 30, strays: 500 });
  make('spindle', { near: 34, strays: 500 }); make('skein', { near: 40, strays: 700 }); make('loom', { near: 34, strays: 500 }); make('cushion', { near: 40, strays: 900, tile: .5 }); make('scissors', { near: 1 }); make('pin', { near: 1 }); make('basket', { far: 120, near: 18, strays: 120 }); make('button', { far: 90, near: 1 });
  const put = (n, x, z, rot, s = 1, tint, r, sink = 0) => { const it = S[n].add(x, groundY(x, z) - sink, z, rot, s, tint); if (r) solid(x, z, r, groundY(x, z) + 9); return it; };
  // Buttonbrook and the landmarks
  for (const [x, z, a, c] of HOUSES) { put('house', x, z, a, 1, c, 2.9, .15); for (const s of [-1, 1]) { const X = x + Math.sin(a) * 4 + Math.cos(a) * s * 3.4, Z = z + Math.cos(a) * 4 - Math.sin(a) * s * 3.4; put('daisy', X, Z, s, 1.3); } }
  put('loom', 0, 84, 0, 1.15, null, 0); for (const x of [-2.9, 2.9]) solid(x, 84, .6); solid(-1.5, 84, .9); solid(0, 84, .9); solid(1.5, 84, .9);
  for (const [x, z, a] of [[8, 88, 2.6], [-9, 97, 0], [0, 101, 3], [-3, 108, 1], [36, 72, .5], [-34, 80, 2], [100, 44, 1], [-108, 52, 2], [20, 20, 0], [16, -44, 2], [-6, 160, 1], [176, 8, 2], [-160, 28, 0], [8, -160, 1]]) put('lamp', x, z, a, 1, null, .25);
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; if (i !== 2) put('fence', -70 + Math.sin(a) * 6.2, 150 + Math.cos(a) * 6.2, a, 1.35), solid(-70 + Math.sin(a) * 6.2, 150 + Math.cos(a) * 6.2, 1.2); }
  put('cushion', 62, 118, .4, 1, null, 5.6, .3); put('scissors', 196, -207, -.5, 1.5, null, 2.4, 2); put('scissors', 150, -200, .9, 1.1, null, 1.8, 3);
  for (const s of SPOOLS) s.item = put('spool', s.x, s.z, 0, 1, s.c, 1.45);
  for (const L of LANDS.slice(0, 3)) { L.spindle = put('spindle', L.x, L.z, 0, 1, null, 2.5, .1); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; solid(L.x + Math.cos(a) * 5, L.z + Math.sin(a) * 5, .7); } L.skein = S.skein.add(L.x, groundY(L.x, L.z), L.z, 0, 1, L.col); L.skein.on = false; }
  const pins = ['#c8413a', '#f0c34b', '#3f9fb5', '#fff6e2', '#8d5aa6', '#6fae4a'];
  // stitches along both edges of every path
  const q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), f = new T.Vector3(), m = new T.Matrix4(), rt = new T.Vector3();
  for (const p of PATHS) for (let i = 0; i < p.length - 1; i++) { const [a, b] = [p[i], p[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L; for (let t = 0; t < L; t += 1.5) for (const s of [-1, 1]) { const x = a[0] + dx * t - dz * s * 1.95, z = a[1] + dz * t + dx * s * 1.95; if (Math.hypot(x, z - 95) < 13) continue; const n = normalAt(x, z).clone(); f.set(dx, 0, dz); f.addScaledVector(n, -f.dot(n)).normalize(); rt.crossVectors(n, f); q.setFromRotationMatrix(m.makeBasis(rt, n, f)); S.stitch.add(x, groundY(x, z) + .1, z, 0, 1.15, null, q.clone()); } }
  // wild growth
  const clear = (x, z, r) => { if (pathAt(x, z)[0] < 2.4 + r || Math.hypot(x, z - 95) < 27 + r || Math.hypot(x - 62, z - 118) < 8 + r || Math.hypot(x + 70, z - 150) < 9) return false; for (const L of LANDS) if (Math.hypot(x - L.x, z - L.z) < (L === KEEP ? 26 : 19) + r) return false; for (const s of SPOOLS) if (Math.hypot(x - s.x, z - s.z) < 3 + r) return false; return true; };
  const pick = a => a[R() * a.length | 0], step = 5.4;
  for (let z = -290; z < 290; z += step) for (let x = -290; x < 290; x += step) {
    const X = x + R() * step, Z = z + R() * step, h = groundY(X, Z), ny = normalAt(X, Z).y; if (h < .9 || ny < .78 || !clear(X, Z, 1)) continue;
    const ru = near(RUSSET, X, Z), fe = near(FEN, X, Z), pk = smooth(140, 95, Math.hypot(X - PEAKS.x, Z - PEAKS.z)), ke = near(KEEP, X, Z), wood = fbm(X * .028 + 5, Z * .028, 2), r = R(), a = R() * 6.28, s = .8 + R() * .55;
    if (h < 1.9 && fe < .4) { if (r < .05) put('rock', X, Z, a, s * .8, null, s * .8); continue; }
    if (ke > .5) { if (r < .13) put('snag', X, Z, a, s * 1.2, null, .5); else if (r < .2) put('rock', X, Z, a, s * 1.3, '#cfc6be', s * 1.2); else if (r < .235) put('pin', X, Z, 0, s, pick(pins), .2); }
    else if (pk > .5) { if (r < .2 + wood * .35) put('pine', X, Z, a, s * 1.05, null, .45); else if (r < .62 && r > .55) put('rock', X, Z, a, s * 1.1, '#e9eef2', s); }
    else if (ru > .5) { if (r < .22 + wood * .5) put('maple', X, Z, a, s, pick(['#fff', '#ffe9d8', '#fff3cf', '#ffd9d0']), .45); else if (r > .88) put('toad', X, Z, a, s * 1.5); else if (r > .8) put('bush', X, Z, a, s, pick(['#d98a35', '#c45a2c', '#e0b04a'])); }
    else if (fe > .5) { if (r < .15 + wood * .2) put('shroom', X, Z, a, .55 + R() * 1.0, pick(['#c06ad0', '#e07fae', '#7f74dc', '#59a9b3']), .5); else if (r > .84) put('toad', X, Z, a, s * 1.8); else if (r > .74) put('bush', X, Z, a, s, pick(['#6b8f7c', '#9a6ab0'])); else if (h < 2.1 && r > .5) put('reed', X, Z, a, s); }
    else { if (r < (wood - .42) * 1.7) R() < .16 ? put('tall', X, Z, a, s, pick(['#c6d95e', '#a3c453', '#f3c65a']), .35) : put('oak', X, Z, a, s, pick(['#fff', '#fff8d8', '#e8ffd8']), .45); else if (r > .955) put('bush', X, Z, a, s * .9, pick(['#8fb04a', '#7aa547', '#e79bb0', '#a8bf57'])); else if (r > .937) put('rock', X, Z, a, s * .8, null, s * .75); else if (r > .929) put('yarn', X, Z, a, s * .8, pick(['#d9534a', '#4aa3b8', '#f0c34b', '#a874c4', '#f28e5c']), 1.1 * s); else if (r > .923) put('pin', X, Z, 0, s * .8, pick(pins), .2); }
  }
  for (let i = 0; i < 6500; i++) { const X = (R() - .5) * 560, Z = (R() - .5) * 560, h = groundY(X, Z); if (h < 1.6 || normalAt(X, Z).y < .8 || !clear(X, Z, -.6)) continue; const ru = near(RUSSET, X, Z), fe = near(FEN, X, Z), pk = Math.hypot(X - PEAKS.x, Z - PEAKS.z) < 112, ke = near(KEEP, X, Z); if (ke > .4 || pk && h > 20) continue; const a = R() * 6.28, s = .8 + R() * .7;
    if (R() < .36 && noise(X * .06, Z * .06 + 40) > .45) put('daisy', X, Z, a, s, ru > .5 ? '#ffd28a' : fe > .5 ? '#d9b0ff' : pick(['#fff', '#fff', '#ffc4d2', '#ffe58a', '#b9d4ff'])); else put('blades', X, Z, a, s, ru > .5 ? '#d9973a' : fe > .5 ? '#9a78b4' : pick(['#8fba48', '#a4c658', '#79a844'])); }
  // lost buttons, baskets and the camps that guard them
  const bc = ['#d8573f', '#3f9fb5', '#f0c34b', '#8d5aa6', '#5e9c5a', '#f2a7b5'], spot = (x, z) => { for (let i = 0; i < 60; i++) { const X = x + (R() - .5) * i, Z = z + (R() - .5) * i; if (groundY(X, Z) > 1.4 && normalAt(X, Z).y > .86 && Math.hypot(X, Z - 95) > 32) return [X, Z]; } return null; };
  for (const [x, z] of [[62, 128], [-48, 44], [70, 20], [130, 60], [214, 24], [236, -20], [170, -52], [150, -20], [-110, 88], [-152, -30], [-214, -26], [-236, 24], [-176, 62], [48, -120], [-52, -150], [-34, -214], [62, -196], [146, -166], [210, -174], [40, 160], [-104, 160], [-40, -72], [90, -60], [-90, -80]]) { const p = spot(x, z); if (p) BUTTONS.push({ x: p[0], z: p[1], item: S.button.add(p[0], groundY(...p), p[1], R() * 6, 1, bc[BUTTONS.length % 6]) }); }
  for (const [x, z, ...kinds] of [[60, 40, 'grub', 'grub'], [-60, 100, 'grub', 'grub'], [104, 80, 'grub', 'moth'], [-30, 170, 'moth', 'grub'], [50, 180, 'grub', 'grub', 'moth'], [-96, 20, 'grub', 'moth', 'moth'], [56, -40, 'moth', 'grub'], [-80, -60, 'burr', 'grub'], [150, 44, 'burr', 'burr'], [222, 6, 'burr', 'burr', 'grub'], [160, -46, 'burr', 'moth', 'burr'], [206, -72, 'burr', 'burr'], [-140, -8, 'grub', 'grub', 'moth'], [-218, -20, 'moth', 'moth', 'moth'], [-176, 64, 'grub', 'grub', 'grub'], [-222, 44, 'grub', 'moth'], [30, -110, 'moth', 'burr'], [-44, -160, 'moth', 'moth', 'burr'], [52, -176, 'moth', 'burr', 'moth'], [174, -124, 'burr', 'moth', 'grub'], [216, -150, 'moth', 'moth', 'burr'], [142, -176, 'burr', 'burr', 'moth'], [100, -96, 'moth', 'burr']]) { const p = spot(x, z); if (p) CAMPS.push({ x: p[0], z: p[1], kinds, item: put('basket', p[0], p[1], R() * 6, 1.25, null, .7) }); }
  for (const l of LAMBS) { const p = spot(l.x, l.z); if (p) [l.x, l.z] = p; }
  for (const s of Object.values(S)) s.seal();
  return S;
}

// ---- Sky: a felt backdrop with a needled sun, stars, and cotton clouds
export class Sky {
  constructor(scene) {
    this.scene = scene; const u = this.u = { uTop: { value: new T.Color() }, uLow: { value: new T.Color() }, uSunC2: { value: new T.Color() }, uDisc: { value: new T.Vector3() }, uFibre: U.uFibre, uNight: U.uNight };
    this.dome = new T.Mesh(new T.SphereGeometry(520, 40, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: u, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `
      varying vec3 d; uniform vec3 uTop,uLow,uSunC2,uDisc; uniform sampler2D uFibre; uniform float uNight;
      void main(){ vec3 n=normalize(d); vec2 p=n.xz/(1.+max(n.y,-.2)); vec4 f=texture2D(uFibre,p*5.), g=texture2D(uFibre,p*1.3+.4); float y=clamp(n.y+(g.g-.5)*.12,0.,1.);
      vec3 c=mix(uLow,uTop,pow(y,.55)); c*=.86+.3*f.r; float a=distance(n,uDisc)+(f.r-.4)*.022, an=atan(dot(n-uDisc,normalize(cross(uDisc,vec3(0.,1.,.01)))),n.y-uDisc.y);
      c+=uSunC2*.35*exp(-a*5.); c=mix(c,uSunC2*(1.05+.7*f.r),smoothstep(.088,.072,a)); float ray=smoothstep(.55,.75,cos(an*14.))*smoothstep(.105,.115,a)*smoothstep(.17,.155,a); c=mix(c,uSunC2*(.9+.5*f.r),ray*(1.-uNight));
      vec2 s=p*34., i=floor(s), q=fract(s)-.5; float r=fract(sin(dot(i,vec2(12.9,78.2)))*43758.5); q-=vec2(r-.5,fract(r*7.)-.5)*.5; float st=step(.86,r)*max(smoothstep(.05,.02,abs(q.x))*smoothstep(.2,.15,abs(q.y)),smoothstep(.05,.02,abs(q.y))*smoothstep(.2,.15,abs(q.x))); c+=vec3(1.,.93,.75)*st*uNight*smoothstep(.02,.2,n.y);
      gl_FragColor=vec4(c,1.); }` })); this.dome.renderOrder = 5; this.dome.frustumCulled = false; scene.add(this.dome);
    this.sun = new T.DirectionalLight('#fff', 2.5); this.sun.castShadow = true; const c = this.sun.shadow.camera; Object.assign(c, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 190 }); this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .06; this.hemi = new T.HemisphereLight('#fff', '#888', 1.4); scene.add(this.sun, this.sun.target, this.hemi); scene.fog = new T.Fog('#fff', 60, 430);
    this.clouds = new Scatter(scene, { hi: PROPS.cloud(.6), tile: .07, shells: .45, near: 1e4, puff: 1.1, shadow: false }); const R = rng(5); for (let i = 0; i < 16; i++) this.clouds.add((R() - .5) * 720, 74 + R() * 46, (R() - .5) * 720, R() * .8 - .4, .8 + R() * .9); this.clouds.seal(); this.drift = 0;
  }
  set(t, px, py, pz, dt) { // t: 0 dawn, .25 noon, .5 dusk, .75 midnight
    const K = [[0, '#ffc08a', 2.1, '#7fa9cf', '#f7c9a4', '#a98672', 1.15, .25], [.1, '#fff0d2', 2.7, '#4f9fd0', '#cfe6e4', '#94866a', 1.45, 0], [.4, '#ffe9c0', 2.7, '#4b95c9', '#e3e6d0', '#94866a', 1.45, 0], [.5, '#ff9a5c', 2.2, '#5c6fae', '#f6a679', '#8d6a68', 1.15, .35], [.58, '#a9bcf0', 1.6, '#25306a', '#5a5a94', '#565a78', 1.9, 1], [.92, '#a9bcf0', 1.6, '#25306a', '#555a94', '#565a78', 1.9, 1], [1, '#ffc08a', 2.1, '#7fa9cf', '#f7c9a4', '#a98672', 1.15, .25]];
    let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const [A, B] = [K[i], K[i + 1]], k = smooth(A[0], B[0], t), col = (o, n) => o.set(A[n]).lerp(_c.set(B[n]), k), _c = this._c ??= new T.Color(), num = n => mix(A[n], B[n], k), night = num(7);
    const day = t < .54 ? t / .54 : (t - .54) / .46, a = mix(.32, 2.82, day), S = U.uSun.value.set(Math.cos(a) * .85, .28 + Math.sin(a) * .72, .42).normalize();
    col(this.sun.color, 1); this.sun.intensity = num(2); U.uSunC.value.copy(this.sun.color).multiplyScalar(num(2) / 2.6); col(this.u.uTop.value, 3); col(this.u.uLow.value, 4); this.scene.fog.color.copy(this.u.uLow.value).multiplyScalar(.97); this.hemi.color.copy(this.u.uTop.value).lerp(this.u.uLow.value, .65); col(this.hemi.groundColor, 5); this.hemi.intensity = num(6); U.uRim.value.copy(this.u.uLow.value).multiplyScalar(.85); U.uNight.value = night; this.u.uSunC2.value.copy(this.sun.color).multiplyScalar(1.1); this.u.uDisc.value.copy(S);
    const q = 68 / this.sun.shadow.mapSize.x * 4, sx = Math.round(px / q) * q, sz = Math.round(pz / q) * q; this.sun.target.position.set(sx, py, sz); this.sun.position.copy(this.sun.target.position).addScaledVector(S, 95); this.dome.position.set(px, 0, pz);
    this.drift += dt * .8; if (this.drift > .3) { for (const c of this.clouds.items) { c.x += this.drift; if (c.x > 420) c.x -= 840; c.m.elements[12] = c.x; } this.drift = 0; this.clouds.sort(px, pz); }
  }
}
