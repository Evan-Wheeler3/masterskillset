// The town: voxel models, where they stand, and the painted ground.
import { Grid, C, VOX } from './voxel.js';

export const WORLD = 640;
let seed = 11; export const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const pick = a => a[rnd() * a.length | 0], int = (a, b) => a + (rnd() * (b - a + 1) | 0);

// ---------- buildings: each returns { g, roof: [height where the roof lifts off], name, pts } with the front at low z
function gable(g, x, y, z, w, d, c, end, over = 1) {       // ridge runs along x
  const half = Math.ceil(d / 2);
  for (let i = -over; i < half; i++) {
    const yy = y + i; if (yy < 0) continue;
    for (const zz of [z + i, z + d - 1 - i]) g.box(x - over, yy, zz, w + over * 2, 2, 1, c);
    if (i >= 0) for (const xx of [x, x + w - 1]) g.box(xx, yy, z + i + 1, 1, 1, Math.max(0, d - 2 * i - 2), end);
  }
}
function windows(g, x0, x1, y, z, h, step = 5, w = 3) {
  for (let x = x0; x + w <= x1; x += step) { g.box(x - 1, y - 1, z, w + 2, h + 2, 1, C.trim); g.box(x, y, z, w, h, 1, rnd() < .4 ? C.lit : C.glass); }
}
function windowsZ(g, z0, z1, y, x, h) { for (let z = z0; z + 3 <= z1; z += 6) { g.box(x, y - 1, z - 1, 1, h + 2, 5, C.trim); g.box(x, y, z, 1, h, 3, rnd() < .4 ? C.lit : C.glass); } }

