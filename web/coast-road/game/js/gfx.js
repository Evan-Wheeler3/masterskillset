// Draws the world: light and sky, the streamed land, traffic, the rider and the camera.
import * as T from '../lib/three.module.js';
import { noise, hash, roadX, roadDX, roadY, place, height, FINISH, W } from './world.js';
import { createPost } from './post.js';
import { CARS, crown } from './sim.js';
import { createFx } from './fx.js';
import { createStream } from './stream.js';
import { createLand } from './land.js';
import { createNature } from './nature.js';
import { createCity, CITY } from './city.js';
import { createRig } from './rig.js';
import { LOOKS, GROUNDS } from './looks.js';

const NL = 12, NC = 6;
const TINTS = [[.075, .092, .11], [.50, .50, .48], [.028, .052, .10], [.17, .022, .02], [.26, .27, .27]];
// uS0: where the sun sits in the picture, its compass direction, horizon stretch, greying   uS2: contrast, brightness, glow, haze
const SKY = `uniform sampler2D tS;uniform vec3 uSun,uTint,uGlow,uHaze;uniform vec4 uS0,uS2;uniform float uMoon;
vec3 skyL(vec3 d,float lod){float el=asin(clamp(d.y,-1.,1.)),e=max(el,.004);e=e*mix(1.,1.72-.72*smoothstep(0.,1.5,e),uS0.z);float U=uS0.x+(atan(d.x,-d.z)-uS0.y)/6.2831853;
 vec3 c=textureLod(tS,vec2(U,clamp(e/1.5707963,.002,.998)),lod).rgb;c*=c*6.;float l=dot(c,vec3(.3,.6,.1));c=mix(c,vec3(l)*uTint,uS0.w);c=pow(max(c,0.)/1.4,vec3(uS2.x))*1.4*uS2.y;
 float m=max(dot(d,uSun),0.),hz=exp(-max(el,0.)*7.);c*=1.+uGlow*uS2.z*(1.5*pow(m,60.)+.85*pow(m,9.)*(.35+.65*hz));c+=uHaze*hz*pow(m,5.)*uS2.w;if(uMoon>0.)c+=vec3(.85,.92,1.)*(smoothstep(.99984,.99990,m)*2.6+.10*pow(m,900.)+.03*pow(m,60.));return c;}\n`;
const CLOUD = `uniform sampler2D tN;float cmask(vec3 p){return smoothstep(.505,.62,texture2D(tN,(p.xz+uSun.xz*((1100.-p.y)/uSun.y))/2600.).r);}\n`;

