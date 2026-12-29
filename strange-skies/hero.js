// Who you are and what you carry: the parts of the suit, and a blaster built from pieces. Shapes and numbers only.
import { Shape, ring } from './shapes.js';
import { hex, tidyPlan } from './ship.js';
const calm = { range: () => 0 };
export const LOOKS = {
  helmet: { name: 'Helmet', of: { round: { name: 'Pilot', price: 0 }, bubble: { name: 'Glass bubble', price: 300 }, visor: { name: 'Slit visor', price: 450 }, scout: { name: 'Scout', price: 600 }, crest: { name: 'Crested', price: 900 }, horns: { name: 'Horned', price: 1400 } } },
  suit: { name: 'Suit', of: { plain: { name: 'Flight suit', price: 0 }, armor: { name: 'Plated', price: 700 }, scarf: { name: 'Long scarf', price: 350 }, coat: { name: 'Traveler coat', price: 800 }, cape: { name: 'Star cape', price: 0, gift: 'Follow the signal to the end' } } },
  pack: { name: 'Backpack', of: { twin: { name: 'Twin jets', price: 0 }, tank: { name: 'Big tank', price: 250 }, wings: { name: 'Fold-out wings', price: 950 }, cell: { name: 'Power core', price: 650 } } },
};
export const BUILD = { tall: ['Height', .88, 1.14, .02], wide: ['Width', .84, 1.24, .04] };
// add: added to a number, mul: multiplies it
export const GUN = {
  core: { name: 'Core', of: { bolt: { name: 'Bolt', price: 0, note: 'Steady and simple' }, burst: { name: 'Burst', price: 900, note: 'Three quick shots', mul: { rate: 1.35, damage: .82 } }, scatter: { name: 'Scatter', price: 1200, note: 'Many pellets, best up close', shots: 7, mul: { damage: .5, rate: .36, range: .5, spread: 6 } }, frost: { name: 'Frost', price: 1800, note: 'Slows what it hits', slow: true, mul: { damage: .72, rate: 1.2 } }, rail: { name: 'Rail', price: 2600, note: 'One heavy shot, far away', mul: { damage: 5.4, rate: .2, range: 2.4, spread: .2 } }, nova: { name: 'Nova', price: 4200, note: 'Bursts on impact', blast: 5, mul: { damage: 2.6, rate: .34, range: 1.1 } } } },
  barrel: { name: 'Barrel', of: { short: { name: 'Short', price: 0 }, long: { name: 'Long', price: 500, mul: { range: 1.5, spread: .6, rate: .9 } }, heavy: { name: 'Heavy', price: 1100, mul: { damage: 1.35, rate: .84, heat: 1.1 } }, twin: { name: 'Twin', price: 1700, mul: { rate: 1.4, damage: .9, spread: 1.3 } } } },
  grip: { name: 'Stock', of: { plain: { name: 'None', price: 0 }, stock: { name: 'Shoulder stock', price: 400, mul: { spread: .5 } }, vent: { name: 'Heat sink', price: 800, mul: { heat: .6 } }, cell: { name: 'Power cell', price: 1500, mul: { damage: 1.2, heat: .85 } } } },
  sight: { name: 'Sight', of: { none: { name: 'None', price: 0, zoom: 1.25 }, dot: { name: 'Red dot', price: 300, zoom: 1.5, mul: { spread: .75 } }, scope: { name: 'Scope', price: 900, zoom: 2.6, mul: { range: 1.35, spread: .6 } } } },
};
const pickOf = (set, v, d) => typeof v === 'string' && Object.hasOwn(set, v) ? v : d, color = (v, d) => /^#[0-9a-f]{6}$/i.test(v || '') ? v : d;
const BASE = tidyPlan().paint;
export function tidyHero(o) { const p = { paint: {}, gunPaint: { hull: color(o?.gunPaint?.hull, '#e9e4d6'), glow: color(o?.gunPaint?.glow, '#6fe3ff') } }; for (const [k, s] of Object.entries(LOOKS)) p[k] = pickOf(s.of, o?.[k], Object.keys(s.of)[0]); for (const [k, [, lo, hi]] of Object.entries(BUILD)) p[k] = Math.min(hi, Math.max(lo, +o?.[k] || 1)); for (const k in BASE) p.paint[k] = color(o?.paint?.[k], BASE[k]); p.gun = {}; for (const [k, s] of Object.entries(GUN)) p.gun[k] = pickOf(s.of, o?.gun?.[k], Object.keys(s.of)[0]); return p; }
export function gunStats(gun) { const n = { damage: 14, rate: 5, range: 60, spread: .012, heat: 1 }, o = { shots: 1, blast: 0, slow: false, zoom: 1.25, rail: gun.core === 'rail', burst: gun.core === 'burst' }; for (const [k, s] of Object.entries(GUN)) { const p = s.of[gun[k]]; for (const [q, v] of Object.entries(p.mul || {})) n[q] *= v; for (const q of ['shots', 'blast', 'slow', 'zoom']) if (p[q]) o[q] = p[q]; } return { ...n, ...o, /* heat added by one shot */ hot: .055 * n.heat * (5 / n.rate) ** .8, show: { damage: Math.round(n.damage * o.shots), rate: +n.rate.toFixed(1), range: Math.round(n.range) } }; }
export const palette = paint => Object.fromEntries(Object.entries(paint).map(([k, v]) => [k, hex(v)]));

