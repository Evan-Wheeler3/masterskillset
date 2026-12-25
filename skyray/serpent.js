// The serpents: one per sea. The body follows a curve through the course, so it weaves between rocks and in and out of the water.
// You break it from the tail: each heart you strike cuts the body shorter. Rules first, drawing below.
import * as THREE from 'three';
import { COMMON } from './shaders.js';
import { clamp, mix, smooth, noise } from './shapes.js';
import { centre } from './course.js';

export const SERPENTS = [
  { name: 'the Ember Serpent', hearts: 4, skin: [.30, .10, .05], glow: [1.0, .42, .10], every: 5.0, moves: ['fan'] },
  { name: 'the Storm Serpent', hearts: 5, skin: [.05, .09, .15], glow: [.45, .75, 1.6], every: 5.3, moves: ['fan', 'bolts'] },
  { name: 'the Frost Serpent', hearts: 5, skin: [.26, .40, .50], glow: [.35, 1.1, 1.5], every: 4.6, moves: ['wall', 'seek', 'fan'] },
  { name: 'the Blossom Serpent', hearts: 6, skin: [.34, .08, .17], glow: [1.5, .35, .75], every: 4.5, moves: ['fan', 'wall', 'bolts', 'seek'] },
];
const SEG = 13, TAIL = 9, NECK = 24, OPEN = [1.7, 4.4], N = 32, GAP = 38;

