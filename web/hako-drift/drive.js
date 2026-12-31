// Driving, drifting, scoring and rivals. No graphics, so `node test.mjs` can drive a lap without a screen.
import { STEP } from './track.js';
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export const CARS = [
  { id: 'hako', name: 'Hako 2000', note: 'Holds long slides', top: 62, acc: 13.2, grip: 22, slide: 1.08, swing: 1 },
  { id: 'five', name: 'Bluebox 510', note: 'Light and quick to turn', top: 58, acc: 14.4, grip: 24, slide: 1, swing: 1.25 },
  { id: 'iron', name: 'Iron Mask RS', note: 'Turbo. Fastest on straights', top: 67, acc: 13.6, grip: 21, slide: .96, swing: .88 },
];
const GEARS = [0, 13, 23, 34, 46, 58, 90];

// angle = direction of travel; slip = how far the nose points inside it. heading = angle + slip. Left turns are positive.
export class Car {
  constructor(track, spec, s, d) {
    Object.assign(this, { track, spec, v: 0, slip: 0, slipV: 0, dir: 0, drifting: false, idle: 0, steer: 0, gear: 1, rpm: .15, nitro: .3, boost: false, shift: 0, hit: 0, scrape: 0, events: [], lap: 0 });
    const p = track.at(s, d); this.x = p.x; this.z = p.z; this.y = p.y; this.angle = p.h; this.i = p.i; this.s = s; this.d = d; this.sl = p.sl; this.k = p.k; this.travel = 0;
  }
  get heading() { return this.angle + this.slip; }
  step(dt, inp, assist = true) {
    const c = this.spec, T = this.track; let { v } = this;
    this.steer += clamp(inp.steer - this.steer, -dt * 7, dt * 7); const st = this.steer;
    this.boost = inp.nitro && this.nitro > 0 && v > 5 && inp.gas > .1;
    if (this.boost) this.nitro = Math.max(0, this.nitro - dt / 3.2);
    // engine and brakes
    const top = c.top * (this.boost ? 1.2 : 1), pull = c.acc * (this.boost ? 1.8 : 1) * (this.shift > 0 ? .25 : 1);
    this.shift = Math.max(0, this.shift - dt);
    if (v >= 0) {
      v += inp.gas * pull * Math.max(-.6, 1 - (v / top) ** 1.7) * dt;
      v -= ((inp.gas < .1 ? 2.5 : 0) + (inp.brake > .05 && v > .3 ? inp.brake * (this.drifting ? 7 : 24) : 0) + (inp.hand && !this.drifting ? 7 : 0)) * dt;
      v -= T.sl[this.i] * 6 * dt; if (inp.gas < .05 && v < .4) v = 0;
      if (inp.brake > .3 && v <= .3 && inp.gas < .1) v = -.4;
    } else { v -= (inp.brake > .3 && v > -9 ? 7 : -9) * dt; if (inp.gas > .1) v += 16 * dt; }
    // start a slide: handbrake, or a dab of brake while turning
    if (!this.drifting && v > 12 && Math.abs(st) > .22 && (inp.hand || inp.brake > .25 && Math.abs(st) > .45)) {
      this.drifting = true; this.dir = Math.sign(st); this.idle = 0; this.slipV += -this.dir * 1.5 * c.swing; this.events.push('start');
    }
    let turn;
    if (this.drifting) {
      const into = st * this.dir; let b = -this.slip * this.dir;
      this.idle = Math.abs(st) < .12 && !inp.hand ? this.idle + dt : 0;
      let want = .3 + into * (into > 0 ? .62 : .75) + (inp.hand ? .16 : 0) - (inp.gas < .1 ? .16 : 0) - this.idle * .7;
      want = clamp(want, -.35, 1.02);
      this.slipV += ((-this.dir * want - this.slip) * 30 * c.swing - this.slipV * 8.6) * dt; this.slip += this.slipV * dt; b = -this.slip * this.dir;
      const pullIn = c.slide * (9 + 23 * clamp(b / .75, 0, 1)) * clamp(.5 + .55 * into, .04, 1.05);
      turn = -this.dir * Math.min(pullIn / Math.max(v, 8), 1.7);
      if (assist && T.k[this.i] * -this.dir > 0) turn = lerp(turn, T.k[this.i] * v, .3);   // lean gently on the shape of the corner
      v -= (b > 0 ? b * b * (inp.gas > .5 ? 7.5 : 13) : 0) * dt;
      if (v < 9) this.end();
      else if (b < .06) {
        if (into < -.55 && inp.gas > .4 && v > 16) { this.dir = -this.dir; this.slipV *= 1.15; this.events.push('switch'); }   // flick to the other side
        else this.end();
      }
    } else {
      turn = -st * Math.sign(v || 1) * Math.min(Math.abs(v) / 8, c.grip / Math.max(Math.abs(v), 1), 1.35);
      this.slipV += ((turn * .1 - this.slip) * 60 - this.slipV * 13) * dt; this.slip += this.slipV * dt;
    }
    this.angle += turn * dt; this.x += Math.sin(this.angle) * v * dt; this.z += Math.cos(this.angle) * v * dt; this.v = v; this.turn = turn;
    this.place(dt);
    // gearbox, for the sound and the dial
    const a = Math.abs(this.v); while (this.gear < 6 && a > GEARS[this.gear] * c.top / 62) { this.gear++; this.shift = .16; this.events.push('gear'); }
    while (this.gear > 1 && a < GEARS[this.gear - 1] * c.top / 62 - 4) this.gear--;
    const lo = GEARS[this.gear - 1] * .55, want = clamp((a - lo) / (GEARS[this.gear] * c.top / 62 - lo), .12, 1) + (this.drifting ? .14 : 0);
    this.rpm += (clamp(want, .12, 1.06) - this.rpm) * Math.min(1, dt * 14);
  }
  end() { if (this.drifting) { this.drifting = false; this.idle = 0; this.events.push('end'); } }
  // Keep inside the walls, follow the road's height and count distance.
  place(dt) {
    const T = this.track, q = T.find(this.x, this.z, this.i); this.scrape = 0;
    let ds = q.s - this.s; if (ds > T.len / 2) ds -= T.len; if (ds < -T.len / 2) ds += T.len;
    this.travel += ds; this.s = q.s; this.d = q.d; this.i = q.i;
    const lim = T.half - .95 - Math.abs(Math.sin(this.slip)) * .75;
    if (Math.abs(q.d) > lim) {
      const side = Math.sign(q.d), p = T.at(q.s, side * lim); this.x = p.x; this.z = p.z; this.d = side * lim;
      const back = Math.cos(this.angle - p.h) * this.v < 0, along = p.h + (back !== this.v < 0 ? Math.PI : 0), off = wrap(this.angle - along);
      const out = this.v * Math.sin(this.angle - p.h) * -side;            // speed into the wall
      if (out > 0) {
        this.angle = along - off * .12; this.v *= 1 - clamp(out / Math.max(Math.abs(this.v), 1) * .75, 0, .6); this.wall = side;
        if (out > 8.5) { this.events.push('crash'); this.hit = Math.min(1, out / 22); this.slip *= .4; this.end(); }
        else if (out > 1.2) { this.events.push('tap'); this.hit = .25; }
      }
      this.scrape = Math.min(1, Math.abs(this.v) / 30); this.v -= this.v * .35 * dt;
    }
    const p = T.at(this.s); this.y = p.y; this.sl = p.sl; this.k = p.k;
  }
}

