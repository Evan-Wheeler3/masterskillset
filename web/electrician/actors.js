// Everything that moves: Mr. Crumbwick, doors, the carousel, hands, traps, sparks; plus his pathfinding and senses.

// Build shapes with the world helpers but keep them as their own object.
function capture(light, fn, o = {}) {
  const keep = {}; for (const k of ['paint', 'metal']) { keep[k] = batches[k]; delete batches[k]; }
  fn(); const g = new T.Group();
  for (const k of ['paint', 'metal']) {
    const q = batches[k]; if (q) {
      const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(q.p, 3)); b.setAttribute('normal', new T.Float32BufferAttribute(q.n, 3)); b.setAttribute('color', new T.Float32BufferAttribute(q.c, 3)); b.setIndex(q.i);
      const m = new T.Mesh(b, dynMat('#fff', light, { vertexColors: true, roughness: k === 'metal' ? .35 : .7, noSpot: o.noSpot, metalness: k === 'metal' ? .3 : 0 })); m.castShadow = o.shadow !== false; m.receiveShadow = true; g.add(m);
    }
    delete batches[k]; if (keep[k]) batches[k] = keep[k];
  }
  return g;
}
const lightU = () => ({ value: V(.3, .25, .4) });

// ---------- the owner ----------
class Neighbour {
  constructor(scene) {
    this.light = lightU(); this.root = new T.Group(); scene.add(this.root); this.build();
    this.pos = V(-5.8, 0, 1.6); this.yaw = 0; this.phase = 0; this.speed = 0; this.state = 'patrol'; this.path = []; this.wait = 1; this.t = 0; this.sus = 0; this.look = 0; this.blink = 2; this.lost = 0; this.repath = 0; this.talk = 0; this.pose = {}; this.goal = null; this.stun = 0; this.enabled = true;
  }
  part(parent, x, y, z, fn) { const g = capture(this.light, fn); g.position.set(x, y, z); parent.add(g); return g; }
  build() {
    const skin = '#e0a184', robe = '#7d2f4a', robeD = '#5c1f3a', pj = '#8fc4c0', pjD = '#4f8f98', glove = '#f2c02e', boot = '#3a2c50', hair = '#efe6f0';
    const R = this.root, P = (p, x, y, z, f) => this.part(p, x, y, z, f);
    this.hips = P(R, 0, .94, 0, () => { sp(pj, 0, 0, 0, .23, 1.15, .8, .95); });
    this.spine = P(this.hips, 0, .05, 0, () => { // robe: pear-shaped lathe
      const pr = [[.05, -.42], [.42, -.42], [.44, -.36], [.4, -.1], [.41, .1], [.37, .3], [.29, .5], [.2, .64], [.1, .7]].map(p => new T.Vector2(...p));
      put(new T.LatheGeometry(new T.SplineCurve(pr).getPoints(26), 30).scale(1, 1, .9), robe, 0, 0, 0);
      put(new T.TorusGeometry(.405, .035, 8, 30).scale(1, .92, 1), robeD, 0, .02, 0, 1.57); for (const s of [-1, 1]) tube(robeD, [[s * .05, .03, .39], [s * .12, -.14, .42], [s * .1, -.32, .41]], .024);
      for (const s of [-1, 1]) tube('#a8466a', [[s * .13, .62, .12], [s * .14, .45, .26], [s * .07, .2, .36], [0, .04, .385]], .036);
      for (let i = 0; i < 4; i++) sp('#fff0d0', 0, .47 - i * .11, .27 + i * .032, .02); put(new T.SphereGeometry(.22, 18, 14).scale(.62, 1.35, .6), pj, 0, .32, .2);
      bx(robeD, .24, -.17, .31, .17, .18, .05, { ry: .6, r: .02 }); tube('#e8622e', [[.2, -.1, .34], [.22, 0, .37], [.27, -.02, .35]], .015);
    });
    this.neck = new T.Group(); this.neck.position.set(0, .66, .05); this.spine.add(this.neck);
    this.neckM = P(this.neck, 0, 0, 0, () => { cy(skin, 0, .05, .03, .085, .1, .2, { rx: .3 }); });
    this.head = new T.Group(); this.head.position.set(0, .3, .1); this.neck.add(this.head);
    // sculpted head
    const g = new T.SphereGeometry(.25, 56, 44), p = g.attributes.position, c = new Float32Array(p.count * 3), v = V(0, 0, 0), C = new T.Color();
    const bump = [[0, -.3, .13, .1, .085], [.14, -.07, .19, .09, .05], [-.14, -.07, .19, .09, .05], [0, .1, .24, .1, .03], [.09, .045, .24, .05, -.05], [-.09, .045, .24, .05, -.05], [.24, .1, .02, .12, -.03], [-.24, .1, .02, .12, -.03], [0, .3, -.05, .16, .05], [.17, -.25, .03, .1, .035], [-.17, -.25, .03, .1, .035]];
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); v.multiply(V(.86, 1.22, .98)); const n = v.clone().normalize();
      for (const [x, y, z, s, a] of bump) v.addScaledVector(n, a * Math.exp(-((v.x - x) ** 2 + (v.y - y) ** 2 + (v.z - z) ** 2) / (2 * s * s)));
      p.setXYZ(i, v.x, v.y, v.z); C.set(skin); const red = Math.exp(-((Math.abs(v.x) - .15) ** 2 + (v.y + .06) ** 2 + (v.z - .2) ** 2) / .006); C.lerp(new T.Color('#d9583f'), red * .6);
      const st = smooth(clamp((-v.y - .1) / .14, 0, 1)) * smooth(clamp((v.z + .05) / .15, 0, 1)); C.lerp(new T.Color('#8a6a86'), st * .55); C.toArray(c, i * 3);
    }
    g.setAttribute('color', new T.BufferAttribute(c, 3)); g.computeVertexNormals();
    const hm = new T.Mesh(g, dynMat('#fff', this.light, { vertexColors: true, roughness: .6 })); hm.castShadow = true; this.head.add(hm);
    P(this.head, 0, 0, 0, () => {
      put(new T.SphereGeometry(.075, 20, 16).scale(1, 1.25, 1.2), '#d97a5f', 0, -.055, .315, .35); sp('#d97a5f', .05, -.08, .29, .042); sp('#d97a5f', -.05, -.08, .29, .042); // nose
      for (const s of [-1, 1]) { sp(skin, s * .235, -.02, .0, .075, .45, 1.15, .9); sp('#c47a62', s * .252, -.02, .015, .045, .4, 1.1, .8); put(lumpy(.115, s + 3), hair, s * .2, .1, -.08); put(lumpy(.1, s + 8), hair, s * .225, .0, -.11); put(lumpy(.085, s + 5), hair, s * .22, .2, -.07, 0, 0, s * .5); }
      for (let i = 0; i < 4; i++) tube(hair, [[(i - 1.5) * .03, .34, -.02], [(i - 1.5) * .05, .42, .02], [(i - 1.5) * .11, .46 + (i % 2) * .04, .08]], .009, { n: 8 });
      put(lumpy(.12, 9), hair, 0, .02, -.2);
    });
    this.eyes = [-1, 1].map(s => { const e = new T.Group(); e.position.set(s * .088, .05, .205); this.head.add(e); const w = P(e, 0, 0, 0, () => sp('#fff8e8', 0, 0, 0, .058, 1, 1.1, 1, { s: 20 })); w.children[0].material.emissive = new T.Color('#4a4030'); const q = P(e, 0, 0, 0, () => { sp('#6a9a3a', 0, 0, .046, .025, 1, 1, .5); sp('#120818', 0, 0, .055, .0145, 1, 1, .5); }); const lid = P(e, 0, 0, 0, () => put(new T.SphereGeometry(.064, 18, 10, 0, 6.3, 0, 1.45).scale(1, 1.1, 1.02), '#c98468', 0, 0, 0)); return { e, q, lid, s }; });
    this.brows = [-1, 1].map(s => P(this.head, s * .085, .135, .262, () => { put(new T.CapsuleGeometry(.027, .1, 4, 10), '#d9cfe0', 0, 0, 0, 0, 0, 1.57); for (let i = 0; i < 4; i++) tube('#efe6f0', [[s * (i * .025 - .03), 0, .01], [s * (i * .032 - .02), .04, .02]], .008, { n: 3 }); }));
    this.mouth = P(this.head, 0, -.19, .235, () => { sp('#3a0f24', 0, 0, 0, .075, 1.25, .55, .45, { s: 20 }); for (let i = -2; i < 3; i++) bx('#f4e6b8', i * .03, .017, .026 - Math.abs(i) * .005, .026, .03 + (i % 2) * .008, .014, { r: .006 }); });
    // arms and legs
    this.arms = [-1, 1].map(s => {
      const u = P(this.spine, s * .28, .5, .02, () => { sp(robe, 0, 0, 0, .115); cy(robe, 0, -.17, 0, .1, .095, .36, { s: 14 }); });
      const l = P(u, 0, -.36, 0, () => { sp(robe, 0, 0, 0, .095); cy(robe, 0, -.11, 0, .095, .13, .24, { s: 16 }); put(new T.TorusGeometry(.12, .022, 8, 18), '#a8466a', 0, -.23, 0, 1.57); cy(pj, 0, -.26, 0, .055, .055, .14); });
      const h = P(l, 0, -.33, 0, () => { cy(glove, 0, -.01, 0, .075, .1, .12); put(new T.TorusGeometry(.1, .014, 6, 16), '#c9931a', 0, .05, 0, 1.57); sp(glove, 0, -.13, .01, .088, 1, 1.15, .65); });
      const f = []; for (let i = 0; i < 4; i++) { const a = P(h, (i - 1.5) * .042, -.2, .01, () => { put(new T.CapsuleGeometry(.0235, .06, 4, 10), glove, 0, -.035, 0); }); const b = P(a, 0, -.078, 0, () => put(new T.CapsuleGeometry(.021, .055, 4, 10), glove, 0, -.03, 0)); f.push([a, b]); }
      const th = P(h, -s * .08, -.1, .03, () => put(new T.CapsuleGeometry(.026, .08, 4, 10), glove, 0, -.04, 0)); th.rotation.z = -s * .7;
      return { u, l, h, f, s };
    });
    this.legs = [-1, 1].map(s => {
      const u = P(this.hips, s * .13, -.03, 0, () => { cy(pj, 0, -.2, 0, .115, .095, .44); for (let i = 0; i < 4; i++) put(new T.TorusGeometry(.103 - i * .004, .011, 5, 18), pjD, 0, -.08 - i * .1, 0, 1.57); });
      const l = P(u, 0, -.42, 0, () => { sp(pj, 0, 0, 0, .092); cy(pj, 0, -.1, 0, .09, .1, .22); put(new T.TorusGeometry(.095, .011, 5, 18), pjD, 0, -.09, 0, 1.57); cy(boot, 0, -.29, 0, .115, .095, .24); put(new T.TorusGeometry(.115, .02, 6, 18), '#c2483c', 0, -.17, 0, 1.57); });
      const f = P(l, 0, -.42, 0, () => { sp(boot, 0, 0, .06, .115, .9, .72, 1.75); bx('#c2483c', 0, -.065, .06, .19, .035, .37, { r: .017 }); }); return { u, l, f, s };
    });
    this.root.scale.setScalar(.98);
  }
  // Sets every joint for this frame from speed and mood.
  animate(dt, t, headTo) {
    const k = 1 - Math.exp(-dt * 10), mood = this.state, run = clamp((this.speed - 1.6) / 2, 0, 1), mv = clamp(this.speed / 1.2, 0, 1); this.phase += dt * (this.speed * lerp(3.7, 3.0, run)); const f = this.phase, S = Math.sin, Co = Math.cos;
    const q = this.pose, to = (n, v) => (q[n] = lerp(q[n] ?? v, v, k));
    const A = lerp(.5, .95, run) * mv, stun = mood === 'stun', grab = mood === 'grab', dance = mood === 'joy';
    this.hips.position.y = .94 - mv * .03 + Math.abs(S(f)) * lerp(.045, .1, run) * mv - to('dip', stun ? .12 : 0) + (dance ? Math.abs(S(t * 5)) * .06 : 0) + S(t * 1.7) * .006; this.hips.rotation.y = S(f) * .16 * mv; this.hips.rotation.z = Co(f) * .05 * mv + (dance ? S(t * 5) * .12 : 0);
    this.spine.rotation.x = to('lean', grab ? .35 : mood === 'chase' ? .38 : mood === 'search' || mood === 'investigate' ? .3 : stun ? .2 : dance ? 0 : .17) + S(t * 1.7) * .015; this.spine.rotation.y = -S(f) * .25 * mv; this.spine.rotation.z = -this.hips.rotation.z + (stun ? S(t * 6) * .12 : 0);
    this.legs.forEach((L, i) => { const a = f + i * Math.PI; L.u.rotation.x = -S(a) * A - .06; L.l.rotation.x = Math.max(0, Co(a + .5)) * lerp(.8, 1.5, run) * mv + .08; L.f.rotation.x = clamp(S(a) * .35, -.3, .4) * mv - .02; });
    const reach = to('reach', grab ? 1.55 : mood === 'chase' ? 1.25 : 0), scratch = to('scr', mood === 'patrol' && this.speed < .1 && this.act === 1 ? 1 : 0), chin = to('chin', mood === 'patrol' && this.speed < .1 && this.act === 2 ? 1 : 0);
    this.arms.forEach((L, i) => {
      const a = f + (1 - i) * Math.PI, me = i === 1 ? 1 : 0; const sw = -S(a) * .55 * mv * (1 - reach * .5);
      L.u.rotation.x = sw - reach - (scratch * 2.3 + chin * 1.0) * me - (stun ? .9 : 0) - (dance ? 2.6 + S(t * 5 + i * 2) * .3 : 0) + S(t * 1.3 + i) * .03 + (grab ? S(t * 22 + i) * .04 : 0); L.u.rotation.z = L.s * (.16 + reach * .12 + (dance ? .3 : 0) + (stun ? .3 : 0) - (scratch * .1 + chin * .35) * me);
      L.l.rotation.x = -.35 - .35 * mv + reach * .35 - (scratch * 1.7 + chin * 1.75) * me - (stun ? 1.7 : 0); L.h.rotation.x = -reach * .7 + scratch * S(t * 14) * .3 * me; L.h.rotation.z = 0;
      L.f.forEach(([x, y], j) => { const c = (reach > .4 ? .15 + .3 * S(t * 11 + j * 1.3 + i) : .5) + (dance ? -.4 : 0); x.rotation.x = -c; y.rotation.x = -c * 1.3; });
    });
    // head: look at the target, else sweep
    let hy = S(t * .7) * .25 + (this.speed < .1 ? S(t * .9 + 1) * .55 : 0), hx = .05; if (headTo) { const d = headTo.clone().sub(this.pos); hy = clamp(angDiff(Math.atan2(d.x, d.z), this.yaw), -1.1, 1.1); hx = clamp(-Math.atan2(d.y - 1.9, Math.hypot(d.x, d.z)), -.5, .6); }
    this.neck.rotation.y = to('hy', hy) * .5; this.head.rotation.y = q.hy * .5; this.neck.rotation.x = to('hx', hx) - this.spine.rotation.x * .9; this.head.rotation.z = to('hz', scratch * .2 + (stun ? S(t * 5) * .3 : 0) + (this.sus > .25 && mood !== 'chase' ? .28 : 0));
    const angry = mood === 'chase' || grab ? 1 : this.sus > .25 ? .5 : 0, happy = dance ? 1 : 0; to('ang', angry); to('op', grab ? 1.9 : this.talk > 0 ? .7 + Math.abs(S(t * 13)) * .9 : mood === 'chase' ? 1.25 + S(t * 9) * .2 : dance ? 1.2 : .28); this.talk -= dt;
    this.brows.forEach((b, i) => { const s = i ? 1 : -1; b.rotation.z = s * (q.ang * .5 - .1 - happy * .35 + (this.sus > .25 && i && mood !== 'chase' ? -.45 : 0)); b.position.y = .135 - q.ang * .022 + happy * .03; });
    this.mouth.scale.set(1 + happy * .3, q.op, 1); this.mouth.position.y = -.185 - (q.op - 1) * .012;
    this.blink -= dt; if (this.blink < -.12) this.blink = 1.5 + Math.random() * 3; const cl = this.blink < 0 ? 1 : 0; this.eyes.forEach(E => { E.lid.rotation.x = cl ? 1.0 : stun ? .5 : -.35 - q.ang * .5; E.q.rotation.y = clamp(q.hy * .4, -.4, .4) + (stun ? S(t * 8) * .5 * E.s : 0); E.q.rotation.x = clamp(q.hx * .4, -.3, .3); });
    this.root.position.copy(this.pos); this.root.rotation.y = this.yaw; lightAt(this.pos, this.light.value);
  }
}
const angDiff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

