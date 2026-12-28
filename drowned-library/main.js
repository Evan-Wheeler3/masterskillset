// The Drowned Library: loading, frame loop and player. Rendering lives in materials.js, water.js and life.js.
import * as THREE from './lib/three.module.min.js';
import { loadScene } from './scene.js';
import { U, SUN, makeSky } from './materials.js';
import { Water, Post } from './water.js';
import { Life } from './life.js';
import { Sound } from './sound.js';

const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search);
const touch = matchMedia('(pointer: coarse)').matches, small = touch || Q.has('small');
const W0 = .28;                                             // water level, metres
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance', stencil: false, preserveDrawingBuffer: Q.has('shot') }); }
catch { $('say').textContent = 'This needs WebGL 2, which is switched off or missing in this browser.'; throw new Error('no webgl'); }
renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.info.autoReset = false;
$('view').addEventListener('webglcontextlost', e => { e.preventDefault(); $('intro').hidden = false; $('intro').className = ''; $('say').textContent = 'The browser ran out of graphics memory. Close other tabs and reload.'; $('go').hidden = true; });

const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(68, 1, .08, 90);
cam.rotation.order = 'YXZ';
const data = await loadScene(renderer, scene, small, (f, t) => { $('bar').style.transform = `scaleX(${f})`; if (t) $('say').textContent = t; });

// ---- sun, with one shadow map drawn once
const sun = new THREE.DirectionalLight(0xffffff, 26); sun.castShadow = true;
sun.target.position.set(0, 6, 0); sun.position.copy(SUN).multiplyScalar(40).add(sun.target.position); scene.add(sun, sun.target);
{
  const s = sun.shadow, c = s.camera; s.mapSize.setScalar(small ? 2048 : 4096); s.bias = -.0004; s.normalBias = .025; s.radius = small ? 1.2 : 1.8;
  sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); const v = new THREE.Vector3(), m = new THREE.Matrix4().lookAt(sun.position, sun.target.position, new THREE.Vector3(0, 1, 0)).setPosition(sun.position).invert(), b = new THREE.Box3();
  for (const x of [-17.2, 17.6]) for (const y of [0, 15.3]) for (const z of [-8.8, 8.8]) b.expandByPoint(v.set(x, y, z).applyMatrix4(m));
  c.left = b.min.x; c.right = b.max.x; c.bottom = b.min.y; c.top = b.max.y; c.near = Math.max(.5, -b.max.z - 1); c.far = -b.min.z + 1; c.updateProjectionMatrix();
}
const sky = makeSky(data.tex.sky); scene.add(sky);
const life = new Life(scene, data, small);
$('say').textContent = 'Letting the light in';
await new Promise(r => setTimeout(r, 30));

// ---- draw the shadow map, then photograph the room for reflections, once by day and once by night
renderer.shadowMap.needsUpdate = true; U.shadow.value = null;
const pm = new THREE.PMREMGenerator(renderer), crt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
const cube = new THREE.CubeCamera(.1, 80, crt); cube.position.set(-3, 3.4, 0); scene.add(cube);
U.probe.value.copy(cube.position); U.specK.value = 0;
function photo(n) { U.night.value = n; setSun(n); cube.update(renderer, scene); return pm.fromCubemap(crt.texture).texture; }
function setSun(n) { const s = n < .5 ? 1 - 2 * n : 2 * n - 1, a = s * s * (3 - 2 * s); sun.intensity = (n < .5 ? 26 : 1.25) * a; n < .5 ? sun.color.setRGB(1, .76, .48) : sun.color.setRGB(.42, .62, 1); U.sunC.value.copy(sun.color).multiplyScalar(sun.intensity); }
const env = [photo(0), photo(1)]; U.specK.value = 1; crt.dispose();
U.shadow.value = sun.shadow.map.texture; U.shadowM.value = sun.shadow.matrix;
let night = Q.has('night') ? 1 : 0, nightTo = night, envNow = -1;
function setNight(n) { U.night.value = n; setSun(n); const e = n > .5 ? 1 : 0; if (e !== envNow) { envNow = e; scene.environment = env[e]; data.setEnv(env[e]); } U.specK.value = .15 + .85 * Math.abs(2 * n - 1); }

const water = new Water(renderer, scene, W0, small), post = new Post(renderer, water, small);
const sound = new Sound();

