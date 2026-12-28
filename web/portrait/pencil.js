// Everything that puts marks on the paper.
import { W, H } from './analyse.js';
import * as G from './geometry.js';
export const PAPER = '#eef0ef', INK = [38, 42, 46], RED = [214, 16, 44], BLUE = [22, 92, 230];
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
export const make = () => Object.assign(document.createElement('canvas'), { width: W, height: H });
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const trace = (g, p, closed) => { g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); if (closed) g.closePath(); };

// One pencil line: two light passes that nearly agree, overshooting open ends like a real hand.
export function line(g, pts, { closed = false, color = INK, width = 3, alpha = 0.85, over = 0, seed = 1 } = {}) {
  const r = rng(seed * 7919 + pts.length), p = pts.map(q => [q[0], q[1]]);
  if (over && !closed && p.length > 1) {
    const n = p.length, e = (a, b) => { const L = G.dist(a, b) || 1; return [a[0] + (a[0] - b[0]) / L * over, a[1] + (a[1] - b[1]) / L * over]; };
    const a = e(p[0], p[1]), b = e(p[n - 1], p[n - 2]); p[0] = a; p[n - 1] = b;
  }
  g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
  for (let k = 0; k < 2; k++) { g.strokeStyle = rgba(color, alpha * (k ? 0.45 : 1)); g.lineWidth = width * (k ? 0.7 : 1); trace(g, p.map(q => [q[0] + (r() - 0.5) * 2.4 * k, q[1] + (r() - 0.5) * 2.4 * k]), closed); g.stroke(); }
  g.restore();
}

// A filled shape: paper knocked out, flat grey wash, then parallel pencil strokes. dark = 0..1.
export function fill(g, poly, { dark = 0.6, color = INK, angle = -62, seed = 1, clip = null, edge = true, knock = true, alpha = 1 } = {}) {
  const r = rng(seed * 104729 + 11);
  g.save(); if (clip) { trace(g, clip, true); g.clip(); }
  trace(g, poly, true); if (knock) { g.fillStyle = PAPER; g.fill(); }
  g.save(); g.clip(); g.fillStyle = rgba(color, dark * 0.72 * alpha); g.fill();
  const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]), c = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  const R = Math.hypot(Math.max(...xs) - c[0], Math.max(...ys) - c[1]) + 10, a = angle * Math.PI / 180, u = [Math.cos(a), Math.sin(a)], gap = 11 - 5 * dark;
  if (dark > 0.05) for (let t = -R; t < R; t += gap * (0.75 + r() * 0.5)) {
    const j = (r() - 0.5) * 0.05, o = [c[0] - u[1] * t, c[1] + u[0] * t];
    g.strokeStyle = rgba(color, (0.12 + 0.42 * dark) * (0.6 + r() * 0.6) * alpha); g.lineWidth = 1.6 + 1.8 * dark * r() + dark;
    g.beginPath(); g.moveTo(o[0] - (u[0] - j) * R, o[1] - (u[1] + j) * R); g.lineTo(o[0] + (u[0] + j) * R, o[1] + (u[1] - j) * R); g.stroke();
  }
  g.restore();
  if (edge) line(g, poly, { closed: true, color, width: 2.4, alpha: 0.75 * alpha, seed });
  g.restore();
}

// Broad fuzzy band used to show an edge that should melt away.
export function haze(g, a, b, color = BLUE) {
  g.save(); g.lineCap = 'round';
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
