// Customers, days, prices and difficulty. No graphics, so balance.mjs can play it alone.
import { DESIGNS } from './steel.js';
const { min, max, round, random } = Math, clamp = v => min(1, max(0, v));
export const CAST = [{ name: 'The woodcutter', wants: ['knife', 'axe'] }, { name: 'The innkeeper', wants: ['cleaver', 'knife'] }, { name: 'A traveller', wants: ['dagger', 'knife', 'sword'] }, { name: 'The guard captain', wants: ['sword', 'dagger', 'axe'] }, { name: 'A farmer', wants: ['axe', 'cleaver', 'knife'] }, { name: 'A merchant', wants: ['dagger', 'sword', 'cleaver'] }];
export const UPGRADES = {
  slot: { name: 'Bigger hearth', note: 'Room for three pieces in the fire', costs: [180] }, bench: { name: 'Bench by the door', note: 'Customers wait longer', costs: [50, 120, 250] }, hammer: { name: 'Heavier hammer', note: 'Each blow moves more steel', costs: [60, 150, 320] },
  bellows: { name: 'Better bellows', note: 'Steel heats faster', costs: [50, 120, 250] }, oil: { name: 'Finer oil', note: 'More time to quench and temper', costs: [50, 120, 250] }, stone: { name: 'Coarser stone', note: 'Grinds faster', costs: [40, 100, 200] } };
export const cost = (s, k) => UPGRADES[k].costs[s.up[k]] ?? null, slots = s => 2 + s.up.slot;
const FROM = { knife: 1, cleaver: 2, dagger: 3, axe: 5, sword: 7 }, WOODS = ['oak', 'walnut', 'leather', 'bone'];
export const known = s => Object.keys(DESIGNS).filter(k => FROM[k] <= s.day || s.day > 0 && s.known.includes(k));
export const price = kind => DESIGNS[kind].price;
export function plan(s, rnd = random) { // who comes today
  const n = s.day, count = min(10, 2 + n), can = known(s), fresh = can.find(k => FROM[k] === n), queue = []; for (let i = 0; i < count; i++) { const kind = fresh && (i === 1 || i === count - 1) ? fresh : can[rnd() * can.length | 0]; queue.push({ kind, want: WOODS[rnd() * 4 | 0], pay: round(price(kind) * (.92 + rnd() * .2) / 5) * 5 }); }
  const all = queue.reduce((a, q) => a + q.pay, 0); return { n, queue, gap: max(11, 25 - n * 1.7), next: 1, empty: 0, t: 0, gold: 0, tips: 0, served: 0, lost: 0, run: 0, log: [], goals: [.55, .95, 1.25].map(k => round(all * k / 5) * 5) };
}
export const patience = (s, q) => (max(66, 100 - s.day * 3.5) + 14 * s.up.bench) * (q.kind === 'sword' || q.kind === 'axe' ? 1.12 : 1);
export function timing(s, combo = 0) { // every window that has to be hit; later days are tighter, upgrades widen them
  const hard = min(1, (s.day - 1) / 9), o = .018 * s.up.oil; return { beat: max(.34, .56 - .08 * hard - .02 * min(combo, 8)), perfect: .14 - .05 * hard, cool: 2.7 - .5 * hard, quench: [.565 - o, .685 + o], cook: 13 + 1.5 * s.up.oil, temper: [.40 - o, .55 + o], chop: .10 - .02 * hard, speed: 1.2 + .7 * hard };
}
export function worth(o, p) { // what the customer pays
  const q = { ...p.q, hammer: p.hits.reduce((a, v) => a + v, 0) / max(1, p.hits.length) * (1 - min(.4, p.bar.burnt)) }, total = q.hammer * .4 + q.quench * .2 + q.temper * .15 + q.grind * .1 + q.test * .15, wood = p.handle === o.want, pay = round(o.pay * (.3 + .7 * total) * (wood ? 1 : .7)), tip = wood && total > .55 ? round(o.pay * .4 * clamp(o.left / o.max * 1.15) * total) + p.run : 0;
  return { total: pay + tip, tip, q, wood, burnt: p.burnt || p.bar.burnt > .1, stars: !wood ? 1 : total > .84 ? 3 : total > .6 ? 2 : 1 };
}
