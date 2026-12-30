// One seed makes a whole star system: where the worlds are, how their land rises, what color it is and what grows there.
// No graphics here: the page, the workers and the tests all call the same functions and get the same worlds.
import { Rng, Noise, hash, seedOf, clamp, mix, smooth } from './rng.js';

export const GRID = 32;              // cells along one side of a terrain tile
export const FACES = [[[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]]];
// a point on a cube face (a and b from -1 to 1) to a direction from the planet's center
export function toDir(face, a, b, o) { const [n, u, v] = FACES[face], s = Math.tan(a * Math.PI / 4), t = Math.tan(b * Math.PI / 4), l = 1 / Math.sqrt(1 + s * s + t * t); o[0] = (n[0] + u[0] * s + v[0] * t) * l; o[1] = (n[1] + u[1] * s + v[1] * t) * l; o[2] = (n[2] + u[2] * s + v[2] * t) * l; return o; }
export function toFace(d) { const A = d.map(Math.abs), f = A[0] >= A[1] && A[0] >= A[2] ? (d[0] > 0 ? 0 : 1) : A[1] >= A[2] ? (d[1] > 0 ? 2 : 3) : d[2] > 0 ? 4 : 5, [n, u, v] = FACES[f], dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], k = dot(d, n); return [f, Math.atan(dot(d, u) / k) * 4 / Math.PI, Math.atan(dot(d, v) / k) * 4 / Math.PI]; }

// colors are written as people see them and turned into linear light here
export const hsl = (h, s, l) => { h = ((h % 1) + 1) % 1; const f = n => { const k = (n + h * 12) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0), f(8), f(4)].map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4); };
const blend = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

const terrace = (h, step, sharp) => { const k = h / step, f = Math.floor(k), r = k - f; return (f + smooth(.5 - sharp, .5 + sharp, r)) * step; };

// Left behind by someone, long ago. Found on every world, moons too.
const OLD = [['gate', 'huge', .7, 34, 70, .22, 6, 600, -1, -1], ['columns', 'huge', .9, 12, 24, .16, 6, 600, -1, -1], ['monolith', 'huge', .8, 30, 80, .25, 6, 600, -1, -1], ['wreck', 'huge', .7, 11, 22, .22, 5, 600, -1, -1]];

/* Each kind of world. `land` gives height in meters above or below sea level from a point in meters; `paint` gives ground color.
   A prop is [shape, tier, how many per tile, smallest, largest, steepest slope, lowest, highest, how clumped, lift].
   Huge and far props are seen from a long way off; mid and near props only show around you.
   { any: 2, of: [...] } lets each world pick two from the list, so no two forests are the same. */
