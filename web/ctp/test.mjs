// node test.mjs [days] [first day]   Checks how the discs fly, then looks for a close throw on every daily hole.
import { DISCS, FT, play, release, step } from './flight.js';
import { daily, REROLL, rng } from './hole.js';
const calm = { wind: [0, 0], near: () => [], height: () => 0, wet: () => false, pin: { x: 999, y: 0, z: 999 } };
console.log('disc      power  tilt   feet  right(max) finish  secs');
for (const [disc, d] of DISCS.entries()) for (const [power, tilt] of [[.3, 0], [.6, 0], [1, 0], [1, -20], [1, 20]]) {
  const t = { disc, power, tilt, aim: 0, hand: 1 }, s = release(t); let m = 0; while (step(s, t, calm)) m = Math.max(m, s.p[0]);
  console.log(d.name.padEnd(9), String(power).padStart(5), String(tilt).padStart(5), (-s.p[2] * FT).toFixed(0).padStart(6), (m * FT).toFixed(0).padStart(9), (s.p[0] * FT).toFixed(0).padStart(8), s.t.toFixed(1).padStart(6));
}
export function best(hole, seed, tries = 500) {
  const r = rng(seed), rand = () => ({ disc: Math.floor(r() * 4), power: .3 + .7 * r(), aim: (r() - .5) * 40, tilt: (r() - .5) * 70, hand: r() < .5 ? 1 : -1 });
  const score = t => { const o = play(t, hole); return o.ob ? 999 : o.ft; };
  let all = Array.from({ length: tries }, () => { const t = rand(); return { t, f: score(t) }; }).sort((a, b) => a.f - b.f).slice(0, 6);
  for (const c of all) for (let i = 0, w = 1; i < 60; i++, w *= .96) { const t = { ...c.t, power: Math.min(1, Math.max(.1, c.t.power + (r() - .5) * .15 * w)), aim: c.t.aim + (r() - .5) * 6 * w, tilt: Math.max(-35, Math.min(35, c.t.tilt + (r() - .5) * 12 * w)) }; const f = score(t); if (f < c.f) c.f = f, c.t = t; }
  const b = all.sort((a, b) => a.f - b.f)[0];
  // How the same idea lands with a normal thumb's error
  const miss = Array.from({ length: 60 }, () => score({ ...b.t, power: Math.min(1, b.t.power + (r() - .5) * .06), aim: b.t.aim + (r() - .5) * 2.4 })).sort((a, b) => a - b);
  return { ...b, mid: miss[30] };
}
if (process.argv[2] === 'course') {   // node test.mjs course crockett-1
  const { place } = await import('./real.js'), d = JSON.parse((await import('fs')).readFileSync(new URL(`./courses/${process.argv[3]}/hole.json`, import.meta.url))); let ok = true;
  for (let s = 1; s <= 8; s++) { const h = place(d, s), b = best(h, s, 2000), sum = b.f <= 8 && b.mid <= 45; ok &&= sum; console.log(`${h.feet} ft, wind ${h.mph} mph blowing toward ${(h.dir * 57.3).toFixed(0)}: best ${b.f.toFixed(1)} ft with ${DISCS[b.t.disc].name}, with thumb error ${b.mid.toFixed(0)} ft`, JSON.stringify(b.t)); }
  process.exit(ok ? 0 : 1);
}
const days = +process.argv[2] || 60, first = +process.argv[3] || 1, by = {}; let bad = 0;
for (let n = first; n < first + days; n++) { const h = daily(n), b = best(h, n); (by[h.kind] ||= []).push([b.f, b.mid]); if (b.f > 8 || b.mid > 45) { bad++; console.log(`day ${n} kind ${h.kind} ${h.feet} ft: best ${b.f.toFixed(1)}, typical ${b.mid.toFixed(0)}`); } }
for (const k in by) { const m = i => by[k].map(x => x[i]).sort((a, b) => a - b)[by[k].length >> 1]; console.log(`kind ${k}: median best ${m(0).toFixed(1)} ft, with thumb error ${m(1).toFixed(0)} ft`); }
console.log(`${days - bad} of ${days} days are fair`); process.exitCode = bad ? 1 : 0;