// the blaster points along -z, with the hand at 0,0,0
export function drawGun(hero) {
  const s = new Shape(), g = hero.gun, H = hex(hero.gunPaint.hull), L = hex(hero.gunPaint.glow), D = hex('#2b3038'), M = hex('#8d949c');
  const box = (x0, y0, z0, x1, y1, z1, c, glow = 0) => { const f = z => [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]]; s.loft([f(z0), f(z1)], c, glow, .4).cap(f(z0), c, glow, .4).cap(f(z1), c, glow, .4); }, pipe = (x, y, z0, z1, r0, r1, c, glow = 0) => { const f = (z, r) => Array.from({ length: 8 }, (_, i) => [x + Math.cos(i / 8 * 6.283) * r, y + Math.sin(i / 8 * 6.283) * r, z]); s.loft([f(z0, r0), f(z1, r1)], c, glow, .5).cap(f(z1, r1), glow ? c : D, glow, .4); };
  box(-.03, -.10, -.02, .03, .03, .05, D); const long = { bolt: .26, burst: .30, scatter: .24, frost: .28, rail: .42, nova: .30 }[g.core], fat = { scatter: .055, nova: .06 }[g.core] || .042; box(-fat, .01, -long, fat, .12, .09, H); box(-fat - .006, .045, -long * .8, fat + .006, .07, .02, L, .8);
  if (g.core === 'burst') for (const y of [.02, .10]) pipe(0, y, -long, -long - .08, .016, .016, M); if (g.core === 'nova') s.blob([0, .13, -.06], .055, 1, 0, calm, L, .9); if (g.core === 'frost') for (let i = 0; i < 3; i++) s.crystal([0, .12, -.18 + i * .09], [0, 1, .3], .016, .07, L, .7, 4); if (g.core === 'rail') for (const x of [-.03, .03]) box(x - .01, .04, -long - .34, x + .01, .09, -long, M);
  const z = -long; if (g.barrel === 'short') pipe(0, .065, z, z - .10, .03, .026, M); if (g.barrel === 'long') { pipe(0, .065, z, z - .34, .026, .02, M); pipe(0, .065, z - .30, z - .36, .032, .032, D); } if (g.barrel === 'heavy') { pipe(0, .065, z, z - .20, .052, .046, D); pipe(0, .065, z - .05, z - .08, .058, .058, L, .7); } if (g.barrel === 'twin') for (const x of [-.032, .032]) pipe(x, .065, z, z - .19, .022, .02, M);
  if (g.grip === 'stock') { box(-.02, .02, .09, .02, .09, .26, D); box(-.028, -.05, .24, .028, .11, .29, H); } if (g.grip === 'vent') for (let i = 0; i < 4; i++) box(-.06, .02 + i * .026, .06, .06, .034 + i * .026, .15, M); if (g.grip === 'cell') pipe(0, .05, .08, .20, .04, .035, L, .8);
  if (g.sight === 'dot') { box(-.022, .12, -.05, .022, .135, .03, D); box(-.018, .135, -.03, .018, .175, -.022, L, .5); } if (g.sight === 'scope') { pipe(0, .165, .05, -.14, .022, .028, D); box(-.012, .12, -.06, .012, .15, -.02, M); }
  return { shape: s, tip: [0, .065, z - { short: .10, long: .36, heavy: .20, twin: .19 }[g.barrel] - (g.core === 'rail' ? .1 : 0)] };
}