// ---------- pathfinding over a grid found by flooding the house ----------
const NAV = { n: [], map: new Map(), c: .36 };
function buildNav() {
  const c = NAV.c, key = (i, j, y) => (i + 60) * 1e5 + (j + 60) * 1e2 + Math.round((y + 5) * 4), q = [];
  const add = (i, j, y) => { const k = key(i, j, y); let id = NAV.map.get(k); if (id === undefined) { id = NAV.n.length; NAV.map.set(k, id); NAV.n.push({ i, j, x: i * c, z: j * c, y, l: [], g: 0, f: 0, p: -1, s: 0 }); q.push(id); } return id; };
  add(0, 30, YARD);
  while (q.length) {
    const id = q.pop(), a = NAV.n[id], ok = {};
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const x = a.x + dx * c, z = a.z + dz * c; if (Math.abs(x) > 14.5 || z < -11.5 || z > 15.3) continue; if (dx && dz && !(ok[dx + ',0'] && ok['0,' + dz])) continue;
      const y = floorY(x, a.y, z); if (y < a.y - .65 || blocked(x, y, z, .31, 1.75)) continue; ok[dx + ',' + dz] = 1; a.l.push(add(a.i + dx, a.j + dz, y));
    }
  }
}
function navNear(p) { let b = -1, bd = 1e9; const ci = Math.round(p.x / NAV.c), cj = Math.round(p.z / NAV.c); for (let i = 0; i < NAV.n.length; i++) { const n = NAV.n[i]; if (Math.abs(n.i - ci) > 6 || Math.abs(n.j - cj) > 6) continue; const d = (n.x - p.x) ** 2 + (n.z - p.z) ** 2 + (n.y - p.y) ** 2 * 6; if (d < bd) { bd = d; b = i; } } return b; }
let stamp = 0;
function findPath(from, to) {
  const s = navNear(from), e = navNear(to); if (s < 0 || e < 0) return []; stamp += 2; const N = NAV.n, E = N[e], H = n => Math.hypot(n.x - E.x, n.z - E.z, n.y - E.y), h = [];
  const push = i => { h.push(i); let c = h.length - 1; while (c) { const p = c - 1 >> 1; if (N[h[p]].f <= N[h[c]].f) break;[h[p], h[c]] = [h[c], h[p]]; c = p; } };
  const pop = () => { const r = h[0], l = h.pop(); if (h.length) { h[0] = l; let c = 0; for (; ;) { let m = 2 * c + 1; if (m >= h.length) break; if (m + 1 < h.length && N[h[m + 1]].f < N[h[m]].f) m++; if (N[h[c]].f <= N[h[m]].f) break;[h[m], h[c]] = [h[c], h[m]]; c = m; } } return r; };
  N[s].g = 0; N[s].f = H(N[s]); N[s].p = -1; N[s].s = stamp; push(s);
  while (h.length) { const i = pop(), n = N[i]; if (i === e) break; if (n.s === stamp + 1) continue; n.s = stamp + 1; for (const j of n.l) { const m = N[j]; if (m.s === stamp + 1) continue; const g = n.g + Math.hypot(m.x - n.x, m.z - n.z, m.y - n.y); if (m.s !== stamp || g < m.g) { m.g = g; m.f = g + H(m); m.p = i; m.s = stamp; push(j); } } }
  if (N[e].s < stamp) return []; const r = []; for (let i = e; i >= 0; i = N[i].p) r.push(V(N[i].x, N[i].y, N[i].z)); return r.reverse();
}