export const KINDS = {
  lush: {
    label: 'Lush world', sea: 'water', air: 1, clouds: [.30, .52],
    look(r) { const g = r.pick([.24, .30, .42, .47, .12, .92]), sky = r.pick([.58, .55, .50, .62]); return { grass: hsl(g, .52, .36), grass2: hsl(g + r.range(-.07, .07), .50, .46), dry: hsl(g - .10, .38, .48), sand: hsl(.11, .45, .68), rock: hsl(r.range(.04, .10), .14, .42), top: hsl(.58, .12, .90), sea: hsl(sky + r.range(-.04, .04), .80, .20), shoal: hsl(sky - .07, .62, .42), sky: hsl(sky, .75, .62), leaf: hsl(g + r.pick([.5, .42, -.06, .62]), .55, .46), leaf2: hsl(g + r.range(-.04, .16), .5, .38), bark: hsl(.06, .25, .30), bloom: hsl(g + .5, .8, .66) }; },
    land(n, x, y, z, q) { const c = n.fbm(x / 7600, y / 7600, z / 7600, 4), k = c + q.wet, shelf = smooth(-.08, .12, k), m = smooth(.10, .34, n.fbm(x / 3300 + 9, y / 3300, z / 3300, 2) + k * .5), w = n.at(x / 700, y / 700, z / 700) * .6; return mix(-150, 24, shelf) + k * 90 + shelf * (n.fbm(x / 420, y / 420, z / 420, 3) * 44 + n.at(x / 60, y / 60, z / 60) * 3.2) + m * shelf * n.ridge(x / 1500 + w, y / 1500 + w, z / 1500, 5) * q.high; },
    paint(L, h, s, wet, v) { let c = blend(L.grass, wet > .06 ? L.grass2 : L.dry, clamp(Math.abs(wet) * 3)); c = blend(L.sand, c, smooth(3, 10, h + v * 4)); c = blend(c, L.rock, smooth(.30, .46, s + v * .06)); return blend(c, L.top, smooth(300, 380, h + v * 60) * smooth(.55, .35, s)); },
    props: [{ any: 2, of: [['puff', 'far', 300, 7, 18, .34, 9, 260, .04], ['umbrella', 'far', 190, 8, 21, .30, 8, 220, .05], ['palm', 'far', 170, 7, 16, .32, 3, 120, .02], ['pine', 'far', 250, 8, 22, .42, 20, 420, .03]] }, ['colossus', 'huge', 2.6, 90, 170, .30, 12, 260, -1], ['boulder', 'far', 24, 3, 12, .7, 4, 900, -1], ['island', 'huge', 3.2, 38, 90, 9, 10, 999, -1, 190],
      { any: 2, of: [['bush', 'mid', 130, 1.4, 3.6, .38, 7, 280, .0], ['fern', 'mid', 210, 1.2, 3.2, .38, 6, 240, .04], ['bulb', 'mid', 90, 1, 3, .34, 6, 240, .08]] }, ['log', 'mid', 9, 1.2, 2.4, .25, 8, 240, .04], ['grass', 'near', 2200, .5, 1.5, .40, 5, 320, -.2], ['bloom', 'near', 230, .9, 1.9, .32, 7, 240, .02], ['reed', 'near', 260, 1.6, 3.4, .3, .4, 6, -.05], ['stone', 'near', 30, .4, 1.7, .8, 1, 900, -1], ...OLD],
  },
  desert: {
    label: 'Desert world', sea: null, air: .8, clouds: [.08, .22],
    look(r) { const g = r.pick([.06, .04, .09, .97, .02]); return { grass: hsl(g, .52, .55), grass2: hsl(g + .03, .50, .64), dry: hsl(g - .03, .58, .42), sand: hsl(g + .04, .48, .70), rock: hsl(g - .02, .52, .36), top: hsl(g + .03, .42, .72), sky: hsl(g + r.pick([.03, .0, .5]), .62, .68), leaf: hsl(.38 + r.range(-.05, .1), .36, .40), leaf2: hsl(.28, .3, .48), bark: hsl(g, .3, .3), bloom: hsl(.93, .75, .60) }; },
    land(n, x, y, z, q) { const a = n.fbm(x / 4200, y / 4200, z / 4200, 4), m = smooth(-.02, .16, a), e = n.fbm(x / 900, y / 900, z / 900, 4), can = Math.abs(n.fbm(x / 2600 + 40, y / 2600, z / 2600, 3)), mesa = terrace(clamp(m * (.62 + e * .9), 0, 1.3) * q.high * .8, q.high * .16, .13), w = n.at(x / 300, y / 300, z / 300) * 2.4, dune = 1 - Math.abs(Math.sin((x * .8 + y * .5 + z * .6) / 62 + w)); return mesa * smooth(.015, .055, can) + (1 - m) * (dune * dune * 15 + n.at(x / 500, y / 500, z / 500) * 26) - (1 - smooth(.0, .06, can)) * 46 + n.at(x / 34, y / 34, z / 34) * 1.6 + 60; },
    paint(L, h, s, wet, v) { const band = Math.sin(h / 9 + v * 2) * .5 + .5; let c = blend(L.sand, L.grass, smooth(-.2, .25, wet + v * .2)); c = blend(c, blend(L.rock, L.dry, band), smooth(.20, .36, s)); return blend(c, L.top, smooth(170, 300, h) * smooth(.3, .16, s) * .7); },
    props: [['cactus', 'far', 120, 4, 13, .26, -90, 900, .02], { any: 2, of: [['arch', 'far', 3, 30, 95, .28, 0, 900, -1, -2], ['pillar', 'far', 15, 18, 64, .30, 20, 900, .06, -2], ['stack', 'far', 14, 9, 38, .3, -20, 900, .02, -1]] }, ['boulder', 'far', 50, 3, 14, .7, -90, 900, -.1], ['palm', 'far', 70, 6, 13, .22, -90, 60, .16],
      ['agave', 'mid', 110, 1, 3.2, .3, -90, 900, .02], ['bush', 'mid', 60, .8, 2.2, .3, -90, 900, .04], ['bones', 'mid', 1.6, 4, 9, .22, -90, 400, -1], ['stone', 'near', 90, .3, 1.8, .8, -90, 900, -.2], ['grass', 'near', 360, .7, 1.6, .25, -90, 900, .06], ['bloom', 'near', 60, .7, 1.4, .25, -90, 900, .14], ...OLD],
  },
  ice: {
    label: 'Frozen world', sea: 'ice', air: .9, clouds: [.25, .45],
    look(r) { const g = r.pick([.55, .52, .60, .68]); return { grass: hsl(g, .34, .77), grass2: hsl(g + .04, .44, .67), dry: hsl(g, .25, .84), sand: hsl(g - .03, .45, .78), rock: hsl(g + .06, .22, .36), top: hsl(g, .3, .86), sea: hsl(g - .02, .62, .46), shoal: hsl(g - .05, .55, .74), sky: hsl(g + r.pick([0, .06, .18]), .60, .70), leaf: hsl(g - .06, .42, .62), leaf2: hsl(g, .3, .85), bark: hsl(.62, .15, .28), bloom: hsl(g + r.pick([.2, .3, -.1]), .85, .64) }; },
    land(n, x, y, z, q) { const c = n.fbm(x / 5600, y / 5600, z / 5600, 4) + q.wet, shelf = smooth(-.07, .10, c), w = n.at(x / 520, y / 520, z / 520) * .7; return mix(-90, 16, shelf) + shelf * (n.ridge(x / 1250 + w, y / 1250, z / 1250 + w, 6) ** 1.4 * q.high * 1.5 * smooth(-.05, .3, c + n.at(x / 2100, y / 2100, z / 2100) * .5) + n.fbm(x / 260, y / 260, z / 260, 3) * 20) + c * 60; },
    paint(L, h, s, wet, v) { let c = blend(L.grass, L.grass2, smooth(-.15, .25, wet + v * .15)); c = blend(c, L.rock, smooth(.42, .60, s + v * .08)); return blend(c, L.sand, smooth(9, 2, h)); },
    props: [['pine', 'far', 230, 7, 20, .36, 8, 240, .05], ['crystal', 'far', 40, 8, 38, .5, 5, 900, .08, -1], { any: 1, of: [['spike', 'far', 26, 14, 52, .4, 4, 500, .03, -2], ['arch', 'far', 4, 24, 80, .3, 4, 600, -1, -2]] }, ['boulder', 'far', 40, 3, 11, .7, 2, 900, -1],
      ['bush', 'mid', 40, .9, 2.4, .3, 6, 200, .04], ['agave', 'mid', 50, .9, 2.4, .35, 3, 300, .08], ['bones', 'mid', 1.4, 4, 11, .22, 1, 400, -1], ['shard', 'near', 90, .5, 2.2, .5, 2, 900, .02], ['stone', 'near', 44, .4, 1.6, .8, 1, 900, -1], ['grass', 'near', 420, .6, 1.4, .3, 4, 260, .0], ...OLD],
  },
  ember: {
    label: 'Volcanic world', sea: 'lava', air: .9, clouds: [.30, .48],
    look(r) { const g = r.pick([.02, .05, .98, .80]); return { grass: hsl(g, .10, .20), grass2: hsl(g + .02, .18, .27), dry: hsl(g, .28, .30), sand: hsl(g, .35, .16), rock: hsl(g + .5, .06, .15), top: hsl(g + .04, .20, .46), sea: hsl(g + .02, 1, .50), shoal: hsl(g + .09, 1, .60), sky: hsl(g + .015, .62, .50), leaf: hsl(g + .06, .9, .52), leaf2: hsl(g, .4, .3), bark: hsl(.05, .12, .13), bloom: hsl(g + .06, 1, .58) }; },
    land(n, x, y, z, q) { const c = n.fbm(x / 3600, y / 3600, z / 3600, 4) + q.wet, w = n.at(x / 600, y / 600, z / 600) * .5, r = n.ridge(x / 1500, y / 1500 + w, z / 1500 + w, 6), crack = Math.abs(n.fbm(x / 640 + 5, y / 640, z / 640, 3)); return -26 + smooth(-.12, .10, c) * 44 + r * r * q.high * 1.9 * smooth(-.05, .22, c) + n.fbm(x / 150, y / 150, z / 150, 3) * 13 - (1 - smooth(.0, .045, crack)) * 34 * smooth(260, 60, r * q.high); },
    paint(L, h, s, wet, v) { let c = blend(L.grass, L.grass2, smooth(-.2, .2, wet + v * .3)); c = blend(c, L.rock, smooth(.32, .5, s)); c = blend(c, L.top, smooth(260, 420, h + v * 60) * smooth(.6, .3, s)); return blend(blend(L.sea, L.sand, .75), c, smooth(0, 6, h + v * 2)); },
    props: [['dead', 'far', 120, 6, 17, .35, 6, 300, .02], ['spike', 'far', 40, 12, 56, .5, 3, 900, .03, -2], ['crystal', 'far', 24, 6, 26, .5, 6, 900, .10, -1], ['vent', 'far', 14, 5, 16, .3, 4, 500, .0, -1], ['boulder', 'far', 60, 3, 12, .8, 2, 900, -1],
      ['bones', 'mid', 2, 4, 10, .25, 4, 400, -1], ['fan', 'mid', 60, 1.2, 3.4, .4, 4, 400, .06], ['shard', 'near', 60, .4, 1.7, .5, 3, 900, .06], ['stone', 'near', 100, .3, 1.9, .8, 1, 900, -1], ['grass', 'near', 260, .6, 1.3, .3, 6, 300, .04], ...OLD],
  },
  fungal: {
    label: 'Fungal world', sea: 'water', air: 1.0, clouds: [.34, .55],
    look(r) { const g = r.pick([.78, .84, .72, .47, .90]); return { grass: hsl(g, .34, .36), grass2: hsl(g + .10, .36, .44), dry: hsl(g - .12, .32, .40), sand: hsl(g + .05, .30, .56), rock: hsl(g + .04, .20, .28), top: hsl(g + .12, .35, .62), sea: hsl(g - .32, .65, .26), shoal: hsl(g - .36, .60, .46), sky: hsl(g - r.pick([.35, .28, .05]), .52, .62), leaf: hsl(g + r.pick([.22, .30, .5]), .72, .56), leaf2: hsl(g - .2, .6, .50), bark: hsl(g, .16, .72), bloom: hsl(g - .38, .9, .62) }; },
    land(n, x, y, z, q) { const c = n.fbm(x / 4600, y / 4600, z / 4600, 4) + q.wet, a = n.fbm(x / 620, y / 620, z / 620, 4), t = terrace(clamp(a + .35, 0, 1.4) * q.high * .55, 34, .22), shelf = smooth(-.10, .06, c), hole = smooth(.34, .46, n.fbm(x / 520 + 70, y / 520, z / 520, 2)); return mix(-60, 6, shelf) + shelf * t - hole * 60 * shelf + n.at(x / 70, y / 70, z / 70) * 4 + c * 40; },
    paint(L, h, s, wet, v) { let c = blend(L.grass, wet > 0 ? L.grass2 : L.dry, clamp(Math.abs(wet) * 4)); c = blend(L.sand, c, smooth(1, 7, h + v * 3)); c = blend(c, L.rock, smooth(.30, .5, s)); return blend(c, L.top, smooth(100, 170, h + v * 30) * .6); },
    props: [['shroom', 'far', 190, 8, 40, .32, 4, 400, .03], ['shroom', 'huge', 3, 80, 150, .30, 6, 300, -1], ['tendril', 'far', 90, 8, 28, .35, 2, 400, .02], ['boulder', 'far', 10, 3, 9, .7, 1, 900, -1], ['island', 'huge', 1.8, 30, 66, 9, 10, 999, -1, 230],
      { any: 2, of: [['bulb', 'mid', 220, 1, 3.4, .4, 3, 400, .02], ['fan', 'mid', 130, 1.4, 4, .42, 3, 400, .04], ['fern', 'mid', 170, 1.2, 3.2, .38, 3, 400, .04]] }, ['grass', 'near', 1700, .5, 1.5, .4, 3, 400, -.12], ['pod', 'near', 130, .6, 2.1, .4, 2, 400, .03], ['stone', 'near', 24, .4, 1.5, .8, 1, 900, -1], ...OLD],
  },
  ocean: {
    label: 'Ocean world', sea: 'water', air: 1.05, clouds: [.34, .54], raft: true, rich: true,
    look(r) { const g = r.pick([.30, .36, .42, .26]), s = r.pick([.50, .53, .56, .46]); return { grass: hsl(g, .34, .30), grass2: hsl(g + .05, .36, .38), dry: hsl(.13, .40, .54), sand: hsl(.115, .52, .78), rock: hsl(r.pick([.06, .70, .02]), .20, .46), top: hsl(g, .4, .62), sea: hsl(s + .06, .88, .22), shoal: hsl(s - .02, .60, .48), sky: hsl(s + .04, .78, .64), leaf: hsl(g + r.pick([0, .5, .62, -.08]), .60, .48), leaf2: hsl(g + .08, .55, .38), bark: hsl(.07, .30, .38), bloom: hsl(r.pick([.95, .04, .84, .13]), .88, .64) }; },
    land(n, x, y, z, q) { const c = n.fbm(x / 5200, y / 5200, z / 5200, 4), shelf = smooth(-.16, .08, c), rise = smooth(.10, .30, c + n.fbm(x / 1300 + 30, y / 1300, z / 1300, 3) * .45), rift = Math.abs(n.fbm(x / 3000 + 60, y / 3000, z / 3000, 3)); return mix(-135, -17, shelf) + rise * (34 + n.ridge(x / 1100, y / 1100, z / 1100, 4) * q.high * .42) + n.fbm(x / 230, y / 230, z / 230, 3) * 15 + smooth(.34, .46, n.fbm(x / 170 + 11, y / 170, z / 170, 2)) * 38 * shelf - (1 - smooth(0, .05, rift)) * 60 * (1 - rise) + n.at(x / 40, y / 40, z / 40) * 1.6; },
    paint(L, h, s, wet, v) { let c = blend(L.grass, wet > .05 ? L.grass2 : L.dry, clamp(Math.abs(wet) * 3)); c = blend(L.sand, c, smooth(2, 8, h + v * 4)); c = blend(c, blend(L.shoal, L.bloom, .5 + v), smooth(.02, .16, wet + v * .12) * smooth(0, -6, h) * .55); c = blend(c, L.rock, smooth(.32, .5, s)); return blend(c, L.sea, smooth(-30, -120, h) * .6); },
    props: [{ any: 2, of: [['palm', 'far', 220, 7, 19, .36, 3, 200, -.05], ['puff', 'far', 240, 6, 15, .34, 8, 260, .02], ['umbrella', 'far', 150, 8, 20, .30, 7, 220, .03]] }, ['boulder', 'far', 40, 3, 11, .8, -60, 300, -.1], ['seaarch', 'huge', 5, 26, 70, .35, -34, 6, -1, -3], ['island', 'huge', 2.6, 34, 80, 9, -200, 999, -1, 200],
      { any: 1, of: [['bush', 'mid', 130, 1.2, 3.2, .38, 4, 240, .0], ['fern', 'mid', 190, 1.2, 3.2, .38, 4, 240, .02]] }, ['grass', 'near', 1500, .5, 1.4, .40, 4, 300, -.15], ['bloom', 'near', 200, .8, 1.8, .32, 5, 240, .02], ['stone', 'near', 30, .4, 1.6, .8, -40, 300, -1], ...OLD],
  },
  toxic: {
    label: 'Toxic world', sea: 'acid', air: 1.1, clouds: [.42, .62],
    look(r) { const g = r.pick([.20, .16, .24, .12]), p = r.pick([.80, .88, .74]); return { grass: hsl(g, .34, .30), grass2: hsl(p, .22, .32), dry: hsl(g - .05, .42, .36), sand: hsl(g - .03, .38, .44), rock: hsl(p, .20, .24), top: hsl(g, .45, .50), sea: hsl(g + .06, .95, .36), shoal: hsl(g, 1, .56), sky: hsl(g + r.pick([0, .03, -.04]), .58, .54), leaf: hsl(p, .52, .48), leaf2: hsl(g + .05, .50, .34), bark: hsl(p, .22, .36), bloom: hsl(r.pick([.03, .95, .08]), .95, .60) }; },
    land(n, x, y, z, q) { const c = n.fbm(x / 2700, y / 2700, z / 2700, 4) + q.wet, shelf = smooth(-.12, .04, c), b = n.fbm(x / 340, y / 340, z / 340, 3), pool = smooth(.20, .33, n.fbm(x / 430 + 50, y / 430, z / 430, 2)); return mix(-34, 9, shelf) + shelf * (Math.max(0, b + .06) * 105 + n.ridge(x / 1300, y / 1300, z / 1300 + 20, 4) ** 2 * q.high * .8 * smooth(.04, .3, c)) - pool * 34 * shelf + n.at(x / 52, y / 52, z / 52) * 3 + c * 30; },
    paint(L, h, s, wet, v) { let c = blend(L.grass, wet > 0 ? L.grass2 : L.dry, clamp(Math.abs(wet) * 4)); c = blend(blend(L.shoal, L.sand, .45), c, smooth(1, 6, h + v * 4)); c = blend(c, L.rock, smooth(.28, .48, s)); return blend(c, L.top, smooth(120, 220, h + v * 40) * .6); },
    props: [['sac', 'far', 90, 5, 16, .34, 2, 300, .03], ['hive', 'far', 26, 8, 34, .3, 4, 400, .02, -1], ['tendril', 'far', 110, 8, 30, .36, 2, 400, .03], ['hive', 'huge', 2.4, 70, 150, .28, 6, 260, -1, -2], ['vent', 'far', 16, 4, 12, .3, 2, 400, .0, -1], ['boulder', 'far', 20, 3, 10, .7, 1, 900, -1],
      ['maw', 'mid', 90, 1.4, 3.8, .36, 3, 300, .02], { any: 1, of: [['bulb', 'mid', 130, 1, 3.2, .4, 3, 400, .02], ['fan', 'mid', 110, 1.4, 3.8, .42, 3, 400, .04]] }, ['bones', 'mid', 2, 4, 10, .25, 3, 300, -1], ['grass', 'near', 1100, .5, 1.6, .4, 3, 400, -.08], ['pod', 'near', 120, .6, 1.9, .4, 2, 400, .02], ['stone', 'near', 40, .4, 1.6, .8, 1, 900, -1], ...OLD],
  },
  crystal: {
    label: 'Crystal world', sea: null, air: .85, clouds: [.12, .30],
    look(r) { const g = r.pick([.78, .86, .70, .50, .94]), k = r.pick([.34, .5, .62]); return { grass: hsl(g, .26, .62), grass2: hsl(g + .07, .32, .72), dry: hsl(g - .06, .30, .52), sand: hsl(g + .03, .30, .82), rock: hsl(g + .04, .34, .30), top: hsl(g + .02, .30, .88), sky: hsl(g + r.pick([.04, .10, -.10]), .62, .66), leaf: hsl(g + k, .78, .58), leaf2: hsl(g + .10, .60, .60), bark: hsl(g, .3, .4), bloom: hsl(g + k + .12, .92, .66) }; },
    land(n, x, y, z, q) { const a = n.fbm(x / 3600, y / 3600, z / 3600, 4), w = n.at(x / 500, y / 500, z / 500) * .5, r = n.ridge(x / 1200 + w, y / 1200, z / 1200 - w, 4), blade = Math.abs(n.fbm(x / 420 + 8, y / 420, z / 420, 2)); return 40 + a * 130 + terrace(r * r * q.high * 1.3 * smooth(-.12, .2, a), 30, .20) + (1 - smooth(0, .07, blade)) * 26 * smooth(-.1, .1, a) + n.at(x / 36, y / 36, z / 36) * 1.6; },
    paint(L, h, s, wet, v) { let c = blend(L.grass, L.grass2, smooth(-.15, .2, wet + v * .35)); c = blend(c, L.dry, smooth(.1, .25, -wet)); c = blend(c, blend(L.rock, L.leaf2, clamp(.2 + v * .7)), smooth(.22, .42, s)); return blend(c, L.top, smooth(220, 340, h + v * 60) * smooth(.4, .2, s)); },
    props: [['prism', 'far', 110, 5, 26, .5, -99, 900, .02, -1], ['prism', 'huge', 5, 70, 190, .34, -99, 700, -1, -3], ['geode', 'far', 26, 4, 16, .30, -99, 700, .04, -1], ['hexes', 'far', 16, 14, 44, .30, -99, 700, .02, -2], ['island', 'huge', 3.4, 30, 84, 9, -99, 999, -1, 170], ['boulder', 'far', 20, 3, 10, .7, -99, 900, -1],
      ['chime', 'mid', 60, 1.6, 4.4, .3, -99, 700, .06, 8], ['agave', 'mid', 60, 1, 2.8, .3, -99, 500, .03], ['bones', 'mid', 1.2, 4, 10, .22, -99, 400, -1], ['shard', 'near', 240, .4, 1.8, .5, -99, 900, -.06], ['grass', 'near', 500, .5, 1.3, .3, -99, 500, .0], ['pod', 'near', 50, .6, 1.6, .3, -99, 500, .08], ['stone', 'near', 60, .3, 1.5, .8, -99, 900, -1], ...OLD],
  },
  machine: {
    label: 'Machine world', sea: null, air: .6, clouds: [.10, .24],
    look(r) { const g = r.pick([.58, .62, .08, .94]), k = r.pick([.50, .08, .36, .90, .13]); return { grass: hsl(g, .10, .34), grass2: hsl(g, .13, .42), dry: hsl(.06, .32, .30), sand: hsl(g, .08, .50), rock: hsl(g, .12, .22), top: hsl(g, .10, .62), sky: hsl(r.pick([k, g, .06]), .42, .50), leaf: hsl(k + .5, .85, .58), leaf2: hsl(g, .2, .4), bark: hsl(.05, .4, .26), bloom: hsl(k, .95, .60) }; },
    land(n, x, y, z, q) { const a = n.fbm(x / 3000, y / 3000, z / 3000, 4), b = n.fbm(x / 700 + 5, y / 700, z / 700, 3), g = v => { const f = v / 118 - Math.floor(v / 118); return Math.abs(f - .5) * 118; }, cut = Math.min(g(x), g(y), g(z)); return 50 + terrace((a * 1.2 + b * .55) * q.high * .9, 26, .06) + terrace(n.ridge(x / 1700, y / 1700, z / 1700, 3) * smooth(.05, .3, a) * q.high * .7, 40, .05) - (1 - smooth(2.5, 5, cut)) * 5; },
    paint(L, h, s, wet, v) { let c = blend(L.grass, L.grass2, v > 0 ? 1 : 0); c = blend(c, L.dry, smooth(.08, .22, wet) * .8); c = blend(c, L.rock, smooth(.12, .3, s)); const k = (h - 50) / 26, f = k - Math.floor(k); return blend(c, L.bloom, (1 - smooth(.03, .10, Math.abs(f - .5))) * smooth(.10, .25, s) * .85); },
    props: [['tower', 'far', 34, 14, 60, .16, -99, 700, .02, -1], ['tower', 'huge', 6, 80, 230, .18, -99, 600, -1, -3], ['pylon', 'far', 26, 10, 34, .3, -99, 700, -.02, -1], ['dish', 'far', 7, 9, 26, .2, -99, 700, -1, -1], ['pipe', 'far', 22, 4, 11, .2, -99, 700, .0, -1],
      ['node', 'mid', 90, 1.2, 3, .3, -99, 700, .02], ['scrap', 'mid', 70, 1.2, 3.6, .4, -99, 700, .03], ['shard', 'near', 60, .4, 1.5, .5, -99, 900, .05], ['stone', 'near', 90, .3, 1.5, .8, -99, 900, -.1], ['grass', 'near', 160, .5, 1.1, .2, -99, 500, .12], ...OLD],
  },
  moon: {
    label: 'Airless moon', sea: null, air: 0, clouds: null,
    look(r) { const g = r.next(), s = r.range(.03, .16); return { grass: hsl(g, s, .46), grass2: hsl(g + .04, s, .56), dry: hsl(g, s, .36), sand: hsl(g, s, .62), rock: hsl(g, s, .30), top: hsl(g, s, .72), sky: [0, 0, 0], leaf: hsl(g + .4, .6, .5), leaf2: hsl(g, .1, .4), bark: hsl(g, .1, .3), bloom: hsl(r.next(), .85, .62) }; },
    land(n, x, y, z, q) { let h = n.fbm(x / 2400, y / 2400, z / 2400, 5) * 170 + n.at(x / 45, y / 45, z / 45) * 1.4; for (const [size, k] of [[2100, 1], [760, 2], [250, 3]]) h += crater(q.seed + k, x / size, y / size, z / size) * size * .13; return h + 40; },
    paint(L, h, s, wet, v) { let c = blend(L.grass, L.grass2, smooth(-.2, .25, wet + v * .3)); c = blend(c, L.dry, smooth(10, -80, h)); return blend(c, L.rock, smooth(.35, .6, s) * .7); },
    props: [['boulder', 'far', 70, 3, 17, .8, -999, 999, .0], ['crystal', 'far', 9, 8, 34, .5, -999, 999, .08, -1], ['stack', 'far', 4, 8, 26, .3, -999, 999, .1, -1], ['stone', 'near', 150, .3, 2, .9, -999, 999, -.2], ['shard', 'near', 12, .5, 1.6, .5, -999, 999, .06], ...OLD],
  },
};
// bowls with raised rims, from one possible impact per cell of a grid
function crater(seed, x, y, z) { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let h = 0; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) { const a = hash(seed, X + i, Y + j, Z + k); if ((a & 7) > 4) continue; const r = .28 + ((a >>> 4 & 255) / 255) * .42, dx = X + i + (a >>> 12 & 63) / 63 - x, dy = Y + j + (a >>> 18 & 63) / 63 - y, dz = Z + k + (a >>> 24 & 63) / 63 - z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) / r; if (d < 1.5) h += r * (d < 1 ? (d * d - 1) * .9 + .32 * smooth(.6, 1, d) : .32 * (1 - smooth(1, 1.5, d))); } return h; }

