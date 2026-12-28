// The storm itself: funnel, cloud deck, lightning, rain, sparks, and the passes that put the picture together.
import * as THREE from 'three';
import { HORIZON, shared } from './voxel.js';

// ---------- one tiling 3D noise texture drives the funnel and the clouds
function noise3D(n = 48) {
  const d = new Uint8Array(n ** 3), val = f => { const g = new Float32Array(f ** 3).map(() => Math.random()); return (x, y, z) => { const X = x * f, Y = y * f, Z = z * f, i = X | 0, j = Y | 0, k = Z | 0, s = t => t * t * (3 - 2 * t), a = s(X - i), b = s(Y - j), c = s(Z - k), G = (p, q, r) => g[p % f + f * (q % f + f * (r % f))], L = (p, q, t) => p + (q - p) * t; return L(L(L(G(i, j, k), G(i + 1, j, k), a), L(G(i, j + 1, k), G(i + 1, j + 1, k), a), b), L(L(G(i, j, k + 1), G(i + 1, j, k + 1), a), L(G(i, j + 1, k + 1), G(i + 1, j + 1, k + 1), a), b), c); }; };
  const cells = f => { const p = Array.from({ length: f ** 3 }, () => [Math.random(), Math.random(), Math.random()]); return (x, y, z) => { const X = x * f, Y = y * f, Z = z * f, i = X | 0, j = Y | 0, k = Z | 0; let m = 9; for (let c = -1; c < 2; c++) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const q = p[(i + a + f) % f + f * ((j + b + f) % f + f * ((k + c + f) % f))], u = i + a + q[0] - X, v = j + b + q[1] - Y, w = k + c + q[2] - Z; m = Math.min(m, u * u + v * v + w * w); } return 1 - Math.min(1, Math.sqrt(m)); }; };
  const v1 = val(4), v2 = val(8), v3 = val(16), w1 = cells(4), w2 = cells(9); let o = 0;
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = x / n, b = y / n, c = z / n, f = v1(a, b, c) * .5 + v2(a, b, c) * .3 + v3(a, b, c) * .2, w = w1(a, b, c) * .65 + w2(a, b, c) * .35; d[o++] = Math.max(0, Math.min(255, ((f * .55 + w * .6) - .22) * 1.55 * 255)); }
  const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