export class Serpent {
  constructor(sea, from) { const d = this.def = SERPENTS[sea % 4]; this.sea = sea; this.max = this.n = d.hearts + (sea > 3 ? 1 : 0); this.hz = from - 75; this.t = 0; this.off = 1; this.side = Math.random() < .5 ? -1 : 1; this.atk = 2; this.since = 9; this.second = 0; this.move = 0; this.cut = 0; this.dying = 0; this.state = 'enter'; this.shots = []; this.waves = []; }
  // Where the body is at any distance along the course
  at(course, z) { const s = course.safe(z), o = this.off, arch = smooth(8, 45, z - this.hz);      // the far body rears up in great arcs, the near end stays within reach
    return { x: centre(z) + clamp(s.x + 4.6 * Math.sin(z * .055 + this.sea), -19, 19) * (1 - o) + this.side * 11 * o, y: (s.y < -3 ? s.y + (2.5 + 2 * arch) * Math.sin(z * .085) : mix(s.y + 1.5, 9, arch) + (3.5 + 9 * arch) * Math.sin(z * .085)) * (1 - o * .5) + 10 * o }; }
  update(dt, g, course) {
    this.t += dt; this.cut = Math.max(0, this.cut - dt * 2);
    if (this.state === 'dying') { this.dying += dt / 2.4; this.hz += g.base * dt; return; }
    const gap = this.hz - g.z, hold = g.surge > 0 ? 0 : 1;
    if (this.state === 'enter') { this.hz += (g.base + 38) * dt; if (gap > GAP) this.state = 'fight'; } else { this.off = Math.max(0, this.off - dt * .8); this.hz += (g.base + hold * clamp((GAP - gap) * 1.6, -10, 34)) * dt; }
    if (this.state !== 'fight' || this.off > 0) return;
    this.since += dt; const next = () => { this.attack(this.def.moves[this.move++ % this.def.moves.length], g, course); return this.last; };
    if (this.second > 0 && (this.second -= dt) <= 0) return next();
    if ((this.atk -= dt) <= 0) { this.atk = this.def.every; this.since = 0; if (this.n <= this.max / 2) this.second = 1.0; return next(); }          // angry: two attacks in a row
  }
  // The heart is guarded except for a few seconds after each attack
  get open() { return this.state === 'fight' && this.off <= 0 && this.since > OPEN[0] && this.since < OPEN[1]; }
  attack(kind, g, course) {
    const z = this.hz + this.n * SEG + 6, h = this.at(course, z), wx = centre(g.z) + g.x; this.last = kind;
    const shot = (x, y, z, aimX, aimY, T, seek = 0) => this.shots.push({ x, y, z, vx: (aimX - x) / T, vy: (aimY - y) / T, vz: g.base - (z - g.z) / T, r: 1.5, seek, t: 0 });
    if (kind === 'fan') { const n = this.sea > 1 ? 5 : 3, T = 2.5, tz = g.z + g.base * T, s = course.safe(tz), up = Math.random() < .5; for (let i = 0; i < n; i++) { const k = i - (n - 1) / 2; shot(h.x, h.y, z, centre(tz) + mix(s.x, g.x, .3) + (up ? k * 3.2 : k * 7.6), mix(s.y, g.y, .3) + (up ? k * 6.4 : (i % 2) * 3.5), T); } }
    if (kind === 'seek') for (const s of [-1, 1]) shot(h.x + s * 3, h.y + 2, z, centre(g.z + g.base * 3) + g.x + s * 12, g.y + 5, 3.0, 1);
    if (kind === 'wall') { const wz = g.z + g.base * 3.3 + 10, s = course.safe(wz), under = s.y < -2, ox = (Math.random() < .5 ? -1 : 1) * 4, oy = under || s.y > 10 ? 0 : 4; for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const x = -21 + i * 8.4 + (j % 2) * 4.2, y = under ? -3 - j * 4.6 : 2.2 + j * 7; if (Math.hypot(x - s.x - ox, y - s.y - oy) > 5.6) this.shots.push({ x: centre(wz) + x, y, z: wz + (j % 2) * 3, vx: 0, vy: 0, vz: 0, r: 1.35, seek: 0, t: 0 }); } }
    if (kind === 'bolts') { const n = this.sea > 1 ? 4 : 3; for (let i = 0; i < n; i++) { const wz = g.z + g.base * (2.3 + i * .55), s = course.safe(wz), sd = i % 2 ? 1 : -1, x = s.x + sd * (3.2 + 2.2 * Math.random()); this.waves.push({ x: centre(wz) + x, z: wz, t: 0, on: 1.35 + i * .2, r: 2.6 }); } }
  }
  // Moves the shots. Calls hit() when one touches the ray, graze() when one only just misses
  hazards(dt, g, wx, hit, graze, pop) {
    this.shots = this.shots.filter(s => {
      s.t += dt; if (s.seek && s.z - g.z > 14) { s.vx += clamp((wx - s.x) * 1.3 - s.vx, -13, 13) * dt; s.vy += clamp((g.y - s.y) * 1.3 - s.vy, -13, 13) * dt; } s.x += s.vx * dt; s.y += s.vy * dt; const z0 = s.z; s.z += s.vz * dt; const dz = s.z - g.z; if (dz < -14) return false;
      if (Math.abs(dz) < 2.2 || (z0 - g.z + g.speed * dt > 0 && dz < 0)) { const c = Math.cos(g.roll), q = Math.sin(g.roll), dx = s.x - wx, dy = s.y - g.y, along = clamp(dx * c + dy * q, -3.1, 3.1), d = Math.hypot(dx - along * c, dy - along * q) - s.r; if (d < .45) { pop(s); if (g.surge <= 0) hit(); return false; } if (!s.g && d < 3.2) { s.g = 1; graze(); } } return true; });
    this.waves = this.waves.filter(w => { const was = w.t; w.t += dt; w.hot = w.t > w.on; if (was <= w.on && w.hot) w.fresh = 1; const dz = w.z - g.z; if (dz < -12) return false; if (w.hot && !w.done && Math.abs(dz) < w.r) { const d = Math.max(0, Math.abs(w.x - wx) - 2.9 * Math.cos(g.roll)); if (d < w.r * .8) { w.done = 1; if (g.surge <= 0) hit(); } else if (d < 5 && !w.g) { w.g = 1; graze(); } } return true; });
  }
  strike() { this.n--; this.cut = 1; this.hz += SEG; this.since = 9; this.second = 0; this.atk = 1.8; if (this.n <= 0) { this.state = 'dying'; this.shots = []; this.waves = []; } return this.n; }
  get head() { return this.hz + Math.max(this.n - 1, 0) * SEG + NECK; }
}

