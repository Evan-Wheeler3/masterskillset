// Plays the whole game with robots, without a picture.
import assert from 'node:assert/strict'; import { CENTRE, FINDS, Game, HELPERS, LAYERS, MARKS, PIT, TOOLS, UPGRADES, short, deep } from './rules.js';
const say = process.argv.includes('-v');
// skill: how often it aims at a crack. thrift: how large a part of its money an upgrade may cost
function play(seed, { skill = .7, buys = true, digs = true, limit = 3 * 3600, state } = {}) {
  const g = new Game(state, seed), log = []; let at = { x: 0, z: 0 }, react = 0;
  for (let i = 0; i < limit * 20 && !g.over; i++) {
    if (react <= 0) { react = .35; if (g.rnd() < skill) at = (g.crack && g.rnd() < .7 && g.crack) || g.find || g.ores.reduce((a, b) => a && a.worth >= b.worth ? a : b, null) || at; } react -= .05; g.step(.05, digs ? at : null);
    if (buys && i % 10 === 0) { const next = g.cost('tool'); if (g.buy('tool')) log.push([g.tool.name, g.s.time, g.s.depth]); UPGRADES.forEach((u, k) => { if (g.cost('up', k) < Math.min(g.s.cash, next * .22)) g.buy('up', k); }); HELPERS.forEach((h, k) => { if (g.cost('help', k) < Math.min(g.s.cash, next * .22)) g.buy('help', k); }); if (next === Infinity) { UPGRADES.forEach((u, k) => g.buy('up', k)); HELPERS.forEach((h, k) => g.buy('help', k)); } }
  } return { g, log, min: (g.s.time - (state?.time || 0)) / 60 };
}

const good = [1, 2, 3, 4, 5].map(s => play(s)), lazy = play(1, { skill: 0 }), none = play(1, { buys: false, limit: 3600 });
if (say) { let was = 0; for (const [n, t, d] of good[0].log) { console.log(`${(t / 60).toFixed(1).padStart(6)} min  +${(t - was).toFixed(0).padStart(4)} s  ${deep(d).padStart(10)}  ${n}`); was = t; } console.log(good[0].g.s, 'lazy', lazy.min); }
for (const { g, min, log } of good) {
  assert.ok(g.over && g.s.depth === CENTRE, 'a good player reaches the centre'); assert.ok(min > 18 && min < 50, `in a sensible time: ${min.toFixed(1)} min`); assert.equal(g.s.mark, MARKS.length, 'every landmark was passed'); assert.equal(g.s.tool, TOOLS.length - 1, 'every tool was used');
  log.forEach(([n, t], i) => { const gap = t - (i ? log[i - 1][1] : 0); assert.ok(gap < 300, `${n} took ${gap.toFixed(0)} s`); }); assert.ok(log[0][1] < 30, 'the first new tool comes quickly'); assert.ok(g.s.found.length >= 14, `finds: ${g.s.found.length}`);
}
assert.ok(!lazy.g.over || lazy.min > good[0].min * 1.15, 'aiming pays'); assert.ok(lazy.g.s.cash + lazy.g.s.tool > 0, 'digging in one place still finds some ore'); assert.ok(!none.g.over, 'nobody gets there with bare hands'); assert.equal(play(1, { digs: false, limit: 60 }).g.s.depth, 0, 'doing nothing digs nothing');
const again = play(3, { state: good[0].g.again().s }); assert.ok(again.g.over && again.min < good[0].min * .8 && again.min > 4, `the second trip is faster: ${again.min.toFixed(1)} min`);
// Dirt pays a little, ore pays a lot, landmarks pay nothing, and any tool can be bought by saving up
{ const g = new Game({}, 2); g.oreIn = g.findIn = g.crackIn = 1e9; let paid = 0, digs = 0; for (let i = 0; i < 400; i++) for (const e of g.step(.05, { x: 0, z: 0 })) if (e.is === 'dig') { paid += e.cash; digs++; } const dirt = paid / digs; assert.ok(g.s.mark > 0 && dirt > 0); assert.ok(Math.abs(g.s.cash - paid) < 1e-6, 'landmarks pay nothing');
  g.ores = [{ x: 0, z: 0, worth: 1, left: 3, life: 99 }]; g.wait = 0; const hit = g.step(.05, { x: 0, z: 0 }).find(e => e.is === 'dig').cash; assert.ok(hit > dirt * 10, `ore ${hit} against dirt ${dirt}`);
  g.s.cash = TOOLS[6].cost; assert.ok(!g.buy('tool', 7)); assert.ok(g.buy('tool', 6)); assert.equal(g.tool.id, 'pickaxe', 'tools can be skipped'); assert.ok(!g.buy('tool', 3)); }
for (let i = 1; i < TOOLS.length; i++) assert.ok(TOOLS[i].cost > TOOLS[i - 1].cost && TOOLS[i].power > TOOLS[i - 1].power); for (let i = 0; i < LAYERS.length; i++) assert.ok(FINDS.some(f => i >= f.from && i <= f.to), `layer ${i} has finds`);
for (let i = 0; i < 500; i++) { const p = good[0].g.spot(); assert.ok(Math.hypot(p.x, p.z) < PIT); } assert.equal(short(1234), '1.23K'); assert.equal(deep(12262), '12.26 km');
console.log(`All good. Centre reached in ${good.map(p => p.min.toFixed(0)).join(', ')} min; without aiming ${lazy.min.toFixed(0)}; second trip ${again.min.toFixed(0)}`);