// ---------- doors ----------
function makeDoors(scene) {
  const add = (ax, c, atp, y, w, h, col, o = {}) => {
    const light = lightU(), g = capture(light, () => { bx(col, w / 2, h / 2, 0, w - .03, h - .03, .07, { rz: .008, r: .02 }); const d = new T.Color(col).multiplyScalar(.7); for (const [yy, hh] of [[.28, .38], [.72, .36]]) for (const s of [-1, 1]) { bx(d, w / 2 + s * w * .22, h * yy, 0, w * .34, h * hh, .085, { r: .015, rz: s * .03 }); } for (const s of [-1, 1]) { sp('#e8b23a', w - .14, h * .47, s * .085, .05); cy('#e8b23a', w - .14, h * .47, s * .05, .02, .02, .06, { rx: 1.57, s: 8 }); } if (o.lock) { for (let i = 0; i < 3; i++) bx('#8a5535', w / 2, .5 + i * .65, .06, w + .1, .18, .05, { rz: [-.2, .16, -.1][i] }); bx('#4a4060', w - .16, h * .62, .07, .2, .3, .08); } });
    const p = new T.Group(); p.position.set(ax === 'x' ? atp - w / 2 : c, y, ax === 'x' ? c : atp + w / 2); const base = ax === 'x' ? 0 : Math.PI / 2; p.rotation.y = base; p.add(g); scene.add(p);
    const b = ax === 'x' ? [atp - w / 2, y, c - .06, atp + w / 2, y + h, c + .06] : [c - .06, y, atp - w / 2, c + .06, y + h, atp + w / 2];
    const d = { ax, p, base, a: 0, to: 0, open: false, b, c: V((b[0] + b[3]) / 2, y + 1.1, (b[2] + b[5]) / 2), light, lock: !!o.lock, name: o.name || 'door' }; doors.push(d); return d;
  };
  add('x', 7, 0, 0, 1.4, 2.45, '#c2483c', { name: 'front door' }); add('x', -7, 4.5, 0, 1.25, 2.35, '#3d7a5a', { name: 'back door' }); add('z', -2.5, 3.5, 0, 1.25, 2.35, '#d98a4a'); add('z', 2.5, 3.5, 0, 1.25, 2.35, '#d98a4a'); add('z', -2.5, -5.75, 0, 1.25, 2.35, '#4a5b9e'); add('z', 2.5, -3, 0, 1.25, 2.35, '#5aa3a0');
  const basement = add('z', 7.3, -.72, 0, 1.05, 2.35, '#8f3b38', { lock: 1, name: 'basement door' });
  add('z', -2.5, 3.5, UP, 1.25, 2.35, '#a45a86'); add('z', -2.5, -5.75, UP, 1.25, 2.35, '#5aa3c9'); add('z', 2.5, 3.5, UP, 1.25, 2.35, '#e8b23a'); add('z', 2.5, -4, UP, 1.25, 2.35, '#6b4a9a');
  for (const i of [2, 5, 7]) { doors[i].open = true; doors[i].to = doors[i].a = 1.75; doors[i].p.rotation.y = doors[i].base + 1.75; } return basement;
}
let shut = []; const refreshShut = () => { shut = doors.filter(d => !d.open).map(d => d.b); };
function setDoor(d, open, from) { d.open = open; if (open) { const s = d.ax === 'x' ? from.z - d.c.z : from.x - d.c.x; d.to = (s > 0 ? 1 : -1) * 1.75; } else d.to = 0; refreshShut(); }

