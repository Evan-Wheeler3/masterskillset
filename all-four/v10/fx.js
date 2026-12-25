// Fire, smoke, spray, ribbons of air, tubes of water, lightning, and all sound (recorded sounds from ./assets, with sounds made in code until they load).
import { THREE, V, G, PHONE, clamp, mix, rnd, noiseTex, damp } from './core.js';
import { warp } from './post.js';
import { uniforms as U, waterH, ground } from './world.js';

// ---- Particles: one draw call. add=1 glows, add=0 covers.
const MAX = PHONE ? 1300 : 3000, pa = [], A = new Float32Array(MAX * 4), B = new Float32Array(MAX * 4), C = new Float32Array(MAX * 4), E = new Float32Array(MAX * 4);
let aA, aB, aC, aE, pg; export const fxq = { k: PHONE ? .62 : 1 };
const kinds = {        // life, size start→end, drag, lift, additive, colours over life
  fire: { st: .05, l: .75, a: .5, b: 1.5, d: 2.2, g: 5, add: .3, c: [[1.9, .72, .1], [1.45, .27, .02], [.3, .045, .02]] },
  blue: { st: .05, l: .5, a: .4, b: 1.2, d: 2.2, g: 4, add: .4, c: [[.8, 1.7, 2.6], [.15, .7, 2.2], [.05, .1, .6]] },
  smoke: { l: 2.6, a: .8, b: 3.6, d: 1.2, g: 2.2, add: 0, c: [[.09, .08, .08], [.13, .12, .12], [.2, .19, .19]], o: .5 },
  steam: { l: 2.2, a: .8, b: 3.8, d: 1.4, g: 3, add: 0, c: [[.95, .97, 1], [.85, .9, .95], [.8, .85, .9]], o: .42 },
  dust: { l: 1.5, a: .6, b: 2.1, d: 2.4, g: .5, add: 0, c: [[.62, .4, .22], [.74, .54, .34], [.8, .66, .48]], o: .62 },
  spray: { st: .045, l: .9, a: .22, b: .7, d: .8, g: -13, add: 0, c: [[.85, .97, 1], [.7, .9, .98], [.6, .85, .95]], o: .8 },
  snow: { l: 1.6, a: .12, b: .16, d: 1.5, g: -2, add: 0, c: [[1, 1, 1], [.9, .97, 1], [.8, .92, 1]], o: .95 },
  spark: { st: .09, l: .9, a: .13, b: .03, d: .6, g: -9, add: 1, c: [[4, 2.4, .8], [3, 1, .15], [1.4, .2, .03]] },
  ember: { st: .03, l: 2.6, a: .1, b: .05, d: 1, g: 1.8, add: 1, c: [[5, 2.4, .5], [4, 1.1, .1], [1.5, .2, 0]] },
  zap: { st: .08, l: .35, a: .3, b: .05, d: 1, g: 0, add: 1, c: [[3, 4, 7], [2, 3, 7], [1, 1, 4]] },
  wind: { l: .7, a: .5, b: 1.9, d: 1.5, g: 0, add: 0, c: [[.9, .97, 1], [.9, .97, 1], [.9, .97, 1]], o: .16 },
  petal: { l: 4, a: .13, b: .12, d: 1.6, g: -2, add: 0, c: [[1, .62, .72], [1, .7, .78], [1, .75, .8]], o: 1 },
};
const kid = Object.keys(kinds);
// A duel keeps the air clear: far fewer wisps, gone sooner. The solid effects in vfx.js carry the attack.
const DUEL = PHONE ? 380 : 700, CALM = { smoke: .2, steam: .25, dust: .35, wind: .4, fire: .55, ember: .5, spray: .5 };
export function puff(kind, p, v, spread = 0, n = 1, size = 1, life = 1) {
  const k = kinds[kind], duel = G.mode === 'duel', top = duel ? DUEL : MAX; n *= fxq.k; if (duel) { n *= CALM[kind] || .7; life *= .65; size = Math.min(size, 1.9); } if (PHONE) size *= 1.12; for (; n >= 1 || Math.random() < n; n--) {
    if (pa.length >= top) { if (duel) return; pa[Math.random() * MAX | 0].t = 99; }
    pa.push({ k, id: kid.indexOf(kind), t: 0, l: k.l * life * rnd(.7, 1.3), x: p.x + rnd(-.1, .1) * size, y: p.y + rnd(-.1, .1) * size, z: p.z + rnd(-.1, .1) * size,
      u: (v ? v.x : 0) + rnd(-spread, spread), v: (v ? v.y : 0) + rnd(-spread, spread), w: (v ? v.z : 0) + rnd(-spread, spread), s: size * rnd(.7, 1.3), r: rnd(6.28), q: Math.random() }); }
  if (pa.length > MAX) pa.splice(0, pa.length - MAX);
}
const c3 = [0, 0, 0];
function stepParticles(dt) {
  let j = 0; const tn = G.tornados || [];
  for (let i = 0; i < pa.length; i++) { const p = pa[i], k = p.k; p.t += dt; if (p.t >= p.l) continue;
    const d = Math.exp(-k.d * dt); p.u *= d; p.v = p.v * d + k.g * dt; p.w *= d;
    for (const t of tn) { const dx = p.x - t.x, dz = p.z - t.z, r = Math.hypot(dx, dz) + .1, R = t.R * 1.6; if (r < R) { const f = 26 * dt * (1 - r / R); p.u += (-dz / r * 3 - dx / r) * f; p.w += (dx / r * 3 - dz / r) * f; p.v += f * 1.4; } }
    p.x += p.u * dt; p.y += p.v * dt; p.z += p.w * dt; pa[j] = p;
    const f = p.t / p.l, q = j * 4, c = k.c, a = f < .4 ? c[0] : c[1], b = f < .4 ? c[1] : c[2], m = f < .4 ? f / .4 : (f - .4) / .6; for (let e = 0; e < 3; e++) c3[e] = mix(a[e], b[e], m);
    A[q] = p.x; A[q + 1] = p.y; A[q + 2] = p.z; A[q + 3] = mix(k.a, k.b, Math.sqrt(f)) * p.s; B[q] = c3[0]; B[q + 1] = c3[1]; B[q + 2] = c3[2]; B[q + 3] = (k.o || 1) * Math.min(1, f * 14); E[q] = p.u; E[q + 1] = p.v; E[q + 2] = p.w; E[q + 3] = k.st || 0; C[q] = p.r + p.t * (p.q - .5) * 3; C[q + 1] = f; C[q + 2] = k.add; C[q + 3] = p.q + (k.b < .3 ? 10 : 0); j++; }
  pa.length = j; pg.instanceCount = j; for (const a of [aA, aB, aC, aE]) { a.clearUpdateRanges(); a.addUpdateRange(0, j * 4); a.needsUpdate = true; }
}
const blend = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation };
function particleMesh() {
  pg = new THREE.InstancedBufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); pg.setIndex([0, 1, 2, 0, 2, 3]);
  const at = (n, a) => { const b = new THREE.InstancedBufferAttribute(a, 4); b.setUsage(THREE.DynamicDrawUsage); pg.setAttribute(n, b); return b; }; aA = at('A', A); aB = at('B', B); aC = at('C', C); aE = at('E', E); pg.instanceCount = 0;
  const m = new THREE.Mesh(pg, new THREE.ShaderMaterial({ ...blend, uniforms: U,
    vertexShader: `uniform float uN; attribute vec4 A,B,C,E; varying vec2 q, up; varying vec4 c,e; varying float near; void main(){ q=position.xy; c=B; e=C; vec4 m=viewMatrix*vec4(A.xyz,1.); float s=sin(C.x),k=cos(C.x); if(E.w>0.){ vec2 d=(viewMatrix*vec4(E.xyz,0.)).xy; float L=length(d); d=L>.01?d/L:vec2(0.,1.); m.xy+=(d*q.y*(1.+min(2.2,L*E.w))+vec2(d.y,-d.x)*q.x*.82)*A.w; } else m.xy+=mat2(k,s,-s,k)*q*A.w; up=mat2(k,s,-s,k)*q; near=smoothstep(uN*.27,uN,-m.z)*(uN>5.?.4:1.); gl_Position=projectionMatrix*m; }`,
    fragmentShader: `uniform sampler2D nT; uniform vec3 uAmb,uSunC; varying vec2 q, up; varying vec4 c,e; varying float near; void main(){ float r=length(q); if(r>1.) discard; float a, k0=1.; if(e.w>=10.) a=smoothstep(1.,.35,r); else { float n=texture2D(nT,q*.16+e.w*vec2(7.3,3.1)+vec2(0.,-e.y*.12)).g; float s=1.-r*r; float w=smoothstep(.25,.75,texture2D(nT,q*.3+e.w*vec2(3.1,9.7)-vec2(0.,e.y*.2)).b); a=smoothstep(e.y*.6+.06,e.y*.6+.3,n*.5+w*.22+s*.5-.2)*min(1.,s*1.6); a*=1.-e.y*e.y; if(e.z>.05) k0=mix(.45,1.35,smoothstep(.3,.95,n*.5+w*.35+s*.35)); else k0=mix(.62,1.4,smoothstep(-.55,.75,up.y*.7+up.x*.25+(n-.5)*1.7)); }
      a*=c.a*near; vec3 k=c.rgb*k0; if(e.z<.05) k*=(uAmb*.55+uSunC*.42); gl_FragColor=vec4(k*a, a*(1.-e.z)); }` }));
  m.frustumCulled = false; m.renderOrder = 6; return m;
}

