// Models: unpacks props.bin, grows leaves on the trees and draws thousands of things as instances.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mat, depthMat, TREE, PLANT, U } from './gfx.js';
import { rng, smooth, clamp, mix } from './world.js';

let pack, bin; const geos = {}, fishGeo = {}, fishMat = {};
export let hero;
const base = new URL('./assets/', import.meta.url).href;
export async function load(tick) {
  let got = 0; const total = 8.9e6, grab = async (u, t) => { const r = await fetch(base + u); if (!r.ok) throw Error(u + ' ' + r.status); if (!r.body) { const b = await r.arrayBuffer(); return b; } const rd = r.body.getReader(), out = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; out.push(value); n += value.length; got += value.length; tick(clamp(got / total)); } const b = new Uint8Array(n); let o = 0; for (const c of out) { b.set(c, o); o += c.length; } return b.buffer; };
  // Some hosts will not serve raw binaries, so there may be a text copy alongside
  const raw = async (n, t) => { if (!window.claude) try { return await grab(n); } catch {} const s = atob(JSON.parse(new TextDecoder().decode(await grab(t))).b64), o = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i); return o.buffer; };
  const [p, b, h] = await Promise.all([grab('pack.json'), raw('props.bin', 'props.json'), raw('hero.glb', 'hero.json')]); pack = JSON.parse(new TextDecoder().decode(p)); bin = b;
  // The page may not fetch() blob: links, so let three use <img> for the texture inside the model
  const cib = window.createImageBitmap; try { window.createImageBitmap = undefined; hero = await new Promise((y, n) => new GLTFLoader().parse(h, '', y, n)); } finally { window.createImageBitmap = cib; }
}
export const has = n => !!pack.props[n], size = n => pack.props[n].size, fishInfo = i => pack.fish[i];
export function geo(n) {
  if (geos[n]) return geos[n]; const d = pack.props[n], q = new Int16Array(bin, d.p, d.n * 3), P = new Float32Array(d.n * 3), C = new Float32Array(d.n * 3), c = new Uint8Array(bin, d.c, d.n * 3); for (let i = 0; i < P.length; i++) { P[i] = q[i] / 32767 * d.r; C[i] = Math.pow(c[i] / 255, 2.2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); tune(n, P, C); g.computeVertexNormals(); g.computeBoundingSphere(); g.computeBoundingBox(); return geos[n] = g;
}
// Bring colours from different makers to one palette
const isLeaf = (r, g, b) => g > r * .86 && g > b * 1.15;
const LEAF = { pine: [0x2f5f47, 0x6b9a5a], fir: [0x386a54, 0x78a46c], elm: [0x4c7d3a, 0x9dbd58], willow: [0x68904a, 0xb4c86c], weeping: [0x628a48, 0xaec470], maple: [0xa8452f, 0xe8954a], birch: [0x6e9646, 0xb6c75c] };
const masks = {}, cA = new THREE.Color(), cB = new THREE.Color();
function tune(n, P, C) {
  const k = n.replace('_lo', ''), L = LEAF[k], each = f => { for (let i = 0; i < P.length; i += 9) { const o = f((P[i + 1] + P[i + 4] + P[i + 7]) / 3, C[i], C[i + 1], C[i + 2], i); if (o) for (let j = 0; j < 9; j += 3) { C[i + j] = o[0]; C[i + j + 1] = o[1]; C[i + j + 2] = o[2]; } } };
  if (L) { const top = Math.max(...P.filter((_, i) => i % 3 === 1)); cA.set(L[0]); cB.set(L[1]); const a = cA.clone(), b = cB.clone(), r = rng(3), mask = masks[n] = new Uint8Array(P.length / 3); each((y, R, G, B, i) => { const leaf = k === 'maple' ? R > G * 1.6 && R > .12 : isLeaf(R, G, B); const t = clamp(smooth(.2, 1, y / top) + (r() - .5) * .22); if (leaf) mask[i / 3] = mask[i / 3 + 1] = mask[i / 3 + 2] = 1; return leaf ? [mix(a.r, b.r, t), mix(a.g, b.g, t), mix(a.b, b.b, t)] : k === 'birch' ? [.62, .6, .54].map(v => v * (.72 + r() * .4)) : [R * 1.35 + .02, G * 1.3 + .015, B * 1.2 + .01]; }); }
  else if (/^boulder|^rocks/.test(n)) { const r = rng(4); each((y, R, G, B, i) => { const e1 = [P[i + 3] - P[i], P[i + 5] - P[i + 2]], e2 = [P[i + 6] - P[i], P[i + 8] - P[i + 2]], up = Math.abs(e1[1] * e2[0] - e1[0] * e2[1]), v = .24 + r() * .07; return up > .12 && y > .55 && r() < .75 ? [.17, .27, .075] : [v * 1.02, v * .98, v * .92]; }); }
  else if (n === 'picnic') { const r = rng(2); each(() => { const v = .8 + r() * .3; return [.36 * v, .19 * v, .085 * v]; }); }
  else if (/^(cabin|lodge|bridge|stump|tent|backpack|mallard|otter|basket|lantern|bear|rocker|dock|market|cart|gazebo|well|crate)/.test(n)) { const k = /cabin|lodge|bridge/.test(n) ? 2.1 : 1.45; for (let i = 0; i < C.length; i++) C[i] = Math.min(1, Math.pow(C[i], .86) * k); }
  else if (/cattail|fern|lily/.test(n)) each((y, R, G, B) => isLeaf(R, G, B) || /fern|lilypad/.test(n) ? [.15 + y * .06, .33 + y * .1, .07] : null);
}

export const glowK = { value: 0 };
export const solid = mat({ side: THREE.DoubleSide }), glow = mat({ side: THREE.DoubleSide }, { key: 'glow', light: 'outgoingLight+=vColor*uGlowK;', fpars: 'uniform float uGlowK;', uniforms: { uGlowK: glowK } });
export function mesh(n, m = solid) { const x = new THREE.Mesh(geo(n), m); x.castShadow = x.receiveShadow = true; return x; }

function leafTex(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), r = rng(kind.length * 7 + 1);
  const leaf = (px, py, a, l, w, v) => { x.save(); x.translate(px, py); x.rotate(a); x.fillStyle = `rgb(${v},${v},${v})`; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(w, -l * .5, 0, -l); x.quadraticCurveTo(-w, -l * .5, 0, 0); x.fill(); x.restore(); };
  if (kind === 'needle') for (let b = 0; b < 5; b++) { const a0 = -1 + b * .5; for (let i = 0; i < 16; i++) { const t = i / 16 * 58, px = 64 + Math.sin(a0) * t, py = 112 - Math.cos(a0) * t * 1.45; for (const s of [-1, 1]) leaf(px, py, a0 + s * .85, 20 - i * .55, 3.6, 150 + r() * 95 | 0); } }
  else if (kind === 'willow') for (let i = 0; i < 90; i++) { const px = 14 + r() * 100, py = 26 + r() * 98; leaf(px, py, Math.PI + (r() - .5) * .7, 22 + r() * 10, 3.6, 140 + r() * 110 | 0); }
  else for (let i = 0; i < 62; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 47; leaf(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, a + 1.57 + (r() - .5) * 2, 15 + r() * 8, 8 + r() * 2, 145 + (1 - d / 47) * -15 + r() * 110 | 0); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// The near tree keeps its trunk but the painted crown shrinks and darkens to sit behind the leaves
function core(n) {
  const g = geo(n).clone(), P = g.attributes.position.array = new Float32Array(g.attributes.position.array), C = g.attributes.color.array = new Float32Array(g.attributes.color.array), needle = n === 'pine' || n === 'fir', q = needle ? .84 : .74; let lo = 1e9, hi = -1e9; const leaf = i => masks[n][i / 3];
  for (let i = 0; i < P.length; i += 3) if (leaf(i)) { lo = Math.min(lo, P[i + 1]); hi = Math.max(hi, P[i + 1]); } const m = (lo + hi) / 2;
  for (let i = 0; i < P.length; i += 3) if (leaf(i)) { P[i] *= q; P[i + 2] *= q; if (!needle) P[i + 1] = m + (P[i + 1] - m) * .8; for (let k = 0; k < 3; k++) C[i + k] *= .62; } g.computeVertexNormals(); return g;
}
// Sample the canopy of the model and grow leaf cards from it, lit as one round crown
function fluff(n) {
  const g = geo(n), P = g.attributes.position.array, C = g.attributes.color.array, r = rng(9), T = [], N = { elm: 420, maple: 380, birch: 300, willow: 330, weeping: 420, pine: 330, fir: 220 }[n], kind = n === 'pine' || n === 'fir' ? 'needle' : /w/.test(n) ? 'willow' : 'leaf', S = { needle: 1.6, willow: 1.4, leaf: 1.5 }[kind];
  let A = 0, lo = 1e9, hi = -1e9; for (let i = 0; i < P.length; i += 9) { if (!masks[n][i / 3]) continue; const u = [P[i + 3] - P[i], P[i + 4] - P[i + 1], P[i + 5] - P[i + 2]], v = [P[i + 6] - P[i], P[i + 7] - P[i + 1], P[i + 8] - P[i + 2]], c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], a = Math.hypot(...c); A += a; T.push([A, i]); lo = Math.min(lo, P[i + 1]); hi = Math.max(hi, P[i + 1]); }
  const pos = [], nor = [], uv = [], col = [], mid = (lo + hi) / 2;
  for (let q = 0; q < N; q++) { const a = r() * A, i = T.find(t => t[0] >= a)[1]; let s = r(), t = r(); if (s + t > 1) { s = 1 - s; t = 1 - t; } const p = [0, 1, 2].map(k => P[i + k] + (P[i + 3 + k] - P[i + k]) * s + (P[i + 6 + k] - P[i + k]) * t), h = clamp((p[1] - lo) / (hi - lo)), rad = Math.hypot(p[0], p[2]) || 1, out = [p[0] / rad, p[2] / rad], sc = S * (.75 + r() * .55) * (kind === 'needle' ? mix(1.15, .6, h) : 1);
    let X, Y; const yaw = Math.atan2(out[1], out[0]); if (kind === 'needle') { const y2 = yaw + (r() - .5) * .9; Y = [Math.cos(y2) * .93, -.32, Math.sin(y2) * .93]; X = [-Math.sin(y2), (r() - .5) * .5, Math.cos(y2)]; p[0] -= out[0] * .45; p[2] -= out[1] * .45; } else if (kind === 'willow') { const y2 = r() * 6.283; X = [Math.cos(y2), 0, Math.sin(y2)]; Y = [out[0] * .12, 1, out[1] * .12]; } else { const e = new THREE.Euler(r() * 6.3, r() * 6.3, r() * 6.3), a1 = new THREE.Vector3(1, 0, 0).applyEuler(e), b1 = new THREE.Vector3(0, 1, 0).applyEuler(e); X = a1.toArray(); Y = b1.toArray(); }
    const nn = new THREE.Vector3(p[0], (p[1] - mid) * .9 + 1.1, p[2]).normalize(), v = (.78 + r() * .4) * mix(.62, 1.12, h * .6 + .4 * clamp(rad / 3)), y0 = kind === 'needle' ? -.1 : -.5, y1 = y0 + 1, V = [[-.5, y0, 0, 0], [.5, y0, 1, 0], [-.5, y1, 0, 1], [.5, y1, 1, 1]];
    for (const k of [0, 1, 2, 2, 1, 3]) { const w = V[k]; for (let d = 0; d < 3; d++) pos.push(p[d] + (X[d] * w[0] + Y[d] * w[1]) * sc); nor.push(nn.x, nn.y, nn.z); uv.push(w[2], w[3]); col.push(C[i] * v * 1.35, C[i + 1] * v * 1.35, C[i + 2] * v * 1.35); } }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); o.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return [o, kind];
}

