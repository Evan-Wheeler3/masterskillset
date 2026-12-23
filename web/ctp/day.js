// What everyone plays each day: one hole and one disc, from the day's number. The wind is each player's own, and the server deals it (site/winds.js).
import { rng } from './hole.js';

// discs: the first day of each set and what is in it. To change the discs, add a set that starts on a later day, so days already played stay as they were. Only discs that can reach the pin in every wind belong: node test.mjs survey
export const COURSES = [{ id: 'crockett-1', hole: 1, park: 'Crockett Park', discs: [[1, [1, 2, 3]], [2, [9, 10, 11, 12, 13, 14, 15]]] }];
// Day 1. Days change at the player's own midnight
const FIRST = Date.UTC(2026, 11, 23);
export const today = (d = new Date()) => Math.max(1, Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - FIRST) / 864e5) + 1);
export const dayAt = ms => Math.max(1, Math.floor((ms - FIRST) / 864e5) + 1);   // the day in UTC, for the server
export const dateOf = n => new Date(FIRST + (n - 1) * 864e5).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
export function challenge(n) {
  const c = COURSES[((n % COURSES.length) + COURSES.length) % COURSES.length], [from, set] = c.discs.findLast(([d]) => n >= d) || c.discs[0], first = from === 1 ? 0 : from, k = set.length, block = Math.floor((n - first) / k);
  const mix = b => { const r = rng(b * 31 + 5), o = [...set]; for (let i = k - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; }, order = mix(block);   // every disc comes up once in each run of days
  if (block > 0 && k > 2 && first && order[0] === mix(block - 1)[k - 1]) [order[0], order[1]] = [order[1], order[0]];   // and never two days in a row
  return { n, course: c, disc: order[n - first - block * k] };
}

// Where a throw finished, best first. Inside 10, 33 and 66 ft, then by the ground it stopped on
export const ZONES = [['ace', 'ACE'], ['bull', 'Bullseye'], ['c1', 'C1'], ['c2', 'C2'], ['fair', 'Fairway'], ['off', 'Off fairway'], ['ob', 'OB']];
export function zone(r, hole) {
  if (r.ace) return 0; if (r.ob) return 6; if (r.ft <= 10) return 1; if (r.ft <= 33) return 2; if (r.ft <= 66) return 3;
  return [0, 4, 5].includes(hole.surface(r.x, r.z)) && Math.abs(r.x) < 18 && r.z < 3 && r.z > -hole.L - 20 ? 4 : 5;
}
