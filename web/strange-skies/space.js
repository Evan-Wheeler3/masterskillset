// Everything that is not a planet you can land on: deep sky, stars, the ringed giant, asteroids, meteors, comets and dust.
import * as THREE from 'three';
import { Rng, hash, clamp, mix } from './rng.js';
import { hsl, unit } from './planets.js';
import { nebulaMaterial, skyMaterial, starMaterial, giantMaterial, ringMaterial, streakMaterial, puffMaterial, propMaterial, propShade, worldUniforms } from './shaders.js';
import { asteroid } from './shapes.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export class Sky {
  constructor(renderer, scene, sys) {
    const r = new Rng(sys.seed ^ 77), s = sys.sky, dir = () => { const y = r.range(-.8, .8), a = r.range(0, 6.28), q = Math.sqrt(1 - y * y); return V(Math.cos(a) * q, y, Math.sin(a) * q); };
    this.quasar = sys.quasar = V(...unit(sys.quasarDir || dir().toArray())); const look = { a: hsl(s.hue, .72, .60), b: hsl(s.hue + s.hue2, .78, .62), seed: s.seed, tilt: s.tilt, quasar: this.quasar, big: sys.big, galaxies: Array.from({ length: 5 }, () => { const d = dir(); return new THREE.Vector4(d.x, d.y, d.z, r.range(.018, .055)); }) };
    const rt = this.rt = new THREE.WebGLCubeRenderTarget(1024, { type: THREE.HalfFloatType, depthBuffer: false }), cube = new THREE.CubeCamera(.1, 100, rt), box = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), nebulaMaterial(look)), tmp = new THREE.Scene(); tmp.add(box); cube.update(renderer, tmp); box.geometry.dispose(); box.material.dispose();
    this.box = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), skyMaterial(rt.texture)); this.box.frustumCulled = false; this.box.renderOrder = -10; scene.add(this.box);
    const n = 6500, P = new Float32Array(n * 3), T = new Float32Array(n * 4), ax = V(Math.sin(s.tilt) * .7, 1, Math.cos(s.tilt) * .7).normalize(), tones = [[.65, .78, 1], [1, 1, 1], [1, .92, .78], [1, .74, .52], [.8, .9, 1]]; for (let i = 0; i < n; i++) { const d = V(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).normalize(); if (r.next() < .55) d.addScaledVector(ax, -d.dot(ax) * r.range(.7, 1)).normalize(); P.set(d.toArray(), i * 3); T.set([...r.pick(tones), r.next() ** 7], i * 4); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('tone', new THREE.BufferAttribute(T, 4)); this.px = { value: 1 }; this.stars = new THREE.Points(g, starMaterial(this.px)); this.stars.frustumCulled = false; this.stars.renderOrder = -9; scene.add(this.stars);
  }
  dispose() { this.rt.dispose(); for (const m of [this.box, this.stars]) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } }
}

export class Giant {
  constructor(scene, w) { this.w = w; const u = this.u = worldUniforms(w); this.root = new THREE.Group(); scene.add(this.root); const ball = new THREE.Mesh(new THREE.SphereGeometry(w.R, 160, 96), giantMaterial(u, w)); const ring = new THREE.Mesh(new THREE.RingGeometry(w.R * w.ring[0], w.R * w.ring[1], 220, 1), ringMaterial(u, w)); ring.quaternion.setFromUnitVectors(V(0, 0, 1), V(...w.tilt)); ring.renderOrder = 3; this.root.add(ball, ring); this.parts = [ball, ring]; this.count = 2; }
  update() {} dispose() { this.root.removeFromParent(); for (const m of this.parts) { m.geometry.dispose(); m.material.dispose(); } }
}

