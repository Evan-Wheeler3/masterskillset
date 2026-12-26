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
// From this day a disc is a solid spinning plate when it lands: skips, rolls and chains come from solid.js. A day that has begun keeps the rules it began with
export const RIGID = 6, rules = day => day < SOLID ? 1 : day < RIGID ? 2 : 0;
// The country: from a season's first day, its holes take turns in a shuffled order, so none comes back until all the others have been played. To add holes, add a season that starts on a day nobody has begun. Never change one that has started
// From day 4 the whole country: every hole that was built and fair by then, Crockett's with them (c). The list is written out so that building more never moves a day already played. To drop one, start a new season without it
export const SEASONS = [{ from: 4, holes: 'c1 c2 c3 c5 c6 c7 c8 c9 c10 c11 c12 c13 c15 c16 c17 c18 w1574320264 w1574814166 w1508337919 w159118837 w990162311 w1192223546 w1594068839 w1451837754 w1536665554 w1272129065 w1152285859 w1086141964 w958756754 w1151695572 w1301878673 w1074878699 w1327879023 w1155901888 w1301872175 w1463817476 w1447517134 w1281259184 w1563915445 w1517817708 w1177332371 w1340689326 w1557966380 w945249762 w579752933 w1570433597 w1452763703 w1429776438 w1560908065 w1366684732 w1429399846 w1512163280 w904907048 w1365395521 w622378035 w1125744607 w1377485932 w904878746 w173705903 w1108632725 w1297153431 w1548000341 w997642734 w1372585167 w1299123841 w935531532 w370382825 w1571008885 w1575927727 w895381000 w1565694333 w1075445192 w1213078059 w339573441 w1310925307 w934685056 w1504215099 w1056620609 w1141852357 w1005071367 w1428368240 w1535603418 w1535591492 w1513976388 w1456312378 w544898540 w1507332707 w669881760 w1533904989 w1557679804 w1557698782 w810141629 w1186038691 w1416639071 w708809845 w1422429198 w708234263 w1309497587 w1412549127 w1085398940 w1091494984 w1493779652 w232896569 w1585636169 w827954145 w1432686721 w1286692345 w935846849 w1093467866 w1189923509 w1050115007 w264234935 w1108615564 w1426075095 w1447298073 w1447303301 w1121071705 w1557256894 w1104966818 w1092618504 w1312724161 w884984368 w1153605418 w1311149604 w1547936901 w858349073 w1558653257 w1566306852 w1568885059 w1528785813 w1116958938 w981313002 w1116853687 w1116857755 w1116689244 w1116872114 w686637317 w1250551520 w1548627286 w1100657899 w250874753 w1286706013 w1547750947 w1430414407 w597033200'.split(' ').map(i => i.replace(/^c/, 'crockett-')) }];
const WARM = /, (Florida|Louisiana|Texas|Alabama|Georgia|South Carolina)$/;   // where snow would look out of place: it rains instead
// The day's look, and its disc. On a snowy or wet day a disc that is not fair there (course.not) gives way to the next one that is
export function challenge(n) {
  const c = chosen(n), look = lookOf(n) === 'snow' && WARM.test(c.course.where) ? 'rain' : lookOf(n), sky = skyOf(look), bad = c.course.not?.[sky] || [], left = c.course.discs.filter(d => !bad.includes(d)); if (!sky) return { ...c, look }; if (!left.length) return { ...c, look: 'grey' };
  return { ...c, look, disc: bad.includes(c.disc) ? left[n % left.length] : c.disc };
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
