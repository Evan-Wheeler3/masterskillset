// Skyray: renderer, game loop and input. Shaders are in shaders.js, geometry in shapes.js, the course in course.js.
import * as THREE from 'three';
import * as S from './shaders.js';
import { TOWERS, ARCH, SPAN, makeTower, makeArch, makeRay, makeWhale, makeSea, cloudVolume, clamp, mix, smooth, rng } from './shapes.js';
import { CHAPTERS, CHAPTER_LENGTH } from './chapters.js';
import { Course, centre, dives, HALF, TOP, DEEP, STEP } from './course.js';
import { makeDeep } from './sea.js';
import { Sound } from './audio.js';

const $ = id => document.getElementById(id), V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), V2 = (x = 0, y = 0) => new THREE.Vector2(x, y);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('skyray.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('skyray.' + k, JSON.stringify(v)); } catch { /* private mode */ } } };
const debug = new URLSearchParams(location.search);          // ?at=metres&sky=small, used by the test script

let R, W, H, cam, mcam, scene, mirror, sound = new Sound(), parts = {}, quad, qscene, qcam, rt = {}, bloom = [], skies = [], pass = {};
const U = {}; const u = (k, v) => (U[k] = { value: v });
u('uTime', 0); u('uSkyMix', 0); u('uAurora', 0); u('uFog', 0); u('uMist', 0); u('uFlash', 0); u('uGlow', 1); u('uNight', 0); u('uUnder', 0); u('uWaterTop', V3()); u('uWaterLow', V3());
u('uCam', V3()); u('uSun', V3()); u('uSunCol', V3()); u('uAmbTop', V3()); u('uAmbLow', V3()); u('uGlowCol', V3());
u('tSkyA', null); u('tSkyB', null); u('tAurora', null); u('tNoise', null); u('tRock', null);
u('uWave', [0, 1, 2, 3, 4].map(() => new THREE.Vector4())); u('uRay', new THREE.Vector4()); u('uRight', V3(1)); u('uUp', V3(0, 1)); u('uFwd', V3(0, 0, -1)); u('uTan', V2(1, 1));
u('uDisc', 1); u('uDeep', V3()); u('uScatter', V3()); u('uChop', 1); u('uFoam', 0); u('uSwell', 1); u('uSkim', 0); u('uMirrorM', new THREE.Matrix4()); u('uSeaPos', V2()); u('tRipple', null); u('tMirror', null); u('uPx', 1); u('uHurt', 0); u('uPower', 1); u('uBend', 0);
u('uVel', V3()); u('uShape', V2()); u('uAmount', 0); u('uTravel', 0); u('uTint', V3(1, 1, 1)); u('uBolt', 0);

const material = (v, f, extra = {}, opt = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: v, fragmentShader: f, uniforms: { ...U, uMirror: { value: 0 }, ...extra }, ...opt });
const qmat = (f, un) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: S.QUAD, fragmentShader: f, uniforms: un, depthTest: false, depthWrite: false });
const target = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, ...o });
function blit(mat, to) { quad.material = mat; R.setRenderTarget(to); R.render(qscene, qcam); }
const breathe = () => new Promise(r => setTimeout(r, 0));

// ------------------------------------------------------------------ loading
let steps = 0; const STEPS = 17;
async function step(msg) { $('msg').textContent = msg; $('bar').firstChild.style.transform = `scaleX(${Math.min(1, ++steps / STEPS)})`; await new Promise(r => { let d = 0; const f = () => d++ || r(); requestAnimationFrame(f); setTimeout(f, 120); }); }

export async function boot() {
  R = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  R.outputColorSpace = THREE.LinearSRGBColorSpace; R.toneMapping = THREE.NoToneMapping; R.autoClear = false; R.info.autoReset = false;
  R.debug.checkShaderErrors = debug.has('check');
  $('c').addEventListener('webglcontextlost', e => { e.preventDefault(); $('load').hidden = false; $('msg').textContent = 'The graphics were interrupted. Reload the page to fly again.'; $('bar').hidden = true; });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  quad = new THREE.Mesh(geo); quad.frustumCulled = false; qscene = new THREE.Scene(); qscene.add(quad); qscene.matrixWorldAutoUpdate = false; qcam = new THREE.Camera();
  await step('Stirring the sea'); bakeTextures();
  await step('Rolling in the clouds'); await bakeSkies();
  await buildWorld();
  await step('Waking the flock'); resize(); addEventListener('resize', resize); input(); ui();
  G.reset(true); if (debug.has('at')) G.z = +debug.get('at');
  update(.016); await R.compileAsync?.(scene, cam).catch(() => {}); draw();
  $('load').hidden = true; $('title').hidden = false; last = performance.now(); R.setAnimationLoop(frame);
  if (debug.size) window.skyray = { G, U, R, draw, update, gov, THREE, start, rt, get parts() { return parts; } };
}
function bakeTextures() {
  const o = { type: THREE.UnsignedByteType, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 };
  const n = target(512, 512, o); blit(qmat(S.NOISE, {}), n); U.tNoise.value = n.texture;
  const k = target(1024, 1024, o); blit(qmat(S.ROCKTEX, { tNoise: U.tNoise }), k); U.tRock.value = k.texture;
  const p = target(512, 512, o); blit(qmat(S.RIPPLE, {}), p); U.tRipple.value = p.texture;
}
async function bakeSkies() {
  const vol = new THREE.Data3DTexture(cloudVolume(64), 64, 64, 64); vol.format = THREE.RGFormat; vol.type = THREE.UnsignedByteType; vol.minFilter = vol.magFilter = THREE.LinearFilter; vol.wrapS = vol.wrapT = vol.wrapR = THREE.RepeatWrapping; vol.unpackAlignment = 1; vol.needsUpdate = true;
  const small = debug.get('sky') === 'small', w = small ? 640 : 1536, h = small ? 320 : 768;
  for (const [i, c] of CHAPTERS.entries()) {
    const t = target(w, h, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), v = a => ({ value: V3(...a) });
    c.sunDir = V3(Math.sin(c.sun[0] * Math.PI / 180) * Math.cos(c.sun[1] * Math.PI / 180), Math.sin(c.sun[1] * Math.PI / 180), -Math.cos(c.sun[0] * Math.PI / 180) * Math.cos(c.sun[1] * Math.PI / 180));
    const m = qmat(S.SKYBAKE, { tVol: { value: vol }, uZen: v(c.zen), uMid: v(c.mid), uHor: v(c.hor), uSunD: { value: c.sunDir }, uGlowC: v(c.glow), uCLight: v(c.cLight), uCShade: v(c.cShade), uCloud: { value: new THREE.Vector4(...c.cloud) }, uHaze: { value: c.haze }, uWind: { value: i * 5200 } });
    await step(c.name); t.scissorTest = true; const N = 8;                 // in strips, so no single draw is long enough to stall a phone
    for (let k = 0; k < N; k++) { t.scissor.set(0, k * h / N, w, h / N); t.texture.generateMipmaps = k === N - 1; blit(m, t); await breathe(); }
    t.scissorTest = false; skies.push(t.texture); m.dispose();
  }
  vol.dispose(); rt.aurora = target(384, 192); U.tAurora.value = rt.aurora.texture; pass.aurora = qmat(S.AURORA, { tNoise: U.tNoise, uTime: U.uTime });
}

