// The people on the pavements and crossings: they walk, wait for the light, jump clear of a car, get knocked over and get up again. No graphics.
// Each one: { x, z, a, gait (speed of the legs), feet (metres walked), y (ground), mode, tilt (0 standing, 1.57 flat), hip (height of the hips), pose }
import { inHouse, wall, onWalk, lightAt, ave, street, random } from './city.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), HIP = .95, FLAT = Math.PI / 2, KNOCK = 2.4;
const clear = t => .17 * Math.sin(t) + HIP * Math.cos(t);   // how high the hips are when something touches the ground
export const person = (o, r) => ({ x: 0, z: 0, px: 0, pz: 0, a: 0, gait: 0, feet: r() * 9, y: .15, mode: 'walk', ox: 0, oz: 0, t: 0, alarm: 0, react: .25 + r() * .9, tilt: 0, hip: HIP, pose: 0, vx: 0, vz: 0, vy: 0, flip: 0, k: .93 + r() * .12, tone: r(), um: r() < .7 ? 1 : 0, coat: 0, ...o });
// The people of one block: most go round it, some stand at its crossing and go over when the light lets them
export function settle(b, i, j, many, crossing, r) {
  const out = []; for (let n = 0; n < many; n++) out.push(person({ kind: 'ring', b, d: r() * 9999, v: (r() < .5 ? 1 : -1) * (1 + r() * .7), off: r() * 1.7, coat: r() * 8 | 0 }, r));
  if (crossing) { const A = ave(i), S = street(j); for (let n = 0; n < Math.min(9, 3 + many / 4); n++) { const overAve = r() < .5, s = r() < .5 ? 1 : -1, e = 1.7 + r() * 1.8, p = overAve ? { x0: A.at - A.half - 1, z0: S.at + s * (S.half + e), x1: A.at + A.half + 1, z1: S.at + s * (S.half + e) } : { x0: A.at + s * (A.half + e), z0: S.at - S.half - 1, x1: A.at + s * (A.half + e), z1: S.at + S.half + 1 }; out.push(person({ kind: 'cross', ...p, overAve, i, j, u: r() < .5 ? 0 : 1, way: 0, rest: r() * 9, v: overAve ? 2 : 1.55, coat: r() * 8 | 0 }, r)); } }
  for (const p of out) { place(p); p.x = p.px = p.bx; p.z = p.pz = p.bz; p.a = p.ba; } return out;
}
// Where someone would be if nothing disturbed them
function place(p) {
  if (p.kind === 'ring') { const b = p.b, o = p.off, x0 = b.lx0 - .9, x1 = b.lx1 + .9, z0 = b.lz0 - .9, z1 = b.lz1 + .9, w = x1 - x0, h = z1 - z0, all = 2 * (w + h), d = p.d = (p.d % all + all) % all; if (d < w) { p.bx = x0 + d; p.bz = z0 - o; p.ba = FLAT; } else if (d < w + h) { p.bx = x1 + o; p.bz = z0 + d - w; p.ba = 0; } else if (d < 2 * w + h) { p.bx = x1 - (d - w - h); p.bz = z1 + o; p.ba = -FLAT; } else { p.bx = x0 - o; p.bz = z1 - (d - 2 * w - h); p.ba = Math.PI; } if (p.v < 0) p.ba += Math.PI; }
  else if (p.kind === 'cross') { p.bx = p.x0 + (p.x1 - p.x0) * p.u; p.bz = p.z0 + (p.z1 - p.z0) * p.u; const d = p.way || (p.u < .5 ? 1 : -1); p.ba = Math.atan2((p.x1 - p.x0) * d, (p.z1 - p.z0) * d); }
}
// From a car's box to a person: how far, and which way is out
function gap(c, x, z) { const s = Math.sin(c.a), q = Math.cos(c.a), dx = x - c.x, dz = z - c.z, f = dx * s + dz * q, r = dx * q - dz * s, cf = clamp(f, -c.long, c.long), cr = clamp(r, -c.wide, c.wide); let nf = f - cf, nr = r - cr, d = Math.hypot(nf, nr); if (d < 1e-5) { const ef = c.long - Math.abs(f), er = c.wide - Math.abs(r); if (ef < er) { nf = Math.sign(f) || 1; nr = 0; d = -ef; } else { nf = 0; nr = Math.sign(r) || 1; d = -er; } } else { nf /= d; nr /= d; } return { d, x: nf * s + nr * q, z: nf * q - nr * s }; }

