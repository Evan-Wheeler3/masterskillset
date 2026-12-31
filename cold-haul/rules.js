// The rules of Cold Haul, without pictures: flying, mining, sorting, looking after the ship, the co-worker, and the way home.
// The page draws this; test.mjs plays it. Metres, seconds, kilograms. The ship's own axes: x starboard, y up, z towards the stern.
import { Quaternion, Vector3 } from '../kit/three-0.180.0/three.module.min.js';
export const ORE = {
  iron: { name: 'Nickel-iron', mass: 420, pay: 90, from: 3, color: '#a8a49b' },
  loam: { name: 'Loam', mass: 310, pay: 340, from: 2, color: '#b07a44' },
  ice: { name: 'Water ice', mass: 160, pay: 130, from: 2, color: '#8fc7e6', cold: true },
};
export const RULES = {
  speed: 46, boost: 150, push: 9, side: 6, turn: [.5, .5, .75], grip: .85, reach: 170, lock: .1, scoop: 130, intake: 4, walk: 1.45, hurry: 2.7, body: .27,
  heat: .3, cool: .2, band: [.52, .84], crack: 6.5, wear: { scrubber: 1 / 900, coolant: 1 / 1100, drill: 1 / 260 }, fix: { scrubber: 3.2, coolant: 2.6, breakers: 1.8, drill: 4 }, warn: .35, melt: 1 / 240,
};
export const CONTRACTS = [{ iron: 3, loam: 2, ice: 2 }, { iron: 5, loam: 2, ice: 3 }, { iron: 6, loam: 4, ice: 3 }, { iron: 7, loam: 5, ice: 4 }];
export const UPGRADES = { beam: { name: 'Tighter beam', note: 'Rock cracks a third faster', cost: 700 }, thrust: { name: 'New thruster valves', note: 'Quicker to start and to stop', cost: 800 }, scoop: { name: 'Longer scoop field', note: 'Pulls ore in from twice as far', cost: 600 }, coffee: { name: 'Better coffee', note: 'Halloran will notice', cost: 150 } };
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const dice = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---- The shape of a rock: how far its surface is in each direction. The picture, the beam and the bumps all ask this
const hash = (x, y, z, s) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647 ^ 1274126177) + Math.imul(s, 974711) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function noise(x, y, z, s) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); x -= i; y -= j; z -= k; const u = x * x * (3 - 2 * x), v = y * y * (3 - 2 * y), w = z * z * (3 - 2 * z), l = (a, b, t) => a + (b - a) * t; return l(l(l(hash(i, j, k, s), hash(i + 1, j, k, s), u), l(hash(i, j + 1, k, s), hash(i + 1, j + 1, k, s), u), v), l(l(hash(i, j, k + 1, s), hash(i + 1, j, k + 1, s), u), l(hash(i, j + 1, k + 1, s), hash(i + 1, j + 1, k + 1, s), u), v), w) * 2 - 1; }
const craters = [], pits = s => craters[s] ||= (() => { const r = dice(s * 77 + 5); return Array.from({ length: 34 }, (_, i) => { const a = r() * 6.283, h = r() * 2 - 1, f = Math.sqrt(1 - h * h), w = .09 + .42 * r() ** 3; return [Math.cos(a) * f, h, Math.sin(a) * f, w, .2 + r() * .25]; }); })();
export const SHAPES = 5, stretch = [[1.25, .82, .95], [.9, .78, 1.3], [1.05, 1.0, .9], [1.4, .7, .8], [.95, 1.15, .9]];
export function surface(s, x, y, z) {
  const [a, b, c] = stretch[s]; let r = 1 / Math.sqrt((x / a) ** 2 + (y / b) ** 2 + (z / c) ** 2), f = 1.15, k = .24; for (let o = 0; o < 6; o++) { let n = noise(x * f + 9, y * f + 4, z * f - 7, s * 13 + o); if (o > 1) n = .5 - Math.abs(n) * 1.3; r += n * k; f *= 2.07; k *= o < 2 ? .46 : .44; }
  for (const [cx, cy, cz, w, deep] of pits(s)) { const d = Math.acos(clamp(x * cx + y * cy + z * cz, -1, 1)) / w; if (d < 1.6) r += d < 1 ? w * deep * (d * d * 1.35 - 1) : w * deep * .35 * (1 - (d - 1) / .6) ** 2; } return Math.max(.4, r);
}
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), t1 = V(), t2 = V(), t3 = V(), fwd = V(), tq = new Quaternion();
export const height = (r, p) => { t1.copy(p).sub(r.p); const d = t1.length(); t1.divideScalar(d || 1).applyQuaternion(tq.copy(r.q).invert()); return d - surface(r.shape, t1.x, t1.y, t1.z) * r.size; };   // how far a point is from the rock's skin