// ------------------------------------------------------------------ world
const MAX = { karst: 90, mesa: 34, spire: 44, stack: 34, island: 14, arch: 8 };
function inst(geom, mat, n, attr, into, order = 0) {
  const g = new THREE.BufferGeometry(); g.index = geom.index; for (const k in geom.attributes) g.setAttribute(k, geom.attributes[k]);
  const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(attr, a);
  const m = new THREE.InstancedMesh(g, mat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.matrixAutoUpdate = false; m.count = 0; m.renderOrder = order; m.info = a; into.add(m); return m;
}
function mesh(g, m, order, into = scene) { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; into.add(o); return o; }
async function buildWorld() {
  scene = new THREE.Scene(); mirror = new THREE.Scene(); cam = new THREE.PerspectiveCamera(60, 1, .6, 20000); mcam = new THREE.PerspectiveCamera(60, 1, .6, 20000);
  const M = { uMirror: { value: 1 } }, blend = { transparent: true, depthWrite: false }, add = { ...blend, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor };
  const rock = material(S.ROCK_V, S.ROCK_F), rockM = material(S.ROCK_V, S.ROCK_F, M), leaf = material(S.LEAF_V, S.LEAF_F), leafM = material(S.LEAF_V, S.LEAF_F, M), foam = material(S.RING_V, S.RING_F, {}, blend), fall = material(S.FALL_V, S.FALL_F, {}, { ...blend, side: THREE.DoubleSide });
  parts.kinds = {};
  for (const k of ['karst', 'mesa', 'spire', 'stack', 'island', 'arch']) {
    await step('Raising the rocks'); const g = k === 'arch' ? makeArch() : makeTower(TOWERS[k]), n = MAX[k];
    parts.kinds[k] = { g, hi: inst(g.hi, rock, Math.min(n, 24), 'iInfo', scene), lo: inst(g.lo, rock, n, 'iInfo', scene), mir: inst(g.lo, rockM, n, 'iInfo', mirror),
      leaf: g.leaf && inst(g.leaf, leaf, Math.min(n, 24), 'iInfo', scene), leafLo: g.leaf && inst(g.leafLo, leaf, n, 'iInfo', scene), leafMir: g.leaf && inst(g.leafLo, leafM, n, 'iInfo', mirror),
      ring: k !== 'island' && inst(g.ring, foam, n, 'iInfo', scene, 3), fall: g.fall && inst(g.fall, fall, n, 'iInfo', scene, 4) };
  }
  await step('Waking the flock');
  const sea = mesh(makeSea(110, 130), material(S.SEA_V, S.SEA_F, {}, { side: THREE.DoubleSide }), 1); sea.matrixAutoUpdate = false;
  mesh(quad.geometry, material(S.DOME_V, S.DOME_F, {}, { depthWrite: false, depthFunc: THREE.LessEqualDepth }), 2);
  const rg = makeRay(); parts.ray = inst(rg, material(S.RAY_V, S.RAY_F), 6, 'iFlap', scene); parts.rayM = inst(makeRay(20, 8), material(S.RAY_V, S.RAY_F, M), 6, 'iFlap', mirror);
  const wg = makeWhale(); parts.whale = mesh(wg, material(S.WHALE_V, S.WHALE_F), 0); parts.whaleM = mesh(wg, material(S.WHALE_V, S.WHALE_F, M), 0, mirror); parts.whale.visible = parts.whaleM.visible = false;
  // Motes
  const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]);
  const ia = (g, name, n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
  parts.motePos = ia(q, 'iPos', 200, 4); parts.moteKind = ia(q, 'iKind', 200, 2); parts.moteG = q; mesh(q, material(S.MOTE_V, S.MOTE_F, {}, add), 6);
  // Spray
  const sg = new THREE.BufferGeometry(); parts.sprPos = new THREE.BufferAttribute(new Float32Array(NS * 3), 3).setUsage(THREE.DynamicDrawUsage); parts.sprDat = new THREE.BufferAttribute(new Float32Array(NS * 4), 4).setUsage(THREE.DynamicDrawUsage);
  sg.setAttribute('position', parts.sprPos); sg.setAttribute('aData', parts.sprDat); const pts = new THREE.Points(sg, material(S.SPRAY_V, S.SPRAY_F, {}, { ...blend, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts);
  // Wingtip trails: two ribbons
  const tg = new THREE.BufferGeometry(), ti = []; for (let s = 0; s < 2; s++) for (let i = 0; i < NT - 1; i++) { const a = (s * NT + i) * 2; ti.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  parts.trPos = new THREE.BufferAttribute(new Float32Array(NT * 12), 3).setUsage(THREE.DynamicDrawUsage); parts.trLife = new THREE.BufferAttribute(new Float32Array(NT * 4), 1).setUsage(THREE.DynamicDrawUsage); tg.setAttribute('position', parts.trPos); tg.setAttribute('aLife', parts.trLife); tg.setIndex(ti);
  mesh(tg, material(S.TRAIL_V, S.TRAIL_F, {}, { ...add, side: THREE.DoubleSide }), 6);
  // Rain, snow, petals
  const fg = new THREE.InstancedBufferGeometry(), r = rng(3); fg.setAttribute('position', q.attributes.position); fg.setIndex(q.index); fg.instanceCount = 900; fg.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(2700).map(() => r()), 3));
  parts.falling = mesh(fg, material(S.FALLING_V, S.FALLING_F, {}, { ...blend, side: THREE.DoubleSide }), 7);
  // Lightning
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NB * 6), 3).setUsage(THREE.DynamicDrawUsage)); const bu = [], bi = []; for (let i = 0; i < NB; i++) { bu.push(0, 0, 1, 0); if (i % 30 !== 29) bi.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  bg.setAttribute('uv', new THREE.Float32BufferAttribute(bu, 2)); bg.setIndex(bi); parts.bolt = mesh(bg, material(S.BOLT_V, S.BOLT_F, {}, { ...add, side: THREE.DoubleSide }), 4); parts.bolt.visible = false;
  makeDeep(parts, scene, mirror, material, mesh, U);
  // Gulls
  const gg = new THREE.InstancedBufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.5, 0, 0, .45, -1, 0, .3, 1, 0, .3, 0, .05, .1], 3)); gg.setIndex([0, 1, 2, 0, 3, 1]); parts.birds = ia(gg, 'iBird', 26, 4); parts.gulls = mesh(gg, material(S.BIRD_V, S.BIRD_F, {}, { side: THREE.DoubleSide }), 0);
  // Post
  const T = () => ({ value: null });
  pass.bright = qmat(S.BRIGHT, { tMap: T(), uPix: { value: V2() } }); pass.down = qmat(S.DOWN, { tMap: T(), uPix: { value: V2() } }); pass.up = qmat(S.UP, { tMap: T(), tLow: T(), uPix: { value: V2() }, uAmt: { value: .8 } });
  pass.shafts = qmat(S.SHAFTS, { tMap: T(), uSunUV: { value: V2() }, uShaft: { value: 0 } });
  pass.grade = qmat(S.GRADE, { tMap: T(), tBloom: T(), tShaft: T(), tNoise: U.tNoise, uAsp: { value: V2(1, 1) }, uSunUV: pass.shafts.uniforms.uSunUV, uTintLo: { value: V3(1, 1, 1) }, uTintHi: { value: V3(1, 1, 1) }, uTime: U.uTime, uExpo: { value: 1 }, uBloom: { value: .085 }, uBlur: { value: 0 }, uSat: { value: 1 }, uFade: { value: 1 }, uFlare: { value: 0 }, uFlareCol: U.uSunCol, uDrops: { value: 0 }, uSwim: U.uUnder, uWash: { value: 0 } });
}

// ------------------------------------------------------------------ picture size, and the governor that keeps the frame rate up
const LEVELS = [.5, .6, .7, .8, .9, 1], gov = { mode: store.get('quality', 'auto'), level: 4, sum: 0, n: 0, good: 0, ceil: 5, fps: 60 };
function resize() {
  const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2); if (!w || !h) return;
  R.setPixelRatio(dpr); R.setSize(w, h, false); W = Math.round(w * dpr); H = Math.round(h * dpr); cam.aspect = w / h; sizeTargets();
}
function sizeTargets() {
  const cap = Math.min(1, Math.sqrt(1.9e6 / (W * H))), k = LEVELS[gov.level] * cap, w = Math.max(2, Math.round(W * k)), h = Math.max(2, Math.round(H * k)); if (rt.main && rt.main.width === w && rt.main.height === h) return;
  rt.main?.dispose(); rt.mirror?.dispose(); rt.shaft?.dispose(); bloom.forEach(b => { b.a.dispose(); b.b.dispose(); }); bloom = [];
  rt.main = target(w, h, { depthBuffer: true, samples: 4 }); rt.mirror = target(Math.max(2, w * .4 | 0), Math.max(2, h * .4 | 0), { depthBuffer: true }); U.tMirror.value = rt.mirror.texture;
  let a = w >> 2, b = h >> 2; rt.shaft = target(Math.max(a >> 1, 2), Math.max(b >> 1, 2)); for (let i = 0; i < 5; i++) { bloom.push({ a: target(Math.max(a, 2), Math.max(b, 2)), b: target(Math.max(a, 2), Math.max(b, 2)) }); a >>= 1; b >>= 1; }
}
function govern(dt) {
  gov.sum += dt; gov.n++; if (gov.sum < .75) return; const ms = gov.sum / gov.n * 1000; gov.fps = 1000 / ms; gov.sum = gov.n = 0;
  if (gov.mode === 'high') { if (gov.level !== 5) { gov.level = 5; sizeTargets(); } return; } if (gov.mode === 'low') { if (gov.level !== 1) { gov.level = 1; sizeTargets(); } return; }
  if (ms > 19.2 && gov.level > 0) { gov.ceil = Math.max(1, gov.level - 1); gov.level = Math.max(0, gov.level - (ms > 26 ? 2 : 1)); gov.good = 0; sizeTargets(); }
  else if (ms < 17.4 && gov.level < gov.ceil && ++gov.good > 6) { gov.level++; gov.good = 0; sizeTargets(); }
}

