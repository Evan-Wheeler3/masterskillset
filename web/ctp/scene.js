// Draws a hole: ground, trees, water, basket and sky. Nothing here changes how the disc flies.
import * as THREE from 'three';
import { rng } from './hole.js';

const C = h => new THREE.Color(h);
const LIGHTS = [
  { top: '#2f7fc4', low: '#cfe6ea', sun: '#fff0d0', sunPos: [-46, 74, 26], amb: '#b9d8ea', earth: '#5d6b36', grass: '#8cbb45', rough: '#5f9a3d', leaf: ['#4f8a35', '#6da23c', '#3d7538'], hill: '#7fa7b5', power: 2.6 },
  { top: '#4b6fae', low: '#ffd2a0', sun: '#ffc27a', sunPos: [-52, 58, -38], amb: '#c3bfe0', earth: '#7a5a34', grass: '#b3b04a', rough: '#8b9440', leaf: ['#d98a2b', '#c4562a', '#e2b13c'], hill: '#a08fae', power: 3 },
  { top: '#5aa7c9', low: '#e9efe0', sun: '#fff6e2', sunPos: [42, 70, 34], amb: '#c9e2e4', earth: '#5a6a3c', grass: '#92c258', rough: '#5b9a4c', leaf: ['#5d9a3e', '#87ad45', '#2f6f45'], hill: '#93b7b4', power: 2.4 },
  { top: '#3a5b9c', low: '#ffbfa6', sun: '#ffb088', sunPos: [58, 52, 30], amb: '#b6b3e2', earth: '#5f5238', grass: '#8fb356', rough: '#5f9150', leaf: ['#4a7d45', '#6b8f43', '#346450'], hill: '#8d86b5', power: 2.8 },
];

