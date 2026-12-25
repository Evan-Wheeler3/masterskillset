// Battle effects, portals and the tunnel between worlds. All sprites share one draw call.
import * as THREE from 'three';
import { COMMON } from './shaders.js';
const N = 340;
// kinds: 0 glow, 1 fire, 2 shock ring, 3 shard, 4 petal, 5 void, 6 lightning, 7 spark, 8 water
const V = COMMON + /* glsl */`
attribute vec4 iPos, iKind, iCol, iDir; uniform vec3 uRight, uUp, uFwd; out vec2 vU; flat out vec4 vK; flat out vec4 vC; out vec3 vP;
void main() {
  vU = position.xy; vK = iKind; vC = iCol; float s = iPos.w;
  if (iDir.w > 0.) { vec3 d = iDir.xyz, side = normalize(cross(d, iPos.xyz - uCam) + 1e-5); vP = iPos.xyz + d * iDir.w * position.y * .5 + side * s * position.x; }
  else { float c = cos(iKind.w), q = sin(iKind.w); vec2 p = mat2(c, q, -q, c) * position.xy; vP = iPos.xyz + (uRight * p.x + uUp * p.y) * s; }
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}`;
const F = COMMON + /* glsl */`
in vec2 vU; flat in vec4 vK; flat in vec4 vC; in vec3 vP; out vec4 o;
void main() {
  float r = length(vU), k = vK.x, l = vK.y, a = 0.; vec3 c = vec3(0.), C = vC.rgb;
  if (k < .5) { if (r > 1.) discard; c = C * (pow(1. - r, 2.4) * 1.6 + smoothstep(.34, .10, r) * 2.2) * l; }
  else if (k < 1.5) { if (r > 1.) discard; vec4 n = texture(tNoise, vU * .22 + vec2(vK.z, vK.z * 1.7 - uTime * .22)); float e = smoothstep(0., .42, (1. - r) * 1.15 + n.x * .9 - .62 - (1. - l) * .75); c = mix(C * .5, C * 1.5 + .5, smoothstep(.2, 1., (1. - r) * l + n.x * .4)) * e * 1.5; a = e * .35 * l; }
  else if (k < 2.5) { if (r > 1.) discard; float w = .05 + .12 * l; c = C * (smoothstep(w, 0., abs(r - .84)) * 2.2 + smoothstep(.84, .2, r) * smoothstep(.3, .84, r) * .35) * l * l; }
  else if (k < 3.5) { float y = vU.y, w = (1. - abs(y)) * 1.1; float d = abs(vU.x) / max(w, .001); if (d > 1.) discard; float f = vU.x > 0. ? 1. : .45; a = .9 * min(1., l * 4.); c = (C * (.3 + .9 * f) + pow(1. - d, 4.) * .9) * a; }
  else if (k < 4.5) { float w = sqrt(max(0., 1. - vU.y * vU.y)) * (.55 + .25 * vU.y); if (abs(vU.x) > w) discard; a = min(1., l * 4.); c = C * (.5 + .5 * smoothstep(1., -.6, vU.y) + .3 * smoothstep(.1, .0, abs(vU.x))) * a; }
  else if (k < 5.5) { if (r > 1.) discard; float n = texture(tNoise, vec2(atan(vU.y, vU.x) * .16 + vK.z, r * .4 - uTime * .3)).x, rim = smoothstep(.20, .02, abs(r - .60 - (n - .5) * .3)); a = smoothstep(.68, .52, r) * .95 * min(1., l * 3.); c = C * (rim * 2.6 + pow(1. - r, 2.) * .4 * step(.6, r)) * min(1., l * 2.); }
  else if (k < 6.5) { float t = floor(uTime * 22.) * .37 + vK.z * 7., y = vU.y * vC.a, q = 1. - pow(abs(vU.y), 6.); float j = (texture(tNoise, vec2(y * .10 + t, vK.z)).x - .5) * 1.5 * q, m = (texture(tNoise, vec2(y * .23 - t, vK.z + .5)).x - .5) * 2. * q; c = (C + .6) * (smoothstep(.09, .0, abs(vU.x - j)) * 5. + smoothstep(.05, .0, abs(vU.x - m)) * 2.4) * l + C * pow(max(0., 1. - abs(vU.x - j)), 5.) * .8 * l; }
  else if (k < 7.5) { if (r > 1.) discard; float x = max(0., 1. - abs(vU.x) * 9.) * (1. - abs(vU.y)) + max(0., 1. - abs(vU.y) * 9.) * (1. - abs(vU.x)); c = (C + .3) * (x * 2. + pow(1. - r, 5.) * 2.) * l; }
  else { if (r > 1.) discard; float w = 1. + .10 * sin(atan(vU.y, vU.x) * 3. + uTime * 9. + vK.z * 30.); r *= w; if (r > 1.) discard; a = .45 * l; c = (C * (.35 + .9 * smoothstep(.5, 1., r)) + vec3(1.2) * smoothstep(.22, .0, length(vU - vec2(-.35, .4)))) * l; }
  o = vec4(c * exp(-length(vP - uCam) * uFog * .5), a);
}`;
const PV = COMMON + /* glsl */`
out vec2 vU; out vec3 vP; void main() { vU = position.xy; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const PF = COMMON + /* glsl */`
uniform vec3 uA, uB; uniform float uOpen, uPick; in vec2 vU; in vec3 vP; out vec4 o;
void main() {
  float r = length(vU) * 1.32, a = atan(vU.y, vU.x); if (r > 1.32) discard; float q = r / max(uOpen, .01);
  float n = texture(tNoise, vec2(a / 6.2832 * 2. + q * .5 - uTime * .05, q * .5 - uTime * .22)).x, m = texture(tNoise, vec2(a / 6.2832 * 3. - q * .8 + uTime * .04, q * .28 + uTime * .12)).y;
  float film = smoothstep(1., .96, q), rim = smoothstep(.13, .0, abs(q - 1. - (n - .5) * .10));
  vec3 c = mix(uA, uB, smoothstep(.25, .75, n + (vU.y * .35))) * (.45 + .8 * n + .9 * m * m); c *= .55 + .9 * smoothstep(.2, 1., q);
  float spark = step(.93, texture(tNoise, vec2(a * .8 - uTime * .06, q * .9)).w) * smoothstep(.75, 1., q);
  vec3 col = c * film * .85 + (uB * 1.4 + .35) * rim * (1.6 + 1.6 * uPick) + spark * film; o = vec4(haze(col, vP), film * .82 + rim * .4);
}`;
const TF = COMMON + /* glsl */`
uniform vec3 uA, uB; uniform float uMixT; in vec2 vU; in vec3 vP; out vec4 o;
void main() {
  float a = vU.x, z = vU.y, t = uTime; float f = texture(tNoise, vec2(a * 2. + z * .35, z * 1.1 + t * .75)).x, g = texture(tNoise, vec2(a * 5. - z * .5, z * .32 + t * 1.4)).z, h = texture(tNoise, vec2(a * 9., z * .10 + t * 2.1)).w;
  vec3 c = mix(uA, uB, smoothstep(.2, .8, uMixT + (f - .5) * .8)); vec3 col = c * (.12 + 1.1 * pow(f, 2.2)) + c * smoothstep(.62, .95, g) * 1.4 + (c + .5) * smoothstep(.86, .98, h) * 2.2;
  col += (c * .8 + .5) * smoothstep(.55, 1., z) * 3.2; o = vec4(col, 1.);
}`;
export function makeFx(scene, material, mesh) {
  const g = new THREE.InstancedBufferGeometry(), at = k => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }; g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const P = at('iPos'), K = at('iKind'), C = at('iCol'), D = at('iDir'), pre = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
  const m = mesh(g, material(V, F, {}, pre), 8); m.layers.enable(1); const live = [], quad = new THREE.BufferGeometry(); quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); quad.setIndex([0, 1, 2, 0, 2, 3]);
  const v3 = () => ({ value: new THREE.Vector3() }), ports = [0, 1, 2].map(() => { const u = { uA: v3(), uB: v3(), uOpen: { value: 0 }, uPick: { value: 0 } }, o = mesh(quad, material(PV, PF, u, pre), 5); o.visible = false; o.u = u; return o; });
  const tu = { uA: v3(), uB: v3(), uMixT: { value: 0 } }, tg = new THREE.CylinderGeometry(15, .2, 460, 48, 24, true); tg.rotateX(Math.PI / 2); { const p = tg.attributes.position, u = tg.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, u.getX(i), .5 - p.getZ(i) / 460); }
  const tunnel = mesh(tg, material(COMMON + 'out vec2 vU; out vec3 vP; void main() { vU = uv; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', TF, tu, { side: THREE.DoubleSide, depthWrite: false, depthTest: false }), -5); tunnel.visible = false; tunnel.layers.set(1);
  return {
    ports, tunnel, tu, live, mesh: m,
    // p, v: [x, y, z]; len seconds; size from s0 to s1; dir + long make it a streak
    add(o) { if (live.length >= N) live.shift(); live.push({ v: [0, 0, 0], len: 1, s0: 1, s1: 1, kind: 0, col: [1, 1, 1], grav: 0, drag: 0, rot: Math.random() * 6.28, spin: 0, seed: Math.random(), wait: 0, long: 0, ...o, p: [...o.p], t: 0 }); },
    clear() { live.length = 0; },
    tick(dt) {
      let n = 0; for (let i = live.length - 1; i >= 0; i--) { const f = live[i]; if (f.wait > 0) { f.wait -= dt; continue; } f.t += dt; if (f.t >= f.len) { live.splice(i, 1); continue; }
        if (f.to) { const k = 1 - Math.exp(-dt * (f.pull || 6)); for (let j = 0; j < 3; j++) f.v[j] += ((f.to[j] - f.p[j]) * (f.pull || 6) - f.v[j]) * k; } f.v[1] -= f.grav * dt; const d = Math.exp(-dt * f.drag); for (let j = 0; j < 3; j++) { f.v[j] *= d; f.p[j] += f.v[j] * dt; } f.rot += f.spin * dt;
        const q = f.t / f.len, s = f.s0 + (f.s1 - f.s0) * q, l = Math.min(1, f.t * 14) * (f.flat ? 1 : 1 - q * q); P.setXYZW(n, ...f.p, s); K.setXYZW(n, f.kind, l, f.seed, f.rot); C.setXYZW(n, ...f.col, f.long); let L = 0, d3 = f.dir; if (f.long) { L = f.long; if (!d3) { const v = Math.hypot(...f.v) || 1; d3 = [f.v[0] / v, f.v[1] / v, f.v[2] / v]; } } D.setXYZW(n, ...(d3 || [0, 1, 0]), L); n++; }
      g.instanceCount = n; m.visible = n > 0; if (n) for (const a of [P, K, C, D]) a.needsUpdate = true;
    },
  };
}
