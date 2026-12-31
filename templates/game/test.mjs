import assert from 'node:assert/strict'; import { Game, RULES } from './rules.js';
const play = (seed, robot) => { const g = new Game(seed); for (let i = 0; i < 60 * 90 && !g.over; i++) g.step(1 / 60, robot(g)); return g; };
const idle = () => ({ x: 0, y: 0 }), greedy = g => { const c = g.coins.reduce((a, b) => Math.hypot(a.x - g.me.x, a.z - g.me.z) < Math.hypot(b.x - g.me.x, b.z - g.me.z) ? a : b), x = c.x - g.me.x, y = g.me.z - c.z, l = Math.hypot(x, y) || 1; return { x: x / l, y: y / l }; };
assert.equal(play(1, idle).score, 0, 'standing still earns nothing'); assert.ok(play(1, idle).over, 'the game ends');
assert.equal(play(7, greedy).score, play(7, greedy).score, 'the same seed plays the same');
const scores = [1, 2, 3, 4, 5].map(s => play(s, greedy).score); assert.ok(Math.min(...scores) >= 10, `a good player scores: ${scores}`);
const w = new Game(1); for (let i = 0; i < 600; i++) w.step(1 / 60, { x: 1, y: 0 }); assert.ok(w.me.x <= RULES.size, 'walls hold');
console.log(`All good. A greedy robot scores ${scores.join(', ')}`);