export async function createGfx(canvas, files, fetchFile, progress) {
  const R = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  R.toneMapping = T.NoToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.setClearColor(0, 1); R.info.autoReset = false;
  // glancing highlights come from the sky reflections, so the shadowed key light only adds diffuse light
  const S = new T.Scene(), C = new T.PerspectiveCamera(80, 1, .15, 30000);
  const rest = async (p, t) => { progress(p, t); await new Promise(r => setTimeout(r)); };
  // ---------- pictures. The road and the sky are always there; the rest are fetched when a setting needs them
  const TX = {}, always = ['road_d', 'road_n', 'road_r', 'sand_d', 'sand_n', 'trail_d', 'grass_d', 'rock_d', 'rock_n'];
  const tex = async name => {
    if (TX[name]) return TX[name]; const path = 't/' + name + (name === 'plants' ? '.webp' : '.jpg'), blob = files[path] || await fetchFile(path); if (TX[name]) return TX[name];
    const im = await createImageBitmap(blob, { imageOrientation: 'flipY', colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), t = new T.Texture(im), sky = name === 'sky' || name.startsWith('s_');
    t.flipY = false; t.wrapS = T.RepeatWrapping; t.wrapT = sky || name === 'plants' ? T.ClampToEdgeWrapping : T.RepeatWrapping; t.anisotropy = name.startsWith('road') ? 16 : name.startsWith('k_') ? 8 : name === 'plants' ? 2 : 6;
    if (name.endsWith('_d')) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return TX[name] = t;
  };
  const drop = keep => { for (const n in TX) if (!keep.has(n)) { TX[n].dispose(); TX[n].image.close?.(); delete TX[n]; delete files['t/' + n + (n === 'plants' ? '.webp' : '.jpg')]; } };
  await Promise.all(always.map(tex));
  const NT = (() => {
    const n = 512, a = new Uint8Array(n * n * 4), f = (x, y, p, o) => { let s = 0, A = .5, q = p; for (let i = 0; i < o; i++) { const X = x * q, Y = y * q, a = Math.floor(X), b = Math.floor(Y); let u = X - a, v = Y - b; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const m = (i, j) => hash((i % q) + q * 13, (j % q) + q * 31), c = m(a, b), d = m(a + 1, b), e = m(a, b + 1), g = m(a + 1, b + 1); s += A * (c + (d - c) * u + (e - c) * v + (c - d - e + g) * u * v); A *= .5; q *= 2; } return s; };
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) a.set([f(x / n, y / n, 4, 6) * 255, f(x / n + .37, y / n + .11, 8, 5) * 255, f(x / n + .7, y / n + .6, 32, 4) * 255, 255], (y * n + x) * 4);
    const t = new T.DataTexture(a, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
  })();
  const V = (...a) => ({ value: a.length === 3 ? new T.Vector3(...a) : a.length === 4 ? new T.Vector4(...a) : a[0] });
  const uCar = { value: Array.from({ length: NC }, () => new T.Vector4(0, -1e4, 2, 0)) }, uHz = { value: Array.from({ length: 8 }, () => new T.Vector4()) }, uMe = V(0, -1e4, 0), uTime = V(0), uPx = V(.001), SUN = new T.Vector3(0, 1, 0);
  const U = { tN: V(NT), tS: V(null), uSun: { value: SUN }, uTint: V(1, 1, 1), uGlow: V(1, 1, 1), uHaze: V(1, 1, 1), uS0: V(0, 0, 0, 0), uS2: V(1, 1, 1, 1), uMoon: V(0), uEnvG: V(.1, .1, .09),
    tG: V(TX.grass_d), tK: V(TX.rock_d), tKn: V(TX.rock_n), tSd: V(TX.sand_d), tSn: V(TX.sand_n), tT: V(TX.trail_d), tA: V(TX.road_d), tAn: V(TX.road_n), tAr: V(TX.road_r), uCar, uHz, uMe, uTime,
    uGp: V(0, 0, 0, 0), uWx: V(0, 0, 9, 6), uGd: V(1, 1, 1), uG2: V(1, 1, 1), uRk: V(1, 1, 1), uWarm: V(0, 0, 0), uWarmK: V(1), uBank: V(1, 1, 1), uDirt: V(1, 1, 1), uTree: V(0, 0, 0), uTreeC: V(1, 1, 1), uSunC: V(0, 0, 0), uLampC: V(0, 0, 0), uSea: V(1), uBl: V(1), uEnd: V(1200), uShade: V(0), uExtra: V(0), uSeaC: V(.018, .04, .046), uFoamC: V(.52, .55, .57), uDry: V(1, 1, 1), uGreen: V(1), uStone: V(1, 1, 1),
    uFogA: V(0, 0, 0), uFogB: V(0, 0, 0), uFogL: V(0, 0, 0), uFogLK: V(.58), uFog: V(1, 1, 1, 0), uFogY: V(0), uRays: V(1), uExp: V(1), uSat: V(1), uCamV: V(0, 0, 0) };
  const LAMP = ['opaque_fragment', 'if(uLampC.x>0.){vec3 pw=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz,nw=(vec4(normal,0.)*viewMatrix).xyz;outgoingLight+=diffuseColor.rgb*uLampC*(.45+.55*cos(pw.z*.34907))*(.35+.9*max(nw.y,0.))*1.5;}\n#include <opaque_fragment>'];
  const patch = (m, vHead, vBody, fHead, reps) => { const id = vHead + fHead + reps.join(); m.customProgramCacheKey = () => id; m.onBeforeCompile = s => { Object.assign(s.uniforms, U, m.userData.u || {}); s.vertexShader = vHead + '\n' + (vHead.includes('uTw') ? s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal=tw(uv.x)*objectNormal;') : s.vertexShader).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vBody); let f = s.fragmentShader; for (const [a, b] of reps) f = f.replace('#include <' + a + '>', b); s.fragmentShader = fHead + '\n' + f; }; return m; };

  // sky and reflections
  const skyFS = 'varying vec3 p;' + SKY, sphere = new T.SphereGeometry(10, 48, 24);
  const dome = new T.Mesh(sphere, new T.ShaderMaterial({ uniforms: U, side: T.BackSide, depthWrite: false, vertexShader: 'varying vec3 p;void main(){p=position;vec4 q=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=q.xyww;}', fragmentShader: skyFS + 'void main(){gl_FragColor=vec4(skyL(normalize(p),0.),1.);}' })); dome.frustumCulled = false; dome.renderOrder = 10; S.add(dome);
  const envS = new T.Scene(), pm = new T.PMREMGenerator(R); let envT = null; envS.add(new T.Mesh(sphere, new T.ShaderMaterial({ uniforms: U, side: T.BackSide, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: skyFS + 'uniform vec3 uEnvG;void main(){vec3 d=normalize(p);vec3 c=skyL(d,3.);if(d.y<0.)c=mix(c,uEnvG,smoothstep(0.,-.12,d.y));gl_FragColor=vec4(c,1.);}' })));
  const key = new T.DirectionalLight(0xffffff, .75); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 160 }); key.shadow.bias = -.0006; key.shadow.normalBias = .03; key.shadow.radius = 5; S.add(key, key.target);
  // the rider's lamp, only in the scene after dark
  const lamp = new T.SpotLight(0xfff0d8, 0, 120, .95, 1, .9);

  await rest(.72, 'Raising the mountains');
  // ---------- models baked to vertex colours
  const geo = (name, half) => { const b = files['m/' + name + '.bin'], [nv, ni] = new Uint32Array(b, 0, 2), g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Int16Array(b, 8, nv * 4), 4, true)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(b, 8 + nv * 8, nv * 4), 4, true)); g.setAttribute('aC', new T.BufferAttribute(new Uint8Array(b, 8 + nv * 12, nv * 4), 4, true)); g.setAttribute('aM', new T.BufferAttribute(new Uint8Array(b, 8 + nv * 16, nv * 4), 4, true)); let ix = new Uint32Array(b, 8 + nv * 20, ni); if (half) { const P = g.attributes.position, o = []; for (let i = 0; i < ni; i += 3) if (Math.sign(P.getX(ix[i]) + P.getX(ix[i + 1]) + P.getX(ix[i + 2])) === half) o.push(ix[i], ix[i + 1], ix[i + 2]); ix = new Uint32Array(o); } g.setIndex(new T.BufferAttribute(ix, 1)); g.boundingSphere = new T.Sphere(new T.Vector3(), 1.3); return g; };
  const bakedV = 'attribute vec4 aC,aM;varying vec3 vC,vM,vO,vNo;', bakedB = 'vC=aC.rgb*aC.rgb;vM=aM.rgb;vO=position;vNo=normal;';
  const carM = (base, tint) => { const m = new T.MeshStandardMaterial({ side: T.DoubleSide }); m.userData.u = { uB: { value: new T.Vector3(...base) }, uT: { value: new T.Vector3(...tint) } }; return patch(m, bakedV, bakedB, 'varying vec3 vC,vM,vO;uniform vec3 uB,uT,uLampC;float pm;', [['map_fragment', 'pm=(1.-smoothstep(.05,.13,distance(vC,uB)))*step(.5,vM.y+(uB.r>.5?1.:0.))*step(vM.z,.5);diffuseColor.rgb=vM.z>.5?vec3(.012):mix(vC,uT,pm);'], ['roughnessmap_fragment', 'float roughnessFactor=vM.z>.5?.06:mix(clamp(vM.x,.18,1.),.30,pm);'], ['metalnessmap_fragment', 'float metalnessFactor=mix(vM.y,.35,pm);'], LAMP]); };
  const shadowM = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  // drawn into the shadow map and nowhere else
  const only = new Map(), ghost = g => { let o = only.get(g); if (!o) { o = new T.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(g.index); o.boundingSphere = g.boundingSphere; o.setDrawRange(0, 0); only.set(g, o); } return o; };
  const shadowOnly = o => { o.geometry = ghost(o.geometry); o.onBeforeShadow = () => o.geometry.setDrawRange(0, Infinity); o.onAfterShadow = () => o.geometry.setDrawRange(0, 0); return o; };
  const stream = createStream(), kit = { S, U, patch, stream, geo, TX, uPx, shadowOnly, shadowM, CLOUD, SKY, NC, CITY, ground: GROUNDS.coast };
  const land = createLand(kit), nature = createNature(kit), city = createCity(kit);

  // ---------- rain, snow and drifting dust: a box of flecks that moves with the camera
  const weather = (() => { const N = 1500, g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(1, 1), a = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) a[i] = Math.random(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('aS', new T.InstancedBufferAttribute(a, 4)); const u = { uTime, uCamV: U.uCamV, uKind: V(0), uCol: V(1, 1, 1), uBox: V(26), uA: V(1) };
    const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, side: T.DoubleSide, transparent: true, depthWrite: false, vertexShader: `attribute vec4 aS;uniform float uTime,uKind,uBox;uniform vec3 uCamV;varying vec2 q;varying float f;void main(){q=position.xy*2.;vec3 v=uKind<.5?vec3(-1.2,-9.5,.6):uKind<1.5?vec3(-1.1+sin(aS.w*40.)*.6,-1.5-aS.w*.7,.5+cos(aS.w*31.)*.6):vec3(-4.-aS.w*3.,.15*sin(uTime+aS.w*30.),1.5);
      vec3 p=mod(aS.xyz*uBox+v*uTime-cameraPosition,uBox)-uBox*.5;p.z-=uBox*.28;if(uKind>.5&&uKind<1.5)p+=vec3(sin(uTime*1.7+aS.w*60.),0.,cos(uTime*1.3+aS.w*50.))*.12;float d=length(p);f=smoothstep(uBox*.5,uBox*.30,abs(p.x))*smoothstep(uBox*.5,uBox*.34,abs(p.y))*smoothstep(.5,1.4,d);
      vec3 w=p+cameraPosition;vec4 c=viewMatrix*vec4(w,1.);vec3 r=(viewMatrix*vec4((v-uCamV)*(uKind<.5?.026:.012),0.)).xyz;float s=uKind<.5?.0055+.0011*d:uKind<1.5?.008+.010*aS.w+.0009*d:.003+.0009*d;vec2 l=r.xy/(length(r.xy)+1e-4);if(length(r.xy)<s)r=vec3(l*s,0.);c.xyz+=r*position.y+vec3(-l.y,l.x,0.)*position.x*s;gl_Position=projectionMatrix*c;}`,
      fragmentShader: 'varying vec2 q;varying float f;uniform vec3 uCol;uniform float uA,uKind;void main(){float k=(1.-smoothstep(.2,1.,abs(q.x)))*(1.-smoothstep(uKind<.5?.5:.3,1.,abs(q.y)))*f*uA;gl_FragColor=vec4(uCol,k);}' })); m.frustumCulled = false; m.visible = false; m.renderOrder = 21; S.add(m);
    return { m, u, set(L) { const kind = L.rain ? 0 : L.snow ? 1 : L.dust ? 2 : -1; m.visible = kind >= 0; g.instanceCount = kind === 0 ? 1100 : kind === 1 ? Math.min(N, 950 * L.snow) | 0 : 380; u.uKind.value = kind; u.uBox.value = [13, 12, 18][kind] || 12; const b = (L.fogA[0] + L.fogA[1] + L.fogA[2]) / 3; u.uCol.value.set(...(kind === 0 ? [b * 1.5 + .05, b * 1.6 + .05, b * 1.7 + .06] : kind === 1 ? [b * 1.35 + .08, b * 1.35 + .08, b * 1.38 + .09] : [b * 1.8, b * 1.35, b])); u.uA.value = [.42, .85, .35][kind] ?? 0; } }; })();

  // ---------- things in the road: fallen rock and traffic cones (ice is painted into the road itself)
  const OB = new T.Object3D(), hzRock = new T.InstancedMesh(geo('boulder'), nature.rockM, 10), hzCone = (() => {
    const P = [], N = [], C = [], add = (g, col) => { const q = g.toNonIndexed(), p = q.attributes.position, n = q.attributes.normal; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(...col(p.getY(i))); } }, or = [.85, .115, .012], wh = [.72, .72, .70], bk = [.03, .03, .03];
    const seg = [[.03, .115, or], [.22, .083, wh], [.32, .066, or], [.42, .049, wh], [.50, .036, or], [.62, .018, or]]; for (let i = 0; i < 5; i++) { const [y0, r0, c] = seg[i], [y1, r1] = seg[i + 1]; const g = new T.CylinderGeometry(r1, r0, y1 - y0, 18, 1, i < 4); g.translate(0, (y0 + y1) / 2, 0); add(g, () => c); } const b = new T.BoxGeometry(.34, .035, .34); b.translate(0, .018, 0); add(b, () => bk);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); return new T.InstancedMesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: .5 }), 24); })();
  for (const m of [hzRock, hzCone]) { m.count = 0; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; S.add(m); }
  const hazards = (g, dt) => { let a = 0, b = 0, c = 0; for (const h of g.haz) { const ds = h.s - g.s; if (ds < -12 || ds > 300) continue; if (h.t === 'ice') { if (c < 8 && ds < 140) uHz.value[c++].set(h.d, h.s, h.len, h.r); continue; } const m = h.t === 'rock' ? hzRock : hzCone, n = h.t === 'rock' ? a : b; if (n >= m.instanceMatrix.count) continue; let s = h.s, d = h.d, y = h.t === 'rock' ? h.r * .35 : 0, rx = 0, rz = 0; if (h.hit) { h.ht = (h.ht || 0) + dt; const t = Math.min(h.ht, 1.1); s += h.vs * t * .8; d += h.vd * t * .4; y += Math.max(0, h.vh * h.ht - 4.9 * h.ht * h.ht); rx = -Math.min(h.ht * 9, 1.45); rz = h.vd * t; if (h.ht > .5 && h.t === 'cone') y += .1; } const [x, z] = place(s, d); OB.position.set(x, roadY(s) + crown(d) + y, z); OB.rotation.set(rx, h.spin + (h.t === 'rock' ? 0 : -Math.atan(roadDX(s))), rz); OB.scale.setScalar(h.t === 'rock' ? h.r * .8 : 1); OB.updateMatrix(); m.setMatrixAt(n, OB.matrix); if (h.t === 'rock') a++; else b++; } for (; c < 8; c++) uHz.value[c].set(0, 0, 0, 0); hzRock.count = a; hzCone.count = b; hzRock.instanceMatrix.needsUpdate = hzCone.instanceMatrix.needsUpdate = true; };

  // ---------- cars and rider
  const cg = {}, base = { suv: [.43, .43, .42], sedan: [.41, .017, .010], hatch: [.8, .02, .02] }, mats = {};
  for (const k in CARS) { cg[k] = [geo(k + '0'), geo(k + '2'), geo(k + '3')]; { const c = cg[k][0].attributes.aC, n = new Map(); if (k === 'hatch') { for (let i = 0; i < c.count; i += 7) { const q = [c.getX(i), c.getY(i), c.getZ(i)]; if (q[0] > .5 && q[1] < .4) { const s = q.map(v => (v * v).toFixed(3)).join(); n.set(s, (n.get(s) || 0) + 1); } } const best = [...n].sort((a, b) => b[1] - a[1])[0]; if (best) base[k] = best[0].split(',').map(Number); } } mats[k] = TINTS.map(t => carM(base[k], t)); }
  const pool = Array.from({ length: NC }, () => { const g = new T.Group(), a = new T.Mesh(cg.suv[0], mats.suv[0]), b = new T.Mesh(cg.suv[1], mats.suv[0]); const sh = shadowOnly(new T.Mesh(cg.suv[2], shadowM)); sh.castShadow = true; a.receiveShadow = true; g.add(a, b, sh); g.rotation.order = 'YXZ'; a.renderOrder = b.renderOrder = -1; g.visible = false; S.add(g); return { g, a, b, sh }; });
  const lights = { value: Array.from({ length: NL }, () => new T.Vector4()) };
  const LP = { suv: [.70, .86], sedan: [.72, .68, .70, .97], hatch: [.62, .72] };
  const rig = createRig({ patch, LAMP, tex, NT, load: async p => files[p] ||= await fetchFile(p) }); const fx = createFx(NT); S.add(rig.group, fx.mesh);

  const post = createPost(R, SKY, CLOUD, U, lights);
  let tier = 2, view = 0, hPx = 800; const cam = { x: null, roll: 0, look: 0, h: 1.3 }; const Q1 = new T.Quaternion(), v3 = new T.Vector3(), M4 = new T.Matrix4();
  // ---------- choosing a road: its light, ground and weather
  let look = null, G = GROUNDS.coast, theme = '';
  const setLook = async id => {
    const L = look = LOOKS[id]; U.tS.value = await tex(L.sky); const az = Math.PI - L.sun[1]; SUN.setFromSphericalCoords(1, Math.PI / 2 - L.sun[0], az); const v = (u, a) => U[u].value.set(...a), mul = (a, k) => a.map(x => x * k), b = (L.fogA[0] + L.fogA[1] + L.fogA[2]) / 1.145;
    U.uS0.value.set(L.sunU, Math.atan2(SUN.x, -SUN.z), L.stretch, L.desat); U.uS2.value.set(L.pow, L.gain, L.glowK, L.hazeK); v('uTint', L.tint); v('uGlow', L.glow); v('uHaze', L.haze); U.uMoon.value = L.moon;
    v('uFogA', L.fogA); v('uFogB', L.fogB); v('uFogL', L.fogL); U.uFogLK.value = L.fogLK; v('uFog', L.fog); U.uRays.value = L.rays; U.uExp.value = L.exp; U.uSat.value = L.sat; v('uWarm', mul(L.warm, L.warmK)); U.uWarmK.value = L.warmK; U.uExtra.value = L.rain;
    U.uWx.value.set(L.wet, G.tree[3], G.gs, G.ks); v('uLampC', L.lamp); v('uEnvG', G.snow ? mul([.42, .45, .50], b) : mul([.10, .10, .09], b)); v('uSeaC', mul([.018, .040, .046], b)); v('uFoamC', mul([.52, .55, .57], Math.min(1.25, b))); v('uSunC', mul(L.key, L.keyI)); v('uTreeC', theme === 'forest' ? [1.05, 1.18, .78] : theme === 'canyon' ? [1.15, 1.1, .85] : [1, 1, 1]);
    key.color.setRGB(...L.key); key.intensity = L.keyI; S.environmentIntensity = L.env / .95; const t = pm.fromScene(envS, 0, .1, 100); envT?.dispose(); envT = t; S.environment = t.texture;
    if (L.head) { lamp.intensity = L.head * 46; S.add(lamp, lamp.target); } else S.remove(lamp, lamp.target); weather.set(L);
  };
  const setGround = async () => {
    theme = W.theme; G = kit.ground = GROUNDS[theme]; const need = new Set([...always, G.g + '_d', G.k + '_d', G.k + '_n', ...G.tex]); if (theme === 'city') { need.add('pave_d'); need.add('pave_n'); } need.add(LOOKS[look?.id]?.sky); for (const n of rig.uses) need.add(n);
    const list = await Promise.all([G.g + '_d', G.k + '_d', G.k + '_n', ...G.tex].map(tex)); U.tG.value = list[0]; U.tK.value = list[1]; U.tKn.value = list[2]; { const has = n => need.has(n) ? TX[n] : null; nature.plantU.tP.value = has('plants'); nature.barkU.tB.value = has('bark_d'); nature.barkU.tBn.value = has('bark_n'); }
    const v = (u, a) => U[u].value.set(...a); U.uGp.value.set(G.gd[0], G.rk[0], G.strata, G.snow); v('uGd', G.gd.slice(1)); v('uG2', G.g2); v('uRk', G.rk.slice(1)); v('uBank', G.bank); v('uDirt', G.dirt); v('uTree', G.tree.slice(0, 3)); U.uSea.value = W.sea ? 1 : 0; U.uShade.value = { coast: 0, forest: .85, canyon: .7, alpine: .25, city: .5 }[theme]; U.uBl.value = Math.min(1, G.blades); v('uDry', G.kDry); U.uGreen.value = G.kGreen; v('uStone', G.stone); return need;
  };
  const api = {
    R, S, C, post, rig, fx, stage: null, stream, land, nature, U,
    // get a road ready: fetch what it needs, light it, and build everything in view
    async world(lookId, step, from = 0) {
      look = LOOKS[lookId]; const need = await setGround(); await setLook(lookId); need.add(look.sky); drop(need); nature.theme(G); city.on(theme === 'city'); land.theme?.(); U.uEnd.value = FINISH === Infinity ? -1e4 : FINISH; stream.reset(); cam.x = null; await this.build(from, 1e9, step);
    },
    async build(from, reach, step) { let n = 0; const left = () => { let c = 0; for (const l of stream.layers) if (l.on) for (const s of l.slots) if (!s.ready) c++; return c; }, all = Math.max(1, left()); while (stream.work(from, 14, reach)) { step?.(1 - left() / all); await new Promise(r => setTimeout(r)); if (++n > 4000) break; } },
    // true when the road ahead is built far enough to ride
    readyAt(s) { return !stream.next(s, 130); },
    // send every model and grass patch to the graphics chip while loading, so nothing hitches mid-ride
    async warm(step) { const list = []; S.traverse(o => { if (o.isMesh) list.push([o, o.visible, o.frustumCulled, o.count, o.castShadow]); }); const t = new T.WebGLRenderTarget(8, 8, { type: T.HalfFloatType }); const on = pool.map(p => p.g.visible); pool.forEach(p => p.g.visible = true);
      for (const l of list) l[0].visible = false; R.shadowMap.enabled = true; for (let i = 0; i < list.length; i += 60) { const part = list.slice(i, i + 60); for (const [o] of part) { o.visible = true; o.frustumCulled = false; if (o.isInstancedMesh) o.count = Math.min(o.count, 1); } R.setRenderTarget(t); R.render(S, C); for (const l of part) l[0].visible = false; step(i / list.length); await new Promise(r => setTimeout(r)); }
      for (const k in cg) for (const q of cg[k]) { pool[0].a.geometry = q; pool[0].a.visible = true; pool[0].a.frustumCulled = false; for (const m of mats[k].slice(0, 1)) { pool[0].a.material = m; R.render(S, C); } }
      for (const [o, v, f, c] of list) { o.visible = v; o.frustumCulled = f; if (o.isInstancedMesh) o.count = c; } pool.forEach((p, i) => p.g.visible = on[i]); R.setRenderTarget(null); t.dispose(); },
    set tier(t) { tier = t; post.quality([8, 10, 12][t], [4, 5, 7][t]); const q = t === 2 ? 26 : 17; key.shadow.mapSize.setScalar(t === 2 ? 2048 : 1024); Object.assign(key.shadow.camera, { left: -q, right: q, top: q, bottom: -q }); key.shadow.camera.updateProjectionMatrix(); key.shadow.map?.dispose(); key.shadow.map = null; }, get tier() { return tier; },
    // out: size of the canvas itself, which may stay larger than what is drawn
    size(w, h, scale, out = scale) { const a = Math.max(2, Math.round(w * scale)), b = Math.max(2, Math.round(h * scale)), ca = Math.max(2, Math.round(w * out)), cb = Math.max(2, Math.round(h * out)); if (R.domElement.width !== ca || R.domElement.height !== cb) { R.setPixelRatio(1); R.setSize(ca, cb, false); } post.size(a, b, 4); hPx = b; C.aspect = w / h; view = C.aspect < 1 ? 14 : 0; },
    frame(g, dt, time) {
      uTime.value = time; const [x, z] = place(g.s, g.d), y = roadY(g.s) + .055 * (1 - Math.min(1, (g.d / 4.05) ** 2)), hd = -Math.atan(roadDX(g.s)) - g.yaw, slope = Math.atan(roadY(g.s + 1) - roadY(g.s));
      const crash = g.state === 'crash', B = g.body, K = g.board, wob = (g.off ? 1 - g.balance : 0) * (Math.sin(time * 15) + .6 * Math.sin(time * 23.7)) * (crash ? 0 : 1);
      const turn = -Math.sign(g.swing || 1) * Math.min(1, g.slide * 1.05) * 1.36, side = Math.sin(g.time * 47) * Math.sin(g.time * 19) * .035 * g.slide * Math.min(1, g.v / 6), bt = turn + side + wob * .10;
      rig.show(!crash, !(crash && Math.hypot(K.s - B.s, K.d - B.d, K.h - B.h) < .75));
      if (crash) { const [bx, bz] = place(K.s, K.d); rig.group.position.set(bx, roadY(K.s) + K.h - K.r + .05 * Math.abs(Math.sin(K.roll)), bz); rig.group.rotation.set(slope + K.pitch, -Math.atan(roadDX(K.s)) - K.yaw, K.roll); uMe.value.set(K.d, K.h < .5 ? K.s : -1e4, K.yaw); }
      else { rig.group.position.set(x, y + rig.lift, z); rig.group.rotation.set(slope, hd + bt, -g.lean * .38 * (1 - g.slide) + wob * .09); rig.pose(g, wob, api.goofy, dt); uMe.value.set(g.d, g.s, g.yaw - bt); }
      const st = crash ? null : api.stage; if (st) { rig.show(st.feet > .5, true); rig.group.position.y += st.lift; const a = hd + st.side; rig.group.rotation.set(0, hd + st.yaw, 0); Q1.setFromAxisAngle(v3.set(Math.cos(a), 0, -Math.sin(a)), st.roll); rig.group.quaternion.premultiply(Q1); uMe.value.set(g.d, st.lift > .05 ? -1e4 : g.s, g.yaw - st.yaw); }
      // camera: the rider's own eyes. A tuck drops it to knee height and opens the view up
      const f = Math.min(1, g.v / 27), sm = 1 - Math.exp(-dt * 9), ahead = -Math.atan(roadDX(g.s + 9 + g.v * .5)), want = hd + (ahead - hd) * .45; if (cam.x === null || g !== cam.g) { cam.look = want; cam.g = g; cam.h = 1.42; cam.roll = 0; cam.t = 0; }
      const n = (a, b) => (noise(time * a, b) - .5) * 2, sh = (.0035 + .010 * f * f + .008 * g.tuck * f + .05 * g.shake + .012 * g.slide * f) * (dt ? 1 : 0) * (post.calm ? .15 : 1);
      if (!crash) {
        cam.look += (want - cam.look) * (1 - Math.exp(-dt * 6)); cam.roll += (-g.lean * .50 - g.swing * g.slide * .07 - cam.roll) * sm; cam.h += ((1.42 - .62 * g.tuck - .30 * g.slide) - cam.h) * sm; cam.t += (g.tuck - cam.t) * sm; cam.x = 1;
        const back = .90 - .16 * cam.t + .06 * g.slide, off = g.lean * .42 - .02;
        C.position.set(x + Math.sin(hd) * back + Math.cos(hd) * off, y + cam.h - Math.abs(g.lean) * .12 + n(11, 3) * sh * .7 + .035, z + Math.cos(hd) * back - Math.sin(hd) * off);
        C.rotation.set(-.35 + .06 * cam.t - .07 * g.slide + slope * .6 + n(7, 9) * sh * .55, cam.look, cam.roll + n(5, 17) * sh * .7 + wob * .05, 'YXZ');
      } else { // thrown clear: the view turns with the body and settles on its side
        if (cam.crash !== B) { cam.crash = B; const [ax, az] = place(B.s, B.d); cam.from = [C.position.x - ax, C.position.y - roadY(B.s) - B.h, C.position.z - az, C.rotation.x, C.rotation.z]; if (Math.hypot(cam.from[0], cam.from[1], cam.from[2]) > 3) cam.from = [0, 0, 0, 0, 0]; }
        const [bx, bz] = place(B.s, B.d), tame = post.calm ? .25 : 1, T0 = Math.PI * 2, wrap = v => v - Math.round(v / T0) * T0, e = Math.max(0, 1 - g.crashT / .22), k = e * e * (3 - 2 * e), q = cam.from;
        C.position.set(bx + q[0] * k, roadY(B.s) + B.h + q[1] * k, bz + q[2] * k);
        C.rotation.set(q[3] * k + (-.12 + slope * .6) * (1 - k) + (post.calm ? wrap(B.pitch) * tame : B.pitch), cam.look - B.yaw * .6, q[4] * k + (post.calm ? wrap(B.roll) * tame : B.roll) + n(9, 1) * .03 * Math.max(0, 1 - g.crashT * 2), 'YXZ');
      }
      C.fov = Math.min(104, 73 + 9 * f + 9 * cam.t * (.35 + .65 * f) + view); C.updateProjectionMatrix(); C.updateMatrixWorld(); uPx.value = 2 * Math.tan(C.fov * .00873) / hPx;
      if (st) { // the garage: a close look at the board, moved aside to leave room for the parts list
        const a = hd + st.side; v3.set(x + Math.sin(a) * .0, y + st.lift + st.aim, z); C.position.set(v3.x + Math.sin(a) * Math.cos(st.high) * st.dist, v3.y + Math.sin(st.high) * st.dist, v3.z + Math.cos(a) * Math.cos(st.high) * st.dist); C.rotation.order = 'YXZ'; C.lookAt(v3); C.fov = st.fov; const t = Math.tan(st.fov * .00873); C.rotateY(Math.atan(st.ox * t * C.aspect)); C.rotateX(-Math.atan(st.oy * t)); C.updateProjectionMatrix(); C.updateMatrixWorld(); uPx.value = 2 * t / hPx; cam.x = null; U.uExp.value = look.exp * st.glow; } else if (api.lit) { U.uExp.value = look.exp; } api.lit = !!st; if (st) {
      }
      // smoke, dust and sparks
      if (dt) { const r = () => Math.random() - .5, at = (s, d, h) => { const [a, b] = place(s, d); return [a, roadY(s) + h, b]; }, fwd = [Math.sin(-hd), -Math.cos(hd)]; cam.p = (cam.p || 0) + dt;
        const puff = (s, d, h, size, life, dust, al, vy) => { const [a, b, c] = at(s, d, h); fx.puff(a + r() * .1, b, c + r() * .1, fwd[0] * g.v * .35 + r() * .8, vy, fwd[1] * g.v * .35 + r() * .8, size, life, dust ? [.30, .275, .24] : [.42, .43, .45], al); };
        if (!crash && cam.p > .03) { cam.p = 0; if (g.slide > .35 && g.v > 4) for (const e of [-.3, .3]) puff(g.s + e * Math.cos(turn), g.d - e * Math.sin(turn), .24, .22 + .02 * g.v, .8, false, .20 * g.slide * Math.min(1, g.v / 14), .4); if (g.off && g.v > 3) puff(g.s - .2, g.d + r() * .2, .08, .45, .9, true, .35, .6); }
        if (crash && cam.p > .04) { cam.p = 0; for (const b of [B, K]) if (b.touch && Math.hypot(b.vs, b.vd) > 2.5) puff(b.s, b.d, b.h - b.r + .05, b === B ? .5 : .3, 1, true, Math.abs(b.d) > 3.8 ? .45 : .18, .7); }
        for (const e of g.fxq || []) { const [a, b, c] = at(e.s ?? g.s, e.d ?? g.d + .2, e.h ?? .3); if (e.t === 'scrape') for (let i = 0; i < 16; i++) fx.spark(a, b + r() * .2, c, fwd[0] * g.v * (.4 + r() * .5) - Math.cos(hd) * 1.5 + r() * 2, 1 + r() * 3, fwd[1] * g.v * (.4 + r() * .5) + r() * 2); else for (let i = 0; i < Math.min(8, e.f * 2); i++) fx.puff(a + r() * .3, b, c + r() * .3, r() * 3, .8 + r(), r() * 3, .4, 1, [.30, .28, .25], .35); } }
      if (g.fxq) g.fxq.length = 0; fx.update(dt);
      // cars
      let li = 0; lights.value.forEach(l => l.w = 0); const near = [...g.cars].sort((a, b) => Math.abs(a.s - g.s) - Math.abs(b.s - g.s));
      pool.forEach((p, i) => { const c = near[i]; p.g.visible = !!c; if (!c) { uCar.value[i].set(0, -1e4, 2, 0); return; } const L = CARS[c.kind].len, dist = Math.abs(c.s - g.s), [cx, cz] = place(c.s, c.d), hi = dist < [7, 10, 22][tier]; p.a.geometry = cg[c.kind][0]; p.b.geometry = cg[c.kind][dist < [28, 45, 70][tier] ? 1 : 2]; p.sh.geometry = ghost(cg[c.kind][2]); p.sh.visible = dist < 34; p.a.material = p.b.material = mats[c.kind][c.tint]; const sc = L * .75; p.a.scale.setScalar(sc); p.b.scale.setScalar(sc); p.sh.scale.setScalar(sc * .985); p.a.visible = hi; p.b.visible = !hi;
        // stand each car on its wheels: height is read under both axles and both sides
        const ax = CARS[c.kind].axle, wd = CARS[c.kind].w * .4, top = (s, d) => { const [a, b] = place(s, d); return new T.Vector3(a, roadY(s) + crown(d), b); }, fw = top(c.s + c.dir * ax, c.d).sub(top(c.s - c.dir * ax, c.d)).normalize(), rt = top(c.s, c.d - c.dir * wd).sub(top(c.s, c.d + c.dir * wd)).multiplyScalar(1).normalize(), up = new T.Vector3().crossVectors(fw, rt).normalize(); if (up.y < 0) up.negate(); rt.crossVectors(up, fw).normalize();
        const mid = top(c.s + ax, c.d).add(top(c.s - ax, c.d)).multiplyScalar(.5); if (c.hit) { c.hitT = (c.hitT || 0) + dt; const k = Math.exp(-c.hitT * 4); up.addScaledVector(fw, .05 * k * Math.cos(c.hitT * 16)).normalize(); fw.addScaledVector(up, -fw.dot(up)).normalize(); rt.crossVectors(up, fw); } p.g.quaternion.setFromRotationMatrix(M4.makeBasis(rt, up, fw)); p.g.position.copy(mid); p.g.updateMatrixWorld(); uCar.value[i].set(c.d, c.s, L / 2, c.dir);
        if (c.s > g.s - 6) for (const e of [-1, 1]) if (li < NL) { const back = c.dir > 0, q = LP[c.kind]; v3.set(e * (back && q[2] || q[0]), back && q[3] || q[1], back ? -L / 2 - .05 : L / 2 - .22).applyMatrix4(p.g.matrixWorld); lights.value[li++].set(v3.x, v3.y, v3.z, back ? -.55 : 1); } });
      post.lights(li);
      // the land: keep building ahead, and pick how finely each stretch is drawn
      if (dt) stream.work(g.s, tier === 0 ? 1.6 : 2.2); land.update(g.s); nature.update(g.s, tier); hazards(g, dt); U.uFogY.value = theme === 'coast' ? 0 : roadY(g.s + 60) - 62;
      if (look.head) { lamp.position.copy(C.position); lamp.position.y += .12; v3.set(0, .20, -1).applyQuaternion(C.quaternion); lamp.target.position.copy(C.position).addScaledVector(v3, 10); lamp.target.updateMatrixWorld(); }
      if (dt) U.uCamV.value.set(-Math.sin(hd) * g.v, 0, -Math.cos(hd) * g.v);
      const sa = st ? 0 : tier === 2 ? 14 : 9, [tx, tz] = place(g.s + sa, 0); key.target.position.set(tx, roadY(g.s + sa), tz); key.position.copy(key.target.position).addScaledVector(SUN, 80); key.target.updateMatrixWorld();
      R.info.reset(); post.render(S, C, dt, time);
    }
  };
  api.cg = cg; progress(1, 'Ready'); return api;
}