// ---- where you can stand
const isl = data.J.island;
function island(x, y) { const i = (x - isl.c[0] + isl.half) / (2 * isl.half) * (isl.n - 1), j = (y - isl.c[1] + isl.half) / (2 * isl.half) * (isl.n - 1); if (i < 0 || j < 0 || i >= isl.n - 1 || j >= isl.n - 1) return 0; const a = i | 0, b = j | 0, u = i - a, v = j - b, h = isl.h, n = isl.n; return Math.max(0, (h[b * n + a] * (1 - u) + h[b * n + a + 1] * u) * (1 - v) + (h[b * n + n + a] * (1 - u) + h[b * n + n + a + 1] * u) * v); }
function ground(x, y, z) {         // Blender axes: y across, z up. null: a wall of stairs in the way
  const ay = Math.abs(y); let g = island(x, y), s = -1;
  if (x < -14 && ay < 5.2) s = ay < 1.6 ? 2.3 : 2.3 + Math.min(1, (ay - 1.45) / 3.6) * 2.3; else if (x < -10.3 && ay < 1.6) s = Math.min(1, (-10.3 - x) / 3.6) * 2.3;
  if (s >= 0) { if (s > z + .5) return null; g = Math.max(g, s); }
  if (ay >= 5.1 && z > 3.9) g = Math.max(g, 4.6);
  return g;
}
const me = { x: -15.7, y: 0, z: 2.3, yaw: -Math.PI / 2, pitch: .06, vx: 0, vy: 0, bob: 0, eye: 2.3, step: 0 }, R = .2;
function free(x, y, z) {
  if (Math.abs(x) > 16.65 || Math.abs(y) > 8.2) return false;
  for (const s of data.J.solids) { if (z + 1.6 < s[4] || z + .42 > s[5]) continue; const dx = Math.max(0, Math.abs(x - s[0]) - s[2]), dy = Math.max(0, Math.abs(y - s[1]) - s[3]); if (dx * dx + dy * dy < R * R) return false; }
  const g = ground(x, y, z); return g !== null && g < z + .5 && g > z - 1.1;
}
const key = {}, stick = { x: 0, y: 0 }; let playing = false, tour = -1;
function walk(dt) {
  let f = (key.KeyW || key.ArrowUp ? 1 : 0) - (key.KeyS || key.ArrowDown ? 1 : 0) - stick.y, r = (key.KeyD ? 1 : 0) - (key.KeyA ? 1 : 0) + stick.x;
  if (key.ArrowLeft) me.yaw += dt * 1.7; if (key.ArrowRight) me.yaw -= dt * 1.7;
  const l = Math.hypot(f, r); if (l > 1) { f /= l; r /= l; }
  const wet = me.z < W0 - .02, sp = (key.ShiftLeft || key.ShiftRight ? 3.9 : 2.15) * (wet ? .78 : 1), c = Math.cos(me.yaw), s = Math.sin(me.yaw);
  const tx = (-s * f + c * r) * sp, ty = (c * f + s * r) * sp, k = 1 - Math.exp(-dt * 9); me.vx += (tx - me.vx) * k; me.vy += (ty - me.vy) * k;      // forward is (-sin, -cos) in three.js; y = -z
  const n = Math.ceil(Math.hypot(me.vx, me.vy) * dt / .06) || 1;
  for (let i = 0; i < n; i++) { const x = me.x + me.vx * dt / n, y = me.y + me.vy * dt / n; if (free(x, y, me.z)) { me.x = x; me.y = y; } else if (free(x, me.y, me.z)) me.x = x; else if (free(me.x, y, me.z)) me.y = y; const g = ground(me.x, me.y, me.z); if (g !== null) me.z = g; }
  me.eye += (me.z - me.eye) * (1 - Math.exp(-dt * 11));
  const v = Math.hypot(me.vx, me.vy); me.bob += v * dt; const a = Math.min(1, v / 2);
  cam.position.set(me.x + Math.cos(me.bob * 2.1) * .012 * a * c, me.eye + 1.64 + Math.sin(me.bob * 4.2) * .02 * a, -me.y - Math.cos(me.bob * 2.1) * .012 * a * s); cam.rotation.set(me.pitch, me.yaw, 0);
  if (wet && v > .3) { const q = Math.floor(me.bob * 6); if (q !== me.rq) { me.rq = q; water.poke(me.x, -me.y, .20, .022 * Math.min(1.6, v / 2)); } }
  if (Math.floor(me.bob / .74) !== me.step) { me.step = Math.floor(me.bob / .74); if (v > .3) { sound.step(wet, Math.min(1, .45 + v * .18)); if (wet) { const e = me.step % 2 ? .14 : -.14; water.poke(me.x + c * e, -me.y - s * e, .16, -.05); } } }
}
// ---- a slow camera flight: positions and look-at points, three.js axes
const T = (a => ({ p: new THREE.CatmullRomCurve3(a.map(q => new THREE.Vector3(...q[0])), false, 'centripetal'), l: new THREE.CatmullRomCurve3(a.map(q => new THREE.Vector3(...q[1])), false, 'centripetal') }))([
  [[-15.6, 4.0, 0], [0, 4.6, 0]], [[-11, 3.3, .3], [2, 5, 0]], [[-7.6, 1.0, 1.4], [2, 4.6, -.6]], [[-5.2, .62, 3.4], [3, 3.6, -1]], [[-1.5, .8, 4.45], [8, 2.6, 0]], [[4.5, 1.0, 4.4], [15, 4.2, 0]], [[9.6, 1.5, 2.6], [16.5, 6.4, -.6]],
  [[12.6, 2.6, .2], [8, 5.6, -1]], [[11, 4.8, -3.0], [0, 6.2, 0]], [[7.5, 6.3, -6.2], [-4, 6.4, 0]], [[1, 6.6, -6.3], [-8, 7.4, 1]], [[-6, 6.9, -5.7], [-3, 8.5, 3]], [[-11, 6.8, -4.4], [1, 7.5, 0]], [[-14.6, 5.6, -1.4], [2, 6, 0]], [[-15.6, 4.0, 0], [0, 4.6, 0]]]);
