// Shared numbers, helpers and the one state object (G) that every other file reads.
import * as THREE from 'three';
export { THREE };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const N = 320, S = 0.8, W = N * S, HALF = W / 2, GR = 20;           // terrain cells, cell size, island size, gravity
export const PHONE = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;   // fewer particles, simpler grass, slower fluid clock
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const pick = a => a[Math.random() * a.length | 0];
export const damp = (a, b, k, dt) => mix(a, b, 1 - Math.exp(-k * dt));
export const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export const G = { t: 0, dt: 0, slow: 1, shake: 0, el: 0, power: 0, unbound: 0, paused: true, adv: false, mode: null, calm: 1, feat() {}, chaos(n) { G.power = clamp(G.power + n / 260, 0, 2); } };

/** Whose move is running. 0 you, 1 your rival. Everything a move starts later (jobs, shots, rocks) remembers it, and
 *  as() puts that fighter back in charge while it runs. duel.js supplies the swap. */
export const ctx = { who: 0, cast: null, swap() { }, as(who, cast, f) { const c = ctx.cast, turn = (who || 0) !== ctx.who; if (turn) ctx.swap(); ctx.cast = cast || null; try { return f(); } finally { ctx.cast = c; if (turn) ctx.swap(); } } };

export function seeded(s) { return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const perm = new Float32Array(65536), sr = seeded(7);
for (let i = 0; i < 65536; i++) perm[i] = sr();
export function noise(x, y, wrap = 256) {
  const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  const m = k => ((k % wrap) + wrap) % wrap, x0 = m(xi), x1 = m(xi + 1), y0 = m(yi) * 256, y1 = m(yi + 1) * 256;
  return mix(mix(perm[y0 + x0], perm[y0 + x1], a), mix(perm[y1 + x0], perm[y1 + x1], a), b);
}
export const fbm = (x, y, o = 4) => { let s = 0, a = .5, n = 0; while (o--) { s += noise(x, y) * a; n += a; a *= .5; x = x * 2 + 17; y = y * 2 + 5; } return s / n; };

// A tiling cloud texture used by the sky, water, fire, tornadoes and ground. R soft, G medium, B fine, A streaks.
const nd = new Uint8Array(256 * 256 * 4);
for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
  const f = (c, off) => { let s = 0, a = .5, n = 0; for (let k = c; k <= 64; k *= 2) { s += noise(x / 256 * k + off * k, y / 256 * k, k) * a; n += a; a *= .55; } return s / n * 255; };
  nd.set([f(4, 0), f(8, 1), f(32, 2), f(16, 3)], (y * 256 + x) * 4);
}
export const noiseTex = new THREE.DataTexture(nd, 256, 256);
noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping; noiseTex.magFilter = THREE.LinearFilter; noiseTex.minFilter = THREE.LinearMipmapLinearFilter; noiseTex.generateMipmaps = true; noiseTex.needsUpdate = true;
