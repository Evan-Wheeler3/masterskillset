// Homes on other worlds: the pieces, where each one may go, what they look like, and what stops you walking through them.
// A base has its own flat grid: x and z along the ground, y up, with floors C meters wide and storeys H meters high.
import * as THREE from 'three';
import { Shape, ring } from './shapes.js';
import { frame } from './planets.js';
import { hex } from './ship.js';
import { shipMaterial, plainShade } from './shaders.js';
export const C = 4, H = 3.2, WIDE = 9, TOP = 5, RISE = 2, MOST = 400;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], calm = { range: () => 0 };
export const STYLES = { wood: 'Wood', stone: 'Stone', metal: 'Metal' };
const LOOK = Object.fromEntries(Object.entries({ wood: ['#c39662', '#6b4730', '#a5472f', '#a87c4e'], stone: ['#c4bdaf', '#77716a', '#4d5a69', '#99938a'], metal: ['#dfe3e6', '#3f4852', '#2b6184', '#7d868f'] }).map(([k, a]) => [k, { wall: hex(a[0]), trim: hex(a[1]), roof: hex(a[2]), floor: hex(a[3]) }]));
const K = { warm: hex('#ffc46b'), cool: hex('#6fe3ff'), red: hex('#d9502e'), leaf: hex('#4f9a4a'), leaf2: hex('#7fc257'), dark: hex('#30363f'), cloth: hex('#3f6fa8'), white: hex('#ece7dc'), line: hex('#f0b23a'), deck: hex('#59616b'), soil: hex('#4a3425'), wood: hex('#a87c4e'), wood2: hex('#6b4730'), metal: hex('#8d949c') };
// go: where it goes. cell, edge, roof, stair, steps and pad snap to the grid; a thing stands anywhere. main: how much of the chosen material
export const PIECES = {
  floor: { name: 'Floor', go: 'cell', main: 4 }, wall: { name: 'Wall', go: 'edge', main: 4 }, door: { name: 'Doorway', go: 'edge', main: 3 }, window: { name: 'Window', go: 'edge', main: 3, cost: { crystal: 1 } }, view: { name: 'Big window', go: 'edge', main: 2, cost: { crystal: 2 } }, rail: { name: 'Railing', go: 'edge', main: 2 },
  roof: { name: 'Sloped roof', go: 'roof', main: 4 }, hip: { name: 'Corner roof', go: 'roof', main: 4 }, dome: { name: 'Glass dome', go: 'roof', main: 3, cost: { crystal: 3 } }, stairs: { name: 'Stairs', go: 'stair', main: 6 }, steps: { name: 'Front steps', go: 'steps', main: 3 },
  bed: { name: 'Bed', go: 'thing', cost: { wood: 5, fiber: 6 }, rad: .95, high: .6 }, table: { name: 'Table', go: 'thing', cost: { wood: 5 }, rad: .7, high: .8 }, chair: { name: 'Chair', go: 'thing', cost: { wood: 3, fiber: 1 }, rad: .3, high: .5 }, lamp: { name: 'Lamp', go: 'thing', cost: { metal: 1, crystal: 1 }, rad: .15, high: 1.9 }, shelf: { name: 'Shelves', go: 'thing', cost: { wood: 6 }, rad: .45, high: 2 }, desk: { name: 'Star desk', go: 'thing', cost: { metal: 4, crystal: 2 }, rad: .7, high: 1 }, stove: { name: 'Stove', go: 'thing', cost: { metal: 5, stone: 4 }, rad: .5, high: 1.2 }, plant: { name: 'Potted plant', go: 'thing', cost: { stone: 2, fiber: 3 }, rad: .3, high: 1 }, rug: { name: 'Rug', go: 'thing', cost: { fiber: 6 } }, crate: { name: 'Storage crate', go: 'thing', cost: { wood: 8, metal: 2 }, rad: .65, high: 1.1, note: 'Carry 150 more' },
  pad: { name: 'Landing pad', go: 'pad', cost: { stone: 24, metal: 6 } }, light: { name: 'Lamp post', go: 'thing', cost: { metal: 3, crystal: 1 }, rad: .2, high: 5, out: true }, garden: { name: 'Planter', go: 'thing', cost: { wood: 4, fiber: 6 }, rad: .8, high: .7, out: true }, tank: { name: 'Water tank', go: 'thing', cost: { metal: 8 }, rad: 1.3, high: 3.4, out: true }, mast: { name: 'Radio mast', go: 'thing', cost: { metal: 10, crystal: 2 }, rad: .5, high: 9, out: true }, flag: { name: 'Flag', go: 'thing', cost: { wood: 2, fiber: 4 }, rad: .12, high: 5, out: true },
};
export const SETS = [['frame', 'Walls', ['floor', 'wall', 'door', 'window', 'view', 'rail', 'stairs', 'steps']], ['roof', 'Roofs', ['roof', 'hip', 'dome']], ['room', 'Furniture', ['bed', 'table', 'chair', 'lamp', 'shelf', 'desk', 'stove', 'plant', 'rug', 'crate']], ['yard', 'Outside', ['pad', 'light', 'garden', 'tank', 'mast', 'flag']]];
export const MARKER = { name: 'Base marker', cost: { stone: 10 } };
export const costOf = (t, style) => { const p = PIECES[t], c = { ...(p.cost || {}) }; if (p.main) c[style] = (c[style] || 0) + p.main; return c; };
const inPad = (q, i, k) => Math.abs(i - q[1]) < 2 && Math.abs(k - q[2]) < 2;

