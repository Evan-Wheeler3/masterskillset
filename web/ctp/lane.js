// Can you see and reach the basket? In thick woods the survey's trees can wall it off completely. lane() opens a way through: trees in the way step aside, and the few that would have to go far are left out.
// A tree or two in front of the basket is part of the game as long as a curved throw gets round them, so those holes are left alone. Used by fit.mjs when a hole is made; the game never runs this
import { place } from './real.js';
import { blocked, touch, trunk } from './stand.js';

const EYE = 1.86, ROUND = [-13, -10, -7, -4, 4, 7, 10, 13];
// Spots along a way from the tee to the pin that bulges c metres sideways and peaks up metres above the straight line
function way(h, c, up, side = 0) {
  const n = Math.ceil(h.L / .4), y0 = h.height(0, 0) + 1.3, y1 = h.pin.y + 1, o = []; for (let i = 6; i < n - 4; i++) { const s = i / n, k = 4 * s * (1 - s), x = c * k + side, z = -h.L * s; o.push([x, Math.max(y0 + (y1 - y0) * s + up * k, h.height(x, z) + 1), z]); } return o;
}
const solid = (h, p) => blocked(h.wood.near, ...p, .15);
// Of 15 sight lines from your eyes on the tee to the basket, the share that nothing solid crosses. Hills do not count
export function seen(h) { let n = 0; for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) { const N = Math.ceil(h.L / .4); let hit = 0; for (let k = 3; k < N - 3 && hit < 2; k++) { const s = k / N, x = i * .5 * s, y = h.height(0, 0) + EYE + (h.pin.y + 1.1 + j * .35 - h.height(0, 0) - EYE) * s; hit += solid(h, [x, y, -h.L * s]); } n += hit < 2; } return n / 15; }
// A way a disc could fly: nothing solid across a metre and a half
export const open = (h, c) => [2, 3.5, 5].some(up => [-.75, 0, .75].every(side => !way(h, c, up, side).some(p => solid(h, p))));
export function state(d) { const h = place(d), view = seen(h), straight = open(h, 0), round = ROUND.filter(c => open(h, c)); const wall = new Set(way(h, 0, 2.5).flatMap(p => h.wood.near(p[0], p[2]).filter(t => { const b = trunk(t, p[1]); return b && Math.hypot(p[0] - b[0], p[2] - b[1]) < b[2] + .8 || touch(t, ...p) > 1; })).map(t => t.id)).size;
  return { view, straight, round, wall, shut: !straight && (!round.length || view < .3 && wall > 2) }; }
export function lane(d) {
  if (!state(d).shut) return null; const had = d.trees.length; let moved = 0;
  for (let go = 0; go < 14; go++) {
    const h = place({ ...d }), bad = new Set(), view = seen(h); if (view >= .6 && open(h, 0)) break;
    for (const [up, sides] of [[3.5, [-1, 0, 1]], [0, [-.5, 0, .5]]]) for (const side of sides) for (const p of way(h, 0, up, side)) for (const t of h.wood.near(p[0], p[2])) { const b = trunk(t, p[1]); if (b && Math.hypot(p[0] - b[0], p[2] - b[1]) < b[2] + .2 || touch(t, ...p) > 1) bad.add(t); }
    if (!bad.size) break;
    for (const w of bad) { const t = d.trees.find(q => Math.abs(q.x - w.x) < .06 && Math.abs(q.z - w.z) < .06); if (!t) continue; const to = t.x + Math.sign(t.x || 1) * 1.2; t.gone = (t.gone || 0) + 1.2; t.x = +to.toFixed(1); moved++; if (t.gone > 6) d.trees.splice(d.trees.indexOf(t), 1); }
  }
  for (const t of d.trees) delete t.gone; return { moved, left: had - d.trees.length };
}
