// A small modelling kit for creatures. Everything is built from lofts (tubes with a changing profile), sheets, horns, feathers and eyes.
// Creatures face -Z. Each vertex carries a material (aMat: slot, and three numbers the shader reads) and a rig (aRig: kind, weight, side or phase, extra; aHinge).
// Slots: 0 skin, 1 membrane, 2 horn, 3 eye, 4 glowing, 5 fur or feather, 6 shell.   Rigs: 0 body, 1 wing, 2 leg, 3 jaw, 4 trailing, 5 turning ring.
import * as THREE from 'three';
import { clamp, mix, smooth, rng, noise } from './shapes.js';

const cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
export const curve = (K, t) => { const n = K.length - 1, f = clamp(t, 0, 1) * n, i = Math.min(f | 0, n - 1), at = k => K[clamp(k, 0, n)]; return K[0].map((_, c) => cr(at(i - 1)[c], at(i)[c], at(i + 1)[c], at(i + 2)[c], f - i)); };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(...a), nrm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const v3 = new THREE.Vector3();
export const BODY = () => [0, 0, 0, 0];

export class Kit {
  constructor(seed = 1) { this.pos = []; this.mat = []; this.rig = []; this.hin = []; this.idx = []; this.r = rng(seed); this.M = new THREE.Matrix4(); this.last = [0, 0, 0]; }
  // Everything made inside fn is moved, turned and scaled
  at(o, fn) { const keep = this.M.clone(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), s = o.s ?? 1; this.M.multiply(new THREE.Matrix4().compose(new THREE.Vector3(...(o.p || [0, 0, 0])), q, new THREE.Vector3(...(Array.isArray(s) ? s : [s, s, s])))); fn(this); this.M.copy(keep); }
  grid(nu, nv, fn, wrap = false) {
    const b = this.pos.length / 3, w = wrap ? nv : nv + 1;
    for (let i = 0; i <= nu; i++) for (let j = 0; j < w; j++) { const [p, m, r = [0, 0, 0, 0], h = this.last] = fn(i / nu, j / nv); v3.set(...p).applyMatrix4(this.M); this.pos.push(v3.x, v3.y, v3.z); this.mat.push(...m); this.rig.push(...r); v3.set(...h).applyMatrix4(this.M); this.hin.push(v3.x, v3.y, v3.z); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = b + i * w + j, c = b + i * w + (wrap ? (j + 1) % nv : j + 1); this.idx.push(a, a + w, c, c, a + w, c + w); }
  }
  // keys: [x, y, z, half width, half height]. shape(t, a) scales the radius; a = 0 on top.
  loft(keys, o = {}) {
    const n = o.n || 34, s = o.s || 18, slot = o.slot ?? 0, rig = o.rig || BODY, h = o.hinge || keys[0].slice(0, 3), up = o.up || [0, 1, 0]; let L = 0, prev = null; const F = [];
    for (let i = 0; i <= n; i++) { const t = i / n, c = curve(keys, t), T = nrm(sub(curve(keys, Math.min(t + .01, 1)), curve(keys, Math.max(t - .01, 0)))); let S = cross(T, up); if (len(S) < .12) S = F.length ? F[F.length - 1].S : [1, 0, 0]; S = nrm(S); const U = nrm(cross(S, T)); if (prev) L += len(sub(c, prev)); prev = c; F.push({ c, S, U, L }); }
    this.grid(n, s, (t, v) => { const { c, S, U, L } = F[Math.round(t * n)], a = v * Math.PI * 2, k = o.shape ? o.shape(t, a > Math.PI ? a - Math.PI * 2 : a) : 1, x = Math.sin(a) * Math.max(c[3], .004) * k, y = Math.cos(a) * Math.max(c[4], .004) * k, m = Math.min(a, Math.PI * 2 - a);
      return [[0, 1, 2].map(i => c[i] + S[i] * x + U[i] * y), o.mat ? o.mat(t, m, L) : slot === 0 ? [0, Math.cos(a) * .5 + .5, L, m] : [slot, t, L, m], rig(t), h]; }, true);
    return F;
  }
  ball(p, r, slot = 4, o = {}) { const R = Array.isArray(r) ? r : [r, r, r]; this.grid(o.n || 10, o.s || 12, (u, v) => { const a = u * Math.PI, b = v * Math.PI * 2, d = [Math.sin(a) * Math.sin(b), Math.cos(a), Math.sin(a) * Math.cos(b)], k = o.shape ? o.shape(d) : 1; return [[p[0] + d[0] * R[0] * k, p[1] + d[1] * R[1] * k, p[2] + d[2] * R[2] * k], o.mat ? o.mat(d) : slot === 0 ? [0, d[1] * .5 + .5, p[2] + d[2] * R[2], a] : [slot, o.a ?? 1, d[1], a], o.rig || [0, 0, 0, 0], o.hinge || p]; }, true); }
  eye(p, r, gaze, rig, hinge) { const g = nrm(gaze), x = nrm(cross([0, 1, 0], g)), y = cross(g, x); this.grid(10, 14, (u, v) => { const a = u * Math.PI, b = v * Math.PI * 2, d = [Math.sin(a) * Math.sin(b), Math.cos(a), Math.sin(a) * Math.cos(b)]; return [[p[0] + d[0] * r, p[1] + d[1] * r, p[2] + d[2] * r], [3, dot(d, x), dot(d, y), dot(d, g)], rig || [0, 0, 0, 0], hinge || p]; }, true); }
  // A curved spike from a to b, bowed by k
  horn(a, b, k = [0, 0, 0], r = .15, o = {}) { const at = t => [0, 1, 2].map(i => mix(a[i], b[i], t) + k[i] * 4 * t * (1 - t)), K = [0, .25, .5, .75, 1].map(t => [...at(t), r * Math.pow(1 - t, .8) + .008, r * Math.pow(1 - t, .8) + .008]); this.loft(K, { n: o.n || 10, s: o.s || 7, slot: o.slot ?? 2, rig: o.rig, hinge: o.hinge || a, shape: o.shape, mat: o.mat }); }
  // A flat blade that bends along its length: feathers, petals, leaves, fur tufts
  blade(a, b, w, o = {}) {
    const d = sub(b, a), T = nrm(d), S = nrm(cross(T, o.up || [0, 1, 0])), U = cross(S, T), bow = o.bow || 0, slot = o.slot ?? 5, n = o.n || 6;
    this.grid(n, 2, (t, v) => { const q = v * 2 - 1, W = w * Math.pow(Math.sin(Math.PI * clamp(t * .93 + .05, 0, 1)), o.round || .6) * (1 - .25 * t), y = bow * 4 * t * (1 - t) - Math.abs(q) * W * (o.fold ?? .18); return [[0, 1, 2].map(i => a[i] + d[i] * t + S[i] * q * W + U[i] * y), [slot, mix(o.a0 ?? 0, o.a1 ?? 1, t), len(d) * t, q], o.rig ? o.rig(t) : [0, 0, 0, 0], o.hinge || a]; });
  }
  // A fin standing on a line of points; height(t) and lean set its shape
  fin(line, height, o = {}) { const n = o.n || 22, dir = o.dir || [0, 1, 0], lean = o.lean || 0; this.grid(n, 4, (t, v) => { const c = curve(line, t), h = height(t) * v; return [[c[0] + dir[0] * h, c[1] + dir[1] * h, c[2] + dir[2] * h + lean * h * v], [o.slot ?? 1, v, t * (o.ribs || 10), t], o.rig ? o.rig(t, v) : [0, 0, 0, 0], o.hinge || c.slice(0, 3)]; }); }
  // Skin stretched over an arm and fingers, like a bat's or a dragon's wing
  batwing(side, H, span, chord, o = {}) {
    const f = o.fingers || [0, .27, .5, .74, 1], lift = o.lift ?? .16, fw = o.forward ?? .24, sweep = o.sweep ?? .30, L = u => [H[0] + side * span * u, H[1] + lift * span * Math.sin(u * 2.7), H[2] + span * (u < .42 ? -fw * Math.sin(u / .42 * Math.PI / 2) : mix(-fw, sweep, Math.pow((u - .42) / .58, 1.7)))];
    const cut = u => { let i = 0; while (i < f.length - 2 && u > f[i + 1]) i++; return Math.sin(clamp((u - f[i]) / (f[i + 1] - f[i]), 0, 1) * Math.PI); }, C = u => chord * (1 - .80 * Math.pow(u, 1.25)) * (1 - (o.cut ?? .24) * cut(u)) + .02;
    const rig = u => [1, u, side, o.lag || 0], P = (u, v) => { const l = L(u); return [l[0] - side * v * C(u) * .10 * u, l[1] - Math.sin(v * Math.PI) * .05 * chord * cut(u) - v * .05 * chord, l[2] + v * C(u)]; };
    this.grid(40, 9, (u, v) => [P(u, v), [1, v, u * 14, v * 3], rig(u), H]);
    const bone = (pts, r) => this.loft(pts.map(([u, v], i) => { const p = P(u, v), q = r * (1 - .72 * i / (pts.length - 1)); return [p[0], p[1] + .02, p[2], q, q]; }), { n: 14, s: 7, slot: 0, rig: t => { const c = curve(pts.map(p => [p[0]]), t)[0]; return rig(c); }, hinge: H });
    const r = o.bone || span * .026; bone([[0, 0], [.14, 0], [.28, 0], [.42, 0]], r * 1.7); bone([[.42, 0], [.6, 0], [.8, 0], [1, 0]], r); for (const u of f.slice(1, -1)) bone([[Math.min(.42, u + .1), .02], [mix(.42, u, .5), .35], [u, .72], [u, 1]], r * .7);
    const w = L(.42); this.horn(w, [w[0] + side * .1, w[1] + .16 * chord * .5, w[2] - .32 * chord * .5], [0, .05, 0], r * 1.1, { rig: () => rig(.42), hinge: H });
  }
  // Rows of feathers on a bent arm
  featherwing(side, H, span, o = {}) {
    const lift = o.lift ?? .14, L = u => [H[0] + side * span * u * .72, H[1] + lift * span * Math.sin(u * 2.6), H[2] + span * (u < .5 ? -.16 * Math.sin(u * Math.PI) : -.16 + .10 * (u - .5))], rig = w => () => [1, w, side, o.lag || 0], lenK = o.len || 1;
    this.loft([0, .25, .5, .75, 1].map(u => [...L(u), span * .05 * (1.1 - u), span * .045 * (1.1 - u)]), { n: 12, s: 8, slot: 5, mat: (t, a, l) => [5, .1, l, 0], rig: t => [1, t * .72, side, o.lag || 0], hinge: H });
    const row = (n, l0, l1, w, a0, a1, dy) => { for (let i = 0; i < n; i++) { const u = i / (n - 1), a = L(u), fan = Math.pow(u, 1.6) * 1.25, l = mix(l0, l1, Math.sin(u * 1.75)) * span * lenK, b = [a[0] + side * Math.sin(fan) * l, a[1] + dy - .10 * l * (1 - u), a[2] + Math.cos(fan) * l], W = u * .72 + .28 * u * Math.sin(fan); this.blade([a[0], a[1] + dy, a[2]], b, w * span, { a0, a1, bow: .05 * l, rig: t => [1, clamp(mix(u * .72, W + .05, t), 0, 1), side, o.lag || 0], hinge: H, n: 6 }); } };
    row(o.n || 17, .30, .56, .042, .25, 1, 0); row(o.n || 17, .20, .32, .040, .1, .6, .035 * span * .5); row((o.n || 17) - 3, .10, .17, .036, 0, .25, .06 * span * .5);
  }
  tail(pts, o) { return this.loft(pts, { n: 30, s: 10, ...o }); }
  // Hair, flames, mane: tufts pointing along dir from points on a line
  tufts(line, n, L, W, o = {}) { for (let i = 0; i < n; i++) { const t = o.even ? i / Math.max(1, n - 1) : this.r(), c = curve(line, t), a = (this.r() * 2 - 1) * (o.spread ?? 1.6), rad = c[3] || 0, d = [Math.sin(a), Math.cos(a), 0], p = [c[0] + d[0] * rad, c[1] + d[1] * rad, c[2]], l = L * (.65 + .7 * this.r()), dr = o.dir || [0, .25, 1]; this.blade(p, [p[0] + (d[0] * (o.out ?? .55) + dr[0]) * l, p[1] + (d[1] * (o.out ?? .55) + dr[1]) * l, p[2] + dr[2] * l], W, { slot: o.slot ?? 5, a0: o.a0 ?? .15, a1: o.a1 ?? 1, up: d, bow: o.bow ?? .1 * l, n: 5, rig: o.rig ? k => o.rig(k, t) : k => [4, k * k, t * 5 + a, .16 * l], hinge: p }); } }
  done() {
    const g = new THREE.BufferGeometry(), f = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); f('position', this.pos, 3); f('aMat', this.mat, 4); f('aRig', this.rig, 4); f('aHinge', this.hin, 3); g.setIndex(this.idx); g.computeVertexNormals(); g.computeBoundingBox(); return g;
  }
}

