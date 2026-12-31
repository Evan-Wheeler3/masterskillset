import * as THREE from 'three';
import { audio } from '../kit/v1/audio.js';
import { character } from '../kit/v1/character.js';
import { cutscene, readTime } from '../kit/v1/cutscene.js';
import { controls } from '../kit/v1/input.js';
import { run } from '../kit/v1/loop.js';
import { models } from '../kit/v1/models.js';
import { damp, damping, impact, spring } from '../kit/v1/motion.js';
import { compose, play } from '../kit/v1/music.js';
import { particles } from '../kit/v1/particles.js';
import { Quality } from '../kit/v1/quality.js';
import { store } from '../kit/v1/save.js';
import { effects } from '../kit/v1/sfx.js';
import { story } from '../kit/v1/story.js';
import { RULES, Street, lampAt } from './rules.js';

const $ = id => document.getElementById(id), view = $('view'), save = store('workshop', { sound: true }), sound = audio(), fx = effects(sound), input = controls({ go: ['Enter', 0], pause: ['Escape', 9] }, { stick: view });
const renderer = new THREE.WebGLRenderer({ canvas: view, antialias: true, powerPreference: 'high-performance' }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, .1, 120), load = models(renderer);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15; renderer.shadowMap.enabled = true;
const fit = () => { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }, quality = new Quality(rung => { renderer.setPixelRatio(Math.min(devicePixelRatio, rung.dpr)); fit(); }); addEventListener('resize', fit);

