// The game without graphics. The black hole is at 0,0 and space is open in every direction. Hold: swing around the planet in reach.
// Let go: fly straight on. The hole's pull eats your speed all the time; planets give it back, once each. Out of speed, you fall in.
export const RULES = {
  size: .45, home: 30,               // the ship's radius; the orbit around the hole where a run starts
  start: 17, charge: 11, launch: 29, // speed in that orbit, gained per second while holding, and at most
  top: 29, topEnd: 44, stall: 7,     // the speed limit near the hole and far out; below stall you fall
  pull: 5, pullEnd: 16,          // speed lost per second, near and far out
  boost: 3.4, spin: 10, good: 1,     // gained by catching a new planet, and per second of swinging, for this many turns
  reach: 4.4, reachEnd: 3.3,         // how far above its surface a planet can catch you
  sink: .3, sinkMore: .7,            // the orbit shrinks, and faster the longer you stay
  clean: 1.1, crack: .95,            // leave within this many turns to keep the chain; turns before a cracked planet breaks
  first: 47, gap: 12.5, side: 15.5,  // where planets begin, and the space between them outwards and sideways
  scale: 10,                         // kilometres shown per unit
};
const TAU = Math.PI * 2, hash = (a, b, c) => { let t = Math.imul(a + 0x6D2B79F5 | 0, 1597334677) ^ Math.imul(b + 101 | 0, 1540483477) ^ Math.imul(c + 977 | 0, 374761393); t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const turnOf = a => a - TAU * Math.round(a / TAU);

export class Game {
  constructor(seed = 1, view = Math.PI / 2) {
    this.seed = seed; this.view = view; this.map = new Map(); this.me = { x: 0, y: 0, vx: 0, vy: 0 }; this.speed = RULES.start; this.orbit = { home: true, p: { x: 0, y: 0, r: 0 }, a: view - 2.4, R: RULES.home, turn: -1, in: 0, turned: 0 }; this.far = 0; this.chain = 0; this.time = 0; this.launched = false; this.armed = false; this.over = ''; this.held = false; this.place();
  }
  get hard() { return 1 - Math.exp(-this.far / 620); } // 0 at the start, near 1 far out
  get km() { return Math.floor(this.far * RULES.scale); }
  get top() { return RULES.top + (RULES.topEnd - RULES.top) * this.hard; }
  reach(p) { return p.r + RULES.reach + (RULES.reachEnd - RULES.reach) * this.hard; }
  // Every planet has a fixed place for a given seed, so space can be looked at anywhere without building it first
  planet(i, j, n) {
    const key = i * 100003 + j; if (this.map.has(key)) return this.map.get(key); const h = c => hash(this.seed, key, c); let p = null;
    if (h(0) > .07) { const d = RULES.first + i * RULES.gap + (h(1) - .5) * 5, a = (j + (i & 1) * .5 + (h(2) - .5) * .5) / n * TAU, q = h(3), big = h(4) < .09; p = { id: key, x: Math.cos(a) * d, y: Math.sin(a) * d, d, r: big ? 2.9 + h(5) * .7 : 1.15 + h(5) * 1.05, kind: q < .075 && i > 0 ? 'gold' : q > .93 - .16 * Math.min(1, i / 30) && i > 4 ? 'cracked' : 'plain', look: Math.floor(h(6) * 5), seed: h(7) * 100, used: false, gone: false }; }
    this.map.set(key, p); return p;
  }
  around(x, y, far) { const out = [], d = Math.hypot(x, y), a = Math.atan2(y, x), i0 = Math.max(0, Math.floor((d - far - RULES.first) / RULES.gap)), i1 = Math.floor((d + far - RULES.first) / RULES.gap) + 1; for (let i = i0; i <= i1; i++) { const ring = RULES.first + i * RULES.gap, n = Math.round(TAU * ring / RULES.side), wide = d < far ? Math.PI : Math.min(Math.PI, (far + 8) / Math.max(1, d - far * .4)), j0 = Math.floor((a - wide) / TAU * n) - 1, j1 = Math.min(j0 + n - 1, Math.ceil((a + wide) / TAU * n)); for (let j = j0; j <= j1; j++) { const p = this.planet(i, (j % n + n) % n, n); if (p && Math.hypot(p.x - x, p.y - y) < far) out.push(p); } } return out; }
  // The planet a press would catch now. A new one comes before one you have already used
  near() { let best = null, d0 = 1e9; for (const p of this.close) { if (p.gone) continue; const d = Math.hypot(this.me.x - p.x, this.me.y - p.y) - p.r, s = d + (p.used ? 9 : 0); if (d + p.r < this.reach(p) && s < d0) { d0 = s; best = p; } } return best; }
  // Where letting go now would lead: { p, d } for the first planet in reach of that line, with hit: true if it would crash
  ahead(far = this.orbit?.home ? 46 : 30) { const m = this.me; let out = null; for (const p of this.orbit?.home ? this.around(0, 0, 64) : this.close) { if (p.gone || p === this.orbit?.p) continue; const x = p.x - m.x, y = p.y - m.y, t = x * m.vx + y * m.vy; if (t < 0 || t > far) continue; const off = Math.abs(x * m.vy - y * m.vx); if (off < this.reach(p) * .95 && (!out || t < out.d)) out = { p, d: t, hit: off < p.r + RULES.size, off }; } return out; }
  // From the hole you leave away from the camera, and only towards a planet, so that a launch is never wasted
  get clear() { if (Math.abs(turnOf(Math.atan2(this.me.vy, this.me.vx) - this.view)) > .8) return false; const a = this.ahead(); return !!a && !a.hit; }
  look() { const m = this.me, l = this.last; if (l && Math.hypot(m.x - l.x, m.y - l.y) < 5) return; this.last = { x: m.x, y: m.y }; this.close = this.around(m.x, m.y, 46); }
  place() { const o = this.orbit, m = this.me; m.x = o.p.x + Math.cos(o.a) * o.R; m.y = o.p.y + Math.sin(o.a) * o.R; m.vx = -Math.sin(o.a) * o.turn; m.vy = Math.cos(o.a) * o.turn; this.look(); }
  step(dt, hold) {
    const out = [], m = this.me; if (this.over) return out; this.time += dt; const drop = !hold && this.held; this.held = hold; let o = this.orbit;
    if (o?.home) { if (hold) { this.armed = false; this.speed = Math.min(RULES.launch, this.speed + RULES.charge * dt); } else if (drop) this.armed = true; else if (!this.armed) this.speed = Math.max(RULES.start, this.speed - 4 * dt); o.a += this.speed / o.R * o.turn * dt; this.place(); if (this.armed && this.clear) { this.speed = Math.max(this.speed, 24); this.launch(out); } return out; }
    if (o && drop) { this.launch(out); o = null; } if (!o && hold) { const p = this.near(); if (p) o = this.grab(p, out); }
    const pull = RULES.pull + (RULES.pullEnd - RULES.pull) * this.hard;
    if (o) {
      o.in *= Math.exp(-6 * dt); o.R += o.in * dt - (RULES.sink + RULES.sinkMore * o.turned) * dt; const was = o.turned, w = this.speed / o.R; this.speed = Math.min(this.top, this.speed + (o.fresh && o.turned < RULES.good ? RULES.spin * (o.p.kind === 'gold' ? 1.6 : 1) : -pull) * dt); o.a += w * o.turn * dt; o.turned += w * dt / TAU; this.place(); if (o.turned >= 1 && was < 1) out.push({ type: 'loop' });
      if (o.p.kind === 'cracked' && o.turned > RULES.crack) { o.p.gone = true; out.push({ type: 'break', p: o.p }); this.launch(out); } else if (o.R < o.p.r + RULES.size) this.end('crash', out, o.p);
    } else {
      this.speed -= pull * dt; m.x += m.vx * this.speed * dt; m.y += m.vy * this.speed * dt; this.look();
      for (const p of this.close) if (!p.gone && Math.hypot(m.x - p.x, m.y - p.y) < p.r + RULES.size * .6) { this.end('crash', out, p); break; }
    }
    if (!this.over && (this.speed < RULES.stall || Math.hypot(m.x, m.y) < 20)) this.end('fell', out); this.far = Math.max(this.far, Math.hypot(m.x, m.y) - RULES.home); return out;
  }
  grab(p, out) {
    const m = this.me, x = m.x - p.x, y = m.y - p.y, R = Math.hypot(x, y), turn = x * m.vy - y * m.vx >= 0 ? 1 : -1, fresh = !p.used; this.orbit = { p, a: Math.atan2(y, x), R, turn, in: Math.max((x * m.vx + y * m.vy) / R * this.speed, -(R - p.r - 1.3) * 6), turned: 0, fresh };
    if (fresh) { p.used = true; this.chain++; this.speed = Math.min(this.top, this.speed + RULES.boost * (p.kind === 'gold' ? 2.6 : Math.min(1.5, .8 + this.chain * .05))); } out.push({ type: 'grab', p, fresh, chain: this.chain }); return this.orbit;
  }
  launch(out) { const t = this.orbit.turned, home = this.orbit.home, lost = !home && t > RULES.clean && this.chain > 2 ? this.chain : 0; if (!home && t > RULES.clean) this.chain = 0; this.orbit = null; this.launched = true; out.push({ type: 'launch', home, lost }); }
  end(why, out, p) { this.over = why; out.push({ type: 'over', why, p }); }
}
// A robot with a reaction time. skill 1 waits for a good line; lower presses at random more often
export const robot = (skill, rnd = Math.random) => { let wait = 0, hold = false; return (g, dt) => {
  if ((wait -= dt) > 0) return hold; if (g.orbit?.home) { if (!hold && !g.armed) { hold = true; wait = 1; } else hold = false; return hold; } if (rnd() > skill) { if (rnd() < .05) { hold = !hold; wait = .1; } return hold; }
  if (g.orbit) { const a = g.ahead(24), o = g.orbit; if (a && !a.hit && !a.p.used && a.p.d > o.p.d + 3 && a.off < g.reach(a.p) * .85 || o.R < o.p.r + .9 && g.me.vx * g.me.x + g.me.vy * g.me.y > 0) { hold = false; wait = .05; } }
  else { const p = g.near(); if (p && !p.used) { const t = (p.x - g.me.x) * g.me.vx + (p.y - g.me.y) * g.me.vy; if (t < 1.8 || Math.hypot(p.x - g.me.x, p.y - g.me.y) < p.r + 1.8) hold = true; } else hold = false; } return hold; }; };
