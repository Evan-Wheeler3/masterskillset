// What lives below the surface, and the gates. Everything here repeats in a 128 m box around the camera, so it costs no work per frame.
import * as THREE from 'three';
import { COMMON } from './shaders.js';
import { rng, noise, makeSea } from './shapes.js';

const BED = /* glsl */`
float bed(vec2 p) { return -32.5 + 8. * (textureLod(tNoise, p / 256., 0.).x - .5) + 2.4 * (textureLod(tNoise, p / 64., 0.).x - .5); }
// Keep a seeded point inside the box that travels with the camera
vec2 wrap(vec2 s) { vec2 q = mod(s - uCam.xz, 128.); return uCam.xz + vec2(q.x - 64., q.y - 122.); }
`;
const BED_V = COMMON + BED + /* glsl */`
uniform vec2 uSeaPos; out vec3 vP, vN;
void main() { vec2 p = position.xz + uSeaPos; float h = bed(p), e = 1.5; vP = vec3(p.x, h, p.y); vN = normalize(vec3(h - bed(p + vec2(e, 0.)), e, h - bed(p + vec2(0., e)))); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`;
const BED_F = COMMON + /* glsl */`
in vec3 vP, vN; out vec4 o;
void main() {
  vec2 p = vP.xz; vec4 r = texture(tRock, p / 16.), n = texture(tNoise, p / 64.); float w = sin(p.y * 2.945 + n.x * 22. + p.x * .4);
  vec3 N = normalize(vN + vec3(0., 0., w * .16 * (1. - smoothstep(20., 60., length(vP - uCam)))) + vec3(r.x - .5, 0., r.y - .5) * .7);
  vec3 sand = mix(vec3(.42, .37, .27), vec3(.62, .56, .42), n.w * .5 + r.z * .5) * (.86 + .14 * w);
  float weed = smoothstep(.52, .64, texture(tNoise, p / 32. + .3).x); vec3 alb = mix(sand, vec3(.09, .15, .08) * (.5 + r.z), weed * .8);
  o = vec4(haze(sunken(alb, N, vP, 1.), vP), 1.);
}`;
const CORAL_V = COMMON + BED + /* glsl */`
attribute vec4 aSeed; uniform float uSway; out vec3 vP, vN; out vec3 vC; out float vT;
void main() {
  vec2 b = wrap(aSeed.xy * 128.); float d = uCam.z - b.y, s = (uSway > .5 ? .6 + 1.0 * aSeed.z : 1.1 + 1.4 * aSeed.z * aSeed.z) * smoothstep(122., 98., d) * (uSway > .5 ? smoothstep(5., 26., length(b - uCam.xz)) : 1.), a = aSeed.w * 40., c = cos(a), q = sin(a);
  vec3 p = position * s; p.xz = mat2(c, q, -q, c) * p.xz; vN = normal; vN.xz = mat2(c, q, -q, c) * vN.xz; vT = position.y;
  float k = uSway * position.y * position.y * .010; p.x += sin(uTime * .9 + b.x * .2 + position.y * .35) * k; p.z += cos(uTime * .7 + b.y * .2 + position.y * .3) * k;
  vP = vec3(b.x, bed(b) - .25, b.y) + p; if (uSway > .5) { vec3 w = vP - uRay.xyz; float r = length(w); vP.xz += w.xz / max(r, .6) * 7. * exp(-r * .22) * smoothstep(0., 5., position.y); }   // kelp bends out of your way
  vC = vec3(aSeed.w, aSeed.z, 0.); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}`;
