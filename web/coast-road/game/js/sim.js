// Riding, traffic and scoring. No graphics here, so it can be tested on its own.
import { curvature, roadSlope, roadY, height, place, FINISH, HALF } from './world.js';
export const BEND = .82;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// axle = wheel distance from the middle, half = half the width with mirrors,
// top = the roof line from the back bumper to the front one, measured from the real car shapes
export const CARS = {
  suv: { len: 4.6, w: 1.95, half: 1.08, axle: 1.40, top: [1.4, 1.66, 1.67, 1.67, 1.67, 1.67, 1.67, 1.67, 1.67, 1.67, 1.67, 1.65, 1.57, 1.38, 1.27, 1.26, 1.26, 1.25, 1.22, 1.13] },
  sedan: { len: 4.95, w: 1.88, half: .99, axle: 1.47, top: [1.02, 1.06, 1.16, 1.25, 1.33, 1.37, 1.4, 1.41, 1.42, 1.42, 1.41, 1.37, 1.31, 1.19, 1.07, 1, .98, .95, .91, .85] },
  hatch: { len: 3.7, w: 1.7, half: .94, axle: 1.18, top: [1.19, 1.39, 1.57, 1.57, 1.58, 1.59, 1.6, 1.61, 1.61, 1.61, 1.6, 1.58, 1.55, 1.45, 1.34, 1.24, 1.18, 1.1, 1.04, .98] }
};
const roof = (z, f) => { const u = clamp((f / z.len + .5) * 20 - .5, 0, 19), i = Math.min(18, u | 0); return z.top[i] + (z.top[i + 1] - z.top[i]) * (u - i); };
export const RAIL = 4.62;
export const crown = d => .055 * (1 - Math.min(1, (d / 4.05) ** 2));
// ground height next to and on the road, measured from the road's own level
export const ground = (s, d) => { if (Math.abs(d) < 4.1) return crown(d); const [x, z] = place(s, d); return height(x, z) - roadY(s); };
const KINDS = ['suv', 'sedan', 'hatch'];