export class People {
  constructor(seed = 1) { this.list = []; this.extra = []; this.road = []; this.rnd = random(seed * 7 + 3); this.hurt = 0; }
  // One step. g is the shift: its cab, cars, riders and clock. Knocking someone over adds 'person' to what happened
  step(dt, g) {
    const m = g.me, v = Math.hypot(m.vx, m.vz), ux = m.vx / (v || 1), uz = m.vz / (v || 1), loose = [...g.cars, ...g.strewn].filter(c => c.loose); this.road = [];
    for (const all of [this.list, this.extra]) for (const p of all) { p.px = p.x; p.pz = p.z; const dx = p.x - m.x, dz = p.z - m.z; if (Math.abs(dx) > 100 || Math.abs(dz) > 100) continue; p.gait = 0;
      if (p.mode === 'walk' || p.mode === 'stare') {
        // Coming this way? Nobody reacts at once, and some are looking at their phone
        const f = dx * ux + dz * uz, q = dx * uz - dz * ux, danger = v > 2 && f > -1 && f < 3 + v * .85 && Math.abs(q) < 1.7; p.alarm = danger ? p.alarm + dt * (g.honk > 0 ? 4 : 1) : 0;
        if (p.alarm > p.react) { const s = q < 0 ? -1 : 1; p.mode = 'jump'; p.t = .3 + Math.max(0, 1.9 - Math.abs(q)) / 4; p.dx = uz * s; p.dz = -ux * s; }
        else if (p.mode === 'stare') { p.a += turn(p.a, Math.atan2(-dx, -dz)) * Math.min(1, dt * 6); if ((p.t -= dt) <= 0) p.mode = 'walk'; }
        else this.walk(p, dt, g, m, v);
      } else if (p.mode === 'jump') { const x = p.x + p.dx * 4 * dt, z = p.z + p.dz * 4 * dt; if (!inHouse(x + p.dx * .3, z + p.dz * .3)) { p.x = x; p.z = z; p.gait = 4; } p.a += turn(p.a, Math.atan2(p.dx, p.dz)) * Math.min(1, dt * 14); if ((p.t -= dt) <= 0) { p.mode = 'stare'; p.t = 1 + this.rnd() * 1.5; p.alarm = 0; } }
      else if (p.mode === 'air') { p.vy -= 9.8 * dt; p.hip += p.vy * dt; p.tilt = Math.min(FLAT, p.tilt + p.rate * dt); p.a += p.spin * dt; this.fling(p, dt); p.pose = 2; if (p.hip <= p.y + clear(p.tilt) && p.vy < 0) { if (p.tilt < FLAT) p.hip = p.y + clear(p.tilt); else { p.mode = 'down'; p.land = 0; p.t = 2 + this.rnd() * 2 + p.into * .15; } p.vy = 0; } }
      else if (p.mode === 'down') { p.land = Math.min(1, p.land + dt * 5); p.pose = 2 + p.land; p.hip = p.y + clear(p.tilt); const s = Math.hypot(p.vx, p.vz), k = Math.max(0, s - 6.5 * dt) / (s || 1); p.vx *= k; p.vz *= k; this.fling(p, dt); if (s < .2 && (p.t -= dt) <= 0) { p.mode = 'up'; p.t = 0; } }
      else if (p.mode === 'up') { p.t += dt / 1.9; const t = Math.min(1, p.t), e = x => x * x * (3 - 2 * x), a = e(clamp(t / .55, 0, 1)), b = e(clamp((t - .55) / .45, 0, 1)); p.tilt = FLAT * (1 - a); p.hip = p.y + clear(p.tilt); p.pose = b > 0 ? 4 + b : 3 + a; if (t === 1) { p.pose = 0; p.tilt = 0; p.mode = 'stare'; p.t = 1.5 + this.rnd() * 1.5; } }
      for (const c of [m, ...loose]) this.meet(p, c, g); p.feet += p.gait * dt;
      const still = p.mode === 'walk' && p.kind === 'ring' && !p.away; p.y = still || onWalk(p.x, p.z) ? .15 : 0; if (!p.y) this.road.push(p); }
    // Someone waiting for a cab can be knocked over too. They will not want the ride
    g.hails.forEach((h, i) => { if (g.fare?.from === h || Math.hypot(h.x - m.x, h.z - m.z) > 5) return; const n = gap(m, h.x, h.z); if (n.d > .3) return; if (m.vx * n.x + m.vz * n.z > KNOCK) { const p = person({ kind: 'stay', x: h.x, z: h.z, px: h.x, pz: h.z, bx: h.x, bz: h.z, ba: 0, coat: h.look * 8 | 0, v: 0, um: 0, k: 1 }, this.rnd); this.extra.push(p); this.meet(p, m, g); g.hails[i] = g.newHail(); } else { h.x += n.x * (.3 - n.d); h.z += n.z * (.3 - n.d); } });
    this.extra = this.extra.filter(p => Math.hypot(p.x - m.x, p.z - m.z) < 130);
  }
  walk(p, dt, g, m, v) {
    place(p); let ox = p.x - p.bx, oz = p.z - p.bz, off = Math.hypot(ox, oz); p.away = off > .7;
    if (p.away) { const k = Math.min(off, 1.5 * dt) / off, x = p.x - ox * k, z = p.z - oz * k; if (!inHouse(x, z)) { p.x = x; p.z = z; } else { p.x = p.px = p.bx; p.z = p.pz = p.bz; } p.gait = 1.5; p.a += turn(p.a, Math.atan2(-ox, -oz)) * Math.min(1, dt * 7); return; }   // back to where they were going
    const go = (x, z) => { p.a += turn(p.a, p.ba) * Math.min(1, dt * 7); const k = Math.exp(-dt * 1.2); p.x = p.bx + ox * k; p.z = p.bz + oz * k; }, near = Math.hypot(p.x - m.x, p.z - m.z) < 5 && v < 1.5 && gap(m, p.x + Math.sin(p.ba) * .7, p.z + Math.cos(p.ba) * .7).d < .4; p.flip -= dt;
    if (p.kind === 'ring') { if (near && p.flip <= 0) { p.v = -p.v; p.flip = 3; } p.d += p.v * dt; p.gait = Math.abs(p.v); }   // a cab across the pavement: turn round
    else if (p.kind === 'cross') { if (p.way) { if (near) { const s = Math.cos(p.ba), c = -Math.sin(p.ba), k = (p.x - m.x) * s + (p.z - m.z) * c < 0 ? -1 : 1; ox += s * k * dt * 1.6; oz += c * k * dt * 1.6; } p.u += p.way * p.v * dt / Math.hypot(p.x1 - p.x0, p.z1 - p.z0); p.gait = p.v; if (p.u <= 0 || p.u >= 1) { p.u = clamp(p.u, 0, 1); p.way = 0; p.rest = 1 + this.rnd() * 9; } } else if ((p.rest -= dt) <= 0) { const need = p.overAve ? 7.5 : 7, k = p.overAve ? 'ave' : 'st'; if (lightAt(p.i, p.j, g.time)[k] === 2 && lightAt(p.i, p.j, g.time + need)[k] === 2) p.way = p.u < .5 ? 1 : -1; } }
    place(p); go();
  }
  fling(p, dt) { p.x += p.vx * dt; p.z += p.vz * dt; const q = { x: p.x, z: p.z }, n = wall(q, .35); if (n) { p.x = q.x; p.z = q.z; const k = p.vx * n.x + p.vz * n.z; if (k < 0) { p.vx -= n.x * k * 1.2; p.vz -= n.z * k * 1.2; } } }
  // A car touches someone: a nudge at walking pace, over they go above that
  meet(p, c, g) {
    if (Math.abs(p.x - c.x) + Math.abs(p.z - c.z) > 5 || p.mode === 'air' && p.hip > 1.1) return; const low = p.mode === 'down' || p.mode === 'air', R = low ? .5 : .3, n = gap(c, p.x, p.z); if (n.d >= R) return; p.x += n.x * (R - n.d); p.z += n.z * (R - n.d); const into = (c.vx - p.vx * low) * n.x + (c.vz - p.vz * low) * n.z; if (into <= 0) return;
    if (low) { p.vx += n.x * into; p.vz += n.z * into; return; } if (into < KNOCK) { if (into > .4 && p.mode !== 'up') { p.mode = 'stare'; p.t = .8; } return; }
    p.mode = 'air'; p.into = into; p.vx = c.vx * .6 + n.x * (.8 + into * .15); p.vz = c.vz * .6 + n.z * (.8 + into * .15); p.vy = .9 + Math.min(2.6, into * .17); p.hip = p.y + HIP; p.tilt = Math.max(.05, p.tilt); p.rate = 2.6 + into * .2; p.spin = (this.rnd() - .5) * 2.4; p.sign = Math.sin(p.a) * p.vx + Math.cos(p.a) * p.vz > 0 ? 1 : -1; p.alarm = 0;
    if (c === g.me) { this.hurt++; g.me.v *= .95; g.struck = { x: p.x - n.x * .3, z: p.z - n.z * .3, into }; g.did.push('person'); g.jolt(.5 + into * .05); }
  }
}
