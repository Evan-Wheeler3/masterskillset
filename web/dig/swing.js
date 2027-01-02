// How the player's arms and tools move. Each track is a circle: 0 touches the ground, then in, lever, lift, throw, and back to 0. The ground gives way a little
// after 0 (at HIT), when the hand or blade is in it.
// All in front of the eye: x right, y up, -z away. D is how far away the ground is
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), soft = t => t * t * (3 - 2 * t), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), UP = V(0, 1, 0), O = V();
// time, then where the tip is [x, y, z beyond D], where the handle's end leans from its usual place [x, y, z], roll
const TRACK = {
  scoop: [[0, 0, 0, 0, 0, .14, -.05, 0], [.15, 0, -.06, .11, 0, .2, -.1, 0], [.33, 0, .01, .06, 0, -.2, 0, .05], [.46, .03, .1, -.14, -.04, -.14, .05, .05], [.68, .38, .18, -.2, -.24, -.02, .05, -1.1], [.85, .2, .14, -.2, -.1, .08, 0, -.4], [1, 0, 0, 0, 0, .14, -.05, 0]],
  stab: [[0, 0, 0, 0, 0, .1, 0, 0], [.13, 0, -.03, .1, 0, .12, -.04, .2], [.3, -.02, -.01, .08, .22, -.06, 0, .7], [.46, .03, .04, .03, -.2, -.1, 0, -.4], [.7, .06, .05, -.24, .05, 0, .1, 0], [1, 0, 0, 0, 0, .1, 0, 0]],
  swing: [[0, 0, -.08, .02, .02, .1, -.05, 0], [.1, 0, -.12, .05, .02, .06, -.05, 0], [.26, .01, -.05, .03, 0, -.14, .05, .06], [.42, .06, .02, -.14, -.02, -.04, .08, .1], [.68, .1, .22, -.12, -.02, -.3, 0, .1], [.8, .1, .25, -.1, -.02, -.3, 0, .08], [1, 0, -.08, .02, .02, .1, -.05, 0]],
  throw: [[0, .02, .16, .1, 0, .3, -.2, 0], [.14, -.03, .02, .06, 0, .2, -.2, 0], [.34, .22, -.62, -.1, 0, -.2, 0, 0], [.55, .24, -.62, -.2, 0, -.2, 0, 0], [.8, .2, -.06, -.3, 0, 0, 0, 0], [1, .02, .16, .1, 0, .3, -.2, 0]],
};
// Bare hands: time, wrist [x, y, z], where the fingers point, where the palm looks, how closed
const CLAW = [[0, .07, .05, .19, -.12, -.3, -.95, .05, -.95, -.05, .22], [.1, .06, .0, .17, -.14, -.5, -.86, .05, -.8, .5, .34], [.24, .05, -.02, .24, -.25, -.45, -.86, -.2, -.1, .98, .66], [.4, .07, .1, .28, -.4, .12, -.9, -.25, .95, .2, .58], [.54, .24, .18, .25, .25, .5, -.85, .45, .8, .1, .35], [.64, .34, .15, .23, .75, .2, -.7, .9, .1, .3, .12], [.82, .2, .2, .25, .05, .1, -1, .1, -.95, .2, .16], [1, .07, .05, .19, -.12, -.3, -.95, .05, -.95, -.05, .22]];
const IDLE = [.15, -.25, -.4, -.24, .12, -1, -.2, -.96, .1, .36];
const HIT = { scoop: .14, stab: .12, swing: .04, throw: .3 }, GRAB = .2;
// How long it takes from a rested hand to the first bite, in seconds
export const WINDUP = .28;
// A smooth line through the keys that never overshoots: it slows down only where the movement turns round, and comes down on the ground with speed
function slopes(keys) { const n = keys.length, w = keys[0].length, out = keys.map(() => new Float32Array(w)), d = (i, c) => (keys[i + 1][c] - keys[i][c]) / (keys[i + 1][0] - keys[i][0]); for (let c = 1; c < w; c++) { for (let i = 1; i < n - 1; i++) { const a = d(i - 1, c), b = d(i, c); out[i][c] = a * b > 0 ? 2 * a * b / (a + b) : 0; } out[n - 1][c] = d(n - 2, c) * 1.25; } return out; }
const known = new Map();
function at(keys, t, out) { let m = known.get(keys); if (!m) known.set(keys, m = slopes(keys)); let i = 1; while (i < keys.length - 1 && t > keys[i][0]) i++; const a = keys[i - 1], b = keys[i], h = b[0] - a[0], u = clamp((t - a[0]) / h), v = u * u, x = v * u; for (let n = 1; n < a.length; n++) out[n - 1] = a[n] * (2 * x - 3 * v + 1) + b[n] * (3 * v - 2 * x) + m[i - 1][n] * h * (x - 2 * v + u) + m[i][n] * h * (x - v); return out; }
export function swinger(arms, rig, load) {
  const a = [], b = [], tip = V(), butt = V(), dir = V(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), palm = V(), hands = { 1: { t: 9, idle: 1, thrown: true }, [-1]: { t: 9, idle: 1, thrown: true } }; let t = 9, idle = 1, thrown = true, press = 0, side = 1, was = false, every = 1, rolls = new WeakMap(), bite = .3, kick = 0, lump = 0; const lean = V();
  // The handle's place without the size of its tool
  const c1 = V(), c2 = V(), cq = new THREE.Quaternion(), cm = new THREE.Matrix4(), one = V(1, 1, 1), clean = m => { m.decompose(c1, cq, c2); return cm.compose(c1, cq, one); };
  const S = { bare: { at: V(), point: V(), palm: V(), curl: 0 }, side: () => side };
  // The ground gave way. size: how much came out
  // turn: which hand did it, 1 right. lump: how big the piece in the hand is
  S.hit = (size, tool, turn, piece) => { lump = piece;  bite = size; kick = 1; t = 0; thrown = !size; if (tool.bare) { side = turn || -side; Object.assign(hands[side], { t: 0, thrown: !size }); const next = hands[-side]; next.t = Math.min(next.t, every); } };
  // o: { dt, tool, how, period, hot: digging now, D, wide, draw: 0 to 1 while the tool comes up, sway: [x, y], bob, still }
  S.step = o => {
    const { dt, tool: T, how } = o, pace = clamp(o.period / .3, .35, 1), px = o.wide ? 1 : .6, steady = !TRACK[how] && !T.bare, sink = (1 - soft(o.draw)) * .6; kick *= Math.exp(-dt * 14); t += dt; arms.hide(); load.visible = false; let freed = null; lean.x += ((o.aim?.[0] || 0) - lean.x) * (1 - Math.exp(-dt * 5)); lean.y += ((o.aim?.[1] || 0) - lean.y) * (1 - Math.exp(-dt * 5)); const began = o.hot && !was; was = o.hot; every = o.period; if (began) { t = Math.min(t, o.period - WINDUP); const h = hands[-side]; h.t = Math.min(h.t, o.period * 2 - WINDUP); }
    if (T.bare) {
      for (const s of [1, -1]) { const h = hands[s], P = o.period * 2; h.t += dt; const u = GRAB + Math.min(1, h.t / P); h.idle = clamp(h.idle + dt * (o.hot && h.t < P + .1 ? -1 / WINDUP * 1.15 : u > .7 ? 1.9 : 0)); at(CLAW, u % 1, a); const reach = clamp(o.D, .5, .8), k = soft(h.idle);
        for (let n = 0; n < 10; n++) { let v = a[n]; if (n === 0) v = a[0] * (.75 + px * .25); if (n === 1) v = a[1] - .13; if (n === 2) v = -reach + a[2]; b[n] = v + (IDLE[n] * (n === 0 ? .55 + px * .45 : 1) - v) * k; }
        const to = 1 - k, w = h.aim ??= V(); if (s === -side || h.t > P) w.copy(lean); S.bare.at.set(b[0] + w.x * .6 * to + o.sway[0] * s * .6, b[1] + w.y * .6 * to + o.sway[1] + Math.sin(o.time * 1.5 + s) * .003 - sink, b[2]); S.bare.point.set(b[3], b[4], b[5]); S.bare.palm.set(b[6], b[7], b[8]); S.bare.curl = b[9]; arms.free(s, S.bare, Math.min(1, dt * 26));
        if (!h.thrown) { arms.palm(s, palm); if (u > .56) { h.thrown = true; freed = { p: palm.clone(), v: V(s * 1.5, 1.5, -.2), side: s, size: lump }; } else { load.visible = true; load.position.copy(palm); load.rotation.set(u * 1.2, s, u); load.scale.setScalar((lump || .06) * soft(clamp((u - GRAB) * 12))); } } }
      rig.visible = false; return freed;
    }
    rig.visible = true; const hit = HIT[how] ?? 0, u = hit + Math.min(1, t / o.period), D = clamp(o.D, T.rest * .92, T.reach * 1.06); idle = clamp(idle + dt * (o.hot ? (steady ? -5 : -1 / WINDUP * 1.15) : u > .72 ? 1.9 : 0)); const k = soft(idle), home = butt.set(.3 * px, -.47, .2); let roll = 0;
    if (steady) { press += ((o.hot ? 1 : 0) - press) * (1 - Math.exp(-dt * 10)); const e = soft(clamp(press)), long = how === 'beam' || how === 'suck'; tip.set(o.wide ? .16 : .03, -.24, -T.rest).lerp(V(.015, -.05, -D * (long ? .97 : 1)), long ? e * .4 : e); if (o.hot && !o.still) { const j = (T.shake || .003) * .4; tip.x += (Math.random() - .5) * j; tip.y += (Math.random() - .5) * j; tip.z += (Math.random() - .5) * j * 2; } if (long) home.set(tip.x + .07, tip.y - .1, .3); }
    else { at(TRACK[how], u % 1, a); const s = how === 'throw' ? 1 : pace; tip.set(a[0] * s * px, a[1] * s - .03, -D - a[2] * s); home.x += a[3] * s * px; home.y += a[4] * s; home.z += a[5] * s; roll = a[6] * s; const r = V(o.wide ? .17 : .03, how === 'swing' ? -.1 : -.23, -T.rest); tip.lerp(r, k); home.lerp(V(.3 * px, -.47, .2), k); roll *= 1 - k; }
    if (!steady) { tip.x += clamp(lean.x * .6, -.15, .15) * (1 - k); tip.y += clamp(lean.y * .6, -.12, .12) * (1 - k); } tip.x += o.sway[0]; tip.y += o.sway[1] + Math.sin(o.time * 1.5) * .0035 - sink; dir.subVectors(tip, home).normalize(); rig.quaternion.setFromRotationMatrix(m4.lookAt(O, dir, UP)).multiply(q2.setFromAxisAngle(V(0, 0, 1), roll + (T.turn || 0))); rig.position.copy(tip); rig.updateMatrixWorld(true);
    for (const g of T.g.userData.grips || []) { const { side: s, r } = g.userData; if (!rolls.has(g)) rolls.set(g, arms.roll(s, clean(g.matrixWorld), r)); arms.hold(s, clean(g.matrixWorld), r, rolls.get(g), Math.min(1, dt * 24 + (o.draw < .2 ? 1 : 0))); }
    if (!thrown && T.load) { const [lx, ly, lz, own] = T.load, size = lump || own, p = V(lx, ly, lz).applyQuaternion(rig.quaternion).add(tip); if (u > .6) { thrown = true; freed = { p, v: V(2.1, 1.5, -.3), side: 1, size }; } else { load.visible = true; load.position.copy(p); load.quaternion.copy(rig.quaternion); load.scale.setScalar(size * soft(clamp((u - hit) * 9))); } }
    return freed;
  };
  return S;
}