export function createRide(seed = 1, startAt = 0) {
  let r = seed * 7919 + 17; const rnd = () => (r = (Math.imul(r, 1664525) + 1013904223) >>> 0) / 4294967296;
  const g = {
    s: startAt, d: 1.6, v: startAt ? 12 : 7, yaw: 0, lean: 0, slide: 0, commit: 0, swing: 0, slideDir: -1, tuck: 0, time: 0, top: 0, score: 0, combo: 0, comboT: 0,
    passes: 0, state: 'ride', crashT: 0, why: '', balance: 1, off: false, body: null, board: null, grind: 0, cars: [], events: [], shake: 0, nextIn: startAt + 40, nextSame: startAt + 150, id: 0
  };
  const add = (s, dir) => {
    const lane = dir < 0 ? -1.85 : 1.85;
    if (g.cars.some(c => c.dir === dir && Math.abs(c.s - s) < 24)) return;
    if (s > FINISH + 200) return;
    g.cars.push({ id: g.id++, kind: KINDS[Math.floor(rnd() * 3)], tint: Math.floor(rnd() * 5), s, d: lane + (rnd() - .5) * .3, dir, v: dir < 0 ? 12 + rnd() * 4 : 8 + rnd() * 1.5, gap: 9, done: false });
  };
  g.add = add;
  g.step = (dt, input) => {
    if (g.state === 'crash') { g.crashT += dt; tumble(dt); moveCars(dt); return; }
    if (g.state === 'done') { g.v = Math.max(0, g.v - 4 * dt); g.s += g.v * dt; g.lean *= 1 - 3 * dt; g.yaw *= 1 - 3 * dt; g.d += (1.6 - g.d) * dt; moveCars(dt); return; }
    g.time += dt;
    // The longer the slide is held, the further the board turns sideways and the harder the wheels grind.
    const sliding = input.slide && g.v > .4;
    // Steering picks the side: the nose swings the way you steer, so one way you face downhill and the other
    // way your back does. Steer hard the other way in mid-slide and the board swings across. With no steering,
    // the slide goes the way you already lean, or else onto your heels.
    const heel = input.goofy ? 1 : -1;
    if (sliding) {
      if (g.commit < .06) g.slideDir = Math.abs(input.steer) > .12 ? Math.sign(input.steer) : Math.abs(g.lean) > .06 ? Math.sign(g.lean) : heel;
      else if (Math.abs(input.steer) > .35) g.slideDir = Math.sign(input.steer);
    }
    if (g.commit < .02) g.swing = g.slideDir; else g.swing += clamp(g.slideDir - g.swing, -5.5 * dt, 5.5 * dt);
    g.commit += sliding ? (1 - g.commit) * Math.min(1, dt * (1.1 + 1.5 * g.commit)) : -g.commit * Math.min(1, dt * 4.5);
    g.slide = g.commit * Math.abs(g.swing);
    g.grind = g.slide > .06 ? g.grind + dt : Math.max(0, g.grind - dt * 2);
    g.tuck += ((input.tuck && !sliding ? 1 : 0) - g.tuck) * Math.min(1, dt * 5);
    // lean follows the stick with a little weight to it; the turn comes from the lean
    const want = clamp(input.steer, -1, 1) * (.66 - .12 * g.tuck);
    g.lean += (want - g.lean) * Math.min(1, dt * 6.5);
    const grip = 1 - .5 * g.slide, turn = 9.81 * Math.tan(g.lean) * grip / Math.max(7, g.v);
    const k = curvature(g.s);
    g.yaw += (turn - k * g.v * BEND) * dt; g.yaw -= g.yaw * dt * (Math.abs(input.steer) < .1 ? .7 : .3); g.yaw = clamp(g.yaw, -.6, .6);
    const off = g.off = Math.abs(g.d) > HALF;
    // wheels at an angle: friction grows with the angle, chatters a little, and eases as the wheels heat up
    const bite = Math.sin(g.slide * 1.36), chatter = 1 + .16 * Math.sin(g.time * 47) * Math.sin(g.time * 19);
    const rub = 7.6 * bite ** 1.25 * chatter * (1 - .16 * Math.min(1, g.grind / 3)) * Math.min(1, g.v / 1.5);
    const drag = .0078 - .0049 * g.tuck;
    let a = 9.81 * roadSlope(g.s) * 5 - .12 + 1.1 * g.tuck - drag * g.v * g.v - rub - (off ? 4.2 : 0) - Math.abs(g.lean) * .5;
    if (g.v < 6 && !sliding) a += 1.8;
    g.v = clamp(g.v + a * dt, sliding ? 0 : 1, 34); g.top = Math.max(g.top, g.v);
    // balance: loose gravel throws the board around, and so does wrenching the steering in a fast slide
    if (off) g.balance -= dt * (.22 + g.v * .042 + g.slide * .8);
    else if (g.slide > .8 && Math.abs(input.steer) > .85 && g.v > 19) g.balance -= dt * .3;
    else g.balance = Math.min(1, g.balance + dt * .7);
    g.s += g.v * Math.cos(g.yaw) * dt / Math.max(.6, 1 - k * g.d); g.d += g.v * Math.sin(g.yaw) * dt;
    g.shake += ((off ? 1 : 0) - g.shake) * Math.min(1, dt * 10);
    if (g.s > g.nextIn) { add(g.s + 230 + rnd() * 30, -1); g.nextIn = g.s + 42 + rnd() * 60; }
    if (g.s > g.nextSame) { add(g.s + 95 + rnd() * 40, 1); g.nextSame = g.s + 130 + rnd() * 90; }
    moveCars(dt);
    for (const c of g.cars) { // an oncoming driver leans on the horn when you are in the way
      const ahead = c.s - g.s; if (c.dir < 0 && !c.horn && ahead > 8 && ahead < (g.v + c.v) * 2.1 && Math.abs(c.d - g.d) < CARS[c.kind].w / 2 + .45) { c.horn = true; g.events.push({ t: 'horn', dist: ahead, kind: c.kind, rate: 340 / (340 - g.v - c.v), side: (c.d - g.d) / 4 }); }
    }
    for (const c of g.cars) {
      const z = CARS[c.kind], ds = Math.abs(c.s - g.s), gap = Math.abs(c.d - g.d) - z.w / 2 - .24;
      if (ds < z.len / 2 + .35) { c.gap = Math.min(c.gap, gap); if (gap < 0) { c.hit = true; return crash('You hit a car', c); } }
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
    if (g.balance <= 0) return crash(off ? 'You lost it in the gravel' : 'You slid out');
    if (g.d > RAIL - .12) {
      const into = g.v * Math.sin(g.yaw);
      if (into > 1.9) return crash('You hit the guardrail');
      // a shallow touch only scrapes: you bounce off, wobble and lose speed
      g.d = RAIL - .13; g.yaw = -Math.abs(g.yaw) * .5 - .03; g.v *= .93; g.balance -= .22; g.events.push({ t: 'scrape', f: into });
    }
    if (g.d < -6.2) return crash('You ran off the road');
    if (g.s >= FINISH) { g.state = 'done'; g.events.push({ t: 'done' }); }
  };
  function moveCars(dt) {
    for (const c of g.cars) {
      if (g.state === 'crash') { // drivers brake for someone lying on the road
        const gap = (g.body.s - c.s) * c.dir - CARS[c.kind].len / 2;
        if (c.hit) c.v = Math.max(0, c.v - 10 * dt); else if (gap > 0) c.v = Math.max(0, Math.min(c.v, Math.sqrt(2 * 7.5 * Math.max(0, gap - 5))));
      }
      c.s += c.dir * c.v * dt;
    }
    g.cars = g.cars.filter(c => c.s > g.s - 45 && c.s < g.s + 320);
  }
  // From here on the rider and the board are two loose bodies. s, d, h: along, across and above the road.
  function crash(why, car) {
    const c = Math.cos(g.yaw), n = Math.sin(g.yaw), kick = g.v / 15; g.state = 'crash'; g.crashT = 0; g.why = why;
    const body = g.body = { s: g.s - .5, d: g.d, h: 1.3 - .45 * g.tuck - .3 * g.slide, vs: g.v * c, vd: g.v * n, vh: .5, r: .32, bounce: .18, mu: .62, pitch: 0, roll: 0, yaw: 0, wp: 0, wr: 0, wy: 0, touch: 0, hits: 0 };
    const board = g.board = { s: g.s, d: g.d, h: .06, vs: g.v * c, vd: g.v * n, vh: .4, r: .07, bounce: .35, mu: .16, pitch: 0, roll: 0, yaw: 0, wp: 0, wr: 0, wy: 0, touch: 0 };
    const side = Math.sign(g.lean || g.d || 1);
    if (car) { board.vs = car.dir * car.v * .6; board.vd += Math.sign(g.d - car.d || 1) * 2.4; board.vh = 2.2; board.wy = 7 * side; board.wr = 5; body.vh = 1.7; body.wp = -1.6; }
    else if (why.includes('guardrail')) {
      const over = body.vd > 4.2; board.vd = -body.vd * .55; board.vs *= .8; board.wy = 9; board.vh = 1.6; board.wr = 3;
      if (over) { body.vh = 3; body.wp = -3.6; body.vd *= .7; } else { body.vd = -body.vd * .3 - .5; body.vs *= .82; body.vh = 1.3; body.wr = -2.6; body.wy = -1.2; }
    } else if (g.off) { board.vs *= .55; board.wy = 5 * side; board.wr = 2.5 * side; body.vh = 1.1; body.wp = -2.4 * Math.min(1.3, kick); body.wr = 1.4 * side; body.vd -= side * .6; }
    else { board.vd += side * 2.5; board.wy = -6 * side; body.wr = 2.2 * side; body.vh = .3; }
    g.events.push({ t: 'crash', f: g.v, car: !!car, rail: why.includes('guardrail'), gravel: g.off });
  }
  function tumble(dt) {
    const cap = (v, m) => clamp(v, -m, m);
    for (const b of [g.body, g.board]) {
      const isBody = b === g.body, k = curvature(b.s);
      b.vh -= 9.81 * dt; b.vd -= k * b.vs * b.vs * dt;
      b.s += b.vs * dt / Math.max(.6, 1 - k * b.d); b.d += b.vd * dt; b.h += b.vh * dt; b.touch = 0;
      const thud = f => { if (f > 1.2) g.events.push({ t: 'thud', f, body: isBody, gravel: Math.abs(b.d) > HALF, s: b.s, d: b.d, h: b.h }); };
      // cars: solid from the road up to their real roof line
      for (const c of g.cars) {
        const z = CARS[c.kind], f = (b.s - c.s) * c.dir, w = b.d - c.d, X = z.len / 2 + b.r - Math.abs(f), W = z.half + b.r - Math.abs(w); if (X <= 0 || W <= 0) continue;
        const H = Math.max(roof(z, f - b.r * .6), roof(z, f), roof(z, f + b.r * .6)), Q = H + b.r - b.h; if (Q <= 0) continue;
        const rel = b.vs - c.dir * c.v, go = Math.sign(rel * c.dir) || 1; c.hit = true;
        if (Q < Math.min(X, W) || Q < .42 * Math.min(1, W / .3)) { // on top: up the windscreen, along the roof and off the far end
          const climb = Math.abs(rel) * Math.max(0, roof(z, f + go * .3) - roof(z, f)) / .3; b.h += Q; b.touch = 1;
          if (climb > 3 && !b.glass) { b.glass = 1; thud(climb); b.vs -= rel * .4; b.vh = Math.max(b.vh, Math.min(3.6, climb * .35)); }
          if (b.vh < 0) { thud(-b.vh); b.vh *= -.12; }
          const now = b.vs - c.dir * c.v; b.vs -= Math.sign(now) * Math.min(Math.abs(now), 3.4 * dt); b.vd += Math.sign(w || 1) * 1.2 * dt;
        } else if (X < W) { // nose or tail: thrown up and carried along ahead of the bumper
          const o = Math.sign(b.s - c.s) || 1; b.s += o * X;
          if (rel * o < 0) { const f = Math.abs(rel); thud(f); b.vs = c.dir * c.v + o * f * .12; b.vh = Math.max(b.vh, Math.min(isBody ? 3.8 : 2, f * .2)); if (!isBody) { b.wy = 5; b.wr = 4; } else if (!b.hits++) { b.wp = -Math.min(3.4, f * .16); b.wr = Math.sign(w || 1) * Math.min(1, f * .05); } }
        } else { // down the side
          const o = Math.sign(w) || 1; b.d += o * W;
          if (b.vd * o < 1) { thud(Math.abs(b.vd)); b.vd = o * Math.max(1.2, Math.abs(b.vd) * .3); b.vs -= rel * .2; if (!isBody) b.wy = 6 * o; else if (!b.hits++) { b.wr = o * 1.8; b.wy = o * .5; } }
        }
      }
      // the guardrail: solid up to 74 cm
      if (b.s > 6 && b.s < 1300) {
        const w = b.d - 4.82, e = Math.sign(w) || -1, side = b.r + .06 - Math.abs(w), over = .74 + b.r - b.h;
        if (side > 0 && over > 0) {
          if (over < side) { b.h += over; b.touch = 1; if (b.vh < 0) { thud(-b.vh); b.vh *= -.15; } b.vd += (Math.abs(b.vd) > .3 ? Math.sign(b.vd) : e) * 4 * dt; }
          else { b.d += e * side; if (b.vd * e < 0) { const f = Math.abs(b.vd); thud(f); if (f > .5) g.events.push({ t: 'scrape', f, s: b.s, d: b.d, h: b.h }); b.vd *= -.3; b.vs *= .9; if (!isBody) b.wy += e * f * -.5; } }
        }
      }
      // the ground
      const y = ground(b.s, b.d), under = y + b.r - b.h;
      if (under > 0) {
        const tilt = (ground(b.s, b.d + .3) - ground(b.s, b.d - .3)) / .6; b.h += under; b.touch = 1;
        const vn = b.vh - tilt * b.vd; if (vn < 0) { thud(-vn); b.vh -= vn * (1 + (vn < -1 ? b.bounce : 0)); }
        const soft = Math.abs(b.d) > HALF ? (isBody ? 1.35 : 4) : 1, v = Math.hypot(b.vs, b.vd), slow = Math.min(v, b.mu * soft * 9.81 * dt);
        if (v > 0) { b.vs -= b.vs / v * slow; b.vd -= b.vd / v * slow; }
        if (Math.abs(b.d) > 4.1) b.vd -= cap(tilt, 3) * 4 * dt;
        // past the shoulder, long grass and scrub catch hold
        if (Math.abs(b.d) > 5.3) { const e = Math.exp(-dt * 3.2); b.vs *= e; b.vd *= e; }
        if (!isBody) { const e = Math.exp(-dt * 1.2); b.wp *= e; b.wr *= e; b.wy *= e; }
      }
      const m = isBody ? 4 : 12; b.wp = cap(b.wp, m); b.wr = cap(b.wr, m); b.wy = cap(b.wy, m);
    }
    // The body turns freely until it first lands. Then it finishes the roll it is in and eases onto one side:
    // the pull is damped just enough never to swing back, so the view cannot flop about.
    const b = g.body, v = Math.hypot(b.vs, b.vd), T = Math.PI * 2; g.v = v; g.s = Math.max(0, b.s); b.still = v < .5 && b.touch ? (b.still || 0) + dt : 0;
    if (b.touch && g.crashT > .08 && !b.rest) { const near = (a, w) => Math.round((a + cap(w * .35, 1.6)) / T) * T, p = near(b.pitch, b.wp), q = near(b.roll, b.wr); b.rest = { p: p + .06, q: q + ((Math.abs(b.wr) > .3 ? b.wr : g.lean || 1) >= 0 ? 1 : -1) * .95 }; }
    if (b.rest) { const w = 4.2; b.wp += ((b.rest.p - b.pitch) * w * w - 2 * w * b.wp) * dt; b.wr += ((b.rest.q - b.roll) * w * w - 2 * w * b.wr) * dt; b.wy -= b.wy * 3 * dt; }
    for (const o of [b, g.board]) { o.pitch += o.wp * dt; o.roll += o.wr * dt; o.yaw += o.wy * dt; }
    const w = g.board; if (w.touch) { const T = Math.PI, e = Math.min(1, dt * 7); w.roll += (Math.round(w.roll / T) * T - w.roll) * e; w.pitch += (0 - w.pitch) * e; }
  }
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
  return { steer: clamp(Math.atan(need) / .6, -1, 1), tuck: Math.abs(k) < .006 && g.v < 24, slide: g.v > 16 && g.v ** 2 * Math.max(Math.abs(curvature(g.s + g.v * .7)), Math.abs(k)) > 5.2 };
}