const TREES = ['pine', 'fir', 'elm', 'willow', 'weeping', 'maple', 'birch'], RANGE = { boulder2: 520, boulder: 230, rocks: 150, stump: 130, logs: 130, cattail: 150, cattail2: 150, lilypad: 170, lotus: 170, fern: 95, mushroom: 60, redshroom: 70 };
export class Flora {
  constructor(scene, items) {
    this.sets = []; this.far = 760; this.near = 62; const M = mat({ side: THREE.DoubleSide }, TREE), MP = mat({ side: THREE.DoubleSide }, PLANT), DM = depthMat(TREE), tex = {};
    const inst = (g, m, cap, shadow) => { const x = new THREE.InstancedMesh(g, m, cap); x.frustumCulled = false; x.castShadow = shadow; x.receiveShadow = true; x.count = 0; x.instanceMatrix.setUsage(THREE.DynamicDrawUsage); x.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); x.instanceColor.setUsage(THREE.DynamicDrawUsage); scene.add(x); return x; };
    for (const n in items) { const a = items[n], c = a.length / 6; if (!c) continue; const mats = new Float32Array(c * 16), cols = new Float32Array(c * 3), o = new THREE.Object3D(); for (let i = 0; i < c; i++) { const k = i * 6; o.position.set(a[k], a[k + 1], a[k + 2]); o.rotation.set(0, a[k + 3], 0); if (/boulder/.test(n)) o.rotation.set((a[k + 5] - .5) * .5, a[k + 3], (a[k + 5] * 7 % 1 - .5) * .5); o.scale.setScalar(a[k + 4]); o.updateMatrix(); o.matrix.toArray(mats, i * 16); const t = a[k + 5], v = .82 + (t * 13 % 1) * .34; cols.set(TREES.includes(n) ? [v * (.88 + t * .34), v, v * (.96 - t * .2)] : [v, v, v], i * 3); }
      const s = { n, a, c, mats, cols, tree: TREES.includes(n) };
      if (s.tree) { const [fg, kind] = fluff(n), t = tex[kind] ||= leafTex(kind), fo = { map: t, alphaTest: .42, side: THREE.DoubleSide, alphaToCoverage: false }; const FM = mat(fo, { ...TREE, key: 'leaf', light: `{vec3 v=normalize(cameraPosition-vW);float k=pow(max(dot(-v,uSun),0.),2.5);outgoingLight+=diffuseColor.rgb*(uSunCol*(k*.6+.16)*(1.-uNight)*(1.-uCloud*.6)+uSkyTop*.22);}`, frag: TREE.frag + 'if(!gl_FrontFacing)diffuseColor.rgb*=.92;' });
        s.hi = inst(core(n), M, 260, true); s.hi.customDepthMaterial = DM; s.leaf = inst(fg, FM, 260, true); s.leaf.customDepthMaterial = depthMat({ ...TREE, key: 'leafd' }, { map: t, alphaTest: .42 }); s.lo = inst(geo(n + '_lo'), M, c, false); s.leaf.receiveShadow = false; }
      else s.hi = inst(geo(n === 'logs' ? 'log' : n), /cattail|fern/.test(n) ? MP : solid, Math.min(c, 1400), !/lily|lotus|fern|cattail/.test(n)); this.sets.push(s); if (n === 'logs') for (let i = 0; i < c; i++) for (let k = 0; k < 11; k++) mats[i * 16 + k] *= k % 4 < 3 ? 3 : 1; }
    this.f = 0;
  }
  update(cam, force) {
    if (this.f++ % 2 && !force) return; const e = cam.matrixWorld.elements, fx = -e[8], fz = -e[10], fl = Math.hypot(fx, fz) || 1, cx = cam.position.x, cz = cam.position.z, dx = fx / fl, dz = fz / fl, half = Math.tan(cam.fov * Math.PI / 360) * cam.aspect, cone = Math.cos(Math.min(1.5, Math.atan(half) + .22 + (Math.abs(e[9]) > .5 ? .5 : 0)));
    for (const s of this.sets) { const R = s.tree ? this.far : (RANGE[s.n] || 120) * this.far / 760, R2 = R * R, near = this.near, a = s.a; let h = 0, l = 0;
      for (let i = 0; i < s.c; i++) { const x = a[i * 6] - cx, z = a[i * 6 + 2] - cz, d2 = x * x + z * z; if (d2 > R2) continue; const d = Math.sqrt(d2); if (d > 26 && (x * dx + z * dz) < cone * d - 7) continue;
        if (s.tree && d > near) { s.lo.instanceMatrix.array.set(s.mats.subarray(i * 16, i * 16 + 16), l * 16); s.lo.instanceColor.array.set(s.cols.subarray(i * 3, i * 3 + 3), l * 3); l++; }
        else if (h < s.hi.instanceMatrix.count) { s.hi.instanceMatrix.array.set(s.mats.subarray(i * 16, i * 16 + 16), h * 16); s.hi.instanceColor.array.set(s.cols.subarray(i * 3, i * 3 + 3), h * 3); if (s.leaf) { s.leaf.instanceMatrix.array.set(s.mats.subarray(i * 16, i * 16 + 16), h * 16); s.leaf.instanceColor.array.set(s.cols.subarray(i * 3, i * 3 + 3), h * 3); } h++; } }
      for (const [m, c] of [[s.hi, h], [s.leaf, h], [s.lo, l]]) if (m) { m.count = c; m.visible = c > 0; if (c) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, c * 16); m.instanceMatrix.needsUpdate = true; m.instanceColor.clearUpdateRanges(); m.instanceColor.addUpdateRange(0, c * 3); m.instanceColor.needsUpdate = true; } } }
  }
}

