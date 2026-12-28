// Everything that puts marks on the paper.
import { W, H } from './analyse.js';
import * as G from './geometry.js';
export const PAPER = '#eef0ef', INK = [38, 42, 46], RED = [214, 16, 44], BLUE = [22, 92, 230];
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
export const make = () => Object.assign(document.createElement('canvas'), { width: W, height: H });
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const trace = (g, p, closed) => { g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); if (closed) g.closePath(); };

// The first part of a path, by length. t = 0..1
function upTo(p, closed, t) {
  if (t >= 1) return closed ? [...p, p[0]] : p;
  const q = closed ? [...p, p[0]] : p, L = []; let sum = 0; for (let i = 1; i < q.length; i++) { const d = G.dist(q[i - 1], q[i]); L.push(d); sum += d; }
  let left = sum * t; const o = [q[0]]; for (let i = 1; i < q.length && left > 0; i++) { o.push(left >= L[i - 1] ? q[i] : G.lerp(q[i - 1], q[i], left / (L[i - 1] || 1))); left -= L[i - 1]; } return o;
}
// Close-ups thin the lines a little; ctx.zoom is the part of the paper on show (1 = all of it).
const thin = g => 0.45 + 0.55 * (g.zoom ?? 1);

// One pencil line: two light passes that nearly agree, overshooting open ends like a real hand.
export function line(g, pts, { closed = false, color = INK, width = 3, alpha = 0.85, over = 0, seed = 1, t = 1, dash } = {}) {
  if (t <= 0) return; const r = rng(seed * 7919 + pts.length); let p = pts.map(q => [q[0], q[1]]);
  if (over && !closed && p.length > 1) {
    const n = p.length, e = (a, b) => { const L = G.dist(a, b) || 1; return [a[0] + (a[0] - b[0]) / L * over, a[1] + (a[1] - b[1]) / L * over]; };
    const a = e(p[0], p[1]), b = e(p[n - 1], p[n - 2]); p[0] = a; p[n - 1] = b;
  }
  const jit = p.map(() => [(r() - 0.5) * 2.4, (r() - 0.5) * 2.4]), k0 = thin(g);
  g.save(); g.lineJoin = 'round'; g.lineCap = 'round'; if (dash) g.setLineDash(dash);
  for (let k = 0; k < (dash ? 1 : 2); k++) { g.strokeStyle = rgba(color, alpha * (k ? 0.45 : 1)); g.lineWidth = width * (k ? 0.7 : 1) * k0; trace(g, upTo(p.map((q, i) => [q[0] + jit[i][0] * k, q[1] + jit[i][1] * k]), closed, t), closed && t >= 1); g.stroke(); }
  g.restore();
}

// A filled shape: paper knocked out, flat grey wash, then parallel pencil strokes. dark = 0..1.
// t < 1 draws the outline first and then sweeps the shading in, the order a hand would work.
export function fill(g, poly, { dark = 0.6, color = INK, line: edgeColor = color, angle = -62, seed = 1, clip = null, edge = true, knock = true, alpha = 1, t = 1 } = {}) {
  if (t <= 0) return; const r = rng(seed * 104729 + 11), fresh = edgeColor !== color, tl = Math.min(1, t / 0.4), tf = Math.max(0, (t - 0.35) / 0.65), k0 = thin(g);
  g.save(); if (clip) { trace(g, clip, true); g.clip(); }
  if (tf > 0) {
    const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]), c = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
    const R = Math.hypot(Math.max(...xs) - c[0], Math.max(...ys) - c[1]) + 10, a = angle * Math.PI / 180, u = [Math.cos(a), Math.sin(a)], gap = 11 - 5 * dark;
    g.save(); trace(g, poly, true); g.clip();
    if (tf < 1) { const e = -R + 2 * R * tf, at = (s, w) => [c[0] - u[1] * s + u[0] * w, c[1] + u[0] * s + u[1] * w]; trace(g, [at(-R, -R), at(-R, R), at(e, R), at(e, -R)], true); g.clip(); }
    if (knock) { g.fillStyle = PAPER; g.fillRect(c[0] - R, c[1] - R, 2 * R, 2 * R); }
    g.fillStyle = rgba(color, dark * 0.72 * alpha); g.fillRect(c[0] - R, c[1] - R, 2 * R, 2 * R);
    if (dark > 0.05) for (let s = -R; s < R; s += gap * (0.75 + r() * 0.5)) {
      const j = (r() - 0.5) * 0.05, o = [c[0] - u[1] * s, c[1] + u[0] * s];
      g.strokeStyle = rgba(color, (0.12 + 0.42 * dark) * (0.6 + r() * 0.6) * alpha); g.lineWidth = (1.6 + 1.8 * dark * r() + dark) * k0;
      g.beginPath(); g.moveTo(o[0] - (u[0] - j) * R, o[1] - (u[1] + j) * R); g.lineTo(o[0] + (u[0] + j) * R, o[1] + (u[1] - j) * R); g.stroke();
    }
    g.restore();
  }
  if (edge || fresh) line(g, poly, { closed: true, color: edgeColor, width: fresh ? 5 : 2.4, alpha: (fresh ? 0.95 : 0.75) * alpha, seed, t: tl });
  g.restore();
}

// Broad fuzzy band used to show an edge that should melt away.
export function haze(g, a, b, t = 1, color = BLUE) {
  if (t <= 0) return; b = G.lerp(a, b, t); g.save(); g.lineCap = 'round';
  for (let k = 0; k < 7; k++) { g.strokeStyle = rgba(color, 0.075); g.lineWidth = 8 + k * 7; trace(g, [a, b]); g.stroke(); }
  g.restore();
}

// Turn a tone map (0 dark .. 1 light) into graphite on toothy paper.
let grain;
export function graphite(tone, alpha) {
  if (!grain) { // strokes: noise stretched along one direction, plus fine tooth
    const r = rng(5), N = 256, n1 = Float32Array.from({ length: N * N }, r); grain = new Float32Array(W * H);
    const s = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, q = (a, b) => n1[((b % N + N) % N) * N + ((a % N + N) % N)]; return (q(xi, yi) * (1 - fx) + q(xi + 1, yi) * fx) * (1 - fy) + (q(xi, yi + 1) * (1 - fx) + q(xi + 1, yi + 1) * fx) * fy; };
    const c = Math.cos(1.08), d = Math.sin(1.08);
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) { const u = x * d + y * c, v = x * c - y * d; grain[i] = 0.5 * s(u / 2.3, v / 46) + 0.22 * s(u / 5.1 + 40, v / 90) + 0.28 * r(); }
  }
  const o = make(), g = o.getContext('2d'), im = g.createImageData(W, H);
  for (let i = 0; i < tone.length; i++) {
    let d = Math.pow(1 - tone[i], 1.12) * 0.98; const mid = 4 * d * (1 - d);
    d = Math.min(1, Math.max(0, d + (grain[i] - 0.5) * (0.16 + 0.42 * mid) * Math.min(1, d * 6)));
    im.data[i * 4] = 30; im.data[i * 4 + 1] = 33; im.data[i * 4 + 2] = 37; im.data[i * 4 + 3] = 255 * d * alpha[i];
  }
  g.putImageData(im, 0, 0); return o;
}
