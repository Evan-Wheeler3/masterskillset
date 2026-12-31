// The scene without its picture: a street, five lamps, and somebody to walk it. Same input, same result.
export const RULES = { lamps: 5, gap: 7, speed: 3.6, grip: 7, reach: 2.5, wide: 2.6 };
export const lampAt = i => ({ x: (i - (RULES.lamps - 1) / 2) * RULES.gap, z: -1.6 });
export class Street {
  constructor() { this.me = { x: lampAt(0).x - 5, z: .6, vx: 0, vz: 0, face: Math.PI / 2 }; this.lit = Array(RULES.lamps).fill(false); this.busy = 0; this.next = null; this.done = false; this.end = lampAt(RULES.lamps - 1).x + 5; }
  get count() { return this.lit.filter(Boolean).length; }
  // x and y from -1 to 1. Returns what happened
  step(dt, { x = 0, y = 0 }) {
    const did = [], m = this.me; if (this.busy > 0) { x = y = 0; this.busy -= dt; if (this.busy <= .9 && this.next !== null) { this.lit[this.next] = true; did.push({ lit: this.next }); this.next = null; if (this.count === RULES.lamps) { this.done = true; did.push({ done: true }); } } }
    const k = 1 - Math.exp(-RULES.grip * dt); m.vx += (x * RULES.speed - m.vx) * k; m.vz += (-y * RULES.speed - m.vz) * k; m.x = Math.max(-this.end, Math.min(this.end, m.x + m.vx * dt)); m.z = Math.max(-.7, Math.min(RULES.wide, m.z + m.vz * dt)); if (Math.hypot(m.vx, m.vz) > .3) m.face = Math.atan2(m.vx, m.vz);
    if (this.busy <= 0 && !this.done) { const i = this.lit.findIndex((l, i) => !l && Math.hypot(lampAt(i).x - m.x, lampAt(i).z - m.z) < RULES.reach); if (i >= 0) { this.busy = 2; this.next = i; const l = lampAt(i); m.face = Math.atan2(l.x - m.x, l.z - m.z); did.push({ reach: i }); } } return did;
  }
}