/* ---- the shapes. Each is drawn around its own middle and then turned and moved into place ---- */
class Pen { // boxes and slabs with a turn (in eighths of a circle) and a place
  constructor(s) { this.s = s; this.at(0, 0, 0, 0); }
  at(x, y, z, turn) { const a = turn * Math.PI / 4; this.o = [x, y, z]; this.c = Math.cos(a); this.n = Math.sin(a); return this; }
  p([x, y, z]) { return [this.o[0] + x * this.c + z * this.n, this.o[1] + y, this.o[2] - x * this.n + z * this.c]; }
  box(x0, y0, z0, x1, y1, z1, col, glow = 0, gloss = .08) { const f = y => [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]].map(q => this.p(q)), a = f(y0), b = f(y1); this.s.loft([a, b], col, glow, gloss); this.s.quad(...a, col, glow, gloss).quad(...b, col, glow, gloss); return this; }
  quad(a, b, c, d, col, glow = 0, gloss = .08) { this.s.quad(this.p(a), this.p(b), this.p(c), this.p(d), col, glow, gloss); return this; }
  tri(a, b, c, col, glow = 0, gloss = .08) { this.s.tri(this.p(a), this.p(b), this.p(c), col, glow, gloss); return this; }
  tube(x, y0, y1, z, r0, r1, n, col, glow = 0) { const a = ring([x, y0, z], r0, n).map(q => this.p(q)), b = ring([x, y1, z], r1, n).map(q => this.p(q)); this.s.loft([a, b], col, glow, .2).cap(b, col, glow, .2); return this; }
  ball(x, y, z, r, col, glow = 0) { this.s.blob(this.p([x, y, z]), r, 0, 0, calm, col, glow); return this; }
  bar(a, b, w, col, glow = 0) { this.s.tube([this.p(a), this.p(b)], [w, w], 4, col, glow); return this; }
}
const dim = (c, k) => c.map(v => v * k);
const WALLS = {
  wall(p, L) { p.box(-2, .1, -.04, 2, 3.1, .04, dim(L.wall, .7)); for (let i = 0; i < 5; i++) p.box(-2, .12 + i * .592, -.07, 2, .12 + (i + 1) * .592 - .03, .07, dim(L.wall, i % 2 ? .9 : 1)); },
  door(p, L) { for (const k of [-1, 1]) p.box(k * 2, .1, -.04, k * .8, 3.1, .04, dim(L.wall, .7)); for (const k of [-1, 1]) for (let i = 0; i < 5; i++) p.box(k * 2, .12 + i * .592, -.07, k * .8, .12 + (i + 1) * .592 - .03, .07, dim(L.wall, i % 2 ? .9 : 1)); p.box(-.8, 2.45, -.07, .8, 3.08, .07, L.wall); for (const k of [-1, 1]) p.box(k * .92, 0, -.13, k * .78, 2.5, .13, L.trim); p.box(-.92, 2.42, -.13, .92, 2.56, .13, L.trim).box(-.3, 2.62, -.15, .3, 2.7, .15, K.warm, .9); },
  window(p, L) { for (const k of [-1, 1]) p.box(k * 2, .12, -.07, k * 1, 3.08, .07, L.wall); p.box(-1, .12, -.07, 1, 1.05, .07, dim(L.wall, .92)).box(-1, 2.35, -.07, 1, 3.08, .07, dim(L.wall, .92)); p.box(-1.08, .98, -.14, 1.08, 1.1, .14, L.trim).box(-1.08, 2.3, -.12, 1.08, 2.42, .12, L.trim); for (const x of [-1, 0, 1]) p.box(x - .04, 1.05, -.08, x + .04, 2.35, .08, L.trim); p.box(-1, 1.66, -.04, 1, 1.74, .04, L.trim); },
  view(p, L) { p.box(-2, .1, -.08, 2, .42, .08, L.wall); for (const x of [-1, 0, 1]) p.box(x - .035, .4, -.06, x + .035, 3.05, .06, L.trim); p.box(-2, 2.3, -.05, 2, 2.37, .05, L.trim); },
  rail(p, L) { for (let i = 0; i <= 4; i++) p.box(-2 + i - .05, 0, -.05, -2 + i + .05, 1.02, .05, L.trim); p.box(-2.02, .98, -.09, 2.02, 1.08, .09, L.wall).box(-2, .5, -.03, 2, .58, .03, L.wall); },
};
const THINGS = {
  marker(p) { p.tube(0, -3, .16, 0, .7, .62, 8, K.deck).tube(0, .16, .4, 0, .5, .4, 8, K.line).tube(0, .4, 2.6, 0, .16, .1, 6, K.white); for (const a of [0, 1, 2]) p.box(-.32 + a * .08, 1.1 + a * .45, -.06, .32 - a * .08, 1.2 + a * .45, .06, K.red); p.ball(0, 2.85, 0, .26, K.cool, 1); },
  bed(p) { p.box(-.75, .12, -1.1, .75, .34, 1.1, K.wood2).box(-.7, .34, -1.02, .7, .54, 1.05, K.white).box(-.72, .5, -.35, .72, .6, 1.07, K.cloth).box(-.5, .54, -.95, .5, .68, -.5, K.white).box(-.78, 0, -1.16, .78, 1.05, -1.06, K.wood); for (const x of [-.7, .7]) p.box(x - .05, 0, 1, x + .05, .3, 1.1, K.wood2); },
  table(p) { p.box(-.9, .7, -.55, .9, .78, .55, K.wood); for (const x of [-.78, .78]) for (const z of [-.43, .43]) p.box(x - .05, 0, z - .05, x + .05, .7, z + .05, K.wood2); p.tube(.3, .78, .92, .1, .05, .09, 6, K.red).tube(-.35, .78, .81, -.1, .2, .22, 8, K.white); },
  chair(p) { p.box(-.25, .42, -.25, .25, .49, .25, K.wood).box(-.25, .49, .19, .25, 1.02, .25, K.wood).box(-.21, .49, -.21, .21, .54, .18, K.cloth); for (const x of [-.21, .21]) for (const z of [-.21, .21]) p.box(x - .03, 0, z - .03, x + .03, .42, z + .03, K.wood2); },
  lamp(p) { p.tube(0, 0, .06, 0, .22, .2, 8, K.dark).tube(0, .06, 1.5, 0, .03, .03, 5, K.metal).tube(0, 1.42, 1.86, 0, .26, .15, 8, K.warm, 1); },
  shelf(p) { for (const x of [-.8, .75]) p.box(x, 0, -.2, x + .05, 2, .2, K.wood2); [.1, .7, 1.3, 1.92].forEach((y, i) => { p.box(-.8, y, -.2, .8, y + .06, .2, K.wood); if (i < 3) for (let j = 0; j < 5; j++) if ((i * 3 + j * 2) % 5) p.box(-.68 + j * .28, y + .06, -.12, -.52 + j * .28, y + .26 + ((i + j) % 3) * .08, .12, [K.red, K.cloth, K.leaf, K.line][(i + j) % 4]); }); },
  desk(p) { p.box(-.9, 0, -.3, -.7, .8, .35, K.dark).box(.7, 0, -.3, .9, .8, .35, K.dark).box(-.95, .8, -.4, .95, .88, .4, K.metal); p.quad([-.7, .95, -.28], [.7, .95, -.28], [.7, 1.62, -.4], [-.7, 1.62, -.4], K.cool, .55).box(-.76, .88, -.44, .76, .95, -.26, K.dark); for (let i = 0; i < 5; i++) p.box(-.5 + i * .22, .88, .05, -.38 + i * .22, .91, .17, i % 2 ? K.warm : K.red, .8); p.ball(.72, 1.12, .12, .16, K.line, .3); },
  stove(p) { p.box(-.5, .1, -.4, .5, .9, .4, K.dark).box(-.55, .9, -.45, .55, .98, .45, K.metal).box(-.28, .28, .39, .28, .68, .43, K.warm, 1).tube(-.25, .98, 3.1, -.2, .1, .1, 7, K.dark).tube(.2, .98, 1.22, .05, .16, .18, 8, K.red); for (const x of [-.42, .42]) p.box(x - .05, 0, -.35, x + .05, .1, .35, K.dark); },
  plant(p) { p.tube(0, 0, .42, 0, .2, .28, 8, K.red).tube(0, .4, .43, 0, .24, .24, 8, K.soil); for (let i = 0; i < 7; i++) { const a = i * .9, r = .34 + (i % 3) * .08, h = .75 + (i % 4) * .14; p.tri([Math.cos(a + .35) * .06, .42, Math.sin(a + .35) * .06], [Math.cos(a) * r * .7 + .07, h, Math.sin(a) * r * .7], [Math.cos(a) * r * 1.3, h * .85, Math.sin(a) * r * 1.3], i % 2 ? K.leaf : K.leaf2).tri([-Math.cos(a) * .04, .42, -Math.sin(a) * .04], [Math.cos(a) * r * .6 - .07, h, Math.sin(a) * r * .6 + .05], [Math.cos(a) * r, h + .12, Math.sin(a) * r], K.leaf); } },
  rug(p) { p.box(-1.4, 0, -.95, 1.4, .025, .95, K.red).box(-1.25, .02, -.8, 1.25, .035, .8, K.white).box(-1.12, .03, -.67, 1.12, .045, .67, K.cloth); for (const x of [-.6, 0, .6]) p.quad([x - .25, .05, 0], [x, .05, -.35], [x + .25, .05, 0], [x, .05, .35], K.line); },
  crate(p) { p.box(-.65, .05, -.5, .65, 1, .5, K.wood).box(-.7, .92, -.55, .7, 1.08, .55, K.metal); for (const x of [-.62, .5]) p.box(x, 0, -.54, x + .12, .95, .54, K.wood2); p.box(-.14, .55, .48, .14, .78, .57, K.warm, .8); },
  light(p) { p.tube(0, -1.5, .3, 0, .22, .16, 6, K.dark).tube(0, .3, 4.2, 0, .08, .06, 6, K.metal).bar([0, 4.2, 0], [0, 4.6, .8], .05, K.metal).ball(0, 4.5, .85, .24, K.warm, 1); },
  garden(p) { p.box(-1.2, -1, -.55, 1.2, .5, .55, K.wood).box(-1.1, .48, -.45, 1.1, .54, .45, K.soil); for (let i = 0; i < 8; i++) { const x = -.95 + i * .27, z = i % 2 ? .2 : -.2, h = .5 + (i % 3) * .14; p.tri([x - .1, .52, z], [x + .1, .52, z], [x, .52 + h, z], K.leaf).tri([x, .52, z - .1], [x, .52, z + .1], [x, .5 + h, z], K.leaf2); if (i % 3 === 0) p.ball(x, .56 + h, z, .09, i % 2 ? K.red : K.line, .25); } },
  tank(p) { for (const x of [-.8, .8]) for (const z of [-.8, .8]) p.box(x - .07, -1.5, z - .07, x + .07, 1.1, z + .07, K.dark); p.tube(0, 1.05, 2.9, 0, 1.25, 1.25, 12, K.white).tube(0, 2.9, 3.4, 0, 1.3, .3, 12, K.red).tube(0, 1.7, 1.95, 0, 1.28, 1.28, 12, K.cloth).tube(.9, -.5, 1.1, .3, .08, .08, 6, K.metal); },
  mast(p) { for (const [x, z] of [[-.5, -.4], [.5, -.4], [0, .55]]) p.bar([x, -1.5, z], [0, 8.4, 0], .06, K.metal); for (let i = 1; i < 6; i++) { const y = i * 1.35, r = .52 * (1 - y / 9); p.box(-r, y, -r * .8, r, y + .06, r, i % 2 ? K.red : K.white); } p.ball(0, 8.7, 0, .22, K.red, 1); p.quad([-.75, 6.3, .3], [0, 5.6, .5], [.75, 6.3, .3], [0, 7, .5], K.white); },
  flag(p) { p.tube(0, -1.5, 5, 0, .06, .04, 6, K.white).ball(0, 5.08, 0, .1, K.line); const f = (x, y) => [x, y + Math.sin(x * 2.6) * .08, Math.sin(x * 3.2) * .14]; for (let i = 0; i < 5; i++) { const x = .05 + i * .36; p.quad(f(x, 3.7), f(x + .36, 3.7), f(x + .36, 4.8), f(x, 4.8), i % 2 ? K.red : K.white); } },
};