export const PAD = { r: 28 };
export const hill = (x, z) => { const d = Math.hypot(x, z + 20), k = clamp((d - 85) / 260), n = noise(x * .0021 + 3, 1, z * .0021, 5) * 90 + noise(x * .007, 2, z * .007, 6) * 26 + noise(x * .024, 3, z * .024, 7) * 6; let pit = 0; for (const [cx, cz, r, h] of BOWLS) { const q = Math.hypot(x - cx, z - cz) / r; if (q < 1.7) pit += q < 1 ? h * (q * q * 1.3 - 1) : h * .3 * (1 - (q - 1) / .7) ** 2; } return -2 + k * k * (3 - 2 * k) * (n + 14 + pit + clamp((d - 900) / 1800) * 190 * (.6 + .5 * noise(x * .0011, 4, z * .0011, 8))) + clamp((d - 60) / 60) * noise(x * .08, 5, z * .08, 9) * .5; };
const BOWLS = (() => { const r = dice(88), out = []; for (let i = 0; i < 46; i++) { const a = r() * 6.283, d = 190 + r() * 2000, w = 22 + 190 * r() ** 3; out.push([Math.cos(a) * d, Math.sin(a) * d, w, w * .2]); } return out; })();

// ---- The rooms, for walking: [from, to, half the width]
export const ROOMS = [['cockpit', -11.6, -8.3, 1.78], ['hab', -8.3, -1.6, 2.18], ['cryo', -1.6, 2.4, 2.18], ['cargo', 2.4, 13.4, 3.85], ['engine', 13.4, 18.9, 2.68]];
export const roomAt = z => ROOMS.find(r => z < r[2])?.[0] || 'engine';
const RIGHT = { iron: ['port', 'starboard'], loam: ['port', 'starboard'], ice: ['cold'] };

export class Haul {
  constructor(layout, saved = {}) {
    this.L = layout; this.trip = saved.trip || 0; this.money = saved.money || 0; this.owned = saved.owned || []; this.phase = saved.phase || 'work'; this.time = saved.time || 0; this.facts = saved.facts || {}; this.events = [];
    this.systems = { scrubber: .82, coolant: .74, breakers: 1, drill: .9, ...saved.systems }; this.cargo = (saved.cargo || []).map(c => c.kind === 'plat' ? { ...c, kind: 'loam' } : c); this.next = saved.next || 1; this.trips = 0; this.fuse = 200 + 160 * dice(this.trip + 3)(); this.contract = CONTRACTS[Math.min(this.trip, CONTRACTS.length - 1)];
    this.me = { x: -.75, z: .75, vx: 0, vz: 0, yaw: -Math.PI / 2, pitch: 0, seat: false, carry: null, ...saved.me }; if (this.me.carry) this.me.carry = this.cargo.find(c => c.id === this.me.carry) || null; this.mate = { x: -.3, z: -3.6, yaw: 0, job: 'rest', act: 'idle', wait: 6, at: 'table', carry: null, path: [], speed: 0, ...saved.mate, carry: null, path: [] }; for (const c of this.cargo) if (c.at === 'mate') this.place(c, 'intake', true);
    this.fly = { p: V(0, 0, 0), q: new Quaternion(), v: V(), w: V(), ...null }; this.beam = { on: false, heat: 0, hit: null, to: V(), lock: null }; this.chunks = []; this.fixing = 0; this.say = null; const home = ['held', 'flee', 'away', 'gone'].includes(this.phase); this.enter(home || saved.phase === 'approach' || saved.phase === 'docked' ? 'depot' : 'belt', saved.broken); if (home) { this.phase = 'held'; this.wait(); this.me.seat = false; if (this.me.z < -10) this.me.z = -9.95; } if (home || saved.phase === 'docked') this.fly.p.set(0, 2.45, 0);
  }
  get save() { const m = this.me, a = this.mate; return { trip: this.trip, money: this.money, owned: this.owned, phase: this.phase === 'sleep' ? 'work' : this.phase, time: this.time, facts: this.facts, systems: this.systems, cargo: this.cargo.map(c => ({ ...c })), next: this.next, me: { x: m.x, z: m.z, yaw: m.yaw, pitch: 0, seat: m.seat, carry: m.carry?.id || null }, mate: { x: a.x, z: a.z, yaw: a.yaw, job: a.job }, broken: this.deposits?.map((d, i) => d.left ? -1 : i).filter(i => i >= 0) }; }
  tell(type, more) { this.events.push({ type, ...more }); }
  has(u) { return this.owned.includes(u); }
  // The second haul ends in the jailbreak: nobody pays, and Halloran sits by the desk, or has gone
  wait() { const s = this.L.mateSeat; Object.assign(this.mate, { path: [], carry: null, speed: 0, job: 'rest' }, this.facts.alone ? { act: 'gone', x: 99, z: 99 } : { act: 'sit', at: 'seat', x: s[0], z: s[2], yaw: s[3], want: s[3] }); }
  leave() { this.facts.alone = true; this.wait(); }

