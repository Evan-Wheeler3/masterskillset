// The island: ground you can reshape, the sea, the sky, grass and time of day.
import { THREE, V, N, S, W, HALF, G, PHONE, clamp, mix, smooth, rnd, noise, fbm, noiseTex } from './core.js';
import { cloudSheet, petals } from './art.js';

const M = N + 1;
export const H = new Float32Array(M * M);
const P = new Uint8Array(M * M * 4);                       // paint: scorch, frost, lava heat, bare earth
const hT = new THREE.DataTexture(H, M, M, THREE.RedFormat, THREE.FloatType);
const pT = new THREE.DataTexture(P, M, M); pT.magFilter = pT.minFilter = THREE.LinearFilter;
export const flats = [];                                   // [x, z, radius, height] kept level for buildings

// Karst towers: x, z, radius, height
const towers = [[-14, -82, 17, 40], [16, -90, 14, 52], [42, -76, 11, 30], [-46, -70, 13, 34], [-70, -30, 9, 24], [-78, 8, 10, 30], [76, -38, 11, 34], [84, 4, 7, 20], [-62, 52, 8, 19]];
// The river: from the waterfall, round the village, out to the southern sea
const river = [[-14, -64], [-32, -46], [-43, -20], [-44, 8], [-34, 34], [-22, 58], [-20, 84], [-18, 112]];
export const spring = { x: -14, z: -79 };
function toLine(x, z, pts) { let best = 1e9; for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)), d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < best) { best = d; toLine.t = (i + t) / (pts.length - 1); } } return best; }
function shape(x, z) {
  const r = Math.hypot(x, z) + (fbm(x * .03 + 9, z * .03 + 9) - .5) * 34;
  let h = mix(3.2 + (fbm(x * .035, z * .035) - .45) * 9, -9, smooth(84, 112, r));
  h = mix(3, h, smooth(30, 46, Math.hypot(x * .95, z + 6)));                         // village green
  const lake = Math.hypot((x - 50) * 1, (z - 26) * 1.25) + (noise(x * .1, z * .1) - .5) * 8;
  h = mix(-3.6, h, smooth(10, 22, lake));
  const riv = Math.abs(z - 36 - Math.sin(x * .06) * 7); if (x > 48) h = mix(-2.4, h, smooth(3, 9, riv));
  for (const [tx, tz, tr, th] of towers) {
    const d = Math.hypot(x - tx, z - tz) / tr + (fbm(x * .11, z * .11) - .5) * .7;
    if (d < 1.5) h += th * (1 - smooth(.42, 1.12, d)) * (.82 + .35 * fbm(x * .16 + 4, z * .16)) + 5 * (1 - smooth(.6, 1.5, d));
  }
  if (z > -70) { const d = toLine(x + Math.sin(z * .16) * 1.6, z, river), bed = mix(1.5, -1.6, toLine.t); if (h > bed) h = mix(Math.min(h, bed), h, smooth(2.4, 6.2, d)); }
  if (z > -83 && z < -58) { const d = Math.abs(x - spring.x); h -= 4.5 * (1 - smooth(1.6, 4, d)) * smooth(-83, -79, z) * smooth(-58, -64, z); if (z > -67) h = mix(Math.min(h, .3), h, smooth(4, 8, Math.hypot(x - spring.x, z + 62))); }
  return h;
}
/** Small duelling grounds: a round platform among the towers. h: height, sea: what lies below (0 water, 1 lava, 2 ice, 3 cloud). */
export const ARENAS = [
  { id: 'garden', n: 'Garden', R: 19, court: 11, h: 3, sea: 0, look: 'Noon', a: '#c9b48f', b: '#a98f6b' },
  { id: 'frost', n: 'Frozen lake', R: 19, court: 19.3, h: 2.6, sea: 2, look: 'Frost', a: '#9fd3ea', b: '#6fb2d6' },
  { id: 'ember', n: 'Ember pit', R: 18, court: 18.3, h: 4, sea: 1, look: 'Dusk', a: '#4a3f42', b: '#2f282d' },
  { id: 'sky', n: 'Sky temple', R: 17, court: 17.3, h: 24, sea: 3, look: 'Gold', a: '#efe6d6', b: '#cbb9a0' },
];
export const place = { a: null };                          // the arena in use, or null on the island
function arenaShape(a, x, z) { const r = Math.hypot(x, z), n = fbm(x * .11 + 3, z * .11) - .5; let h = -7; for (const [tx, tz, tr, th] of towers) { const d = Math.hypot(x - tx, z - tz) / tr + n * .7; if (d < 1.5) h += (th + 7) * (1 - smooth(.42, 1.12, d)) * (.82 + .35 * fbm(x * .16 + 4, z * .16)); } return mix(a.h, h, smooth(a.R + .9, a.R + (a.h > 9 ? 5 : 3.4), r + n * 1.6 * smooth(a.R, a.R + 2, r))); }
const stash = {}; let D0 = null;
export function resetGround(id) {
  const key = id || 'island', a = place.a = ARENAS.find(q => q.id === id) || null, s = stash[key]; U.uRing.value.set(a ? a.court : 0, a ? a.R : 0, a && a.sea === 1 ? 1 : 0, a ? a.sea : 0); U.uTa.value.set(a ? a.a : '#fff'); U.uTb.value.set(a ? a.b : '#fff'); look = a ? a.look : 'Noon'; sky.freeze = false; sky.snow = 0; wave.on = false; morphs.length = 0;
  if (s) { H.set(s.h); D0 = s.d; } else if (a) { for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) H[j * M + i] = arenaShape(a, i * S - HALF, j * S - HALF); D0 = new Float32Array(Q * Q); for (let k = 0; k < Q * Q; k++) D0[k] = Math.max(0, -H[((k / Q | 0) * M + k % Q) * 2]); stash[key] = { h: H.slice(), d: D0 }; } else { D0 = null; for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const x = i * S - HALF, z = j * S - HALF; let h = shape(x, z);
    for (const [fx, fz, fr, fh] of flats) h = mix(fh, h, smooth(fr, fr + 5, Math.hypot(x - fx, z - fz)));
    H[j * M + i] = h;
  } }
  P.fill(0); hot = false; hT.needsUpdate = pT.needsUpdate = true; resetWater(); if (!s && !a) stash[key] = { h: H.slice(), d: D0 };
}
export function ground(x, z) {
  const u = (x + HALF) / S, v = (z + HALF) / S, i = Math.floor(u), j = Math.floor(v);
  if (i < 0 || j < 0 || i >= N || j >= N) return -9;
  const a = u - i, b = v - j, k = j * M + i;
  return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + M] * (1 - a) + H[k + M + 1] * a) * b;
}
const idx = (x, z) => { const i = Math.round((x + HALF) / S), j = Math.round((z + HALF) / S); return i < 0 || j < 0 || i > N || j > N ? -1 : j * M + i; };
export const paintAt = (x, z, c) => { const k = idx(x, z); return k < 0 ? 0 : P[k * 4 + c]; };
export const iced = (x, z) => paintAt(x, z, 1) > 110;
export const floorH = (x, z) => { const h = ground(x, z); if (paintAt(x, z, 1) > 110) { const w = still(x, z); if (w > h + .08) return w + .08; } return h; };   // ice counts as floor
export function normalAt(x, z, out) { const e = .7; return out.set(ground(x - e, z) - ground(x + e, z), 2 * e, ground(x, z - e) - ground(x, z + e)).normalize(); }