export class Base {
  // o: what is saved: { sys, w, name, d, yaw, level, p: [[type, i, k, level, turn, style], …] }
  constructor(w, o) {
    this.w = w; this.o = o; const [x, z] = frame(o.d), c = Math.cos(o.yaw), s = Math.sin(o.yaw); this.d = o.d; this.X = x.map((v, j) => v * c + z[j] * s); const a = this.X, b = o.d; this.Z = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; this.at = o.d.map(v => v * (w.R + o.level)); this.hs = new Map(); this.index();
  }
  // where a new base would sit: level with the highest ground close by. Gives the thing to save, or the reason why not
  static claim(w, d, yaw, name) { if (w.sites.some(s => Math.hypot(...s.d.map((v, j) => v - d[j])) * w.R < 110)) return 'Too close to a trading post'; const o = { w: w.i, name, d: [...d], yaw, level: 0, p: [] }, b = new Base(w, o); let hi = -1e9, lo = 1e9; for (let i = -1; i < 2; i++) for (let k = -1; k < 2; k++) { const y = b.ground(i * 5, k * 5); hi = Math.max(hi, y); lo = Math.min(lo, y); } if (w.kind.sea && w.kind.sea !== 'ice' && lo < .4) return 'Too close to the shore'; if (hi - lo > 4.5) return 'Too steep here'; { const near = hi; for (let i = 0; i < 24; i++) { const a = i * 2.4, r = 6 + i * .4, y = b.ground(Math.cos(a) * r, Math.sin(a) * r); if (y < near + .45) hi = Math.max(hi, y); } } o.level = Math.round((hi + .22) * 100) / 100; return o; }
  put(x, y, z) { return this.at.map((v, j) => v + this.X[j] * x + this.d[j] * y + this.Z[j] * z); }
  local(r) { const v = [r.x - this.at[0], r.y - this.at[1], r.z - this.at[2]]; return [dot(v, this.X), dot(v, this.d), dot(v, this.Z)]; }
  turnTo(v) { const q = [v.x, v.y, v.z]; return [dot(q, this.X), dot(q, this.d), dot(q, this.Z)]; }
  // height of the bare ground on the grid, counted from the bottom floor
  ground(x, z) { const key = Math.round(x * 4) + ',' + Math.round(z * 4); let h = this.hs.get(key); if (h === undefined) { const q = this.at.map((v, j) => v + this.X[j] * x + this.Z[j] * z), l = Math.hypot(...q); h = this.w.R + this.w.ground(...q.map(v => v / l)) - l; this.hs.set(key, h); } return h; }
  index() { this.f = new Map(); this.e = new Map(); this.s = new Map(); this.t = new Map(); this.pads = []; this.things = []; for (const q of this.o.p) { const g = PIECES[q[0]].go, k = q[1] + ',' + q[2] + ',' + q[3]; if (g === 'cell' || g === 'roof') this.f.set(k, q); else if (g === 'edge') this.e.set(k + ',' + (q[4] & 1), q); else if (g === 'stair') this.s.set(k, q); else if (g === 'steps') this.t.set(k + ',' + (q[4] & 1), q); else if (g === 'pad') this.pads.push(q); else this.things.push(q); } this.reach = this.o.p.reduce((m, q) => Math.max(m, PIECES[q[0]].go === 'thing' ? Math.hypot(q[1], q[2]) / 2 + 2 : Math.hypot(q[1], q[2]) * C + 7), 4); }
  // a floor to stand on in this cell (a roof does not count)
  flat(i, k, L) { const q = this.f.get(`${i},${k},${L}`); return q && q[0] === 'floor' ? q : L === 0 ? this.pads.find(q => inPad(q, i, k)) : null; }
  edges(i, k) { return [[i, k, 0], [i, k, 1], [i - 1, k, 0], [i, k - 1, 1]]; }
  bare() { return !this.f.has('0,0,0'); } // the marker is put away once there is a floor over it
  held(i, k, L) { return this.edges(i, k).some(([a, b, s]) => { const q = this.e.get(`${a},${b},${L - 1},${s}`); return q && q[0] !== 'rail'; }); }

