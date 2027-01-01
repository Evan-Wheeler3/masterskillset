// Driving, traffic and fares, without the picture. Same seed and same input give the same shift, which is what makes it testable.
import { AX, SZ, AVE, ST, I0, I1, J0, J1, AVES, aveDir, stDir, lightAt, wall, onWalk, spot, nearest, route, pathLength, random, streetName } from './city.js';
export const RULES = { top: 27, push: 6.2, brake: 13, coast: .9, turn: .62, grip: 7.5, wetGrip: 4.2, base: 3, perMile: 3.5, perMinute: .7, hails: 4, reach: 9, stopped: 1.6, board: 1.6, cars: 34, near: 250 };
// Who gets in. likes: what earns the tip
export const RIDERS = [
  { name: 'Renata', likes: 'fast', in: 'My train leaves in ten minutes. Please, just go.', out: 'You are a magician. Keep it.' }, { name: 'Mr. Okafor', likes: 'smooth', in: 'No rush tonight. I like watching the lights.', out: 'Smoothest ride I have had all year.' },
  { name: 'Dez', likes: 'radio', in: 'Oh, leave the radio on. Please.', out: 'Good ears. Good cab.' }, { name: 'Paulette', likes: 'fast', in: 'Curtain is at eight. I am in the show.', out: 'If I make my entrance, it is because of you.' },
  { name: 'Ivan', likes: 'smooth', in: 'There is a cake on my knees. Three layers.', out: 'Not one candle fell. Thank you.' }, { name: 'June', likes: 'radio', in: 'Long shift. Put something slow on?', out: 'I almost asked you to go round again.' },
  { name: 'Theo', likes: 'fast', in: 'She said she would wait fifteen minutes. That was twelve ago.', out: 'I can see her. She waited!' }, { name: 'Ms. Alvarez', likes: 'smooth', in: 'I am grading papers back here, so easy on the turns.', out: 'A plus. I mean it.' },
  { name: 'Cole', likes: 'radio', in: 'I play bass. What are we listening to?', out: 'Come by the club some night. I will get you in.' }, { name: 'Hana', likes: 'smooth', in: 'First night in New York. Is it always like this?', out: 'I am going to remember this ride.' },
];
const PLACES = ['a walk-up', 'the jazz club', 'an all-night deli', 'the hotel', 'the cigar lounge', 'the theater', 'a corner bar', 'the hospital', 'home'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export class Shift {
  constructor(seed = 1, { money = 0, wet = 1 } = {}) {
    this.rnd = random(seed); this.time = 0; this.money = money; this.rides = 0; this.wet = wet; this.radio = true; this.did = [];
    this.me = { x: -1.8, z: 2.5 * SZ, a: 0, v: 0, side: 0, steer: 0, lean: 0, dive: 0, y: 0, brake: false, back: false }; this.fare = null; this.hails = []; this.cars = []; this.nextId = 1; this.path = []; this.look = 0;
    for (let i = 0; i < RULES.hails; i++) this.hails.push(this.newHail(i === 0)); for (let i = 0; i < RULES.cars; i++) this.cars.push(this.newCar({}, true));
  }
  // ---- People waiting at the kerb
  newHail(close) {
    const m = this.me, r = this.rnd; for (let n = 0; ; n++) {
      const along = r() < .62 ? 'ave' : 'st', dist = close ? 60 + r() * 60 : 90 + r() * 330, p = close ? nearest(m.x, m.z + dist) : nearest(clamp(m.x + (r() * 2 - 1) * dist * 1.2, I0 * AX, I1 * AX), clamp(m.z + (r() * 2 - 1) * dist, J0 * SZ, J1 * SZ)); if (!close && p.along !== along && n < 30) continue;
      p.at = p.along === 'ave' ? clamp(p.at, 20, SZ - 20) : clamp(p.at, 28, AX - 28); const side = close ? 1 : r() < .5 ? 1 : -1, s = spot(p, side); if (Math.hypot(s.x - m.x, s.z - m.z) < 45 && n < 40 || this.hails.some(h => h && Math.hypot(h.x - s.x, h.z - s.z) < 50) && n < 40) continue;
      const walk = .9, x = s.x + (p.along === 'ave' ? side * walk : 0), z = s.z + (p.along === 'st' ? side * walk : 0); return { ...p, side, x, z, rider: RIDERS[r() * RIDERS.length | 0], look: r(), id: this.nextId++ };
    }
  }
  newGoal(from) {
    const r = this.rnd; for (let n = 0; ; n++) { const ang = r() * 6.283, far = 420 + r() * 620, p = nearest(clamp(from.x + Math.cos(ang) * far, I0 * AX, I1 * AX), clamp(from.z + Math.sin(ang) * far, J0 * SZ, J1 * SZ)); p.at = p.along === 'ave' ? clamp(p.at, 20, SZ - 20) : clamp(p.at, 28, AX - 28); const g = spot(p); if (Math.abs(g.x - from.x) + Math.abs(g.z - from.z) < 380 && n < 60) continue; p.side = r() < .5 ? 1 : -1; return p; }
  }
  // ---- Traffic. A car keeps to one line; at a corner it may swing onto the next street
  newCar(c, first) {
    const r = this.rnd, m = this.me; for (let n = 0; n < 60; n++) {
      const ave = r() < .68, x0 = Math.round(m.x / AX), z0 = Math.round(m.z / SZ); let i, j, lane, dir, x, z;
      if (ave) { i = clamp(x0 + (r() * 3 | 0) - 1, I0, I1); dir = aveDir(i); lane = [-5.3, -1.8, 1.8, 5.3][r() * 4 | 0]; x = i * AX + lane; z = clamp(m.z + (r() * 2 - 1) * RULES.near, J0 * SZ, J1 * SZ); } else { j = clamp(z0 + (r() * 7 | 0) - 3, J0, J1); dir = stDir(j); lane = [-1.7, 1.7][r() * 2 | 0]; z = j * SZ + lane; x = clamp(m.x + (r() * 2 - 1) * RULES.near, I0 * AX, I1 * AX); }
      const d = Math.hypot(x - m.x, z - m.z); if (d < (first ? 24 : 130) || d > RULES.near || this.cars.some(o => o !== c && Math.hypot(o.x - x, o.z - z) < 11)) continue;
      const taxi = r() < .3; return Object.assign(c, { ave, i, j, lane, dir, x, z, a: ave ? (dir > 0 ? 0 : Math.PI) : dir * Math.PI / 2, v: 7, want: 9 + r() * 5, type: r() < (taxi ? .55 : .5) ? 0 : r() < .8 ? 1 : 2, taxi, color: r(), id: this.nextId++, stop: 0, swing: null, brake: false, chosen: null, px: x, pz: z });
    } return Object.assign(c, { x: m.x, z: m.z + 9999, v: 0, want: 0, ave: true, i: 0, dir: 1, a: 0, lane: 0, type: 0, color: 0, px: m.x, pz: m.z + 9999, stop: 0 });
  }
  moveCar(c, dt) {
    const m = this.me, r = this.rnd; if (Math.hypot(c.x - m.x, c.z - m.z) > RULES.near + 30) { this.newCar(c); return; } if (c.stop > 0) { c.stop -= dt; c.v = 0; c.brake = true; return; }
    if (c.swing) { const s = c.swing; s.t += Math.max(3, c.v) * dt / s.len; const t = Math.min(1, s.t), u = 1 - t, x = u * u * s.x0 + 2 * u * t * s.x1 + t * t * s.x2, z = u * u * s.z0 + 2 * u * t * s.z1 + t * t * s.z2; if (Math.hypot(x - m.x, z - m.z) < 4.2) { s.t -= Math.max(3, c.v) * dt / s.len; c.v = 0; return; } c.a += turnTo(c.a, Math.atan2(x - c.x, z - c.z)) * Math.min(1, dt * 9); c.x = x; c.z = z; c.v += (6 - c.v) * dt * 2; if (t === 1) { Object.assign(c, s.to); c.a = c.ave ? (c.dir > 0 ? 0 : Math.PI) : c.dir * Math.PI / 2; c.swing = null; c.chosen = null; } return; }
    const k = c.ave ? 'z' : 'x', o = c.ave ? 'x' : 'z', step = c.ave ? SZ : AX, half = c.ave ? ST : AVE, next = c.dir > 0 ? Math.ceil((c[k] + .01) / step) : Math.floor((c[k] - .01) / step), line = next * step - c.dir * (half + 5.6), toLine = (line - c[k]) * c.dir; let want = c.want;
    const see = (x, z, v, len) => { const f = ((c.ave ? z : x) - c[k]) * c.dir, s = Math.abs((c.ave ? x : z) - c[o]); if (f > 0 && f < 26 && s < 1.9) want = Math.min(want, f < len + 2 ? 0 : v + (f - len - 2) * .7); }; for (const q of this.cars) if (q !== c) see(q.x, q.z, q.ave === c.ave && q.dir === c.dir ? q.v : 0, 4.6); see(m.x, m.z, Math.max(0, m.v * (c.ave ? Math.cos(m.a) : Math.sin(m.a)) * c.dir), 5.2);
    const L = c.ave ? lightAt(c.i, next, this.time) : lightAt(next, c.j, this.time), red = c.ave ? L.ave : L.st; if (red && toLine > -.5 && toLine < 30 && (red === 2 || toLine > 9)) want = Math.min(want, toLine < .8 ? 0 : toLine * .75);
    if (c.chosen !== next && toLine < 2 && toLine > -4) { c.chosen = next; const lim = c.ave ? next <= J0 || next >= J1 : next <= I0 || next >= I1, go = c.ave ? stDir(next) : aveDir(next), ok = c.ave ? next >= J0 && next <= J1 : next >= I0 && next <= I1;
      // Turn only from the lane on that side
      const right = c.ave ? -c.dir : c.dir, side = Math.sign(c.lane), fits = side === go || !c.ave && Math.abs(c.lane) < 2 && side === go; if (ok && (lim || fits && r() < .3)) { const lane = c.ave ? (c.dir > 0 ? -1.7 : 1.7) : (c.dir > 0 ? -5.3 : 5.3), px = c.ave ? c.x : next * AX + lane, pz = c.ave ? next * SZ + lane : c.z, ex = c.ave ? c.x + go * 13 : px, ez = c.ave ? pz : c.z + go * 11; c.swing = { t: 0, x0: c.x, z0: c.z, x1: px, z1: pz, x2: ex, z2: ez, len: Math.hypot(px - c.x, pz - c.z) + Math.hypot(ex - px, ez - pz), to: c.ave ? { ave: false, j: next, dir: go, lane } : { ave: true, i: next, dir: go, lane } }; } else if (lim) { this.newCar(c); return; } }
    const was = c.v; c.v += clamp(want - c.v, -9 * dt, 3.2 * dt); if (want === 0 && c.v < .3) c.v = 0; c.brake = c.v < was - .5 * dt || c.v < .3; c[k] += c.v * c.dir * dt; c[o] += ((c.ave ? c.i * AX : c.j * SZ) + c.lane - c[o]) * Math.min(1, dt * 1.5);
  }
  // ---- The cab. x steers (right is 1), y is gas (1) and brake or reverse (-1)
  drive(dt, { x, y, hand }) {
    const m = this.me, R = RULES, grip = R.grip + (R.wetGrip - R.grip) * this.wet; m.steer += (x - m.steer) * Math.min(1, dt * 7); const was = m.v;
    m.brake = false; m.back = false; if (hand) { m.v -= Math.sign(m.v) * Math.min(Math.abs(m.v), 9 * dt); m.brake = true; } else if (y > 0) m.v += (m.v < 0 ? R.brake : R.push * (1 - (Math.max(0, m.v) / R.top) ** 1.6)) * y * dt; else if (y < 0) { if (m.v > .4) { m.v = Math.max(0, m.v + R.brake * y * dt); m.brake = true; } else { m.v = Math.max(-6, m.v + 4 * y * dt); m.back = true; } } else m.v -= Math.sign(m.v) * Math.min(Math.abs(m.v), (R.coast + Math.abs(m.v) * .07) * dt);
    const sp = Math.abs(m.v), lock = R.turn / (1 + (sp / 9.5) ** 1.5), spin = -m.steer * Math.tan(lock) * m.v / 2.9; m.a += spin * dt; m.side += -spin * m.v * dt * (hand ? .8 : .16 + .1 * this.wet); m.side *= Math.exp(-(hand ? 1.6 : grip) * dt);
    const fx = Math.sin(m.a), fz = Math.cos(m.a); m.x += (fx * m.v + fz * m.side) * dt; m.z += (fz * m.v - fx * m.side) * dt; m.spin = spin; const acc = (m.v - was) / dt; m.dive += (clamp(acc, -12, 7) * .0045 - m.dive) * Math.min(1, dt * 6); m.lean += (clamp(spin * m.v, -9, 9) * .0065 - m.lean) * Math.min(1, dt * 5); const g = onWalk(m.x, m.z) ? .15 : 0; if (Math.abs(g - m.y) > .12 && sp > 3 && !m.bump) { m.bump = .4; this.did.push('kerb'); this.jolt(.35); } m.bump = Math.max(0, (m.bump || 0) - dt); m.y += (g - m.y) * Math.min(1, dt * 14);
    if (this.fare?.in) { const pull = Math.hypot(acc / 9, spin * m.v / 6); if (pull > 1.05) this.fare.rough += (pull - 1.05) * dt * .5; }
    // Bumps: the cab is two circles
    for (const e of [1.45, -1.45]) { const p = { x: m.x + Math.sin(m.a) * e, z: m.z + Math.cos(m.a) * e }, q = { ...p }, n = wall(p, 1.02); if (n) this.bump(p.x - q.x, p.z - q.z, n, e);
      for (const c of this.cars) { if (Math.abs(c.x - m.x) + Math.abs(c.z - m.z) > 12) continue; for (const f of [1.5, 0, -1.5]) { const cx = c.x + Math.sin(c.a) * f, cz = c.z + Math.cos(c.a) * f, px = m.x + Math.sin(m.a) * e - cx, pz = m.z + Math.cos(m.a) * e - cz, d = Math.hypot(px, pz); if (d < 2 && d > .001) { const hit = this.bump(px / d * (2 - d), pz / d * (2 - d), { x: px / d, z: pz / d }, e); if (hit > 2) { c.stop = 1.6; this.did.push('angry'); } } } }
      for (const k of this.still?.(m.x, m.z) || []) { const px = m.x + Math.sin(m.a) * e - k.x, pz = m.z + Math.cos(m.a) * e - k.z, d = Math.hypot(px, pz); if (d < k.r + 1 && d > .001) { const o = k.r + 1 - d; this.bump(px / d * o, pz / d * o, { x: px / d, z: pz / d }, e); } } }
  }
  bump(dx, dz, n, e) { const m = this.me; m.x += dx; m.z += dz; const fx = Math.sin(m.a), fz = Math.cos(m.a), into = -(fx * m.v * n.x + fz * m.v * n.z); if (into <= 0) return 0; const along = Math.abs(fx * n.x + fz * n.z); m.v *= 1 - along * 1.15; m.a += (fx * n.z - fz * n.x) * (e > 0 ? -1 : 1) * Math.min(.05, into * .006); if (into > 2.2) { this.did.push('crash'); this.hitHard = into; this.jolt(into * .12); } return into; }
  jolt(n) { if (this.fare?.in) this.fare.rough += n; }
  // ---- One step of the shift. Returns what happened: for sound, words and effects
  step(dt, now) {
    this.did = []; this.time += dt; this.drive(dt, now); for (const c of this.cars) { c.px = c.x; c.pz = c.z; this.moveCar(c, dt); } const m = this.me, f = this.fare;
    if (!f) { for (const h of this.hails) if (Math.hypot(h.x - m.x, h.z - m.z) < RULES.reach && Math.abs(m.v) < RULES.stopped) { const to = this.newGoal(h), s = spot(to, to.side), len = pathLength(m.x, m.z, route(m.x, m.z, Math.sin(m.a), Math.cos(m.a), to)); this.fare = { rider: h.rider, look: h.look, from: h, to, goal: s, in: false, wait: RULES.board, meter: RULES.base, time: 0, rough: 0, heard: 0, far: len, par: len / 11.5 + 14, place: PLACES[this.rnd() * PLACES.length | 0], where: to.along === 'ave' ? `${AVES[to.i]} near ${streetName(to.j, to.i)}` : `${streetName(to.j, to.i)} off ${AVES[to.i]}` }; this.did.push('door'); break; } this.hails.forEach((h, i) => { if (Math.hypot(h.x - m.x, h.z - m.z) > 620) this.hails[i] = this.newHail(); }); }
    else if (!f.in) { m.v *= Math.exp(-8 * dt); if ((f.wait -= dt) <= 0) { f.in = true; this.hails[this.hails.indexOf(f.from)] = this.newHail(); this.did.push('ride'); this.look = 0; } }
    else { f.time += dt; if (this.radio) f.heard += dt; const moved = Math.abs(m.v) * dt; f.meter += Math.abs(m.v) > 5 ? moved / 1609 * RULES.perMile * 4 : RULES.perMinute * 4 * dt / 60; if (Math.hypot(f.goal.x - m.x, f.goal.z - m.z) < RULES.reach && Math.abs(m.v) < RULES.stopped) this.pay(); }
    if ((this.look -= dt) <= 0) { this.look = .25; if (!f?.in) { this.path = []; this.leg = ''; } else { const n = nearest(m.x, m.z), way = n.along === 'ave' ? Math.cos(m.a) > 0 : Math.sin(m.a) > 0, leg = `${n.along}${n.i},${n.j},${way}`; if (leg !== this.leg) { this.leg = leg; this.path = route(m.x, m.z, Math.sin(m.a), Math.cos(m.a), f.to); } } } return this.did;
  }
  // Every ride tips for the basics; the rest depends on what this rider cares about
  tip(f) { const quick = clamp((f.par * 1.7 - f.time) / (f.par * .8), 0, 1), calm = clamp(1 - f.rough / 2.2, 0, 1), tune = clamp(f.heard / Math.max(1, f.time), 0, 1); return { quick, calm, tune, tip: f.meter * (.08 + .1 * quick + .07 * calm + .3 * ({ fast: quick, smooth: calm, radio: tune * (.4 + .6 * calm) })[f.rider.likes]) }; }
  pay() { const f = this.fare, t = this.tip(f), meter = Math.round(f.meter * 20) / 20, tip = Math.round(t.tip * 4) / 4; this.money = Math.round((this.money + meter + tip) * 100) / 100; this.rides++; this.last = { ...t, meter, tip, rider: f.rider, good: t[{ fast: 'quick', smooth: 'calm', radio: 'tune' }[f.rider.likes]] > .55 }; this.fare = null; this.path = []; this.leg = ''; this.did.push('paid'); }
}
// Drives by itself: for the test, and for looking at the city with ?auto
export function autopilot(g, mem) {
  const m = g.me, f = g.fare; if (f && !f.in) return { x: 0, y: 0 }; let to = f ? f.to : null, side; if (!f) { const h = g.hails.reduce((a, b) => Math.hypot(a.x - m.x, a.z - m.z) < Math.hypot(b.x - m.x, b.z - m.z) ? a : b); if (!mem.h || !g.hails.includes(mem.h)) mem.h = h; to = mem.h; } side = to.side;
  if (mem.to !== to) { mem.to = to; mem.path = route(m.x, m.z, Math.sin(m.a), Math.cos(m.a), to); mem.stuck = 0; } const p = mem.path; while (p.length > 1 && Math.hypot(p[0].x - m.x, p[0].z - m.z) < 13) p.shift(); const end = p.length === 1, s = spot(to, side), goal = end ? { x: to.along === 'ave' ? s.x - side * 3.4 : s.x, z: to.along === 'st' ? s.z - side * 2.4 : s.z } : p[0], far = Math.hypot(goal.x - m.x, goal.z - m.z);
  if (mem.back > 0) { mem.back -= 1 / 60; return { x: mem.turn, y: -1 }; } const err = turnTo(m.a, Math.atan2(goal.x - m.x, goal.z - m.z)); let want = Math.min(15, end ? Math.max(0, far - 3) * .55 : 5 + far * .22) * (Math.abs(err) > .5 ? .35 : 1); want = Math.max(want, far > 6 || !end ? 2.5 : 0);
  for (const c of g.cars) { const dx = c.x - m.x, dz = c.z - m.z, f2 = dx * Math.sin(m.a) + dz * Math.cos(m.a), s2 = Math.abs(dx * Math.cos(m.a) - dz * Math.sin(m.a)); if (f2 > 0 && f2 < 20 && s2 < 2.3) want = Math.min(want, Math.max(0, f2 - 7) * .9); }
  mem.stuck = Math.abs(m.v) < .5 && !(end && far < 7) ? (mem.stuck || 0) + 1 / 60 : 0; if (mem.stuck > 3.5) { mem.stuck = 0; mem.back = 1.3; mem.turn = err > 0 ? 1 : -1; } return { x: clamp(-err * 2.4, -1, 1), y: m.v < want ? clamp((want - m.v) * .6, 0, 1) : clamp((want - m.v) * .35, -1, 0) };
}
