// Voxels: a small modelling kit, a mesher with corner shading, and a light baker.
import * as THREE from 'three';

export const rng = s => () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const LIN = Float32Array.from({ length: 256 }, (_, i) => { i /= 255; return i < .04045 ? i / 12.92 : ((i + .055) / 1.055) ** 2.4; });
const K = (x, y, z) => (x + 512) | (y + 512) << 10 | (z + 512) << 20;
const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(n => {
  const a = n.findIndex(v => v), u = (a + 1) % 3, v = (a + 2) % 3, s = n[a];
  return { n, a, u, v, s, corners: s > 0 ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[0, 0], [0, 1], [1, 1], [1, 0]] };
});

export class Vox {
  // s: voxel size in metres. at: where voxel 0,0,0 starts, in metres.
  constructor(s = .1, at = [0, 0, 0], seed = 7) { this.s = s; this.at = at; this.m = new Map(); this.r = rng(seed); this.j = .07; }
  set(x, y, z, c) {
    if (c == null) { this.m.delete(K(x, y, z)); return this; }
    const k = 1 + (this.r() - .5) * 2 * this.j, f = v => Math.min(255, v * k) | 0;
    this.m.set(K(x, y, z), f(c >> 16) << 16 | f(c >> 8 & 255) << 8 | f(c & 255)); return this;
  }
  has(x, y, z) { return this.m.has(K(x, y, z)); }
  box(x, y, z, w, h, d, c) { // c may be a function of the voxel
    for (let i = x; i < x + w; i++) for (let j = y; j < y + h; j++) for (let k = z; k < z + d; k++) this.set(i, j, k, typeof c === 'function' ? c(i, j, k) : c);
    return this;
  }
  ball(cx, cy, cz, rx, ry, rz, c) {
    for (let i = Math.floor(cx - rx); i <= cx + rx; i++) for (let j = Math.floor(cy - ry); j <= cy + ry; j++) for (let k = Math.floor(cz - rz); k <= cz + rz; k++)
      if (((i + .5 - cx) / rx) ** 2 + ((j + .5 - cy) / ry) ** 2 + ((k + .5 - cz) / rz) ** 2 <= 1) this.set(i, j, k, typeof c === 'function' ? c(i, j, k) : c);
    return this;
  }
  cyl(axis, cx, cy, cz, r, len, c, hole = 0) { // cx,cy,cz: centre of the first disc
    const o = [cx, cy, cz], u = (axis + 1) % 3, v = (axis + 2) % 3;
    for (let l = 0; l < len; l++) for (let i = Math.floor(o[u] - r); i <= o[u] + r; i++) for (let j = Math.floor(o[v] - r); j <= o[v] + r; j++) {
      const d = Math.hypot(i + .5 - o[u], j + .5 - o[v]); if (d > r || d < hole) continue;
      const p = []; p[axis] = o[axis] + l; p[u] = i; p[v] = j; this.set(p[0], p[1], p[2], typeof c === 'function' ? c(...p, d) : c);
    }
    return this;
  }
  // inside: only build faces that look into this box of voxels. flat: put the corner shading into the colour (for the films).
  geo({ inside, flat } = {}) {
    const P = [], N = [], C = [], A = [], I = [], { s, at } = this, p = [0, 0, 0], q = [0, 0, 0];
    for (const [k, col] of this.m) {
      p[0] = (k & 1023) - 512; p[1] = (k >> 10 & 1023) - 512; p[2] = (k >> 20 & 1023) - 512;
      for (const { n, a, u, v, s: sg, corners } of DIRS) {
        const X = p[0] + n[0], Y = p[1] + n[1], Z = p[2] + n[2];
        if (this.has(X, Y, Z)) continue;
        if (inside && (X < inside[0] || Y < inside[1] || Z < inside[2] || X >= inside[3] || Y >= inside[4] || Z >= inside[5])) continue;
        const b = P.length / 3, ao = [];
        for (const [cu, cv] of corners) {
          const w = [p[0], p[1], p[2]]; w[a] += sg > 0 ? 1 : 0; w[u] += cu; w[v] += cv;
          P.push(at[0] + w[0] * s, at[1] + w[1] * s, at[2] + w[2] * s); N.push(...n);
          const du = cu ? 1 : -1, dv = cv ? 1 : -1; q[a] = p[a] + sg;
          q[u] = p[u] + du; q[v] = p[v]; const s1 = this.has(...q); q[u] = p[u]; q[v] = p[v] + dv; const s2 = this.has(...q); q[u] = p[u] + du; const s3 = this.has(...q);
          const o = s1 && s2 ? .5 : 1 - .17 * (s1 + s2 + s3); ao.push(o);
          const f = flat ? o : 1; C.push(LIN[col >> 16] * f, LIN[col >> 8 & 255] * f, LIN[col & 255] * f); A.push(o, 0, 0, 0);
        }
        ao[0] + ao[2] > ao[1] + ao[3] ? I.push(b, b + 1, b + 2, b, b + 2, b + 3) : I.push(b + 1, b + 2, b + 3, b + 1, b + 3, b);
      }
    }
    const g = new THREE.BufferGeometry(), F = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
    F('position', P, 3); F('normal', N, 3); F('color', C, 3); F('aA', A, 4); F('aB', new Float32Array(A.length), 4); g.setIndex(I); return g;
  }
}