// ---- Drawing
const BODY = /* glsl */`
uniform vec4 uSp[${N}]; uniform float uSpan, uDie, uCut; uniform vec3 uSkin, uSpGlow;
vec3 spine(float s, out vec3 T) { float f = clamp(s, 0., 1.) * ${N - 1}., i = min(floor(f), ${N - 2}.), t = f - i; int k = int(i); vec3 a = uSp[max(k - 1, 0)].xyz, b = uSp[k].xyz, c = uSp[k + 1].xyz, d = uSp[min(k + 2, ${N - 1})].xyz;
  T = normalize(.5 * ((c - a) + 2. * (2. * a - 5. * b + 4. * c - d) * t + 3. * (3. * b - a - 3. * c + d) * t * t)); return .5 * (2. * b + (c - a) * t + (2. * a - 5. * b + 4. * c - d) * t * t + (3. * b - a - 3. * c + d) * t * t * t); }
`;
const V = COMMON + BODY + /* glsl */`
attribute vec2 aSp; uniform float uMirror; out vec3 vP, vN; out vec2 vS; out float vM;
void main() {
  float s = aSp.x, a = aSp.y, m = s * uSpan; vec3 T, c = spine(s, T), S = normalize(cross(T, vec3(0., 1., 0.))), U = cross(S, T);
  float r = 1.75 * smoothstep(-.5, 13., m) * (1. - .30 * smoothstep(uSpan - 16., uSpan - 4., m)) + .12, up = cos(a);
  float saw = fract(m * .42), fin = pow(max(up, 0.), 26.) * (.35 + 1.9 * pow(1. - saw, 1.4)) * smoothstep(3., 12., m), side = pow(abs(sin(a)), 40.) * .9 * smoothstep(.4, 1., sin(m * .42));
  r *= 1. + .05 * cos(m * 2.6) - uDie * .9; vec3 n = U * up + S * sin(a); vP = c + n * (r + (fin + side) * r * .8); vN = normalize(n + T * .25 * sin(m * 2.6)); vS = vec2(m, a); vM = fin;
  if (uMirror > .5) vP.y = max(vP.y, .05); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}`;
const F = COMMON + BODY + /* glsl */`
in vec3 vP, vN; in vec2 vS; in float vM; out vec4 o;
void main() {
  if (texture(tNoise, vS * vec2(.05, .16)).x < uDie * 1.1 - .1) discard;
  vec2 q = vec2(vS.x * 1.5, vS.y * 3.5); q.x += .5 * mod(floor(q.y), 2.); vec2 f = fract(q) - .5; float sc = smoothstep(.62, .2, length(f * vec2(1., 1.15))), belly = smoothstep(-.35, -.75, cos(vS.y));
  vec3 N = normalize(vN), v = normalize(uCam - vP); vec3 T; N = normalize(N + vec3(f.x, f.y, 0.) * .45 * (1. - belly));
  vec3 alb = mix(uSkin * (.25 + 1.1 * sc), vec3(.62, .55, .44) * (.6 + .4 * smoothstep(.1, .3, abs(fract(vS.x * .9) - .5))), belly); alb = mix(alb, uSpGlow * .35, clamp(vM * .6, 0., .7));
  float fr = pow(1.00001 - max(dot(N, v), 0.), 4.);
  vec3 col = uUnder > .5 ? sunken(alb, N, vP, 1.2) : alb * (uSunCol * clamp(dot(N, uSun) * .8 + .2, 0., 1.) + mix(uAmbLow, uAmbTop, N.y * .5 + .5) * 1.2) + sky(reflect(-v, N), 3.).rgb * (.06 + .5 * fr) + uSunCol * pow(max(dot(N, normalize(v + uSun)), 0.), 50.) * .5;
  float vein = smoothstep(.86, .98, sin(vS.x * 1.1 - uTime * 5.) * .5 + .5) * smoothstep(.35, .0, abs(abs(sin(vS.y)) - .75)); col += uSpGlow * (vein * 1.6 + (1. - sc) * .10 + uCut * exp(-vS.x * .14) * 5. + clamp(vM, 0., 1.5) * .45 + uDie * 3.) + alb * uFlash * 4.;
  o = vec4(haze(col, vP), 1.);
}`;
const HEAD_V = COMMON + BODY + /* glsl */`
uniform float uMirror; attribute float aPart; out vec3 vP, vN, vL; out float vK;
void main() { vec3 T, c = spine(1., T), S = normalize(cross(T, vec3(0., 1., 0.))), U = cross(S, T); vec3 p = position; if (aPart > .5 && aPart < 1.5) { float a = .22 + .16 * sin(uTime * 1.7); p.yz = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.yz; } p *= 1. - uDie;
  vP = c + S * p.x + U * p.y - T * p.z; vN = S * normal.x + U * normal.y - T * normal.z; vL = position; vK = aPart; if (uMirror > .5) vP.y = max(vP.y, .05); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`;