  // ---- Where the ship is
  enter(place, broken = []) {
    this.place_ = place; const f = this.fly; f.v.set(0, 0, 0); f.w.set(0, 0, 0); this.chunks = []; this.rocks = []; this.deposits = [];
    if (place === 'depot') { f.p.set(120, 240, 1150); f.q.setFromAxisAngle(V(0, 1, 0), .1); return; }
    f.p.set(0, 0, 0); f.q.set(0, 0, 0, 1); const r = dice(this.trip * 991 + 41), gap = 60;
    for (let i = 0; i < 26; i++) for (let k = 0; k < 60; k++) { const size = i < 3 ? 62 + r() * 30 : 34 + 105 * r() ** 2.2, far = i < 3 ? 250 + i * 150 : 420 + 1900 * Math.sqrt(r()), a = i < 3 ? [-1.68, -1.12, -2.05][i] : r() * 6.283, p = V(Math.cos(a) * far, (r() - .5) * (i < 3 ? 60 : far * .34), Math.sin(a) * far); if (this.rocks.some(o => o.p.distanceTo(p) < (o.size + size) * 1.5 + gap)) continue; this.rocks.push({ id: i, p, size, shape: i % SHAPES, q: new Quaternion(r() - .5, r() - .5, r() - .5, r() - .5).normalize() }); break; }
    const kinds = ['iron', 'ice', 'loam']; this.rocks.slice(0, 14).forEach((o, i) => { const n = i < 3 ? 2 : 1 + (r() * 2.4 | 0); for (let j = 0; j < n; j++) { const kind = i < 3 ? kinds[i] : kinds[(i + j * 2) % 3], to = t1.copy(f.p).sub(o.p).normalize(); let d; for (let k = 0; k < 40; k++) { d = V(r() - .5, r() - .5, r() - .5).normalize(); if (d.dot(to) > (i < 3 ? .75 : -.2) && !this.deposits.some(x => x.rock === o && x.d.dot(d) > .9)) break; } const l = d.clone().applyQuaternion(tq.copy(o.q).invert()), s = surface(o.shape, l.x, l.y, l.z) * o.size; this.deposits.push({ id: this.deposits.length, rock: o, kind, d, l, p: d.clone().multiplyScalar(s).add(o.p), size: 3.6 + r() * 2, crack: 0, left: true, seen: i < 3 }); } }); for (const i of broken || []) if (this.deposits[i]) this.deposits[i].left = false;
  }

