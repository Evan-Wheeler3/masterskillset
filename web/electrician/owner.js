// Mr. Crumbwick, the customer. He watches, waves and dances.
class Neighbour {
  constructor(scene) {
    this.light = null; this.root = new T.Group(); scene.add(this.root); this.build();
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
    this.eyes = [-1, 1].map(s => { const e = new T.Group(); e.position.set(s * .088, .05, .205); this.head.add(e); const w = P(e, 0, 0, 0, () => sp('#fff8e8', 0, 0, 0, .058, 1, 1.1, 1, { s: 20 })); w.children[0].material = dynMat('#fff', null, { vertexColors: true, emissive: '#4a4030' }); const q = P(e, 0, 0, 0, () => { sp('#6a9a3a', 0, 0, .046, .025, 1, 1, .5); sp('#120818', 0, 0, .055, .0145, 1, 1, .5); }); const lid = P(e, 0, 0, 0, () => put(new T.SphereGeometry(.064, 18, 10, 0, 6.3, 0, 1.45).scale(1, 1.1, 1.02), '#c98468', 0, 0, 0)); return { e, q, lid, s }; });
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
    this.root.position.copy(this.pos); this.root.rotation.y = this.yaw; 
  }
}
const angDiff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