// What blocks light in one place: a grid of filled cells.
export class Solid {
  constructor(min, max, cell) { this.min = min; this.c = cell; this.n = min.map((v, i) => Math.ceil((max[i] - v) / cell)); this.d = new Uint8Array(this.n[0] * this.n[1] * this.n[2]); }
  add(v) {
    const { c, min, n, d } = this, r = Math.max(1, Math.round(v.s / c)), q = v.s / r;
    for (const k of v.m.keys()) for (let a = 0; a < r; a++) for (let b = 0; b < r; b++) for (let e = 0; e < r; e++) {
      const x = Math.floor((v.at[0] + ((k & 1023) - 512) * v.s + (a + .5) * q - min[0]) / c), y = Math.floor((v.at[1] + ((k >> 10 & 1023) - 512) * v.s + (b + .5) * q - min[1]) / c), z = Math.floor((v.at[2] + ((k >> 20 & 1023) - 512) * v.s + (e + .5) * q - min[2]) / c);
      if (x >= 0 && y >= 0 && z >= 0 && x < n[0] && y < n[1] && z < n[2]) d[x + n[0] * (y + n[1] * z)] = 1;
    }
    return v;
  }
  hit(ox, oy, oz, dx, dy, dz, len) { // is there anything along this ray?
    const { c, min, n, d } = this, st = c * .8, N = Math.floor(len / st);
    let x = (ox - min[0]) / c, y = (oy - min[1]) / c, z = (oz - min[2]) / c; const f = st / c; dx *= f; dy *= f; dz *= f;
    for (let i = 0; i < N; i++) { x += dx; y += dy; z += dz; if (x < 0 || y < 0 || z < 0 || x >= n[0] || y >= n[1] || z >= n[2]) return false; if (d[(x | 0) + n[0] * ((y | 0) + n[1] * (z | 0))]) return true; }
    return false;
  }
}

const HEMI = Array.from({ length: 14 }, (_, i) => { const z = 1 - (i + .5) / 14, r = Math.sqrt(1 - z * z), a = i * 2.39996; return [Math.cos(a) * r, Math.sin(a) * r, z]; });
// lights: [{ ch: 1..7, pts: [[x,y,z]...], pow, fall }]. Every voxel face stores how much of each light reaches it; the page then only changes brightness and colour.
export function bake(geo, solid, lights, { reach = .7, shadow = true } = {}) {
  const P = geo.attributes.position.array, N = geo.attributes.normal.array, A = geo.attributes.aA.array, B = geo.attributes.aB.array, e = solid.c * 1.05, out = new Float32Array(8);
  for (let i = 0; i < P.length / 3; i += 4) {
    const a = i * 3, x = (P[a] + P[a + 6]) / 2, y = (P[a + 1] + P[a + 7]) / 2, z = (P[a + 2] + P[a + 8]) / 2, nx = N[a], ny = N[a + 1], nz = N[a + 2], ox = x + nx * e, oy = y + ny * e, oz = z + nz * e;
    let open = 0; for (const h of HEMI) { const dx = nx * h[2] + (nx ? 0 : h[0]), dy = ny * h[2] + (ny ? 0 : nx ? h[0] : h[1]), dz = nz * h[2] + (nz ? 0 : h[1]); if (!shadow || !solid.hit(ox, oy, oz, dx, dy, dz, reach)) open += h[2]; }
    open /= 7; out.fill(0);
    for (const l of lights) {
      let sum = 0;
      for (const p of l.pts) {
        const dx = p[0] - x, dy = p[1] - y, dz = p[2] - z, d = Math.hypot(dx, dy, dz), f = l.pow / (1 + d * d * l.fall), c = (dx * nx + dy * ny + dz * nz) / d;
        sum += f * .16 * open; if (c > 0 && !(shadow && solid.hit(ox, oy, oz, dx / d, dy / d, dz / d, d - solid.c * 3))) sum += f * c;
      }
      out[l.ch] += sum / l.pts.length;
    }
    for (let k = 0; k < 4; k++) { const j = (i + k) * 4, o = A[j]; A[j] = o * open; A[j + 1] = out[1] * o; A[j + 2] = out[2] * o; A[j + 3] = out[3] * o; B[j] = out[4] * o; B[j + 1] = out[5] * o; B[j + 2] = out[6] * o; B[j + 3] = out[7] * o; }
  }
  return geo;
}
// For things that move: light from a rule instead of a position.
export function dye(geo, fn) {
  const N = geo.attributes.normal.array, A = geo.attributes.aA.array, B = geo.attributes.aB.array;
  for (let i = 0; i < N.length / 3; i++) { const o = A[i * 4], l = fn(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); for (let k = 0; k < 4; k++) { A[i * 4 + k] = (l[k] || 0) * o; B[i * 4 + k] = (l[k + 4] || 0) * o; } }
  return geo;
}