// Points build while sliding and are banked when you straighten up. A crash loses them.
export class Score {
  constructor() { Object.assign(this, { total: 0, chain: 0, mult: 1, best: 0, wait: 0, time: 0, call: '', callT: 0, lost: false, near: 0 }); }
  say(t, pts = 0) { this.call = t; this.callT = 1.3; this.chain += pts; }
  step(dt, car) {
    this.callT = Math.max(0, this.callT - dt);
    for (const e of car.events) {
      if (e === 'switch') { this.mult = Math.min(8, this.mult + 1); this.say('Manji switch', 400); }
      else if (e === 'tap' && car.drifting && this.wait <= 0 && this.near <= 0) { this.near = 1.5; this.say('Wall tap', 300); }
      else if (e === 'crash' && this.chain > 0) { this.chain = 0; this.mult = 1; this.time = 0; this.lost = true; this.say('Points lost'); }
    }
    this.near -= dt; const b = Math.abs(car.slip);
    if (car.drifting && b > .16) {
      const edge = car.track.half - Math.abs(car.d) < 2.6 && Math.sign(car.d) === -car.dir ? 1.6 : 1;   // tail near the outside wall
      this.lost = false; this.wait = 1.25; this.time += dt; this.chain += b * car.v * 14 * edge * dt; this.edge = edge > 1;
      const m = 1 + Math.floor(this.time / 2.2); if (m > this.mult) this.mult = Math.min(8, m);
      car.nitro = Math.min(1, car.nitro + b * dt * .22);
    } else {
      this.edge = false;
      if (this.chain > 0 && (this.wait -= dt) <= 0) {
        const got = Math.round(this.chain * this.mult); this.total += got; this.best = Math.max(this.best, got);
        this.call = got > 12000 ? 'Drift king' : got > 6000 ? 'Unreal' : got > 3000 ? 'Smooth' : got > 1000 ? 'Nice slide' : ''; this.callT = this.call ? 1.6 : 0; this.banked = got;
        this.chain = 0; this.mult = 1; this.time = 0;
      }
    }
  }
}

