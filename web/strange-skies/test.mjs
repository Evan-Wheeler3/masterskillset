// Checks the world generator without a browser: node web/strange-skies/test.mjs
import assert from 'node:assert/strict';
import { makeSystem, buildTile, buildProps, toDir, toFace, GRID } from './planets.js';
import { entries } from './journal.js';
import { GOODS, deal, stock, buyPrice, sellPrice, held } from './trade.js';
import { registerHooks } from 'node:module';
registerHooks({ resolve: (s, c, next) => s === 'three' ? { url: new URL('./lib/three.module.min.js', import.meta.url).href, shortCircuit: true } : next(s, c) });
const { PARTS, SLOTS, STARTER, typeOf, tidyPlan, buildShip } = await import('./ship.js');
let slowest = 0, tiles = 0, spent = 0;
for (const seed of ['Copper lantern', ...Array.from({ length: 24 }, (_, i) => 'test ' + i)]) {
  const a = makeSystem(seed), b = makeSystem(seed); assert.deepEqual(a.worlds.map(w => [w.name, w.type, w.x, w.R]), b.worlds.map(w => [w.name, w.type, w.x, w.R]), 'same seed, same system');
  for (const p of a.worlds) for (const q of a.worlds) if (p.i < q.i) assert(Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) > p.R + q.R + 12000, `${seed}: ${p.name} and ${q.name} are too close`);
  assert(new Set(a.worlds.map(w => w.name)).size === a.worlds.length, seed + ': two worlds share a name');
  for (const w of a.worlds) { if (w.giant) continue; let lo = 1e9, hi = -1e9, land = 0, flat = 0; const n = 600;
    for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), t = i * 2.39996, d = [Math.cos(t) * r, y, Math.sin(t) * r], h = w.height(...d); assert(Number.isFinite(h)); assert.equal(h, b.worlds[w.i].height(...d)); lo = Math.min(lo, h); hi = Math.max(hi, h); if (!w.kind.sea || h > 2) { land++; if (w.normal(d).slope < .3) flat++; } }
    assert(land > n * .2, `${seed} ${w.type}: only ${land}/${n} land`); assert(flat > n * .08, `${seed} ${w.type}: only ${flat}/${n} fit to land on`); assert(hi < 1100 && lo > -500, `${w.type} ${lo} ${hi}`);
    if (seed === 'Copper lantern') console.log(w.name.padEnd(12), w.type.padEnd(7), `R ${w.R | 0} m, heights ${lo | 0} to ${hi | 0} m, land ${(land / n * 100) | 0}%, flat ${(flat / n * 100) | 0}%`);
  }
}
const w = makeSystem('Copper lantern').worlds[1], N = GRID + 1;
for (const d of [[.2, .5, .8], [-.9, .1, .3], [.1, -.9, .2]]) { const l = Math.hypot(...d), u = d.map(v => v / l), [f, a, b] = toFace(u), o = toDir(f, a, b, []); u.forEach((v, i) => assert(Math.abs(v - o[i]) < 1e-9)); }
// neighbors share an edge exactly, and a coarse tile's corners are the fine tile's even corners
{ const a = buildTile(w, 0, 5, 9, 9), b = buildTile(w, 0, 5, 10, 9), c = buildTile(w, 0, 4, 4, 4), at = (t, k) => [0, 1, 2].map(i => t.P[k * 3 + i] + t.C[i]), near = (p, q, m) => assert(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < .01, m); for (let q = 0; q < N; q++) near(at(a, q * N + GRID), at(b, q * N), 'edge'); for (let q = 0; q < N; q += 2) near(at(a, q * N), at(c, (16 + q / 2) * N + 16), 'parent'); }
for (const p of makeSystem('Copper lantern').worlds) if (!p.giant) for (let i = 0; i < 12; i++) { const t = performance.now(); buildTile(p, i % 6, p.levels, 40 + i, 50); const e = performance.now() - t; spent += e; tiles++; slowest = Math.max(slowest, e); const o = buildProps(p, i % 2 ? 'far' : 'near', i % 6, i % 2 ? p.far : p.near, 9 + i, 12); for (const a of Object.values(o.out)) assert(a.every(Number.isFinite)); }
// every world has a journal: plenty to find, no name twice, the same each time, and only things that can really turn up
for (const seed of ['Copper lantern', 'test 3', 'test 9']) { const again = makeSystem(seed).worlds; for (const p of makeSystem(seed).worlds) { const e = entries(p); assert.deepEqual(e, entries(again[p.i])); if (p.giant) { assert.equal(e.length, 0); continue; } assert(e.length >= 6, `${p.name}: only ${e.length} things to find`); assert.equal(new Set(e.map(q => q.name)).size, e.length, p.name + ': a name twice'); assert.equal(e.filter(q => q.group === 'Creature').length, p.air ? 3 : 0); } }
// trading posts stand clear of the ground and of plants, and are the same each time
for (const p of makeSystem('Copper lantern').worlds) if (!p.giant) { assert(p.sites.length >= 2, p.name + ': too few trading posts'); const twin = makeSystem('Copper lantern').worlds[p.i]; assert.deepEqual(p.sites, twin.sites); for (const s of p.sites) for (let i = 0; i < 60; i++) { const a = i * 2.4, r = 30 * Math.sqrt(i / 60) / p.R, d = s.d.map((v, j) => v + (s.X[j] * Math.cos(a) + s.Z[j] * Math.sin(a)) * r), l = Math.hypot(...d); assert(p.height(...d.map(v => v / l)) < s.level + .25, `${p.name}: ground through the deck of ${s.name}`); } }
// money: buying and selling back at once always loses, a full hold stops buying, and every good has somewhere that pays
{ const at = (type, n = 0) => ({ key: `t/${type}/${n}`, type, name: '' }), types = ['lush', 'desert', 'ice', 'ember', 'fungal', 'moon', 'station'], now = 1e9; for (const t of types) for (const id of stock(at(t))) { const s = { money: 1e5, cargo: {}, market: {} }, d = deal(s, at(t), id, 999, 20, now); assert.equal(d.done, 20); assert.equal(held(s.cargo), 20); assert.equal(deal(s, at(t), id, 1, 20, now).done, 0); deal(s, at(t), id, -999, 20, now); assert.deepEqual(s.cargo, {}); assert(s.money < 1e5, id + ': free money'); }
  for (const [id, g] of Object.entries(GOODS)) for (const to of g.to) assert(sellPrice({}, at(to), id, now) > buyPrice({}, at(g.from), id, now) * 1.2, `${id} from ${g.from} to ${to} does not pay`); const s = { money: 10, cargo: {}, market: {} }; deal(s, at('lush'), 'grain', 5, 20, now); assert(s.money >= 0); }
