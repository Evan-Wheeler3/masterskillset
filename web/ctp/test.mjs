// node test.mjs                      Prints how the discs fly, then looks for a close throw in 15 winds the server could give.
// node test.mjs survey <part> <of>   The same for every disc and every wind it can get. Run the parts side by side after changing a hole or how discs fly.
// HOLE=7 before either picks another hole. Needs courses/, which course.py makes.
import { readFileSync } from 'fs';
import { DISCS, FT, play, release, step } from './flight.js';
import { rng } from './hole.js';
import { COURSES } from './day.js';
import { place } from './real.js';
import { trunk } from './stand.js';
import { DRIFT, GUST, change, fair, windFor } from './site/winds.js';
const calm = { wind: [0, 0], near: () => [], height: () => 0, wet: () => false, out: () => false, pin: { x: 999, y: 0, z: 999 } };
if (!process.argv[2]) { console.log('disc            power height tilt   feet  peak  finish'); for (const [disc, d] of DISCS.entries()) for (const [power, loft, tilt] of [[.6, 4, 0], [1, 0, 0], [1, 4, 0], [1, 8, 0], [1, 12, 0], [1, 6, -20], [1, 6, 20]]) { const t = { disc, power, tilt, loft, aim: 0, hand: 1 }, s = release(t); let m = 0; while (step(s, t, calm)) m = Math.max(m, s.p[1]); console.log(d.name.padEnd(16), String(power).padStart(4), String(loft).padStart(6), String(tilt).padStart(4), (-s.p[2] * FT).toFixed(0).padStart(6), (m * FT).toFixed(0).padStart(5), (s.p[0] * FT).toFixed(0).padStart(7)); } }
function best(hole, disc, seed, tries = 700, top = 8) {
  const r = rng(seed), keep = (x, a, b) => Math.max(a, Math.min(b, x)), rand = () => ({ disc, power: .5 + .5 * r(), aim: (r() - .5) * 40, tilt: (r() - .5) * 60, loft: r() * 12, hand: r() < .5 ? 1 : -1 }), score = t => { const o = play(t, hole); return o.ob ? 999 : o.ft; };
  const all = Array.from({ length: tries }, () => { const t = rand(); return { t, f: score(t) }; }).sort((a, b) => a.f - b.f).slice(0, top);
  for (const c of all) for (let i = 0, w = 1; i < 60; i++, w *= .96) { const t = { ...c.t, power: keep(c.t.power + (r() - .5) * .15 * w, .1, 1), aim: c.t.aim + (r() - .5) * 6 * w, tilt: keep(c.t.tilt + (r() - .5) * 12 * w, -35, 35), loft: keep(c.t.loft + (r() - .5) * 4 * w, 0, 12) }, f = score(t); if (f < c.f) c.f = f, c.t = t; }
  // The same idea with a normal thumb's error in the pull. The line is set first, so only power slips
  const miss = c => Array.from({ length: 40 }, () => score({ ...c.t, power: Math.min(1, c.t.power + (r() - .5) * .06) })).sort((a, b) => a - b)[20]; for (const c of all) c.mid = miss(c); return { f: Math.min(...all.map(c => c.f)), mid: Math.min(...all.map(c => c.mid)), t: all.sort((a, b) => a.mid - b.mid)[0].t };
}
// Throws and slides discs at the basket from every side. The middle of a disc may never enter the pole, or cross the cage wall, the tray floor or the band
function solid(n = 6000) {
  const r = rng(9), pin = { x: 0, y: 0, z: 0 }, flat = { wind: [0, 0], near: () => [], height: () => 0, wet: () => false, out: () => false, pin }; let through = 0, hits = 0, aces = 0, long = 0; const t = { disc: 1, hand: 1, power: .8, aim: 0, tilt: 0, loft: 0 }, where = {};
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283, off = (r() - .5) * .9, v = i % 3 ? 4 + r() * 24 : 2 + r() * 8, slide = i % 3 === 0, c = Math.cos(a), k = Math.sin(a), y = slide ? .02 : .1 + r() * 1.7, lean = slide ? 0 : (r() - .5) * 1.6, s = { p: [c * 1.5 - k * off, y, k * 1.5 + c * off], v: [-c * v, slide ? 0 : (r() - .5) * 4, -k * v], n: [-k * Math.sin(lean), Math.cos(lean), c * Math.sin(lean)], t: 0, air: !slide }; let hit = false, go = true;
    while (go) {
      const h0 = s.p[1], q0 = Math.hypot(s.p[0], s.p[2]); go = step(s, t, flat, w => { if (w === 'metal' || w === 'chains') hit = true; }); const h = s.p[1], q = Math.hypot(s.p[0], s.p[2]), side = R => (q0 - R) * (q - R) < 0;
      const bad = q < .024 && h < 1.4 ? 'pole' : side(.335) && h > .66 && h < .8 ? 'cage' : (h0 - .642) * (h - .642) < 0 && q < .3 ? 'floor' : side(.275) && h > 1.4 && h < 1.45 ? 'band' : 0; if (bad) { through++; where[bad] = (where[bad] || 0) + 1; break; }
    } hits += hit; aces += !!s.ace; long = Math.max(long, s.t);
  } return { through, where, hits, aces, n, long };
}
// Throws discs straight at trunks and through crowns. None may pass a trunk
function woods(d, n = 1500) {
  const h = place(d, { mph: 0, deg: 0 }), all = h.wood.trees.filter(t => !t.bush), r = rng(4), t = { disc: 9, hand: 1, power: .8, aim: 0, tilt: 0, loft: 0 }; let through = 0, hit = 0, brushed = 0;
  for (let i = 0; i < n; i++) {
    const w = all[Math.floor(r() * all.length)], y = w.y + Math.min(1.5, w.clear * .6 || 1.5), b = trunk(w, y), a = r() * 6.283, off = i % 2 ? 0 : (r() - .5) * 8, c = Math.cos(a), k = Math.sin(a), v = 12 + r() * 20, s = { p: [b[0] + c * 2.2 - k * off, y, b[1] + k * 2.2 + c * off], v: [-c * v, 0, -k * v], n: [0, 1, 0], t: 0, air: true }; if (h.ground(s.p[0], s.p[2]) > y - .4 || h.ground(b[0], b[1]) > y - .4 || all.some(q => q !== w && Math.hypot(q.x - w.x, q.z - w.z) < 5)) continue; let tree = false, leaves = false;
    for (let j = 0; j < 40 && Math.hypot(s.p[0] - b[0], s.p[2] - b[1]) < 5; j++) { step(s, t, h, q => { tree ||= q === 'tree'; leaves ||= q === 'leaves'; }); const g = trunk(w, s.p[1]); if (g && Math.hypot(s.p[0] - g[0], s.p[2] - g[1]) < g[2] + .05) { through++; break; } }
    if (!off && !tree && !leaves) through++; hit += tree; brushed += leaves;
  } return { through, hit, brushed };
}
const c = COURSES.find(c => c.hole === +(process.env.HOLE || 1)), set = c.discs, d = JSON.parse(readFileSync(new URL(`./courses/${c.id}/hole.json`, import.meta.url)));
if (process.argv[2] === 'survey') {   // a short search proves most winds fair, and a full one looks again when it does not. One line per wind: disc, mph, deg, closest, with thumb error, untouched line
  const [part, parts] = process.argv.slice(3).map(Number); let i = 0;
  for (const disc of set) for (let mph = 2; mph <= 10; mph++) for (let deg = 0; deg < 360; deg += 10) if (fair(disc, { deg }) && i++ % parts === part) { const h = place(d, { mph, deg }), quick = best(h, disc, i, 200, 2), b = quick.f <= 4 && quick.mid <= 9 ? quick : best(h, disc, i), lazy = play({ disc, power: .9, aim: 0, tilt: 0, loft: 4, hand: 1 }, h); console.log(disc, mph, deg, b.f.toFixed(1), b.mid.toFixed(1), lazy.ft.toFixed(0), JSON.stringify(b.t)); }
} else {
  const r = rng(Date.now()), b0 = solid(); const b1 = woods(d); let bad = b0.through || b1.through ? 1 : 0; console.log(`trees: ${b1.hit} discs hit wood, ${b1.brushed} brushed leaves, ${b1.through} went through a trunk`); console.log(`basket: ${b0.n} discs, ${b0.hits} hit it, ${b0.aces} caught, ${b0.through} went through something solid ${JSON.stringify(b0.where)}, longest ${b0.long.toFixed(1)} s`); for (let i = 0; i < 15; i++) { const disc = set[i % set.length], w = windFor(disc), b = best(place(d, w), disc, i), ok = b.f <= 6 && b.mid <= 12; if (!ok) bad++; console.log(`${DISCS[disc].name}, ${w.mph} mph toward ${w.deg}: best ${b.f.toFixed(1)} ft, with thumb error ${b.mid.toFixed(0)} ft${ok ? '' : '   UNFAIR'}`); }
  const n = 20000, some = Array.from({ length: n }, () => change({ mph: 5, deg: 0 }, r)).filter(Boolean).length / n; if (Math.abs(some - DRIFT - GUST) > .02) bad++; console.log(`the wind changes in ${(some * 100).toFixed(0)}% of throws`); console.log(bad ? `${bad} bad` : 'all fair'); process.exitCode = bad ? 1 : 0;
}
