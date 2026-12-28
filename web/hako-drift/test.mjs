// node test.mjs — checks each course's shape and lets a simple robot drive it. --draw prints a map.
import { COURSES, buildTrack } from './track.js';
import { Car, CARS, Score, Rival, clamp, wrap } from './drive.js';
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('  FAIL', m); } };
for (const def of COURSES) {
  const T = buildTrack(def); let minR = 1e9, gap = 1e9, steep = 0;
  for (let i = 0; i < T.N; i++) {
    minR = Math.min(minR, 1 / Math.max(Math.abs(T.k[i]), 1e-6)); steep = Math.max(steep, Math.abs(T.sl[i]));
    for (let j = 0; j < T.N; j++) { let q = Math.abs(i - j); q = Math.min(q, T.N - q); if (q * T.ds > 90) gap = Math.min(gap, Math.hypot(T.x[i] - T.x[j], T.z[i] - T.z[j])); }
  }
  console.log(`${def.name}: ${T.len.toFixed(0)} m, tightest radius ${minR.toFixed(0)} m, closest roads ${gap.toFixed(0)} m, slope ${(steep * 100).toFixed(0)}%`);
  ok(gap > 2 * T.half + 8, 'roads too close'); ok(minR > T.half + 4, 'corner too tight');
  if (process.argv.includes('--draw')) { const g = [...Array(34)].map(() => Array(70).fill(' ')), x0 = Math.min(...T.x), z1 = Math.max(...T.z), w = Math.max((Math.max(...T.x) - x0) / 69, (z1 - Math.min(...T.z)) / 33 / 2); for (let i = 0; i < T.N; i++) { const c = g[Math.min(33, Math.round((z1 - T.z[i]) / w / 2))]; if (c) c[69 - Math.round((T.x[i] - x0) / w)] = '#'; } console.log(g.map(r => r.join('')).join('\n')); }
  for (const spec of CARS) for (const drift of [false, true]) {
    const c = new Car(T, spec, T.start, 0), sc = new Score(); let t = 0, crash = 0, sl = 0;
    while (c.travel < T.len && t < 400) {
      const a = T.at(c.s + 6 + c.v * .5), err = wrap(Math.atan2(a.x - c.x, a.z - c.z) - c.angle), vm = T.vmax[(c.i + 2) % T.N] * (drift ? .97 : .93);
      const steer = clamp(-err * (c.drifting ? 5 : 3.2), -1, 1), k = Math.abs(T.at(c.s + c.v * .35).k);
      c.step(1 / 120, { steer, gas: c.v < vm ? 1 : 0, brake: c.v > vm + 2 ? .8 : 0, hand: drift && k > .011 && !c.drifting, nitro: false });
      for (const e of c.events) if (e === 'crash') crash++; sc.step(1 / 120, c); c.events.length = 0; if (c.drifting) sl += 1 / 120; t += 1 / 120;
      if (!isFinite(c.x + c.v + c.slip)) { ok(false, 'NaN'); break; }
    }
    console.log(`  ${spec.name.padEnd(13)} ${drift ? 'sliding' : 'gripping'} lap ${t.toFixed(1)} s, slid ${sl.toFixed(0)} s, ${sc.total} points, ${crash} crashes`);
    ok(t < 200, 'robot stuck'); ok(crash < 6, 'too many crashes');
  }
  const r = new Rival(T, T.start, 0); let t = 0; while (r.travel < T.len) { r.step(1 / 60, [], r.travel); t += 1 / 60; } console.log(`  rival lap ${t.toFixed(1)} s`);
}
process.exit(bad ? 1 : 0);
