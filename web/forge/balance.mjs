// Robot smiths forge blades with steel.js and print how it went: node web/forge/balance.mjs
import { Steel, N, M, TANG, TOTAL, goalWidth, goalThick, fireAt, WORK } from './steel.js';
export function robot({ beat = .62, aim = 2.5, power = 1.55, from = 1130, until = WORK, bevel = true, seed = 1 } = {}, watch) {
  let r = seed * 7919; const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647 - .5) * 2, b = new Steel(); let t = 0;
  const heat = () => { b.heats++; let n = 0; while (b.heat(TANG).mean < from && n++ < 2000) { b.step(.05, fireAt(b.length > 150 ? .75 : 1)); t += .05; } };
  const hit = (s, z, E, tool, turn) => { if (b.heat(s - 12, s + 12).mean < until) heat(); b.strike(s + rnd() * aim, z + rnd() * aim, E * power, tool, turn); b.step(beat, null, true); t += beat; watch?.(b); };
  heat();
  for (let k = 0; k < 40 && b.measure().tip > 7; k++) hit(b.length + 5 - (k % 4 > 1) * 6, 0, 9, 'face', k & 1 ? 3 : 1);          // point
  const spots = f => { let best = null, m = 0; for (let i = 0; i < N; i += 2) { const x = (b.s[i] + b.s[i + 1]) / 2; if (x < TANG + 13 || x > b.length - 4) continue; const e = f(i, x); if (e > m) { m = e; best = x; } } return [best, m]; };
  const mean = (i, a, c) => { let s = 0; for (let j = a; j < c; j++) s += b.th[i * M + j]; return s / (c - a); };
  // Where along the finished knife a slice will end up: the tip end of the bar becomes the tip end of the blade
  const at = x => TANG + (x - TANG) * (TOTAL - TANG) / (b.length - TANG);
  for (let k = 0; k < 130; k++) { const [x, m] = spots((i, x) => mean(i, 0, 9) - goalThick(at(x), .15)); if (m < .5) break; const i = b.at(x), wide = b.width(i) > goalWidth(at(x)) - 1; hit(x, b.off[i] + b.width(i) / 2 - 3, 11, wide ? 'pein' : 'face', 0); }
  if (bevel) for (let k = 0; k < 60; k++) { const [x, m] = spots((i, x) => mean(i, 10, M) - goalThick(x, .82)); if (m < .45) break; const i = b.at(x); hit(x, b.off[i] + b.width(i) - 6, 9, 'face', 0); }
  for (let k = 0; k < 40; k++) { const [x, m] = spots((i, x) => (b.width(i) - goalWidth(x + TOTAL - b.length)) / 6); if (m < .35) break; hit(x + 4, 0, 5, 'face', k & 1 ? 3 : 1); } // true up the outline
  for (let k = 0; k < 24 && b.measure().bend > 2; k++) { let w = 0, at = 100; for (let x = TANG + 8; x < b.length - 10; x += 6) { let s = 0; for (let i = 0; i < N; i++) if (Math.abs(b.s[i] - x) < 26) s += b.ang[i]; if (Math.abs(s) > Math.abs(w)) { w = s; at = x; } } hit(at, 0, 4, 'face', w > 0 ? 1 : 3); }
  return { b, t, ...b.report() };
}
if (globalThis.process?.argv[1]?.endsWith('balance.mjs')) {
  const row = (name, o) => { const a = [1, 2, 3].map(seed => robot({ ...o, seed })), f = (k, d = 2) => (a.reduce((s, r) => s + (typeof k === 'function' ? k(r) : r[k]), 0) / a.length).toFixed(d); console.log(name.padEnd(14), 'score', f('score', 0), '| blows', f(r => r.b.blows, 0), 'heats', f(r => r.b.heats, 1), 'sec', f('t', 0), '| len', f('length', 0), 'tip', f('tip', 1), 'thick', f('thick', 1), 'bend', f('bend', 1), '| outline', f('outline'), 'section', f('section'), 'bevel', f('bevel'), 'fire', f('fire'), 'care', f('care'), 'peak', f(r => r.b.peak, 0)); };
  row('careful', {}); row('sloppy aim', { aim: 8 }); row('slow', { beat: 1.4 }); row('light', { power: .8 }); row('too cold', { from: 860, until: 620 }); row('too hot', { from: 1290 }); row('no bevel', { bevel: false });
  const v = new Steel(), sum = b => { let s = 0; for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) s += b.dz(i, j) * b.th[i * M + j] * b.dx[i]; return s; }; const a = sum(v), e = robot().b; console.log('volume kept', (sum(e) / a).toFixed(6), '| stock', v.len0.toFixed(0), 'mm');
  const c = new Steel(); let t = 0; while (c.heat(TANG).mean < 1130) { c.step(.05, fireAt(1)); t += .05; } let u = 0; while (c.heat(TANG).mean > WORK) { c.step(.05, null, true); u += .05; } console.log('first heat', t.toFixed(0), 's, then working time', u.toFixed(0), 's');
}
