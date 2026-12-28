// The ground: heights, what covers it (used for drawing and for camouflage), and how the sun falls across it.
import * as THREE from './lib/three.module.min.js';
import { fit, U } from './look.js';
import { bytes, data, picture } from './assets.js';

export const SPAN = 2048, HALF = 1024, N = 1024, CELL = 2;
export const GROUND = ['sand', 'stony', 'rock', 'grass', 'crack'];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, sm = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y) { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * f + (c - a) * g + (a - b - c + d) * f * g; }

export class Land {
  async load() {
    const [j, b, f] = await Promise.all([data('land.json'), bytes('land.bin'), bytes('far.bin')]); this.info = j; const q = new Uint16Array(b, 0, N * N); this.h = new Float32Array(N * N); this.maps = new Uint8Array(b, N * N * 2, N * N * 4);
    const k = (j.hi - j.lo) / 65535; for (let i = 0; i < q.length; i++) this.h[i] = j.lo + q[i] * k; this.far = f; this.track = j.track; this.wadi = j.wadi; this.cover(); 
    const names = ['g_sand', 'g_stony', 'g_rock', 'g_gravel', 'g_crack']; const [c, n] = await Promise.all(['_c.webp', '_n.webp'].map(e => Promise.all(names.map(s => picture(s + e, { srgb: false, mip: false })))));
    this.layers(c, n);
  }
  height(x, z) { let u = (x + HALF) / CELL - .5, v = (z + HALF) / CELL - .5; u = clamp(u, 0, N - 1.001); v = clamp(v, 0, N - 1.001); const i = u | 0, j = v | 0, f = u - i, g = v - j, o = j * N + i, h = this.h; return (h[o] * (1 - f) + h[o + 1] * f) * (1 - g) + (h[o + N] * (1 - f) + h[o + N + 1] * f) * g; }
  normal(x, z, out = new THREE.Vector3(), e = 1.5) { return out.set(this.height(x - e, z) - this.height(x + e, z), 2 * e, this.height(x, z - e) - this.height(x, z + e)).normalize(); }
  at(x, z) { return clamp(((z + HALF) / CELL) | 0, 0, N - 1) * N + clamp(((x + HALF) / CELL) | 0, 0, N - 1); }
  /** What the ground is made of at a point: shares of sand, stones, rock, grass and cracked clay. */
  mix(x, z, out = {}) { const o = this.at(x, z) * 4, c = this.w; const r = c[o + 1] / 255; let s = 0; out.stony = c[o] / 255; out.rock = r; out.grass = c[o + 2] / 255; out.crack = c[o + 3] / 255; for (const k of ['stony', 'rock', 'grass', 'crack']) s += out[k]; out.sand = Math.max(0, 1 - s); s = Math.max(1, s); for (const k of GROUND) out[k] /= s; return out; }
  cover() {
    const w = this.w = new Uint8Array(N * N * 4), nt = this.nt = new Uint8Array(N * N * 4), h = this.h, m = this.maps;
    for (let j = 0, o = 0; j < N; j++) for (let i = 0; i < N; i++, o++) {
      const dx = (h[o - (i > 0)] - h[o + (i < N - 1)]) / 4, dz = (h[o - (j > 0 ? N : 0)] - h[o + (j < N - 1 ? N : 0)]) / 4, l = 1 / Math.sqrt(dx * dx + dz * dz + 1), up = l;
      const wadi = m[o * 4 + 1] / 255, road = m[o * 4 + 2] / 255, pan = m[o * 4 + 3] / 255, a = noise(i / 41, j / 41), b = noise(i / 13 + 50, j / 13), c = noise(i / 90 + 9, j / 90 + 4), f = noise(i / 5, j / 5 + 20);
      let rock = sm(.90, .74, up + (b - .5) * .12), stony = sm(.42, .70, a * .55 + b * .3 + f * .15 + (1 - up) * 2.2) * (1 - rock), crack = sm(.4, .75, pan + (b - .5) * .3) + sm(.55, .9, wadi) * .75 * sm(.4, .7, b); crack = Math.min(1, crack) * (1 - rock);
      let grass = sm(.50, .72, c * .6 + b * .25 + f * .15 + sm(.12, .5, wadi) * (1 - sm(.6, .9, wadi)) * .45) * (1 - rock) * (1 - crack); stony *= 1 - grass * .6; stony *= 1 - crack; const k = 1 - road; stony *= k; grass *= k; rock *= k;
      w[o * 4] = stony * 255; w[o * 4 + 1] = rock * 255; w[o * 4 + 2] = grass * 255; w[o * 4 + 3] = crack * 255; nt[o * 4] = 127.5 + dx * l * 127; nt[o * 4 + 1] = 127.5 + dz * l * 127; nt[o * 4 + 2] = m[o * 4]; nt[o * 4 + 3] = road * 255; }
  }
  layers(c, n) {
    const S = 1024, L = c.length, cv = new OffscreenCanvas(S, S), g = cv.getContext('2d', { willReadFrequently: true });
    const make = (t, srgb) => { const d = new Uint8Array(S * S * 4 * L); t.forEach((x, i) => { g.drawImage(x.image, 0, 0, S, S); d.set(g.getImageData(0, 0, S, S).data, i * S * S * 4); x.image.close?.(); }); const a = new THREE.DataArrayTexture(d, S, S, L); a.wrapS = a.wrapT = THREE.RepeatWrapping; a.minFilter = THREE.LinearMipmapLinearFilter; a.magFilter = THREE.LinearFilter; a.generateMipmaps = true; a.anisotropy = 4; a.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; a.needsUpdate = true; return a; };
    this.gc = make(c, true); this.gn = make(n, false);
  }
  build(scene) {
    const tex = (d, f, t, o = {}) => { const x = new THREE.DataTexture(d, N, N, f, t); x.magFilter = THREE.LinearFilter; x.minFilter = o.mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; x.generateMipmaps = !!o.mip; x.anisotropy = 8; x.needsUpdate = true; return x; };
    const ht = new THREE.DataTexture(this.h, N, N, THREE.RedFormat, THREE.FloatType); ht.magFilter = ht.minFilter = THREE.NearestFilter; ht.needsUpdate = true;
    const u = { uH: { value: ht }, uN: { value: tex(this.nt, THREE.RGBAFormat, THREE.UnsignedByteType, { mip: 1 }) }, uW: { value: tex(this.w, THREE.RGBAFormat, THREE.UnsignedByteType, { mip: 1 }) }, uC: { value: this.gc }, uD: { value: this.gn } }; this.u = u;
    const vp = `uniform highp sampler2D uH; attribute vec4 slot; varying vec3 vW; float ht(vec2 p) { vec2 q = clamp((p + 1024.) / 2. - .5, vec2(0.), vec2(1022.999)); ivec2 i = ivec2(q); vec2 f = q - vec2(i); float a = texelFetch(uH, i, 0).r, b = texelFetch(uH, i + ivec2(1, 0), 0).r, c = texelFetch(uH, i + ivec2(0, 1), 0).r, d = texelFetch(uH, i + 1, 0).r; return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }`;
    const vb = `vec2 wp = slot.xy + position.xz * slot.z; float hh = ht(wp); transformed = vec3(wp.x, hh - position.y * slot.w, wp.y); vW = transformed;`;
    this.shared = { vp, vb, uniforms: u };
    const fp = `uniform sampler2D uN, uW; uniform mediump sampler2DArray uC, uD; varying vec3 vW; vec3 gCol; vec3 gNor; float gRough; float gAo;
      float hs(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hs(i), hs(i + vec2(1, 0)), f.x), mix(hs(i + vec2(0, 1)), hs(i + 1.), f.x), f.y); }
      vec3 dn(vec2 uv, float l) { vec3 n = texture(uD, vec3(uv, l)).xyz * 2. - 1.; return n; }
      void ground() { vec2 p = vW.xz; vec2 t = p / 2048. + .5; vec4 a = texture2D(uN, t), w = texture2D(uW, t); vec2 nx = (a.xy - .5) * 2.008; vec3 n = normalize(vec3(nx.x, sqrt(max(.02, 1. - dot(nx, nx))), nx.y)); float road = a.a; gAo = a.b;
        float big = ns(p / 37.), mid = ns(p / 6.3 + 9.), sml = ns(p / 1.7);
        vec2 u0 = p / 3.1, u1 = mat2(.86, .5, -.5, .86) * p / 23.;
        float px = max(length(dFdx(p)), length(dFdy(p))), fr = smoothstep(.03, .16, px); vec2 uf = mat2(.6, .8, -.8, .6) * p / 19.; vec3 c0 = mix(texture(uC, vec3(u0, 0.)).rgb, texture(uC, vec3(uf, 0.)).rgb, fr), c1 = mix(texture(uC, vec3(u0 * .74 + .3, 1.)).rgb, texture(uC, vec3(uf * .8 + .2, 1.)).rgb, fr), c3 = texture(uC, vec3(u0 * 1.13 + .7, 3.)).rgb, c4 = texture(uC, vec3(u0 * .62, 4.)).rgb;
        float l0 = dot(texture(uC, vec3(u1, 1.)).rgb, vec3(.6)), l1 = dot(texture(uC, vec3(u1 * .31 + .4, 3.)).rgb, vec3(.6));
        vec3 sand = mix(c0, c3 * 1.05, smoothstep(.35, .65, mid * .7 + sml * .3)); vec4 k = w; k *= .55 + .9 * vec4(dot(c1, vec3(.8)), .55, sml * .7 + .2, dot(c4, vec3(.7))) ; k = clamp((w - .5) * 1.7 + .5 + (k - w * .9) * .8, 0., 1.) * step(.004, w);
        vec3 n0 = mix(dn(u0, 0.), dn(u0 * 1.13 + .7, 3.), smoothstep(.35, .65, mid * .7 + sml * .3)), n1 = dn(u0 * .74 + .3, 1.), n4 = dn(u0 * .62, 4.);
        vec3 c = sand, d = n0; float r = .95; c = mix(c, c1 * 1.02, k.x); d = mix(d, n1, k.x); vec3 gr = mix(sand, c1, .5) * vec3(.93, .87, .68); c = mix(c, gr, k.z * .75); c = mix(c, c4 * vec3(1.06, 1.02, .95), k.w); d = mix(d, n4, k.w);
        d = mix(d, vec3(d.xy * .35, 1.), road); d.xy *= 1. - .75 * fr; c = mix(c, c * 1.12, road);
        vec3 gn = normalize(vec3(n.x + d.x * 1.15, n.y * max(d.z, .3), n.z + d.y * 1.15));
        if (w.y > .004) { vec3 bl = pow(abs(n), vec3(4.)); bl /= bl.x + bl.y + bl.z; vec2 ux = vW.zy / 6.5, uz = vW.xy / 6.5, uy = p / 6.5; vec3 rc = texture(uC, vec3(ux, 2.)).rgb * bl.x + texture(uC, vec3(uz, 2.)).rgb * bl.z + texture(uC, vec3(uy, 2.)).rgb * bl.y;
          { mat2 rq = mat2(.8, .6, -.6, .8); vec3 r2 = texture(uC, vec3(rq * ux / 3.7 + .3, 2.)).rgb * bl.x + texture(uC, vec3(rq * uz / 3.7 + .6, 2.)).rgb * bl.z + texture(uC, vec3(rq * uy / 3.7, 2.)).rgb * bl.y; rc = mix(rc, r2, clamp(smoothstep(.02, .22, px) * .75 + (mid - .5) * .5, 0., .92)); }
          vec3 a1 = dn(ux, 2.), a2 = dn(uz, 2.), a3 = dn(uy, 2.); vec3 rn = normalize(n + (vec3(0., a1.y, a1.x) * bl.x + vec3(a2.x, a2.y, 0.) * bl.z + vec3(a3.x, 0., a3.y) * bl.y) * 1.1 * (1. - .7 * smoothstep(.03, .2, px))); float band = ns(vec2(vW.y * .9 + big * 3., big * 4.)); rc *= mix(vec3(.80, .76, .74), vec3(1.16, 1.08, .98), band) * 1.12;
          float kr = smoothstep(.25, .75, w.y + (dot(rc, vec3(.5)) - .25) * .7); c = mix(c, rc, kr); gn = normalize(mix(gn, rn, kr)); r = mix(r, .86, kr); }
        c *= mix(.80, 1.16, l0 * .9 + l1 * .55) ; c *= mix(vec3(.93, .90, .88), vec3(1.07, 1.05, 1.02), big); c *= mix(vec3(1.04, .99, .92), vec3(1.), .4 + .6 * w.w);
        c = mix(vec3(dot(c, vec3(.35, .5, .15))), c, .74); gCol = c * vec3(1.50, 1.39, 1.20); gNor = gn; gRough = r; }`;
    const mat = this.mat = fit(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }), { key: 'land', vp, vb, fp, map: 'ground(); diffuseColor.rgb = gCol;', rough: 'roughnessFactor = gRough;', normal: 'normal = normalize((viewMatrix * vec4(gNor, 0.)).xyz);', open: 'gAo', uniforms: u }); mat.envMapIntensity = .95;
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); depth.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + vp).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vb); };
    this.lods = [64, 32, 16, 8].map(q => { const g = new THREE.InstancedBufferGeometry(), v = [], ix = [], m = q + 3; for (let j = -1; j <= q + 1; j++) for (let i = -1; i <= q + 1; i++) { const sk = i < 0 || j < 0 || i > q || j > q; v.push(clamp(i, 0, q) / q, sk ? 1 : 0, clamp(j, 0, q) / q); }
      for (let j = 0; j < m - 1; j++) for (let i = 0; i < m - 1; i++) { const a = j * m + i; ix.push(a, a + m, a + 1, a + 1, a + m, a + m + 1); } g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(ix); const slot = new THREE.InstancedBufferAttribute(new Float32Array(256 * 4), 4); slot.setUsage(THREE.DynamicDrawUsage); g.setAttribute('slot', slot); g.instanceCount = 0;
      const o = new THREE.Mesh(g, mat); o.frustumCulled = false; o.receiveShadow = true; o.castShadow = q === 64; o.customDepthMaterial = depth; scene.add(o); return o; });
    this.tiles = []; for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { let lo = 1e9, hi = -1e9; for (let b = 0; b <= 64; b += 2) for (let a = 0; a <= 64; a += 2) { const v = this.h[Math.min(N - 1, j * 64 + b) * N + Math.min(N - 1, i * 64 + a)]; lo = Math.min(lo, v); hi = Math.max(hi, v); } const x = i * 128 - HALF, z = j * 128 - HALF; this.tiles.push({ x, z, box: new THREE.Box3(new THREE.Vector3(x, lo - 4, z), new THREE.Vector3(x + 128, hi + 3, z + 128)) }); }
    this.distance(scene);
  }
  distance(scene) { // the mountains outside the playable square
    const j = this.info.far, M = j.n, q = new Uint16Array(this.far, 0, M * M), ao = new Uint8Array(this.far, M * M * 2, M * M), S = 2, W = M / S, v = new Float32Array(W * W * 3), col = new Float32Array(W * W * 3), k = (j.hi - j.lo) / 65535, ix = [], at = i => (i * S + .5 * S) / M * j.span - j.span / 2;
    const e = [.50, .40, .29], r = [.33, .25, .19], y2 = new Float32Array(W * W);
    for (let b = 0, o = 0; b < W; b++) for (let a = 0; a < W; a++, o++) { const s = b * S * M + a * S; y2[o] = v[o * 3 + 1] = j.lo + k * (q[s] + q[s + 1] + q[s + M] + q[s + M + 1]) / 4; v[o * 3] = at(a); v[o * 3 + 2] = at(b); }
    for (let b = 0, o = 0; b < W; b++) for (let a = 0; a < W; a++, o++) { const d = j.span / W, dx = (y2[o + (a < W - 1)] - y2[o - (a > 0)]) / 2 / d, dz = (y2[o + (b < W - 1 ? W : 0)] - y2[o - (b > 0 ? W : 0)]) / 2 / d, s = sm(.12, .5, Math.hypot(dx, dz)), n = .82 + .36 * noise(a / 3.1, b / 3.1), g = (.45 + .55 * ao[b * S * M + a * S] / 255) * n; for (let c = 0; c < 3; c++) col[o * 3 + c] = (e[c] + (r[c] - e[c]) * s) * g;
      if (a < W - 1 && b < W - 1 && !(Math.max(Math.abs(v[o * 3]), Math.abs(v[o * 3] + d), Math.abs(v[o * 3 + 2]), Math.abs(v[o * 3 + 2] + d)) < 1000)) ix.push(o, o + W, o + 1, o + 1, o + W, o + W + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(v, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals();
    const m = fit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), { key: 'far', vp: 'varying vec3 vP;', vb: 'vP = position;', fp: `varying vec3 vP; uniform mediump sampler2DArray uC, uD; vec3 rn;`, uniforms: { uC: { value: this.gc }, uD: { value: this.gn } }, map: `vec3 a = texture(uC, vec3(vP.xz / 90., 1.)).rgb, b = texture(uC, vec3(vP.xy / 160., 2.)).rgb + texture(uC, vec3(vP.zy / 160., 2.)).rgb; diffuseColor.rgb *= .45 + dot(a, vec3(.7)) + dot(b, vec3(.35)); rn = texture(uD, vec3(vP.xz / 210., 2.)).xyz * 2. - 1.;`, normal: 'normal = normalize(normal + (viewMatrix * vec4(rn.x, 0., rn.y, 0.)).xyz * .75);' });
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; scene.add(o);
  }
  update(cam, fr, zoom) { // more triangles where the picture needs them
    const n = [0, 0, 0, 0], c = cam.position; for (const t of this.tiles) { if (!fr.intersectsBox(t.box)) { const d = Math.hypot(clamp(c.x, t.x, t.x + 128) - c.x, clamp(c.z, t.z, t.z + 128) - c.z); if (d > 60) continue; } const d = Math.hypot(clamp(c.x, t.x, t.x + 128) - c.x, clamp(c.z, t.z, t.z + 128) - c.z) / zoom, l = d < 110 ? 0 : d < 260 ? 1 : d < 560 ? 2 : 3; this.lods[l].geometry.attributes.slot.setXYZW(n[l]++, t.x, t.z, 128, 5); }
    this.lods.forEach((o, i) => { o.geometry.instanceCount = n[i]; o.geometry.attributes.slot.needsUpdate = true; o.visible = n[i] > 0; });
  }
  /** Which ground is in the shade of a hill, for the whole map. */
  shade(dir) {
    const S = 512, d = this.sh = new Uint8Array(S * S), st = 4, hx = dir.x, hz = dir.z, l = Math.hypot(hx, hz), t = dir.y / l; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const x = (i + .5) * 4 - HALF, z = (j + .5) * 4 - HALF, h = this.height(x, z) + .4; let s = 1, r = 5; for (let k = 0; k < 44; k++) { const px = x + hx / l * r, pz = z + hz / l * r; if (Math.abs(px) > HALF || Math.abs(pz) > HALF) break; const o = this.height(px, pz) - (h + t * r); if (o > 0) { s = 0; break; } s = Math.min(s, .5 - o / (r * .05)); r *= 1.11; r += st * .5; } d[j * S + i] = clamp(s, 0, 1) * 255; }
    const x = new THREE.DataTexture(d, S, S, THREE.RedFormat, THREE.UnsignedByteType); x.magFilter = x.minFilter = THREE.LinearFilter; x.needsUpdate = true; U.uShade.value?.dispose(); U.uShade.value = x;
  }
  lit(x, z) { const i = clamp((x + HALF) / 4 | 0, 0, 511), j = clamp((z + HALF) / 4 | 0, 0, 511); return this.sh[j * 512 + i] / 255; }
  /** Distance along a ray to the ground, or Infinity. */
  ray(o, d, max = 1500) { let t = 0, p = 0; while (t < max) { const y = o.y + d.y * t - this.height(o.x + d.x * t, o.z + d.z * t); if (y < 0) { let a = p, b = t; for (let i = 0; i < 9; i++) { const m = (a + b) / 2; if (o.y + d.y * m - this.height(o.x + d.x * m, o.z + d.z * m) < 0) b = m; else a = m; } return b; } if (y > 90 && d.y >= 0) return Infinity; p = t; t += Math.max(.4, Math.min(12, y * .7)); } return Infinity; }
  /** Is the line from a to b clear of the ground? */
  clear(a, b) { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.hypot(dx, dz), n = Math.ceil(L / 3); for (let i = 1; i < n; i++) { const t = i / n; if (a.y + dy * t < this.height(a.x + dx * t, a.z + dz * t)) return false; } return true; }
}
