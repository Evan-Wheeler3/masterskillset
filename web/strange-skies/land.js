// Streams a planet in: big rough tiles far away, small detailed ones close by, and the plants and rocks that stand on them.
import * as THREE from 'three';
import { GRID, toDir, toFace, settled } from './planets.js';
import './flora.js';
import { DETAIL, landMaterial, seaMaterial, propMaterial, landShade, propShade, worldUniforms } from './shaders.js';
import { plant } from './shapes.js';
import { Life } from './life.js';
import { gives } from './gather.js';
import { SOLID } from './shapes.js';

// Shares jobs between a few workers, nearest first. Without workers it builds a little at a time on the page itself.
export class Pool {
  constructor(seed) {
    this.want = new Map(); this.busy = new Map(); this.done = []; this.id = 0; this.free = []; const n = Math.max(2, Math.min(5, (navigator.hardwareConcurrency || 4) - 1));
    try { this.workers = Array.from({ length: n }, () => { const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); w.load = 0; w.onmessage = ({ data: d }) => { w.load--; const j = this.busy.get(d.id); this.busy.delete(d.id); if (j && !j.dead) this.done.push([j, d.o]); }; w.onerror = () => { this.workers = null; this.busy.clear(); }; return w; }); } catch { this.workers = null; }
    this.seed(seed);
  }
  seed(s) { for (const j of this.busy.values()) j.dead = true; this.want.clear(); this.done = []; this.workers?.forEach(w => w.postMessage({ seed: s, old: settled.has(s) })); }
  ask(key, near, job, take) { if (!this.want.has(key)) this.want.set(key, { key, near, job, take }); }
  run(ms = 3) {
    const t = performance.now(); while (this.done.length && performance.now() - t < ms) { const [j, o] = this.done.shift(); this.want.delete(j.key); /* it is here now: asking again would build it twice */ j.take(o); }
    const going = new Set([...this.busy.values()].map(j => j.key)), list = [...this.want.values()].filter(j => !going.has(j.key) && !this.done.some(d => d[0].key === j.key)).sort((a, b) => a.near - b.near); this.want.clear(); this.left = list.length + this.busy.size + this.done.length;
    if (this.workers) { for (const j of list) { const w = this.workers.reduce((a, b) => b.load < a.load ? b : a); if (w.load > 5) break; w.load++; const id = ++this.id; this.busy.set(id, j); w.postMessage({ id, ...j.job }); } }
    else if (this.local) for (const j of list) { if (performance.now() - t > 9) break; j.take(this.local(j.job)); }
  }
}

// Which triangles of a tile to draw. Bit 1, 2, 4 or 8 leaves out one quarter, so a finer tile can take that place the moment it is ready.
const N = GRID + 1, tileIndex = (() => {
  const h = GRID / 2, build = (mask, skirt) => { const a = [], off = (p, q) => mask >> ((p >= h ? 1 : 0) + (q >= h ? 2 : 0)) & 1;
    for (let q = 0; q < GRID; q++) for (let p = 0; p < GRID; p++) { if (off(p, q)) continue; const k = q * N + p; a.push(k, k + 1, k + N, k + N, k + 1, k + N + 1); }
    if (skirt) for (let s = 0; s < 4; s++) for (let p = 0; p < GRID; p++) { if (s === 0 ? off(p, 0) : s === 1 ? off(p, GRID - 1) : s === 2 ? off(0, p) : off(GRID - 1, p)) continue; const e = t => s === 0 ? t : s === 1 ? GRID * N + t : s === 2 ? t * N : t * N + GRID, k = N * N + s * N + p, b = [e(p), k, e(p + 1), e(p + 1), k, k + 1]; a.push(...(s === 0 || s === 3 ? b : [b[0], b[2], b[1], b[3], b[5], b[4]])); }
    return new THREE.BufferAttribute(new Uint16Array(a), 1); };
  return [true, false].map(skirt => Array.from({ length: 15 }, (_, m) => build(m, skirt)));
})();
let ids = 0;
const sphere = new THREE.Sphere(), D = [0, 0, 0], TIERS = ['huge', 'far', 'mid', 'near'];
export const SEEN = { near: 190, mid: 560, far: 1650, huge: 7000, full: 330, thin: 1 };
// how many numbers of a list to use: grass can be thinned out
const used = (c, L) => c.tier === 'near' && SEEN.thin < 1 ? Math.ceil(L.length / 8 * SEEN.thin) * 8 : L.length;

