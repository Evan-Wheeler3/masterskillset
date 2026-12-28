// The places: the projection booth, the hall you see through its window, and the street outside.
import * as THREE from 'three';
import { Vox, Solid, bake, dye, litMat, glowMat, person, rng } from './vox.js';

const { sin, cos, abs, PI } = Math, TAU = PI * 2;
export const SCREEN = { x: 0, y: -.4, z: -25, w: 8.4, h: 6.3 }, PX = 1.35, PZ = -1.25, LENS = 1.24;
const falls = (lights, p) => (nx, ny, nz) => { const o = [1]; for (const l of lights) { let s = 0; for (const q of l.pts) { const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d) || 1; s += l.pow / (1 + L * L * l.fall) * (.2 + .8 * Math.max(0, (d[0] * nx + d[1] * ny + d[2] * nz) / L)); } o[l.ch] = (o[l.ch] || 0) + s / l.pts.length; } return o; };
const setL = (m, i, hex, k) => { const c = new THREE.Color(hex); m.uniforms.uL.value[i].set(c.r * k, c.g * k, c.b * k); };
export { setL };
function picture(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; t.redraw = d => { d(g, w, h); t.needsUpdate = true; }; return t; }
export const texMat = (tex, k = 1) => new THREE.ShaderMaterial({ uniforms: { t: { value: tex }, k: { value: k }, c: { value: new THREE.Vector3(1, 1, 1) } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; uniform sampler2D t; uniform float k; uniform vec3 c; void main(){ gl_FragColor = vec4(texture2D(t,u).rgb*k*c, 1.); }' });
const lit = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; };

// ---------------------------------------------------------------- the booth
// Projector coordinates are voxels of 4 cm: y up from the floor, z towards the back. o = +1 when its open side faces right.
export const U = .04, PATH = [[42, -6], [38, 0], [36.5, -8.5], [30.5, -10.5], [25, -8.5], [23, -.5], [18.5, -5.5], [14, -9.5]], HUBS = [[52, -5], [10, -10]];
const FACE = 4.6;
export const onFace = (i, y, z) => new THREE.Vector3((i ? PX : -PX) + (i ? -1 : 1) * FACE * U, y * U, PZ + z * U);
function projector(i) {
  const o = i ? -1 : 1, v = new Vox(U, [i ? PX : -PX, 0, PZ], 3 + i); v.j = .05; const G = 0x40574f, D = 0x2b3836, ST = 0x98a19e, BR = 0xc99b48, B = (x, y, z, w, h, d, c) => v.box(o > 0 ? x : -x - w, y, z, w, h, d, c);
  B(-6, 0, -9, 12, 2, 22, D); B(-4, 2, -5, 7, 16, 10, G); B(-5, 18, -13, 9, 3, 31, D);
  B(-6, 21, 4, 12, 17, 15, G); B(-6, 38, 5, 12, 1, 13, D); B(-5, 39, 7, 10, 1, 9, D); v.cyl(1, 0, 40, 11, 2.6, 33, 0x59625f); v.cyl(1, 0, 44, 11, 3.4, 1, BR);
  for (let k = 0; k < 4; k++) B(6, 23 + k * 2, 15, 1, 1, 3, 0x141a19); B(6, 23, 5, 1, 13, 9, D); B(7, 26, 7, 1, 7, 5, BR); B(7, 27, 8, 1, 5, 3, null); B(-6, 21, 19, 12, 17, 1, D); B(-2, 28, 20, 4, 4, 2, BR);
  B(-4, 21, -11, 6, 19, 13, ST); B(2, 22, -11, 1, 17, 12, 0x6c7774); B(-4, 40, -10, 6, 1, 11, D); B(-1, 29, 2, 3, 5, 3, 0x1c2221);
  B(2, 27, -12, 2, 8, 2, BR); B(-3, 41, -7, 4, 16, 4, D); B(0, 50, -7, 4, 4, 4, D); B(0, 8, -12, 4, 4, 9, D);
  v.cyl(2, 0, LENS / U, -14, 2.2, 3, D); v.cyl(2, 0, LENS / U, -18, 2.8, 4, (x, y, z) => z % 2 ? BR : 0xe0b866); v.cyl(2, 0, LENS / U, -18, 1.8, 1, null); return v;
}
const reelVox = () => { const v = new Vox(U, [-.5 * U, 0, 0], 4); v.cyl(0, 0, 0, 0, 10, 1, (x, y, z, d) => { const a = ((Math.atan2(z + .5, y + .5) / TAU * 5) % 1 + 1) % 1; return d > 3 && d < 8 && a > .22 && a < .78 ? null : d < 1.6 ? 0xc99b48 : 0x949ea0; }); return v; };
const woundVox = () => new Vox(U, [-.5 * U, 0, 0], 5).cyl(0, 0, 0, 0, 9, 1, 0x4a2a1c);

export function makeBooth(scene, owned) {
  const mat = litMat(), root = new THREE.Group(), B = { root, mat, items: {} }; scene.add(root);
  const L = [{ ch: 1, pts: [[-.15, 2.1, .3], [.15, 2.1, .3], [0, 2.05, .5]], pow: 1.5, fall: .3 }, { ch: 2, pts: [[.28, 1.32, 2.15]], pow: 1.5, fall: 1.4 }, { ch: 3, pts: [-2.4, -1.2, 0, 1.2, 2.4].flatMap(x => [[x, 2.5, -1.95], [x, 2.5, 2.3]]), pow: 1, fall: .5 }, { ch: 4, pts: [[-.4, 1.55, -2.1], [.4, 1.6, -2.1]], pow: 1, fall: .35 },
    { ch: 5, pts: [[-PX + .42, 1.19, PZ + .38]], pow: 1, fall: 1.1 }, { ch: 6, pts: [[PX - .42, 1.19, PZ + .38]], pow: 1, fall: 1.1 }, { ch: 7, pts: [[1.72, .5, 1.75], [1.0, 1.12, 2.0]], pow: 1, fall: 3 }];
  B.lights = L; const solid = new Solid([-3, -.1, -2.7], [3, 3, 2.8], .05), parts = [], use = (v, o) => { solid.add(v); parts.push([v, o]); return v; };
  // Shell, 10 cm voxels
  const wood = [0x6a4530, 0x74503a, 0x5f3d2a, 0x7a5640], sh = new Vox(.1, [0, 0, 0], 2); sh.j = .05;
  sh.box(-29, -1, -23, 58, 1, 50, (x, y, z) => wood[((x >> 1) * 7 + (((z + (x >> 1) * 5) >> 4) * 3)) & 3]).box(-29, 28, -23, 58, 1, 50, 0x3f4a4c);
  const wall = (x, y, z) => y < 9 ? (y === 8 ? 0x8a6040 : (x + z) & 1 ? 0x5a3c2c : 0x64442f) : y === 9 ? 0x9a7048 : 0x7f9a90;
  sh.box(-29, 0, -22, 1, 28, 48, wall).box(28, 0, -22, 1, 28, 48, wall).box(-28, 0, 26, 56, 28, 1, wall).box(-25, 0, 26, 9, 20, 1, 0x6e3428).box(-25, 0, 26, 1, 20, 1, 0x3f2a1e).box(-17, 0, 26, 1, 20, 1, 0x3f2a1e).box(-25, 20, 26, 9, 1, 1, 0x3f2a1e).box(-18, 9, 26, 1, 2, 1, 0xd8b060); use(sh, { inside: [-28, 0, -22, 28, 28, 26] });
  const fr = new Vox(.1, [0, 0, 0], 2); fr.j = .05; fr.box(-29, 0, -25, 58, 28, 3, wall).box(-9, 11, -23, 18, 10, 2, 0x8a6040).box(-8, 12, -25, 16, 8, 4, null).box(-9, 11, -22, 18, 1, 2, 0x9a7048); for (const s of [-1, 1]) { const x = s < 0 ? -15 : 12; fr.box(x - 1, 10, -23, 5, 5, 2, 0x33403e).box(x, 11, -25, 3, 3, 4, null); } use(fr);
  // Furniture, 5 cm voxels
  const f = new Vox(.05, [0, 0, 0], 6); f.j = .06;
  f.box(-34, 15, 39, 54, 2, 13, (x, y, z) => wood[z & 3]).box(-34, 0, 39, 2, 15, 13, 0x4a3022).box(18, 0, 39, 2, 15, 13, 0x4a3022).box(-32, 4, 41, 50, 1, 11, 0x5a3c2c); // bench
  f.box(-34, 30, 45, 44, 1, 7, 0x74503a).box(-34, 39, 45, 44, 1, 7, 0x74503a); for (const x of [-34, -12, 9]) f.box(x, 29, 45, 1, 12, 7, 0x5a3c2c); // shelves
  const tin = [0xb9bfc0, 0xa8503c, 0xc9a04a, 0x5f7f86, 0x9aa2a4], r = rng(9); for (const y of [31, 40]) for (let x = -30; x < 7; x += 8) { if (abs(x + 12) < 4) continue; for (let k = 0, n = 2 + r() * 3 | 0; k < n; k++) f.cyl(1, x, y + k * 2, 48.5, 3.4, 1, tin[r() * 5 | 0]).cyl(1, x, y + k * 2 + 1, 48.5, 3.2, 1, tin[r() * 5 | 0]); }
  for (const x of [-22, -6]) f.box(x - 1, 17, 44, 3, 1, 5, 0x2b3836).box(x, 18, 46, 1, 8, 1, 0x2b3836); // rewinds
  f.box(4, 17, 45, 4, 1, 4, 0x2f5a46).box(5, 18, 47, 1, 9, 1, 0xc99b48).box(3, 26, 41, 5, 2, 7, 0x2f7a56); // bench lamp
  f.box(-31, 5, 42, 9, 6, 8, 0x8a6040).box(-14, 5, 42, 7, 4, 7, 0x5f7f86).box(-4, 5, 43, 8, 3, 6, 0xa8503c);
  f.box(-54, 0, 6, 9, 9, 9, 0x7a3b30).box(-56, 9, 5, 3, 9, 11, 0x8a463a).box(-54, 9, 5, 9, 4, 2, 0x8a463a).box(-54, 9, 14, 9, 4, 2, 0x8a463a); // armchair
  f.box(-6, 0, -43, 12, 9, 9, (x, y, z) => y === 8 || y === 0 ? 0x9a7048 : 0x7a5640); // crate under the window
  f.box(31, 0, 38, 9, 12, 10, 0x39403f).box(30, 12, 37, 11, 1, 12, 0x596361).box(32, 4, 37, 7, 5, 1, 0x141a19); // stove
  f.box(-20, 0, 6, 40, 1, 24, (x, y, z) => { const e = Math.min(x + 20, 19 - x, z - 6, 29 - z); return e === 1 || e === 4 ? 0xd8b070 : (x + z) % 6 === 0 && e > 5 ? 0xc07a4a : 0x7a2f35; }); use(f); // rug
  B.solid = solid; [0, 1].forEach(i => use(projector(i)));
  for (const [v, o] of parts) root.add(new THREE.Mesh(bake(v.geo(o), solid, L), mat));
  const small = (fn, p, s = .05, to = root) => { const v = new Vox(s, [0, 0, 0], 8); v.j = .05; fn(v); const m = lit(dye(v.geo(), falls(L, p)), mat, ...p); to.add(m); return m; }; B.small = small;
  // Lamps
  small(v => v.cyl(1, 0, 0, 0, 5, 1, 0x2f5a46).cyl(1, 0, 1, 0, 3, 1, 0x2f5a46).box(0, 2, 0, 1, 14, 1, 0x1d1a1a), [0, 2.12, .4]); B.bulb = lit(new THREE.BoxGeometry(.12, .1, .12), glowMat(0xffc878, 3), .02, 2.08, .42); B.desk = lit(new THREE.BoxGeometry(.2, .02, .28), glowMat(0xffc070, 2.4), .27, 1.29, 2.2); root.add(B.bulb, B.desk);
  B.peep = [0, 1].map(i => { const m = lit(new THREE.BoxGeometry(.03, .2, .12), glowMat(0xffd9a0, 0), (i ? 1 : -1) * (PX - 7.4 * U), 29.5 * U, PZ + 9.5 * U); root.add(m); return m; });
  B.eye = [0, 1].map(i => { const m = lit(new THREE.BoxGeometry(.12, .12, .02), glowMat(0xfff0d0, 0), i ? PX : -PX, LENS, PZ - 17 * U); root.add(m); return m; });
  // Reels on both machines and on the bench
  const rg = reelVox().geo(), wg = woundVox().geo(); B.reels = [0, 1].map(i => HUBS.map(([y, z]) => { const p = onFace(i, y, z), g = new THREE.Group(), a = lit(dye(rg.clone(), falls(L, p.toArray())), mat), b = lit(dye(wg.clone(), falls(L, p.toArray())), mat); a.position.x = (i ? -1 : 1) * U * .9; g.position.copy(p); g.add(a, b); g.film = b; root.add(g); return g; }));
  B.bench = [-22, -6].map(x => { const p = [(x + .5) * .05, 26 * .05, 45 * .05], g = new THREE.Group(), a = lit(dye(rg.clone(), falls(L, p)), mat), b = lit(dye(wg.clone(), falls(L, p)), mat); g.rotation.y = PI / 2; g.position.set(...p); a.position.x = U * 1.05; const spin = new THREE.Group(); spin.add(a, b); g.add(spin); g.spin = spin; g.film = b; g.scale.setScalar(.92); root.add(g); return g; });
  B.crank = small(v => v.box(0, 0, 0, 1, 5, 1, 0xc99b48).box(0, 4, -3, 1, 1, 3, 0x8a463a), [-5.4 * .05, 26 * .05, 42.6 * .05], .04);
  B.rollers = [0, 1].map(i => [[PATH[1], 1.7], [PATH[5], 1.7], [PATH[6], 1.3]].map(([[y, z], r]) => { const s = i ? -1 : 1, p = onFace(i, y + .4, z + (z > -2 ? 1.8 : -1.6)), m = small(v => v.cyl(0, 0, 0, 0, r + .8, 3, (x, a, b, d) => d > r ? (a + b & 1 ? 0xc99b48 : null) : 0xdfe4e4), p.toArray(), .03); m.position.x -= s > 0 ? .07 : .02; return m; }));
  // Posters
  const post = (seed, bg, fg, word) => picture(24, 34, (g, w, h) => { g.fillStyle = '#e9ddc0'; g.fillRect(0, 0, w, h); g.fillStyle = bg; g.fillRect(1, 1, w - 2, h - 2); const q = rng(seed); g.fillStyle = fg; g.beginPath(); g.arc(12, 13, 7, 0, 7); g.fill(); g.fillStyle = '#20222b'; for (let i = 0; i < 6; i++) g.fillRect(2 + i * 3.5, 22 - q() * 9, 3, 9); g.fillRect(1, 21, 22, 3); g.fillStyle = '#e9ddc0'; for (let i = 0; i < word; i++) g.fillRect(4 + i * 3, 26, 2, 4); g.fillRect(6, 31, 12, 1); });
  B.posters = [[-2.79, 1.72, -1.1, PI / 2, post(3, '#8a3a30', '#f0c060', 5)], [-2.79, 1.72, 1.7, PI / 2, post(5, '#2f5a6a', '#f4e6c0', 4)], [2.79, 1.72, -.6, -PI / 2, post(8, '#3a3560', '#e8e0d0', 5)], [2.79, 1.72, .7, -PI / 2, post(13, '#46603a', '#e89a50', 4)]].map(([x, y, z, ry, t]) => { const m = lit(new THREE.PlaneGeometry(.68, .96), texMat(t, .3), x, y, z); m.rotation.y = ry; root.add(m); return m; });
  // Clock
  B.clock = lit(new THREE.PlaneGeometry(.42, .42), texMat(picture(21, 21, g => { g.fillStyle = '#7a5640'; g.fillRect(0, 0, 21, 21); g.fillStyle = '#f0e6cc'; g.fillRect(2, 2, 17, 17); g.fillStyle = '#20222b'; g.fillRect(10, 4, 1, 7); g.fillRect(10, 10, 5, 1); }), .4), 0, 2.42, -2.18); root.add(B.clock);
  // Things you can buy
  const item = (id, fn) => { const g = new THREE.Group(); root.add(g); fn(g); g.visible = owned(id); B.items[id] = g; return g; };
  item('strings', g => { const cols = [0xffc060, 0xff8a60, 0xffe0a0, 0x9ad8d0]; let n = 0; const row = (a, b) => { for (let i = 0; i <= 14; i++) { const u = i / 14, m = lit(new THREE.BoxGeometry(.06, .08, .06), glowMat(cols[n++ % 4], 2), a[0] + (b[0] - a[0]) * u, 2.66 - abs(sin(u * PI * 3)) * .16, a[1] + (b[1] - a[1]) * u); g.add(m); } }; row([-2.7, -2.1], [2.7, -2.1]); row([2.7, -2.1], [2.7, 2.5]); row([2.7, 2.5], [-2.7, 2.5]); row([-2.7, 2.5], [-2.7, -2.1]); });
  item('kettle', g => { small(v => v.ball(0, 3, 0, 3.6, 3, 3.6, 0xc9563c).cyl(1, 0, 6, 0, 1, 1, 0x2a2a30).box(3, 3, -1, 2, 1, 2, 0xc9563c).box(4, 4, -1, 1, 1, 2, 0xc9563c).box(-3, 7, 0, 6, 1, 1, 0x2a2a30).box(-3, 5, 0, 1, 2, 1, 0x2a2a30).box(2, 5, 0, 1, 2, 1, 0x2a2a30), [1.76, .65, 2.12], .045, g); B.mug = small(v => v.cyl(1, 0, 0, 0, 2.4, 4, (x, y, z, d) => d < 1.6 && y ? (y === 3 ? null : 0x8a4a24) : 0xf0e6d2).box(2, 1, 0, 2, 1, 1, 0xf0e6d2).box(2, 3, 0, 2, 1, 1, 0xf0e6d2).box(3, 2, 0, 1, 1, 1, 0xf0e6d2), [.62, 1.2, -2.15], .03, g); });
  item('plant', g => { small(v => { v.cyl(1, 0, 0, 0, 4, 6, 0xb8653f); const r = rng(5); for (let i = 0; i < 16; i++) { const a = i * 2.4, l = 4 + r() * 5; for (let k = 0; k < l; k++) v.set(cos(a) * k * .8 | 0, 6 + k * 1.5 - k * k * .1 | 0, sin(a) * k * .8 | 0, i % 3 ? 0x4f8a4c : 0x6aa85a); } }, [2.45, 0, -1.6], .055, g); small(v => { v.cyl(1, 0, 0, 0, 3, 4, 0x5f7f86); const r = rng(7); for (let i = 0; i < 9; i++) { const x = r() * 7 - 3 | 0, z = r() * 6 - 3 | 0; for (let k = 0, n = 5 + r() * 14; k < n; k++) v.set(x + (z > 0 ? 0 : k & 1), 4 - k, -2 - (z & 1), 0x5a9a58); } v.ball(0, 5, 0, 4, 2, 3, 0x5a9a58); }, [.3, 2.02, 2.42], .045, g); });
  item('cushion', g => small(v => v.box(-6, 0, -4, 12, 1, 8, 0x3f6a7a).box(-5, 1, -3, 10, 1, 6, 0x4f8094), [0, .45, -1.93], .045, g));
  item('radio', g => { small(v => v.box(-5, 0, -2, 10, 6, 5, 0x8a5230).box(-4, 6, -2, 8, 1, 5, 0x8a5230).box(-3, 7, -2, 6, 1, 5, 0x8a5230).box(-4, 1, -3, 4, 4, 1, 0xd8b070).box(1, 1, -3, 1, 1, 1, 0xc99b48).box(3, 1, -3, 1, 1, 1, 0xc99b48), [.84, .85, 2.2], .045, g); g.add(lit(new THREE.BoxGeometry(.13, .07, .02), glowMat(0xffc060, 1.6), .95, 1.02, 2.06)); });
  // The cat
  const cp = [0, .54, -1.93], cg = new THREE.Group(); cg.position.set(...cp); root.add(cg); const C = 0xd98a3d, D = 0xb8682a; B.cat = cg;
  const cv = (fn, x = 0, y = 0, z = 0) => { const v = new Vox(.036, [0, 0, 0], 3); fn(v); const m = lit(dye(v.geo(), falls(L, cp)), mat, x, y, z); cg.add(m); return m; };
  cg.body = cv(v => v.ball(0, 2, 0, 6, 3.4, 4, (x, y) => (x & 3) === 1 && y > 1 ? D : C).box(-5, 0, 2, 4, 1, 2, 0xf3e6d2)); cg.head = cv(v => v.box(-3, 0, -2, 5, 4, 4, C).box(-3, 4, -1, 1, 1, 1, D).box(1, 4, -1, 1, 1, 1, D).box(-2, 0, 2, 3, 1, 1, 0xf3e6d2).box(-1, 3, -2, 1, 1, 4, D).set(-3, 2, 1, 0x4a2a18).set(1, 2, 1, 0x4a2a18).set(-1, 1, 2, 0xd87a70), -.17, .07, .1); cg.tail = cv(v => { for (let k = 0; k < 9; k++) v.box(k, 0, k < 6 ? 0 : 1, 1, 1, 2, k % 3 ? C : D); }, .1, .02, .11); cg.visible = false;
  // Film strip segments, reused for both machines
  const sg = new THREE.BoxGeometry(.05, .012, 1); B.strip = Array.from({ length: 2 * (PATH.length + 2) }, () => { const m = lit(sg, glowMat(0x9a4f22, .5)); m.visible = false; root.add(m); return m; });
  B.dots = PATH.map(() => { const m = lit(new THREE.BoxGeometry(.05, .05, .05), glowMat(0xffd070, 2)); m.visible = false; root.add(m); return m; });
  return B;
}

// ---------------------------------------------------------------- the hall
export function makeHall(scene, plush) {
  const mat = litMat(), root = new THREE.Group(), H = { root, mat }; scene.add(root);
  const L = [{ ch: 1, pts: [[-6.2, 1, -8], [6.2, 1, -8], [-6.2, 1, -14], [6.2, 1, -14], [-6.2, 1, -20], [6.2, 1, -20], [0, 3.5, -14]], pow: 4.6, fall: .06 }, { ch: 2, pts: [[-3, -3.7, -23.2], [0, -3.7, -23.2], [3, -3.7, -23.2]], pow: 2, fall: .09 }, { ch: 4, pts: [[-2.5, -.4, -24.2], [2.5, -.4, -24.2], [0, 1.5, -24.2], [0, -2, -24.2]], pow: 2.6, fall: .025 }];
  const S = new Solid([-7.5, -6, -27], [7.5, 5.5, -2], .25), parts = [], use = (v, o) => { S.add(v); parts.push([v, o]); };
  const floorY = z => -4.9 + Math.floor((z + 22) / 1.5) * .18, v = new Vox(.25, [0, 0, 0], 4); v.j = .06;
  for (let z = -108; z < -10; z++) { const y = Math.floor(floorY(z * .25) / .25); v.box(-28, y - 1, z, 56, 1, 1, (x, a, c) => abs(x + .5) < 3 ? (abs(x + .5) > 2 ? 0xc99b48 : 0x9a2a38) : (x * 3 + c * 5) % 7 === 0 ? 0x7a3a40 : 0x54262e); }
  const side = (x, y, z) => { const p = ((z % 16) + 16) % 16; return p < 3 ? (p === 1 ? 0xe0b860 : 0xb98a40) : y < -9 ? 0x4a2a24 : y === -9 || y === 11 ? 0xd0a24c : p === 4 || p === 14 ? 0x7a2a34 : 0x8e3a40; };
  v.box(-29, -24, -108, 1, 44, 98, side).box(28, -24, -108, 1, 44, 98, side).box(-28, 19, -108, 56, 1, 98, 0x24345c);
  for (const s of [-1, 1]) for (let y = 14; y < 19; y++) v.box(s < 0 ? -28 : 27 - (y - 14), y, -108, y - 13, 1, 98, y === 14 ? 0xd0a24c : 0x2c3f6c);
  // Proscenium arch around the picture
  v.box(-28, -24, -97, 56, 44, 1, 0x7a2f38); for (let k = 0; k < 5; k++) v.box(-23 + k, -20, -96 + 0, 46 - 2 * k, 35 - k, 1 + (4 - k >> 1), [0xb98a40, 0xe0b860, 0x9a3038, 0xe0b860, 0x8a6430][k]); v.box(-18, -16, -98, 36, 28, 6, null); v.box(-20, -24, -95, 40, 7, 4, (x, y) => y === -18 ? 0xd0a24c : (x & 3) === 0 ? 0x8a6430 : 0x5a2a28); v.box(-18, -17, -104, 36, 1, 12, 0x4a3022); v.box(-28, -24, -105, 56, 44, 1, 0x1a1418);
  v.ball(0, 15, -92, 4, 4, 2, 0xf0dca0); v.ball(1.6, 16, -90, 3.4, 3.4, 3, null); use(v, { inside: [-28, -30, -104, 28, 19, -10] });
  H.seats = []; for (let i = 0; i < 11; i++) for (let k = 0; k < 14; k++) { const x = (k < 7 ? -1 : 1) * (1.15 + (k % 7) * .8), z = -20.6 + i * 1.5; H.seats.push([x, Math.floor(floorY(z) / .25) * .25, z]); }
  const st = (red, dark) => { const w = new Vox(.1, [0, 0, 0], 5); w.j = .05; for (const [x, y, z] of H.seats) { const a = Math.round(x * 10), b = Math.round(y * 10), c = Math.round(z * 10); w.box(a - 3, b + 3, c - 3, 6, 1, 5, red).box(a - 3, b + 4, c + 2, 6, 5, 1, red).box(a - 2, b + 9, c + 2, 4, 1, 1, red).box(a - 4, b, c - 2, 1, 6, 4, dark).box(a + 3, b, c - 2, 1, 6, 4, dark); } return w; };
  const seatA = st(0x6e5444, 0x3a2a22), seatB = st(0xb02a3c, 0xb98a40); S.add(seatA); for (const [w, o] of parts) root.add(new THREE.Mesh(bake(w.geo(o), S, L, { reach: 1.4 }), mat));
  H.old = new THREE.Mesh(bake(seatA.geo(), S, L, { reach: .8, shadow: false }), mat); H.plush = new THREE.Mesh(bake(seatB.geo(), S, L, { reach: .8, shadow: false }), mat); root.add(H.old, H.plush); H.setPlush = p => { H.old.visible = !p; H.plush.visible = p; }; H.setPlush(plush);
  // Stars in the painted ceiling, wall lamps, foot lights
  const q = rng(8), M = new THREE.Matrix4(); H.stars = new THREE.InstancedMesh(new THREE.BoxGeometry(.05, .02, .05), glowMat(0xfff0c8, 1.4), 170); for (let i = 0; i < 170; i++) { const k = .5 + q() * 1.6; H.stars.setMatrixAt(i, M.makeScale(k, 1, k).setPosition(q() * 11 - 5.5, 4.72, -4 - q() * 19)); }
  const sc = []; for (const x of [-6.8, 6.8]) for (const z of [-7.6, -11.6, -15.6, -19.6]) for (let k = 0; k < 4; k++) sc.push([x - Math.sign(x) * .05, .4 + k * .26, z + .1, 1 + k * .55]); H.sconce = new THREE.InstancedMesh(new THREE.BoxGeometry(.1, .2, .25), glowMat(0xffc070, 1), sc.length); sc.forEach(([x, y, z, k], i) => H.sconce.setMatrixAt(i, M.makeScale(1, 1, k).setPosition(x, y, z)));
  H.foot = new THREE.InstancedMesh(new THREE.BoxGeometry(.2, .12, .12), glowMat(0xffb060, 1), 18); for (let i = 0; i < 18; i++) H.foot.setMatrixAt(i, M.makeTranslation(-4.25 + i * .5, -4.18, -22.7)); root.add(H.stars, H.sconce, H.foot);
  // Curtain
  H.curtain = [-1, 1].map(s => { const c = new Vox(.125, [0, 0, 0], 3); c.j = .04; for (let x = 0; x < 37; x++) { const d = Math.round(sin(x * .9) * 1); c.box(s < 0 ? x : -x - 1, 0, d, 1, 58, 2, (a, y) => y < 2 ? 0xd0a24c : d > 0 ? 0xb52a40 : d < 0 ? 0x7a1a2c : 0x982236); } c.at = [s * 4.55, -4, -24.45]; const m = new THREE.Mesh(bake(c.geo(), S, L, { shadow: false }), mat); m.geometry.translate(-s * 4.55, 0, 0); m.position.x = s * 4.55; root.add(m); return m; });
  // Audience: six kinds of people seen from behind
  const fn = (nx, ny, nz) => [1, .5 + .3 * abs(nx) + .3 * Math.max(0, ny), Math.max(0, -nz) * .1, 0, .06 + Math.max(0, -nz) * .5 + Math.max(0, ny) * .3 + abs(nx) * .22]; const kinds = [[0x3c5a86, 0x3a2618, 0], [0x9a4a45, 0x7a4a22, 1], [0x5a5048, 0x2a2420, 2], [0x4a7a62, 0xc9a05a, 1], [0x7a6a4a, 0x8a8a8a, 3], [0x6a4a7a, 0x241c1c, 0]];
  const order = H.seats.map((_, i) => i).sort((a, b) => sin(a * 91.7) - sin(b * 91.7)), per = Math.ceil(order.length / 6);
  H.crowd = kinds.map(([coat, hair, hat], k) => { const v = new Vox(.09, [0, 0, 0], k + 2); v.j = .05; v.box(-3, 0, -2, 6, 5, 3, coat).box(-2, 5, -2, 4, 4, 4, 0xe0a880).box(-2, 6, 0, 4, 4, 2, hair).box(-2, 9, -2, 4, 1, 4, hair); if (hat === 1) v.box(-3, 5, 0, 6, 4, 3, hair); if (hat === 2) v.box(-4, 9, -4, 8, 1, 8, 0x3a3430).box(-2, 10, -2, 4, 2, 4, 0x3a3430); if (hat === 3) v.box(-2, 10, -3, 4, 1, 5, 0x5a4a3a); const m = new THREE.InstancedMesh(dye(v.geo(), fn), mat, per); m.frustumCulled = false; m.ids = order.filter((_, i) => i % 6 === k); m.count = m.ids.length; root.add(m); return m; });
  H.people = (n, t, mood) => { const pick = n / order.length; H.crowd.forEach((m, k) => { m.ids.forEach((id, j) => { const [x, y, z] = H.seats[id], on = Math.min(1, Math.max(0, pick * m.ids.length - j)), s = sin(id * 7.7), up = mood ? abs(sin(t * 5 + id)) * .05 * mood : 0; M.makeRotationZ(sin(t * (.25 + abs(s) * .2) + id) * .05).setPosition(x + s * .05, y + .38 + up + sin(t * .7 + id) * .008 - (on < 1 ? (1 - on) * 1.2 : 0), z - .05); if (!on) M.makeScale(0, 0, 0); m.setMatrixAt(j, M); }); m.instanceMatrix.needsUpdate = true; }); };
  H.lights = L; return H;
}

// ---------------------------------------------------------------- the street
const LUNA = { L: ['10000', '10000', '10000', '10000', '11111'], U: ['10001', '10001', '10001', '10001', '01110'], N: ['10001', '11001', '10101', '10011', '10001'], A: ['01110', '10001', '11111', '10001', '10001'] };
export function makeStreet(scene, owned) {
  const mat = litMat(), root = new THREE.Group(), T = { root, mat }; scene.add(root);
  const L = [{ ch: 1, pts: [[-3, 3.1, 1.4], [0, 3.1, 1.4], [3, 3.1, 1.4], [0, 4.2, 3.6]], pow: 2.6, fall: .1 }, { ch: 2, pts: [[7.6, 4.3, 5.5]], pow: 3, fall: .09 }, { ch: 3, pts: [[-1.4, 9, 1.6], [1.4, 9, 1.6], [0, 6.4, 1.8]], pow: 1.6, fall: .1 }, { ch: 5, pts: [[-1.5, 1.4, -.4], [1.5, 1.4, -.4]], pow: 1.6, fall: .2 }];
  const S = new Solid([-16, -.5, -4], [16, 14, 10], .25), v = new Vox(.25, [0, 0, 0], 4); v.j = .06;
  const brick = (a, b) => (x, y, z) => ((y & 1 ? x + z : x + z + 1) & 3) === 0 ? b : a;
  v.box(-28, 0, -6, 56, 41, 6, brick(0x9a5a4a, 0x844a3e)); v.box(-28, 0, 0, 56, 3, 1, 0x4a3a3a); for (const x of [-28, -17, 14, 25]) v.box(x, 0, 0, 3, 42, 1, 0xd9c6a0).box(x, 40, 0, 3, 3, 2, 0xe8d8b4); v.box(-28, 38, 0, 56, 1, 2, 0xe8d8b4).box(-28, 41, -1, 56, 2, 3, 0xd9c6a0); for (let i = 0; i < 5; i++) v.box(-9 + i * 2, 43 + i, -1, 18 - i * 4, 1, 3, i & 1 ? 0xd9c6a0 : 0xe8d8b4);
  for (const x of [-24, 19]) for (const y of [21, 30]) v.box(x, y, 0, 6, 6, 1, 0xe8d8b4).box(x + 1, y + 1, -1, 4, 4, 2, null).box(x + 1, y + 1, -2, 4, 4, 1, 0x2a3040);
  v.box(-12, 0, -4, 24, 13, 4, null).box(-12, 0, -5, 24, 13, 1, 0x8e3a40).box(-12, 11, -5, 24, 1, 1, 0xd0a24c); for (const x of [-10, -5, 2, 7]) v.box(x, 0, -4, 3, 9, 1, 0xc99b48).box(x, 1, -4, 1, 7, 1, null).box(x + 2, 1, -4, 1, 7, 1, null); v.box(-2, 0, -2, 4, 11, 4, 0xb98a40).box(-2, 5, 1, 4, 4, 1, 0x7a2f38).box(-1, 5, 1, 2, 3, 1, 0xffe0a0); // lobby and ticket booth
  v.box(-20, 13, 0, 40, 6, 12, (x, y, z) => y === 13 || y === 18 ? 0xd0a24c : 0x8a2a34); // marquee
  for (const [x, w, h, a, b, y0] of [[-64, 20, 26, 0x56606e, 0x4a5462, 0], [-43, 14, 33, 0x6a5a62, 0x5c4c56, 0], [29, 15, 29, 0x5e6a62, 0x525c56, 0], [45, 20, 36, 0x5c5666, 0x504a5a, 0]]) { v.box(x, 0, -6, w, h, 5, brick(a, b)); v.box(x, h, -6, w, 1, 6, 0x8a8478); for (let i = 2; i < w - 3; i += 5) for (let j = 10; j < h - 4; j += 7) v.box(i + x, j, -2, 3, 4, 1, 0x23283a); v.box(x + 2, 1, -2, w - 4, 6, 1, 0x2f3648).box(x + 1, 7, -1, w - 2, 1, 4, [0x9a4a3c, 0x4a7a6a][x & 1]); }
  v.box(-66, -1, -6, 132, 1, 26, (x, y, z) => z > 18 ? 0x8a8880 : (x % 6 && z % 6) ? 0x77757a : 0x5f5d64); // pavement
  v.box(30, 0, 21, 2, 1, 2, 0x2a2f33).box(30, 0, 21, 1, 19, 1, 0x2a2f33).box(29, 17, 20, 3, 1, 3, 0x2a2f33).box(29, 20, 20, 3, 1, 3, 0x2a2f33); S.add(v); const geo = bake(v.geo(), S, L, { reach: 1.6 }), body = new THREE.Mesh(geo, mat); root.add(body);
  const G = T.glow = {}, box = (name, hex, k, list, to = root) => { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), glowMat(hex, k), list.length), M = new THREE.Matrix4(); list.forEach(([x, y, z, a, b, c], i) => m.setMatrixAt(i, M.makeScale(a, b, c).setPosition(x, y, z))); m.frustumCulled = false; to.add(m); return G[name] = m; };
  const bulbs = [[], []]; for (let i = 0; i <= 38; i++) for (const y of [3.38, 4.62]) bulbs[i & 1].push([-4.75 + i * .25, y, 3.05, .11, .11, .11]); for (let i = 0; i < 12; i++) for (const x of [-5.05, 5.05]) for (const y of [3.38, 4.62]) bulbs[i & 1].push([x, y, .1 + i * .25, .11, .11, .11]); for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) bulbs[i + j & 1].push([-4.4 + i * 1.1, 3.22, .5 + j * .7, .16, .06, .16]);
  box('bulbA', 0xffc870, 3, bulbs[0]); box('bulbB', 0xffc870, 3, bulbs[1]); box('street', 0xffd9a0, 4, [[7.62, 4.75, 5.37, .5, .4, .5]]); box('lobby', 0xffc880, 1.1, [[-2.1, 1.3, -.82, .24, 1.6, .04], [2.6, 1.3, -.82, .24, 1.6, .04], [-.9, 1.3, -.82, .24, 1.6, .04], [.87, 1.3, -.82, .24, 1.6, .04]]);
  const wins = []; const r = rng(6); for (const [x, w, h] of [[-64, 20, 26], [-43, 14, 33], [29, 15, 29], [45, 20, 36]]) for (let i = 2; i < w - 3; i += 5) for (let j = 10; j < h - 4; j += 7) if (r() < .42) wins.push([(i + x + 1.5) * .25, (j + 2) * .25, -.24, .7, .95, .04]); box('wins', 0xffb868, .7, wins);
  // LUNA in lights, with its crescent
  const letters = [], ring = []; 'LUNA'.split('').forEach((c, n) => LUNA[c].forEach((row, y) => [...row].forEach((b, x) => { if (+b) letters.push([-3.45 + n * 1.85 + x * .3, 7.35 - y * .3, .36, .26, .26, .14]); }))); for (let y = -8; y < 9; y++) for (let x = -8; x < 9; x++) if (Math.hypot(x, y) < 7.6 && Math.hypot(x - 3.6, y - 1.6) > 6.4) ring.push([x * .13 - .1, 9 + y * .13, .32, .12, .12, .12]);
  box('name', 0xff9a5a, 2.2, letters); box('moon', 0xfff0c0, 1.9, ring); G.moon.position.y = 0;
  T.neon = new THREE.Group(); root.add(T.neon); const tube = []; for (let i = 0; i < 40; i++) { tube.push([-4.9 + i * .25, 5.35, .32, .2, .08, .08], [-4.9 + i * .25, 7.85, .32, .2, .08, .08]); } for (let i = 0; i < 9; i++) for (const s of [-1, 1]) for (let k = 0; k < 3; k++) tube.push([s * (1.5 + k * .3 + i * .16), 8.2 + i * .2, .32, .1, .18, .08]); box('tube', 0x50e0d0, 1.8, tube, T.neon); T.neon.visible = owned('neon');
  // Marquee board
  T.board = picture(168, 36, () => {}); const bd = lit(new THREE.PlaneGeometry(9.4, 1.0), texMat(T.board, 1.05), 0, 4, 3.02); root.add(bd); T.bd = bd;
  T.write = (a, b) => T.board.redraw((g, w, h) => { g.fillStyle = '#fbeed0'; g.fillRect(0, 0, w, h); g.fillStyle = '#e0cda4'; for (const y of [17, 34]) g.fillRect(0, y, w, 1); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const fit = (s, y, px, c) => { do g.font = `700 ${px--}px "Oswald", "Arial Narrow", sans-serif`; while (g.measureText(s).width > w - 8); g.fillStyle = c; g.fillText(s, w / 2, y); }; fit(b.toUpperCase(), 14, 13, '#a8322c'); fit(a.toUpperCase(), 32, 16, '#22222a'); });
  // Road, with everything reflected in the wet
  T.wet = new THREE.Group(); T.wet.scale.y = -1; T.wet.position.y = -.5; const mm = litMat(); mm.uniforms = mat.uniforms; mm.side = THREE.BackSide; T.wet.add(new THREE.Mesh(geo, mm)); for (const k of ['bulbA', 'bulbB', 'street', 'name', 'moon', 'wins', 'lobby']) { const c = new THREE.InstancedMesh(G[k].geometry, G[k].material, G[k].count); c.instanceMatrix = G[k].instanceMatrix; c.frustumCulled = false; T.wet.add(c); } const nb = new THREE.InstancedMesh(G.tube.geometry, G.tube.material, G.tube.count); nb.instanceMatrix = G.tube.instanceMatrix; T.wet.add(T.nb = nb); const b2 = lit(bd.geometry, texMat(T.board), 0, 4, 3.02); b2.material.uniforms = bd.material.uniforms; b2.material.side = 2; T.wet.add(b2); root.add(T.wet);
  T.road = new THREE.Mesh(new THREE.PlaneGeometry(60, 40).rotateX(-PI / 2), new THREE.ShaderMaterial({ transparent: true, uniforms: { k: { value: .8 }, c: { value: new THREE.Color(0x1c2230) }, time: { value: 0 } }, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 p; uniform float k, time; uniform vec3 c; float h(vec2 q){ return fract(sin(dot(q, vec2(12.99,78.2)))*43758.5); }
    void main(){ vec2 q = floor(p.xz*4.); float n = h(q), m = h(floor(p.xz*.8)+7.); float a = k + (n-.5)*.12 + (m-.5)*.25; gl_FragColor = vec4(c*(.8+n*.4), clamp(a,0.,1.)); }` })); T.road.position.set(0, -.26, 25); T.road.renderOrder = 2; root.add(T.road);
  // A parked car
  const car = new Vox(.14, [-6.8, -.3, 6.6], 5); car.j = .04; car.box(-16, 3, -6, 32, 5, 12, 0x2f5f6a).box(-9, 8, -5, 17, 5, 10, 0x2f5f6a).box(-8, 9, -6, 6, 3, 12, 0xe8c888).box(1, 9, -6, 6, 3, 12, 0xe8c888).box(-18, 3, -5, 2, 2, 10, 0xb9c0c2).box(16, 3, -5, 2, 2, 10, 0xb9c0c2).box(16, 5, -5, 1, 2, 2, 0xffe8b0).box(16, 5, 3, 1, 2, 2, 0xffe8b0); for (const x of [-10, 10]) for (const z of [-7, 5]) car.cyl(2, x, 3, z, 3.4, 2, (a, b, c, d) => d < 1.6 ? 0xb9c0c2 : 0x1c1c20); root.add(new THREE.Mesh(bake(car.geo(), S, L, { shadow: false }), mat));
  // People arriving, some under umbrellas
  const w = (nx, ny, nz) => [1, .28 + .4 * Math.max(0, ny) + .2 * Math.max(0, -nz), .2 + .3 * Math.max(0, nx), .1, 0, .12]; T.walkers = Array.from({ length: 9 }, (_, i) => { const g = person(mat, { s: .115, coat: [0x3c4f74, 0x94443a, 0x5a6238, 0x6a4260, 0x8a6230][i % 5], hat: [0, 'brim', 0, 'cap', 'top'][i % 5], skirt: i % 5 === 0 || i % 5 === 2, hatc: 0x3a3430 }, w); if (i % 2 === 0) { const u = new Vox(.12, [0, 0, 0], i); for (let y = 0; y < 3; y++) u.cyl(1, 0, 9 + y, 0, 6.5 - y * 2.2, 1, [0xb5402f, 0x2f5a6a, 0xd0a24c][i / 2 % 3]); u.box(0, 0, 0, 1, 9, 1, 0x2a2a30); const m = lit(dye(u.geo(), w), mat, .36, .75, .3); g.add(m); g.um = m; } root.add(g); return g; });
  T.walk = (t, on) => T.walkers.forEach((g, i) => { const s = i % 2 ? -1 : 1, P = 26, u = ((t * .9 + i * 5.3) % P) / P, lane = 3.6 + (i % 3) * .5; g.visible = on; if (on === 'in') { const a = Math.min(1, u * 1.25), x = s * (13 - 13 * Math.min(1, a * 1.5)) + (i % 2 ? -1.5 : 1.5) * Math.min(1, a * 1.5), z = a < .66 ? lane : lane - (a - .66) / .34 * (lane + .6); g.position.set(x, 0, z); g.rotation.y = a < .66 ? -s * PI / 2 : PI; g.visible = a < .99; } else { const x = s * (15 - u * 30); g.position.set(x, 0, lane); g.rotation.y = -s * PI / 2; } g.walk(t * 6 + i, .55); if (g.um) g.AR.rotation.x = -.9; });
  // Rain or snow: 1400 streaks that fall and wrap in the shader
  const n = 1400, pos = [], end = []; for (let i = 0; i < n; i++) { const p = [r() * 34 - 17, r() * 14, r() * 26 - 2]; pos.push(...p, ...p); end.push(0, 1); } const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setAttribute('e', new THREE.Float32BufferAttribute(end, 1));
  T.rain = new THREE.LineSegments(wg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { time: { value: 0 }, snow: { value: 0 } }, vertexShader: 'attribute float e; uniform float time, snow; varying float a; void main(){ vec3 p = position; float v = mix(11., 1.1, snow); p.y = mod(p.y - time*v*(1.+fract(p.x*7.)*.3), 14.); p.x += snow*sin(time*.6+position.z)*.5; p.y += e*mix(.42, .05, snow); p.x += e*.05; a = 1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.); }', fragmentShader: 'uniform float snow; void main(){ gl_FragColor = vec4(mix(vec3(.10,.12,.15), vec3(.75,.8,.9), snow), 1.); }' })); T.rain.frustumCulled = false; T.rain.renderOrder = 3; root.add(T.rain);
  T.weather = k => { T.rain.visible = k !== 'clear'; T.rain.material.uniforms.snow.value = k === 'snow' ? 1 : 0; T.road.material.uniforms.k.value = k === 'rain' ? .68 : k === 'snow' ? .9 : .84; T.road.material.uniforms.c.value.set(k === 'snow' ? 0x8c98b4 : 0x1c2230); T.walkers.forEach(g => g.um && (g.um.visible = k !== 'clear')); };
  return T;
}
