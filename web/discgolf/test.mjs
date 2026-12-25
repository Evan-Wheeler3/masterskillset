// node test.mjs                 the rules, the discs and the basket, in a few seconds
// node test.mjs rounds <a> <b>  computer players play holes a to b, to see that every hole can be finished and how hard it is
import assert from 'assert';
import { readFileSync } from 'fs';
import { BAG, DISCS, FT, play, putting, rise, swipe, toDot } from './flight.js';
import { BOTS, choose } from './bots.js';
import { place } from './real.js';
import * as R from './round.js';

const raw = n => JSON.parse(readFileSync(new URL(`./courses/crockett-${n}/hole.json`, import.meta.url))), LAND = {};
const land = S => { const d = LAND[R.holeOf(S)] ||= raw(R.holeOf(S)); return place(d, R.windOf(S, d.north), R.skyFor(S)); };
const table = (n, opts) => { const S = R.fresh(opts, 5); for (let i = 0; i < n; i++) R.add(S, { id: `p${i}`, name: `P${i}` }); R.act(S, 'p0', { do: 'start' }); return S; };
const bad = (code, f) => assert.throws(f, e => e instanceof R.Foul && e.message === code, code);

if (process.argv[2] === 'rounds') {
  const [a, b] = process.argv.slice(3).map(Number);
  for (let n = a; n <= b; n++) {
    const line = []; for (const [i, bot] of BOTS.entries()) { const got = []; for (let g = 0; g < 4; g++) { const S = R.fresh({ list: 'one', hole: n }, g * 91 + i); R.add(S, { id: 'b', name: bot.name }); R.act(S, 'b', { do: 'start' }); const h = land(S); while (S.turn) { const l = S.at.b.lie, d = Math.hypot(l.x - h.pin.x, l.z - h.pin.z); R.act(S, 'b', { do: 'throw', t: d <= R.TAP && S.at.b.n ? { tap: true } : await choose(h, l, BAG, bot) }, h); } got.push(S.cards.b[0].n + (S.cards.b[0].up ? '*' : '')); } line.push(`${bot.name} ${got.join(' ')}`); }
    console.log(`hole ${n}, par ${R.PARS[n - 1]}: ${line.join('   ')}`);
  }
} else {
  // Lengths and pars match the land
  for (let n = 1; n <= 18; n++) { const d = LAND[n] = raw(n); assert(Math.abs(Math.round(d.L * FT) - R.FEET[n - 1]) <= 1, `hole ${n} is ${Math.round(d.L * FT)} ft`); const h = place(d); assert(!h.out(0, 0) && !h.out(h.pin.x, h.pin.z + 1), `hole ${n}: tee and pin in bounds`); }
  // The same throw always lands in the same place, and a turned throw from elsewhere flies alike on flat ground
  const calm = { wind: [0, 0], near: () => [], height: () => 0, wet: () => false, out: () => false, pin: { x: 999, y: 0, z: 999 } };
  console.log('disc              full power, flat, height 5: feet, finish'); const reach = DISCS.map((d, disc) => { const t = { disc, power: 1, tilt: 0, loft: 5, aim: 0, hand: 1 }, o = play(t, calm).s.p, q = play({ ...t, aim: 90 }, calm, { x: 40, z: 7 }).s.p; assert(Math.abs(Math.hypot(q[0] - 40, q[2] - 7) - Math.hypot(o[0], o[2])) < 15, d.name); console.log(d.name.padEnd(16), d.numbers.join('/').padEnd(11), (-o[2] * FT).toFixed(0).padStart(5), (o[0] * FT).toFixed(0).padStart(5)); return -o[2]; });
  assert(reach[13] > reach[6] && reach[6] > reach[0]);
  // Putts: from each distance some power goes in, and how much room there is for error
  for (const m of [3, 6, 10, 15, 20]) { const loft = m > 15 ? 9 : 12, flat = { ...calm, pin: { x: 0, y: 0, z: -m } }, ok = []; const right = m > 15 ? .8 : 0; for (let p = .02; p <= 1; p += .005) if (play({ disc: 0, power: p, aim: right, tilt: 0, loft, hand: 1, putt: true }, flat).in) ok.push(p); let w = 0; const mid = ok[ok.length >> 1]; for (let a = 0; a < 9; a += .05) if (play({ disc: 0, power: mid, aim: a, tilt: 0, loft, hand: 1, putt: true }, flat).in) w = a; console.log(`putt ${Math.round(m * FT)} ft: power ${ok[0]?.toFixed(2)} to ${ok.at(-1)?.toFixed(2)}, aim within ${w.toFixed(1)} degrees`); assert(ok.length, `a ${m} m putt can go in`); }
  // The green line on a putt: with a good line it goes in, and with a bad line the same power misses
  { const flat = m => ({ ...calm, pin: { x: 0, y: 0, z: -m } }); let last = 0; for (const m of [3, 5, 8, 10, 13, 16]) { const base = { disc: 0, tilt: 0, loft: 9, hand: 1, putt: true, aim: 0 }, h = flat(m), g = putting(base, h, { x: 0, z: 0 }), good = []; for (let a = -4; a <= 4; a += .1) if (play({ ...base, aim: a, power: g.power }, h).in) good.push(a); console.log(`green at ${Math.round(m * FT)} ft: ${g.power.toFixed(2)} give or take ${g.room.toFixed(3)}, lines that go in ${good[0]?.toFixed(1)} to ${good.at(-1)?.toFixed(1)}`); assert(good.length, `green is right at ${m} m`); assert(g.power > last, 'farther needs more'); last = g.power; assert(!play({ ...base, aim: 8, power: g.power }, h).in, 'a bad line misses'); }
    let bad_ = 0, all = 0, widest = 0; for (let n = 1; n <= 18; n++) { const h = land(table(1, { list: 'one', hole: n, wind: n % 2 ? 'some' : 'strong' })); for (const m of [3, 6, 9, 13.5]) { const a = n * 1.7 + m, from = { x: h.pin.x + Math.sin(a) * m, z: h.pin.z + Math.cos(a) * m }, t = { disc: 0, tilt: 0, loft: rise(h, from), hand: 1, putt: true, aim: toDot(h, from, 0) }, g = putting(t, h, from), clear = { ...h, wood: null, near: () => [] }; let in_ = 99; for (let x = -1.6; x <= 1.61; x += .05) if (play({ ...t, aim: toDot(h, from, x), power: g.power }, clear, from).in && Math.abs(x) < Math.abs(in_)) in_ = x; all++; if (in_ > 9) { bad_++; console.log(`  hole ${n}, ${m} m, height ${t.loft}: no line goes in at ${g.power.toFixed(2)}`); } else widest = Math.max(widest, Math.abs(in_)); } } console.log(`a line goes in for ${all - bad_} of ${all} putts on real ground, at most ${widest.toFixed(2)} m from the pole`); assert(bad_ <= all * .08); }
  // Swipes: every speed and direction a hand might do, at each distance
  { const mk = (v, deg, ms = 160, hold = 0) => { const p = []; for (let t = 0; t <= ms; t += 8) p.push({ x: 200 + Math.sin(deg * Math.PI / 180) * v * t / 1000, y: 600 - Math.cos(deg * Math.PI / 180) * v * t / 1000, t }); if (hold) p.push({ ...p.at(-1), t: ms + hold }); return p; };
    assert(!swipe(mk(900, 180), 5) && !swipe(mk(900, 90), 5) && !swipe(mk(900, 0, 160, 300), 5) && !swipe(mk(50, 0), 5), 'not a putt'); assert(Math.abs(swipe(mk(900, 0), 5).power - .5) < .02);
    for (const m of [3, 5, 8, 10, 13]) { const h = { ...calm, pin: { x: 0, y: 0, z: -m } }, o = { x: 0, z: 0 }, go = (v, deg) => { const w = swipe(mk(v, deg), m), u = { disc: 0, tilt: 0, loft: rise(h, o), hand: 1, putt: true, aim: toDot(h, o, w.x) }, g = putting(u, h, o); return play({ ...u, power: Math.max(.03, Math.min(1, g.power + (w.power - g.power) * w.count)) }, h, o).in; }; const vs = [], as = []; for (let v = 150; v <= 6000; v *= 1.05) if (go(v, 0)) vs.push(v); const mid = Math.sqrt(vs[0] * vs.at(-1)); for (let a = -20; a <= 20; a++) if (go(mid, a)) as.push(a); console.log(`swipe at ${Math.round(m * FT)} ft: ${Math.round(vs[0])} to ${Math.round(vs.at(-1))} px a second goes in, ${as[0]} to ${as.at(-1)} degrees`); assert(vs.at(-1) > vs[0] * 1.5 && as.length >= 7 && as.length < 32); } }
  // Turns: tee order, then farthest from the pin, then honors
  { const S = table(3, { list: 'front', wind: 'calm' }), h = land(S), t = (disc, power, aim = 0) => ({ disc, power, aim, tilt: 0, loft: 6, hand: 1 }); assert.equal(S.turn, 'p0'); bad('turn', () => R.act(S, 'p1', { do: 'throw', t: t(0, .5) }, h)); bad('throw', () => R.act(S, 'p0', { do: 'throw', t: t(1, .5) }, h)); bad('throw', () => R.act(S, 'p0', { do: 'throw', t: { tap: true } }, h));
    R.act(S, 'p0', { do: 'throw', t: t(3, .7) }, h); assert.equal(S.turn, 'p1'); R.act(S, 'p1', { do: 'throw', t: t(0, .1) }, h); assert.equal(S.turn, 'p2'); R.act(S, 'p2', { do: 'throw', t: t(3, .5) }, h);
    const d = id => Math.hypot(S.at[id].lie.x - h.pin.x, S.at[id].lie.z - h.pin.z), worst = ['p0', 'p1', 'p2'].sort((a, b) => d(b) - d(a))[0]; assert.equal(S.turn, worst);
    const own = { p0: 5, p1: 3, p2: 3 }; for (const id in own) Object.assign(S.at[id], { lie: { x: h.pin.x + .5, z: h.pin.z }, n: own[id] - 1, pen: 0 }); while (S.turn) R.act(S, S.turn, { do: 'throw', t: { tap: true } }, h);
    assert.deepEqual(Object.values(S.cards).map(c => c[0].n), [5, 3, 3]); bad('late', () => R.act(S, 'p0', { do: 'ready', k: 1 })); for (const id in own) R.act(S, id, { do: 'ready', k: 0 }); assert.equal(S.k, 1); assert.deepEqual(S.order, ['p1', 'p2', 'p0'], 'honors, and a tie keeps its order');
    // Away players are skipped, get four over, and can come back
    bad('skip', () => R.act(S, 'p0', { do: 'skip', who: 'p1' }, h)); R.person(S, 'p1').on = false; R.act(S, 'p0', { do: 'skip', who: 'p1' }, h); assert.equal(S.turn, 'p2'); R.person(S, 'p1').on = true; R.act(S, 'p1', { do: 'back' }, h); assert.equal(S.turn, 'p1'); R.act(S, 'p1', { do: 'leave' }, h); assert.equal(S.turn, 'p2'); R.act(S, 'p2', { do: 'leave' }, h); assert.equal(S.turn, 'p0'); assert.equal(S.host, 'p0'); }
  { const S = table(6, {}); bad('started', () => R.add(S, { id: 'x' })); const T = R.fresh({}, 1); for (let i = 0; i < 6; i++) R.add(T, { id: i + 'a', name: 'Sam' }); assert.equal(new Set(T.players.map(p => p.name)).size, 6); bad('full', () => R.add(T, { id: 'x' })); R.act(T, '0a', { do: 'leave' }); assert.equal(T.host, '1a'); }
  // Out of bounds: one penalty, and the next throw is from in bounds. Every stance on every hole is clear of trees
  let outs = 0, all = 0; for (let n = 1; n <= 18; n++) for (let i = 0; i < 30; i++) { const S = R.fresh({ list: 'one', hole: n }, i); R.add(S, { id: 'a' }); R.act(S, 'a', { do: 'start' }); const h = land(S), e = R.act(S, 'a', { do: 'throw', t: { disc: 13, power: .4 + i / 50, aim: (i * 37) % 180 - 90, tilt: 0, loft: 6, hand: 1 } }, h); all++; if (e.ob) { outs++; assert.equal(S.at.a.pen, 1); } if (!e.in) assert(!h.out(S.at.a.lie.x, S.at.a.lie.z), `hole ${n} throw ${i} leaves a lie out of bounds`); }
  console.log(`${outs} of ${all} wild throws went out, and every drop was in bounds`);
  // Rubbish from a stranger never gets through
  for (const t of [null, {}, { disc: 0, power: NaN, aim: 0, tilt: 0, loft: 0, hand: 1 }, { disc: 0, power: 9, aim: 0, tilt: 0, loft: 0, hand: 1 }, { disc: '0', power: 1, aim: 0, tilt: 0, loft: 0, hand: 1 }, { disc: 0, power: 1, aim: Infinity, tilt: 0, loft: 0, hand: 1 }]) { const S = table(1, {}); bad('throw', () => R.act(S, 'p0', { do: 'throw', t }, land(S))); }
  assert.deepEqual(R.bagOf('x'), BAG); assert.deepEqual(R.bagOf([12, 13]), BAG); console.log('all good');
}