  /* ---- choosing a place ---- */
  // every place this piece could snap to near the player: [i, k, level, turn, middle]
  *slots(t, me, turn) {
    const go = PIECES[t].go, I = Math.round(me[0] / C), J = Math.round(me[2] / C), ok = (i, k) => Math.abs(i) <= WIDE && Math.abs(k) <= WIDE;
    for (let i = I - 4; i <= I + 4; i++) for (let k = J - 4; k <= J + 4; k++) { if (!ok(i, k)) continue; const x = i * C, z = k * C; if (go === 'pad') { yield [i, k, 0, 0, [x, 0, z]]; continue; }
      for (let L = 0; L <= TOP; L++) { const y = L * H, taken = this.f.has(`${i},${k},${L}`);
        if (go === 'cell') { if (taken || (L && this.s.has(`${i},${k},${L - 1}`))) continue; if (!L || this.held(i, k, L) || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => this.flat(i + a, k + b, L) || this.s.has(`${i + a},${k + b},${L - 1}`))) yield [i, k, L, 0, [x, y, z]]; }
        else if (go === 'roof') { if (L && !taken && !this.s.has(`${i},${k},${L - 1}`) && (this.held(i, k, L) || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => { const q = this.f.get(`${i + a},${k + b},${L}`); return q && q[0] !== 'floor'; }))) yield [i, k, L, turn & 3, [x, y + .7, z]]; }
        else if (go === 'stair') { if (this.flat(i, k, L) && !this.s.has(`${i},${k},${L}`)) yield [i, k, L, turn & 3, [x, y + .8, z]]; }
        else if (go === 'steps') { if (!L) for (const s of [0, 1]) { const a = !!this.flat(i, k, 0), b = !!this.flat(i + 1 - s, k + s, 0); if (a !== b && !this.t.has(`${i},${k},0,${s}`)) yield [i, k, 0, s, [x + (s ? 0 : 2), 0, z + (s ? 2 : 0)]]; } }
        else for (const s of [0, 1]) if (!this.e.has(`${i},${k},${L},${s}`) && (this.flat(i, k, L) || this.flat(i + 1 - s, k + s, L) || (L && this.e.has(`${i},${k},${L - 1},${s}`)))) yield [i, k, L, s, [x + (s ? 0 : 2), y + 1.4, z + (s ? 2 : 0)]]; } }
  }
  // the place being looked at. eye and way are on this base's own grid. Gives { q: piece, bad: reason }
  aim(t, style, eye, way, me, turn) {
    let best = null; if (PIECES[t].go === 'thing') {
      const try_ = (y, L, k) => { if (!(k > .4) || k > 13 || (best && k >= best.k)) return; const x = Math.round((eye[0] + way[0] * k) * 2), z = Math.round((eye[2] + way[2] * k) * 2); best = { k, q: [t, x, z, L, turn & 7, style] }; };
      for (let L = 0; L <= TOP; L++) { const k = (L * H - eye[1]) / way[1]; if (this.flat(Math.round((eye[0] + way[0] * k) / C), Math.round((eye[2] + way[2] * k) / C), L)) try_(L * H, L, k); }
      for (let k = 1.5; k < 13; k += .4) { const x = eye[0] + way[0] * k, z = eye[2] + way[2] * k; if (eye[1] + way[1] * k < this.ground(x, z)) { try_(0, -1, k); break; } }
      if (!best || this.ray([me[0], me[1] + 1.6, me[2]], [best.q[1] / 2, this.level(best.q[1] / 2, best.q[2] / 2, best.q[3]) + .3, best.q[2] / 2]) < 1) return null; return { q: best.q, bad: this.why(best.q, me) };
    }
    for (const [i, k, L, r, m] of this.slots(t, me, turn)) { const v = m.map((q, j) => q - eye[j]), a = dot(v, way), far = Math.hypot(m[0] - me[0], (m[1] - me[1]) * .7, m[2] - me[2]); if (a < .8 || far > 13) continue; const off = Math.sqrt(Math.max(0, dot(v, v) - a * a)), cost = off / (1 + a * .10) + far * .06; if (off < 4.5 && (!best || cost < best.cost)) best = { cost, q: [t, i, k, L, r, style] }; }
    return best && { q: best.q, bad: this.why(best.q, me) };
  }
  why([t, i, k, L, r], me) {
    const P = PIECES[t]; if (this.o.p.length >= MOST) return 'This base is as big as it can get'; const high = (i, k) => Math.max(...[[0, 0], [1.9, 1.9], [-1.9, 1.9], [1.9, -1.9], [-1.9, -1.9]].map(([a, b]) => this.ground(i * C + a, k * C + b)));
    if (P.go === 'thing') { const x = i / 2, z = k / 2; if (Math.hypot(x, z) > WIDE * C + 2) return 'Too far from the base marker'; if (!P.rad) return ''; if (Math.hypot(x, z) < P.rad + .7 && L < 1 && this.bare()) return 'The base marker is in the way'; if (this.things.some(q => PIECES[q[0]].rad && q[3] === L && Math.hypot(q[1] / 2 - x, q[2] / 2 - z) < (PIECES[q[0]].rad + P.rad) * .8)) return 'Something is in the way'; return ''; }
    if (P.go === 'pad') { for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { if (this.f.has(`${i + a},${k + b},0`) || this.pads.some(q => inPad(q, i + a, k + b)) || (!(i + a) && !(k + b))) return 'A pad needs three by three free squares'; if (high(i + a, k + b) > .12) return 'The ground is too high here'; } return ''; }
    if (P.go === 'cell' && !L) { if (this.pads.some(q => inPad(q, i, k))) return 'The landing pad is here'; if (high(i, k) > .12) return 'The ground is too high here'; }
    if (P.go === 'stair') { if (this.f.has(`${i},${k},${L + 1}`)) return 'There is a floor above'; if (this.pads.some(q => inPad(q, i, k)) && !L) return 'Keep the landing pad clear'; }
    if ((P.go === 'cell' || P.go === 'roof') && me && Math.abs(me[0] - i * C) < 2 && Math.abs(me[2] - k * C) < 2 && me[1] < L * H - .3 && me[1] + 1.8 > L * H) return 'You are in the way'; return '';
  }
  // the piece being looked at, to take away
  pick(eye, way, me) {
    let best = null; for (const q of this.o.p) { const m = this.mid(q), v = m.map((a, j) => a - eye[j]), a = dot(v, way), far = Math.hypot(m[0] - me[0], m[1] - me[1] - 1, m[2] - me[2]); if (a < .4 || far > 9) continue; const thing = PIECES[q[0]].go === 'thing', off = Math.sqrt(Math.max(0, dot(v, v) - a * a)), cost = off * (thing ? 1.5 : 1) + a * .08; if (off < (thing ? 1.2 : 2.4) && (!best || cost < best.cost)) best = { cost, q }; } return best?.q || null;
  }
  mid([t, i, k, L, r]) { const g = PIECES[t].go; if (g === 'thing') return [i / 2, this.level(i / 2, k / 2, L) + Math.min(1.2, PIECES[t].high || .1) * .5, k / 2]; const e = g === 'edge' || g === 'steps', s = r & 1; return [i * C + (e && !s ? 2 : 0), L * H + (g === 'edge' ? t === 'rail' ? .6 : 1.5 : g === 'roof' ? .9 : g === 'stair' ? 1.4 : 0), k * C + (e && s ? 2 : 0)]; }
  level(x, z, L) { return L < 0 ? this.ground(x, z) : L * H; }
  add(q) { this.o.p.push(q); this.index(); } drop(q) { this.o.p.splice(this.o.p.indexOf(q), 1); this.index(); }

  /* ---- walking around in it ---- */
  slope(q, x, z) { const u = x - q[1] * C, v = z - q[2] * C, a = q[4] & 3, [p, w] = a === 0 ? [u, v] : a === 1 ? [-v, u] : a === 2 ? [-u, -v] : [v, -u]; if (q[0] === 'stairs') return (w + 2) / C * H; if (q[0] === 'hip') return Math.min(w + 2, p + 2) / C * RISE; if (q[0] === 'dome') return 1.7 * Math.max(0, 1 - (u * u + v * v) / 5.5); return (w + 2) / C * RISE; }
  // every surface over and under a spot on the grid: [height, thickness]
  *sheets(x, z) {
    const i = Math.round(x / C), k = Math.round(z / C); for (let L = 0; L <= TOP; L++) { const q = this.f.get(`${i},${k},${L}`), s = this.s.get(`${i},${k},${L}`); if (q) yield [L * H + (q[0] === 'floor' ? 0 : this.slope(q, x, z) + .1), .24]; if (s) yield [L * H + this.slope(s, x, z), 0]; } if (this.pads.some(q => inPad(q, i, k))) yield [0, .3];
    for (const q of this.t.values()) { const s = q[4] & 1, a = this.flat(q[1], q[2], 0) ? 1 : -1, u = ((s ? z - q[2] * C : x - q[1] * C) - 2) * a, v = s ? x - q[1] * C : z - q[2] * C; if (u > -.1 && u < 9 && Math.abs(v) < 1.3) { const y = -Math.max(0, u) * .62; if (y > this.ground(x, z) - .5) yield [y, 0]; } }
  }
  // the floor under someone's feet, and the ceiling over their head
  under([x, y, z], up = .65) { let h = -1e9; if (Math.abs(x) < 50 && Math.abs(z) < 50) for (const [s] of this.sheets(x, z)) if (s <= y + up && s > h) h = s; return h; }
  over([x, y, z]) { let h = 1e9; if (Math.abs(x) < 50 && Math.abs(z) < 50) for (const [s, thick] of this.sheets(x, z)) if (thick && s - thick > y + .65) h = Math.min(h, s - thick); return h; }
  top(x, z) { let h = -1e9; if (Math.abs(x) < 50 && Math.abs(z) < 50) for (const [s] of this.sheets(x, z)) h = Math.max(h, s); if (h > -1e8) { const i = Math.round(x / C), k = Math.round(z / C); for (const [a, b, s] of this.edges(i, k)) for (let L = 0; L <= TOP; L++) if (this.e.has(`${a},${b},${L},${s}`)) h = Math.max(h, L * H + H); } return h; }
  // walls and furniture push back. p is changed
  push(p, wide = .36) {
    const i = Math.round(p[0] / C), k = Math.round(p[2] / C), y = p[1], hit = (x0, z0, x1, z1, w) => { const dx = x1 - x0, dz = z1 - z0, l = dx * dx + dz * dz, t = l ? Math.min(1, Math.max(0, ((p[0] - x0) * dx + (p[2] - z0) * dz) / l)) : 0, a = p[0] - x0 - dx * t, b = p[2] - z0 - dz * t, d = Math.hypot(a, b), r = w + wide; if (d < r && d > 1e-5) { p[0] += a / d * (r - d); p[2] += b / d * (r - d); return true; } return false; }; let any = false;
    for (let a = i - 1; a <= i + 1; a++) for (let b = k - 1; b <= k + 1; b++) for (const s of [0, 1]) for (let L = 0; L <= TOP; L++) { const q = this.e.get(`${a},${b},${L},${s}`), y0 = L * H, y1 = y0 + (q?.[0] === 'rail' ? 1.05 : H); if (!q || y > y1 - .25 || y + 1.7 < y0) continue; const x = a * C, z = b * C, at = u => s ? [x + u, z + 2] : [x + 2, z + u]; for (const [u, v] of q[0] === 'door' ? [[-2, -.85], [.85, 2]] : [[-2, 2]]) any = hit(...at(u), ...at(v), .1) || any; }
    for (const q of this.things) { const P = PIECES[q[0]]; if (!P.rad) continue; const x = q[1] / 2, z = q[2] / 2; if (Math.abs(x - p[0]) > 3 || Math.abs(z - p[2]) > 3) continue; const f = this.level(x, z, q[3]); if (y < f + P.high && y + 1.7 > f) any = hit(x, z, x, z, P.rad) || any; } if (y < -.66 && y > -14) for (let a = i - 1; a <= i + 1; a++) for (let b = k - 1; b <= k + 1; b++) { /* the foundation is solid */ if (!this.flat(a, b, 0)) continue; const x = p[0] - a * C, z = p[2] - b * C, r = 2 + wide; if (Math.abs(x) >= r || Math.abs(z) >= r) continue; const out = [[1, 0, r - x], [-1, 0, r + x], [0, 1, r - z], [0, -1, r + z]].filter(q => !this.flat(a + q[0], b + q[1], 0)).sort((q, w) => q[2] - w[2])[0]; if (out) { p[0] += out[0] * out[2]; p[2] += out[1] * out[2]; any = true; } } if (y < 2.6 && y > -3 && this.bare()) any = hit(0, 0, 0, 0, .55) || any; return any;
  }
  // how much of the way from a to b is clear, for the camera
  ray(a, b) {
    let best = 1; const d = b.map((v, j) => v - a[j]), at = t => a.map((v, j) => v + d[j] * t), I = Math.round(a[0] / C), J = Math.round(a[2] / C);
    for (let i = I - 2; i <= I + 2; i++) for (let k = J - 2; k <= J + 2; k++) for (let L = 0; L <= TOP; L++) {
      for (const s of [0, 1]) { const q = this.e.get(`${i},${k},${L},${s}`); if (!q || q[0] === 'rail') continue; const n = s ? 2 : 0, w = (s ? k : i) * C + 2; if (Math.abs(d[n]) < 1e-6) continue; const t = (w - a[n]) / d[n]; if (t <= 0 || t >= best) continue; const p = at(t), u = s ? p[0] - i * C : p[2] - k * C, y = p[1] - L * H; if (Math.abs(u) < 2 && y > 0 && y < H && !(q[0] === 'door' && Math.abs(u) < .75 && y < 2.4)) best = t; }
      const q = this.f.get(`${i},${k},${L}`); if (q) { const g = p => p[1] - L * H - (q[0] === 'floor' ? 0 : this.slope(q, p[0], p[2])), ga = g(a), gb = g(b); if (ga * gb < 0) { const t = ga / (ga - gb), p = at(t); if (t < best && Math.abs(p[0] - i * C) < 2.05 && Math.abs(p[2] - k * C) < 2.05) best = t; } } } return best;
  }
  // plants and rocks standing where something was built
  covers(x, y, z, size, wide = 0) { const [a, h, b] = this.local({ x, y, z }); if (h > 30 || h < -30) return false; if (Math.hypot(a, b) < 1.6) return true; const r = Math.min(6, Math.max(wide, Math.min(2.6, .4 + size * .12))), near = (i, k) => Math.abs(a - i * C) < 2 + r && Math.abs(b - k * C) < 2 + r, i = Math.round(a / C), k = Math.round(b / C); for (let p = i - 1; p < i + 2; p++) for (let q = k - 1; q < k + 2; q++) if (this.flat(p, q, 0) && near(p, q)) return true; return this.things.some(q => q[3] < 0 && PIECES[q[0]].rad && Math.hypot(q[1] / 2 - a, q[2] / 2 - b) < PIECES[q[0]].rad + r); }
  // the landing pads, as places to come down on: middle on the grid
  padsAt() { return this.pads.map(q => this.put(q[1] * C, .02, q[2] * C)); }

  /* ---- drawing ---- */
  draw(s, q, P = new Pen(s)) {
    const [t, i, k, L, r, st] = q, A = LOOK[st] || LOOK.wood, x = i * C, z = k * C, y = L * H, go = PIECES[t].go;
    if (go === 'thing') { P.at(i / 2, this.level(i / 2, k / 2, L) + (L < 0 ? 0 : .01), k / 2, r); THINGS[t](P); return; }
    if (t === 'floor') { P.at(x, y, z, 0); for (let a = 0; a < 4; a++) P.box(-2 + a + .015, -.1, -2, -1 + a - .015, 0, 2, dim(A.floor, a % 2 ? .9 : 1.02)); P.box(-2, -.24, -2, 2, -.1, 2, A.trim); if (!L) for (const [a, b, x0, z0, x1, z1] of [[1, 0, 2, -2, 2, 2], [-1, 0, -2, -2, -2, 2], [0, 1, -2, 2, 2, 2], [0, -1, -2, -2, 2, -2]]) { if (this.flat(i + a, k + b, 0)) continue; const g = (u, v) => Math.min(-.24, this.ground(x + u, z + v) - .6); P.quad([x0 * .97, -.24, z0 * .97], [x1 * .97, -.24, z1 * .97], [x1 * .97, g(x1, z1), z1 * .97], [x0 * .97, g(x0, z0), z0 * .97], dim(A.trim, .8)); } return; }
    if (t === 'pad') { P.at(x, 0, z, 0); const n = 6, lo = Math.min(...[[-6, -6], [6, -6], [-6, 6], [6, 6], [0, 0]].map(([a, b]) => this.ground(x + a, z + b))) - .8; P.box(-n, Math.min(-.3, lo), -n, n, -.06, n, dim(K.deck, .7)).box(-n, -.06, -n, n, 0, n, K.deck); for (let a = 0; a < 4; a++) { P.at(x, 0, z, a * 2).box(-n + .3, 0, n - .55, n - .3, .02, n - .3, K.line).box(-.25, 0, 1.6, .25, .02, 3.6, K.line).box(n - .55, 0, n - .55, n - .1, .3, n - .1, K.dark).ball(n - .32, .42, n - .32, .2, a % 2 ? K.cool : K.warm, 1); } return; }
    if (go === 'edge') { P.at(x + (r & 1 ? 0 : 2), y, z + (r & 1 ? 2 : 0), r & 1 ? 0 : 2); if (t !== 'rail') { P.box(-2.02, 0, -.12, 2.02, .12, .12, A.trim).box(-2.02, H - .14, -.12, 2.02, H, .12, A.trim); for (const e of [-2, 2]) P.box(e - .11, 0, -.12, e + .11, H, .12, A.trim); } WALLS[t](P, A); return; }
    if (t === 'stairs') { P.at(x, y, z, r * 2); const n = 11; for (let a = 0; a < n; a++) { const z0 = -2 + a * C / n; P.box(-1.5, (a + 1) * H / n - .1, z0 - .04, 1.5, (a + 1) * H / n, z0 + C / n, dim(A.floor, a % 2 ? .92 : 1.02)); } for (const e of [-1.55, 1.45]) { P.quad([e, -.02, -2], [e, .3, -2], [e, H, 2], [e, H - .4, 2], A.trim); P.quad([e + .1, -.02, -2], [e + .1, .3, -2], [e + .1, H, 2], [e + .1, H - .4, 2], A.trim); } return; }
    if (t === 'steps') { const e = r & 1, a = this.flat(i, k, 0) ? 1 : -1; P.at(x + (e ? 0 : 2), 0, z + (e ? 2 : 0), (e ? 0 : 2) + (a > 0 ? 0 : 4)); for (let n = 0; n < 18; n++) { const u = n * .36, y1 = -(n + 1) * .223, q = P.p([0, 0, u + .2]); P.box(-1.2, y1 - .3, u, 1.2, y1, u + .4, dim(A.floor, n % 2 ? .9 : 1.02)); if (y1 < this.ground(q[0], q[2])) break; } return; }
    // roofs: gable ends and backs are closed wherever no other roof carries on
    const roofAt = (a, b) => { const n = this.f.get(`${i + a},${k + b},${L}`); return n && n[0] !== 'floor' ? n : null; }, way = [[0, 1], [1, 0], [0, -1], [-1, 0]][r & 3], sx = [way[1], -way[0]]; P.at(x, y, z, r * 2);
    if (t === 'roof') { const h = v => (v + 2) / C * RISE, n = 5; for (let a = 0; a < n; a++) { const v0 = -2.25 + a * 4.25 / n, v1 = v0 + 4.25 / n + .08; P.quad([-2, h(v0) + .20, v0], [2, h(v0) + .20, v0], [2, h(v1) + .12, v1], [-2, h(v1) + .12, v1], dim(A.roof, a % 2 ? .84 : 1.05)).quad([-2, h(v0) + .20, v0], [2, h(v0) + .20, v0], [2, h(v0) + .04, v0], [-2, h(v0) + .04, v0], dim(A.roof, .6)); } P.quad([-2, h(-2.25) + .02, -2.25], [2, h(-2.25) + .02, -2.25], [2, RISE, 2], [-2, RISE, 2], A.trim);
      for (const e of [1, -1]) { const o = roofAt(sx[0] * e, sx[1] * e); if (!o || (o[0] === 'roof' && (o[4] & 3) !== (r & 3)) || o[0] === 'dome') P.tri([e * 1.98, 0, -2], [e * 1.98, 0, 2], [e * 1.98, RISE, 2], A.wall).bar([e * 2.02, h(-2.3) + .1, -2.3], [e * 2.02, RISE + .12, 2], .09, A.trim); } if (!roofAt(...way)) P.quad([-2, 0, 1.98], [2, 0, 1.98], [2, RISE, 1.98], [-2, RISE, 1.98], A.wall).bar([-2, RISE + .1, 2], [2, RISE + .1, 2], .09, A.trim); }
    else if (t === 'hip') { const h = RISE + .14; P.tri([-2.25, 0, -2.25], [2, 0, -2.25], [2, h, 2], A.roof).tri([-2.25, 0, -2.25], [2, h, 2], [-2.25, 0, 2], dim(A.roof, .82)).bar([-2.25, .06, -2.25], [2, h + .02, 2], .08, A.trim); if (!roofAt(...way)) P.tri([-2, 0, 1.98], [2, 0, 1.98], [2, RISE, 1.98], A.wall); if (!roofAt(sx[0], sx[1])) P.tri([1.98, 0, -2], [1.98, 0, 2], [1.98, RISE, 2], A.wall); }
    else { P.at(x, y, z, 0); for (const [a, b, c, d] of [[-2, -2, 2, -1.7], [-2, 1.7, 2, 2], [-2, -1.7, -1.7, 1.7], [1.7, -1.7, 2, 1.7]]) P.box(a, -.1, b, c, .16, d, A.trim); const n = 8, at = (e, a) => { const w = [1.95, 1.75, 1.15, 0][e], v = [.1, .85, 1.5, 1.75][e]; return [Math.cos(a) * w, v, Math.sin(a) * w]; }; for (let a = 0; a < n; a++) { const u = a / n * 6.283, v = (a + 1) / n * 6.283; for (let e = 0; e < 3; e++) { P.bar(at(e, u), at(e + 1, u), .045, A.wall); if (e < 2) P.bar(at(e + 1, u), at(e + 1, v), .035, A.trim); } } P.ball(0, 1.75, 0, .12, K.warm, 1); }
  }
  shape() { const s = new Shape(), P = new Pen(s); P.at(0, 0, 0, 0); if (this.bare()) THINGS.marker(P); for (const q of this.o.p) this.draw(s, q, P); return s; }
}