// ------------------------------------------------------------------ game state
const NS = 420, NT = 34, NB = 90, SLOTS = [[-5.4, 2.4, 8], [5.6, 3.0, 10], [-8.2, 4.8, 17], [8.4, 5.2, 19], [0, 7.2, 26]], MATES = 5;
const WAVEN = [[21, 9, .9], [-19, 27, .62], [33, 44, .36], [-71, 52, .2], [96, 118, .11]].map(([a, b, h]) => { const kx = a * Math.PI * 2 / 2048, kz = b * Math.PI * 2 / 2048; return { kx, kz, h, w: Math.sqrt(9.8 * Math.hypot(kx, kz)) }; });
const G = {
  state: 'title', z: 0, x: 0, y: 9, tx: 0, ty: 9, vx: 0, vy: 0, roll: 0, speed: 46, surge: 0, charge: 0, flap: 0, amp: .6, hurt: 0, shake: 0, mates: 3, lights: 0, chain: 0, best: 0, score: 0, bonus: 0, dead: 0, course: null, flock: [], origin: 0, chapter: -1, whale: null, whaleAt: 700, bolt: 2, refill: 0, time: 0, skim: 0, near: 0, ry: 9, under: false, wash: 0, wet: 0, have: 0, need: 90, sea: 0, lit: 0, win: 0, sink: 0,
  reset(attract, from = 0) {
    this.course = new Course(attract ? 12 : Math.random() * 1e9 | 0); this.course.extend(from * CHAPTER_LENGTH + 1500); Object.assign(this, { ry: 9, under: false, wash: 0, wet: 0, have: 0, need: needFor(from), sea: from, lit: from, win: 0, sink: 0, z: from * CHAPTER_LENGTH + (from ? 24 : 0), dist: 0, x: 0, y: 9, tx: 0, ty: 9, vx: 0, vy: 0, roll: 0, speed: 46, surge: 0, charge: 0, hurt: 0, mates: 3, lights: 0, chain: 0, best: 0, bonus: 0, dead: 0, chapter: -1, whale: null, whaleAt: from * CHAPTER_LENGTH + 700, bolt: 2, origin: 0, near: 0 });
    this.flock = SLOTS.map((s, i) => ({ x: s[0], y: 9 + s[1], z: s[2], ph: i * 1.7, on: i < 3 ? 1 : 0, vx: 0 })); trail.fill(0); trailN = 0; parts.whale.visible = parts.whaleM.visible = false; spr.life.fill(0);
  },
};
const needFor = i => i < 4 ? CHAPTERS[i].need : 200 + 10 * (i - 3);
const seaHeight = (x, z) => { let h = 0; for (let i = 0; i < 5; i++) { const w = U.uWave.value[i]; h += w.z * Math.sin(w.x * x + w.y * z + w.w); } return h; };  // drawing coordinates
const rz = z => -(z - G.origin);

// Particles
const spr = { p: new Float64Array(NS * 3), v: new Float32Array(NS * 3), life: new Float32Array(NS), len: new Float32Array(NS), size: new Float32Array(NS), kind: new Float32Array(NS), k: new Float32Array(NS), i: 0 };
function puff(x, y, z, vx, vy, vz, len, size, kind, k = Math.random()) { const i = spr.i = (spr.i + 1) % NS; spr.p.set([x, y, z], i * 3); spr.v.set([vx, vy, vz], i * 3); spr.life[i] = spr.len[i] = len; spr.size[i] = size; spr.kind[i] = kind; spr.k[i] = k; }
const rnd = (a = 1) => (Math.random() * 2 - 1) * a;
function splash(x, z, n, s) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = Math.random(); puff(x + Math.cos(a) * s * 2, .3, z + Math.sin(a) * s * 2, Math.cos(a) * s * 3 * r, (4 + 9 * Math.random()) * Math.sqrt(s), Math.sin(a) * s * 3 * r, 1 + Math.random(), i % 3 ? .14 * s : 1.9 * s, i % 3 ? 0 : 1); } }
const trail = new Float64Array(NT * 6); let trailN = 0;

// Distance from a point to a rock's surface; negative means inside
function clearance(o, x, y, z) {
  const dx = x - o.x, dz = -(z - o.z), c = Math.cos(o.rot), s = Math.sin(o.rot), lx = (dx * c - dz * s) / o.s, lz = (dx * s + dz * c) / o.s, ly = y / o.sy, g = parts.kinds[o.kind].g;
  if (o.kind === 'arch') { let m = 99; for (const q of g.curve) { const d = Math.hypot(lx - q.p.x, ly - q.p.y, lz - q.p.z) - q.r; if (d < m) m = d; } return m; }
  const r = g.at(Math.atan2(lz, lx), ly); return r <= 0 ? 99 : (Math.hypot(lx, lz) - r) * o.s;
}
const REACH = { karst: 26, mesa: 42, spire: 14, stack: 20, arch: 20, island: 0 };