const A = ['Ve', 'Or', 'Ky', 'Tha', 'Mi', 'Sol', 'Bra', 'Ne', 'Ul', 'Cae', 'Dra', 'Xi', 'Ama', 'Pel', 'Ister', 'Zho', 'Quo', 'Lum', 'Eri', 'Hal'], B = ['ra', 'lo', 'the', 'mi', 'ven', 'ri', 'na', 'so', 'du', 'ka', 'li', 'ro', 'phe', 'ta'], C = ['nis', 'ra', 'th', 'lon', 'dra', 'mos', 'x', 'via', 'rix', 'a', 'une', 'os', 'ei', 'll', 'mar'];
export const DECK = 30, frame = d => { const x = unit(cross(Math.abs(d[1]) < .9 ? [0, 1, 0] : [1, 0, 0], d)); return [x, cross(x, d)]; };
export const nameOf = r => r.pick(A) + (r.next() < .65 ? r.pick(B) : '') + r.pick(C);

// what grows below the surface. Added after everything else a world has, so nothing on dry land ever moves
const REEF = [['coral', 'mid', 210, 1.2, 4.2, .6, -46, -3, .0], ['brain', 'mid', 80, .8, 3, .6, -46, -2.5, .02], ['tubes', 'mid', 70, 1, 3.6, .6, -70, -4, .04], ['seafan', 'mid', 80, 1.2, 3.8, .7, -60, -4, .03], ['anemone', 'near', 170, .5, 1.5, .5, -50, -2.5, .05], ['clam', 'near', 26, .7, 2.2, .3, -60, -3, .02]];
const DEEP = [['kelp', 'far', 130, 9, 26, .5, -60, -11, .04], ['seagrass', 'near', 620, .5, 1.5, .4, -40, -2.2, -.04], ['bubbler', 'mid', 9, 1.6, 4, .4, -130, -7, -1], ['sunken', 'huge', 3.2, 22, 46, .2, -70, -14, -1, -1], ['boulder', 'far', 26, 2, 8, .8, -140, -4, -.1]];
const WET = new Set(['water', 'acid']);
export class World {
  constructor(o) {
    Object.assign(this, o); this.kind = KINDS[o.type]; const r = new Rng(o.seed); this.look = this.kind.look(r); this.noise = new Noise(o.seed); this.soil = new Noise(o.seed ^ 0x5bd1e995);
    this.q = { seed: o.seed, high: r.range(330, 560) * (this.kind.air ? 1 : .7), wet: r.range(-.02, .10) }; this.levels = Math.round(Math.log2(this.R * Math.PI / 2 / (GRID * 3.3))); this.size0 = this.R * Math.PI / 2; this.top = 2300; this.air = this.kind.air * r.range(.85, 1.15); this.H = 420; this.cloud = this.kind.clouds ? { cover: r.range(...this.kind.clouds), h: r.range(520, 760) } : null; { const p = new Rng(o.seed ^ 0x2f6b); this.props = this.kind.props.flatMap(q => q.any ? p.shuffle(q.of).slice(0, q.any) : [q]); } this.wets = WET.has(this.kind.sea); if (this.kind.sea === 'water') { const p = new Rng(o.seed ^ 0x3c19), k = this.kind.rich ? 1.35 : 1; this.props.push(...[...(this.kind.rich ? REEF : p.shuffle(REEF.slice()).slice(0, 4)), ...DEEP].map(q => q.map((v, i) => i === 2 && v > 4 ? Math.round(v * k) : v))); }
    this.far = Math.max(2, this.levels - 2); this.mid = this.levels - 1; this.near = this.levels; this.huge = Math.max(1, this.far - 2);
  }
  // meters above sea level in a direction from the center
  height(x, y, z) { const R = this.R; return this.kind.land(this.noise, x * R, y * R, z * R, this.q); }
  ground(x, y, z) { const h = this.height(x, y, z); return this.kind.sea && h < 0 ? 0 : h; }
  // trading posts: raised round decks on the flattest ground around, the same ones every time
  get sites() {
    if (this.posts) return this.posts; const r = new Rng(this.seed ^ 0x51fe), n = this.kind.air ? 6 : 2, turn = r.range(0, 6.283), out = [];
    for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, q = Math.sqrt(1 - y * y), a = turn + i * 2.39996; let best = null; for (let k = 0; k < 90; k++) { const s = .06 + .32 * k / 90, d = unit([Math.cos(a) * q + r.range(-s, s), y * .92 + r.range(-s, s), Math.sin(a) * q + r.range(-s, s)]), h = this.height(...d); if (h < 7 || h > 420) continue; const [x, z] = frame(d); let lo = h, hi = h; for (let j = 0; j < 18 && hi - lo < (best ? best.gap : 9); j++) { const b = j * 2.39996, e = (j < 6 ? 14 : j < 12 ? DECK : DECK + 14) / this.R, t = this.height(...unit(d.map((v, c) => v + (x[c] * Math.cos(b) + z[c] * Math.sin(b)) * e))); lo = Math.min(lo, t); if (j < 12) hi = Math.max(hi, t); } if (hi - lo < (best ? best.gap : 9)) best = { d, gap: hi - lo, level: hi + .7, lo }; if (best && best.gap < 2.2) break; } if (!best && this.kind.raft) { /* no island near: it floats */ const d = unit([Math.cos(a) * q, y * .92, Math.sin(a) * q]); if (this.height(...d) < 2) best = { d, level: 4.4, lo: 0 }; }
      const name = nameOf(r), yaw = r.range(0, 6.283); if (best) { const [x, z] = frame(best.d), c = Math.cos(yaw), s = Math.sin(yaw), X = x.map((v, j) => v * c + z[j] * s), Z = cross(X, best.d); out.push({ i: out.length, name: name + ' trading post', d: best.d, level: best.level, X, Z, at: best.d.map(v => v * (this.R + best.level)) }); } }
    return this.posts = out;
  }
  // how high a deck stands here, if there is one
  deck(x, y, z) { let h = -1e9; for (const s of this.sites) { const a = (x - s.d[0]) * this.R, b = (y - s.d[1]) * this.R, c = (z - s.d[2]) * this.R, q = a * a + b * b + c * c; if (q < 3600) h = Math.max(h, s.level - Math.max(0, Math.sqrt(q) - DECK) * .5); } return h; }
  floor(x, y, z) { return Math.max(this.ground(x, y, z), this.deck(x, y, z)); }
  wet(x, y, z) { const R = this.R; return this.soil.fbm(x * R / 1300, y * R / 1300, z * R / 1300, 3); }
  // which way the ground faces, and how steep it is (0 is flat)
  normal(d, e = 4) { const [x, y, z] = d, a = Math.abs(y) < .9 ? [0, 1, 0] : [1, 0, 0], u = unit(cross(a, d)), v = cross(d, u), k = e / this.R, H = (p, s) => this.ground(...unit([x + p[0] * s, y + p[1] * s, z + p[2] * s])), du = (H(u, k) - H(u, -k)) / (2 * e), dv = (H(v, k) - H(v, -k)) / (2 * e); return { n: unit([x - u[0] * du - v[0] * dv, y - u[1] * du - v[1] * dv, z - u[2] * du - v[2] * dv]), slope: Math.hypot(du, dv) }; }
}
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = a => { const l = 1 / Math.hypot(...a); return [a[0] * l, a[1] * l, a[2] * l]; };

