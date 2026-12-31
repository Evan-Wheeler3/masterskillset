// You: moving, crawling, aiming, and how far away you can be seen from.
import * as THREE from './lib/three.module.min.js';
import { U } from './look.js';
import { Suit, match, weight } from './ghillie.js';
import { stats } from './rifle.js';
import { elevation, fly } from './ballistics.js';

const V = new THREE.Vector3(), W = new THREE.Vector3(), T = new THREE.Vector3(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), DEG = Math.PI / 180;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = (k, dt) => 1 - Math.exp(-k * dt), wrap = a => ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
export const EYE = { stand: 1.62, crouch: 1.05, prone: .36 };
/** How big a target you are, and how much moving gives you away. */
export const SIZE = { stand: 1, crouch: .34, prone: .085 }, STIR = { stand: .55, crouch: .5, prone: .8 };
export const VIEW = 44; // what the eye sees without a scope, in degrees from top to bottom
/** Guards slowly forget. Below this rate of noticing they never work it out. */
export const FORGET = .085, REACH = 100;
/** Lay a body along the slope it is on. */
export function settle(root, land, x, z, yaw, lie, floor) { if (lie && floor == null) { land.normal(x, z, W, .9); Q.setFromUnitVectors(UP, W); root.quaternion.setFromAxisAngle(UP, yaw).premultiply(Q); } else root.quaternion.setFromAxisAngle(UP, yaw); }

export class Player {
  constructor(G) { this.G = G; this.p = new THREE.Vector3(); this.cam = new THREE.Vector3(); this.dir = new THREE.Vector3(0, 0, 1); this.actor = G.cast.actor(['base', 'face', 'hood', 'pack'], null, 'you'); this.suit = new Suit(this.actor); G.scene.add(this.actor.root); }
  gear(rifle, plan) {
    this.build = rifle; this.st = stats(rifle); this.plan = plan; this.fresh = this.freshShown = 0; this.gun?.removeFromParent(); this.gun = this.G.arms.make(rifle); this.actor.hand.add(this.gun);
    this.suit.dress(plan, this.G.q.fibres, 0); this.kg = this.st.kg + weight(plan); this.G.arms.legs(this.gun, 0);
  }
  spawn(x, z, yaw, stance = 'crouch') {
    this.p.set(x, this.G.land.height(x, z), z);
    Object.assign(this, { yaw, pitch: 0, stance, hp: 100, scoped: false, zoomK: .3, speed: 0, air: 1, pulse: 0, kick: 0, kickV: 0, ammo: this.st.n, spare: 40, cycle: 0, reloading: 0, busy: 0, shots: 0, hits: 0, moved: 0, eyeY: EYE[stance], still: 0, hurt: 0, zero: 150, t: 0, camD: 3, bodyYaw: yaw, trauma: 0, known: 0, nest: null, offY: 0, offP: 0, aimed: null, sw: undefined, head: undefined, turned: 0, flash: 0 });
    this.actor.play(stance === 'prone' ? 'prone' : stance === 'stand' ? 'aim' : 'crouchaim', 0); this.actor.root.visible = true; this.G.arms.legs(this.gun, stance === 'prone' ? 1 : 0); this.sense(); this.place(1);
  }
  get zoom() { const [a, b] = this.st.zoom; return a * (b / a) ** this.zoomK; }
  get fov() { return this.scoped ? 2 * Math.atan(Math.tan(VIEW / 2 * DEG) / this.zoom) / DEG : 52; }
  setStance(s) { if (this.busy > 0 || this.stance === s) return; this.stance = s; this.G.arms.legs(this.gun, s === 'prone' ? 1 : 0); this.G.sound.play('bush', { vol: .22, rate: .9 + Math.random() * .2 }); }