const CORAL_F = COMMON + /* glsl */`
uniform float uSway; in vec3 vP, vN, vC; in float vT; out vec4 o;
void main() {
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; float n = texture(tNoise, vP.xy * .35 + vP.z * .23).x, d = texture(tNoise, vP.xz * .9 + vP.y * .8).w;
  if (uSway > .1 && uSway < .5 && (texture(tNoise, vP.xy * .22 + vP.z * .13).y < .30 || n > .62)) discard;   // sea fans are lace
  vec3 a = vec3(1.0, .22, .16), b = vec3(1.0, .52, .12), c = vec3(.72, .20, .80), e = vec3(.95, .75, .45); float h = vC.x * 4.;
  vec3 alb = h < 1. ? mix(a, b, h) : h < 2. ? mix(b, c, h - 1.) : h < 3. ? mix(c, e, h - 2.) : mix(e, a, h - 3.);
  if (uSway > .5) alb = mix(vec3(.10, .17, .04), vec3(.42, .46, .10), n) * (.5 + vT * .05); else alb *= (.55 + .6 * n + .4 * d) * (.6 + .3 * vT);
  vec3 col = sunken(alb, N, vP, 1.); if (uSway > .5) col += alb * uWaterTop * 1.6 * pow(max(dot(normalize(vP - uCam), normalize(uSun + vec3(0., .6, 0.))), 0.), 2.);
  col += uGlowCol * uNight * (uSway > .5 ? 0. : .55 * smoothstep(.55, .75, d) * smoothstep(.4, 1.6, vT));     // reefs glow at night
  o = vec4(haze(col, vP), 1.);
}`;
const FISH_V = COMMON + BED + /* glsl */`
attribute vec4 aSeed; attribute float aSchool; out vec3 vP, vN, vL; out float vK;
void main() {
  float k = aSchool, dir = mod(k, 2.) * 2. - 1.; vec2 c = wrap(vec2(fract(k * .381) * 128. + uTime * dir * (2. + mod(k, 3.)), fract(k * .618) * 128.));
  vec3 q = (aSeed.xyz - .5) * vec3(15., 6., 10.); float t = uTime * .5 + k; q += vec3(sin(t + q.z * .4), sin(t * 1.3 + q.x * .3) * .7, cos(t * .8 + q.x * .3)) * 1.7;
  vec3 at = vec3(c.x, -7. - 13. * fract(k * .27), c.y) + q; vec3 away = at - uRay.xyz; float r = length(away); at += away / max(r, .5) * 9. * exp(-r * .16);   // they part round you
  float s = (.55 + .5 * aSeed.w) * smoothstep(122., 100., uCam.z - c.y); vec3 p = position * s; p.z += sin(uTime * 11. + aSeed.w * 40. - position.x * 2.4) * .16 * s * (1. - position.x);
  p.x *= dir; vP = at + p; vN = vec3(normal.x * dir, normal.y, normal.z); vL = position; vK = fract(k * .43); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}`;
const FISH_F = COMMON + /* glsl */`
in vec3 vP, vN, vL; in float vK; out vec4 o;
void main() { vec3 a = mix(vec3(1., .55, .08), vec3(.12, .45, .95), step(.4, vK)); a = mix(a, vec3(.75, .8, .82), step(.72, vK)); a = mix(a, vec3(.9), smoothstep(.05, -.12, vL.y) * .7); a *= 1. - .8 * smoothstep(.06, .03, abs(abs(vL.x - .15) - .25));
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; o = vec4(haze(sunken(a, N, vP, 1.) + uWaterTop * .5 * pow(max(N.y, 0.), 3.) + uGlowCol * uNight * .25 * a, vP), 1.); }`;
const JELLY_V = COMMON + BED + /* glsl */`
attribute vec4 aSeed; out vec3 vP, vN; out float vY;
void main() { vec2 c = wrap(aSeed.xy * 128. + uTime * vec2(.3, .2)); float f = uTime * 1.8 + aSeed.w * 30., s = (.8 + 1.6 * aSeed.z) * smoothstep(122., 100., uCam.z - c.y); vec3 p = position; vY = p.y;
  float pulse = sin(f - max(-p.y, 0.) * .8); p.xz *= p.y > -.35 ? 1. + .16 * pulse * (1. - p.y) : 1. + .1 * pulse; p.x += p.y < -.2 ? sin(f * .6 + p.y * 1.1) * .16 * -p.y : 0.; p.y += pulse * .12;
  vec3 o = vec3(c.x, -5. - 15. * aSeed.w + sin(uTime * .3 + aSeed.x * 20.) * 2., c.y); { vec3 w = o - uRay.xyz; float r = length(w); o += w / max(r, .5) * 8. * exp(-r * .28); } vP = o + p * s; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`;
