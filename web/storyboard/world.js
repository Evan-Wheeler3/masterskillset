// Everything around the objects: sky and light, ground painted where it was drawn, water, grass, hills, weather, rooms.
import * as T from 'three';
import { W, H } from './solve.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const LIGHTS = { day: 'Day', golden: 'Golden hour', dusk: 'Dusk', overcast: 'Overcast', night: 'Night' };
export const PLACES = { studio: 'Studio', grass: 'Grass', dirt: 'Dirt', desert: 'Sand', snow: 'Snow', street: 'City street', concrete: 'Concrete', water: 'Water', floor: 'Indoors' };
export const BACKS = { none: 'Nothing', trees: 'Trees', hills: 'Hills', city: 'City' };
// sun colour and power, soft light colour and power, sky reflection, haze colour and distance, sun's place in the sky picture (0-1), lowest sun, exposure
const L = {
  day: { sun: 0xfff0dc, sp: 3.6, amb: 0xbcd6f2, ap: 1.5, env: .55, fog: 0xc9dae6, far: 900, u: .595, el: .85, ex: .92 },
  golden: { sun: 0xffa45c, sp: 4.2, amb: 0xa9b0d6, ap: 1.05, env: .6, fog: 0xe8b98c, far: 620, u: .604, el: .27, ex: .95 },
  dusk: { sun: 0xff8f6b, sp: 1.3, amb: 0x8391c9, ap: 1.05, env: .7, fog: 0x8f86a4, far: 480, u: .608, el: .2, ex: 1.05 },
  overcast: { sun: 0xffffff, sp: .8, amb: 0xdfe6ea, ap: 1.75, env: .7, fog: 0xc3cacd, far: 320, u: .467, el: 1, ex: .92 },
  night: { sun: 0x9db9ff, sp: 1.5, amb: 0x5a72ad, ap: 1.25, env: .7, fog: 0x18223a, far: 340, u: .341, el: .7, ex: 1.12 },
};
export const lightOf = k => L[k] || L.day;
// texture, metres per repeat, tint, how much of the photo shows
const G = {
  grass: ['grass', 5, 0x8fae55, .8], sand: ['sand', 4, 0xe2bd86, .75], desert: ['sand', 4, 0xe2bd86, .75], dirt: ['dirt', 4, 0xa9865f, .8], snow: ['snow', 4, 0xf2f6fa, .7], floor: ['wood', 2.6, 0xc99f70, .9], street: ['asphalt', 5, 0x74777a, .8], road: ['asphalt', 5, 0x606367, .8],
  path: ['concrete', 3, 0xc9c1b2, .8], concrete: ['concrete', 4, 0xb9b6ae, .8], studio: [null, 1, 0xbdb8ae, 0], water: [null, 1, 0x24605f, 0], river: [null, 1, 0x24605f, 0],
};
const ORDER = ['snow', 'dirt', 'sand', 'grass', 'floor', 'water', 'river', 'path', 'road'];
const tex = new Map(), loader = new T.TextureLoader();
const load = (url, srgb) => { if (!tex.has(url)) tex.set(url, loader.loadAsync(url).then(t => { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; }).catch(() => { tex.delete(url); return null; })); return tex.get(url); };
export async function preload(light, place, S) {
  const names = [...new Set([place, ...S.regions.map(r => r.k), 'grass'])].map(k => G[k]?.[0]).filter(Boolean), out = { sky: await load(`build/env/${light}.jpg`, true), tex: {} };
  await Promise.all(names.map(async n => { const [a, b] = await Promise.all([load(`build/env/${n}.webp`, true), load(`build/env/${n}_n.webp`)]); out.tex[n] = [a, b]; })); if (out.sky) out.sky.mapping = T.EquirectangularReflectionMapping; return out;
}
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