// stars somebody visited before there were new kinds of worlds stay exactly as they were
export const settled = new Set(['Copper lantern', 'The heart of the sky']);
export function makeSystem(text) {
  const seed = seedOf(text), r = new Rng(seed), star = r.pick([{ c: [1, .93, .80], n: 'Yellow star' }, { c: [1, .80, .58], n: 'Orange star' }, { c: [.80, .90, 1], n: 'White star' }, { c: [1, .90, .74], n: 'Golden star' }]);
  const sys = { text, seed, name: nameOf(r), sun: { R: 15000, color: star.c, label: star.n }, sky: { hue: r.next(), hue2: r.range(.12, .45), seed: r.range(0, 90), tilt: r.range(0, 6.28) }, worlds: [] };
  // always one lush world to start at and a ringed giant nearby; the rest differ
  const rest = r.shuffle(['desert', 'ice', 'ember', 'fungal']), types = [rest[0], 'lush', rest[1], rest[2], r.next() < .5 ? rest[3] : r.pick(['lush', 'ice', 'desert', 'fungal'])];
  if (!settled.has(text)) { const q = new Rng(seed ^ 0x6e3a1), more = q.shuffle(['ocean', 'toxic', 'crystal', 'machine']), at = q.next() < .75 ? 4 : 3; types[at] = more[0]; if (q.next() < .55) types[q.pick([0, 2])] = more[1]; }
  let dist = r.range(230e3, 270e3), turn = r.range(0, 6.28);
  const add = (type, R, x, y, z, more) => { const w = type === 'giant' ? { type, R, x, y, z, giant: true, kind: { label: 'Ringed giant' }, seed: r.int(1, 2 ** 31), top: 2600, H: 700, ...more } : new World({ type, R, x, y, z, seed: r.int(1, 2 ** 31), ...more }); w.i = sys.worlds.length; do w.name = nameOf(r); while (sys.worlds.some(o => o.name === w.name)); sys.worlds.push(w); return w; };
  for (const t of types) { const a = turn, y = r.range(-.10, .10) * dist; add(t, r.range(7800, 11500), Math.cos(a) * dist, y, Math.sin(a) * dist); turn += r.range(.55, 1.5) * (r.next() < .5 ? 1 : .8); dist += r.range(75e3, 120e3); }
  const home = sys.worlds[1], moonOf = (p, d) => { const a = r.range(0, 6.28); return add('moon', r.range(3300, 4400), p.x + Math.cos(a) * d, p.y + r.range(-.25, .25) * d, p.z + Math.sin(a) * d); };
  { const l = Math.hypot(home.x, home.z), ox = home.x / l, oz = home.z / l, s = r.next() < .5 ? 1 : -1, g = add('giant', 25000, home.x + ox * 95e3 + oz * s * 78e3, home.y - 21e3, home.z + oz * 95e3 - ox * s * 78e3); const h = r.next(); g.look = { a: hsl(h, .45, .66), b: hsl(h + .06, .55, .44), c: hsl(h - .05, .35, .82), sky: hsl(h, .45, .65), ring: hsl(h + .04, .25, .70) }; g.air = .5; g.tilt = unit([r.range(-.5, .5), 1, r.range(-.5, .5)]); g.ring = [1.45, 2.45]; }
  moonOf(home, 34e3); moonOf(sys.worlds[r.pick([2, 3])], 31e3);
  sys.home = home.i; sys.belt = { r: mix(Math.hypot(home.x, home.z), Math.hypot(sys.worlds[2].x, sys.worlds[2].z), .55), wide: 17e3, thick: 5e3 };
  return sys;
}

