// The rules of the Net, without pictures: a shift of mending, a night of keeping out of sight, and one fight. net.js draws it; test.mjs plays it.
import { clamp } from './rules.js';
export const NET = { walk: 1.45, hurry: 2.7, body: .27, debt: 14000, fine: 200, band: [.55, .77], rise: .46, fall: .34, tight: 4.5, hold: { relay: 2.2, filter: 3 }, sight: 8.5, cone: .82, me: 5, foe: 8, wind: .62, parry: .38, reel: 1.05, reach: 1.55, jab: .46 };
const BEAT = [[2.7, -42.6], [2.7, -48.8], [-2.4, -48.8], [-2.6, -42.6]], turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k, HOME = 6, LIFT = 8;
export class Net {
  constructor(layout, saved = {}) {
    this.L = layout; this.stage = saved.stage || 'wake'; if (this.stage === 'fight' || this.stage === 'lift' || this.stage === 'ride') this.stage = 'night'; this.debt = saved.debt ?? NET.debt; this.done = { leak: false, relay: false, filter: false, ...saved.done }; this.told = { ...saved.told }; this.time = 0; this.events = []; this.fixing = 0; this.gauge = { v: .2, k: 0, burst: 0 };
    this.me = { x: .5, z: 6.9, yaw: 0, pitch: 0, vx: 0, vz: 0, seat: false, hp: NET.me, block: 0, jab: 0, hurt: 0, ...saved.me }; const s = layout.sit, h = layout.host; this.dray = { x: s[0], z: s[2], yaw: s[3], act: 'sit' }; this.host = { x: h[0], z: h[2], yaw: Math.PI, act: 'idle' }; this.warden = { x: -3, z: -49.7, yaw: 0, act: 'idle', leg: 0, wait: 0 }; this.foe = null; this.alarm = 0; this.card = false; if (this.night) this.dusk();
  }
  get save() { const m = this.me; return { stage: this.stage, debt: this.debt, done: { ...this.done }, told: { ...this.told }, me: this.night ? undefined : { x: m.x, z: m.z, yaw: m.yaw } }; }
  get night() { return ['night', 'lift', 'fight', 'ride'].includes(this.stage); }
  tell(type, more) { this.events.push({ type, ...more }); }
  dusk() { this.stage = 'night'; this.card = false; this.alarm = 0; this.foe = null; Object.assign(this.me, { x: .5, z: 6.9, yaw: 0, pitch: 0, vx: 0, vz: 0, hp: NET.me, block: 0, jab: 0 }); Object.assign(this.warden, { x: BEAT[0][0], z: BEAT[0][1], leg: 1, wait: 2, act: 'idle' }); }
  back(why) { this.debt += NET.fine; this.dusk(); this.tell('back', { why }); }

  // ---- Walking: the middle of the body stays on one of the floors
  free(x, z) { const on = this.L.floor.some(([a, b, c, d], i) => x >= a && x <= b && z >= c && z <= d && !(i === HOME && this.night) && !(i === LIFT && !['fight', 'ride', 'end'].includes(this.stage))); if (!on) return false; const r = NET.body, [, cz, cr] = this.L.column; if (Math.hypot(x, z - cz) < cr + r) return false; if (this.L.solids.some(([a, b, c, d]) => x > a - r && x < b + r && z > c - r && z < d + r)) return false; return ![this.dray, this.host, this.warden, this.foe].some(p => p && p.act !== 'down' && p.act !== 'gone' && Math.hypot(x - p.x, z - p.z) < .5 && Math.hypot(this.me.x - p.x, this.me.z - p.z) >= Math.hypot(x - p.x, z - p.z)); }
  walk(dt, c = {}) {
    const m = this.me, top = (c.fast && !m.block ? NET.hurry : NET.walk) * (m.block ? .6 : 1), s = Math.sin(m.yaw), k = Math.cos(m.yaw), tx = (c.x * k - c.y * s || 0) * top, tz = (-c.x * s - c.y * k || 0) * top, a = 1 - Math.exp(-(c.x || c.y ? 7 : 10) * dt); m.vx += (tx - m.vx) * a; m.vz += (tz - m.vz) * a;
    if (this.free(m.x + m.vx * dt, m.z)) m.x += m.vx * dt; else m.vx = 0; if (this.free(m.x, m.z + m.vz * dt)) m.z += m.vz * dt; else m.vz = 0;
  }
  get room() { const { x, z } = this.me; return x > 4.4 ? 'home' : z > 0 ? 'berths' : z > -40 ? 'bridge' : z > -52 ? 'hub' : 'lift'; }