let hDirty = false, pDirty = false;
function region(x, z, r, f) {
  const i0 = Math.max(0, Math.ceil((x - r + HALF) / S)), i1 = Math.min(N, Math.floor((x + r + HALF) / S));
  const j0 = Math.max(0, Math.ceil((z - r + HALF) / S)), j1 = Math.min(N, Math.floor((z + r + HALF) / S));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = i * S - HALF - x, dz = j * S - HALF - z, d = Math.hypot(dx, dz) / r; if (d <= 1) f(j * M + i, d, dx, dz); }
}
let hot = false;
export function paint(x, z, r, c, amt) { if (c === 2 && amt > 0) hot = true; region(x, z, r, (k, d) => { const q = k * 4 + c; P[q] = clamp(P[q] + amt * (1 - d * d) * 255, 0, 255); }); pDirty = true; }
/** Scorch, frost, lava and bare earth wear off the arena floor, so marks never build up. */
let wear = 0; export function mend(dt) { if ((wear += dt) < .2) return; const k = Math.exp(-wear / 1.7); wear = 0; let any = false; region(0, 0, place.a.R + 9, i => { for (let q = i * 4, e = q + 4; q < e; q++) if (P[q]) { P[q] = P[q] * k; any = true; } }); if (any) pDirty = true; }
export function dig(x, z, r, dh, rim = 0) {
  if (place.a) return;                                     // arenas keep their shape, so both phones agree on the ground
  region(x, z, r * (rim ? 1.5 : 1), (k, d) => { const q = rim ? d * 1.5 : d; H[k] = clamp(H[k] + (q < 1 ? dh * (1 - q * q) ** 2 : 0) + (rim && q > .8 ? rim * Math.max(0, 1 - Math.abs(q - 1.08) / .4) : 0), -9, 75); });
  hDirty = true;
}
const morphs = [];
/** Reshape the ground over time. f(d, dx, dz) gives the final height change; d runs 0–1 across the radius. */
export function morph(x, z, r, dur, f, done) { if (place.a) return; morphs.push({ x, z, r, dur, f, t: 0, p: 0, done }); }
export const wave = { on: false, x: 0, z: 1, pos: 0, h: 0, side: 0 };
const ripples = Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -99, 0)); let rip = 0;
export function ripple(x, z, a = 1) { ripples[rip++ % 8].set(x, z, G.t, a); }
export function waveH(x, z) {
  if (!wave.on) return 0;
  const s = x * wave.x + z * wave.z - wave.pos, l = (x * wave.z - z * wave.x - wave.side) / 62;
  return wave.h * Math.exp(-l * l * l * l) * (s > 0 ? Math.exp(-s * s / 22) : Math.exp(-s * s / 420));
}

// ---- Real water: depth and flow on a 1.6 m grid (shallow-water equations), so it runs downhill, pools and can be dammed
const Q = N / 2 + 1, QS = S * 2, D = new Float32Array(Q * Q), FX = new Float32Array(Q * Q), FZ = new Float32Array(Q * Q), OUT = new Float32Array(Q * Q), SF = new Float32Array(Q * Q), Bd = new Float32Array(Q * Q), wd = new Float32Array(Q * Q * 4);
const wT = new THREE.DataTexture(wd, Q, Q, THREE.RGBAFormat, THREE.FloatType); const sea = new Uint8Array(Q * Q);
for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) sea[j * Q + i] = i < 2 || j < 2 || i > Q - 3 || j > Q - 3 || Math.hypot(i * QS - HALF, j * QS - HALF) > 121 ? 1 : 0;
function flowStep(dt) {
  const g = 11 * dt / QS; for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) { const k = j * Q + i; Bd[k] = H[(j * M + i) * 2]; if (sea[k]) D[k] = Math.max(0, -Bd[k]); }
  for (let k = 0; k < Q * Q; k++) { const b = Bd[k], s = b + D[k], i = k % Q, ice = P[(((k / Q | 0) * M + i) * 2) * 4 + 1] > 110;
    if (i < Q - 1) { const b2 = Bd[k + 1], s2 = b2 + D[k + 1], h = Math.max(s, s2) - Math.max(b, b2); if (h < .004 || ice) FX[k] = 0; else { const lim = h * 9; let f = (FX[k] + g * h * (s - s2)) / (1 + dt * .035 * Math.abs(FX[k]) / (h * h + .02)); FX[k] = f > lim ? lim : f < -lim ? -lim : f; } }
    if (k < Q * (Q - 1)) { const b2 = Bd[k + Q], s2 = b2 + D[k + Q], h = Math.max(s, s2) - Math.max(b, b2); if (h < .004 || ice) FZ[k] = 0; else { const lim = h * 9; let f = (FZ[k] + g * h * (s - s2)) / (1 + dt * .035 * Math.abs(FZ[k]) / (h * h + .02)); FZ[k] = f > lim ? lim : f < -lim ? -lim : f; } } }
  const c = dt / QS; for (let k = 0; k < Q * Q; k++) { let o = Math.max(0, FX[k]) + Math.max(0, FZ[k]); if (k % Q) o += Math.max(0, -FX[k - 1]); if (k >= Q) o += Math.max(0, -FZ[k - Q]); o *= c; OUT[k] = o > D[k] ? D[k] / o : 1; }
  for (let k = 0; k < Q * Q; k++) { if (k % Q < Q - 1) { const f = FX[k] *= FX[k] > 0 ? OUT[k] : OUT[k + 1]; D[k] -= f * c; D[k + 1] += f * c; } if (k < Q * (Q - 1)) { const f = FZ[k] *= FZ[k] > 0 ? OUT[k] : OUT[k + Q]; D[k] -= f * c; D[k + Q] += f * c; } }
  if (!place.a) { const s0 = qi(spring.x, spring.z); for (const k of [s0, s0 + 1, s0 + Q, s0 - 1]) D[k] = Math.min(3, D[k] + 1.35 * dt); } for (let k = 0; k < Q * Q; k++) if (D[k] > 0) D[k] = Bd[k] > .05 ? Math.max(0, D[k] - .004 * dt) : D[k]; else D[k] = 0;
}
const qi = (x, z) => clamp(Math.round((z + HALF) / QS), 0, Q - 1) * Q + clamp(Math.round((x + HALF) / QS), 0, Q - 1);
function surface() { for (let k = 0; k < Q * Q; k++) { const b = Bd[k], d = D[k], i = k % Q; let s, vx = 0, vz = 0; if (d > .03) { s = b + d; const h = Math.max(d, .12); vx = (FX[k] + (i ? FX[k - 1] : 0)) * .5 / h; vz = (FZ[k] + (k >= Q ? FZ[k - Q] : 0)) * .5 / h; } else { let n = 0, a = 0; for (const o of nb4) { const q = k + o; if (q >= 0 && q < Q * Q && D[q] > .03) { a += Bd[q] + D[q]; n++; } } s = n ? Math.min(a / n, b - .04) : b - 1.4; } SF[k] = s; const q = k * 4; wd[q] = s; wd[q + 1] = vx; wd[q + 2] = vz; wd[q + 3] = d; } wT.needsUpdate = true; }
const nb4 = [1, -1, Q, -Q];
function resetWater() { FX.fill(0); FZ.fill(0); if (D0) { D.set(D0); for (let k = 0; k < Q * Q; k++) Bd[k] = H[((k / Q | 0) * M + k % Q) * 2]; surface(); return; } for (let k = 0; k < Q * Q; k++) D[k] = Math.max(0, -H[((k / Q | 0) * M + k % Q) * 2]); for (let i = 0; i < 1100; i++) flowStep(1 / 30); D0 = D.slice(); surface(); }
/** Water surface without waves. Below the ground where it is dry. */
export function still(x, z) { const u = (x + HALF) / QS, v = (z + HALF) / QS, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= Q - 1 || j >= Q - 1) return 0; const a = u - i, b = v - j, k = j * Q + i; return (SF[k] * (1 - a) + SF[k + 1] * a) * (1 - b) + (SF[k + Q] * (1 - a) + SF[k + Q + 1] * a) * b; }
export function waterH(x, z) { const s = still(x, z), y = s < .4 ? s + .1 * Math.sin(x * .35 + G.t * 1.3) + .08 * Math.sin(z * .41 - G.t * 1.1) : s; return wave.on ? Math.max(y, waveH(x, z) - .4) : y; }
export function flowAt(x, z, out) { const k = qi(x, z) * 4; out.x = wd[k + 1]; out.z = wd[k + 2]; return wd[k + 3]; }
export function pour(x, z, r, amt) { const i0 = Math.round((x + HALF) / QS), j0 = Math.round((z + HALF) / QS), n = Math.ceil(r / QS); for (let j = j0 - n; j <= j0 + n; j++) for (let i = i0 - n; i <= i0 + n; i++) if (i > 1 && j > 1 && i < Q - 2 && j < Q - 2) { const d = Math.hypot((i - i0) * QS, (j - j0) * QS) / (r + .8); if (d < 1) D[j * Q + i] = Math.max(0, D[j * Q + i] + amt * (1 - d * d)); } }