const COMMON = `varying vec3 vW;uniform sampler2D uMask;uniform mat4 uVP;uniform float uHas,uTime;
float hs(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
float mk(vec3 w){if(uHas<.5)return 1.;vec4 c=uVP*vec4(w.x,0.,w.z,1.);vec2 u=c.w>.05?c.xy/c.w*.5+.5:vec2(.5+w.x*.05,0.);u=clamp(u,.004,.996);return texture2D(uMask,u).r;}`;
export function buildWorld(st, S, assets, { light, place }) {
  const sc = st.scene, own = st.own.bind(st), l = lightOf(light), inside = place === 'floor', night = light === 'night', W0 = { waters: [], tick: [] };
  const src = (S.sp.sun || S.sp.sunset || S.sp.moon || [])[0], at = src ? S.dir((src.x0 + src.x1) / 2, (src.y0 + src.y1) / 2) : null;
  const dir = at ? V(at.x, Math.max(l.el * .5, at.y), -1).normalize() : S.room ? V(...S.room.walls.reduce((a, w) => [a[0] + w.n[0], 0, a[2] + w.n[1]], [0, 0, 0])).setY(0).normalize().setY(1.4).normalize() : V(-.62, l.el, light === 'golden' || light === 'dusk' ? .45 : .5).normalize();
  if (S.sp.fog || S.sp.rain || S.sp.snowfall) W0.haze = S.sp.fog ? .1 : .4;
  const fogC = new T.Color(S.sp.fog ? (night ? 0x2a3346 : 0xc9cfd2) : l.fog); sc.fog = inside || place === 'studio' ? null : new T.Fog(fogC, S.sp.fog ? 3 : l.far * .1, (S.sp.fog ? 70 : l.far * 2.6) * (S.sp.snowfall ? 1.1 : S.sp.rain ? .5 : 1));
  sc.background = place === 'studio' ? new T.Color(night ? 0x23262e : 0xd9d6cf) : S.sp.fog || S.sp.snowfall ? fogC.clone().multiplyScalar(S.sp.snowfall ? .92 : 1) : assets.sky; sc.environment = assets.sky; sc.environmentIntensity = l.env * (inside ? .5 : 1);
  sc.backgroundRotation = new T.Euler(0, (l.u - .5) * 2 * Math.PI - Math.atan2(dir.z, dir.x), 0); // put the photographed sun where the light comes from
  sc.environmentRotation = sc.backgroundRotation; sc.backgroundIntensity = night ? .8 : 1;
  st.dir = dir; st.exposure = l.ex;
  const sun = st.sun = new T.DirectionalLight(l.sun, inside ? l.sp * .4 : l.sp), sky = st.sky = new T.DirectionalLight(l.amb, 0), hemi = st.hemi = new T.HemisphereLight(l.amb, new T.Color(G[place]?.[2] || 0x888888).multiplyScalar(.45), l.ap * (inside ? .8 : 1)); st.ambient = hemi.intensity;
  const ds = S.objs.filter(o => o.depth < 90).map(o => o.depth), mid = ds.reduce((a, b) => a + b / ds.length, 0) || 12, R = st.R = Math.max(7, Math.min(70, mid * 1.4)); st.mid = mid;
  for (const [d, m] of [[sun, 2048], [sky, 1024]]) { d.castShadow = true; d.shadow.mapSize.set(m, m); d.shadow.normalBias = R * .0025; d.shadow.bias = -.0004; d.shadow.radius = 3; Object.assign(d.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 420 }); d.target.position.set(0, 0, -mid); d.position.copy(d.target.position).addScaledVector(dir, 150); sc.add(d, d.target); }
  sky.castShadow = false; sc.add(hemi); if (at && !inside) { const f = new T.DirectionalLight(l.amb, l.sp * .35); f.position.set(3, 5, 9); sc.add(f); }
  if (night) { const f = new T.DirectionalLight(0xa9bdf0, .95); f.position.set(-3, 4, 8); sc.add(f); }
  if (src && S.sp.moon) disc(0xf3f0df, 1); else if (src && light !== 'overcast') disc(light === 'day' ? 0xfffbe6 : 0xffe0a0, 1);
  function disc(c) { const v = V(at.x, at.y, -1).normalize(), r = Math.max(22, (src.x1 - src.x0) / W * 820), m = own(new T.Mesh(new T.CircleGeometry(r, 40), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(2.2), fog: false }))); m.position.copy(v).multiplyScalar(1300).y += S.eye; m.lookAt(0, S.eye, 0); m.userData.flat = true; sc.add(m);
    const k = document.createElement('canvas'); k.width = k.height = 128; const x = k.getContext('2d'), q = x.createRadialGradient(64, 64, 8, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,.75)'); q.addColorStop(.35, 'rgba(255,255,255,.2)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 128, 128);
    const tx = new T.CanvasTexture(k), h = own(new T.Mesh(new T.PlaneGeometry(r * 7, r * 7), new T.MeshBasicMaterial({ map: tx, color: c, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }))); st.trash.push(tx); h.position.copy(m.position).multiplyScalar(.99); h.quaternion.copy(m.quaternion); h.userData.flat = true; h.castShadow = false; sc.add(h); }

  // ---- ground ----
  const vp = new T.PerspectiveCamera(S.fov, W / H, .05, 3000); vp.position.set(0, S.eye, 0); vp.rotation.x = S.pitch; vp.updateMatrixWorld(); const VP = new T.Matrix4().multiplyMatrices(vp.projectionMatrix, vp.matrixWorldInverse);
  const masks = {}, MW = 640, MH = 360; for (const k of new Set(S.regions.map(r => r.k))) {
    const c = document.createElement('canvas'); c.width = MW; c.height = MH; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000'; x.fillRect(0, 0, MW, MH); x.fillStyle = x.strokeStyle = '#fff'; x.scale(MW / W, MH / H); x.lineWidth = 3;
    for (const r of S.regions) if (r.k === k) { x.beginPath(); r.poly.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); x.closePath(); x.fill('nonzero'); }
    const d = x.getImageData(0, 0, MW, MH), a = new Float32Array(MW * MH); for (let i = 0; i < a.length; i++) a[i] = d.data[i * 4]; // soften by hand: canvas filters are missing on iPhones
    for (let pass = 0; pass < 2; pass++) { for (let y = 0; y < MH; y++) for (let q = 1; q < MW - 1; q++) { const i = y * MW + q; a[i] = (a[i - 1] + 2 * a[i] + a[i + 1]) / 4; } for (let y = 1; y < MH - 1; y++) for (let q = 0; q < MW; q++) { const i = y * MW + q; a[i] = (a[i - MW] + 2 * a[i] + a[i + MW]) / 4; } }
    for (let i = 0; i < a.length; i++) d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = a[i]; x.putImageData(d, 0, 0); const t = new T.CanvasTexture(c); t.generateMipmaps = false; t.minFilter = T.LinearFilter; masks[k] = { t, a }; st.trash.push(t);
  }
  const kindAt = st.kindAt = (x, z) => { const v = V(x, 0, z).applyMatrix4(vp.matrixWorldInverse); if (v.z > -.1) return place; v.applyMatrix4(vp.projectionMatrix); const px = Math.max(0, Math.min(MW - 1, (v.x * .5 + .5) * MW | 0)), py = Math.max(0, Math.min(MH - 1, (.5 - v.y * .5) * MH | 0)); for (const k of ORDER.toReversed()) if (masks[k] && masks[k].a[py * MW + px] > 118) return k; return place; };
  const plane = (k, i, mask) => {
    const [name, size, color, show] = (k === 'floor' && paint(S)[0] === 0xdde6e4 ? [null, 1, 0xb9c6c4, .9] : k === 'floor' && paint(S)[0] === 0x8f8d86 ? G.concrete : G[k]) || G.studio, t = name && assets.tex[name], wet = k === 'water' || k === 'river', m = new T.MeshStandardMaterial({ color: t ? 0xffffff : color, roughness: wet ? .07 : place === 'studio' ? .9 : .95, metalness: 0, map: t?.[0] || null, normalMap: t?.[1] || null, transparent: !!mask, depthWrite: !mask });
    if (wet) m.envMapIntensity = 1.6; m.normalScale.set(.7, -.7); const u = { uMask: { value: mask?.t || null }, uVP: { value: VP }, uHas: { value: mask ? 1 : 0 }, uTime: st.time, uTint: { value: new T.Color(color) }, uShow: { value: show } };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
      let f = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uTint;uniform float uShow;\n' + COMMON);
      const alpha = `float M=mk(vW);if(uHas>.5){float e=${wet ? '.05' : '.12'};M+=(ns(vW.xz*2.3)-.5)*e+(ns(vW.xz*9.)-.5)*e*.8;diffuseColor.a*=smoothstep(${wet ? '.46,.5' : '.38,.6'},M);if(diffuseColor.a<.01)discard;}`;
      const paint = t ? `vec3 A=texture2D(map,vMapUv).rgb,B=texture2D(map,vMapUv*.217+.31).rgb;float lum=dot(mix(A,B,.5),vec3(.33));vec3 avg=textureLod(map,vec2(.5),9.).rgb;float al=max(.02,dot(avg,vec3(.33)));vec3 photo=mix(A,B,.45)/avg*uTint;vec3 flat_=uTint*mix(1.,lum/al,.35);diffuseColor.rgb*=mix(flat_,photo,uShow*.55)*(.86+.28*ns(vW.xz*.13));` : 'diffuseColor.rgb*=.94+.12*ns(vW.xz*.2);';
      f = f.replace('#include <map_fragment>', alpha + paint + (wet ? 'float depth=uHas>.5?smoothstep(.5,1.,M):1.;diffuseColor.rgb=mix(vec3(.16,.33,.3),diffuseColor.rgb,depth);float foam=uHas>.5?(1.-smoothstep(.5,.6+.05*sin(uTime*1.3+vW.x*2.),M)):0.;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.85,.9,.9),foam*.75);' : k === 'grass' || k === 'dirt' || k === 'sand' || k === 'snow' ? '' : ''));
      if (wet) f = f.replace('#include <normal_fragment_maps>', `{vec2 g=vec2(0.);float a=${S.sp.rain ? '.34' : '.17'};vec2 p=vW.xz;for(int i=0;i<5;i++){float fi=float(i);vec2 d=vec2(cos(fi*2.4+.6),sin(fi*2.4+.6));float w=.9*pow(1.85,fi);float ph=dot(p,d)*w+uTime*(1.+fi*.45)+ns(p*.45*(1.+fi*.6)+uTime*.15)*5.;g+=d*cos(ph)*a;a*=.72;}float fd=1./(1.+dot(vViewPosition,vViewPosition)*.0008);normal=normalize((viewMatrix*vec4(normalize(vec3(-g.x*fd*.55,1.,-g.y*fd*.55)),0.)).xyz);}`);
      s.fragmentShader = f;
    }; m.customProgramCacheKey = () => k + !!mask + !!t + !!S.sp.rain;
    const geo = new T.RingGeometry(0, 1600, 64, 8), p = geo.attributes.position, uv = geo.attributes.uv; for (let j = 0; j < p.count; j++) { const r = p.getZ(j) || Math.hypot(p.getX(j), p.getY(j)), q = r ? [0, 1, 3, 9, 27, 90, 300, 800, 1600][Math.round(r / 200)] / r : 0; p.setXY(j, p.getX(j) * q, p.getY(j) * q); } // rings, small near the camera: one huge triangle loses depth precision through a long lens
    for (let j = 0; j < p.count; j++) uv.setXY(j, p.getX(j) / size, p.getY(j) / size);
    const g = own(new T.Mesh(geo, m)); g.rotation.x = -Math.PI / 2; g.position.y = i * .0006; g.renderOrder = -20 + i; g.receiveShadow = true; g.userData.ground = true; g.frustumCulled = false; sc.add(g); if (wet) W0.waters.push(g); if (mask) { m.polygonOffset = true; m.polygonOffsetFactor = -i; m.polygonOffsetUnits = -i * 2; }
  };
  plane(place, 0); ORDER.filter(k => masks[k]).forEach((k, i) => plane(k, i + 1, masks[k]));
  for (const w of S.ways) if (w.k === 'road') { // centre line, 3 m on and 6 m off
    const P = w.mid.map(p => S.ground(p[0], Math.max(p[1], S.hy + 4))).filter((p, i, a) => !i || Math.hypot(p.x - a[i - 1].x, p.z - a[i - 1].z) > .05); let left = 0, on = true; const q = [];
    for (let i = 1; i < P.length; i++) { let a = P[i - 1], b = P[i], d = Math.hypot(b.x - a.x, b.z - a.z); const ux = (b.x - a.x) / d, uz = (b.z - a.z) / d; let s = 0; while (s < d && q.length < 400) { const need = (on ? 3 : 6) - left, step = Math.min(need, d - s); if (on) { const x0 = a.x + ux * s, z0 = a.z + uz * s, x1 = x0 + ux * step, z1 = z0 + uz * step, nx = -uz * .075, nz = ux * .075; q.push([x0 - nx, z0 - nz, x0 + nx, z0 + nz, x1 - nx, z1 - nz, x1 + nx, z1 + nz]); } s += step; left += step; if (left >= (on ? 3 : 6) - 1e-6) { left = 0; on = !on; } } }
    const pos = [], ix = []; q.forEach((r, i) => { for (let j = 0; j < 8; j += 2) pos.push(r[j], .012, r[j + 1]); ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); }); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); const m = own(new T.Mesh(g, new T.MeshStandardMaterial({ color: 0xe6d9a0, roughness: .9, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -14, polygonOffsetUnits: -30 }))); m.receiveShadow = true; m.renderOrder = -5; sc.add(m);
  }
  // ---- sky things ----
  for (const d of S.sp.cloud || []) {
    const v = S.dir((d.x0 + d.x1) / 2, (d.y0 + d.y1) / 2), k = 500, w = d.w / W * 2 * Math.tan(19 * Math.PI / 180) * W / H * k, c = new T.Group(), m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1, fog: false, emissive: fogC, emissiveIntensity: .35 });
    for (let i = 0; i < 9; i++) { const b = own(new T.Mesh(new T.IcosahedronGeometry(1, 3), m)), t = i / 8 - .5; b.position.set(t * w * .8, Math.sin(i * 2.1) * w * .03 + (1 - 4 * t * t) * w * .06, 0); b.scale.set(w * .15, w * (.08 + .06 * (1 - 4 * t * t)), w * .1); b.castShadow = false; c.add(b); } c.position.set(v.x * k, S.eye + v.y * k, -k); sc.add(c);
  }
  if (S.sp.rain || S.sp.snowfall) {
    const p = [], r = rng(9), flakes = !S.sp.rain; for (let i = 0; i < 3200; i++) { const x = (r() - .5) * 40, y = r() * 16, z = -r() * 34 + 1; p.push(x, y, z); if (!flakes) p.push(x + .05, y + .42, z); }
    const g = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(p, 3)), o = own(flakes ? new T.Points(g, new T.PointsMaterial({ color: 0xffffff, size: .07, transparent: true, opacity: .9 })) : new T.LineSegments(g, new T.LineBasicMaterial({ color: 0xdfe8f2, transparent: true, opacity: .3 }))); o.userData.flat = true; o.frustumCulled = false; sc.add(o); W0.tick.push(t => { o.position.y = -((t * (flakes ? .8 : 9)) % 2) ; });
  }
  return W0;
}