// Rivals and traffic run on the course's own coordinates.
export class Rival {
  constructor(track, s, d, o = {}) { Object.assign(this, { track, s, d, v: 0, slip: 0, travel: 0, lane: d, skill: 1, traffic: false, scrape: 0, bump: 0 }, o); this.p = track.at(s, d); this.heading = this.p.h; }
  step(dt, others, lead) {
    const T = this.track, i = this.p.i, look = T.at(this.s + 18), kk = look.k;
    let want = this.traffic ? this.cruise : T.vmax[(i + 3) % T.N] * this.skill * clamp(1 + (lead - this.travel) * .0008, .92, 1.1), line = this.traffic ? this.lane : clamp(-kk * 130, -1, 1) * T.half * .5 + this.lane * .5;
    for (const o of others) if (o !== this) {
      let g = o.s - this.s; if (g < -T.len / 2) g += T.len; if (g > T.len / 2) g -= T.len;
      if (g > 0 && g < 16 && Math.abs(o.d - this.d) < 2.3) { if (this.traffic) want = Math.min(want, o.v); else line += (this.d >= o.d ? 1 : -1) * 3.4; if (g < 6) want = Math.min(want, o.v); }
    }
    this.v += clamp(want - this.v, -17 * dt, (this.traffic ? 5 : 12.4 * (1 - (this.v / 74) ** 2)) * dt);
    this.bump *= Math.exp(-dt * 3);
    const lim = T.half - 1.2, od = this.d; this.d = clamp(this.d + clamp((line - this.d) * 1.6, -5, 5) * dt + this.bump * dt, -lim, lim);
    this.s = (this.s + this.v * dt) % T.len; this.travel += this.v * dt; T.at(this.s, this.d, this.p);
    const b = this.traffic ? 0 : clamp(this.p.k * this.v * this.v / 27, -1, 1) * .62; this.slip += (Math.abs(b) > .2 ? b - this.slip : -this.slip) * Math.min(1, dt * 3.2);
    this.drifting = Math.abs(this.slip) > .2; this.heading = this.p.h + this.slip - (this.d - od) / Math.max(this.v * dt, .01) * .6; this.x = this.p.x; this.y = this.p.y; this.z = this.p.z; this.sl = this.p.sl;
  }
}

// Push the player and a rival apart. Returns how hard they touched.
export function touch(car, r) {
  const fx = Math.sin(car.heading), fz = Math.cos(car.heading), dx = r.x - car.x, dz = r.z - car.z, f = dx * fx + dz * fz, l = -dx * fz + dz * fx;
  if (Math.abs(f) > 4.1 || Math.abs(l) > 1.75) return 0;
  const rel = car.v - r.v;
  if (4.1 - Math.abs(f) < (1.75 - Math.abs(l)) * 1.6) {
    const m = 4.1 - Math.abs(f), sg = Math.sign(f); car.x -= fx * m * sg; car.z -= fz * m * sg;
    if (rel * sg > 0) { car.v -= rel * .55; r.v += rel * .4; return Math.abs(rel); } return 0;
  }
  const m = 1.75 - Math.abs(l), sg = Math.sign(l) || 1; car.x += fz * m * .6 * sg; car.z -= fx * m * .6 * sg; r.bump += sg * 3.5; return 2.2;
}
export { STEP };
