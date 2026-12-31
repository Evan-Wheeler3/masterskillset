// Drawing: shared light, sky, terrain, grass, water and the final picture.
import * as THREE from 'three';
import * as World from './world.js';
import { N, STEP, HALF, clamp, mix, smooth } from './world.js';

export const U = { uTime: { value: 0 }, uSun: { value: new THREE.Vector3(.4, .6, .3) }, uSunCol: { value: new THREE.Color() }, uSkyTop: { value: new THREE.Color() }, uSkyLow: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() },
  uFog: { value: .0014 }, uNight: { value: 0 }, uCloud: { value: .4 }, uRain: { value: 0 }, uWind: { value: 1 }, uCam: { value: new THREE.Vector3() }, uFocus: { value: new THREE.Vector3() }, uMist: { value: 0 }, uMistY: { value: 22 } };
const NOISE = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}`;
const SKY = `uniform vec3 uSun,uSunCol,uSkyTop,uSkyLow,uGlow;uniform float uNight,uCloud,uTime;
vec3 skyBase(vec3 d){float h=clamp(d.y,0.,1.);vec3 c=mix(uSkyLow,uSkyTop,pow(h,.42));float s=max(dot(d,uSun),0.);c+=uGlow*(pow(s,6.)*.26+pow(s,50.)*.7)*(1.-h*.4);return c;}`;
const FOG = `uniform float uFog,uMist,uMistY;
vec3 fogged(vec3 c,vec3 wp,vec3 cam){vec3 v=wp-cam;float l=length(v);vec3 d=v/l;float f=1.-exp(-pow(l*uFog,1.35));float m=uMist*exp(-max(min(wp.y,cam.y+2.)-uMistY,0.)*.16)*(1.-exp(-l*.018));vec3 a=skyBase(normalize(vec3(d.x,max(d.y,.03)*.6+.02,d.z)));return mix(mix(c,a,f),mix(a,uSkyLow,.5)*1.04,clamp(m,0.,.86));}`;
const SWAY = `vec3 sway(vec3 p,vec3 root,float amt){float g=sin(uTime*1.1+root.x*.06+root.z*.05)*.6+sin(uTime*2.3+root.x*.21-root.z*.17)*.4;p.x+=g*amt*uWind;p.z+=cos(uTime*1.3+root.z*.09)*amt*.6*uWind;return p;}`;

// Every solid thing uses three's Lambert light with our air, plus optional wind, bend or swim
export function mat(o = {}, ext = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, ...o });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, ext.uniforms || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;uniform float uTime,uWind;${SWAY}${ext.vpars || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${ext.vert || ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n{vec4 w4=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nw4=instanceMatrix*w4;\n#endif\nvW=(modelMatrix*w4).xyz;}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;${SKY}${FOG}${ext.fpars || ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${ext.frag || ''}`)
      .replace('#include <opaque_fragment>', `${ext.light || ''}\n#include <opaque_fragment>\ngl_FragColor.rgb=fogged(gl_FragColor.rgb,vW,cameraPosition);`);
  };
  m.customProgramCacheKey = () => (ext.key || '') + JSON.stringify(o, (k, v) => v?.isTexture ? 't' : v);
  return m;
}
export const depthMat = (ext, o = {}) => { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, ...o }); m.onBeforeCompile = s => { Object.assign(s.uniforms, U, ext.uniforms || {}); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime,uWind;${SWAY}${ext.vpars || ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${ext.vert || ''}`); }; m.customProgramCacheKey = () => 'd' + (ext.key || ''); return m; };
// Leaves between the camera and the angler dissolve
const THIN = `{vec3 a=vW-cameraPosition,b=uFocus+vec3(0.,1.,0.)-cameraPosition;float d=length(a),e=length(b);float k=smoothstep(.84,.93,dot(a/d,b/e))*step(d,e*.96)*step(e,14.);k=max(k,smoothstep(3.2,1.2,d));if(k>fract(52.9829*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.00584)))))discard;}`;
export const TREE = { key: 'tree', fpars: 'uniform vec3 uFocus;', frag: THIN, vert: `{vec3 root=vec3(0.);\n#ifdef USE_INSTANCING\nroot=instanceMatrix[3].xyz;\n#endif\ntransformed=sway(transformed,root,position.y*position.y*.0022);}` };
export const PLANT = { key: 'plant', vert: `{vec3 root=vec3(0.);\n#ifdef USE_INSTANCING\nroot=instanceMatrix[3].xyz;\n#endif\ntransformed=sway(transformed,root,position.y*.07);}` };

const tex = (a, w, f, t) => { const x = new THREE.DataTexture(a, w, w, f, t); x.magFilter = x.minFilter = THREE.LinearFilter; x.needsUpdate = true; return x; };
export let hTex, cTex, gTex;
export function makeTextures() {
  const h = new Uint16Array(N * N); for (let i = 0; i < N * N; i++) h[i] = THREE.DataUtils.toHalfFloat(World.H[i]);
  hTex = tex(h, N, THREE.RedFormat, THREE.HalfFloatType); cTex = tex(World.COL, N, THREE.RGBAFormat, THREE.UnsignedByteType); cTex.colorSpace = THREE.SRGBColorSpace; gTex = tex(World.GR, N, THREE.RGBAFormat, THREE.UnsignedByteType);
}

export function makeTerrain(scene) {
  const CH = 40, K = (N - 1) / CH, chunks = [], ext = { key: 'land', uniforms: { tC: { value: cTex } }, fpars: `uniform sampler2D tC;${NOISE}`,
    frag: `{vec2 u=(vW.xz/${STEP}.+${(N - 1) / 2}.+.5)/${N}.;vec3 c=texture2D(tC,u).rgb;float n=vn(vW.xz*1.7)*.6+vn(vW.xz*6.)*.4;c*=.86+.28*n;diffuseColor.rgb=c;}`,
    light: `{vec3 q=normalize(cross(dFdx(vW),dFdy(vW)));float t=dot(q,uSun);outgoingLight*=1.+clamp(t-dot(normalize(vec3(0,1,0)),uSun),-.6,.6)*.5;}` };
  const M = mat({ vertexColors: false }, ext), grid = {};
  for (const s of [1, 2, 4]) { const n = CH / s, I = [], at = (i, j) => j * (n + 1) + i; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) I.push(at(i, j), at(i, j + 1), at(i + 1, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1));
    let b = (n + 1) * (n + 1); const rim = []; for (let i = 0; i <= n; i++) rim.push(at(i, 0)); for (let i = 1; i <= n; i++) rim.push(at(n, i)); for (let i = n - 1; i >= 0; i--) rim.push(at(i, n)); for (let i = n - 1; i >= 0; i--) rim.push(at(0, i));
    for (let i = 0; i < rim.length - 1; i++) I.push(rim[i], rim[i + 1], b + i, b + i, rim[i + 1], b + i + 1); grid[s] = { n, I: new Uint16Array(I), rim }; }
  const norm = k => { const i = k % N, j = k / N | 0, a = World.H; const x = a[j * N + Math.min(N - 1, i + 1)] - a[j * N + Math.max(0, i - 1)], z = a[Math.min(N - 1, j + 1) * N + i] - a[Math.max(0, j - 1) * N + i], l = Math.hypot(x, 4, z); return [-x / l, 4 / l, -z / l]; };
  const geo = (ci, cj, s) => { const { n, I, rim } = grid[s], P = [], Q = [], put = (i, j, d) => { const k = (cj * CH + j * s) * N + ci * CH + i * s; P.push((ci * CH + i * s) * STEP - HALF, World.H[k] - d, (cj * CH + j * s) * STEP - HALF); Q.push(...norm(k)); };
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) put(i, j, 0); for (const r of rim) put(r % (n + 1), r / (n + 1) | 0, 2.5);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Q, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); return g; };
  for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) { const m = new THREE.Mesh(geo(i, j, 4), M); m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m); chunks.push({ m, i, j, s: 4, g: { 4: m.geometry }, x: (i + .5) * CH * STEP - HALF, z: (j + .5) * CH * STEP - HALF }); }
  let turn = 0; return { material: M, update(p, all) { for (let q = 0; q < (all ? chunks.length : 12); q++) { const c = chunks[turn = (turn + 1) % chunks.length], d = Math.max(Math.abs(p.x - c.x), Math.abs(p.z - c.z)), s = d < 125 ? 1 : d < 290 ? 2 : 4; if (s !== c.s) { c.s = s; c.m.geometry = c.g[s] ||= geo(c.i, c.j, s); if (s === 4 && c.g[1]) { c.g[1].dispose(); delete c.g[1]; } } } } };
}