/* ---- building tiles: runs in the workers ---- */
const D = [0, 0, 0];
export function buildTile(w, face, lv, i, j) {
  const n = GRID, m = n + 3, step = 2 / 2 ** lv, a0 = -1 + i * step, b0 = -1 + j * step, H = new Float64Array(m * m), dirs = new Float64Array(m * m * 3), N = n + 1, sea = !!w.kind.sea; let lo = 1e9, hi = -1e9;
  for (let q = 0, k = 0; q < m; q++) for (let p = 0; p < m; p++, k++) { toDir(face, a0 + (p - 1) / n * step, b0 + (q - 1) / n * step, D); dirs.set(D, k * 3); H[k] = w.height(D[0], D[1], D[2]); }
  toDir(face, a0 + step / 2, b0 + step / 2, D); const C = [D[0] * w.R, D[1] * w.R, D[2] * w.R], total = N * N + 4 * N, P = new Float32Array(total * 3), M = new Float32Array(total * 3), Q = new Int8Array(total * 4), T = new Uint8Array(total * 4), at = (p, q, o) => { const k = (q + 1) * m + p + 1, r = w.R + H[k]; o[0] = dirs[k * 3] * r - C[0]; o[1] = dirs[k * 3 + 1] * r - C[1]; o[2] = dirs[k * 3 + 2] * r - C[2]; return o; };
  const e = [0, 0, 0], f = [0, 0, 0], g = [0, 0, 0], h2 = [0, 0, 0]; let rad = 0;
  for (let q = 0, k = 0; q < N; q++) for (let p = 0; p < N; p++, k++) {
    const h = H[(q + 1) * m + p + 1], d = ((q + 1) * m + p + 1) * 3; lo = Math.min(lo, h); hi = Math.max(hi, h); at(p, q, e); P.set(e, k * 3); rad = Math.max(rad, e[0] ** 2 + e[1] ** 2 + e[2] ** 2);
    // where this corner would be on the tile twice as coarse, so tiles can melt into each other
    const ox = p & 1, oy = q & 1; if (ox || oy) { if (ox && oy) { at(p - 1, q + 1, f); at(p + 1, q - 1, g); } else { at(p - ox, q - oy, f); at(p + ox, q + oy, g); } M[k * 3] = (f[0] + g[0]) / 2; M[k * 3 + 1] = (f[1] + g[1]) / 2; M[k * 3 + 2] = (f[2] + g[2]) / 2; } else M.set(e, k * 3);
    at(p + 1, q, e); at(p - 1, q, f); at(p, q + 1, g); at(p, q - 1, h2); let nx = (e[1] - f[1]) * (g[2] - h2[2]) - (e[2] - f[2]) * (g[1] - h2[1]), ny = (e[2] - f[2]) * (g[0] - h2[0]) - (e[0] - f[0]) * (g[2] - h2[2]), nz = (e[0] - f[0]) * (g[1] - h2[1]) - (e[1] - f[1]) * (g[0] - h2[0]); const l = 1 / Math.hypot(nx, ny, nz); nx *= l; ny *= l; nz *= l; const x = dirs[d], y = dirs[d + 1], z = dirs[d + 2], up = nx * x + ny * y + nz * z; Q[k * 4] = nx * 127; Q[k * 4 + 1] = ny * 127; Q[k * 4 + 2] = nz * 127;
    const v = (hash(w.seed, x * 9e4, y * 9e4, z * 9e4) & 255) / 255 - .5, c = w.kind.paint(w.look, h, 1 - up, w.wet(x, y, z), v), s = 1 + v * .13; for (let t = 0; t < 3; t++) T[k * 4 + t] = Math.sqrt(clamp(c[t] * s)) * 255; T[k * 4 + 3] = lv;
  }
  // a short curtain hangs from the edges and hides any crack while neighbors are still loading
  const drop = w.size0 / 2 ** lv / n * 1.1 + 1; let k = N * N; for (let side = 0; side < 4; side++) for (let p = 0; p < N; p++, k++) { const s = side === 0 ? p : side === 1 ? n * N + p : side === 2 ? p * N : p * N + n; for (let t = 0; t < 3; t++) { const dn = (P[s * 3 + t] + C[t]) / w.R * drop; P[k * 3 + t] = P[s * 3 + t] - dn; M[k * 3 + t] = M[s * 3 + t] - dn; } Q.copyWithin(k * 4, s * 4, s * 4 + 4); Q[k * 4 + 3] = 127; T.copyWithin(k * 4, s * 4, s * 4 + 4); }
  const out = { C, P, M, Q, T, lo, hi, rad: Math.sqrt(rad) + drop };
  if (sea && lo < 0) { const S = new Float32Array(N * N * 4); for (let q = 0, k = 0; q < N; q++) for (let p = 0; p < N; p++, k++) { const d = ((q + 1) * m + p + 1) * 3; for (let t = 0; t < 3; t++) S[k * 4 + t] = dirs[d + t] * w.R - C[t]; S[k * 4 + 3] = -H[(q + 1) * m + p + 1]; } out.S = S; }
  return out;
}

