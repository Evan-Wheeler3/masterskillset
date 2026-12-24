// Models built in code: the posable person, and film props that the free packs do not have.
// All face +z, stand on y = 0 and are roughly life size (scene.js scales them to the catalogue height).
import * as T from 'three';

const mats = new Map();
export function mat(color, o = {}) {
  const k = color + JSON.stringify(o);
  if (!mats.has(k)) mats.set(k, new T.MeshStandardMaterial({ color, roughness: .85, ...o }));
  return mats.get(k);
}
const G = () => new T.Group();
const put = (g, geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => {
  const o = new T.Mesh(geo, typeof m === 'object' ? m : mat(m));
  o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o;
};
const box = (g, c, w, h, d, x = 0, y = h / 2, z = 0, ...r) => put(g, new T.BoxGeometry(w, h, d), c, x, y, z, ...r);
const cyl = (g, c, r1, r2, h, x = 0, y = h / 2, z = 0, rx, ry, rz, n = 20) => put(g, new T.CylinderGeometry(r1, r2, h, n), c, x, y, z, rx, ry, rz);
const cone = (g, c, r, h, x = 0, y = h / 2, z = 0, n = 20) => put(g, new T.ConeGeometry(r, h, n), c, x, y, z);
const sph = (g, c, r, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = put(g, new T.SphereGeometry(r, 20, 14), c, x, y, z); o.scale.set(sx, sy, sz); return o; };
const cap = (g, c, r, l, x, y, z) => put(g, new T.CapsuleGeometry(r, l, 6, 14), c, x, y, z);
const prism = (g, c, w, h, d, y) => { // gable roof, ridge along z
  const s = new T.Shape([new T.Vector2(-w / 2, 0), new T.Vector2(w / 2, 0), new T.Vector2(0, h)]);
  return put(g, new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }), c, 0, y, -d / 2);
};
const GLASS = () => mat(0x8fb4c8, { roughness: .2, metalness: .1, lamp: undefined });
const lit = (c = 0xffd890, i = 1) => mat(c, { emissive: c, emissiveIntensity: i });
const shade = (c, f) => new T.Color(c).multiplyScalar(f).getHex();

