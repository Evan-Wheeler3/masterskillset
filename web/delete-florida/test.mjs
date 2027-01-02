// Plays the whole game with a robot that walks, digs, carries and shops, without a picture.
import assert from 'node:assert/strict'; import { stamped, version } from './stamp.mjs'; import { EYE, Game } from './game.js'; import { EX, EZ, hill } from './ground.js'; import { GEAR, HELPERS, LAYERS, NEWS, TOOLS, layerOf, share, short } from './rules.js'; import { SQ } from './sea.js'; import { BORDER, MILES } from './border.js';
const say = process.argv.includes('-v'), still = { x: 0, y: 0, yaw: 0, pitch: 0 };
// One robot, digging at the head of the canal from the Georgia side. skill: how much of the time it does the right thing
export function play(state = {}, { limit = 3 * 3600, until = 1, shops = true } = {}) {
  const g = new Game(state), log = [], dt = 1 / 30, m = g.me, t0 = g.s.time; let n = 0, shopping = 0, trips = 0, stuck = 0, far = 0, since = 0, head = 0, px = m.x, pz = m.z, shore = EX; while (g.sea.wet(shore - SQ, .1)) shore -= SQ;
  const walk = (x, z) => { const a = Math.atan2(-(x - m.x), -(z - m.z)); return { ...still, yaw: a, y: 1, run: true, jump: stuck > .4 && stuck % .8 < .2 }; };
  for (let i = 0; i < limit * 30 && !g.over && g.part < until; i++) {
    const f = g.sea.front; if (f && f.i !== head) { head = f.i; since = n; } const hx = f ? f.x : shore, hz = f ? Math.max(-.7, Math.min(.7, f.z * .85)) : 0, big = Math.max(.3, g.tool.r), dry = f && n - since > 25, tx = hx + (dry ? .2 : -.1) - (n * .618 % 1) * (dry ? .7 : big * 1.3), tz = (dry ? f.z : hz) + ((n * .383 % 1) - .5) * (dry ? .7 : big * .8), sx = hx - .6, sz = hz - (far > 2 ? .35 : .9) - big; let now;
    const next = g.s.tool < TOOLS.length - 1 ? TOOLS[g.s.tool + 1].cost : Infinity; if (shops && (g.full || g.s.cash + g.haul > next * 1.02 && g.haul > next * .1) && i % 30 === 0) shopping = 1;
    if (shopping) { now = walk(g.camp.x, g.camp.z - .4); if (g.atCamp) { shopping = 0; trips++; for (let q = 0; q < 90; q++) g.step(dt, still); g.sell(); for (let q = 0; q < 9; q++) { let k = TOOLS.length - 1; while (k > g.s.tool && g.cost('tool', k) > g.s.cash) k--; if (k > g.s.tool) { g.buy('tool', k); log.push([TOOLS[k].name, g.s.time - t0, g.part]); } const aim = g.s.tool < TOOLS.length - 1 ? TOOLS[g.s.tool + 1].cost : Infinity; GEAR.forEach((u, w) => { if (g.cost('gear', w) < Math.min(g.s.cash, aim * (w < 4 ? .35 : .15))) g.buy('gear', w); }); HELPERS.forEach((h, w) => { if (g.cost('help', w) < Math.min(g.s.cash, aim * .3)) g.buy('help', w); }); } } }
    else if (Math.hypot(m.x - sx, m.z - sz) > (far > 2 ? .3 : .7) + big * .5) now = walk(sx, sz);
    else { const x = tx - m.x, z = tz - m.z, y = -.25 - big * .3 - m.y - EYE; now = { ...still, yaw: Math.atan2(-x, -z), pitch: Math.atan2(y, Math.hypot(x, z)), dig: true }; }
    if (now.y && i % 6 === 0) { stuck = Math.hypot(m.x - px, m.z - pz) < .12 ? stuck + .2 : 0; px = m.x; pz = m.z; if (stuck > 3) { g.rope(); stuck = 0; } }
    for (const e of g.step(dt, now)) if (e.is === 'dig' || e.is === 'miss') { n++; far = e.is === 'miss' ? far + 1 : Math.max(0, far - .2); } else if (e.is === 'throw') { n++; const c = Math.cos(now.pitch), a = [-Math.sin(now.yaw) * c, Math.sin(now.pitch), -Math.cos(now.yaw) * c], d = g.ground.ray(m.x, m.y + EYE, m.z, ...a, 9); if (d > 0) g.blast(m.x + a[0] * d, m.y + EYE + a[1] * d, m.z + a[2] * d, []); } }
  return { g, log, trips, min: (g.s.time - t0) / 60 };
}
if (say && process.argv[1]?.endsWith('test.mjs')) { const p = play(); let w = 0; for (const [n, t, q] of p.log) { console.log(`${(t / 60).toFixed(1).padStart(6)} min +${(t - w).toFixed(0).padStart(4)} s ${share(q).padStart(6)} ${n}`); w = t; } const { cuts, chips, mined, ...s } = p.g.s; console.log(p.g.over, p.min.toFixed(1), 'min', p.trips, 'trips', cuts.length / 4, 'cuts', chips.length / 5, 'chips', share(p.g.part), JSON.stringify(s), p.g.me, p.g.sea.front); process.exit(); }
// ---- Running this file checks the rules
if (process.argv[1]?.endsWith('test.mjs')) {
  assert.equal(stamped(), version(), 'The page has an old version number. Run: node web/delete-florida/stamp.mjs');
  assert.equal(NEWS.length, 12); assert.ok(NEWS.every((n, i) => !i || n[0] > NEWS[i - 1][0])); assert.ok(MILES > 400 && BORDER[0][0] > BORDER.at(-1)[0], 'the border runs from the Atlantic to the Gulf'); assert.equal(share(.9999), '99.9%'); assert.equal(short(1500), '1.50K'); assert.equal(layerOf(50), 0); assert.equal(layerOf(-60), LAYERS.length - 1);
  // Nothing floods by itself, and a hole that does not touch the sea stays dry
  { const g = new Game(); for (let i = 0; i < 300; i++) g.step(1 / 30, still); assert.equal(g.sea.got, 0); g.ground.carve(20, 0, 0, 1.2); g.sea.probe(20, 0, 1.5); for (let i = 0; i < 90; i++) g.step(1 / 30, still); assert.equal(g.sea.got, 0, 'an inland hole stays dry'); assert.ok(g.me.y > -.6 && g.me.y < .5); }
  // Water carries you: fall in and you float, and can climb out
  { const g = new Game(); g.me.x = 58; g.me.z = 0; g.me.y = 1; for (let i = 0; i < 150; i++) g.step(1 / 30, still); assert.ok(g.me.y > -1.1 && g.me.y + EYE > .4, `the head stays above water, feet at ${g.me.y}`); }
  // Holding the button where you start lets the sea in within seconds
  for (const [yaw, pitch] of [[.25, -.72], [.25, -.85], [.25, -.64], [0, -.72], [.5, -.72]]) { const g = new Game(), did = []; let t = 0; for (; t < 30 && !g.sea.got; t += 1 / 30) did.push(...g.step(1 / 30, { ...still, yaw: Math.PI / 2 + yaw, pitch, dig: true })); assert.ok(t > 1.5 && t < 15, `the sea comes in after ${t.toFixed(1)} s`); if (process.argv.includes('-t')) console.log('first water after', t.toFixed(1), 's'); }
  // The whole game can be won, in a time that suits a demo, and nothing but digging moves the ground
  const p = play(), g = p.g; assert.ok(g.over && g.part === 1, 'the robot frees Florida'); assert.ok(p.min > 14 && p.min < 40, `it takes ${p.min.toFixed(1)} minutes`); assert.ok(p.log.length >= 7, `it buys ${p.log.length} tools`); const gaps = p.log.map(([, t], i) => t - (i ? p.log[i - 1][1] : 0)); assert.ok(gaps[0] < 120 && Math.max(...gaps) < 420, `waits between tools: ${gaps.map(Math.round)}`); assert.equal(g.s.news, NEWS.length);
  // Other players, with other gear and other finds, get there too
  for (const s of [{ boots: 1, pace: 2, bag: 1, seed: 4 }, { boots: 2, pace: 2, bag: 1, seed: 7 }, { boots: 3, seed: 9 }]) { const q = play(s, { limit: 3600 }); assert.ok(q.g.over, `stuck at ${share(q.g.part)}`); }
  { const s = JSON.parse(JSON.stringify(g.save())); s.done = false; const b = new Game(s), did = []; for (let i = 0; i < 30; i++) did.push(...b.step(1 / 30, still)); assert.ok(did.some(e => e.is === 'free'), 'a finished canal still ends after loading'); }
  // Left alone, the ground stays exactly as it was dug
  { const h = play({}, { until: .2 }).g, n = h.ground.cuts.length + h.ground.chips.length, sum = () => { let v = 0; for (let x = 20; x < 50; x += .15) for (let z = -2; z < 2; z += .15) v += h.ground.at(x, .1, z) > 0; return v; }, was = sum(); for (let i = 0; i < 3600; i++) h.step(1 / 30, still); assert.equal(h.ground.cuts.length + h.ground.chips.length, n); assert.equal(sum(), was, 'no collapses'); }
  // An older save loses its cave-ins and keeps what was dug
  { const old = { cuts: [30, .17, 0, 1.1, 20, -.3, 0, 1.1], eaten: [1, 0, 0], at: [30, -.4, 0] }, b = new Game(old); assert.equal(b.ground.cuts.length, 4); assert.ok(b.me.y > .4); }
  // A saved game comes back the same, with the water where it was
  { const half = play({}, { until: .3 }).g, s = JSON.parse(JSON.stringify(half.save())), b = new Game(s); assert.ok(Math.abs(b.part - half.part) < .01, `${half.part} became ${b.part}`); assert.ok(JSON.stringify(s).length < 200000); assert.ok(Math.abs(b.sea.front.x - half.sea.front.x) < .5); const t = performance.now(); for (let i = 0; i < 300; i++) b.step(1 / 60, { ...still, dig: true, pitch: -.8 }); const ms = (performance.now() - t) / 300; assert.ok(ms < 4, `a step takes ${ms.toFixed(2)} ms`); }
  { const a = g.again(); assert.equal(a.part, 0); assert.equal(a.boost, 2); } console.log(`Delete Florida: all fine. A robot needs ${p.min.toFixed(1)} minutes, ${p.trips} trips to the stand`);
}
