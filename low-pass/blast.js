// Fire, smoke, sparks and flying pieces: everything that burns or blows up.
import * as THREE from 'three';
import { U, overlay, ringWave, trailMat } from './shaders.js';
import { Builder } from './models.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), R = Math.random, any = (s = 1) => V(R() - .5, R() - .5, R() - .5).normalize().multiplyScalar(s);
const SOOT = [.045, .042, .040], SMOKE = [.13, .12, .115], DUST = [.40, .34, .26], SPRAY = [.86, .92, .96];

// Hot sparks: short bright lines that fly, fall and go dark.
export class Sparks {
  constructor(scene, n) { this.n = n; this.k = 0; this.on = 0; const g = this.g = new THREE.BufferGeometry(); for (const a of ['position', 'color']) g.setAttribute(a, new THREE.BufferAttribute(new Float32Array(n * 6), 3)); this.list = Array.from({ length: n }, () => ({ t: 9, life: 1, p: V(0, 0, 0), v: V(0, 0, 0), c: [1, 1, 1], g: 1 })); this.m = new THREE.LineSegments(g, overlay(new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }))); this.m.frustumCulled = false; this.m.renderOrder = 7; this.m.visible = false; scene.add(this.m); }
  add(p, v, life, c = [9, 4, 1.1], g = 1, len = 9) { const o = this.list[this.k = (this.k + 1) % this.n]; o.t = 0; o.life = life; o.p.copy(p); o.v.copy(v); o.c = c; o.g = g; o.L = Math.min(.035, len / Math.max(1, v.length())); this.on = Math.max(this.on, life); }
  step(dt) { this.m.visible = this.on > 0; if (!this.m.visible) return; this.on -= dt; const P = this.g.attributes.position.array, C = this.g.attributes.color.array; let j = 0; for (const o of this.list) { if (o.t >= o.life) continue; o.t += dt; o.v.y -= 20 * o.g * dt; o.v.multiplyScalar(1 - .7 * o.g * dt); o.p.addScaledVector(o.v, dt); const k = Math.max(0, 1 - o.t / o.life), L = o.L; P.set([o.p.x, o.p.y, o.p.z, o.p.x - o.v.x * L, o.p.y - o.v.y * L, o.p.z - o.v.z * L], j); C.set([o.c[0] * k, o.c[1] * k * k, o.c[2] * k * k, 0, 0, 0], j); j += 6; } this.g.setDrawRange(0, j / 3); this.g.attributes.position.needsUpdate = this.g.attributes.color.needsUpdate = true; }
}

// A band of smoke behind something fast. It turns to face you, widens and thins out.
export class Wake {
  constructor(scene, n = 44) { this.n = n; this.pts = []; const g = this.g = new THREE.BufferGeometry(), i = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); g.setAttribute('a', new THREE.BufferAttribute(new Float32Array(n * 2), 1)); for (let k = 0; k < n - 1; k++) i.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2); g.setIndex(i); this.m = new THREE.Mesh(g, trailMat()); this.m.frustumCulled = false; this.m.renderOrder = 5; this.m.visible = false; scene.add(this.m); }
  clear() { this.pts = []; }
  step(dt, cam, head) { const Q = this.pts; for (const o of Q) o.t += dt; while (Q.length && Q[Q.length - 1].t > 2.6) Q.pop(); if (head && (!Q.length || Q[0].p.distanceTo(head) > 16)) { Q.unshift({ p: head.clone(), t: 0, r: R() }); if (Q.length > this.n) Q.pop(); } this.m.visible = Q.length > 1; if (!this.m.visible) return; const P = this.g.attributes.position, A = this.g.attributes.a, d = V(0, 0, 0), s = V(0, 0, 0); for (let i = 0; i < this.n; i++) { const k = Math.min(i, Q.length - 1), o = Q[k], b = Q[Math.min(Q.length - 1, k + 1)], a = Q[Math.max(0, k - 1)], p = k || !head ? o.p : head; d.copy(a.p).sub(b.p); s.copy(cam.position).sub(p).cross(d).normalize().multiplyScalar(.22 + o.t * .55 + o.r * o.t * .4); P.setXYZ(i * 2, p.x - s.x, p.y - s.y, p.z - s.z); P.setXYZ(i * 2 + 1, p.x + s.x, p.y + s.y, p.z + s.z); const v = k < i ? 0 : 1.1 * (1 - o.t / 2.6) ** 1.5 * (.7 + .3 * o.r) * Math.min(1, Math.max(0, (p.distanceTo(cam.position) - 18) / 70)); A.setX(i * 2, v); A.setX(i * 2 + 1, v); } P.needsUpdate = A.needsUpdate = true; }
}

