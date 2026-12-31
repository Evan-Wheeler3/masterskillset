// What the rider has earned: stars, cash, parts, records and settings, kept in this browser.
import { LEVELS, SETTINGS, goalMet } from './levels.js';
import { PARTS, LOOKS, START, item } from './gear.js';
const KEY = 'coastroad.save', VER = 1;
const raw = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const fresh = () => ({ v: VER, cash: 0, stars: {}, best: {}, endless: {}, own: {}, gear: { ...START }, feats: {}, taught: false, at: 0, total: { rides: 0, metres: 0, passes: 0, tight: 0, crashes: 0, slide: 0, top: 0, earned: 0 }, set: { music: true, sound: true, goofy: false, units: 'mph', sens: 1, tilt: false, buzz: true, picture: 'auto', calm: false } });
export const save = fresh();
const merge = (a, b) => { for (const k in a) if (b && b[k] !== undefined && b[k] !== null) { if (a[k] && typeof a[k] === 'object' && !Array.isArray(a[k])) { if (typeof b[k] === 'object') Object.keys(a[k]).length ? (merge(a[k], b[k])) : Object.assign(a[k], b[k]); } else if (typeof b[k] === typeof a[k]) a[k] = b[k]; } return a; };
export function loadSave() {
  const s = raw(KEY); if (s) merge(save, s); else { const b = raw('coastroad.best'); if (b > 0) { save.best.c1 = b; save.taught = true; } save.set.music = raw('coastroad.music') !== false; save.set.sound = !raw('coastroad.mute'); save.set.goofy = raw('coastroad.goofy') === true; }
  if (!(save.cash >= 0)) save.cash = 0; for (const k in START) if (!owns(k, save.gear[k])) save.gear[k] = START[k]; return save;
}
// In the phone app the save is also written to the phone's own settings store, which the system never clears to make room.
const phone = () => globalThis.Capacitor?.Plugins?.Preferences;
export const store = () => { save.at = Date.now(); const s = JSON.stringify(save); try { localStorage.setItem(KEY, s); } catch { } try { phone()?.set({ key: KEY, value: s }).catch(() => { }); } catch { } };
export async function restore() { try { const v = (await phone()?.get({ key: KEY }))?.value; if (v && ((JSON.parse(v).at || 0) > (raw(KEY)?.at || 0))) localStorage.setItem(KEY, v); } catch { } }
export function wipe() { const keep = save.set; Object.assign(save, fresh(), { set: keep }); store(); }
export const starsOf = id => (save.stars[id] || []).filter(Boolean).length;
export const starCount = () => LEVELS.reduce((n, l) => n + starsOf(l.id), 0);
export const finished = id => !!save.stars[id]?.[0];
export const settingOpen = id => starCount() >= SETTINGS.find(s => s.id === id).stars;
export const levelOpen = l => { const a = LEVELS.filter(q => q.set === l.set), i = a.indexOf(l); return settingOpen(l.set) && (i === 0 || finished(a[i - 1].id)); };
// the road to offer next: the first open one not yet finished, or else the first one missing a star
export const nextLevel = () => LEVELS.find(l => levelOpen(l) && !finished(l.id)) || LEVELS.find(l => levelOpen(l) && starsOf(l.id) < 3) || LEVELS[0];
export const owns = (k, id) => { const i = item(k, id); return i.id === id && (LOOKS[k]?.free || (i.price === 0 && starCount() >= (i.stars || 0)) || !!save.own[k]?.includes(id)); };
export function buy(k, id) { const i = item(k, id); if (owns(k, id) || save.cash < i.price || starCount() < (i.stars || 0)) return false; save.cash -= i.price; (save.own[k] ||= []).push(id); save.gear[k] = id; store(); return true; }
export const wear = (k, id) => { if (owns(k, id)) { save.gear[k] = id; store(); } };