function house() {
  const w = int(18, 24), d = int(14, 18), two = rnd() < .4, h = two ? 15 : 8, m = 3, wall = pick([C.white, C.cream, C.blue, C.mint, C.pink, C.butter]), roof = pick([C.shingleR, C.shingleG, C.shingleB, C.shingleN]);
  const g = new Grid(w + 4, h + Math.ceil(d / 2) + 5, d + 8), x = 2, z = 6;
  g.box(x, 0, z, w, 1, d, C.base).walls(x, 1, z, w, h, d, wall).box(x + 1, 1, z + 1, w - 2, 1, d - 2, C.floor);
  const mid = x + (w >> 1); g.box(mid, 1, z + 1, 1, h, d - 2, C.trim).box(mid, 1, z + 5, 1, 5, 2, 0);
  g.box(x + 2, 2, z + d - 5, 6, 2, 3, C.sofa).box(x + 2, 4, z + d - 3, 6, 1, 1, C.sofa).box(mid + 2, 2, z + d - 6, 4, 2, 5, C.bed).box(x + w - 3, 2, z + 2, 2, 4, 2, C.fridge).box(x + 3, 2, z + 3, 4, 1, 3, C.rug);
  windows(g, x + 2, mid - 2, 4, z, 3); windows(g, mid + 3, x + w - 1, 4, z, 3); windows(g, x + 3, x + w - 2, 4, z + d - 1, 3, 6); windowsZ(g, z + 3, z + d - 2, 4, x, 3); windowsZ(g, z + 3, z + d - 2, 4, x + w - 1, 3);
  if (two) { g.box(x + 1, 8, z + 1, w - 2, 1, d - 2, C.floor); windows(g, x + 2, x + w - 1, 11, z, 3, 6); windows(g, x + 2, x + w - 1, 11, z + d - 1, 3, 6); g.box(x + 3, 9, z + 3, 5, 2, 4, C.bed); }
  g.box(mid - 2, 1, z, 3, 6, 1, C.trim).box(mid - 1, 1, z, 2, 5, 1, pick([C.red, C.teal, C.dark]));
  g.box(x + 1, 0, z - 4, w - 2, 1, 4, C.base).box(x + 1, 1, z - 4, w - 2, 1, 4, C.plank).box(x, 8, z - 5, w, 1, 5, roof);   // porch
  for (let i = x + 1; i < x + w; i += Math.floor((w - 3) / 3)) g.box(i, 2, z - 4, 1, 6, 1, C.trim);
  gable(g, x, h + 1, z, w, d, roof, wall); g.box(x + w - 5, h, z + d - 5, 3, Math.ceil(d / 2) + 4, 3, C.brick);
  return { g, roof: h + 1, name: 'House', pts: 1 };
}
function barn() {
  const g = new Grid(38, 30, 28), x = 1, z = 2, w = 36, d = 24; g.box(x, 0, z, w, 1, d, C.base).walls(x, 1, z, w, 12, d, C.barn);
  for (let i = x; i < x + w; i += 7) g.box(i, 1, z, 1, 12, 1, C.trim).box(i, 1, z + d - 1, 1, 12, 1, C.trim);
  for (const X of [x, x + w - 1]) { g.box(X, 1, z + 7, 1, 10, 10, C.trim).box(X, 1, z + 8, 1, 9, 8, C.dark); for (let i = 0; i < 8; i++) g.set(X, 1 + i, z + 8 + i, C.trim).set(X, 1 + i, z + 15 - i, C.trim); }
  gable(g, x, 13, z, w, d, C.tin, C.barn); g.box(x, 15, z + 10, 1, 4, 4, C.trim).box(x + w - 1, 15, z + 10, 1, 4, 4, C.trim);
  g.box(6, 1, 5, 9, 5, 6, C.hay).box(20, 1, 16, 12, 4, 7, C.hay).box(6, 1, 18, 5, 4, 4, C.hayD).box(1, 7, 3, 36, 1, 8, C.plank);
  return { g, roof: 13, name: 'Barn', pts: 2 };
}
function silo() { const g = new Grid(14, 40, 14); g.disc(7, 0, 7, 6.6, 1, C.base).disc(7, 1, 7, 6.4, 31, (i, j) => j % 6 === 0 ? C.tinD : C.tin, true); for (let i = 0; i < 6; i++) g.disc(7, 32 + i, 7, 6.4 - i, 1, C.red); return { g, roof: 32, name: 'Silo', pts: 2 }; }
function shed(c = C.plank) { const g = new Grid(12, 13, 12); g.box(1, 0, 1, 10, 1, 10, C.base).walls(1, 1, 1, 10, 6, 10, c).box(4, 1, 1, 3, 5, 1, C.dark).box(3, 1, 6, 4, 3, 3, C.hayD); gable(g, 1, 7, 1, 10, 10, C.rust, c); return { g, roof: 7, name: 'Shed', pts: .5 }; }
function trailer() {
  const g = new Grid(28, 11, 10), c = pick([C.mint, C.cream, C.pink, C.blue]); g.box(3, 0, 2, 2, 2, 6, C.base).box(23, 0, 2, 2, 2, 6, C.base).box(1, 2, 1, 26, 1, 8, C.floor).walls(1, 3, 1, 26, 6, 8, c).box(1, 4, 1, 26, 1, 1, C.trim);
  windows(g, 4, 11, 6, 1, 2); windows(g, 17, 26, 6, 1, 2); g.box(12, 3, 1, 3, 5, 1, C.dark).box(0, 9, 0, 28, 1, 10, C.tin).box(3, 3, 5, 6, 2, 3, C.sofa).box(19, 3, 4, 5, 2, 4, C.bed); return { g, roof: 9, name: 'Trailer', pts: .5 };
}
function shop(kind) {
  const w = int(24, 30), d = 24, two = kind === undefined && rnd() < .5, h = two ? 18 : 11, c = pick([C.brick, C.brickD, C.tan]), a = pick([C.red, C.teal, C.yellow]), g = new Grid(w + 2, h + 7, d + 5), z = 4;
  g.box(1, 0, z, w, 1, d, C.base).walls(1, 1, z, w, h, d, c).box(2, 1, z + 1, w - 2, 1, d - 2, C.floor).box(2, h, z + 1, w - 2, 1, d - 2, C.tar).walls(1, h + 1, z, w, 2, d, c).box(1, h + 2, z, w, 1, 1, C.stone);
  g.box(3, 2, z, w - 4, 6, 1, C.lit).box(1 + (w >> 1) - 2, 1, z, 4, 7, 1, C.dark); for (let i = 3; i < w; i += 5) g.box(i, 2, z, 1, 6, 1, C.trim);
  for (let i = 1; i <= w; i++) g.box(i, 8, 1, 1, 1, 3, (i >> 1) % 2 ? a : C.trim).set(i, 7, 1, (i >> 1) % 2 ? a : C.trim);
  g.box(5, h - 1 > 9 ? 10 : 9, z - 1, w - 8, 2, 1, pick([C.neon, C.neonB, C.lit])); if (two) { g.box(2, 9, z + 1, w - 2, 1, d - 2, C.floor); windows(g, 4, w - 1, 13, z, 3, 6); windows(g, 4, w - 1, 13, z + d - 1, 3, 6); }
  for (let i = 5; i < w - 3; i += 6) g.box(i, 2, z + 5, 2, 4, 14, C.plank).box(i, 4, z + 6, 2, 1, 12, pick([C.red, C.yellow, C.teal]));
  g.box(w - 9, h + 1, z + 12, 5, 3, 5, C.tinD); return { g, roof: h, name: pick(['Hardware store', 'Pharmacy', 'Bakery', 'Feed store', 'Barber', 'Video store']), pts: 3 };
}
function diner() {
  const g = new Grid(36, 18, 20); g.box(1, 0, 2, 34, 1, 16, C.base).walls(1, 1, 2, 34, 8, 16, C.chrome).box(1, 3, 2, 34, 1, 1, C.red).box(3, 4, 2, 30, 4, 1, C.lit).box(16, 1, 2, 4, 7, 1, C.red).box(1, 9, 1, 34, 1, 18, C.teal).box(1, 10, 1, 34, 1, 1, C.neon);
  for (let i = 3; i < 33; i += 5) g.box(i, 1, 5, 2, 3, 3, C.sofa); g.box(4, 1, 12, 26, 4, 2, C.chrome).box(26, 10, 8, 2, 7, 2, C.steel).box(22, 13, 8, 10, 4, 2, C.neon); return { g, roof: 9, name: 'Diner', pts: 3 };
}
function gas() {
  const g = new Grid(40, 15, 34); g.box(0, 0, 0, 40, 1, 34, C.base).walls(6, 1, 22, 28, 8, 11, C.trim).box(6, 9, 22, 28, 1, 11, C.red).box(9, 3, 22, 9, 5, 1, C.lit).box(21, 1, 22, 3, 6, 1, C.glass);
  for (const x of [7, 31]) for (const z of [5, 14]) g.box(x, 1, z, 2, 10, 2, C.steel); g.box(3, 11, 2, 34, 2, 17, C.trim).box(3, 11, 2, 34, 1, 1, C.red).box(3, 12, 2, 34, 1, 1, C.lit);
  for (const x of [13, 25]) for (const z of [6, 13]) g.box(x, 1, z, 2, 4, 2, C.red).box(x, 4, z, 2, 1, 2, C.yellow); return { g, roof: 11, name: 'Gas station', pts: 4, fuel: true };
}
function church() {
  const g = new Grid(26, 62, 48), x = 3, z = 12; g.box(x, 0, z, 20, 1, 34, C.base).walls(x, 1, z, 20, 14, 34, C.white).box(x + 1, 1, z + 1, 18, 1, 32, C.floor);
  for (let k = z + 3; k < z + 32; k += 6) for (const X of [x, x + 19]) g.box(X, 5, k, 1, 7, 3, pick([C.neonB, C.lit, C.glass]));
  for (let k = z + 6; k < z + 28; k += 4) g.box(x + 3, 2, k, 14, 2, 1, C.dark);
  for (let i = -1; i < 10; i++) for (const X of [x + i, x + 19 - i]) g.box(X, 15 + i, z, 1, 2, 35, C.shingleB); for (let i = 0; i < 10; i++) g.box(x + i, 15 + i, z + 33, 20 - 2 * i, 1, 1, C.white).box(x + i, 15 + i, z, 20 - 2 * i, 1, 1, C.white);
  g.walls(8, 1, 3, 10, 34, 10, C.white).box(8, 0, 3, 10, 1, 10, C.base).box(11, 1, 3, 4, 8, 1, C.dark).box(11, 26, 3, 4, 6, 1, C.black).box(11, 26, 12, 4, 6, 1, C.black).box(8, 26, 6, 1, 6, 4, C.black).box(17, 26, 6, 1, 6, 4, C.black).box(11, 27, 6, 4, 3, 4, C.yellow);
  for (let i = 0; i < 5; i++) g.walls(8 + i, 35 + i * 3, 3 + i, 10 - 2 * i, 3, 10 - 2 * i, C.shingleB); g.box(12, 50, 7, 2, 8, 2, C.yellow).box(10, 54, 7, 6, 2, 2, C.yellow); return { g, roof: 26, name: 'Church', pts: 6 };
}
function hall() {
  const g = new Grid(52, 54, 34); g.box(0, 0, 0, 52, 1, 34, C.base).walls(3, 1, 6, 46, 18, 26, C.tan).box(4, 9, 7, 44, 1, 24, C.floor).box(3, 19, 6, 46, 1, 26, C.tar).walls(3, 20, 6, 46, 2, 26, C.stone);
  for (const y of [4, 13]) { windows(g, 6, 20, y, 6, 4, 6); windows(g, 35, 48, y, 6, 4, 6); windows(g, 6, 48, y, 31, 4, 6); windowsZ(g, 10, 30, y, 3, 4); windowsZ(g, 10, 30, y, 48, 4); }
  g.box(18, 1, 1, 16, 1, 5, C.stone); for (let i = 18; i < 34; i += 5) g.box(i, 2, 1, 1, 14, 1, C.trim); for (let i = 0; i < 6; i++) g.box(17 + i, 16 + i, 0, 18 - 2 * i, 1, 7, C.stone); g.box(24, 1, 6, 4, 8, 1, C.dark);
  g.walls(20, 20, 12, 12, 20, 12, C.tan).disc(26, 40, 18, 7, 1, C.stone); for (let i = 0; i < 6; i++) g.disc(26, 41 + i, 18, 6.6 - i, 1, C.teal, i < 5); g.box(25, 47, 17, 2, 6, 2, C.yellow);
  g.box(23, 31, 12, 6, 6, 1, C.lit).box(26, 33, 12, 1, 3, 1, C.black).box(26, 33, 12, 2, 1, 1, C.black); return { g, roof: 20, name: 'Town hall', pts: 8 };
}
function school() {
  const g = new Grid(84, 20, 36); g.box(1, 0, 1, 82, 1, 34, C.base).walls(1, 1, 2, 82, 12, 32, C.brick).box(2, 1, 3, 80, 1, 30, C.floor).box(1, 13, 2, 82, 1, 32, C.tar).walls(1, 14, 2, 82, 1, 32, C.stone);
  for (const z of [2, 33]) windows(g, 5, 80, 4, z, 5, 7, 5); g.box(36, 1, 2, 12, 11, 1, C.lit).box(34, 12, 0, 16, 1, 6, C.yellow).box(28, 1, 3, 1, 12, 30, C.brick).box(55, 1, 3, 1, 12, 30, C.brick);
  for (let x = 5; x < 26; x += 4) for (let z = 8; z < 30; z += 5) g.box(x, 2, z, 2, 2, 2, C.butter); for (let x = 60; x < 80; x += 4) for (let z = 8; z < 30; z += 5) g.box(x, 2, z, 2, 2, 2, C.butter); g.box(34, 2, 12, 16, 1, 14, C.rug);
  return { g, roof: 13, name: 'School', pts: 8 };
}
function tower() {
  const g = new Grid(24, 62, 24); for (const x of [4, 18]) for (const z of [4, 18]) g.box(x, 0, z, 2, 1, 2, C.base).box(x, 1, z, 2, 36, 2, C.steel);
  for (const y of [12, 24]) g.walls(4, y, 4, 16, 1, 16, C.steel); g.box(11, 0, 11, 2, 37, 2, C.tinD); for (let i = 0; i < 4; i++) g.disc(12, 37 + i, 12, 6 + i * 1.6, 1, C.tinD);
  g.disc(12, 41, 12, 11.4, 12, (i, j) => j > 44 && j < 49 ? C.red : C.trim, true); for (let i = 0; i < 6; i++) g.disc(12, 53 + i, 12, 11 - i * 2, 1, C.tin); return { g, roof: 37, name: 'Water tower', pts: 6, water: true };
}
function elevator() {
  const g = new Grid(64, 78, 24), h = 54; for (let i = 0; i < 4; i++) { const cx = 9 + i * 14; g.disc(cx, 0, 12, 7, 1, C.base).disc(cx, 1, 12, 7, h, (x, y) => y > 40 && y < 45 ? C.teal : C.conc, true); }
  g.box(3, h, 4, 56, 1, 16, C.conc).walls(3, h + 1, 5, 56, 8, 14, C.tin).box(3, h + 9, 5, 56, 1, 14, C.tinD).walls(46, h + 9, 5, 12, 12, 14, C.tin).box(46, h + 21, 5, 12, 1, 14, C.red); for (let i = 7; i < 44; i += 7) g.box(i, h + 4, 5, 4, 3, 1, C.lit);
  return { g, roof: h + 1, name: 'Grain elevator', pts: 14 };
}
function lumber() { const g = new Grid(46, 16, 26); g.box(0, 0, 0, 46, 1, 26, C.base); for (let x = 1; x < 46; x += 11) for (const z of [1, 23]) g.box(x, 1, z, 1, 11, 1, C.dark); for (let i = 0; i < 4; i++) g.box(0, 12 + (i >> 1), i * 7, 46, 1, 7, C.tin); g.box(0, 12, 0, 46, 1, 26, C.tin); for (let i = 0; i < 4; i++) g.box(3 + i * 11, 1, 4, 8, 4 + i % 3 * 2, 7, i % 2 ? C.plank : C.floor).box(3 + i * 11, 1, 14, 8, 6, 7, i % 2 ? C.floor : C.hayD); return { g, roof: 12, name: 'Lumberyard', pts: 3 }; }

