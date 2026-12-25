// Everything solid that can move: rocks, planks, roofs, trees, ice. Own small physics so hundreds run on a phone.
import { ctx, THREE, V, G, GR, HALF, PHONE, clamp, mix, rnd, noise, seeded, pick } from './core.js';
import { place, ground, floorH, normalAt, waterH, wave, paint, paintAt, flats, ripple, dress, flowAt, cur } from './world.js';
import { puff, sound } from './fx.js';
import { crown, needles, leafSheet, greatTree } from './art.js';

export const bodies = [];
const types = {}, _m = new THREE.Matrix4(), _c = new THREE.Color(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
const paintGeo = (g, f) => { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { _c.set(f(p.getX(i), p.getY(i), p.getZ(i), i)); c.set([_c.r, _c.g, _c.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
export function join(gs) { gs = gs.map(g => g.index ? g.toNonIndexed() : g); const g = new THREE.BufferGeometry(); if (gs.some(q => q.attributes.uv && q.leaf)) { const u = gs.map(q => q.leaf ? q.attributes.uv.array : new Float32Array(q.attributes.position.count * 2).fill(.012)), o = new Float32Array(u.reduce((s, q) => s + q.length, 0)); let k = 0; for (const q of u) { o.set(q, k); k += q.length; } g.setAttribute('uv', new THREE.BufferAttribute(o, 2)); } for (const n of ['position', 'normal', 'color']) { const a = gs.map(q => q.attributes[n].array), o = new Float32Array(a.reduce((s, q) => s + q.length, 0)); let k = 0; for (const q of a) { o.set(q, k); k += q.length; } g.setAttribute(n, new THREE.BufferAttribute(o, 3)); } return g; }
export { paintGeo };
function lump(g, a, s) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 - a / 2 + a * noise(x * 1.7 + s + 9, y * 1.7 + z * 1.3 + 9); p.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return g; }

function roofQuarter() {       // One side of a pagoda roof with upswept corners; unit size, eave at z=+1
  const p = [], ix = [], n = 8, m = 5; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const v = j / m, u = i / n * 2 - 1, z = mix(.12, 1, v), y = 1.05 * (1 - v) ** 1.7 + .26 * Math.abs(u) ** 3 * v * v; p.push(u * z, y - .45, z - .62); }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const o = j * (n + 1) + i; ix.push(o, o + n + 1, o + 1, o + 1, o + n + 1, o + n + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return paintGeo(g, (x, y, z) => z > .3 ? '#f2d08a' : '#fff');
}
const leafy = g => { g.leaf = true; return g; };
const conifer = () => join([paintGeo(new THREE.CylinderGeometry(.13, .24, 2.2, 6).translate(0, -1.9, 0), () => '#6b4630'), paintGeo(new THREE.ConeGeometry(.8, 3.4, 7, 1, true).translate(0, .5, 0), () => '#1c4a34'), leafy(needles())]);
const blossom = leaf => { const gs = [paintGeo(new THREE.CylinderGeometry(.12, .26, 2.8, 6).translate(0, -1.6, 0), () => '#4d3327'), paintGeo(new THREE.CylinderGeometry(.06, .11, 1.5, 5).rotateZ(-.8).translate(.6, -.4, 0), () => '#4d3327'), paintGeo(new THREE.CylinderGeometry(.06, .11, 1.4, 5).rotateZ(.85).translate(-.55, -.3, .1), () => '#4d3327')];
  if (leaf) gs.push(leafy(crown([[0, 1.05, 0, 1.35, 1], [1.2, .4, .2, 1, .7], [-1.15, .5, .1, 1.05, .75], [.2, .45, 1.1, .95, .7], [-.1, .5, -1.1, 1, .7]], PHONE ? 20 : 34, .52, 3, .5, 1.12))); return join(gs); };
const mat = (o, k) => { const m = new THREE.MeshLambertMaterial({ vertexColors: true, ...o }); return k === undefined ? m : dress(m, k); };
export let lampMat;
export function buildBodies(scene) {
  const def = (n, cap, geo, m) => { const im = new THREE.InstancedMesh(geo, m, cap); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; for (let i = 0; i < cap; i++) { im.setMatrixAt(i, zero); im.setColorAt(i, _c.set('#fff')); } im.count = 0; scene.add(im); types[n] = { im, free: Array.from({ length: cap }, (_, i) => cap - 1 - i), dirty: true }; };
  const w = () => '#fff'; def('rock', 460, paintGeo(lump(new THREE.IcosahedronGeometry(1, 1), .5, 3), (x, y) => y > .35 ? '#fff' : '#d5cdc4'), mat({ flatShading: true }, 0));
  def('box', 600, paintGeo(new THREE.BoxGeometry(2, 2, 2), w), mat({}, 1)); def('roof', 130, roofQuarter(), mat({ side: THREE.DoubleSide }, 2)); lampMat = new THREE.MeshBasicMaterial({ color: '#ffb35c' }); def('lamp', 60, paintGeo(new THREE.SphereGeometry(1, 10, 7), (x, y) => Math.abs(y) > .85 ? '#5a2a18' : '#fff'), lampMat);
  const col = new THREE.CylinderGeometry(.82, 1, 2, 6, 3); const p = col.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), k = .85 + .3 * noise(Math.cos(a) * 2 + 9, y * 1.4 + Math.sin(a) * 2 + 9); p.setXYZ(i, p.getX(i) * k, y > .9 ? y - Math.cos(a) * .12 : y, p.getZ(i) * k); } def('column', 170, paintGeo(col.toNonIndexed(), (x, y) => y > .6 ? '#fff' : '#cfc4b8'), mat({ flatShading: true }, 0));
  const leaf = { map: leafSheet(), alphaTest: .4, side: THREE.DoubleSide }; def('pine', 80, conifer(), mat(leaf, 3)); def('blossom', 70, blossom(true), mat(leaf, 3)); def('isle', 40, paintGeo(col.toNonIndexed(), (x, y) => y > .6 ? '#86c840' : y > .2 ? '#a58a66' : '#8b7a70'), mat({ flatShading: true }, 0));
  greatTree(scene, V(16, Math.max(ground(16, -90), 40), -90), mat({ ...leaf, color: '#ffa3c4' }, 3), mat({ color: '#6b4a3c', vertexColors: false }, 0)); def('snag', 90, blossom(false), mat({}, 1));
  def('ice', 130, paintGeo(new THREE.CylinderGeometry(.04, 1, 2, 5, 1).toNonIndexed(), (x, y) => y > 0 ? '#b9e4f5' : '#4fa3cf'), mat({ flatShading: true, emissive: '#0f5f92', emissiveIntensity: .35 }));
  def('slab', 90, paintGeo(new THREE.BoxGeometry(2, 2, 2), (x, y) => y > 0 ? '#a9d9ee' : '#4b9cc8'), mat({ emissive: '#0f5f92', emissiveIntensity: .3 }));
  const jar = new THREE.LatheGeometry([[0, -1], [.6, -1], [.95, -.3], [.9, .3], [.5, .75], [.62, 1], [0, .95]].map(a => new THREE.Vector2(...a)), 10); jar.computeVertexNormals(); def('jar', 40, paintGeo(jar, (x, y) => y > .2 && y < .5 ? '#fff' : '#d9d0c8'), mat({}, 4));
}
const box = { isle: 1, box: 1, roof: 1, column: 1, slab: 1, pine: 1, blossom: 1, snag: 1, ice: 1 }, flam = { box: 1, pine: 1, blossom: 1, snag: 1, roof: 1 };

/** st: 0 standing (fixed until hit), 1 moving, 2 at rest. e = half size, r = collision radius. */
export function add(type, p, e, o = {}) {
  const T = types[type]; if (G.live && o.tmp !== false) o.life = Math.min(o.life || 4.5, type === 'slab' ? 1.8 : (e.isVector3 ? Math.max(e.x, e.y, e.z) : e) < .4 ? 1.6 : 4.5); if (o.life && bodies.length > (PHONE ? 620 : 900)) o.life *= .4; if (!T.free.length) { const old = bodies.find(b => b.type === type && b.tmp && b.st === 2) || bodies.find(b => b.type === type && b.tmp); if (!old) return null; remove(old); }
  const b = { type, slot: T.free.pop(), p: p.clone(), v: V(), q: new THREE.Quaternion(), w: V(), e: e.isVector3 ? e : V(e, e, e), st: 1, m: 1, hard: 4, life: 0, burn: 0, char: 0, still: 0, age: 0, color: new THREE.Color('#fff'), tmp: true, grow: 1, who: ctx.who, cast: ctx.cast, ...o };
  if (typeof o.color === 'string') b.color = new THREE.Color(o.color); else if (type === 'blossom' && !o.color) b.color = new THREE.Color('#ff9dbf'); if (o.yaw !== undefined) b.q.setFromAxisAngle(V(0, 1, 0), o.yaw);
  const s = [b.e.x, b.e.y, b.e.z].sort((a, c) => a - c); b.box = !!box[type]; b.R = Math.hypot(...s); b.r = b.box ? s[1] * .85 : s[0] * .95; if (type === 'pine' || type === 'blossom') { b.r = .5; b.R = b.e.y; } b.m = o.m || Math.max(.15, s[0] * s[1] * s[2] * 5); b.flam = !!flam[type] && !o.stone; if (o.v) b.v = o.v.clone();
  T.im.count = Math.max(T.im.count, b.slot + 1); bodies.push(b); show(b); return b;
}
export function remove(b) { const i = bodies.indexOf(b); if (i < 0) return; bodies.splice(i, 1); b.gone = true; types[b.type].im.setMatrixAt(b.slot, zero); types[b.type].im.instanceMatrix.needsUpdate = true; types[b.type].free.push(b.slot); }
const sc = V();
export function show(b) { const T = types[b.type], t = b.type, k = b.grow; if (b.vis || t !== 'pine' && t !== 'blossom' && t !== 'snag') sc.copy(b.e).multiplyScalar(k); else sc.setScalar(b.e.y / 3 * k); if (b.hid) sc.setScalar(0); _m.compose(b.p, b.q, sc); T.im.setMatrixAt(b.slot, _m); T.im.instanceMatrix.needsUpdate = true; _c.copy(b.color).lerp(black, b.char * .88); T.im.setColorAt(b.slot, _c); T.im.instanceColor.needsUpdate = true; }
const black = new THREE.Color('#15100e');

// ---- Finding what is near
const CELL = 4, GN = W2(); function W2() { return Math.ceil(HALF * 2 / CELL); } const grid = Array.from({ length: GN * GN }, () => []);
const gi = v => clamp(Math.floor((v + HALF) / CELL), 0, GN - 1);
function regrid() { for (const g of grid) g.length = 0; for (const b of bodies) grid[gi(b.p.z) * GN + gi(b.p.x)].push(b); }
const found = []; export function near(x, z, r) { found.length = 0; const a = gi(x - r - 2), b = gi(x + r + 2), c = gi(z - r - 2), d = gi(z + r + 2); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) for (const q of grid[j * GN + i]) if (!q.gone) found.push(q); return found; }
const lq = new THREE.Quaternion(), lp = V();
/** Pushes a ball out of a body. Returns depth (0 = clear) and fills n with the direction. */
export function touch(p, r, b, n) {
  if (!b.box) { n.subVectors(p, b.p); const L = n.length(), d = r + b.r * b.grow - L; if (d <= 0) return 0; n.multiplyScalar(1 / (L || 1)); return d; }
  let ex = b.e.x, ey = b.e.y, ez = b.e.z; if (b.type === 'pine' || b.type === 'blossom' || b.type === 'snag') ex = ez = .3; if (b.type === 'ice') ex = ez = b.e.x * .5; if (b.type === 'roof') { ex *= .72; ey *= .4; ez *= .5; }
  lp.subVectors(p, b.p).applyQuaternion(lq.copy(b.q).conjugate()); const cx = clamp(lp.x, -ex, ex), cy = clamp(lp.y, -ey, ey), cz = clamp(lp.z, -ez, ez); n.set(lp.x - cx, lp.y - cy, lp.z - cz); let L = n.length(), d;
  if (L < 1e-5) { const dx = ex - Math.abs(lp.x), dy = ey - Math.abs(lp.y), dz = ez - Math.abs(lp.z); if (dy <= dx && dy <= dz) { n.set(0, Math.sign(lp.y) || 1, 0); d = dy + r; } else if (dx < dz) { n.set(Math.sign(lp.x) || 1, 0, 0); d = dx + r; } else { n.set(0, 0, Math.sign(lp.z) || 1); d = dz + r; } } else { if (L >= r) return 0; n.multiplyScalar(1 / L); d = r - L; }
  n.applyQuaternion(b.q); return d;
}

// ---- Forces
export function wake(b, v, spin = 2) { if (b.st === 0) { b.st = 1; b.tmp = true; if (b.house) stress(b); if (b.flam && b.type === 'box') sound('wood', .5, b.p); if (b.type === 'blossom') puff('petal', b.p, V(0, 2, 0), 5, 22); } b.st = 1; b.still = 0; if (v) b.v.add(v); if (spin) { b.w.x += rnd(-spin, spin); b.w.y += rnd(-spin, spin); b.w.z += rnd(-spin, spin); } }
function stress(b) { const h = b.house, L = h.floors[b.floor]; L.left--; if (!h.hit) { h.hit = true; } if (L.left / L.total < .55 && !L.fell) { L.fell = true; G.chaos(12); sound('boom', .7, b.p); for (const o of [...bodies]) if (o.house === h && o.floor > b.floor && o.st === 0) { o.st = 1; o.tmp = true; o.v.set(rnd(-1.4, 1.4), 0, rnd(-1.4, 1.4)); o.w.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)); h.floors[o.floor].left--; h.floors[o.floor].fell = true; puff('dust', o.p, null, 2, .5, 1.3); } if (!h.counted) { h.counted = true; G.down = (G.down || 0) + 1; G.feat('demolish'); } } }
/** Explosion: throws everything within r. up adds lift. */
export function blast(p, r, f, up = .5) { for (const b of [...near(p.x, p.z, r)]) { const d = b.p.distanceTo(p); if (d > r + b.r) continue; const k = f * (1 - d / (r + b.r) * .75) / (1 + b.m * .12); if (b.st === 0 && k < b.hard * .8) continue; const v = V().subVectors(b.p, p).normalize().multiplyScalar(k); v.y += k * up; wake(b, v, k * .35); } }
export function shoveCone(p, dir, len, wide, f, up = .25) { const n = []; for (const b of [...near(p.x + dir.x * len / 2, p.z + dir.z * len / 2, len / 2 + wide)]) { const s = V().subVectors(b.p, p), a = s.dot(dir); if (a < -1 || a > len || s.addScaledVector(dir, -a).length() > wide * (.4 + a / len) + b.r) continue; const k = f * (1 - a / len * .55) / (1 + b.m * .1); if (b.st === 0 && k < b.hard) continue; const v = dir.clone().multiplyScalar(k); v.y += k * up; wake(b, v, k * .3); n.push(b); } return n; }
export function loosen(x, z, r) { for (const b of near(x, z, r)) if (b.st === 2 && Math.hypot(b.p.x - x, b.p.z - z) < r) { b.st = 1; b.still = 0; } }
export const igniteBody = (b, a = 1) => { if (b.flam && b.char < 1 && b.burn <= 0) { b.burn = a; return true; } };
export function rubble(p, r, n, v, color = '#8d7f70', type = 'rock') { if (G.live) n = Math.ceil(n * .5); for (let i = 0; i < n; i++) { const s = r * rnd(.55, 1.15); add(type, V(p.x + rnd(-r, r) * 1.5, p.y + rnd(-r, r), p.z + rnd(-r, r) * 1.5), s, { color, life: rnd(9, 18), v: V(v.x + rnd(-5, 5), v.y + rnd(1, 7), v.z + rnd(-5, 5)), w: V(rnd(-8, 8), rnd(-8, 8), rnd(-8, 8)) }); } }