// ---- Real lava: hot ground is molten and creeps downhill until it cools or meets water
export const steam = []; let half = 0;
function lavaStep(dt) {
  if (!hot) return; let any = false; half ^= 1; const rate = Math.min(1, dt * 60) * .5; for (let j = 1; j < N; j++) for (let i = 1 + (j + half & 1); i < N; i += 2) { const k = j * M + i, h = P[k * 4 + 2]; if (h < 70) continue; any = true; const w = (j >> 1) * Q + (i >> 1); if (D[w] > .06) { P[k * 4 + 2] = Math.max(0, h - 34); P[k * 4 + 3] = 255; D[w] = Math.max(0, D[w] - .006); if (steam.length < 14 && Math.random() < .02) steam.push([i * S - HALF, H[k] + D[w], j * S - HALF]); continue; }
    const v = (h - 60) / 195; for (const o of nbL) { const n = k + o, d = H[k] - H[n]; if (d > .09) { const q = Math.min(.22, d * .24) * v * rate; H[k] -= q; H[n] += q; const p = n * 4 + 2; if (P[p] < h && q > .012) P[p] = Math.min(h, P[p] + (h - P[p]) * Math.min(1, q * 5) + .6); hDirty = pDirty = true; } } }
  if (!any) hot = false;
}
const nbL = [1, -1, M, -M];

// ---- Look
export const sky = { sun: V(), light: 1, storm: 0, red: 0, snow: 0, freeze: false };
const hex = h => new THREE.Color(h);
const looks = {
  Dusk: { dir: V(-.72, .3, -.55), sun: hex('#ff9d5c'), si: 3.5, top: hex('#3b3f9e'), hor: hex('#ff9f86'), amb: hex('#b9a6ee'), gnd: hex('#8a6470'), ai: 1.5, night: 0 },
  Noon: { dir: V(-.62, .6, .42), sun: hex('#fff0cc'), si: 3.7, top: hex('#0a55c4'), hor: hex('#a4dcf8'), amb: hex('#a3c8ff'), gnd: hex('#7f9c62'), ai: 1.55, night: 0 },
  Night: { dir: V(.5, .62, -.55), sun: hex('#9dbcff'), si: 1.9, top: hex('#081640'), hor: hex('#335a92'), amb: hex('#6f8fdc'), gnd: hex('#2c3a5a'), ai: 1.35, night: 1 },
};
Object.assign(looks, {
  Frost: { dir: V(-.5, .5, .5), sun: hex('#fff4e2'), si: 3.1, top: hex('#3f86cc'), hor: hex('#d9ecf8'), amb: hex('#c4dcff'), gnd: hex('#8fb0cc'), ai: 1.6, night: 0 },
  Gold: { dir: V(-.6, .42, .55), sun: hex('#ffd79a'), si: 3.6, top: hex('#2f66c8'), hor: hex('#ffd9b0'), amb: hex('#c6c4ff'), gnd: hex('#b89a80'), ai: 1.5, night: 0 },
});
export const cur = { dir: looks.Noon.dir.clone(), sun: looks.Noon.sun.clone(), si: 3.7, top: looks.Noon.top.clone(), hor: looks.Noon.hor.clone(), amb: looks.Noon.amb.clone(), gnd: looks.Noon.gnd.clone(), ai: 1.55, night: 0 };
let look = 'Noon';
export const nextTime = () => look = { Dusk: 'Night', Night: 'Noon', Noon: 'Dusk' }[look] || 'Noon';
const U = { uN: { value: 3 }, uRing: { value: new THREE.Vector4() }, uTa: { value: hex('#fff') }, uTb: { value: hex('#fff') }, cT: { value: cloudSheet() }, wT: { value: wT }, uSnow: { value: 0 }, uT: { value: 0 }, nT: { value: noiseTex }, hT: { value: hT }, pT: { value: pT }, uSun: { value: V(0, 1, 0) }, uSunC: { value: hex('#fff') }, uTop: { value: hex('#fff') }, uHor: { value: hex('#fff') }, uAmb: { value: hex('#fff') },
  uFog: { value: .0029 }, uNight: { value: 0 }, uRed: { value: 0 }, uWave: { value: new THREE.Vector4(0, 1, 0, 0) }, uSide: { value: 0 }, uRip: { value: ripples }, uP: { value: V() }, uGust: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 1, 0)) } };
export const uniforms = U;
let gi = 0; export function gust(x, z, r, a) { U.uGust.value[gi++ % 6].set(x, z, r, a); }