export class Blasts {
  constructor(scene, world, puffs, touch) {
    Object.assign(this, { w: world, puffs, late: [], fires: [], flash: 0, few: touch ? .7 : 1 }); this.sparks = new Sparks(scene, touch ? 200 : 380);
    const shard = i => { const m = new Builder(), a = [150, 20, 14], d = [26, 26, 28], s = .5 + i % 4 * .28, P = [V(-s, .1, -s * 1.5), V(s * .7, 0, -s), V(s, -.12, s * .8), V(-s * .3, .08, s * 1.4)]; m.quad(...P, 6, i % 3 ? a : d); m.beam(P[0], P[2], .09, 6, d); if (i % 2) m.beam(P[1], P[3], .12, 6, d); return m.geometry(); };
    this.bits = Array.from({ length: touch ? 9 : 14 }, (_, i) => { const m = new THREE.Mesh(shard(i), world.solid); m.visible = false; m.frustumCulled = false; scene.add(m); return { m, t: 9, v: V(0, 0, 0), a: V(1, 0, 0), s: 0, e: 0 }; });
    this.waves = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(.55, 1, 48, 1), ringWave()); m.rotation.x = -Math.PI / 2; m.visible = false; m.renderOrder = 4; m.frustumCulled = false; scene.add(m); return { m, t: 9 }; }); this.wn = 0;
  }
  light(p, k) { if (k < this.flash) return; this.flash = k; U.boom.value.set(p.x, p.y + 4, p.z, k); }
  wave(p, r, life = .7) { const g = this.w.ground(p.x, p.z), o = this.waves[this.wn = (this.wn + 1) % 3]; if (p.y - g > r * .8) return; o.m.position.set(p.x, g + 1.2, p.z); o.t = 0; o.r = r; o.life = life; o.m.visible = true; }
  ball(p, s, n, drift, lift = 7) { for (let i = 0; i < n; i++) { const d = any(1), k = R(); this.puffs.add(p.clone().addScaledVector(d, s * .22 * k), d.multiplyScalar(s * (.7 + 1.5 * k)).add(V(0, s * .35, 0)).add(drift), s * (.30 + .25 * R()), s * (.55 + .6 * R()), .75 + 1.1 * R(), R() < .6 ? SOOT : SMOKE, .95, 1.0 + 1.5 * R(), lift); } }
  // kind: what was hit. s: size in metres
  go(p, kind, s = 14, drift = V(0, 0, 0)) {
    const P = this.puffs, n = v => Math.max(1, Math.round(v * this.few * Math.min(1, .4 + s / 22)));
    if (kind === 'water') { for (let i = 0; i < n(26); i++) { const a = R() * 6.283, k = R(); P.add(p.clone().add(V(Math.cos(a) * s * .2, 0, Math.sin(a) * s * .2)), V(Math.cos(a) * s * k * .8, s * (1.4 + 2.6 * (1 - k)), Math.sin(a) * s * k * .8).addScaledVector(drift, .3), s * .22, s * (.45 + .4 * R()), 1.3 + R(), SPRAY, .75, 0, -22); } for (let i = 0; i < n(70); i++) this.sparks.add(p, V((R() - .5) * s * 2.6, s * (1 + 2.4 * R()), (R() - .5) * s * 2.6), 1.2 + R() * .6, [1.1, 1.3, 1.5]); this.wave(p, s * 2.6, 1.4); this.ball(p, s * .5, n(8), drift.clone().multiplyScalar(.2)); this.light(p, 1.5); return; }
    this.light(p, 3 + s * .35); P.add(p, drift, s * .9, s * .9, .16, SOOT, 1, 7, 0); this.ball(p, s, n(24), drift.clone().multiplyScalar(.35));
    for (const [t, k] of [[.13, .62], [.30, .5], [.52, .38]]) if (s > 9) this.late.push({ t, f: () => { const q = p.clone().add(any(s * .5)).addScaledVector(drift, t * .3); q.y = Math.max(q.y, this.w.ground(q.x, q.z) + 1); this.light(q, 2 + s * .2); this.ball(q, s * k, n(8), V(0, 0, 0), 9); } });
    if (s > 12) for (let i = 0; i < n(12); i++) this.late.push({ t: .25 + i * .09, f: () => P.add(p.clone().add(V((R() - .5) * s * .6, s * (.2 + .5 * R()), (R() - .5) * s * .6)), V((R() - .3) * 5, s * (.5 + .5 * R()), (R() - .5) * 5), s * .55, s * (.7 + .6 * R()), 3.4 + 2.4 * R(), R() < .7 ? SOOT : SMOKE, .85, .35, 3) });
    const low = p.y - this.w.ground(p.x, p.z) < s; if (low) { for (let i = 0; i < n(14); i++) { const a = i / n(14) * 6.283 + R() * .3; P.add(V(p.x + Math.cos(a) * s * .3, this.w.ground(p.x, p.z) + 1.5, p.z + Math.sin(a) * s * .3), V(Math.cos(a) * s * 2.6, s * .12 + 2, Math.sin(a) * s * 2.6), s * .22, s * .6, 1.6 + R(), DUST, .55, 0, 1); } this.wave(p, s * 3.2, .6); }
    for (let i = 0; i < n(110); i++) { const d = any(1); if (low) d.y = Math.abs(d.y); this.sparks.add(p, d.multiplyScalar(s * (1.2 + 3.6 * R() * R())).addScaledVector(drift, .5), .5 + R() * 1.1); }
    if (s > 9) { for (const b of this.bits.slice(0, s > 16 ? 99 : 5)) { b.t = 0; b.e = 0; b.m.visible = true; b.m.position.copy(p); b.v.copy(any(s * (1.1 + 1.4 * R()))).addScaledVector(drift, .6); b.v.y = Math.abs(b.v.y) + s * .6; b.a.copy(any(1)); b.s = 5 + R() * 12; } if (low || kind === 'building' || kind === 'bridge') this.fires.push({ p: p.clone(), t: 0, e: 0, s }); if (this.fires.length > 3) this.fires.shift(); }
  }
  hit(p, kind) { // one bullet
    if (kind === 'water') { this.puffs.add(p, V(0, 13, 0), .8, 2.6, .7, SPRAY, .7, 0, -20); return; } for (let i = 0; i < 4; i++) this.sparks.add(p, any(12).add(V(0, 7, 0)), .18 + R() * .25); this.puffs.add(p, V((R() - .5) * 3, 3 + R() * 3, (R() - .5) * 3), .8, 3.2, .7, kind === 'ground' ? DUST : SMOKE, .5, .5, 1); }
  step(dt) {
    this.sparks.step(dt); this.flash *= Math.exp(-dt * 7); if (this.flash < .02) this.flash = 0; U.boom.value.w = this.flash;
    for (const o of this.late) if ((o.t -= dt) <= 0) o.f(); this.late = this.late.filter(o => o.t > 0);
    for (const o of this.waves) if (o.m.visible) { o.t += dt; const k = Math.min(1, o.t / o.life); o.m.scale.setScalar(Math.max(.1, o.r * (1 - (1 - k) ** 2.4))); o.m.material.uniforms.power.value = (1 - k) ** 1.6; o.m.visible = k < 1; }
    for (const b of this.bits) if (b.t < 3.2) { b.t += dt; b.v.y -= 20 * dt; b.v.multiplyScalar(1 - .35 * dt); const p = b.m.position.addScaledVector(b.v, dt), g = this.w.ground(p.x, p.z) + .4; b.m.rotateOnAxis(b.a, b.s * dt); if (p.y < g) { p.y = g; b.v.y = Math.abs(b.v.y) * .3; b.v.x *= .5; b.v.z *= .5; b.s *= .4; } if (b.t < 1.5 && (b.e += dt) > .05) { b.e = 0; this.puffs.add(p, V(0, 1, 0), .9, 2.6, .7 + R() * .5, SOOT, .7, 1.1 - b.t * .6, 4); } if (b.t >= 3.2) b.m.visible = false; }
    for (const f of this.fires) { f.t += dt; if ((f.e += dt) > .11) { f.e = 0; const k = 1 - f.t / 7, q = f.p.clone().add(V((R() - .5) * f.s * .5, R() * 2, (R() - .5) * f.s * .5)); this.puffs.add(q, V(2 + R() * 2, f.s * .45, R() * 2), f.s * .2, f.s * (.5 + .4 * R()), 2.0 + R() * 1.6, SOOT, .8 * Math.min(1, k * 2), 1.4 * k, 5); } } this.fires = this.fires.filter(f => f.t < 7);
  }
}
