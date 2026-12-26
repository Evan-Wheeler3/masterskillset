// Turns the measurements course.py saves for a real place into a hole the game can play. No graphics here.
import { FT, MPH } from './flight.js';
import { byPlace, rng } from './hole.js';
import { stand } from './stand.js';

const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), K = d => bytes(d.kind), smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// Wind is { mph, deg }: whole miles an hour, and the way it blows, 0 toward the pin and 90 to the right
export const blow = ({ mph, deg }) => { const dir = deg * Math.PI / 180; return { mph, deg, dir, wind: [Math.sin(dir) * mph / MPH, -Math.cos(dir) * mph / MPH] }; };
// The land is worked out once per place and shared. Only the wind differs
const lands = new WeakMap();
// sky: 'snow' or 'rain', which change how the ground treats a disc
// rules: which days' rules, from rules() in day.js. 0: today's. 2: simpler skips, slides and chains. 1: those, and simpler trees
export function place(d, wind = { mph: 5, deg: 0 }, rules = 0, sky) { if (!lands.has(d)) lands.set(d, land(d)); return { ...lands.get(d), ...blow(wind), old: +rules === 1, plain: !!rules, sky }; }
function land(d) {
  const { nx, nz, side, z0, L } = d, G = new Int16Array(bytes(d.ground).buffer);
  const ground = (x, z) => { const u = Math.max(0, Math.min(nx - 1.001, x + side)), v = Math.max(0, Math.min(nz - 1.001, z - z0)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * nx + i; return ((G[k] * (1 - a) + G[k + 1] * a) * (1 - b) + (G[k + nx] * (1 - a) + G[k + nx + 1] * a) * b) / 100; };
  const f = d.far || { n: 2, r: 1, cell: 1, z0: 0, ground: 'AAAAAAAAAAA=' }, W = new Int16Array(bytes(f.ground).buffer), wide = (x, z) => { const u = Math.max(0, Math.min(f.n - 1.001, (x + f.r) / f.cell)), v = Math.max(0, Math.min(f.n - 1.001, (z - f.z0) / f.cell)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * f.n + i; return ((W[k] * (1 - a) + W[k + 1] * a) * (1 - b) + (W[k + f.n] * (1 - a) + W[k + f.n + 1] * a) * b) / 100; };
  // As GROUND in flight.js: 0 grass, 1 pavement or building, 2 woods, 3 long grass, 4 dry grass, 5 dirt, 6 gravel, 7 water. Out of bounds is anything paved, water, or off the map
  const kinds = K(d), surface = (x, z) => kinds[Math.max(0, Math.min(nz - 1, Math.round(z - z0))) * nx + Math.max(0, Math.min(nx - 1, Math.round(x + side)))], out = (x, z) => surface(x, z) === 1 || surface(x, z) === 7 || Math.abs(x) > side - 1 || z < z0 + 1 || z > z0 + nz - 2;
  const height = (x, z) => ground(x, z) + d.mound * (1 - smooth(.55, 1.7, Math.hypot(x, z + L)));
  const looks = rng(7), trees = d.trees.map(t => ({ ...t, y: ground(t.x, t.z) - .1, hue: looks() }));
  const pin = { x: 0, z: -L, y: height(0, -L) };
  return { real: d, kind: 0, feet: Math.round(L * FT), L, W: 14, bend: 0, drop: pin.y, centre: () => 0, water: [], wet: (x, z) => surface(x, z) === 7, shore: () => 99, ground, wide, surface, out, height, pin, trees, near: byPlace(trees, 7.5), about: d.name, light: 0, wood: stand(d, ground) };
}