  // ---- What the player could do here
  offer() {
    const m = this.me, L = this.L; if (this.stage === 'fight') return null; let best = null, score = .3; const look = [-Math.sin(m.yaw), -Math.cos(m.yaw)], test = (id, x, z, lx, lz, r) => { const d = Math.hypot(m.x - x, m.z - z); if (d > r) return; const a = lx - m.x, b = lz - m.z, l = Math.hypot(a, b) || 1, s = (a * look[0] + b * look[1]) / l - d * .2; if (s > score) { score = s; best = id; } };
    for (const [id, s] of Object.entries(L.spots)) test(id, s.at[0], s.at[2], s.look[0], s.look[2], 1.25); for (const id of ['dray', 'host', 'warden']) { const p = this[id]; if (id === 'warden' && this.night) continue; test(id, p.x, p.z, p.x, p.z, 1.9); } const D = this.done, st = this.stage;
    if (best === 'dray') return st === 'night' || st === 'lift' ? { id: best, label: 'Dray is asleep' } : { id: best, label: 'Talk to Dray', go: true }; if (best === 'host') return { id: best, label: 'Talk to the resident', go: true }; if (best === 'warden') return { id: best, label: 'Talk to the warden', go: true };
    if (best in D) { const what = { leak: 'Tighten the coupling', relay: 'Reset the relays', filter: 'Change the rain filter' }[best], fine = { leak: 'The coupling holds', relay: 'Relays are in', filter: 'The water runs clean' }[best]; return D[best] ? { id: best, label: fine } : st !== 'shift' ? null : best === 'leak' ? { id: best, label: what, gauge: true, hold: true } : { id: best, label: what, hold: NET.hold[best] }; }
    if (best === 'bunk') return st === 'bed' ? { id: best, label: 'Lie down and wait', go: true } : { id: best, label: 'Your berth' }; if (best === 'card') return st === 'night' ? { id: best, label: 'Take the lift card', go: true } : null; if (best === 'lift') return st === 'lift' ? { id: best, label: 'Use the card', go: true } : st === 'ride' ? null : { id: best, label: 'The lift is locked' }; if (best === 'ride') return st === 'ride' ? { id: best, label: 'Go down', go: true } : null; return null;
  }
  act(o) {
    if (!o?.go) return; const st = this.stage; if (o.id === 'dray') { this.tell('talk', { who: 'dray', scene: st === 'wake' ? 'dray_first' : st === 'back' ? 'dray_plan' : st === 'bed' ? 'dray_bed' : 'dray_shift' }); if (st === 'wake') this.stage = 'shift'; if (st === 'back') this.stage = 'bed'; }
    else if (o.id === 'host') this.tell('talk', { who: 'host', scene: this.done.filter ? 'host_after' : 'host' }); else if (o.id === 'warden') this.tell('talk', { who: 'warden', scene: 'warden' }); else if (o.id === 'bunk') { this.debt--; this.dusk(); this.tell('night'); } else if (o.id === 'card') { this.card = true; this.stage = 'lift'; this.tell('card'); }
    else if (o.id === 'lift') { this.stage = 'fight'; this.warden.act = 'gone'; this.foe = { x: 0, z: -53.4, yaw: 0, hp: NET.foe, act: 'close', t: 0, n: 0 }; this.me.hp = NET.me; this.tell('fight'); } else if (o.id === 'ride') { this.stage = 'end'; this.tell('ride'); }
  }
  finish(id) { this.done[id] = true; this.fixing = 0; this.tell('fixed', { id }); if (this.stage === 'shift' && Object.values(this.done).every(Boolean)) { this.stage = 'back'; this.tell('shiftdone'); } }
  // Two sorts of mending: hold until it is done, or keep a needle in its band
  hold(o, held, dt) {
    const g = this.gauge; if (o?.gauge) { const [lo, hi] = NET.band; g.v = clamp(g.v + (held ? NET.rise * (.7 + .5 * g.v) : -NET.fall) * dt, .05, 1.1); g.on = true; if (g.v > lo && g.v < hi) g.k += dt / NET.tight; else g.k = Math.max(0, g.k - dt * .06); if (g.v > 1) { g.v = .3; g.k *= .5; this.tell('burst'); } if (g.k >= 1) { g.on = false; this.finish('leak'); } return g.k; }
    g.on = false; g.v = Math.max(.2, g.v - dt * NET.fall); if (!o?.hold || !held) { this.fixing = 0; return 0; } this.fixing += dt; if (this.fixing >= o.hold) { this.finish(o.id); return 0; } return this.fixing / o.hold;
  }

