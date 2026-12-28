// The explorer on foot: walking, running, jumping, swimming and the jetpack, on the outside of a round world. Also how they look.
import * as THREE from 'three';
import { clamp, mix } from './rng.js';
import { Shape, SOLID, ring } from './shapes.js';
import { PAINT } from './ship.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TALL = 1.75;
const flat = (v, up) => v.addScaledVector(up, -v.dot(up)).normalize();

export class Walker {
  constructor(tell) { this.tell = tell; this.on = false; this.r = V(); this.up = V(0, 1, 0); this.look = V(0, 0, -1); this.face = V(0, 0, -1); this.pitch = -.12; this.vh = V(); this.vy = 0; this.alt = 0; this.fuel = 1; this.ground = true; this.swim = false; this.jet = 0; this.pace = 0; this.beat = 0; this.air = 0; this.solid = []; this.wait = 0; this.shake = 0; }
  // r is the place counted from the middle of the world
  start(w, r, look) { this.w = w; this.r.copy(r); this.up.copy(r).normalize(); flat(this.look.copy(look), this.up); this.face.copy(this.look); this.vh.set(0, 0, 0); this.vy = 0; this.fuel = 1; this.pitch = -.12; this.on = true; this.alt = w.ground(...this.up.toArray()); this.r.copy(this.up).multiplyScalar(w.R + this.alt); this.wait = 0; }
  turn(yaw, pitch) { this.look.applyAxisAngle(this.up, yaw); this.pitch = clamp(this.pitch + pitch, -1.25, 1.1); }
  aim() { return this.look.clone().multiplyScalar(Math.cos(this.pitch)).addScaledVector(this.up, Math.sin(this.pitch)); }
  step(dt, io, land, ship) {
    const w = this.w, up = this.up, g = w.air ? 13 : 4.6, side = V().crossVectors(this.look, up), wish = this.look.clone().multiplyScalar(io.ly).addScaledVector(side, io.lx), push = Math.min(1, wish.length()); this.shake *= Math.exp(-dt * 5);
    const top = this.swim ? 3.6 : io.run ? 12.5 : mix(3, 7, push); if (push > .05) wish.normalize().multiplyScalar(top * push); else wish.set(0, 0, 0); this.vh.lerp(wish, 1 - Math.exp(-dt * (this.ground ? 9 : 2.6)));
    // trees, rocks and the ship are in the way
    if ((this.wait -= dt) < 0) { this.wait = .3; this.solid = land.tall ? land.tall(this.r.toArray(), 14).filter(q => SOLID[q[4]]) : []; }
    const old = this.r.clone(), next = this.r.clone().addScaledVector(this.vh, dt), out = (x, y, z, rad, high) => { const d = V(next.x - x, next.y - y, next.z - z), h = d.dot(up); if (h > high || h < -3) return; d.addScaledVector(up, -h); const l = d.length() || .01; if (l < rad) next.addScaledVector(d, (rad - l) / l); };
    for (const q of this.solid) out(q[0], q[1], q[2], q[3] * SOLID[q[4]] + .4, q[3] * .8); if (ship) for (const k of [-5.5, -2, 1.5, 5]) out(ship.r.x + ship.f.x * k, ship.r.y + ship.f.y * k, ship.r.z + ship.f.z * k, k < -4 ? 1.3 : 2.7, 2.2);
    let d = next.clone().normalize(), h = w.height(d.x, d.y, d.z); const run = next.distanceTo(old), floorOf = h => w.kind.sea === 'water' && h < -1.25 ? -1.25 : w.kind.sea === 'ice' && h < 0 ? 0 : h; let floor = floorOf(h);
    if (this.alt < floor && floor - this.alt > .22 && floor - this.alt > run * 1.7) { /* too steep to walk up */ next.copy(old); this.vh.multiplyScalar(.4); d = up.clone(); h = w.height(d.x, d.y, d.z); floor = floorOf(h); }
    this.swim = w.kind.sea === 'water' && h < -1.25 && this.alt < -1.0; if (w.kind.sea === 'lava' && h < -.1 && this.alt < .15) { this.vy = 9.5; this.alt = .2; this.ground = false; this.fuel = Math.max(this.fuel, .5); this.shake = .6; this.tell('lava'); }
    // up and down
    if (this.ground || this.swim) { this.air = 0; if (io.jumpHit) { this.vy = w.air ? 6.2 : 4.6; this.ground = false; this.tell('jump'); } } else this.air += dt; const burn = io.jump && !this.ground && this.air > .16 && this.fuel > 0; this.jet += ((burn ? 1 : 0) - this.jet) * (1 - Math.exp(-dt * 12)); if (burn) { this.vy = Math.min(8.5, this.vy + (g + 15) * dt); this.fuel = Math.max(0, this.fuel - dt / 3.4); this.vh.addScaledVector(wish, dt * .9); } else if (this.ground || this.swim) this.fuel = Math.min(1, this.fuel + dt / 1.1); else this.fuel = Math.min(1, this.fuel + dt * .06);
    if (!this.ground) this.vy = Math.max(-38, this.vy - g * dt); this.alt += this.vy * dt; const gap = this.alt - floor; if (gap <= 0) { if (!this.ground && this.vy < -9) { this.shake = clamp(-this.vy / 40); this.tell(this.swim || floor === -1.25 ? 'splash' : 'thud', clamp(-this.vy / 26)); } this.alt = floor; this.vy = 0; this.ground = true; } else if (this.ground && gap < .55) this.alt = floor; else if (this.ground) { this.ground = false; this.vy = 0; }
    this.r.copy(d).multiplyScalar(w.R + this.alt); const was = up.clone(); up.copy(d); const roll = new THREE.Quaternion().setFromUnitVectors(was, up); this.look.applyQuaternion(roll); flat(this.look, up); this.face.applyQuaternion(roll); this.vh.applyQuaternion(roll);
    const v = this.vh.length(); if (v > .4) { const to = this.vh.clone().normalize(), a = Math.atan2(V().crossVectors(this.face, to).dot(up), this.face.dot(to)); this.face.applyAxisAngle(up, a * (1 - Math.exp(-dt * 11))); } flat(this.face, up); this.pace = v; const beat = this.beat; this.beat += dt * (v < 8 ? 2.2 + v * 1.05 : 10.6 + (v - 8) * .55) * (v > .3 ? 1 : 0); if (this.ground && !this.swim && v > 1 && Math.floor(beat / Math.PI) !== Math.floor(this.beat / Math.PI)) this.tell('step', v);
  }
}

