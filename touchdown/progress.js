// The long game: six skies, the upgrades, what they cost and what they do. No graphics here.
const K = 1000, M = 1e6;
export const LINEAR = ['hz', 'hzm', 'hzg', 'zen', 'ca', 'cb', 'sunC', 'hs', 'hg'];
// hz/hzm/hzg: horizon away from the sun, towards it, and its glow. zen: open sky. ca/cb: cloud light and dark.
// cover: how much sky the clouds fill. disc: radius of your own cloud. goal and price open the next sky.
export const SKIES = [
  { name: 'Clear day', line: 'Blue sky and one odd little cloud.', hz: [.52, .70, .84], hzm: [.80, .82, .78], hzg: [.30, .24, .12], zen: [.085, .24, .56], ca: [.92, .94, .96], cb: [.36, .41, .48], cover: .10, disc: 62, sunC: [1, .90, .72], sun: 4.4, hs: [.55, .72, .95], hg: [.36, .34, .22], hemi: 1.75, rain: 0, bolts: 0,
    goal: { kind: 'things', need: 60, text: 'Pick up 60 things' } },
  { name: 'Fair-weather clouds', line: 'White puffs drift in. The air is getting warm.', hz: [.46, .62, .74], hzm: [.80, .78, .68], hzg: [.38, .28, .12], zen: [.085, .21, .46], ca: [.80, .82, .84], cb: [.27, .32, .38], cover: .40, disc: 84, sunC: [1, .87, .66], sun: 4.3, hs: [.55, .69, .88], hg: [.35, .32, .22], hemi: 1.6, rain: 0, bolts: 0, 
    goal: { kind: 'roof', need: 15, text: 'Tear off 15 roofs' } },
  { name: 'Towering clouds', line: 'They pile up and turn grey underneath.', hz: [.33, .45, .51], hzm: [.70, .62, .46], hzg: [.55, .36, .14], zen: [.085, .17, .32], ca: [.42, .47, .50], cb: [.12, .16, .195], cover: .64, disc: 110, sunC: [1, .80, .55], sun: 4.2, hs: [.52, .64, .76], hg: [.33, .30, .21], hemi: 1.45, rain: .07, bolts: 0, 
    goal: { kind: 'Gas station', need: 1, text: 'Destroy the gas station' } },
  { name: 'Overcast', line: 'The sun is a strip on the horizon. Rain, and the first thunder.', hz: [.21, .29, .30], hzm: [.54, .47, .32], hzg: [.85, .48, .18], zen: [.10, .15, .19], ca: [.19, .245, .25], cb: [.036, .052, .06], cover: .96, disc: 150, sunC: [1, .73, .45], sun: 4.1, hs: [.50, .63, .71], hg: [.31, .28, .20], hemi: 1.3, rain: .24, bolts: .5, 
    goal: { kind: 'Water tower', need: 1, text: 'Topple the water tower' } },
  { name: 'Supercell', line: 'The whole sky turns around you.', hz: [.135, .20, .185], hzm: [.44, .37, .22], hzg: [1.05, .52, .16], zen: [.06, .10, .10], ca: [.115, .17, .155], cb: [.014, .027, .028], cover: 1.05, disc: 190, sunC: [1, .67, .36], sun: 3.8, hs: [.44, .62, .62], hg: [.28, .25, .18], hemi: 1.1, rain: .34, bolts: 1, 
    goal: { kind: 'Grain elevator', need: 1, text: 'Bring down the grain elevator' } },
  { name: 'The last storm', line: 'Dark as evening. This is the one they will name.', hz: [.075, .095, .105], hzm: [.30, .17, .10], hzg: [1.35, .38, .08], zen: [.03, .045, .055], ca: [.075, .095, .105], cb: [.007, .011, .015], cover: 1.12, disc: 230, sunC: [1, .47, .22], sun: 3.0, hs: [.40, .50, .66], hg: [.24, .19, .15], hemi: .95, rain: .5, bolts: 2.4, 
    goal: { kind: 'share', need: 75, text: 'Destroy 75% of the town in one storm' } },
];