const box = new THREE.Object3D();
// Leaves are flat cards with a painted clump on each, lit as if the whole tree were one round shape
function clump(needles) {
  const cv = document.createElement('canvas'), S = cv.width = cv.height = 128, c = cv.getContext('2d'), r = rng(needles ? 4 : 9);
  if (needles) for (let i = 0; i < 150; i++) { const t = r(), y = 6 + t * 112, w = (.3 + .7 * t) * 60 * (.55 + r() * .45), k = r() < .5 ? -1 : 1, v = 150 + r() * 105 | 0; c.strokeStyle = `rgb(${v},${v},${v})`; c.lineWidth = 3.4; c.beginPath(); c.moveTo(64, y - 10); c.quadraticCurveTo(64 + k * w * .5, y - 4, 64 + k * w, Math.min(124, y + 12)); c.stroke(); }
  else for (let i = 0; i < 95; i++) { const a = r() * 6.3, d = Math.sqrt(r()) * 50, v = 165 + r() * 90 | 0; c.save(); c.translate(64 + Math.cos(a) * d, 64 + Math.sin(a) * d); c.rotate(r() * 6.3); c.fillStyle = `rgb(${v},${v},${v})`; c.beginPath(); c.ellipse(0, 0, 10, 5.2, 0, 0, 7); c.fill(); c.restore(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function cards(list) { // each: middle, right edge, upper edge, normal, brightness at the bottom and top
  const P = [], N = [], U = [], K = [];
  for (const { m, a, b, n, lo, hi } of list) for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { P.push(m[0] + a[0] * u + b[0] * v, m[1] + a[1] * u + b[1] * v, m[2] + a[2] * u + b[2] * v); N.push(...n); U.push(u / 2 + .5, v / 2 + .5); const k = v > 0 ? hi : lo; K.push(k, k, k); }
  const g = new THREE.BufferGeometry(); for (const [k, v, n] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', K, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, n)); return g;
}
function leafBall(r) { // one round tree top, radius about 1
  const lumps = Array.from({ length: 9 }, (_, i) => { const a = i * 2.4 + r(), y = i ? -.42 + i * .11 : .3; return [Math.cos(a) * .5 * (i ? 1 : 0), y, Math.sin(a) * .5 * (i ? 1 : 0), i ? .46 : .6]; }), out = [];
  for (let i = 0; i < 150; i++) {
    const [x, y, z, R] = lumps[i % 9], a = r() * 6.3, h = r() * 1.7 - .7, w = Math.sqrt(Math.max(0, 1 - h * h)), n = new THREE.Vector3(Math.cos(a) * w, h, Math.sin(a) * w), m = [x + n.x * R * .8, y + n.y * R * .75, z + n.z * R * .8], s = .23 + r() * .1;
    const t = new THREE.Vector3(r() - .5, r() - .5, r() - .5).cross(n).normalize(), f = n.clone().cross(t).addScaledVector(n, (r() - .5) * .9).normalize(), k = .5 + .33 * (m[1] + .7) + .12 * h, N = new THREE.Vector3(...m).normalize().add(n).normalize();
    out.push({ m, a: t.multiplyScalar(s).toArray(), b: f.multiplyScalar(s).toArray(), n: [N.x, N.y * .8 + .35, N.z], lo: k, hi: k });
  }
  return cards(out);
}
function pine(r) { // height 1 from the lowest branch, radius 1
  const out = []; for (let i = 0; i < 12; i++) { const t = i / 12, R = (1 - t) * .98 + .06, n = 11 - Math.floor(t * 5); for (let j = 0; j < n; j++) { const a = (j + r() * .5) / n * 6.283 + i, c = Math.cos(a), s = Math.sin(a), w = R * .42 + .05, y = .06 + t * .92; out.push({ m: [c * R * .5, y - .012, s * R * .5], a: [-s * w, 0, c * w], b: [-c * R * .52, .05, -s * R * .52], n: [c * .55, .75, s * .55], lo: .72 + t * .45, hi: .38 + t * .4 }); } }
  return cards(out);
}

export function basket() {
  const g = new THREE.Group(), steel = new THREE.MeshStandardMaterial({ color: '#aab4b8', metalness: .55, roughness: .38 }), band = new THREE.MeshStandardMaterial({ color: '#ffd23f', roughness: .5, side: THREE.DoubleSide });
  const add = (geo, m, y) => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.castShadow = true; g.add(o); return o; };
  add(new THREE.CylinderGeometry(.028, .028, 1.55, 10), steel, .775);
  add(new THREE.CylinderGeometry(.285, .285, .11, 36, 1, true), band, 1.42);
  for (const [y, R] of [[1.36, .285], [.77, .33], [.6, .3]]) { const t = add(new THREE.TorusGeometry(R, .009, 6, 40), steel, y); t.rotation.x = Math.PI / 2; }
  const wires = [], chain = [];
  for (let i = 0; i < 28; i++) { const a = i / 28 * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); wires.push(c * .33, .77, s * .33, c * .3, .6, s * .3, c * .3, .6, s * .3, c * .04, .58, s * .04); }
  const cg = new THREE.TorusGeometry(.0125, .0035, 4, 7); let n = 0; const links = new THREE.InstancedMesh(cg, steel, 18 * 26);
  for (let i = 0; i < 18; i++) { const a = i / 18 * 2 * Math.PI, inner = i % 2, R = inner ? .19 : .26; for (let k = 0; k < 26; k++) { const t = k / 25, rad = R * (1 - t) + .045 * t - .05 * Math.sin(t * Math.PI), y = 1.36 - .56 * t; box.position.set(Math.cos(a) * rad, y, Math.sin(a) * rad); box.rotation.set(0, a + (k % 2) * 1.57, 0); box.scale.set(1, 1.35, 1); box.updateMatrix(); links.setMatrixAt(n++, box.matrix); } }
  g.add(links); g.links = links;
  g.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(wires, 3)), new THREE.LineBasicMaterial({ color: '#c5cdd0' })));
  add(new THREE.CylinderGeometry(.009, .009, 1.1, 6), steel, 2.05);
  const f = new THREE.PlaneGeometry(.72, .42, 12, 4); f.translate(.36, 0, 0);
  g.flag = new THREE.Mesh(f, new THREE.MeshStandardMaterial({ color: '#ff5a36', side: THREE.DoubleSide, roughness: .8 })); g.flag.position.y = 2.38; g.flag.base = f.attributes.position.array.slice(); g.flag.castShadow = true; g.add(g.flag);
  return g;
}