// scatter props over one tile: for each kind, eight numbers per item: place, size, turn and ground color
export function buildProps(w, tier, face, lv, i, j) {
  const r = new Rng(hash(w.seed, { far: 1, near: 2, huge: 3, mid: 4 }[tier], face, lv, i, j)), step = 2 / 2 ** lv, out = {}; toDir(face, -1 + (i + .5) * step, -1 + (j + .5) * step, D); const C = [D[0] * w.R, D[1] * w.R, D[2] * w.R];
  const clear = { near: DECK + 3, mid: DECK + 14, far: DECK + 34, huge: 150 }[tier];
  w.props.forEach(([shape, t, many, s0, s1, steep, lo, hi, clump, lift = 0], index) => {
    if (t !== tier) return; const list = [], n = Math.floor(many) + (r.next() < many % 1 ? 1 : 0);
    for (let k = 0; k < n; k++) {
      toDir(face, -1 + (i + r.next()) * step, -1 + (j + r.next()) * step, D); const d = [...D], roll = r.next(), yaw = r.next() * 6.283; if (clump > -1) { const c = w.soil.at(d[0] * w.R / 240 + index * 7.3, d[1] * w.R / 240, d[2] * w.R / 240) + w.soil.at(d[0] * w.R / 60, d[1] * w.R / 60 + index * 3.1, d[2] * w.R / 60) * .35; if (c < clump) continue; }
      const h = w.height(...d); if (h < lo || h > hi) continue; if (w.sites.some(q => Math.hypot(q.d[0] - d[0], q.d[1] - d[1], q.d[2] - d[2]) * w.R < clear)) continue; const s = w.normal(d, tier === 'near' ? 2 : tier === 'huge' ? 12 : 5).slope; if (s > steep * 1.6) continue;
      const size = mix(s0, s1, roll * roll), v = r.next() - .5, c = w.kind.paint(w.look, h, 1 - 1 / Math.sqrt(1 + s * s), w.wet(...d), v), up = w.R + h + (lift > 0 ? lift * (.6 + roll) + Math.max(0, -h) : lift * size * .04 - size * .015);
      list.push(d[0] * up - C[0], d[1] * up - C[1], d[2] * up - C[2], size, yaw, c[0], c[1], c[2]);
    }
    if (list.length) out[index] = new Float32Array(list);
  });
  return { C, out };
}