// ---- person ----
// arms: [forward, out, elbow]; legs: [forward, out, knee]. Left first, then right.
const P = {
  stand: { a: [[.05, .13, .18], [.05, .13, .18]], l: [[0, .06, 0], [0, .06, 0]] },
  walk: { a: [[.5, .1, .35], [-.45, .1, .2]], l: [[-.42, .02, .35], [.45, .02, .1]] },
  run: { a: [[-.8, .15, 1.4], [.9, .12, 1.6]], l: [[1.15, .02, 1.25], [-.55, .02, .95]], lean: .28 },
  sit: { a: [[.5, .1, .8], [.5, .1, .8]], l: [[1.5, .12, 1.45], [1.5, .12, 1.45]] },
  kneel: { a: [[.6, .05, 1], [.2, .15, .4]], l: [[1.45, .1, 1.5], [0, .06, 1.55]] },
  crouch: { a: [[.9, .1, .9], [.7, .15, .8]], l: [[1.7, .25, 2.2], [1.4, .25, 2.2]], lean: .5 },
  point: { a: [[.05, .13, .2], [1.5, .05, .03]], l: [[.1, .08, 0], [-.1, .08, 0]] },
  wave: { a: [[.05, .13, .2], [0, 2.45, .45]], l: [[0, .06, 0], [0, .06, 0]] },
  handsup: { a: [[.1, 2.5, .3], [.1, 2.5, .3]], l: [[0, .1, 0], [0, .1, 0]] },
  aim: { a: [[1.45, -.28, .15], [1.5, -.12, .02]], l: [[.25, .1, .1], [-.25, .1, .05]] },
  phone: { a: [[.05, .13, .2], [.75, .15, 2.35]], l: [[.05, .06, 0], [-.05, .06, 0]] },
  crossed: { a: [[.6, -.35, 1.55], [.75, -.35, 1.55]], l: [[0, .1, 0], [0, .1, 0]] },
  fight: { a: [[1.35, 0, 1.0], [.8, .1, 1.95]], l: [[.45, .1, .4], [-.4, .12, .2]], lean: .12 },
  lie: { a: [[0, .5, .3], [0, .25, .1]], l: [[.05, .1, .1], [.3, .15, .6]], flat: 1 },
  jump: { a: [[.3, 2.2, .3], [.3, 2.0, .4]], l: [[.9, .1, 1.3], [-.3, .1, .8]], up: .5 },
  fall: { a: [[.4, 1.7, .4], [.6, 1.4, .5]], l: [[.9, .2, .6], [.5, .2, .9]], lean: -.7, up: .4 },
  dance: { a: [[.5, 1.9, .9], [.2, .7, 1.3]], l: [[.5, .25, .8], [0, .08, .05]], lean: .05 },
};
export function person({ pose = 'stand', color = '#4a6fa5', words = '', hold } = {}) {
  const root = G(), p = P[pose] || P.stand, is = re => re.test(words);
  const c = new T.Color(color), hsl = {}; c.getHSL(hsl);
  const shirt = hsl.l < .12 ? 0x3a4048 : c.getHex();
  const skins = [0xf0c8a4, 0xd9a577, 0xa8714a, 0x74492f]; let hash = 0; for (const ch of color + words) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const skin = mat(skins[hash % 4], { roughness: .7 }), top = mat(shirt), pant = mat(is(/cop|police|officer/) ? 0x1f2a44 : shade(shirt, .32)), shoe = mat(0x221d1a), hair = mat(is(/\b(old|elderly|grandma|grandpa)\b/) ? 0xc9c7c2 : [0x2a1d15, 0x4a2f1c, 0x15120f, 0x7a5430][(hash >>> 3) % 4]);
  const fem = is(/\b(woman|girl|lady|mother|mom|sister|waitress|nurse|bride|queen|old woman|actress)\b/), body = G();
  root.add(body); body.position.y = .92;
  const spine = G(); body.add(spine); spine.rotation.x = p.lean || 0;
  cap(body, pant, .135, .08, 0, .0, 0).scale.set(1.12, 1, .85);
  cap(spine, top, .15, .3, 0, .28, 0).scale.set(1.16, 1, .8);
  cap(spine, top, .075, .27, 0, .485, 0).rotation.z = Math.PI / 2;
  cyl(spine, skin, .048, .055, .12, 0, .59, 0);
  const head = G(); head.position.set(0, .64, .01); spine.add(head); head.rotation.x = -(p.lean || 0) * .7;
  sph(head, skin, .105, 0, .1, 0, .9, 1.15, 1); sph(head, skin, .013, 0, .088, .104, .9, 1.5, 1); box(head, shade(skins[hash % 4], .55), .042, .006, .01, 0, .045, .094);
  for (const s of [-1, 1]) { sph(head, 0xf6f3ee, .0155, s * .036, .118, .0865, 1.15, .8, .6); sph(head, 0x1d1a18, .0085, s * .036, .118, .0955, 1, 1, .5); box(head, hair, .034, .007, .012, s * .037, .143, .094, 0, 0, -s * .08); }
  if (!is(/bald/)) { sph(head, hair, .113, 0, .135, -.018, .95, 1, 1); if (fem) cap(head, hair, .085, .17, 0, .03, -.055).scale.set(1.1, 1, .6); }
  const hat = (hc, brim, h, r = .108) => { cyl(head, hc, brim, brim, .014, 0, .19, 0); cyl(head, hc, r * .88, r, h, 0, .19 + h / 2, 0); };
  if (is(/detective|gangster|spy/)) hat(0x3b3129, .19, .1); else if (is(/cowboy|sheriff/)) hat(0x7a5230, .23, .13);
  else if (is(/cop|police|officer|guard|driver/)) { cyl(head, 0x1f2a44, .135, .112, .06, 0, .225, 0); box(head, 0x111318, .15, .012, .09, 0, .198, .1); }
  else if (is(/chef/)) cyl(head, 0xf5f5f2, .13, .105, .17, 0, .28, 0);
  if (is(/detective|spy|agent/)) for (const s of [-1, 1]) box(body, top, .13, .42, .19, s * .085, -.2, 0, 0, 0, s * .06); // coat tails
  [1, -1].forEach((s, i) => {
    const [f, o, e] = p.a[i], arm = G(); arm.position.set(s * .2, .485, 0); arm.rotation.set(-f, 0, s * o, 'XZY'); spine.add(arm);
    cap(arm, top, .05, .2, 0, -.13, 0); const fore = G(); fore.position.y = -.28; fore.rotation.x = -e; arm.add(fore);
    if (o > 1.2) { fore.rotation.x = 0; fore.rotation.z = s * e; }
    cap(fore, top, .042, .17, 0, -.11, 0); sph(fore, skin, .048, 0, -.27, 0, .8, 1.2, .9);
    if (i && hold === 'gun') { const w = pistol(); w.scale.setScalar(1.25); w.position.set(0, -.3, .02); w.rotation.set(Math.PI / 2, 0, 0); fore.add(w); }
    if (i && pose === 'phone') box(fore, 0x15171a, .035, .15, .07, -s * .02, -.31, .01);
    const [lf, lo, k] = p.l[i], leg = G(); leg.position.set(s * .09, -.03, 0); leg.rotation.set(-lf, 0, s * lo, 'XZY'); body.add(leg);
    cap(leg, pant, .07, .28, 0, -.2, 0); const shin = G(); shin.position.y = -.42; shin.rotation.x = k; leg.add(shin);
    cap(shin, pant, .055, .27, 0, -.19, 0); box(shin, shoe, .09, .07, .23, 0, -.42, .045);
  });
  if (p.flat) { body.rotation.x = -Math.PI / 2; body.position.set(0, .16, 0); }
  if (is(/\b(kid|child|boy|girl|son|daughter|baby)\b/)) root.userData.h = .68;
  root.userData.up = p.up || 0;
  return root;
}
function pistol() { const g = G(); box(g, 0x24262a, .028, .035, .19, 0, .1, .04); box(g, 0x3a2c22, .026, .1, .04, 0, .045, -.03, .2); return g; }