// ---------- carousel ----------
function makeCarousel(scene) {
  const light = lightU(), g = new T.Group(); g.position.set(-2, DOWN, .4); scene.add(g);
  const still = capture(light, () => { cy('#5c1f3a', 0, .12, 0, 2.5, 2.6, .24, { s: 48 }); }); g.add(still);
  const spin = new T.Group(); g.add(spin);
  spin.add(capture(light, () => {
    cy('#d98a4a', 0, .27, 0, 2.4, 2.4, .08, { s: 48 }); cy('#f0d9b0', 0, 1.6, 0, .42, .55, 2.6, { s: 10 }); for (let i = 0; i < 10; i++) { const a = i * .6283; bx(i % 2 ? '#c2483c' : '#e8b23a', Math.sin(a) * .5, 1.6, Math.cos(a) * .5, .2, 2.1, .04, { ry: a }); }
    for (let i = 0; i < 16; i++) { const s = new T.ConeGeometry(2.65, .85, 6, 1, false, i * Math.PI / 8, Math.PI / 8); put(s, i % 2 ? '#c2483c' : '#fff0d0', 0, 3.15, 0); const a = (i + .5) * Math.PI / 8; bx(i % 2 ? '#fff0d0' : '#c2483c', Math.sin(a) * 2.58, 2.6, Math.cos(a) * 2.58, 1.03, .34, .06, { ry: a }); sp('#e8b23a', Math.sin(a) * 2.6, 2.4, Math.cos(a) * 2.6, .07); }
    sp('#e8b23a', 0, 3.65, 0, .16);
  }));
  const horses = []; const cols = [['#fff0d0', '#c2483c'], ['#a45a86', '#e8b23a'], ['#5aa3c9', '#fff0d0'], ['#e8b23a', '#4a5b9e'], ['#4f8f98', '#e8622e'], ['#d9845a', '#6b4a9a']];
  cols.forEach(([c, d], i) => { const a = i * Math.PI / 3, h = capture(light, () => { cy('#e8b23a', 0, .5, 0, .03, .03, 2.4, { s: 10 }); sp(c, 0, 0, 0, .23, .85, .9, 1.65, { s: 20 }); sp(c, 0, .28, .38, .14, .8, 1.9, .9, { rx: .45 }); sp(c, 0, .5, .56, .12, .8, .85, 1.55, { rx: .4 }); for (const s of [-1, 1]) { sp(c, s * .05, .63, .47, .04, .6, 1.6, .5); sp('#120818', s * .085, .54, .56, .018); tube(c, [[s * .11, -.1, .28], [s * .12, -.3, .42], [s * .12, -.38, .28]], .05, { n: 8 }); tube(c, [[s * .11, -.1, -.28], [s * .12, -.32, -.38], [s * .12, -.5, -.5]], .05, { n: 8 }); } for (let k = 0; k < 5; k++) sp(d, 0, .6 - k * .11, .4 - k * .06, .07, .6); tube(d, [[0, .08, -.36], [0, .15, -.55], [0, -.2, -.62]], .06, { n: 8 }); bx(d, 0, .19, -.02, .34, .1, .36, { r: .05 }); }); h.position.set(Math.sin(a) * 1.65, 1.15, Math.cos(a) * 1.65); h.rotation.y = a + Math.PI / 2; spin.add(h); horses.push(h); });
  const bm = new T.MeshBasicMaterial({ color: '#3a2a30' }), bulbs = new T.InstancedMesh(new T.SphereGeometry(.05, 10, 8), bm, 48), o = new T.Object3D(); for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2; o.position.set(Math.sin(a) * 2.63, i % 2 ? 2.78 : 2.46, Math.cos(a) * 2.63); o.updateMatrix(); bulbs.setMatrixAt(i, o.matrix); } spin.add(bulbs);
  let v = 0; return { g, update(dt, t, on) { v = lerp(v, on ? .55 : 0, 1 - Math.exp(-dt * .5)); spin.rotation.y += v * dt; if (g.visible) { horses.forEach((h, i) => h.position.y = 1.15 + Math.sin(spin.rotation.y * 3 + i * 2.1) * .2 * Math.min(1, v * 3)); bm.color.setRGB(on ? 2 : .05, on ? 1.35 + .5 * Math.sin(t * 9) : .03, on ? .6 : .04); lightAt(V(-2, DOWN, 3.6), light.value); if (on) light.value.multiplyScalar(1.2); } } };
}

