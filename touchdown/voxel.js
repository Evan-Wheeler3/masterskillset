// Voxel grids, the mesher that turns them into geometry, and the one material everything solid is drawn with.
import * as THREE from 'three';

export const VOX = 0.5;                       // metres per building voxel

// name: [colour, wind speed in m/s it holds out against, debris kind]
const P = {
  white: ['#e9e4d6', 40, 'wood'], cream: ['#ecd9a8', 40, 'wood'], blue: ['#6f9fb5', 40, 'wood'], mint: ['#9cc4a4', 40, 'wood'],
  pink: ['#dd9c8c', 40, 'wood'], butter: ['#e8bf62', 40, 'wood'], barn: ['#b5372b', 38, 'wood'], plank: ['#a9794a', 38, 'wood'],
  dark: ['#5d4330', 42, 'wood'], floor: ['#c39a63', 48, 'wood'], trim: ['#f7f3e8', 38, 'wood'],
  shingleR: ['#a4473a', 31, 'wood'], shingleG: ['#4d6b5c', 31, 'wood'], shingleB: ['#47566b', 31, 'wood'], shingleN: ['#6d5444', 31, 'wood'],
  glass: ['#7fb4c4', 28, 'glass'], lit: ['#ffc35c', 28, 'glass', 1.7], neon: ['#ff4f6d', 34, 'glass', 2.6], neonB: ['#4fe0ff', 34, 'glass', 2.4],
  brick: ['#a85a41', 60, 'stone'], brickD: ['#8a4536', 60, 'stone'], tan: ['#c7a67c', 60, 'stone'], stone: ['#a9a698', 72, 'stone'],
  conc: ['#b9b5a8', 88, 'stone'], base: ['#8d897e', 9999, 'stone'],
  tin: ['#b8c1c2', 44, 'metal'], tinD: ['#8a9698', 50, 'metal'], steel: ['#6c777c', 68, 'metal'], rust: ['#a2603a', 46, 'metal'],
  red: ['#d43c30', 44, 'metal'], yellow: ['#f2b632', 44, 'metal'], teal: ['#2f8f8a', 44, 'metal'], tar: ['#474a4c', 48, 'stone'],
  black: ['#2a2b2e', 40, 'metal'], tyre: ['#232326', 40, 'metal'], chrome: ['#dfe5e6', 40, 'metal'], paint: ['#ffffff', 40, 'metal'],
  sofa: ['#c0483f', 34, 'soft'], bed: ['#5f86c4', 34, 'soft'], rug: ['#c98f3f', 36, 'soft'], fridge: ['#eef2f2', 38, 'metal'],
  leaf: ['#5b7f3a', 30, 'leaf'], leafD: ['#46742f', 30, 'leaf'], leafL: ['#829a45', 30, 'leaf'], autumn: ['#d08a35', 30, 'leaf'],
  pine: ['#33604a', 30, 'leaf'], bark: ['#6b4a33', 60, 'wood'],
  hay: ['#dcb552', 30, 'soft'], hayD: ['#c39a3e', 30, 'soft'], cowW: ['#f3efe6', 99, 'soft'], cowB: ['#33292a', 99, 'soft'], cowP: ['#e8a59a', 99, 'soft'],
};
export const PAL = [null]; export const C = {};
for (const [k, [hex, strength, kind, glow]] of Object.entries(P)) {
  const c = new THREE.Color(hex); if (glow) c.multiplyScalar(glow);
  C[k] = PAL.length; PAL.push({ name: k, rgb: [c.r, c.g, c.b], strength, kind });
}

export class Grid {
  constructor(nx, ny, nz) { this.nx = nx; this.ny = ny; this.nz = nz; this.d = new Uint8Array(nx * ny * nz); }
  i(x, y, z) { return x + this.nx * (z + this.nz * y); }
  get(x, y, z) { return x < 0 || y < 0 || z < 0 || x >= this.nx || y >= this.ny || z >= this.nz ? 0 : this.d[this.i(x, y, z)]; }
  set(x, y, z, c) { if (x >= 0 && y >= 0 && z >= 0 && x < this.nx && y < this.ny && z < this.nz) this.d[this.i(x, y, z)] = c; return this; }
  box(x, y, z, w, h, d, c) { for (let j = y; j < y + h; j++) for (let k = z; k < z + d; k++) for (let i = x; i < x + w; i++) this.set(i, j, k, c); return this; }
  walls(x, y, z, w, h, d, c) { this.box(x, y, z, w, h, 1, c); this.box(x, y, z + d - 1, w, h, 1, c); this.box(x, y, z, 1, h, d, c); return this.box(x + w - 1, y, z, 1, h, d, c); }
  disc(cx, y, cz, r, h, c, hollow) {
    for (let k = 0; k < this.nz; k++) for (let i = 0; i < this.nx; i++) {
      const q = Math.hypot(i + .5 - cx, k + .5 - cz);
      if (q <= r && (!hollow || q > r - 1.25)) for (let j = y; j < y + h; j++) this.set(i, j, k, typeof c === 'function' ? c(i, j, k) : c);
    } return this;
  }
  turned(q) {                                  // quarter turns about the vertical
    let g = this; for (; q > 0; q--) { const n = new Grid(g.nz, g.ny, g.nx); for (let y = 0; y < g.ny; y++) for (let z = 0; z < g.nz; z++) for (let x = 0; x < g.nx; x++) n.d[n.i(g.nz - 1 - z, y, x)] = g.d[g.i(x, y, z)]; g = n; } return g;
  }
  count() { let n = 0; for (const v of this.d) if (v) n++; return n; }
}