  // ---- looking through the glass
  /** What lies under a direction from the walking camera. */
  under(dir) { const G = this.G, o = this.cam; let t = Math.min(700, G.land.ray(o, dir, 700), G.fort.ray(o, dir, 700, { boxes: 1 })?.t ?? 9e9); for (const g of G.guards) if (g.alive && !g.away) { T.set(g.p.x, g.p.y + 1, g.p.z).sub(o); const d = T.length(); if (T.normalize().angleTo(dir) < Math.max(.028, 1 / d)) return new THREE.Vector3(g.p.x, g.p.y + 1.15, g.p.z); } return o.clone().addScaledVector(dir, t); }
  scope(on = !this.scoped, at) {
    if (this.busy > 0 || this.hp <= 0 || on === this.scoped) return; this.G.sound.play('bolt', { vol: .08, rate: 1.7, dur: .12 });
    if (on) { if (this.stance === 'stand' && this.speed > 3) this.speed = 1; at ??= this.under(this.dir); if (this.G.opt.assist) { const q = this.G.snap(at); if (q) at = q; else { const w = this.G.aim_(); if (w && w.text !== 'Pickup' && w.text !== this.G.job.vantage[2]) { V.set(w.x, w.y, w.z); if (T.copy(V).sub(this.cam).normalize().angleTo(W.copy(at).sub(this.cam).normalize()) < .3) at = V.clone(); if (w.text === 'Look here') at.y -= 3; } } } this.scoped = true; this.sw = 0; this.kick = 0; this.lookAt(at); if (this.G.guards.some(g => g.alive && Math.hypot(g.p.x - at.x, g.p.z - at.z) < 1)) { const [a, b] = this.st.zoom, z = clamp(.11 * Math.hypot(at.x - this.p.x, at.z - this.p.z), a, b); this.zoomK = Math.min(.9, Math.log(z / a) / Math.log(b / a)); } } else { this.scoped = false; }
    this.actor.root.visible = !on; this.G.input.scoped = on;
  }
  eye(out) { const s = this.scoped ? .3 : 0; out.set(this.p.x + Math.sin(this.yaw) * s, this.p.y + EYE[this.stance], this.p.z + Math.cos(this.yaw) * s); out.y = Math.max(out.y, this.G.land.height(out.x, out.z) + .26); return out; }
  lookAt(q) { this.yaw = Math.atan2(q.x - this.p.x, q.z - this.p.z); this.eye(V); this.yaw = Math.atan2(q.x - V.x, q.z - V.z); this.pitch = clamp(Math.atan2(q.y - V.y, Math.hypot(q.x - V.x, q.z - V.z)), -1.2, 1.1); }
  /** Nearest man to the crosshair: slows the hand near him, and draws the held rifle gently onto him. */
  assist(dt, moving) {
    const G = this.G; this.near = null; if (!this.scoped || !G.opt.assist) return 1; let best = 1e9, bx = 0, by = 0, size = 0; const y0 = this.yaw + this.offY, p0 = this.pitch + this.offP;
    for (const g of G.guards) { if (!g.alive || g.away) continue; for (const [h, w] of g.spots || [[g.low ? .5 : 1.22, .2], [g.low ? .9 : 1.62, .1]]) { const dx = g.p.x - this.cam.x, dz = g.p.z - this.cam.z, d = Math.hypot(dx, dz), a = wrap(Math.atan2(dx, dz) - y0), b = Math.atan2(g.p.y + h - this.cam.y, d) - p0, e = Math.hypot(a, b) * d / (w + .06); if (e < best) { best = e; bx = a; by = b; size = (w + .06) / d; this.near = g; } } }
    const px = G.cam.fov * DEG / innerHeight, err = Math.hypot(bx, by); if (err > size * 1.6 + px * 26) { this.near = null; return 1; }
    if (this.hold && err > size * .3) { const k = ease(moving ? 1.2 : 3.2, dt) ; this.yaw += bx * k; this.pitch += by * k; } return G.input.touch ? .5 : .8;
  }