// ---- The street. One cold light from the moon, one warm light that follows the work: warm against cold does most of the picture
const N = RULES.lamps, half = N * RULES.gap / 2 + 8, sky = '#141d3d'; scene.background = new THREE.Color(sky); scene.fog = new THREE.Fog(sky, 14, 46); const hemi = new THREE.HemisphereLight('#6f86c9', '#1b2038', 1.1); scene.add(hemi);
const moon = new THREE.DirectionalLight('#9fb6ff', 1.3); moon.position.set(-9, 14, 10); moon.castShadow = true; moon.shadow.mapSize.set(1024, 1024); Object.assign(moon.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, far: 40 }); moon.shadow.normalBias = .03; scene.add(moon, moon.target); const warm = new THREE.PointLight('#ffb35c', 0, 13, 1.6); scene.add(warm); const key = new THREE.PointLight('#ffd9b0', 9, 7, 1.5); scene.add(key);
const mat = (color, o) => new THREE.MeshStandardMaterial({ color, roughness: .9, ...o }), T = new THREE.Object3D(), many = (geo, material, list, shadow = true) => { const m = new THREE.InstancedMesh(geo, material, list.length); list.forEach((l, i) => { T.position.set(l[0], l[1], l[2]); T.scale.set(...(l[3] || [1, 1, 1])); T.rotation.set(0, l[4] || 0, 0); T.updateMatrix(); m.setMatrixAt(i, T.matrix); }); m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); return m; };
const box = new THREE.BoxGeometry(), ground = new THREE.Mesh(new THREE.PlaneGeometry(half * 4, 60).rotateX(-Math.PI / 2), mat('#8b97bd')); ground.receiveShadow = true; scene.add(ground);
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, houses = [], roofs = [], panes = [], stones = [];
for (let x = -half - 8; x < half + 8;) { const w = 4 + rnd() * 2, h = 4 + rnd() * 3, z = -7 - rnd(); houses.push([x + w / 2, h / 2, z, [w - .15, h, 5]]); roofs.push([x + w / 2, h + .9, z, [w * .74, 1.8, 3.9], Math.PI / 4]); for (let a = 0; a < 2; a++) for (let b = 0; b < (h > 5.4 ? 2 : 1); b++) panes.push([x + w * (.3 + a * .4), 2.3 + b * 2.2, z + 2.51, [.85, 1.15, .06]]); x += w; }
for (let i = 0; i < 260; i++) stones.push([(rnd() * 2 - 1) * half * 1.3, .012, -1 + rnd() * 5, [.35 + rnd() * .4, .05, .25 + rnd() * .3], rnd() * .3]);
many(box, mat('#5a669a'), houses); many(new THREE.ConeGeometry(1, 1, 4), mat('#dbe4ff'), roofs.map(r => [r[0], r[1], r[2], [r[3][0], r[3][1], r[3][2]], r[4]])); many(box, mat('#7684ad'), stones, false);
const paneLight = many(box, new THREE.MeshBasicMaterial({ color: '#fff' }), panes, false), dark = new THREE.Color('#26305a'), lit = new THREE.Color('#ffb861'), tint = new THREE.Color();
const posts = Array.from({ length: N }, (_, i) => lampAt(i)), iron = mat('#1a2036', { roughness: .5, metalness: .5 }), at = (y, s) => posts.map(p => [p.x, y, p.z, s]);
many(new THREE.CylinderGeometry(.07, .11, 3, 10), iron, at(1.5)); many(new THREE.CylinderGeometry(.2, .26, .3, 10), iron, at(.15)); many(new THREE.ConeGeometry(.42, .32, 6), iron, at(3.75)); const glass = many(new THREE.CylinderGeometry(.27, .17, .56, 6), new THREE.MeshBasicMaterial({ color: '#fff' }), at(3.3), false);
const spotMap = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,190,100,1)'); r.addColorStop(.35, 'rgba(255,170,80,.42)'); r.addColorStop(1, 'rgba(255,150,60,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const pool = o => new THREE.MeshBasicMaterial({ map: spotMap, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, ...o }), pools = many(new THREE.PlaneGeometry(8, 8).rotateX(-Math.PI / 2), pool({ opacity: .55 }), at(.05), false), halos = many(new THREE.PlaneGeometry(3.4, 3.4), pool({ opacity: .8 }), at(3.35), false); pools.receiveShadow = false;
const sparks = particles(THREE, 400), snow = particles(THREE, 500, { glow: false, seed: 3 }), SNOW = { life: [6, 9], speed: [.1, .5], spread: 1, size: [.05, .11], end: 1, color: ['#ffffff', '#cfdcff'], alpha: .8, fall: .12, drag: .25, area: 9 }; scene.add(sparks.mesh, snow.mesh);

// ---- Oren: a CC0 figure with borrowed clothes. What he wears hangs on his bones, so it moves with him
const gltf = await load('models/lamplighter.glb'), oren = character(THREE, gltf.scene, gltf.animations, { walk: 1.5, run: 3.7 }), bone = n => gltf.scene.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(n)), body = gltf.scene; scene.add(body);
// One material, coloured by the bone each point follows: coat, trousers, boots, gloves and face for one draw call
function dress(o) { const g = o.geometry, ix = g.attributes.skinIndex, w = g.attributes.skinWeight, c = new Float32Array(ix.count * 3), k = new THREE.Color(), names = o.skeleton.bones.map(b => b.name); for (let i = 0; i < ix.count; i++) { let b = 0; for (let j = 1; j < 4; j++) if (w.getComponent(i, j) > w.getComponent(i, b)) b = j; const n = names[ix.getComponent(i, b)]; k.set(/head|neck/.test(n) ? '#e0a682' : /foot|toe/.test(n) ? '#3a2a28' : /thigh|shin/.test(n) ? '#46527d' : /hand|f_|thumb/.test(n) ? '#ffc46b' : '#c4553a').toArray(c, i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); o.material = mat('#fff', { vertexColors: true, roughness: .85 }); }
body.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; dress(o); } });
body.updateMatrixWorld(true); const wear = (n, geo, color, [x, y, z], turn = 0) => { const b = bone(n), m = new THREE.Mesh(geo, mat(color)); m.castShadow = true; m.position.set(x, y, z); m.rotation.x = turn; m.updateMatrix(); m.applyMatrix4(b.matrixWorld.clone().invert()); b.add(m); return m; };
{ const h = bone('DEF-head').getWorldPosition(new THREE.Vector3()), n = bone('DEF-neck').getWorldPosition(new THREE.Vector3()); wear('DEF-head', new THREE.CylinderGeometry(.21, .21, .025, 20), '#20263f', [h.x, h.y + .17, h.z]); wear('DEF-head', new THREE.CylinderGeometry(.125, .13, .2, 20), '#20263f', [h.x, h.y + .28, h.z]); wear('DEF-head', new THREE.CylinderGeometry(.134, .134, .04, 20), '#ffc46b', [h.x, h.y + .2, h.z]); wear('DEF-neck', new THREE.TorusGeometry(.095, .045, 8, 20), '#ffc46b', [n.x, n.y + .03, n.z], Math.PI / 2); const p = bone('DEF-hips').getWorldPosition(new THREE.Vector3()), coat = wear('DEF-hips', new THREE.CylinderGeometry(.18, .36, .5, 24, 1, true), '#c4553a', [p.x, p.y - .12, p.z]); coat.material.side = THREE.DoubleSide; wear('DEF-hips', new THREE.CylinderGeometry(.172, .176, .05, 24), '#3a2a28', [p.x, p.y + .12, p.z]); }