const mph = v => Math.round(v * 2.237) + ' mph', m = v => Math.round(v) + ' m', s = v => v.toFixed(v < 10 && v % 1 ? 1 : 0) + ' s';
// What one storm earns when each sky is new. Prices hang on this, so change it if the damage rules change.
export const PAY = [2 * K, 15 * K, 260 * K, 1.5 * M, 4.8 * M, 10 * M];
const curve = (a, b, n, p) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * (i / n) ** p);
// from: the sky an upgrade first shows up in. caps: the highest level each sky allows. w: price, in storms.
export const UPGRADES = [
  { id: 'wind', name: 'Wind speed', text: 'Breaks tougher materials.', at: curve(36, 118, 15, 1.25), show: mph, from: 0, caps: [2, 5, 7, 10, 12, 15], w: .75 },
  { id: 'size', name: 'Size', text: 'A wider funnel.', at: curve(2.4, 16.5, 15, 1.4), show: v => (v * 2).toFixed(1) + ' m wide', from: 0, caps: [2, 5, 7, 10, 12, 15], w: .8 },
  { id: 'energy', name: 'Staying power', text: 'Lasts longer before it fades.', at: curve(30, 84, 10, 1), show: s, from: 0, caps: [2, 3, 5, 7, 8, 10], w: .7 },
  { id: 'speed', name: 'Travel speed', text: 'Moves faster over the ground.', at: curve(11, 22, 7, 1), show: mph, from: 0, caps: [1, 2, 3, 4, 6, 7], w: .6 },
  { id: 'grip', name: 'Lift', text: 'Carries more big pieces at once.', at: [4, 7, 11, 17, 26, 40, 60, 85, 115, 150], show: v => v + ' pieces', from: 0, caps: [2, 3, 5, 6, 8, 9], w: .5 },
  { id: 'fling', name: 'Throw', text: 'Hurl everything you carry straight ahead.', at: [0, 34, 40, 46, 53, 61, 70], show: v => v ? mph(v) : 'none', from: 1, caps: [0, 2, 3, 4, 5, 6], w: .7 },
  { id: 'gust', name: 'Gust', text: 'A ring of wind that blasts outward.', at: [0, 14, 18, 22, 27, 33, 40], show: v => v ? m(v) + ' reach' : 'none', from: 2, caps: [0, 0, 2, 3, 5, 6], w: .8 },
  { id: 'bolt', name: 'Lightning', text: 'Tap anywhere to strike there.', at: [0, 1, 2, 3, 4, 5, 6], show: v => v ? v + (v > 1 ? ' strikes' : ' strike') : 'none', from: 3, caps: [0, 0, 0, 2, 4, 6], w: .85 },
  { id: 'hail', name: 'Hail', text: 'Weakens buildings around you.', at: [0, .06, .11, .17, .24], show: v => v ? Math.round(v * 100) + '% weaker' : 'none', from: 4, caps: [0, 0, 0, 0, 2, 4], w: 1 },
];
const round = v => { const p = 10 ** Math.floor(Math.log10(v) - 1); return Math.round(v / p) * p; };
export const price = (u, l) => { const k = u.caps.findIndex(c => c > l), base = k ? u.caps[k - 1] : 0; return round(PAY[k] * u.w * (1 + .45 * (l - base))); };
export const money = v => '$' + (v >= 1e7 ? (v / 1e6).toFixed(1) + 'M' : v >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : v >= 1e4 ? Math.floor(v / 1e3) + 'K' : v >= 1e3 ? (Math.floor(v / 100) / 10).toFixed(1) + 'K' : Math.floor(v));
export const fresh = () => ({ v: 1, cash: 0, earned: 0, sky: 0, goal: 0, lv: Object.fromEntries(UPGRADES.map(u => [u.id, 0])), storms: 0, time: 0, best: 0, won: false });
export function restore(raw) {                       // a save from an older version keeps what still makes sense
  const f = fresh(); try { const o = JSON.parse(raw); if (!o || o.v !== 1) return f; for (const k of ['cash', 'earned', 'sky', 'goal', 'storms', 'time', 'best']) if (Number.isFinite(o[k]) && o[k] >= 0) f[k] = o[k]; f.sky = Math.min(5, f.sky | 0); f.won = !!o.won; for (const u of UPGRADES) f.lv[u.id] = Math.max(0, Math.min(u.at.length - 1, o.lv?.[u.id] | 0)); } catch {} return f;
}
export const stats = save => Object.fromEntries(UPGRADES.map(u => [u.id, u.at[save.lv[u.id]]]));
export const offer = (save, u) => { const l = save.lv[u.id], cap = u.caps[save.sky], max = l >= u.at.length - 1; return { l, max, hidden: save.sky < u.from, capped: !max && l >= cap, price: max ? 0 : price(u, l), now: u.show(u.at[l]), next: max ? '' : u.show(u.at[l + 1]) }; };
export const rating = v => v < 38 ? 0 : v < 50 ? 1 : v < 61 ? 2 : v < 74 ? 3 : v < 90 ? 4 : 5;
const FRONTS = [0, 15 * K, 260 * K, 2 * M, 7 * M, 15 * M]; SKIES.forEach((q, k) => { q.price = FRONTS[k]; });   // what each sky costs
export const goalDone = save => save.goal >= SKIES[save.sky].goal.need;
