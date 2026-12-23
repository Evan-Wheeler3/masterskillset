// What everyone plays each day: one hole, one disc, one wind. It comes from the day's number, so no server is needed to agree on it.
import { rng } from './hole.js';

export const COURSES = [{ id: 'crockett-1', hole: 1, park: 'Crockett Park', discs: [1, 2, 3] }];
// Day 1. Days change at the player's own midnight
const FIRST = Date.UTC(2026, 11, 23);
export const today = (d = new Date()) => Math.max(1, Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - FIRST) / 864e5) + 1);
export const dayAt = ms => Math.max(1, Math.floor((ms - FIRST) / 864e5) + 1);   // the day in UTC, for the server
export const dateOf = n => new Date(FIRST + (n - 1) * 864e5).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
// Checked to day 184. Days test.mjs found unfair, with the extra number that gives a fair one
export const REROLL = { 83: 4, 86: 1, 87: 1, 7: 1, 10: 1, 25: 1, 36: 2, 43: 2, 45: 2, 55: 1, 59: 1, 62: 6, 65: 1, 68: 2, 70: 2, 80: 2, 95: 2, 120: 1, 130: 3, 133: 1, 152: 1, 165: 1, 170: 1, 179: 1, 184: 2 };
// Days below 1 were never played for real: they are the practice setups
export function challenge(n, extra = REROLL[n] || 0) {
  const c = COURSES[((n % COURSES.length) + COURSES.length) % COURSES.length], seed = n * 7919 + extra * 104729, k = c.discs.length, block = Math.floor(n / k), r = rng(block * 31 + 5), order = [...c.discs];
  for (let i = k - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }   // every disc comes up once in each run of days
  return { n, seed, course: c, disc: order[n - block * k] };
}

// Where a throw finished, best first. Inside 10, 33 and 66 ft, then by the ground it stopped on
export const ZONES = [['ace', 'ACE'], ['bull', 'Bullseye'], ['c1', 'C1'], ['c2', 'C2'], ['fair', 'Fairway'], ['off', 'Off fairway'], ['ob', 'OB']];
export function zone(r, hole) {
  if (r.ace) return 0; if (r.ob) return 6; if (r.ft <= 10) return 1; if (r.ft <= 33) return 2; if (r.ft <= 66) return 3;
  return hole.surface(r.x, r.z) === 0 && Math.abs(r.x) < 18 && r.z < 3 && r.z > -hole.L - 20 ? 4 : 5;
}
