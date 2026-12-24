// Builds the 3D shot from a solved sketch, and lets the viewer adjust it.
import * as T from 'three';
import { GLTFLoader } from './build/vendor/GLTFLoader.js';
import { OrbitControls } from './build/vendor/OrbitControls.js';
import { solve, W, H } from './solve.js';
import { byId } from './catalog.js';
import { build, placeholder, mat } from './models.js';

const loader = new GLTFLoader(), files = new Map();
const once = (key, fn) => { if (!files.has(key)) files.set(key, fn().catch(e => { files.delete(key); throw e; })); return files.get(key); };
const json = u => once(u, async () => { const r = await fetch(u); if (!r.ok) throw Error(u + ' ' + r.status); return r.json(); });
const load = id => once(id, async () => { const pack = await json(`build/packs/${(await json('build/packs.json'))[id]}.json`), s = atob(pack[id]), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return loader.parseAsync(b.buffer, ''); });

// Animated models must update their bones before they are measured
const boxOf = o => { o.updateWorldMatrix(true, false); o.updateMatrixWorld(true); return new T.Box3().setFromObject(o, true); };

export const LIGHTS = { day: 'Day', golden: 'Golden hour', overcast: 'Overcast', night: 'Night' };
export const PLACES = { plain: 'Studio', grass: 'Grass', desert: 'Desert', snow: 'Snow', street: 'City street', water: 'Water', floor: 'Indoors' };
const SKY = { // top, horizon, sun colour, sun power, ambient power, fog distance
  day: [0x3f86c6, 0xd3e6f0, 0xfff1dc, 3.2, 1.5, 520], golden: [0x5a6fa3, 0xffb878, 0xffa65c, 3.4, 1.05, 420],
  overcast: [0x9aa6ae, 0xd5dadc, 0xffffff, .9, 2.3, 260], night: [0x0a1430, 0x33497a, 0xa9c1ff, 1.7, 1.5, 300],
};
const GROUND = { plain: 0xb9b4aa, grass: 0x6f8f4a, desert: 0xd2a56c, snow: 0xe9eef2, street: 0x55585b, water: 0x2d6a86, floor: 0x9c7a58 };

const ANIM = { walk: /walk$/i, run: /(run|sprint|gallop|fast_flying)$/i, sit: /sit(ting)?$/i, wave: /wave$/i, fight: /punch$/i, lie: /(death|die)$/i, aim: /gun_pointing$/i, jump: /jump_idle$/i };
function poseClip(g, pose) {
  const c = g.animations; if (!c.length) return null;
  return (ANIM[pose] && c.find(a => ANIM[pose].test(a.name))) || c.find(a => /(^|\|)(man_)?(idle|flying_idle|flying|bat_flying|fast_flying)$/i.test(a.name)) || c.find(a => /idle|flying/i.test(a.name)) || c[0];
}
async function raw(id, o) {
  if (!id) return placeholder(o.label, o.color);
  if (id.startsWith('x_')) return build(id, o);
  const g = await load(id), { clone } = await import('./build/vendor/SkeletonUtils.js'), obj = clone(g.scene), clip = poseClip(g, o.pose);
  if (clip) { const m = new T.AnimationMixer(obj); m.clipAction(clip).play(); m.setTime(o.pose === 'lie' ? clip.duration * .98 : clip.duration * .3); }
  if (PAINT.test(id)) paintCar(obj, o.color);
  if (id.startsWith('f_')) obj.rotation.y = Math.PI;
  const w = new T.Group(); w.add(obj); return w;
}
// A model at life size, standing on y = 0, centred
async function make(id, o) {
  let obj; try { obj = await raw(id, o); } catch { obj = placeholder(o.label || byId[id]?.name || '?', o.color); id = null; }
  obj.updateMatrixWorld(true);
  const b = boxOf(obj), s = b.getSize(new T.Vector3());
  let k = 1;
  if (id === 'x_person') k = obj.userData.h || 1;
  else if (id === 'x_mountain') k = 1;
  else if (id) k = byId[id].h / (byId[id].kind === 'a' || byId[id].kind === 'k' ? Math.max(s.y, .45 * s.z) : s.y);
  const g = new T.Group(); obj.scale.multiplyScalar(k); g.add(obj);
  obj.position.set(-(b.min.x + b.max.x) / 2 * k, -b.min.y * k + (obj.userData.up || 0) * k, -(b.min.z + b.max.z) / 2 * k);
  if (id === 'x_person') { obj.position.x = 0; obj.position.z = 0; }
  g.userData.size = { w: s.x * k, h: s.y * k + (obj.userData.up || 0) * k, d: s.z * k };
  if (obj.userData.light) g.userData.light = obj.userData.light.map(v => v * k);
  g.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.userData.mat = m.material; } });
  return g;
}