const JELLY_F = COMMON + /* glsl */`
in vec3 vP, vN; in float vY; out vec4 o;
void main() { vec3 v = normalize(uCam - vP); float f = pow(clamp(1. - abs(dot(normalize(vN), v)), 0., 1.), 1.6), d = length(uCam - vP); vec3 c = mix(uGlowCol, vec3(1., .45, .8), smoothstep(.3, -1.5, vY));
  o = vec4(c * (.10 + .75 * f) * (.35 + .9 * uNight) * exp(-d * .022) * smoothstep(-5., -.5, vY), 1.); }`;
const BEAM_V = COMMON + BED + /* glsl */`
attribute vec4 aSeed; out vec2 vU; out vec3 vP; out float vS;
void main() { vec2 c = wrap(aSeed.xy * 128.); vec2 f = normalize(c - uCam.xz); float y = position.y * -27.; vec3 l = normalize(uSun + vec3(0., .9, 0.)); vP = vec3(c.x, y + 1., c.y) + vec3(-f.y, 0., f.x) * position.x * (2. + 5. * aSeed.z) * (1. + position.y * .6) + l * vec3(1., 0., 1.) * y / l.y;
  vU = position.xy; vS = aSeed.w; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`;
const BEAM_F = COMMON + /* glsl */`
in vec2 vU; in vec3 vP; in float vS; out vec4 o;
void main() { float d = length(vP - uCam), a = max(1. - vU.x * vU.x, 0.); a *= a * (1. - vU.y) * smoothstep(.30, .66, texture(tNoise, vec2(vU.x * .12 + vS + uTime * .012, vS * 7. + uTime * .017)).x); o = vec4(uWaterTop * a * .62 * exp(-d * .012) * smoothstep(6., 22., d), 1.); }`;