/* ---- the bases of the system you are in, and the piece you are about to place ---- */
export class Works {
  constructor(scene, u) { const mesh = m => { const q = new THREE.Mesh(new THREE.BufferGeometry(), m); q.frustumCulled = false; q.visible = false; scene.add(q); return q; }; this.mat = shipMaterial(u); this.mat.uniforms.uBurn.value = .32; this.body = mesh(this.mat); this.body.userData.shade = plainShade(); this.ghostMat = shipMaterial(u); this.ghost = mesh(this.ghostMat); this.ghost.userData.shade = null; this.m = new THREE.Matrix4(); this.all = []; }
  open(sys, saved) { this.all = saved.filter(o => o.sys === sys.text && sys.worlds[o.w] && !sys.worlds[o.w].giant).map(o => new Base(sys.worlds[o.w], o)); this.sync(sys); this.shown = null; }
  // each world knows its own, so that ships stay out of the rooms
  sync(sys) { for (const w of sys.worlds) { const l = this.all.filter(b => b.w === w); w.bases = l; w.built = l.length ? (x, y, z) => { let h = -1e9; for (const b of l) { if (x * b.d[0] + y * b.d[1] + z * b.d[2] < 1 - 3600 / w.R / w.R) continue; const q = [x, y, z].map(v => v * (w.R + b.o.level)), p = b.local({ x: q[0], y: q[1], z: q[2] }), t = b.top(p[0], p[2]); if (t > -1e8) h = Math.max(h, b.o.level + t); } return h; } : null; } }
  near(w, r) { let best = null; for (const b of w.bases || []) { const d = Math.hypot(r.x - b.at[0], r.y - b.at[1], r.z - b.at[2]); if (!best || d < best.d) best = { b, d }; } return best; }
  changed() { this.shown = null; }
  place(mesh, b, w, off) { mesh.position.set(b.at[0] + w.x + off.x, b.at[1] + w.y + off.y, b.at[2] + w.z + off.z); mesh.quaternion.setFromRotationMatrix(this.m.makeBasis(new THREE.Vector3(...b.X), new THREE.Vector3(...b.d), new THREE.Vector3(...b.Z))); }
  update(w, r, off, ghost) {
    const n = this.near(w, r), b = n && n.d < 6000 ? n.b : null; this.body.visible = !!b; if (b) { if (this.shown !== b) { this.shown = b; this.body.geometry.dispose(); this.body.geometry = b.shape().geometry(); } this.place(this.body, b, w, off); }
    this.ghost.visible = !!ghost; if (!ghost) { this.was = ''; return; } const key = JSON.stringify([ghost.q, ghost.bad, ghost.b.o.level, ghost.cut]); if (key !== this.was) { this.was = key; const s = new Shape(), P = new Pen(s); if (ghost.q) ghost.b.draw(s, ghost.q, P); else THINGS.marker(P.at(0, 0, 0, 0)); const c = ghost.bad || ghost.cut ? [.95, .12, .05] : [.25, .8, 1], k = ghost.cut ? .75 : .5; for (let i = 0; i < s.c.length; i += 4) { for (let j = 0; j < 3; j++) s.c[i + j] = Math.sqrt((s.c[i + j] / 255) ** 2 * (1 - k) + c[j] * k) * 255; s.c[i + 3] = 110; } this.ghost.geometry.dispose(); this.ghost.geometry = s.geometry(); }
    this.place(this.ghost, ghost.b, w, off); if (ghost.cut) this.ghost.scale.setScalar(1); 
  }
}