// Peaks beyond the edge of the walkable valley
export function makePeaks(scene) {
  const P = [], C = [], col = new THREE.Color(), n = 150, R = 7, ring = (r, a, q) => { const h = q === 0 ? -20 : q === R ? -40 : (60 + 330 * World.fbm(Math.cos(a) * 3.2 + 20, Math.sin(a) * 3.2 + q * .16, 4)) * Math.sin(q / R * 3.14) * smooth(.95, .25, Math.sin(a)) - 70 * smooth(.3, .75, Math.sin(a)); return [Math.cos(a) * r, h, Math.sin(a) * r]; };
  for (let q = 0; q < R; q++) for (let i = 0; i < n; i++) { const A = i / n * 6.2832, B = (i + 1) / n * 6.2832, r0 = 760 + q * 105, r1 = r0 + 105, a = ring(r0, A, q), b = ring(r0, B, q), c = ring(r1, A, q + 1), d = ring(r1, B, q + 1);
    for (const t of [[a, b, c], [b, d, c]]) { const h = (t[0][1] + t[1][1] + t[2][1]) / 3 + (World.noise(i * .7, q * 3) - .5) * 60; col.set(h > 175 ? 0xf0f5fb : h > 105 ? 0x8b8d95 : 0x4d6f52); for (const v of t) { P.push(...v); C.push(col.r, col.g, col.b); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat({ flatShading: true, side: THREE.DoubleSide })); m.position.y = 10; m.frustumCulled = false; scene.add(m);
}

export function makeSky(scene) {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 5), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: U,
    vertexShader: `varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*100.,1.);gl_Position=p.xyww;}`,
    fragmentShader: `varying vec3 vD;${SKY}${NOISE}
void main(){vec3 d=normalize(vD);vec3 c=skyBase(d);float s=dot(d,uSun);
c+=uSunCol*smoothstep(.9992,.99955,s)*6.*(1.-uNight);
vec3 md=normalize(vec3(-uSun.x,abs(uSun.y)*.7+.25,-uSun.z*.6-.35));float mo=dot(d,md);float disc=smoothstep(.99935,.9995,mo);c+=vec3(.95,.97,1.)*uNight*(disc*(1.1-.4*vn(d.xy*90.))+pow(max(mo,0.),300.)*.25);
if(uNight>.02&&d.y>0.){vec2 q=d.xz/(d.y+.35)*70.;vec2 i=floor(q);float r=h21(i);float st=smoothstep(.10,.0,length(fract(q)-.5-vec2(h21(i+3.)-.5,h21(i+7.)-.5)*.6))*step(.93,r);c+=st*uNight*(.5+.5*sin(uTime*2.+r*90.))*vec3(.9,.95,1.)*smoothstep(0.,.25,d.y);c+=vec3(.10,.12,.2)*uNight*pow(fb(vec2(d.x*3.+d.z*2.,d.y*6.-d.x*4.)),3.)*1.4;}
if(d.y>.015){vec2 p=d.xz/(d.y+.16)*1.5+uTime*.0035;float n=fb(p*1.15);float th=mix(.62,.24,uCloud);float a=smoothstep(th,th+.2,n)*smoothstep(.015,.16,d.y);if(a>.001){float n2=fb(p*1.15+uSun.xz*.17);float lit=clamp((n-n2)*3.2+.62,0.,1.);vec3 cl=mix(mix(uSkyLow,uSkyTop,.55)*.86,uSunCol*.42+uSkyLow*.72,lit);cl=mix(cl,uSkyLow*.75,max(0.,uCloud-.7)*1.6);cl+=uGlow*pow(max(s,0.),6.)*.55*(1.-a*.5);c=mix(c,cl,a*.94);}}
gl_FragColor=vec4(c,1.);}` })); m.renderOrder = -10; m.frustumCulled = false; scene.add(m); return m;
}

