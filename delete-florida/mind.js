// What a dog does and where it goes. No picture here, so that the test can watch it. Forward is (sin a, cos a).
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), R = (a, b) => a + Math.random() * (b - a); export const WALK = .62, RUN = 4.2;
// ground(x, z): height of the ground there. mate: who it belongs to ({ x, z, yaw, digging }), or null for a dog that stays by the stand
export function mind(ground, x, z) {
  const d = { x, z, y: ground(x, z), a: R(-3, 3), v: 0, mode: 'rest', left: 1, look: 0, happy: 0, hop: 0, pitch: 0, fall: 0, clip: 'Idle' }; let tx = x, tz = z, next = 'rest', spin = 0, laps = 0, bored = 0, stood = false;
  const dry = (x, z) => Math.abs(z) < 9 && Math.abs(x) < 58 && ground(x, z) > .12, go = (x, z, then, v) => { tx = x; tz = z; next = then; d.mode = 'go'; d.clip = 'Idle'; d.want = v; d.left = 9; }, be = (mode, left, clip) => { d.mode = mode; d.left = left; d.clip = clip; };
  // Somewhere near a point where a dog can stand
  const spot = (x, z, near, far, shy) => { for (let i = 0; i < 14; i++) { const a = R(-3.14, 3.14), r = R(near, far), X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r; if (dry(X, Z) && !shy?.(X, Z)) return [X, Z]; } return null; };
  const settle = what => { if (what === 'dig') be('dig', R(2.6, 5), 'Eating'); else if (what === 'sniff') be('sniff', R(2.5, 4.5), 'Idle_2_HeadLow'); else be('rest', R(2, 4.5), Math.random() < .5 ? 'Idle' : 'Idle_2'); };
  const leap = (X, Z) => { d.mode = 'hop'; d.hop = 0; d.from = [d.x, d.y, d.z]; d.to = [X, ground(X, Z), Z]; d.a = Math.atan2(X - d.x, Z - d.z); d.air = .5 + Math.hypot(X - d.x, Z - d.z) * .09; };
  const choose = (mate, home, shy) => { const c = mate || home, r = Math.random(), what = mate?.digging ? (r < .45 ? 'dig' : r < .7 ? 'watch' : 'sniff') : r < .35 ? 'sniff' : r < .5 ? 'dig' : r < .72 ? 'watch' : r < .8 ? 'run' : 'rest'; if (what === 'run' && mate) return cheer(); if (what === 'watch' && mate && !stood) { stood = true; return be('watch', R(2.5, 5), 'Idle'); } stood = false; const p = spot(c.x, c.z, mate ? 1.3 : 2, mate ? 3.2 : 6, shy); if (p) go(...p, what, Math.hypot(p[0] - d.x, p[1] - d.z) > 3 ? 2.2 : WALK * 1.25); else settle('rest'); };
  const cheer = () => { d.happy = 5; d.mode = 'run'; d.want = RUN; d.left = 6; laps = R(1.2, 2.2) * 6.28; spin = Math.random() < .5 ? 1 : -1; d.round = null; };
  return Object.assign(d, { cheer, step(dt, mate, home, shy) {
    const c = mate || home, far = Math.hypot(c.x - d.x, c.z - d.z); d.happy = Math.max(0, d.happy - dt); d.left -= dt; d.dug = false;
    // Left far behind: it turns up again a little way off, out of sight, and comes running
    if (mate && far > 15) { for (let i = 0; i < 9; i++) { const a = mate.yaw + (i % 2 ? 1 : -1) * (i >> 1) * .3, X = mate.x + Math.sin(a) * 6, Z = mate.z + Math.cos(a) * 6; if (dry(X, Z)) { d.x = X; d.z = Z; d.y = ground(X, Z); d.v = 0; d.mode = 'rest'; d.left = 0; break; } } }
    if (d.mode === 'hop') { d.hop += dt / d.air; const k = Math.min(1, d.hop), [x, y, z] = d.from, [X, Y, Z] = d.to; d.x = x + (X - x) * k; d.z = z + (Z - z) * k; d.y = y + (Y - y) * k + 4 * k * (1 - k) * (.3 + Math.hypot(X - x, Z - z) * .09); d.clip = 'Gallop_Jump'; d.v = Math.hypot(X - x, Z - z) / d.air; if (k === 1) { d.mode = 'rest'; d.left = .15; d.clip = 'Idle'; d.v *= .5; } return d; }
    const here = ground(d.x, d.z);
    // The ground went away from under its feet: out of the hole
    if (here < -.02) { const p = spot(d.x, d.z, .8, 1.6) || spot(d.x, d.z, 1.6, 3.5); if (p) { leap(...p); return d; } }
    if (mate && far > 3.8 && d.mode !== 'run' && !(d.mode === 'go' && next === 'heel') && (bored -= dt) < 0) { const a = Math.atan2(d.x - mate.x, d.z - mate.z); let p = null; for (const q of [0, .6, -.6, 1.2, -1.2, 2, -2]) { const X = mate.x + Math.sin(a + q) * 1.5, Z = mate.z + Math.cos(a + q) * 1.5; if (dry(X, Z) && !shy?.(X, Z)) { p = [X, Z]; break; } } if (p) go(...p, 'heel', RUN); }
    if (d.left < 0 && d.mode === 'dig' && mate && !d.bone && Math.random() < .6) { d.bone = true; d.happy = 6; bored = 0; d.mode = 'rest'; d.left = .9; d.clip = 'Idle'; }
    // A bone goes to whoever it belongs to
    if (d.bone && mate) { if (far < 2.1) { d.bone = false; d.gave = true; d.happy = 5; be('watch', 2.5, 'Idle'); } else if (d.left < 0 && d.mode !== 'hop') { const a = Math.atan2(d.x - mate.x, d.z - mate.z); let p = null; for (const q of [0, .6, -.6, 1.2, -1.2, 2, -2, 3]) { const X = mate.x + Math.sin(a + q) * 1.5, Z = mate.z + Math.cos(a + q) * 1.5; if (dry(X, Z) && !shy?.(X, Z)) { p = [X, Z]; break; } } if (p) go(...p, 'heel', RUN * .7); else d.left = 1; } }
    else if (d.left < 0 && d.mode !== 'run') { if (d.mode === 'go') settle('rest'); else choose(mate, home, shy); }
    let want = 0, to = d.a;
    if (d.mode === 'go') { const x = tx - d.x, z = tz - d.z, l = Math.hypot(x, z); to = Math.atan2(x, z); want = Math.min(d.want, next === 'heel' ? Math.max(1, l * 1.7) : Math.max(.45, l * 2)); if (l < .25) { if (next === 'heel' || next === 'watch') be('watch', R(1.5, 3.5), 'Idle'); else settle(next); } }
    else if (d.mode === 'run') { const o = d.round ??= Math.atan2(d.x - c.x, d.z - c.z); d.round = o + spin * dt * RUN * .8 / 2.9; laps -= dt * RUN * .8 / 2.9; const X = c.x + Math.sin(d.round + spin * .5) * 2.9, Z = c.z + Math.cos(d.round + spin * .5) * 2.9; to = Math.atan2(X - d.x, Z - d.z); want = RUN * .85; if (laps < 0 || d.left < 0) be('watch', R(2, 4), 'Idle'); }
    else if (d.mode === 'watch' && mate) { const q = Math.atan2(mate.x - d.x, mate.z - d.z); if (Math.abs(wrap(q - d.a)) > .9) { to = q; want = .3; } }
    const turn = wrap(to - d.a), most = (d.v > 2 ? 5.5 : 3.4) * dt; d.a += Math.max(-most, Math.min(most, turn)); if (Math.abs(turn) > 1) want = Math.min(want, d.v > 2 ? 2.2 : .5); d.v += (want - d.v) * (1 - Math.exp(-(want > d.v ? 5 : 8) * dt)); if (d.v < .03) d.v = 0;
    // What is in front: a canal is jumped if there is ground behind it, otherwise it stops
    if (d.v > 0) { const s = Math.sin(d.a), c0 = Math.cos(d.a), look = .32 + d.v * .1, gap = ground(d.x + s * look, d.z + c0 * look); if (gap < .02 || gap > d.y + .55 || Math.abs(d.z + c0 * look) > 9.3) { if (gap < .02) for (const q of [0, .35, -.35, .7, -.7, 1.05, -1.05, 1.4, -1.4]) { const u = Math.sin(d.a + q), w = Math.cos(d.a + q); let hole = false; for (let r = .2; r < 2.9; r += .15) { const X = d.x + u * r, Z = d.z + w * r; if (ground(X, Z) < .02) hole = true; else if (hole && dry(X, Z) && dry(X + u * .3, Z + w * .3)) { leap(X + u * .15, Z + w * .15); return d; } } } d.v = 0; bored = 1.5; be('watch', R(1, 2.5), 'Idle'); } }
    const sx = Math.sin(d.a), sz = Math.cos(d.a); d.x += sx * d.v * dt; d.z += sz * d.v * dt; const y = ground(d.x, d.z); if (y < d.y - .12) { d.fall += 9 * dt; d.y = Math.max(y, d.y - d.fall * dt); } else { d.fall = 0; d.y += (y - d.y) * (1 - Math.exp(-16 * dt)); }
    const slope = Math.atan2(Math.max(-.2, Math.min(.2, ground(d.x + sx * .26, d.z + sz * .26) - ground(d.x - sx * .26, d.z - sz * .26))), .52); d.pitch += (slope - d.pitch) * (1 - Math.exp(-9 * dt)); d.dug = d.mode === 'dig' && d.left > .4; return d;
  } });
}