// on some worlds something hunts
function prowler(w) { const r = new Rng(w.seed ^ 0x3b0d5), h = r.next(); if (r.next() > .72) return []; const id = r.int(1, 2 ** 30), size = r.range(1.0, 1.75); return [{ key: 'life-hunter', body: 'hunter', seed: id, size, name: nameOf(new Rng(id)), noun: r.pick(['stalker', 'prowler', 'ripper']), hp: Math.round(46 * size), bite: Math.round(9 + size * 4), c: { skin: hsl(h, .30, .24), belly: hsl(h + .05, .25, .42), mark: hsl(h + r.range(.3, .6), .75, .42), horn: hsl(h + r.range(.3, .6), .9, .55) }, speed: r.range(1.7, 2.3) }]; }
// what lives on a world; the page and the journal both ask
export function speciesOf(w) {
  if (w.giant || !w.air) return []; const r = new Rng(w.seed ^ 0x71fe), h = r.next(), tone = (k, s, l) => hsl(h + k, s, l), glow = w.look.bloom;
  return ['herd', 'hopper', 'flyer'].map((body, i) => { const q = r.range(-.12, .12) + i * .27, id = r.int(1, 2 ** 30); return { key: 'life-' + body, body, seed: id, size: body === 'herd' ? r.range(1.5, 4.6) : body === 'hopper' ? r.range(.55, 1.1) : r.range(1.0, 2.6), name: nameOf(new Rng(id)), noun: { herd: r.pick(['grazer', 'strider', 'plodder']), hopper: r.pick(['hopper', 'skipper', 'bouncer']), flyer: r.pick(['glider', 'soarer', 'skimmer']) }[body], c: { skin: tone(q, .42, .50), belly: tone(q + .06, .30, .74), mark: tone(q + r.range(.1, .4), .50, .40), horn: glow }, speed: body === 'herd' ? 1.5 : body === 'hopper' ? 3.2 : 11 }; }).concat(prowler(w), shoal(w));
}
// and what swims
function shoal(w) { if (w.kind.sea !== 'water') return []; const r = new Rng(w.seed ^ 0x5ea1), h = r.next(), glow = w.look.bloom; return ['fish', 'fish', 'ray', 'jelly'].map((body, i) => { const id = r.int(1, 2 ** 30), q = h + i * .29 + r.range(-.1, .1); return { key: 'life-' + body + (i === 1 ? '2' : ''), body, sea: true, slot: 20 + i, seed: id, size: i === 0 ? r.range(.35, .7) : i === 1 ? r.range(.9, 2) : body === 'ray' ? r.range(1.6, 4.2) : r.range(.8, 2.4), name: nameOf(new Rng(id)), noun: { fish: r.pick(['darter', 'finner', 'glint']), ray: r.pick(['ray', 'manta']), jelly: r.pick(['jelly', 'lantern']) }[body], c: { skin: hsl(q, .72, .56), belly: hsl(q + .08, .40, .80), mark: hsl(q + r.range(.3, .6), .80, .52), horn: body === 'jelly' ? hsl(q + .1, .9, .68) : glow }, speed: [2.6, 3.4, 3, .5][i] }; }); }