// ---- The show
let street = new Street(), mode = 'title', words = null, film = null, tune = null, clock = 0, face = Math.PI / 2, saying = 0; const glow = posts.map(() => spring(0, { stiff: 9, loose: .35 })), hit = impact(), cam = { x: -20, y: 3, z: 12, lx: -14 }, text = await (await fetch('words.story.txt')).text();
const show = (...on) => { for (const id of ['title', 'paused', 'hud', 'talk']) $(id).hidden = !on.includes(id); }, lamps = () => { $('lamps').textContent = street.lit.map(l => l ? '●' : '○').join(''); $('lamps').setAttribute('aria-label', `${street.count} of ${N} lamps lit`); };
const say = l => { $('line').replaceChildren(...(!l ? [] : l.who ? [Object.assign(document.createElement('b'), { textContent: l.who }), l.text] : [l.text])); }, lines = from => { words.go(from); const out = []; let l; while ((l = words.next()) && !l.choices) out.push(l); return [out, l]; };
// A scene: spoken lines from the story, each with its own shot
function act(from, shots, after) {
  const [out, ask] = lines(from), list = out.map((l, i) => ({ ...shots[Math.min(i, shots.length - 1)], seconds: Math.max(readTime(l.text), shots[i]?.seconds || 0), text: l.text, do: () => { say(l); if (l.who) oren.play(from === 'dance' ? 'Dance' : 'Idle_Talking', { fade: .3 }); } })); mode = 'film'; show('talk'); $('skip').hidden = false; $('choices').replaceChildren();
  film = cutscene(list, { camera, done: () => { film = null; if (!ask) return after(); mode = 'ask'; $('skip').hidden = true; $('choices').replaceChildren(...ask.choices.map((c, i) => Object.assign(document.createElement('button'), { textContent: c, className: i ? '' : 'go', onclick: () => { words.pick(i); after(i); } }))); $('choices').firstChild.focus({ preventScroll: true }); } });
}
const walk = () => { mode = 'walk'; say(null); show('hud'); lamps(); }, title = () => { mode = 'title'; film = null; tune?.stop(1); tune = null; show('title'); };
function begin() {
  street = new Street(); words = story(text); for (const g of glow) g.x = g.v = 0; tune?.stop(.3); tune = null; if (sound.ctx) { const song = compose({ mood: 'happy', seed: 12, bpm: 92 }); song.voices.lead = 'bell'; tune = play(sound.ctx, sound.out, song); for (const p of ['bass', 'arp', 'lead', 'drums']) tune.part(p, false, .01); }
  const x = street.me.x; act('start', [{ seconds: 4.5, from: { eye: [x + 14, 6.5, 15], look: [x + 9, 2, -4], fov: 40 }, to: { eye: [x + 8, 3.4, 12] } }, { from: { eye: [x + 2.6, 1.5, 3.4], look: [x + .2, 1.35, .6], fov: 34 }, to: { eye: [x + 2.2, 1.5, 3] } }, { from: { eye: [x - 2.4, 1.7, 3.6], look: [x + 1.2, 1.4, 0], fov: 38 }, to: { eye: [x - 3, 2, 4.4] } }], walk);
}
function finish() { const m = street.me, k = camera.aspect < .8 ? .25 : 1; act('finish', [{ seconds: 3.5, from: { eye: [m.x - 2 * k, 1.5, 6], look: [m.x - k, 1.5, 0], fov: 38 }, to: { eye: [m.x - 5 * k, 3.6, 12], look: [m.x - 4 * k, 1.7, -1] }, ease: 'inOut' }], pick => { const next = pick ? 'rest' : 'dance'; act(next, [{ seconds: 5, from: { eye: [m.x - 1.5 * k, 1.6, m.z + 5], look: [m.x, 1.2, m.z], fov: 38 }, to: { eye: [m.x - 8 * k, 6, 16], look: [m.x - 5 * k, 1.8, -3] }, ease: 'inOut' }], title); if (!pick) { snow.emit('confetti', [m.x, 1.6, m.z], { count: 90 }); fx('win'); } }); }
const noise = () => { sound.set(save.data.sound); $('mute').textContent = `Sound: ${save.data.sound ? 'on' : 'off'}`; }, hold = () => { if (mode === 'walk') { mode = 'paused'; show('hud', 'paused'); $('on').focus(); } };
$('go').onclick = () => { fx('click'); begin(); }; $('skip').onclick = () => film?.skip(); $('stop').onclick = hold; $('on').onclick = walk; $('quit').onclick = title; $('mute').onclick = () => { save.data.sound = !save.data.sound; save.keep(); noise(); }; noise(); title();