  // ---- Flying. c: { x, y stick; roll; go, side, lift; stop, fast }
  steer(dt, c = {}) {
    const f = this.fly, s = RULES, strong = (this.has('thrust') ? 1.45 : 1) * (this.systems.breakers < .5 ? .55 : 1), full = this.weight / 5200, heavy = 1 / (1 + full * .35), pull = this.trim * .09;
    if (this.phase === 'docked' || this.phase === 'held') return; if (this.auto) return this.land(dt); if (this.phase === 'flee' && (f.p.length() > 1500 || f.p.y > 640)) { this.phase = 'away'; this.tell('away'); }
    const want = t1.set(-(c.y || 0) * s.turn[0], -(c.x || 0) * s.turn[1] - pull, -(c.roll || 0) * s.turn[2]); for (const k of ['x', 'y', 'z']) f.w[k] += clamp(want[k] - f.w[k], -s.grip * heavy * dt, s.grip * heavy * dt); const a = f.w.length(); if (a > 1e-5) f.q.multiply(tq.setFromAxisAngle(t2.copy(f.w).divideScalar(a), a * dt)).normalize();
    let near = 1e9; for (const r of this.rocks) { const d = r.p.distanceTo(f.p) - r.size * 1.9; if (d < near) near = d < 150 ? Math.min(near, height(r, f.p)) : d; } if (this.place_ === 'depot') near = Math.min(f.p.y - hill(f.p.x, f.p.z), 400) * 1.5; this.near = near;
    const top = Math.min(c.fast ? s.boost : s.speed, 7 + Math.max(0, near - 12) * .55), v = t2.set((c.side || 0) * .5, (c.lift || 0) * .5, -(c.go || 0) * (c.go < 0 ? .5 : 1)).multiplyScalar(top).applyQuaternion(f.q), idle = !c.go && !c.side && !c.lift, dv = t3.copy(v).sub(f.v), l = dv.length(), acc = (c.stop ? 13 : idle ? 3.2 : c.fast ? 24 : s.push) * strong * heavy * (f.v.length() > top + 4 ? 2.6 : 1); if (l > 1e-4) f.v.addScaledVector(dv, Math.min(1, acc * dt / l)); this.thrust = idle && !c.stop ? 0 : clamp(l / 12); f.p.addScaledVector(f.v, dt);
    for (const r of this.rocks) if (r.p.distanceTo(f.p) < r.size * 2 + 20) { const h = height(r, f.p); if (h < 13) { const n = t1.copy(f.p).sub(r.p).normalize(), hit = -f.v.dot(n); f.p.addScaledVector(n, 13 - h); if (hit > 0) { f.v.addScaledVector(n, hit * 1.25); if (hit > 1.5) this.tell('bump', { hard: clamp(hit / 12) }); } } }
    if (this.place_ === 'belt') { const d = f.p.length(); if (d > 3200) { f.v.addScaledVector(t1.copy(f.p).normalize(), -30 * dt); if (!this.far) this.tell('edge'); this.far = true; } else this.far = false; }
    else { const g = hill(f.p.x, f.p.z) + 9; if (f.p.y < g && Math.hypot(f.p.x, f.p.z) > 60) { f.p.y = g; if (f.v.y < -2) this.tell('bump', { hard: .3 }); f.v.y = Math.max(0, f.v.y); } const d = Math.hypot(f.p.x, f.p.z); if (this.phase === 'approach' && d < 95 && f.p.y < 130) { this.auto = { t: 0, p: f.p.clone(), q: f.q.clone(), seconds: 11 }; if (this.facts.fall) this.wait(); this.tell('landing'); } if (d > 2300) f.v.addScaledVector(t1.set(-f.p.x / d, 0, -f.p.z / d), 40 * dt); f.p.y = Math.min(f.p.y, 700); }
  }
  land(dt) { const a = this.auto, f = this.fly; a.t += dt; const k = clamp(a.t / a.seconds), e = k * k * (3 - 2 * k), side = clamp(k / .55), s = side * side * (3 - 2 * side); f.p.set(a.p.x * (1 - s), a.p.y + (2.45 - a.p.y) * e ** .8, a.p.z * (1 - s)); f.q.copy(a.q).slerp(tq.identity(), s); f.v.set(0, 0, 0); f.w.set(0, 0, 0); this.thrust = .8 * (1 - k); if (k >= 1 && this.facts.fall) { this.auto = null; this.phase = 'held'; this.thrust = 0; this.tell('home'); } else if (k >= 1) { this.auto = null; this.phase = 'docked'; this.thrust = 0; this.pay(); this.tell('landed'); } }