// Asteroids: a grid in space decides what is where, so the same rock is always in the same place. Used for the belt and for the giant's ring.
const CELL = 1900, REACH = 4;
export class Rocks {
  constructor(scene, sys, u) { this.sys = sys; this.root = new THREE.Group(); scene.add(this.root); const far = this.far = CELL * REACH; this.kinds = [[1, [.30, .26, .23]], [2, [.36, .33, .31]], [3, [.22, .20, .22]]].map(([s, c]) => { const m = new THREE.Mesh(asteroid(sys.seed + s, c).geometry(true), propMaterial(u, far, true)); m.frustumCulled = false; for (const k of ['at', 'info']) m.geometry.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(900 * 4), 4)); this.root.add(m); return m; }); this.key = ''; this.list = []; const g = sys.worlds.find(w => w.giant); this.fields = [{ x: 0, y: 0, z: 0, n: V(0, 1, 0), a: sys.belt.r - sys.belt.wide, b: sys.belt.r + sys.belt.wide, t: sys.belt.thick, many: 1.6, big: 210 }, { x: g.x, y: g.y, z: g.z, n: V(...g.tilt), a: g.R * g.ring[0], b: g.R * g.ring[1], t: 420, many: 8, big: 70 }]; this.d = V(0, 0, 0); }
  inside(f, x, y, z) { const d = this.d.set(x - f.x, y - f.y, z - f.z), h = d.dot(f.n), r = Math.sqrt(Math.max(0, d.lengthSq() - h * h)); return Math.abs(h) < f.t && r > f.a && r < f.b; }
  update(cam) {
    const c = [cam.x, cam.y, cam.z].map(v => Math.floor(v / CELL)), key = c.join(); if (key !== this.key) { this.key = key; this.list = []; this.home = c.map(v => (v + .5) * CELL); const n = [0, 0, 0];
      for (const [q, f] of this.fields.entries()) { const d = this.d.set(cam.x - f.x, cam.y - f.y, cam.z - f.z), h = d.dot(f.n), r = Math.sqrt(Math.max(0, d.lengthSq() - h * h)); if (Math.abs(h) > f.t + this.far || r < f.a - this.far || r > f.b + this.far) continue;
        for (let i = -REACH; i <= REACH; i++) for (let j = -REACH; j <= REACH; j++) for (let k = -REACH; k <= REACH; k++) { const R = new Rng(hash(this.sys.seed + q, c[0] + i, c[1] + j, c[2] + k)), many = Math.floor(f.many * 2 * R.next() + R.next()); for (let m = 0; m < many; m++) { const x = (c[0] + i + R.next()) * CELL, z = (c[2] + k + R.next()) * CELL; let y = (c[1] + j + R.next()) * CELL; const s = 9 + f.big * R.next() ** 3, a = R.range(1, 90); if (!this.inside(f, x, y, z)) continue; const t = R.int(0, 2); if (n[t] >= 900) continue; const M = this.kinds[t].geometry.attributes; M.at.array.set([x - this.home[0], y - this.home[1], z - this.home[2], s], n[t] * 4); M.info.array.set([a, 1, 1, 1], n[t] * 4); n[t]++; this.list.push([x, y, z, s]); } } }
      this.kinds.forEach((m, i) => { m.geometry.instanceCount = n[i]; m.visible = n[i] > 0; m.geometry.attributes.at.needsUpdate = m.geometry.attributes.info.needsUpdate = true; }); }
    this.root.position.set(this.home[0] - cam.x, this.home[1] - cam.y, this.home[2] - cam.z);
  }
  hit(p, r) { for (const q of this.list) { const d = Math.hypot(q[0] - p.x, q[1] - p.y, q[2] - p.z); if (d < q[3] * .92 + r) return q; } }
  dispose() { this.root.removeFromParent(); for (const m of this.kinds) { m.geometry.dispose(); m.material.dispose(); } }
}

export class Streaks {
  constructor(scene, n = 760) { this.n = n; const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (const [k, s] of [['head', 3], ['tail', 3], ['glow', 4], ['wide', 2]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(n * s), s)); this.m = new THREE.Mesh(g, streakMaterial()); this.m.frustumCulled = false; this.m.renderOrder = 6; scene.add(this.m); this.k = 0; }
  begin() { this.k = 0; }
  add(h, t, c, bright, w0, w1 = 0) { if (this.k >= this.n) return; const a = this.g.attributes, i = this.k++; h.toArray(a.head.array, i * 3); t.toArray(a.tail.array, i * 3); a.glow.array.set([c[0], c[1], c[2], bright], i * 4); a.wide.array[i * 2] = w0; a.wide.array[i * 2 + 1] = w1; }
  end() { this.g.instanceCount = this.k; this.m.visible = this.k > 0; for (const k of ['head', 'tail', 'glow', 'wide']) this.g.attributes[k].needsUpdate = true; }
}
export class Puffs {
  constructor(scene, n = 160) { this.list = []; this.n = n; const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (const k of ['at', 'tone']) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); this.m = new THREE.Mesh(g, puffMaterial()); this.m.frustumCulled = false; this.m.renderOrder = 5; scene.add(this.m); }
  add(p, v, s0, s1, life, c, a) { if (this.list.length < this.n) this.list.push({ p: p.clone(), v: v.clone(), s0, s1, life, c, a, t: 0 }); }
  step(dt, cam) { const A = this.g.attributes.at.array, T = this.g.attributes.tone.array; this.list = this.list.filter(o => (o.t += dt) < o.life); this.list.forEach((o, i) => { const k = o.t / o.life; o.v.multiplyScalar(Math.exp(-dt * 1.5)); o.p.addScaledVector(o.v, dt); A.set([o.p.x - cam.x, o.p.y - cam.y, o.p.z - cam.z, mix(o.s0, o.s1, Math.sqrt(k))], i * 4); T.set([...o.c, o.a * (1 - k) * Math.min(1, k * 8)], i * 4); }); this.g.instanceCount = this.list.length; this.m.visible = this.list.length > 0; this.g.attributes.at.needsUpdate = this.g.attributes.tone.needsUpdate = true; }
}

