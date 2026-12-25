// What everyone plays each day: one hole and one disc, from the day's number. The wind is each player's own, and the server deals it (site/winds.js).
import { AWAY } from './courses.js';
import { rng } from './hole.js';
import { lookOf, skyOf } from './mood.js';

// Discs that are not fair on a hole when it snows or rains, from node fit.mjs
const NOT = { 1: { snow: [9, 10], rain: [10] }, 2: { rain: [12] }, 3: { snow: [10] }, 8: { rain: [9, 10] }, 9: { rain: [13] }, 10: { rain: [15] }, 17: { rain: [12] }, 18: { rain: [12, 14, 15] } };
// The holes in the rotation, and the discs each can be given. Only discs that can reach the pin in every wind they are dealt belong: node test.mjs survey. Holes 4 and 14 are longer than any disc here can fly, so they wait
const PARK = 'Crockett Park', to = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
export const COURSES = Object.entries({ 1: to(9, 15), 2: to(11, 15), 3: [8, ...to(10, 15)], 5: to(4, 11), 6: to(4, 10), 7: to(4, 11), 8: [4, ...to(6, 10)], 9: [13, 15], 10: [...to(8, 12), 14, 15], 11: to(4, 12), 12: to(11, 15), 13: to(4, 12), 15: to(4, 12), 16: to(4, 11), 17: [12, 14, 15], 18: [12, 14, 15] }).map(([hole, discs]) => ({ id: `crockett-${hole}`, hole: +hole, park: PARK, discs, not: NOT[hole] }));
// Every hole that is built, for an owner to test. The two long ones have no discs of their own
export const ALL = [...COURSES, ...[4, 14].map(hole => ({ id: `crockett-${hole}`, hole, park: PARK, discs: to(12, 15) }))].sort((a, b) => a.hole - b.hole).concat(AWAY);
// Day 1. Days change at the player's own midnight
const FIRST = Date.UTC(2026, 11, 23);
export const today = (d = new Date()) => Math.max(1, Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - FIRST) / 864e5) + 1);
export const dayAt = ms => Math.max(1, Math.floor((ms - FIRST) / 864e5) + 1);   // the day in UTC, for the server
export const dateOf = n => new Date(FIRST + (n - 1) * 864e5).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const shuffle = (list, seed) => { const r = rng(seed), o = [...list]; for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };
// From day ROTATE every hole comes up once in each run of days, never twice in a row. Days already played must never change, so to change the holes or discs, keep this and add a new rule that starts on a later day
export const ROTATE = 3;
// From this day, and in every test, a disc hits the trees exactly as they are drawn (stand.js)
export const SOLID = 4;
// The country: from a season's first day, its holes take turns in a shuffled order, so none comes back until all the others have been played. To add holes, add a season that starts on a day nobody has begun. Never change one that has started
export const SEASONS = [];   // such as { from: 40, holes: ['w1085401281', 'crockett-3'] }
// The day's look, and its disc. On a snowy or wet day a disc that is not fair there (course.not) gives way to the next one that is
export function challenge(n) {
  const c = chosen(n), sky = skyOf(lookOf(n)), bad = c.course.not?.[sky] || [], left = c.course.discs.filter(d => !bad.includes(d)); if (!sky) return { ...c, look: lookOf(n) }; if (!left.length) return { ...c, look: 'grey' };
  return { ...c, look: lookOf(n), disc: bad.includes(c.disc) ? left[n % left.length] : c.disc };
}
function chosen(n) {
  const now = SEASONS.findLast(s => n >= s.from);
  if (now) { const L = shuffle(now.holes, now.from * 37 + 5), course = ALL.find(c => c.id === L[(n - now.from) % L.length]); return { n, course, disc: course.discs[Math.floor(rng(n * 977 + 3)() * course.discs.length)] }; }
  if (n < ROTATE) return { n, course: COURSES[0], disc: n < 2 ? shuffle([1, 2, 3], 5)[1] : shuffle(to(9, 15), 5)[n - 2] };
  const k = COURSES.length, at = m => { const b = Math.floor((m - ROTATE) / k), o = shuffle(COURSES, b * 31 + 11), last = b ? shuffle(COURSES, (b - 1) * 31 + 11)[k - 1] : COURSES[0]; if (o[0] === last) [o[0], o[1]] = [o[1], o[0]]; return o[m - ROTATE - b * k]; };
  const pick = m => { const c = at(m); return c.discs[Math.floor(rng(m * 977 + 3)() * c.discs.length)]; }, course = at(n); let disc = pick(n); if (n > ROTATE && disc === pick(n - 1)) disc = course.discs[(course.discs.indexOf(disc) + 1) % course.discs.length];
  return { n, course, disc };
}

// Where a throw finished, best first. Inside 10, 33 and 66 ft, then by the ground it stopped on
export const ZONES = [['ace', 'ACE'], ['bull', 'Bullseye'], ['c1', 'C1'], ['c2', 'C2'], ['fair', 'Fairway'], ['off', 'Off fairway'], ['ob', 'OB']];
export function zone(r, hole) {
  if (r.ace) return 0; if (r.ob) return 6; if (r.ft <= 10) return 1; if (r.ft <= 33) return 2; if (r.ft <= 66) return 3;
  return [0, 4, 5].includes(hole.surface(r.x, r.z)) && Math.abs(r.x) < 18 && r.z < 3 && r.z > -hole.L - 20 ? 4 : 5;
}