// ---- props and buildings ---- m = main colour taken from the drawing
const windows = (g, cols, rows, w, h, x0, y0, dx, dy, z, m = GLASS()) => { for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { box(g, 0xf2efe8, w + .16, h + .16, .06, x0 + i * dx, y0 + j * dy, z); box(g, m, w, h, .1, x0 + i * dx, y0 + j * dy, z); } };
const wheel = (g, r, x, z, w = .12) => cyl(g, 0x1b1b1d, r, r, w, x, r, z, 0, 0, Math.PI / 2);
const B = {
  house(m) { const g = G(); box(g, m, 7, 3.4, 6); prism(g, 0x5d4037, 8, 2.5, 6.8, 3.4); box(g, 0x8b5e3c, 1.1, 2.1, .12, 0, 1.05, 3); sph(g, 0xd8b04a, .05, .4, 1.05, 3.1); windows(g, 2, 1, 1.2, 1.2, -2.2, 1.9, 4.4, 0, 3); box(g, 0x8a4b3a, .8, 2, .8, 2.2, 5.1, -1); box(g, 0xb9b2a6, 1.8, .18, .9, 0, .09, 3.4); return g; },
  barn(m) { const g = G(); box(g, m, 8, 4.4, 10); prism(g, 0x4b4542, 8.8, 3.4, 10.6, 4.4); box(g, 0xf0ece2, 3.4, 3.4, .1, 0, 1.7, 5); box(g, m, 3.1, 3.2, .16, 0, 1.6, 5); for (const r of [.8, -.8]) box(g, 0xf0ece2, .16, 4.1, .2, 0, 1.6, 5.02, 0, 0, r); box(g, 0x2e2a28, 1.2, 1.2, .1, 0, 5.6, 5.3); return g; },
  shop(m, w) { const g = G(); box(g, 0xe9e2d2, 11, 3.6, 6); box(g, m, 11.4, .5, 6.4, 0, 3.8, 0); box(g, m, 11.02, .8, 6.02, 0, .4, 0); windows(g, 3, 1, 2.1, 1.6, -4.1, 1.95, 2.5, 0, 3, lit(0xffdf9e, .55)); box(g, 0x6b4a34, 1.2, 2.3, .12, 3.7, 1.15, 3); box(g, lit(0xffdf9e, .4), .8, 1.1, .16, 3.7, 1.5, 3);
    const s = text((w.match(/diner|cafe|bar|saloon|restaurant|bakery|market|pub|gas|motel/) || ['open'])[0].toUpperCase(), '#fff4d6', new T.Color(m).multiplyScalar(.75).getStyle()); s.scale.set(4.4, 1.1, 1); s.position.set(0, 4.65, 2.9); g.add(s); box(g, 0x3c3a38, 4.5, 1.2, .12, 0, 4.65, 2.8); return g; },
  church(m) { const g = G(); box(g, 0xece7dc, 7, 5, 12, 0, 2.5, -2); prism(g, 0x54504c, 7.8, 3.4, 12.6, 5).position.z = -8.3; box(g, 0xece7dc, 3, 9, 3, 0, 4.5, 4); put(g, new T.ConeGeometry(2.3, 4.2, 4), 0x54504c, 0, 11.1, 4, 0, Math.PI / 4); box(g, 0xd8b04a, .12, 1.2, .12, 0, 13.6, 4); box(g, 0xd8b04a, .7, .12, .12, 0, 13.7, 4); box(g, m, 1.5, 2.6, .12, 0, 1.3, 5.5); cyl(g, GLASS(), .6, .6, .12, 0, 5.6, 5.5, Math.PI / 2); return g; },
  castle() { const g = G(), c = 0x9b958a; box(g, c, 14, 8, 10); box(g, 0x3c2b20, 3, 4.4, .3, 0, 2.2, 5); for (const x of [-7, 7]) for (const z of [-5, 5]) { cyl(g, c, 2, 2.2, 13, x, 6.5, z); cone(g, 0x6b3a3a, 2.6, 4, x, 15, z); } for (let i = -5; i <= 5; i++) box(g, c, .8, .9, .8, i * 1.05, 8.4, 4.6); return g; },
  tower(m) { const g = G(); cyl(g, 0xf0ece4, 1.7, 2.6, 13); cyl(g, m, 2.02, 2.2, 3, 0, 5.5); cyl(g, m, 1.78, 1.95, 2.4, 0, 10.4); cyl(g, 0x3a3a3c, 2.2, 2.2, .3, 0, 13.1); cyl(g, lit(0xfff0b0, 1), 1.1, 1.1, 1.6, 0, 14); cone(g, m, 1.6, 1.5, 0, 15.5); return g; },
  bridge(m) { const g = G(); box(g, 0x7d7a75, 26, .8, 5, 0, 4.4); for (const x of [-9, 0, 9]) box(g, 0x8f8b84, 1.4, 4.4, 4, x); for (const z of [-2.4, 2.4]) { box(g, m, 26, .14, .14, 0, 5.8, z); for (let i = -12; i <= 12; i += 2) box(g, m, .1, 1.1, .1, i, 5.3, z); } return g; },
  wall(m, w) { const g = G(); box(g, /brick/.test(w) ? 0x9c5a44 : m, 6, 3, .25); box(g, 0xd9d3c7, 6.1, .12, .35, 0, 3); return g; },
  door(m) { const g = G(); box(g, 0xe8e2d6, 1.16, 2.18, .12); box(g, m, .96, 2.04, .18, 0, 1.02); for (const y of [.55, 1.45]) box(g, shade(m, .8), .62, .62, .2, 0, y); sph(g, 0xd8b04a, .045, .38, 1, .13); return g; },
  window() { const g = G(); box(g, 0xf2efe8, 1.3, 1.5, .12); box(g, GLASS(), 1.1, 1.3, .16, 0, .75); box(g, 0xf2efe8, .06, 1.4, .2, 0, .75); box(g, 0xf2efe8, 1.2, .06, .2, 0, .75); return g; },
  stairs(m) { const g = G(); for (let i = 0; i < 9; i++) box(g, m, 1.8, .29 * (i + 1), .32, 0, .145 * (i + 1), 1.3 - i * .32); return g; },
  desk(m) { const g = G(); box(g, m, 1.6, .06, .8, 0, .73); box(g, shade(m, .8), .45, .68, .7, .5, .36); for (const z of [-.33, .33]) box(g, shade(m, .8), .06, .7, .06, -.72, .35, z); return g; },
  counter(m) { const g = G(); box(g, m, 3.4, .98, .6); box(g, 0xe8e4dc, 3.6, .07, .75, 0, 1.02); return g; },
  bed(m) { const g = G(); box(g, 0x7a5236, 1.7, .35, 2.1, 0, .22); box(g, 0xf4f1ea, 1.6, .22, 2, 0, .48); box(g, m, 1.64, .2, 1.35, 0, .52, .35); box(g, 0x7a5236, 1.75, 1, .1, 0, .5, -1.05); for (const x of [-.4, .4]) box(g, 0xffffff, .6, .14, .38, x, .64, -.72, .15); return g; },
  lamp() { const g = G(); cyl(g, 0x33302d, .16, .18, .04); cyl(g, 0x33302d, .015, .015, 1.4); cyl(g, lit(0xffe2a8, .9), .14, .24, .3, 0, 1.45); return g; },
  streetlamp() { const g = G(), c = 0x2f3436; cyl(g, c, .06, .1, 4.8); cyl(g, c, .16, .2, .4); box(g, c, .08, .08, 1.1, 0, 4.8, .5); box(g, c, .26, .1, .5, 0, 4.8, 1.05); box(g, lit(0xffe2a0, 2.2), .2, .04, .42, 0, 4.73, 1.05); g.userData.light = [0, 4.6, 1.05]; return g; },
  trafficlight() { const g = G(); cyl(g, 0x3a3d3f, .06, .08, 3.2); box(g, 0x1e2022, .36, 1, .28, 0, 3.7); [0xe03a2f, 0x4d3f12, 0x16401f].forEach((c, i) => sph(g, i ? c : lit(c, 1.6), .11, 0, 4.02 - i * .31, .12)); return g; },
  sign(m, w) { const g = G(); cyl(g, 0x7d8285, .035, .035, 2.4); if (/stop/.test(w)) { cyl(g, 0xc4281e, .42, .42, .04, 0, 2.2, .05, Math.PI / 2, Math.PI / 8, 0, 8); const s = text('STOP', '#fff', '#c4281e'); s.scale.set(.6, .15, 1); s.position.set(0, 2.2, .08); g.add(s); } else { const b = /billboard/.test(w) ? 3 : 1.3; box(g, m, b, b * .5, .05, 0, 2.3, .05); box(g, 0xf4f1ea, b * .9, b * .4, .06, 0, 2.3, .055); } return g; },
  pole() { const g = G(), c = 0x6b523d; cyl(g, c, .1, .14, 8); box(g, c, 2, .12, .12, 0, 7.4); for (const x of [-.85, -.4, .4, .85]) cyl(g, 0x88a0a0, .04, .05, .16, x, 7.54); return g; },
  tv() { const g = G(); box(g, 0x17181a, 1.3, .74, .06, 0, .45); box(g, lit(0x5f8fb8, .5), 1.22, .66, .07, 0, .45); box(g, 0x17181a, .5, .04, .24); return g; },
  computer() { const g = G(); box(g, 0x9a9da1, .36, .02, .25); box(g, 0x9a9da1, .36, .24, .015, 0, .13, -.14, -.25); box(g, lit(0xbcd8f0, .7), .33, .2, .016, 0, .132, -.134, -.25); return g; },
  phone() { const g = G(); box(g, 0x15171a, .078, .16, .01); box(g, lit(0x9cc8f0, .7), .07, .145, .012, 0, .08); return g; },
  phonebooth(m) { const g = G(), c = 0xb3261e; for (const x of [-.42, .42]) for (const z of [-.42, .42]) box(g, c, .1, 2.2, .1, x, 1.1, z); box(g, c, 1, .3, 1, 0, 2.2); box(g, c, 1, .12, 1); box(g, 0x1c1d1f, .3, .45, .14, 0, 1.3, -.36); box(g, mat(0xa9cbd8, { transparent: true, opacity: .3 }), .8, 2, .8, 0, 1.1); return g; },
  pistol, bottle() { const g = G(), c = mat(0x2f5a34, { roughness: .2 }); cyl(g, c, .036, .036, .18); cyl(g, c, .014, .036, .05, 0, .2); cyl(g, c, .014, .014, .07, 0, .25); box(g, 0xefe6cc, .05, .07, .074, 0, .1); return g; },
  cup(m) { const g = G(); cyl(g, m, .045, .035, .1); cyl(g, 0x3a2416, .039, .039, .004, 0, .099); put(g, new T.TorusGeometry(.028, .007, 8, 16), m, .055, .055, 0); return g; },
  briefcase(m) { const g = G(); box(g, m, .5, .34, .13); box(g, 0xd8b04a, .04, .05, .14, -.14, .25); box(g, 0xd8b04a, .04, .05, .14, .14, .25); put(g, new T.TorusGeometry(.06, .012, 8, 16, Math.PI), 0x2a211b, 0, .35, 0); return g; },
  umbrella(m) { const g = G(); cyl(g, 0x3a3532, .018, .018, 2); const d = put(g, new T.SphereGeometry(.95, 16, 8, 0, 7, 0, 1.1), mat(m, { side: T.DoubleSide }), 0, 1.15, 0); d.scale.y = .95; return g; },
  gravestone() { const g = G(), c = 0x9a9a96; box(g, c, .7, .7, .16); cyl(g, c, .35, .35, .16, 0, .7, 0, Math.PI / 2); box(g, 0x7d7d79, .95, .12, .34); return g; },
  box(m) { const g = G(); box(g, m, .7, .6, .6); box(g, shade(m, .8), .1, .604, .604, 0, .3); return g; },
  balloon(m) { const g = G(); sph(g, mat(m, { roughness: .3 }), .2, 0, 1.4, 0, 1, 1.2, 1); cyl(g, 0xeeeeee, .003, .003, 1.2); return g; },
  ball(m) { const g = G(); sph(g, m, .15, 0, .15, 0); return g; },
  barrier() { const g = G(); for (const y of [.55, .9]) for (let i = 0; i < 6; i++) box(g, i % 2 ? 0xf4f1ea : 0xd9541e, .33, .2, .05, -.83 + i * .33, y); for (const x of [-.8, .8]) box(g, 0x66625c, .06, 1, .4, x); return g; },
  fire() { const g = G(); [[0, 0, 1.2, .34], [.24, .1, .8, .24], [-.24, .06, .9, .24], [.05, -.24, .7, .24]].forEach(([x, z, h, r], i) => { cone(g, lit([0xff8a1f, 0xffb62e, 0xff6a14, 0xffcf4a][i], 1.8), r, h, x, h / 2, z, 9); }); for (const a of [.3, 1.4, 2.5]) cyl(g, 0x4a3222, .06, .06, 1, 0, .07, 0, 0, a, Math.PI / 2); g.userData.light = [0, .8, 0]; return g; },
  mountain(m) { const g = G(); [[0, 0, 60, 90], [48, -14, 46, 62], [-50, -10, 50, 70], [88, -20, 34, 40], [-92, -16, 36, 44]].forEach(([x, z, r, h], i) => { const geo = new T.ConeGeometry(r, h, 9, 5), p = geo.attributes.position; for (let j = 0; j < p.count; j++) { const y = p.getY(j); if (y < h / 2 - 1 && y > -h / 2 + 1) { const n = Math.sin(Math.round(Math.atan2(p.getZ(j), p.getX(j)) * 40) * 1.7 + Math.round(y) * 2.3 + i) * r * .07 * (Math.abs(Math.abs(Math.atan2(p.getZ(j), p.getX(j))) - Math.PI) < .02 ? 0 : 1); p.setX(j, p.getX(j) + n); p.setZ(j, p.getZ(j) - n); } } geo.computeVertexNormals(); put(g, geo, mat(m, { flatShading: true }), x, h / 2, z); if (h > 60) put(g, new T.ConeGeometry(r * .235, h * .23, 9), mat(0xf3f5f7, { flatShading: true }), x, h * .892, z); }); return g; },
  plane(m) { const g = G(); const f = cap(g, 0xf2f3f4, 1, 11, 0, 2.6, 0); f.rotation.x = Math.PI / 2; box(g, 0xdfe2e4, 16, .2, 2.4, 0, 2.3, 0); box(g, 0xdfe2e4, 6, .15, 1.3, 0, 2.9, -5.6); box(g, m, .2, 2.6, 1.8, 0, 4.4, -5.6, -.3); for (const x of [-3.4, 3.4]) cyl(g, m, .5, .5, 1.8, x, 1.7, .6, Math.PI / 2); box(g, 0x23303c, 1.2, .35, .3, 0, 3.05, 6.1); return g; },
  helicopter(m) { const g = G(); sph(g, m, 1.1, 0, 1.7, .4, .85, .95, 1.4); sph(g, GLASS(), .85, 0, 1.8, 1.15, .9, .9, 1.1); box(g, m, .3, .35, 3.8, 0, 1.9, -2.5); box(g, m, .1, 1.1, .6, 0, 2.4, -4.2); cyl(g, 0x333333, .07, .07, .6, 0, 2.9, .3); box(g, 0x2b2d30, 8.5, .05, .22, 0, 3.15, .3); box(g, 0x2b2d30, .22, .05, 8.5, 0, 3.15, .3); for (const x of [-.75, .75]) { box(g, 0x333333, .08, .08, 2.8, x, .1, .4); box(g, 0x333333, .06, .8, .06, x, .5, .9); box(g, 0x333333, .06, .8, .06, x, .5, -.2); } return g; },
  boat(m, w) { const g = G(); const s = new T.Shape(); s.moveTo(-.9, -2.4); s.lineTo(.9, -2.4); s.lineTo(1, .6); s.quadraticCurveTo(.7, 2.4, 0, 3); s.quadraticCurveTo(-.7, 2.4, -1, .6); const h = put(g, new T.ExtrudeGeometry(s, { depth: .8, bevelEnabled: false }), m, 0, 0, 0, Math.PI / 2, 0, 0); h.position.y = .8; box(g, 0x9c7248, 1.7, .04, 4, 0, .82, -.2); if (!/row|canoe/.test(w)) { cyl(g, 0x7a5a3a, .05, .06, 4.6, 0, 3); const sail = new T.Shape([new T.Vector2(.1, 0), new T.Vector2(2.1, 0), new T.Vector2(.1, 3.8)]); put(g, new T.ShapeGeometry(sail), mat(0xf6f2e8, { side: T.DoubleSide }), 0, 1.3, 0, 0, Math.PI / 2, 0); } return g; },
  train(m) { const g = G(); for (const z of [0, -13]) { box(g, m, 2.8, 2.6, 12.4, 0, 2, z); box(g, 0xd9dcde, 2.84, .35, 12.44, 0, 1.4, z); cyl(g, 0x6d7276, 1.4, 1.4, 12.4, 0, 3, z, Math.PI / 2).scale.set(1, 1, .4); for (let i = -2; i < 3; i++) box(g, GLASS(), 2.86, .8, 1.5, 0, 2.5, z + i * 2.3); for (const q of [-4, 4]) for (const x of [-1, 1]) wheel(g, .42, x, z + q, .15); } box(g, GLASS(), 2, .9, .1, 0, 2.6, 6.2); for (const x of [-.9, .9]) sph(g, lit(0xfff3c4, 2), .14, x, 1.3, 6.2); return g; },
  bus(m) { const g = G(); box(g, m, 2.5, 2.4, 10, 0, 1.75, 0); box(g, 0xe9ebec, 2.4, .2, 9.8, 0, 3.02); box(g, 0x2a2c2e, 2.54, .12, 10.04, 0, 1.25); for (let i = 0; i < 7; i++) box(g, GLASS(), 2.56, .85, 1.1, 0, 2.2, -4 + i * 1.32); box(g, GLASS(), 2.2, 1.1, .1, 0, 2.15, 5); for (const x of [-1.15, 1.15]) for (const z of [-3.2, 3.2]) wheel(g, .48, x, z, .3); for (const x of [-.95, .95]) sph(g, lit(0xfff3c4, 1.2), .13, x, .95, 5); return g; },
  bike(m, w) { const g = G(), mo = /motor/.test(w); for (const z of [-.55, .55]) { const t = put(g, new T.TorusGeometry(.3, mo ? .07 : .025, 10, 26), 0x1b1b1d, 0, .33, z, 0, Math.PI / 2); } box(g, m, mo ? .24 : .04, mo ? .3 : .04, .75, 0, .62, 0); cyl(g, m, .02, .02, .7, 0, .62, .45, -.3); cyl(g, m, .02, .02, .5, 0, .5, -.25, .5); box(g, 0x24201d, .14, .06, mo ? .5 : .24, 0, .84, -.25); cyl(g, 0x333333, .015, .015, .55, 0, .97, .36, 0, 0, Math.PI / 2); if (mo) sph(g, 0x8a8d90, .16, 0, .42, 0); return g; },
  horse(m, w) { const g = G(), c = /cow/.test(w) ? 0xe8e2d8 : m, d = shade(c, .45); const b = cap(g, c, .3, .85, 0, 1.15, 0); b.rotation.x = Math.PI / 2; const n = cap(g, c, .15, .5, 0, 1.55, .72); n.rotation.x = .6; const h = cap(g, c, .11, .28, 0, 1.82, 1.05); h.rotation.x = 1.95; box(g, d, .05, .55, .16, 0, 1.68, .6, .6); for (const x of [-.06, .06]) cone(g, c, .035, .12, x, 2, .93); for (const x of [-.17, .17]) for (const z of [-.5, .5]) { cyl(g, c, .075, .05, .95, x, .5, z); cyl(g, d, .06, .065, .09, x, .045, z); } const t = cap(g, d, .05, .5, 0, 1.0, -.82); t.rotation.x = .25; return g; },
  bird(m) { const g = G(); sph(g, m, .1, 0, .15, 0, .8, .8, 1.6); sph(g, m, .065, 0, .22, .16); put(g, new T.ConeGeometry(.022, .07, 8), 0xe0a02c, 0, .22, .245, Math.PI / 2); for (const s of [-1, 1]) box(g, shade(m, .8), .42, .015, .15, s * .25, .22, -.01, 0, 0, s * .4); box(g, m, .09, .012, .16, 0, .15, -.2); return g; },
};
function text(str, fg, bg) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, 512, 128); x.fillStyle = fg; x.font = '700 92px "Barlow Condensed", Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(str, 256, 68, 480);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  return new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .45 }));
}
const DEFAULTS = { house: 0xc9b08a, barn: 0x9a3b2e, shop: 0xb3382c, church: 0x7a5236, mountain: 0x6f7f8c, desk: 0x8a6242, counter: 0x7a5236, stairs: 0xa8a199, door: 0x7a4a2e, wall: 0xcfc6b6, horse: 0x7b5236, bird: 0x33363b, bus: 0xe0a81c, train: 0x8f2f2a, box: 0xb98d5c, briefcase: 0x5a3b26, cup: 0xf0ece4, sign: 0x2f6b46, bridge: 0x8c3a2e };
export function build(id, o) {
  const k = id.slice(2);
  if (k === 'person') return person(o);
  const c = new T.Color(o.color), h = {}; c.getHSL(h);
  // Black, grey and default pens say nothing about colour, so use a natural one
  const m = (h.s < .15 || h.l < .1) && DEFAULTS[k] ? DEFAULTS[k] : k === 'mountain' || k === 'horse' ? DEFAULTS[k] : c.lerp(new T.Color(0x8a8a86), .12).getHex();
  return B[k](m, o.words || '');
}
export const placeholder = (label, color) => { const g = G(); box(g, mat(new T.Color(color).getHex(), { transparent: true, opacity: .55 }), 1, 1, 1); const t = text(label.slice(0, 18), '#1a1817', '#ffffff'); t.scale.set(.96, .24, 1); t.position.set(0, .5, .51); g.add(t); return g; };