// A range of hills cut to the ridge line that was drawn
export function ridge(o, S, snowy) {
  const N = 72, top = new Array(N).fill(null), dist = 460, hill = /hill|dune/.test(o.read.words);
  for (const s of o.strokes) for (let i = 0; i + 3 < s.p.length; i += 2) { const [x0, y0, x1, y1] = [s.p[i], s.p[i + 1], s.p[i + 2], s.p[i + 3]], n = Math.max(1, Math.ceil(Math.abs(x1 - x0) / Math.max(1, o.w / N * .5))); for (let j = 0; j <= n; j++) { const x = x0 + (x1 - x0) * j / n, y = y0 + (y1 - y0) * j / n, k = Math.max(0, Math.min(N - 1, Math.round((x - o.x0) / Math.max(1, o.w) * (N - 1)))); if (top[k] == null || y < top[k]) top[k] = y; } }
  let last = o.y1; for (let i = 0; i < N; i++) last = top[i] ??= last; const r = rng(17), rows = 9, pos = [], col = [], ix = [], hs = top.map(y => Math.max(1, S.at(800, y, dist).y)), max = Math.max(...hs), c = new T.Color();
  const rock = new T.Color(hill ? 0x7f8f5a : 0x7b7f86), low = new T.Color(snowy ? 0xdfe6ec : hill ? 0x8ea163 : 0x6f7a62), snow = new T.Color(0xf1f4f7);
  for (let j = 0; j < rows; j++) for (let i = 0; i < N; i++) { const t = j / (rows - 1), x = S.at(o.x0 + o.w * i / (N - 1), 450, dist).x, f = Math.pow(1 - t, hill ? .8 : 1.25), rough = j && j < rows - 1 ? (r() - .5) * hs[i] * (hill ? .05 : .22) : 0, y = hs[i] * f + rough; pos.push(x + (j && j < rows - 1 ? (r() - .5) * 9 : 0), Math.max(j === rows - 1 ? -2 : 0, y), -dist + t * Math.max(60, max * 1.7) + (j ? (r() - .5) * 14 : 0)); c.copy(low).lerp(rock, Math.min(1, y / max * 1.6)); if (!hill && max > 45 && y > max * (.66 + r() * .12)) c.copy(snow); col.push(c.r, c.g, c.b); }
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < N - 1; i++) { const a = j * N + i, b = a + 1, d = a + N, e = d + 1; ix.push(a, d, b, b, d, e); }
  let g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(ix); g = g.toNonIndexed(); g.computeVertexNormals();
  const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true, side: T.DoubleSide })); m.userData.own = true; const w = new T.Group(); w.add(m); return w;
}