// ships: every part fits everywhere, broken saves are repaired, feet reach below everything, and any mix flies
{ let x = 7; const R = () => (x = x * 16807 % 2147483647) / 2147483647, look = p => { const b = buildShip(p), a = b.body.attributes.position.array; let low = 0; for (let i = 0; i < a.length; i++) { assert(Number.isFinite(a[i])); if (i % 3 === 1) low = Math.min(low, a[i]); } assert(b.nozzles.length && b.tris < 4000); assert(b.leg > Math.min(5.4, -low), 'something hangs below the feet'); for (const v of Object.values(b.stats)) assert(Number.isFinite(v)); assert(b.stats.speed >= 60 && b.stats.turn >= 55); return b; };
  assert.deepEqual(look({}).stats, { speed: 100, push: 100, turn: 100, pulse: 100, cargo: 12 }); for (const [slot] of SLOTS) for (const n in PARTS[typeOf(slot)]) look({ parts: { ...STARTER, [slot]: n } }); for (let i = 0; i < 60; i++) { const p = { parts: {}, tweak: { wing: { size: .6 + R() * .9, tilt: -20 + R() * 65, pos: R() }, engine: { size: .7 + R() * .7, pos: R() } } }; for (const [slot] of SLOTS) { const n = Object.keys(PARTS[typeOf(slot)]); p.parts[slot] = n[R() * n.length | 0]; } look(p); }
  for (const bad of [null, 5, { parts: { nose: 'constructor', s1: 'none', s2: 'none', s3: 'none' }, tweak: { wing: { size: 'x', tilt: 1e9 } }, paint: { hull: 'red' }, pattern: 'toString' }]) look(tidyPlan(bad)); }
console.log(`Everything passed. A tile takes ${(spent / tiles).toFixed(1)} ms on average, ${slowest.toFixed(1)} ms at worst.`);