// ---------- the electrician's hands ----------
function makeHands(cam) {
  const light = lightU(), root = new T.Group(); cam.add(root); const G = '#3f78a8', G2 = '#2c5578', SL = '#e8622e';
  const hand = (s) => { // gripping hand; the grip axis runs along -z
    cy(SL, 0, -.025, .25, .085, .056, .34, { rx: 1.77, s: 18 }); put(new T.TorusGeometry(.057, .012, 8, 18), '#f0d9b0', 0, .005, .088, .2); sp(G, 0, -.005, .02, .052, 1.05, .8, 1.25);
    for (let i = 0; i < 4; i++) tube(i % 2 ? G : '#4685b6', [[s * .035, .0, -.035 + i * .023], [s * .05, .036, -.04 + i * .023], [s * .015, .062, -.042 + i * .023], [-s * .02, .045, -.04 + i * .023]], .0125, { n: 10 }); tube(G2, [[-s * .035, .005, .02], [-s * .05, .035, -.01], [-s * .028, .056, -.045]], .014, { n: 8 });
  };
  const L = capture(light, () => { hand(-1); at(0, .032, -.03, 0, () => { cy('#e8b23a', 0, 0, 0, .021, .021, .2, { rx: 1.57 }); cy('#2c2350', 0, 0, -.14, .042, .024, .08, { rx: -1.57, s: 20 }); bx('#c2483c', 0, .022, .02, .012, .01, .03); }); }, { shadow: false, noSpot: true });
  const lens = new T.Mesh(new T.CircleGeometry(.037, 20).rotateY(Math.PI), new T.MeshBasicMaterial({ color: '#fff2c8' })); lens.position.set(0, .032, -.182); L.add(lens);
  const R = capture(light, () => { hand(1); at(0, .032, -.04, 0, () => { cy('#c2483c', 0, 0, .01, .021, .018, .12, { rx: 1.57, s: 8 }); cy('#e8b23a', 0, 0, -.055, .016, .02, .02, { rx: 1.57 }); cy('#c4d0da', 0, 0, -.14, .0065, .0065, .16, { rx: 1.57, m: 'metal', s: 8 }); bx('#c4d0da', 0, 0, -.225, .017, .004, .025, { r: .002, m: 'metal' }); }); }, { shadow: false, noSpot: true });
  root.add(L, R); const rest = [V(-.27, -.235, -.46), V(.27, -.235, -.46)]; let use = 0, sway = V(0, 0, 0);
  return { root, light, L, lens, poke() { use = 1; }, update(dt, t, sp, ph, dx, dy, crouch, on, aspect) {
      use = Math.max(0, use - dt * 2.4); const u = Math.sin(use * Math.PI); sway.x = lerp(sway.x, clamp(dx * -.004, -.05, .05), .15); sway.y = lerp(sway.y, clamp(dy * .004, -.05, .05), .15); const b = clamp(sp / 3, 0, 1.4); [L, R].forEach((h, i) => { const s = i ? 1 : -1; h.position.copy(rest[i]); h.position.x = h.position.x * clamp(aspect / .85, .58, 1) + sway.x + Math.cos(ph) * .012 * b; h.position.y += sway.y - Math.abs(Math.sin(ph)) * .02 * b + Math.sin(t * 1.6 + i) * .004 - crouch * .015; h.rotation.set(.1 + sway.y * 2, s * .14 + sway.x * 3, s * -.12); });
      R.position.z -= u * .2; R.position.x -= u * .15; R.position.y += u * .1; R.rotation.z += Math.sin(use * 24) * .5 * u; lens.visible = on; } };
}