export function disc(color) {
  const pts = [[0, .013], [.07, .013], [.09, .0105], [.1, .004], [.1055, -.002], [.103, -.007], [.094, -.008], [.091, .002], [.07, .007], [0, .0075]].map(p => new THREE.Vector2(...p));
  const g = new THREE.Group(), m = new THREE.Mesh(new THREE.LatheGeometry(pts, 48), new THREE.MeshStandardMaterial({ color, roughness: .34, side: THREE.DoubleSide, emissive: color, emissiveIntensity: .22 })); g.add(m);
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'); c.strokeStyle = c.fillStyle = 'rgba(20,28,24,.82)'; c.lineWidth = 5; c.beginPath(); c.arc(64, 64, 50, 0, 7); c.stroke();
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; c.beginPath(); c.moveTo(64 + Math.cos(a) * 10, 64 + Math.sin(a) * 10); c.lineTo(64 + Math.cos(a + .5) * 42, 64 + Math.sin(a + .5) * 42); c.lineTo(64 + Math.cos(a + .62) * 42, 64 + Math.sin(a + .62) * 42); c.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Mesh(new THREE.CircleGeometry(.068, 32), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); s.rotation.x = -Math.PI / 2; s.position.y = .0137; g.add(s);
  m.castShadow = true; return g;
}

function tuft() {
  const blade = new THREE.BufferGeometry(), bp = [], bc = [];
  for (let i = 0; i < 6; i++) { const a = i * 1.05, x = Math.cos(a * 2.4) * .16, z = Math.sin(a * 3.1) * .16, c = Math.cos(a) * .028, s = Math.sin(a) * .028, h = .7 + .3 * Math.sin(i * 7); const A = [x - c, 0, z - s], B = [x + c, 0, z + s], T = [x + s * 4, h, z + c * 4]; bp.push(...A, ...B, ...T, ...B, ...A, ...T); for (let k = 0; k < 2; k++) bc.push(.8, .8, .8, .8, .8, .8, 1.3, 1.3, 1.15); }
  blade.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); blade.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3)); blade.setAttribute('normal', new THREE.Float32BufferAttribute(bp.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  return blade;
}
// A real place: measured ground with its photo laid on top, grass coloured from the photo, buildings and tee pads
function land(g, hole, r) {
  const d = hole.real, w = d.side * 2, z1 = d.z0 + d.nz - 1, len = z1 - d.z0, k = new THREE.Color(), pads = [{ x: 0, z: .9, a: 0 }, ...d.pads];
  const geo = new THREE.PlaneGeometry(w, len, w, len); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, (d.z0 + z1) / 2); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, hole.ground(p.getX(i), p.getZ(i))); geo.computeVertexNormals();
  const cv = document.createElement('canvas'); cv.width = d.photo.width; cv.height = d.photo.height; const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(d.photo, 0, 0); const px = c.getImageData(0, 0, cv.width, cv.height).data;
  const shade = (x, z) => { const i = (Math.min(cv.height - 1, Math.max(0, (z - d.z0) / len * cv.height | 0)) * cv.width + Math.min(cv.width - 1, Math.max(0, (x + d.side) / w * cv.width | 0))) * 4; return k.setRGB(px[i] / 255, px[i + 1] / 255, px[i + 2] / 255, THREE.SRGBColorSpace); };
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map, onBeforeCompile: f => { // fine grain, since a photo pixel is a hand's width across
    f.fragmentShader = f.fragmentShader.replace('#include <common>', '#include <common>\nfloat gh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+1.),f.x),f.y);}').replace('#include <map_fragment>', `#include <map_fragment>\nvec2 gp=vMapUv*vec2(${w}.,${len.toFixed(1)});float gd=1./(1.+dot(fwidth(gp),vec2(1.))*14.);diffuseColor.rgb*=1.+((gn(gp*9.)-.5)*.28+(gn(gp*31.)-.5)*.34)*gd;`); } })); m.receiveShadow = true; g.add(m); m.material.addEventListener('dispose', () => map.dispose());
  // Plain grass carries on past the measured area
  const far = new THREE.PlaneGeometry(700, 700, 70, 70); far.rotateX(-Math.PI / 2); far.translate(0, 0, -hole.L / 2); const f = far.attributes.position; for (let i = 0; i < f.count; i++) { const x = f.getX(i), z = f.getZ(i), inside = Math.abs(x) < d.side - 1 && z > d.z0 + 1 && z < z1 - 1; f.setY(i, hole.ground(x, z) - (inside ? 6 : .35)); } far.computeVertexNormals(); const fm = new THREE.Mesh(far, new THREE.MeshLambertMaterial({ color: '#76a045' })); g.add(fm);
  const N = 26000, tufts = new THREE.InstancedMesh(tuft(), new THREE.MeshLambertMaterial({ vertexColors: true }), N); let n = 0;
  for (let i = 0; i < N * 4 && n < N; i++) { const z = 8 - Math.pow(r(), 1.5) * (hole.L + 40), x = (r() - .5) * (26 + Math.min(60, 8 - z)), s = hole.surface(x, z); if (s === 1 || pads.some(q => Math.hypot(x - q.x, z - q.z) < 2.3) || Math.hypot(x, z + hole.L) < .5) continue;
    const h = s === 2 ? .18 + r() * .3 : .06 + r() * .08; box.position.set(x, hole.height(x, z) - .01, z); box.rotation.set(0, r() * 6.3, 0); box.scale.set(s === 2 ? 1.2 : .75, h, s === 2 ? 1.2 : .75); box.updateMatrix(); tufts.setMatrixAt(n, box.matrix); tufts.setColorAt(n++, shade(x, z).offsetHSL(0, 0, r() * .06)); }
  tufts.count = n; tufts.receiveShadow = true; g.add(tufts);
  for (const b of d.buildings) { const s = new THREE.Shape(b.p.map(([x, z]) => new THREE.Vector2(x, -z))), e = new THREE.ExtrudeGeometry(s, { depth: b.h + 2, bevelEnabled: false }); e.rotateX(-Math.PI / 2); const o = new THREE.Mesh(e, [new THREE.MeshLambertMaterial({ color: '#9aa7ad' }), new THREE.MeshLambertMaterial({ color: '#b98f6d' })]); o.position.y = hole.ground(...b.p[0]) - 2; o.castShadow = o.receiveShadow = true; g.add(o); }
  if (d.mound) { const pts = []; for (let i = 0; i <= 14; i++) { const q = i / 14 * 1.8; pts.push(new THREE.Vector2(q, hole.height(q, -hole.L) - hole.ground(q, -hole.L))); } const o = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), new THREE.MeshLambertMaterial({ color: shade(0, -hole.L).clone().lerp(C('#a08c62'), .3), side: THREE.DoubleSide })); o.position.set(0, hole.ground(0, -hole.L) + .015, -hole.L); o.receiveShadow = o.castShadow = true; g.add(o); }
  for (const q of d.pads) { const o = new THREE.Mesh(new THREE.BoxGeometry(1.7, .16, 3.3), new THREE.MeshStandardMaterial({ color: '#b9b4a6', roughness: .95 })); o.position.set(q.x, hole.ground(q.x, q.z) - .03, q.z); o.rotation.y = -q.a; o.receiveShadow = true; g.add(o); }
}