function update(dt) {
  const g = G; g.time += dt; U.uTime.value = g.time; const play = g.state === 'play', auto = g.state === 'title' || debug.has('auto');
  // Speed and distance
  const want = (play ? 46 + Math.min(g.z / 260, 26) : 40) * (g.surge > 0 ? 1.75 : 1) * (g.under ? .86 : 1) * (g.dead ? .35 : 1); g.speed += (want - g.speed) * (1 - Math.exp(-dt * (g.surge > 0 ? 3.5 : 1.6))); g.z += g.speed * dt; if (play && !g.dead) g.dist = g.z;
  g.course.extend(g.z + 1500); g.course.trim(g.z);
  const o = Math.floor(g.z / 2048) * 2048; if (o !== g.origin) { g.origin = o; g.refill = 0; }
  chapters(dt);
  // Steering
  if ((auto || g.win) && !g.dead) { const s = g.course.safe(g.z + g.speed * .32); g.tx = s.x; g.ty = s.y + .4; }
  const wx = centre(g.z) + g.x, sea = seaHeight(wx, rz(g.z)), floor = sea + .75;
  if (g.dead) { g.ty = g.under ? -18 : -3; g.tx = g.x; }
  const k = 34, c = 10.5, ax = (g.tx - g.x) * k - g.vx * c, ay = (g.ty - g.y) * k * .9 - g.vy * c; g.vx = clamp(g.vx + ax * dt, -46, 46); g.vy = clamp(g.vy + ay * dt, -34, 34); g.x += g.vx * dt; g.y += g.vy * dt;
  if (g.y < floor && g.ty > -1.3 && (!g.under || g.y > sea - .3) && !g.dead) { g.y += (floor - g.y) * (1 - Math.exp(-dt * 16)); if (g.vy < 0) g.vy *= .8; }
  g.roll += (clamp(-g.vx * .034, -1.05, 1.05) - g.roll) * (1 - Math.exp(-dt * 9)); g.amp += ((g.vy > 3 ? 1.15 : g.surge > 0 ? .3 : .58) - g.amp) * dt * 3; g.flap += dt * (3.1 + Math.max(g.vy, 0) * .22 + (g.surge > 0 ? 3 : 0));
  // Skimming charges the surge
  const h = g.y - sea, sk = g.dead || h < -.6 ? 0 : smooth(3.1, 1.5, h); surface(wx, sea); g.skim += (sk - g.skim) * (1 - Math.exp(-dt * 8));
  if (play) { if (g.surge > 0) { g.surge -= dt; g.charge = Math.max(0, g.surge / 3); } else g.charge = Math.min(1, g.charge + dt * sk * .42); g.hurt = Math.max(0, g.hurt - dt); if (sk > .5) g.bonus += dt * 40; }
  if (g.skim > .25) { const n = g.skim * dt * 95; for (let i = 0; i < n || Math.random() < n - i; i++) { if (i > 6) break; const s = Math.random() < .5 ? -1 : 1, sp = Math.random(); if (Math.random() < .72) puff(wx + s * (.6 + sp * 2.4), sea + .15, g.z - 1 - Math.random() * 2.5, s * (1.5 + 5 * sp) + g.vx * .3, 2 + 4.5 * Math.random(), g.speed * .55, .55 + .4 * Math.random(), .10 + .12 * Math.random(), 0); else puff(wx + s * sp * 2.5, sea + .4, g.z - 2.5, s * 2, 1.2, g.speed * .35, .7, .9 + 1.0 * Math.random(), 1); } }
  if (play && !g.dead) { collide(wx); gates(); }
  if (g.under && Math.random() < dt * 26) puff(wx + rnd(3.5), g.y + .2, g.z - 2, rnd(.6), 1, g.speed * .3, 1.6, .12 + .2 * Math.random(), 3);
  collect(wx, play);
  if (g.dead) { g.dead += dt; if (g.dead > 2.6 && g.state === 'play') finish(); }
  // Flock
  g.flock.forEach((f, i) => {
    const s = SLOTS[i], alive = i < g.mates; f.on = clamp(f.on + (alive ? dt * .8 : -dt * .9), 0, 1); const e = 1 - Math.exp(-dt * (3.4 - i * .3)), sway = Math.sin(g.time * .9 + f.ph) * .7;
    let tx = g.x * .92 + s[0] + sway, ty = (g.under ? Math.min(g.y + s[1] * .8 + Math.sin(g.time * 1.3 + f.ph * 2) * .5, -2.6) : Math.max(g.y + s[1] + Math.sin(g.time * 1.3 + f.ph * 2) * .5, 2.4)) + (alive ? 0 : (1 - f.on) * 38);
    const fz = g.z + s[2] + (g.dead ? g.dead * 14 : 0); for (const r of g.course.rocks) if (r.kind !== 'island' && Math.abs(r.z - fz) < REACH[r.kind] + 8) { const X = centre(fz) + f.x, d = clearance(r, X, f.y, fz); if (d < 5) { if (r.kind === 'arch') { tx *= .5; ty = Math.min(ty, 19); } else tx += Math.sign(X - r.x) * (5 - d) * 2.2; } }
    const px = f.x; f.x += (tx - f.x) * e; f.y += (ty - f.y) * e; f.z = fz; f.vx += ((f.x - px) / Math.max(dt, .001) - f.vx) * .2; f.fl = g.flap * 1.12 + f.ph;
  });
  whale(dt); storm(dt); particles(dt); camera(dt, wx); instances(wx);
  sound.frame(g.under ? 6 : g.speed, g.skim, g.under ? 0 : g.rain || 0, g.surge > 0 ? 1 : 0, 1); if (play) hud();
}