const fv = V(), n0 = V(), rv = V(), cv = V(), tv = V(), im = V(), cr = V(), dq = new THREE.Quaternion();
function hitGround(b, x, y, z, first) {      // one contact point; returns depth
  const g = floorH(x, z), pen = g - y; if (pen <= 0) return 0; normalAt(x, z, n0); rv.set(x - b.p.x, y - b.p.y, z - b.p.z); cv.crossVectors(b.w, rv).add(b.v); const vn = cv.dot(n0), I = b.m * b.R * b.R * .32;
  if (vn < 0) { if (vn < -9 && first) impact(b, -vn, x, g, z); cr.crossVectors(rv, n0); const e = vn < -3 ? .22 : 0, j = -(1 + e) * vn / (1 / b.m + cr.lengthSq() / I); tv.copy(cv).addScaledVector(n0, -vn); const vt = tv.length(); im.copy(n0).multiplyScalar(j); if (vt > .01) { tv.multiplyScalar(1 / vt); cr.crossVectors(rv, tv); im.addScaledVector(tv, -Math.min(j * .65 + b.m * .12, vt / (1 / b.m + cr.lengthSq() / I))); } b.v.addScaledVector(im, 1 / b.m); b.w.addScaledVector(cr.crossVectors(rv, im), 1 / I); }
  return pen;
}
function impact(b, sp, x, y, z) { const big = b.R * sp; if (b.type === 'jar') { shatter(b); return; } if (b.type === 'ice') { shatter(b); return; } if (sp > 13 && b.type === 'box' && Math.max(b.e.x, b.e.y, b.e.z) > .55 && bodies.length < (PHONE ? 560 : 800)) { split(b); return; } if (big > 9) { puff('dust', V(x, y + .2, z), V(0, 1.5, 0), 2.5, Math.min(6, big / 7), Math.min(2.4, .6 + b.r)); sound(b.type === 'rock' || b.type === 'column' ? 'thud' : 'wood', clamp(big / 45, .1, 1), b.p); if (b.boulder && sp > 12) ctx.as(b.who, b.cast, () => b.boulder(b, sp)); } }
/** Snaps a plank, post or slab in two across its longest side. */
export function split(b, push) { if (b.gone || b.type !== 'box') return; const e = b.e.clone(), a = e.x >= e.y && e.x >= e.z ? 'x' : e.y >= e.z ? 'y' : 'z', L = e[a]; if (L < .3) return; sound('wood', .7, b.p); const k = rnd(.38, .62); for (const s of [-1, 1]) { const f = s < 0 ? k : 1 - k, h = e.clone(); h[a] = L * f * .98; const o = V(); o[a] = s * L * (1 - f); o.applyQuaternion(b.q); const v = b.v.clone().addScaledVector(o, 2 / L).add(V(rnd(-1.5, 1.5), rnd(0, 2), rnd(-1.5, 1.5))); if (push) v.addScaledVector(push, .5 + s * .2); const c = add('box', b.p.clone().add(o), h, { color: b.color, v, w: b.w.clone().add(V(rnd(-4, 4), rnd(-4, 4), rnd(-4, 4))), stone: !b.flam, life: rnd(16, 30), char: b.char, burn: b.burn }); if (c) c.q.copy(b.q); } puff('dust', b.p, null, 2, 2, .7); if (b.st === 0) { b.st = 1; if (b.house) stress(b); } remove(b); }
export function shatter(b) { if (b.gone) return; const ice = b.type === 'ice' || b.type === 'slab'; sound(ice ? 'ice' : 'clay', .8, b.p); if (ice) puff('snow', b.p, null, 5, 14, 1.4); else puff('dust', b.p, null, 2, 2); if (b.type === 'jar') { rubble(b.p, .16, 4, b.v, '#b5623c'); if (b.pop) b.pop(); } remove(b); }

