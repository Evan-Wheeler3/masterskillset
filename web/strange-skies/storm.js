// A storm between the worlds: the sky turns violet, lightning jumps from cloud to cloud, and glowing glass drifts by.
import * as THREE from 'three';
import { clamp, smooth } from './rng.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), any = () => V(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize(), TONES = [[.40, .20, .66], [.16, .30, .66], [.60, .20, .40], [.14, .46, .46]];
export const LONG = 60, GLASS = 9;
export class Storm {
  constructor() { this.on = false; this.v = 0; this.t = 0; this.next = 210 + Math.random() * 240; this.bolts = []; this.glass = []; this.flash = 0; this.got = 0; }
  begin(fly) { this.on = true; this.t = -9; this.got = 0; this.tone = TONES[Math.random() * TONES.length | 0]; this.glass = []; this.wait = 0; this.ahead = 0; }
  stop() { this.on = false; this.v = 0; this.bolts = []; this.glass = []; this.flash = 0; this.next = 420 + Math.random() * 420; }
  get rough() { return this.on && this.t > 0; }
  // g: { hit(), take(n), over(got), calm }
  step(dt, fly, g) {
    if (!this.on) return; this.t += dt; this.v = smooth(-9, 3, this.t) * (1 - smooth(LONG - 6, LONG, this.t)); if (this.t > LONG) { const n = this.got; this.stop(); g.over(n); return; } fly.shake = Math.max(fly.shake, this.v * .16);
    const f = V(0, 0, -1).applyQuaternion(fly.q); if (this.t > 1 && this.ahead < GLASS && (this.wait -= dt) < 0) { this.wait = 5; this.ahead++; const x = any(); x.addScaledVector(f, -x.dot(f)).normalize(); this.glass.push({ p: fly.p.clone().addScaledVector(f, 1500 + fly.speed * 1.2).addScaledVector(x, 90 + Math.random() * 260), a: Math.random() * 6 }); }
    this.glass = this.glass.filter(q => { const d = q.p.distanceTo(fly.p); if (d < 420) q.p.addScaledVector(fly.p.clone().sub(q.p).divideScalar(d || 1), Math.min(d, dt * (260 + fly.speed * .6) * (1 - d / 520))); if (d < 42 + fly.speed * dt) { this.got++; g.take(this.got); return false; } return d < 6000; });
    if (this.t > 0 && Math.random() < dt * 1.5 * this.v) { const near = Math.random() < .16, a = near ? fly.p.clone().addScaledVector(any(), 60 + Math.random() * 120).addScaledVector(f, 200) : fly.p.clone().addScaledVector(any().addScaledVector(f, .7).normalize(), 900 + Math.random() * 3600), d = any(), L = near ? 1100 : 900 + Math.random() * 1900, x = any().cross(d).normalize(), z = d.clone().cross(x), P = []; for (let i = 0; i <= 12; i++) { const k = i && i < 12 ? L * .07 : 0; P.push(a.clone().addScaledVector(d, (i / 12 - .5) * L).addScaledVector(x, (Math.random() - .5) * k).addScaledVector(z, (Math.random() - .5) * k)); } this.bolts.push({ P, t: .42, wide: near ? 5 : 8 + L * .004, side: [3, 6, 9].map(i => [P[i], P[i].clone().addScaledVector(any().addScaledVector(d, .8).normalize(), L * .22)]) }); g.boom(near ? 1 : .35); if (near) g.hit(); }
  }
  // how the air pass should color the view: [r, g, b, density]
  fog(f) { if (!this.on || this.v < .01) return; const l = .15 + this.flash * .30; f.set(this.tone[0] * l, this.tone[1] * l, this.tone[2] * l, .00042 * this.v); }
  draw(S, off, dt, calm, time) {
    this.flash = 0; this.bolts = this.bolts.filter(b => { b.t -= dt; const k = clamp(b.t * 5) * (.45 + .55 * Math.abs(Math.sin(b.t * 46))); this.flash = Math.max(this.flash, k * (calm ? .2 : 1)); const c = [.78, .74, 1]; for (let i = 0; i < b.P.length - 1; i++) { const p = b.P[i].clone().add(off), q = b.P[i + 1].clone().add(off); S.add(p, q, c, 11 * k, b.wide, b.wide); S.add(p, q, c, 1.5 * k, b.wide * 7, b.wide * 7); } for (const [p, q] of b.side) S.add(p.clone().add(off), q.clone().add(off), c, 6 * k, b.wide * .6, 1); return b.t > 0; });
    for (const q of this.glass) { const p = q.p.clone().add(off), l = p.length(), w = 5 + l * .004; for (let i = 0; i < 3; i++) { const a = time * 1.7 + q.a + i * 2.09, d = V(Math.cos(a), Math.sin(a * .7), Math.sin(a)).normalize().multiplyScalar(w * 3); S.add(p.clone().add(d), p.clone().sub(d), i ? [.55, .95, 1] : [1, 1, 1], 4.5, w * .5, w * .5); } S.add(p.clone().add(V(0, w, 0)), p.clone().sub(V(0, w, 0)), [.5, .8, 1], 1.4, w * 3, w * 3); }
  }
}
