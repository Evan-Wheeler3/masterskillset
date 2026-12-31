// The felt itself: fibre texture, materials, and a kit that sculpts wool shapes.
// Fuzz is made three ways at once: a fibre-textured skin, a stack of thin shells above it that keeps only
// the parts where a fibre is tall enough, and loose stray hairs drawn as ribbons.
import * as T from 'three';

export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function noise(x, y, z = 0) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const f = c => mix(mix(hash(i, j, c), hash(i + 1, j, c), u), mix(hash(i, j + 1, c), hash(i + 1, j + 1, c), u), v);
  return w ? mix(f(k), f(k + 1), w) : f(k);
}
export const fbm = (x, y, o = 4) => { let s = 0, a = .5, n = 0; for (; o--; a *= .5) { s += a * noise(x, y, o * 7); n += a; x = x * 2.03 + 11; y = y * 2.03 + 5; } return s / n; };

// ---- Fibre texture: thousands of curly strands, each rising and falling along its length. R height, G shade, BA slope.
function fibreTexture(N = 512) {
  const R = rng(7), H = new Float32Array(N * N), S = new Float32Array(N * N), out = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { H[y * N + x] = .1 + .12 * hash(x >> 1, y >> 1, 3); S[y * N + x] = hash(x >> 2, y >> 2, 9); }
  for (let s = 0; s < 3300; s++) {
    let x = R() * N, y = R() * N, a = R() * 6.283, curl = (R() - .5) * .09; const len = 34 + R() * 95, top = .3 + .7 * R() ** 1.4, sh = R(), w = .75 + R() * .75;
    for (let i = 0; i < len; i++) {
      const h = top * Math.sin(Math.PI * (i + .5) / len) ** .6; curl += (R() - .5) * .022; curl *= .985; a += curl; x += Math.cos(a); y += Math.sin(a);
      for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) {
        const px = Math.floor(x) + u, py = Math.floor(y) + v, d = Math.hypot(px + .5 - x, py + .5 - y), q = h * clamp(1.5 - d / w), k = (py & N - 1) * N + (px & N - 1);
        if (q > H[k]) { H[k] = q; S[k] = sh; }
      }
    }
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = y * N + x, g = (a, b) => H[(b & N - 1) * N + (a & N - 1)];
    out[k * 4] = clamp(H[k]) * 255; out[k * 4 + 1] = S[k] * 255; out[k * 4 + 2] = clamp(.5 + (g(x - 1, y) - g(x + 1, y)) * .7) * 255; out[k * 4 + 3] = clamp(.5 + (g(x, y - 1) - g(x, y + 1)) * .7) * 255;
  }
  const t = new T.DataTexture(out, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

// Shared by every material. uBlight: x, z, radius, strength of each moth-eaten land. uHeal: how far colour has spread back.
export const U = {
  uFibre: { value: null }, uTime: { value: 0 }, uHero: { value: new T.Vector3() }, uSun: { value: new T.Vector3(0, 1, 0) }, uSunC: { value: new T.Color(1, 1, 1) },
  uRim: { value: new T.Color(1, 1, 1) }, uNight: { value: 0 }, uBlight: { value: [0, 1, 2, 3].map(() => new T.Vector4(0, 0, 1, 0)) }, uHeal: { value: [0, 0, 0, 0] },
  uGround: { value: null }, uHeights: { value: null },
};
export const initFelt = () => { U.uFibre.value = fibreTexture(); };

const VPARS = `
attribute vec2 aMat; varying vec3 vP; varying vec3 vNo; varying vec3 vW; varying float vH; varying vec2 vMat; uniform float uTime; uniform float uPuff;
#ifdef SHELL
attribute float aShell;
#endif
#ifdef STRAY
attribute vec4 aTan;
#endif
#ifdef WATER
float wave(vec2 p){ return .16*sin(p.x*.21+uTime*.9)+.13*sin(p.y*.27-uTime*.7+p.x*.08)+.09*sin((p.x+p.y)*.43+uTime*1.3); }
#endif`;
const VBEGIN = `
vec3 transformed = position; vP = position; vNo = normal; vMat = aMat; vH = 0.;
#ifdef SHELL
  vH = aShell; transformed += normal * (aMat.x * uPuff * vH); transformed.y -= aMat.x * vH * vH * .3;
#endif
#ifdef WATER
  { vec2 q=(modelMatrix*vec4(position,1.)).xz; float w=wave(q); transformed.y += w; }
#endif
{ vec4 wp = vec4(transformed, 1.);
#ifdef USE_INSTANCING
  wp = instanceMatrix * wp;
#endif
  vW = (modelMatrix * wp).xyz; }`;
const VPROJ = `
#include <project_vertex>
#ifdef STRAY
{ vec4 tv = vec4(aTan.xyz, 0.);
#ifdef USE_SKINNING
  tv = bindMatrixInverse * (skinMatrix * (bindMatrix * tv));
#endif
#ifdef USE_INSTANCING
  tv = instanceMatrix * tv;
#endif
  vec3 t = (modelViewMatrix * tv).xyz; vec3 s = cross(normalize(t + 1e-5), normalize(mvPosition.xyz)); 
  mvPosition.xyz += normalize(s + 1e-5) * aTan.w * max(.0014, -mvPosition.z * .00034);
  gl_Position = projectionMatrix * mvPosition; if (-mvPosition.z > 30.) gl_Position = vec4(2.,2.,2.,1.); }
#endif`;
const FPARS = `
varying vec3 vP; varying vec3 vNo; varying vec3 vW; varying float vH; varying vec2 vMat;
uniform sampler2D uFibre, uGround, uHeights; uniform float uTime, uNight, uTile, uFlash, uPure; uniform vec3 uHero, uSun, uSunC, uRim; uniform vec4 uBlight[4]; uniform float uHeal[4];
vec4 fib = vec4(.5); vec3 fibN = vec3(0.); float glowEdge = 0.;
void wool(vec3 P, vec3 N, float h, out vec2 uv, out vec2 gx, out vec2 gy) {
  vec3 a = abs(N), dx = dFdx(P), dy = dFdy(P);
  if (a.y >= a.x && a.y >= a.z) { uv = P.xz; gx = dx.xz; gy = dy.xz; }
  else if (a.x > a.z) { uv = P.zy + .37; gx = dx.zy; gy = dy.zy; }
  else { uv = P.xy + .71; gx = dx.xy; gy = dy.xy; }
}`;
const FCOL = `
#include <color_fragment>
{
  vec3 P = vP * uTile; vec2 uv, gx, gy;
#ifdef TERRAIN
  vec4 gnd = texture2D(uGround, vW.xz / 640. + .5); diffuseColor.rgb = gnd.rgb;
#endif
  wool(P, vNo, vH, uv, gx, gy);
#ifdef WATER
  uv = uv * vec2(.55, 1.) + vec2(uTime * .012, sin(vW.x * .13 + uTime * .3) * .05); gx *= vec2(.55, 1.); gy *= vec2(.55, 1.);
#endif
  uv += vH * vec2(sin(P.z * 5.1 + P.y * 3.), cos(P.x * 4.7 + P.y * 2.)) * .05;
#ifdef TERRAIN
  uv += vH * vec2(sin(vW.x * 2.3 + vW.z * 1.1), cos(vW.z * 2.7 - vW.x)) * .035;
#endif
#ifdef SWAY
  uv += vH * vH * vec2(sin(uTime * 1.7 + vW.x * .35 + vW.z * .2), cos(uTime * 1.3 + vW.z * .3)) * .022;
#endif
#ifdef SHELL
  uv += vec2(sin(vH * 191.7), cos(vH * 137.3)) * .0055;
#endif
  fib = textureGrad(uFibre, uv, gx, gy);
  float soft = texture2D(uFibre, uv * .11 + .3).g, roving = texture2D(uFibre, uv * .27 + .6).r, tall = fib.r;
#ifdef TERRAIN
  tall *= gnd.a; float hd = distance(vW, uHero);
  tall *= mix(.25, 1., smoothstep(.15, .75, hd));
#endif
#ifdef SHELL
  #ifdef PATCH
  tall *= vMat.y;
  #endif
  float hz = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5;
  float cov = clamp((tall - vH - hz * .055) / max(fwidth(tall), .015) + .6, 0., 1.);
  if (cov < .08) discard; diffuseColor.a = cov;
#endif
#if !defined(TERRAIN) && !defined(WATER)
  if (uPure < .5 && smoothstep(1.2, 4.2, vViewPosition.z) < fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715))))) discard;
#endif
  float lift = max(vH, fib.r * .75);
#ifdef STRAY
  lift = 1.; fib = vec4(.7, .6, .5, .5);
#endif
  float woolly = step(.0001, vMat.x);
#if defined(TERRAIN) || defined(WATER) || defined(STRAY)
  woolly = 1.;
#endif
#ifdef WATER
  float bed = texture2D(uHeights, (vW.xz + 1.) / 642. + .5).r, dep = vW.y - bed; vec3 deep = mix(vec3(.03,.2,.33), vec3(.16,.09,.26), smoothstep(-95., -140., vW.x) * smoothstep(130., 90., abs(vW.z)));
  diffuseColor.rgb = mix(deep * 2.6 + vec3(.05,.12,.08), deep, smoothstep(0., 5., dep)); float crest = smoothstep(.2, .36, vW.y);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86,.9,.88), max(smoothstep(.75 + .35 * sin(uTime * .8 + vW.x * .3 + vW.z * .24), 0., dep + soft * .5), crest * fib.g * .7));
#endif
  vec3 c = diffuseColor.rgb;
  c *= mix(1., (.5 + .66 * lift) * (.8 + .4 * fib.g) * (.88 + .24 * soft) * (.8 + .5 * roving), woolly);
  c = mix(c, c * vec3(1.16, .98, .84), woolly * (fib.g - .5));
  float sick = 0.;
  for (int i = 0; i < 4; i++) { float d = distance(vW.xz, uBlight[i].xy) + (soft - .5) * 14., k = uBlight[i].w * smoothstep(uBlight[i].z, uBlight[i].z * .72, d);
    k *= smoothstep(uHeal[i] - 5., uHeal[i], d); sick = max(sick, k); glowEdge += uBlight[i].w * smoothstep(6., 0., abs(d - uHeal[i])) * step(1., uHeal[i]) * step(d, uBlight[i].z); }
  c = mix(c, vec3(dot(c, vec3(.3, .55, .15))) * vec3(.86, .82, .8) + .015, sick * .9 * (1. - step(1.5, vMat.y)) * (1. - uPure));
  c = mix(c, vec3(1., .9, .8), uFlash);
  diffuseColor.rgb = c; fibN = vec3(fib.b - .5, 0., fib.a - .5) * 2.2 * woolly;
}`;
const FNORM = `
#include <normal_fragment_maps>
vec3 smoothN = normal; normal = normalize(normal + (viewMatrix * vec4(fibN, 0.)).xyz);`;
const FOUT = `
{ vec3 V = normalize(vViewPosition), L = normalize((viewMatrix * vec4(uSun, 0.)).xyz); float ndl = dot(smoothN, L), edge = 1. - abs(dot(V, smoothN));
  bool shiny = vMat.y > 0. && vMat.y < 1.5;
#if defined(PATCH) || defined(TERRAIN) || defined(WATER) || defined(STRAY)
  shiny = false;
#endif
  vec3 c = diffuseColor.rgb;
  outgoingLight += c * uSunC * .32 * (max(0., (ndl + .6) / 1.6) - max(0., ndl));
  if (shiny) { vec3 H = normalize(L + V); outgoingLight += (uSunC * pow(max(0., dot(smoothN, H)), 90.) * 2.5 + uRim * (pow(edge, 3.) * .7 + smoothstep(.55, .9, reflect(-V, smoothN).y) * .35)) * vMat.y; }
  else { float back = pow(max(0., dot(-V, L)), 3.); outgoingLight += c * uRim * pow(edge, 2.2) * (.5 + .5 * vH) + (c * .7 + .08) * uSunC * back * pow(edge, 1.6) * .8; }
#if !defined(PATCH) && !defined(TERRAIN) && !defined(WATER) && !defined(STRAY)
  if (vMat.y > 1.5) outgoingLight = c * mix(1.2, 4.2, uNight);
#endif
  outgoingLight += vec3(1., .75, .35) * glowEdge * .6; }
#include <opaque_fragment>`;

export function felt({ tile = 1.1, puff = 1, defs = [], side, pure } = {}) {
  const m = new T.MeshLambertMaterial({ vertexColors: !defs.includes('TERRAIN') && !defs.includes('WATER') });
  if (side) m.side = side; if (defs.includes('SHELL')) m.alphaToCoverage = true;
  m.defines = {}; for (const d of defs) m.defines[d] = 1;
  m.own = { uTile: { value: tile }, uFlash: { value: 0 }, uPuff: { value: puff }, uPure: { value: pure ? 1 : 0 } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, m.own);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + VPARS).replace('#include <begin_vertex>', VBEGIN).replace('#include <project_vertex>', VPROJ)
      .replace('#include <fog_vertex>', '#include <fog_vertex>\n#if defined(SHELL) && !defined(PATCH)\nif (aMat.x <= 0.) gl_Position = vec4(2.,2.,2.,1.);\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + FPARS).replace('#include <color_fragment>', FCOL).replace('#include <normal_fragment_maps>', FNORM).replace('#include <opaque_fragment>', FOUT);
  };
  m.customProgramCacheKey = () => 'felt' + defs.join();
  return m;
}