const BUDGET = PHONE ? 160 : 400; let moving = 0, turn = 0;
export function stepBodies(dt) { const stride = Math.min(3, Math.ceil(moving / BUDGET) || 1); moving = 0; turn++;
  let loose = 0; regrid(); lampMat.color.setRGB(1, .55, .22).multiplyScalar(1 + cur.night * 4); const wn = V(wave.x, 0, wave.z);
  for (let i = bodies.length - 1; i >= 0; i--) { const b = bodies[i]; if (!b || b.gone) continue; b.age += dt;
    // In a duel, whatever has come to rest is cleared away, and only the newest loose pieces stay
    if (G.live) { if (b.held) b.age = 0; else if (!(b.life && b.age > b.life)) { if (b.st === 2 && (b.rest = (b.rest || 0) + dt) > (b.R < .6 ? .3 : 1)) b.life = b.age; else if (b.st !== 2) b.rest = 0; if (b.life && ++loose > 22) b.life = Math.min(b.life, b.age); } }
    if (b.grow < 1) { b.grow = Math.min(1, b.grow + dt * 5); show(b); }
    if (b.life && b.age > b.life) { if (b.type === 'slab' && !b.fell && !G.live) { b.fell = true; b.life += 3; wake(b); } else { b.grow = 1 - (b.age - b.life) * 1.5; if (b.grow <= .02) { remove(b); continue; } show(b); } }
    if (b.burn > 0) { b.char = Math.min(1, b.char + dt * (G.live ? .4 : .11)); const big = b.R; if (Math.random() < dt * 60 * .4) { const o = V(rnd(-b.e.x, b.e.x) * .8, rnd(-b.e.y, b.e.y) * .8, rnd(-b.e.z, b.e.z) * .8); if (b.type === 'pine' || b.type === 'blossom') o.x *= .5, o.z *= .5; o.applyQuaternion(b.q).add(b.p); puff('fire', o, V(0, 1.5, 0), .6, 1, .55 + Math.min(1, big * .28)); if (Math.random() < .13) puff('smoke', o, V(0, 2, 0), .5, 1, 1.1); if (Math.random() < .1) puff('ember', o, V(0, 2, 0), 2); }
      show(b); if (Math.random() < dt * .8) for (const o of near(b.p.x, b.p.z, 3)) if (o !== b && Math.random() < .3 && o.p.distanceTo(b.p) < b.R + o.R * .6 + .8) igniteBody(o); if (b.p.y < waterH(b.p.x, b.p.z)) { b.burn = 0; puff('steam', b.p, null, 1, 3); }
      if (b.char >= 1) { b.burn = 0; if (b.st === 0) wake(b); if (b.type === 'box') { b.life = b.age + rnd(3, 9); } if (b.type === 'pine' || b.type === 'blossom') { const { p, q, v, w } = b, e = b.e; remove(b); const s = add('snag', p, e, { v, m: 1.2, char: 1, life: 24 }); if (s) { s.q.copy(q); s.w.copy(w); } continue; } } }
    if (b.st !== 1) { if (b.st === 2 && wave.on && b.p.y < waterH(b.p.x, b.p.z)) wake(b); if (b.st === 0 && paintAt(b.p.x, b.p.z, 2) > 60 && b.p.y - b.e.y < ground(b.p.x, b.p.z) + 1) { igniteBody(b); if (Math.random() < dt * .4) wake(b); } continue; }
    // Moving. When very many pieces are in the air at once, each is only solved every second or third step (with a
    // longer time step) and glides in between, so a whole village coming down still costs about the same.
    moving++; if (stride > 1 && !b.held && !b.boulder && (b.slot + turn) % stride) { b.p.addScaledVector(b.v, dt); show(b); continue; } const D = b.held || b.boulder ? dt : dt * stride;
    if (b.held) { b.p.add(tv.copy(b.v).multiplyScalar(D)); } else { const z = G.zero; if (z && Math.hypot(b.p.x - z.x, b.p.z - z.z) < z.r) { b.v.y += ((z.y + 4 + (b.slot * 7 % 13) - b.p.y) * .7 - b.v.y * 1.1) * D; b.v.x *= 1 - D * .4; b.v.z *= 1 - D * .4; } else b.v.y -= GR * D; b.p.addScaledVector(b.v, dt); }
    const L = b.w.length(); if (L > 18) b.w.multiplyScalar(18 / L); if (L > .01) { dq.setFromAxisAngle(tv.copy(b.w).normalize(), Math.min(L, 18) * D); b.q.premultiply(dq); }
    const wh = waterH(b.p.x, b.p.z), fl = floorH(b.p.x, b.p.z); if (b.p.y < wh && wh > fl) { if (!b.wet) { b.wet = true; const sp = -b.v.y * b.r; if (sp > 4) { puff('spray', V(b.p.x, wh, b.p.z), V(0, Math.min(9, 3 + sp * .4), 0), 3 + b.r, Math.min(26, 6 + sp), 1.2); ripple(b.p.x, b.p.z, clamp(sp / 9, .3, 2.2)); sound('splash', clamp(sp / 20, .15, 1), b.p); } b.burn = 0; } const sub = clamp((wh - b.p.y) / (b.r + .2), 0, 1), k = Math.exp(-D * 2.2 * sub); b.v.multiplyScalar(k); b.w.multiplyScalar(k); b.v.y += GR * D * sub * (b.flam || b.type === 'slab' || b.type === 'ice' ? 1.45 : .45); if (!b.house || b.st === 1) { flowAt(b.p.x, b.p.z, fv); b.v.x += fv.x * D * 2 * sub; b.v.z += fv.z * D * 2 * sub; } if (wave.on && wh > 1.2) { const c = clamp(wave.h / 12) * D * 3.4; b.v.x += (wn.x * 25 - b.v.x) * c; b.v.z += (wn.z * 25 - b.v.z) * c; } } else b.wet = false;
    let pen = 0; if (!b.held) { if (b.box) { const e = b.e, tree = b.type === 'pine' || b.type === 'blossom' || b.type === 'snag'; for (let c = 0; c < 8; c++) { const ex = tree ? (c & 2 ? .8 : .22) : e.x; tv.set(c & 1 ? ex : -ex, c & 2 ? e.y : -e.y, c & 4 ? (tree ? ex : e.z) : -(tree ? ex : e.z)).applyQuaternion(b.q); if (b.p.y + tv.y < fl + 3) pen = Math.max(pen, hitGround(b, b.p.x + tv.x, b.p.y + tv.y, b.p.z + tv.z, c === 0 || !pen)); } } else pen = hitGround(b, b.p.x, b.p.y - b.r, b.p.z, true); if (b.gone) continue; if (pen > 0) { b.p.y += Math.min(pen, .5) * .75; b.w.multiplyScalar(Math.exp(-D * 1.5)); b.v.multiplyScalar(Math.exp(-D * .6)); } }
    // Against each other
    const sp2 = b.v.lengthSq(); if (sp2 > 1.5 || b.age % .2 < D) for (const o of [...near(b.p.x, b.p.z, b.r)]) { if (o === b || o.gone || (o.st === 1 && o.slot + o.type < b.slot + b.type) || b.held === o) continue; if (o.house && o.house === b.house && b.age < 1e9 && o.st === 0 && sp2 < 40) continue; const d = touch(b.p, b.r, o, n0); if (!d) continue; const vn = rv.subVectors(b.v, o.v).dot(n0); if (vn > 0) { continue; }
      const force = -vn * b.m; if (o.st === 0) { if (force > o.hard * 1.3) { const k = b.m / (b.m + o.m); wake(o, tv.copy(b.v).multiplyScalar(k * .95), 3); b.v.multiplyScalar(1 - .42 * (1 - k)); G.chaos(1.5); if (o.type === 'jar') shatter(o); if (o.type === 'ice') shatter(o); if (b.boulder && b.hot) igniteBody(o); continue; } b.v.addScaledVector(n0, -vn * 1.2); b.p.addScaledVector(n0, d * .8); b.w.multiplyScalar(.8); }
      else { if (o.st === 2 && force < .5 * o.m) { b.p.addScaledVector(n0, d * .5); b.v.addScaledVector(n0, -vn); continue; } if (o.st === 2) wake(o, null, 0); const j = -1.15 * vn / (1 / b.m + 1 / o.m); b.v.addScaledVector(n0, j / b.m); o.v.addScaledVector(n0, -j / o.m); const k = Math.min(d, .4) * .5; b.p.addScaledVector(n0, k * o.m / (b.m + o.m)); o.p.addScaledVector(n0, -k * b.m / (b.m + o.m)); } if (b.gone) break; }
    if (b.gone) continue; if (!b.held && b.v.lengthSq() + b.w.lengthSq() * .3 < .35 && pen > 0) { if ((b.still += D) > .5) { b.st = 2; b.v.set(0, 0, 0); b.w.set(0, 0, 0); } } else b.still = 0;
    if (paintAt(b.p.x, b.p.z, 2) > 90 && b.p.y - b.r < fl + .5) igniteBody(b); if (b.p.y < -14 || Math.abs(b.p.x) > 175 || Math.abs(b.p.z) > 175) { remove(b); continue; } show(b); }
}

