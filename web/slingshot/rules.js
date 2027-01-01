// The game without graphics. Up is +y. Hold: swing around the planet in reach. Let go: fly straight on. The black hole climbs after you.
export const RULES = {
  half: 5.6, size: .26,            // walls are at x = ±half; the ship's radius
  start: 7.5, cruise: 7, top: 17,  // speed at launch, the speed you drift back to, and the limit
  drag: .1, spin: 2.9, boost: .9,  // speed lost while coasting, gained while swinging, and given by each new planet
  reach: 2.3, reachEnd: 1.65,      // how far above its surface a planet can catch you: at the start, and far out
  sink: .22, sinkMore: .2,         // the orbit shrinks, and faster the longer you stay
  hole: 3.6, holeEnd: 11.5, lag: 13.5, // the hole's speed at the start and far out, and the most it falls behind
  clean: 1.2,                      // leave within this many turns to keep the chain. A longer chain gives more speed
  crack: 1.15,                     // turns before a cracked planet breaks
  scale: 10,                       // kilometres shown per unit
};
const TAU = Math.PI * 2, random = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

export class Game {
  constructor(seed = 1) {
    this.rnd = random(seed); this.planets = []; this.lastX = 0; this.lastY = 0; this.id = 0; this.make(0, 0, 1, 'plain');
    const p = this.planets[0]; this.me = { x: p.r + 1.5, y: 0, vx: 0, vy: 1 }; this.speed = RULES.start; this.orbit = { p, a: 0, R: p.r + 1.5, turn: 1, in: 0, turned: 0, free: true }; this.hole = -13; this.far = 0; this.chain = 0; this.time = 0; this.launched = false; this.over = ''; this.held = false; this.grow();
  }
  get hard() { return 1 - Math.exp(-this.far / 420); } // 0 at the start, near 1 far out
  get km() { return Math.floor(this.far * RULES.scale); }
  reach(p) { return p.r + RULES.reach + (RULES.reachEnd - RULES.reach) * this.hard; }
  make(x, y, r, kind) { const p = { id: this.id++, x, y, r, kind, look: Math.floor(this.rnd() * 5), seed: this.rnd() * 100, used: false, gone: false }; this.planets.push(p); return p; }
  grow() {
    while (this.lastY < this.me.y + 34) {
      const h = 1 - Math.exp(-this.lastY / 420), y = this.lastY + 4.9 + h * 1.5 + this.rnd() * 1.5, r = .85 + this.rnd() * .75 - h * .15; let x; const side = this.lastX > 2 ? -1 : this.lastX < -2 ? 1 : this.rnd() < .5 ? -1 : 1;
      x = this.lastX + side * (1.4 + this.rnd() * 3.3); x = Math.max(-RULES.half + r + 1, Math.min(RULES.half - r - 1, x)); const n = this.id, q = this.rnd(), kind = n > 3 && n % 8 === 0 ? 'gold' : this.lastY > 55 && q < .12 + .3 * h ? 'cracked' : 'plain'; this.make(x, y, r, kind); this.lastX = x; this.lastY = y;
    }
    while (this.planets.length && this.planets[0].y < this.hole - 6) this.planets.shift();
  }
  // The planet a press would catch now. A new one comes before one you have already used
  near() { let best = null, d0 = 1e9; for (const p of this.planets) { if (p.gone) continue; const d = Math.hypot(this.me.x - p.x, this.me.y - p.y) - p.r; const s = d + (p.used ? 9 : 0); if (d + p.r < this.reach(p) && s < d0) { d0 = s; best = p; } } return best; }
  // Where letting go now would lead: { p, d } for the first planet caught, with hit: true if it would crash
  ahead(far = 15) { const m = this.me; let out = null; for (const p of this.planets) { if (p.gone || p === this.orbit?.p) continue; const x = p.x - m.x, y = p.y - m.y, t = x * m.vx + y * m.vy; if (t < 0 || t > far) continue; const off = Math.abs(x * m.vy - y * m.vx); if (off < this.reach(p) * .96 && (!out || t < out.d)) out = { p, d: t, hit: off < p.r + RULES.size, off }; } return out; }
  step(dt, hold) {
    const out = [], m = this.me; if (this.over) return out; this.time += dt; const press = hold && !this.held, drop = !hold && this.held; this.held = hold;
    let o = this.orbit; if (o?.free) { if (press) o.free = false; } else if (o && drop) { this.launch(out); o = null; }
    if (!o && hold && this.launched) { const p = this.near(); if (p) o = this.grab(p, out); }
    if (o) {
      o.in *= Math.exp(-9 * dt); o.R += o.in * dt; const was = o.turned; if (!o.free) { o.R -= (RULES.sink + RULES.sinkMore * o.turned) * dt; this.speed = Math.min(RULES.top, this.speed + RULES.spin * dt * (o.p.kind === 'gold' ? 1.7 : 1)); }
      const w = this.speed / o.R * o.turn; o.a += w * dt; if (!o.free) o.turned += Math.abs(w) * dt / TAU; m.x = o.p.x + Math.cos(o.a) * o.R; m.y = o.p.y + Math.sin(o.a) * o.R; m.vx = -Math.sin(o.a) * o.turn; m.vy = Math.cos(o.a) * o.turn;
      if (Math.floor(o.turned) > Math.floor(was)) out.push({ type: 'loop', n: Math.floor(o.turned) });
      if (o.p.kind === 'cracked' && o.turned > RULES.crack) { o.p.gone = true; out.push({ type: 'break', p: o.p }); this.launch(out); }
      else if (o.R < o.p.r + RULES.size) this.end('crash', out, o.p);
    } else {
      this.speed += (RULES.cruise + 3.5 * this.hard - this.speed) * RULES.drag * dt; m.x += m.vx * this.speed * dt; m.y += m.vy * this.speed * dt;
      const wall = RULES.half - RULES.size; if (Math.abs(m.x) > wall) { m.x = Math.sign(m.x) * wall; if (m.vx * m.x > 0) { m.vx *= -1; out.push({ type: 'wall', x: m.x, y: m.y }); } }
      for (const p of this.planets) if (!p.gone && Math.hypot(m.x - p.x, m.y - p.y) < p.r + RULES.size * .6) { this.end('crash', out, p); break; }
    }
    if (this.launched) { this.hole += (RULES.hole + (RULES.holeEnd - RULES.hole) * (1 - Math.exp(-this.far / 560))) * dt; this.hole = Math.max(this.hole, m.y - RULES.lag); }
    for (const p of this.planets) if (!p.gone && p.y < this.hole + .6) { p.gone = true; out.push({ type: 'eaten', p }); }
    if (!this.over && m.y < this.hole + .5) this.end('hole', out); if (m.y > this.far) this.far = m.y; this.grow(); return out;
  }
  grab(p, out) {
    const m = this.me, x = m.x - p.x, y = m.y - p.y, R = Math.hypot(x, y), turn = x * m.vy - y * m.vx >= 0 ? 1 : -1; this.orbit = { p, a: Math.atan2(y, x), R, turn, in: Math.max((x * m.vx + y * m.vy) / R * this.speed, -(R - p.r - .55) * 9), turned: 0, free: false };
    const fresh = !p.used; if (fresh) { p.used = true; this.chain++; this.speed = Math.min(RULES.top, this.speed + RULES.boost * (p.kind === 'gold' ? 3 : Math.min(1.5, .6 + this.chain * .09))); } out.push({ type: 'grab', p, fresh, chain: this.chain }); return this.orbit;
  }
  launch(out) { const t = this.orbit.turned; this.orbit = null; this.launched = true; const lost = t > RULES.clean && this.chain > 2 ? this.chain : 0; if (t > RULES.clean) this.chain = 0; out.push({ type: 'launch', turned: t, lost }); }
  end(why, out, p) { this.over = why; out.push({ type: 'over', why, p }); }
}
// A robot with a reaction time. skill 1 waits for a good line; 0 presses at random
export const robot = (skill, rnd = Math.random) => { let wait = 0, hold = false; return (g, dt) => {
  if ((wait -= dt) > 0) return hold; if (rnd() > skill) { if (rnd() < .05) { hold = !hold; wait = .1; } return hold; }
  if (g.orbit) { const a = g.ahead(13); if (!hold) { hold = true; wait = .1; } else if (a && !a.hit && a.p.y > g.orbit.p.y && a.off < g.reach(a.p) * .85 || g.orbit.R < g.orbit.p.r + .5 && g.me.vy > .2) { hold = false; wait = .05; } }
  else { const p = g.near(); if (p && !p.used) { const t = (p.x - g.me.x) * g.me.vx + (p.y - g.me.y) * g.me.vy; if (t < .9 || Math.hypot(p.x - g.me.x, p.y - g.me.y) < p.r + .9) hold = true; } else hold = false; } return hold; }; };