  // ---- being seen
  /** How this spot treats you: what you match, what covers you, and from how far a guard would notice. */
  sense() {
    const { land, sc, fort } = this.G, m = land.mix(this.p.x, this.p.z, this.gm ??= {}); let s = 0;
    for (const o of sc.near(sc.hide, this.p.x, this.p.z)) { const d = Math.hypot(o.x - this.p.x, o.z - this.p.z); if (d < o.r + 1.6) s += (o.k + .2) * (1 - d / (o.r + 1.6)) * 1.5; }
    this.scrub = Math.min(1, s + m.grass * .25); this.camo = clamp(match(this.plan, m, this.scrub, this.fresh) + this.st.camo, 0, .97); this.lit = land.lit(this.p.x, this.p.z);
    if (this.lit > .5) { V.set(this.p.x, this.p.y + .5, this.p.z); if (fort.ray(V, U.uSun.value, 60, { boxes: 1 }) || sc.rayRocks(V, U.uSun.value, 20).hit) this.lit = 0; }
    this.range = REACH * (this.show() * (this.G.keen || 1) / FORGET) ** (1 / 1.6);
  }
  /** How noticeable you are now, before distance. */
  show() { const move = this.busy > 0 ? 2.2 : 1 + this.speed * STIR[this.stance]; return 1.3 * SIZE[this.stance] * (1 - this.camo * (this.speed > .3 ? .8 : 1) * .95) * move * (this.lit > .5 ? 1 : .6) * (this.G.night || 1); }