// ---- The village, the trees, the trader's cart
const wood = ['#8a5a3a', '#7a4c30', '#96653f'], roofs = ['#2f7d78', '#a53f35', '#2d5f8d', '#c07a2a', '#5a7d3a'];
const houses = [[0, -8, 0, 4, 5, 1], [-17, 4, .5, 3.3, 2, 0], [17, 2, -.5, 3.4, 2, 2], [-15, -18, 1.2, 3.1, 2, 3], [16, -19, -1.1, 3.2, 3, 0], [-26, -7, 1.5, 2.9, 1, 4], [27, -9, -1.4, 2.9, 1, 1], [-10, 18, .2, 2.7, 1, 2]];
for (const [x, z, , w] of houses) flats.push([x, z, w + 2.5, 3]);
flats.push([0, 24, 7, 3], [0, 48, 5, 3.4]);
function house([x, z, yaw, w, n, rc]) {
  const h = { floors: [] }, up = V(0, 1, 0), at = (a, y, b) => V(a, 0, b).applyAxisAngle(up, yaw).add(V(x, y, z)); let y = 3, F = -1;
  const put = (t, a, yy, b, e, c, r = 0, o) => { const q = add(t, at(a, yy, b), e, { st: 0, tmp: false, yaw: yaw + r, color: c, house: h, floor: F, hard: 3.4, ...o }); if (q) h.floors[F].total = ++h.floors[F].left; };
  const lv = () => { F++; h.floors.push({ left: 0, total: 0 }); };
  for (let f = 0; f < n; f++) { const s = w * (1 - f * .13), H = f ? 1.05 : 1.25; lv(); if (!f) put('box', 0, y + .12, 0, V(s + .5, .22, s + .5), '#9a9084', 0, { stone: true, hard: 14 }); y += .34;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) put('box', a * s, y + H, b * s, V(.18, H, .18), pick(wood));
    for (let k = 0; k < 4; k++) { const c = Math.cos(k * Math.PI / 2), q = Math.sin(k * Math.PI / 2), g = s * .5; for (const u of k === 0 && !f ? [-.68, .68] : [-.5, .5]) { const l = k === 0 && !f ? .3 : .47; put('box', c * u * s + q * s, y + H, -q * u * s + c * s, V(s * l - .06, H - .05, .09), (f + k) % 2 ? '#efe0c2' : '#e6d2ae', k * Math.PI / 2); } }
    y += H * 2; lv(); const R = s + 1.25, rh = f === n - 1 ? 2.1 : 1.35; for (let k = 0; k < 4; k++) { const c = Math.cos(k * Math.PI / 2), q = Math.sin(k * Math.PI / 2), d = R * .62; put('roof', q * d, y + rh * .45, c * d, V(R, rh, R), roofs[rc], k * Math.PI / 2, { m: 5 }); } y += f === n - 1 ? rh * 1.5 : rh * .75; }
  for (const [a, b] of [[-1, 1], [1, 1], ...(n > 2 ? [[-1, -1], [1, -1]] : [])]) { const q = at(a * (w + .95), 5.35, b * (w + .95)); add('lamp', q, .26, { st: 0, tmp: false, hard: 1, m: .3, color: pick(['#ffffff', '#ffd9c2']) }); }
  if (n > 2) { put('box', 0, y + .5, 0, V(.12, 1.3, .12), '#e8b13a'); }
}
export const ISLES = [[-30, 33, -34], [26, 44, -40], [58, 29, 2], [-58, 41, 26], [4, 60, -62]];
function isles() {
  for (const [x, y, z] of ISLES) { for (let i = 0; i < 7; i++) { const a = i * 1.047, d = i ? 3.7 : 0; add('isle', V(x + Math.cos(a) * d, y - (i ? 2.5 + (i % 3) * .1 : 2.35), z + Math.sin(a) * d), V(2.35, 2.4 + (i % 2) * .5, 2.35), { st: 0, tmp: false, yaw: i, hard: 26, color: '#ffffff', isle: true }); } const u = add('isle', V(x, y - 6.6, z), V(2.9, 3, 2.9), { st: 0, tmp: false, hard: 26, color: '#d8c8b8', isle: true }); if (u) { u.q.setFromAxisAngle(V(1, 0, 0), Math.PI); show(u); } add('blossom', V(x + 3, y + 2.5, z + 2), V(1, 2.7, 1), { st: 0, tmp: false, hard: 3.6, m: 3 }); add('lamp', V(x - 3, y + .3, z), .32, { st: 0, tmp: false, hard: 1, m: .3 }); }
}
/** A few props per arena: cover to hide behind and break, and scenery round the rim. The same on both phones. */
function dressArena(a, R) {
  const y = a.h, o = { st: 0, tmp: false }, ring = (n, r, f, t = 0) => { for (let i = 0; i < n; i++) { const g = i / n * 6.283 + t; f(Math.cos(g) * r, Math.sin(g) * r, g, i); } }, lamp = (x, h, z) => add('lamp', V(x, h, z), .3, { ...o, hard: 30, m: .3 });
  const gate = z => { for (const s of [-1, 1]) add('box', V(s * 3.2, y + 2.5, z), V(.3, 2.5, .3), { ...o, color: '#c23b2e', m: 3 }); add('box', V(0, y + 4.1, z), V(3.6, .18, .2), { ...o, color: '#c23b2e', m: 3 }); add('box', V(0, y + 5.2, z), V(4.6, .26, .45), { ...o, color: '#2a3f4a', m: 3 }); };
  if (a.id === 'garden') { ring(4, 10.6, (x, z, g) => { add('column', V(x, y + .9, z), V(.75, 1.5, .75), { ...o, hard: 9, yaw: g, color: '#a89a84' }); lamp(x, y + 2.75, z); }, .785); ring(9, 17.4, (x, z, g, i) => { if (i % 3) add('blossom', V(x, y + 2.4 + R(), z), V(1, 2.6 + R(), 1), { ...o, hard: 3.6, m: 3 }); else add('rock', V(x, y + .3, z), .8 + R() * .4, { ...o, hard: 4, color: '#8d8378' }); }, .52); gate(-17.6); gate(17.6); }
  if (a.id === 'frost') { ring(4, 9.8, (x, z, g, i) => add('ice', V(x, y + 1.2, z), V(1.1, 2.3 + (i % 2) * .7, 1.1), { ...o, hard: 4, yaw: g }), .3); ring(10, 17.6, (x, z, g, i) => i % 2 ? add('pine', V(x, y + 2.6, z), V(1, 2.8 + R() * 1.4, 1), { ...o, hard: 3.6, m: 3 }) : add('rock', V(x, y + .25, z), .7 + R() * .5, { ...o, hard: 4, color: '#dcecf5' })); }
  if (a.id === 'ember') { ring(4, 9.4, (x, z, g, i) => add('column', V(x, y + .8, z), V(.8, 1.3 + (i % 3) * .5, .8), { ...o, hard: 9, yaw: g, color: '#51474b' })); ring(8, 16.7, (x, z, g, i) => add('rock', V(x, y + .3, z), .7 + R() * .7, { ...o, hard: 5, color: '#3b3337' }), .2); ring(4, 14.6, (x, z) => { add('column', V(x, y + .4, z), V(.35, 1, .35), { ...o, hard: 6, color: '#6d5a50' }); lamp(x, y + 1.75, z); }, .785); }
  if (a.id === 'sky') { ring(8, 15.6, (x, z, g, i) => { add('box', V(x, y + 1.9, z), V(.5, 1.9, .5), { ...o, hard: 6, stone: true, yaw: -g, color: '#efe4d0', m: 4 }); add('box', V(x, y + 3.95, z), V(.72, .16, .72), { ...o, hard: 4, stone: true, yaw: -g, color: '#d9a441', m: 2 }); if (i % 2) lamp(x, y + 4.5, z); }, .39); ring(3, 7.6, (x, z, g) => add('column', V(x, y + .6, z), V(.8, 1.1, .8), { ...o, hard: 9, yaw: g, color: '#d8ccb8' }), .5); isles(); }
}
export function populate() {
  while (bodies.length) remove(bodies[0]); const R = seeded(11); if (place.a) { dressArena(place.a, R); return; } houses.forEach(house);
  // Gate at the village edge
  const g = { floors: [{ left: 0, total: 3 }, { left: 0, total: 9 }] }, gp = (a, y, e, c, F) => { add('box', V(a, y, 24), e, { st: 0, tmp: false, color: c, house: g, floor: F, m: 3 }); g.floors[F].left++; }; gp(-3.4, 5.6, V(.32, 2.7, .32), '#b8392c', 0); gp(3.4, 5.6, V(.32, 2.7, .32), '#b8392c', 0); g.floors[0].total = 2; gp(0, 7.4, V(3.9, .2, .22), '#b8392c', 1); gp(0, 8.5, V(5, .28, .5), '#2a3f4a', 1); g.floors[1].total = 2;
  // Floating islands, hung from nothing. Hit one hard enough and it comes down.
  isles();
  // Bridge over the river
  for (let i = 0; i < 9; i++) { const f = i / 8 * 2 - 1; add('box', V(-39 + f * 7.6, 4.1 - f * f * 1.1, 20), V(.92, .12, 1.7), { st: 0, tmp: false, color: '#a8453a', hard: 4, m: 1.2 }); if (i % 2 === 0) for (const s of [-1, 1]) add('box', V(-39 + f * 7.6, 4.7 - f * f * 1.1, 20 + s * 1.6), V(.1, .5, .1), { st: 0, tmp: false, color: '#8a332c', hard: 2 }); }
  // Trader's cart
  add('box', V(7, 4.05, 14), V(1.5, .14, .9), { st: 0, tmp: false, color: wood[0], hard: 2 }); for (const s of [-1, 1]) { add('box', V(7 + s, 3.45, 14), V(.12, .45, .8), { st: 0, tmp: false, color: wood[1], hard: 2 }); add('box', V(7, 4.4, 14 + s * .85), V(1.5, .25, .06), { st: 0, tmp: false, color: wood[2], hard: 2 }); }
  for (let i = 0; i < 16; i++) add('rock', V(6 + (i % 5) * .5, 4.5 + (i / 10 | 0) * .4, 13.6 + (i % 10 / 5 | 0) * .5), .26, { st: 0, tmp: false, color: '#8fc653', hard: .5, m: .3, cabbage: true });
  for (let i = 0; i < 22; i++) { const [x, z, , w] = houses[i % 8], a = R() * 6.3, q = V(x + Math.cos(a) * (w + 1.4), 0, z + Math.sin(a) * (w + 1.4)); q.y = ground(q.x, q.z) + .5; add('jar', q, V(.4, .5, .4), { st: 0, tmp: false, color: pick(['#b5623c', '#3e6f86', '#c79a4a']), hard: 1, m: .5 }); }
  let t = 0; for (let i = 0; i < 1500 && t < (PHONE ? 84 : 112); i++) { const x = R() * 200 - 100, z = R() * 200 - 100, y = ground(x, z); if (y < 1.9 || waterH(x, z) > y || y > 22 || Math.hypot(x, z + 4) < 36 || Math.hypot(x, z - 48) < 6 || Math.abs(x) < 5 && z > 20) continue; const slope = Math.abs(ground(x + 1, z) - y) + Math.abs(ground(x, z + 1) - y); if (slope > .9 || noise(x * .06 + 50, z * .06 + 50) < .42) continue; const bl = noise(x * .04 + 80, z * .04) > .56 || z > 30 && R() < .5, s = bl ? 2.6 + R() * 1.6 : 3 + R() * 2.4; if (waterH(x, z) > y - .1 || waterH(x + 2, z) > y || waterH(x - 2, z) > y) continue; if (bodies.some(b => (b.type === 'pine' || b.type === 'blossom') && Math.hypot(b.p.x - x, b.p.z - z) < 3)) continue; if (add(bl ? 'blossom' : 'pine', V(x, y + s * .93, z), V(s * .35, s, s * .35), { st: 0, tmp: false, yaw: R() * 6, hard: 3.6, m: 3, color: bl ? new THREE.Color(R() < .58 ? pick(['#ff94ba', '#ffb3cf', '#ff7fa8']) : pick(['#7ec23c', '#9ccb3a', '#ffb52e'])) : new THREE.Color().setHSL(0, 0, .85 + R() * .3) })) t++; }
  for (let i = 0; i < 46; i++) { const x = R() * 190 - 95, z = R() * 190 - 95, y = ground(x, z), s = .4 + R() * R() * 2.2; if (y < -.5 || Math.hypot(x, z) < 24 || Math.hypot(x, z - 48) < 5) continue; add('rock', V(x, y + s * .3, z), s, { st: 0, tmp: false, hard: 3, color: pick(['#8d8378', '#7b746c', '#9a8d7c']) }); }
}