// Fish: head towards +x, one unit long. uSwim bends the body from the shoulders back
const SWIM = { vpars: 'uniform float uPh,uAmp;', vert: `{float t=.5-position.x;float a=uAmp*t*t;transformed.z+=sin(uPh-t*4.2)*a;}` };
export function fish(id, lod = 'hi', gold = 0) {
  const d = pack.fish[id], L = d[lod], key = id + lod; let g = fishGeo[key];
  if (!g) { const q = new Int16Array(bin, L.p, L.v * 3), P = new Float32Array(L.v * 3), u = new Uint16Array(bin, L.u, L.v * 2), UV = new Float32Array(L.v * 2), nn = new Int8Array(bin, L.nr, L.v * 3), s = L.r / 32767 / d.ext[0]; for (let i = 0; i < P.length; i++) P[i] = q[i] * s; for (let i = 0; i < UV.length; i++) UV[i] = u[i] / 65535; let lo = 9, hi = -9, yl = 9, yh = -9; for (let i = 0; i < P.length; i += 3) { lo = Math.min(lo, P[i]); hi = Math.max(hi, P[i]); yl = Math.min(yl, P[i + 1]); yh = Math.max(yh, P[i + 1]); } for (let i = 0; i < P.length; i += 3) { P[i] -= (lo + hi) / 2; P[i + 1] -= (yl + yh) / 2; }
    g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(UV, 2)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nn).map(v => v / 127), 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin, L.x, L.i), 1)); fishGeo[key] = g; }
  const tk = id; if (!fishMat[tk]) { const t = new THREE.TextureLoader().load(base + 'fish/' + id + '.webp'); t.colorSpace = THREE.SRGBColorSpace; t.flipY = true; t.anisotropy = 4; fishMat[tk] = t; }
  const un = { uPh: { value: 0 }, uAmp: { value: .12 }, uGold: { value: gold } }, m = mat({ vertexColors: false, map: fishMat[tk], alphaTest: .35, side: THREE.DoubleSide }, { ...SWIM, key: 'fish', uniforms: un, fpars: 'uniform float uGold;', frag: `diffuseColor.rgb*=1.15;if(uGold>.5){float g=dot(diffuseColor.rgb,vec3(.33));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.35,.82,.18)*(g*1.5+.12),.72);}`, light: `{vec3 v=normalize(cameraPosition-vW);vec3 n=normalize(vNormal);float s=pow(max(dot(normalize((viewMatrix*vec4(normalize(v+uSun),0.)).xyz),n),0.),24.);outgoingLight+=uSunCol*s*.35*(1.-uNight*.8)+pow(1.-abs(n.z),3.)*uSkyTop*.25;}` });
  const x = new THREE.Mesh(g, m); x.castShadow = true; x.receiveShadow = true; x.userData.u = un; return x;
}
