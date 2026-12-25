// Skyray: renderer, flight, worlds and screens. Creatures are built in creatures.js, duels are staged in battle.js and ruled by duel.js.
import * as THREE from 'three';
import * as S from './shaders.js';
import { TOWERS, makeTower, makeArch, makeWhale, makeSea, cloudVolume, clamp, mix, smooth, rng } from './shapes.js';
import { CHAPTERS } from './chapters.js';
import { Creature, shape, SPECIES } from './creatures.js';
import { ROSTER, IDS, STARTERS, COLOR, homeOf, guardian } from './roster.js';
import { fighter, maxHp, xpFor, reward, gain, foeLevel, CAP } from './duel.js';
import { makeFx } from './fx.js';
import { makeStage, STYLE } from './battle.js';
import { Course, centre, HALF, TOP, DEEP, STEP } from './course.js';
import { makeDeep } from './sea.js';
import { Sound } from './audio.js';

const $ = id => document.getElementById(id), V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), V2 = (x = 0, y = 0) => new THREE.Vector2(x, y);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('skyray.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('skyray.' + k, JSON.stringify(v)); } catch { /* private mode */ } } };
const debug = new URLSearchParams(location.search);          // ?at=metres&sky=small, used by the test script

const X = {}; let fx, stage; // X is what the battle stage may use
let R, W, H, cam, mcam, scene, mirror, sound = new Sound(), parts = {}, quad, qscene, qcam, rt = {}, bloom = [], pass = {};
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
let steps = 0; const STEPS = 12;
async function step(msg) { $('msg').textContent = msg; $('bar').firstChild.style.transform = `scaleX(${Math.min(1, ++steps / STEPS)})`; await new Promise(r => { let d = 0; const f = () => d++ || r(); requestAnimationFrame(f); setTimeout(f, 120); }); }

export async function boot() {
  R = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  R.outputColorSpace = THREE.LinearSRGBColorSpace; R.toneMapping = THREE.NoToneMapping; R.autoClear = false; R.info.autoReset = false;
  R.debug.checkShaderErrors = debug.has('check');
  $('c').addEventListener('webglcontextlost', e => { e.preventDefault(); $('load').hidden = false; $('msg').textContent = 'The graphics were interrupted. Reload the page to fly again.'; $('bar').hidden = true; });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  quad = new THREE.Mesh(geo); quad.frustumCulled = false; qscene = new THREE.Scene(); qscene.add(quad); qscene.matrixWorldAutoUpdate = false; qcam = new THREE.Camera();
  await step('Stirring the sea'); bakeTextures();
  await step('Rolling in the clouds'); await prepareSkies();
  await buildWorld();
  await step('Waking the flock'); resize(); addEventListener('resize', resize); input(); ui();
  save.load(); G.world = save.world; await skyFor(G.world); G.reset(true); if (debug.has('at')) G.z = +debug.get('at');
  update(.016); await R.compileAsync?.(scene, cam).catch(() => {}); draw();
  $('load').hidden = true; goTitle(); last = performance.now(); R.setAnimationLoop(frame);
  if (debug.size) window.skyray = { scene, mirror, cam, mcam, material, G, U, R, draw, update, gov, THREE, rt, touch, clearance, save, stage, fx, enter, encounter, portals, showOne, openDex, screen, begin, warp, frame, get parts() { return parts; } };
}
function bakeTextures() {
  const o = { type: THREE.UnsignedByteType, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 };
  const n = target(512, 512, o); blit(qmat(S.NOISE, {}), n); U.tNoise.value = n.texture;
  const k = target(1024, 1024, o); blit(qmat(S.ROCKTEX, { tNoise: U.tNoise }), k); U.tRock.value = k.texture;
  const p = target(512, 512, o); blit(qmat(S.RIPPLE, {}), p); U.tRipple.value = p.texture;
}
// One sky per world, baked when it is needed and kept for a while
let vol; const skyMap = new Map(), small = debug.get('sky') === 'small', SKY = small ? [640, 320] : [1536, 768];
function prepareSkies() {
  vol = new THREE.Data3DTexture(cloudVolume(64), 64, 64, 64); vol.format = THREE.RGFormat; vol.type = THREE.UnsignedByteType; vol.minFilter = vol.magFilter = THREE.LinearFilter; vol.wrapS = vol.wrapT = vol.wrapR = THREE.RepeatWrapping; vol.unpackAlignment = 1; vol.needsUpdate = true;
  for (const c of CHAPTERS) c.sunDir = V3(Math.sin(c.sun[0] * Math.PI / 180) * Math.cos(c.sun[1] * Math.PI / 180), Math.sin(c.sun[1] * Math.PI / 180), -Math.cos(c.sun[0] * Math.PI / 180) * Math.cos(c.sun[1] * Math.PI / 180));
  rt.aurora = target(384, 192); U.tAurora.value = rt.aurora.texture; pass.aurora = qmat(S.AURORA, { tNoise: U.tNoise, uTime: U.uTime });
}
// Returns a function that bakes one strip at a time and says when it is done, so no single draw is long enough to stall a phone
function skyJob(i) {
  if (skyMap.has(i)) { const t = skyMap.get(i); skyMap.delete(i); skyMap.set(i, t); return () => true; }
  for (const [k, t] of skyMap) { if (skyMap.size < 3) break; if (k !== G.world) { t.dispose(); skyMap.delete(k); } }
  const c = CHAPTERS[i], [w, h] = SKY, N = 24, t = target(w, h, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), v = a => ({ value: V3(...a) }); let k = 0;
  const m = qmat(S.SKYBAKE, { tVol: { value: vol }, uZen: v(c.zen), uMid: v(c.mid), uHor: v(c.hor), uSunD: { value: c.sunDir }, uGlowC: v(c.glow), uCLight: v(c.cLight), uCShade: v(c.cShade), uCloud: { value: new THREE.Vector4(...c.cloud) }, uHaze: { value: c.haze }, uWind: { value: i * 5200 } }); t.scissorTest = true;
  return () => { if (k >= N) return true; const a = Math.round(k * h / N); t.scissor.set(0, a, w, Math.round((k + 1) * h / N) - a); t.texture.generateMipmaps = k === N - 1; blit(m, t); if (++k < N) return false; t.scissorTest = false; skyMap.set(i, t); m.dispose(); return true; };
}
async function skyFor(i) { const j = skyJob(i); while (!j()) await breathe(); }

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
  Object.assign(X, { U, G, sound, calm, centre, rz, me: new Creature(scene, mirror, material), foe: new Creature(scene, mirror, material), fx: fx = makeFx(scene, material, mesh) }); X.cam = cam; for (const c of [X.me, X.foe]) c.o.layers.enable(1); stage = makeStage(X);
  const wg = makeWhale(); parts.whale = mesh(wg, material(S.WHALE_V, S.WHALE_F), 0); parts.whaleM = mesh(wg, material(S.WHALE_V, S.WHALE_F, M), 0, mirror); parts.whale.visible = parts.whaleM.visible = false;
  // Motes
  const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]);
  const ia = (g, name, n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
  parts.motePos = ia(q, 'iPos', 200, 4); parts.moteKind = ia(q, 'iKind', 200, 2); parts.moteG = q; mesh(q, material(S.MOTE_V, S.MOTE_F, {}, add), 6);
  // Spray
  const sg = new THREE.BufferGeometry(); parts.sprPos = new THREE.BufferAttribute(new Float32Array(NS * 3), 3).setUsage(THREE.DynamicDrawUsage); parts.sprDat = new THREE.BufferAttribute(new Float32Array(NS * 4), 4).setUsage(THREE.DynamicDrawUsage);
  sg.setAttribute('position', parts.sprPos); sg.setAttribute('aData', parts.sprDat); const pts = new THREE.Points(sg, material(S.SPRAY_V, S.SPRAY_F, {}, { ...blend, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); pts.frustumCulled = false; pts.layers.enable(1); pts.renderOrder = 5; scene.add(pts);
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

// ------------------------------------------------------------------ your creatures, kept between visits
const save = {
  own: {}, team: [], world: 0, taps: 0,
  load() { const d = store.get('friends', null); if (d && d.own) { this.own = Object.fromEntries(Object.entries(d.own).filter(([k]) => ROSTER[k])); this.team = (d.team || []).filter(k => this.own[k]).slice(0, 3); this.world = clamp(d.world | 0, 0, 6); this.taps = d.taps | 0; if (!this.team.length) this.team = Object.keys(this.own).slice(0, 1); } },
  put() { store.set('friends', { own: this.own, team: this.team, world: this.world, taps: this.taps }); },
  add(id, lvl, rare) { this.own[id] = { lvl, xp: 0, rare: rare ? 1 : 0, hp: 1 }; if (this.team.length < 3) this.team.push(id); this.put(); },
  get count() { return Object.keys(this.own).length; }, found(w) { return homeOf(w).filter(i => this.own[i]).length; }, get lead() { return this.team[0]; },
  heal(v) { for (const k in this.own) this.own[k].hp = Math.min(1, this.own[k].hp + v); },
  fly(id) { this.team = [id, ...this.team.filter(k => k !== id)].slice(0, 3); this.put(); },
};
// ------------------------------------------------------------------ game state
const NS = 420, NT = 34, NB = 90, MEET = [8, 20], DOORS = 28;                                  // where on the course creatures appear, and the portals
const WAVEN = [[21, 9, .9], [-19, 27, .62], [33, 44, .36], [-71, 52, .2], [96, 118, .11]].map(([a, b, h]) => { const kx = a * Math.PI * 2 / 2048, kz = b * Math.PI * 2 / 2048; return { kx, kz, h, w: Math.sqrt(9.8 * Math.hypot(kx, kz)) }; });
const G = {
  state: 'title', world: 0, time: 0, chapter: -1, legs: 0,
  reset(attract) {
    this.course = new Course(attract ? 12 : Math.random() * 1e9 | 0, attract ? 0 : Math.min(3, save.count / 8), this.world, attract ? [] : [...MEET, DOORS]);
    Object.assign(this, { z: 0, x: 0, y: 9, ry: 9, tx: 0, ty: 9, vx: 0, vy: 0, roll: 0, speed: 44, base: 44, surge: 0, cool: 0, spin: 0, charge: attract ? 0 : this.charge || 0, hurt: 0, shake: 0, chain: 0, under: false, wash: 0, wet: 0, whale: null, whaleAt: 640, bolt: 2, origin: 0, near: 0, refill: 0, skim: 0, amp: .6, flap: 0, met: 0, doors: null });
    trail.fill(0); trailN = 0; parts.whale.visible = parts.whaleM.visible = false; spr.life.fill(0); stage.clear(); fx.ports.forEach(p => { p.visible = false; }); $('doors').hidden = true; U.uUnder.value = 0; parts.deep.visible = false; sound.dive(false); X.me.set(save.lead || STARTERS[0], save.own[save.lead]?.rare); X.me.show(true); X.me.u.uTurn.value = 0;
  },
};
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
  if (o.kind === 'arch') return g.clear(lx, ly, lz);
  const r = g.at(Math.atan2(lz, lx), ly); return r <= 0 ? 99 : (Math.hypot(lx, lz) - r) * o.s;
}
const REACH = { karst: 24, mesa: 42, spire: 13, stack: 18, arch: 20, island: 0 }, reachOf = o => REACH[o.kind] * Math.max(1, o.s) + 3;

function update(dt) {
  const g = G; g.time += dt; U.uTime.value = g.time; const play = g.state === 'play', auto = g.state === 'title' || g.state === 'dex' || debug.has('auto'), me = X.me;
  g.course.extend(g.z + 1500); g.course.trim(g.z); const o = Math.floor(g.z / 2048) * 2048; if (o !== g.origin) { g.origin = o; g.refill = 0; }
  palette();
  if (g.state === 'stage' || g.state === 'show') {                                                  // a meeting, a duel, or one creature on show
    stage.update(dt); g.speed *= Math.exp(-dt * 2); const wx = centre(g.z) + g.x; g.under = false; g.skim *= Math.exp(-dt * 4); if (g.state === 'stage' && stage.mode === 'meet') surface(wx, seaHeight(wx, rz(g.z))); storm(dt); whale(dt); particles(dt); camera(dt, wx); instances(wx); fx.tick(dt); sound.frame(8, 0, g.rain || 0, 0, 1); return;
  }
  if (g.state === 'warp') { tunnel(dt); return; }
  // Speed and distance
  g.base = play ? 43 : 36; const want = g.base * (g.surge > 0 ? 1.8 : 1) * (g.under ? .92 : 1); g.speed += (want - g.speed) * (1 - Math.exp(-dt * (g.surge > 0 ? 7 : 2.2))); g.z += g.speed * dt;
  if (auto) { const s = g.course.safe(g.z + g.speed * .32); g.tx = s.x; g.ty = s.y + .4; }
  const soon = play && g.met < MEET.length ? MEET[g.met] * STEP - g.z : 999; if (soon < 70) { g.ty = Math.max(g.ty, 8); g.ry = Math.max(g.ry, 8); }   // rise out of the water before a meeting
  const wx = centre(g.z) + g.x, sea = seaHeight(wx, rz(g.z)), floor = sea + .75, k = 19, c = 8.4, ax = (g.tx - g.x) * k - g.vx * c, ay = (g.ty - g.y) * k - g.vy * c; g.vx = clamp(g.vx + ax * dt, -34, 34); g.vy = clamp(g.vy + ay * dt, -26, 26); g.x += g.vx * dt; g.y += g.vy * dt;
  if (g.y < floor && g.ty > -1.3 && (!g.under || g.y > sea - .3)) { g.y += (floor - g.y) * (1 - Math.exp(-dt * 16)); if (g.vy < 0) g.vy *= .8; }
  g.roll += (clamp(-g.vx * .040, -.95, .95) - g.roll) * (1 - Math.exp(-dt * 9)); g.amp += ((g.vy > 3 ? 1.5 : g.surge > 0 ? .4 : 1) - g.amp) * dt * 3; g.flap += dt * 3; g.cool = Math.max(0, g.cool - dt); g.spin = Math.max(0, g.spin - dt * 1.6);
  const h = g.y - sea, sk = h < -.6 ? 0 : smooth(3.1, 1.5, h); surface(wx, sea); g.skim += (sk - g.skim) * (1 - Math.exp(-dt * 8)); g.surge = Math.max(0, g.surge - dt); if (play) { fill(dt * sk * .15); g.hurt = Math.max(0, g.hurt - dt); }
  if (g.skim > .25) { const n = g.skim * dt * 95; for (let i = 0; i < n || Math.random() < n - i; i++) { if (i > 6) break; const s = Math.random() < .5 ? -1 : 1, sp = Math.random(); if (Math.random() < .72) puff(wx + s * (.6 + sp * 2.4), sea + .15, g.z - 1 - Math.random() * 2.5, s * (1.5 + 5 * sp) + g.vx * .3, 2 + 4.5 * Math.random(), g.speed * .55, .55 + .4 * Math.random(), .10 + .12 * Math.random(), 0); else puff(wx + s * sp * 2.5, sea + .4, g.z - 2.5, s * 2, 1.2, g.speed * .35, .7, .9 + 1.0 * Math.random(), 1); } }
  if (play) { bodies(); collide(centre(g.z) + g.x); }
  if (g.under && Math.random() < dt * 26) puff(wx + rnd(3.5), g.y + .2, g.z - 2, rnd(.6), 1, g.speed * .3, 1.6, .12 + .2 * Math.random(), 3);
  if (play && Math.random() < dt * 14) fx.add({ p: [wx + rnd(1.5), g.y + rnd(.6), rz(g.z - 2)], v: [0, .4, 0], len: .8, s0: .30, s1: .04, kind: 0, col: SPECIES[me.id].pal[6].map(v => v * .55) });
  collect(wx, play); me.tick(dt, g.surge > 0 ? 1.5 : 1, g.amp); whale(dt); storm(dt); particles(dt); camera(dt, wx); instances(wx); fx.tick(dt);
  sound.frame(g.under ? 6 : g.speed, g.skim, g.under ? 0 : g.rain || 0, g.surge > 0 ? 1 : 0, 1); if (play) { hud(); events(); }
}
// ------------------------------------------------------------------ meetings, portals and the tunnel between worlds
const chance = p => Math.random() < p, any = a => a[Math.random() * a.length | 0];
function pickWild(w) { const H = homeOf(w), wild = H.slice(0, w === 6 ? 1 : 3), left = wild.filter(i => !save.own[i]), g = guardian(w); if (!left.length && !save.own[g]) return g; if (left.length) return left.includes(G.last) && left.length > 1 ? any(left.filter(i => i !== G.last)) : chance(.85) ? any(left) : any(wild); return any(H); }
function events() {
  const g = G; if (g.met < MEET.length && g.z > MEET[g.met] * STEP - 34) { g.met++; encounter(pickWild(g.world)); return; }
  if (!g.doors && g.met >= MEET.length && g.z > DOORS * STEP - 520) portals();
  if (g.doors) { const n = g.doors.length, zD = rz(DOORS * STEP), at = p => (va.set(centre(DOORS * STEP) + p.x, 22.6, zD).project(cam).x * .5 + .5) * innerWidth, x0 = at(g.doors[0]), gap = Math.max((innerWidth - 6) / n > 150 ? 150 : (innerWidth - 6) / n, n > 1 ? Math.abs(at(g.doors[1]) - x0) : 0), mid = clamp(at(g.doors[n >> 1]), n > 1 ? innerWidth * .42 : 0, n > 1 ? innerWidth * .58 : 1e4); for (const [i, p] of g.doors.entries()) { at(p); const d = DOORS * STEP - g.z; p.e.style.transform = `translate(-50%, -100%) translate(${(mid + (i - (n >> 1)) * gap).toFixed(1)}px, ${((.5 - va.y * .5) * innerHeight - 8).toFixed(1)}px)`; p.e.style.opacity = va.z < 1 ? smooth(500, 330, d) * smooth(40, 90, d) : 0; }
    const Z = DOORS * STEP, d = Z - g.z; let best = 0; g.doors.forEach((p, i) => { if (Math.abs(g.x - p.x) < Math.abs(g.x - g.doors[best].x)) best = i; }); g.doors.forEach((p, i) => { const u = fx.ports[i].u; u.uOpen.value = Math.min(1, u.uOpen.value + .02); u.uPick.value += ((i === best && d < 260 ? 1 : 0) - u.uPick.value) * .15; }); if (d < 90) { const q = g.doors[best]; g.tx += (q.x - g.tx) * .06; g.ty += (12 - g.ty) * .08; g.ry = g.ty; } if (d <= 0) warp(g.doors[best].w); }
}
let losses = 0;
async function encounter(id, lvlIn, rareIn) {
  const g = G, guard = id === guardian(ROSTER[id].home), lvl = lvlIn ?? clamp(foeLevel(save.count, guard) - losses * 2 + (chance(.3) ? 1 : 0), 2, CAP), rare = rareIn ?? (chance(save.own[id] ? .18 : .07) ? 1 : 0), team = save.team.map(k => { const c = save.own[k], f = fighter(k, c.lvl); f.hp = Math.round(f.max * c.hp); f.rare = c.rare; return f; });
  if (team.every(f => f.hp <= 0)) team[0].hp = Math.ceil(team[0].max * .3); g.last = id; g.state = 'stage'; g.surge = 0; g.hurt = 0; drag.id = null; quiet(true); say('', 0); { const f = team.find(f => f.hp > 0); X.me.set(f.id, f.rare); } const how = await stage.meet(id, lvl, { guard, rare }, team), D = stage.duel;
  for (const f of team) save.own[f.id].hp = f.hp / f.max; g.charge = Math.min(1, D.me.spirit / 100); g.x = 0; g.vx = g.vy = g.roll = 0;
  if (how === 'won') { losses = 0; save.heal(.35); const xp = reward(D.foe), up = []; team.forEach((f, i) => { const n = gain(save.own[f.id], i === D.at ? xp : xp * .6); if (n) up.push(`${f.name} is now level ${save.own[f.id].lvl}`); }); const had = save.own[id], fresh = !had, better = had && rare && !had.rare; if (fresh) save.add(id, lvl, rare); else { if (better) had.rare = 1; gain(had, xp * .5); } save.put(); X.me.set(save.lead, save.own[save.lead].rare);
    if (fresh || better) { joined(id, up, better); return; } say(up[0] || `${D.foe.name} was glad of the practice`, 2.8); }
  else if (how === 'lost') { losses++; save.heal(1); save.put(); say('Your creatures rest. They will be ready again', 3); X.me.set(save.lead, save.own[save.lead].rare); } else say(`${D.foe.name} flies off`, 2.2);
  await back(how);
}
async function back(how) { const g = G; sound.battle(false); g.state = 'stage'; X.me.set(save.lead, save.own[save.lead].rare); X.me.show(true); X.me.u.uGone.value = 0; Object.assign(stage.me, { k: 1, up: 0, pitch: 0, off: 0, side: 0, roll: 0 }); quiet(false); await stage.resume(how); g.y = 12; g.ty = g.ry = 12; g.tx = 0; g.speed = 20; camX = cp.x - centre(g.z - (cam.aspect > 1 ? 16.5 : 20.5)); camY = cp.y; stage.clear(); g.state = 'play'; drag.id = null; world(false); }
function joined(id, up, better) {
  const last = save.count === IDS.length; G.after = () => { screen(null); back('won'); };
  showOne(id, { title: better ? `${ROSTER[id].name} turned radiant` : `${ROSTER[id].name} joined you`, note: last ? `That is every one of them. ${save.count} of ${IDS.length}.` : save.count === IDS.length - 1 && !save.own.astrael ? 'You have found all but one. A new portal is waiting.' : up[0] ? up[0] + '.' : ROSTER[id].about, main: [`Fly as ${ROSTER[id].name}`, () => { save.fly(id); X.me.set(id, save.own[id].rare); G.after(); }], other: [`Stay as ${ROSTER[save.lead].name}`, () => { X.me.set(save.lead, save.own[save.lead].rare); G.after(); }] }); sound.gate();
}
function portals() {
  const g = G, all = [0, 1, 2, 3, 4, 5], open = w => save.found(w) < 4, less = (a, b) => save.found(b) - save.found(a) || Math.random() - .5; let list = all.filter(w => w !== g.world && open(w)).sort(() => Math.random() - .5);
  if (open(g.world) && g.world !== 6 && list.length < 3) list.push(g.world); for (const w of all.filter(w => !list.includes(w) && w !== g.world).sort(less)) if (list.length < 3) list.push(w); list = list.slice(0, 3); if (save.count >= IDS.length - 1 && all.every(w => !open(w)) && g.world !== 6) list[1] = 6;
  const Z = DOORS * STEP, ang = -Math.atan((centre(Z + 5) - centre(Z - 5)) / 10); g.doors = list.map((w, i) => ({ w, x: (i - 1) * 15 })); $('doors').hidden = false; $('doors').textContent = '';
  g.doors.forEach((p, i) => { const o = fx.ports[i], c = CHAPTERS[p.w], e = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span'); o.visible = true; o.position.set(centre(Z) + p.x, 12, rz(Z)); o.rotation.y = ang; o.scale.setScalar(8.6); const top = Math.max(...c.hor), t2 = Math.max(...c.glowCol); o.u.uA.value.set(...c.zen).multiplyScalar(1.1).addScaledVector(V3(...c.glowCol), .12); o.u.uB.value.set(...c.hor).divideScalar(top).multiplyScalar(.8).addScaledVector(V3(...c.glowCol), .45 / t2); o.u.uOpen.value = 0; b.textContent = c.name; s.textContent = p.w === 6 ? 'Something is waiting' : `${save.found(p.w)} of 4 found`; e.append(b, s); $('doors').append(e); p.e = e; }); say('Choose a portal', 2.4); sound.gate();
}
const W1 = { t: 0, to: 0, job: null };
function warp(w) { const g = G, a = CHAPTERS[g.world], b = CHAPTERS[w]; g.state = 'warp'; drag.id = null; $('doors').hidden = true; quiet(true); W1.t = 0; W1.to = w; W1.done = false; W1.job = skyJob(w); const set = (u, c) => { const t = Math.max(...c.hor); u.value.set(...c.hor).multiplyScalar(.55 / t).addScaledVector(V3(...c.glowCol), .30 / Math.max(...c.glowCol)); }; set(fx.tu.uA, a); set(fx.tu.uB, b); fx.tunnel.visible = true; cam.layers.set(1); fx.clear(); spr.life.fill(0); sound.warp(); U.uFlash.value = calm ? .1 : .7; save.heal(1); }
function tunnel(dt) {
  const g = G, me = X.me; W1.t += dt; const ready = W1.job(), q = W1.t / 2.7; fx.tu.uMixT.value = smooth(.1, .8, q) * 1.4 - .2;
  if (q > .42 && ready && !W1.done) { W1.done = true; enter(W1.to); g.state = 'warp'; }                      // the new world is laid out while the tunnel hides it
  me.tick(dt, 1.6, .8); g.y = 12; g.x = 0; g.ty = g.ry = 12; g.tx = 0; const wx = centre(g.z), s = Math.sin(W1.t * 1.7), roll = calm ? 0 : smooth(.12, .5, q) * Math.PI * 4; me.place(wx + s * 1.6, 12 + Math.sin(W1.t * 2.3) * .8, rz(g.z), 0, 0, roll + s * .3); camX = 0; camY = 14; camera(dt, wx); fx.tunnel.position.set(cp.x, cp.y - 1.5, cp.z - 200); storm(dt);
  for (let i = 0; i < 2; i++) { const a = Math.random() * 6.28, r = 5 + 7 * Math.random(); fx.add({ p: [cp.x + Math.cos(a) * r, 13 + Math.sin(a) * r, cp.z - 90], v: [0, 0, 150], len: .62, s0: .22, s1: .30, kind: 3, long: 5, col: [.9, .9, 1], flat: 1 }); } fx.tick(dt); sound.frame(120, 0, 0, 1, 1); g.speed = 95;
  if (q >= 1 && W1.done) { cam.layers.set(0); fx.tunnel.visible = false; fx.clear(); U.uFlash.value = calm ? .15 : 1.1; g.state = 'play'; g.speed = 62; quiet(false); world(true); sound.gate(); }
}
function enter(w) { G.world = w; save.world = w; save.put(); G.legs++; G.reset(false); G.y = 12; G.ty = G.ry = 12; G.speed = 46; }
// Rock is solid at all times: you slide round it, and it costs some health unless you were hit a moment ago
function touch(o, x, y) { const g = G, cr = Math.cos(g.roll), sr = Math.sin(g.roll); let m = 99; for (const t of [0, 1.6, -1.6, 3.2, -3.2]) m = Math.min(m, clearance(o, x + t * cr, y + t * sr, g.z)); return m; }
function collide(wx) {
  const g = G;
  for (const o of g.course.rocks) {
    if (o.kind === 'island') continue; const dz = o.z - g.z, R = reachOf(o); if (Math.abs(dz) > R) { if (dz < -R && !o.passed) { o.passed = true; if (o.kind === 'arch') fill(.15); else if (o.min < 2.6 && g.state === 'play') { fill(.12); say('Close call'); sound.bonus(); } } continue; }
    const m = touch(o, wx, g.y); o.min = Math.min(o.min ?? 99, m); if (m >= .3) continue;
    o.min = 99; let out = null; const side = Math.sign(wx - o.x) || 1;
    for (let d = .4; d < 46 && !out; d += .4) for (const [a, b] of o.kind === 'arch' ? [[-Math.sign(g.x || 1), 0], [0, -1], [0, 1], [Math.sign(g.x || 1), 0]] : [[side, 0], [0, 1], [-side, 0]]) { const y = g.y + b * d; if (y > TOP + 14 || y < DEEP - 2 || (b < 0 && !g.under && y < 1)) continue; if (touch(o, wx + a * d, y) >= .4) { out = [a * d, b * d]; break; } }
    if (out) { g.x += out[0]; g.y += out[1]; wx += out[0]; g.vx = Math.sign(out[0]) * 9; g.vy = Math.sign(out[1]) * 7; g.tx = clamp(g.x + Math.sign(out[0]) * 4, -HALF, HALF); setY(clamp(g.y, DEEP, TOP)); drag.sync(); }
    for (let i = 0; i < 5; i++) puff(wx, g.y, g.z + 1, rnd(9), rnd(9) + 3, g.speed * .7, .7, .4 + Math.random() * .4, 2, 0); g.surge = 0; damage();
  }
}
// The whale is solid too: it shoves you aside
function shove(x, y, r) {
  const g = G, wx = centre(g.z) + g.x, c = Math.cos(g.roll), q = Math.sin(g.roll), dx = wx - x, dy = g.y - y, a = clamp(-(dx * c + dy * q), -3.2, 3.2), ex = dx + a * c, ey = dy + a * q, d = Math.hypot(ex, ey); if (d >= r) return false;
  const k = (r - d + .05) / Math.max(d, .01); g.x += d < .01 ? r : ex * k; g.y += ey * k; g.vx = Math.sign(ex || 1) * 8; g.tx = clamp(g.x + Math.sign(ex || 1) * 3, -HALF, HALF); setY(clamp(g.y, DEEP, TOP)); drag.sync(); return true;
}
function bodies() { const g = G, w = g.whale; if (w) { const m = parts.whale.position; if (w.at !== undefined && Math.abs(w.at - g.z) < 15) shove(m.x, m.y, 5.2); } }
function damage() {
  const g = G; if (g.hurt > 0 || g.state !== 'play') return; g.hurt = 1.6; g.shake = 1; g.chain = 0; sound.hit(); if (navigator.vibrate) navigator.vibrate(60);
  const wx = centre(g.z) + g.x, c = save.own[save.lead]; for (let i = 0; i < 24; i++) puff(wx, g.y, g.z + 1, rnd(11), rnd(11) + 2, g.speed * .8 + rnd(8), .9, .5 + Math.random() * .5, 2, 1); X.me.u.uHit.value = .7; g.speed *= .6; if (c) c.hp = Math.max(.08, c.hp - .12); say('Ouch. Lights will heal that');
}
function fill(v) { const g = G; if (g.state === 'play') g.charge = Math.min(1, g.charge + v); }
function collect(wx, play) {
  const g = G, reach = g.surge > 0 ? 9 : 4.6;
  for (const m of g.course.motes) { if (m.got || m.z - g.z > 14) { if (m.z - g.z > 14) break; continue; } const dz = m.z - g.z;
    if (dz < 2.2 && dz > -4 && Math.hypot(m.x - wx, m.y - g.y) < reach) { m.got = 1; m.t = 0; if (play) { const w = [1, 4, 2][m.kind]; save.heal(.016 * w); fill(w * .018); g.chain++; sound.mote(g.chain); }
      for (let i = 0; i < 5; i++) puff(m.x, m.y, m.z, rnd(5), rnd(5), g.speed * .9 + rnd(4), .5, .5, 2, m.kind ? 1 : 0); }
    else if (dz < -4 && !m.missed) { m.missed = 1; if (play) g.chain = 0; } }
}
// Passing through the surface, either way
function surface(wx, sea) {
  const g = G, now = g.under ? g.y < sea + .1 : g.y < sea - .7; if (now === g.under) return; g.under = now; sound.dive(now); sound.splash(); splash(wx, g.z - 1, now ? 34 : 46, 1.15);
  if (now) { for (let i = 0; i < 46; i++) puff(wx + rnd(4), g.y - Math.random() * 2, g.z + rnd(3), rnd(2.5), -3 * Math.random(), g.speed * (.5 + .4 * Math.random()), 1.6, .15 + .4 * Math.random(), 3); }
  else if (g.vy > 9 && g.state === 'play') { g.vy *= 1.25; fill(.12); }
}
function whale(dt) {
  const g = G; if (!g.whale && g.z > g.whaleAt && g.state === 'play' && g.world < 5 && !g.course.open.some(k => Math.abs(k * STEP - g.z - 150) < 260)) {
    const z0 = g.z + g.speed * 2.6 + 26; let pick = 0, room = 10; for (const s of [-1, 1]) for (const off of [27, 34]) { let m = 99; for (const r of g.course.rocks) if (r.kind !== 'island') for (const d of [-8, 14, 36]) if (Math.abs(r.z - z0 - d) < 50) m = Math.min(m, clearance(r, centre(z0) + s * off, 2, z0 + d)); m -= Math.max(0, 14 - Math.abs(g.course.safe(z0 + 14).x - s * off)) * 3; if (m > room) { room = m; pick = s * off; } }
    if (!pick) g.whaleAt = g.z + 60; else { g.whale = { x: centre(z0) + pick, z: g.under ? g.z + 72 : z0, t: 0, s: -Math.sign(pick), swim: g.under }; g.whaleAt = g.z + 1100; sound.whale(); }
  }
  const w = g.whale, on = !!w; parts.whale.visible = parts.whaleM.visible = on; if (!w) return;
  if (w.swim) { w.t += dt / 9; w.z += 30 * dt; if (w.t > 1 || w.z < g.z - 45) { g.whale = null; return; } const m = parts.whale, b = Math.sin(g.time * 1.5); w.at = w.z; m.position.set(w.x, -11.5 + b * .7, rz(w.z)); m.rotation.set(b * .06, w.s * -.16, w.s * .14, 'YXZ'); m.scale.setScalar(1.25); U.uBend.value = Math.cos(g.time * 1.5) * .34; return; } const T = 5, p = w.t; w.t += dt / T; w.at = w.z + 34 * w.t; const y = q => -13 + 4 * 27 * q * (1 - q), z = q => w.z + 34 * q;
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

function world(first) { const c = CHAPTERS[G.world]; $('place').textContent = c.name; $('found').textContent = G.world === 6 ? save.own.astrael ? 'All found' : 'Something is waiting' : `${save.found(G.world)} of 4 found`; if (!first) return; $('chap').firstChild.textContent = c.name; $('goal').textContent = $('found').textContent; $('chap').classList.add('on'); clearTimeout(G.ct); G.ct = setTimeout(() => $('chap').classList.remove('on'), 3600); }
function palette() {
  const g = G, a = CHAPTERS[g.world], P = pass.grade.uniforms; if (g.world !== g.chapter) { g.chapter = g.world; sound.chord(a.chord); const t = skyMap.get(g.world); if (t) U.tSkyA.value = U.tSkyB.value = t.texture;
    for (const [q, t] of [['sunCol', 'uSunCol'], ['ambTop', 'uAmbTop'], ['ambLow', 'uAmbLow'], ['deep', 'uDeep'], ['scatter', 'uScatter'], ['glowCol', 'uGlowCol'], ['waterTop', 'uWaterTop'], ['waterLow', 'uWaterLow']]) U[t].value.set(...a[q]);
    U.uSkyMix.value = 0; U.uSun.value.copy(a.sunDir); for (const [q, t] of [['disc', 'uDisc'], ['fog', 'uFog'], ['mist', 'uMist'], ['chop', 'uChop'], ['foam', 'uFoam'], ['swell', 'uSwell'], ['night', 'uNight'], ['aurora', 'uAurora']]) U[t].value = a[q];
    P.uTintLo.value.set(...a.tintLo); P.uTintHi.value.set(...a.tintHi); P.uSat.value = a.sat; pass.shaft = a.shaft; } P.uExpo.value = a.expo;
  WAVEN.forEach((w, j) => U.uWave.value[j].set(w.kx, w.kz, w.h * U.uSwell.value, (g.time * w.w) % (Math.PI * 2)));
  const f = a.falling; g.rain = f === 'rain' ? 1 : 0; parts.falling.visible = !!f || U.uUnder.value > 0; U.uTravel.value = g.z % 6000; const set = (n, v, s, t) => { U.uAmount.value = n; U.uVel.value.set(...v); U.uShape.value.set(...s); U.uTint.value.set(...t); };
  if (U.uUnder.value) set(.7, [.5, -.35, 0], [0, .028], [.5, .7, .7]); else if (f === 'rain') set(1, [5, -34, 0], [.85, .016], [1, 1, 1]); else if (f === 'snow') set(.45, [1.5, -2.2, 0], [0, .045], [1.3, 1.5, 1.6]); else if (f === 'petals') set(.16, [2.5, -1.8, 0], [0, .075], [1, .52, .66]); else if (f === 'embers') set(.30, [1.2, 2.6, 0], [0, .042], [7, 1.4, 3.6]); else if (f === 'gold') set(.22, [1.6, 1.0, 0], [0, .05], [1.5, 1.1, .55]);
}

const cp = V3(0, 14, 20), look = V3(), up = V3(), ma = new THREE.Matrix4(), qa = new THREE.Quaternion(), eu = new THREE.Euler(), one = V3(), va = V3();
let fov = 60, camRoll = 0, camX = 0, camY = 13;
function camera(dt, wx) {
  const g = G, wide = cam.aspect > 1, back = wide ? 16.5 : 20.5, e = 1 - Math.exp(-dt * 7.5); camX += (g.x * .86 - camX) * e; camY += ((g.under ? Math.min(g.y + 3.3, -2.6) : Math.max(g.y * .84 + 4.6, 3.4)) - camY) * (g.under === (camY < 0) ? e : 1 - Math.exp(-dt * 13)); camRoll += (g.roll * .13 - camRoll) * e;
  const cz = g.z - back, bx = centre(cz) + camX; g.shake = Math.max(0, g.shake - dt * 1.8); const s = calm ? 0 : g.shake * g.shake * .9 + (g.surge > 0 ? .035 : 0) + g.skim * .015, t = g.time * 31;
  cp.set(bx + Math.sin(t) * s, camY + Math.sin(t * 1.3 + 1) * s, rz(cz)); const lvl = seaHeight(bx, rz(cz)), wasU = U.uUnder.value; if (g.under && camY < 0) cp.y = Math.min(cp.y, lvl - 1.1); else if (!g.under && camY > 0) cp.y = Math.max(cp.y, lvl + 1.5); const isU = cp.y < lvl ? 1 : 0; if (isU !== wasU) { U.uUnder.value = isU; g.wash = 1; g.wet = isU ? 0 : 1; g.refill = 0; parts.deep.visible = !!isU; } g.wash = Math.max(0, g.wash - dt * 2.4); g.wet = Math.max(0, g.wet - dt * .55); look.set(centre(g.z + 26) + g.x * .9, g.under ? g.y * .93 + (wide ? .6 : -.4) : g.y * .80 + (wide ? 2.6 : 1.6), rz(g.z + 26)); up.set(Math.sin(-camRoll), Math.cos(camRoll), 0);
  if (g.state === 'title' || g.state === 'dex') { const a = Math.sin(g.time * .13) * .55; cp.x += Math.sin(a) * 15; cp.z -= (1 - Math.cos(a)) * 15; cp.y += Math.sin(g.time * .21) * 1.3 - .6; look.y += wide ? 1 : 1.5; }
  if (g.state === 'stage' || g.state === 'show') { stage.view(cp, look); up.set(0, 1, 0); if (U.uUnder.value) { U.uUnder.value = 0; parts.deep.visible = false; g.refill = 0; } }
  const f = g.state === 'stage' || g.state === 'show' ? (wide ? 46 : 58) : (wide ? 54 : 70) + (g.surge > 0 && !calm ? 10 : 0) + (g.state === 'warp' && !calm ? 22 : 0); fov += (f - fov) * (1 - Math.exp(-dt * 4)); cam.fov = fov; cam.updateProjectionMatrix(); cam.position.copy(cp); cam.up.copy(up); cam.lookAt(look); cam.updateMatrixWorld();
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
      for (const o of g.course.rocks) { if (o.kind !== k) continue; const d = o.z - g.z; if (d > 1500 || (g.state === 'show' && d < 85 && Math.abs(o.x - centre(g.z)) < 60)) continue; ma.compose(va.set(o.x, 0, rz(o.z)), qa.setFromEuler(eu.set(0, o.rot, 0)), one.set(o.s, o.sy, o.s)); const near = d < (k === 'arch' ? 300 : k === 'island' ? 260 : 170) && K.hi.count < K.hi.info.count, green = o.biome === 0 || o.biome === 3 || o.biome === 4 || o.biome === 6; const wetEye = U.uUnder.value > 0; if (wetEye && d > 260) continue; put(near ? K.hi : K.lo, o); if (wetEye) continue; if (green && d < 800) put(near && d < (k === 'arch' ? 220 : 105) ? K.leaf : K.leafLo, o); if (d < 700 || k === 'island') { put(K.mir, o); if (green && d < 330) put(K.leafMir, o); } if (d < 480) put(K.ring, o); if (d < 1000 && green) put(K.fall, o); }
      for (const n of ['hi', 'lo', 'mir', 'leaf', 'leafLo', 'leafMir', 'ring', 'fall']) { const m = K[n]; if (!m) continue; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = m.info.needsUpdate = true; } } }
  const free = g.state !== 'stage' && g.state !== 'show', me = X.me;
  if (free) { const slope = Math.atan((centre(g.z + 6) - centre(g.z - 6)) / 12), blink = g.hurt > 0 ? .5 + .5 * Math.abs(Math.sin(g.hurt * 9)) : 1; me.u.uTurn.value += (clamp(-g.vx * .012, -.4, .4) - me.u.uTurn.value) * .06; me.place(wx, g.y, rz(g.z), -slope - g.vx * .011, clamp(g.vy * .022, -.55, .5), g.roll + g.spin * g.spin * Math.PI * 2 * (g.spinS || 1), (blink > .8 ? 1 : .97) * clamp(4.6 / ((me.e.g.boundingBox.max.y - me.e.g.boundingBox.min.y) * me.d.size), .74, 1)); }
  const at = free ? va.set(wx, g.y, rz(g.z)) : g.state === 'show' ? stage.foe.pos : stage.me.pos; U.uRay.value.set(at.x, at.y, at.z, 0); U.uGlow.value = (.10 + .5 * U.uNight.value) * (1 + g.charge * .6); U.uSkim.value = g.skim; U.uPower.value = (.05 + .5 * Math.max(0, Math.abs(g.roll) - .15) + g.skim * .1 + (g.surge > 0 ? 1.0 : 0)) * (1 + U.uNight.value * .4) * (free ? 1 : 0);
  // Trails follow the wingtips
  const SPAN = Math.min(6, me.e.g.boundingBox.max.x * me.d.size), lift = .3, cr = Math.cos(g.roll), sr = Math.sin(g.roll); trail.copyWithin(6, 0, (NT - 1) * 6); trailN = Math.min(NT, trailN + 1); for (const s of [0, 1]) { const q = (s ? 1 : -1) * SPAN * .97; trail.set([wx + q * cr - lift * sr, g.y + q * sr + lift * cr, g.z - 1.4], s * 3); }
  const P = parts.trPos.array, L = parts.trLife.array; for (let s = 0; s < 2; s++) for (let i = 0; i < NT; i++) { const j = Math.min(i, trailN - 1) * 6 + s * 3, b = (s * NT + i) * 2, w = .05 + i * .004; for (const [c, d] of [[0, -w], [1, w]]) { P[(b + c) * 3] = trail[j]; P[(b + c) * 3 + 1] = trail[j + 1] + d; P[(b + c) * 3 + 2] = rz(trail[j + 2]); L[b + c] = clamp(1 - (g.z - trail[j + 2]) / 15, 0, 1); } } parts.trPos.needsUpdate = parts.trLife.needsUpdate = true;
  // Motes
  let c = 0; for (const m of g.course.motes) { if (m.z - g.z > 520 || c >= 200) break; if (!free && Math.abs(m.z - g.z) < 90) continue; let x = m.x, y = m.y, z = m.z, s = m.kind ? 1.75 : 1; if (m.got) { m.t += .09; if (m.t >= 1) continue; x = mix(x, wx, Math.min(1, m.t)); y = mix(y, g.y, m.t); z = mix(z, g.z, m.t); s *= 1 - m.t; } parts.motePos.setXYZW(c, x, y, rz(z), s); parts.moteKind.setXY(c, m.kind, 0); c++; } parts.moteG.instanceCount = c; parts.motePos.needsUpdate = parts.moteKind.needsUpdate = true;
  // Gulls circle ahead in the morning
  const day = g.world === 3 || g.world === 4; parts.gulls.visible = day && !U.uUnder.value; if (day) { const base = Math.floor(g.z / 600) * 600; for (let i = 0; i < 26; i++) { const a = g.time * (.22 + i % 5 * .02) + i * 1.9, r = 16 + (i * 37 % 40), z = base + (i % 2 ? 420 : 780); parts.birds.setXYZW(i, centre(z) + (i % 4 < 2 ? -22 : 24) + Math.cos(a) * r, 34 + (i * 13 % 23) + Math.sin(a * 2) * 3, rz(z + Math.sin(a) * r), (i * .137) % 1); } parts.birds.needsUpdate = true; }
}

// ------------------------------------------------------------------ drawing
function draw() {
  R.info.reset(); const P = pass.grade.uniforms, B = pass.bright.uniforms, D = pass.down.uniforms, Q = pass.up.uniforms;
  U.uPx.value = rt.main.height / (2 * U.uTan.value.y);
  if (U.uAurora.value > .001) blit(pass.aurora, rt.aurora);
  R.setClearColor(0, 0); if (!U.uUnder.value && G.state !== 'warp') { R.setRenderTarget(rt.mirror); R.clear(); R.render(mirror, mcam); }
  R.setRenderTarget(rt.main); R.clear(); R.render(scene, cam); const world = { calls: R.info.render.calls, tris: R.info.render.triangles };
  const m = rt.main; B.tMap.value = m.texture; B.uPix.value.set(1 / m.width, 1 / m.height); blit(pass.bright, bloom[0].a);
  pass.shafts.uniforms.tMap.value = bloom[0].a.texture; if (pass.shafts.uniforms.uShaft.value > .001) blit(pass.shafts, rt.shaft); else { R.setRenderTarget(rt.shaft); R.clear(); }
  for (let i = 1; i < bloom.length; i++) { const s = bloom[i - 1].a; D.tMap.value = s.texture; D.uPix.value.set(1 / s.width, 1 / s.height); blit(pass.down, bloom[i].a); }
  let low = bloom[bloom.length - 1].a; for (let i = bloom.length - 2; i >= 0; i--) { Q.tMap.value = bloom[i].a.texture; Q.tLow.value = low.texture; Q.uPix.value.set(.75 / low.width, .75 / low.height); blit(pass.up, bloom[i].b); low = bloom[i].b; }
  P.tMap.value = m.texture; P.tBloom.value = low.texture; P.tShaft.value = rt.shaft.texture; P.uAsp.value.set(cam.aspect, 1); P.uDrops.value = calm || U.uUnder.value ? 0 : Math.max(G.rain || 0, G.wet); P.uWash.value = calm ? 0 : G.wash; const blur = calm ? 0 : clamp((G.speed - 58) / 40, 0, 1) * .16; P.uBlur.value += (blur - P.uBlur.value) * .1; P.uExpo.value *= U.uUnder.value ? 1.15 : 1; P.uFade.value = 1; blit(pass.grade, null);
  return world;
}
// ------------------------------------------------------------------ portraits for the collection, drawn by the game itself
const thumbs = new Map(), todo = []; let booth;
function portrait(key) {
  if (!booth) { const s = new THREE.Scene(), t = target(208, 208, { depthBuffer: true, samples: 4 }), o = target(208, 208, { type: THREE.UnsignedByteType }); booth = { s, t, o, c: new Creature(s, null, material), cam: new THREE.PerspectiveCamera(26, 1, .5, 300), buf: new Uint8Array(208 * 208 * 4), m: qmat(`precision highp float; uniform sampler2D tMap; in vec2 vUv; out vec4 o; void main() { vec4 c = texture(tMap, vUv); vec3 x = c.rgb * .85; x = (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14); o = vec4(pow(clamp(x, 0., 1.), vec3(1. / 2.2)), clamp(c.a, 0., 1.)); }`, { tMap: { value: t.texture } }) }; booth.c.u.uShow.value = 1; }
  const [id, rare] = key.split('.'), b = booth, c = b.c, keep = {}, set = (k, v) => { keep[k] = U[k].value?.clone ? U[k].value.clone() : U[k].value; if (v.isVector3) U[k].value.copy(v); else U[k].value = v; }; c.set(id, +rare); c.u.uAmp.value = .9; c.u.uPhase.value = .9; c.swim = 1.2; c.tick(.001); c.u.uPhase.value = 1.0;
  const B = c.e.g.boundingBox, s = c.d.size, yaw = Math.PI - .62, z1 = Math.min(B.max.z, 6), mz = (B.min.z + z1) / 2 * s, my = (B.min.y + B.max.y) / 2 * s, r = Math.max(Math.min(B.max.x, 5.4) * .92, (B.max.y - B.min.y) * .56, (z1 - B.min.z) * .40) * s, d = r / Math.tan(13 * Math.PI / 180) * 1.06; c.place(-Math.sin(yaw) * mz, -my, -Math.cos(yaw) * mz, yaw, 0, 0); c.show(true); b.cam.position.set(0, d * .12, d); b.cam.lookAt(0, 0, 0); b.cam.updateMatrixWorld();
  for (const [k, v] of [['uSun', V3(-.5, .62, .6).normalize()], ['uSunCol', V3(1.9, 1.72, 1.5)], ['uAmbTop', V3(.30, .36, .50)], ['uAmbLow', V3(.16, .14, .18)], ['uCam', b.cam.position], ['uUnder', 0], ['uNight', 0], ['uFlash', 0]]) set(k, v);
  R.setRenderTarget(b.t); R.setClearColor(0, 0); R.clear(); R.render(b.s, b.cam); blit(b.m, b.o); R.readRenderTargetPixels(b.o, 0, 0, 208, 208, b.buf); for (const k in keep) if (keep[k]?.isVector3) U[k].value.copy(keep[k]); else U[k].value = keep[k];
  const cv = document.createElement('canvas'); cv.width = cv.height = 208; const x = cv.getContext('2d'), im = x.createImageData(208, 208); for (let y = 0; y < 208; y++) im.data.set(b.buf.subarray((207 - y) * 832, (208 - y) * 832), y * 832); x.putImageData(im, 0, 0); return cv;
}
function thumbTick() { if (!todo.length || $('dex').hidden) return; const { key, el } = todo.shift(); if (!thumbs.has(key)) thumbs.set(key, portrait(key)); el.append(thumbs.get(key)); if (thumbs.get(key).parentNode !== el) el.append(thumbs.get(key)); }

let last = 0, tick = 0;
function frame(now) {
  let dt = (now - last) / 1000; last = now; if (dt <= 0) return; if (dt < .25) govern(dt); dt = Math.min(dt, .05); thumbTick(); if (G.state === 'paused' || (G.state === 'title' && !$('dex').hidden)) { if ($('dex').hidden && tick++ % 6 === 0) draw(); return; }
  update(dt); const w = draw(); if (!$('stats').hidden && tick++ % 20 === 0) $('stats').textContent = `${Math.round(gov.fps)} frames/s\n${rt.main.width} × ${rt.main.height}\n${(w.tris / 1000).toFixed(0)}k triangles, ${w.calls} draws`;
}

// ------------------------------------------------------------------ input and screens
const STEER = { calm: .75, normal: 1.05, quick: 1.5 }; let steerMode = store.get('steer', 'normal'); const steer = () => STEER[steerMode] || 1;
const drag = { id: null, sx: 0, sy: 0, bx: 0, by: 0, t: 0, moved: 0, sync() { this.sx = this.lx; this.sy = this.ly; this.bx = G.tx; this.by = G.ry; }, lx: 0, ly: 0 };
// Height you ask for. The surface holds you a little, so skimming is easy; pull further to go under.
function setY(v) { G.ry = clamp(v, DEEP - 4, TOP); G.ty = G.ry > -4 ? Math.max(G.ry, .6) : Math.min(G.ry + 4, -3); }
function dash() { const g = G; if (g.state !== 'play' || g.surge > 0 || g.cool > 0) return; g.surge = .9; g.cool = 1.6; g.spin = calm ? 0 : 1; g.spinS = g.vx > 0 ? -1 : 1; sound.surge(); X.me.u.uPulse.value = 1.2; }
function press() { if (G.state === 'stage') stage.tap(); else dash(); }
function input() {
  const c = $('c'), keys = new Set(); addEventListener('contextmenu', e => e.preventDefault()); for (const t of ['gesturestart', 'touchmove', 'dblclick']) document.addEventListener(t, e => { if (!e.target.closest?.('.scroll')) e.preventDefault(); }, { passive: false });
  c.addEventListener('pointerdown', e => { if (G.state === 'stage') { stage.tap(); return; } if (G.state === 'show') { drag.id = e.pointerId; drag.lx = e.clientX; stage.spinV = 0; try { c.setPointerCapture(e.pointerId); } catch { /* gone already */ } return; } if (G.state !== 'play') return; if (drag.id !== null) { dash(); return; } drag.id = e.pointerId; try { c.setPointerCapture(e.pointerId); } catch { /* gone already */ } drag.lx = e.clientX; drag.ly = e.clientY; drag.sync(); drag.t = performance.now(); drag.moved = 0; });
  c.addEventListener('pointermove', e => { if (e.pointerId !== drag.id) return; if (G.state === 'show') { stage.spin += (e.clientX - drag.lx) * .011; drag.lx = e.clientX; return; } if (G.state !== 'play') return; drag.lx = e.clientX; drag.ly = e.clientY; const m = Math.min(innerWidth, innerHeight), dx = e.clientX - drag.sx, dy = e.clientY - drag.sy; drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
    const nx = drag.bx + dx / m * 36 * steer(), ny = drag.by - dy / m * 32 * steer(); G.tx = clamp(nx, -HALF, HALF); setY(ny); if (nx !== G.tx) { drag.sx = e.clientX; drag.bx = G.tx; } if (ny !== G.ry) { drag.sy = e.clientY; drag.by = G.ry; } });  // turning back at the edge responds at once
  const end = e => { if (e.pointerId !== drag.id) return; drag.id = null; stage.spinV = .35; if (e.type === 'pointerup' && performance.now() - drag.t < 240 && drag.moved < 12) dash(); }; for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) c.addEventListener(t, end);
  addEventListener('keydown', e => { if (e.repeat) return; if (e.target.closest?.('button') && (e.key === ' ' || e.key === 'Enter')) return; if (e.key === ' ') { press(); e.preventDefault(); } if (stage.asking && G.state === 'stage' && /^[1-4]$/.test(e.key)) $('moves').children[+e.key - 1]?.click(); if (e.key === 'Escape' || e.key === 'p') G.state === 'paused' ? $('dex').hidden && resume() : pause(); keys.add(e.key.toLowerCase()); }); addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());
  setInterval(() => { if (G.state !== 'play' || !keys.size) return; const k = (a, b) => keys.has(a) || keys.has(b) ? 1 : 0; G.tx = clamp(G.tx + (k('arrowright', 'd') - k('arrowleft', 'a')) * .3 * steer(), -HALF, HALF); const v = k('arrowup', 'w') - k('arrowdown', 's'); if (v) setY(G.ry + v * .28 * steer()); }, 16);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); sound.pause(true); } else { last = performance.now(); if (G.state !== 'paused') sound.pause(false); } });
}
let sayT; function say(t, s = 1.9) { $('say').textContent = t; $('say').classList.toggle('on', !!t); clearTimeout(sayT); sayT = setTimeout(() => $('say').classList.remove('on'), s * 1000); }
const shown = {}; function hud() {
  const g = G, id = save.lead, c = save.own[id], set = (k, v, f) => { if (shown[k] !== v) { shown[k] = v; f(v); } }; if (!c) return;
  set('n', `${id}${c.lvl}`, () => { $('leadname').textContent = ROSTER[id].name; $('leadlv').textContent = `Lv ${c.lvl}`; }); set('h', Math.round(c.hp * 200), v => { $('leadhp').style.transform = `scaleX(${v / 200})`; $('leadhp').style.background = c.hp > .5 ? '#7ee08a' : c.hp > .22 ? '#ffd15c' : '#ff6b5c'; }); set('s', Math.round(g.charge * 100), v => { $('leadsp').style.transform = `scaleX(${v / 100})`; });
  if (save.count === 1 && g.legs < 2) { if (g.z > 40) set('t', 1, () => say('Drag to steer', 2.6)); if (g.z > 190) set('t', 2, () => say('Lights heal you and build spirit for duels', 3)); }
}
const quiet = v => document.body.classList.toggle('quiet', v);
const SCREENS = ['title', 'paused', 'show', 'dex']; const screen = id => { if (id) for (const e of ['chap', 'say']) $(e).classList.remove('on'); for (const s of SCREENS) $(s).hidden = s !== id; $('hud').style.opacity = id ? 0 : 1; $('hud').inert = $('top').hidden = !!id; $('duel').classList.toggle('under', !!id); };
function begin() { sound.start(); sound.pause(false); shown.t = 0; enter(G.world); G.state = 'play'; screen(null); quiet(false); drag.id = null; last = performance.now(); camX = 0; camY = 13; world(true); }
function goTitle() { G.state = 'title'; stage.clear(); G.reset(true); if (save.count) X.me.set(save.lead, save.own[save.lead].rare); X.me.show(true); sound.battle(false); screen('title'); camX = 0; camY = 13; $('go').textContent = save.count ? 'Keep flying' : 'Fly'; $('count').textContent = save.count ? `${save.count} of ${IDS.length} creatures found` : ''; $('book').hidden = !save.count; }
function pause() { if (!['play', 'stage'].includes(G.state)) return; G.prev = G.state; G.state = 'paused'; $('pbook').hidden = G.prev === 'stage'; $('resume').textContent = G.prev === 'stage' ? 'Back to the duel' : 'Keep flying'; screen('paused'); sound.pause(true); $('resume').focus({ preventScroll: true }); }
function resume() { G.state = G.prev; screen(null); sound.pause(false); last = performance.now(); drag.id = null; }
// One creature on its own, turning slowly
function showOne(id, o) {
  const f = ROSTER[id], c = save.own[id], s = G.state; if (s !== 'show') G.from = s; G.state = 'show'; quiet(true); stage.show(id, c?.rare || 0); $('shtitle').textContent = o.title; $('shel').textContent = `${c?.rare ? 'Radiant ' : ''}${f.elem}${c ? `, level ${c.lvl}` : ''}`; $('shel').style.setProperty('--c', COLOR[f.elem]); $('shnote').textContent = o.note;
  const stat = [['Health', f.hp], ['Attack', f.atk], ['Defence', f.def], ['Speed', f.spd]]; $('shstats').innerHTML = stat.map(([a, v]) => `<div><span>${a}</span><i style="--v:${clamp((v - 45) / 90, .06, 1).toFixed(2)}"></i></div>`).join(''); for (const [b, q] of [['shmain', o.main], ['shother', o.other], ['shthird', o.third]]) { $(b).hidden = !q; if (q) { $(b).textContent = q[0]; $(b).onclick = () => { sound.start(); sound.click(); q[1](); }; } }
  $('shprev').hidden = $('shnext').hidden = !o.list || o.list.length < 2; if (o.list) { const n = d => { sound.click(); o.go(o.list[(o.list.indexOf(id) + d + o.list.length) % o.list.length]); }; $('shprev').onclick = () => n(-1); $('shnext').onclick = () => n(1); } screen('show');
}
const pickFirst = id => showOne(id, { title: ROSTER[id].name, note: ROSTER[id].about, list: STARTERS, go: pickFirst, main: [`Choose ${ROSTER[id].name}`, () => { save.add(id, 5, 0); begin(); }], other: ['Back', goTitle] });
function leaveShow() { stage.clear(); X.me.set(save.lead, save.own[save.lead].rare); X.me.show(true); G.state = G.from; quiet(false); if (G.from === 'title') { $('go').textContent = 'Keep flying'; } }
function look1(id) { const on = save.team.includes(id), lead = save.lead === id, mine = IDS.filter(i => save.own[i]); showOne(id, { title: ROSTER[id].name, note: ROSTER[id].about, list: mine, go: look1, main: lead ? null : [`Fly as ${ROSTER[id].name}`, () => { save.fly(id); look1(id); }], third: lead ? null : on ? ['Take off team', () => { save.team = save.team.filter(k => k !== id); save.put(); look1(id); }] : [save.team.length < 3 ? 'Add to team' : `Swap in for ${ROSTER[save.team[2]].name}`, () => { save.team = [...save.team.slice(0, 2), id]; save.put(); look1(id); }], other: ['All creatures', () => { leaveShow(); openDex(); }] }); if (lead) $('shnote').textContent = `You fly as ${ROSTER[id].name}. ${ROSTER[id].about}`; }
function openDex() {
  const g = $('grid'); g.textContent = ''; todo.length = 0; $('dexcount').textContent = `${save.count} of ${IDS.length} found`;
  $('teamline').textContent = `Your team: ${save.team.map(k => ROSTER[k].name).join(', ')}`;
  for (let w = 0; w < 7; w++) { const h = document.createElement('h3'); h.textContent = CHAPTERS[w].name; g.append(h); const row = document.createElement('div'); row.className = 'cells'; g.append(row);
    for (const id of homeOf(w)) { const c = save.own[id], b = document.createElement('button'), p = document.createElement('div'), n = document.createElement('b'), s = document.createElement('span'); b.className = 'cell' + (c ? '' : ' none'); b.style.setProperty('--c', COLOR[ROSTER[id].elem]); n.textContent = c ? ROSTER[id].name : '???'; s.textContent = c ? `Lv ${c.lvl}${save.team.includes(id) ? ', team' : ''}` : id === guardian(w) ? 'Guardian' : ROSTER[id].elem; b.append(p, n, s); b.setAttribute('aria-label', c ? `${ROSTER[id].name}, level ${c.lvl}` : 'Not found yet'); b.disabled = !c; b.onclick = () => { sound.click(); look1(id); }; row.append(b); const key = `${id}.${c?.rare || 0}`; if (thumbs.has(key)) p.append(thumbs.get(key)); else todo.push({ key, el: p }); } }
  screen('dex'); $('dexback').onclick = () => { todo.length = 0; if (G.state === 'paused') screen('paused'); else goTitle(); };
}
function ui() {
  Object.assign(X, { lead() {}, hush: () => say('', 0), taps: () => save.taps, saveTaps(n) { save.taps = n; }, warn: () => { say('Something is coming', 2); sound.battle(true); }, splash: (p, n) => { splash(p.x, -p.z + G.origin, n, 2.4); sound.splash(); } });
  $('go').onclick = () => { sound.start(); if (save.count) begin(); else pickFirst(STARTERS[0]); }; $('book').onclick = $('pbook').onclick = () => { sound.start(); sound.click(); openDex(); }; $('pause').onclick = pause; $('resume').onclick = resume; $('quit').onclick = goTitle; $('fps').onclick = () => { $('stats').hidden = !$('stats').hidden; $('fps').textContent = $('stats').hidden ? 'Show frame rate' : 'Hide frame rate'; };
  const snd = v => { sound.setOn(v); store.set('sound', v); document.querySelectorAll('.snd').forEach(b => b.textContent = `Sound: ${v ? 'on' : 'off'}`); }, Q = ['auto', 'high', 'low'], ql = v => { gov.mode = v; gov.ceil = 5; store.set('quality', v); document.querySelectorAll('.qual').forEach(b => b.textContent = `Graphics: ${v}`); };
  const st = v => { steerMode = v; store.set('steer', v); document.querySelectorAll('.steer').forEach(b => b.textContent = `Steering: ${v}`); }, T = Object.keys(STEER); st(T.includes(steerMode) ? steerMode : 'normal'); document.querySelectorAll('.steer').forEach(b => b.onclick = () => st(T[(T.indexOf(steerMode) + 1) % 3]));
  snd(store.get('sound', true)); ql(Q.includes(gov.mode) ? gov.mode : 'auto'); document.querySelectorAll('.snd').forEach(b => b.onclick = () => snd(!sound.on)); document.querySelectorAll('.qual').forEach(b => b.onclick = () => ql(Q[(Q.indexOf(gov.mode) + 1) % 3]));
}