// ---- Ribbons: trails that follow a moving point
const TR = PHONE ? 30 : 56, TP = PHONE ? 16 : 22, trails = []; let tg, tPos, tCol;
/** follow(t, out) moves the head and returns false to stop. */
export function trail(width, color, alpha, add, follow) { const t = trails.find(t => !t.on); if (!t) return null; Object.assign(t, { on: true, w: width, c: color, a: alpha, add, f: follow, t: 0, end: 0 }); follow(0, t.p[0]); for (const p of t.p) p.copy(t.p[0]); return t; }
function ribbonMesh() {
  tg = new THREE.BufferGeometry(); const n = TR * TP * 2; tg.setAttribute('position', tPos = new THREE.BufferAttribute(new Float32Array(n * 3), 3)); tg.setAttribute('col', tCol = new THREE.BufferAttribute(new Float32Array(n * 4), 4)); const ix = [];
  for (let t = 0; t < TR; t++) { trails.push({ on: false, p: Array.from({ length: TP }, () => V()) }); for (let i = 0; i < TP - 1; i++) { const o = (t * TP + i) * 2; ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } } tg.setIndex(ix);
  const m = new THREE.Mesh(tg, new THREE.ShaderMaterial({ ...blend, side: THREE.DoubleSide, vertexShader: `attribute vec4 col; varying vec4 c; void main(){ c=col; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`, fragmentShader: `varying vec4 c; void main(){ gl_FragColor=c; }` }));
  m.frustumCulled = false; m.renderOrder = 5; return m;
}
const d1 = V(), d2 = V(), d3 = V();
function stepTrails(dt, cam) {
  trails.forEach((t, k) => { const base = k * TP * 2; if (!t.on) { if (!t.clr) { for (let i = 0; i < TP * 2; i++) tCol.setXYZW(base + i, 0, 0, 0, 0); t.clr = true; } return; } t.clr = false; t.t += dt;
    if (dt > 0) { for (let i = TP - 1; i > 0; i--) t.p[i].copy(t.p[i - 1]); if (!t.end && t.f(t.t, t.p[0]) === false) t.end = .001; } if (t.end) { t.end += dt * 3.2; if (t.end >= 1) { t.on = false; } }
    for (let i = 0; i < TP; i++) { const p = t.p[i], q = t.p[Math.min(i + 1, TP - 1)], o = t.p[Math.max(i - 1, 0)]; d1.subVectors(o, q); d2.subVectors(cam.position, p); d3.crossVectors(d1, d2); const L = d3.length(); L > 1e-5 ? d3.multiplyScalar(t.w * Math.sin(Math.PI * (i + .6) / TP) / L) : d3.set(0, 0, 0);
      tPos.setXYZ(base + i * 2, p.x + d3.x, p.y + d3.y, p.z + d3.z); tPos.setXYZ(base + i * 2 + 1, p.x - d3.x, p.y - d3.y, p.z - d3.z); const a = t.a * (1 - i / TP) * (1 - t.end); for (let s = 0; s < 2; s++) tCol.setXYZW(base + i * 2 + s, t.c[0] * a, t.c[1] * a, t.c[2] * a, t.add ? 0 : a); } });
  tPos.needsUpdate = tCol.needsUpdate = true;
}