export function build(hole) {
  const L = LIGHTS[hole.light], g = new THREE.Group(), r = rng(hole.seed + 5), z1 = 26, z0 = -hole.L - 62, wide = 58;
  const mown = C(L.grass), rough = C(L.rough), k = new THREE.Color();
  if (hole.real) land(g, hole, r); else {
  // Ground: colours show the mown line, a circle round the pin and the shade under trees
  const nx = 104, nz = Math.round((z1 - z0) / 1.15), geo = new THREE.PlaneGeometry(wide * 2, z1 - z0, nx, nz); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, (z0 + z1) / 2);
  const p = geo.attributes.position, col = new Float32Array(p.count * 3), earth = C(L.earth), sand = C('#a8925f');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i); p.setY(i, hole.height(x, z));
    const off = Math.abs(x - hole.centre(z)), edge = Math.max(0, Math.min(1, (off - hole.W * .72 - .8 * Math.sin(z * .3)) / 3)), stripe = Math.sin(z * .52) > 0 ? .035 : -.02;
    k.copy(mown).offsetHSL(0, 0, stripe + (Math.sin(x * 1.3 + z * .7) + Math.sin(x * .37 - z * .51)) * .008).lerp(rough, edge);
    let sh = 0; for (const t of hole.near(x, z)) sh = Math.max(sh, 1 - Math.hypot(x - t.x, z - t.z) / 3.2); k.lerp(earth, sh * .55);
    const d = Math.hypot(x, z + hole.L); if (d < 10 && d > 9.4) k.offsetHSL(0, 0, .09);
    for (const w of hole.water) { const s = hole.shore(w, x, z); if (s < 1.6) k.lerp(sand, Math.min(1, (1.6 - s) / 1.6)); }
    k.toArray(col, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true })); ground.receiveShadow = true; g.add(ground);

  // Grass: tall in the rough, short near the tee
  const blade = tuft();
  const N = 15000, tufts = new THREE.InstancedMesh(blade, new THREE.MeshLambertMaterial({ vertexColors: true }), N); let n = 0;
  for (let i = 0; i < N * 3 && n < N; i++) {
    const z = 6 - Math.pow(r(), 1.35) * (hole.L + 34), x = hole.centre(z) + (r() - .5) * 2 * (hole.W + 15), off = Math.abs(x - hole.centre(z)), short = off < hole.W * .75; if (short && r() < .55) continue;
    if (Math.abs(x) < 1.3 && z > -2.6 || hole.water.some(w => hole.shore(w, x, z) < .5)) continue;
    const h = short ? .09 + r() * .07 : .2 + r() * .34; box.position.set(x, hole.height(x, z) - .01, z); box.rotation.set(0, r() * 6.3, 0); box.scale.set(short ? .8 : 1.3, h, short ? .8 : 1.3); box.updateMatrix(); tufts.setMatrixAt(n, box.matrix);
    tufts.setColorAt(n++, k.copy(short ? mown : rough).offsetHSL((r() - .5) * .03, 0, r() * .07)); }
  tufts.count = n; tufts.receiveShadow = true; g.add(tufts);

  }

  // Trees
  const leafy = hole.trees.filter(t => !t.pine && t.R), stems = hole.trees.filter(t => t.r), pines = hole.trees.filter(t => t.pine), leaf = map => new THREE.MeshLambertMaterial({ vertexColors: true, map, alphaTest: .45, side: THREE.DoubleSide, onBeforeCompile: f => { f.fragmentShader = f.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;').replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>'); } }), lam = leaf(clump(false)), lamPine = leaf(clump(true));
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(.62, 1.12, 1, 9, 3), new THREE.MeshLambertMaterial({ color: '#ffffff' }), stems.length);
  stems.forEach((t, i) => { const h = t.pine ? t.h * .9 : t.mid; box.position.set(t.x, t.y + h / 2, t.z); box.rotation.set(0, t.hue * 6, 0); box.scale.set(t.r, h, t.r); box.updateMatrix(); trunks.setMatrixAt(i, box.matrix); trunks.setColorAt(i, k.set(t.pine ? '#6b4a35' : '#7d6a55').offsetHSL(0, 0, (t.hue - .5) * .08)); });
  g.add(trunks); trunks.castShadow = true; trunks.receiveShadow = true;
  const shapes = [leafBall(r), leafBall(r), leafBall(r)];
  shapes.forEach((s, j) => { const mine = leafy.filter((_, i) => i % 3 === j), m = new THREE.InstancedMesh(s, lam, mine.length); mine.forEach((t, i) => { box.position.set(t.x, t.y + t.mid, t.z); box.rotation.set(0, t.hue * 40, 0); box.scale.set(t.R, t.v || t.R / 1.15, t.R); box.updateMatrix(); m.setMatrixAt(i, box.matrix); m.setColorAt(i, k.set(L.leaf[Math.floor(t.hue * 3)]).offsetHSL((t.hue * 7 % 1 - .5) * .03, 0, (t.hue * 13 % 1 - .5) * .07)); }); m.castShadow = true; g.add(m); });
  const pm = new THREE.InstancedMesh(pine(r), lamPine, pines.length); pines.forEach((t, i) => { box.position.set(t.x, t.y + t.low - .4, t.z); box.rotation.set(0, t.hue * 40, 0); box.scale.set(t.R, t.h - t.low + .4, t.R); box.updateMatrix(); pm.setMatrixAt(i, box.matrix); pm.setColorAt(i, k.set('#4f8a5c').offsetHSL((t.hue - .5) * .05, 0, (t.hue * 13 % 1 - .5) * .06)); }); pm.castShadow = true; g.add(pm);

  // Water
  const low = C(L.low), top = C(L.top); g.water = [];
  for (const w of hole.water) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w.a * 2.4, w.b * 2.4), new THREE.ShaderMaterial({ transparent: true, uniforms: { t: { value: 0 }, sky: { value: low }, deep: { value: C('#17484f') } }, vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: 'uniform float t;uniform vec3 sky,deep;varying vec3 w;void main(){vec3 e=normalize(cameraPosition-w);float a=sin(w.x*2.1+t*1.1)+sin(w.z*2.9-t*1.4)+sin((w.x+w.z)*1.3+t*.8),b=sin(w.x*7.+t*2.)*sin(w.z*8.-t*1.7);vec3 n=normalize(vec3(a*.025+b*.02,1.,a*.02-b*.025));float f=pow(1.-max(0.,dot(e,n)),2.6);gl_FragColor=vec4(mix(deep,sky,clamp(f*1.05+.08,0.,1.))+smoothstep(.93,1.,b)*.12,.9);\n#include <colorspace_fragment>\n}' })); m.rotation.x = -Math.PI / 2; m.position.set(w.x, w.y, w.z); g.add(m); g.water.push(m); }

  // Tee pad and the basket
  const pad = new THREE.Mesh(new THREE.BoxGeometry(1.8, .16, 3.6), new THREE.MeshStandardMaterial({ color: '#b9b4a6', roughness: .95 })); pad.position.set(0, hole.height(0, 0) - .03, .9); pad.receiveShadow = true; g.add(pad);
  g.basket = basket(); g.basket.position.set(hole.pin.x, hole.pin.y, hole.pin.z); g.add(g.basket);

  // Sky, clouds, hills
  const sun = new THREE.Vector3(...L.sunPos).normalize();
  g.sky = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: top }, low: { value: low }, sun: { value: sun }, glow: { value: C(L.sun) } }, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform vec3 top,low,sun,glow;varying vec3 d;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
