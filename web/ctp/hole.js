// Makes a hole from a number, so everyone gets the same one each day without a server.
import { FT, MPH } from './flight.js';

export const rng = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// The first daily hole. Days change at the player's own midnight.
const FIRST = Date.UTC(2026, 11, 23);
export const today = (d = new Date()) => Math.max(1, Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - FIRST) / 864e5) + 1);
// Days whose first layout test.mjs found unfair, with the extra number that gives a fair one.
export const REROLL = { 30: 1, 116: 1, 165: 1, 190: 1, 284: 1 };
export const daily = n => make(n * 7919 + (REROLL[n] || 0) * 104729, (n + 1) % 7);

// Trees by 8 m square, so the flight only checks the ones beside it. m: how far a tree reaches
export function byPlace(trees, m) {
  const grid = new Map(), key = (i, j) => i * 1000 + j, none = [], cell = k => Math.floor(k / 8);
  for (const t of trees) for (let i = cell(t.x - m); i <= cell(t.x + m); i++) for (let j = cell(t.z - m); j <= cell(t.z + m); j++) { const k = key(i, j); grid.has(k) ? grid.get(k).push(t) : grid.set(k, [t]); }
  return (x, z) => grid.get(key(cell(x), cell(z))) || none;
}

// kind: 0 Monday (gentle) to 6 Sunday (hardest)
export function make(seed, kind) {
  const r = rng(seed), pick = (a, b) => a + (b - a) * r(), side = r() < .5 ? -1 : 1;
  const shape = [
    { d: [170, 220], bend: 0, W: 12, wind: [2, 6], up: [-2, 1] },
    { d: [220, 270], bend: 5, W: 10, wind: [4, 9], up: [-3, 2] },
    { d: [190, 250], bend: 0, W: 7, wind: [2, 6], up: [-2, 2], gap: true },
    { d: [240, 300], bend: 11, W: 9, wind: [3, 8], up: [-4, 1] },
    { d: [210, 280], bend: 4, W: 12, wind: [6, 13], up: [-6, -1], pond: true },
    { d: [270, 330], bend: 13, W: 9, wind: [5, 11], up: [-7, 0] },
    { d: [230, 290], bend: 6, W: 13, wind: [8, 16], up: [-9, -3], island: true },
  ][kind];
  const feet = Math.round(pick(...shape.d)), L = feet / FT, bend = side * shape.bend * pick(.85, 1.15), W = shape.W, drop = pick(...shape.up);
  const mph = Math.round(pick(...shape.wind)), dir = pick(0, 2 * Math.PI), wind = [Math.sin(dir) * mph / MPH, -Math.cos(dir) * mph / MPH];
  const centre = z => bend * Math.sin(Math.PI * Math.max(0, Math.min(1, -z / L)));
  const [a, b, c] = [pick(0, 6), pick(0, 6), pick(0, 6)];

  const water = [];
  if (shape.pond) { const near = r() < .5; water.push(near ? { x: side * 3, z: -L + 15, a: 13, b: 7 } : { x: side * 13, z: -L - 1, a: 8, b: 15 }); }
  if (shape.island) water.push({ x: 0, z: -L, a: 25, b: 22, hole: 9.5 });
  const land = (x, z) => {
    const t = smooth(0, 1, (-z - 6) / (L - 14)), flat = smooth(3, 14, Math.hypot(x, z)) * (.25 + .75 * smooth(3, 16, Math.hypot(x, z + L)));
    const bank = smooth(W, W + 22, Math.abs(x - centre(z))) * 3.2;
    return drop * t + flat * (.45 * Math.sin(x * .11 + a) + .5 * Math.sin(z * .085 + b) + .25 * Math.sin((x + z) * .19 + c)) + bank;
  };
  for (const w of water) w.y = (w.hole ? drop : land(w.x, w.z)) - .55;
  // 0 at the edge of the water, negative inside it
  const shore = (w, x, z) => { const k = Math.hypot((x - w.x) / w.a, (z - w.z) / w.b), wob = .05 * Math.sin(5 * Math.atan2(z - w.z, x - w.x) + a), out = (k - 1 + wob) * Math.min(w.a, w.b); return w.hole ? Math.max(out, w.hole + wob * 9 - Math.hypot(x - w.x, z - w.z)) : out; };
  const wet = (x, z) => water.some(w => shore(w, x, z) < 0);
  const height = (x, z) => { let h = land(x, z); for (const w of water) { const s = shore(w, x, z); if (s < 5) h = s < 0 ? w.y - Math.min(1, -s * .6) : w.y + (h - w.y) * smooth(-.6, 5, s); } return h; };
  const pin = { x: 0, z: -L }; pin.y = height(0, -L);

  const trees = [], add = (x, z, tall = 1, pine = r() < .45) => {
    const h = pick(9, 15) * tall, y = height(x, z) - .1;
    trees.push(pine ? { x, z, y, h, r: .2 + h * .012, pine: true, low: pick(1.6, 3), R: pick(1.8, 2.7), hue: r() } : { x, z, y, h, r: .2 + h * .014, mid: h * .68, R: h * pick(.24, .3), hue: r() });
  };
  for (let z = 14; z > -L - 34; z -= 4.6) for (let x = -44; x < 44; x += 4.6) {
    const X = x + pick(-1.9, 1.9), Z = z + pick(-1.9, 1.9), off = Math.abs(X - centre(Z)), behind = Z < -L - 11, k = r(), pine = r() < .45;
    const clear = W + 2 + (off > W + 14 ? 0 : k * 3);
    if ((off > clear || behind) && !wet(X, Z) && !water.some(w => shore(w, X, Z) < 2) && Math.hypot(X, Z) > 7 && Math.hypot(X, Z + L) > 11 && k < .8) add(X, Z, 1, pine);
  }
  if (shape.gap) { const z = -L * pick(.28, .4), x = pick(-1.2, 1.2); for (const k of [-1, 1]) { add(x + k * pick(2.8, 3.4), z + pick(-1, 1), 1.1, false); add(x + k * pick(6.5, 7.5), z + pick(-2, 2), 1, false); } }
  if (kind > 0 && !shape.gap && !shape.island) { const z = -L * pick(.5, .72), x = centre(z) + side * pick(-4, 4); if (!wet(x, z)) add(x, z, 1, false); }

  const near = byPlace(trees, 5);
  const about = shape.island ? 'Island green' : shape.pond ? 'Water by the pin' : shape.gap ? 'Hit the gap' : Math.abs(bend) > 8 ? `Bends ${bend > 0 ? 'right' : 'left'} round the trees` : bend ? 'Gentle bend' : 'Wide open';
  return { seed, kind, feet, L, W, bend, drop, mph, wind, dir, centre, water, wet, shore, height, pin, trees, near, about, light: Math.floor(r() * 4) };
}