const common = `
uniform sampler2D hT, pT, nT; uniform highp sampler2D wT; uniform float uT, uFog, uNight, uRed; uniform vec3 uSun, uSunC, uTop, uHor, uAmb;
const float HALF=${HALF.toFixed(1)}, CS=${S.toFixed(2)}, MM=${M.toFixed(1)};
vec2 tuv(vec2 p){ return ((p+HALF)/CS+.5)/MM; }
float hAt(ivec2 c){ return texelFetch(hT, clamp(c, ivec2(0), ivec2(${N})), 0).r; }
float hBi(vec2 p){ vec2 g=(p+HALF)/CS; ivec2 i=ivec2(floor(g)); vec2 f=g-floor(g); if(g.x<0.||g.y<0.||g.x>${N}.||g.y>${N}.) return -9.;
  return mix(mix(hAt(i),hAt(i+ivec2(1,0)),f.x),mix(hAt(i+ivec2(0,1)),hAt(i+ivec2(1,1)),f.x),f.y); }
vec3 fogIt(vec3 c, float d){ return mix(c, uHor, 1.-exp(-d*d*uFog*uFog)); }`;

function skyMesh() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U,
    vertexShader: `varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z=gl_Position.w*.99999; }`,
    fragmentShader: common + `uniform sampler2D cT; varying vec3 d; void main(){ vec3 n=normalize(d); float y=max(n.y,0.); float s=max(dot(n,uSun),0.);
      vec3 c=mix(uHor,uTop,pow(smoothstep(0.,.62,y),.62)); c+=uSunC*(pow(s,6.)*.16+pow(s,60.)*.35+smoothstep(.9993,.9996,s)*mix(9.,2.5,uNight));
      vec2 cu=vec2(atan(n.x,n.z)*.159155+uT*.0004, n.y/.78+.02); cu+=(texture2D(nT,cu*vec2(26.,9.)).rg-.5)*vec2(.0045,.012); vec4 cl=n.y>-.02?texture2D(cT,cu):vec4(0.); vec2 q=n.xz/(n.y+.16); float a=texture2D(nT,q*.055+uT*.0012).r, b=texture2D(nT,q*.16-uT*.002).g; float k=smoothstep(.56,.95,a*.72+b*.34)*smoothstep(.2,.6,n.y)*.45;
      vec2 sd=normalize(uSun.xz-n.xz+.001)*.022; float a2=texture2D(nT,q*.055+uT*.0012+sd).r, b2=texture2D(nT,q*.16-uT*.002+sd*2.).g; float dn=clamp((a*.72+b*.34-a2*.72-b2*.34)*3.4+.55,0.,1.); vec3 lit=mix(uTop*.45+uAmb*.22, uHor*.75+uSunC*.42, dn); c=mix(c, lit+uSunC*pow(s,8.)*.45, k*.85); { float lg=smoothstep(.2,.8,cl.r)*(.55+.45*cl.g); vec3 cc=mix(uTop*.32+uHor*.52, uSunC*.72+uAmb*.2, lg)*(1.-uNight*.45); float ca=smoothstep(.25,.75,cl.a); c=mix(c,mix(cc,uHor,.35*exp(-n.y*7.)),ca); c+=uSunC*pow(s,10.)*(1.-lg)*ca*.4; k=max(k,ca); }
      if(uNight>.01){ vec2 g=n.xz/(n.y+.35)*95.; vec2 id=floor(g); float h=fract(sin(dot(id,vec2(12.98,78.23)))*43758.5); c+=uNight*(1.-k)*step(.985,h)*smoothstep(.35,.0,length(fract(g)-.5))*vec3(.9,.95,1.2)*smoothstep(0.,.2,n.y)*(1.+.6*sin(uT*2.+h*900.)); }
      gl_FragColor=vec4(c,1.); }` }));
  m.frustumCulled = false; m.renderOrder = -10; return m;
}

