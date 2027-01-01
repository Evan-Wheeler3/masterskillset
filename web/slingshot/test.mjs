import assert from 'node:assert/strict'; import { Game, RULES, robot } from './rules.js';
const rng = s => () => (s = s * 16807 % 2147483647) / 2147483647, play = (seed, skill, most = 400) => { const g = new Game(seed), r = robot(skill, rng(seed + 11)); let n = 0; while (!g.over && g.time < most) { g.step(1 / 60, r(g, 1 / 60)); assert.ok(Number.isFinite(g.me.x + g.me.y + g.speed), 'numbers stay sane'); n++; } return g; };
const many = (skill, n) => Array.from({ length: n }, (_, i) => play(i + 1, skill)), mid = (l, f = .5) => l.map(g => g.km).sort((a, b) => a - b)[Math.floor(l.length * f)];
const good = many(1, 200), fair = many(.9, 200), wild = many(0, 200), say = l => `${mid(l, .1)} / ${mid(l)} / ${mid(l, .9)} km, ${l.map(g => g.time).sort((a, b) => a - b)[l.length / 2].toFixed(0)} s, by ${Object.entries(l.reduce((o, g) => (o[g.over || 'time'] = (o[g.over || 'time'] || 0) + 1, o), {})).join(' ')}`;
console.log('good  ', say(good)); console.log('fair  ', say(fair)); console.log('random', say(wild));
{ const g = new Game(1); for (let i = 0; i < 600; i++) g.step(1 / 60, false); assert.ok(!g.over && !g.launched, 'nothing happens before the first press'); }
{ const g = new Game(3); for (let i = 0; i < 3000 && !g.over; i++) g.step(1 / 60, true); assert.equal(g.over, 'crash', 'holding for ever ends in the planet'); }
assert.equal(play(7, 1).km, play(7, 1).km, 'the same seed plays the same');
assert.ok(mid(good) > 4 * mid(wild), 'skill pays'); assert.ok(mid(good, .1) > 300, 'no run is unfair from the start'); assert.ok(good.every(g => g.over), 'every run ends');
// From every planet there is a moment when letting go leads to a higher one
for (let s = 1; s <= 60; s++) { const g = new Game(s); g.me.y = 300; g.grow(); g.me.y = 0; g.planets.forEach((p, i) => { if (!g.planets[i + 1]) return; let ok = false; for (let a = 0; a < 6.28 && !ok; a += .05) for (const turn of [1, -1]) { const R = p.r + 1.1; g.orbit = { p }; g.me = { x: p.x + Math.cos(a) * R, y: p.y + Math.sin(a) * R, vx: -Math.sin(a) * turn, vy: Math.cos(a) * turn }; const h = g.ahead(13); if (h && !h.hit && h.p.y > p.y) ok = true; } assert.ok(ok, `seed ${s}: no way on from planet ${i}`); }); }
console.log('All good.');
