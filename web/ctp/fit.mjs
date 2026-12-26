// node fit.mjs <course id> ...   Which discs are fair on a hole: those that can finish close in the harshest winds the server deals, with a normal thumb's error. Adds "discs", and "not" (those unfair in snow or rain), to the hole's meta.json. WEATHER=1 only checks the discs it has, and drops any no longer fair
import { existsSync, readFileSync, writeFileSync } from 'fs';
import { DISCS, play } from './flight.js';
import { ALL } from './day.js';
import { rng } from './hole.js';
import { lane } from './lane.js';
import { place } from './real.js';
import { fair } from './site/winds.js';
function best(hole, disc, seed, tries, top) {
  const r = rng(seed), keep = (x, a, b) => Math.max(a, Math.min(b, x)), score = t => { const o = play(t, hole); return o.ob ? 999 : o.ft; };
  const all = Array.from({ length: tries }, () => { const t = { disc, power: .5 + .5 * r(), aim: (r() - .5) * 40, tilt: (r() - .5) * 60, loft: r() * 12, hand: r() < .5 ? 1 : -1 }; return { t, f: score(t) }; }).sort((a, b) => a.f - b.f).slice(0, top);
  if (all[0].f > 90) return { f: all[0].f, mid: 999 };
  for (const c of all) for (let i = 0, w = 1; i < 60; i++, w *= .96) { const t = { ...c.t, power: keep(c.t.power + (r() - .5) * .15 * w, .1, 1), aim: keep(c.t.aim + (r() - .5) * 6 * w, -30, 30), tilt: keep(c.t.tilt + (r() - .5) * 12 * w, -35, 35), loft: keep(c.t.loft + (r() - .5) * 4 * w, 0, 12) }, f = score(t); if (f < c.f) c.f = f, c.t = t; }
  for (const c of all) c.mid = Array.from({ length: 40 }, () => score({ ...c.t, power: Math.min(1, c.t.power + (r() - .5) * .06) })).sort((a, b) => a - b)[20];
  return { f: Math.min(...all.map(c => c.f)), mid: Math.min(...all.map(c => c.mid)) };
}
const WINDS = [180, 130, 230, 60, 300, 0];
for (const id of process.argv.slice(2)) {
  const at = f => new URL(`./courses/${id}/${f}`, import.meta.url), d = JSON.parse(readFileSync(at('hole.json'))), own = existsSync(at('meta.json')), meta = own ? JSON.parse(readFileSync(at('meta.json'))) : { bad: [], feet: Math.round(d.L * 3.28084) }, discs = [], not = { snow: [], rain: [] }, HAVE = process.env.WEATHER && (own ? meta.discs : ALL.find(c => c.id === id).discs), t0 = Date.now(); let k = 7; if (meta.bad.length) { console.log(id, 'left:', meta.bad.join(', ')); continue; }
  if (lane(d)) writeFileSync(at('hole.json'), JSON.stringify(d));   // a way through, if trees wall the basket off
  for (let disc = 4; disc < DISCS.length; disc++) {
    const good = sky => { for (const deg of WINDS) { if (!fair(disc, { deg })) continue; const h = place(d, { mph: 10, deg }, 0, sky), q = best(h, disc, k++, 220, 2), b = q.f <= 5 && q.mid <= 10 ? q : best(h, disc, k++, 600, 6); if (b.f > 6 || b.mid > 13) return false; } return true; };
    if (HAVE && !HAVE.includes(disc) || !good()) continue; discs.push(disc); for (const sky of ['snow', 'rain']) if (!good(sky)) not[sky].push(disc);
  }
  const calm = [4, 9, 13].map(disc => { const o = play({ disc, power: .9, aim: 0, tilt: 0, loft: 5, hand: 1 }, place(d, { mph: 0, deg: 0 })); return Math.round(o.ft); });
  Object.assign(meta, { discs, not, straight: calm }); if (own) writeFileSync(at('meta.json'), JSON.stringify(meta));   // Crockett's discs are listed by hand in day.js
  console.log(id, `${meta.feet} ft`, 'discs', discs.join(',') || 'NONE', 'not', JSON.stringify(not), `${Math.round((Date.now() - t0) / 1000)} s`);
}
