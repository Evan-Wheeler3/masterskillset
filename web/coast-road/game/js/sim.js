// Riding, traffic and scoring. No graphics here, so it can be tested on its own.
import { curvature, roadSlope, FINISH, HALF } from './world.js';
export const BEND = .82;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const CARS = { suv: { len: 4.6, w: 1.95 }, sedan: { len: 4.95, w: 1.88 }, hatch: { len: 3.7, w: 1.7 } };
const KINDS = ['suv', 'sedan', 'hatch'];

export function createRide(seed = 1, startAt = 0) {
  let r = seed * 7919 + 17; const rnd = () => (r = (Math.imul(r, 1664525) + 1013904223) >>> 0) / 4294967296;
  const g = {
    s: startAt, d: 1.6, v: startAt ? 12 : 7, yaw: 0, lean: 0, slide: 0, slideDir: 1, tuck: 0, time: 0, top: 0, score: 0, combo: 0, comboT: 0,
    passes: 0, state: 'ride', crashT: 0, why: '', cars: [], events: [], shake: 0, nextIn: startAt + 40, nextSame: startAt + 150, id: 0
  };
  const add = (s, dir) => {
    const lane = dir < 0 ? -1.85 : 1.85;
    if (g.cars.some(c => c.dir === dir && Math.abs(c.s - s) < 24)) return;
    if (s > FINISH + 200) return;
    g.cars.push({ id: g.id++, kind: KINDS[Math.floor(rnd() * 3)], tint: Math.floor(rnd() * 5), s, d: lane + (rnd() - .5) * .3, dir, v: dir < 0 ? 12 + rnd() * 4 : 8 + rnd() * 1.5, gap: 9, done: false });
  };
  g.add = add;
  g.step = (dt, input) => {
    if (g.state === 'crash') { g.crashT += dt; g.v = Math.max(0, g.v - 16 * dt); g.s += g.v * dt * .8; moveCars(dt); return; }
    if (g.state === 'done') { g.v = Math.max(0, g.v - 4 * dt); g.s += g.v * dt; g.lean *= 1 - 3 * dt; g.yaw *= 1 - 3 * dt; g.d += (1.6 - g.d) * dt; moveCars(dt); return; }
    g.time += dt;
    const sliding = input.slide && g.v > 3;
    g.slide += ((sliding ? 1 : 0) - g.slide) * Math.min(1, dt * (sliding ? 7 : 5));
    if (!sliding && g.slide < .1 && Math.abs(input.steer) > .2) g.slideDir = Math.sign(input.steer);
    g.tuck += ((input.tuck && !sliding ? 1 : 0) - g.tuck) * Math.min(1, dt * 4);
    // lean follows the stick with a little weight to it; the turn comes from the lean
    const want = clamp(input.steer, -1, 1) * (.66 - .12 * g.tuck);
    g.lean += (want - g.lean) * Math.min(1, dt * 6.5);
    const grip = 1 - .45 * g.slide, turn = 9.81 * Math.tan(g.lean) * grip / Math.max(7, g.v);
    const k = curvature(g.s);
    g.yaw += (turn - k * g.v * BEND) * dt; g.yaw -= g.yaw * dt * (Math.abs(input.steer) < .1 ? .7 : .3); g.yaw = clamp(g.yaw, -.6, .6);
    const off = Math.abs(g.d) > HALF;
    const drag = .0074 - .0042 * g.tuck;
    let a = 9.81 * roadSlope(g.s) * 4.4 - .12 - drag * g.v * g.v - 7.2 * g.slide - (off ? 5.5 : 0) - Math.abs(g.lean) * .5;
    if (g.v < 6 && !sliding) a += 1.8;
    g.v = clamp(g.v + a * dt, 2, 34); g.top = Math.max(g.top, g.v);
    g.s += g.v * Math.cos(g.yaw) * dt / Math.max(.6, 1 - k * g.d); g.d += g.v * Math.sin(g.yaw) * dt;
    g.shake += ((off ? 1 : 0) - g.shake) * Math.min(1, dt * 10);
    if (g.s > g.nextIn) { add(g.s + 230 + rnd() * 30, -1); g.nextIn = g.s + 42 + rnd() * 60; }
    if (g.s > g.nextSame) { add(g.s + 95 + rnd() * 40, 1); g.nextSame = g.s + 130 + rnd() * 90; }
    moveCars(dt);
    for (const c of g.cars) {
      const z = CARS[c.kind], ds = Math.abs(c.s - g.s), gap = Math.abs(c.d - g.d) - z.w / 2 - .24;
      if (ds < z.len / 2 + .35) { c.gap = Math.min(c.gap, gap); if (gap < 0) return crash('You hit a car'); }
      else if (!c.done && c.gap < 9 && c.s < g.s) {
        c.done = true;
        if (c.gap < 1.5) {
          g.combo = Math.min(9, g.combo + 1); g.comboT = 7; g.passes++;
          const close = 1 - c.gap / 1.5, pts = Math.round((40 + 160 * close) * (g.v / 15) * g.combo / 10) * 10;
          g.score += pts; g.events.push({ t: 'pass', pts, combo: g.combo, tight: c.gap < .55, gap: c.gap });
        }
      }
    }
    if (g.comboT > 0 && (g.comboT -= dt) <= 0) g.combo = 0;
    g.score += g.v * dt * (g.tuck > .5 ? 1 : .4);
    if (g.d > 4.55) return crash('You hit the guardrail');
    if (g.d < -5.0) return crash('You ran off the road');
    if (g.s >= FINISH) { g.state = 'done'; g.events.push({ t: 'done' }); }
  };
  function moveCars(dt) {
    for (const c of g.cars) c.s += c.dir * c.v * dt;
    g.cars = g.cars.filter(c => c.s > g.s - 45 && c.s < g.s + 320);
  }
  function crash(why) { g.state = 'crash'; g.crashT = 0; g.why = why; g.events.push({ t: 'crash' }); }
  return g;
}
// Rides by itself: used behind the start screen and for testing.
export function autopilot(g) {
  let goal = 1.7, best = -1e9;
  for (const t of [-3.3, -1.8, -.05, 1.7, 3.35]) {
    let score = -Math.abs(t - 1.7) * .5 - Math.abs(t - g.d) * .7;
    for (const c of g.cars) {
      const rel = g.v - c.dir * c.v, ds = c.s - g.s; if (ds < -4 || ds > 75) continue;
      const free = Math.abs(c.d - t) - CARS[c.kind].w / 2 - .3; if (free < .25) score -= (90 - ds) * .4;
    }
    if (score > best) { best = score; goal = t; }
  }
  const k = curvature(g.s + g.v * .25), yawWant = clamp((goal - g.d) * .11, -.17, .17);
  const need = (k * g.v * BEND + (yawWant - g.yaw) * 4.5) * Math.max(7, g.v) / 9.81;
  return { steer: clamp(Math.atan(need) / .6, -1, 1), tuck: Math.abs(k) < .006 && g.v < 21, slide: g.v > 23 || (Math.abs(g.d) > 3.6 && g.v > 9) };
}