const HEAD_F = COMMON + BODY + /* glsl */`
in vec3 vP, vN, vL; in float vK; out vec4 o;
void main() { vec3 N = normalize(vN), v = normalize(uCam - vP); float n = texture(tNoise, vL.xz * .3 + vL.y * .2).z; vec3 alb = vK > 2.5 ? vec3(0.) : vK > 1.5 ? vec3(.55, .48, .36) : uSkin * (.35 + n);
  vec3 col = uUnder > .5 ? sunken(alb, N, vP, 1.2) : alb * (uSunCol * clamp(dot(N, uSun) * .8 + .2, 0., 1.) + mix(uAmbLow, uAmbTop, N.y * .5 + .5) * 1.2) + sky(reflect(-v, N), 3.).rgb * .07; if (vK > 2.5) col = uSpGlow * 7.; o = vec4(haze(col, vP), 1.); }`;
// The heart, its aiming ring, and shots: all glowing sprites
const GLOW_V = COMMON + /* glsl */`
attribute vec4 iPos; attribute vec4 iKind; uniform vec3 uRight, uUp; out vec2 vU; flat out vec4 vK; out vec3 vP;
void main() { vU = position.xy; vK = iKind; vP = iPos.xyz + (uRight * position.x + uUp * position.y) * iPos.w; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); if (iKind.x > 1.5) gl_Position.z = -gl_Position.w * .99; }`;
const GLOW_F = COMMON + /* glsl */`
uniform vec3 uSpGlow; in vec2 vU; flat in vec4 vK; in vec3 vP; out vec4 o;     // kind, ready, spin
void main() {
  float r = length(vU), a = atan(vU.y, vU.x); if (r > 1.) discard; vec3 c; float al = 0., d = length(vP - uCam), fade = exp(-d * (uFog * .7 + uUnder * .012));
  if (vK.x < .5) { float b = (.75 + .25 * sin(uTime * 9.)) * (.12 + .88 * vK.y); c = (uSpGlow * (pow(1. - r, 2.) * 2.4 * b + smoothstep(.36, .30, r) * 2.) + vec3(1.) * smoothstep(.26, .08, r) * 3. * b) * fade; }                  // heart
  else if (vK.x < 1.5) { float n = texture(tNoise, vec2(a * .16 + vK.z, r * .4 - uTime * .4)).x, rim = smoothstep(.17, .02, abs(r - .55 - (n - .5) * .22)); al = smoothstep(.62, .5, r) * .92; c = (vec3(1., .10, .05) * (rim * 3.4 + pow(1. - r, 2.) * .5) + vec3(1., .75, .4) * smoothstep(.2, .0, r) * 2.) * fade; }   // shot: dark core, red rim
  else if (vK.x > 2.5) { float g = smoothstep(.09, .03, abs(r - .86)); c = vec3(1., .12, .06) * 1.7 * g * vK.y; }                                                                                 // where a shot will land
  else if (vK.z > .5) { float g = smoothstep(.05, .02, abs(max(abs(vU.x), abs(vU.y)) - .55)); c = vec3(.42) * g; }                                                                               // guarded
  else { float on = vK.y, g = smoothstep(.045, .015, abs(r - .86)) * step(.32, abs(fract(a / 1.5708 + uTime * (.12 + .5 * on)) - .5) * 2. - .15 * on); c = mix(vec3(.75), vec3(1., .85, .35) * 2.6, on) * (g + on * .5 * smoothstep(.03, .01, abs(r - .66))); }     // aiming ring
  o = vec4(c, al);
}`;
const COL_V = COMMON + /* glsl */`
attribute vec4 iPos; attribute vec4 iKind; out vec3 vP; out vec2 vU; flat out vec4 vK; void main() { vec3 c = iPos.xyz, f = normalize(vec3(uCam.x - c.x, 0., uCam.z - c.z)); float w = iPos.w * (iKind.x > .5 ? 1.5 : .55); vP = c + vec3(f.z, 0., -f.x) * position.x * w + vec3(0., position.y * 75. - 28., 0.); vU = vec2(position.x, position.y * 12.); vK = iKind; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`;
const COL_F = COMMON + /* glsl */`
in vec3 vP; in vec2 vU; flat in vec4 vK; out vec4 o;
void main() { float x = clamp(abs(vU.x), 0., 1.), t = uTime * 3. + vK.z * 9.; float j = texture(tNoise, vec2(vU.y * .12 + floor(t * 6.) * .37, vK.z)).x - .5, k = texture(tNoise, vec2(vU.y * .3 - floor(t * 7.) * .21, vK.z + .5)).x - .5;
  vec3 c = vK.x > .5 ? vec3(.55, .7, 1.) * (pow(1. - x, 3.) * .7 + smoothstep(.10, .0, abs(vU.x - j * 1.6)) * 5. + smoothstep(.05, .0, abs(vU.x + k * 2.2)) * 3.) : vec3(1., .25, .12) * (pow(1. - x, 2.) * (.35 + .4 * sin(uTime * 22.)) + smoothstep(.12, .0, x) * .8);
  o = vec4(c * exp(-length(vP - uCam) * uFog * .6), 1.); }`;

