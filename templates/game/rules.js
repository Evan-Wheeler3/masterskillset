// The game without its picture. Same seed and same input give the same game, which is what makes it testable.
export const RULES = { seconds: 45, size: 14, speed: 9, grip: 7, coins: 12, reach: 1.1 };
export const random = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export class Game {
  constructor(seed = 1) { this.rnd = random(seed); this.me = { x: 0, z: 0, vx: 0, vz: 0 }; this.left = RULES.seconds; this.score = 0; this.over = false; this.coins = Array.from({ length: RULES.coins }, () => this.place({})); }
  place(c) { do { c.x = (this.rnd() * 2 - 1) * RULES.size; c.z = (this.rnd() * 2 - 1) * RULES.size; } while (Math.hypot(c.x - this.me.x, c.z - this.me.z) < 3); return c; }
  // x and y from -1 to 1. Returns what happened, for sound and effects
  step(dt, { x, y }) {
    const did = []; if (this.over) return did; const m = this.me, k = 1 - Math.exp(-RULES.grip * dt); m.vx += (x * RULES.speed - m.vx) * k; m.vz += (-y * RULES.speed - m.vz) * k;
    for (const [a, v] of [['x', 'vx'], ['z', 'vz']]) { m[a] += m[v] * dt; if (Math.abs(m[a]) > RULES.size) { m[a] = Math.sign(m[a]) * RULES.size; m[v] = 0; } }
    for (const c of this.coins) if (Math.hypot(c.x - m.x, c.z - m.z) < RULES.reach) { this.score++; did.push('coin'); this.place(c); }
    this.left -= dt; if (this.left <= 0) { this.left = 0; this.over = true; did.push('over'); } return did;
  }
}
