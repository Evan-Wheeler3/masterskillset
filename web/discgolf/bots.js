// Computer players for solo rounds. They try many throws in the same physics you play with, pick a good one, and then make human mistakes.
import { DISCS, play } from './flight.js';
import { blocked } from './stand.js';

export const BOTS = [
  { name: 'Dusty', level: 'easy', slip: 4.6, tries: 14, look: { build: 0, skin: 1, hair: 1, tone: 3, hat: 1, shirt: 3, legs: 2 } },
  { name: 'Maple', level: 'medium', slip: 2.7, tries: 36, look: { build: 1, skin: 2, hair: 3, tone: 2, hat: 2, shirt: 6, legs: 1 } },
  { name: 'Hank', level: 'hard', slip: 1.3, tries: 110, look: { build: 0, skin: 4, hair: 0, tone: 0, hat: 1, shirt: 9, legs: 0 } },
];
const keep = (x, a, b) => Math.max(a, Math.min(b, x)), bell = () => (Math.random() + Math.random() + Math.random()) / 1.5 - 1;
const rest = () => new Promise(r => setTimeout(r, 0));
// How good it is to end up there, lower is better: metres left, more for going out or stopping behind a tree
const cost = (o, hole) => { if (o.in) return -4; const [x, y, z] = o.s.p; let c = o.far; if (o.ob) c = Math.hypot(o.last[0] - hole.pin.x, o.last[1] - hole.pin.z) + 26; else if (o.far > 8) { let hit = 0; for (let i = 1; i < 12; i++) { const k = i / 12 * Math.min(1, 24 / o.far); hit += blocked(hole.wood.near, x + (hole.pin.x - x) * k, y + 1.6, z + (hole.pin.z - z) * k, .2); } c += Math.min(4, hit) * 1.6; } return c; };
export async function choose(hole, lie, bag, bot) {
  const dx = hole.pin.x - lie.x, dz = hole.pin.z - lie.z, d = Math.hypot(dx, dz), aim = Math.atan2(dx, -dz) * 180 / Math.PI, slip = bot.slip; let best = null, n = 0; const putter = bag.find(i => DISCS[i].kind === 'Putter') ?? bag[0];
  const go = async t => { if (++n % 12 === 0) await rest(); const c = cost(play(t, hole, lie), hole); if (!best || c < best.c) best = { c, t }; return c; };
  if (d < 17) { for (const loft of [6, 12, 18]) for (let p = .1; p <= 1; p += .04) await go({ disc: putter, hand: 1, putt: true, aim, tilt: 0, loft, power: p }); for (let i = 0; i < 24; i++) await go({ ...best.t, aim: best.t.aim + bell() * 1.5, power: keep(best.t.power + bell() * .04, .02, 1) });
    if (best.c < d * .8) { const wide = .5 + d * .11; return { ...best.t, aim: best.t.aim + bell() * slip * wide, power: keep(best.t.power + bell() * slip * (.012 + d * .0022), .02, 1) }; } best = null; }
  const fit = bag.filter(i => { const v = DISCS[i].numbers[0]; return d < 45 ? v < 6 : d < 75 ? v > 2 && v < 10 : v > 4; }), some = fit.length ? fit : bag;
  for (let i = 0; i < bot.tries; i++) { const hand = Math.random() < .75 ? 1 : -1; await go({ disc: some[Math.floor(Math.random() * some.length)], hand, aim: aim + bell() * 26, tilt: bell() * 30, loft: 1 + Math.random() * 11, power: keep(.12 + d / 120 + bell() * .35, .05, 1) }); }
  for (let i = 0, w = 1; i < bot.tries * .7; i++, w *= .97) await go({ ...best.t, aim: best.t.aim + bell() * 6 * w, tilt: keep(best.t.tilt + bell() * 12 * w, -40, 40), loft: keep(best.t.loft + bell() * 4 * w, 0, 16), power: keep(best.t.power + bell() * .14 * w, .05, 1) });
  return { ...best.t, aim: best.t.aim + bell() * 3 * slip, tilt: keep(best.t.tilt + bell() * 4 * slip, -40, 40), power: keep(best.t.power + bell() * .045 * slip, .05, 1) };
}