// ---------- traps, bulbs, sparks ----------
function makeTrap(scene, p) { const light = lightU(), g = capture(light, () => { cy('#4a4060', 0, .03, 0, .1, .1, .03); for (const s of [-1, 1]) { put(new T.TorusGeometry(.3, .02, 8, 20, Math.PI), '#7f8fa0', 0, .05, 0, -1.57 + s * .35, 0, s > 0 ? 0 : Math.PI, 'metal'); for (let i = 0; i < 7; i++) { const a = (i + .5) / 7 * Math.PI; put(new T.ConeGeometry(.025, .09, 6), '#c4d0da', Math.cos(a) * .29, .1, -s * Math.sin(a) * .27, 0, 0, 0, 'metal'); } } bx('#c2483c', 0, .055, 0, .14, .02, .14); }); g.position.copy(p); scene.add(g); lightAt(p, light.value); return { g, p: p.clone(), armed: true }; }
function makeSparks(scene) {
  const N = 260, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), vel = [], life = new Float32Array(N); for (let i = 0; i < N; i++) { vel.push(V(0, 0, 0)); pos[i * 3 + 1] = -50; } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3));
  const m = new T.Points(g, new T.PointsMaterial({ size: .05, vertexColors: true, blending: T.AdditiveBlending, transparent: true, depthWrite: false, map: glowTex() })); m.frustumCulled = false; scene.add(m); let k = 0;
  return { burst(p, n, s = 2) { for (let i = 0; i < n; i++) { k = (k + 1) % N; pos.set([p.x, p.y, p.z], k * 3); vel[k].set((Math.random() - .5) * s, Math.random() * s * .8, (Math.random() - .5) * s); life[k] = .4 + Math.random() * .5; } }, update(dt) { for (let i = 0; i < N; i++) if (life[i] > 0) { life[i] -= dt; vel[i].y -= 7 * dt; for (let a = 0; a < 3; a++) pos[i * 3 + a] += vel[i].getComponent(a) * dt; const f = Math.max(0, life[i]) * 4; col.set([f * 1.2, f * .8, f * .35], i * 3); if (life[i] <= 0) pos[i * 3 + 1] = -50; } g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true; } };
}
let glowT; function glowTex() { if (glowT) return glowT; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return glowT = new T.CanvasTexture(c); }
function makeMotes(scene) {
  const N = 300, p = new Float32Array(N * 3); for (let i = 0; i < N; i++) p.set([Math.random() * 14, Math.random() * 6, Math.random() * 14], i * 3); const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); const m = new T.Points(g, new T.PointsMaterial({ size: .035, color: '#ffcf9a', transparent: true, opacity: .4, depthWrite: false, map: glowTex(), blending: T.AdditiveBlending })); m.frustumCulled = false; scene.add(m);
  return (dt, t, c) => { for (let i = 0; i < N; i++) { p[i * 3] += Math.sin(t * .4 + i) * dt * .12; p[i * 3 + 1] -= dt * .06; p[i * 3 + 2] += Math.cos(t * .3 + i) * dt * .12; const w = (a, o, s) => { p[i * 3 + a] = o + ((p[i * 3 + a] - o + s / 2) % s + s) % s - s / 2; }; w(0, c.x, 14); w(1, c.y, 6); w(2, c.z, 14); } g.attributes.position.needsUpdate = true; };
}
function makeBulbs(scene) { // lamp bulbs and their glow
  return LAMPS.slice(0, 15).map((l, i) => { if (i === 11) return null; const m = new T.Mesh(new T.SphereGeometry(i > 12 ? .16 : .085, 14, 10), new T.MeshBasicMaterial({ color: '#443' })); m.position.set(...l.p); scene.add(m); const s = new T.Sprite(new T.SpriteMaterial({ map: glowTex(), color: new T.Color(...l.c), transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false })); s.position.copy(m.position); s.scale.setScalar(i > 12 ? 4 : 1.5); scene.add(s); return { m, s, l }; });
}