export class Land {
  constructor(scene, w, pool) {
    this.w = w; this.pool = pool; this.u = worldUniforms(w); this.root = new THREE.Group(); scene.add(this.root); this.mat = landMaterial(this.u); this.mat.side = THREE.DoubleSide; this.shade = landShade(this.u); if (w.kind.sea) this.sea = seaMaterial(this.u, w);
    this.tops = [0, 1, 2, 3, 4, 5].map(f => this.node(f, 0, 0, 0)); this.drawn = []; this.cells = new Map(); this.near = []; this.tick = 0; this.props = null; this.count = 0; this.fwd = { x: 0, y: 0, z: 0 };
  }
  node(f, l, i, j) { const w = this.w, s = 2 / 2 ** l; toDir(f, -1 + (i + .5) * s, -1 + (j + .5) * s, D); const h = l > 2 ? w.ground(...D) : 0, r = w.R + h, size = w.size0 / 2 ** l; return { f, l, i, j, key: `${w.i}:${f}:${l}:${i}:${j}`, size, d: [...D], C: D.map(v => v * r), rad: size * .72 + (l > 2 ? 0 : 500), used: 0 }; }
  load(n, o) {
    if (n.gone || n.mesh) return; const g = new THREE.BufferGeometry(); g.setIndex(tileIndex[0][0]); n.mask = 0; g.setAttribute('position', new THREE.BufferAttribute(o.P, 3)); g.setAttribute('morph', new THREE.BufferAttribute(o.M, 3)); g.setAttribute('face', new THREE.BufferAttribute(o.Q, 4, true)); g.setAttribute('tint', new THREE.BufferAttribute(o.T, 4, true)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), o.rad); const m = n.mesh = new THREE.Mesh(g, this.mat); m.position.set(...o.C); m.visible = false; m.userData.shade = this.shade; n.C = o.C; n.rad = o.rad; this.root.add(m); this.count++;
    if (o.S) { const s = new THREE.BufferGeometry(), P = new Float32Array(N * N * 3), H = new Float32Array(N * N); for (let k = 0; k < N * N; k++) { P[k * 3] = o.S[k * 4]; P[k * 3 + 1] = o.S[k * 4 + 1]; P[k * 3 + 2] = o.S[k * 4 + 2]; H[k] = o.S[k * 4 + 3]; } s.setIndex(tileIndex[1][0]); s.setAttribute('position', new THREE.BufferAttribute(P, 3)); s.setAttribute('deep', new THREE.BufferAttribute(H, 1)); s.boundingSphere = g.boundingSphere; n.sea = new THREE.Mesh(s, this.sea); n.sea.position.copy(m.position); n.sea.visible = false; n.sea.renderOrder = 2; this.root.add(n.sea); }
  }
  drop(n) { n.gone = true; for (const m of [n.mesh, n.sea]) if (m) { this.root.remove(m); m.geometry.setIndex(null); m.geometry.dispose(); } if (n.mesh) this.count--; n.kids?.forEach(k => this.drop(k)); n.mesh = n.sea = n.kids = null; }
  // cam: the camera from the planet's center. detail: whether to grow plants here
  update(cam, frustum, detail) {
    const w = this.w; this.tick++; for (const n of this.drawn) { n.mesh.visible = false; if (n.sea) n.sea.visible = false; } this.drawn = []; this.near = []; const r = Math.hypot(...cam), low = w.R - 80, horizon = r > low ? Math.acos(low / r) : 1.57; this.cam = cam; this.edge = horizon + Math.acos(low / (w.R + 650)); this.dir = cam.map(v => v / r); this.root.updateMatrixWorld(true);
    for (const n of this.tops) this.walk(n, detail); if (detail) this.pack(frustum); else if (this.props) this.clearProps(); if (this.tick % 40 === 0) this.tidy();
  }
  hidden(n) { if (n.l === 0) return false; const c = n.d[0] * this.dir[0] + n.d[1] * this.dir[1] + n.d[2] * this.dir[2]; return Math.acos(Math.min(1, c)) - n.size * .75 / this.w.R > this.edge; }
  far(n) { return Math.max(0, Math.hypot(n.C[0] - this.cam[0], n.C[1] - this.cam[1], n.C[2] - this.cam[2]) - n.rad); }
  ask(n, d) { const s = this.root.position, x = n.C[0] + s.x, y = n.C[1] + s.y, z = n.C[2] + s.z, behind = d > 0 && x * this.fwd.x + y * this.fwd.y + z * this.fwd.z < 0 ? 1.2 : 0; this.pool.ask(n.key, d / n.size + behind + n.l * .01, { w: this.w.i, f: n.f, l: n.l, i: n.i, j: n.j }, o => this.load(n, o)); }
  // Draws the finest ground there is. True when this whole tile is covered; if not, the tile above keeps showing this quarter.
  walk(n, detail) {
    n.used = this.tick; const d = this.far(n), w = this.w; if (detail) for (const t of TIERS) if (n.l === w[t] && d < SEEN[t]) this.near.push([t, n, d]);
    if (!n.mesh) { this.ask(n, d); return false; } let mask = 0;
    if (n.l < w.levels && d < DETAIL.reach * n.size) { n.kids ||= [0, 1, 2, 3].map(k => this.node(n.f, n.l + 1, n.i * 2 + (k & 1), n.j * 2 + (k >> 1))); n.split = this.tick; n.kids.forEach((k, b) => { if (this.hidden(k) || this.walk(k, detail)) mask |= 1 << b; }); if (mask === 15) return true; }
    if (n.mask !== mask) { n.mask = mask; n.mesh.geometry.setIndex(tileIndex[0][mask]); n.sea?.geometry.setIndex(tileIndex[1][mask]); }
    n.mesh.visible = true; if (n.sea) n.sea.visible = true; this.drawn.push(n); return true;
  }
  // how detailed the ground right below the camera is, from 0 to 1
  fine() { if (!this.dir) return 0; const [f, a, b] = toFace(this.dir); let n = this.tops[f]; while (n.kids) { const i = Math.floor((a + 1) / 2 * 2 ** (n.l + 1)), j = Math.floor((b + 1) / 2 * 2 ** (n.l + 1)), k = n.kids.find(k => k.i === i && k.j === j); if (!k?.mesh) break; n = k; } return n.mesh ? n.l / this.w.levels : 0; }
  tidy() { const look = n => { if (!n.kids) return; if (this.tick - (n.split || 0) > 90) { n.kids.forEach(k => this.drop(k)); n.kids = null; } else n.kids.forEach(look); }; this.tops.forEach(look); for (const [k, c] of this.cells) if (this.tick - c.used > 200) this.cells.delete(k); }
  growProps() {
    const mesh = (g, tier, mat, shade) => { const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.userData.shade = shade; m.userData.cap = 0; m.userData.tier = tier; this.root.add(m); return m; };
    this.props = this.w.props.map(([shape, tier], i) => { const seed = this.w.seed + i * 77, far = SEEN[tier], m = mesh(plant(shape, this.w.look, seed).geometry(true), tier, propMaterial(this.u, far), tier === 'near' ? null : propShade(this.u, far)); /* trees far away get by with fewer corners */ if (tier === 'far') m.low = mesh(plant(shape, this.w.look, seed, true).geometry(true), tier, m.material, m.userData.shade); return m; }); this.anchor = null; this.packed = ''; this.life = new Life(this); }
  // draw distances changed
  retune() { if (!this.props) return; for (const m of this.props) for (const k of [m.material, m.userData.shade]) if (k) k.uniforms.uFar.value = SEEN[m.userData.tier]; this.packed = ''; }
  clearProps() { for (const m of this.props) { if (m.low) { this.root.remove(m.low); m.low.geometry.dispose(); } this.root.remove(m); m.geometry.dispose(); m.material.dispose(); m.userData.shade?.dispose(); } this.props = null; this.life.dispose(); this.life = null; this.live = null; this.cells.clear(); }
  // hand the graphics card every plant that could be on screen right now
  pack(frustum) {
    if (!this.props) this.growProps(); const w = this.w, use = [], root = this.root.position, cam = this.cam, A = this.anchor = this.anchor && Math.hypot(this.anchor[0] - cam[0], this.anchor[1] - cam[1], this.anchor[2] - cam[2]) < 1500 ? this.anchor : cam.map(Math.round);
    for (const [t, n, d] of this.near) { const key = t + n.key, c = this.cells.get(key); if (!c) { this.pool.ask(key, d / n.size + .3, { w: w.i, tier: t, f: n.f, l: n.l, i: n.i, j: n.j }, o => { const c = { ...o, used: this.tick, tier: t }; this.trim(c); this.cells.set(key, c); }); continue; } c.used = this.tick; c.dist = d; c.full = t !== 'far' || d < SEEN.full * (c.full ? 1.12 : 1); sphere.center.set(c.C[0] + root.x, c.C[1] + root.y, c.C[2] + root.z); sphere.radius = n.size * .8 + (t === 'huge' ? 400 : t === 'far' ? 140 : 40); if (d < 160 || frustum.intersectsSphere(sphere)) use.push(c); }
    this.live = use; /* nearest first, so a shadow can draw only the first few */ use.sort((a, b) => a.dist - b.dist); { const s = use.map(c => (c.id ||= ++ids) * (c.full ? 1 : -1)).sort((a, b) => a - b).join() + A; if (s === this.packed && this.tick - this.packedAt < 40) return; this.packed = s; this.packedAt = this.tick; } this.props.forEach((m, i) => { this.fill(m, i, use.filter(c => c.full), A); if (m.low) this.fill(m.low, i, use.filter(c => !c.full), A); });
  }
  fill(m, i, use, A) { {
      let n = 0; for (const c of use) if (c.out[i]) n += used(c, c.out[i]) / 8; const g = m.geometry; m.visible = n > 0; g.instanceCount = n; m.userData.some = [0, 0]; if (!n) return;
      if (n > m.userData.cap) { const cap = m.userData.cap = Math.max(64, n * 1.6 | 0); if (m.userData.live) g.dispose(); m.userData.live = true; for (const k of ['at', 'info']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } }
      const P = g.attributes.at.array, Q = g.attributes.info.array; let o = 0; const some = m.userData.some; for (const c of use) { const L = c.out[i]; if (!L) continue; const x = c.C[0] - A[0], y = c.C[1] - A[1], z = c.C[2] - A[2]; for (let k = 0, e = used(c, L); k < e; k += 8) { if (!L[k + 3]) continue; P[o] = L[k] + x; P[o + 1] = L[k + 1] + y; P[o + 2] = L[k + 2] + z; P[o + 3] = L[k + 3]; Q[o] = L[k + 4]; Q[o + 1] = L[k + 5]; Q[o + 2] = L[k + 6]; Q[o + 3] = L[k + 7]; o += 4; } if (c.dist < 110) some[0] = o / 4; if (c.dist < 900) some[1] = o / 4; } g.instanceCount = o / 4; m.visible = o > 0;
      for (const k of ['at', 'info']) { const a = g.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, o); a.needsUpdate = true; } m.position.set(...A); m.updateMatrixWorld();
    } }
  // taken: the places of things already gathered. A size of nothing hides a plant
  trim(c) {
    const span = this.w.size0 / 2 ** this.w[c.tier] * .75 + 2, near = (x, y, z, r) => Math.hypot(x - c.C[0], y - c.C[1], z - c.C[2]) < span + r, cut = (this.taken || []).filter(q => near(q[0], q[1], q[2], 0)), homes = (this.w.bases || []).filter(b => near(...b.at, b.reach + 8)).concat((this.w.clears || []).filter(q => near(...q.at, q.r + 30))); if (!cut.length && !homes.length) return;
    for (const i in c.out) { if (this.w.props[i][0] === 'island') continue; const L = c.out[i]; for (let k = 0; k < L.length; k += 8) { if (!L[k + 3]) continue; const x = c.C[0] + L[k], y = c.C[1] + L[k + 1], z = c.C[2] + L[k + 2]; if (cut.some(q => Math.abs(q[0] - x) < .15 && Math.abs(q[1] - y) < .15 && Math.abs(q[2] - z) < .15) || homes.some(b => b.covers(x, y, z, L[k + 3], L[k + 3] * (SOLID[this.w.props[i][0]] || 0)))) L[k + 3] = 0; } }
  }
  retrim() { for (const c of this.cells.values()) this.trim(c); this.packed = ''; }
  take(t) { t.c.out[t.i][t.k + 3] = 0; this.packed = ''; }
  // the nearest thing worth gathering along a direction from an eye, close enough to me
  target(e, d, me, reach) {
    let best = null; for (const c of this.live || []) { if (c.tier === 'huge' || Math.hypot(c.C[0] - me[0], c.C[1] - me[1], c.C[2] - me[2]) > reach + this.w.size0 / 2 ** this.w[c.tier] + 60) continue; for (const i in c.out) { const shape = this.w.props[i][0]; if (!gives(shape, 1, c.tier)) continue; const L = c.out[i]; for (let k = 0, end = used(c, L); k < end; k += 8) {
      const s = L[k + 3]; if (!s) continue; const x = c.C[0] + L[k], y = c.C[1] + L[k + 1], z = c.C[2] + L[k + 2], wide = s * (SOLID[shape] || .3), far = Math.hypot(x - me[0], y - me[1], z - me[2]) - wide; if (far > reach) continue; const l = Math.hypot(x, y, z), n = c.tier === 'near' ? 2 : 5, tall = Math.min(s * .8, 7);
      for (let q = 0; q < n; q++) { const h = tall * (q + .5) / n / l, p = [x * (1 + h) - e[0], y * (1 + h) - e[1], z * (1 + h) - e[2]], m = Math.hypot(...p), a = Math.acos(Math.min(1, (p[0] * d[0] + p[1] * d[1] + p[2] * d[2]) / m)) - Math.min(.5, wide / m), cost = Math.max(0, a) + far * .02; if (a < .16 && (!best || cost < best.cost)) best = { cost, c, i: +i, k, shape, tier: c.tier, size: s, at: [x, y, z], p: [e[0] + p[0], e[1] + p[1], e[2] + p[2]] }; } } } } return best;
  }
  // tall things within reach of a point, so the ship can park clear of them and nobody walks through a tree: [x, y, z, size, shape]
  tall(p, r) { const out = []; for (const c of this.live || []) { if (c.tier === 'near' || Math.hypot(c.C[0] - p[0], c.C[1] - p[1], c.C[2] - p[2]) > r + this.w.size0 / 2 ** this.w[c.tier] + 400) continue; for (const i in c.out) { const L = c.out[i], shape = this.w.props[i][0]; if (shape === 'island') continue; for (let k = 0; k < L.length; k += 8) { if (!L[k + 3]) continue; const x = c.C[0] + L[k], y = c.C[1] + L[k + 1], z = c.C[2] + L[k + 2]; if (Math.hypot(x - p[0], y - p[1], z - p[2]) < r + L[k + 3]) out.push([x, y, z, L[k + 3], shape, +i]); } } } return out; }
  // the thing you are looking at: from an eye, along a direction, no farther than a reach. skip: shapes nobody writes home about
  seek(e, d, reach, skip) {
    let best = null; const look = (x, y, z, s, key, mid) => { const u = [x, y, z].map(v => v / this.w.R), p = [x + u[0] * s * mid - e[0], y + u[1] * s * mid - e[1], z + u[2] * s * mid - e[2]], l = Math.hypot(...p), t = l - s * .4; if (t > reach || l < .5) return; const c = (p[0] * d[0] + p[1] * d[1] + p[2] * d[2]) / l, a = Math.acos(Math.min(1, c)) - Math.min(.5, s * .25 / l), cost = a + l * .004; if (a < .20 && (!best || cost < best.cost)) best = { cost, key, p: [e[0] + p[0], e[1] + p[1], e[2] + p[2]], l }; };
    for (const c of this.live || []) { if (Math.hypot(c.C[0] - e[0], c.C[1] - e[1], c.C[2] - e[2]) > reach + this.w.size0 / 2 ** this.w[c.tier] + 300) continue; for (const i in c.out) { const shape = this.w.props[i][0]; if (skip.has(shape)) continue; const L = c.out[i], mid = shape === 'island' ? 0 : .45; for (let k = 0; k < L.length; k += 8) { if (!L[k + 3]) continue; const x = c.C[0] + L[k], y = c.C[1] + L[k + 1], z = c.C[2] + L[k + 2]; if (Math.abs(x - e[0]) + Math.abs(y - e[1]) + Math.abs(z - e[2]) < (reach + L[k + 3]) * 1.8) look(x, y, z, L[k + 3], shape, mid); } } }
    for (const [x, y, z, s, k] of this.life?.all || []) look(x, y, z, s, k.key, k.body === 'flyer' || k.sea ? 0 : .6); return best;
  }
  // floating islands are the only props the ship can bump into: gives [center, radius] near a point
  *solid(p) { if (!this.live) return; for (const c of this.live) if (c.tier === 'huge') for (const [i, L] of Object.entries(c.out)) if (this.w.props[i][0] === 'island') for (let k = 0; k < L.length; k += 8) { const q = [c.C[0] + L[k], c.C[1] + L[k + 1], c.C[2] + L[k + 2]], s = L[k + 3]; if (Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < s * 2) yield [q, s]; } }
  dispose() { this.tops.forEach(n => this.drop(n)); if (this.props) this.clearProps(); this.root.removeFromParent(); this.mat.dispose(); this.sea?.dispose(); this.shade.dispose(); }
}
