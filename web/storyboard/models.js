// The few models built in code because the library has no plain version of them. They stand on y = 0, front to +z, in metres.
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
const GLASS = () => mat(0x8fb4c8, { roughness: .2, metalness: .1 });
const lit = (c = 0xffd890, i = 1) => mat(c, { emissive: c, emissiveIntensity: i });
const shade = (c, f) => new T.Color(c).multiplyScalar(f).getHex();

const windows = (g, cols, rows, w, h, x0, y0, dx, dy, z, m = GLASS()) => { for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { box(g, 0xf2efe8, w + .16, h + .16, .06, x0 + i * dx, y0 + j * dy, z); box(g, m, w, h, .1, x0 + i * dx, y0 + j * dy, z); } };
const B = {
  wall(m, w) { const g = G(); box(g, /brick/.test(w) ? 0x9c5a44 : m, 6, 3, .25); box(g, 0xd9d3c7, 6.1, .12, .35, 0, 3); return g; },
  window() { const g = G(); box(g, 0xf2efe8, 1.3, 1.5, .12); box(g, GLASS(), 1.1, 1.3, .16, 0, .75); box(g, 0xf2efe8, .06, 1.4, .2, 0, .75); box(g, 0xf2efe8, 1.2, .06, .2, 0, .75); return g; },
  fire() { const g = G(); [[0, 0, 1.2, .34], [.24, .1, .8, .24], [-.24, .06, .9, .24], [.05, -.24, .7, .24]].forEach(([x, z, h, r], i) => { cone(g, lit([0xff8a1f, 0xffb62e, 0xff6a14, 0xffcf4a][i], 1.8), r, h, x, h / 2, z, 9); }); for (const a of [.3, 1.4, 2.5]) cyl(g, 0x4a3222, .06, .06, 1, 0, .07, 0, 0, a, Math.PI / 2); g.userData.light = [0, .8, 0]; return g; },
  umbrella(m) { const g = G(); cyl(g, 0x3a3532, .012, .012, .95); const d = put(g, new T.SphereGeometry(.6, 10, 5, 0, 7, 0, 1.15), mat(m, { side: T.DoubleSide, flatShading: true }), 0, .42, 0); d.scale.y = .9; return g; },
  balloon(m) { const g = G(); sph(g, mat(m, { roughness: .3 }), .2, 0, 1.4, 0, 1, 1.2, 1); cyl(g, 0xeeeeee, .003, .003, 1.2); return g; },
};
function text(str, fg, bg) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, 512, 128); x.fillStyle = fg; x.font = '700 92px "Barlow Condensed", Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(str, 256, 68, 480);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  return new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .45 }));
}
const DEFAULTS = { wall: 0xcfc6b6, umbrella: 0x23262b, balloon: 0xc0302a };
export function build(id, { color, words = '' }) {
  const k = id.slice(2), c = new T.Color(color), h = {}; c.getHSL(h); if (!B[k]) return G();
  // Black, grey and default pens say nothing about colour, so use a natural one
  return B[k]((h.s < .15 || h.l < .1) && DEFAULTS[k] ? DEFAULTS[k] : c.lerp(new T.Color(0x8a8a86), .12).getHex(), words);
}
export const placeholder = (label, color) => { const g = G(); box(g, mat(new T.Color(color).getHex(), { transparent: true, opacity: .55 }), 1, 1, 1); const t = text((label || '?').slice(0, 18), '#1a1817', '#ffffff'); t.scale.set(.96, .24, 1); t.position.set(0, .5, .51); g.add(t); return g; };
// A rod from the butt to the tip with its line hanging to the hook. Points are in the space of the group it goes into.
export function rod(butt, tip, hook, thick = 1) {
  const g = G(), v = p => new T.Vector3(p.x, p.y, p.z), a = v(butt), b = v(tip), h = hook && v(hook), L = a.distanceTo(b), mid = a.clone().lerp(b, .6); mid.y += L * .035;
  const curve = new T.CatmullRomCurve3([a, mid, b]), n = 14; for (let i = 0; i < n; i++) { const p = curve.getPoint(i / n), q = curve.getPoint((i + 1) / n), c = put(g, new T.CylinderGeometry(.013 * thick * (1.15 - (i + 1) / n), .013 * thick * (1.15 - i / n), p.distanceTo(q) * 1.04, 7), i < 3 ? 0x2a2320 : 0x8a4f22, (p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2); c.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), q.sub(p).normalize()); }
  const r = curve.getPoint(.2); const w = put(g, new T.CylinderGeometry(.045 * thick, .045 * thick, .04 * thick, 14), 0x55595e, r.x, r.y - .05 * thick, r.z); w.rotation.z = Math.PI / 2;
  if (h) { const d = b.distanceTo(h), l = put(g, new T.CylinderGeometry(.0028 * thick, .0028 * thick, d, 5), mat(0xf2f4f5, { roughness: .4 }), (b.x + h.x) / 2, (b.y + h.y) / 2, (b.z + h.z) / 2); l.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(h).normalize()); sph(g, 0xd8332a, .045 * thick, h.x, h.y, h.z); sph(g, 0xf5f2ec, .036 * thick, h.x, h.y + .025 * thick, h.z); }
  return g;
}
