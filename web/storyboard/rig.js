// Poses the library's rigged people. A pose is a direction for each upper and lower limb, so a drawn stick figure can be copied exactly.
import * as T from 'three';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = () => new T.Quaternion();
// arms: [forward, out, elbow bend]; legs: [forward, out, knee bend], in radians. Left first, then right.
const P = {
  stand: { a: [[.03, .16, .2], [.06, .15, .28]], l: [[.02, .07, .02], [-.03, .08, .02]] },
  walk: { a: [[.5, .1, .35], [-.45, .1, .2]], l: [[-.42, .02, .35], [.45, .02, .1]], lean: .05 },
  run: { a: [[-.8, .15, 1.4], [.9, .12, 1.6]], l: [[1.15, .02, 1.25], [-.55, .02, .95]], lean: .28 },
  sit: { a: [[.5, .12, .8], [.5, .12, .8]], l: [[1.5, .13, 1.45], [1.5, .13, 1.45]] },
  drive: { a: [[1.1, -.05, .5], [1.1, -.05, .5]], l: [[1.35, .13, 1.0], [1.35, .13, 1.0]], lean: -.1 },
  kneel: { a: [[.6, .05, 1], [.2, .15, .4]], l: [[1.45, .1, 1.5], [0, .06, 1.55]] },
  crouch: { a: [[.9, .1, .9], [.7, .15, .8]], l: [[1.7, .25, 2.2], [1.4, .25, 2.2]], lean: .5 },
  point: { a: [[.05, .13, .2], [1.5, .05, .03]], l: [[.1, .08, 0], [-.1, .08, 0]] },
  wave: { a: [[.05, .13, .2], [.2, 2.35, .45]], l: [[0, .06, 0], [0, .06, 0]] },
  handsup: { a: [[.1, 2.5, .3], [.1, 2.5, .3]], l: [[0, .1, 0], [0, .1, 0]] },
  aim: { a: [[1.45, -.3, .15], [1.5, -.12, .02]], l: [[.25, .1, .1], [-.25, .1, .05]] },
  phone: { a: [[.05, .13, .2], [.75, .15, 2.35]], l: [[.05, .06, 0], [-.05, .06, 0]] },
  crossed: { a: [[.6, -.3, 1.6], [.75, -.3, 1.6]], l: [[0, .1, 0], [0, .1, 0]] },
  fight: { a: [[1.35, 0, 1], [.8, .1, 1.95]], l: [[.45, .1, .4], [-.4, .12, .2]], lean: .12 },
  lie: { a: [[0, .5, .3], [0, .25, .1]], l: [[.05, .1, .1], [.3, .15, .6]], flat: 1 },
  jump: { a: [[.3, 2.2, .3], [.3, 2, .4]], l: [[.9, .1, 1.3], [-.3, .1, .8]], up: .5 },
  fall: { a: [[.4, 1.7, .4], [.6, 1.4, .5]], l: [[.9, .2, .6], [.5, .2, .9]], lean: -.7, up: .4 },
  dance: { a: [[.5, 1.9, .9], [.2, .7, 1.3]], l: [[.5, .25, .8], [0, .08, .05]], lean: .05 },
  climb: { a: [[2.6, .15, .3], [2, .2, .9]], l: [[1.4, .15, 1.5], [.2, .1, .2]], up: .8 },
  fish: { a: [[.75, .08, .75], [.95, .02, .45]], l: [[.12, .1, .05], [-.12, .1, .05]] },
  carry: { a: [[.7, .02, .95], [.7, .02, .95]], l: [[.1, .07, 0], [-.05, .07, 0]] },
  drink: { a: [[.03, .16, .2], [.95, .1, 1.75]], l: [[.02, .07, 0], [-.03, .08, 0]] },
  lean: { a: [[.7, .15, .3], [.7, .15, .3]], l: [[-.05, .08, 0], [.1, .08, 0]], lean: .55 },
  hug: { a: [[1.35, -.1, .7], [1.2, -.1, .8]], l: [[.08, .06, 0], [-.05, .06, 0]], lean: .1 },
};
const bones = new WeakMap();
export function rig(obj) {
  if (bones.has(obj)) return bones.get(obj); const b = {}; obj.traverse(o => { if (o.isBone) b[o.name] ??= o; });
  const r = b.LeftForeArm && b.LeftUpLeg && b.Hips ? b : null; bones.set(obj, r); return r;
}
const wp = o => o.getWorldPosition(V());
function aim(b, child, dir) { // turn a bone so that its child lies in this world direction
  const cur = wp(child).sub(wp(b)).normalize(), q = Q().setFromUnitVectors(cur, dir.clone().normalize()).multiply(b.getWorldQuaternion(Q()));
  b.quaternion.copy(b.parent.getWorldQuaternion(Q()).invert().multiply(q)); b.updateWorldMatrix(false, true);
}
const limb = (s, [f, o, e], knee) => { const E = new T.Euler(-f, 0, s * o, 'XZY'), wide = !knee && o > 1.2; return [V(0, -1, 0).applyEuler(E), (wide ? V(Math.sin(s * e), -Math.cos(e), 0) : V(0, -Math.cos(e), Math.sin(e) * (knee ? -1 : 1))).applyEuler(E)]; };
const SIDE = [['Left', 1], ['Right', -1]];
function setLimbs(b, arms, legs) {
  SIDE.forEach(([n], i) => { if (arms[i]) { aim(b[n + 'Arm'], b[n + 'ForeArm'], arms[i][0]); aim(b[n + 'ForeArm'], b[n + 'Hand'], arms[i][1]); } if (legs[i]) { aim(b[n + 'UpLeg'], b[n + 'Leg'], legs[i][0]); aim(b[n + 'Leg'], b[n + 'Foot'], legs[i][1]); } });
}
// obj stands at the origin, unrotated, facing +z. yaw is how far it will be turned afterwards (needed to copy a drawing).
export function pose(obj, name, fit, yaw = 0) {
  const b = rig(obj); if (!b) return 0; obj.updateMatrixWorld(true);
  const feet = SIDE.map(([n]) => b[n + 'Foot'].getWorldQuaternion(Q()));
  const drawn = name === 'drawn' && fit, p = P[name] || P.stand, arms = p.a.map((v, i) => limb(SIDE[i][1], v)), legs = p.l.map((v, i) => limb(SIDE[i][1], v, true)); let up = p.up || 0, flat = p.flat;
  if (drawn) {
    const j = fit.j, back = new T.Euler(0, -yaw, 0), dir = (a, c, z = 0) => V(j[c][0] - j[a][0], j[a][1] - j[c][1], z * fit.size).applyEuler(back).normalize(), ang = (a, c) => Math.atan2(j[c][0] - j[a][0], j[c][1] - j[a][1]);
    let tilt = ang('neck', 'hip') * -1; tilt = Math.atan2(j.neck[0] - j.hip[0], j.hip[1] - j.neck[1]); flat = Math.abs(tilt) > 1.05; if (Math.abs(tilt) < .14) tilt = 0;
    if (tilt) { const q = Q().setFromAxisAngle(V(0, 0, 1).applyEuler(back), -tilt), h = b.Hips; h.quaternion.copy(h.parent.getWorldQuaternion(Q()).invert().multiply(q.multiply(h.getWorldQuaternion(Q())))); obj.updateMatrixWorld(true); }
    const front = Math.cos(yaw) > -.1, side = i => (front ? 1 - i : i); // the arm on screen left is the person's right arm when they face us
    const aa = [0, 1].map(i => ang('neck', 'e' + i)), la = [0, 1].map(i => ang('hip', 'k' + i)), calm = fit.arm[0] && fit.arm[1] && Math.abs(aa[0] + aa[1]) < .4 && Math.max(...aa.map(Math.abs)) < 1 && !flat;
    // Stick people have short legs forked either way: that is someone standing. Only real bends are copied.
    const fa = [0, 1].map(i => ang('hip', 'f' + i)), bend = i => Math.abs(Math.atan2(Math.sin(ang('k' + i, 'f' + i) - la[i]), Math.cos(ang('k' + i, 'f' + i) - la[i]))), stance = !flat && fit.leg[0] && fit.leg[1] && Math.sign(fa[0]) !== Math.sign(fa[1]) && Math.max(...fa.map(Math.abs)) < 1.35 && (Math.max(bend(0), bend(1)) < 1 || Math.max(...[0, 1].map(i => Math.hypot(j['f' + i][0] - j.hip[0], j['f' + i][1] - j.hip[1]))) < .37 * fit.size);
    const turned = Math.abs(yaw) > .45;
    for (const i of [0, 1]) {
      const s = side(i);
      if (fit.arm[i] && !calm) arms[s] = [dir('neck', 'e' + i, turned ? .02 : .05), dir('e' + i, 'h' + i, turned ? .02 : .07)]; else if (flat) arms[s] = [dir('neck', 'hip'), dir('neck', 'hip')];
      if (fit.leg[i] && stance) { const sp = Math.max(-.42, Math.min(.42, fa[i] * .5)); legs[s] = [0, 1].map(() => V(Math.sin(sp), -Math.cos(sp), 0).applyEuler(back)); } else if (fit.leg[i]) legs[s] = [dir('hip', 'k' + i), dir('k' + i, 'f' + i)]; else if (flat) legs[s] = [dir('neck', 'hip'), dir('neck', 'hip')];
    }
  } else if (p.lean || p.flat) { const h = p.flat ? b.Hips : b.Spine, q = Q().setFromAxisAngle(V(1, 0, 0), p.flat ? -Math.PI / 2 : p.lean); h.quaternion.copy(h.parent.getWorldQuaternion(Q()).invert().multiply(q.multiply(h.getWorldQuaternion(Q())))); obj.updateMatrixWorld(true); }
  if (p.flat && !drawn) { const r = new T.Euler(-Math.PI / 2, 0, 0); for (const l of [...arms, ...legs]) l.forEach(v => v.applyEuler(r)); }
  setLimbs(b, arms, legs);
  if (!flat) SIDE.forEach(([n], i) => { const f = b[n + 'Foot'], sh = legs[i][1]; if (sh.y < -.75) f.quaternion.copy(f.parent.getWorldQuaternion(Q()).invert().multiply(feet[i])); }); // feet flat on the floor
  obj.updateMatrixWorld(true); return up;
}
// Bend one arm so that the hand reaches a point given in world space. Returns where the hand ends up.
export function reach(obj, side, target) {
  const b = rig(obj), n = SIDE[side][0]; if (!b) return target; obj.updateMatrixWorld(true);
  const s = wp(b[n + 'Arm']), a = wp(b[n + 'ForeArm']).distanceTo(s), h = b[n + 'Hand'], c = wp(h).distanceTo(wp(b[n + 'ForeArm'])), to = target.clone().sub(s), d = Math.min(a + c - .004, Math.max(Math.abs(a - c) + .03, to.length())); to.normalize();
  const cos = (a * a + d * d - c * c) / (2 * a * d), q = Math.acos(Math.max(-1, Math.min(1, cos))), down = V(0, -1, 0).addScaledVector(to, to.y).normalize(), el = to.clone().multiplyScalar(Math.cos(q)).addScaledVector(down, Math.sin(q));
  aim(b[n + 'Arm'], b[n + 'ForeArm'], el); aim(b[n + 'ForeArm'], h, s.clone().addScaledVector(to, d).sub(wp(b[n + 'ForeArm']))); return palm(obj, side);
}
export function palm(obj, side) { const b = rig(obj), n = SIDE[side][0], h = wp(b[n + 'Hand']), e = wp(b[n + 'ForeArm']); return h.clone().add(h.clone().sub(e).normalize().multiplyScalar(.07)); }
export const foreArm = (obj, side) => { const b = rig(obj), n = SIDE[side][0]; return wp(b[n + 'Hand']).sub(wp(b[n + 'ForeArm'])).normalize(); };
export const handBone = (obj, side) => rig(obj)[SIDE[side][0] + 'Hand'];
export const hipHeight = obj => wp(rig(obj).Hips).y;