// ---------- props: whole objects the wind picks up. s: voxel size, wind: speed that lifts it, mass
const small = (nx, ny, nz, f) => { const g = new Grid(nx, ny, nz); f(g); return g; };
const ball = (g, cx, cy, cz, r, cs) => { for (let y = 0; y < g.ny; y++) for (let z = 0; z < g.nz; z++) for (let x = 0; x < g.nx; x++) { const q = Math.hypot(x + .5 - cx, (y + .5 - cy) * 1.1, z + .5 - cz); if (q < r - (rnd() < .3 ? .9 : 0)) g.set(x, y, z, pick(cs)); } };
export const PROPS = {
  oak: { s: .5, wind: 58, mass: 6, sway: 1, tint: 1, name: 'Tree', g: small(13, 19, 13, g => { ball(g, 6.5, 12, 6.5, 6.4, [C.leaf, C.leaf, C.leafD, C.leafL]); g.box(6, 0, 6, 2, 10, 2, C.bark); }) },
  maple: { s: .5, wind: 52, mass: 5, sway: 1, tint: 1, name: 'Tree', g: small(11, 16, 11, g => { ball(g, 5.5, 10.5, 5.5, 5.3, [C.autumn, C.autumn, C.leafL]); g.box(5, 0, 5, 1, 8, 1, C.bark); }) },
  pine: { s: .5, wind: 55, mass: 5, sway: 1, tint: 1, name: 'Tree', g: small(11, 24, 11, g => { g.box(5, 0, 5, 1, 6, 1, C.bark); for (let i = 0; i < 20; i++) g.disc(5.5, 4 + i, 5.5, (5.6 - i * .26) * (i % 4 === 0 ? 1 : 1 - i % 4 * .13), 1, i % 4 ? C.pine : C.leafD); }) },
  bush: { s: .5, wind: 33, mass: 1, sway: 1, tint: 1, name: 'Bush', g: small(5, 4, 5, g => ball(g, 2.5, 1.4, 2.5, 2.7, [C.leaf, C.leafD])) },
  car: { s: .25, wind: 50, mass: 5, color: ['#d4523f', '#4d86b8', '#e3c04b', '#f1ede2', '#5a9a7e', '#8a8f96'], name: 'Car', g: small(18, 7, 9, g => { g.box(0, 1, 0, 18, 3, 9, C.paint).box(4, 4, 1, 10, 2, 7, C.glass).box(5, 6, 1, 8, 1, 7, C.paint).box(8, 4, 1, 1, 2, 7, C.paint); for (const x of [2, 13]) for (const z of [0, 8]) g.box(x, 0, z, 3, 2, 1, C.tyre); g.box(0, 2, 1, 1, 1, 2, C.lit).box(0, 2, 6, 1, 1, 2, C.lit).box(17, 2, 1, 1, 1, 2, C.neon).box(17, 2, 6, 1, 1, 2, C.neon); }) },
  truck: { s: .3, wind: 56, mass: 7, color: ['#c2452f', '#3f6b8a', '#e7e2d3'], name: 'Pickup', g: small(20, 8, 9, g => { g.box(0, 1, 0, 20, 3, 9, C.paint).box(4, 4, 1, 6, 3, 7, C.glass).box(4, 7, 1, 6, 1, 7, C.paint).box(11, 3, 1, 8, 1, 7, 0).box(12, 3, 2, 4, 2, 5, C.hay); for (const x of [2, 14]) for (const z of [0, 8]) g.box(x, 0, z, 4, 2, 1, C.tyre); g.box(0, 2, 1, 1, 1, 2, C.lit).box(0, 2, 6, 1, 1, 2, C.lit); }) },
  tractor: { s: .3, wind: 62, mass: 8, name: 'Tractor', g: small(14, 11, 10, g => { g.box(0, 3, 3, 8, 3, 4, C.red).box(8, 2, 2, 5, 3, 6, C.red).box(8, 9, 2, 5, 1, 6, C.red); for (const x of [8, 12]) for (const z of [2, 7]) g.box(x, 5, z, 1, 4, 1, C.black); for (const z of [0, 9]) g.box(8, 0, z, 5, 5, 1, C.tyre).box(10, 2, z, 1, 1, 1, C.yellow).box(0, 0, z, 3, 3, 1, C.tyre); g.box(2, 6, 4, 1, 3, 1, C.black); }) },
  cow: { s: .25, wind: 38, mass: 3, tough: true, name: 'Cow', g: small(12, 9, 5, g => { g.box(2, 3, 0, 8, 4, 5, C.cowW).box(3, 5, 0, 3, 2, 5, C.cowB).box(7, 3, 0, 2, 3, 5, C.cowB).box(0, 5, 1, 3, 3, 3, C.cowW).box(0, 5, 1, 1, 1, 3, C.cowP).set(1, 7, 1, C.cowB).set(1, 7, 3, C.cowB).set(1, 8, 0, C.hayD).set(1, 8, 4, C.hayD); for (const x of [2, 9]) for (const z of [0, 4]) g.box(x, 0, z, 1, 3, 1, C.cowB); g.box(7, 2, 2, 2, 1, 1, C.cowP).box(10, 4, 2, 1, 3, 1, C.cowB); }) },
  bale: { s: .3, wind: 32, mass: 2, name: 'Hay bale', g: small(6, 6, 6, g => { for (let x = 0; x < 6; x++) for (let y = 0; y < 6; y++) for (let z = 0; z < 6; z++) if (Math.hypot(y - 2.5, z - 2.5) < 3.2) g.set(x, y, z, (x === 1 || x === 4) ? C.hayD : C.hay); }) },
  fence: { s: .25, wind: 31, mass: .8, name: 'Fence', g: small(12, 5, 1, g => g.box(0, 1, 0, 12, 1, 1, C.trim).box(0, 3, 0, 12, 1, 1, C.trim).box(1, 0, 0, 1, 5, 1, C.trim).box(7, 0, 0, 1, 5, 1, C.trim)) },
  rail: { s: .3, wind: 33, mass: 1, name: 'Fence', g: small(14, 5, 1, g => g.box(0, 1, 0, 14, 1, 1, C.plank).box(0, 3, 0, 14, 1, 1, C.plank).box(0, 0, 0, 1, 5, 1, C.dark)) },
  pole: { s: .25, wind: 50, mass: 4, spark: true, name: 'Power pole', g: small(12, 36, 3, g => g.box(5, 0, 1, 2, 36, 1, C.dark).box(0, 32, 1, 12, 1, 1, C.dark).box(7, 26, 0, 3, 4, 3, C.tinD).set(0, 33, 1, C.glass).set(11, 33, 1, C.glass)) },
  bin: { s: .25, wind: 30, mass: .8, name: 'Trash can', g: small(3, 4, 3, g => g.box(0, 0, 0, 3, 3, 3, C.steel).box(0, 3, 0, 3, 1, 3, C.black)) },
  mail: { s: .2, wind: 34, mass: .5, name: 'Mailbox', g: small(3, 7, 4, g => g.box(1, 0, 1, 1, 4, 1, C.dark).box(0, 4, 0, 3, 3, 4, C.teal).box(2, 5, 3, 1, 2, 1, C.red)) },
  bench: { s: .25, wind: 36, mass: 1, name: 'Bench', g: small(8, 4, 3, g => g.box(0, 1, 0, 8, 1, 3, C.plank).box(0, 2, 2, 8, 2, 1, C.plank).box(0, 0, 0, 1, 1, 3, C.black).box(7, 0, 0, 1, 1, 3, C.black)) },
  lamp: { s: .25, wind: 54, mass: 2, spark: true, name: 'Street lamp', g: small(5, 22, 1, g => g.box(0, 0, 0, 1, 21, 1, C.black).box(0, 21, 0, 5, 1, 1, C.black).box(3, 20, 0, 2, 1, 1, C.lit)) },
  plane: { s: .4, wind: 60, mass: 6, name: 'Crop duster', g: small(22, 9, 26, g => g.box(2, 2, 11, 18, 4, 4, C.yellow).box(0, 3, 12, 2, 2, 2, C.black).box(5, 2, 0, 4, 1, 26, C.yellow).box(5, 7, 1, 4, 1, 24, C.yellow).box(6, 3, 4, 1, 4, 1, C.black).box(6, 3, 21, 1, 4, 1, C.black).box(9, 6, 12, 3, 1, 2, C.glass).box(18, 5, 9, 3, 1, 8, C.yellow).box(19, 6, 12, 2, 3, 2, C.red).box(5, 0, 9, 2, 2, 1, C.tyre).box(5, 0, 16, 2, 2, 1, C.tyre)) },
};