const tiles = [];
function terrainMeshes(scene) {
  // Each tile has three levels of detail. A skirt round the edge hides the seams between them.
  const tile = n => { const w = n + 3, p = [], ix = [], L = 40 * S; for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const a = clamp(i - 1, 0, n), b = clamp(j - 1, 0, n), sk = i < 1 || j < 1 || i > n + 1 || j > n + 1; p.push(a / n * L - L / 2, sk ? -1 : 0, b / n * L - L / 2); if (i < w - 1 && j < w - 1) { const k = j * w + i; ix.push(k, k + w, k + 1, k + 1, k + w, k + w + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(p.length), 3)); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(V(0, 14, 0), 48); return g; }; tiles.g = [tile(40), tile(20), tile(10)]; const g = tiles.g[0];
  const patchV = s => { Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n uniform sampler2D hT; varying vec3 vWp; varying vec3 vNw; float hAt(ivec2 c){ return texelFetch(hT, clamp(c, ivec2(0), ivec2(' + N + ')), 0).r; }')
      .replace('#include <beginnormal_vertex>', `vec3 bp=(modelMatrix*vec4(position,1.)).xyz; ivec2 ci=ivec2(floor((bp.xz+${HALF.toFixed(1)})/${S}+.5));
        vec3 objectNormal=normalize(vec3(hAt(ci-ivec2(1,0))-hAt(ci+ivec2(1,0)), ${(2 * S).toFixed(2)}, hAt(ci-ivec2(0,1))-hAt(ci+ivec2(0,1)))); vNw=objectNormal;`)
      .replace('#include <begin_vertex>', 'vec3 transformed=vec3(position.x, hAt(ivec2(floor(((modelMatrix*vec4(position,1.)).xz+' + HALF.toFixed(1) + ')/' + S + '+.5)))+position.y*1.6, position.z); vWp=(modelMatrix*vec4(transformed,1.)).xyz;'); };
  const mat = new THREE.MeshLambertMaterial(); mat.customProgramCacheKey = () => 'ground'; mat.onBeforeCompile = s => { patchV(s);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n uniform sampler2D pT, nT; uniform highp sampler2D wT; uniform float uT, uSnow; uniform vec4 uRing; uniform vec3 uTa, uTb; varying vec3 vWp; varying vec3 vNw; vec3 lava;')
      .replace('#include <color_fragment>', `
        vec3 nn=normalize(vNw); vec4 a=texture2D(nT,vWp.xz*.021), b=texture2D(nT,vWp.xz*.13); vec2 jg=(texture2D(nT,vWp.xz*.31).rg+b.gb-1.)*1.5; vec4 p=texture2D(pT,((vWp.xz+jg+${HALF.toFixed(1)})/${S}+.5)/${M}.); p=mix(p,texture2D(pT,((vWp.xz-jg*.7+${HALF.toFixed(1)})/${S}+.5)/${M}.),.5);
        float strata=texture2D(nT,vec2(vWp.y*.045+a.r*.12, (vWp.x+vWp.z)*.021)).g; float side=texture2D(nT,vec2((vWp.x-vWp.z)*.05, vWp.y*.05)).g;
        vec3 grass=mix(vec3(.05,.21,.05), vec3(.20,.38,.07), smoothstep(.3,.7,a.g*.7+b.r*.3)); 
        vec3 rock=mix(vec3(.20,.21,.27), vec3(.60,.53,.45), smoothstep(.2,.8,strata*.75+side*.25)); rock=mix(rock, vec3(.12,.26,.08), .6*smoothstep(.0,.35,nn.y-.42+(a.g-.5)*.9)); rock*=.9+.16*smoothstep(4.,45.,vWp.y);
        vec3 dirt=mix(vec3(.21,.12,.06), vec3(.42,.26,.14), b.g); vec3 sand=mix(vec3(.62,.49,.31), vec3(.80,.67,.45), b.r);
        float st=1.-nn.y; vec3 c=mix(grass, dirt, smoothstep(.13,.24,st+b.g*.08)); c=mix(c, rock, smoothstep(.2,.34,st+(b.g-.5)*.1));
        c=mix(sand, c, smoothstep(.7,1.7,vWp.y+(a.g-.5)*1.6+st*4.)); 
        c=mix(c, mix(dirt, rock, smoothstep(.3,.6,st)), smoothstep(.25,.6,p.a+(b.g-.5)*.4));
        vec3 hotline=vec3(0.); if(uRing.x>0.){ float R0=length(vWp.xz), q=R0/2.2, ri=floor(q), nn6=max(1.,ri*6.), an=atan(vWp.z,vWp.x)/6.28318*nn6; vec2 f=vec2(fract(q),fract(an)); float gp=min(min(f.x,1.-f.x)*2.2, ri<1.?9.:min(f.y,1.-f.y)*R0*6.28318/nn6); float hs=fract(sin(ri*17.3+mod(floor(an),nn6)*7.1)*437.5);
          vec3 tl=mix(uTa,uTb,hs*.8+.2*b.g)*(.8+.4*b.g); tl=mix(tl*.35,tl,smoothstep(.02,.09,gp)); tl=mix(tl,uTa*1.25,smoothstep(.12,.05,abs(R0-uRing.x*.52))); float mk=(1.-smoothstep(uRing.x-.12,uRing.x+.12,R0))*step(.9,nn.y); c=mix(c,tl,mk); hotline=uRing.z*mk*vec3(1.15,.2,.015)*(1.-smoothstep(.0,.11,gp))*smoothstep(.42,.7,a.g*.6+b.b*.5+.12*sin(uT*1.3+R0)); float ed=smoothstep(.2,.08,abs(R0-uRing.y)); c=mix(c,vec3(1.,.78,.32),ed*step(.8,nn.y)); hotline+=ed*step(.8,nn.y)*vec3(.55,.34,.08); }
        c=mix(c, vec3(.028,.024,.022)*(.6+b.g), smoothstep(.12,.6,p.r+(b.r-.5)*.35)*.93);
        c=mix(c, mix(vec3(.34,.56,.70),vec3(.68,.82,.90),smoothstep(.3,.7,b.g*.6+b.b*.4)), smoothstep(.2,.6,p.g+(b.g-.5)*.3)); if(vWp.y<.25) c*=mix(1.,.55,smoothstep(.25,-.4,vWp.y)); c=mix(c, vec3(.72,.82,.9)*(.85+.3*b.g), uSnow*smoothstep(.35,.7,nn.y)*smoothstep(.35,.6,a.g+uSnow*.35)); float wetD=texture2D(wT,((vWp.xz+128.)/1.6+.5)/161.).r-vWp.y; c*=mix(1.,.55,smoothstep(-.35,.05,wetD));
        float crust=texture2D(nT,vWp.xz*.075+vec2(uT*.006,0.)).g; float ht=smoothstep(.12,.95,p.b); float crack=smoothstep(.36,.62,crust*.7+ht*.42-(.2*b.r));
        c=mix(c, vec3(.03,.022,.02), smoothstep(.02,.2,p.b)); lava=vec3(3.1,.62,.045)*crack*ht*ht*1.35+vec3(.45,.03,0.)*ht*.6+hotline;
        diffuseColor.rgb=c;`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        { float rk=smoothstep(.12,.4,1.-nn.y); vec2 u1=mix(vWp.xz*.22,vec2(vWp.x+vWp.z,vWp.y)*vec2(.09,.16),rk); vec4 e0=texture2D(nT,u1), e1=texture2D(nT,u1+vec2(.006,0.)), e2=texture2D(nT,u1+vec2(0.,.006)); vec2 g=vec2(e1.g+e1.b*.6-e0.g-e0.b*.6, e2.g+e2.b*.6-e0.g-e0.b*.6)*mix(1.2,2.6,rk); vec3 t=normalize(vec3(nn.z,0.,-nn.x)+vec3(1e-3,0.,0.)); normal=normalize(normal+(viewMatrix*vec4(t*g.x+cross(nn,t)*g.y,0.)).xyz); }`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=lava;'); };
  const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); dm.onBeforeCompile = s => { s.uniforms.hT = U.hT;
    s.vertexShader = 'uniform sampler2D hT;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed=vec3(position.x, texelFetch(hT, clamp(ivec2(floor(((modelMatrix*vec4(position,1.)).xz+${HALF.toFixed(1)})/${S}+.5)),ivec2(0),ivec2(${N})),0).r+position.y*1.6, position.z);`); };
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(g, mat); m.position.set((i + .5) * 40 * S - HALF, 0, (j + .5) * 40 * S - HALF); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = dm; m.updateMatrixWorld(); m.matrixAutoUpdate = false; scene.add(m); tiles.push(m); }
}