void main(){vec3 e=normalize(d);float y=max(0.,e.y);vec3 c=mix(low,top,pow(smoothstep(0.,.62,y),.75));float s=max(0.,dot(e,sun));c+=glow*(pow(s,350.)*1.4+pow(s,9.)*.28);
vec2 q=e.xz/(y+.16)*1.5;float f=n(q)*.5+n(q*2.1+3.)*.27+n(q*4.3+7.)*.15+n(q*8.7)*.08;float m=smoothstep(.52,.78,f)*smoothstep(.03,.2,y);c=mix(c,mix(low*1.02,vec3(1.),.62)+glow*pow(s,4.)*.15,m*.8);gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}` })); g.add(g.sky);
  for (let j = 0; j < 3; j++) { const pts = [], idx = [], R = 330 - j * 75; for (let i = 0; i <= 120; i++) { const a = i / 120 * 6.2832, h = (34 - j * 9) * (.55 + .28 * Math.sin(a * 3 + j * 2 + hole.seed) + .2 * Math.sin(a * 7 + j) + .07 * Math.sin(a * 23 + j * 5)); pts.push(Math.cos(a) * R, h, Math.sin(a) * R, Math.cos(a) * R, -40, Math.sin(a) * R); if (i < 120) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    const hg = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); hg.setIndex(idx); const m = new THREE.Mesh(hg, new THREE.MeshBasicMaterial({ color: C(L.hill).lerp(low, .62 - j * .22).lerp(C(L.rough), j * .16), side: THREE.DoubleSide, fog: false })); m.position.y = hole.drop - 2; g.add(m); }

  // Light. The shadow is drawn once, since nothing that casts it moves
  g.add(new THREE.HemisphereLight(L.amb, L.earth, 2.5)); const s = new THREE.DirectionalLight(L.sun, L.power), mid = -hole.L / 2; s.position.set(L.sunPos[0], L.sunPos[1], L.sunPos[2] + mid); s.target.position.set(0, hole.drop / 2, mid); s.castShadow = true; s.shadow.mapSize.set(4096, 4096); const q = hole.L / 2 + 30; Object.assign(s.shadow.camera, { left: -q, right: q, top: q, bottom: -q, near: 1, far: 320 }); s.shadow.bias = -.0012; s.shadow.normalBias = .25; g.add(s, s.target);
  g.fog = new THREE.Fog(low, 70, 420); g.sun = s;
  return g;
}