// ---- Tubes of living water
const RINGS = 44, SIDES = 9; let tubeMat;
export class Tube {
  constructor(scene, max = RINGS, mat) {
    this.max = max; const g = this.g = new THREE.BufferGeometry(), n = max * SIDES, ix = []; g.setAttribute('position', this.p = new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', this.n = new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    for (let i = 0; i < max - 1; i++) for (let s = 0; s < SIDES; s++) { const a = i * SIDES + s, b = i * SIDES + (s + 1) % SIDES; ix.push(a, b, a + SIDES, b, b + SIDES, a + SIDES); } g.setIndex(ix); g.setDrawRange(0, 0);
    tubeMat ||= new THREE.ShaderMaterial({ transparent: true, uniforms: U, vertexShader: `varying vec3 n,w; void main(){ n=normal; w=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform sampler2D nT; uniform float uT; uniform vec3 uSun,uSunC,uAmb,uHor,uTop; varying vec3 n,w; void main(){ vec3 v=normalize(cameraPosition-w); vec4 a=texture2D(nT,w.xz*.23+vec2(w.y*.2-uT*.5,uT*.3)); vec3 m=normalize(n+(a.rgb-.5)*1.1); float f=pow(1.-abs(dot(m,v)),2.2); vec3 r=reflect(-v,m);
        vec3 c=mix(vec3(.03,.36,.58),vec3(.3,.85,.95),a.g)*(uAmb*.6+uSunC*.4)+mix(uHor,uTop,.5+.5*r.y)*f*.9+uSunC*pow(max(dot(r,uSun),0.),50.)*2.; c=mix(c,vec3(1.)*(uAmb*.6+uSunC*.5),smoothstep(.66,.8,a.g)*.6); gl_FragColor=vec4(c,.6+.38*f); }` });
    this.m = new THREE.Mesh(g, mat || tubeMat); this.m.frustumCulled = false; this.m.renderOrder = 4; scene.add(this.m); }
  draw(pts, rad) { const n = Math.min(pts.length, this.max); if (n < 2) { this.g.setDrawRange(0, 0); return; } const X = d1, Y = d2, T = d3;
    for (let i = 0; i < n; i++) { const p = pts[i]; T.subVectors(pts[Math.min(i + 1, n - 1)], pts[Math.max(i - 1, 0)]); if (T.lengthSq() < 1e-8) T.set(0, 1, 0); T.normalize(); X.set(-T.z, 0, T.x); if (X.lengthSq() < .01) X.set(1, 0, 0); X.normalize(); Y.crossVectors(T, X); const r = rad(i / (n - 1), i);
      for (let s = 0; s < SIDES; s++) { const a = s / SIDES * 6.2832, c = Math.cos(a), q = Math.sin(a), k = r * (1 + .22 * Math.sin(a * 2 + i * .8 - G.t * 13)), nx = X.x * c + Y.x * q, ny = X.y * c + Y.y * q, nz = X.z * c + Y.z * q, o = i * SIDES + s; this.p.setXYZ(o, p.x + nx * k, p.y + ny * k, p.z + nz * k); this.n.setXYZ(o, nx, ny, nz); } }
    this.p.needsUpdate = this.n.needsUpdate = true; this.g.setDrawRange(0, (n - 1) * SIDES * 6); }
}

// ---- Lightning, flashes and expanding rings
const bolts = [], rings = []; let scene, lights = [];
export function bolt(a, b, w = .16, life = .34, forks = 3) {
  const seg = 18, pts = [], L = a.distanceTo(b); for (let i = 0; i <= seg; i++) { const f = i / seg; pts.push(V().lerpVectors(a, b, f).add(V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(Math.sin(f * Math.PI) * L * .055))); }
  const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0), seg * 2, w, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 6.5, 11), transparent: true, fog: false })); scene.add(m); bolts.push({ m, t: 0, l: life });
  while (forks-- > 0) { const p = pts[rnd(3, seg - 3) | 0]; bolt(p, p.clone().lerp(b, .35).add(V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(L * .16)), w * .45, life * .7, 0); }
}
export function shock(p, r, color = [1, 1, 1], life = .55, tilt) { if (G.mode === 'duel') { if (rings.length > 4) return; life *= .75; color = color.map(c => c * .6); } if (r > 9) warp(p, r, life * 1.3); const m = new THREE.Mesh(ringG, new THREE.ShaderMaterial({ ...blend, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Vector4(...color, 1) } }, vertexShader: `varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`, fragmentShader: `uniform vec4 c; varying vec2 q; void main(){ float a=pow(sin(q.x*3.1416),2.)*c.a; gl_FragColor=vec4(c.rgb*a,a*.25); }` }));
  m.position.copy(p); if (tilt) m.quaternion.setFromUnitVectors(V(0, 1, 0), tilt); m.renderOrder = 5; scene.add(m); rings.push({ m, t: 0, l: life, r }); }
