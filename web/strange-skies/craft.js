// Machines that work while you are away, and what the workbench makes. No drawing here.
import { stow, load, can, spend, MATS } from './gather.js';
export const HOLD = 60; // what one machine keeps before it stops and waits for you
const RATE = { drill: 95, farm: 120 }; // an hour, for one machine
// what a drill brings up depends on the world it stands on
export const VEIN = { ocean: { stone: .5, crystal: .5 }, toxic: { stone: .4, metal: .6 }, crystal: { crystal: .75, stone: .25 }, machine: { metal: .9, crystal: .1 }, moon: { metal: .7, crystal: .3 }, ember: { metal: .8, stone: .2 }, ice: { crystal: .6, stone: .4 }, desert: { stone: .5, metal: .5 }, fungal: { stone: .5, crystal: .5 }, lush: { stone: .65, metal: .35 } };
export const machines = (o, t) => o.p.reduce((n, q) => n + (q[0] === t), 0);
// bring a base up to now. o.made = { drill: [amount, when], farm: … }
export function tend(o, now) { const m = o.made ||= {}; for (const t in RATE) { const n = machines(o, t), a = m[t] ||= [0, now]; a[0] = Math.min(n * HOLD, a[0] + Math.max(0, now - a[1]) / 36e5 * RATE[t] * n); a[1] = now; } return m; }
export const waiting = (o, t, now) => Math.floor(tend(o, now)[t][0]);
export const mix = (type, t, n) => { if (t === 'farm') return { fiber: n }; const v = Object.entries(VEIN[type] || VEIN.lush), out = {}; let left = n; v.forEach(([k, f], i) => { const a = i === v.length - 1 ? left : Math.min(left, Math.round(n * f)); if (a > 0) out[k] = a; left -= a; }); return out; };
// take what fits in the pack; the rest stays in the machine
export function collect(o, t, type, mats, most, now) { const n = Math.min(waiting(o, t, now), Math.max(0, most - load(mats))); if (n < 1) return null; const got = stow(mats, mix(type, t, n), most); o.made[t][0] -= load(got); return got; }
export const RECIPES = {
  cell: { name: 'Warp cell', what: 'For one jump. Cheaper here than out in space', cost: { crystal: 8, metal: 3 }, do: s => { s.cells++; } },
  patch: { name: 'Suit patch', what: 'Saves you once when your suit gives out', cost: { fiber: 10, metal: 3 }, most: 5, have: s => s.patches || 0, do: s => { s.patches = (s.patches || 0) + 1; } },
  snack: { name: 'Animal treat', what: 'Hold one near a calm animal and it may follow you', cost: { fiber: 8 }, most: 5, have: s => s.snacks || 0, do: s => { s.snacks = (s.snacks || 0) + 1; } },
  rover: { name: 'Rover', what: 'Four wheels, and it floats. Call it anywhere on foot', cost: { metal: 24, crystal: 6 }, most: 1, have: s => s.rover ? 1 : 0, do: s => { s.rover = true; } },
  cells: { name: 'Three warp cells', what: 'Pressed out of star gems from deep caves', cost: { gem: 2 }, do: s => { s.cells += 3; } },
  smelt: { name: 'Two metal', what: 'Melted out of ordinary stone', cost: { stone: 8 }, gives: { metal: 2 } },
  grow: { name: 'Two crystal', what: 'Grown slowly on a metal frame', cost: { metal: 5 }, gives: { crystal: 2 } },
  boards: { name: 'Six wood', what: 'Fiber pressed into boards', cost: { fiber: 8 }, gives: { wood: 6 } },
};
export const ready = (s, id) => { const r = RECIPES[id]; return can(s.mats, r.cost) && !(r.most && r.have(s) >= r.most); };
export function make(s, id) { if (!ready(s, id)) return false; const r = RECIPES[id]; spend(s.mats, r.cost); if (r.gives) for (const [k, n] of Object.entries(r.gives)) s.mats[k] = (s.mats[k] || 0) + n; r.do?.(s); return true; }
export const list = o => Object.entries(o).map(([k, n]) => `${n} ${MATS[k].name.toLowerCase()}`).join(', ');