function waterMesh() {
  const ax = []; for (let i = 0; i < Q; i++) ax.push(i * QS - HALF); for (const e of [8, 22, 45, 80, 140, 260, 480, 800]) { ax.unshift(-HALF - e); ax.push(HALF + e); } const n = ax.length, p = new Float32Array(n * n * 3), ix = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i; p[k * 3] = ax[i]; p[k * 3 + 2] = ax[j]; if (i < n - 1 && j < n - 1) ix.push(k, k + n, k + 1, k + 1, k + n, k + n + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(ix);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, uniforms: U,
    vertexShader: common + `uniform vec4 uWave, uRip[8]; uniform float uSide; varying vec3 w, wn; varying vec4 vF; varying float vC, vH; 
      float lift(vec2 q){ float s=dot(q,uWave.xy)-uWave.z, l=(q.x*uWave.y-q.y*uWave.x-uSide)/62.; return uWave.w*exp(-l*l*l*l)*(s>0.?exp(-s*s/22.):exp(-s*s/420.)); }
      vec4 wAt(vec2 q){ ivec2 c=ivec2(floor((q+HALF)/1.6+.5)); if(c.x<0||c.y<0||c.x>160||c.y>160) return vec4(0.,0.,0.,9.); return texelFetch(wT,c,0); }
      float top(vec2 q, vec4 a){ float y=a.r+(a.r<.4?.1*sin(q.x*.35+uT*1.3)+.08*sin(q.y*.41-uT*1.1):0.); for(int i=0;i<8;i++){ float d=distance(q,uRip[i].xy), t=uT-uRip[i].z, r=t*7.; y+=uRip[i].w*.5*exp(-pow(d-r,2.)*.35)*exp(-t*1.5)*cos((d-r)*1.6)*step(.1,a.a); } return max(y, lift(q)-.4); }
      void main(){ vec3 q=position; vec4 a=wAt(q.xz); float ice=texture2D(pT,tuv(q.xz)).g; float y=top(q.xz,a), e=1.6; vec2 X=q.xz+vec2(e,0.), Z=q.xz+vec2(0.,e); vec4 ax=wAt(X), az=wAt(Z); wn=normalize(vec3(ax.a<.03?0.:y-top(X,ax), e, az.a<.03?0.:y-top(Z,az)));
        float k=lift(q.xz); vH=y>a.r+.5?k:0.; vC=uWave.w>.1?smoothstep(.86,1.,k/uWave.w):0.; q.xz+=uWave.xy*vH*vH*.018; q.y=y+smoothstep(.3,.5,ice)*.08*step(.03,a.a); vF=a; w=q; gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`,
    fragmentShader: common + `varying vec3 w, wn; varying vec4 vF; varying float vC, vH; uniform vec4 uWave, uRing; void main(){ vec3 v=cameraPosition-w; float dist=length(v); v/=dist;
        if(uRing.w>.5){ if(w.y-hBi(w.xz)<-.02) discard; vec4 A=texture2D(nT,w.xz*.018+uT*.004), B=texture2D(nT,w.xz*.06-uT*.007); vec3 c; if(uRing.w<1.5){ float k=smoothstep(.42,.6,A.g*.6+B.g*.45); c=mix(vec3(2.6,.62,.05),vec3(.09,.025,.02),k); c+=vec3(1.4,.5,.05)*pow(1.-abs(B.r+A.g-1.),16.); } else if(uRing.w<2.5) c=mix(vec3(.36,.63,.80),vec3(.80,.91,.97),smoothstep(.3,.65,A.g*.5+B.g*.5))*(uAmb*.45+uSunC*.33)*(1.-.35*smoothstep(.03,.0,abs(B.g-.5))); else c=mix(uHor*.8+uAmb*.1,uSunC*.62+uAmb*.35,smoothstep(.3,.7,A.r*.6+B.g*.45)); gl_FragColor=vec4(fogIt(c,dist*(uRing.w>2.5?1.6:.8)),1.); return; } float depth=w.y-hBi(w.xz); if(depth<-.02) discard;
        vec2 fl=vF.gb; float sp=length(fl); float ph=fract(uT*.5), p2=fract(uT*.5+.5), mx=abs(ph*2.-1.); vec4 a=mix(texture2D(nT,w.xz*.05-fl*ph*.045+uT*.009),texture2D(nT,w.xz*.05+.37-fl*p2*.045+uT*.009),mx), b=mix(texture2D(nT,w.xz*.15-fl*ph*.13-uT*.011),texture2D(nT,w.xz*.15+.21-fl*p2*.13-uT*.011),mx); float fade=exp(-dist*.012);
        vec3 n=normalize(normalize(wn)+vec3(a.r-b.g,0.,a.g-b.r)*mix(.22,.8,fade)); float ice=smoothstep(.36,.46,texture2D(pT,tuv(w.xz)).g+(b.g-.5)*.12);
        float fr=pow(1.-max(dot(n,v),0.),4.)*.85+.05; vec3 r=reflect(-v,n); r.y=abs(r.y); vec3 rs=mix(uHor,uTop,pow(smoothstep(0.,.6,r.y),.6));
        vec3 lit=uAmb*.45+uSunC*.32*max(uSun.y,.25); vec3 deep=vec3(.006,.12,.19), shal=vec3(.05,.50,.47); vec3 c=mix(shal,deep,smoothstep(.2,5.5,depth-vH*.35))*lit*1.7;
        float caus=pow(1.-abs(texture2D(nT,w.xz*.11+uT*.018).g+texture2D(nT,w.xz*.13-uT*.021).r-1.),14.); c+=uSunC*caus*.55*exp(-depth*.6)*lit;
        c+=vec3(.05,.5,.42)*smoothstep(2.,14.,vH)*lit*(1.-n.y)*1.8; c=mix(c,rs,fr*(1.-.55*smoothstep(1.,8.,vH))); c+=uSunC*pow(max(dot(r,uSun),0.),260.)*2.4*(1.-ice);
        float band=sin(depth*5.-uT*1.6+a.r*7.)*.5+.5; float still=1.-smoothstep(.5,2.,sp); float foam=(smoothstep(1.05,.0,depth)*smoothstep(.35,.8,band*.6+b.g*.6)+smoothstep(.22,.0,depth)*.6)*still;
        foam=max(foam, smoothstep(1.6,5.5,sp+(1.-wn.y)*9.)*smoothstep(.36,.66,b.g+smoothstep(2.,9.,sp+(1.-wn.y)*7.)*.24));
        foam=max(foam, vC*smoothstep(.42,.66,b.g+vC*.16)*.9); foam=max(foam, smoothstep(1.5,9.,vH)*smoothstep(.58,.74,texture2D(nT,vec2(dot(w.xz,vec2(uWave.y,-uWave.x))*.09,w.y*.035+uT*.22)).b*.5+a.g*.5)*.65);
        c=mix(c,(uAmb*.5+uSunC*.35)*1.15,clamp(foam,0.,.92)); float al=clamp(smoothstep(-.02,.35,depth)*.42+smoothstep(.2,2.4,depth)*.55+foam+smoothstep(.4,2.,vH),0.,1.);
        vec3 ic=mix(vec3(.30,.58,.74),vec3(.72,.87,.95),smoothstep(.35,.7,b.g))*(uAmb*.45+uSunC*.33*max(uSun.y,.3))+uSunC*pow(max(dot(r,uSun),0.),40.)*.25; ic*=1.-.5*smoothstep(.05,.0,abs(a.g-.5));
        c=mix(c,ic,ice); al=mix(al,.97,ice); gl_FragColor=vec4(fogIt(c,dist),al); }` }));
  m.frustumCulled = false; m.renderOrder = 2; return m;
}