// Merges equal faces into big quads. Corner shading keeps small ones where walls meet.
const AO = [.42, .64, .84, 1];
export function mesh(g, geo = new THREE.BufferGeometry()) {
  const pos = [], nor = [], col = [], idx = [], dims = [g.nx, g.ny, g.nz], p = [0, 0, 0], q = [0, 0, 0];
  const at = a => g.get(a[0], a[1], a[2]) ? 1 : 0;
  for (let d = 0; d < 3; d++) {
    const u = (d + 1) % 3, v = (d + 2) % 3, U = dims[u], V = dims[v], mask = new Int32Array(U * V);
    for (let s = 0; s < 2; s++) for (let k = 0; k < dims[d]; k++) {
      let any = false; mask.fill(0);
      for (let b = 0; b < V; b++) for (let a = 0; a < U; a++) {
        p[d] = k; p[u] = a; p[v] = b; const c = g.get(p[0], p[1], p[2]); if (!c) continue;
        q[d] = k + (s ? 1 : -1); q[u] = a; q[v] = b; if (at(q)) continue;
        if (d === 1 && !s && !k) continue;     // nothing sees the underside of the ground floor
        const o = (i, j) => { q[u] = a + i; q[v] = b + j; return at(q); };
        const l = o(-1, 0), r = o(1, 0), t = o(0, 1), n = o(0, -1), ao = (x, y, e) => x && y ? 0 : 3 - x - y - e;
        mask[a + U * b] = c | ao(l, n, o(-1, -1)) << 8 | ao(r, n, o(1, -1)) << 10 | ao(r, t, o(1, 1)) << 12 | ao(l, t, o(-1, 1)) << 14; any = true;
      }
      if (!any) continue;
      for (let b = 0; b < V; b++) for (let a = 0; a < U; a++) {
        const m = mask[a + U * b]; if (!m) continue;
        const A = m >> 8, flat = A === (A & 3) * 85; let w = 1, h = 1;
        if (flat) {
          while (a + w < U && mask[a + w + U * b] === m) w++;
          grow: for (; b + h < V; h++) for (let i = 0; i < w; i++) if (mask[a + i + U * (b + h)] !== m) break grow;
        }
        for (let j = 0; j < h; j++) mask.fill(0, a + U * (b + j), a + w + U * (b + j));
        const c = PAL[m & 255].rgb, n0 = pos.length / 3, ao = [A & 3, A >> 2 & 3, A >> 4 & 3, A >> 6 & 3];
        [[0, 0], [w, 0], [w, h], [0, h]].forEach(([i, j], e) => {
          p[d] = k + s; p[u] = a + i; p[v] = b + j; pos.push(p[0], p[1], p[2]);
          const f = AO[ao[e]]; col.push(c[0] * f, c[1] * f, c[2] * f); nor.push(d === 0 ? s * 2 - 1 : 0, d === 1 ? s * 2 - 1 : 0, d === 2 ? s * 2 - 1 : 0);
        });
        const T = ao[0] + ao[2] >= ao[1] + ao[3] ? [0, 1, 2, 0, 2, 3] : [1, 2, 3, 1, 3, 0];
        for (let i = 0; i < 6; i += 3) idx.push(n0 + T[i], n0 + T[i + (s ? 1 : 2)], n0 + T[i + (s ? 2 : 1)]);
      }
    }
  }
  geo.dispose();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(nor), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
  geo.setIndex(new THREE.BufferAttribute(pos.length / 3 > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(g.nx / 2, g.ny / 2, g.nz / 2), Math.hypot(g.nx, g.ny, g.nz) / 2);
  return geo;
}

// The glow along the horizon: the sky ends in it and distant things fade into it.
export const HORIZON = `uniform vec3 uHz, uHzm, uHzg;
vec3 horizon(vec3 d){
  float a = max(dot(normalize(d.xz + 1e-5), normalize(uSun.xz)), 0.), g = a * a;
  return mix(uHz, uHzm, a) + uHzg * g * g * a;
}`;
export const FOG = `{ vec3 w = vWp - cameraPosition; float l = length(w); gl_FragColor.rgb = mix(gl_FragColor.rgb, horizon(w / l), 1. - exp(-pow(l / 620., 1.7))); }`;

// Shared by every solid material. main.js updates the values each frame.
export const shared = {
  uTor: { value: new THREE.Vector4(0, 0, 5, 40) },   // x, z, core radius, top wind
  uSunH: { value: new THREE.Vector2(1, 0) }, uLen: { value: 150 }, uTime: { value: 0 },
  uScar: { value: null }, uSun: { value: new THREE.Vector3(1, .5, 0) }, uDrop: { value: 0 }, uHz: { value: new THREE.Color() }, uHzm: { value: new THREE.Color() }, uHzg: { value: new THREE.Color() }, uShade: { value: new THREE.Vector2(60, 0) }, uFire: { value: 0 }, uWorld: { value: 640 },
};
const VERT = `
varying vec3 vVox; varying vec3 vVN; varying vec3 vWp;
uniform vec4 uTor; uniform float uTime; uniform float uWorld; uniform sampler2D uScar;
`;
const FRAG = `
varying vec3 vVox; varying vec3 vVN; varying vec3 vWp;
uniform vec4 uTor; uniform vec2 uSunH; uniform float uLen; uniform float uTime; uniform float uFire; uniform float uWorld; uniform sampler2D uScar; uniform vec3 uSun; uniform float uDrop; uniform vec2 uShade;
${HORIZON}
float h13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
`;
// sway: 0 rigid, 1 bends in the wind (trees), 2 also gets flattened (crops and grass)
export function solid({ sway = 0, extra = '', head = '', uniforms = {}, ...o } = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, ...o });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + VERT).replace('#include <project_vertex>', `
      vVox = position; vVN = normal;
      vec4 wp = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        wp = instanceMatrix * wp;
      #endif
      wp = modelMatrix * wp;
      #if ${sway} > 0
        vec3 root = (modelMatrix * instanceMatrix * vec4(0.,0.,0.,1.)).xyz;
        vec2 to = uTor.xy - root.xz; float ds = length(to) + .01; to /= ds;
        float pull = min(1., uTor.w / 90.) * pow(min(1., uTor.z * 2.2 / ds), 1.3);
        float hh = max(0., wp.y - root.y) * smoothstep(1.6, .3, abs(root.y));   // things in the air no longer bend
        #if ${sway} == 2
          float fl = texture2D(uScar, root.xz / uWorld + .5).r;
          wp.y *= mix(1., .16, fl); hh *= 1.6;
        #endif
        float gust = sin(uTime * 2.3 + root.x * .11 + root.z * .07) * .5 + sin(uTime * 9. + root.x) * pull * .6;
        wp.xz += (vec2(to.y, -to.x) * .8 + to * .7) * pull * hh * .55 + vec2(.9, .4) * gust * hh * .045;
      #endif
      vWp = wp.xyz;
      vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + FRAG + head).replace('#include <color_fragment>', `
      #include <color_fragment>
      { vec3 an = abs(vVN); vec3 cell = floor(vVox - vVN * .5 + .001);
        diffuseColor.rgb *= .90 + .2 * h13(cell + 7.);
        vec3 e = min(fract(vVox), 1. - fract(vVox)) + an; float ed = min(e.x, min(e.y, e.z));
        float px = max(length(dFdx(vVox)), length(dFdy(vVox)));
        diffuseColor.rgb *= mix(1., mix(.80, 1., smoothstep(.0, .09, ed)), clamp(1.4 - px * 5., 0., 1.)); }
      ${extra}
    `).replace('#include <opaque_fragment>', '#include <opaque_fragment>' + FOG).replace('#include <emissivemap_fragment>', `
      totalEmissiveRadiance += max(diffuseColor.rgb - .95, 0.) * 1.5;
      { vec2 r = vWp.xz - uTor.xy; float d = length(r);
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .30, .06) * uFire * 1.2 / (1. + d * d / (uTor.z * uTor.z * 9.)); }
    `).replace('#include <lights_fragment_end>', `
      #include <lights_fragment_end>
      { // the funnel's own shadow, lying away from the sun
        vec2 r = vWp.xz - uTor.xy; float al = -dot(r, uSunH), ac = abs(dot(r, vec2(-uSunH.y, uSunH.x)));
        float w = uTor.z * (1. + max(al, 0.) / uLen * 1.8);
        float sh = smoothstep(w * 1.9, w * .5, ac) * smoothstep(-uTor.z * 1.5, uTor.z, al) * smoothstep(uLen * 1.3, uLen * .5, al);
        sh = max(sh * .72, .55 * smoothstep(uTor.z * 3.4, uTor.z * .4, length(r)));
        sh *= smoothstep(.3, 1., uDrop); sh = max(sh, uShade.y * smoothstep(uShade.x, uShade.x * .35, length(r)));
        reflectedLight.directDiffuse *= 1. - sh; reflectedLight.indirectDiffuse *= 1. - sh * .3; }
    `);
  };
  m.customProgramCacheKey = () => 'vox' + sway + head.length + '_' + extra.length;
  return m;
}
