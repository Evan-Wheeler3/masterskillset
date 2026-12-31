// Random numbers and noise that always give the same answer for the same seed. No graphics here: workers and tests use it too.
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

export function hash(...n) {
  let h = 2166136261;
  for (const v of n) { h = Math.imul(h ^ (v | 0), 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); h ^= h >>> 15; }
  return h >>> 0;
}
export const seedOf = text => hash(...[...String(text)].map(c => c.codePointAt(0)));

export class Rng {
  constructor(seed) { this.s = seed >>> 0; }
  next() { let t = this.s = this.s + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  range(a, b) { return a + (b - a) * this.next(); }
  int(a, b) { return Math.floor(this.range(a, b + 1)); }
  pick(list) { return list[Math.floor(this.next() * list.length)]; }
  shuffle(list) { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
}

// Gradient noise in three dimensions, about -1 to 1
export class Noise {
  constructor(seed) {
    const r = new Rng(seed), p = r.shuffle(Array.from({ length: 256 }, (_, i) => i));
    this.p = new Uint8Array(512).map((_, i) => p[i & 255]);
  }
  at(x, y, z) {
    const P = this.p, fx = Math.floor(x), fy = Math.floor(y), fz = Math.floor(z), X = fx & 255, Y = fy & 255, Z = fz & 255;
    x -= fx; y -= fy; z -= fz;
    const u = x * x * x * (x * (x * 6 - 15) + 10), v = y * y * y * (y * (y * 6 - 15) + 10), w = z * z * z * (z * (z * 6 - 15) + 10);
    const A = P[X] + Y, B = P[X + 1] + Y, AA = P[A] + Z, AB = P[A + 1] + Z, BA = P[B] + Z, BB = P[B + 1] + Z;
    const a = grad(P[AA], x, y, z), b = grad(P[BA], x - 1, y, z), c = grad(P[AB], x, y - 1, z), d = grad(P[BB], x - 1, y - 1, z);
    const e = grad(P[AA + 1], x, y, z - 1), f = grad(P[BA + 1], x - 1, y, z - 1), g = grad(P[AB + 1], x, y - 1, z - 1), h = grad(P[BB + 1], x - 1, y - 1, z - 1);
    const l = a + u * (b - a), m = c + u * (d - c), n = e + u * (f - e), o = g + u * (h - g), q = l + v * (m - l), s = n + v * (o - n);
    return q + w * (s - q);
  }
  fbm(x, y, z, oct, gain = .5) { let s = 0, a = 1, t = 0; for (let i = 0; i < oct; i++) { s += a * this.at(x, y, z); t += a; a *= gain; x = x * 2.03 + 17.1; y = y * 2.03 + 5.7; z = z * 2.03 + 31.3; } return s / t; }
  // sharp crests, 0 to 1
  ridge(x, y, z, oct) { let s = 0, a = .5, w = 1; for (let i = 0; i < oct; i++) { let n = 1 - Math.abs(this.at(x, y, z)) * 1.35; n = n < 0 ? 0 : n * n * w; w = clamp(n * 1.6); s += n * a; a *= .5; x = x * 2.07 + 11.3; y = y * 2.07 + 7.9; z = z * 2.07 + 3.1; } return s; }
}
function grad(h, x, y, z) { const k = h & 15, u = k < 8 ? x : y, v = k < 4 ? y : k === 12 || k === 14 ? x : z; return (k & 1 ? -u : u) + (k & 2 ? -v : v); }