function collide(wx) {
  const g = G, tips = [[0, 0], [3.0, 0], [-3.0, 0]], cr = Math.cos(g.roll), sr = Math.sin(g.roll);
  for (const o of g.course.rocks) {
    const dz = o.z - g.z; if (o.kind === 'island' || Math.abs(dz) > REACH[o.kind]) { if (dz < -REACH[o.kind] && !o.passed) { o.passed = true; if (o.kind === 'arch') { g.bonus += 200; say('Through the arch'); sound.bonus(); g.charge = Math.min(1, g.charge + .2); } else if (o.min < 3.4) { g.bonus += 150; say('Close call'); sound.bonus(); if (g.surge <= 0) g.charge = Math.min(1, g.charge + .15); } } continue; }
    let m = 99; for (const [t] of tips) m = Math.min(m, clearance(o, wx + t * cr, g.y + t * sr, g.z)); o.min = Math.min(o.min ?? 99, m);
    if (m < .35 && g.hurt <= 0) {
      const side = Math.sign(wx - o.x) || 1; o.min = 99; if (o.kind === 'arch') g.tx = clamp(g.x * .3, -8, 8); else g.tx = clamp(g.x + side * 9, -HALF, HALF); g.vx = (g.tx - g.x) * 4; drag.sync();
      for (let i = 0; i < 26; i++) puff(wx - side * 2, g.y, g.z + 2, side * 5 + rnd(9), rnd(9) + 3, g.speed * .7 + rnd(8), .9, .5 + Math.random() * .5, 2, 1);
      if (g.surge > 0) { g.shake = .5; g.hurt = .6; continue; }
      sound.hit(); g.shake = 1; g.chain = 0; g.hurt = 2; g.speed *= .55; if (navigator.vibrate) navigator.vibrate(60);
      if (g.mates > 0) { g.mates--; say(g.mates ? 'You lost one of the flock' : 'You are alone. One more hit ends the flight'); } else { g.dead = .001; g.surge = 0; }
    }
  }
}
function collect(wx, play) {
  const g = G, reach = g.surge > 0 ? 11 : 3.9;
  for (const m of g.course.motes) { if (m.got || m.z - g.z > 14) { if (m.z - g.z > 14) break; continue; } const dz = m.z - g.z;
    if (dz < 2.2 && dz > -4 && !g.dead && Math.hypot(m.x - wx, m.y - g.y) < reach) { m.got = 1; m.t = 0; if (play) { const w = [1, 5, 3][m.kind]; g.lights += w; g.have += w; if (g.have >= g.need && g.have - w < g.need) { say('Enough light. Now reach the gate'); sound.bonus(); } g.chain++; g.best = Math.max(g.best, g.chain); g.bonus += 10 * Math.min(5, 1 + g.chain / 10 | 0); sound.mote(g.chain); if (g.surge <= 0) g.charge = Math.min(1, g.charge + .012);
        g.near += w; if (g.near >= 50) { g.near -= 50; if (g.mates < MATES) { g.mates++; say('A ray joins your flock'); sound.bonus(); } } }
      for (let i = 0; i < 5; i++) puff(m.x, m.y, m.z, rnd(5), rnd(5), g.speed * .9 + rnd(4), .5, .5, 2, m.kind ? 1 : 0); }
    else if (dz < -4 && !m.missed) { m.missed = 1; if (play) g.chain = 0; } }
}
// Passing through the surface, either way
function surface(wx, sea) {
  const g = G, now = g.under ? g.y < sea + .1 : g.y < sea - .7; if (now === g.under) return; g.under = now; sound.dive(now); sound.splash(); splash(wx, g.z - 1, now ? 34 : 46, 1.15);
  if (now) { for (let i = 0; i < 46; i++) puff(wx + rnd(4), g.y - Math.random() * 2, g.z + rnd(3), rnd(2.5), -3 * Math.random(), g.speed * (.5 + .4 * Math.random()), 1.6, .15 + .4 * Math.random(), 3); }
  else if (g.vy > 9 && g.state === 'play' && !g.dead) { g.bonus += 100; g.vy *= 1.25; if (g.surge <= 0) g.charge = Math.min(1, g.charge + .2); say('Breach'); }
}
// The goal: carry enough light to the gate at the end of each sea
function gates() {
  const g = G, i = Math.floor(g.z / CHAPTER_LENGTH); if (g.win) { g.win -= 1 / 60; if (g.win <= 0) { g.win = 0; finish('win'); } return; }
  if (!g.under && g.ry > -3 && g.hinted !== i && dives(Math.floor(g.z / STEP) + 1) && i < 2) { g.hinted = i; say('Drag down to dive'); }
  if (i === g.sea) return;
  if (g.have < g.need) { finish('dark'); return; }
  g.sea = i; g.lit++; g.bonus += 1000; g.have = 0; g.need = needFor(i); sound.gate(); U.uFlash.value = calm ? .1 : .45; if (g.mates < MATES) g.mates++;
  for (let k = 0; k < 90; k++) { const a = Math.random() * 6.283; puff(centre(g.z) + Math.cos(a) * 21, 13 + Math.sin(a) * 21, g.z, -Math.cos(a) * 9 + rnd(4), -Math.sin(a) * 9 + rnd(4), g.speed * (.7 + .5 * Math.random()), 1.3, .5 + Math.random() * .7, 2, k % 2); }
  if (g.lit === 4) g.win = 2.6; else say(`${g.lit < 4 ? g.lit + ' of 4 gates' : 'Gate ' + g.lit} lit`);
}
function whale(dt) {
  const g = G; if (!g.whale && g.z > g.whaleAt && !g.dead) {
    const z0 = g.z + g.speed * 2.6 + 26; let pick = 0, room = 10; for (const s of [-1, 1]) for (const off of [18, 25, 32]) { let m = 99; for (const r of g.course.rocks) if (r.kind !== 'island') for (const d of [-8, 14, 36]) if (Math.abs(r.z - z0 - d) < 50) m = Math.min(m, clearance(r, centre(z0) + s * off, 2, z0 + d)); m -= Math.max(0, 14 - Math.abs(g.course.safe(z0 + 14).x - s * off)) * 3; if (m > room) { room = m; pick = s * off; } }
    if (!pick) g.whaleAt = g.z + 60; else { g.whale = { x: centre(z0) + pick * (g.under ? .68 : 1), z: g.under ? g.z + 72 : z0, t: 0, s: -Math.sign(pick), swim: g.under }; g.whaleAt = g.z + 1100; sound.whale(); }
  }
  const w = g.whale, on = !!w; parts.whale.visible = parts.whaleM.visible = on; if (!w) return;
  if (w.swim) { w.t += dt / 9; w.z += 30 * dt; if (w.t > 1 || w.z < g.z - 45) { g.whale = null; return; } const m = parts.whale, b = Math.sin(g.time * 1.5); m.position.set(w.x + w.s * w.t * 5, -11.5 + b * .7, rz(w.z)); m.rotation.set(b * .06, w.s * -.16, w.s * .14, 'YXZ'); m.scale.setScalar(1.25); U.uBend.value = Math.cos(g.time * 1.5) * .34; return; } const T = 5, p = w.t; w.t += dt / T; const y = q => -13 + 4 * 27 * q * (1 - q), z = q => w.z + 34 * q;
  if ((p < .145 && w.t >= .145) || (p < .84 && w.t >= .84)) { splash(w.x, z(p) + (p < .5 ? 0 : 6), 85, 2.6); sound.splash(); }
  if (w.t > .14 && w.t < .75) for (let i = 0; i < 2; i++) puff(w.x + rnd(2.5), Math.max(y(w.t) + rnd(2), 1), z(w.t) - 2 + rnd(6), rnd(1), -1, 0, 1, .22, 0);
  for (const m of [parts.whale, parts.whaleM]) { m.position.set(w.x, y(w.t), rz(z(w.t))); m.rotation.set(Math.atan2(27 * 4 * (1 - 2 * w.t), 60), w.s * -.5, w.s * w.t * 1.2, 'YXZ'); m.scale.setScalar(1.3); } U.uBend.value = (w.t - .45) * 1.1; if (w.t > 1) g.whale = null;
}
function storm(dt) {
  const g = G; let f = U.uFlash.value; U.uFlash.value = f > .004 ? f * Math.exp(-dt * 7) : 0; U.uBolt.value *= Math.exp(-dt * 9); parts.bolt.visible = U.uBolt.value > .02; if (g.again > 0 && (g.again -= dt) <= 0) { U.uFlash.value = .8; U.uBolt.value = .8; }
  if ((g.rain || 0) < .6) return; if ((g.bolt -= dt) > 0) return; g.bolt = 2.4 + Math.random() * 4; const far = 650 + Math.random() * 700, bx = centre(g.z) + rnd(far * .30), P = parts.bolt.geometry.attributes.position;
  let x = 0, y = 420, i = 0; const path = []; for (; i < 30; i++) { path.push([x, y]); x += rnd(17); y -= 14.5; }
  for (let s = 0; s < 3; s++) { let [a, b] = s ? path[6 + s * 5] : [0, 0]; const dir = rnd(1); for (let k = 0; k < 30; k++) { const q = s ? [a, b] : path[k], w = (s ? .9 : 2.6) * (1 - k / 45); P.setXYZ((s * 30 + k) * 2, q[0] - w, q[1], 0); P.setXYZ((s * 30 + k) * 2 + 1, q[0] + w, q[1], 0); a += dir * 5 + rnd(8); b -= 5; } }
  P.needsUpdate = true; parts.bolt.position.set(bx, 0, rz(g.z + far)); U.uBolt.value = 1; U.uFlash.value = calm ? .15 : .75; g.again = calm ? 0 : .13; sound.thunder(far / 900);
}
function particles(dt) {
  const P = parts.sprPos.array, D = parts.sprDat.array; for (let i = 0; i < NS; i++) { let l = spr.life[i]; if (l > 0) { l = spr.life[i] = l - dt; const j = i * 3, mist = spr.kind[i] === 1, bub = spr.kind[i] === 3; if (bub) { spr.v[j] *= .96; spr.v[j + 2] *= .95; spr.v[j + 1] += (3.2 - spr.v[j + 1]) * dt * 2; if (spr.p[j + 1] > -.2) l = spr.life[i] = 0; } else spr.v[j + 1] -= (mist ? 1.5 : spr.kind[i] === 2 ? 2 : 13) * dt; for (let k = 0; k < 3; k++) spr.p[j + k] += spr.v[j + k] * dt; if (spr.p[j + 1] < -.3 && spr.kind[i] === 0) l = spr.life[i] = 0; P[j] = spr.p[j]; P[j + 1] = spr.p[j + 1]; P[j + 2] = rz(spr.p[j + 2]); const q = Math.max(l / spr.len[i], 0); D[i * 4] = spr.size[i] * (mist ? 2.2 - q : 1); D[i * 4 + 1] = q; D[i * 4 + 2] = spr.kind[i]; D[i * 4 + 3] = spr.k[i]; } else D[i * 4 + 1] = 0; }
  parts.sprPos.needsUpdate = parts.sprDat.needsUpdate = true;
}

const lerp3 = (t, a, b, k) => t.set(mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k));
function chapters() {
  const g = G, i = Math.floor(g.z / CHAPTER_LENGTH), a = CHAPTERS[i % 4], b = CHAPTERS[(i + 1) % 4], k = smooth(CHAPTER_LENGTH - 420, CHAPTER_LENGTH, g.z - i * CHAPTER_LENGTH), n = q => mix(a[q], b[q], k), P = pass.grade.uniforms;
  if (i !== g.chapter && !(g.state === 'play' && i !== g.sea)) { g.chapter = i; sound.chord(a.chord); if (g.state === 'play') { $('chap').firstChild.textContent = a.name; $('goal').textContent = `Bring ${g.need} lights to the gate`; $('chap').classList.add('on'); clearTimeout(g.ct); g.ct = setTimeout(() => $('chap').classList.remove('on'), 4200); } }
  U.tSkyA.value = skies[i % 4]; U.tSkyB.value = skies[(i + 1) % 4]; U.uSkyMix.value = k;
  for (const [q, t] of [['sunCol', 'uSunCol'], ['ambTop', 'uAmbTop'], ['ambLow', 'uAmbLow'], ['deep', 'uDeep'], ['scatter', 'uScatter'], ['glowCol', 'uGlowCol'], ['waterTop', 'uWaterTop'], ['waterLow', 'uWaterLow']]) lerp3(U[t].value, a[q], b[q], k);
  U.uSun.value.copy(a.sunDir).lerp(b.sunDir, k).normalize(); U.uDisc.value = mix(n('disc'), 1, smooth(0, .25, k) * smooth(1, .75, k)); for (const [q, t] of [['fog', 'uFog'], ['mist', 'uMist'], ['chop', 'uChop'], ['foam', 'uFoam'], ['swell', 'uSwell'], ['night', 'uNight'], ['aurora', 'uAurora']]) U[t].value = n(q);
  lerp3(P.uTintLo.value, a.tintLo, b.tintLo, k); lerp3(P.uTintHi.value, a.tintHi, b.tintHi, k); P.uSat.value = n('sat'); P.uExpo.value = n('expo'); pass.shaft = n('shaft');
  WAVEN.forEach((w, j) => U.uWave.value[j].set(w.kx, w.kz, w.h * U.uSwell.value, (g.time * w.w) % (Math.PI * 2)));
  // One kind of weather at a time: the old one stops before the new one begins
  const f = k < .5 ? a.falling : b.falling, amt = Math.abs(k * 2 - 1); g.rain = f === 'rain' ? amt : 0; parts.falling.visible = !!f || U.uUnder.value > 0; U.uTravel.value = g.z % 6000; if (U.uUnder.value) { U.uAmount.value = .7; U.uVel.value.set(.5, -.35, 0); U.uShape.value.set(0, .028); U.uTint.value.set(.5, .7, .7); return; } if (!f) return; U.uAmount.value = amt * (f === 'petals' ? .16 : f === 'snow' ? .45 : 1); U.uTravel.value = g.z % 6000;
  if (f === 'rain') { U.uVel.value.set(5, -34, 0); U.uShape.value.set(.85, .016); U.uTint.value.set(1, 1, 1); } else if (f === 'snow') { U.uVel.value.set(1.5, -2.2, 0); U.uShape.value.set(0, .045); U.uTint.value.set(1.3, 1.5, 1.6); } else { U.uVel.value.set(2.5, -1.8, 0); U.uShape.value.set(0, .075); U.uTint.value.set(1, .52, .66); }
}