// How each prop sits in a hand: a = its long axis, g = where along it the hand goes, m = aim (points forward), up (blade up), hang (from its handle), cup (upright)
const HOLD = [[/pistol|crossbow|rifle|scattergun|flamethrower|launcher/, 'aim', 'z', .22], [/shovel|broom|spear|staff|polearm|naginata|rake|hoe|trekking|mop/, 'up', 'y', .55], [/sword|katana|knife|axe|hammer|dagger|torch|wrench|mace|club|flail/, 'up', 'y', .14], [/bow$|bow-and/, 'cup', 'y', .5], [/case|bag|lantern|basket|bucket|luggage|pail/, 'hang', 'y', .95], [/umbrella/, 'up', 'y', .1], [/guitar/, 'guitar', 'y', .5], [/balloon/, 'up', 'y', .02]];
export const holdOf = id => { const h = HOLD.find(h => h[0].test(id)); return h ? { m: h[1], a: h[2], g: h[3] } : { m: 'cup', a: 'y', g: .45 }; };

// Recolour painted models. People: the clothes on the upper body. Vehicles: the colour that covers the most bodywork.
export function tint(obj, color, person) {
  const want = {}; new T.Color(color).getHSL(want); const col = new T.Color(), h = {}, tally = new Map(); const list = [];
  obj.traverse(m => { if (m.isMesh && m.geometry.attributes.color) list.push(m); }); if (!list.length) return;
  const skin = c => { c.getHSL(h); return h.h > .015 && h.h < .11 && h.s > .18 && h.s < .75 && h.l > .16; };
  obj.updateMatrixWorld(true); const each = fn => { for (const m of list) { const sc = Math.pow(Math.abs(m.matrixWorld.determinant()), 2 / 3); const g = m.geometry, c = g.attributes.color, ix = g.index, n = ix ? ix.count : c.count, names = m.skeleton?.bones.map(b => b.name), J = g.attributes.skinIndex, W = g.attributes.skinWeight, p = g.attributes.position; for (let i = 0; i < n; i += 3) { const t = [0, 1, 2].map(k => (ix ? ix.getX(i + k) : i + k)); col.setRGB(c.getX(t[0]), c.getY(t[0]), c.getZ(t[0])); let bone = ''; if (names && J) { let best = 0, w = -1; for (let k = 0; k < 4; k++) { const v = W.getComponent(t[0], k); if (v > w) { w = v; best = J.getComponent(t[0], k); } } bone = names[best]; } const A = V().fromBufferAttribute(p, t[0]), B = V().fromBufferAttribute(p, t[1]).sub(A), C = V().fromBufferAttribute(p, t[2]).sub(A); fn(m, t, bone, B.cross(C).length() * (m.isSkinnedMesh ? 1 : sc)); } } };
  const key = () => { col.getHSL(h); return h.s < .12 ? 'g' + Math.round(h.l * 5) : Math.round(h.h * 18) % 18 + '|' + (h.l > .5 ? 1 : 0); }, top = /Spine|Shoulder|^(Left|Right)(Arm|ForeArm)$/;
  each((m, t, bone, a) => { if (person && (!top.test(bone) || skin(col))) return; if (!person) { col.getHSL(h); if (h.l < .035 || (h.s < .1 && h.l < .2)) return; if (h.s < .3 && h.l > .3 && h.h > .5 && h.h < .65) return; } const k = key(); tally.set(k, (tally.get(k) || 0) + a); });
  const best = [...tally].sort((a, b) => b[1] - a[1])[0]; if (!best) return; const mine = new Map();
  for (const m of list) { m.geometry = m.geometry.clone(); const c = m.geometry.attributes.color, n = new Float32Array(c.count * 3); for (let i = 0; i < c.count; i++) { n[i * 3] = c.getX(i); n[i * 3 + 1] = c.getY(i); n[i * 3 + 2] = c.getZ(i); } mine.set(m, n); }
  let ref = 0, cnt = 0; each((m, t, bone, a) => { if ((!person || top.test(bone)) && key() === best[0]) { ref += h.l * a; cnt += a; } }); ref = ref / cnt || .3;
  each((m, t, bone) => { if (person && (!top.test(bone) || skin(col))) return; if (key() !== best[0]) return; const l = h.l / ref; col.setHSL(want.h, want.s * .92, Math.max(.01, Math.min(.92, Math.max(.02, want.l) * (.35 + .65 * l)))); const n = mine.get(m); for (const v of t) { n[v * 3] = col.r; n[v * 3 + 1] = col.g; n[v * 3 + 2] = col.b; } });
  for (const [m, n] of mine) m.geometry.setAttribute('color', new T.BufferAttribute(n, 3));
}