  // ---- Mining
  mine(dt, fire, pull) {
    const f = this.fly, b = this.beam, s = this.systems; fwd.set(0, 0, -1).applyQuaternion(f.q); b.from = (b.from || V()).set(0, -1, -12.5).applyQuaternion(f.q).add(f.p); b.lock = null; let best = RULES.lock;
    for (const d of this.deposits) { if (!d.left) continue; const l = t1.copy(d.p).sub(b.from), far = l.length(); if (far < 420 && !d.seen && l.dot(fwd) > far * .8) { d.seen = true; this.tell('found', { d }); } if (far > RULES.reach + d.size) continue; const a = Math.acos(clamp(l.dot(fwd) / far, -1, 1)); if (a < best + d.size / far * .5) { best = a; b.lock = d; b.far = far; } }
    b.on = !!fire && this.phase === 'work' && s.breakers > .5; b.what = null; if (fire && this.phase === 'work' && s.breakers <= .5) this.tell('nopower');
    if (b.on) {
      s.drill = Math.max(0, s.drill - dt * RULES.wear.drill); s.coolant = Math.max(0, s.coolant - dt * RULES.wear.coolant * 3); if (b.lock) { b.to.copy(b.lock.p); b.what = 'ore'; } else { b.far = RULES.reach; for (const r of this.rocks) if (r.p.distanceTo(b.from) < r.size * 1.9 + RULES.reach) for (let d = 2; d < b.far; d += 3) if (height(r, t2.copy(b.from).addScaledVector(fwd, d)) < 0) { b.far = d; b.what = 'rock'; b.rock = r; break; } b.to.copy(b.from).addScaledVector(fwd, b.far); }
    }
    const d = b.lock || b.last; if (b.on && b.what === 'ore') { if (b.last && b.last !== d) b.heat = 0; b.last = d; b.heat += dt * RULES.heat * (s.coolant < RULES.warn ? 1.5 : 1) * (.75 + .5 * b.heat); } else b.heat = Math.max(0, b.heat - dt * RULES.cool);
    if (b.last?.left) { const x = b.last, [lo, hi] = RULES.band; if (b.heat > lo && b.heat <= 1) x.crack += dt / RULES.crack * (b.heat < hi ? 1 : .4) * (this.has('beam') ? 1.34 : 1) * (s.drill < RULES.warn ? .5 : 1); else if (b.on && b.what === 'ore') x.crack += dt / RULES.crack * .12; if (b.heat > 1.06) this.burst(x, false); else if (x.crack >= 1) this.burst(x, true); }
    for (let i = this.chunks.length; i--;) { const c = this.chunks[i]; c.age += dt; c.p.addScaledVector(c.v, dt); c.v.multiplyScalar(Math.exp(-.35 * dt)); const mouth = t1.set(0, -1.6, -3).applyQuaternion(f.q).add(f.p), l = mouth.distanceTo(c.p); c.far = l;
      if (pull && l < RULES.scoop * (this.has('scoop') ? 2 : 1)) { const to = t2.copy(mouth).sub(c.p).divideScalar(l || 1).multiplyScalar(clamp(l * .5, 7, 24)).add(f.v); c.v.lerp(to, 1 - Math.exp(-2.2 * dt)); c.pulled = true; if (l < 9) { if (this.count('intake') >= RULES.intake) { if (!this.full) this.tell('full'); this.full = true; c.v.copy(f.v); } else { this.full = false; this.chunks.splice(i, 1); const n = { id: this.next++, kind: c.kind, at: 'intake', slot: 0, pure: c.pure }; this.cargo.push(n); this.place(n, 'intake', true); this.tell('caught', { kind: c.kind }); } } } else c.pulled = false; }
  }
  burst(d, clean) { d.left = false; this.beam.heat = 0; this.beam.last = null; const n = ORE[d.kind].from - (clean ? 0 : 1); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + d.id, u = t1.copy(d.d).multiplyScalar(5 + i); u.x += Math.cos(a) * 2.6; u.y += Math.sin(a) * 2.6; u.z += Math.sin(a * 2) * 2; this.chunks.push({ kind: d.kind, p: d.p.clone().addScaledVector(d.d, 3 + i), v: u.clone(), age: 0, pure: clean ? 1 : .6, id: this.next++ }); } this.tell('burst', { d, clean, n }); }

  // ---- Cargo
  count(at) { return this.cargo.reduce((n, c) => n + (c.at === at), 0); }
  room(at) { return at === 'intake' ? RULES.intake : this.L.slots[at].length; }
  place(c, at, force) { const used = new Set(this.cargo.filter(o => o.at === at && o !== c).map(o => o.slot)); let s = 0; while (used.has(s)) s++; if (s >= this.room(at) && !force) return false; c.at = at; c.slot = s % this.room(at); return true; }
  get weight() { return this.cargo.reduce((n, c) => n + ORE[c.kind].mass, 0); }
  get trim() { let p = 0, s = 0; for (const c of this.cargo) if (c.at === 'port' || c.at === 'cold') p += ORE[c.kind].mass; else if (c.at === 'starboard') s += ORE[c.kind].mass; const all = p + s; return all ? clamp((s - p) / 1700, -1, 1) : 0; }
  right(c) { return RIGHT[c.kind].includes(c.at); }
  get need() { const n = {}; for (const k in ORE) n[k] = Math.max(0, (this.contract[k] || 0) - this.cargo.filter(c => c.kind === k && this.right(c)).length); return n; }
  get complete() { return Object.values(this.need).every(n => !n); }
  lighter() { let p = 0, s = 0; for (const c of this.cargo) if (c.at === 'port' || c.at === 'cold') p += ORE[c.kind].mass; else if (c.at === 'starboard') s += ORE[c.kind].mass; return (s < p && this.count('starboard') < this.room('starboard')) || this.count('port') >= this.room('port') ? 'starboard' : 'port'; }

  // ---- Walking. c: { x, y, fast }, yaw 0 looks to the bow
  walk(dt, c = {}) {
    const m = this.me; if (m.seat) return; const top = (c.fast && !m.carry ? RULES.hurry : RULES.walk * (m.carry ? .78 : 1)), s = Math.sin(m.yaw), k = Math.cos(m.yaw), tx = (c.x * k - c.y * s || 0) * top, tz = (-c.x * s - c.y * k || 0) * top, a = 1 - Math.exp(-(c.x || c.y ? 7 : 10) * dt); m.vx += (tx - m.vx) * a; m.vz += (tz - m.vz) * a; m.x += m.vx * dt; m.z += m.vz * dt; const r = RULES.body;
    const w = ROOMS.find(q => m.z < q[2]) || ROOMS[4]; m.z = clamp(m.z, -11.6, 18.6); m.x = clamp(m.x, -w[3] + r, w[3] - r);
    for (let n = 0; n < 2; n++) for (const [x0, x1, z0, z1] of this.L.solids) { const px = clamp(m.x, x0, x1), pz = clamp(m.z, z0, z1), dx = m.x - px, dz = m.z - pz, d = Math.hypot(dx, dz); if (d >= r) continue; if (d > 1e-6) { m.x = px + dx / d * r; m.z = pz + dz / d * r; } else { const o = [[m.x - x0, -1, 0], [x1 - m.x, 1, 0], [m.z - z0, 0, -1], [z1 - m.z, 0, 1]].sort((a, b) => a[0] - b[0])[0]; m.x += o[1] * (o[0] + r); m.z += o[2] * (o[0] + r); } }
    const h = this.mate, dx = m.x - h.x, dz = m.z - h.z, d = Math.hypot(dx, dz); if (d < .5 && d > 0) { m.x += dx / d * (.5 - d) * .5; m.z += dz / d * (.5 - d) * .5; } this.at = roomAt(m.z);
  }
  // What the player could do here: { id, label, hold }
  offer() {
    const m = this.me, L = this.L; if (m.seat) return { id: 'stand', label: 'Stand up' }; if (this.phase === 'sleep') return null; let best = null, score = .35; const look = [-Math.sin(m.yaw), -Math.cos(m.yaw)];
    const test = (id, x, z, lx, lz, r = 1.35) => { const d = Math.hypot(m.x - x, m.z - z); if (d > r) return; const a = lx - m.x, b = lz - m.z, l = Math.hypot(a, b) || 1, s = (a * look[0] + b * look[1]) / l - d * .25; if (s > score) { score = s; best = id; } };
    for (const [id, s] of Object.entries(L.spots)) test(id, s.at[0], s.at[2], s.look[0], s.look[2], id === 'pilot' || id === 'nav' ? .95 : ['port', 'starboard'].includes(id) ? 2.1 : 1.35); const h = this.mate; { const d = Math.hypot(m.x - h.x, m.z - h.z), s = ((h.x - m.x) * look[0] + (h.z - m.z) * look[1]) / (d || 1) - d * .1; if (d < 1.9 && s > score) best = 'mate'; }
    const c = m.carry, S = this.systems, name = c && ORE[c.kind].name; if (!best) return null; if (best === 'mate') return { id: best, label: 'Talk to Halloran' }; if (this.phase === 'held' && best === 'nav') { const n = this.facts.calls || 0; return n > 1 ? { id: best, label: 'The line is closed' } : { id: best, label: n ? 'Call again' : 'Call your grandfather', go: true }; } if (this.phase === 'held' && best === 'pilot' && !this.facts.alone) return { id: best, label: 'Not yet' }; if (this.phase === 'away' && best === 'nav') return { id: best, label: 'Set a course for nowhere', go: true }; if (this.phase === 'gone' && best === 'pod-me') return { id: best, label: 'Get into the pod', go: true };
    if (best in RULES.fix) { const v = S[best], label = { scrubber: 'Change the air filter', coolant: 'Open the coolant valve', breakers: 'Reset the breakers', drill: 'Fit new beam lenses' }[best]; return c ? { id: best, label: 'Hands full' } : v > .93 ? { id: best, label: { scrubber: 'Air filter is good', coolant: 'Coolant is full', breakers: 'Breakers are all in', drill: 'Lenses are clean' }[best] } : { id: best, label, hold: RULES.fix[best], fix: true }; }
    if (best === 'intake') { const n = this.cargo.find(o => o.at === 'intake'); return c ? { id: best, label: `Put ${name} back`, go: true } : n ? { id: best, label: `Lift ${ORE[this.first().kind].name}`, go: true } : { id: best, label: 'Intake is empty' }; }
    if (['port', 'starboard', 'cold'].includes(best)) { if (c) return this.count(best) >= this.room(best) ? { id: best, label: 'No free place here' } : { id: best, label: `Stow ${name}${best === 'cold' && c.kind !== 'ice' ? ' in the cold locker?' : ''}`, go: true }; const o = this.wrong(best); return o ? { id: best, label: `Take ${ORE[o.kind].name} out`, go: true } : { id: best, label: this.count(best) ? 'All stowed' : 'Empty rack' }; }
    if (best === 'pilot') return c ? { id: best, label: 'Hands full' } : { id: best, label: 'Take the controls', go: true }; if (best === 'coffee') return { id: best, label: 'Pour a coffee', hold: 1.6 };
    if (best === 'nav') return this.phase === 'docked' ? { id: best, label: 'Accept the next contract', go: true } : this.phase === 'work' ? this.complete ? { id: best, label: 'Set course for Kestrel Depot', go: true } : { id: best, label: 'Contract not filled yet' } : { id: best, label: 'Course is set' };
    if (best === 'pod-me') return this.phase === 'set' || this.phase === 'out' ? { id: best, label: 'Get into the pod', go: true } : { id: best, label: 'Your cryo pod' }; return best === 'pod-mate' ? { id: best, label: 'Halloran’s pod' } : null;
  }
  first() { return this.cargo.filter(c => c.at === 'intake').sort((a, b) => a.slot - b.slot)[0]; }
  wrong(at) { const l = this.cargo.filter(c => c.at === at); return l.find(c => !this.right(c)) || (Math.abs(this.trim) > .3 && (at === 'port' ? this.trim < 0 : at === 'starboard' && this.trim > 0) ? l.at(-1) : null); }
  act(o) {
    const m = this.me; if (!o) return; if (o.id === 'stand') { m.seat = false; m.x = 0; m.z = -9.95; m.yaw = Math.PI; m.pitch = 0; return this.tell('stand'); } if (o.id === 'mate') return this.tell(this.phase !== 'held' ? 'talk' : this.facts.calls > 1 ? 'goodbye' : 'urge'); if (!o.go) return;
    if (o.id === 'nav' && this.phase === 'held') { this.facts.calls = (this.facts.calls || 0) + 1; return this.tell('call', { n: this.facts.calls }); } if (o.id === 'nav' && this.phase === 'away') { this.phase = 'gone'; return this.tell('nowhere'); } if (o.id === 'pod-me' && this.phase === 'gone') return this.tell('exile'); if (o.id === 'pilot' && this.phase === 'held') { this.phase = 'flee'; this.tell('flee'); }
    if (o.id === 'pilot') { m.seat = true; m.yaw = m.pitch = 0; m.vx = m.vz = 0; return this.tell('sit'); }
    if (o.id === 'intake') { if (m.carry) { this.place(m.carry, 'intake', true); m.carry = null; this.tell('drop'); } else { m.carry = this.first(); m.carry.at = 'me'; this.tell('lift', { kind: m.carry.kind }); } }
    else if (['port', 'starboard', 'cold'].includes(o.id)) { if (m.carry) { const c = m.carry; if (this.place(c, o.id)) { m.carry = null; this.tell('stow', { kind: c.kind, right: this.right(c), at: o.id }); if (this.complete && this.phase === 'work' && !this.facts['full' + this.trip]) { this.facts['full' + this.trip] = true; this.tell('complete'); } } } else { m.carry = this.wrong(o.id); m.carry.at = 'me'; this.tell('lift', { kind: m.carry.kind }); } }
    else if (o.id === 'nav') { this.phase = this.phase === 'docked' ? 'out' : 'set'; this.mate.job = 'pod'; this.mate.path = []; this.tell('course', { out: this.phase === 'out' }); } else if (o.id === 'pod-me') { this.was = this.phase; this.phase = 'sleep'; this.tell('sleep', { out: this.was === 'out' }); }
  }
  hold(o, dt) { if (!o?.hold) { this.fixing = 0; return 0; } this.fixing += dt; const k = this.fixing / o.hold; if (k >= 1) { this.fixing = 0; if (o.fix) { this.systems[o.id] = 1; this.tell('fixed', { id: o.id }); } else { this.facts.coffee = this.time; this.tell('coffee'); } return 0; } return k; }
  arrive() { if (this.was === 'out') { this.trip++; this.cargo = []; this.contract = CONTRACTS[Math.min(this.trip, CONTRACTS.length - 1)]; this.phase = 'work'; this.enter('belt'); } else { this.phase = 'approach'; if (this.trip > 0) this.facts.fall = true; this.enter('depot'); } for (const k of ['scrubber', 'coolant']) this.systems[k] = Math.max(.3, this.systems[k] - .18); Object.assign(this.me, { x: -.75, z: .75, yaw: -Math.PI / 2, pitch: 0, vx: 0, vz: 0, seat: false }); Object.assign(this.mate, { x: .75, z: .75, yaw: Math.PI / 2, job: 'rest', act: 'idle', path: [], wait: 9, at: 'pod' }); this.tell('woke'); }
  pay() { const lines = []; let sum = 0; for (const k in ORE) { const l = this.cargo.filter(c => c.kind === k), v = l.reduce((n, c) => n + ORE[k].pay * c.pure * (c.fresh ?? 1), 0); if (l.length) lines.push([`${l.length} × ${ORE[k].name}`, Math.round(v)]); sum += v; } const neat = this.cargo.length && this.cargo.every(c => this.right(c)) && Math.abs(this.trim) < .3, s = Object.values(this.systems), kept = s.reduce((a, b) => a + b, 0) / s.length; if (neat) { lines.push(['Hold sorted and level', 120]); sum += 120; } const care = Math.round(clamp((kept - .4) / .5) * 150); if (care) { lines.push(['Ship in good order', care]); sum += care; } this.money += Math.round(sum); this.bill = { lines, sum: Math.round(sum) }; this.cargo = []; this.me.carry = null; }
  buy(u) { const g = UPGRADES[u]; if (!g || this.has(u) || this.money < g.cost) return false; this.money -= g.cost; this.owned.push(u); return true; }

  // ---- The ship, and Halloran
  tick(dt) {
    this.time += dt; const s = this.systems; if (this.phase === 'work' || this.phase === 'set' || this.phase === 'approach') { for (const k of ['scrubber', 'coolant']) { const was = s[k]; s[k] = Math.max(0, was - dt * RULES.wear[k]); if (was >= RULES.warn && s[k] < RULES.warn) this.tell('warn', { id: k }); } if (this.drillWas >= RULES.warn && s.drill < RULES.warn) this.tell('warn', { id: 'drill' }); this.drillWas = s.drill; if (this.phase === 'work' && (this.fuse -= dt) < 0) { this.fuse = 420 + 200 * dice(this.time | 0)(); if (s.breakers > .5) { s.breakers = 0; this.tell('warn', { id: 'breakers' }); } } }
    for (const c of this.cargo) if (c.kind === 'ice' && c.at !== 'cold') { const was = c.fresh ?? 1; c.fresh = Math.max(.3, was - dt * RULES.melt * (c.at === 'intake' ? .35 : 1)); if (was >= .8 && c.fresh < .8) this.tell('melting'); } this.crew(dt);
  }
  goTo(x, z, yaw, act, then) { const h = this.mate; h.path = Math.abs(h.z - z) > .9 || Math.sign(h.x) !== Math.sign(x) ? [[clamp(h.x * .2, -.22, .22), h.z], [clamp(x * .2, -.22, .22), z], [x, z]] : [[x, z]]; h.end = { yaw, act, then }; h.act = 'walk'; }
  crew(dt) {
    if (this.facts.fall && (this.phase !== 'approach' || this.auto)) return;
    const h = this.mate, L = this.L, S = this.systems; if (h.path.length) { const [x, z] = h.path[0], dx = x - h.x, dz = z - h.z, d = Math.hypot(dx, dz), m = this.me, block = Math.hypot(m.x - h.x, m.z - h.z) < .75 && (m.x - h.x) * dx + (m.z - h.z) * dz > 0 && !m.seat; h.speed += ((block ? .35 : h.carry ? 1.05 : 1.3) - h.speed) * (1 - Math.exp(-4 * dt)); if (d < .06) { h.path.shift(); if (!h.path.length) { h.speed = 0; h.act = h.end.act; h.want = h.end.yaw; h.end.then?.(); } } else { const k = Math.min(d, h.speed * dt); h.x += dx / d * k; h.z += dz / d * k; h.want = Math.atan2(dx, dz); } return; }
    h.speed = 0; if ((h.wait -= dt) > 0) return; const near = n => { const s = L.spots[n]; return [s.at[0], s.at[2], Math.atan2(s.look[0] - s.at[0], s.look[2] - s.at[2])]; }, face = (n, act, then) => { const [x, z, y] = near(n); this.goTo(x, z, y, act, then); };
    if (h.job === 'pod') { if (h.at !== 'pod') face('pod-mate', 'idle', () => { h.at = 'pod'; h.wait = 1.2; }); else if (h.act !== 'sleep') { h.act = 'sleep'; this.tell('matesleep'); } return; }
    if (h.carry) { const c = h.carry, to = c.kind === 'ice' ? 'cold' : this.lighter(); h.at = to; face(to, 'work', () => { h.wait = 1.6; if (!this.place(c, to)) this.place(c, 'intake', true); h.carry = null; this.tell('matestow', { kind: c.kind }); if (this.complete && this.phase === 'work' && !this.facts['full' + this.trip]) { this.facts['full' + this.trip] = true; this.tell('complete'); } }); return; }
    if (h.job === 'sort') { if (this.count('intake')) { h.at = 'intake'; face('intake', 'work', () => { h.wait = 1.4; const c = this.first(); if (c) { c.at = 'mate'; h.carry = c; } }); return; } if (h.at !== 'intake') { h.at = 'intake'; return face('intake', 'idle', () => { h.wait = 4; }); } h.wait = 3; return; }
    if (h.job === 'systems') { const w = Object.keys(RULES.fix).filter(k => S[k] < .75).sort((a, b) => S[a] - S[b])[0]; if (w) { h.at = w; return face(w, 'fix', () => { h.wait = RULES.fix[w] * 2.2; h.job2 = w; }); } if (h.job2) { S[h.job2] = 1; this.tell('matefixed', { id: h.job2 }); h.job2 = null; } }
    const all = h.job === 'systems' ? ['coolant', 'breakers', 'scrubber', 'drill'] : ['seat', 'table', 'coffee', 'intake', 'table'], n = all[(all.indexOf(h.at) + 1) % all.length]; h.at = n; const seat = n === 'seat' ? L.mateSeat : n === 'table' ? L.mateTable : null; h.sitting = null; if (seat) this.goTo(seat[0], seat[2], seat[3], 'sit', () => { h.wait = 45; }); else face(n, 'idle', () => { h.wait = 14; });
  }
}