// ---- Sculpting kit. Every shape is a grid bent into place; vertices carry colour, fuzz length, shine and bones.
const V3 = (a, b, c) => new T.Vector3(a, b, c), C = new T.Color();
export class Kit {
  constructor(q = 1) { this.q = q; this.p = []; this.n = []; this.c = []; this.m = []; this.si = []; this.sw = []; this.ix = []; }
  grid(nu, nv, fn, o) {
    const base = this.p.length / 3, lump = o.lump ?? .02, lf = o.lf ?? 5, P = V3(), N = V3(), a = V3(), b = V3(), c = V3();
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      fn(i / nu, j / nv, P, N); N.normalize();
      if (o.M) { P.applyMatrix4(o.M); N.applyMatrix3(o.NM).normalize(); }
      if (lump) P.addScaledVector(N, (noise(P.x * lf + 40, P.y * lf + 40, P.z * lf + 40) - .5) * 2 * lump);
      C.set(typeof o.col === 'function' ? o.col(P, N, i / nu, j / nv) : o.col ?? '#fff'); const t = .93 + .14 * noise(P.x * 7 + 9, P.y * 7 + 9, P.z * 7 + 9);
      this.p.push(P.x, P.y, P.z); this.n.push(N.x, N.y, N.z); this.c.push(C.r * t, C.g * t, C.b * t); this.m.push(o.fuzz ?? .04, o.gloss ?? 0);
      const w = typeof o.bone === 'function' ? o.bone(j / nv, P) : [[o.bone ?? 0, 1]]; this.si.push(w[0][0], w[1]?.[0] ?? 0, 0, 0); this.sw.push(w[0][1], w[1]?.[1] ?? 0, 0, 0);
    }
    const g = (k, v) => v.fromArray(this.p, k * 3);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const k = base + j * (nu + 1) + i, l = k + nu + 1;
      for (const [x, y, z] of [[k, l, k + 1], [k + 1, l, l + 1]]) {
        g(x, a); g(y, b); g(z, c); b.sub(a); c.sub(a); b.cross(c); if (b.lengthSq() < 1e-14) continue;
        N.fromArray(this.n, x * 3).add(a.fromArray(this.n, y * 3)).add(a.fromArray(this.n, z * 3)); b.dot(N) > 0 ? this.ix.push(x, y, z) : this.ix.push(x, z, y);
      }
    }
    return this;
  }
  place(o, scale) { o.M = new T.Matrix4().compose(V3(...(o.at ?? [0, 0, 0])), new T.Quaternion().setFromEuler(new T.Euler(...(o.rot ?? [0, 0, 0]))), scale ?? V3(1, 1, 1)); o.NM = new T.Matrix3().getNormalMatrix(o.M); return o; }
  // Ellipsoid; e < 1 squares it off into a soft box.
  ball(o) {
    const r = typeof o.r === 'number' ? [o.r, o.r, o.r] : o.r, e = o.e ?? 1, nu = Math.max(5, Math.round((o.seg ?? 18) * this.q)), nv = Math.max(4, Math.round(nu * .62)), s = (x, k) => Math.sign(x) * Math.abs(x) ** k;
    return this.grid(nu, nv, (u, v, P, N) => {
      const f = v * Math.PI, t = u * Math.PI * 2, x = Math.sin(f) * Math.cos(t), y = Math.cos(f), z = Math.sin(f) * Math.sin(t);
      P.set(s(Math.sin(f), e) * s(Math.cos(t), e), s(y, e), s(Math.sin(f), e) * s(Math.sin(t), e)); e === 1 ? N.set(x, y, z) : N.set(s(P.x, 2 / e - 1), s(P.y, 2 / e - 1), s(P.z, 2 / e - 1)).addScalar(1e-6);
    }, this.place(o, V3(...r)));
  }
  // Rolled wool: a round-ended tube through points, with a radius at each.
  tube(o) {
    const pts = o.pts.map(p => V3(...p)), cur = pts.length > 2 ? new T.CatmullRomCurve3(pts) : new T.LineCurve3(...pts), nv = Math.max(4, Math.round((o.segs ?? 10) * Math.max(this.q, .5))), nu = Math.max(5, Math.round((o.seg ?? 10) * this.q));
    const fr = cur.computeFrenetFrames(nv), cap = o.cap ?? .12, R = o.r, rad = t => { const x = t * (R.length - 1), i = Math.min(R.length - 2, Math.floor(x)); return R.length < 2 ? R[0] : mix(R[i], R[i + 1], smooth(0, 1, x - i)); }, pt = V3();
    return this.grid(nu, nv, (u, v, P, N) => {
      const j = Math.round(v * nv), t = v < .5 ? v ** 1.25 * 2 ** .25 : 1 - (1 - v) ** 1.25 * 2 ** .25, k = Math.min(t, 1 - t) / cap, c = k >= 1 || !cap ? 1 : Math.sqrt(1 - (1 - k) ** 2), a = u * Math.PI * 2;
      cur.getPoint(t, pt); N.copy(fr.normals[j]).multiplyScalar(Math.cos(a)).addScaledVector(fr.binormals[j], Math.sin(a)); P.copy(pt).addScaledVector(N, rad(t) * c); N.multiplyScalar(Math.max(c, .02)).addScaledVector(fr.tangents[j], (t < .5 ? -1 : 1) * (1 - c));
    }, this.place(o));
  }
  // Turned shape: profile of [radius, height] points spun round the y axis.
  lathe(o) {
    const cur = new T.CatmullRomCurve3(o.prof.map(([r, y]) => V3(r, y, 0)), false, 'centripetal'), nu = Math.max(6, Math.round((o.seg ?? 20) * this.q)), nv = Math.max(4, Math.round((o.segs ?? 12) * Math.max(this.q, .4))), p = V3(), t = V3();
    return this.grid(nu, nv, (u, v, P, N) => { cur.getPoint(v, p); cur.getTangent(v, t); const a = u * Math.PI * 2, r = Math.max(p.x, 0); P.set(r * Math.cos(a), p.y, r * Math.sin(a)); const s = o.flip ? -1 : 1; N.set(t.y * Math.cos(a) * -s, t.x * s, t.y * Math.sin(a) * -s); }, this.place(o));
  }
  base() {
    const g = new T.BufferGeometry(), f = (n, a, k, A = Float32Array) => g.setAttribute(n, new T.BufferAttribute(new A(a), k));
    f('position', this.p, 3); f('normal', this.n, 3); f('color', this.c, 3); f('aMat', this.m, 2); f('skinIndex', this.si, 4, Uint16Array); f('skinWeight', this.sw, 4); g.setIndex(this.ix); g.computeBoundingSphere(); return g;
  }
  strays(count, long = 1, seed = 3) {
    const R = rng(seed), { ix, p, n, c, m } = this, cum = []; let tot = 0; const a = V3(), b = V3(), d = V3(), out = { p: [], n: [], c: [], t: [], si: [], sw: [], ix: [] };
    for (let i = 0; i < ix.length; i += 3) { a.fromArray(p, ix[i] * 3); b.fromArray(p, ix[i + 1] * 3).sub(a); d.fromArray(p, ix[i + 2] * 3).sub(a); tot += m[ix[i] * 2] > 0 ? b.cross(d).length() : 0; cum.push(tot); }
    for (let s = 0; s < count; s++) {
      const x = R() * tot; let lo = 0, hi = cum.length - 1; while (lo < hi) { const q = lo + hi >> 1; cum[q] < x ? lo = q + 1 : hi = q; }
      let u = R(), v = R(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const I = [0, 1, 2].map(k => ix[lo * 3 + k]), W = [1 - u - v, u, v], L = (A, k) => I.reduce((q, i, j) => q + A[i * 3 + k] * W[j], 0);
      const P = V3(L(p, 0), L(p, 1), L(p, 2)), N = V3(L(n, 0), L(n, 1), L(n, 2)).normalize(), len = m[I[0] * 2] * (.9 + R() * R() * 2.1) * long, dir = N.clone().add(V3(R() - .5, R() - .5, R() - .5).multiplyScalar(1.7)).normalize(), curl = V3(R() - .5, R() - .5, R() - .5).multiplyScalar(2.6), base = out.p.length / 3, SEG = 4;
      const lum = .9 + R() * .5;
      for (let i = 0; i <= SEG; i++) {
        for (const side of [-1, 1]) { out.p.push(P.x, P.y, P.z); out.n.push(N.x, N.y, N.z); out.c.push(...[0, 1, 2].map(k => L(c, k) * lum + .015)); out.t.push(dir.x, dir.y, dir.z, side * (1 - i / SEG * .7)); for (let k = 0; k < 4; k++) { out.si.push(this.si[I[0] * 4 + k]); out.sw.push(this.sw[I[0] * 4 + k]); } }
        P.addScaledVector(dir, len / SEG); dir.addScaledVector(curl, .55).normalize();
        if (i < SEG) { const k = base + i * 2; out.ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
      }
    }
    const g = new T.BufferGeometry(), f = (nm, arr, k, A = Float32Array) => g.setAttribute(nm, new T.BufferAttribute(new A(arr), k));
    f('position', out.p, 3); f('normal', out.n, 3); f('color', out.c, 3); f('aTan', out.t, 4); f('aMat', new Float32Array(out.p.length / 3 * 2).fill(.01), 2); f('skinIndex', out.si, 4, Uint16Array); f('skinWeight', out.sw, 4); g.setIndex(out.ix); g.computeBoundingSphere(); return g;
  }
}
export const shellGeo = (g, n) => { // the same shape repeated n times, outermost first so inner layers can be skipped
  const s = new T.InstancedBufferGeometry(); s.index = g.index; for (const k in g.attributes) s.setAttribute(k, g.attributes[k]);
  s.setAttribute('aShell', new T.InstancedBufferAttribute(Float32Array.from({ length: n }, (_, i) => (n - i) / n), 1)); s.instanceCount = n; s.boundingSphere = g.boundingSphere; return s;
};

// ---- A puppet: one skin, shells and strays sharing a skeleton. Models are { kit, bones: { name: [parent, x, y, z] }, strays }.
export const Q = { shells: 14, near: 30, strays: 1 };
export function sculpt(kit, bones, { strays = 900, long = 1, tile = 1.1 } = {}) { const g = kit.base(); return { g, bones, tile, shell: shellGeo(g, Q.shells), stray: kit.strays(Math.round(strays * 1.7 * Q.strays), long) }; }
export class Puppet {
  constructor(model, scale = 1) {
    this.root = new T.Group(); this.b = {}; const list = [];
    for (const [k, [par, x, y, z]] of Object.entries(model.bones)) { const o = new T.Bone(); o.wx = V3(x, y, z); o.position.copy(o.wx); if (par) { o.position.sub(this.b[par].wx); this.b[par].add(o); } else this.root.add(o); o.rest = o.position.clone(); this.b[k] = o; list.push(o); }
    this.root.updateMatrixWorld(true); this.skel = new T.Skeleton(list);
    this.mats = [felt({ tile: model.tile, pure: 1 }), felt({ tile: model.tile, defs: ['SHELL'], pure: 1 }), felt({ defs: ['STRAY'], side: T.DoubleSide, pure: 1 })];
    this.mesh = [model.g, model.shell, model.stray].map((g, i) => { const m = new T.SkinnedMesh(g, this.mats[i]); m.frustumCulled = false; m.castShadow = i === 0; m.receiveShadow = i < 2; this.root.add(m); m.bind(this.skel, new T.Matrix4()); m.renderOrder = i === 1 ? -1 : 0;
      if (i) { m.frustumCulled = true; m.boundingSphere = (g.computeBoundingSphere(), g.boundingSphere.clone()); m.boundingSphere.radius = m.boundingSphere.radius * 1.7 + .6; } // room for moving limbs. The skin itself always draws, for its shadow
      return m; });
    this.root.scale.setScalar(scale);
  }
  flash(v) { for (const m of this.mats) m.own.uFlash.value = v; }
  lod(d) { this.mesh[1].visible = d < 42; this.mesh[2].visible = d < 26; }
}

// ---- Scattered scenery: many copies of a shape, with shells and strays only on the ones near you.
export class Scatter {
  constructor(scene, { hi, lo, strays = 0, long = 1, tile = .8, near = 26, far = 1e9, hiDist = 48, shells = 1, puff = 1, sway, shadow = true }) {
    Object.assign(this, { near, far, hiDist, shells, items: [] }); const g = hi.base(); this.r = g.boundingSphere.radius; this.g = g; this.lo = lo ? lo.base() : null; this.scene = scene; this.shadow = shadow;
    this.mat = felt({ tile }); this.smat = felt({ tile, puff, defs: sway ? ['SHELL', 'SWAY'] : ['SHELL'] }); if (strays) { this.sg = hi.strays(Math.round(strays * Q.strays), long); this.hmat = felt({ defs: ['STRAY'], side: T.DoubleSide }); }
  }
  add(x, y, z, rot = 0, s = 1, tint, tilt) { const o = new T.Matrix4().compose(V3(x, y, z), tilt ?? new T.Quaternion().setFromAxisAngle(V3(0, 1, 0), rot), typeof s === 'number' ? V3(s, s, s) : V3(...s)); const it = { x, y, z, m: o, c: new T.Color(tint ?? '#fff'), on: true }; this.items.push(it); return it; }
  make(g, mat, n, cast) { const m = new T.InstancedMesh(g, mat, n); m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3); m.frustumCulled = false; m.count = 0; m.castShadow = cast; m.receiveShadow = true; this.scene.add(m); return m; }
  seal() {
    const N = this.items.length; if (!N) return; this.M = this.make(this.g, this.mat, Math.min(N, 900), this.shadow); if (this.lo) this.L = this.make(this.lo, this.mat, N, false);
    this.cap = Math.min(N, 70) * Q.shells; const sg = this.g.clone(); this.sh = new T.InstancedBufferAttribute(new Float32Array(this.cap), 1); sg.setAttribute('aShell', this.sh); this.S = this.make(sg, this.smat, this.cap, false); this.S.renderOrder = -1;
    if (this.sg) this.H = this.make(this.sg, this.hmat, Math.min(N, 70), false);
  }
  sort(px, pz) {
    if (!this.M) return; let a = 0, l = 0, h = 0; const near = [], hiD = this.lo ? this.hiDist : this.far;
    for (const it of this.items) {
      if (!it.on) continue; const d = Math.hypot(it.x - px, it.z - pz); if (d > this.far) continue;
      if (d < hiD && a < this.M.instanceMatrix.count) { this.M.setMatrixAt(a, it.m); this.M.setColorAt(a++, it.c); if (d < this.near * Q.near / 30) near.push([d, it]); }
      else if (this.L) { this.L.setMatrixAt(l, it.m); this.L.setColorAt(l++, it.c); }
    }
    near.sort((p, q) => p[0] - q[0]); let s = 0; const fuzzy = []; const full = Math.max(3, Math.round(Q.shells * this.shells));
    for (const [d, it] of near) { const n = d < this.near * .5 ? full : Math.max(3, full >> 1); if (s + n > this.cap) break; s += n; fuzzy.push([it, n, !!this.H && h++ < this.H.instanceMatrix.count]); }
    this.fuzzy = fuzzy; this.seen = null;
    for (const [m, n] of [[this.M, a], [this.L, l]]) if (m) { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; }
  }
  // Each frame: fuzz only what the camera sees. Rewrites the lists only when that changes
  view(fr) {
    if (!this.fuzzy) return; const on = [], b = this.g.boundingSphere; let key = '';
    for (const [i, f] of this.fuzzy.entries()) { ball.copy(b).applyMatrix4(f[0].m); ball.radius = ball.radius * 1.25 + .6; if (fr.intersectsSphere(ball)) { on.push(f); key += i + ','; } }
    if (key === this.seen) return; this.seen = key; let s = 0, h = 0;
    for (const [it, n, stray] of on) { for (let i = 0; i < n; i++) { this.S.setMatrixAt(s, it.m); this.S.setColorAt(s, it.c); this.sh.array[s++] = (n - i) / n; } if (stray) { this.H.setMatrixAt(h, it.m); this.H.setColorAt(h++, it.c); } }
    const send = (a, n) => { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }; if (s) send(this.sh, s);
    for (const [m, n] of [[this.S, s], [this.H, h]]) if (m) { m.count = n; m.visible = n > 0; if (n) { send(m.instanceMatrix, n); send(m.instanceColor, n); } }
  }
}
const ball = new T.Sphere();