const ringG = (() => { const p = [], uv = [], ix = []; for (let i = 0; i <= 48; i++) { const a = i / 48 * 6.2832; for (const k of [0, 1]) { const r = k ? 1 : .72; p.push(Math.cos(a) * r, k ? 0 : .06, Math.sin(a) * r); uv.push(k, i / 48); } if (i < 48) { const o = i * 2; ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g; })();
export function flash(p, color, power) { if (G.mode === 'duel') power *= .4; const l = lights.reduce((a, b) => a.intensity < b.intensity ? a : b); l.position.copy(p); l.color.set(color); l.intensity = Math.max(l.intensity, power); }

export function buildFx(s) { scene = s; s.add(particleMesh(), ribbonMesh()); for (let i = 0; i < 2; i++) { const l = new THREE.PointLight('#fff', 0, 70, 1.6); lights.push(l); s.add(l); } }
export function stepFx(dt, cam) {
  stepParticles(dt); stepTrails(dt, cam); for (const l of lights) l.intensity *= Math.exp(-dt * 7);
  for (let i = bolts.length - 1; i >= 0; i--) { const b = bolts[i]; b.t += dt; b.m.material.opacity = (1 - b.t / b.l) * (Math.random() < .25 ? .3 : 1); if (b.t > b.l) { scene.remove(b.m); b.m.geometry.dispose(); b.m.material.dispose(); bolts.splice(i, 1); } }
  for (let i = rings.length - 1; i >= 0; i--) { const b = rings[i], f = (b.t += dt) / b.l; b.m.scale.setScalar(Math.max(.01, b.r * (1 - (1 - f) ** 3))); b.m.material.uniforms.c.value.w = Math.max(0, 1 - f); if (f > 1) { scene.remove(b.m); b.m.material.dispose(); rings.splice(i, 1); } }
}
export const particleCount = () => pa.length;

// ---- Sound
let ac, out, nb, loops = {}; export const snd = { on: true };
export function startSound() {
  if (ac) { ac.resume(); return; } try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  const c = ac.createDynamicsCompressor(); c.threshold.value = -16; c.ratio.value = 7; out = ac.createGain(); out.gain.value = .8; out.connect(c); c.connect(ac.destination);
  nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = nb.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = b * .6 + rnd(-1, 1) * .4; d[i] = b * 1.4; }
  for (const [n, type, f, q] of [['wind', 'bandpass', 420, .6], ['fire', 'lowpass', 900, .4], ['water', 'bandpass', 1500, .5], ['rumble', 'lowpass', 95, 1.5], ['storm', 'bandpass', 260, 1.2]]) { const s = ac.createBufferSource(); s.buffer = nb; s.loop = true; s.playbackRate.value = rnd(.8, 1.1); const F = ac.createBiquadFilter(); F.type = type; F.frequency.value = f; F.Q.value = q; const g = ac.createGain(); g.gain.value = 0; s.connect(F); F.connect(g); g.connect(out); s.start(); loops[n] = { g, F, v: 0 }; }
  loadSounds();
}
// Recorded sounds. name: [files, volume, pitch, also play the made sound]
const REC = { boom: [['boom'], 1, 1, 1], thud: [['boom', 'crash'], .5, 1.6], rise: [['crash'], .75, .62, 1], whoosh: [['whoosh'], .8, 1], gust: [['gust'], .9, 1], flame: [['flame', 'fireburst'], .85, 1], splash: [['splash'], .85, 1], ice: [['ice'], .9, 1], zap: [['zap'], .8, 1], thunder: [['thunder'], 1, 1, 1], crack: [['crack'], .7, 1], clay: [['crack'], .6, 1.5], wood: [['wood'], .9, 1], slice: [['slice'], .7, 1], roar: [['roar'], 1, 1], gong: [['gong'], .7, 1], unbound: [['gong', 'gong'], .6, .7, 1] }, buf = {}; let voices = 0; const beds = {};
function loadSounds() {
  for (const n of new Set([...Object.values(REC).flatMap(r => r[0]), 'birds', 'taiko', 'taiko2'])) fetch(new URL(`./assets/${n}.mp3`, import.meta.url)).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).then(a => new Promise((ok, no) => ac.decodeAudioData(a, ok, no))).then(b => { buf[n] = b; if (n === 'birds' || n[0] === 't' && n[1] === 'a') { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; s.loopEnd = n === 'birds' ? b.duration : 10; g.gain.value = 0; s.connect(g); g.connect(out); s.start(); beds[n] = g; } }).catch(() => { });
}
function playRec(n, vol, p) { const r = REC[n], b = r && buf[r[0][Math.random() * r[0].length | 0]]; if (!b) return false; if (voices > 22) return true; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.playbackRate.value = r[2] * rnd(.88, 1.12) * (G.slow < .7 ? .7 : 1); g.gain.value = Math.min(1.3, r[1] * vol); s.connect(g); if (p && G.cam && ac.createStereoPanner) { const q = ac.createStereoPanner(), e = G.cam.matrixWorld.elements, x = p.x - e[12], z = p.z - e[14]; q.pan.value = clamp((x * e[0] + z * e[2]) / (Math.hypot(x, z) + 4), -.8, .8); g.connect(q); q.connect(out); } else g.connect(out); voices++; s.onended = () => voices--; s.start(); return !r[3]; }
export function hum(n, v) { if (loops[n]) loops[n].v = Math.max(loops[n].v, v); }
export function stepSound(dt) { for (const k in loops) { const l = loops[k]; l.g.gain.setTargetAtTime(l.v, ac.currentTime, .06); l.v = k === 'wind' ? .035 : 0; } if (out) out.gain.value = snd.on ? .8 : 0; if (beds.birds) beds.birds.gain.setTargetAtTime(.32 * (1 - (G.heat || 0) * .8), ac.currentTime, .8); const h = G.heat || 0; beds.taiko?.gain.setTargetAtTime(h > .1 ? .2 + h * .25 : 0, ac.currentTime, .5); beds.taiko2?.gain.setTargetAtTime(h > .7 ? .4 : 0, ac.currentTime, .8); koto(dt); if (!beds.taiko) beat(dt); }
const last = {};
export function sound(n, vol = 1, p) {
  if (!ac || !snd.on) return; const t = ac.currentTime; if (last[n] > t - .05) return; last[n] = t; if (p && G.cam) vol *= clamp(1.25 - G.cam.position.distanceTo(p) / 95, .08, 1);
  if (playRec(n, vol, p)) return;
  const nz = (type, f0, f1, len, v, q = .8, dl = 0) => { const s = ac.createBufferSource(); s.buffer = nb; s.loop = true; const F = ac.createBiquadFilter(); F.type = type; F.Q.value = q; F.frequency.setValueAtTime(f0, t + dl); F.frequency.exponentialRampToValueAtTime(f1, t + dl + len); const g = ac.createGain(); g.gain.setValueAtTime(.0001, t + dl); g.gain.exponentialRampToValueAtTime(Math.max(.0002, v * vol), t + dl + Math.min(.03, len * .2)); g.gain.exponentialRampToValueAtTime(.0001, t + dl + len); s.connect(F); F.connect(g); g.connect(out); s.start(t + dl, rnd(1)); s.stop(t + dl + len + .05); };
  const tn = (f0, f1, len, v, type = 'sine') => { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); const g = ac.createGain(); g.gain.setValueAtTime(v * vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g); g.connect(out); o.start(t); o.stop(t + len + .05); };
  const k = rnd(.85, 1.15);
  ({ thud: () => { tn(120 * k, 38, .28, .8); nz('lowpass', 900 * k, 120, .25, .6); }, thunder: () => tn(60, 25, 1.6, .7), gong: () => tn(110, 105, 1.6, .4), boom: () => { tn(85 * k, 24, .95, 1.2); nz('lowpass', 1600, 60, 1.3, 1.1); }, rise: () => { nz('lowpass', 180, 600 * k, .55, .9); tn(48, 85, .45, .7); },
    whoosh: () => nz('bandpass', 400 * k, 1900, .32, .7, 1.4), gust: () => { nz('bandpass', 1300 * k, 240, .55, .95, 1.1); tn(110, 45, .2, .35); }, flame: () => { nz('lowpass', 2600 * k, 260, .5, .9); tn(150, 50, .2, .4); }, splash: () => { nz('highpass', 900, 2600 * k, .45, .4); nz('bandpass', 900, 300, .4, .5); },
    ice: () => { for (let i = 0; i < 4; i++) setTimeout(() => tnz(1700 + rnd(2200), .12), i * 34); nz('highpass', 3500, 6000, .3, .35); }, zap: () => { nz('highpass', 5000, 700, .28, .95, .4); tn(1500, 60, .16, .4, 'sawtooth'); nz('lowpass', 420, 50, 1.9, 1.2, .7, .08); },
    crack: () => { nz('bandpass', 1700 * k, 420, .14, .8, 1.2); tn(210 * k, 70, .1, .35, 'triangle'); }, wood: () => { nz('bandpass', 760 * k, 280, .16, .8, 2.5); tn(190 * k, 90, .1, .4, 'triangle'); }, clay: () => { nz('bandpass', 2300 * k, 800, .16, .65, 1.6); tnz(500 * k, .08); }, drum: () => { tn(105, 52, .6, .95); nz('lowpass', 500, 120, .1, .5); },
    hit: () => { tn(620 * k, 190, .07, .5, 'square'); nz('bandpass', 2600, 900, .06, .8, 1.2); }, heavy: () => { tn(150, 40, .3, 1); tn(780, 160, .1, .45, 'square'); nz('lowpass', 3200, 200, .22, .9); }, ouch: () => { tn(230 * k, 70, .16, .7, 'triangle'); nz('lowpass', 1100, 200, .14, .7); }, empty: () => { nz('bandpass', 900, 500, .1, .25, 2); }, pulse: () => tn(64, 42, .16, .8), slice: () => { nz('highpass', 6500 * k, 1500, .22, .6); tn(1900 * k, 500, .12, .12); }, roar: () => { tn(95 * k, 42, 1.5, .8, 'sawtooth'); nz('lowpass', 700, 160, 1.7, 1.3, 2); }, parry: () => { tnz(1320, .5); tnz(1980, .4); nz('highpass', 3000, 6000, .2, .5); }, feat: () => [0, 1, 2].forEach(i => setTimeout(() => pluck([293.7, 440, 587.3][i], .3), i * 110)), unbound: () => { tn(55, 220, 1.4, .6, 'sawtooth'); tn(110, 440, 1.6, .4); nz('bandpass', 200, 3000, 1.5, .8); } })[n]?.();
  function tnz(f, len) { const o = ac.createOscillator(); o.frequency.value = f; const g = ac.createGain(), t = ac.currentTime; g.gain.setValueAtTime(.14 * vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g); g.connect(out); o.start(); o.stop(t + len); }
}
function pluck(f, v) { const n = Math.round(ac.sampleRate / f), L = ac.sampleRate * 1.6 | 0, b = ac.createBuffer(1, L, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = rnd(-1, 1); for (let i = n; i < L; i++) d[i] = (d[i - n] + d[i - n + 1 < i ? i - n + 1 : i - n]) * .497; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; g.gain.value = v; s.connect(g); g.connect(out); s.start(); }
let kt = 3, kn = 4; const scale = [146.8, 155.6, 196, 220, 233.1, 293.7, 311.1, 392, 440, 466.2];
function koto(dt) { if (!ac || !snd.on || (kt -= dt) > 0) return; kn = clamp(kn + (rnd(5) | 0) - 2, 0, 9); pluck(scale[kn], .13); kt = Math.random() < .3 ? rnd(2.5, 5) : pick2([.35, .7, .7, 1.05]); }
let bt = 0, bn = 0; const pat = [1, 0, 0, .5, 0, 0, .7, 0, 1, 0, .4, .5, 0, .6, .6, .4];
function beat(dt) { if (!ac || !snd.on || !G.heat) return; bt -= dt * G.slow; if (bt > 0) return; bt += .165; if (bt < 0) bt = .1; const v = pat[bn++ % 16]; if (v) { last.drum = 0; last.thud = 0; sound('drum', v * .42 * G.heat); if (v > .9) sound('thud', .25 * G.heat); } if (G.heat > .6 && bn % 32 === 0) pluck(73.4, .4); }
const pick2 = a => a[Math.random() * a.length | 0];