// Light channels: 0 ambient, 1 to 7 named by each place. Channel 4 is always the picture on the screen, so it takes its colour from the film.
export const film = { value: null };
const VERT = `attribute vec4 aA, aB; uniform vec3 uL[8]; uniform sampler2D tFilm; varying vec3 vC;
void main(){ vec4 p = vec4(position, 1.); vec3 c = color;
#ifdef USE_INSTANCING
p = instanceMatrix * p;
#endif
#ifdef USE_INSTANCING_COLOR
c *= instanceColor;
#endif
vec3 pic = textureLod(tFilm, vec2(.5), 9.).rgb;
vec3 l = uL[0]*aA.x + uL[1]*aA.y + uL[2]*aA.z + uL[3]*aA.w + uL[4]*aB.x*pic + uL[5]*aB.y + uL[6]*aB.z + uL[7]*aB.w;
vC = c*l; gl_Position = projectionMatrix * modelViewMatrix * p; }`;
export const litMat = () => new THREE.ShaderMaterial({ vertexColors: true, uniforms: { uL: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) }, tFilm: film }, vertexShader: VERT, fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.); }' });
export const glowMat = (hex, k = 1) => { const c = new THREE.Color(hex), m = new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Vector3(c.r, c.g, c.b) }, k: { value: k } }, vertexShader: 'void main(){ vec4 p = vec4(position,1.);\n#ifdef USE_INSTANCING\np = instanceMatrix*p;\n#endif\ngl_Position = projectionMatrix*modelViewMatrix*p; }', fragmentShader: 'uniform vec3 c; uniform float k; void main(){ gl_FragColor = vec4(c*k, 1.); }' }); return m; };

// A voxel person whose arms, legs and head can move. Faces +z, stands on y = 0.
export function person(mat, o = {}, light) {
  const S = o.s || .12, g = new THREE.Group(), { skin = 0xe8b48c, coat = 0x3c5a86, legs = 0x2f3138, hair = 0x3a2618, hat, hatc = 0x2a2a30, skirt, beard, helmet } = o;
  const part = (x, y, z, sx, fn, to = g) => { const v = new Vox(S, [sx * S, 0, -1 * S], 3); v.j = .04; fn(v); const G = v.geo({ flat: !light }); if (light) dye(G, light); const m = new THREE.Mesh(G, mat); m.position.set(x * S, y * S, z * S); m.castShadow = true; to.add(m); return m; };
  const leg = v => v.box(0, -5, 0, 2, 5, 2, legs).box(0, -5, 0, 2, 1, 3, 0x1d1a1a);
  g.L = part(-1.5, 5, 0, -1, leg); g.R = part(1.5, 5, 0, -1, leg);
  g.B = part(0, 5, 0, -2.5, v => { v.box(0, 0, 0, 5, 5, 2, coat); if (skirt) v.box(-1, -3, -1, 7, 4, 4, coat); else v.box(2, 1, 1, 1, 4, 1, 0xe9e2d2); if (o.wide) v.box(0, 0, -1, 5, 4, 4, coat); });
  const arm = v => v.box(0, -5, 0, 1, 5, 2, coat).box(0, -5, 0, 1, 1, 2, skin);
  g.AL = part(-3, 5, 0, -.5, arm, g.B); g.AR = part(3, 5, 0, -.5, arm, g.B);
  g.H = part(0, 5, 0, -2.5, v => {
    v.box(0, 0, -1, 5, 5, 4, skin).box(0, 3, -1, 5, 2, 3, hair).box(0, 1, -1, 5, 2, 1, hair).box(1, 2, 2, 1, 1, 1, 0x201818).box(3, 2, 2, 1, 1, 1, 0x201818);
    if (skirt) v.box(-1, 0, -2, 7, 5, 2, hair); if (beard) v.box(0, -1, 2, 5, 2, 1, beard).box(1, 1, 3, 3, 1, 1, beard);
    if (hat === 'brim') v.box(-2, 5, -3, 9, 1, 8, hatc).box(0, 6, -1, 5, 2, 4, hatc); if (hat === 'top') v.box(-1, 5, -2, 7, 1, 6, hatc).box(0, 6, -1, 5, 5, 4, hatc).box(0, 6, -1, 5, 1, 4, 0xa33b3b); if (hat === 'cap') v.box(0, 5, -1, 5, 1, 5, hatc).box(0, 4, 3, 5, 1, 1, hatc);
    if (helmet) v.box(-1, -1, -2, 7, 1, 6, 0xd8dde2).box(-1, 6, -2, 7, 1, 6, 0xd8dde2).box(-1, 0, -2, 1, 6, 2, 0xd8dde2).box(5, 0, -2, 1, 6, 2, 0xd8dde2).box(0, 0, -2, 5, 6, 1, 0xd8dde2);
  }, g.B);
  g.walk = (p, k = .7) => { const a = Math.sin(p) * k; g.L.rotation.x = a; g.R.rotation.x = -a; g.AL.rotation.x = -a * .8; g.AR.rotation.x = a * .8; g.B.position.y = (5 + Math.abs(Math.cos(p)) * .35 * k) * S; };
  return g;
}