// Shooting stars now and then, and every few minutes a shower that comes from one point in the sky
export class Meteors {
  constructor() { this.list = []; this.wait = 2; this.next = 35; this.left = 0; this.from = V(0, 1, 0); }
  begin(up) { this.left = 40; this.from.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).cross(up).normalize().addScaledVector(up, .75).normalize(); }
  step(dt, w, rel, alt, say) { // rel: the camera from the planet's center
    if (!w || w.giant || !w.air || alt > 9000) { this.list.length = 0; return; } const up = rel.clone().normalize(); this.next -= dt; if (this.next < 0 && this.left <= 0) { this.next = 110 + Math.random() * 120; this.begin(up); say(); } this.left -= dt; this.wait -= dt;
    if (this.wait < 0) { const on = this.left > 0; this.wait = on ? .06 + Math.random() * .30 : 2 + Math.random() * 6; const side = V(Math.random() - .5, Math.random() - .5, Math.random() - .5).cross(up).normalize(), big = Math.random() ** 5, v = on ? this.from.clone().multiplyScalar(-1) : side.clone().addScaledVector(up, -.5).normalize(), h = 1500 + Math.random() * 900, at = up.clone().multiplyScalar(w.R + h).addScaledVector(side, (.15 + Math.random()) * 5200).addScaledVector(v, -900); this.list.push({ p: at, v: v.multiplyScalar(1500 + Math.random() * 900), t: 0, life: .8 + Math.random() * .8 + big, big, c: Math.random() < .3 ? [.5, 1, .8] : Math.random() < .5 ? [1, .75, .45] : [.75, .88, 1] }); }
    this.list = this.list.filter(m => (m.t += dt) < m.life); for (const m of this.list) m.p.addScaledVector(m.v, dt);
  }
  draw(s, off) { for (const m of this.list) { const k = m.t / m.life, h = m.p.clone().add(off), l = Math.min(1, m.t * 3) * (.34 + m.big * .5); s.add(h, h.clone().addScaledVector(m.v, -l), m.c, Math.sin(k * Math.PI) * (3.5 + m.big * 22), 10 + m.big * 26, 0); } }
}
// A comet drifts past the home world. Its tails point away from the star, as real ones do.
export class Comet {
  constructor(sys) { const h = sys.worlds[sys.home], r = new Rng(sys.seed ^ 5), a = r.range(0, 6.28); this.p = V(h.x + Math.cos(a) * 52e3, h.y + 26e3, h.z + Math.sin(a) * 52e3); }
  draw(s, cam) { const h = this.p.clone().sub(cam), out = this.p.clone().normalize(), side = V(0, 1, 0).cross(out).normalize(), t = (l, k) => h.clone().addScaledVector(out, l).addScaledVector(side, k); s.add(h, t(30e3, 0), [.45, .70, 1], .55, 200, 1900); s.add(h, t(21e3, 5200), [1, .86, .66], .42, 200, 3200); s.add(h, t(100, 0), [.75, .92, 1], 3.5, -1500); }
}
// Specks that rush past, so that you can feel speed where there is nothing to see
export class Dust {
  constructor(n = 70) { this.p = Array.from({ length: n }, () => V(1e9, 0, 0)); }
  draw(s, dt, vel, fwd, amount) { const v = vel.length(), len = clamp(v * .016, .25, 900), R = 45 + v * .22, w = .018 + Math.min(v, 9000) * .00004; if (amount < .02) return; for (const p of this.p) { p.addScaledVector(vel, -dt); if (p.lengthSq() > R * R * 5 || p.dot(fwd) < -R * .4) p.set((Math.random() - .5) * 2, (Math.random() - .5) * 2, (Math.random() - .5) * 2).multiplyScalar(R).addScaledVector(fwd, R * (.5 + Math.random() * .8)); if (p.lengthSq() < 90) continue; s.add(p.clone().addScaledVector(fwd, len), p, [.75, .88, 1], amount * .5, w, w); } }
}