// Grass blades, reeds at the water's edge, pebbles: only on the ground they belong to and not under things
export async function scatter(st, S, model, place, back) {
  const { byId } = await import('./catalog.js');
  const sc = st.scene, r = rng(23), blocks = [...st.items.values()].filter(g => !g.userData.many).map(g => { const b = st.boxOf(g); return b.max.y > .02 && b.min.z > -120 && !g.userData.rig ? b : null; }).filter(Boolean), clear = (x, z, m = .05) => !blocks.some(b => x > b.min.x - m && x < b.max.x + m && z > b.min.z - m && z < b.max.z + m), M = new T.Matrix4(), q = new T.Quaternion(), up = V(0, 1, 0);
  const green = place === 'grass' || S.regions.some(x => x.k === 'grass'), snowy = place === 'snow';
  if (green) {
    const N = 26000, g = new T.BufferGeometry(), p = [], n = []; for (let i = 0; i < 6; i++) { const a = i * 1.05 + .3, x = Math.cos(a) * .05, z = Math.sin(a) * .05, w = .009, h = .6 + .4 * ((i * 7) % 5) / 4, lx = Math.cos(a) * .1 * h, lz = Math.sin(a) * .1 * h; p.push(x - w * Math.sin(a), 0, z + w * Math.cos(a), x + w * Math.sin(a), 0, z - w * Math.cos(a), x + lx, h, z + lz); for (let j = 0; j < 3; j++) n.push(0, 1, 0); }
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); const gm = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1, side: T.DoubleSide, envMapIntensity: .3 }); gm.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);vec3 nonPerturbedNormal = normal;'); }; // lit from above on both faces
    const m = new T.InstancedMesh(g, gm, N), c = new T.Color(); let k = 0; const near = Math.max(.6, S.eye * .5), far = Math.max(26, Math.min(80, S.eye * 9 + st.mid));
    for (let i = 0; i < N * 3 && k < N; i++) { const d = near + (far - near) * Math.pow(r(), 1.35), a = (r() - .5) * 2.1, x = Math.sin(a) * d, z = -Math.cos(a) * d; if (st.kindAt(x, z) !== 'grass' || !clear(x, z)) continue; const s = (.05 + .1 * r() * r()) * (1 + d / far); q.setFromAxisAngle(up, r() * 6.3); M.compose(V(x, 0, z), q, V(1 + d / far * 1.5, s, 1 + d / far * 1.5)); m.setMatrixAt(k, M); c.setHSL(.2 + r() * .055, .34 + r() * .12, .17 + r() * .1); m.setColorAt(k++, c); }
    m.count = k; m.receiveShadow = true; m.castShadow = false; m.frustumCulled = false; m.userData.cover = true; st.own(m); sc.add(m);
  }
  const put = async (id, list, tall) => { if (!list.length || !byId[id]) return; let g; const scale = tall / byId[id].h; /* tall: metres */ try { g = await model(id); } catch { return; } g.updateMatrixWorld(true); g.traverse(o => { if (!o.isMesh) return; const m = new T.InstancedMesh(o.geometry, o.material, list.length); list.forEach(([x, z, s, a], i) => { q.setFromAxisAngle(up, a); m.setMatrixAt(i, M.compose(V(x, 0, z), q, V(s * scale, s * scale, s * scale)).multiply(o.matrixWorld)); }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.userData.mat = m.material; m.userData.cover = true; sc.add(m); }); };
  const spots = (n, ok, near = 2, far = 40) => { const a = []; for (let i = 0; i < 9000 && a.length < n; i++) { const d = near + (far - near) * Math.pow(r(), 1.3), t = (r() - .5) * 1.7, x = Math.sin(t) * d, z = -Math.cos(t) * d; if (ok(x, z) && clear(x, z, .5) && !S.objs.some(o => o.kind === 'c' && Math.hypot(o.x - x, -o.depth - z) < 1.1)) a.push([x, z, .7 + r() * .6, r() * 6.3]); } return a; };
  const wet = k => k === 'water' || k === 'river', shore = (x, z, e = .55) => !wet(st.kindAt(x, z)) && [[e, 0], [-e, 0], [0, e], [0, -e]].some(([a, b]) => wet(st.kindAt(x + a, z + b))), far = Math.max(22, S.eye * 6 + st.mid);
  const jobs = []; if (S.regions.some(x => wet(x.k))) { if (green) jobs.push(put('river-reed-cluster', spots(16, (x, z) => shore(x, z) && Math.sin(x * .7 + z * .5) > .2, 2.5, far), 1.2)); jobs.push(put('small-rock', spots(30, (x, z) => shore(x, z, .35), 2, far), .2), put('landscape-pebble', spots(40, (x, z) => shore(x, z, .8), 2, far), .09)); if (green && !snowy) jobs.push(put('lily-pads', spots(5, (x, z) => wet(st.kindAt(x, z)) && shore(x + 1.4, z, 1.4), 3, far), .16)); }
  if (green) jobs.push(put('wildflower', spots(16, (x, z) => st.kindAt(x, z) === 'grass' && Math.sin(x * 1.1) * Math.cos(z * .9) > .45, 2.5, far * .8), .3));
  const ring = (n, a, b, wide = 1.25) => Array.from({ length: n }, () => { const d = a + (b - a) * r(), t = (r() - .5) * 2 * wide; return [Math.sin(t) * d, -Math.cos(t) * d, .75 + r() * .6, r() * 6.3]; }).filter(([x, z]) => !wet(st.kindAt(x, z)) && st.kindAt(x, z) !== 'road' && clear(x, z, 3));
  const deep = Math.max(45, Math.min(160, ...S.objs.filter(o => o.kind === 'b').map(o => o.depth + 25))) ;
  if (back === 'trees') jobs.push(put('pine-tree', ring(70, deep, deep + 90), 13), put('broadleaf-oak', ring(55, deep, deep + 70), 10));
  if (back === 'city') { const wall = ring(16, deep + 30, deep + 130).map(a => [...a.slice(0, 3), Math.round(a[3])]); jobs.push(...['monolith-office-tower', 'prewar-apartment-house', 'art-deco-setback-tower', 'office-tower'].map((id, i) => put(id, wall.filter((_, j) => j % 4 === i), byId[id]?.h || 1))); }
  if (back === 'hills') { const pts = []; for (let i = 0; i <= 60; i++) pts.push(-900 + i * 55, S.hy - 34 - 26 * Math.sin(i * .5) - 18 * Math.sin(i * 1.31 + 1)); const g = ridge({ strokes: [{ p: pts }], x0: -900, x1: 2400, w: 3300, y1: S.hy, read: { words: 'hills' } }, S); g.traverse(o => { if (o.isMesh) st.own(o); }); sc.add(g); }
  await Promise.all(jobs);
}
export function room(st, S, night) {
  if (S.room) return walled(st, S, night);
  let far = st.wallAt(S), wide = 3; for (const o of st.items.values()) { const b = st.boxOf(o); if (b.min.z > -40) { wide = Math.max(wide, Math.abs(b.min.x), Math.abs(b.max.x)); } }
  wide = Math.max(wide + .6, far * .5); const h = Math.max(3, S.eye + 1.2), m = new T.MeshStandardMaterial({ color: 0xd3c6b2, roughness: 1 }), low = new T.MeshStandardMaterial({ color: 0x7f8f86, roughness: .9 }), trim = new T.MeshStandardMaterial({ color: 0xefe9dd, roughness: .8 }), sc = st.scene;
  const wall = (w, x, z, r) => { const o = st.own(new T.Mesh(new T.PlaneGeometry(w, h), m)); o.position.set(x, h / 2, z); o.rotation.y = r; o.receiveShadow = true; o.userData.wall = true; sc.add(o); const d = st.own(new T.Mesh(new T.PlaneGeometry(w, .95), low)); d.position.set(x + Math.sin(r) * .012, .475, z + Math.cos(r) * .012); d.rotation.y = r; d.receiveShadow = true; d.userData.wall = true; sc.add(d); for (const [y, t] of [[.07, .14], [.95, .06], [h - .05, .1]]) { const s = st.own(new T.Mesh(new T.BoxGeometry(w, t, .04), trim)); s.position.set(x, y, z); s.rotation.y = r; s.userData.wall = true; sc.add(s); } };
  wall(wide * 2, 0, -far, 0); wall(far + 4, -wide, -far / 2 + 2, Math.PI / 2); wall(far + 4, wide, -far / 2 + 2, -Math.PI / 2);
  const c = st.own(new T.Mesh(new T.PlaneGeometry(wide * 2, far + 8), new T.MeshStandardMaterial({ color: 0xe9e2d4, roughness: 1 }))); c.rotation.x = Math.PI / 2; c.position.set(0, h, -far / 2 + 4); c.userData.wall = c.userData.ceiling = true; sc.add(c);
  for (const [x, z] of [[-wide * .4, -far * .35], [wide * .4, -far * .7]]) { const l = new T.PointLight(0xffd9a0, night ? 7 : 8, 0, 1.7); l.position.set(x, h * .74, z); sc.add(l); }
}

