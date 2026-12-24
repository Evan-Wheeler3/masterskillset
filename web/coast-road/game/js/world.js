// The mountain, the coast and the road. Pure maths, shared by the graphics and the physics.
const P = new Uint8Array(65536);
{ let s = 99; for (let i = 0; i < 65536; i++) { s = (Math.imul(s, 1103515245) + 12345) >>> 0; P[i] = s >>> 16; } }
export const hash = (x, y) => P[(Math.imul(x, 374761393) + Math.imul(y, 668265263) >>> 7) & 65535] / 255;
export const noise = (x, y) => {
  const a = Math.floor(x), b = Math.floor(y); let u = x - a, v = y - b;
  u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10);
  const p = hash(a, b), q = hash(a + 1, b), r = hash(a, b + 1), s = hash(a + 1, b + 1);
  return p + (q - p) * u + (r - p) * v + (p - q - r + s) * u * v;
};
const fbm = (x, y, o) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * (noise(x, y) * 2 - 1); const t = x * 1.6 + y * 1.2 + 7.3; y = -x * 1.2 + y * 1.6 + 3.1; x = t; a *= .5; } return s; };
const ridge = (x, y, o) => { let s = 0, a = .55, p = 1; for (let i = 0; i < o; i++) { let n = 1 - Math.abs(noise(x, y) * 2 - 1); n *= n; s += a * n * p; p = Math.min(1, n * 1.6); const t = x * 1.64 + y * 1.18 + 5.7; y = -x * 1.18 + y * 1.64 + 1.9; x = t; a *= .48; } return s; };
export const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

export const FINISH = 1200, HALF = 3.9;
// s = metres down the road (world z = -s). d = metres right of the centre line.
export const roadX = s => {
  const f = Math.max(0, s - 230), far = f < 800 ? .00042 * f * f : .00042 * 640000 + .672 * (f - 800);
  return -15 * (1 - Math.cos(s / 50)) * (1 - .45 * smooth(150, 420, s)) + 8.5 * Math.sin((s - 95) / 28) * smooth(95, 190, s) * (1 - smooth(1180, 1300, s)) + far;
};
export const roadDX = s => roadX(s + .5) - roadX(s - .5);
export const roadY = s => 66 - .052 * Math.min(s, 1000) - .02 * Math.max(0, s - 1000) - 1.2 * Math.sin(s / 60) * (1 - smooth(900, 1000, s));
export const roadSlope = s => (roadY(s - 2) - roadY(s + 2)) / 4;
export const curvature = s => { const k = roadDX(s), dd = roadX(s + 2) - 2 * roadX(s) + roadX(s - 2); return dd / 4 / Math.pow(1 + k * k, 1.5); };
export const place = (s, d) => { const k = roadDX(s), l = Math.hypot(1, k); return [roadX(s) + d / l, -s + d * k / l]; };
export const roadD = (x, z) => { const s = -z, k = roadDX(s); return (x - roadX(s)) / Math.sqrt(1 + k * k); };
export function height(x, z) {
  const s = -z, d = roadD(x, z), yr = roadY(s); let h;
  if (d < 0) {
    const e = Math.max(0, -d - 4.7);
    h = yr - .35 * smooth(0, 1.2, e) * (1 - smooth(1.6, 4, e)) + .2 * Math.max(0, e - 2) * smooth(1, 14, e);
    const m = smooth(26, 620, e);
    if (e > 20) h += m * (150 + 330 * ridge(x * .0017 + 3.1, z * .0017 + 8.2, 8)) + smooth(60, 200, e) * ridge(x * .009, z * .009, 5) * 30 * (1 - m * .4);
    h += smooth(12, 90, e) * (fbm(x * .02, z * .02, 5) * 9) + smooth(2, 8, e) * fbm(x * .16, z * .16, 4) * .7;
  } else {
    const e = Math.max(0, d - 4.7), edge = 9 + 9 * noise(s * .012 + 4, 1.5) + 5 * fbm(s * .05, 3, 3);
    h = yr - .20 * e * smooth(0, 7, e) + smooth(1.5, 7, e) * fbm(x * .16, z * .16, 4) * .6;
    const t = smooth(0, 1, (e - edge) / (26 + yr * .55));
    if (t > 0) h -= (yr + 9) * t + Math.sin(t * Math.PI) * (ridge(x * .045, z * .045, 6) * 20 - 7);
  }
  h -= .1 * (1 - smooth(4.2, 5.2, Math.abs(d)));
  if (s > 600) {
    const g = (cx, cz, rx, rz, a) => { const u = (x - cx) / rx, v = (z - cz) / rz, q = u * u + v * v; return q > 4 ? 0 : a * Math.exp(-q * 1.7) * (.45 + ridge(x * .0014 + cx, z * .0014, 7)); };
    h += smooth(600, 1200, s) * smooth(60, 600, Math.abs(d)) * (g(1900, -4300, 1500, 900, 430) + g(3600, -6300, 1900, 900, 520));
  }
  return h;
}