const cp = V3(0, 14, 20), look = V3(), up = V3(), ma = new THREE.Matrix4(), qa = new THREE.Quaternion(), eu = new THREE.Euler(), one = V3(), va = V3();
let fov = 60, camRoll = 0, camX = 0, camY = 13;
function camera(dt, wx) {
  const g = G, wide = cam.aspect > 1, back = wide ? 16.5 : 20.5, e = 1 - Math.exp(-dt * 7.5); camX += (g.x * .86 - camX) * e; camY += ((g.under ? Math.min(g.y + 3.3, -2.6) : Math.max(g.y * .84 + 4.6, 3.4)) - camY) * (g.under === (camY < 0) ? e : 1 - Math.exp(-dt * 13)); camRoll += (g.roll * .13 - camRoll) * e;
  const cz = g.z - back, bx = centre(cz) + camX; g.shake = Math.max(0, g.shake - dt * 1.8); const s = calm ? 0 : g.shake * g.shake * .9 + (g.surge > 0 ? .035 : 0) + g.skim * .015, t = g.time * 31;
  cp.set(bx + Math.sin(t) * s, camY + Math.sin(t * 1.3 + 1) * s, rz(cz)); const lvl = seaHeight(bx, rz(cz)), wasU = U.uUnder.value; if (g.under && camY < 0) cp.y = Math.min(cp.y, lvl - 1.1); else if (!g.under && camY > 0) cp.y = Math.max(cp.y, lvl + 1.5); const isU = cp.y < lvl ? 1 : 0; if (isU !== wasU) { U.uUnder.value = isU; g.wash = 1; g.wet = isU ? 0 : 1; g.refill = 0; parts.deep.visible = !!isU; } g.wash = Math.max(0, g.wash - dt * 2.4); g.wet = Math.max(0, g.wet - dt * .55); look.set(centre(g.z + 26) + g.x * .9, g.under ? g.y * .93 + (wide ? .6 : -.4) : g.y * .80 + (wide ? 2.6 : 1.6), rz(g.z + 26)); up.set(Math.sin(-camRoll), Math.cos(camRoll), 0);
  if (g.state === 'title') { const a = Math.sin(g.time * .13) * .55; cp.x += Math.sin(a) * 15; cp.z -= (1 - Math.cos(a)) * 15; cp.y += Math.sin(g.time * .21) * 1.3 - .6; look.y += wide ? 1 : 1.5; }
  const f = (wide ? 54 : 70) + (g.surge > 0 && !calm ? 13 : 0); fov += (f - fov) * (1 - Math.exp(-dt * 4)); cam.fov = fov; cam.updateProjectionMatrix(); cam.position.copy(cp); cam.up.copy(up); cam.lookAt(look); cam.updateMatrixWorld();
  U.uCam.value.copy(cp); const m = cam.matrixWorld.elements; U.uRight.value.set(m[0], m[1], m[2]); U.uUp.value.set(m[4], m[5], m[6]); U.uFwd.value.set(-m[8], -m[9], -m[10]); const th = Math.tan(cam.fov * Math.PI / 360); U.uTan.value.set(th * cam.aspect, th); U.uSeaPos.value.set(Math.round(cp.x), Math.round(cp.z));
  // The mirrored eye, below the water
  mcam.fov = cam.fov; mcam.aspect = cam.aspect; mcam.updateProjectionMatrix(); mcam.position.set(cp.x, -cp.y, cp.z); mcam.up.set(-m[4], m[5], -m[6]); va.set(cp.x - m[8], -(cp.y - m[9]), cp.z - m[10]); mcam.lookAt(va); mcam.updateMatrixWorld();
  U.uMirrorM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(mcam.projectionMatrix).multiply(mcam.matrixWorldInverse);
  const sx = U.uSun.value.dot(U.uRight.value), sy = U.uSun.value.dot(U.uUp.value), sz = U.uSun.value.dot(U.uFwd.value), uv = pass.shafts.uniforms.uSunUV.value; if (sz > .05) uv.set(.5 + .5 * sx / sz / U.uTan.value.x, .5 + .5 * sy / sz / U.uTan.value.y);
  const off = Math.max(Math.abs(uv.x - .5), Math.abs(uv.y - .5)), vis = sz > .05 && !U.uUnder.value ? smooth(1.0, .5, off) : 0; pass.shafts.uniforms.uShaft.value = pass.shaft * vis; pass.grade.uniforms.uFlare.value = vis * (1 - U.uNight.value) * (1 - (g.rain || 0)) * smooth(.75, .4, off) * .6 * (g.sunSeen ?? 1);
  // Is the sun behind a rock? Ray against each nearby tower, for the lens flare
  let seen = 1; for (const o of g.course.rocks) { const dz = -(o.z - g.origin) - cp.z; if (dz > -5 || dz < -500 || o.kind === 'arch' || o.kind === 'island') continue; const k = dz / U.uSun.value.z; if (Math.abs(cp.x + U.uSun.value.x * k - o.x) < REACH[o.kind] * .5 * o.s && cp.y + U.uSun.value.y * k < TOWERS[o.kind].H * o.sy * .95) { seen = 0; break; } } g.sunSeen = mix(g.sunSeen ?? 1, seen, Math.min(1, dt * 9));
}