export const FEATS = [
  ['first', 'First descent', 'Reach the bottom of any road', 100, () => LEVELS.some(l => finished(l.id))],
  ['inch', 'Paint swapper', 'Pass 25 cars within inches', 300, s => s.total.tight >= 25],
  ['hundred', 'Rush hour regular', 'Make 100 close passes', 300, s => s.total.passes >= 100],
  ['long', 'Smoke show', 'Hold one slide for 4 seconds', 350, s => s.total.slide >= 4],
  ['fast', 'Sixty club', 'Hit 60 mph', 400, s => s.total.top >= 60 / 2.23694],
  ['ten', 'Six miles down', 'Ride 10 km in all', 250, s => s.total.metres >= 1e4],
  ['hundredk', 'Long hauler', 'Ride 100 km in all', 1200, s => s.total.metres >= 1e5],
  ['endless', 'No bottom', 'Go 5 km in one endless ride', 700, s => Object.values(s.endless).some(e => e.dist >= 5000)],
  ['bare', 'Grippy toes', 'Finish a road barefoot', 500, (s, r, l) => r && r.state === 'done' && r.setup.bare > 0],
  ['bunny', 'Hop to it', 'Finish a road in bunny slippers', 500, (s, r) => r && r.state === 'done' && s.gear.shoes === 'bunny'],
  ['fall', 'Road rash', 'Fall off 50 times', 200, s => s.total.crashes >= 50],
  ['coast', 'Coast to coast', 'Earn every star on The Coast', 600, () => LEVELS.filter(l => l.set === 'coast').every(l => starsOf(l.id) === 3)],
  ['half', 'Halfway down', 'Earn 30 stars', 1000, () => starCount() >= 30],
  ['city', 'Last one standing', 'Finish Last Call', 1500, () => finished('n4')],
  ['all', 'Every star', 'Earn all 60 stars', 5000, () => starCount() >= 60]
];
// settle up at the end of a ride. paid is what this same run has already earned before a retry
export function settle(level, ride, endless, paid = 0) {
  const sc = Math.round(ride.score), done = ride.state === 'done', out = { score: sc, done, lines: [], fresh: [], feats: [], record: false, opened: [] }, t = save.total, before = LEVELS.filter(levelOpen).length, sets = SETTINGS.filter(s => settingOpen(s.id)).length, gearBefore = locks();
  const add = (label, n) => { if (n > 0) { out.lines.push([label, n]); save.cash += n; t.earned += n; } };
  t.rides++; t.metres += Math.max(0, ride.s - (ride.from || 0)); t.passes += ride.passes - (ride.had?.passes || 0); t.tight += ride.tight - (ride.had?.tight || 0); if (!done) t.crashes++; t.slide = Math.max(t.slide, ride.slideBest); t.top = Math.max(t.top, ride.top);
  const cash = Math.max(0, Math.round(sc / (endless ? 100 : 50) * (done || endless ? 1 : .75)) - paid); out.paid = paid + cash; add('Points', cash);
  if (endless) { const e = save.endless[level.id] ||= { score: 0, dist: 0 }; out.record = sc > e.score && e.score > 0; out.far = ride.s > e.dist; e.score = Math.max(e.score, sc); e.dist = Math.max(e.dist, Math.round(ride.s)); }
  else {
    out.record = done && sc > (save.best[level.id] || 0) && !!save.best[level.id]; if (done) save.best[level.id] = Math.max(save.best[level.id] || 0, sc); const had = save.stars[level.id] || [0, 0, 0]; out.met = level.goals.map(g => goalMet(g, ride));
    if (done) { const now = had.map((h, i) => h || out.met[i] ? 1 : 0); out.fresh = now.map((n, i) => n && !had[i]); save.stars[level.id] = now; if (out.fresh[0]) add('First time down', level.pay); else add('Reached the bottom', Math.round(level.pay * .35)); const extra = out.fresh.slice(1).filter(Boolean).length; add(extra > 1 ? 'Two new stars' : 'New star', extra * Math.round(level.pay * .5)); }
  }
  for (const [id, name, , n, ok] of FEATS) if (!save.feats[id] && ok(save, ride, level)) { save.feats[id] = 1; out.feats.push(name); add('Feat: ' + name, n); }
  if (SETTINGS.filter(s => settingOpen(s.id)).length > sets) out.opened.push(SETTINGS.filter(s => settingOpen(s.id)).pop().name + ' is open'); else if (LEVELS.filter(levelOpen).length > before) out.opened.push('New road open');
  const g = locks(); if (g < gearBefore) out.opened.push(gearBefore - g === 1 ? 'New part in the garage' : gearBefore - g + ' new parts in the garage'); store(); return out;
}
const locks = () => { const n = starCount(); return Object.values(PARTS).flat().filter(p => p.stars > n).length; };