const words = S => ' ' + [...(S.sp.room || []), ...(S.sp.floor || [])].map(d => d.read.words).join(' ') + ' ';
const paint = S => (/ (cell|prison|jail|dungeon|basement|warehouse|garage|alley|bunker) /.test(words(S)) ? [0x8f8d86, 0x7c7a74, 0x9a9890] : / (hospital|clinic|lab|ward|bathroom) /.test(words(S)) || S.objs.some(o => /hospital|patient-|ward-nurse|surgical|vital|iv-drip|examination|doctor|nurse/.test(o.read.id || '')) ? [0xdde6e4, 0x9dbab8, 0xf1f4f3] : S.objs.some(o => /cell|manacle|torture/.test(o.read.id || '')) ? [0x8f8d86, 0x6f6d68, 0x9a9890] : [0xd3c6b2, 0x7f8f86, 0xefe9dd]);
// A room built from the walls that were drawn, with real openings where the doorways are
function walled(st, S, night) {
  const [c1, c2, c3] = paint(S), sc = st.scene, rays = !!S.sp.rays, ws = S.room.walls, std = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .95, ...o }), m = std(c1, { shadowSide: T.DoubleSide }), low = std(c2), trim = std(c3), low0 = rays ? .35 : 1;
  const see = [150, 450, 800, 1150, 1450].map(x => S.room.at(x, 4)).filter(Boolean).map(p => p.y), h = S.room.tall && S.eye < S.room.tall - .2 ? S.room.tall : Math.max(2.8, Math.min(9, Math.max(0, ...see) + .4)), open = !(S.room.tall && h === S.room.tall) && (h > 3.4 || S.eye > 2.6);
  for (const w of ws) {
    const sg = -w.u[1] * w.n[0] + w.u[0] * w.n[1] > 0 ? 1 : -1, g = new T.Group(), a = sg > 0 ? w.a : -w.b, b = sg > 0 ? w.b : -w.a, gaps = w.doors.map(d => (sg > 0 ? [d.t0, d.t1, d.h] : [-d.t1, -d.t0, d.h])).sort((p, q) => p[0] - q[0]);
    const add = (geo, mt, x, y, z, solid) => { const o = st.own(new T.Mesh(geo, mt)); o.position.set(x, y, z); o.receiveShadow = true; o.castShadow = !!solid; o.userData.wall = true; g.add(o); return o; };
    const sh = new T.Shape(); sh.moveTo(a, 0); for (const [x0, x1, t] of gaps) { sh.lineTo(x0, 0); sh.lineTo(x0, t); sh.lineTo(x1, t); sh.lineTo(x1, 0); } sh.lineTo(b, 0); sh.lineTo(b, h); sh.lineTo(a, h); add(new T.ShapeGeometry(sh), m, 0, 0, 0, true);
    let x = a; for (const [x0, x1] of [...gaps, [b, b]]) { const l = x0 - x; if (l > .05) { add(new T.PlaneGeometry(l, .95), low, x + l / 2, .475, .012); for (const [y, t] of [[.07, .14], [.95, .06]]) add(new T.BoxGeometry(l, t, .04), trim, x + l / 2, y, 0); } x = x1; } if (!open) add(new T.BoxGeometry(b - a, .1, .04), trim, (a + b) / 2, h - .05, 0);
    for (const [x0, x1, t] of gaps) { const c = (x0 + x1) / 2; for (const q of [x0 - .04, x1 + .04]) add(new T.BoxGeometry(.1, t + .1, .16), trim, q, (t + .1) / 2, 0, true); add(new T.BoxGeometry(x1 - x0 + .18, .1, .16), trim, c, t + .05, 0, true); // frame, then what is beyond the doorway
      const far = add(new T.PlaneGeometry(14, 5), rays ? new T.MeshBasicMaterial({ color: new T.Color(0xfff0cc).multiplyScalar(2.6) }) : std(new T.Color(c1).multiplyScalar(.8)), c, 2.5, -2.6); far.userData.flat = rays; if (!rays) { const l = new T.PointLight(0xffe2b8, 9, 9, 1.7); l.position.set(c, 2.1, -1.3); g.add(l); } }
    g.position.set(w.p[0], 0, w.p[1]); g.rotation.y = Math.atan2(w.n[0], w.n[1]); sc.add(g);
  }
  const k = ws[0], c = ws.length > 1 ? [k.p[0] + (ws[0].n[0] + ws[1].n[0]) * 2.6, k.p[1] + (ws[0].n[1] + ws[1].n[1]) * 2.6] : [k.p[0] + k.n[0] * 3, k.p[1] + k.n[1] * 3]; for (const [dx, dz] of [[-1.6, .8], [1.8, 1.6]]) { const l = new T.PointLight(c1 === 0xdde6e4 ? 0xf1f7ff : 0xffdfb0, (night ? 8 : 11) * low0, 0, 1.7); l.position.set(c[0] + dx, 2.5, c[1] + dz); sc.add(l); }
  if (!open) { const q = st.own(new T.Mesh(new T.PlaneGeometry(40, 40), std(c3))); q.rotation.x = Math.PI / 2; q.position.set(0, h, k.p[1]); q.userData.wall = true; sc.add(q); }
  if (rays) { st.ambient *= .5; st.hemi.intensity = st.ambient; st.sun.intensity *= .3; sc.environmentIntensity *= .6; }
}

