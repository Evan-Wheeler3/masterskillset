// node test.mjs [days] [first day]   Checks how the discs fly, then looks for a close throw with each day's disc and wind.
// Needs courses/, which course.py makes.
import { readFileSync } from 'fs';
import { DISCS, FT, play, release, step } from './flight.js';
import { rng } from './hole.js';
import { challenge, zone, ZONES } from './day.js';
import { place } from './real.js';
const calm = { wind: [0, 0], near: () => [], height: () => 0, wet: () => false, out: () => false, pin: { x: 999, y: 0, z: 999 } }, days = +process.argv[2] || 30, first = +process.argv[3] || 1, only = process.env.DISC;
if (first === 1) { console.log('disc            power height tilt   feet  peak  finish'); for (const [disc, d] of DISCS.entries()) for (const [power, loft, tilt] of [[.6, 4, 0], [1, 0, 0], [1, 4, 0], [1, 8, 0], [1, 12, 0], [1, 6, -20], [1, 6, 20]]) { const t = { disc, power, tilt, loft, aim: 0, hand: 1 }, s = release(t); let m = 0; while (step(s, t, calm)) m = Math.max(m, s.p[1]); console.log(d.name.padEnd(16), String(power).padStart(4), String(loft).padStart(6), String(tilt).padStart(4), (-s.p[2] * FT).toFixed(0).padStart(6), (m * FT).toFixed(0).padStart(5), (s.p[0] * FT).toFixed(0).padStart(7)); } }
function best(hole, disc, seed, tries = 700) {
  const r = rng(seed), keep = (x, a, b) => Math.max(a, Math.min(b, x)), rand = () => ({ disc, power: .5 + .5 * r(), aim: (r() - .5) * 40, tilt: (r() - .5) * 60, loft: r() * 12, hand: r() < .5 ? 1 : -1 }), score = t => { const o = play(t, hole); return o.ob ? 999 : o.ft; };
  const all = Array.from({ length: tries }, () => { const t = rand(); return { t, f: score(t) }; }).sort((a, b) => a.f - b.f).slice(0, 8);
  for (const c of all) for (let i = 0, w = 1; i < 60; i++, w *= .96) { const t = { ...c.t, power: keep(c.t.power + (r() - .5) * .15 * w, .1, 1), aim: c.t.aim + (r() - .5) * 6 * w, tilt: keep(c.t.tilt + (r() - .5) * 12 * w, -35, 35), loft: keep(c.t.loft + (r() - .5) * 4 * w, 0, 12) }, f = score(t); if (f < c.f) c.f = f, c.t = t; }
  // The same idea with a normal thumb's error in the pull. The line is set first, so only power slips
  const miss = c => Array.from({ length: 40 }, () => score({ ...c.t, power: Math.min(1, c.t.power + (r() - .5) * .06) })).sort((a, b) => a - b)[20]; for (const c of all) c.mid = miss(c); return { f: Math.min(...all.map(c => c.f)), mid: Math.min(...all.map(c => c.mid)), t: all.sort((a, b) => a.mid - b.mid)[0].t };
}
const land = {}; let bad = 0;
for (let n = first; n < first + days; n++) {
  const c = challenge(n), disc = only ? +only : c.disc, d = land[c.course.id] ||= JSON.parse(readFileSync(new URL(`./courses/${c.course.id}/hole.json`, import.meta.url))), h = place(d, c.seed), b = best(h, disc, n), fair = b.f <= 6 && b.mid <= 30; if (!fair) { bad++; for (let k = 1; k < 9; k++) { const e = best(place(d, challenge(n, k).seed), disc, n); if (e.f <= 6 && e.mid <= 30) { console.log(`REROLL ${n}: ${k},`); break; } } }
  const lazy = play({ disc, power: .9, aim: 0, tilt: 0, loft: 4, hand: 1 }, h); console.log(`day ${n}: ${DISCS[disc].name}, ${h.mph} mph toward ${(h.dir * 57.3).toFixed(0)}: best ${b.f.toFixed(1)} ft, with thumb error ${b.mid.toFixed(0)} ft. Untouched line at 90%: ${lazy.ft.toFixed(0)} ft, ${ZONES[zone({ ...lazy, x: lazy.s.p[0], z: lazy.s.p[2] }, h)][1]}${fair ? '' : '   UNFAIR'}`);
}
console.log(`${days - bad} of ${days} days are fair`); process.exitCode = bad ? 1 : 0;