  // ---- The warden's round, and what the warden sees
  sees() { const w = this.warden, m = this.me; if (m.z > -39.6) return 0; const dx = m.x - w.x, dz = m.z - w.z, d = Math.hypot(dx, dz); if (d < .9) return 3; if (d > NET.sight) return 0; const off = Math.abs(turn(0, Math.atan2(dx, dz) - w.yaw, 1)), run = Math.hypot(m.vx, m.vz) > 1.8; if (off > NET.cone) return run && d < 5 ? .5 : 0; const [cx, cz, r] = this.L.column, k = clamp(((cx - w.x) * dx + (cz - w.z) * dz) / (d * d)); if (Math.hypot(w.x + dx * k - cx, w.z + dz * k - cz) < r) return 0; return (1.9 - 1.3 * d / NET.sight) * (run ? 1.4 : 1); }
  patrol(dt) { const w = this.warden; if (w.wait > 0) { w.wait -= dt; w.act = 'idle'; const [x, z] = BEAT[w.leg]; if (w.wait < .8) w.yaw = turn(w.yaw, Math.atan2(x - w.x, z - w.z), 1 - Math.exp(-5 * dt)); } else { const [x, z] = BEAT[w.leg], dx = x - w.x, dz = z - w.z, d = Math.hypot(dx, dz); w.act = 'walk'; if (d < .05) { w.leg = (w.leg + 1) % BEAT.length; w.wait = w.leg === 0 || w.leg === 2 ? 3.4 : 1; } else { const k = Math.min(d, .95 * dt); w.x += dx / d * k; w.z += dz / d * k; w.yaw = turn(w.yaw, Math.atan2(dx, dz), 1 - Math.exp(-6 * dt)); } }
    const s = this.sees(), was = this.alarm; this.alarm = clamp(this.alarm + (s ? s * dt : -.35 * dt)); if (was < .35 && this.alarm >= .35) this.tell('notice'); if (this.alarm >= 1) this.back('seen'); }

  // ---- The fight: guard as the blow comes and the other one is open for a moment
  fight(dt, c = {}) {
    const m = this.me, f = this.foe; m.jab = Math.max(0, m.jab - dt); m.hurt = Math.max(0, m.hurt - dt); m.block = c.block ? m.block + dt : 0; const dx = m.x - f.x, dz = m.z - f.z, d = Math.hypot(dx, dz); if (f.act !== 'down') f.yaw = turn(f.yaw, Math.atan2(dx, dz), 1 - Math.exp(-(f.act === 'reel' ? 1 : 9) * dt)); f.t += dt; const to = (a) => { f.act = a; f.t = 0; };
    if (c.hit && !m.block && !m.jab && f.act !== 'down') { m.jab = NET.jab; this.tell('jab'); const face = (-Math.sin(m.yaw) * -dx + -Math.cos(m.yaw) * -dz) / (d || 1); if (d < NET.reach && face > .8) { if (f.act === 'reel' || f.act === 'wind' && f.t < .3) { f.hp--; this.tell('land'); if (f.hp <= 0) { to('down'); this.stage = 'ride'; this.tell('won'); return; } } else this.tell('blocked'); } }
    if (f.act === 'close') { if (d > 1.15) { const k = Math.min(d - 1.1, 1.7 * dt); f.x += dx / d * k; f.z += dz / d * k; } else to('wait'); }
    else if (f.act === 'wait') { if (d > 1.6) to('close'); else if (f.t > .45 + .5 * ((f.n * .618) % 1)) { f.n++; to('wind'); this.tell('wind'); } }
    else if (f.act === 'wind') { if (f.t > NET.wind) { to('swing'); if (d > NET.reach + .1) this.tell('miss'); else if (m.block && m.block < NET.parry + .1) { to('reel'); this.tell('parry'); } else if (m.block) this.tell('guard'); else { m.hp--; m.hurt = .5; this.tell('hurt'); if (m.hp <= 0) return this.back('beaten'); } } }
    else if (f.act === 'swing') { if (f.t > .4) to(d > 1.6 ? 'reel' : 'wait'); } else if (f.act === 'reel' && f.t > NET.reel) to('wait');
  }
  tick(dt) { this.time += dt; if (this.stage === 'night' || this.stage === 'lift') this.patrol(dt); }
}