// Shafts of light. From a doorway they light the room and throw shadows; anywhere else they hang in the air where they were drawn
export function beams(st, S) {
  const sc = st.scene, tone = new T.Color(S.sp.rays.some(d => /moon|cold|blue/.test(d.read.words)) ? 0xbfd4ff : 0xffe3a6), doors = (S.room?.walls || []).flatMap(w => w.doors.map(d => { const t = (d.t0 + d.t1) / 2; return { w, d, x: w.p[0] + w.u[0] * t, z: w.p[1] + w.u[1] * t }; }));
  const sheet = (pts, al, ix, k) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pts.flat(), 3)); g.setAttribute('color', new T.Float32BufferAttribute(al.flatMap(a => [tone.r * a, tone.g * a, tone.b * a]), 3)); g.setIndex(ix); const m = st.own(new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: k, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }))); m.userData.flat = true; m.renderOrder = 30; m.frustumCulled = false; m.castShadow = false; sc.add(m); };
  const all = S.sp.rays.flatMap(d => d.strokes.map(s => { const p = []; for (let i = 0; i < s.p.length; i += 2) p.push([s.p[i], s.p[i + 1]]); return p; })).filter(p => p.length > 1), floor = all.flat().filter(p => p[1] > S.hy + 40).map(([x, y]) => S.ground(x, y));
  const door = doors.map(d => [Math.min(...floor.map(p => Math.hypot(p.x - d.x, p.z - d.z))), d]).sort((a, b) => a[0] - b[0])[0];
  if (door && door[0] < 3) {
    const { w, d, x, z } = door[1], end = floor.toSorted((a, b) => Math.hypot(b.x - x, b.z - z) - Math.hypot(a.x - x, a.z - z)).slice(0, 5), ex = end.reduce((s, p) => s + p.x / end.length, 0) - x, ez = end.reduce((s, p) => s + p.z / end.length, 0) - z, L = Math.max(2, Math.min(9, Math.hypot(ex, ez))), ux = ex / Math.hypot(ex, ez), uz = ez / Math.hypot(ex, ez), k = 6;
    const l = new T.SpotLight(tone, 900, 0, .5, .25, 1.9); l.position.set(x - ux * k, d.h * (1 + k / L), z - uz * k); l.target.position.set(x + ux * L * .3, 0, z + uz * L * .3); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.camera.near = 1; l.shadow.camera.far = 40; l.shadow.bias = -.0006; l.shadow.normalBias = .02; sc.add(l, l.target);
    const N = 18; for (let i = 0; i < N; i++) { const t = d.t0 + (d.t1 - d.t0) * (i + .5) / N, px = w.p[0] + w.u[0] * t, pz = w.p[1] + w.u[1] * t; sheet([[px, .02, pz], [px, d.h, pz], [px + ux * L * .5, .02, pz + uz * L * .5], [px + ux * L * .5, d.h * .5, pz + uz * L * .5], [px + ux * L, .02, pz + uz * L]], [.8, 1, .35, .45, 0], [0, 1, 2, 2, 1, 3, 2, 3, 4], .075); }
    return;
  }
  const lines = all.filter(p => Math.hypot(p[0][0] - p.at(-1)[0], p[0][1] - p.at(-1)[1]) > 60).map(p => (p[0][1] < p.at(-1)[1] ? [p[0], p.at(-1)] : [p.at(-1), p[0]])).sort((a, b) => a[1][0] - b[1][0]); if (!lines.length) return;
  const depth = Math.max(1.5, st.mid * .95), at = ([x, y]) => { const p = S.at(x, y, depth); return [p.x, p.y, p.z]; }, pairs = lines.length > 1 ? lines.slice(1).map((l, i) => [lines[i], l]) : [[lines[0].map(([x, y]) => [x - 26, y]), lines[0].map(([x, y]) => [x + 26, y])]];
  for (const [a, b] of pairs) { const n = 9; for (let j = 0; j < 3; j++) { const off = (j - 1) * .25, pts = [], al = [], ix = []; for (let i = 0; i <= n; i++) { const t = i / n, mix = (p, q) => p.map((v, m) => v + (q[m] - v) * t), p = at(mix(a[0], b[0])), q = at(mix(a[1], b[1])), e = Math.sin(Math.PI * t); p[2] += off; q[2] += off; pts.push(p, q); al.push(e, e * .12); if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1); } sheet(pts, al, ix, .22); } }
}

