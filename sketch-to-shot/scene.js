// Builds the 3D shot from a solved sketch, renders it, and lets the viewer adjust it.
import * as T from 'three';
import { GLTFLoader } from './build/vendor/GLTFLoader.js';
import { OrbitControls } from './build/vendor/OrbitControls.js';
import { clone } from './build/vendor/SkeletonUtils.js';
import { solve, W, H } from './solve.js';
import { byId, setLibrary, known, hash, castLook, CATALOG } from './catalog.js';
import { build, placeholder, rod, mat } from './models.js';
import * as rig from './rig.js';
import { buildWorld, preload, scatter, room, beams, pools, ridge, lightOf, LIGHTS, PLACES, BACKS } from './world.js';
export { LIGHTS, PLACES, BACKS };

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), RAD = Math.PI / 180, TAN = Math.tan(19 * RAD);
const loader = new GLTFLoader(), files = new Map();
const once = (key, fn) => { if (!files.has(key)) files.set(key, fn().catch(e => { files.delete(key); throw e; })); return files.get(key); };
const json = u => once(u, async () => { const r = await fetch(u); if (!r.ok) throw Error(u + ' ' + r.status); return r.json(); });
export const library = () => once('lib', async () => { if (!CATALOG.length) setLibrary(await json('build/lib.json')); });
const decoder = () => once('dec', async () => { let d = (await import('./build/vendor/meshopt_decoder.js')).MeshoptDecoder; try { await d.ready; if (!d.supported) throw 0; } catch { d = (await import('./build/vendor/meshopt_reference.js')).MeshoptDecoder; } loader.setMeshoptDecoder(d); }); // plain JavaScript where WebAssembly is off
const load = id => once('m:' + id, async () => { await Promise.all([library(), decoder()]); const pack = await json(`build/packs/${byId[id].pack}.json`), s = atob(pack[id]), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return loader.parseAsync(b.buffer, ''); });
const file = async id => (await load(id)).scene;
const boxOf = o => { o.updateWorldMatrix(true, false); o.updateMatrixWorld(true); return new T.Box3().setFromObject(o, true); };

const COSTUME = /police|officer|nurse|doctor|surgeon|fire|sheriff|santa|chef|cook|soldier|knight|samurai|pirate|priest|preacher|monk|guard|paramedic|patient|bellhop|waiter|commuter|security|magician|mage|witch|astronaut|worker|diver|cultist/;
// A lifelike person from the words and the drawing: pen colours give the irises and hair, drawn shapes the expression
async function person(o) {
  const { human, describe } = await import('./human.js'), f = o.face || {}, d = describe(o.words || '', o.seed || 'lead'); if (f.iris) d.iris = new T.Color(f.iris); if (f.hair) d.hair = new T.Color(f.hair).multiplyScalar(.8); if (o.tint) d.top = o.tint; d.units = f.units; d.gaze = f.gaze; return human(d);
}
// A model at life size, standing on y = 0, centred. People come posed, with what they hold.
async function make(id, o) {
  let obj, clips = [], isRig = false, base = byId[id];
  try {
    if (!id) throw 0; if (id === 'x_rod') obj = rod(V(0, .1), V(.5, 2.3), V(1.1, .4)); else if (id === 'x_human') obj = await person(o); else if (id.startsWith('x_')) obj = build(id, o);
    else { const g = await load(id); obj = new T.Group(); const c = clone(g.scene); obj.add(c); clips = g.animations; isRig = !!rig.rig(c); obj.userData.model = c; }
  } catch (e) { if (id) console.warn('model', id, e); obj = placeholder(o.label || base?.name, o.color); base = null; }
  const m = obj.userData.model; let up = 0;
  if (m) {
    const h = {}; new T.Color(o.color).getHSL(h, T.SRGBColorSpace); const pen = h.s > .3 && h.l > .15 && h.l < .8;
    const c = o.tint || (pen && (base.kind === 'v' && !/police|ambulance|fire|bus|galleon|airliner|locomotive|tank/.test(id) || isRig && base.kind === 'c' && !o.fixed && !COSTUME.test(id)) ? o.color : null); if (c) rig.tint(m, c, isRig);
    if (isRig) { up = rig.pose(m, o.pose, o.fig, o.yaw); }
    else if (clips.length) { const a = clips.find(a => (o.pose === 'run' ? /run|gallop/i : o.pose === 'walk' ? /walk/i : /idle|^fly|swim/i).test(a.name)) || clips[0], x = new T.AnimationMixer(m); x.clipAction(a).play(); x.setTime(a.duration * .3); }
  }
  obj.updateMatrixWorld(true); const b = boxOf(obj), s = b.getSize(V()), g = new T.Group(), k = base && !m && base.h && id !== 'x_rod' && id !== 'x_human' ? base.h / s.y : id && /_/.test(id) && m ? 1 : 1; obj.scale.multiplyScalar(k); g.add(obj);
  obj.position.set(isRig && o.pose !== 'lie' ? 0 : -(b.min.x + b.max.x) / 2 * k, (-b.min.y + up) * k, isRig && o.pose !== 'lie' ? 0 : -(b.min.z + b.max.z) / 2 * k);
  if (id === 'x_human') obj.position.set(0, 0, 0);
  Object.assign(g.userData, { size: { w: s.x * k, h: s.y * k, d: s.z * k, marks: obj.userData.marks }, clips, rig: isRig ? m : null, model: m, light: obj.userData.light, id });
  g.traverse(q => { if (q.isMesh) { q.castShadow = !/^(lash|hair|brow)$/.test(q.name); q.receiveShadow = true; q.frustumCulled = false; q.userData.mat = q.material; } }); return g;
}
// Which end of a lying figure has the head: the end with the tallest, roundest part
const headX = o => { let best = 0, x = o.x0; for (const s of o.strokes) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = 0; i < s.p.length; i += 2) { a = Math.min(a, s.p[i]); b = Math.max(b, s.p[i]); c = Math.min(c, s.p[i + 1]); d = Math.max(d, s.p[i + 1]); } const q = Math.min(b - a, d - c); if (q > best) { best = q; x = (a + b) / 2; } } return x; };
// name, picture height in metres, middle of the picture up the body, largest height that still counts
export const SHOTS = { ECU: ['Extreme close-up', .3, .93, .42], CU: ['Close-up', .55, .885, .74], MCU: ['Medium close-up', .85, .83, 1.02], MS: ['Medium shot', 1.2, .74, 1.45], MWS: ['Cowboy shot', 1.65, .63, 1.98], FS: ['Full shot', 2.3, .5, 3.3], WS: ['Wide shot', 5, .62, 9], EWS: ['Extreme wide', 15, 1.3, 1e9] };
export const ANGLES = { eye: 'Eye level', low: 'Low angle', high: 'High angle', top: 'Overhead' };
export const MOVES = { static: 'Locked off', push: 'Push in', pull: 'Pull out', panL: 'Pan left', panR: 'Pan right', tiltU: 'Tilt up', tiltD: 'Tilt down', trackL: 'Track left', trackR: 'Track right', craneU: 'Crane up', craneD: 'Crane down', orbitL: 'Orbit left', orbitR: 'Orbit right', zoomI: 'Zoom in', zoomO: 'Zoom out', dolly: 'Dolly zoom', hand: 'Handheld', custom: 'To my end frame' };
const LIEON = /bed|trolley|examination/, ONWALL = /door-set|door-leaf|barred-cell|television|curtain|bookcase|bookshelf|clock|sconce|sign$/;
const WALL = /framed-wall-art|wall-clock|x_window|wanted-poster|wall-mirror|chalkboard|whiteboard/;
const yawFrom = (o, face) => (face ? { left: -1.25, right: 1.25, back: Math.PI, front: 0 }[face] : (o.look || 0) * 1.25);

const FINAL = { vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `uniform sampler2D t;uniform float exposure_,mono,grain,vig,seed,con,ink;uniform vec2 px;varying vec2 u;
float lm(vec2 o){vec3 c=texture2D(t,u+o*px).rgb;float l=dot(c,vec3(.3,.59,.11));return log2(l+.02);}
void main(){vec4 c=texture2D(t,u);vec2 q=u-.5;c.rgb*=1.-vig*dot(q,q)*1.1;gl_FragColor=vec4(c.rgb,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
float l=dot(gl_FragColor.rgb,vec3(.299,.587,.114));gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(l),mono);gl_FragColor.rgb=mix(gl_FragColor.rgb,smoothstep(0.,1.,gl_FragColor.rgb),con);
if(ink>.5){float a=lm(vec2(-1,-1)),b=lm(vec2(0,-1)),c2=lm(vec2(1,-1)),d=lm(vec2(-1,0)),e=lm(vec2(1,0)),f=lm(vec2(-1,1)),g=lm(vec2(0,1)),h=lm(vec2(1,1));float gx=c2+2.*e+h-a-2.*d-f,gy=f+2.*g+h-a-2.*b-c2;float line=1.-smoothstep(.55,1.9,length(vec2(gx,gy)));float v=smoothstep(.02,.9,l);vec2 p=gl_FragCoord.xy/max(1.,.0011/px.x);float h1=step(.42,fract((p.x+p.y)*.16)),h2=step(.42,fract((p.x-p.y)*.16));float tone=v<.13?.16:v<.3?mix(.3,.86,h1*h2):v<.52?mix(.6,.96,h1):v<.75?.9:1.;gl_FragColor.rgb=vec3(.98,.965,.93)*tone*mix(.1,1.,line);}
gl_FragColor.rgb+=(fract(sin(dot(gl_FragCoord.xy+seed,vec2(12.9898,78.233)))*43758.5453)-.5)*grain;}` };

