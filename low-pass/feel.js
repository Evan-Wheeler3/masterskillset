// Style points, ranks, first-flight lessons, and the loose stuff in the air: spray, dust, smoke and speed streaks.
import * as THREE from 'three';
import { overlay, puffMat } from './shaders.js';
export const RANKS = [[0, 'Student pilot'], [4000, 'Wingman'], [15000, 'Barnstormer'], [40000, 'Ace'], [100000, 'Legend']];
export const rank = n => { let i = 0; while (i < RANKS.length - 1 && n >= RANKS[i + 1][0]) i++; return i; };
export const num = n => Math.round(n).toLocaleString('en-US');

// A chain grows while you keep doing things worth watching. Fly calmly for three seconds and it is yours; crash and it is gone.
export class Style {
  constructor(done) { this.done = done; this.clear(); this.near = 0; this.low = 0; }
  clear() { this.pts = 0; this.kinds = {}; this.what = ''; this.idle = 0; this.low = 0; }
  get times() { return Math.min(8, 1 + Object.values(this.kinds).reduce((a, n) => a + Math.min(n, 3), 0) * .5 | 0) || 1; }
  add(kind, n) { const k = this.kinds[kind] = (this.kinds[kind] || 0) + 1; this.pts += n / (1 + (k - 1) * .35); this.what = kind; this.idle = 0; }
  lose() { const n = this.pts * this.times; this.clear(); return n; }
  step(dt, o) { // o: height, speed, whether a wall is close
    if (o.h < 32 && o.speed > 95) { if (!this.low) this.kinds['Low flying'] = (this.kinds['Low flying'] || 0) + 1; this.low += dt; if (this.low > .7) { this.pts += dt * (o.h < 16 ? 160 : 80) * o.speed / 200 / (1 + this.low / 6); this.what = o.h < 16 ? 'Very low flying' : 'Low flying'; this.idle = 0; } } else this.low = 0;
    if (o.wall && this.near <= 0) { this.near = 1.1; this.add('Close call', 180); o.pass(o.wall); } this.near -= dt;
    if (this.pts && (this.idle += dt) > 3) { const n = this.lose(); if (n > 60) this.done(n); }
  }
}

// One thing at a time, and the next only after you have done it.
export class Lessons {
  constructor(el, steps, end) { Object.assign(this, { el, steps, end, i: -1, got: 0, t: 0 }); this.next(); }
  next() { this.i++; this.got = this.t = 0; const s = this.steps[this.i]; if (!s) { this.el.classList.remove('on'); this.over = true; this.end(); return; } this.el.textContent = s.text; }
  step(dt) { if (this.over) return; this.el.classList.add('on'); const s = this.steps[this.i]; this.t += dt; if (s.did()) this.got += dt; if ((this.got >= s.hold && this.t > 1.2) || this.t > 24) this.next(); }
}

export class Puffs {
  constructor(scene, n) { const g = this.g = new THREE.InstancedBufferGeometry(); this.n = n; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (const [k, s] of [['at', 4], ['tone', 4], ['heat', 2]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(n * s), s)); g.instanceCount = 0; this.list = Array.from({ length: n }, () => ({ t: 1, life: 1, p: new THREE.Vector3(0, -999, 0), v: new THREE.Vector3(), s: 0, grow: 0, c: [1, 1, 1], a: 0, hot: 0, lift: 0, seed: Math.random() })); this.k = 0; this.m = new THREE.Mesh(g, puffMat()); this.m.frustumCulled = false; this.m.renderOrder = 5; scene.add(this.m); }
  // s: width at birth, grow: how much it widens, hot: how brightly it burns, lift: pull upwards (or down, for water)
  add(p, v, s, grow, life, c, a, hot = 0, lift = 0) { let o; for (let i = 0; i < 6; i++) { o = this.list[this.k = (this.k + 1) % this.n]; if (o.t >= o.life) break; } o.t = 0; o.life = life; o.p.copy(p); o.v.copy(v); o.s = s; o.grow = grow; o.c = c; o.a = a; o.hot = hot; o.lift = lift; }
  step(dt) { const A = this.g.attributes.at.array, T = this.g.attributes.tone.array, H = this.g.attributes.heat.array; let n = 0; for (const o of this.list) { if (o.t >= o.life) continue; o.t += dt; o.v.y += o.lift * dt; o.v.multiplyScalar(Math.exp(-dt * 1.6)); o.p.addScaledVector(o.v, dt); const k = Math.min(1, o.t / o.life), j = n * 4; A[j] = o.p.x; A[j + 1] = o.p.y; A[j + 2] = o.p.z; A[j + 3] = o.s + o.grow * Math.sqrt(k); T[j] = o.c[0]; T[j + 1] = o.c[1]; T[j + 2] = o.c[2]; T[j + 3] = o.a * (1 - k * k) * Math.min(1, k * 14 + .25); H[n * 2] = o.hot * Math.max(0, 1 - k * 1.25) ** 1.5; H[n * 2 + 1] = o.seed; n++; } this.g.instanceCount = n; this.m.visible = n > 0; if (n) for (const k of ['at', 'tone', 'heat']) this.g.attributes[k].needsUpdate = true; }
}

export class Streaks {
  constructor(scene, n = 46) { this.n = n; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); this.p = Array.from({ length: n }, () => new THREE.Vector3(1e6, 0, 0)); this.m = new THREE.LineSegments(g, overlay(new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }))); this.m.frustumCulled = false; this.m.renderOrder = 6; scene.add(this.m); }
  step(cam, f, speed, k) { this.m.visible = k > .03; if (!this.m.visible) return; this.m.material.opacity = k; const A = this.m.geometry.attributes.position, d = new THREE.Vector3(), r = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion), u = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion), L = speed * .022; this.p.forEach((p, i) => { d.copy(p).sub(cam.position); const z = d.dot(f); if (z < 4 || d.lengthSq() > 260 * 260) { const a = Math.random() * 6.283, R = 13 + Math.random() * 34; p.copy(cam.position).addScaledVector(f, 60 + Math.random() * 170).addScaledVector(r, Math.cos(a) * R).addScaledVector(u, Math.sin(a) * R); } A.setXYZ(i * 2, p.x, p.y, p.z); A.setXYZ(i * 2 + 1, p.x + f.x * L, p.y + f.y * L, p.z + f.z * L); }); A.needsUpdate = true; }
}