// Blood, spills and puddles: a flat pool on the floor under the lines that were drawn
export function pools(st, S) {
  for (const k of ['blood', 'puddle']) for (const d of S.sp[k] || []) { const p = []; for (const s of d.strokes) for (let i = 0; i < s.p.length; i += 8) if (s.p[i + 1] > S.hy + 12) { const g = S.ground(s.p[i], s.p[i + 1]); p.push([g.x, g.z]); } if (p.length < 3) continue;
    const c = p.reduce((a, q) => [a[0] + q[0] / p.length, a[1] + q[1] / p.length], [0, 0]), n = 40, r = Array.from({ length: n }, (_, i) => { const a = i / n * 6.2832; return Math.max(.12, ...p.map(q => (q[0] - c[0]) * Math.cos(a) + (q[1] - c[1]) * Math.sin(a))); }), sh = new T.Shape(r.map((v, i) => { const a = i / n * 6.2832, w = v * (.88 + .1 * Math.sin(i * 2.1) * Math.sin(i * .7)); return new T.Vector2(c[0] + Math.cos(a) * w, -(c[1] + Math.sin(a) * w)); }));
    const m = st.own(new T.Mesh(new T.ShapeGeometry(sh), new T.MeshStandardMaterial({ color: k === 'blood' ? 0x5c0508 : 0x4a565c, roughness: .08, metalness: k === 'blood' ? 0 : .35, polygonOffset: true, polygonOffsetFactor: -4 }))); m.rotation.x = -Math.PI / 2; m.position.y = .006; m.receiveShadow = true; m.userData.flat = true; st.scene.add(m); }
}