/* ---- the suit: a few parts that turn at the joints ---- */
const lerp3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
export function buildExplorer(material, shade) {
  const P = PAINT, box = (s, y0, y1, a, b, col, z = 0, x = 0) => { const R = (y, [w, d]) => [[w, -d * .5], [w * .55, -d], [-w * .55, -d], [-w, -d * .5], [-w, d * .5], [-w * .55, d], [w * .55, d], [w, d * .5]].map(([p, q]) => [x + p, y, z + q]); const lo = R(y0, a), hi = R(y1, b); s.loft([lo, hi], col, 0, .25); s.cap(lo, Array.isArray(col) ? col : col(0, 0), 0, .2); s.cap(hi, Array.isArray(col) ? col : col(0, 0), 0, .2); };
  const all = new THREE.Group(), g = new THREE.Group(); all.add(g); const part = (f, x = 0, y = 0, z = 0, to = g) => { const s = new Shape(); f(s); const m = new THREE.Mesh(s.geometry(), material), j = new THREE.Group(); m.userData.shade = shade; m.frustumCulled = false; j.position.set(x, y, z); j.add(m); to.add(j); return j; };
  const body = part(s => { box(s, -.02, .16, [.15, .10], [.17, .12], P.dark); box(s, .15, .52, [.17, .12], [.23, .145], (i, j) => j === 1 ? P.stripe : P.hull); box(s, .50, .60, [.20, .13], [.12, .10], P.dark); s.quad([-.07, .40, -.150], [-.07, .30, -.144], [.07, .30, -.144], [.07, .40, -.150], P.glow, .7); }, 0, .90);
  const pack = part(s => { box(s, 0, .46, [.17, .085], [.15, .075], P.metal, .22); for (const k of [1, -1]) { box(s, -.08, .34, [.055, .055], [.06, .06], P.stripe, .27, k * .17); s.tube([[k * .17, -.13, .27], [k * .17, -.08, .27]], [.062, .042], 7, P.dark); s.cap(ring([k * .17, -.12, .27], .05, 7), P.glow, 1); } s.tube([[.1, .46, .22], [.12, .74, .24]], [.008, .005], 4, P.dark); s.blob([.12, .75, .24], .018, 0, 0, { range: () => 0 }, P.stripe, .8); }, 0, .06, 0, body);
  const head = part(s => { s.blob([0, .17, 0], [.175, .185, .185], 1, 0, { range: () => 0 }, P.hull, 0, .3); const at = (a, y, k) => [Math.sin(a) * .185 * k, .17 + y, -Math.cos(a) * .195 * k]; for (let i = 0; i < 6; i++) { const a = -1.05 + i * .35, b = a + .35, e = i === 0 || i === 5 ? .05 : .085; s.quad(at(a, -e, .94), at(b, -e, .94), at(b, 0, 1.04), at(a, 0, 1.04), P.glass, .05, 1).quad(at(a, 0, 1.04), at(b, 0, 1.04), at(b, e, .92), at(a, e, .92), lerp3(P.glass, P.glow, .16), .08, 1); } for (const k of [1, -1]) s.blob([k * .18, .16, .02], [.03, .055, .055], 0, 0, { range: () => 0 }, P.stripe); }, 0, .58, 0, body);
  const limb = (x, y, up, low, w, foot, to) => { const a = part(s => { box(s, -up, .03, [w * .85, w * .85], [w, w], P.hull); }, x, y, 0, to), b = part(s => { box(s, -low, .02, [w * .8, w * .8], [w * .86, w * .86], (i, j) => foot ? P.hull : P.stripe); if (foot) box(s, -low - .06, -low + .07, [w * .95, w * 1.55], [w * .85, w], P.dark, -.045); else box(s, -low - .10, -low + .02, [w * .7, w * .8], [w * .85, w * .85], P.dark); }, 0, -up, 0, a); return [a, b]; };
  const legs = [1, -1].map(k => limb(k * .095, .90, .42, .40, .080, true, g)), arms = [1, -1].map(k => limb(k * .275, .47, .27, .25, .058, false, body)), tool = part(s => { s.loft([ring([0, 0, 0], .03, 4), ring([0, -.09, 0], .045, 4)], P.dark); s.quad([-.05, -.13, -.03], [.05, -.13, -.03], [.05, -.13, .05], [-.05, -.13, .05], P.glow, 1); }, 0, -.33, -.02, arms[0][1]);
  const s = {}, to = (j, x, k, y = 0, z = 0) => { j.rotation.x += (x - j.rotation.x) * k; j.rotation.y += (y - j.rotation.y) * k; j.rotation.z += (z - j.rotation.z) * k; };
  all.pose = (w, dt, scan) => {
    const k = 1 - Math.exp(-dt * 14), v = clamp(w.pace / 7), run = clamp((w.pace - 6) / 6), a = Math.sin(w.beat), up = !w.ground && !w.swim; s.t = (s.t || 0) + dt; const idle = Math.sin(s.t * 1.7) * .02;
    g.position.y = w.swim ? .35 + Math.sin(s.t * 2) * .05 : w.ground ? Math.abs(Math.cos(w.beat)) * .045 * v : 0; to(body, up ? -.12 - v * .22 : w.swim ? -.55 * v : -(.04 * v + run * .26), k); to(head, -w.pitch * -.45 + (up ? .05 : run * .2), k); 
    [1, -1].forEach((q, i) => { const b = a * q, [hip, knee] = legs[i], [arm, elbow] = arms[i]; if (up) { to(hip, i ? .55 : .15, k); to(knee, i ? -1.0 : -.5, k); } else if (w.swim) { to(hip, Math.sin(s.t * 6 + i * 3.1) * .4, k); to(knee, -.3, k); } else { to(hip, b * (.55 + run * .35) * v, k); to(knee, -Math.max(0, -Math.cos(w.beat) * q) * (.8 + run * .7) * v - .04, k); } if (scan && i === 0) { to(arm, 1.45 + w.pitch * .6, k); to(elbow, .15, k); } else if (up) { to(arm, -.25, k, 0, q * .5); to(elbow, .5, k); } else if (w.swim) { to(arm, 1.2 + Math.sin(s.t * 3 + i * 3.1) * .8, k); to(elbow, .3, k); } else { to(arm, -b * (.5 + run * .5) * v + idle, k, 0, q * .08); to(elbow, .18 + v * .3 + run * .8, k); } }); tool.visible = !!scan;
  };
  all.jets = [1, -1].map(q => V(q * .17, .88, .29)); all.scale.setScalar(TALL / 1.68); return all;
}