export function layout() {
  seed = 11; const B = [], props = [], fields = [], roads = [], lots = [], wires = [];
  const put = (m, cx, cz, q = 0) => { const g = m.g.turned(q), ox = Math.round(cx - g.nx * VOX / 2), oz = Math.round(cz - g.nz * VOX / 2); B.push({ ...m, g, ox, oz }); lots.push([ox, oz, g.nx * VOX, g.nz * VOX]); };
  const add = (type, x, z, r = 0, k = 1) => props.push({ type, x, z, r, k: k * (PROPS[type].sway ? .85 + rnd() * .4 : 1) });
  const clear = (x, z, m = 2) => !lots.some(l => x > l[0] - m && z > l[1] - m && x < l[0] + l[2] + m && z < l[1] + l[3] + m) && !roads.some(l => x > l[0] - 1 && z > l[1] - 1 && x < l[0] + l[2] + 1 && z < l[1] + l[3] + 1);
  const row = (type, x0, z0, x1, z1, gap) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / gap), r = -Math.atan2(z1 - z0, x1 - x0); for (let i = 0; i < n; i++) if (rnd() > .04) add(type, x0 + (x1 - x0) * (i + .5) / n, z0 + (z1 - z0) * (i + .5) / n, r); };
  // streets: a 4 x 4 block town with two highways through it
  const S = [-120, -60, 0, 60, 120]; for (const s of S) { const w = s ? 7 : 10; if (s) { roads.push([s - w / 2, -124, w, 248]); roads.push([-124, s - w / 2, 248, w]); } else { roads.push([-w / 2, -320, w, 640]); roads.push([-320, -w / 2, 640, w]); } }
  const down = { '1,1': 'hall', '2,1': 'church', '1,2': 'shops', '2,2': 'gas', '0,1': 'shops', '2,3': 'school' };
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const cx = -90 + i * 60, cz = -90 + j * 60, k = down[i + ',' + j];
    if (k === 'hall') { put(hall(), cx, cz - 2, 2); for (const x of [-18, -9, 9, 18]) { add('oak', cx + x, cz + 19); add('bench', cx + x + 4, cz + 20); } for (const x of [-20, 20]) add('maple', cx + x, cz - 18); }
    else if (k === 'church') { put(church(), cx - 10, cz + 4, 0); put(house(), cx + 14, cz - 12, 0); for (let n = 0; n < 5; n++) add('pine', cx + 6 + n * 4, cz + 20); }
    else if (k === 'shops') { put(shop(), cx - 15, cz + 15, 2); put(i ? diner() : shop(), cx + 9, cz + 16, 2); put(shop(), cx - 15, cz - 14, 0); put(shop(), cx + 8, cz - 14, 0); for (let n = -2; n < 3; n++) { add(n % 2 ? 'car' : 'truck', cx + n * 9, cz + 1, rnd() < .5 ? Math.PI / 2 : -Math.PI / 2); } add('bin', cx - 4, cz + 8); add('bin', cx - 2, cz - 6); }
    else if (k === 'gas') { put(gas(), cx - 12, cz - 12, 0); put(shop(1), cx + 12, cz + 14, 2); put(house(), cx - 14, cz + 15, 2); add('car', cx - 12, cz - 19); add('truck', cx - 13, cz - 13); add('car', cx + 14, cz - 10, 1.57); add('car', cx + 18, cz - 10, 1.57); }
    else if (k === 'school') { put(school(), cx, cz - 11, 0); for (let n = 0; n < 5; n++) add('car', cx - 14 + n * 6, cz + 10, 1.57); add('oak', cx - 20, cz + 20); add('oak', cx + 20, cz + 20); row('fence', cx - 24, cz + 24, cx + 24, cz + 24, 3); }
    else for (const a of [-1, 1]) for (const b of [-1, 1]) {
      const x = cx + a * 13, z = cz + b * 13; put(house(), x, z, b < 0 ? 0 : 2); add('car', x + 9, z + b * 7, 1.57 + (rnd() - .5) * .2); add('mail', x + 4, z + b * 12.6, b > 0 ? 3.14 : 0); add('bin', x - 9, z + b * 8);
      if (rnd() < .8) add(pick(['oak', 'maple', 'pine']), x - 10, z + b * 9); if (rnd() < .6) add(pick(['oak', 'maple']), x + (rnd() - .5) * 14, cz + b * 1.6); for (const e of [-6, 5]) add('bush', x + e, z + b * 9.5);
      row('fence', x - 12.5, cz + b * .8, x + 12.5, cz + b * .8, 3); row('fence', cx + a * 25.5, cz + b, cx + a * 25.5, cz + b * 22, 3);
    }
  }
  // farms: barn, silos, house, tractor, animals and fields round them
  const farm = (x, z, sx, sz) => {
    put(barn(), x, z, 1); put(silo(), x + 14 * sx, z - 6); put(silo(), x + 14 * sx, z + 4); put(house(), x - 22 * sx, z + 8 * sz, sz > 0 ? 0 : 2); put(shed(), x - 20 * sx, z - 12 * sz); add('tractor', x - 10 * sx, z + 4, 1); add('truck', x - 11 * sx, z + 14 * sz, .4);
    const px = x + 6 * sx, pz = z + 32 * sz; lots.push([px - 20, pz - 13, 40, 26]); for (let i = 0; i < 6; i++) add('cow', px - 15 + rnd() * 30, pz - 9 + rnd() * 18, rnd() * 6.3); for (let i = 0; i < 5; i++) add('bale', px - 14 + rnd() * 28, pz - 8 + rnd() * 16, rnd() * 3); row('rail', px - 20, pz - 13, px + 20, pz - 13, 4.2); row('rail', px - 20, pz + 13, px + 20, pz + 13, 4.2); row('rail', px - 20, pz - 13, px - 20, pz + 13, 4.2); row('rail', px + 20, pz - 13, px + 20, pz + 13, 4.2);
    for (let i = 0; i < 6; i++) add('pine', x - 34 * sx, z - 22 + i * 7);
  };
  farm(-215, 175, 1, 1); farm(195, -195, -1, -1); farm(-205, -190, 1, -1); farm(215, 190, -1, 1);
  fields.push([-300, 60, 84, 78, 'corn'], [-150, 150, 86, 70, 'wheat'], [-300, 240, 150, 60, 'corn'], [150, -120, 70, 80, 'corn'], [40, -290, 90, 110, 'wheat'], [-150, -290, 100, 100, 'corn'], [-300, -140, 76, 70, 'wheat'], [150, 40, 80, 90, 'wheat'], [60, 160, 90, 120, 'corn'], [240, 40, 60, 90, 'corn']);
  // trailer park, grain elevator, lumberyard, water tower, airstrip shed
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { put(trailer(), -160 + j * 18, -38 + i * 11 - 32, 0); add('bin', -168 + j * 18, -32 + i * 11 - 32); } add('car', -172, -60, 1.5); add('truck', -172, -46, 1.6);
  put(elevator(), 170, -30, 1); put(lumber(), 150, -52, 0); put(tower(), -150, 22); put(shed(C.tin), -40, 146); put(shed(C.barn), 24, -142); add('plane', 145, 22, .5); add('plane', 158, 25, .4);
  for (let i = 0; i < 26; i++) for (const s of [-1, 1]) { const t = -312 + i * 25; add('pole', 8, t + 6, 1.57); if (Math.abs(t) > 126) add('pole', t, 8.5); break; }
  const poles = props.map((p, i) => ({ ...p, i })).filter(p => p.type === 'pole'); for (const axis of ['x', 'z']) { const l = poles.filter(p => axis === 'z' ? p.r : !p.r).sort((a, b) => a[axis] - b[axis]); for (let i = 1; i < l.length; i++) if (l[i][axis] - l[i - 1][axis] < 30) wires.push([l[i - 1].i, l[i].i]); }
  for (const a of [-1, 1]) for (let i = -110; i < 115; i += 20) { if (Math.abs(i % 60) < 8) continue; add('lamp', a * 6.5, i, a > 0 ? 3.14 : 0); }
  for (let i = 0; i < 14; i++) add(rnd() < .6 ? 'car' : 'truck', rnd() < .5 ? 2.6 : -2.6, -290 + i * 43, 1.57); for (let i = 0; i < 10; i++) add('car', -280 + i * 61, rnd() < .5 ? 2.6 : -2.6);
  const inField = (x, z) => fields.some(f => x > f[0] - 2 && z > f[1] - 2 && x < f[0] + f[2] + 2 && z < f[1] + f[3] + 2);
  for (let i = 0; i < 420; i++) { const x = (rnd() - .5) * 610, z = (rnd() - .5) * 610; if (Math.abs(x) < 128 && Math.abs(z) < 128 || inField(x, z) || !clear(x, z, 4)) continue; add(pick(['oak', 'oak', 'maple', 'pine', 'bush']), x, z, rnd() * 6); }
  for (const f of fields) for (let i = 0; i < 3; i++) if (f[4] === 'wheat') add('bale', f[0] + rnd() * f[2], f[1] + rnd() * f[3], rnd() * 3);
  return { B, props, fields, roads, lots, wires, clear, inField };
}