let stride = 0; for (let i = 0; i < 26; i++) { snow.step(.25); for (const x of [-12, 0, 12]) snow.emit(SNOW, [x, 6, 0], { count: 1 }); }
run({
  hidden: hold, frame: ms => quality.frame(ms),
  step(real) {
    const now = input.read(), dt = hit.step(real); clock += dt; if (now.hit.pause) mode === 'paused' ? walk() : hold(); if (now.hit.go && mode === 'film') film?.skip();
    if (mode === 'walk') for (const e of street.step(dt, now)) {
      if ('reach' in e) { oren.once('Interact', { fade: .15 }); fx('whoosh', { volume: .4 }); } else if ('lit' in e) { const p = posts[e.lit]; glow[e.lit].kick(4); sparks.emit('sparks', [p.x, 3.3, p.z], { count: 40 }); sparks.emit('magic', [p.x, 3.2, p.z], { count: 24 }); hit.hit(.3, 0); fx('power', { volume: .35 }); fx('coin', { volume: .3, pitch: 1 + e.lit * .12 }); input.shake(.2, .5, 80); lamps(); tune?.part(['arp', 'bass', 'lead', 'drums'][Math.min(e.lit, 3)], true, 2); if (street.count === 3) { const [l] = lines('third'); say(l[0]); show('hud', 'talk'); $('skip').hidden = true; saying = 3.4; } } else if (e.done) { street.me.vx = street.me.vz = 0; saying = 0; setTimeout(() => mode === 'walk' && finish(), 1500); }
    }
    if (saying > 0 && (saying -= dt) <= 0 && mode === 'walk') { say(null); show('hud'); } film?.step(dt);
    const m = street.me, v = mode === 'walk' ? Math.hypot(m.vx, m.vz) : 0; if (mode === 'walk' || mode === 'title') oren.move(v); if (v > .4 && (stride += v * dt) > .85) { stride = 0; fx('step', { volume: .25 }); snow.emit('dust', [m.x, .05, m.z], { count: 2, scale: .5 }); } oren.step(mode === 'paused' ? 0 : dt);
    let sum = 0; glow.forEach((g, i) => { g.step(street.lit[i] ? 1 : 0, dt); sum += g.x; }); face = damping(face, mode === 'film' || mode === 'ask' ? (street.done ? -.4 : .5) : m.face, 9, dt); if (Math.random() < dt * 9) snow.emit(SNOW, [cam.lx + (Math.random() - .5) * 14, 6.5, 0], { count: 1 }); sparks.step(dt); snow.step(dt);
    glow.forEach((g, i) => { const k = Math.max(0, g.x) * (1 + .04 * Math.sin(clock * 11 + i * 2)); glass.setColorAt(i, tint.copy(dark).lerp(lit, Math.min(1, k)).multiplyScalar(1 + k)); pools.setColorAt(i, tint.setScalar(k)); halos.setColorAt(i, tint); }); for (const o of [glass, pools, halos]) o.instanceColor.needsUpdate = true;
    for (let i = 0; i < panes.length; i++) { const x = panes[i][0], l = glow.reduce((s, g, j) => s + Math.max(0, g.x) * Math.max(0, 1 - Math.abs(posts[j].x - x) / 6), 0); paneLight.setColorAt(i, tint.copy(dark).lerp(lit, Math.min(1, l * (i % 3 ? 1.1 : .2)))); } paneLight.instanceColor.needsUpdate = true;
    const near = posts.reduce((b, p, i) => { const k = glow[i].x / (1 + (p.x - m.x) ** 2 * .1); return k > b[0] ? [k, p] : b; }, [0, posts[0]]); warm.position.set(damp(warm.position.x, near[1].x, 5, dt), 2.9, -1); warm.intensity = Math.max(0, near[0]) * 38; hemi.intensity = 1.1 + sum * .12;
    if (!film && mode !== 'ask') { const tall = camera.aspect < .8, tx = mode === 'title' ? Math.sin(clock * .1) * 5 : m.x; cam.x = damp(cam.x, tx - 1.2, 3, dt); cam.lx = damp(cam.lx, tx + .8, 3, dt); camera.fov = tall ? 52 : 40; camera.position.set(cam.x + hit.x, 3.1 + hit.y, tall ? 11.5 : 10); camera.lookAt(cam.lx, 1.9, -1.2); camera.rotateZ(hit.roll); camera.updateProjectionMatrix(); }
  },
  draw() { const m = street.me; body.position.set(m.x, 0, m.z); body.rotation.y = face; key.position.set(m.x + 1.2, 2.3, m.z + 2.4); moon.position.set(m.x - 9, 14, 10); moon.target.position.set(m.x, 0, 0); renderer.render(scene, camera); },
});
window.lamplighter = { street: () => street, mode: () => mode }; $('go').textContent = 'Begin'; $('go').disabled = false;