const look = new THREE.Vector3();
function fly(t) { const s = t - Math.floor(t); T.p.getPointAt(s, cam.position); T.l.getPoint(T.p.getUtoTmapping(s), look); cam.lookAt(look); }

// ---- input
const view = $('view'); let sens = .0021;
function turn(dx, dy, k) { me.yaw -= dx * k; me.pitch = Math.max(-1.45, Math.min(1.45, me.pitch - dy * k)); }
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; if (e.target.tagName === 'BUTTON' && (e.code === 'Space' || e.code === 'Enter')) return; key[e.code] = true; if (/^Arrow|Space/.test(e.code)) e.preventDefault(); if (!playing || e.repeat) return; if (e.code === 'KeyN') toggleNight(); if (e.code === 'KeyT') toggleTour(); if (e.code === 'KeyM') mute(); if (e.code === 'KeyH') document.body.classList.toggle('bare'); if (tour >= 0 && /^Key[WASD]$|^Arrow/.test(e.code)) toggleTour(); });
addEventListener('keyup', e => key[e.code] = false); addEventListener('blur', () => { for (const k in key) key[k] = false; });
let drag = null, sid = null, lid = null, s0, l0;
view.addEventListener('pointerdown', e => {
  if (!playing) return; if (tour >= 0) { toggleTour(); return; }
  if (e.pointerType === 'mouse') { drag = 1; view.setPointerCapture(e.pointerId); if (document.pointerLockElement !== view) try { view.requestPointerLock?.()?.catch?.(() => { }); } catch { } return; }
  view.setPointerCapture(e.pointerId);
  if (sid === null && e.clientX < innerWidth * .45) { sid = e.pointerId; s0 = [e.clientX, e.clientY]; const p = $('pad'); p.style.left = s0[0] + 'px'; p.style.top = s0[1] + 'px'; p.hidden = false; } else if (lid === null) { lid = e.pointerId; l0 = [e.clientX, e.clientY]; }
});
view.addEventListener('pointermove', e => {
  if (!playing || tour >= 0) return;
  if (e.pointerType === 'mouse') { if (document.pointerLockElement === view) turn(e.movementX, e.movementY, sens); else if (drag) turn(e.movementX, e.movementY, .004); return; }
  if (e.pointerId === sid) { let x = (e.clientX - s0[0]) / 56, y = (e.clientY - s0[1]) / 56; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = y; $('nub').style.transform = `translate(${x * 34}px,${y * 34}px)`; }
  if (e.pointerId === lid) { turn(e.clientX - l0[0], e.clientY - l0[1], .0056); l0 = [e.clientX, e.clientY]; }
});
for (const t of ['pointerup', 'pointercancel']) view.addEventListener(t, e => { drag = null; if (e.pointerId === sid) { sid = null; stick.x = stick.y = 0; $('pad').hidden = true; $('nub').style.transform = ''; } if (e.pointerId === lid) lid = null; });
function toggleNight() { nightTo = nightTo ? 0 : 1; $('time').textContent = nightTo ? 'Bring back the sun' : 'Let night fall'; sound.night(nightTo); }
function toggleTour() { if (tour < 0) { tour = 0; document.exitPointerLock?.(); } else { tour = -1; me.eye = me.z; } $('tour').textContent = tour < 0 ? 'Fly me round' : 'Walk'; document.body.classList.toggle('flying', tour >= 0); }
function mute() { $('snd').textContent = sound.toggle() ? 'Mute' : 'Unmute'; }
$('time').onclick = e => { toggleNight(); e.target.blur(); }; $('tour').onclick = e => { toggleTour(); e.target.blur(); }; $('snd').onclick = e => { mute(); e.target.blur(); };
$('go').onclick = () => { playing = true; $('intro').className = 'gone'; setTimeout(() => $('intro').hidden = true, 900); document.body.classList.add('in'); $('hint').textContent = touch ? 'Left thumb walks, right thumb looks' : 'WASD to walk, mouse to look, Shift to run. N for night, T for a tour, Esc to free the mouse'; setTimeout(() => $('hint').classList.add('gone'), 11000); sound.start(nightTo); if (!touch) try { view.requestPointerLock?.()?.catch?.(() => { }); } catch { } };