function instances(wx) {
  const g = G;
  if (--g.refill < 0) { g.refill = 8; // towers: near ones get the full mesh, the rest a light one
    for (const k in parts.kinds) { const K = parts.kinds[k], put = (m, o) => { if (!m || m.count >= m.info.count) return; const i = m.count++; m.setMatrixAt(i, ma); m.info.setXYZW(i, o.biome, o.seed, 0, 0); }; for (const n of ['hi', 'lo', 'mir', 'leaf', 'leafLo', 'leafMir', 'ring', 'fall']) if (K[n]) K[n].count = 0;
      for (const o of g.course.rocks) { if (o.kind !== k) continue; const d = o.z - g.z; if (d > 1500) continue; ma.compose(va.set(o.x, 0, rz(o.z)), qa.setFromEuler(eu.set(0, o.rot, 0)), one.set(o.s, o.sy, o.s)); const near = d < (k === 'arch' ? 300 : k === 'island' ? 260 : 170) && K.hi.count < K.hi.info.count, green = o.biome === 0 || o.biome === 3; const wetEye = U.uUnder.value > 0; if (wetEye && d > 260) continue; put(near ? K.hi : K.lo, o); if (wetEye) continue; if (green && d < 800) put(near && d < (k === 'arch' ? 220 : 105) ? K.leaf : K.leafLo, o); if (d < 700 || k === 'island') { put(K.mir, o); if (green && d < 330) put(K.leafMir, o); } if (d < 480) put(K.ring, o); if (d < 1000 && green) put(K.fall, o); }
      for (const n of ['hi', 'lo', 'mir', 'leaf', 'leafLo', 'leafMir', 'ring', 'fall']) { const m = K[n]; if (!m) continue; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = m.info.needsUpdate = true; } } }
  // The gate ahead. It stays until the camera is through it.
  const gi = Math.floor((g.z - 26) / CHAPTER_LENGTH) + 1, gz = gi * CHAPTER_LENGTH, full = g.state === 'play' ? (gi <= g.sea ? 1 : clamp(g.have / g.need, 0, 1)) : .6; g.fill = mix(g.fill ?? 0, full, .08); parts.gateU.value.set(g.fill * 1.03, mix(parts.gateU.value.y, full >= 1 ? 1 : 0, .06)); const ga = -Math.atan((centre(gz + 5) - centre(gz - 5)) / 10);
  for (const m of parts.gate) { m.position.set(centre(gz), 13, rz(gz)); m.rotation.y = ga; } parts.gate[1].visible = gz - g.z < 1500; parts.gate[0].visible = parts.gate[3].visible = gz - g.z < 1800;
  // Rays
  const slope = Math.atan((centre(g.z + 6) - centre(g.z - 6)) / 12), blink = g.hurt > 0 && !g.dead ? .35 + .65 * Math.abs(Math.sin(g.hurt * 9)) : 1; U.uHurt.value += ((g.hurt > 1.2 ? 1 : 0) - U.uHurt.value) * .12;
  let n = 0; const place = (x, y, z, s, yaw, pitch, roll, ph, amp, bend, glow) => { ma.compose(va.set(x, y, rz(z)), qa.setFromEuler(eu.set(pitch, yaw, roll, 'YXZ')), one.setScalar(s)); for (const m of [parts.ray, parts.rayM]) { m.setMatrixAt(n, ma); m.info.setXYZW(n, ph, amp, bend, glow); } n++; };
  place(wx, g.y, g.z, 1, -slope - g.vx * .011, clamp(g.vy * .022, -.55, .5) + (g.dead ? -.5 : 0), g.roll, g.flap, g.amp, clamp(g.vx * .012, -.3, .3), (1 + g.charge * .9 + (g.surge > 0 ? 2.6 : 0)) * blink);
  g.flock.forEach(f => { if (f.on > 0) place(centre(f.z) + f.x, f.y, f.z, .5 * smooth(0, .5, f.on), -slope - f.vx * .012, .02, clamp(-f.vx * .04, -.9, .9), f.fl, .8, 0, .9); }); for (const m of [parts.ray, parts.rayM]) { m.count = n; m.instanceMatrix.needsUpdate = m.info.needsUpdate = true; }
  U.uRay.value.set(wx, g.y, rz(g.z), 0); U.uGlow.value = (.10 + .5 * U.uNight.value) * (1 + g.charge * .6 + (g.surge > 0 ? 3 : 0)); U.uSkim.value = g.skim; U.uPower.value = (.05 + .5 * Math.max(0, Math.abs(g.roll) - .15) + g.skim * .1 + (g.surge > 0 ? 1.0 : 0)) * (1 + U.uNight.value * .4);
  // Trails follow the wingtips
  const lift = g.amp * Math.sin(g.flap - 1.5) * 1.9 + .28, cr = Math.cos(g.roll), sr = Math.sin(g.roll); trail.copyWithin(6, 0, (NT - 1) * 6); trailN = Math.min(NT, trailN + 1); for (const s of [0, 1]) { const q = (s ? 1 : -1) * SPAN * .97; trail.set([wx + q * cr - lift * sr, g.y + q * sr + lift * cr, g.z - 1.4], s * 3); }
  const P = parts.trPos.array, L = parts.trLife.array; for (let s = 0; s < 2; s++) for (let i = 0; i < NT; i++) { const j = Math.min(i, trailN - 1) * 6 + s * 3, b = (s * NT + i) * 2, w = .05 + i * .004; for (const [c, d] of [[0, -w], [1, w]]) { P[(b + c) * 3] = trail[j]; P[(b + c) * 3 + 1] = trail[j + 1] + d; P[(b + c) * 3 + 2] = rz(trail[j + 2]); L[b + c] = clamp(1 - (g.z - trail[j + 2]) / 15, 0, 1); } } parts.trPos.needsUpdate = parts.trLife.needsUpdate = true;
  // Motes
  let c = 0; for (const m of g.course.motes) { if (m.z - g.z > 520 || c >= 200) break; let x = m.x, y = m.y, z = m.z, s = m.kind ? 1.75 : 1; if (m.got) { m.t += .09; if (m.t >= 1) continue; x = mix(x, wx, m.t); y = mix(y, g.y, m.t); z = mix(z, g.z, m.t); s *= 1 - m.t; } parts.motePos.setXYZW(c, x, y, rz(z), s); parts.moteKind.setXY(c, m.kind, 0); c++; } parts.moteG.instanceCount = c; parts.motePos.needsUpdate = parts.moteKind.needsUpdate = true;
  // Gulls circle ahead in the morning
  const day = Math.floor(g.z / CHAPTER_LENGTH + .1) % 4 === 3; parts.gulls.visible = day && !U.uUnder.value; if (day) { const base = Math.floor(g.z / 600) * 600; for (let i = 0; i < 26; i++) { const a = g.time * (.22 + i % 5 * .02) + i * 1.9, r = 16 + (i * 37 % 40), z = base + (i % 2 ? 420 : 780); parts.birds.setXYZW(i, centre(z) + (i % 4 < 2 ? -22 : 24) + Math.cos(a) * r, 34 + (i * 13 % 23) + Math.sin(a * 2) * 3, rz(z + Math.sin(a) * r), (i * .137) % 1); } parts.birds.needsUpdate = true; }
}

// ------------------------------------------------------------------ drawing
function draw() {
  R.info.reset(); const P = pass.grade.uniforms, B = pass.bright.uniforms, D = pass.down.uniforms, Q = pass.up.uniforms;
  U.uPx.value = rt.main.height / (2 * U.uTan.value.y);
  if (U.uAurora.value > .001) blit(pass.aurora, rt.aurora);
  R.setClearColor(0, 0); if (!U.uUnder.value) { R.setRenderTarget(rt.mirror); R.clear(); R.render(mirror, mcam); }
  R.setRenderTarget(rt.main); R.clear(); R.render(scene, cam); const world = { calls: R.info.render.calls, tris: R.info.render.triangles };
  const m = rt.main; B.tMap.value = m.texture; B.uPix.value.set(1 / m.width, 1 / m.height); blit(pass.bright, bloom[0].a);
  pass.shafts.uniforms.tMap.value = bloom[0].a.texture; if (pass.shafts.uniforms.uShaft.value > .001) blit(pass.shafts, rt.shaft); else { R.setRenderTarget(rt.shaft); R.clear(); }
  for (let i = 1; i < bloom.length; i++) { const s = bloom[i - 1].a; D.tMap.value = s.texture; D.uPix.value.set(1 / s.width, 1 / s.height); blit(pass.down, bloom[i].a); }
  let low = bloom[bloom.length - 1].a; for (let i = bloom.length - 2; i >= 0; i--) { Q.tMap.value = bloom[i].a.texture; Q.tLow.value = low.texture; Q.uPix.value.set(.75 / low.width, .75 / low.height); blit(pass.up, bloom[i].b); low = bloom[i].b; }
  P.tMap.value = m.texture; P.tBloom.value = low.texture; P.tShaft.value = rt.shaft.texture; P.uAsp.value.set(cam.aspect, 1); P.uDrops.value = calm || U.uUnder.value ? 0 : Math.max(G.rain || 0, G.wet); P.uWash.value = calm ? 0 : G.wash; const blur = calm ? 0 : clamp((G.speed - 62) / 60, 0, 1) * .16; P.uBlur.value += (blur - P.uBlur.value) * .1; P.uExpo.value *= U.uUnder.value ? 1.15 : 1; P.uFade.value = G.dead ? clamp(1 - (G.dead - 1.6) * .6, .45, 1) : 1; blit(pass.grade, null);
  return world;
}
let last = 0, tick = 0;
function frame(now) {
  let dt = (now - last) / 1000; last = now; if (dt <= 0) return; if (dt < .25) govern(dt); dt = Math.min(dt, .05); if (G.state === 'paused' || G.state === 'over') { if (G.state === 'over') { G.time += dt; U.uTime.value = G.time; if (tick++ % 2) draw(); } return; }
  update(dt); const w = draw(); if (!$('stats').hidden && tick++ % 20 === 0) $('stats').textContent = `${Math.round(gov.fps)} frames/s\n${rt.main.width} × ${rt.main.height}\n${(w.tris / 1000).toFixed(0)}k triangles, ${w.calls} draws`;
}