const GPU_PLANT = (S, thin) => `attribute vec4 aI;varying vec3 vC;varying vec3 vWp;varying float vT;varying vec3 vN;uniform sampler2D tH,tG,tC;uniform vec3 uCam,uFocus;uniform float uTime,uWind,uSpan;
vec2 tuv(vec2 p){return (p/${STEP}.+${(N - 1) / 2}.+.5)/${N}.;}`;
export function makeGrass(scene, count) {
  const blade = new THREE.InstancedBufferGeometry(), P = [], I = [];
  const one = (ox, oz, a, h, w) => { const b = P.length / 3, c = Math.cos(a), s = Math.sin(a); for (let k = 0; k < 3; k++) { const t = k / 3, q = w * (1 - t * .55); P.push(ox - c * q, t * h, oz - s * q, ox + c * q, t * h, oz + s * q); } P.push(ox + s * h * .16, h, oz - c * h * .16); I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2, b + 2, b + 3, b + 4, b + 3, b + 5, b + 4, b + 4, b + 5, b + 6); };
  for (let k = 0; k < 7; k++) { const a = k * 2.4, q = Math.sqrt(k / 7) * .3; one(Math.cos(a) * q, Math.sin(a) * q, a * 1.7, [1, .7, .85, .6, .92, .75, .66][k], .021 + (k % 3) * .004); }
  blade.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); blade.setIndex(I);
  const A = new Float32Array(count * 4), r = World.rng(5); for (let i = 0; i < count * 4; i++) A[i] = r(); blade.setAttribute('aI', new THREE.InstancedBufferAttribute(A, 4)); blade.instanceCount = count;
  const u = { ...U, ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), tH: { value: hTex }, tG: { value: gTex }, tC: { value: cTex }, uSpan: { value: 76 } };
  const m = new THREE.Mesh(blade, new THREE.ShaderMaterial({ uniforms: u, lights: true, side: THREE.DoubleSide,
    vertexShader: `#include <common>\n#include <shadowmap_pars_vertex>\n${GPU_PLANT()}
void main(){vec2 b=aI.xy*uSpan;vec2 w=mod(b-uCam.xz,uSpan)+uCam.xz-uSpan*.5;float dist=length(w-uCam.xz);vec4 g=texture2D(tG,tuv(w));float y=texture2D(tH,tuv(w)).r;
float keep=step(aI.z*1.02+.02,g.r)*(1.-smoothstep(uSpan*.33,uSpan*.49,dist+aI.w*8.));float hgt=(.17+.36*g.a*g.a)*(.65+aI.w*.75)*keep;
float a=aI.w*40.;mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a));vec3 p=position;p.xz=R*p.xz*(1.+dist*.022);float t=position.y;
vec3 wp=vec3(w.x,y,w.y);wp.xz+=p.xz*1.25*step(.001,keep);wp.y+=t*hgt-.03;
float gust=vn(w*.05-vec2(uTime*.55,uTime*.3));float bend=(sin(uTime*2.2+w.x*.5+w.y*.35)*.12+gust*.62-.12)*uWind*t*t*hgt;wp.xz+=vec2(.85,.45)*bend;wp.y-=bend*bend*.5;
vec2 f=wp.xz-uFocus.xz;float fl=length(f);float push=smoothstep(.95,.15,fl)*step(abs(wp.y-uFocus.y),1.2)*t;wp.xz+=f/(fl+.01)*push*.45;wp.y-=push*hgt*.5;
vec3 c=texture2D(tC,tuv(w)).rgb;c=mix(c,c*vec3(1.12,1.08,.72),aI.z*.42);vC=c*mix(.74,1.3,t)*(.9+.28*gust*t);vT=t;vWp=wp;
if(keep<.001)wp.y=-999.;
vN=vec3(0,1,0);vec4 worldPosition=vec4(wp,1.);vec3 transformedNormal=vec3(0,1,0);
#include <shadowmap_vertex>
gl_Position=projectionMatrix*viewMatrix*worldPosition;}`.replace('#include <common>', '#include <common>\n' + NOISE),
    fragmentShader: `#include <common>\n#include <packing>\n#include <lights_pars_begin>\n#include <shadowmap_pars_fragment>\nvarying vec3 vC,vWp;varying float vT;uniform float uAmb;${SKY}${FOG}
#include <shadowmask_pars_fragment>
void main(){float sh=getShadowMask();vec3 v=normalize(cameraPosition-vWp);float back=pow(max(dot(-v,uSun),0.),3.)*vT;
vec3 amb=ambientLightColor+hemisphereLights[0].skyColor;vec3 sun=directionalLights[0].color;
vec3 c=vC*(amb*(.55+.45*vT)+sun*sh*(max(uSun.y,.12)*.8+.12))*RECIPROCAL_PI;c+=vC*vC*sun*sh*back*.75;gl_FragColor=vec4(fogged(c,vWp,cameraPosition),1.);}` }));
  m.frustumCulled = false; m.receiveShadow = true; scene.add(m);
  // Wildflowers: the same trick with a stem and a five-petal head
  const fg = new THREE.InstancedBufferGeometry(), FP = [], FT = []; const tri = (a, b, c, t) => { FP.push(...a, ...b, ...c); FT.push(t, t, t); };
  tri([-.012, 0, 0], [.012, 0, 0], [0, 1, 0], 0); for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283, b = a + .5, c = a - .5; tri([0, 1, 0], [Math.cos(c) * .13, 1.06, Math.sin(c) * .13], [Math.cos(a) * .2, 1.03, Math.sin(a) * .2], 1); tri([0, 1, 0], [Math.cos(a) * .2, 1.03, Math.sin(a) * .2], [Math.cos(b) * .13, 1.06, Math.sin(b) * .13], 1); } for (let k = 0; k < 4; k++) { const a = k / 4 * 6.283, b = a + 1.57; tri([0, 1.07, 0], [Math.cos(b) * .05, 1.03, Math.sin(b) * .05], [Math.cos(a) * .05, 1.03, Math.sin(a) * .05], 2); }
  const fc = Math.round(count * .16); fg.setAttribute('position', new THREE.Float32BufferAttribute(FP, 3)); fg.setAttribute('aT', new THREE.Float32BufferAttribute(FT, 1)); fg.setAttribute('aI', new THREE.InstancedBufferAttribute(A.slice(0, fc * 4), 4)); fg.instanceCount = fc;
  const f = new THREE.Mesh(fg, new THREE.ShaderMaterial({ uniforms: u, lights: true, side: THREE.DoubleSide, vertexShader: `attribute float aT;${GPU_PLANT()}${NOISE}
void main(){vec2 b=aI.yx*uSpan;vec2 w=mod(b-uCam.xz,uSpan)+uCam.xz-uSpan*.5;float dist=length(w-uCam.xz);vec4 g=texture2D(tG,tuv(w));float y=texture2D(tH,tuv(w)).r;float keep=step(aI.z,g.g)*(1.-smoothstep(uSpan*.36,uSpan*.49,dist));
float h=.34+.34*aI.w;vec3 p=position;p.y*=h;p.xz*=.42*(1.+dist*.035);float s=sin(uTime*2.+w.x*.7+w.y)*.05*p.y;vec3 wp=vec3(w.x+p.x+s,y+p.y*keep,w.y+p.z);
float k=g.b+aI.w*.16;vec3 pc=k<.42?vec3(.98,.93,.98):k<.52?vec3(.62,.40,.92):k<.6?vec3(1.,.80,.16):k<.68?vec3(.98,.42,.50):vec3(.42,.56,.98);vC=aT<.5?vec3(.25,.42,.12):aT<1.5?pc*pc:vec3(.95,.6,.08);vWp=wp;vT=1.;if(keep<.001)wp.y=-999.;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
    fragmentShader: `#include <common>\n#include <lights_pars_begin>\nvarying vec3 vC,vWp;${SKY}${FOG}void main(){vec3 c=vC*(ambientLightColor+hemisphereLights[0].skyColor+directionalLights[0].color*(max(uSun.y,.1)*.75+.2))*RECIPROCAL_PI;gl_FragColor=vec4(fogged(c,vWp,cameraPosition),1.);}` })); f.frustumCulled = false; scene.add(f);
  // The shader wraps every tuft around the camera. Doing the same sum here sends only the tufts it can see
  const lists = [[blade, 0, 1, count, .52], [fg, 1, 0, fc, .5]].map(([g, x, z, n, far]) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aI', a); return { g, x, z, n, far, a, use: n }; }), dir = new THREE.Vector3();
  const cull = cam => {
    const S = u.uSpan.value, cx = cam.position.x, cz = cam.position.z; cam.getWorldDirection(dir); const flat = Math.hypot(dir.x, dir.z) || 1e-6, fx = dir.x / flat, fz = dir.z / flat, wide = Math.tan(cam.fov * Math.PI / 360) * cam.aspect, slack = 1.6 + Math.abs(dir.y) * 30 * wide, wrap = v => v - Math.floor(v / S) * S - S / 2;
    for (const L of lists) { const to = L.a.array, R = (S * L.far) ** 2; let k = 0; for (let i = 0; i < L.use; i++) { const j = i * 4, dx = wrap(A[j + L.x] * S - cx), dz = wrap(A[j + L.z] * S - cz), ahead = dx * fx + dz * fz; if (dx * dx + dz * dz > R || Math.abs(dx * fz - dz * fx) > ahead * flat * wide * 1.05 + slack) continue; to[k] = A[j]; to[k + 1] = A[j + 1]; to[k + 2] = A[j + 2]; to[k + 3] = A[j + 3]; k += 4; } L.g.instanceCount = k / 4; L.a.clearUpdateRanges(); if (k) { L.a.addUpdateRange(0, k); L.a.needsUpdate = true; } }
  };
  return { grass: m, flowers: f, span: u.uSpan, cull, density(q) { lists[0].use = count * q | 0; lists[1].use = fc * q | 0; } };
}

export const waterU = { tScene: { value: null }, tDepth: { value: null }, uRes: { value: new THREE.Vector2() }, uNF: { value: new THREE.Vector2() }, uSSR: { value: 1 }, uGlass: { value: 0 }, uRing: { value: Array.from({ length: 12 }, () => new THREE.Vector4(0, 0, -99, 0)) } };
export function makeWater(scene) {
  const V = new Map(), P = [], F = [], E = [], I = [], vid = k => { let v = V.get(k); if (v === undefined) { v = P.length / 3; V.set(k, v); const i = k % N, j = k / N | 0; P.push(i * STEP - HALF, World.W[k], j * STEP - HALF); F.push(World.FX[k], World.FZ[k]); const g = Math.hypot(World.W[k + 1] - World.W[k - 1], World.W[Math.min(N * N - 1, k + N)] - World.W[Math.max(0, k - N)]) / 4; E.push(World.W[k] - World.H[k], World.D[k] < 3 ? g : 0, World.Z[k] === 8 ? 1 : World.Z[k] === 5 ? 2 : World.Z[k] === 3 || World.Z[k] === 6 ? 3 : 0); } return v; };
  const wetOK = k => World.D[k] < 3.4, groups = new Map();
  for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const k = j * N + i, q = [k, k + 1, k + N, k + N + 1]; if (!q.some(a => World.W[a] > World.H[a] && wetOK(a)) || !q.every(wetOK)) continue; const g = (i / 80 | 0) + ',' + (j / 80 | 0); (groups.get(g) || groups.set(g, []).get(g)).push(k, k + N, k + 1, k + 1, k + N, k + N + 1); }
  for (const g of groups.values()) for (const k of g) I.push(vid(k));
  const b = P.length / 3; P.push(-4000, 0, HALF - .1, 4000, 0, HALF - .1, -4000, 0, 5200, 4000, 0, 5200); for (let i = 0; i < 4; i++) { F.push(0, 0); E.push(16, 0, 1); } I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('aF', new THREE.Float32BufferAttribute(F, 2)); geo.setAttribute('aE', new THREE.Float32BufferAttribute(E, 3)); geo.setIndex(I);
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { ...U, ...waterU }, side: THREE.DoubleSide,
    vertexShader: `attribute vec2 aF;attribute vec3 aE;varying vec2 vF;varying vec3 vE,vW;uniform float uTime;void main(){vF=aF;vE=aE;vec3 p=position;float s=step(.5,aE.z)*step(aE.z,1.5);p.y+=s*(sin(p.x*.08+uTime*.9)+sin(p.z*.11-uTime*.7))*.09;vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `precision highp float;varying vec2 vF;varying vec3 vE,vW;uniform sampler2D tScene,tDepth;uniform vec2 uRes,uNF;uniform float uSSR,uRain,uWind,uGlass;uniform vec4 uRing[12];uniform mat4 projectionMatrix;${SKY}${FOG}${NOISE}
float lin(float d){float z=d*2.-1.;return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x));}
float hgt(vec2 p){return vn(p)*.6+vn(p*2.3+4.)*.3+vn(p*5.1)*.12;}
vec2 grad(vec2 p){float e=.11;float a=hgt(p);return vec2(hgt(p+vec2(e,0))-a,hgt(p+vec2(0,e))-a)/e;}
void main(){vec2 uv=gl_FragCoord.xy/uRes;float dist=length(cameraPosition-vW);vec3 V=(cameraPosition-vW)/dist;float sp=length(vF);
// Ripples ride the current: two copies half a cycle apart hide the reset
float cy=.32;float p1=fract(uTime*cy),p2=fract(uTime*cy+.5),w1=1.-abs(p1*2.-1.);vec2 f=vF/cy;
vec2 q=vW.xz*.85;vec2 g=grad(q-f*p1*.85+vec2(uTime*.06,0.))*w1+grad(q-f*p2*.85+vec2(7.3,uTime*.05))*(1.-w1);
vec2 g2=grad(vW.xz*.22+vec2(uTime*.1,-uTime*.07));float fast=clamp(sp*.55+vE.y*2.5,0.,1.6);float calm=vE.z>1.5?.35:.6;vec2 n2=g*(.045*calm+.16*fast+.10*uRain)+g2*.05*calm;
for(int i=0;i<12;i++){vec4 r=uRing[i];float a=uTime-r.z;if(a<4.&&a>0.){vec2 d=vW.xz-r.xy;float l=length(d);float w=l-a*1.15;n2+=d/(l+.01)*sin(w*13.)*exp(-w*w*9.)*exp(-a*1.1)*r.w*.5;}}
if(uRain>.05){vec2 c=vW.xz*2.4;vec2 i=floor(c);float h=h21(i);float a=fract(uTime*1.1+h*7.);vec2 d=fract(c)-.5-(vec2(h21(i+2.),h21(i+5.))-.5)*.5;float l=length(d);n2+=d/(l+.01)*sin((l-a*.45)*40.)*smoothstep(.07,0.,abs(l-a*.45))*(1.-a)*uRain*.5*step(h,uRain*.8);}
float fade=1./(1.+dist*.018);vec3 nn=normalize(vec3(-n2.x*fade,1.,-n2.y*fade));
float me=lin(gl_FragCoord.z);vec2 off=nn.xz*vec2(1.,-.6)*clamp(vE.x*1.2,0.,1.)*.32/(1.+me*.06);vec2 ru=clamp(uv+off,.002,.998);float bd=lin(texture2D(tDepth,ru).x);if(bd<me){ru=uv;bd=lin(texture2D(tDepth,uv).x);}
float thick=max(bd-me,0.);float down=min(thick*max(V.y,.12)*1.15,max(vE.x,0.)*1.7+.25);
vec3 bed=texture2D(tScene,ru).rgb;
vec3 absb=vE.z>1.5&&vE.z<2.5?vec3(.62,.34,.75):vec3(.52,.17,.21);vec3 tint=vE.z>1.5&&vE.z<2.5?vec3(.075,.105,.045):vE.z>.5&&vE.z<1.5?vec3(.02,.17,.24):vec3(.018,.135,.125);
float light=dot(uSkyTop,vec3(.33))*.9+max(uSun.y,0.)*(1.-uNight)*.9+.03;float clear=mix(1.,.45,uGlass);vec3 tr=exp(-absb*down*clear*1.05);
float ca=pow(1.-abs(vn(vW.xz*1.6+uTime*.35+g*.3)-vn(vW.xz*1.9-uTime*.3))*1.7,6.)*exp(-down*.7)*(1.-uNight)*max(uSun.y,0.);
vec3 c=bed*(1.+ca*.75)*tr+tint*light*(1.-tr.g*.92)*(1.-uGlass*.35);
// Reflection: march the finished picture, else the sky
vec3 R=reflect(-V,nn);R.y=abs(R.y);vec3 refl=skyBase(R);{float hz=smoothstep(.0,.16,R.y);refl*=mix(.8,1.,hz);}
if(uSSR>.5){vec3 vp=(viewMatrix*vec4(vW,1.)).xyz,vr=(viewMatrix*vec4(R,0.)).xyz;float t=.5+me*.02;for(int i=0;i<22;i++){vec3 p=vp+vr*t;vec4 h=projectionMatrix*vec4(p,1.);vec2 s=h.xy/h.w*.5+.5;if(h.w<=0.||s.x<0.||s.x>1.||s.y>1.||s.y<0.)break;float sd=lin(texture2D(tDepth,s).x);float dz=-p.z-sd;if(dz>0.&&dz<1.2+t*.45){vec2 e=smoothstep(0.,.12,s)*smoothstep(0.,.12,1.-s);refl=mix(refl,texture2D(tScene,s).rgb,min(e.x*2.,1.)*e.y);break;}t*=1.235;}}
float fr=.025+.975*pow(1.-max(dot(V,nn),0.),5.);fr=clamp(fr*1.15,0.,.93)*mix(1.,.3,uGlass);c=mix(c,refl,fr);
vec3 hv=normalize(V+uSun);float sg=pow(max(dot(normalize(vec3(nn.x*1.6,nn.y,nn.z*1.6)),hv),0.),420.);c+=uSunCol*sg*5.*(1.-uNight)*(1.-uCloud*.7);
// Foam: along the bank, in riffles and down falls
vec2 fq=vW.xz*1.5;float fn=fb(fq*1.4-f*p1*1.5*1.4)*w1+fb(fq*1.4-f*p2*1.5*1.4+5.)*(1.-w1);float edge=smoothstep(.34,.02,vE.x+(fn-.5)*.4+sin(uTime*1.3+vW.x*.3+vW.z*.2)*.04);float rif=clamp(vE.y*1.25-.1+max(sp-1.25,0.)*.16,0.,1.);
vec2 fd=normalize(vF+1e-4);float str=fb(vec2(dot(vW.xz,vec2(-fd.y,fd.x))*3.4,vW.y*.3+uTime*1.9))*.75+.22;float steep=smoothstep(.55,.95,vE.y);fn=mix(fn,str,steep);
float th=mix(.86,.40,rif);float fo=max(edge*.5*smoothstep(.38,.66,fn+.1),smoothstep(th,th+.17,fn)*step(.02,rif)*.9);fo=clamp(fo,0.,1.);vec3 fcol=(uSkyLow*.45+uSunCol*max(uSun.y,.08)*.36+.02);c=mix(c,fcol,fo*.86);
c=fogged(c,vW,cameraPosition);float a=smoothstep(-.02,.10,vE.x+.03);gl_FragColor=vec4(c,a);}`, transparent: true }));
  m.frustumCulled = false; m.layers.set(1); m.renderOrder = 1; scene.add(m); let ri = 0;
  return { mesh: m, ring(x, z, s = 1) { waterU.uRing.value[ri = (ri + 1) % 12].set(x, z, U.uTime.value, s); } };
}

const QUAD = `varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}`;
export class Pipeline {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFSoftShadowMap; this.r.autoClear = false; this.r.info.autoReset = false;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.sc = new THREE.Scene(); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.sc.add(this.q); this.scale = 1; this.ssr = true; this.msaa = 4;
    const s = (f, u, o) => new THREE.ShaderMaterial({ vertexShader: QUAD, fragmentShader: 'varying vec2 vU;' + f, uniforms: u, depthTest: false, depthWrite: false, ...o });
    this.copy = s(`uniform sampler2D a,d;void main(){gl_FragColor=texture2D(a,vU);gl_FragDepth=texture2D(d,vU).x;}`, { a: { value: null }, d: { value: null } }, { depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth });
    this.bright = s(`uniform sampler2D a,d;void main(){vec3 c=vec3(0);for(int i=0;i<4;i++){vec2 o=vec2(i&1,i>>1)-.5;c+=min(texture2D(a,vU+o*.004).rgb,6.);}c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.85,1.7,l),step(.99999,texture2D(d,vU).x)*min(l,2.));}`, { a: { value: null }, d: { value: null } });
    this.blur = s(`uniform sampler2D a;uniform vec2 o;void main(){vec4 c=texture2D(a,vU)*.2;for(int i=1;i<5;i++){float w=.31*exp(-float(i*i)*.16)*.82;c+=(texture2D(a,vU+o*float(i))+texture2D(a,vU-o*float(i)))*w;}gl_FragColor=c;}`, { a: { value: null }, o: { value: new THREE.Vector2() } });
    this.final = s(`uniform sampler2D a,b,b2;uniform vec2 px,sun;uniform float rays,vig,warm,night,sat;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 tap(vec2 u){return texture2D(a,u).rgb;}