// ---- frame loop; the picture gets coarser when frames run late, finer when there is time to spare
let scale = small ? .8 : 1, late = 0, early = 0, last = 0, time = 0, W = 0, H = 0;
function size() { W = innerWidth; H = innerHeight; cam.aspect = W / H; cam.fov = W < H ? 82 : 66; cam.updateProjectionMatrix(); const d = Math.min(devicePixelRatio, small ? 2 : 1.5) * scale; renderer.setPixelRatio(1); renderer.setSize(Math.round(W * d), Math.round(H * d), false); water.size(renderer.domElement.width, renderer.domElement.height); post.size(renderer.domElement.width, renderer.domElement.height); }
addEventListener('resize', size); size();
function draw(dt) {
  time += dt; U.time.value = time; if (night !== nightTo) { night = nightTo > night ? Math.min(1, night + dt / 5) : Math.max(0, night - dt / 5); } setNight(night);
  if (playing && tour < 0) walk(dt); else { if (tour >= 0) tour += dt / 95; else { cam.position.set(-15.2 + Math.sin(time * .10) * .5, 3.75 + Math.sin(time * .17) * .12, Math.sin(time * .13) * .55); cam.lookAt(0, 4.6, 0); } if (tour >= 0) fly(tour); }
  cam.updateMatrixWorld(); sky.position.copy(cam.position);
  life.update(dt, time, cam, night, playing && tour < 0 ? me : null, water); water.step(dt, time); renderer.info.reset();
  water.render(cam); post.render(cam, time, night);
}
function loop(t) {
  requestAnimationFrame(loop); const raw = (t - last) / 1000; last = t; if (document.hidden || raw > .5) return;
  if (raw > 1 / 40) { late++; early = 0; } else if (raw < 1 / 57) { early++; late = Math.max(0, late - .5); } else late = Math.max(0, late - .5);
  if (late > 24 && scale > .42) { scale = Math.max(.42, scale * .86); late = 0; early = -400; size(); } else if (early > 500 && scale < 1) { scale = Math.min(1, scale * 1.1); early = -300; size(); }
  draw(Math.min(.05, raw));
}
draw(.016); $('load').hidden = true; $('go').hidden = false; $('go').focus({ preventScroll: true });
if (Q.has('shot')) window.shot = (p, l, n, warm = 3) => { if (l) { cam.position.set(...p); cam.lookAt(...l); } nightTo = night = n; setNight(n); for (let i = 0; i < warm; i++) { time += .05; U.time.value = time; cam.updateMatrixWorld(); sky.position.copy(cam.position); life.update(.05, time, cam, n, null, water); water.step(.05, time); } water.render(cam); post.render(cam, time, n); return [renderer.info.render.triangles, renderer.info.render.calls]; };
else requestAnimationFrame(t => { last = t; loop(t); });
if (Q.has('shot')) Object.assign(window, { me, walk: (dt) => walk(dt), key, ready: true, water, scene, renderer, cam, THREE, post, ground, free, startPlay: () => { playing = true; } });