export function makeSerpent(scene, mirror, material, mesh, U) {
  const pos = [], sp = [], idx = [], R = 150, A = 20; for (let j = 0; j <= R; j++) for (let i = 0; i < A; i++) { pos.push(0, 0, 0); sp.push(j / R, i / A * Math.PI * 2); if (j < R) { const a = j * A + i, b = j * A + (i + 1) % A; idx.push(a, a + A, b, b, a + A, b + A); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aSp', new THREE.Float32BufferAttribute(sp, 2)); g.setIndex(idx);
  const u = { uSp: { value: Array.from({ length: N }, () => new THREE.Vector4()) }, uSpan: { value: 60 }, uDie: { value: 0 }, uCut: { value: 0 }, uSkin: { value: new THREE.Vector3() }, uSpGlow: { value: new THREE.Vector3() } }, two = { side: THREE.DoubleSide }, M = { ...u, uMirror: { value: 1 } };
  const parts = [mesh(g, material(V, F, u, two), 0), mesh(headShape(), material(HEAD_V, HEAD_F, u, two), 0), mesh(g, material(V, F, M, two), 0, mirror), mesh(headShape(), material(HEAD_V, HEAD_F, M, two), 0, mirror)];
  const quad = n => { const q = new THREE.InstancedBufferGeometry(), at = k => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); q.setAttribute(k, a); return a; }; q.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]); return { q, p: at('iPos'), k: at('iKind') }; };
  const glow = quad(110), col = quad(10), pre = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
  col.q.attributes.position = new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3);
  const gm = mesh(glow.q, material(GLOW_V, GLOW_F, u, pre), 8), cm = mesh(col.q, material(COL_V, COL_F, {}, { ...pre, blendDst: THREE.OneFactor }), 7);
  return {
    u, draw(s, course, rz, locked, ready) {
      const on = !!s; for (const p of parts) p.visible = on && s.dying < 1; gm.visible = cm.visible = on; if (!on) return; u.uSkin.value.set(...s.def.skin); u.uSpGlow.value.set(...s.def.glow);
      const a = s.hz - TAIL, b = s.head; u.uSpan.value = b - a; u.uDie.value = clamp(s.dying, 0, 1); u.uCut.value = s.cut; for (let i = 0; i < N; i++) { const z = mix(a, b, i / (N - 1)), p = s.at(course, z); u.uSp.value[i].set(p.x, p.y, rz(z), 0); }
      let n = 0; const put = (o, i, x, y, z, w, k, r, q) => { o.p.setXYZW(i, x, y, rz(z), w); o.k.setXYZW(i, k, r, q, 0); };
      if (s.state !== 'dying') { for (let i = 0; i < s.n; i++) { const z = s.hz + i * SEG, p = s.at(course, z); put(glow, n++, p.x, p.y, z, i ? 2.6 : s.open ? 5.4 : 3.2, 0, !i && s.open ? 1 : i ? .3 : 0, 0); if (!i && s.state === 'fight' && s.off <= 0) put(glow, n++, p.x, p.y, z, s.open ? 6.2 - 1.2 * locked : 4.4, 2, locked && ready ? 1 : 0, s.open ? 0 : 1); } }
      s.shots.forEach((h, i) => { if (n < 110) put(glow, n++, h.x, h.y, h.z, h.r * 2.1 * smooth(0, .25, h.t), 1, 0, i * .17 % 1);
        const T = (h.z - s.pz) / Math.max(4, s.pv - h.vz); if (n < 110 && T > 0 && T < 1.9) put(glow, n++, h.x + h.vx * T - centre(s.pz + s.pv * T) + centre(s.pz), h.y + h.vy * T, s.pz + 3, h.r * (1.3 + T * .8), 3, smooth(1.9, .9, T), 0); }); glow.q.instanceCount = n; glow.p.needsUpdate = glow.k.needsUpdate = true;
      n = 0; for (const w of s.waves) if (n < 10) { put(col, n, w.x, 0, w.z, w.r, w.hot ? 1 : 0, 0, (w.x * .137 % 1 + 1) % 1); n++; } col.q.instanceCount = n; col.p.needsUpdate = col.k.needsUpdate = true;
    },
  };
}
function headShape() {
  const pos = [], idx = [], part = [];
  const blob = (k, fn, n = 16, m = 14) => { const b = pos.length / 3; for (let j = 0; j <= m; j++) for (let i = 0; i < n; i++) { const p = fn(j / m, i / n * Math.PI * 2); pos.push(...p); part.push(k); if (j < m) { const a = b + j * n + i, c = b + j * n + (i + 1) % n; idx.push(a, a + n, c, c, a + n, c + n); } } };
  const prof = t => 1.6 * Math.pow(Math.sin(Math.min(t * 1.15 + .28, 3.0)), .7) * (1 - .38 * t);
  blob(0, (t, a) => { const r = prof(t), y = Math.sin(a), x = Math.cos(a); return [x * r * 1.12, (y > 0 ? y * r * .95 + .25 * Math.exp(-Math.pow((t - .35) / .15, 2)) * Math.abs(x) : y * r * .25) + .2, 1 - t * 6.6]; });   // skull and snout
  blob(1, (t, a) => { const r = prof(t) * .86, y = Math.sin(a); return [Math.cos(a) * r, (y < 0 ? y * r * .55 : y * r * .1) - .35, 1 - t * 5.8]; });
  for (const s of [-1, 1]) { blob(2, (t, a) => { const r = .34 * (1 - t) + .02; return [s * (.9 + 1.5 * t + .5 * t * t) + Math.cos(a) * r, 1.2 + 1.5 * t + Math.sin(a) * r, -.6 + 4.6 * t]; }, 7, 8); blob(3, (t, a) => [s * (1.28 + Math.sin(t * Math.PI) * Math.cos(a) * .2), .95 + Math.sin(t * Math.PI) * Math.sin(a) * .26, -2.2 + Math.cos(t * Math.PI) * .5], 8, 6); for (let k = 0; k < 4; k++) blob(2, (t, a) => { const r = .13 * (1 - t); return [s * (.95 - k * .12) + Math.cos(a) * r, -.05 - .75 * t, -2.6 - k * .8 + Math.sin(a) * r]; }, 5, 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