// Repaint a vehicle's bodywork in the pen colour: find the texture colour covering most of it and shift that
const PAINT = /^(sedan|sedan_sports|hatchback_sports|suv|suv_luxury|van|truck|delivery_van|race_car)$/;
function paintCar(obj, color) {
  const to = {}; new T.Color(color).getHSL(to); if (to.s < .3 || to.l < .1) return;
  const meshes = []; obj.traverse(m => { if (m.isMesh && m.material.map) meshes.push(m); }); if (!meshes.length) return;
  const map = meshes[0].material.map, im = map.image, c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
  const D = x.getImageData(0, 0, c.width, c.height), d = D.data, tally = new Array(24).fill(0), col = new T.Color(), h = {}, A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), uv = new T.Vector2();
  const hsl = i => { col.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, T.SRGBColorSpace).getHSL(h, T.SRGBColorSpace); return h; };
  for (const m of meshes) { const p = m.geometry.attributes.position, u = m.geometry.attributes.uv, ix = m.geometry.index; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); A.fromBufferAttribute(p, a); B.fromBufferAttribute(p, ix.getX(i + 1)).sub(A); C.fromBufferAttribute(p, ix.getX(i + 2)).sub(A); uv.fromBufferAttribute(u, a); map.transformUv(uv); const px = Math.min(c.width - 1, uv.x * c.width | 0), py = Math.min(c.height - 1, uv.y * c.height | 0), q = hsl((py * c.width + px) * 4); if (q.s > .35) tally[Math.floor(q.h * 24) % 24] += B.cross(C).length(); } }
  const best = tally.indexOf(Math.max(...tally)); if (!tally[best]) return; const pen = {}; new T.Color(color).getHSL(pen, T.SRGBColorSpace);
  for (let i = 0; i < d.length; i += 4) { const q = hsl(i); const f = Math.abs(((q.h * 24 - best - .5 + 36) % 24) - 12); if (q.s > .35 && f < 1.6) { col.setHSL(pen.h, Math.min(1, pen.s), Math.max(.12, Math.min(.85, q.l * .55 + pen.l * .4)), T.SRGBColorSpace); const r = col.getRGB({}, T.SRGBColorSpace); d[i] = r.r * 255; d[i + 1] = r.g * 255; d[i + 2] = r.b * 255; } }
  x.putImageData(D, 0, 0); const t = map.clone(); t.image = c; t.source = new T.Source(c); t.needsUpdate = true;
  for (const m of meshes) { m.material = m.material.clone(); m.material.map = t; }
}

export class Stage {
  constructor() {
    this.r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFSoftShadowMap; this.r.toneMapping = T.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.02;
    this.el = this.r.domElement; this.el.tabIndex = 0; this.el.setAttribute('aria-label', '3D shot. Drag an object to move it, drag the background to turn the camera.');
    this.cam = new T.PerspectiveCamera(38, W / H, .05, 2500);
    this.ctl = new OrbitControls(this.cam, this.el); this.ctl.enableDamping = false; this.ctl.maxDistance = 400; this.ctl.zoomSpeed = .7; this.ctl.rotateSpeed = .4;
    this.ctl.addEventListener('change', () => this.draw());
    this.ctl.addEventListener('end', () => { this.frame.three.cam = this.camState(); this.onchange?.(); });
    this.scene = new T.Scene(); this.ray = new T.Raycaster(); this.token = 0; this.items = new Map(); this.sel = null; this.bind();
  }
  camState() { const f = n => +n.toFixed(3), c = this.cam.position, t = this.ctl.target; return { p: [c.x, c.y, c.z].map(f), t: [t.x, t.y, t.z].map(f), fov: f(this.cam.fov) }; }