export class Stage {
  constructor() {
    this.r = new T.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFSoftShadowMap; this.r.toneMapping = T.ACESFilmicToneMapping; this.r.autoClear = false;
    this.el = this.r.domElement; this.el.tabIndex = 0; this.el.setAttribute('aria-label', '3D shot. Drag an object to move it, drag the background to turn the camera.');
    this.cam = new T.PerspectiveCamera(38, W / H, .05, 3200); this.top = new T.OrthographicCamera(-10, 10, 6, -6, .1, 600); this.fov = 38; this.ratio = 16 / 9; this.time = { value: 2 };
    this.ctl = new OrbitControls(this.cam, this.el); Object.assign(this.ctl, { enableDamping: false, maxDistance: 600, zoomSpeed: .7, rotateSpeed: .4 });
    this.ctl.addEventListener('change', () => this.draw()); this.ctl.addEventListener('end', () => { if (this.playing || this.over || !this.frame) return; this.camChanged(); });
    this.scene = new T.Scene(); this.ray = new T.Raycaster(); this.token = 0; this.items = new Map(); this.sel = null; this.trash = []; this.exposure = 1; this.boxOf = boxOf;
    const opt = { type: T.HalfFloatType, depthBuffer: true }; this.rt = new T.WebGLRenderTarget(4, 4, { ...opt, samples: 4 }); this.rs = new T.WebGLRenderTarget(4, 4, opt); this.acc = new T.WebGLRenderTarget(4, 4, { ...opt, depthBuffer: false });
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2)); this.qs = new T.Scene(); this.qs.add(this.quad); this.quad.frustumCulled = false; this.qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.fin = new T.ShaderMaterial({ ...FINAL, uniforms: { t: { value: null }, exposure_: { value: 1 }, mono: { value: 0 }, con: { value: 0 }, ink: { value: 0 }, px: { value: new T.Vector2() }, grain: { value: .012 }, vig: { value: .32 }, seed: { value: 0 } }, depthTest: false, depthWrite: false });
    this.mix = new T.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false }); this.focus = 0; this.aperture = 0; this.bind();
  }
  camState() { const f = n => +n.toFixed(3), c = this.cam.position, t = this.ctl.target; return { p: [c.x, c.y, c.z].map(f), t: [t.x, t.y, t.z].map(f), fov: f(this.fov) }; }
  camChanged() { const t = this.frame.three; if (this.editEnd) t.cam2 = this.camState(); else t.cam = this.camState(); this.onchange?.(); }
  setCam(c) { this.cam.position.set(...c.p); this.ctl.target.set(...c.t); this.fov = c.fov; this.lens(); if (!this.over) { this.ctl.update(); } else this.cam.lookAt(this.ctl.target); }
  lens() { const r = this.ratio, t = Math.tan(this.fov * RAD / 2), wide = 16 / 9; this.cam.aspect = r; this.cam.fov = 2 * Math.atan(r > wide ? t * wide / r : t) / RAD; this.cam.updateProjectionMatrix(); }

  async show(frame, { cast = [], roles = {}, scene = '', looks = {}, ratio = 16 / 9 } = {}) {
    await library(); const at = re => re.test(scene), tk = ++this.token, th = frame.three; th.over ??= {}; this.stop();
    for (const v of Object.values(th.over)) if (v.id) v.id = known(v.id);
    const swap = k => th.over[k]?.id, pre = solve(frame, cast, id => ({ w: byId[id]?.w || 1, h: byId[id]?.h || 1, d: byId[id]?.d || 1 }), { looks, swap, scene }), models = new Map();
    const role = o => { const n = Object.entries(roles).find(([n]) => (' ' + o.read.words + ' ').includes(' ' + n.toLowerCase() + ' ')); return n ? n[1] : ''; };
    const opts = o => { const v = th.over[o.key] || {}, p = v.pose || o.read.pose || (o.lie ? 'lie' : o.seat ? 'sit' : o.fig && !o.behind ? 'drawn' : (o.holds?.some(h => h.read.id === 'x_rod') ? 'fish' : 'stand')); o.pose = p; o.yaw = yawFrom(o, o.read.face); return { pose: p, fig: o.fig, yaw: o.yaw, color: o.color, tint: v.tint || o.read.tint, words: o.read.words + ' ' + role(o), label: o.label, face: o.face, seed: o.read.who || o.label, fixed: !!v.id || !!looks[o.read.who] }; };
    // Load each model first: the layout needs real sizes, poses included
    await Promise.all(pre.objs.map(async o => {
      if (o.held) return; const p = opts(o); if (!swap(o.key) && role(o) && !o.read.used) { const id = castLook(role(o)); if (id && o.read.who && !looks[o.read.who]) o.read.id = id; }
      if (o.read.id === 'x_mountain') { models.set(o.key, Object.assign(new T.Group(), { userData: { size: { w: 180, h: 90, d: 90 } } })); return; }
      const n = o.many || 1, ids = o.read.ids || [o.read.id], all = await Promise.all(Array.from({ length: n }, (_, i) => make(n > 1 ? ids[hash(o.key + i * 31) % ids.length] : o.read.id, { ...p, tint: n > 1 && !o.read.tint ? null : p.tint, color: n > 1 ? '#888' : p.color, pose: n > 1 && p.pose === 'drawn' ? 'stand' : p.pose }))); all[0].userData.crew = all; models.set(o.key, all[0]);
    }));
    const extra = await Promise.all(pre.objs.filter(o => !o.held && o.read.hold && !(o.read.hold === 'x_rod' && /angler|fisherman/.test(o.read.id)) && !o.holds && !o.many && /[ck]/.test(byId[o.read.id]?.kind || '')).map(async o => [o.key, await make(o.read.hold, { color: '#888', label: '' }), o.read.hold]));
    const heldM = new Map(await Promise.all(pre.objs.filter(o => o.held && o.read.id !== 'x_rod').map(async o => [o.key, await make(o.read.id, { color: o.color, tint: o.read.tint, label: o.label })])));
    if (tk !== this.token) return null;
    const ids0 = new Map(pre.objs.map(o => [o.key, o.read.id])), S = solve(frame, cast, (id, d) => models.get(d.key)?.userData.size || { w: byId[id]?.w || .3, h: byId[id]?.h || .3, d: .3 }, { looks, swap: k => ids0.get(k), scene });
    S.objs.forEach(o => { const q = pre.objs.find(p => p.key === o.key); o.pose = q.pose; o.yaw = q.yaw; });
    const w = Object.keys(S.sp), ids = S.objs.map(o => o.read.id || ''), land = S.regions.filter(r => !/water|river|road|path/.test(r.k)).map(r => r.k), some = k => w.includes(k);
    const light = some('night') || some('moon') ? 'night' : some('sunset') ? 'golden' : some('rain') || some('fog') || some('snowfall') ? 'overcast' : at(/NIGHT|MIDNIGHT/) ? 'night' : at(/SUNSET|SUNRISE|MAGIC HOUR|GOLDEN/) ? 'golden' : at(/DUSK|DAWN|EVENING|TWILIGHT/) ? 'dusk' : 'day';
    const all = S.everywhere.map(k => ({ sand: 'desert', road: 'street', path: 'concrete', river: 'water' }[k] || k)), place = S.room ? 'floor' : all.find(k => k !== 'water') || (land.length ? { sand: 'desert' }[land[0]] || land[0] : null) || all[0] || (S.regions.length ? (at(/BEACH|DESERT|DUNE/) ? 'desert' : at(/STREET|CITY|PARKING/) && !S.regions.some(r => /water|river/.test(r.k)) ? 'concrete' : at(/SNOW|ARCTIC/) ? 'snow' : 'grass') : null) ||
      (at(/DESERT|BEACH|DUNE/) || ids.some(i => /cactus/.test(i)) ? 'desert' : at(/SNOW|ARCTIC/) || some('snowfall') ? 'snow' : S.inside > 1 ? 'floor' : at(/PARKING|STREET|CITY|ALLEY|ROOF|GARAGE/) ? 'street' : S.inside > 0 || S.room ? 'floor' : ids.some(i => /boat|canoe|kayak|galleon|freighter|dolphin|shark/.test(i)) ? 'water' : ids.some(i => /tower|traffic|police-cruiser|cab$|taxi/.test(i)) ? 'street' : ids.some(i => /tree|barn|house|mountain|horse|deer|flower|tent|cabin|cow|sheep|oak|pine/.test(i)) || S.objs.some(o => o.kind === 'n') || at(/PARK|FIELD|FOREST|WOODS|FARM|GARDEN|YARD|RIVER|LAKE|COUNTRY|SUBURB/) ? 'grass' : at(/^EXT/) ? 'concrete' : 'studio');
    this.auto = { light, place, back: 'none' }; this.light = th.light || light; this.place = PLACES[th.place] ? th.place : th.place === 'plain' ? 'studio' : place; this.back = th.back || 'none';
    const assets = await preload(this.light, this.place, S); if (tk !== this.token) return null;
    this.solved = S; this.frame = frame; this.clear(); this.ratio = ratio; this.world = buildWorld(this, S, assets, { light: this.light, place: this.place }); const night = this.light === 'night';

    for (const o of S.objs) {
      if (o.held) continue; let g = models.get(o.key); const v = th.over[o.key] || {}, sz = g.userData.size; let ry;
      if (o.read.id === 'x_mountain') { g = ridge(o, S, this.place === 'snow'); g.userData = { key: o.key, size: sz, base: { x: 0, y: 0, z: 0, r: 0, s: V(1, 1, 1) } }; g.traverse(m => { if (m.isMesh) { m.userData.mat = m.material; m.receiveShadow = true; } }); this.apply(g, v); this.scene.add(g); this.items.set(o.key, g); continue; }
      const front = Math.atan2(-o.x, o.depth), person = /[ck]/.test(o.kind);
      if (o.ry != null) ry = o.ry;
      else if (o.pose === 'drawn') ry = o.yaw;
      else if (o.read.face) ry = yawFrom(o, o.read.face);
      else if (person) { // the way they were drawn, else look at the closest other person, else three-quarters to camera
        const p = S.objs.filter(q => q !== o && /[ck]/.test(q.kind) && Math.abs(q.depth - o.depth) < 14).sort((a, b) => Math.abs(a.x - o.x) - Math.abs(b.x - o.x))[0], lk = Math.abs(o.look) > .3 ? o.look : 0;
        ry = lk ? lk * 1.2 + front * .5 : p ? T.MathUtils.lerp(front, Math.atan2(p.x - o.x, o.depth - p.depth), .62) : front + (o.x > 0 ? -.35 : .35);
      } else if (o.turned) ry = o.turned * 1.25 + front * .5; // a chair drawn from the side
      else if (sz.d > sz.w * 1.25 && o.kind !== 'b') { const a = o.w / Math.max(1, o.h), side = sz.d / sz.h, fr = sz.w / sz.h, t = Math.max(0, Math.min(1, (a - fr) / (side - fr))); ry = (o.x > 0 ? -1 : 1) * (t > .55 ? Math.PI / 2 - .2 : .35 + t * .6); }
      else ry = front * (o.kind === 'b' ? .55 : 1);
      if (o.fit) { // drawn at an angle: the turn that matches the outline, front end toward us or to the drawn head
        ry = o.fit.yaw; const face = o.read.face ? yawFrom(o, o.read.face) : front; if (o.head ? o.head > 0 : LIEON.test(o.read.id) ? (sz.w > sz.d ? Math.sin(ry) > 0 : Math.cos(ry) < 0) : Math.cos(ry - face) < 0) ry += Math.PI;
      }
      else if (/bed/.test(o.read.id || '') && Math.abs(ry) > .8) { const p = S.objs.find(q => q.seat === o); if (p) ry = Math.abs(ry) * (headX(p) < (p.x0 + p.x1) / 2 ? 1 : -1); }
      if (o.behind && !o.read.face) ry = front;
      if (o.seat) { const s = this.items.get(o.seat.key), long = /horse|donkey|camel|mule|elephant|bicycle|bmx|bike|moped|scooter|snowmobile/.test(o.seat.read.id); if (s) ry = long || Math.abs(o.look) < .3 ? s.rotation.y : ry; }
      const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry)), seenW = sz.w * c + sz.d * s, kh = o.want.h / sz.h, kw = o.want.w / Math.max(.02, seenW); let sx, sy, s2;
      if (o.many) sx = sy = s2 = person ? Math.max(.8, Math.min(1.3, kh)) : Math.max(.5, Math.min(2.5, kh));
      else if (!o.read.id) { const r = Math.max(.5, Math.min(2.2, kw / kh)); sy = kh; sx = kh * r; s2 = kh * Math.min(r, 1.25); }
      else if (o.kind === 'b') { const r = Math.max(.72, Math.min(1.5, kw / kh)); sy = kh; sx = kh * r; s2 = kh * Math.min(r, 1.25); }
      else if (person) sx = sy = s2 = o.fly ? kh : Math.max(.82, Math.min(1.28, kh));
      else { const k = o.kind === 'n' ? kh * Math.max(.8, Math.min(1.3, Math.sqrt(kw / kh))) : Math.sqrt(kh * Math.max(kh * .5, Math.min(kh * 2, kw))); sx = sy = s2 = o.kind === 'v' || o.kind === 's' ? Math.max(.4, k) : k; }
      if (o.kind === 's' && o.read.id) { const [a, b] = S.objs.some(q => q.seat === o) ? [.9, 1.12] : [.72, 1.35], k = T.MathUtils.clamp(sx, a, b); sx = sy = s2 = k; } // furniture comes in furniture sizes, however it was drawn
      if (o.fit) sx = sy = s2 = o.fit.k;
      if (o.many) g = this.crowd(o, g.userData.crew, ry, S); g.userData.key = o.key; g.scale.set(sx, sy, s2);
      const back = o.fit ? 0 : o.kind === 'b' || o.kind === 'v' ? (sz.d * s2 * c + sz.w * sx * s) / 2 : 0;
      g.position.set(o.x * (o.depth + back) / o.depth, o.y, -o.depth - back); g.rotation.y = o.many ? 0 : ry;
      if (/boat|canoe|kayak|galleon|sloop|freighter|barge|raft|dinghy|swan|duck$/.test(o.read.id || '') && /water|river/.test(this.kindAt(g.position.x, g.position.z))) g.position.y = -sz.h * sy * (/galleon|freighter|sloop|brigantine/.test(o.read.id) ? .1 : .16);
      else if (/swimmer|shark|dolphin/.test(o.read.id || '') && /water|river/.test(this.kindAt(g.position.x, g.position.z))) g.position.y = -sz.h * sy * .55;
      if (o.on) { const t = this.items.get(o.on); if (t) g.position.y = boxOf(t).max.y; }
      if (o.stand) { const t = this.items.get(o.stand.key); if (t) { g.position.x *= -t.position.z / Math.max(.1, -g.position.z); g.position.z = t.position.z; g.position.y = this.surface(t, g.position.x, g.position.z, sz.h * sy); } }
      if (o.seat) { const t = this.items.get(o.seat.key), id = o.seat.read.id, th2 = t.userData.size.h * t.scale.y, hip = rig.hipHeight(g.userData.rig) * sy, y = /horse|donkey|camel|mule|elephant/.test(id) ? th2 * .76 : /bicycle|bmx|bike/.test(id) ? th2 * .84 : /moped|scooter|snowmobile/.test(id) ? th2 * .66 : /stool/.test(id) ? th2 * (th2 > .9 && /bar/.test(id) ? .95 : .9) : /bed/.test(id) ? .55 : .46 * t.scale.y; if (o.pose !== 'lie') { g.position.set(t.position.x, t.position.y + Math.max(0, y - hip + .1), t.position.z); g.position.add(V(0, 0, /sofa|chair|bench|booth/.test(id) ? .06 : 0).applyEuler(t.rotation)); } else { const wide = t.userData.size.w > t.userData.size.d, dz = Math.max(t.userData.size.d * t.scale.z, t.userData.size.w * t.scale.x); if (LIEON.test(id)) { g.rotation.y = t.rotation.y + (wide ? Math.PI / 2 : 0); const k = Math.min(1.1 * t.scale.y, dz * .9 / Math.max(.6, sz.d)); g.scale.setScalar(k); g.position.copy(V(0, 0, -(dz - sz.d * k) * .2).applyEuler(g.rotation)).add(t.position); } else { g.rotation.y = t.rotation.y + Math.PI / 2; g.position.copy(t.position); } g.position.y = 0; g.updateMatrixWorld(true); const hips = rig.rig(g.userData.rig)?.Hips?.getWorldPosition(V()).y; const mid = this.bedTop(t); g.position.y = mid + (hips ? .09 * g.scale.y - hips : -.04);
        const B2 = LIEON.test(id) && rig.rig(g.userData.rig); if (B2?.Spine) { g.updateMatrixWorld(true); const back = Math.max(0, Math.min(.9, Math.atan2(this.bedTop(t, -.3) - this.bedTop(t, -.04), dz * .22))); if (back > .12) { const q = new T.Quaternion().setFromAxisAngle(V(1, 0, 0).applyQuaternion(g.quaternion), back), w = new T.Quaternion(), pq = new T.Quaternion(); B2.Spine.getWorldQuaternion(w); B2.Spine.parent.getWorldQuaternion(pq); B2.Spine.quaternion.copy(pq.invert().multiply(q.multiply(w))); g.updateMatrixWorld(true); } } } }
      const hang = S.room && (WALL.test(o.read.id || '') || (ONWALL.test(o.read.id || '') && !o.fit)) && S.room.at((o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2);
      if (hang) { const w = hang.wall, door = /door|curtain|bookcase|bookshelf/.test(o.read.id), l = S.room.at(o.x0, (o.y0 + o.y1) / 2), r = S.room.at(o.x1, (o.y0 + o.y1) / 2), t = S.room.at((o.x0 + o.x1) / 2, o.y0), b = S.room.at((o.x0 + o.x1) / 2, o.y1), wide = l?.wall === w && r?.wall === w ? Math.abs(l.u - r.u) : sz.w, tall = t && b ? Math.abs(t.y - b.y) : sz.h, kw = Math.max(.6, Math.min(3, wide / sz.w)), kh = door ? Math.max(.9, Math.min(1.25, tall / sz.h)) : Math.max(.5, Math.min(3, tall / sz.h)), off = /door|x_window/.test(o.read.id) ? .02 : sz.d / 2 + .02;
        g.position.set(w.p[0] + w.u[0] * hang.u + w.n[0] * off, door ? 0 : Math.max(.2, hang.y - sz.h * kh / 2), w.p[1] + w.u[1] * hang.u + w.n[1] * off); g.rotation.y = Math.atan2(w.n[0], w.n[1]); g.scale.set(kw, kh, 1); }
      else if (WALL.test(o.read.id || '')) { const d = this.place === 'floor' ? this.wallAt(S) - .06 : o.depth, a = S.at((o.x0 + o.x1) / 2, o.y1, d), b2 = S.at(o.x1, o.y0, d), c2 = S.at(o.x0, o.y1, d); g.position.set(a.x, Math.max(0, a.y), -d); g.rotation.y = 0; g.scale.set((b2.x - c2.x) / sz.w, Math.max(.2, b2.y - a.y) / sz.h, 1); }
      g.userData.base = { x: g.position.x, y: g.position.y, z: g.position.z, r: g.rotation.y, s: g.scale.clone() };
      this.apply(g, v); this.scene.add(g); this.items.set(o.key, g);
      if (o.face) { const l = new T.PointLight(0xfff1e4, night ? .35 : .9, 5, 1.6); l.position.set(.35, (sz.marks?.eyeY ?? sz.h * .9) + .15, .95); g.add(l); } // a soft fill, as on any close-up
      if (night || this.light === 'dusk') this.glow(g, o, S);
      if (/x_fire|campfire/.test(o.read.id)) { const l = new T.PointLight(0xff9a3c, night ? 30 : 6, 24, 1.8); l.position.set(0, .7, 0); g.add(l); }
    }
    for (const o of S.objs) if (o.held) this.hold(o, heldM.get(o.key), S, th.over[o.key] || {});
    for (const [k, m, id] of extra) this.carry(this.items.get(k), m, id, S.objs.find(o => o.key === k).pose);
    if (this.place === 'floor') room(this, S, night); if (S.sp.rays) { beams(this, S); for (const o of S.objs) if (o.read.id === 'x_window') this.items.get(o.key)?.traverse(m => { if (m.isMesh && m.material.metalness > 0) m.material = m.userData.mat = this.own(new T.Mesh(m.geometry, new T.MeshBasicMaterial({ color: new T.Color(/moon/.test(S.sp.rays[0].read.words) ? 0xa9c2ee : 0xfff0c8).multiplyScalar(2) }))).material; }); } pools(this, S);
    if (th.dress !== 'none') await scatter(this, S, file, this.place, this.back); if (tk !== this.token) return null;
    this.look(th.look || 'color'); this.aperture = th.dof ?? 0; this.resetCam(th.cam); this.select(null); this.drawPath(); return S;
  }
  wallAt(S) { let far = 4; for (const o of S.objs) if (!WALL.test(o.read.id || '') && o.depth < 40 && !o.held) { const g = this.items.get(o.key); far = Math.max(far, g ? -boxOf(g).min.z : o.depth + .8); } return far + .5; }
  bedTop(t, at = 0) { // how high the mattress or seat is: the usual height near the middle, seen from above
    t.updateMatrixWorld(true); const s = t.userData.size, r = new T.Raycaster(), ys = []; for (const a of [-.18, 0, .18]) for (const b of at ? [at - .04, at, at + .04] : [-.2, 0, .2]) { const p = t.localToWorld(s.w > s.d ? V(b * s.w, s.h + 1, a * s.d) : V(a * s.w, s.h + 1, b * s.d)); r.set(p, V(0, -1, 0)); const h = r.intersectObject(t, true).find(q => !q.object.userData.flat); if (h) ys.push(h.point.y); }
    return ys.sort((a, b) => a - b)[ys.length >> 1] ?? t.position.y + .5;
  }
  surface(t, x, z, tall) { // the floor of a boat, stage or roof at this spot: the lowest place with headroom
    t.updateMatrixWorld(true); this.ray.set(V(x, 400, z), V(0, -1, 0)); const y = this.ray.intersectObject(t, true).map(h => h.point.y); if (!y.length) return t.position.y; for (let i = y.length - 1; i > 0; i--) if (y[i] > .04 && y[i - 1] - y[i] > tall) return y[i]; return y[0];
  }
  crowd(o, crew, ry, S) { // people in a crowd, trees in a wood: rows that fill the width that was drawn
    const g = new T.Group(), n = crew.length, s = crew[0].userData.size, deep = o.read.crowd ? (o.kind === 'c' ? 1.5 : o.kind === 'b' ? s.d * 1.2 : Math.max(2.5, s.w * .7)) : 0, rows = o.read.crowd ? Math.max(1, Math.round(Math.sqrt(n * .55))) : 1, per = Math.ceil(n / rows); let q = hash(o.key) % 99991 + 7; const r = () => (q = (q * 16807) % 2147483647) / 2147483647, k = Math.max(.5, o.want.h / s.h);
    crew.forEach((m, i) => { const row = Math.floor(i / per), t = per > 1 ? ((i % per) + .5) / per - .5 : 0, wide = Math.max(0, o.want.w / k) * (1 + row * .12); m.position.x = t * wide * (o.read.crowd ? 1.05 : 1) + (o.read.crowd ? (r() - .5) * wide / per * .7 : 0); m.position.z = -row * deep - (o.read.crowd ? r() * deep * .5 : r() * .3); m.rotation.y = /[cka]/.test(o.kind) ? (o.read.face ? ry : o.over && S.objs.some(q => q !== o && q.depth > o.depth) ? Math.PI + (r() - .5) * .5 : Math.atan2(-o.x, o.depth) + (r() - .5) * .9) : o.kind === 'b' ? 0 : r() * 6.3; const z = o.kind === 'n' ? .8 + r() * .45 : .96 + r() * .08; m.scale.setScalar(z); g.add(m); });
    g.userData = { size: s, many: true, crew }; return g;
  }
  glow(g, o, S) { // lamps, signs and headlights come on after dark
    const id = o.read.id || '', b = g.userData.size, add = (l, x, y, z) => { l.position.set(x, y, z); g.add(l); }; if (o.many) return;
    const k = g.scale.y, bulb = (c, r, x, y, z) => { const m = this.own(new T.Mesh(new T.SphereGeometry(r, 12, 8), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(5) }))); m.position.set(x, y, z); m.userData.flat = true; g.add(m); };
    if (/street-lamp|lamp-post|street-light|oil-lamp/.test(id)) { add(new T.PointLight(0xffc27a, 90 * k * k, 30 * k, 1.8), b.w * .3, b.h * .86, 0); bulb(0xffc27a, .09, b.w * .32, b.h * .9, 0); }
    else if (/lamp|lantern|torch|candle|chandelier/.test(id)) { add(new T.PointLight(0xffc68a, 14 * k * k, 14 * k, 1.8), 0, b.h * .85, 0); }
    else if (/neon|jukebox|vending|arcade|television/.test(id)) add(new T.PointLight(/neon/.test(id) ? 0xff5470 : 0x8ab8ff, 14 * k * k, 14 * k, 1.8), 0, b.h * .6, b.d);
    else if (o.kind === 'b' && b.h < 9 && b.w > 3 && !/bridge|wall|gate|tent|arch|dock|pier/.test(id)) { for (const x of [-.28, .28]) add(new T.PointLight(0xffb765, 26 * k * k, 16 * k, 1.8), b.w * x, 1.9, b.d / 2 + .9); }
    else if (o.kind === 'v' && b.d > 3 && b.h < 4 && !/boat|canoe|trailer|wagon|carriage|sloop/.test(id)) { for (const s of [-1, 1]) { bulb(0xfff0cc, .075, s * b.w * .34, b.h * .44, b.d / 2 + .01); } const l = new T.SpotLight(0xfff0d0, 260 * k * k, 45 * k, .42, .6, 1.7); l.position.set(0, b.h * .45, b.d / 2 + .1); l.target.position.set(0, 0, b.d / 2 + 11); g.add(l, l.target); if (/police|ambulance|fire/.test(id)) { add(new T.PointLight(0xff2b2b, 7, 11, 1.8), -b.w * .3, b.h + .25, 0); add(new T.PointLight(0x2b5bff, 11, 11, 1.8), b.w * .3, b.h + .25, 0); } }
  }
  // Put something into a hand the way it was drawn
  hold(o, m, S, v) {
    const p = this.items.get(o.held), body = p?.userData.rig; if (!body) return; p.updateMatrixWorld(true); const po = S.objs.find(q => q.key === o.held), d = po.depth, G = o.grip, id = o.read.id, how = rig.holdOf(id), at = q => { const a = S.at(q[0], q[1], d); return V(a.x, a.y, a.z); };
    const front = Math.cos(p.rotation.y) > -.1, side = (G.side ? 0 : 1) ^ (front ? 0 : 1); let want = at(G.hand); const hand = rig.reach(body, side, want), dir = at(G.far).sub(at(how.m === 'aim' ? G.hand : G.butt)), len = at(G.far).distanceTo(at(G.butt)); dir.normalize(); const shift = hand.clone().sub(want);
    if (id === 'x_rod') { const hook = G.hook ? at(G.hook).add(shift) : at(G.far).add(shift).setY(.03); hook.y = Math.max(.03, hook.y); m = new T.Group(); m.add(rod(at(G.butt).add(shift), at(G.far).add(shift), hook, Math.max(1, Math.min(1.8, d / 5)))); m.userData.size = { h: len, w: .1, d: .1 }; m.traverse(q => { if (q.isMesh) { q.castShadow = true; q.userData.mat = q.material; } }); rig.reach(body, 1 - side, at(G.butt).add(shift).lerp(at(G.far).add(shift), .06)); }
    else { const sz = m.userData.size, L = how.a === 'z' ? sz.d : sz.h, k = G.long ? Math.max(.85, Math.min(1.5, len / L)) : Math.max(.85, Math.min(1.35, (Math.max(o.w, o.h) / H * 2 * Math.tan(S.fov * RAD / 2) * d) / Math.max(sz.w, sz.h))); m.scale.multiplyScalar(k); this.grip(m, how, hand, G.long && how.m !== 'cup' ? dir : how.m === 'aim' ? rig.foreArm(body, side) : V(0, 1, 0), p.rotation.y); if (how.m === 'aim' && L > .5) rig.reach(body, 1 - side, hand.clone().addScaledVector(dir, .32)); }
    m.userData.key = o.key; this.scene.add(m); rig.handBone(body, side).attach(m); m.userData.base = { x: m.position.x, y: m.position.y, z: m.position.z, r: m.rotation.y, s: m.scale.clone(), hand: true }; m.traverse(q => { if (q.isMesh) q.frustumCulled = false; }); if (v.size) m.scale.multiplyScalar(v.size); this.items.set(o.key, m);
  }
  carry(p, m, id, pose) { // held because the label says so ("man with a gun")
    const body = p?.userData.rig; if (!body) return; p.updateMatrixWorld(true); const side = 1, how = rig.holdOf(id), ry = p.rotation.y, fwd = V(Math.sin(ry), 0, Math.cos(ry)), s = p.scale.y;
    if (id === 'x_rod') { const h = rig.palm(body, side), tip = h.clone().addScaledVector(fwd, 1.7 * s).add(V(0, 1.35 * s, 0)), butt = h.clone().addScaledVector(fwd, -.35 * s).add(V(0, -.28 * s, 0)); m = new T.Group(); m.add(rod(butt, tip, tip.clone().addScaledVector(fwd, .7).setY(.04), s)); m.traverse(q => { if (q.isMesh) { q.castShadow = true; q.userData.mat = q.material; } }); }
    else {
      const arm = rig.foreArm(body, side); let dir = how.m === 'aim' ? (pose === 'aim' ? fwd : arm) : how.m === 'up' ? fwd.clone().multiplyScalar(.45).add(V(0, 1, 0)).normalize() : V(0, 1, 0); if (how.m === 'aim' && m.userData.size.d > .5 && pose === 'aim') { rig.reach(body, side, p.localToWorld(V(-.1, 1.32, .3))); rig.reach(body, 0, p.localToWorld(V(-.02, 1.36, .62))); }
      if (how.m === 'guitar') { rig.reach(body, 1, p.localToWorld(V(-.12, 1.02, .24))); rig.reach(body, 0, p.localToWorld(V(.46, 1.24, .2))); m.scale.multiplyScalar(s); m.position.copy(p.localToWorld(V(0, 1.02, .17))); m.quaternion.setFromEuler(new T.Euler(0, ry, 0)).multiply(new T.Quaternion().setFromEuler(new T.Euler(0, 0, -1.15))); const c = V(0, -m.userData.size.h * .32, 0).applyQuaternion(m.quaternion); m.position.add(c); }
      else { if (/book|tablet|map|paper|camera/.test(id)) rig.reach(body, side, p.localToWorld(V(-.1, 1.15, .36))); m.scale.multiplyScalar(s); this.grip(m, how, rig.palm(body, side), dir, ry); }
    }
    this.scene.add(m); rig.handBone(body, side).attach(m); m.traverse(q => { if (q.isMesh) q.frustumCulled = false; });
  }
  grip(m, how, hand, dir, ry) { // line the prop's long axis up with dir, with the hand at its grip
    const s = m.userData.size, k = m.scale.x, q = new T.Quaternion(), yaw = new T.Quaternion().setFromEuler(new T.Euler(0, ry, 0));
    if (how.a === 'z') { const z = dir.clone().normalize(), x = V(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x); q.setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z)); m.quaternion.copy(q); m.position.copy(hand).sub(V(0, s.h * .42 * k, (how.g - .5) * s.d * k).applyQuaternion(q)); return; }
    q.setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()).multiply(yaw); m.quaternion.copy(q); m.position.copy(hand).sub(V(0, how.g * s.h * k, 0).applyQuaternion(q));
  }
  apply(g, v) {
    const b = g.userData.base; if (b.hand) { g.scale.copy(b.s).multiplyScalar(v.size || 1); return; }
    g.position.set(v.x ?? b.x, b.y + (v.up || 0), v.z ?? b.z); g.rotation.y = b.r + (v.turn || 0) * RAD; g.scale.copy(b.s).multiplyScalar(v.size || 1);
  }
  // The last look: hold the finished shot against the drawing and move the camera a little until the framing agrees. What was
  // drawn inside the picture must be inside it, heads above all. Left alone where the drawing fixes the camera (horizon, ground, walls).
  compose(S, near) {
    if (S.close || S.room || S.sp.horizon || S.regions.length || S.objs.some(o => o.cut)) return; const list = [], p = V();
    for (const o of S.objs) { const g = this.items.get(o.key); if (!g || o.held || o.many || o.fly || o.kind === 'b' || o.read.id === 'x_mountain' || o.depth > 60) continue; const b = boxOf(g), c = []; for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) c.push(V(x, y, z)); list.push({ o, c, w: /[ck]/.test(o.kind) ? 2 : 1 }); }
    if (!list.length) return; const cam = new T.PerspectiveCamera(S.fov, W / H, .05, 500), soft = x => Math.log(1 + x * x), at = ([dp, de, dz, dx]) => { const pit = S.pitch + dp, y = S.eye + de; cam.position.set(dx, y, dz); cam.lookAt(dx, y + Math.tan(pit), dz - 1); cam.updateMatrixWorld(); return [pit, y]; };
    const cost = q => {
      if (S.eye + q[1] < .25) return 1e9; at(q); let v = (q[0] / .12) ** 2 + (q[1] / .5) ** 2 + (q[2] / (near * .35)) ** 2 + (q[3] / .6) ** 2;
      for (const { o, c, w } of list) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const k of c) { p.copy(k).applyMatrix4(cam.matrixWorldInverse); if (p.z > -.1) { v += 4; continue; } p.applyMatrix4(cam.projectionMatrix); const x = (p.x + 1) * W / 2, y = (1 - p.y) * H / 2; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        v += w * (soft((y0 - o.y0) / 70) + (o.y1 > H - 14 ? 0 : soft((y1 - o.y1) / 90)) + soft(((x0 + x1) - (o.x0 + o.x1)) / 2 / 90)); // where its top, its foot and its middle are
        if (w > 1 && o.y0 > 12) v += 14 * Math.max(0, 14 - y0) / 60; if (o.x0 > 12) v += 2 * Math.max(0, -x0) / 90; if (o.x1 < W - 12) v += 2 * Math.max(0, x1 - W) / 90; } return v;
    };
    let q = [0, 0, 0, 0], best = cost(q); const first = best; for (let st = [.05, .2, near * .15, .2], n = 0; n < 7; n++, st = st.map(x => x * .6)) for (let again = true, i = 0; again && i < 6; i++) { again = false; for (let k = 0; k < 4; k++) for (const s of [-1, 1]) { const r = q.slice(); r[k] += s * st[k]; const v = cost(r); if (v < best - 1e-4) { best = v; q = r; again = true; } } }
    if (best > first - .3) return; const [pit, y] = at(q); this.start = { p: [q[3], y, q[2]], t: [q[3], y + Math.tan(pit) * (near + q[2]), -near], fov: S.fov };
  }
  resetCam(c) {
    const S = this.solved, ds = S.objs.filter(o => o.kind !== 'b' && o.read.id !== 'x_mountain').map(o => o.depth).sort((a, b) => a - b), d = this.near = Math.min(60, ds[ds.length >> 1] || 8);
    this.start = { p: [0, S.eye, 0], t: [0, S.eye + Math.tan(S.pitch) * d, -d], fov: S.fov }; this.compose(S, d); this.setCam(c || this.start); this.draw();
  }
  clear() {
    this.scene.traverse(o => { if (o.isLight) o.dispose?.(); if (o.userData.own) { o.geometry.dispose(); o.dispose?.(); o.material.dispose(); } }); for (const t of this.trash) t.dispose(); this.trash = [];
    this.scene.clear(); this.items.clear(); this.box = null; this.path = null; this.icon = null;
  }
  own(m) { m.userData.own = true; m.userData.mat = m.material; return m; }
  look(k) {
    this.lookName = k; const clay = mat(0xcfcac1, { roughness: 1 }), f = this.fin.uniforms; f.mono.value = k === 'noir' ? 1 : 0; f.con.value = k === 'noir' ? .75 : .12; f.grain.value = k === 'noir' ? .07 : k === 'ink' ? .03 : .012; f.ink.value = +(k === 'ink');
    this.scene.traverse(m => { if (m.isMesh && m.userData.mat && !m.userData.flat && !m.userData.cover) m.material = k === 'clay' ? (m.userData.ground ? (m.material.transparent ? m.userData.mat : mat(0xb9b4ab, { roughness: 1 })) : clay) : m.userData.mat; if (m.userData.cover) m.visible = k !== 'clay'; }); this.draw();
  }
  // ---- rendering ---- a quick picture while things move, then many samples blended for soft light, focus blur and clean edges
  size(w, h = w / this.ratio) { const d = Math.min(2, devicePixelRatio || 1); this.vw = w; this.vh = h; this.r.setPixelRatio(d); this.r.setSize(w, h, false); this.res(Math.round(w * d), Math.round(h * d)); this.lens(); this.draw(); }
  res(w, h) { this.pw = w; this.ph = h; for (const t of [this.rt, this.rs, this.acc]) t.setSize(w, h); }
  present(t) { this.quad.material = this.fin; const u = this.fin.uniforms; u.t.value = t.texture; u.px.value.set(1.15 / 1100, 1.15 / 1100 * this.pw / this.ph); u.seed.value = this.playing ? (this.seed = (this.seed || 0) + 7) % 991 : 3; this.r.toneMappingExposure = this.exposure; this.r.setRenderTarget(null); this.r.render(this.qs, this.qc); }
  draw() {
    if (!this.solved) return; cancelAnimationFrame(this.raf); clearTimeout(this.idle); this.sampleN = 0; const c = this.over ? this.top : this.cam; this.sky.castShadow = false; this.sky.intensity = 0; this.hemi.intensity = this.ambient; this.sun.position.copy(this.sun.target.position).addScaledVector(this.dir, 150);
    if (this.box && this.sel) { const g = this.items.get(this.sel); if (g) this.box.box.copy(boxOf(g)); } this.r.setRenderTarget(this.rt); this.r.clear(); this.r.render(this.scene, c); this.present(this.rt); if (!this.playing && !this.over && !this.still) this.idle = setTimeout(() => this.refine(), 160);
  }
  refine() { const step = () => { if (this.sampleN >= 40 || this.playing || this.over) return; const t = performance.now(); do this.sample(this.sampleN++); while (performance.now() - t < 14 && this.sampleN < 40); if (this.sampleN > 5 || this.sampleN === 40) this.present(this.acc); this.raf = requestAnimationFrame(step); }; this.sampleN = 0; step(); }
  sample(i) {
    const h = (b, n) => { let f = 1, r = 0; for (n++; n; n = Math.floor(n / b)) { f /= b; r += f * (n % b); } return r; }, a = h(2, i), b = h(3, i), c = h(5, i), d = h(7, i), cam = this.cam, S = this.sun, T0 = S.target.position;
    const z = c, q = Math.sqrt(1 - z * z), an = d * 6.2832; this.sky.position.copy(T0).add(V(Math.cos(an) * q, Math.max(.06, z), Math.sin(an) * q).multiplyScalar(150)); this.sky.castShadow = true; this.sky.intensity = this.ambient * 1.45; this.hemi.intensity = this.ambient * .28;
    const u = V(a - .5, b - .5, c - .5).multiplyScalar(this.light === 'overcast' ? .5 : .05); S.position.copy(T0).addScaledVector(this.dir.clone().add(u).normalize(), 150);
    cam.setViewOffset(this.pw, this.ph, a - .5, b - .5, this.pw, this.ph); const p = cam.position.clone(), o = cam.quaternion.clone();
    if (this.aperture) { const f = this.focusDist(), fw = V(0, 0, -1).applyQuaternion(o), F = p.clone().addScaledVector(fw, f), r = Math.sqrt(a) * this.aperture * f * .016, t = b * 6.2832; cam.position.add(V(Math.cos(t) * r, Math.sin(t) * r, 0).applyQuaternion(o)); const up = V(0, 1, 0).applyQuaternion(o); cam.up.copy(up); cam.lookAt(F); cam.up.set(0, 1, 0); }
    if (this.box) this.box.visible = !!this.sel && !this.still; cam.updateMatrixWorld(); this.r.setRenderTarget(this.rs); this.r.clear(); this.r.render(this.scene, cam); cam.position.copy(p); cam.quaternion.copy(o); cam.clearViewOffset(); cam.updateMatrixWorld();
    this.quad.material = this.mix; this.mix.map = this.rs.texture; this.mix.opacity = 1 / (i + 1); this.r.setRenderTarget(this.acc); if (!i) this.r.clear(); this.r.render(this.qs, this.qc);
  }
  focusDist() { // how far in front of the lens the sharp plane is: through the subject's face, not their feet
    const f = V(0, 0, -1).applyQuaternion(this.cam.quaternion), q = this.cam.position, at = g => { const b = g.getWorldPosition(V()); if (!g.userData.base?.hand) b.y += Math.min(g.userData.size.h * g.scale.y * .88, Math.max(0, q.y + f.y * b.distanceTo(q) - b.y)); return b.sub(q).dot(f) - (g.userData.rig ? .1 : 0); };
    const k = this.items.get(this.frame.three.focus), p = k ? [at(k)] : this.people().map(at).filter(d => d > .2); return Math.max(.25, p.length ? Math.min(...p) : q.distanceTo(this.ctl.target));
  }
  shot(w = 800, type = 'image/jpeg', n = 14) {
    const s = [this.vw || 400, this.vh || 225], over = this.over, sel = this.box?.visible, pv = this.path?.visible; if (this.ratio < 1) { w = Math.round(w * .62); } this.over = false; this.still = true; if (this.box) this.box.visible = false; if (this.path) this.path.visible = false; if (this.icon) this.icon.visible = false;
    this.r.setPixelRatio(1); const hh = Math.round(w / this.ratio); this.r.setSize(w, hh, false); this.res(w, hh); this.lens(); this.draw(); for (let i = 0; i < n; i++) this.sample(i); if (n) this.present(this.acc); const u = this.el.toDataURL(type, .88);
    this.still = false; this.over = over; if (this.box) this.box.visible = sel; if (this.path) this.path.visible = pv; if (this.icon) this.icon.visible = true; this.size(...s); return u;
  }
  // ---- plan view ---- the set from above with the camera drawn in, for blocking
  overhead(on) {
    this.over = on; this.ctl.enabled = !on; this.scene.traverse(o => { if (o.userData.ceiling) o.visible = !on; });
    if (on) this.planView(); else if (this.icon) { this.scene.remove(this.icon, ...this.tags); this.icon = null; } this.drawPath(); this.draw();
  }
  planView() {
    const b = new T.Box3(); for (const o of this.solved.objs) { const g = this.items.get(o.key); if (g && o.depth < 60 && o.read.id !== 'x_mountain') b.expandByPoint(g.getWorldPosition(V())); } b.expandByPoint(this.cam.position); b.expandByScalar(2.5); const c = b.getCenter(V()), s = b.getSize(V()), k = Math.max(s.x / this.ratio, s.z, 6) / 2; Object.assign(this.top, { left: -k * this.ratio, right: k * this.ratio, top: k, bottom: -k, near: 1, far: 400 }); this.top.position.set(c.x, 200, c.z); this.top.up.set(0, 0, -1); this.top.lookAt(c.x, 0, c.z); this.top.updateProjectionMatrix(); this.planK = k; this.camIcon(); this.drawPath();
  }
  camIcon() {
    if (this.icon) this.scene.remove(this.icon); for (const t of this.tags || []) t.material.dispose(); this.tags = []; const g = this.icon = new T.Group(), k = this.planK, p = this.cam.position, t = this.ctl.target, a = Math.atan2(t.x - p.x, t.z - p.z), hw = Math.atan(Math.tan(this.cam.fov * RAD / 2) * this.ratio), far = k * 2.4, y = 150, red = new T.MeshBasicMaterial({ color: 0xd6322b, depthTest: false, transparent: true, fog: false }), tri = new T.BufferGeometry(); tri.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, Math.sin(-hw) * far, 0, Math.cos(-hw) * far, Math.sin(hw) * far, 0, Math.cos(hw) * far], 3));
    const cone = new T.Mesh(tri, new T.MeshBasicMaterial({ color: 0xd6322b, transparent: true, opacity: .16, depthTest: false, side: T.DoubleSide, fog: false })), body = new T.Mesh(new T.BoxGeometry(k * .07, .1, k * .11), red); cone.renderOrder = 50; body.renderOrder = 51; body.position.z = -k * .03; g.add(cone, body); g.position.set(p.x, y, p.z); g.rotation.y = a; g.userData.key = '__cam'; this.scene.add(g); this.nameTags();
  }
  // ---- framing ---- the vocabulary of shots, in metres of picture height and where the middle sits on the body
  frameShot({ size, angle, side, key }) {
    const g = this.items.get(key) || this.subject(); if (!g) return false; const b = boxOf(g), tall = Math.max(.2, b.max.y - b.min.y), k = tall / 1.75, now = this.describe(g), S = SHOTS[size || now.size] || SHOTS.FS, r = this.ratio < 16 / 9 && !size ? 1 : 1, hgt = S[1] * k * r, c = V((b.min.x + b.max.x) / 2, b.min.y + tall * S[2], (b.min.z + b.max.z) / 2); if (g.userData.rig) { c.x = g.position.x; c.z = g.position.z; }
    const from = this.cam.position.clone().sub(this.ctl.target); let az = Math.atan2(from.x, from.z), el = Math.atan2(from.y, Math.hypot(from.x, from.z)); const A = { eye: .03, low: -.42, high: .5, top: 1.45 }; if (angle && A[angle] != null) el = A[angle]; else if (size && Math.abs(el) < .5) el = Math.min(el, .16);
    const f = g.rotation.y; if (side) az = f + ({ front: 0, three: .65, profile: Math.PI / 2, back: Math.PI, over: 0 }[side] ?? 0);
    let d = hgt / 2 / Math.tan(this.cam.fov * RAD / 2), t = c.clone(); if (side === 'over') { // from behind someone else's shoulder
      const o = this.people().filter(p => p !== g).sort((a, b) => a.position.distanceTo(g.position) - b.position.distanceTo(g.position))[0]; if (!o) return false;
      const v = g.position.clone().sub(o.position).setY(0).normalize(), side2 = v.clone().cross(V(0, 1, 0)), h = o.position.y + o.userData.size.h * o.scale.y, p = o.position.clone().addScaledVector(v, -1.05).addScaledVector(side2, .48).setY(h + .02); t = g.position.clone().setY(g.position.y + tall * .84); this.setCam({ p: p.toArray(), t: t.toArray(), fov: this.fov }); this.camChanged(); this.draw(); return true;
    }
    const p = t.clone().add(V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(d)); if (p.y < .12) { p.y = .12; } this.setCam({ p: p.toArray(), t: t.toArray(), fov: this.fov }); this.camChanged(); this.draw(); return true;
  }
  people() { return this.solved.objs.filter(o => /[ck]/.test(o.kind) && !o.held && !o.many).map(o => this.items.get(o.key)).filter(Boolean); }
  subject() { if (this.sel && this.items.get(this.sel)?.userData.base && !this.items.get(this.sel).userData.base.hand) return this.items.get(this.sel); const f = this.items.get(this.frame.three.focus); if (f) return f; const w = V(), inView = g => { g.getWorldPosition(w); w.y += .9; w.project(this.cam); return Math.abs(w.x) < 1 && Math.abs(w.y) < 1.4 && w.z < 1; }, p = this.people(); return (p.filter(inView).length ? p.filter(inView) : p).sort((a, b) => a.position.distanceTo(this.cam.position) - b.position.distanceTo(this.cam.position))[0] || [...this.items.values()].filter(g => !g.userData.base?.hand && Math.abs(g.position.z) < 200).sort((a, b) => a.position.distanceTo(this.cam.position) - b.position.distanceTo(this.cam.position))[0]; }
  setMM(mm) { this.fov = 2 * Math.atan(18 / mm * 9 / 16) / RAD; this.lens(); this.camChanged(); this.draw(); }
  setHeight(y) { this.cam.position.y = y; this.ctl.update(); this.camChanged(); this.draw(); }
  describe(g = this.subject()) { // what a script supervisor would call this shot
    const mm = Math.round(18 * 9 / 16 / Math.tan(this.fov * RAD / 2)), f = this.ctl.target.clone().sub(this.cam.position), el = Math.asin(f.y / f.length()), out = { mm, height: +this.cam.position.y.toFixed(1), angle: el < -1 ? 'top' : el < -.21 ? 'high' : el > .16 ? 'low' : 'eye', size: 'WS' }; if (!g) return out;
    const h = Math.max(.2, g.userData.size.h * g.scale.y), d = g.getWorldPosition(V()).add(V(0, h * .6, 0)).distanceTo(this.cam.position), see = 2 * d * Math.tan(this.cam.fov * RAD / 2) / (/[ck]/.test(byId[g.userData.id]?.kind || '') ? Math.max(.8, h / 1.75) : 1); out.size = Object.entries(SHOTS).find(([, v]) => see <= v[3])?.[0] || 'EWS'; return out;
  }
  drawPath() { // where each person or car ends up, and the camera's end position in plan view
    if (this.path) { this.scene.remove(this.path); this.path = null; } if (this.playing || this.still) return; const P = new T.Group(), M = new T.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: .9, depthTest: false, fog: false, side: T.DoubleSide });
    const line = (a, b, w) => { const v = b.clone().sub(a), l = v.length(); if (l < .05) return; const g = new T.Mesh(new T.PlaneGeometry(w, l), M); g.rotation.set(-Math.PI / 2, 0, Math.atan2(v.x, v.z), 'XYZ'); g.rotation.order = 'YXZ'; g.rotation.set(-Math.PI / 2, Math.atan2(v.x, v.z), 0); g.position.copy(a).lerp(b, .5); g.renderOrder = 60; const c = new T.Mesh(new T.CircleGeometry(w * 2.2, 3), M); c.rotation.order = 'YXZ'; c.rotation.set(-Math.PI / 2, Math.atan2(v.x, v.z), 0); c.rotateZ(-Math.PI / 2); c.position.copy(b); c.renderOrder = 60; P.add(g, c); };
    for (const [k, v] of Object.entries(this.frame.three.over)) { const g = this.items.get(k); if (v.to && g) line(g.position.clone().setY(this.over ? 140 : .03), V(v.to[0], this.over ? 140 : .03, v.to[1]), this.over ? this.planK * .02 : .06); }
    const e = this.over && this.endCam(); if (e) line(this.cam.position.clone().setY(141), V(e.p[0], 141, e.p[2]), this.planK * .025); if (P.children.length) { P.traverse(m => { if (m.isMesh) m.castShadow = false; }); this.path = P; this.scene.add(P); }
  }
  // Every picture of a moving shot, for the animatic. each(canvas, i, n) may be async.
  async clip(sec, fps, w, n, each, stop = () => false) {
    const s = [this.vw || 400, this.vh || 225], N = Math.max(1, Math.round(sec * fps)); this.prepare(sec); this.playing = true; this.still = true; for (const x of [this.box, this.path, this.icon]) if (x) x.visible = false; const over = this.over; this.over = false;
    this.r.setPixelRatio(1); const hh = Math.round(w / this.ratio / 2) * 2; this.r.setSize(w, hh, false); this.res(w, hh); this.lens();
    try { for (let i = 0; i < N && !stop(); i++) { this.at(N > 1 ? i / (N - 1) : 0); if (n) { for (let k = 0; k < (this.aperture ? Math.max(n, 18) : n); k++) this.sample(k); this.present(this.acc); } await each(this.el, i, N); } } finally { this.playing = this.still = false; this.over = over; this.rest(); if (this.A) this.setCam(this.A); if (this.box) this.box.visible = true; if (this.path) this.path.visible = true; this.size(...s); }
  }
  nameTags() { // names over everything in plan view
    for (const t of this.tags) this.scene.remove(t); const k = this.planK, seen = [];
    for (const o of this.solved.objs) { const g = this.items.get(o.key); if (!g || o.held || o.read.id === 'x_mountain') continue; const p = g.getWorldPosition(V()), c = document.createElement('canvas'), x = c.getContext('2d'), s = (o.label || byId[o.read.id]?.name || '?').slice(0, 22); x.font = '600 40px Barlow, sans-serif'; const w = x.measureText(s).width + 28; c.width = w; c.height = 58; x.font = '600 40px Barlow, sans-serif'; x.fillStyle = '#1b1917'; x.beginPath(); x.roundRect(0, 0, w, 58, 12); x.fill(); x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.fillText(s, 14, 31);
      const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; this.trash.push(tx); const m = new T.Sprite(new T.SpriteMaterial({ map: tx, depthTest: false, fog: false, toneMapped: false })), hh = k * .075; m.scale.set(hh * w / 58, hh, 1); let z = p.z - k * .13; while (seen.some(q => Math.abs(q[0] - p.x) < (q[2] + m.scale.x) / 2 && Math.abs(q[1] - z) < hh * 1.05)) z -= hh * 1.1; seen.push([p.x, z, m.scale.x]); m.position.set(p.x, 160, z); m.renderOrder = 70; this.tags.push(m); this.scene.add(m); m.raycast = () => { }; }
  }
  select(k) {
    this.sel = k; if (this.box) { this.scene.remove(this.box); this.box.dispose(); this.box = null; }
    const g = k && this.items.get(k); if (g) { this.box = new T.Box3Helper(boxOf(g), 0xff3b30); this.box.material.toneMapped = false; this.box.material.fog = false; this.scene.add(this.box); } this.draw(); this.onselect?.(k);
  }
  set(k, v) { const g = this.items.get(k); if (!g) return; const o = this.frame.three.over[k] ??= {}; Object.assign(o, v); this.apply(g, o); if (this.over) this.nameTags(); this.drawPath(); this.draw(); }

  // ---- movement ---- camera moves and people walking, for the animatic
  endCam() {
    const t = this.frame.three; if (t.move === 'custom') return t.cam2 || null; const a = t.cam || this.start, m = t.move; if (!m || m === 'static') return null;
    const p = V(...a.p), q = V(...a.t), d = p.distanceTo(q), f = q.clone().sub(p).normalize(), r = f.clone().cross(V(0, 1, 0)).normalize(), k = t.amt ?? 1, out = (P, Q, fov = a.fov) => ({ p: P.toArray(), t: Q.toArray(), fov }), turn = (v, ax, an) => v.clone().applyAxisAngle(ax, an);
    return { push: () => out(p.clone().addScaledVector(f, d * .38 * k), q), pull: () => out(p.clone().addScaledVector(f, -d * .45 * k), q), panL: () => out(p, p.clone().add(turn(f, V(0, 1, 0), .35 * k).multiplyScalar(d))), panR: () => out(p, p.clone().add(turn(f, V(0, 1, 0), -.35 * k).multiplyScalar(d))), tiltU: () => out(p, p.clone().add(turn(f, r, .24 * k).multiplyScalar(d))), tiltD: () => out(p, p.clone().add(turn(f, r, -.24 * k).multiplyScalar(d))),
      trackL: () => out(p.clone().addScaledVector(r, -d * .4 * k), q.clone().addScaledVector(r, -d * .4 * k)), trackR: () => out(p.clone().addScaledVector(r, d * .4 * k), q.clone().addScaledVector(r, d * .4 * k)), craneU: () => out(p.clone().add(V(0, d * .55 * k, 0)), q), craneD: () => out(p.clone().setY(Math.max(.3, p.y - d * .4 * k)), q), orbitL: () => out(turn(p.clone().sub(q), V(0, 1, 0), -.6 * k).add(q), q), orbitR: () => out(turn(p.clone().sub(q), V(0, 1, 0), .6 * k).add(q), q), zoomI: () => out(p, q, 2 * Math.atan(Math.tan(a.fov * RAD / 2) * (1 - .45 * k)) / RAD), zoomO: () => out(p, q, Math.min(95, 2 * Math.atan(Math.tan(a.fov * RAD / 2) * (1 + .7 * k)) / RAD)), dolly: () => { const P = p.clone().addScaledVector(f, d * .45 * k); return out(P, q, 2 * Math.atan(Math.tan(a.fov * RAD / 2) * d / P.distanceTo(q)) / RAD); }, hand: () => out(p, q) }[m]?.() || null;
  }
  prepare(sec) { // who moves, and how
    this.acts = []; this.A = this.frame.three.cam || this.start; this.B = this.endCam(); this.sec = sec;
    for (const o of this.solved.objs) {
      const g = this.items.get(o.key); if (!g || o.held || g.userData.base?.hand) continue; const v = this.frame.three.over[o.key] || {}, p0 = g.position.clone(), moving = v.to || (!v.still && !o.seat && /[cka]/.test(o.kind) && /^(walk|run)$/.test(o.pose) || o.kind === 'v' && /\b(driving|drives|speeding|racing|moving|flying|sailing)\b/.test(o.read.words)); const crew = g.userData.crew && g.userData.many ? g.userData.crew : [g]; if (!moving) continue;
      const speed = o.kind === 'v' ? 9 : o.pose === 'run' ? 3.6 : 1.35, r = o.many ? crew[0].rotation.y : g.rotation.y, to = v.to ? V(v.to[0], p0.y, v.to[1]) : p0.clone().add(V(Math.sin(r), 0, Math.cos(r)).multiplyScalar(speed * sec)), dist = to.distanceTo(p0), sp = dist / sec;
      const act = { g, p0, to, r0: g.rotation.y, r1: v.to && !o.many ? Math.atan2(to.x - p0.x, to.z - p0.z) : g.rotation.y, mix: [] }; for (const c of crew) { const m = c.userData.model, cl = c.userData.clips || []; if (!m || !cl.length || !/[cka]/.test(o.kind)) continue; const run = sp > 2.3, clip = cl.find(a => (run ? /run|gallop/i : /walk/i).test(a.name)) || cl.find(a => /fly|swim/i.test(a.name)); if (!clip) continue; const save = []; m.traverse(b => { if (b.isBone) save.push([b, b.position.clone(), b.quaternion.clone(), b.scale.clone()]); }); const x = new T.AnimationMixer(m); x.clipAction(clip).play(); act.mix.push({ x, save, rate: Math.max(.6, Math.min(1.7, sp / (run ? 3.4 : 1.3))), off: hash(o.key + act.mix.length) % 100 / 100 }); }
      this.acts.push(act);
    }
    return { camera: !!this.B || this.frame.three.move === 'hand', people: this.acts.length };
  }
  at(t) { // t from 0 to 1
    const a = this.A, b = this.B, e = this.frame.three.ease === 'linear' ? t : t * t * (3 - 2 * t), s = t * this.sec; this.time.value = 2 + s; for (const f of this.world.tick) f(s);
    for (const c of this.acts) { c.g.position.lerpVectors(c.p0, c.to, t); c.g.rotation.y = c.r1; for (const m of c.mix) m.x.setTime(s * m.rate + m.off); }
    let p = V(...a.p), q = V(...a.t), f = a.fov; if (b) { if (/orbit/.test(this.frame.three.move)) { const o = p.clone().sub(q), g = V(...b.p).sub(q), an = Math.atan2(g.x, g.z) - Math.atan2(o.x, o.z), w = Math.atan2(Math.sin(an), Math.cos(an)); p = o.applyAxisAngle(V(0, 1, 0), w * e).add(q); } else { p.lerp(V(...b.p), e); q.lerp(V(...b.t), e); } if (this.frame.three.move === 'dolly') f = 2 * Math.atan(Math.tan(a.fov * RAD / 2) * V(...a.p).distanceTo(V(...a.t)) / p.distanceTo(q)) / RAD; else f += (b.fov - f) * e; }
    if (this.frame.three.move === 'hand') { const d = p.distanceTo(q) * .012; p.add(V(Math.sin(s * 1.7) + .5 * Math.sin(s * 3.9 + 1), Math.sin(s * 2.1 + 2) + .5 * Math.sin(s * 4.7), 0).multiplyScalar(d * .6)); q.add(V(Math.sin(s * 1.3 + 4) + .4 * Math.sin(s * 5.1), Math.sin(s * 1.9 + 1) + .4 * Math.sin(s * 4.3 + 2), 0).multiplyScalar(d)); }
    this.cam.position.copy(p); this.ctl.target.copy(q); this.cam.up.set(0, 1, 0); this.cam.lookAt(q); this.fov = f; this.lens(); this.draw();
  }
  play(sec, done, onstep) { this.stop(); this.prepare(sec); this.playing = true; const t0 = performance.now(), step = () => { if (!this.playing) return; const t = Math.min(1, (performance.now() - t0) / 1000 / sec); this.at(t); onstep?.(t); if (t < 1) this.pf = requestAnimationFrame(step); else done?.(); }; if (this.box) this.box.visible = false; if (this.path) this.path.visible = false; step(); }
  rest() { for (const c of this.acts || []) { c.g.position.copy(c.p0); c.g.rotation.y = c.r0; for (const m of c.mix) { m.x.stopAllAction(); for (const [b, p, q, s] of m.save) { b.position.copy(p); b.quaternion.copy(q); b.scale.copy(s); } } } this.acts = []; }
  stop() { if (!this.playing && !this.acts?.length) return; this.playing = false; cancelAnimationFrame(this.pf); this.rest(); if (this.A) this.setCam(this.A); if (this.box) this.box.visible = true; this.draw(); }

  bind() {
    const xy = new T.Vector2(), plane = new T.Plane(), hit = V(); let drag = null; const cam = () => (this.over ? this.top : this.cam);
    const cast = e => { const r = this.el.getBoundingClientRect(); xy.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); this.ray.setFromCamera(xy, cam()); };
    this.el.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button || this.playing || !this.solved) return; cast(e);
      if (this.aimAt) { // choosing where someone walks to
        plane.setFromNormalAndCoplanarPoint(V(0, 1, 0), V(0, 0, 0)); const s = this.ray.ray.intersectPlane(plane, hit), k = this.aimAt; e.stopImmediatePropagation(); this.aimAt = null; if (s) { this.set(k, { to: [+s.x.toFixed(2), +s.z.toFixed(2)] }); this.onchange?.(); } this.onselect?.(this.sel); return;
      } const h = this.ray.intersectObjects([...this.items.values(), ...(this.over && this.icon ? [this.icon.children[1]] : [])], true)[0]; let g = h?.object; while (g && !g.userData.key) g = g.parent;
      if (!g || g.userData.base && Math.abs(g.position.z) > 300) { drag = { x: e.clientX, y: e.clientY, empty: true }; return; }
      const key = g.userData.key, own = this.solved.objs.find(o => o.key === key), carrier = own?.held && this.items.get(own.held); e.stopImmediatePropagation(); this.el.setPointerCapture(e.pointerId); if (key !== '__cam' && this.sel !== key) this.select(key);
      // Slide along the ground where that point of the ground is in view, else facing the camera
      const y = this.over ? 0 : Math.min(h.point.y, cam().position.y - .25), m = carrier || g; plane.setFromNormalAndCoplanarPoint(V(0, 1, 0), V(0, y, 0)); const s = this.ray.ray.intersectPlane(plane, hit); drag = { g: m, key: carrier ? own.held : key, off: s && s.distanceTo(cam().position) < 500 ? m.position.clone().sub(s) : null, x: e.clientX, y: e.clientY };
    }, true);
    this.el.addEventListener('pointermove', e => {
      if (!drag?.g || !drag.off || (!drag.on && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6)) return; drag.on = true; cast(e); const s = this.ray.ray.intersectPlane(plane, hit); if (!s || s.distanceTo(cam().position) > 600) return; const x = +(s.x + drag.off.x).toFixed(3), z = +(s.z + drag.off.z).toFixed(3);
      if (drag.key === '__cam') { const d = V(x - this.cam.position.x, 0, z - this.cam.position.z); this.cam.position.add(d); if (!e.shiftKey) this.ctl.target.add(d); this.camIcon(); this.drawPath(); this.draw(); } else this.set(drag.key, { x, z });
    });
    const up = e => { if (drag?.empty && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) this.select(null); if (drag?.on) { if (drag.key === '__cam') this.camChanged(); else this.onchange?.(); } drag = null; }; this.el.addEventListener('pointerup', up); this.el.addEventListener('pointercancel', up);
  }
}
// One picture with every model, 20 across (used by build.mjs)
export async function thumbs(ids, s = 96) {
  await library(); const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), c = document.createElement('canvas'); c.width = 20 * s; c.height = Math.ceil(ids.length / 20) * s; const x = c.getContext('2d'); r.setSize(s, s); r.setClearColor(0xffffff); r.toneMapping = T.ACESFilmicToneMapping;
  for (const [i, id] of ids.entries()) {
    const g = await make(id, { pose: 'stand', color: '#888', words: '', label: '' }), sc = new T.Scene(), L = new T.DirectionalLight(0xffffff, 2.8); L.position.set(2, 4, 5); sc.add(new T.HemisphereLight(0xffffff, 0x999999, 2.4), L, g); const b = boxOf(g), m = b.getCenter(V()), z = b.getSize(V()).length() || 1, cam = new T.PerspectiveCamera(28, 1, z / 50, z * 9); cam.position.copy(m).add(V(.6, .35, 1).normalize().multiplyScalar(z * 2.05)); cam.lookAt(m); r.render(sc, cam); x.drawImage(r.domElement, i % 20 * s, Math.floor(i / 20) * s);
    files.delete('m:' + id); g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); } }); if (i % 40 === 39) for (const k of files.keys()) if (k.startsWith('build/packs')) files.delete(k);
  }
  return c.toDataURL('image/webp', .8);
}
