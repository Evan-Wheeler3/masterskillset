// Robot smiths time every design: node web/forge/balance.mjs
import { Steel, DESIGNS, N, M } from './steel.js';
for (const kind of Object.keys(DESIGNS)) for (const [who, power, beat] of [['perfect', 1, .6], ['average', .72, .75], ['weak taps', .45, .45]]) {
  const b = new Steel(kind); let t = 0, last = -99, heats = 0; const per = [0, 0, 0], v0 = b.stage.map(s => { let v = 0; for (let k = 0; k < N * M; k++) v = Math.max(v, s.th[k]); return v; });
  const heat = () => { heats++; t += 1.2; while (b.heat().mean < 1120) { b.step(.05, 1); t += .05; if (t > 400) throw Error('never hot'); } };
  heat(); const first = t; while (b.phase < 3 && b.blows < 300) { if (b.heat().mean < 860) heat(); const p = b.spot(last, Math.random()); last = p.s; const r = b.strike(p.s, p.z, power, 1, b.phase === 0); per[b.phase]++; b.step(beat, 0); t += beat; if (r.next) { if (b.phase === 2) break; b.phase++; } }
  console.log(kind.padEnd(8), who.padEnd(10), 'first heat', first.toFixed(1), '| blows', per.join('+'), 'heats', heats, 'total', t.toFixed(0) + ' s', '| length', b.len0.toFixed(0), '->', b.length.toFixed(0), 'widest', Math.max(...Array.from({ length: N }, (_, i) => b.width(i))).toFixed(0), 'hot', b.burnt.toFixed(2));
}
