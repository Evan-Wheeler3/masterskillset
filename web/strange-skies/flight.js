// How the ship moves: open space, air, close to the ground, landing and taking off. No drawing here.
import * as THREE from 'three';
import { clamp, mix, smooth } from './rng.js';
import { GEAR } from './ship.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), t1 = V(), t2 = V(), q1 = Q(), m1 = new THREE.Matrix4();
// Where open space begins above a world. Below it the pulse drive is off and the way down or up takes its time.
export const orbit = w => w.giant ? 2600 : w.air ? 9000 : 5200;
export const facing = (f, up) => { const z = f.clone().multiplyScalar(-1), x = up.clone().cross(z).normalize(); return Q().setFromRotationMatrix(m1.makeBasis(x, z.clone().cross(x), z)); };

export class Flight {
  constructor(sys, tell) { this.sys = sys; this.tell = tell; this.p = V(); this.q = Q(); this.v = V(); this.f = V(0, 0, -1); this.up = V(0, 1, 0); this.speed = 60; this.throttle = .3; this.mode = 'fly'; this.pulse = 0; this.boost = 0; this.bank = 0; this.nod = 0; this.gear = 0; this.turn = V(); this.near = null; this.agl = 1e9; this.shake = 0; this.thrust = 0; this.heat = 0; this.fine = 1; }
  // the closest world, and how high above it we are
  sense() { let best = null, low = Infinity; for (const w of this.sys.worlds) { const d = Math.hypot(this.p.x - w.x, this.p.y - w.y, this.p.z - w.z) - w.R; if (d < low) { low = d; best = w; } } this.near = best; this.alt = low; this.rel = this.rel || V(); this.rel.set(this.p.x - best.x, this.p.y - best.y, this.p.z - best.z); const old = this.old, up = this.up.copy(this.rel).normalize(); this.ground = best.giant || low > 5000 ? 0 : best.ground(up.x, up.y, up.z); this.agl = low - this.ground; this.air = best.air ? Math.exp(-Math.max(0, low) / best.H) * Math.min(1, best.air) : 0; this.close = 1 - smooth(900, 3200, this.agl); if (old && this.was === best) { this.follow = q1.setFromUnitVectors(old, up); } else this.follow = null; this.old = up.clone(); this.was = best; }
  limit() { const sun = this.p.length() - this.sys.sun.R * 1.6; return Math.min(this.alt, sun); }
  step(dt, io, target) {
    this.sense(); const w = this.near, up = this.up, f = this.f.copy(Z).multiplyScalar(-1).applyQuaternion(this.q); this.shake *= Math.exp(-dt * 4);
    if (this.mode !== 'fly') return this.ride(dt, io); const near = this.close * (1 - Math.min(1, f.dot(up) ** 2) ** 2);
    if (this.follow && this.close > 0) this.q.premultiply(Q().slerp(this.follow, this.close));
    // turning
    const slow = 1 - .45 * this.pulse, e = 1 - Math.exp(-dt * 6); this.turn.x += (io.ly * 1.05 * slow - this.turn.x) * e; this.turn.y += (-io.lx * .92 * slow - this.turn.y) * e; this.turn.z += (io.roll * 2.3 - this.turn.z) * e; this.q.multiply(q1.setFromAxisAngle(X, this.turn.x * dt)).multiply(q1.setFromAxisAngle(Y, this.turn.y * dt)).multiply(q1.setFromAxisAngle(Z, this.turn.z * dt));
    if (near > 0 && !io.roll) { const r = t1.copy(X).applyQuaternion(this.q), u = t2.copy(Y).applyQuaternion(this.q); this.q.multiply(q1.setFromAxisAngle(Z, -Math.atan2(r.dot(up), Math.max(.05, u.dot(up))) * Math.min(1, dt * 2.6 * near))); }
    if (target && (io.face || this.pulse > .2) && !io.lx && !io.ly) { const d = t1.set(target.x - this.p.x, target.y - this.p.y, target.z - this.p.z).normalize(), a = f.angleTo(d); if (io.face || a < .7) { const u = t2.copy(Y).applyQuaternion(this.q); if (Math.abs(u.dot(d)) < .98) { const k = facing(d, u); this.q.rotateTowards(k, dt * Math.min(1.5, .1 + a * 1.8)); } } }
    this.q.normalize(); f.copy(Z).multiplyScalar(-1).applyQuaternion(this.q);
    // speed: slow and careful near the ground, enormous between worlds
    this.throttle = clamp(this.throttle + (io.r2 - io.l2) * dt * .75); const room = this.limit(), edge = orbit(w), base = mix(mix(210, 520, smooth(900, edge, room)), 2800, smooth(edge, edge + 9000, room)), can = room > edge; if (io.go && !can && io.goHit && this.alt > 1700) this.tell('low');
    const on = io.go && can; if (on && this.pulse < .05) this.tell('pulse'); if (!io.go && this.pulsing) this.tell('stop'); this.pulsing = on; this.pulse += ((on ? 1 : 0) - this.pulse) * (1 - Math.exp(-dt * (on ? 1.3 : 2.4))); this.boost += ((io.go && !can ? 1 : 0) - this.boost) * (1 - Math.exp(-dt * 3));
    let want = base * this.throttle ** 1.4 * (1 + this.boost * 1.5) + this.boost * 70; if (on) want = Math.max(want, Math.min(60000, (room - edge + 700) * .8)); const k = want > this.speed ? (on ? .9 : 1.3) : 2.0; this.speed += (want - this.speed) * (1 - Math.exp(-dt * k)); this.speed = Math.min(this.speed, Math.max(base * (can ? 2.7 : 1.9), (room - edge) * 1.2)); this.thrust = clamp(this.throttle * .7 + this.boost * .5 + this.pulse * .6); this.v.lerp(t1.copy(f).multiplyScalar(this.speed), 1 - Math.exp(-dt * mix(2.6, 5, this.close)));
    // the long way down: air pushes back, the ship flares above the ground, and it never outruns the ground being drawn
    if (!w.giant && this.alt < edge + 1500) {
      const k = this.depth(edge), sink = Math.min(mix(95, 330, k), 7 + Math.max(0, this.agl - 3) * .30) * (this.agl < 2200 ? mix(.25, 1, clamp((this.fine - .45) / .4)) : 1), climb = mix(170, 470, k), r = this.v.dot(up), over = r < -sink ? -sink - r : r > climb ? climb - r : 0; if (over) this.v.addScaledVector(up, over * (this.agl < 500 && over > 0 ? 1 : 1 - Math.exp(-dt * 7)));
      const hot = w.air ? smooth(edge * .95, edge * .5, this.alt) * smooth(900, 2300, this.alt) * clamp((this.v.length() - 110) / 150) * clamp(Math.abs(r) / 160) : 0; this.heat += (hot - this.heat) * (1 - Math.exp(-dt * 1.6)); this.shake = Math.max(this.shake, this.heat * .34);
    } else this.heat *= Math.exp(-dt * 2);
    // the ship looks ahead and lifts its nose over hills when you are not diving on purpose
    if (this.agl < 900 && !w.giant) { const at = t1.copy(this.rel).addScaledVector(this.v, .9), l = at.length(); at.divideScalar(l); const gap = l - w.R - w.ground(at.x, at.y, at.z); if (gap < 16 && io.ly > -.6) { const lift = clamp((16 - gap) / 30) * (1 + this.speed / 160); const r = t2.copy(f).cross(up).normalize(); this.q.premultiply(q1.setFromAxisAngle(r, lift * dt * 1.6)); this.v.addScaledVector(up, lift * dt * 60); } }
    this.p.addScaledVector(this.v, dt); this.touch(w, up, dt); this.bank += (clamp(-io.lx * .75, -1, 1) * mix(.7, 1, this.close) - this.bank) * (1 - Math.exp(-dt * 4)); this.nod += (io.ly * .16 - this.nod) * (1 - Math.exp(-dt * 5)); this.gear += ((this.agl < 60 && this.speed < 60 && !w.giant ? 1 : 0) - this.gear) * (1 - Math.exp(-dt * 3));
  }
  depth(edge) { return smooth(700, edge, this.alt); }
  touch(w, up, dt) {
    const r = t1.set(this.p.x - w.x, this.p.y - w.y, this.p.z - w.z), l = r.length(); r.divideScalar(l);
    if (w.giant) { const over = l - w.R - 1500; if (over < 0) { this.p.addScaledVector(r, -over); const d = this.v.dot(r); if (d < 0) this.v.addScaledVector(r, -d); this.q.premultiply(q1.setFromAxisAngle(t2.copy(this.f).cross(r).normalize(), dt * .8)); this.shake = Math.max(this.shake, .4); this.tell('gas'); } }
    else if (l - w.R < 1100) { const gap = l - w.R - w.ground(r.x, r.y, r.z) - 2.6; if (gap < 0) { this.p.addScaledVector(r, -gap); const n = w.normal(r.toArray(), 5).n, u = V(...n), hit = -this.v.dot(u); if (hit > 0) { this.v.addScaledVector(u, hit * 1.35); if (hit > 12) { this.speed *= .72; this.shake = Math.min(1.2, .3 + hit / 160); this.tell('bump', this.shake); } this.q.premultiply(q1.setFromAxisAngle(t2.copy(this.f).cross(u).normalize(), Math.min(.12, hit * .002 + .01))); } } }
    const s = this.p.length(), min = this.sys.sun.R * 1.5; if (s < min) { this.p.multiplyScalar(min / s); this.tell('hot'); }
  }
  push(from, r, soft = 1) { const d = t1.set(this.p.x - from.x, this.p.y - from.y, this.p.z - from.z), l = d.length() || 1; d.divideScalar(l); this.p.addScaledVector(d, r - l); const h = -this.v.dot(d); if (h > 0) { this.v.addScaledVector(d, h * 1.5); this.speed *= .5; this.shake = Math.min(1.2, .4 + h / 300); this.tell('bump', this.shake * soft); } }
  // find somewhere flat below and settle on it
  land(tall = []) {
    const w = this.near; if (this.mode !== 'fly') return; if (w.giant) return this.tell('nogas'); if (this.agl > 260) return this.tell('high'); const side = t1.copy(X).applyQuaternion(this.q).clone(), fwd = up => side.clone().cross(up).multiplyScalar(-1).normalize(); let best = null, wet = false; const ahead = this.v.clone().multiplyScalar(.8);
    for (let i = 0; i < 110; i++) { const a = i * 2.4, r = Math.sqrt(i) * 11, d = this.rel.clone().add(ahead).addScaledVector(side, Math.cos(a) * r).addScaledVector(fwd(this.up), Math.sin(a) * r).normalize(), h = w.height(d.x, d.y, d.z); if (w.kind.sea && w.kind.sea !== 'ice' && h < 2.5) { wet = true; continue; } const o = h < 0 && w.kind.sea ? { n: d.toArray(), slope: 0 } : w.normal(d.toArray(), 5), at = d.clone().multiplyScalar(w.R + h), tight = tall.some(q => Math.hypot(q[0] - at.x, q[1] - at.y, q[2] - at.z) < 8.5 + q[3] * .35), cost = o.slope * 1.6 + r * .0012 + (tight ? .3 : 0); if (o.slope < .34 && (!best || cost < best.cost)) best = { cost, d, n: V(...o.n), h: Math.max(h, w.kind.sea ? 0 : -1e9) }; }
    if (!best) return this.tell(wet ? 'wet' : 'steep'); const to = best.d.clone().multiplyScalar(w.R + best.h).addScaledVector(best.n, GEAR + .05).add(V(w.x, w.y, w.z)), f = this.f.clone().addScaledVector(best.n, -this.f.dot(best.n)).normalize(); this.trip = { a: this.p.clone(), b: to, c: this.p.clone().addScaledVector(this.v, .5).addScaledVector(this.up, 3), qa: this.q.clone(), qb: facing(f, best.n), t: 0, l: clamp(this.p.distanceTo(to) / 26, 3, 9), n: best.n }; this.mode = 'landing'; this.tell('gear');
  }
  rise() { if (this.mode !== 'landed') return; this.mode = 'rising'; this.t = 0; this.tell('rise'); }
  ride(dt, io) {
    this.bank *= Math.exp(-dt * 4); this.nod *= Math.exp(-dt * 4); this.pulse *= Math.exp(-dt * 3); this.boost = 0; const T = this.trip;
    if (this.mode === 'landing') { T.t = Math.min(1, T.t + dt / T.l); const k = T.t, e = k * k * (3 - 2 * k), h = 1 - (1 - e) ** 2, old = this.p.clone(), over = T.b.clone().addScaledVector(T.n, 9 * (1 - k)); this.p.copy(T.a).multiplyScalar((1 - h) ** 2).addScaledVector(T.c, 2 * h * (1 - h)).addScaledVector(over, h * h); this.q.copy(T.qa).slerp(T.qb, smooth(.1, .85, k)); this.gear = Math.min(1, this.gear + dt * 1.5); this.v.copy(this.p).sub(old).divideScalar(Math.max(dt, 1e-3)); this.speed = this.v.length(); this.thrust = .55 * (1 - k * .5); if (k >= 1) { this.mode = 'landed'; this.p.copy(T.b); this.q.copy(T.qb); this.v.set(0, 0, 0); this.speed = 0; this.shake = .35; this.throttle = 0; this.tell('landed'); } }
    else if (this.mode === 'landed') { this.v.set(0, 0, 0); this.speed = 0; this.thrust *= Math.exp(-dt * 2); this.gear = 1; if (io.r2 > .4) this.rise(); }
    else { this.t += dt; const k = Math.min(1, this.t / 1.9), n = this.up; this.speed = k * 42; this.v.copy(n).multiplyScalar(4 + 15 * k * (1.3 - k)).addScaledVector(this.f, this.speed * k); this.p.addScaledVector(this.v, dt); this.thrust = .4 + k * .5; this.q.multiply(q1.setFromAxisAngle(X, dt * .10)); if (k >= 1) { this.mode = 'fly'; this.throttle = .42; this.speed = 48; } }
  }
}
