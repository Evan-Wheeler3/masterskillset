// Where the stars are, what is around them, and how far a ship can jump. No drawing here.
import { Rng, hash, seedOf } from './rng.js';
import { nameOf, makeSystem } from './planets.js';
export const CELL = 4, REACH = 7, HEART = 'The heart of the sky', CELLCOST = { crystal: 12, metal: 4 };
const A = ['Amber', 'Quiet', 'Hollow', 'Velvet', 'Distant', 'Copper', 'Drifting', 'Silver', 'Burning', 'Gentle', 'Lost', 'Violet', 'Pale', 'Winter', 'Golden', 'Broken'], B = ['harbor', 'orchard', 'lantern', 'meadow', 'signal', 'tide', 'garden', 'compass', 'ember', 'river', 'window', 'choir', 'feather', 'anchor', 'mirror', 'bell'], SUN = ['Yellow star', 'Orange star', 'White star', 'Golden star'], TONE = ['#fff0cf', '#ffc58a', '#d4e4ff', '#ffe3b0'];
export const anywhere = () => { const r = a => a[Math.random() * a.length | 0]; return `${r(A)} ${r(B)} ${1 + Math.random() * 999 | 0}`; };
const known = new Map(), cells = new Map();
// the same first two picks makeSystem makes, so the map never disagrees with the place
export const about = text => { if (!known.has(text)) { const r = new Rng(seedOf(text)), i = [0, 1, 2, 3].indexOf(r.pick([0, 1, 2, 3])); known.set(text, { text, sun: SUN[i], tone: TONE[i], name: text === HEART ? 'The quasar' : nameOf(r) }); } return known.get(text); };
export function starIn(i, j) { const k = i + ',' + j; if (cells.has(k)) return cells.get(k); const r = new Rng(hash(9173, i, j)); let s = null; const x = (i + r.range(.12, .88)) * CELL, y = (j + r.range(.12, .88)) * CELL; if (r.next() < .8 && Math.hypot(x, y) > 4.2 && Math.hypot(x, y) < 170) { const text = `${r.pick(A)} ${r.pick(B)} ${1000 + (hash(i, j, 5) % 9000)}`; s = { ...about(text), x, y }; } cells.set(k, s); return s; }
// a star someone named by hand sits somewhere of its own
export function spotOf(text, places) { if (text === HEART) return [0, 0]; if (places?.[text]) return places[text]; const r = new Rng(seedOf(text) ^ 0x51a7), a = r.range(0, 6.283), d = r.range(84, 112); return [Math.cos(a) * d, Math.sin(a) * d]; }
export function around(x, y, r, extra = []) { const out = [], add = s => { if (s && Math.hypot(s.x - x, s.y - y) <= r && !out.some(o => o.text === s.text)) out.push(s); }; extra.forEach(add); for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((y - r) / CELL); j <= Math.floor((y + r) / CELL); j++) add(starIn(i, j)); if (Math.hypot(x, y) <= r) add({ ...about(HEART), x: 0, y: 0, heart: true }); return out; }
export const forget = () => { for (const s of known.values()) delete s.worlds; };
export const worldsOf = text => { const s = about(text); return s.worlds ||= makeSystem(text).worlds.map(w => w.giant ? 'giant' : w.type); };
