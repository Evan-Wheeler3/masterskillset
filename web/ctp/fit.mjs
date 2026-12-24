// node fit.mjs <course id> ...   Which discs are fair on a hole: those that can finish close in the harshest winds the server deals, with a normal thumb's error. Adds "discs" to the hole's meta.json
import { readFileSync, writeFileSync } from 'fs';
import { DISCS, play } from './flight.js';
import { rng } from './hole.js';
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
// In thick woods no side of the pin may be clear enough for the home screen's camera (side() in game.js). Then the few trees in the way of the clearest side step back, so the basket can be seen
function open(d) {
  const px = 0, pz = -d.L, wide = t => (t.low > 4 ? .75 : .85) * Math.max(t.R, .3 * t.h), spots = a => [-.25, 0, .25].flatMap(o => [2, 4, 6.3].map(q => [px + Math.sin(a + o) * q + Math.cos(a) * q * .2, pz + Math.cos(a + o) * q - Math.sin(a) * q * .2])); let best = -1e9, at = .5, moved = 0;
  for (let i = 0; i < 24; i++) { const a = .5 + Math.ceil(i / 2) * (i % 2 ? 1 : -1) * .26; let room = 1.5; for (const [x, z] of spots(a)) for (const t of d.trees) room = Math.min(room, Math.hypot(x - t.x, z - t.z) - wide(t)); room -= Math.abs(a - .5) * .15; if (room > best + .01) { best = room; at = a; } }
  const more = +process.env.MORE || 0; if (best > .8 && !more) return 0;   // MORE=1: clear more room, for a hole whose picture still shows leaves in the way
  for (let k = 0; k < 4; k++) for (const [x, z] of spots(at)) for (const t of d.trees) { const dx = t.x - x, dz = t.z - z, r = Math.hypot(dx, dz) || .01, need = wide(t) + 1.3 + more; if (r < need) { t.x = +(t.x + dx / r * (need - r)).toFixed(1); t.z = +(t.z + dz / r * (need - r)).toFixed(1); moved++; } }
  for (const t of d.trees) { const zz = Math.max(-12, Math.min(3, t.z)), dx = t.x, dz = t.z - zz, r = Math.hypot(dx, dz) || .01, need = 1.05 * Math.max(t.R, .3 * t.h) + 1.2 + more; if (r < need) { t.x = +(t.x + dx / r * (need - r)).toFixed(1); t.z = +(t.z + dz / r * (need - r)).toFixed(1); } }   // but never onto the tee
  return moved;
}
const WINDS = [180, 130, 230, 60, 300, 0];
for (const id of process.argv.slice(2)) {
  const at = f => new URL(`./courses/${id}/${f}`, import.meta.url), d = JSON.parse(readFileSync(at('hole.json'))), meta = JSON.parse(readFileSync(at('meta.json'))), discs = [], t0 = Date.now(); let k = 7; if (meta.bad.length) { console.log(id, 'left:', meta.bad.join(', ')); continue; }
  if (open(d)) writeFileSync(at('hole.json'), JSON.stringify(d));
  for (let disc = 4; disc < DISCS.length; disc++) {
    let ok = true; for (const deg of WINDS) { if (!fair(disc, { deg })) continue; const h = place(d, { mph: 10, deg }), q = best(h, disc, k++, 220, 2), b = q.f <= 5 && q.mid <= 10 ? q : best(h, disc, k++, 600, 6); if (b.f > 6 || b.mid > 13) { ok = false; break; } }
    if (ok) discs.push(disc);
  }
  const calm = [4, 9, 13].map(disc => { const o = play({ disc, power: .9, aim: 0, tilt: 0, loft: 5, hand: 1 }, place(d, { mph: 0, deg: 0 })); return Math.round(o.ft); });
  Object.assign(meta, { discs, straight: calm }); writeFileSync(at('meta.json'), JSON.stringify(meta)); console.log(id, `${meta.feet} ft`, 'discs', discs.join(',') || 'NONE', `${Math.round((Date.now() - t0) / 1000)} s`);
}