/** Surface detail, contact shading and lava glow for solid things. kind: 0 stone, 1 wood, 2 roof tiles, 3 leaves, 4 cloth. */
export function dress(mat, kind) {
  mat.customProgramCacheKey = () => 'dress' + kind; mat.onBeforeCompile = s => { Object.assign(s.uniforms, { hT: U.hT, pT: U.pT, nT: U.nT, uSnow: U.uSnow, uT: U.uT, uLit: U.uSunC });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n uniform float uT; varying vec3 vLp, vWq, vLn;').replace('#include <begin_vertex>', kind === 3 ? '#include <begin_vertex>\n { float sw=max(position.y+1.,0.); transformed+=vec3(sin(uT*1.4+position.y*1.3+position.z),sin(uT*2.1+position.x*2.)*.5,cos(uT*1.2+position.x))*.022*sw; }' : '#include <begin_vertex>').replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 q=vec4(transformed,1.); vLp=position; vLn=normal;
      #ifdef USE_INSTANCING
        q=instanceMatrix*q; vLp*=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      #endif
      vWq=(modelMatrix*q).xyz; }`);
    const c = ['float n=texture2D(nT,vLp.xy*.21+vLp.z*.17).g*.6+texture2D(nT,vLp.zy*.5+vLp.x*.3).b*.4; diffuseColor.rgb*=.55+.9*n;', 'vec3 an=abs(vLn); vec2 u=an.z>.5?vLp.xy:an.x>.5?vLp.zy:vLp.xz; float n=texture2D(nT,u*vec2(.8,.07)+vLp.z*.03).b*.6+texture2D(nT,u*vec2(.8,.12)).r*.4; diffuseColor.rgb*=.86+.3*n; diffuseColor.rgb*=1.-.2*smoothstep(.05,.0,abs(fract(u.x*1.6)-.5));',
      'float rb=abs(fract(vLp.x*1.7)-.5)*2.; float rw=fract(vLp.z*1.5); diffuseColor.rgb*=(.62+.55*sqrt(1.-rb*rb*.9))*(.8+.28*rw);', 'float n=texture2D(nT,vWq.xz*.35+vWq.y*.21).b; diffuseColor.rgb*=.86+.28*n;', 'float n=texture2D(nT,vLp.xy*vec2(1.6,.5)+vLp.z).g; diffuseColor.rgb*=.78+.44*n;'][kind];
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n uniform sampler2D hT, pT, nT; uniform float uSnow; uniform vec3 uLit; varying vec3 vLp, vWq, vLn;').replace('#include <color_fragment>', `#include <color_fragment>\n { ${c} } float gy=vWq.y-texelFetch(hT,clamp(ivec2((vWq.xz+${HALF.toFixed(1)})/${S}+.5),ivec2(0),ivec2(${N})),0).r; vec3 fN=${kind === 3 ? 'inverseTransformDirection(normalize(vNormal),viewMatrix)' : 'normalize(cross(dFdx(vWq),dFdy(vWq)))'}; if(${kind === 4 ? 'false' : 'true'}) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.82,.9),uSnow*.85*smoothstep(.45,.75,fN.y));`)
      .replace('#include <normal_fragment_begin>', kind === 3 ? 'float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;' : '#include <normal_fragment_begin>').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n { ${kind === 3 ? 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(.20,.17,.16)*uLit;' : ''} float ht=texture2D(pT,((vWq.xz+${HALF.toFixed(1)})/${S}+.5)/${M}.).b; totalEmissiveRadiance+=vec3(1.5,.34,.04)*ht*exp(-max(gy,0.)*.55)*(1.2-.6*fN.y)*diffuseColor.rgb*2.4; }`)
      .replace('#include <opaque_fragment>', `outgoingLight*=mix(.5,1.,smoothstep(-.1,1.1,gy)*.7+.3*smoothstep(0.,3.,gy)+step(9.,gy)*0.); vec3 rv=normalize(vViewPosition); outgoingLight+=diffuseColor.rgb*pow(1.-max(dot(normal,rv),0.),3.)*.28;\n#include <opaque_fragment>`); };
  return mat;
}

function grassMesh() {
  const g = new THREE.InstancedBufferGeometry(), v = [], ix = [];
  for (let k = 0; k < 4; k++) { const a = k * 1.7, cx = Math.cos(a) * .19 * (k > 0), cz = Math.sin(a) * .19 * (k > 0), dx = Math.cos(a * 2.3), dz = Math.sin(a * 2.3), h = 1 - k * .13, o = v.length / 4;
    for (const [w, y] of PHONE ? [[-.04, 0], [.04, 0], [0, 1]] : [[-.032, 0], [.032, 0], [-.024, .55], [.024, .55], [0, 1]]) v.push(cx + dx * w, y * h, cz + dz * w, a); PHONE ? ix.push(o, o + 1, o + 2) : ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4); }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 4)); g.setIndex(ix);
  const n = PHONE ? 15000 : 40000, o = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) o[i] = Math.random();
  g.setAttribute('o', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: U,
    vertexShader: common + `attribute vec4 o; uniform vec3 uP; uniform float uSnow; uniform vec4 uGust[6], uRing; varying vec3 vC; varying float vD; void main(){ const float T=${PHONE ? '44.' : '62.'}; vec2 c=uP.xz; vec2 q=mod(o.xy*T-c+T*.5,T)-T*.5+c;
      float h=hBi(q); vec4 p=textureLod(pT,tuv(q),0.); float st=abs(hBi(q+vec2(.8,0.))-h)+abs(hBi(q+vec2(0.,.8))-h); float a=textureLod(nT,q*.021,0.).g;
      float fade=1.-smoothstep(T*.32,T*.48,distance(q,c)); float k=fade*step(uRing.x+.25,length(q))*smoothstep(1.3,2.1,h)*step(textureLod(wT,((q+128.)/1.6+.5)/161.,0.).a,.12)*(1.-smoothstep(.3,.6,st))*(1.-smoothstep(.1,.35,max(p.a,p.b)))*(1.-smoothstep(.15,.5,p.g))*smoothstep(.12,.45,a+o.z*.35);
      float burn=smoothstep(.1,.5,p.r); float len=mix(.2,.5,o.z*o.z)*k*(1.-burn*.8); float r=o.w*6.283; mat2 R=mat2(cos(r),sin(r),-sin(r),cos(r));
      vec3 v=position; v.xz=R*v.xz*(1.+.5*o.z); float y=v.y; vec2 wind=vec2(.35,.2)*(sin(uT*1.7+q.x*.22+q.y*.17)+.5*sin(uT*3.9+q.x*.7))*.35;
      for(int i=0;i<6;i++){ vec2 e=q-uGust[i].xy; float d=length(e); wind+=e/(d+.1)*uGust[i].w*(1.-smoothstep(uGust[i].z*.4,uGust[i].z,d)); } float wl=length(wind); wind*=min(1.,1.3/(wl+.01));
      vec3 w=vec3(q.x,h-.04,q.y)+vec3(v.x*step(.01,k),0.,v.z*step(.01,k)); w.xz+=wind*y*y*len; w.y+=y*len*(1.-.35*min(1.,wl*wl*y));
      vec3 b=mix(vec3(.05,.21,.05),vec3(.22,.42,.075),smoothstep(.3,.7,a*.7+o.w*.3)); float sheen=smoothstep(.5,.75,textureLod(nT,q*.018-uT*vec2(.03,.017),0.).g); b=mix(b,vec3(.03),burn); vec3 lit=uAmb*.5+uSunC*(.35+.28*y)*max(uSun.y+.25,.35);
      float fl=step(.965,o.z)*step(.5,a)*smoothstep(.8,1.,y)*(1.-burn); b=mix(b,o.w<.4?vec3(.95,.75,.2):o.w<.7?vec3(.9,.35,.45):vec3(.95,.93,.9),fl); b=mix(b,vec3(.7,.8,.88),uSnow*.8*y); vC=b*lit*mix(.92,1.55+sheen*.75,y*y); vC+=vec3(.05,.07,.0)*sheen*y; vD=distance(w,cameraPosition); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: common + `varying vec3 vC; varying float vD; void main(){ gl_FragColor=vec4(fogIt(vC,vD),1.); }` }));
  m.frustumCulled = false; grass = g; return m;
}
let grass; export function grassAmount(k) { grass.instanceCount = Math.round(grass.attributes.o.count * k); }

export let sunL; let hemi;
export function buildWorld(scene) {
  resetGround('garden'); scene.add(skyMesh()); terrainMeshes(scene); scene.add(waterMesh(), grassMesh(), petals(U, common));
  // Far towers in the sea, purely backdrop
  const far = new THREE.InstancedMesh(new THREE.CylinderGeometry(.55, 1, 1, 14, 10).translate(0, .45, 0), new THREE.MeshLambertMaterial({ color: '#6f9a6a' }), 26), o = new THREE.Object3D(), fp = far.geometry.attributes.position;
  for (let i = 0; i < fp.count; i++) { const y = fp.getY(i), a = Math.atan2(fp.getZ(i), fp.getX(i)), k = (.75 + .6 * noise(a * 2 + 9, y * 5)) * (y > .93 ? .72 : 1); fp.setXYZ(i, fp.getX(i) * k, y + (y > .9 ? noise(a * 3, 4) * .12 : 0), fp.getZ(i) * k); } far.geometry.computeVertexNormals();
  far.geometry.computeBoundingSphere(); for (let i = 0; i < 26; i++) { const a = i * .55 + Math.sin(i * 7) * .2, r = 200 + (i * 73 % 190), k = 12 + i * 37 % 17; o.position.set(Math.cos(a) * r, -3, Math.sin(a) * r); o.scale.set(k, 32 + i * 53 % 74, k * .85); o.rotation.y = i; o.updateMatrix(); far.setMatrixAt(i, o.matrix); } far.frustumCulled = false; scene.add(far);
  sunL = new THREE.DirectionalLight('#fff', 3); sunL.castShadow = true; sunL.shadow.mapSize.set(PHONE ? 1024 : 2048, PHONE ? 1024 : 2048); const c = sunL.shadow.camera; const R = PHONE ? 36 : 48; c.left = c.bottom = -R; c.right = c.top = R; c.near = 5; c.far = 260; sunL.shadow.bias = -.0006; sunL.shadow.normalBias = .12;
  hemi = new THREE.HemisphereLight('#fff', '#777', 1.4); scene.add(sunL, sunL.target, hemi); scene.fog = new THREE.FogExp2('#fff', U.uFog.value);
}
/** Changes the light at once instead of fading to it. */
export function snapLook() { const L = looks[look]; cur.dir.copy(L.dir); for (const c of ['sun', 'top', 'hor', 'amb', 'gnd']) cur[c].copy(L[c]); for (const c of ['si', 'ai', 'night']) cur[c] = L[c]; }
let row = 0, pT0 = 0, lodN = 11, fAcc = 0, fluidT = 0; export const cost = { fluid: 0 }; const tint = new THREE.Color();
export function stepWorld(dt, scene, at) {
  for (let i = morphs.length - 1; i >= 0; i--) { const m = morphs[i]; m.t = Math.min(1, m.t + dt / m.dur); const e = m.t * m.t * (3 - 2 * m.t), k = e - m.p; m.p = e; region(m.x, m.z, m.r, (q, d, dx, dz) => H[q] = clamp(H[q] + m.f(d, dx, dz) * k, -9, 75)); hDirty = true; if (m.t >= 1) { morphs.splice(i, 1); m.done?.(); } }
  // Lava cools, ice melts, scorched and torn ground grows back: a few rows each frame
  for (let q = 0; q < 6; q++) { row = (row + 1) % M; let k = row * M * 4; for (let i = 0; i < M; i++, k += 4) { if (P[k]) P[k] -= Math.random() < .45; if (P[k + 1]) P[k + 1] = Math.max(0, P[k + 1] - 7); if (P[k + 2]) { P[k + 2] = Math.max(0, P[k + 2] - 5); if (P[k + 3] < 200) P[k + 3] += 5; } else if (P[k + 3]) P[k + 3] -= Math.random() < .3; } pDirty = true; }
  fAcc += dt; if (fAcc >= (PHONE ? 1 / 31 : 1 / 61)) { const f = Math.min(fAcc, .034); fAcc = 0; flowStep(f); surface(); lavaStep(f); } if (hDirty && (!PHONE || (fluidT ^= 1))) { hT.needsUpdate = true; hDirty = false; } if (pDirty && G.t - pT0 > .05) { pT.needsUpdate = true; pDirty = false; pT0 = G.t; }
  if ((lodN = (lodN + 1) % 12) === 0) for (const m of tiles) { const d = Math.hypot(m.position.x - at.x, m.position.z - at.z); m.geometry = tiles.g[d < (PHONE ? 34 : 52) ? 0 : d < (PHONE ? 80 : 120) ? 1 : 2]; }
  const L = looks[look], k = 1 - Math.exp(-dt * 1.3); cur.dir.lerp(L.dir, k); for (const c of ['sun', 'top', 'hor', 'amb', 'gnd']) cur[c].lerp(L[c], k); for (const c of ['si', 'ai', 'night']) cur[c] = mix(cur[c], L[c], k);
  const st = sky.storm, rd = sky.red; U.uT.value = G.t; U.uSun.value.copy(cur.dir).normalize(); U.uSnow.value = sky.snow = Math.max(0, sky.snow - dt * .06 * (sky.freeze ? -5 : 1)); if (place.a?.sea === 2) sky.snow = U.uSnow.value = .55; if (sky.snow > 1) sky.snow = U.uSnow.value = 1; U.uNight.value = cur.night * (1 - st);
  U.uTop.value.copy(cur.top).lerp(tint.set('#1c2530'), st * .85).lerp(tint.set('#5a0d08'), rd * .8); U.uHor.value.copy(cur.hor).lerp(tint.set('#5f6c70'), st * .8).lerp(tint.set('#ff6a26'), rd * .75);
  U.uSunC.value.copy(cur.sun).multiplyScalar(cur.si / 3 * (1 - st * .6)); U.uAmb.value.copy(cur.amb).multiplyScalar(cur.ai / 1.5).lerp(tint.set('#ff8a5a'), rd * .4);
  U.uGust.value.forEach(g => g.w *= Math.exp(-dt * 2.2)); U.uP.value.copy(at); U.uWave.value.set(wave.x, wave.z, wave.pos, wave.on ? wave.h : 0); U.uSide.value = wave.side;
  scene.fog.color.copy(U.uHor.value); sunL.color.copy(cur.sun).lerp(tint.set('#ff5a2a'), rd * .5); sunL.intensity = cur.si * (1 - st * .65); hemi.color.copy(U.uAmb.value); hemi.groundColor.copy(cur.gnd); hemi.intensity = 2.7;
  sunL.target.position.set(Math.round(at.x / 2) * 2, Math.round(at.y / 4) * 4, Math.round(at.z / 2) * 2); sunL.position.copy(sunL.target.position).addScaledVector(U.uSun.value, 130);
}
