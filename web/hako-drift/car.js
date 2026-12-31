// Boxy old coupes and sedans built from numbers: a lofted body, a tapered cabin, round lamps and box flares.
import * as THREE from 'three';
import { canvasTex, glowTex } from './render.js';
export const PAINTS = [['Silver rain', 0xb9c2cc], ['Safari orange', 0xff5a12], ['Midnight teal', 0x0c6f78], ['Pearl white', 0xf0ece0], ['Wine red', 0x9c1024], ['Violet', 0x5b2fc0], ['Black', 0x14151a], ['Lime', 0x9ddb1c]];
const SPECS = {
  hako: { L: 2.16, w: .84, hood: .82, belt: .93, deck: .93, roof: 1.36, cab: [.62, .06, -.82, -1.42], lamps: 'four', tail: 'round', lip: .1, wing: .05 },
  five: { L: 2.02, w: .79, hood: .86, belt: .93, deck: .92, roof: 1.41, cab: [.72, .3, -.78, -1.12], lamps: 'four', tail: 'tri', lip: .06, wing: 0, posts: 1 },
  iron: { L: 2.2, w: .86, hood: .78, belt: .9, deck: .95, roof: 1.33, cab: [.72, -.06, -.84, -1.3], lamps: 'slit', tail: 'bar', lip: .12, wing: .16 },
};
class B {   // triangles with flat normals
  constructor() { this.p = []; this.u = []; }
  q(a, b, c, d, uv) { this.p.push(...a, ...b, ...c, ...a, ...c, ...d); const t = uv || [0, 0, 1, 0, 1, 1, 0, 1]; this.u.push(t[0], t[1], t[2], t[3], t[4], t[5], t[0], t[1], t[4], t[5], t[6], t[7]); }
  box(x0, x1, y0, y1, z0, z1) { const v = (a, b, c) => [a ? x1 : x0, b ? y1 : y0, c ? z1 : z0]; this.q(v(0, 0, 1), v(1, 0, 1), v(1, 1, 1), v(0, 1, 1)); this.q(v(1, 0, 0), v(0, 0, 0), v(0, 1, 0), v(1, 1, 0)); this.q(v(1, 0, 1), v(1, 0, 0), v(1, 1, 0), v(1, 1, 1)); this.q(v(0, 0, 0), v(0, 0, 1), v(0, 1, 1), v(0, 1, 0)); this.q(v(0, 1, 1), v(1, 1, 1), v(1, 1, 0), v(0, 1, 0)); this.q(v(0, 0, 0), v(1, 0, 0), v(1, 0, 1), v(0, 0, 1)); }
  disc(x, y, z, r, dir, n = 12) { for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832; const P = t => [x + Math.cos(t) * r * dir, y + Math.sin(t) * r, z]; this.p.push(x, y, z, ...P(a), ...P(b)); this.u.push(.5, .5, .5, .5, .5, .5); } }
  mesh(m) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.computeVertexNormals(); return new THREE.Mesh(g, m); }
}
let shared;
function common() {
  if (shared) return shared;
  const wheel = canvasTex(64, 64, g => { g.fillStyle = '#060607'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#c9ccd2'; g.beginPath(); g.arc(32, 32, 23, 0, 7); g.fill(); g.fillStyle = '#17181c'; g.beginPath(); g.arc(32, 32, 20, 0, 7); g.fill(); g.strokeStyle = '#a9adb6'; g.lineWidth = 5; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(32, 32); g.lineTo(32 + 21 * Math.cos(i * Math.PI / 4), 32 + 21 * Math.sin(i * Math.PI / 4)); g.stroke(); } g.fillStyle = '#dfe2e8'; g.beginPath(); g.arc(32, 32, 6, 0, 7); g.fill(); });
  const plate = canvasTex(128, 64, g => { g.fillStyle = '#e9e6da'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#12543a'; g.font = '700 15px "Dela Gothic One",sans-serif'; g.textAlign = 'center'; g.fillText('新宿 33', 64, 19); g.font = '700 34px "Dela Gothic One",sans-serif'; g.fillText('86-10', 64, 53); });
  const S = o => new THREE.MeshStandardMaterial(o), lit = (c, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });
  const tyre = new THREE.CylinderGeometry(.315, .315, .24, 18); tyre.rotateZ(Math.PI / 2);
  return shared = { glow: glowTex(), tyre, wheel: S({ map: wheel, roughness: .35, metalness: .3 }), rubber: S({ color: 0x0a0a0b, roughness: .8 }), dark: S({ color: 0x08080a, roughness: .55 }), glass: S({ color: 0x05070c, roughness: .06, metalness: .55, side: 2 }), chrome: S({ color: 0xd8dde4, roughness: .16, metalness: 1 }), plate: new THREE.MeshBasicMaterial({ map: plate, color: 0x8a8a8a }), head: lit(0xfff0cc, 3), amber: lit(0xff8a10, .9), lit };
}
export function buildCar(id, paint, o = {}) {
  const C = common(), s = SPECS[id] || SPECS.hako, root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const paintM = new THREE.MeshStandardMaterial({ color: paint, roughness: .24, metalness: .38 }), tailM = C.lit(0xff1408, 1.1);
  const P = new B(), G = new B(), D = new B(), K = new B(), H = new B(), T = new B(), N = new B(), A = new B(), { L, w } = s, taxi = o.taxi;
  // body: cross-sections from nose to tail
  const st = [[L, w * .93, .3, s.hood - .1], [L - .05, w * .96, .22, s.hood - .02], [L - .5, w, .2, s.hood + .02], [s.cab[0] + .06, w, .2, s.belt - .02], [s.cab[0] - .1, w, .2, s.belt], [-.7, w, .2, s.belt], [-1.0, w * 1.02, .2, s.belt + .02], [s.cab[3] - .04, w * 1.02, .2, s.deck], [-L + .1, w * .97, .24, s.deck - .03], [-L, w * .93, .34, s.deck - .1]];
  const sec = ([z, hw, y0, y1]) => { const h = y1 - y0, r = [[hw * .9, y0], [hw * .99, y0 + .1], [hw, y0 + h * .6], [hw * .975, y0 + h * .68], [hw * .95, y1 - .05], [hw * .88, y1]]; return [...r.map(([x, y]) => [x, y, z]), ...r.reverse().map(([x, y]) => [-x, y, z])]; };
  const S = st.map(sec); for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < 11; j++) P.q(S[i][j], S[i + 1][j], S[i + 1][j + 1], S[i][j + 1]);
  for (const [q, f] of [[S[0], 0], [S.at(-1), 1]]) for (let j = 0; j < 5; j++) f ? P.q(q[11 - j], q[10 - j], q[j + 1], q[j]) : P.q(q[j], q[j + 1], q[10 - j], q[11 - j]);
  D.box(-w * .88, w * .88, .16, .3, -L + .1, L - .06); D.box(-w * .95, w * .95, .13, .3, L - .3, L + s.lip);
  for (const x of [1, -1]) D.box(x > 0 ? w * .96 : -w * 1.04, x > 0 ? w * 1.04 : -w * .96, .2, .3, -.72, .82);
  // cabin
  const [z0, z1, z2, z3] = s.cab, y0 = s.belt - .02, y1 = s.roof, b = w * .87, t = w * .7, c = (x, y, z) => [x, y, z], f0 = c(b, y0, z0), f1 = c(t, y1, z1), r1 = c(t, y1, z2), r0 = c(b, y0, z3), n = p => [-p[0], p[1], p[2]], mix = (a, q, k) => a.map((v, i) => v + (q[i] - v) * k), out = (p, k) => [p[0] * k, p[1] + .006, p[2]];
  G.q(n(f0), f0, f1, n(f1)); G.q(r0, n(r0), n(r1), r1); G.q(f0, r0, r1, f1); G.q(n(r0), n(f0), n(f1), n(r1));
  P.q(n(out(f1, 1.03)), out(f1, 1.03), out(r1, 1.03), n(out(r1, 1.03))); P.box(-t * 1.03, t * 1.03, y1 - .055, y1 + .004, z2, z1);
  const post = (a, q, wd) => { for (const m of [v => v, n]) { const e = [out(a, 1.012), out(q, 1.02)], f = e.map(v => [v[0], v[1], v[2] - wd]); const k = [m(e[0]), m(f[0]), m(f[1]), m(e[1])]; if (m === n) k.reverse(); P.q(...k); } };
  post(f0, f1, .09); const mid = z => [c(b, y0, z), c(t, y1, z * .9)]; post(...mid(-.28), .08); if (s.posts || taxi) post(...mid(.24), .07); { const a = mix(f0, r0, s.posts ? .86 : .8), q = mix(f1, r1, .86); post(a, q, s.posts ? .2 : .34); }
  // flares, sills and dark arches
  for (const x of [1, -1]) for (const [z, r] of [[1.28, .375], [-1.3, .385]]) { const X = x * (w + .012), n2 = 10; for (let i = 0; i < n2; i++) { const a = i / n2 * Math.PI, e = (i + 1) / n2 * Math.PI, pt = (q, rr, xx) => [xx, Math.max(.2, .33 + Math.sin(q) * rr), z + Math.cos(q) * rr], X2 = x * (w + .075), F = (h, ...v) => h.q(...(x > 0 ? v : v.reverse()));
    F(D, pt(a, 0, X), pt(a, r, X), pt(e, r, X), pt(e, 0, X)); if (!taxi) { F(P, pt(a, r, X2), pt(a, r + .075, X2), pt(e, r + .075, X2), pt(e, r, X2)); F(P, pt(a, r + .075, X2), pt(a, r + .11, x * w * .98), pt(e, r + .11, x * w * .98), pt(e, r + .075, X2)); } } }
  // nose
  const z = L + .004, gy = s.hood - .27; D.box(-w * .84, w * .84, gy - .11, gy + .12, L - .1, z); K.box(-w * .98, w * .98, .37, .45, L - .06, L + .07); K.box(-w * .98, w * .98, .4, .48, -L - .07, -L + .06);
  if (s.lamps === 'slit') { for (const x of [1, -1]) H.box(x > 0 ? w * .46 : -w * .82, x > 0 ? w * .82 : -w * .46, gy - .05, gy + .07, L, z + .015); P.box(-w * .3, w * .3, gy - .02, gy + .03, L, z + .02); }
  else { for (const x of [-.7, -.44, .44, .7]) { K.disc(x * w, gy, z + .01, .105, 1); H.disc(x * w, gy, z + .02, .082, 1); } for (let i = -1; i < 2; i++) K.box(-w * .32, w * .32, gy + i * .06 - .008, gy + i * .06 + .008, L, z + .01); }
  for (const x of [1, -1]) { A.box(x * w * .8 - .08, x * w * .8 + .08, .5, .54, L, z + .012); K.box(x * w * .86 - .05, x * w * .86 + .05, s.hood + .02, s.hood + .13, 1.32, 1.4); D.box(x * w * .86 - .02, x * w * .86 + .02, s.hood - .04, s.hood + .04, 1.33, 1.38); }   // fender mirrors
  // tail
  const tz = -L - .008, ty = s.deck - .27; D.box(-w * .88, w * .88, ty - .12, ty + .12, tz, -L + .1);
  if (s.tail === 'round' || o.round) for (const x of [-.72, -.43, .43, .72]) { K.disc(x * w, ty, tz - .008, .118, -1, 14); T.disc(x * w, ty, tz - .016, .096, -1, 14); D.disc(x * w, ty, tz - .02, .034, -1, 8); }
  else if (s.tail === 'bar') { T.box(-w * .82, -w * .24, ty - .07, ty + .07, tz - .012, tz); T.box(w * .24, w * .82, ty - .07, ty + .07, tz - .012, tz); }
  else for (const x of [1, -1]) for (const k of [.36, .56, .76]) T.box(x * w * k - .06, x * w * k + .06, ty - .06, ty + .07, tz - .012, tz);
  N.q([.17, .5, tz - .075], [-.17, .5, tz - .075], [-.17, .66, tz - .075], [.17, .66, tz - .075]); D.box(-w * .5, w * .5, .24, .36, -L - .02, -L + .1);
  for (const x of [.42, .56]) { K.box(x - .05, x + .05, .22, .31, -L - .16, -L + .1); D.disc(x, .265, -L - .165, .036, -1, 8); }
  if (s.wing) { const m = taxi ? P : D; m.box(-w * .93, w * .93, s.deck - .02 + s.wing * .8, s.deck + .02 + s.wing, -L - .07, -L + .2); for (const x of [1, -1]) m.box(x * w * .8 - .03, x * w * .8 + .03, s.deck - .06, s.deck + s.wing, -L, -L + .14); }
  if (taxi) { H.box(-.22, .22, y1 + .02, y1 + .17, -.42, -.24); }
  if (!taxi && id === 'hako') for (const x of [1, -1]) D.box(x * .2 - .06, x * .2 + .06, s.hood + .015, s.hood + .05, .95, 1.75);   // bonnet stripes
  const tailMesh = T.mesh(tailM); body.add(P.mesh(paintM), G.mesh(C.glass), D.mesh(C.dark), K.mesh(C.chrome), H.mesh(C.head), tailMesh, N.mesh(C.plate), A.mesh(C.amber));
  const wheels = []; for (const x of [1, -1]) for (const zz of [1.28, -1.3]) { const p = new THREE.Group(), m = new THREE.Mesh(C.tyre, [C.rubber, C.wheel, C.wheel]); m.rotation.z = zz > 0 ? 0 : 0; p.position.set(x * (w - .065), .315, zz); p.add(m); root.add(p); wheels.push({ p, m, front: zz > 0 }); }
  const spr = (x, y, zz, sz, col, k) => { const m = new THREE.SpriteMaterial({ map: C.glow, color: new THREE.Color(col).multiplyScalar(k), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }), q = new THREE.Sprite(m); q.position.set(x, y, zz); q.scale.setScalar(sz); body.add(q); return q; };
  const tails = [spr(w * .6, ty, tz - .12, 1.1, 0xff1a0a, .6), spr(-w * .6, ty, tz - .12, 1.1, 0xff1a0a, .6)]; spr(w * .6, gy, L + .2, 1.5, 0xffe6b0, .9); spr(-w * .6, gy, L + .2, 1.5, 0xffe6b0, .9);
  root.userData = { paintM, tailM, tails, wheels, body, L, w };
  root.traverse(q => q.frustumCulled = false); return root;
}
export function poseCar(car, st, dt, brake) {   // st: x y z heading slip v steer sl
  const u = car.userData; car.position.set(st.x, st.y, st.z); car.rotation.set(0, 0, 0); car.rotateY(st.heading); car.rotateX(-Math.atan(st.sl * Math.cos(st.slip || 0)));
  u.roll = (u.roll || 0) + ((st.roll || 0) - (u.roll || 0)) * Math.min(1, dt * 7); u.pitch = (u.pitch || 0) + ((st.pitch || 0) - (u.pitch || 0)) * Math.min(1, dt * 6); u.body.rotation.set(u.pitch, 0, u.roll); u.body.position.y = -.02 + (st.shake || 0);
  for (const w of u.wheels) { w.m.rotation.x += st.v * dt / .315; if (w.front) w.p.rotation.y = clampA(st.wheel ?? 0); }
  u.tailM.color.setRGB(1, .07, .03).multiplyScalar(brake ? 4.5 : 1); for (const t of u.tails) t.material.color.setRGB(1, .09, .04).multiplyScalar(brake ? 1.7 : .5);
}
const clampA = a => a < -.65 ? -.65 : a > .65 ? .65 : a;
