// The course: a safe line is drawn first, then rocks go up around it and motes along it. No graphics here, so it can be tested alone.
import { rng, clamp, mix, noise } from './shapes.js';

export const HALF = 21, TOP = 28, DEEP = -16, STEP = 46, PER = 48;
export const dives = k => { const j = k % PER; return (j >= 10 && j <= 16) || (j >= 30 && j <= 38); };   // stretches where the lights lead under water
export const centre = z => 62 * Math.sin(z / 430) + 30 * Math.sin(z / 205 + 1.3);   // z = metres flown
const KIND = { karst: 15, mesa: 26, spire: 7.5, stack: 11 };

export class Course {
  constructor(seed, sea = 0) { this.sea = sea; this.biome = sea % 4; this.r = rng(seed); this.pts = [{ x: 0, y: 9 }, { x: 0, y: 9 }, { x: 0, y: 8 }, { x: 0, y: 8 }]; this.base = 0; this.seg = 0; this.rocks = []; this.motes = []; this.next = 0; this.arch = 5; this.run = 0; this.id = 0; }
  point(i) { // waypoint i, made in order
    while (this.pts.length <= i) {
      const k = this.pts.length, p = this.pts[k - 1], r = this.r, hard = clamp(this.sea * .22 + k / 400, 0, 1);
      if (k === this.arch) { this.pts.push({ x: (r() - .5) * 13, y: dives(k) ? -8 - r() * 5 : 5 + r() * 11, arch: true }); this.arch += 7 + (r() * 6 | 0); this.run = 0; continue; }
      const near = this.arch - k < 2, reach = near ? 11 : mix(9, 17, hard);
      let x = clamp(p.x + (r() * 2 - 1) * reach, -HALF + 3, HALF - 3), y;
      if (near) x *= .55;
      if (dives(k)) { this.pts.push({ x, y: dives(k + 1) ? clamp((p.y < -3 ? p.y : -10) + (r() * 2 - 1) * 8, DEEP + 3, -6) : -6 }); this.run = 0; continue; }
      if (dives(k - 1)) { this.pts.push({ x, y: 11 }); continue; }
      if (this.run > 0) { this.run--; y = 1.7; } else if (r() < .26 && !near) { this.run = 1 + (r() * 2 | 0); y = 1.7; } else y = clamp(p.y + (r() * 2 - 1) * 10, 4, TOP - 7);
      this.pts.push({ x, y });
    }
    return this.pts[i];
  }
  safe(z) { // smooth path through the waypoints
    const f = Math.max(z, 0) / STEP, i = f | 0, t = f - i, a = this.point(Math.max(i - 1, 0)), b = this.point(i), c = this.point(i + 1), d = this.point(i + 2);
    const cr = (a, b, c, d) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    return { x: clamp(cr(a.x, b.x, c.x, d.x), -HALF, HALF), y: clamp(cr(a.y, b.y, c.y, d.y), DEEP, TOP) };
  }
  add(kind, z, x, s, sy, face) { const o = { id: this.id++, kind, z, x: centre(z) + x, s, sy: s * sy, rot: face ?? this.r() * 6.283, seed: this.r(), biome: this.biome, passed: false }; this.rocks.push(o); return o; }
  // Lowest x distance from the safe line over the length of a rock
  room(z, R, side) { let m = side > 0 ? -1e9 : 1e9; for (let d = -R - 8; d <= R + 8; d += 6) { const w = this.safe(z + d).x + centre(z + d) - centre(z); m = side > 0 ? Math.max(m, w) : Math.min(m, w); } return m; }
  extend(to) {
    const r = this.r;
    while (this.next < to) {
      const i = this.seg++, z = this.next = i * STEP, p = this.point(i), hard = clamp(this.sea * .22 + i / 400, 0, 1);
      if (p.arch) this.add('arch', z, 0, 1, 1, Math.atan((centre(z + 5) - centre(z - 5)) / 10) * -1);
      else if (i > 3 && !this.point(i + 1).arch && !(i && this.point(i - 1).arch)) {
        const n = r() < mix(.55, .95, hard) ? (r() < mix(.25, .6, hard) ? 2 : 1) : 0;
        for (let k = 0, side = r() < .5 ? -1 : 1; k < n; k++, side = -side) {
          const kind = r() < .42 ? 'spire' : r() < .5 ? 'stack' : 'karst', s = .75 + r() * .5, R = KIND[kind] * s * 1.32, zz = z + (r() - .5) * 24;
          const x = this.room(zz, R, side) + side * (R + mix(8.5, 5.2, hard) + r() * 7);
          this.add(kind, zz, x, s, kind === 'stack' ? .8 + r() * .7 : .8 + r() * .8);
        }
      }
      // Walls of the strait, then islands on the horizon
      for (const side of [-1, 1]) {
        if (r() < .60) { const s = .8 + r() * .8, big = r() < .42; if (big) this.add('mesa', z + r() * 30, side * (78 + r() * 60), s * .9, .8 + r() * .6, -side * .8); else this.add('karst', z + r() * 30, side * (58 + r() * 70), s, .8 + r()); }
        if (r() < .30) this.add('karst', z + r() * 40, side * (150 + r() * 190), 1.2 + r() * 1.3, .7 + r() * .9);
        if (i % 9 === (side > 0 ? 2 : 6)) this.add('island', z + 400, side * (520 + r() * 420), .75 + r() * .8, .7 + r() * .7);
      }
      // Motes follow the safe line in runs
      if (i > 1 && (noise(i * .37, 5, 2) > .36 || p.arch || dives(i))) for (let k = 0; k < 6; k++) { const mz = z - STEP / 2 + k / 6 * STEP, q = this.safe(mz); this.motes.push({ z: mz, x: centre(mz) + q.x, y: q.y + (q.y < 3 && q.y > 0 ? .5 : 0), kind: q.y < -3 ? 2 : p.arch && k === 3 ? 1 : 0, got: 0 }); }
    }
  }
  // Makes a clearing for the gate that opens when a serpent falls
  gate(from) {
    const k = Math.ceil(from / STEP), z = k * STEP; this.point(k + 3); this.pts[k] = { x: 0, y: 13 }; this.arch = Math.max(this.arch, this.pts.length + 1);
    this.rocks = this.rocks.filter(o => o.kind === 'island' || Math.abs(o.z - z) > 105 || (Math.abs(o.x - centre(o.z)) > 55 && o.kind !== 'arch')); this.motes = this.motes.filter(m => Math.abs(m.z - z) > 60); this.sea++; this.biome = this.sea % 4; for (const o of this.rocks) if (o.z > z) o.biome = this.biome; return z;
  }
  trim(z) { if (this.rocks.length && this.rocks.some(o => o.z < z - (o.kind === 'island' ? 260 : 60))) this.rocks = this.rocks.filter(o => o.z > z - (o.kind === 'island' ? 260 : 60)); while (this.motes.length && this.motes[0].z < z - 12) this.motes.shift(); }
}