// ---- Shared anatomy
// Dragon-like head: origin at the back of the skull, looking along -Z, about 2.9 long
export function dragonHead(k, o = {}) {
  const j = [0, -.22, .05], jr = () => [3, 1, 0, 0], brow = (t, a) => 1 + .20 * Math.exp(-Math.pow((Math.abs(a) - .85) / .30, 2)) * Math.exp(-Math.pow((t - .42) / .12, 2)) + .16 * Math.exp(-Math.pow((Math.abs(a) - .6) / .35, 2)) * Math.exp(-Math.pow((t - .88) / .06, 2)) - .10 * Math.exp(-Math.pow((t - .62) / .1, 2)) * smooth(.4, 1.4, Math.abs(a));
  k.loft([[0, -.05, .75, .52, .52], [0, .06, .2, .68, .60], [0, .12, -.35, .66, .52], [0, .02, -.95, .46, .33], [0, -.05, -1.5, .36, .24], [0, -.05, -1.95, .30, .20], [0, -.1, -2.12, .05, .05]], { n: 34, s: 22, shape: brow });
  k.loft([[0, -.28, .25, .42, .20], [0, -.36, -.3, .44, .19], [0, -.40, -.95, .33, .14], [0, -.36, -1.5, .25, .11], [0, -.32, -1.86, .06, .05]], { n: 20, s: 14, rig: jr, hinge: j, mat: (t, a, l) => [0, .12 + .2 * (Math.cos(a) * .5 + .5), l, a] });
  k.ball([0, -.26, -.55], [.27, .09, .85], 4, { a: .55 });
  for (const s of [-1, 1]) {
    k.eye([s * .47, .27, -.52], .165, [s * .82, .10, -.55]);
    k.horn([s * .30, .46, -.22], [s * .66, .40, -.86], [s * .10, .14, 0], .11, { slot: 0, n: 8, mat: (t, a, l) => [0, .95, l, a] });
    for (let i = 0; i < 7; i++) { const z = -.75 - i * .19, x = curve([[.40], [.33], [.29], [.22]], i / 6)[0], big = i === 5 || i === 1 ? 1.7 : 1; k.horn([s * x, -.17, z], [s * x * 1.02, -.17 - .13 * big, z - .02], [0, 0, 0], .034 * Math.sqrt(big), { n: 3, s: 5 }); if (i % 2) k.horn([s * x * .82, -.30, z + .06], [s * x * .84, -.18, z + .05], [0, 0, 0], .03, { n: 3, s: 5, rig: jr, hinge: j }); }
    if (o.horns !== 0) for (let i = 0; i < (o.horns ?? 2); i++) k.horn([s * (.32 + .12 * i), .42 - .24 * i, .25 + .1 * i], [s * (.75 + .35 * i), (1.15 - .75 * i) * (o.hornUp ?? 1), 1.75 - .35 * i], [s * .22, .10, .18], .16 - .045 * i, { n: 14, s: 8, slot: o.hornSlot ?? 2 });
    if (o.frill) for (let i = 0; i < 5; i++) { const a = -.2 + i * .42; k.blade([s * .55 * Math.cos(a), .1 + .5 * Math.sin(a), .35], [s * (.62 + o.frill * Math.cos(a)), .1 + o.frill * 1.1 * Math.sin(a), 1.0 + .3 * Math.sin(i)], .22, { slot: 1, up: [s * -Math.sin(a), Math.cos(a), .4], a0: .1, a1: 1 }); }
    if (o.whiskers) k.loft([[s * .27, -.05, -1.85, .045, .045], [s * .9, .1, -2.2, .035, .035], [s * 1.5, .35, -1.2, .026, .026], [s * 1.7, .1, .3, .018, .018], [s * 1.5, .4, 1.8, .006, .006]], { n: 26, s: 6, slot: 4, mat: (t) => [4, .35 + .65 * t, t, 0], rig: t => [4, t * t, s, .5] });
    if (o.antlers) antler(k, [s * .26, .48, .15], s, o.antlers);
  }
  if (o.beard) k.tufts([[0, -.45, -1.3, .05], [0, -.5, -.3, .1]], 9, .8, .09, { spread: .5, dir: [0, -.9, .6], out: -.2 });
}
export function antler(k, p, s, z = 1, slot = 2) {
  const A = [[0, 0, 0], [.35, .65, .35], [.95, 1.15, .55], [1.15, 1.95, .35]].map(q => [p[0] + s * q[0] * z, p[1] + q[1] * z, p[2] + q[2] * z]);
  k.loft(A.map((a, i) => [...a, .09 * z * (1 - i * .27), .09 * z * (1 - i * .27)]), { n: 20, s: 7, slot }); for (const [t, d] of [[.25, [.1, .5, -.6]], [.5, [.65, .35, -.25]], [.68, [-.25, .7, .1]], [.84, [.45, .35, -.3]]]) { const c = curve(A, t); k.horn(c, [c[0] + s * d[0] * z, c[1] + d[1] * z, c[2] + d[2] * z], [s * .05, .06 * z, 0], .06 * z, { n: 8, s: 6, slot }); }
}
export function leg(k, H, pts, r, phase, o = {}) { // pts: joints from the hip down; claws at the end
  const K = [[...H, r, r * 1.1], ...pts.map((p, i) => { const q = r * [.72, .46, .40, .34][Math.min(i, 3)]; return [...p, q, q]; })], rig = t => [2, smooth(0, .8, t), phase, 0]; k.loft(K, { n: 18, s: 11, rig, hinge: H, slot: o.slot ?? 0, mat: o.mat }); const e = pts[pts.length - 1];
  k.ball([e[0], e[1] - r * .1, e[2] - r * .22], [r * .46, r * .3, r * .62], 0, { rig: rig(1), hinge: H, n: 6, s: 8 }); if (o.claws !== 0) for (const i of [-1, 0, 1]) k.horn([e[0] + i * r * .28, e[1] - r * .1, e[2] - r * .65], [e[0] + i * r * .36, e[1] - r * .38, e[2] - r * (o.claws || 1.15)], [0, r * .12, 0], r * .12, { n: 4, s: 5, rig: () => rig(1), hinge: H });
}