const SKY = `
uniform vec3 uSun; uniform vec4 uFlash; uniform float uTime;
${HORIZON}`;
const STORM = `
precision highp float; precision highp sampler3D;
layout(location=0) out vec4 oSky; layout(location=1) out vec4 oVol;
in vec2 vUv;
uniform sampler2D tDepth; uniform sampler3D tNoise; uniform mat4 uInv; uniform vec3 uCam; uniform vec2 uNF;
uniform vec4 uT; uniform vec4 uLean; uniform vec3 uDust; uniform float uH, uFire, uSpin, uFrame, uOn, uDrop, uDisc, uCover, uRainy, uOpen; uniform vec3 uZen, uCa, uCb, uSunC; uniform int uSteps;
${SKY}
float N(vec3 p){ return textureLod(tNoise, p, 0.).r; }
vec2 axis(float h){ float k = h / uH; return uT.xy + uLean.xy * k * k + vec2(sin(h*.055 - uTime*1.1), cos(h*.047 - uTime*.9)) * uLean.z * sin(min(k,1.) * 3.1416); }
float rad(float h){ float k = clamp(h / uH, 0., 1.); return uT.z * (.72 + .75 * k) + (uT.z * 1.5 + 5. + uDisc * .055) * k * k * k * k; }
// the funnel grows down out of the cloud: nothing below the tip, tapering above it
float grown(float h){ float tip = uH * (1. - uDrop); return mix(smoothstep(tip - 1., tip + uH * .42, h), 1., smoothstep(.86, 1., uDrop)); }

vec3 deck(vec3 d){
  vec3 hz = horizon(d), sunv = normalize(uSun);
  if (d.y < .004) return hz;
  float az = atan(d.z, d.x) / 6.28318, rain = smoothstep(.45, .8, N(vec3(az * 3., .2, uTime * .002))) * uRainy;     // rain curtains hang in the distance
  vec3 hr = hz * (1. - smoothstep(0., .10, d.y) * rain * .42 * (.7 + .5 * N(vec3(az * 22., d.y * .7 + uTime * .03, .5))));
  float sd = max(dot(d, sunv), 0.), g8 = sd * sd; g8 *= g8; g8 *= g8;
  vec3 blue = mix(hr, uZen, 1. - exp(-d.y * 3.4)) + uSunC * (g8 * .16 + smoothstep(.9992, .9997, sd) * 14.) * uOpen;
  float room = max(uH - uCam.y, 4.), t = room / d.y; vec3 P = uCam + d * t; vec2 ax = axis(uH);
  float n = 0., rr = 0., near = 0., arm = 0., flat_ = 0.;
  for (int i = 0; i < 2; i++) {                      // second look follows the bumps, so the deck has relief
    vec2 r = P.xz - ax; rr = length(r); float a = atan(r.y, r.x + 1e-4) / 6.28318, l = log(rr + 14.);
    near = smoothstep(uDisc * 2.2, uDisc * .4, rr);
    flat_ = N(vec3(P.xz * .0021, uTime * .006)) * .62 + N(vec3(P.zx * .0067 + .3, uTime * .012)) * .38;
    arm = N(vec3(a * 2. + l * .85 + uTime * .05, l * .75, .4 + uTime * .01)) * .62 + N(vec3(a * 5. + l * 1.7 + uTime * .085, l * 1.9, .1)) * .38;
    n = mix(flat_, arm, near * .85);
    float drop = min((n - .35) * 26. + near * near * 9., room * .7);
    if (i == 0) { t = max((room - drop) / max(d.y, .02), 1.); P = uCam + d * t; }
  }
  // your own cloud is a ragged spiral; the rest of the sky fills in as the storm is built
  float twist = atan(P.z - ax.y, P.x - ax.x + 1e-4) + log(rr + 9.) * 2.6 + uTime * .32, band = .5 + .5 * sin(twist * 2.);
  float own = smoothstep(1.10, .70, rr / uDisc + (.55 - arm) * .8 + (.5 - band) * .55 * smoothstep(.12, .7, rr / uDisc));
  float th = mix(.80, -.25, clamp(uCover, 0., 1.)), field = smoothstep(th, th + .17, flat_), alpha = max(own, field);
  vec2 s = normalize(uSun.xz) * 16.; float n2 = N(vec3((P.xz + s) * .0021, uTime * .006)) * .62 + N(vec3((P.zx + s.yx) * .0067 + .3, uTime * .012)) * .38;
  float rel = clamp((n - n2) * 2.2 * (1. - near * .8) + .35, 0., 1.), body = smoothstep(.2, .85, n);
  float thick = mix(smoothstep(th + .05, th + .42, flat_), 1., own); body = mix(body, body * thick, uOpen);
  vec3 c = mix(uCa, uCb, body); c = mix(c, uCb * 1.35, own * (.35 + .4 * band) * smoothstep(1., .1, rr / uDisc));
  float ss = max(dot(normalize(d.xz + 1e-5), normalize(uSun.xz)), 0.);
  c += uSunC * vec3(.75,.55,.42) * rel * (.10 + .5 * ss * ss) * smoothstep(60., 700., t) * (1. - uOpen * .5);
  c *= mix(1., .66, smoothstep(uDisc, 12., rr));
  vec3 fl = P - uFlash.xyz; c += vec3(.62,.72,1.) * uFlash.w * (.25 + n) * 2.6 / (1. + dot(fl, fl) / 5200.);
  c += vec3(1.,.35,.08) * uFire * .5 / (1. + rr * rr / 900.);
  float q = max(t, 0.) / 950., far = 1. - exp(-q * sqrt(q));
  return mix(blue, mix(c, hr, far), alpha * mix(1., 1. - far, uOpen));
}

void main(){
  vec4 q = uInv * vec4(vUv * 2. - 1., 1., 1.); vec3 d = normalize(q.xyz / q.w - uCam);
  oSky = vec4(deck(d), 1.); oVol = vec4(0.,0.,0.,1.);
  if (uOn < .01) return;
  float z = texture(tDepth, vUv).r, end = 1e5;
  if (z < 1.) { vec4 w = uInv * vec4(vUv * 2. - 1., z * 2. - 1., 1.); end = length(w.xyz / w.w - uCam); }
  float R = uT.z, top = uH + 3., skR = R * 2.9 + 5., skH = R * 1.5 + 5.;
  // clip the ray to an upright cylinder and to the layer between ground and cloud
  float B = max(skR * 1.25, length(uLean.xy) + rad(uH) * 1.35 + 4.); vec2 o = uCam.xz - uT.xy; float A = dot(d.xz, d.xz), b = dot(o, d.xz), c = dot(o, o) - B * B, D = b * b - A * c;
  if (D < 0.) return; D = sqrt(D); float t0 = max((-b - D) / A, 0.), t1 = min((-b + D) / A, end);
  float ty = (top - uCam.y) / d.y; if (d.y > 0.) t1 = min(t1, ty); else { t0 = max(t0, uCam.y > top ? ty : 0.); t1 = min(t1, -uCam.y / d.y); }
  float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + uFrame * .618);
  float t = t0, T = 1., s = 1.; vec3 C = vec3(0.), sun = normalize(uSun); vec2 sh = normalize(uSun.xz); t += jit * R * .14;
  for (int i = 0; i < uSteps; i++) {
    if (t > t1 || T < .02) break;
    vec3 p = uCam + d * t; float h = p.y; vec2 v = p.xz - axis(h); float r = length(v), gr = grown(h), f = rad(h) * (.04 + .96 * gr), a = atan(v.y, v.x + 1e-4) / 6.28318;
    float e = length(vec2(length(p.xz - uT.xy) / skR, h / skH)) + (1. - smoothstep(.82, 1., uDrop)) * 3.;
    float gap = min(r - f * 1.32, max((e - 1.3) * min(skR, skH) * .8, 0.) + step(1.3, e) * .2);
    if (gap > 0.) { t += max(gap * .62, R * .1 + .12); continue; }
    s = R * (.10 + .10 * jit) + t * .0012 + f * .025;
    float x = r / f, dens = 0., sk = 0.;
    // stripes climb and wind round the funnel; whole turns keep the seam closed
    float n = N(vec3(a * 2. + h * .011 + uTime * .55 * uSpin, h * .010 - uTime * .22, x * .30));
    float m = N(vec3(a * 5. + h * .034 + uTime * 1.25 * uSpin, h * .030 - uTime * .5, x * .55 + .37));
    float q3 = N(vec3(a * 11. + h * .07 + uTime * 2.3 * uSpin, h * .075 - uTime * .9, x * .9)); float w = n * .52 + m * .32 + q3 * .16;
    dens = smoothstep(1.22, .72, x + (.52 - w) * .95) * (.75 + .5 * w) * smoothstep(.0, .08, gr);
    if (e < 1.3) { float ga = atan(p.z - uT.y, p.x - uT.x + 1e-4) / 6.28318; float g = N(vec3(ga * 3. + uTime * .5 * uSpin, h * .035 - uTime * .28, length(p.xz - uT.xy) * .021)); g = g * .6 + m * .4; sk = smoothstep(1.02, .30, e + (.5 - g) * 1.25) * .62; }
    float dn = max(dens, sk * uOn);
    if (dn > .01) {
      float al = 1. - exp(-dn * s * (2.8 / R + .09)); float side = clamp(dot(v / max(r, .01), sh) * .5 + .5, 0., 1.), k = h / uH;
      float lit = pow(side, 2.4) * smoothstep(.25, .8, w + .12) ; float crev = .22 + 1.05 * smoothstep(.22, .74, w);
      vec3 body = mix(mix(uDust, mix(vec3(.38,.385,.38), uCa, .45), smoothstep(.0, .55, k)), mix(uCb * 1.5, uCa, .22), smoothstep(.45, 1., k));
      body = mix(body, uDust * 1.05, clamp(sk * 1.8 / max(dn, .01), 0., 1.) * (1. - smoothstep(.0, 1.2, h / skH)));
      vec3 L = vec3(.30,.38,.43) * (.55 + .3 * k) * crev + uSunC * 2.3 * lit * (.45 + .75 * crev) * (1. - .82 * smoothstep(.62, 1., k));
      vec3 col = body * L; vec3 fl = p - uFlash.xyz; col += (body + .1) * vec3(.7,.8,1.) * uFlash.w * 4. * (.35 + w) / (1. + dot(fl, fl) / 2600.);
      float heat = uFire * smoothstep(48., 0., h) * smoothstep(.42, .78, w + .1 * sin(uTime * 9. + h * .3)); col = mix(col, vec3(3.1,.62,.05) * (.12 + w * w * 1.9), clamp(heat, 0., 1.));
      al *= mix(1., 1. - smoothstep(uH - 6., uH + 3., h), .9); C += T * al * col; T *= 1. - al;
    }
    t += s;
  }
  float fog = 1. - exp(-pow(length(uCam.xz - uT.xy) / 1000., 1.4)); C = mix(C, horizon(d) * (1. - T), fog); oVol = vec4(C, mix(1., T, uOn));
}`;
const FULL = `out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const pass = (frag, uniforms, extra = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FULL, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, ...extra });

export function createStorm(renderer, scene, camera, { phone }) {
  const HF = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }, V = () => ({ value: null }), C3 = () => ({ value: new THREE.Color() });
  const rt = new THREE.WebGLRenderTarget(4, 4, { ...HF, samples: phone ? 2 : 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
  const vol = new THREE.WebGLRenderTarget(4, 4, { ...HF, count: 2, depthBuffer: false }), mix = new THREE.WebGLRenderTarget(4, 4, { ...HF, depthBuffer: false }), b1 = new THREE.WebGLRenderTarget(4, 4, { ...HF, depthBuffer: false }), b2 = b1.clone(), b3 = b1.clone(), b4 = b1.clone();
  const U = { tDepth: { value: rt.depthTexture }, tNoise: { value: noise3D() }, uInv: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() }, uNF: { value: new THREE.Vector2() }, uT: shared.uTor, uLean: { value: new THREE.Vector4() }, uDust: { value: new THREE.Color(.42, .33, .22) }, uH: { value: 74 }, uFire: { value: 0 }, uSpin: { value: 1 }, uFrame: { value: 0 }, uOn: { value: 0 }, uSteps: { value: phone ? 44 : 64 }, uSun: shared.uSun, uHz: shared.uHz, uHzm: shared.uHzm, uHzg: shared.uHzg, uDrop: shared.uDrop, uDisc: { value: 60 }, uCover: { value: .1 }, uRainy: { value: 0 }, uOpen: { value: 1 }, uZen: C3(), uCa: C3(), uCb: C3(), uSunC: C3(), uFlash: { value: new THREE.Vector4(0, 60, 0, 0) }, uTime: shared.uTime };
  const mStorm = pass(STORM, U);
  const mMix = pass(`precision highp float; layout(location=0) out vec4 o; in vec2 vUv; uniform sampler2D tCol, tDepth, tSky, tVol; uniform mat4 uInv; uniform vec3 uCam; ${SKY}
    void main(){ vec3 c = texture(tCol, vUv).rgb; float z = texture(tDepth, vUv).r; vec4 q = uInv * vec4(vUv*2.-1., z*2.-1., 1.); vec3 w = q.xyz/q.w - uCam; float l = length(w); vec3 d = w / l;
      float a = clamp(texture(tCol, vUv).a, 0., 1.);        // coverage: soft edges and dust let the sky through
      c += texture(tSky, vUv).rgb * (1. - a);
      vec4 v = texture(tVol, vUv); c = c * v.a + v.rgb; for (int i = 0; i < 3; i++) if (!(c[i] >= 0. && c[i] < 40.)) c[i] = c[i] >= 40. ? 40. : 0.;    // a broken pixel must never reach the glow
      o = vec4(c, 1.); }`,
    { tCol: { value: rt.texture }, tDepth: U.tDepth, tSky: { value: vol.textures[0] }, tVol: { value: vol.textures[1] }, uInv: U.uInv, uCam: U.uCam, uSun: U.uSun, uHz: U.uHz, uHzm: U.uHzm, uHzg: U.uHzg, uFlash: U.uFlash, uTime: U.uTime });
  const mBlur = pass(`precision highp float; layout(location=0) out vec4 o; in vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float cut; vec3 g(vec2 p){ vec3 c = texture(t, vUv + p * px).rgb; return cut > 0. ? c * smoothstep(cut, cut * 2.4, max(c.r, max(c.g, c.b))) : c; }
    void main(){ o = vec4(cut > 0. ? (g(vec2(-1.)) + g(vec2(1.,-1.)) + g(vec2(-1.,1.)) + g(vec2(1.))) * .25 : g(vec2(0.)) * .227 + (g(vec2(1.385)) + g(vec2(-1.385))) * .316 + (g(vec2(3.23)) + g(vec2(-3.23))) * .0702, 1.); }`, { t: V(), px: { value: new THREE.Vector2() }, cut: { value: 0 } });
  const mOut = pass(`precision highp float; layout(location=0) out vec4 o; in vec2 vUv; uniform sampler2D tCol, tA, tB; uniform float uTime, uFlashA; uniform vec2 px;
    vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14), 0., 1.); }
    void main(){ vec3 c = texture(tCol, vUv).rgb; c += texture(tA, vUv).rgb * .32 + texture(tB, vUv).rgb * .34;
      c *= 1. + uFlashA * .5; vec2 u = vUv - .5; c *= 1. - dot(u, u) * .55; c = aces(c * 1.12);
      c = pow(c, vec3(1./2.2)); float l = dot(c, vec3(.3,.59,.11)); c = mix(vec3(l), c, 1.14); c = mix(c, c*c*(3.-2.*c), .28);
      c += (fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 60., vec2(12.9898,78.233))) * 43758.5453) - .5) * .022; o = vec4(c, 1.); }`, { tCol: { value: mix.texture }, tA: { value: b1.texture }, tB: { value: b3.texture }, uTime: U.uTime, uFlashA: { value: 0 }, px: { value: new THREE.Vector2() } });
  const tri = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mStorm), fs = new THREE.Scene(), fc = new THREE.Camera(); tri.frustumCulled = false; fs.add(tri);
  const run = (m, to) => { tri.material = m; renderer.setRenderTarget(to); renderer.render(fs, fc); };

  // ---------- lightning: forked ribbons that face the camera
  const bolts = [], BM = () => new THREE.ShaderMaterial({ transparent: true, premultipliedAlpha: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { k: { value: 1 }, col: { value: new THREE.Color(.62, .72, 1) } },
    vertexShader: `attribute vec3 dir; attribute vec2 ew; varying float s; void main(){ vec4 p = modelViewMatrix * vec4(position,1.); vec3 d = normalize((modelViewMatrix * vec4(dir,0.)).xyz); vec3 n = normalize(cross(d, normalize(p.xyz))); p.xyz += n * ew.x * ew.y * max(1., -p.z / 130.); s = ew.x; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform float k; uniform vec3 col; varying float s; void main(){ float a = 1. - abs(s); gl_FragColor = vec4((col * a * a * 2.2 + vec3(1.) * smoothstep(.62,.95,a) * 9.) * k, 0.); }` });
  function bolt(x, z, from, y = 0) {
    const pos = [], dir = [], ew = [], idx = [], seg = (a, b, w) => { const n = pos.length / 3, dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]; for (const [p, s] of [[a, -1], [a, 1], [b, -1], [b, 1]]) { pos.push(...p); dir.push(dx, dy, dz); ew.push(s, w); } idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); };
    const path = (a, b, w, depth) => { let p = a; const n = 9 + (Math.random() * 5 | 0); for (let i = 1; i <= n; i++) { const t = i / n, j = i === n ? 0 : 1, l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * .055, q = [a[0] + (b[0] - a[0]) * t + (Math.random() - .5) * 2 * l * j, a[1] + (b[1] - a[1]) * t + (Math.random() - .5) * l * j, a[2] + (b[2] - a[2]) * t + (Math.random() - .5) * 2 * l * j]; seg(p, q, w * (1 - t * .35)); if (depth && Math.random() < .3) path(q, [q[0] + (Math.random() - .5) * 46, q[1] - 8 - Math.random() * 26, q[2] + (Math.random() - .5) * 46], w * .45, depth - 1); p = q; } };
    path(from, [x, y, z], .75, 2); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('dir', new THREE.Float32BufferAttribute(dir, 3)); g.setAttribute('ew', new THREE.Float32BufferAttribute(ew, 2)); g.setIndex(idx);
    const m = new THREE.Mesh(g, BM()); m.frustumCulled = false; scene.add(m); bolts.push({ m, t: 0, x, z }); U.uFlash.value.set((x + from[0]) / 2, 50, (z + from[2]) / 2, 0); flash = 1;
  }
  let flash = 0; const glow = (x, y, z, k) => { U.uFlash.value.set(x, y, z, 0); flash = Math.max(flash, k); };

  // ---------- soft dust puffs and glowing sparks, both as camera-facing squares
  function sprites(n, additive) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('ip', a); g.setAttribute('ic', b); a.setUsage(THREE.DynamicDrawUsage); b.setUsage(THREE.DynamicDrawUsage);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, premultipliedAlpha: additive, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, vertexShader: `attribute vec4 ip, ic; varying vec4 c; varying vec2 u; void main(){ u = position.xy; c = ic; vec4 p = viewMatrix * vec4(ip.xyz, 1.); p.xy += position.xy * ip.w; gl_Position = projectionMatrix * p; }`,
      fragmentShader: additive ? `varying vec4 c; varying vec2 u; void main(){ float a = max(0., 1. - dot(u,u)); gl_FragColor = vec4(c.rgb * a * a * c.a, 0.); }` : `varying vec4 c; varying vec2 u; void main(){ float r = dot(u,u); float a = smoothstep(1., .1, r + .22 * sin(u.x*7.+c.a*9.) * sin(u.y*6.)); if (a < .01) discard; gl_FragColor = vec4(c.rgb * (.8 + .35 * u.y), a * c.a); }` }));
    m.frustumCulled = false; scene.add(m); const P = Array.from({ length: n }, () => ({ t: 0, T: 0 })); let h = 0;
    return { add(o) { P[h] = { t: 0, vx: 0, vy: 0, vz: 0, g: 0, grow: 0, ...o }; h = (h + 1) % n; }, clear() { P.forEach(p => p.T = 0); }, step(dt) { for (let i = 0; i < n; i++) { const p = P[i], o = i * 4; if (p.t >= p.T) { a.array[o + 3] = 0; b.array[o + 3] = 0; continue; } p.t += dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < .1 && p.g) { p.y = .1; p.vy *= -.4; } const k = Math.max(0, 1 - p.t / p.T); a.array.set([p.x, p.y, p.z, p.s * (additive ? .4 + .6 * k : 1) + p.grow * p.t], o); b.array.set([p.c[0], p.c[1], p.c[2], p.a * (additive ? k : Math.min(1, p.t * 8) * k)], o); } a.needsUpdate = b.needsUpdate = true; } };
  }
  const dust = sprites(phone ? 90 : 160, false), sparks = sprites(phone ? 300 : 600, true);
  function sparkle(x, y, z, n, c, sp = 14, s = .5) { for (let i = 0; i < n; i++) sparks.add({ x, y, z, vx: (Math.random() - .5) * sp, vy: Math.random() * sp, vz: (Math.random() - .5) * sp, g: 18, T: .4 + Math.random() * .8, s: s * (.4 + Math.random()), c, a: 3 }); }
  function fireball(x, y, z, k = 1) { for (let i = 0; i < 46; i++) { const a = Math.random() * 6.28, r = Math.random() * 14 * k; sparks.add({ x: x + Math.cos(a) * r * .4, y: y + Math.random() * 4, z: z + Math.sin(a) * r * .4, vx: Math.cos(a) * r, vy: 6 + Math.random() * 20 * k, vz: Math.sin(a) * r, T: .6 + Math.random() * 1.1, s: 3 + Math.random() * 6 * k, grow: 3, c: [1, .3 + Math.random() * .25, .06], a: 1.3 }); } for (let i = 0; i < 14; i++) dust.add({ x: x + (Math.random() - .5) * 12, y: y + 5 + Math.random() * 10, z: z + (Math.random() - .5) * 12, vy: 7 + Math.random() * 6, T: 3 + Math.random() * 2, s: 5, grow: 3, c: [.05, .045, .04], a: .7 }); }

  // ---------- rain, bent by the wind
  const rn = phone ? 700 : 1300, rg = new THREE.InstancedBufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); rg.setIndex([0, 1, 2, 0, 2, 3]); rg.setAttribute('r', new THREE.InstancedBufferAttribute(new Float32Array(rn * 3).map(() => Math.random()), 3));
  const rain = new THREE.Mesh(rg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: U.uTime, uCam: U.uCam, uT: U.uT, a: { value: .3 } }, vertexShader: `attribute vec3 r; uniform float uTime; uniform vec3 uCam; uniform vec4 uT; varying float f; void main(){ vec3 b = vec3(90.,50.,90.), v = vec3(9.,-46.,5.); vec3 p = mod(r * b + v * uTime * (.85 + r.x * .3) - uCam, b) - b * .5 + uCam; vec2 d = p.xz - uT.xy; float l = length(d); vec3 w = v + vec3(d.y, 0., -d.x) / l * 26. * min(1., 50. / l); w = normalize(w); vec4 q = viewMatrix * vec4(p - w * position.y * 1.7, 1.); vec3 n = normalize(cross((viewMatrix * vec4(w, 0.)).xyz, q.xyz)); q.xyz += n * position.x * .012 * max(1., -q.z * .06); f = smoothstep(2., 9., -q.z) * smoothstep(48., 24., -q.z); gl_Position = projectionMatrix * q; }`, fragmentShader: `varying float f; uniform float a; void main(){ gl_FragColor = vec4(.66,.74,.78, f * a); }` })); rain.frustumCulled = false; scene.add(rain);

  function size(w, h, k) { const W = Math.max(2, w | 0), H = Math.max(2, h | 0); rt.setSize(W, H); mix.setSize(W, H); vol.setSize(Math.max(2, W * k | 0), Math.max(2, H * k | 0)); for (const b of [b1, b2]) b.setSize(Math.max(2, W >> 2), Math.max(2, H >> 2)); for (const b of [b3, b4]) b.setSize(Math.max(2, W >> 4), Math.max(2, H >> 4)); }
  function step(dt) {
    U.uTime.value += dt; flash = Math.max(0, flash - dt * 1.9); const f = flash * (.45 + .55 * Math.sin(U.uTime.value * 63) ** 2); U.uFlash.value.w = f; mOut.uniforms.uFlashA.value = f; dust.step(dt); sparks.step(dt);
    for (let i = bolts.length - 1; i >= 0; i--) { const b = bolts[i]; b.t += dt; b.m.material.uniforms.k.value = Math.max(0, 1 - b.t / .55) * (.5 + .5 * Math.sin(b.t * 70) ** 2); if (b.t > .55) { scene.remove(b.m); b.m.geometry.dispose(); b.m.material.dispose(); bolts.splice(i, 1); } } return f;
  }
  function draw() {
    camera.updateMatrixWorld(); U.uInv.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert(); U.uCam.value.copy(camera.position); U.uFrame.value = (U.uFrame.value + 1) % 64;
    renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, camera); run(mStorm, vol); run(mMix, mix);
    const B = mBlur.uniforms, go = (src, to, cut, x, y) => { B.t.value = src; B.cut.value = cut; B.px.value.set(x, y); run(mBlur, to); }, w = b1.width, h = b1.height, w3 = b3.width, h3 = b3.height;
    go(mix.texture, b1, 1.1, 1 / mix.width, 1 / mix.height); go(b1.texture, b2, 0, 1 / w, 0); go(b2.texture, b1, 0, 0, 1 / h); go(b1.texture, b4, 0, 1.5 / w, 0); go(b4.texture, b3, 0, 0, 1 / h3); go(b3.texture, b4, 0, 1 / w3, 0); go(b4.texture, b3, 0, 0, 1 / h3); run(mOut, null);
  }
  return { U, vol, size, step, draw, bolt, glow, dust, sparks, sparkle, fireball, rain };
}