  async show(frame, { cast = [], roles = {}, scene = '' } = {}) {
    const indoor = /^INT/.test(scene), at = re => re.test(scene);
    const tk = ++this.token, th = frame.three; th.over ??= {};
    // Load each model first: the layout needs real sizes, poses included
    const pre = solve(frame, cast, id => ({ w: 1, h: byId[id]?.h || 1, d: 1 })), models = new Map();
    const people = pre.objs.filter(o => byId[o.read.id]?.kind === 'c');
    await Promise.all(pre.objs.map(async d => {
      const v = th.over[d.key] || {}, id = v.id || d.read.id;
      models.set(d.key, await make(id, { pose: v.pose || d.read.pose || 'stand', color: d.color, words: d.read.words + ' ' + (Object.entries(roles).find(([n]) => (' ' + d.read.words + ' ').includes(' ' + n.toLowerCase() + ' '))?.[1] || ''), label: d.label, hold: d.read.hold }));
    }));
    if (tk !== this.token) return null;
    for (const d of pre.objs) { const v = th.over[d.key]; if (v?.id) d.read.id = v.id; }
    const swap = new Map(pre.objs.map(d => [d.key, d.read.id]));
    const natural = (id, d) => models.get(d.key).userData.size;
    const S = this.solved = solveWith(frame, cast, natural, swap);
    this.frame = frame; this.clear(); const sc = this.scene;

    const w = Object.keys(S.sp);
    const auto = w.includes('night') || w.includes('moon') ? 'night' : w.includes('sunset') ? 'golden' : w.includes('rain') ? 'overcast' : at(/NIGHT|MIDNIGHT/) ? 'night' : at(/SUNSET|SUNRISE|DAWN|DUSK|MAGIC HOUR/) ? 'golden' : 'day';
    const ids = S.objs.map(o => o.read.id || '');
    const autoPlace = ['water', 'snow', 'desert', 'grass', 'floor'].find(k => S.sp[k]) || (at(/DESERT|BEACH|DUNE/) || ids.some(i => /cactus/.test(i)) ? 'desert' : at(/SNOW|ARCTIC/) ? 'snow' : at(/PARKING|STREET|CITY|ALLEY/) ? 'street' : S.sp.road ? 'grass' : indoor || (S.objs.some(o => o.kind === 's') && !S.sp.horizon) ? 'floor' : ids.some(i => /cactus|palm/.test(i)) ? 'desert' : ids.some(i => /boat/.test(i)) ? 'water' : ids.some(i => /building|sky|taxi|traffic|police/.test(i)) ? 'street' : ids.some(i => /tree|barn|house|mountain|horse|deer|flower/.test(i)) ? 'grass' : 'plain');
    this.auto = { light: auto, place: autoPlace };
    this.light = th.light || auto; this.place = th.place || autoPlace;
    this.setting(S);

    for (const o of S.objs) {
      const g = models.get(o.key), v = th.over[o.key] || {}, sz = g.userData.size; g.userData.key = o.key;
      const faced = v.id && !byId[v.id] ? null : o.read.face; let ry;
      if (faced) ry = { left: -Math.PI / 2 + .25, right: Math.PI / 2 - .25, back: Math.PI, front: 0 }[faced];
      else if (o.kind === 'c' || o.kind === 'k') { // look at the closest other person, else at three-quarters to camera
        const p = S.objs.filter(q => q !== o && (q.kind === 'c' || q.kind === 'k') && Math.abs(q.depth - o.depth) < 14).sort((a, b) => Math.abs(a.x - o.x) - Math.abs(b.x - o.x))[0];
        const front = Math.atan2(-o.x, o.depth); ry = p ? T.MathUtils.lerp(front, Math.atan2(p.x - o.x, o.depth - p.depth), .62) : front + (o.x > 0 ? -.35 : .35);
      } else if (sz.d > sz.w * 1.25 && o.kind !== 'b') { // long things: match how wide they were drawn
        const a = o.w / Math.max(1, o.h), side = sz.d / sz.h, front = sz.w / sz.h, t = Math.max(0, Math.min(1, (a - front) / (side - front)));
        ry = (o.x > 0 ? -1 : 1) * (t > .55 ? Math.PI / 2 - .2 : .35 + t * .6);
      } else ry = Math.atan2(-o.x, o.depth) * (o.kind === 'b' ? .55 : 1);
      if (o.read.id === 'x_mountain' || o.read.id === 'x_bridge') ry = 0;
      let sx, sy, sz2; const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry)), seenW = sz.w * c + sz.d * s;
      const kh = o.want.h / sz.h, kw = o.want.w / Math.max(.02, seenW);
      if (o.kind === 'b' || o.read.id === 'x_mountain' || !o.read.id) { const r = Math.max(.5, Math.min(2.2, kw / kh)); sy = kh; sx = kh * r; sz2 = o.read.id === 'x_mountain' ? kh : kh * Math.min(r, 1.25); }
      else if (o.kind === 'c') sx = sy = sz2 = Math.max(.75, Math.min(1.5, kh)) * (o.cut ? 1 : 1);
      else { const k = o.kind === 'n' ? kh * Math.max(.8, Math.min(1.3, Math.sqrt(kw / kh))) : Math.sqrt(kh * Math.max(kh * .5, Math.min(kh * 2, kw))); sx = sy = sz2 = k; }
      g.scale.set(sx, sy, sz2);
      const back = o.kind === 'b' || o.kind === 'v' ? (sz.d * sz2 * c + sz.w * sx * s) / 2 : 0;
      g.position.set(o.x * (o.depth + back) / o.depth, o.y, -o.depth - back);
      g.rotation.y = ry;
      if (o.on) { const t = this.items.get(o.on); if (t) g.position.y = boxOf(t).max.y; }
      if (/x_painting|f_art/.test(o.read.id || '')) g.position.y = Math.max(0, S.eye + o.depth * Math.tan(S.pitch + Math.atan((1 - 2 * o.y1 / H) * Math.tan(19 * Math.PI / 180))));
      g.userData.base = { x: g.position.x, y: g.position.y, z: g.position.z, r: ry, s: g.scale.clone() };
      this.apply(g, v); sc.add(g); this.items.set(o.key, g);
      if (g.userData.light && this.light !== 'day') { const l = new T.PointLight(0xffc37a, 60 * sy * sy, 26 * sy, 1.7); l.position.set(...g.userData.light); g.add(l); }
    }
    if (this.place === 'floor') this.room(S);
    this.look(th.look || 'color'); this.resetCam(th.cam); this.select(null);
    return S;
  }
  apply(g, v) {
    const b = g.userData.base;
    g.position.set(v.x ?? b.x, b.y + (v.up || 0), v.z ?? b.z); g.rotation.y = b.r + (v.turn || 0) * Math.PI / 180; g.scale.copy(b.s).multiplyScalar(v.size || 1);
  }
  resetCam(c) {
    const S = this.solved;
    if (c) { this.cam.position.set(...c.p); this.ctl.target.set(...c.t); this.cam.fov = c.fov; }
    else {
      const ds = S.objs.filter(o => o.kind !== 'b' && o.read.id !== 'x_mountain').map(o => o.depth).sort((a, b) => a - b), d = Math.min(60, ds[ds.length >> 1] || 8);
      this.cam.position.set(0, S.eye, 0); this.ctl.target.set(0, S.eye + Math.tan(S.pitch) * d, -d); this.cam.fov = S.fov;
    }
    this.cam.updateProjectionMatrix(); this.ctl.update(); this.draw();
  }
  clear() {
    this.scene.traverse(o => { if (o.isLight) o.dispose?.(); if (o.userData.own) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } });
    this.scene.clear(); this.items.clear(); this.box = null;
  }
  own(m) { m.userData.own = true; m.userData.mat = m.material; return m; }

  setting(S) {
    const sc = this.scene, [top, hor, sun, sp, amb, fog] = SKY[this.light], inside = this.place === 'floor';
    sc.fog = inside ? null : new T.Fog(hor, fog * .12, fog * 2.4);
    const dome = this.own(new T.Mesh(new T.SphereGeometry(1500, 32, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new T.Color(top) }, b: { value: new T.Color(hor) } }, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 a,b;varying vec3 p;void main(){gl_FragColor=vec4(mix(b,a,pow(clamp(p.y,0.,1.),.55)),1.);\n#include <colorspace_fragment>\n}' })));
    dome.userData.sky = true; sc.add(dome);
    sc.add(new T.HemisphereLight(inside ? 0xfff4e2 : top, GROUND[this.place], amb), new T.AmbientLight(0xffffff, this.light === 'night' ? .12 : .35));
    const L = new T.DirectionalLight(sun, inside ? sp * .55 : sp), src = (S.sp.sun || S.sp.sunset || S.sp.moon || [])[0];
    const at = src ? S.dir((src.x0 + src.x1) / 2, (src.y0 + src.y1) / 2) : null;
    const dir = at ? new T.Vector3(at.x, Math.max(.22, at.y), -1).normalize() : new T.Vector3(-.55, this.light === 'golden' ? .34 : .95, .62).normalize();
    const mid = S.objs.filter(o => o.depth < 90).reduce((a, o, _, r) => a + o.depth / r.length, 0) || 12, R = Math.max(9, Math.min(70, mid * 1.5));
    L.target.position.set(0, 0, -mid); L.position.copy(L.target.position).addScaledVector(dir, 150); L.castShadow = true;
    L.shadow.mapSize.set(2048, 2048); L.shadow.normalBias = R * .0022; L.shadow.bias = -.0004; L.shadow.radius = 4; Object.assign(L.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 420 }); sc.add(L, L.target);
    if (at) { // lit from in front of us: add a soft fill so faces are readable
      const f = new T.DirectionalLight(0xffffff, sp * .4); f.position.set(3, 5, 9); sc.add(f);
      const v = new T.Vector3(at.x, at.y, -1).normalize(), r = Math.max(24, (src.x1 - src.x0) / W * 900);
      const disc = this.own(new T.Mesh(new T.CircleGeometry(r, 40), new T.MeshBasicMaterial({ color: S.sp.moon ? 0xf3f0df : 0xfff0c0, fog: false, toneMapped: false }))); disc.position.copy(v).multiplyScalar(1300).y += S.eye; disc.lookAt(0, S.eye, 0); sc.add(disc);
    }
    const gm = new T.MeshStandardMaterial({ color: GROUND[this.place], roughness: this.place === 'water' ? .22 : 1, metalness: this.place === 'water' ? .25 : 0 });
    if (!['water', 'plain'].includes(this.place)) gm.map = grain(this.place);
    const g = this.own(new T.Mesh(new T.CircleGeometry(1500, 48), gm)); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; g.userData.ground = true; sc.add(g);
    for (const [k, c, w] of [['road', 0x45484b, 7], ['river', 0x2f7391, 6]]) for (const d of S.sp[k] || []) this.strip(S, d, c, k === 'road');
    if (this.light === 'night' && !inside) {
      const p = []; let q = 11; const R = () => (q = (q * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 900; i++) { const a = R() * 6.283, y = .04 + .96 * R(), r = Math.sqrt(1 - y * y); p.push(Math.cos(a) * r * 1400, y * 1400, Math.sin(a) * r * 1400); }
      const s = this.own(new T.Points(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(p, 3)), new T.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, fog: false, transparent: true, opacity: .75 }))); sc.add(s);
    }
    for (const d of S.sp.cloud || []) {
      const v = S.dir((d.x0 + d.x1) / 2, (d.y0 + d.y1) / 2), k = 500, w = d.w / W * TW * k, c = new T.Group();
      const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1, fog: false, emissive: hor, emissiveIntensity: .25 });
      for (let i = 0; i < 7; i++) { const b = this.own(new T.Mesh(new T.IcosahedronGeometry(1, 3), m)), t = i / 6 - .5; b.position.set(t * w * .8, Math.sin(i * 2.1) * w * .04 + (1 - 4 * t * t) * w * .06, 0); b.scale.set(w * .17, w * (.1 + .06 * (1 - 4 * t * t)), w * .1); c.add(b); }
      c.position.set(v.x * k, S.eye + v.y * k, -k); sc.add(c);
    }
    if (S.sp.rain) {
      const p = []; for (let i = 0; i < 2600; i++) { const x = ((i * 7.31) % 60) - 30, y = (i * 3.77) % 22, z = -((i * 5.13) % 46) - 1; p.push(x, y, z, x + .06, y + .55, z); }
      sc.add(this.own(new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(p, 3)), new T.LineBasicMaterial({ color: 0xdfe8f2, transparent: true, opacity: .38 }))));
    }
  }
  strip(S, d, color, dashes) { // a road or river running from the bottom of its drawing to the top
    const pts = d.strokes.flatMap(s => { const a = []; for (let i = 0; i < s.p.length; i += 2) a.push([s.p[i], s.p[i + 1]]); return a; });
    const lo = Math.max(S.hy + 14, d.y0), hi = Math.max(lo + 20, Math.min(H * 1.3, d.y1)), row = (y0, y1) => { const r = pts.filter(p => p[1] >= y0 && p[1] <= y1).map(p => p[0]); return r.length ? [Math.min(...r), Math.max(...r)] : null; };
    const flat = d.w > 5 * d.h, P = [], n = 14; let a = [];
    if (flat) { const g0 = S.ground(800, (lo + hi) / 2), w = Math.max(3, Math.abs(S.ground(800, lo).z - S.ground(800, hi).z)); a = [[-200, g0.z - w / 2, -200, g0.z + w / 2], [200, g0.z - w / 2, 200, g0.z + w / 2]]; }
    else {
      const T0 = row(lo - 5, lo + (hi - lo) * .15) || [d.x0, d.x1], B0 = row(hi - (hi - lo) * .15, hi + 5) || [d.x0, d.x1];
      const near = S.ground((B0[0] + B0[1]) / 2, hi), far = S.ground((T0[0] + T0[1]) / 2, lo), nw = Math.max(3.5, Math.min(24, S.ground(B0[1], hi).x - S.ground(B0[0], hi).x));
      const dx = (far.x - near.x) / Math.max(1, near.z - far.z), z0 = near.z + 30, x0 = near.x - dx * 30, z1 = -600, x1 = near.x + dx * (near.z - z1); a = [[x0 - nw / 2, z0, x0 + nw / 2, z0], [x1 - nw / 2, z1, x1 + nw / 2, z1]];
      if (dashes) for (let i = 0; i < 90; i++) { const z = z0 - i * 6, x = x0 + dx * (z0 - z); this.quad([x - .08, z, x + .08, z, x + dx * 3 - .08, z - 3, x + dx * 3 + .08, z - 3], 0xf2e6b8, .035); }
    }
    this.quad([a[0][0], a[0][1], a[0][2], a[0][3], a[1][0], a[1][1], a[1][2], a[1][3]], color, .02); void P; void n;
  }
  quad(q, color, y) {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([q[0], y, q[1], q[2], y, q[3], q[4], y, q[5], q[6], y, q[7]], 3)); g.setAttribute('normal', new T.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
    const m = this.own(new T.Mesh(g, new T.MeshStandardMaterial({ color, roughness: .9, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: y > .03 ? -4 : -2, polygonOffsetUnits: -2 }))); m.receiveShadow = true; this.scene.add(m);
  }
  room(S) {
    let far = 4, wide = 3; for (const o of this.items.values()) { const b = boxOf(o); if (b.min.z > -40) { far = Math.max(far, -b.min.z); wide = Math.max(wide, Math.abs(b.min.x), Math.abs(b.max.x)); } }
    far += .5; wide = Math.max(wide + .6, far * .5); const h = Math.max(3, S.eye + 1.2), m = new T.MeshStandardMaterial({ color: 0xd8cbb6, roughness: 1 });
    const wall = (w, x, z, r) => { const o = this.own(new T.Mesh(new T.PlaneGeometry(w, h), m)); o.position.set(x, h / 2, z); o.rotation.y = r; o.receiveShadow = true; this.scene.add(o); const s = this.own(new T.Mesh(new T.BoxGeometry(w, .12, .04), new T.MeshStandardMaterial({ color: 0xf1ebdf }))); s.position.set(x, .06, z); s.rotation.y = r; this.scene.add(s); };
    wall(wide * 2, 0, -far, 0); wall(far + 4, -wide, -far / 2 + 2, Math.PI / 2); wall(far + 4, wide, -far / 2 + 2, -Math.PI / 2);
    const c = this.own(new T.Mesh(new T.PlaneGeometry(wide * 2, far + 8), new T.MeshStandardMaterial({ color: 0xe9e2d4, roughness: 1, emissive: 0xe9e2d4, emissiveIntensity: .12 }))); c.rotation.x = Math.PI / 2; c.position.set(0, h, -far / 2 + 4); this.scene.add(c);
    const l = new T.PointLight(0xffd9a0, this.light === 'night' ? 26 : 12, 0, 1.6); l.position.set(0, h - .4, -far * .55); this.scene.add(l);
  }
  look(k) {
    this.lookName = k; const clay = mat(0xd9d5cd, { roughness: 1 });
    this.scene.traverse(m => { if (m.isMesh && m.userData.mat && !m.userData.sky) m.material = k === 'clay' && !(m.material.isMeshBasicMaterial) ? (m.userData.ground ? mat(0xc3beb5, { roughness: 1 }) : clay) : m.userData.mat; });
    this.draw();
  }
  size(w) { const d = Math.min(2, devicePixelRatio || 1); this.r.setPixelRatio(d); this.r.setSize(w, w * H / W, false); this.draw(); }
  draw() { if (this.solved) this.r.render(this.scene, this.cam); }
  shot(w = 800, type = 'image/jpeg') {
    const b = this.box?.visible; if (this.box) this.box.visible = false;
    const pr = this.r.getPixelRatio(), s = this.r.getSize(new T.Vector2()); this.r.setPixelRatio(1); this.r.setSize(w, w * H / W, false); this.draw();
    const u = this.el.toDataURL(type, .86); this.r.setPixelRatio(pr); this.r.setSize(s.x, s.y, false); if (this.box) this.box.visible = b; this.draw(); return u;
  }
  select(k) {
    this.sel = k; if (this.box) { this.scene.remove(this.box); this.box.dispose(); this.box = null; }
    const g = k && this.items.get(k); if (g) { this.box = new T.Box3Helper(boxOf(g), 0xd6322b); this.scene.add(this.box); } this.draw(); this.onselect?.(k);
  }
  set(k, v) { const g = this.items.get(k); if (!g) return; Object.assign(this.frame.three.over[k] ??= {}, v); this.apply(g, this.frame.three.over[k]); if (this.box) this.box.box.copy(boxOf(g)); this.draw(); }
  bind() {
    const xy = new T.Vector2(), plane = new T.Plane(), hit = new T.Vector3(); let drag = null;
    const cast = e => { const r = this.el.getBoundingClientRect(); xy.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); this.ray.setFromCamera(xy, this.cam); };
    this.el.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button) return; cast(e);
      const h = this.ray.intersectObjects([...this.items.values()], true)[0]; let g = h?.object; while (g && !g.userData.key) g = g.parent;
      if (!g) { drag = { x: e.clientX, y: e.clientY, empty: true }; return; }
      e.stopImmediatePropagation(); this.el.setPointerCapture(e.pointerId); if (this.sel !== g.userData.key) this.select(g.userData.key);
      // Slide along the ground where that point of the ground is in view, else facing the camera
      const y = Math.min(h.point.y, this.cam.position.y - .25); plane.setFromNormalAndCoplanarPoint(new T.Vector3(0, 1, 0), new T.Vector3(0, y, 0));
      const s = this.ray.ray.intersectPlane(plane, hit); drag = { g, off: s && s.distanceTo(this.cam.position) < 400 ? g.position.clone().sub(s) : null, x: e.clientX, y: e.clientY };
    }, true);
    this.el.addEventListener('pointermove', e => {
      if (!drag?.g || !drag.off || (!drag.on && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5)) return; drag.on = true; cast(e);
      const s = this.ray.ray.intersectPlane(plane, hit); if (s && s.distanceTo(this.cam.position) < 500) this.set(drag.g.userData.key, { x: +(s.x + drag.off.x).toFixed(3), z: +(s.z + drag.off.z).toFixed(3) });
    });
    const up = e => { if (drag?.empty && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4) this.select(null); if (drag?.on) this.onchange?.(); drag = null; };
    this.el.addEventListener('pointerup', up); this.el.addEventListener('pointercancel', up);
  }
}
const TW = 2 * Math.tan(19 * Math.PI / 180) * W / H;
function solveWith(frame, cast, natural, swap) {
  const wrap = (id, d) => { d.read.id = swap.get(d.key); d.kind = byId[d.read.id]?.kind || 'p'; return natural(id, d); };
  return solve(frame, cast, wrap);
}
const grains = {};
function grain(k) {
  if (grains[k]) return grains[k].clone();
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#e8e8e8'; x.fillRect(0, 0, 256, 256);
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  if (k === 'floor') { for (let i = 0; i < 8; i++) { const v = 205 + r() * 50 | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(i * 32, 0, 31, 256); x.fillStyle = '#9a9a9a'; x.fillRect(i * 32, r() * 256, 32, 2); } }
  else for (let i = 0; i < 2600; i++) { const v = 195 + r() * 60 | 0; x.fillStyle = `rgba(${v},${v},${v},.5)`; const q = 1 + r() * 5; x.fillRect(r() * 256, r() * 256, q, q); }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.setScalar(k === 'floor' ? 1500 : 500); t.anisotropy = 8; t.colorSpace = T.SRGBColorSpace; return grains[k] = t;
}
// One picture with every model, 16 across (used by build.mjs)
export async function thumbs(ids, s = 128) {
  const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), c = document.createElement('canvas'); c.width = 16 * s; c.height = Math.ceil(ids.length / 16) * s; const x = c.getContext('2d'); r.setSize(s, s); r.setClearColor(0xffffff); r.toneMapping = T.ACESFilmicToneMapping;
  for (const [i, id] of ids.entries()) {
    const g = await make(id, { pose: 'stand', color: '#5b7fa8', words: '', label: '' }), sc = new T.Scene(), L = new T.DirectionalLight(0xffffff, 2.6); L.position.set(2, 4, 5); sc.add(new T.HemisphereLight(0xffffff, 0x999999, 2.2), L, g);
    const b = boxOf(g), m = b.getCenter(new T.Vector3()), z = b.getSize(new T.Vector3()).length(), cam = new T.PerspectiveCamera(28, 1, z / 50, z * 9); cam.position.copy(m).add(new T.Vector3(.6, .35, 1).normalize().multiplyScalar(z * 2.1)); cam.lookAt(m); r.render(sc, cam); x.drawImage(r.domElement, i % 16 * s, Math.floor(i / 16) * s);
  }
  return c.toDataURL('image/jpeg', .85);
}