// Gates
const GATE_V = COMMON + /* glsl */`
uniform float uMirror; out vec3 vP, vN, vL; void main() { vec4 w = modelMatrix * vec4(position, 1.); vL = position; vN = mat3(modelMatrix) * normal; if (uMirror > .5) w.y = max(w.y, .05); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const GATE_F = COMMON + /* glsl */`
uniform vec2 uGate; in vec3 vP, vN, vL; out vec4 o;       // x how full, y open
void main() {
  float an = atan(vL.x, vL.y) / 6.2831853 + .5, seg = an * 36., f = fract(seg), r = length(vL.xy); vec3 N = normalize(vN), v = normalize(uCam - vP);
  vec4 t = texture(tRock, vec2(an * 9., r * .12 + vL.z * .1)); float joint = smoothstep(.03, .07, min(f, 1. - f)); N = normalize(N + vec3(t.x - .5, t.y - .5, 0.) * .9);
  vec3 alb = mix(vec3(.16, .17, .20), vec3(.42, .42, .44), t.z) * (.35 + .65 * joint);
  vec3 col = uUnder > .5 ? sunken(alb, N, vP, 1.) : alb * (uSunCol * clamp(dot(N, uSun), 0., 1.) + mix(uAmbLow, uAmbTop, N.y * .5 + .5)) + alb * uFlash * 3.;
  float rune = smoothstep(.30, .22, abs(f - .5)) * smoothstep(.42, .30, abs(r - 24.)) * step(.5, vL.z), ring = smoothstep(.10, .02, abs(abs(r - 24.) - .75)) * step(.5, vL.z);
  float a = 1. - abs(an * 2. - 1.), lit = smoothstep(uGate.x + .012, uGate.x - .012, a);                 // fills from the foot up both sides
  col += (rune + ring * .7) * mix(vec3(.05, .06, .07), vec3(1., .74, .30) * (2.4 + 2.5 * uGate.y), lit);
  o = vec4(haze(col, vP), 1.);
}`;
const FILM_F = COMMON + /* glsl */`
uniform vec2 uGate; in vec3 vP, vN, vL; out vec4 o;
void main() { float r = length(vL.xy) / 22.5, a = atan(vL.y, vL.x); vec2 q = vL.xy * .02; float n = texture(tNoise, q + vec2(uTime * .02, r * .2)).x, m = texture(tNoise, q * 2.3 - uTime * .03 + n * .2).z;
  float e = smoothstep(.62, 1., r) * .5 + smoothstep(.35, 1.1, m) * .28; float near = smoothstep(5., 60., length(vP - uCam)); o = vec4(mix(vec3(1., .74, .30), uGlowCol, m) * e * (.10 * uGate.x + .85 * uGate.y) * near, 1.); }`;
const PILLAR_F = COMMON + /* glsl */`
uniform vec2 uGate; in vec3 vP, vN, vL; out vec4 o;
void main() { vec3 v = normalize(uCam - vP); float f = pow(abs(dot(normalize(vN), v)), 2.5), n = texture(tNoise, vec2(vL.x * .05, vL.y * .006 - uTime * .12)).x; o = vec4(vec3(1., .78, .42) * f * (.10 + .20 * uGate.x + 1.1 * uGate.y) * (.5 + n) * smoothstep(700., 100., vL.y) * (1. - uUnder * .9), 1.); }`;

export function makeDeep(parts, scene, mirror, material, mesh, U) {
  const r = rng(77), group = parts.deep = new THREE.Group(), add = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }; group.visible = false; scene.add(group);
  const many = (geom, n, mat, order = 0, extra) => { const g = new THREE.InstancedBufferGeometry(); g.index = geom.index; for (const k in geom.attributes) g.setAttribute(k, geom.attributes[k]); g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(n * 4).map(() => r()), 4)); extra?.(g); g.instanceCount = n; return mesh(g, mat, order, group); };
  mesh(makeSea(46, 80, 230), material(BED_V, BED_F), 0, group);
  const stiff = material(CORAL_V, CORAL_F, { uSway: { value: 0 } }, { side: THREE.DoubleSide }), soft = material(CORAL_V, CORAL_F, { uSway: { value: 1 } }, { side: THREE.DoubleSide }), lace = material(CORAL_V, CORAL_F, { uSway: { value: .3 } }, { side: THREE.DoubleSide });
  many(branching(3), 95, stiff); many(branching(8), 80, stiff); many(brain(), 60, stiff); many(fan(), 90, lace); many(kelp(), 70, soft);
  many(fish(), 300, material(FISH_V, FISH_F, {}, { side: THREE.DoubleSide }), 0, g => g.setAttribute('aSchool', new THREE.InstancedBufferAttribute(new Float32Array(300).map((_, i) => i / 38 | 0), 1)));
  many(jelly(), 14, material(JELLY_V, JELLY_F, {}, add), 5); many(quad(), 22, material(BEAM_V, BEAM_F, {}, add), 6);
  // The gate: a stone ring half sunk in the sea, a film of light across it and a pillar above it that shows the way
  const G = { uGate: { value: new THREE.Vector2() } }; parts.gateU = G.uGate; const ring = new THREE.TorusGeometry(24, 2.1, 10, 108), film = new THREE.CircleGeometry(22.5, 48), pil = new THREE.CylinderGeometry(5, 5, 700, 20, 8, true); pil.translate(0, 372, 0);
  parts.gate = [mesh(ring, material(GATE_V, GATE_F, G), 0), mesh(film, material(GATE_V, FILM_F, G, add), 5), mesh(pil, material(GATE_V, PILLAR_F, G, add), 5), mesh(ring, material(GATE_V, GATE_F, { ...G, uMirror: { value: 1 } }), 0, mirror)];
}

// ---- Shapes
const geo = (pos, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
function branching(seed) {
  const r = rng(seed), pos = [], idx = [], S = 5;
  const limb = (p, d, len, w, depth) => { const b = pos.length / 3, u = new THREE.Vector3(1, 0, 0).cross(d).normalize(), v = new THREE.Vector3().crossVectors(d, u), end = p.clone().addScaledVector(d, len);
    for (const [q, k] of [[p, w], [end, w * .72]]) for (let i = 0; i < S; i++) { const a = i / S * 6.283, e = q.clone().addScaledVector(u, Math.cos(a) * k).addScaledVector(v, Math.sin(a) * k); pos.push(e.x, e.y, e.z); } const tip = end.clone().addScaledVector(d, w * .8); pos.push(tip.x, tip.y, tip.z);
    for (let i = 0; i < S; i++) { const j = (i + 1) % S; idx.push(b + i, b + i + S, b + j, b + j, b + i + S, b + j + S, b + i + S, b + 2 * S, b + j + S); }
    if (depth) for (let k = 0; k < 2 + (r() < .4 ? 1 : 0); k++) limb(end, d.clone().add(new THREE.Vector3(r() - .5, r() * .45, r() - .5).multiplyScalar(1.5)).normalize(), len * (.62 + r() * .3), w * .7, depth - 1); };
  for (let k = 0; k < 3; k++) limb(new THREE.Vector3((r() - .5) * .6, 0, (r() - .5) * .6), new THREE.Vector3(r() - .5, 1.1, r() - .5).normalize(), .85, .2, 2); return geo(pos, idx);
}
function brain() { const g = new THREE.SphereGeometry(1.25, 14, 9), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = .8 + .5 * noise(p.getX(i) * 1.6 + 5, p.getY(i) * 1.6, p.getZ(i) * 1.6); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * .8 + .3, p.getZ(i) * k); } g.computeVertexNormals(); return g; }
function fan() { const pos = [], idx = []; for (let j = 0; j <= 5; j++) for (let i = 0; i <= 10; i++) { const a = (i / 10 - .5) * 2.7, q = .2 + j / 5 * (2.1 + .4 * noise(i * .8, 2, 1)); pos.push(Math.sin(a) * q, Math.cos(a) * q * .9 + .3, .28 * Math.sin(i * .9) * j / 5); } for (let j = 0; j < 5; j++) for (let i = 0; i < 10; i++) { const a = j * 11 + i; idx.push(a, a + 1, a + 11, a + 1, a + 12, a + 11); } return geo(pos, idx); }
function kelp() { const pos = [], idx = []; for (let k = 0; k < 4; k++) { const a = k * 1.7, x0 = Math.cos(a) * .9, z0 = Math.sin(a) * .9, H = 11 + k * 2.2, b = pos.length / 3; for (let j = 0; j <= 14; j++) { const t = j / 14, w = (.34 + .16 * Math.sin(j * 2.2)) * (1 - t * t * .9), tw = a + t * 3; pos.push(x0 + Math.cos(tw) * w, t * H, z0 + Math.sin(tw) * w, x0 - Math.cos(tw) * w, t * H, z0 - Math.sin(tw) * w); if (j) { const c = b + j * 2; idx.push(c - 2, c - 1, c, c - 1, c + 1, c); } } } return geo(pos, idx); }
function fish() { return geo([1, 0, 0, .35, .30, 0, .35, 0, .13, .35, -.26, 0, .35, 0, -.13, -.55, .03, 0, -1, .32, 0, -1, -.30, 0, -.78, 0, 0], [0, 1, 2, 0, 2, 3, 0, 4, 1, 0, 3, 4, 5, 2, 1, 5, 3, 2, 5, 1, 4, 5, 4, 3, 5, 6, 8, 5, 8, 7]); }
function jelly() { const prof = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * 1.75; prof.push(new THREE.Vector2(Math.sin(a) * 1.0 + .001, Math.cos(a) * .85)); } const g = new THREE.LatheGeometry(prof.reverse(), 16), pos = [...g.attributes.position.array], idx = [...g.index.array]; for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283, q = k % 3 ? .75 : .25, b = pos.length / 3, L = k % 3 ? 3.4 : 4.6; for (let j = 0; j <= 8; j++) { const w = .05 * (1 - j / 9), y = -.1 - j / 8 * L; pos.push(Math.cos(a) * q - Math.sin(a) * w, y, Math.sin(a) * q + Math.cos(a) * w, Math.cos(a) * q + Math.sin(a) * w, y, Math.sin(a) * q - Math.cos(a) * w); if (j) { const c = b + j * 2; idx.push(c - 2, c - 1, c, c - 1, c + 1, c); } } } return geo(pos, idx); }
function quad() { return geo([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], [0, 1, 2, 0, 2, 3]); }