  update(dt, inp) {
    const G = this.G, { land } = G; this.t += dt; const dead = this.hp <= 0, moving = Math.hypot(inp.look.x, inp.look.y) > .5, px = G.cam.fov * DEG / innerHeight;
    // in the scope a drag moves the picture about as far as the thumb; walking, it turns you
    const sens = (this.scoped ? (G.input.touch ? px * 1.05 : px * 1.5) * this.assist(dt, moving) : G.input.touch ? .0052 : .0024) * G.opt.sens, dy = inp.look.x * sens;
    this.yaw -= dy; this.turned += Math.abs(dy); this.pitch = clamp(this.pitch - inp.look.y * sens * (G.opt.invert ? -1 : 1), -1.2, 1.1);
    if (inp.poke && !this.scoped && !dead) { const c = G.cam; V.set(inp.poke.x / innerWidth * 2 - 1, 1 - inp.poke.y / innerHeight * 2, .5).unproject(c).sub(c.position).normalize(); this.scope(true, this.under(V)); }
    for (const t of inp.taps) {
      if (dead) break;
      if (t === 'stand' || t === 'crouch' || t === 'prone') this.setStance(t === this.stance && t !== 'stand' ? (t === 'prone' ? 'crouch' : 'stand') : t);
      if (t === 'scope') this.scope(); if (t === 'fire') { if (this.scoped) this.fire(); else this.scope(true); }
      if (t === 'reload') this.reload(); if (t === 'garnish') this.garnish();
      if (t === 'zeroUp') this.zero = Math.min(900, this.zero + 25); if (t === 'zeroDown') this.zero = Math.max(50, this.zero - 25);
    }
    this.zoomK = clamp(this.zoomK + inp.zoom, 0, 1);
    this.walk(dt, inp, dead); this.pose(dt, dead);
    // breath, pulse, recoil
    this.pulse = clamp(this.pulse + dt * (this.speed > 4.4 ? .16 : -.16), 0, 1); this.hold = this.scoped && inp.steady && this.air > .02 && !this.winded; if (this.hold && !this.held) G.sound.play('inhale', { vol: .3 }); this.held = this.hold;
    if (this.hold) { this.air = Math.max(0, this.air - dt / 4.2); if (this.air <= .02) this.winded = true; } else { this.air = Math.min(1, this.air + dt / 2.6); if (this.air > .4) this.winded = false; }
    this.kickV += (-this.kick * 95 - this.kickV * 15) * dt; this.kick += this.kickV * dt; this.hurt = Math.max(0, this.hurt - dt * .4); this.flash = Math.max(0, this.flash - dt * 9);
    if (this.hp > 0 && this.hp < 100 && this.t - (this.hitAt || -99) > 4.5) this.hp = Math.min(100, this.hp + dt * 11); this.trauma *= Math.exp(-dt * 3);
    if (this.busy > 0 && (this.busy -= dt) <= 0) this.finish(); if (this.cycle > 0) this.cycle -= dt;
    if (this.reloading > 0 && (this.reloading -= dt) <= 0) { const n = Math.min(this.st.n - this.ammo, this.spare); this.ammo += n; this.spare -= n; }
    if (this.fresh > 0) { this.fresh = Math.max(0, this.fresh - dt / 260); if (this.freshShown - this.fresh > .34) { this.freshShown = this.fresh; this.suit.dress(this.plan, G.q.fibres, this.fresh); } }
    // they work out where you are if you keep shooting from one place
    if (this.nest) { const d = Math.hypot(this.p.x - this.nest.x, this.p.z - this.nest.z); if (d > 16) { if (this.known > .3) G.say('You have moved. They have lost your position.'); this.known = 0; this.nest = null; } else this.known = Math.max(0, this.known - dt * .012); }
    if ((this.senseT = (this.senseT || 0) - dt) <= 0) { this.senseT = .15; this.sense(); } this.sounds(); this.place(dt);
  }
  walk(dt, inp, dead) {
    const G = this.G, { land } = G; let mx = inp.move.x, my = inp.move.y, l = Math.hypot(mx, my); if (this.busy > 0 || dead) l = 0;
    if (this.scoped && l > .3 && !G.input.touch) { this.scope(false); l = 0; } else if (this.scoped) l = 0;
    const run = this.stance === 'stand' && l > .7 && (inp.run || (G.input.touch && my > .9)), slow = 1 - clamp((this.kg - 6) * .02, 0, .15);
    const top = { stand: run ? 6.2 : 3.4, crouch: 2.3, prone: 1.15 }[this.stance] * slow * (l > .1 ? clamp(l, .4, 1) : 0); land.normal(this.p.x, this.p.z, W); const climb = 1 - clamp((1 - W.y) * 1.6, 0, .5);
    this.speed += (top * climb - this.speed) * ease(top > this.speed ? 7 : 12, dt); if (l > .1) this.head = Math.atan2(-mx, my) + this.yaw;
    if (this.speed > .05 && this.head !== undefined) {
      const old = this.p.y, lim = 985; V.set(clamp(this.p.x + Math.sin(this.head) * this.speed * dt, -lim, lim), old, clamp(this.p.z + Math.cos(this.head) * this.speed * dt, -lim, lim)); G.fort.push(V, .36);
      for (const o of G.sc.near(G.sc.solid, V.x, V.z)) { const dx = V.x - o.x, dz = V.z - o.z, d = Math.hypot(dx, dz), r = o.r * .82 + .25; if (d < r && o.h > .55 && d > 1e-3) { V.x = o.x + dx / d * r; V.z = o.z + dz / d * r; } }
      land.normal(V.x, V.z, W, 1); if (W.y > .5 || land.height(V.x, V.z) < old) { this.p.x = V.x; this.p.z = V.z; } this.moved += this.speed * dt;
    }
    this.p.y += (land.height(this.p.x, this.p.z) - this.p.y) * ease(20, dt); this.still = this.speed < .08 ? this.still + dt : 0;
  }
  pose(dt, dead) {
    const G = this.G, S = this.speed, A = this.actor, want = S > .15 && !this.scoped ? this.head : this.yaw, d = wrap(want - this.bodyYaw); if (S > .15 || Math.abs(d) > .5 || this.scoped) this.bodyYaw += d * ease(this.stance === 'prone' ? 3.5 : 8, dt);
    const clip = dead ? 'die' : this.busy > 0 ? 'fix' : this.stance === 'prone' ? (S > .1 ? 'crawl' : 'prone') : this.stance === 'crouch' ? (S > .15 ? 'crouchwalk' : 'crouchaim') : S < .15 ? 'aim' : S < 2 ? 'aimwalk' : S < 4.6 ? 'jog' : 'sprint';
    const cs = G.cast.clips[clip].speed; A.play(clip, clip === 'prone' || A.a?.c.name === 'prone' ? .4 : .25, 1); A.rate = cs ? S / cs : 1; if (A.root.visible || dead) A.update(dt); A.root.position.copy(this.p); settle(A.root, G.land, this.p.x, this.p.z, this.bodyYaw, this.stance === 'prone' || dead);
  }
  sounds() {
    const s = this.G.sound, S = this.speed; s.loop('steps', this.stance !== 'prone' && S > .3 ? clamp(S / 5, .1, .6) * (this.stance === 'crouch' ? .35 : 1) : 0, clamp(.7 + S * .13, .8, 1.35)); s.loop('crawl', this.stance === 'prone' && S > .1 ? .35 : 0);
    s.loop('heart', this.scoped && this.hold ? .5 : this.hp < 45 && this.hp > 0 ? .55 : 0, this.hp < 45 ? 1.25 : 1); s.loop('wind', .16 + Math.min(.3, U.uWind.value.length() * .035)); s.loop('grass', this.scrub * .12); Object.assign(s.ear, { x: this.p.x, z: this.p.z, yaw: this.yaw });
  }
  /** How unsteady the rifle is now, in radians. Lying down at 200 m it wanders about a hand's width. */
  get wobble() { const st = this.st, base = { stand: .0019, crouch: .0008, prone: .00024 }[this.stance] * (this.stance === 'prone' ? st.prone : 1) * st.sway; return base * (1 + this.pulse * 1.6) * (this.hold ? .12 : this.winded ? 1.8 : 1) * (this.hp < 50 ? 1.4 : 1) * ({ easy: .7, normal: 1, hard: 1.7 }[this.G.opt.level] || 1); }
  place(dt) {
    const G = this.G, c = this.cam, land = G.land; this.eyeY += (EYE[this.stance] - this.eyeY) * ease(6, dt); const t = this.t, w = this.wobble; this.sw = (this.sw ?? w) + (w - (this.sw ?? w)) * ease(6, dt);
    const sx = (Math.sin(t * .83) + .55 * Math.sin(t * 1.71 + 1.3) + .2 * Math.sin(t * 4.3)) * this.sw, sy = (Math.sin(t * 1.13 + .7) * 1.1 + .45 * Math.sin(t * 2.05) + .16 * Math.sin(t * 5.1)) * this.sw;
    const y = this.yaw + (this.scoped ? sx : 0), p = this.pitch + (this.scoped ? sy : 0) + this.kick; this.dir.set(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p));
    if (this.scoped) { c.set(this.p.x + Math.sin(this.yaw) * .3, this.p.y + this.eyeY, this.p.z + Math.cos(this.yaw) * .3); c.y = Math.max(c.y, land.height(c.x, c.z) + .26); return; }
    const low = this.stance === 'prone', tall = G.cam.aspect < 1, dist = low ? 2.3 : tall ? 3.3 : this.stance === 'crouch' ? 2.35 : 2.7, up = this.eyeY + (low ? .62 : .30), side = tall ? .42 : low ? .8 : .72;
    V.set(this.p.x - Math.cos(this.yaw) * side, this.p.y + up, this.p.z + Math.sin(this.yaw) * side); W.copy(this.dir).negate(); const h = G.fort.ray(V, W, dist + .3, { boxes: 1 }), r = G.sc.rayRocks(V, W, dist + .3), D = Math.min(dist, (h ? h.t : 9) - .25, r.t - .2);
    this.camD += (Math.max(.6, D) - this.camD) * ease(D < this.camD ? 20 : 4, dt); c.copy(V).addScaledVector(W, this.camD); c.y = Math.max(c.y, land.height(c.x, c.z) + .3);
  }

  // ---- shooting
  /** The bullet's path for the sight setting now in use. */
  bore() { const el = elevation(this.st.v, this.st.drag, this.zero); V.copy(this.dir); const h = Math.hypot(V.x, V.z), p = Math.atan2(V.y, h) + el; return new THREE.Vector3(V.x / h * Math.cos(p), Math.sin(p), V.z / h * Math.cos(p)); }
  predict(range, wind) { return fly(this.cam, this.bore(), this.st.v, this.st.drag, wind, range); }
  fire() {
    const G = this.G; if (this.cycle > 0 || this.reloading > 0 || this.busy > 0 || this.hp <= 0) return; if (this.ammo <= 0) { this.reload(); return; }
    this.ammo--; this.shots++; this.cycle = 1.15; const s = this.st, d = this.bore(), e = s.moa * .000145, a = Math.random() * 6.283, r = Math.sqrt(-2 * Math.log(1 - Math.random() * .9)) * e, rt = new THREE.Vector3(-d.z, 0, d.x).normalize(), u = new THREE.Vector3().crossVectors(rt, d);
    d.addScaledVector(rt, Math.cos(a) * r).addScaledVector(u, Math.sin(a) * r).normalize(); this.kickV += .36 * s.kick * (this.stance === 'prone' ? .7 : 1); this.trauma = .5 * s.kick; this.flash = 1;
    if (!this.nest || Math.hypot(this.p.x - this.nest.x, this.p.z - this.nest.z) > 16) { this.nest = { x: this.p.x, z: this.p.z }; this.known = 0; } this.known = Math.min(1, this.known + (s.hush && s.quiet ? .02 : s.quiet ? .08 : .2));
    G.shoot(this.cam.clone(), d, s); if (s.quiet) G.sound.play('can', { vol: s.hush ? .5 : .85 }); else { G.sound.play('shot', { vol: 1 }); G.sound.play('echo', { vol: .5, delay: .12 }); }
    if (this.ammo > 0) G.sound.play('bolt', { vol: .5, delay: .36 }); else G.later(.7, () => this.reload());
  }
  reload() { if (this.reloading > 0 || this.ammo >= this.st.n || this.spare <= 0) return; this.reloading = 2.2; this.G.sound.play('bolt', { vol: .5 }); this.G.sound.play('bolt', { vol: .5, delay: 1.5, rate: .92 }); }
  garnish() { if (this.busy > 0 || this.scoped) return; if (this.scrub < .12) { this.G.say('Nothing to cut here. Move next to a shrub or some grass.'); return; } this.busy = 2.2; this.G.sound.play('bush', { vol: .6 }); this.G.sound.play('bush', { vol: .5, delay: 1.1, rate: .85 }); }
  finish() { this.fresh = this.freshShown = 1; this.suit.dress(this.plan, this.G.q.fibres, 1); this.sense(); this.G.say('Fresh plants tied on. They wilt in about four minutes.'); }
  wound(n, from) { if (this.hp <= 0 || this.G.over) return; this.hp -= n * ({ easy: .6, normal: 1, hard: 1.4 }[this.G.opt.level] || 1); this.hitAt = this.t; this.hurt = 1; this.kickV += .2; this.trauma = 1; this.from = { x: from.x, z: from.z }; this.G.sound.play('dirt', { vol: .8 }); if (this.hp <= 0) { this.hp = 0; this.scoped = this.G.input.scoped = false; this.actor.root.visible = true; this.G.end(false, 'You were hit. Move after a few shots, and stay low.'); } }
}