void main(){vec3 c=tap(vU);float l=dot(c,vec3(.3,.6,.1));vec3 n=tap(vU+vec2(0,px.y)),s=tap(vU-vec2(0,px.y)),e=tap(vU+vec2(px.x,0)),w=tap(vU-vec2(px.x,0));vec3 av=(n+s+e+w)*.25;float ed=abs(dot(av,vec3(.3,.6,.1))-l)/(l+.15);c=mix(c,av,clamp(ed*.9,0.,.45));
c+=texture2D(b,vU).rgb*.16+texture2D(b2,vU).rgb*.24;
if(rays>.01){float s=0.;vec2 d=(sun-vU)/26.;vec2 u=vU;for(int i=0;i<26;i++){u+=d;s+=texture2D(b,clamp(u,0.,1.)).a*(1.-float(i)/26.);}c+=vec3(1.,.80,.52)*s/26.*rays;}
c=aces(c*.92);c=pow(c,vec3(1./2.2));float g=dot(c,vec3(.3,.59,.11));c=mix(vec3(g),c,sat);c=mix(c,c*c*(3.-2.*c),.12);c*=mix(vec3(1),vec3(1.035,1.,.94),warm);c+=(1.-c)*vec3(.012,.018,.034)*(1.-g);
vec2 q=vU-.5;c*=1.-dot(q,q)*vig;c+=(fract(sin(dot(vU,vec2(12.9,78.2)))*43758.5)-.5)/255.;gl_FragColor=vec4(c,1.);}`, { a: { value: null }, b: { value: null }, b2: { value: null }, px: { value: new THREE.Vector2() }, sun: { value: new THREE.Vector2() }, rays: { value: 0 }, vig: { value: .5 }, warm: { value: .6 }, night: { value: 0 }, sat: { value: 1.06 } });
  }
  size(w, h, dpr) { this.w = w; this.h = h; this.r.setPixelRatio(1); this.r.setSize(w * dpr, h * dpr, false); const W = Math.max(2, w * dpr * this.scale | 0), H = Math.max(2, h * dpr * this.scale | 0); for (const k of ['A', 'B', 'c1', 'c2', 'd1', 'd2']) this[k]?.dispose();
    const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }; this.A = new THREE.WebGLRenderTarget(W, H, { ...o, samples: this.msaa }); this.A.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); this.B = new THREE.WebGLRenderTarget(W, H, o); const t = d => new THREE.WebGLRenderTarget(Math.max(2, W / d | 0), Math.max(2, H / d | 0), { ...o, depthBuffer: false });
    this.c1 = t(4); this.c2 = t(4); this.d1 = t(12); this.d2 = t(12); waterU.uRes.value.set(W, H); this.final.uniforms.px.value.set(1 / W, 1 / H); }
  pass(m, t) { this.q.material = m; this.r.setRenderTarget(t); this.r.render(this.sc, this.cam); }
  render(scene, cam) {
    const r = this.r; r.info.reset(); U.uCam.value.copy(cam.position); waterU.uNF.value.set(cam.near, cam.far); waterU.uSSR.value = this.ssr ? 1 : 0; const cs = r.outputColorSpace;
    r.shadowMap.autoUpdate = true; cam.layers.set(0); r.setRenderTarget(this.A); r.clear(); r.render(scene, cam);
    this.copy.uniforms.a.value = this.A.texture; this.copy.uniforms.d.value = this.A.depthTexture; this.pass(this.copy, this.B);
    waterU.tScene.value = this.A.texture; waterU.tDepth.value = this.A.depthTexture; r.shadowMap.autoUpdate = false; cam.layers.set(1); r.setRenderTarget(this.B); r.render(scene, cam); cam.layers.set(0);
    this.bright.uniforms.a.value = this.B.texture; this.bright.uniforms.d.value = this.A.depthTexture; this.pass(this.bright, this.c1); const b = this.blur.uniforms;
    b.a.value = this.c1.texture; b.o.value.set(1 / this.c1.width, 0); this.pass(this.blur, this.c2); b.a.value = this.c2.texture; b.o.value.set(0, 1 / this.c1.height); this.pass(this.blur, this.c1);
    b.a.value = this.c1.texture; b.o.value.set(1 / this.d1.width, 0); this.pass(this.blur, this.d2); b.a.value = this.d2.texture; b.o.value.set(0, 1 / this.d1.height); this.pass(this.blur, this.d1);
    const f = this.final.uniforms; f.a.value = this.B.texture; f.b.value = this.c1.texture; f.b2.value = this.d1.texture; const s = U.uSun.value.clone().multiplyScalar(500).add(cam.position).project(cam), fwd = cam.getWorldDirection(new THREE.Vector3()).dot(U.uSun.value); f.sun.value.set(s.x * .5 + .5, s.y * .5 + .5); f.rays.value = smooth(.1, .6, fwd) * (1 - U.uNight.value) * mix(.55, .12, U.uCloud.value);
    r.outputColorSpace = THREE.LinearSRGBColorSpace; this.pass(this.final, null); r.outputColorSpace = cs;
  }
}

// Colour of the day. Keys: hour, zenith, horizon, sunlight, glow, sun strength, ambient strength
const DAY = [[0, 0x0a1433, 0x1b2c50, 0x9fb8ff, 0x0a1022, .55, .62], [4.6, 0x14224c, 0x3b4a75, 0x9fb8ff, 0x2a2038, .5, .62], [5.8, 0x4a6ba8, 0xf0b08c, 0xffb27a, 0xff8a4a, 1.5, .8], [7.4, 0x5b98d6, 0xf3dcb8, 0xffd9a0, 0xffb060, 2.9, 1.0], [11, 0x3f8fdc, 0xc3e2f0, 0xfff1d6, 0x86704a, 3.6, 1.15], [15.5, 0x458fd6, 0xd2e4e4, 0xffeac4, 0xa07840, 3.4, 1.1], [18, 0x4d7cc4, 0xf5be88, 0xffc890, 0xff8f3c, 3.1, 1.15], [19.4, 0x44569a, 0xf09a78, 0xffc2a0, 0xf0703c, 2.5, 1.45], [20.3, 0x2c3a72, 0x9a7c98, 0xc8a4b8, 0x70405a, .8, .75], [21, 0x182450, 0x3c4a78, 0xa9b8ff, 0x1c2040, .55, .66], [24, 0x0a1433, 0x1b2c50, 0x9fb8ff, 0x0a1022, .55, .62]];
export function makeLight(scene) {
  const sun = new THREE.DirectionalLight(0xffffff, 3), hemi = new THREE.HemisphereLight(0xffffff, 0x556633, 1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.near = 1; sc.far = 320; sun.shadow.bias = -.0006; sun.shadow.normalBias = .09; sun.shadow.radius = 2.2;
  const amb = new THREE.AmbientLight(0xffffff, .001); for (const l of [sun, hemi, amb]) { l.layers.enableAll(); scene.add(l); } scene.add(sun.target);
  const a = new THREE.Color(), b = new THREE.Color(), pick = (k, i, f, t) => t.copy(a.set(DAY[i][k])).lerp(b.set(DAY[i + 1][k]), f), g = new THREE.Color(); let span = 0;
  return { sun, hemi, set(hour, p, cloud, rain, range = 62) {
    let i = DAY.findIndex((d, k) => hour >= d[0] && hour <= DAY[k + 1]?.[0]); if (i < 0) i = 0; const f = (hour - DAY[i][0]) / (DAY[i + 1][0] - DAY[i][0]); pick(1, i, f, U.uSkyTop.value); pick(2, i, f, U.uSkyLow.value); pick(3, i, f, U.uSunCol.value); pick(4, i, f, U.uGlow.value);
    const night = U.uNight.value = clamp(smooth(20.6, 19.4, hour) * smooth(4.8, 6, hour)) * -1 + 1, ang = (hour - 5.3) / 14.9 * Math.PI, na = ((hour < 12 ? hour + 24 : hour) - 20) / 9.4 * Math.PI, v = U.uSun.value; if (hour > 5.2 && hour < 20.3) v.set(Math.cos(ang) * .86, Math.max(.07, Math.sin(ang) * .92), .42).normalize(); else v.set(-Math.cos(na) * .6, .45 + .35 * Math.sin(na), .35).normalize();
    const grey = clamp(cloud - .45) * 1.5; g.setRGB(.52, .58, .64).multiplyScalar(mix(1, .12, night)); U.uSkyTop.value.lerp(g, grey * .75); g.multiplyScalar(1.25); U.uSkyLow.value.lerp(g, grey * .7); U.uGlow.value.multiplyScalar(1 - grey * .85); U.uCloud.value = cloud; U.uRain.value = rain;
    const k = mix(DAY[i][5], DAY[i + 1][5], f) * (1 - grey * .72), m = mix(DAY[i][6], DAY[i + 1][6], f); sun.color.copy(U.uSunCol.value); sun.intensity = k * 1.12; hemi.color.copy(U.uSkyTop.value).lerp(U.uSkyLow.value, .3); hemi.groundColor.setRGB(.30, .33, .16).multiplyScalar(mix(1, .16, night)); hemi.intensity = m * mix(1.75, 3.7, night) * (1 + grey * .25);
    if (span !== range) { span = range; sc.left = sc.bottom = -range; sc.right = sc.top = range; sc.updateProjectionMatrix(); }
    const tx = range * 2 / sun.shadow.mapSize.x, up = Math.abs(v.y) > .99 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), R = new THREE.Vector3().crossVectors(up, v).normalize(), Q = new THREE.Vector3().crossVectors(v, R), x = Math.round(p.dot(R) / tx) * tx, y = Math.round(p.dot(Q) / tx) * tx; sun.target.position.copy(R).multiplyScalar(x).addScaledVector(Q, y).addScaledVector(v, p.dot(v)); sun.position.copy(sun.target.position).addScaledVector(v, 160); sun.target.updateMatrixWorld();
  } };
}