// ------------------------------------------------------------------ input and screens
const drag = { id: null, sx: 0, sy: 0, bx: 0, by: 0, t: 0, moved: 0, sync() { this.sx = this.lx; this.sy = this.ly; this.bx = G.tx; this.by = G.ry; }, lx: 0, ly: 0 };
// Height you ask for. The surface holds you a little, so skimming is easy; pull further to go under.
function setY(v) { G.ry = clamp(v, DEEP - 4, TOP); G.ty = G.ry > -4 ? Math.max(G.ry, .6) : Math.min(G.ry + 4, -3); }
function surge() { if (G.state !== 'play' || G.dead || G.surge > 0 || G.charge < .34) return; G.surge = G.charge * 3; sound.surge(); if (G.hurt < .4) G.hurt = 0; }
function input() {
  const c = $('c'), keys = new Set(); addEventListener('contextmenu', e => e.preventDefault()); for (const t of ['gesturestart', 'touchmove', 'dblclick']) document.addEventListener(t, e => { if (!e.target.closest?.('.panel')) e.preventDefault(); }, { passive: false });
  c.addEventListener('pointerdown', e => { if (G.state !== 'play') return; if (drag.id !== null) { surge(); return; } drag.id = e.pointerId; try { c.setPointerCapture(e.pointerId); } catch { /* gone already */ } drag.lx = e.clientX; drag.ly = e.clientY; drag.sync(); drag.t = performance.now(); drag.moved = 0; });
  c.addEventListener('pointermove', e => { if (e.pointerId !== drag.id) return; drag.lx = e.clientX; drag.ly = e.clientY; const m = Math.min(innerWidth, innerHeight), dx = e.clientX - drag.sx, dy = e.clientY - drag.sy; drag.moved = Math.max(drag.moved, Math.hypot(dx, dy)); if (G.dead) return;
    const nx = drag.bx + dx / m * 66, ny = drag.by - dy / m * 52; G.tx = clamp(nx, -HALF, HALF); setY(ny); if (nx !== G.tx) { drag.sx = e.clientX; drag.bx = G.tx; } if (ny !== G.ry) { drag.sy = e.clientY; drag.by = G.ry; } });  // turning back at the edge responds at once
  const end = e => { if (e.pointerId !== drag.id) return; drag.id = null; if (e.type === 'pointerup' && performance.now() - drag.t < 240 && drag.moved < 12) surge(); }; for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) c.addEventListener(t, end);
  addEventListener('keydown', e => { if (e.target.closest?.('button') && (e.key === ' ' || e.key === 'Enter')) return; if (e.key === ' ') { surge(); e.preventDefault(); } if (e.key === 'Escape' || e.key === 'p') G.state === 'play' ? pause() : G.state === 'paused' && resume(); keys.add(e.key.toLowerCase()); }); addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());
  setInterval(() => { if (G.state !== 'play' || G.dead || !keys.size) return; const k = (a, b) => keys.has(a) || keys.has(b) ? 1 : 0; G.tx = clamp(G.tx + (k('arrowright', 'd') - k('arrowleft', 'a')) * .55, -HALF, HALF); setY(G.ry + (k('arrowup', 'w') - k('arrowdown', 's')) * .5); }, 16);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (G.state === 'play') pause(); sound.pause(true); } else { last = performance.now(); if (G.state !== 'paused') sound.pause(false); } });
}
const SVG = '<svg viewBox="0 0 30 20"><path d="M15 2c1.6 1 2 2.6 3 3.6C22 6 26 8.500 30 14c-5-1.600-9-1.400-12 .2L15.400 20h-.8L12 14.200C9 12.600 5 12.400 0 14 4 8.500 8 6 12 5.600 13 4.600 13.400 3 15 2z"/></svg>';
let sayT; function say(t) { $('say').textContent = t; $('say').classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => $('say').classList.remove('on'), 1700); }
const shown = {}; function hud() {
  const g = G, set = (k, v, f) => { if (shown[k] !== v) { shown[k] = v; f(v); } }; set('m', g.have, v => $('m').textContent = v); set('q', g.need, v => $('need').textContent = v); set('ok', g.have >= g.need, v => $('dist').classList.toggle('ok', v)); set('n', Math.max(0, Math.ceil(((g.sea + 1) * CHAPTER_LENGTH - g.z) / 10) * 10), v => $('motes').textContent = v.toLocaleString('en') + ' m to the gate');
  set('f', g.mates, v => [...$('flock').children].forEach((e, i) => e.classList.toggle('off', i >= v))); set('c', Math.round(g.charge * 100), v => $('fill').style.transform = `scaleX(${v / 100})`); set('r', g.charge >= .34 && g.surge <= 0, v => $('ready').classList.toggle('on', v));
}
const screen = id => { if (id) for (const e of ['chap', 'say']) $(e).classList.remove('on'); for (const s of ['title', 'paused', 'over']) $(s).hidden = s !== id; $('hud').style.opacity = id === 'title' || id === 'over' ? 0 : 1; $('hud').inert = !!id; };
let retry = 0;
function start(from = 0) { sound.start(); sound.pause(false); sound.dive(false); G.reset(false, from); G.hinted = -1; G.state = 'play'; screen(null); drag.id = null; last = performance.now(); camX = 0; camY = 13; }
function pause() { G.state = 'paused'; screen('paused'); sound.pause(true); $('resume').focus({ preventScroll: true }); }
function resume() { G.state = 'play'; screen(null); sound.pause(false); last = performance.now(); drag.id = null; }
function finish(how = 'hit') {
  G.state = 'over'; const score = Math.round(G.z + G.bonus), old = store.get('score', 0), f = n => n.toLocaleString('en'), sea = CHAPTERS[G.sea % 4].name, win = how === 'win'; if (score > old) store.set('score', score);
  $('endname').textContent = win ? 'All four gates are lit' : how === 'dark' ? 'The gate stayed dark' : 'Your flight ended';
  $('why').textContent = win ? 'You carried the light across every sea.' : how === 'dark' ? `It needed ${G.need} lights and you brought ${G.have}. Lights under water count three times.` : how === 'quit' ? '' : `You hit a rock with no flock left. ${G.have} of ${G.need} lights for this gate.`;
  $('res').innerHTML = [['Gates lit', win ? '4 of 4' : G.sea < 4 ? `${G.sea} of 4` : f(G.sea)], ['Lights this flight', f(G.lights)], ['Longest chain', f(G.best)], ['Score', f(score)], ['Best score', f(Math.max(score, old))]].map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
  retry = G.sea; $('again').textContent = win ? 'Keep flying' : G.sea ? `Try ${sea} again` : 'Try again'; $('again').onclick = win ? () => { sound.pause(false); G.state = 'play'; G.chapter = -1; screen(null); drag.id = null; last = performance.now(); } : () => start(retry); $('first').hidden = !G.sea; screen('over'); $('again').focus({ preventScroll: true });
}
function ui() {
  $('flock').innerHTML = SVG.repeat(MATES); $('go').onclick = () => start(0); $('first').onclick = () => start(0); $('pause').onclick = () => G.state === 'play' && pause(); $('resume').onclick = resume; $('quit').onclick = () => finish('quit'); $('fps').onclick = () => { $('stats').hidden = !$('stats').hidden; $('fps').textContent = $('stats').hidden ? 'Show frame rate' : 'Hide frame rate'; };
  const snd = v => { sound.setOn(v); store.set('sound', v); document.querySelectorAll('.snd').forEach(b => b.textContent = `Sound: ${v ? 'on' : 'off'}`); }, Q = ['auto', 'high', 'low'], ql = v => { gov.mode = v; gov.ceil = 5; store.set('quality', v); document.querySelectorAll('.qual').forEach(b => b.textContent = `Graphics: ${v}`); };
  snd(store.get('sound', true)); ql(Q.includes(gov.mode) ? gov.mode : 'auto'); document.querySelectorAll('.snd').forEach(b => b.onclick = () => snd(!sound.on)); document.querySelectorAll('.qual').forEach(b => b.onclick = () => ql(Q[(Q.indexOf(gov.mode) + 1) % 3]));
}