// One pixel is one ground voxel (half a metre).
export function paintGround({ fields, roads, lots }) {
  const n = WORLD * 2, cv = document.createElement('canvas'); cv.width = cv.height = n; const c = cv.getContext('2d'), T = v => Math.round((v + WORLD / 2) * 2), R = (x, z, w, d, col) => { c.fillStyle = col; c.fillRect(T(x), T(z), Math.round(w * 2), Math.round(d * 2)); };
  c.fillStyle = '#77894a'; c.fillRect(0, 0, n, n);
  for (let i = 0; i < 2600; i++) { const s = 4 + rnd() * 26; c.fillStyle = pick(['#7e904e', '#6f8145', '#8a9655', '#677c42']); c.globalAlpha = .5; c.fillRect(rnd() * n | 0, rnd() * n | 0, s | 0, s * (.4 + rnd()) | 0); } c.globalAlpha = 1;
  R(-124, -124, 248, 248, '#76944a');
  for (let i = -124; i < 124; i += 4) if ((i / 4) % 2) R(-124, i, 248, 2, '#6e8b45');
  for (const [x, z, w, d, k] of fields) { R(x - 1, z - 1, w + 2, d + 2, '#8a6a45'); for (let i = 0; i < w; i += 2) R(x + i, z, 1, d, k === 'corn' ? '#6d5236' : '#b08a48'); }
  for (const [x, z, w, d] of lots) R(x - 1, z - 1, w + 2, d + 2, '#9c8a62');
  R(-88, 6, 56, 48, '#8f8b80'); R(-118, -54, 56, 48, '#8f8b80'); R(140, 16, 26, 14, '#9c8a62');
  for (const [x, z, w, d] of roads) if (w < 248.1 && d < 248.1) R(x - 1.5, z - 1.5, w + 3, d + 3, '#b5ae9d');
  for (const [x, z, w, d] of roads) R(x, z, w, d, '#55575a');
  for (const [x, z, w, d] of roads) if (w > d) for (let i = 2; i < w; i += 6) R(x + i, z + d / 2 - .25, 3, .5, '#e5c558'); else for (let i = 2; i < d; i += 6) R(x + w / 2 - .25, z + i, .5, 3, '#e5c558');
  for (let i = 0; i < 5000; i++) { c.fillStyle = 'rgba(30,28,24,.12)'; c.fillRect(rnd() * n | 0, rnd() * n | 0, 1 + rnd() * 4 | 0, 1 + rnd() * 4 | 0); }
  return cv;
}
