// Reads the built scene: meshopt-packed meshes, WebP textures, light maps.
import * as THREE from './lib/three.module.min.js';
import { MeshoptDecoder } from './lib/meshopt_decoder.js';
import { U, SUN, patch, glassMaterial } from './materials.js';

const B = './build/';
export async function loadScene(renderer, scene, small, progress) {
  let got = 0, total = 1, ready = false; const tick = t => progress(ready ? Math.min(1, got / total) : 0, t);
  async function bytes(u) { let r; for (let i = 0; ; i++) { try { r = await fetch(u); if (r.ok) break; } catch { } if (i > 2) { progress(0, 'A file did not arrive. Check the connection and reload.'); throw new Error(u); } await new Promise(q => setTimeout(q, 600 * (i + 1))); } if (!r.body) { const b = await r.arrayBuffer(); got += b.byteLength; tick(); return new Uint8Array(b); } const rd = r.body.getReader(), p = []; let n = 0; for (; ;) { const { done, value } = await rd.read(); if (done) break; p.push(value); n += value.length; got += value.length; tick(); } const o = new Uint8Array(n); n = 0; for (const q of p) { o.set(q, n); n += q.length; } return o; }
  progress(0, 'Opening the doors');
  const J = JSON.parse(new TextDecoder().decode(await bytes(B + 'scene.json'))); total = J.total; got = 0; ready = true; SUN.fromArray(J.sun).normalize(); U.sunD.value = SUN;
  const aniso = Math.min(small ? 4 : 8, renderer.capabilities.getMaxAnisotropy()), tex = {}, names = Object.keys(J.pics);
  const load = async n => {
    const [at, len] = J.pics[n], b = new Blob([pics.subarray(at, at + len)], { type: 'image/webp' }), lm = n.startsWith('lm_'); let im = await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    if (small && !lm && im.width >= 1024 && !/^(window|sky)$/.test(n)) { const s = await createImageBitmap(im, { resizeWidth: im.width / 2, resizeHeight: im.height / 2, resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); im.close(); im = s; }
    const t = new THREE.Texture(im); t.flipY = false; t.premultiplyAlpha = false; t.wrapS = t.wrapT = lm || n === 'window' || n === 'spine_diff' ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; if (n === 'sky') t.wrapT = THREE.ClampToEdgeWrapping;
    t.colorSpace = /_nor$|_arm$|^lm_|^sky$|^window$|^pane$/.test(n) ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = lm ? 1 : aniso; t.needsUpdate = true; renderer.initTexture(t); im.close?.(); tex[n] = t;
  };
  const jobs = names.slice(); const run = async () => { while (jobs.length) await load(jobs.shift()); };
  await MeshoptDecoder.ready; let [bin, pics] = await Promise.all([bytes(B + 'mesh.bin'), bytes(B + 'tex.bin')]); tick('Hanging the pictures'); await Promise.all([run(), run(), run(), run()]); pics = null; tick('Shelving the books'); await new Promise(r => setTimeout(r, 20));
  U.lmD.value = tex.lm_day; U.lmDR.value = tex.lm_day_dir; U.lmN.value = tex.lm_night; U.lmNR.value = tex.lm_night_dir; U.glass.value = tex.window;
  const unpack = (r, T, index) => { const o = new Uint8Array(r.n * r.s); index ? MeshoptDecoder.decodeIndexBuffer(o, r.n, r.s, bin.subarray(r.o, r.o + r.b)) : MeshoptDecoder.decodeVertexBuffer(o, r.n, r.s, bin.subarray(r.o, r.o + r.b)); return new T(o.buffer); };
  const LEAF = { tree_leaves: { leaf: '1.3', sway: .05 }, blossom: { leaf: '1.25', sway: .055 }, flora: { leaf: '1.2', sway: .018, swayY: '.29,1.6' }, fern_02: { leaf: '1.2', sway: .012, swayY: '.5,1.6' }, periwinkle_plant: { leaf: '1.1', sway: .012, swayY: '.5,1.6' }, dutch_ship_medium_sails: { leaf: '.9' }, dutch_ship_medium_rigging: {} };
  const MOSS = new Set(['stone', 'marble', 'plaster', 'brick', 'gothic_statue']), GLASS = /_glass$/, mats = {}, std = [];
  const mat = (n, lm) => {
    const k = n + (lm ? '|lm' : ''); if (mats[k]) return mats[k]; const d = J.mats[n]; if (n === 'pane') return mats[k] = glassMaterial(tex[d.diff], false);
    const o = { ...(LEAF[n] || {}), map: !!lm, moss: MOSS.has(n) }, leafy = !!LEAF[n], arm = tex[d.arm];
    const m = new THREE.MeshStandardMaterial({ map: tex[d.diff] || null, normalMap: tex[d.nor] || null, roughnessMap: arm || null, metalnessMap: arm || null, aoMap: arm || null, roughness: arm ? 1 : d.rough ?? .8, metalness: arm ? 1 : d.metal ?? 0, side: leafy ? THREE.DoubleSide : THREE.FrontSide, alphaTest: leafy ? .42 : 0, shadowSide: THREE.DoubleSide });
    if (d.color) m.color.setRGB(...d.color); m.normalScale.set(1, -1); if (leafy) { m.alphaToCoverage = true; m.roughness = Math.min(m.roughness, .75); if (!arm) m.metalness = 0; }
    if (GLASS.test(n)) { m.color.setRGB(.9, .9, .88); m.roughness = .08; m.metalness = 0; m.transparent = true; m.opacity = .28; m.map = m.roughnessMap = m.metalnessMap = m.aoMap = m.normalMap = null; m.depthWrite = false; }
    if (n === 'floor') { m.color.setScalar(1.25); m.roughness = .55; } if (n === 'marble') m.color.setScalar(.97); if (n === 'parquet') m.roughness = .7; if (n === 'gold') { m.roughness = .36; m.metalness = .8; } if (n === 'gothic_statue') m.color.setRGB(1.1, 1.05, .95); if (n === 'soil') m.color.setRGB(.62, .60, .55);
    std.push(m); return mats[k] = patch(m, o);
  };
  const FINE = /candle|chess|compass|goblet|vase|clock|treasure|chair|Sofa|ladder|coffee|Commode|Cabinet|table|Table|lamp|marble_bust|frame|iron|root/;
  const att = (a, s, nrm) => new THREE.BufferAttribute(a, s, nrm);
  for (const m of J.meshes) {
    const g = new THREE.BufferGeometry(), p = unpack(m.p, Uint16Array), P = new Float32Array(m.p.n * 3); for (let i = 0; i < m.p.n; i++) for (let j = 0; j < 3; j++) P[i * 3 + j] = m.lo[j] + p[i * 4 + j] / 65535 * m.sc;
    const u = unpack(m.u, Uint16Array), uv = new Float32Array(u.length); for (let i = 0; i < u.length; i++) uv[i] = m.ul[i & 1] + u[i] / 65535 * m.us;
    g.setAttribute('position', att(P, 3)); g.setAttribute('uv', att(uv, 2)); const nb = new THREE.InterleavedBuffer(unpack(m.n, Int8Array), 4); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(nb, 3, 0, true));
    if (m.u1) g.setAttribute('lmuv', att(unpack(m.u1, Uint16Array), 2, true)); else { g.setAttribute('aDay', att(unpack(m.d, Uint8Array), 4, true)); g.setAttribute('aNight', att(unpack(m.k, Uint8Array), 4, true)); }
    const ix = unpack(m.i, Uint32Array, true); g.setIndex(att(m.p.n < 65536 ? new Uint16Array(ix) : ix, 1)); g.computeBoundingSphere();
    const o = new THREE.Mesh(g, mat(m.mat, m.lm)); o.name = m.mat; o.castShadow = o.receiveShadow = m.mat !== 'pane' && !GLASS.test(m.mat); if (FINE.test(m.mat)) o.layers.set(1); if (GLASS.test(m.mat)) o.renderOrder = 3; o.matrixAutoUpdate = false; scene.add(o);
  }
  // dark masonry behind the end walls, so no sky shows through their joints
  { const m = new THREE.MeshBasicMaterial({ color: 0x0a0806, side: THREE.DoubleSide }); for (const [x, z, w] of [[-17.3, 0, 20], [17.7, -7, 6], [17.7, 7, 6]]) { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, 18), m); o.rotation.y = Math.PI / 2; o.position.set(x, 8, z); scene.add(o); } for (const z of [-9.4, 9.4]) { const o = new THREE.Mesh(new THREE.PlaneGeometry(36, 2.6), m); o.position.set(0, 11.6, z); scene.add(o); } }
  // the great window
  { const g = new THREE.BufferGeometry(); const n = 24, V = [], uv = [], ix = []; for (let i = 0; i <= n; i++) { const y = -3.6 + 7.2 * i / n, t = 8.4 + Math.sqrt(Math.max(0, 3.6 * 3.6 - y * y)); V.push(17.42, 1.6, -y, 17.42, t, -y); uv.push(i / n, 1, i / n, 1 - (t - 1.6) / 10.4); if (i < n) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } g.setAttribute('position', att(new Float32Array(V), 3)); g.setAttribute('uv', att(new Float32Array(uv), 2)); g.setIndex(ix); scene.add(new THREE.Mesh(g, glassMaterial(tex.window, true))); }
  // books: one small mesh, thirteen thousand times
  {
    const X = [-.5, -.32, 0, .32, .5], D = [.055, .014, 0, .014, .055], V = [], N = [], uv = [], pg = [], ix = []; let k = 0;
    const q = (p, n, t, f) => { for (let i = 0; i < 4; i++) { V.push(p[i][0], p[i][2], -p[i][1]); N.push(n[i][0], n[i][2], -n[i][1]); uv.push(...t[i]); pg.push(f); } ix.push(k, k + 1, k + 2, k, k + 2, k + 3); k += 4; };
    const nn = X.map(x => { const a = x * 2.1, l = Math.hypot(Math.sin(a), Math.cos(a)); return [Math.sin(a) / l, -Math.cos(a) / l, 0]; });
    for (let i = 0; i < 4; i++) q([[X[i], D[i], 0], [X[i + 1], D[i + 1], 0], [X[i + 1], D[i + 1], 1], [X[i], D[i], 1]], [nn[i], nn[i + 1], nn[i + 1], nn[i]], [[X[i] + .5, 1], [X[i + 1] + .5, 1], [X[i + 1] + .5, 0], [X[i] + .5, 0]], 0);
    for (const s of [-1, 1]) { const p = [[s * .5, .055, 0], [s * .5, 1, 0], [s * .5, 1, 1], [s * .5, .055, 1]], t = [[.1, .05], [.9, .05], [.9, .01], [.1, .01]]; if (s < 0) { p.reverse(); t.reverse(); } q(p, Array(4).fill([s, 0, 0]), t, 0); }
    q([[-.5, .03, .985], [.5, .03, .985], [.5, .98, .985], [-.5, .98, .985]], Array(4).fill([0, 0, 1]), [[0, 0], [1, 0], [1, 1], [0, 1]], 1); q([[.5, .975, 0], [-.5, .975, 0], [-.5, .975, 1], [.5, .975, 1]], Array(4).fill([0, 1, 0]), [[1, 0], [0, 0], [0, 1], [1, 1]], 1);
    const mt = unpack(J.books.m, Float32Array), at = unpack(J.books.a, Uint8Array), m = new THREE.MeshStandardMaterial({ map: tex.spine_diff, normalMap: tex.spine_nor, roughnessMap: tex.spine_arm, metalnessMap: tex.spine_arm, roughness: 1, metalness: 1 }); m.normalScale.set(1, -1); std.push(m); patch(m, { book: true });
    for (const [s, n] of J.books.groups) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', att(new Float32Array(V), 3)); g.setAttribute('normal', att(new Float32Array(N), 3)); g.setAttribute('uv', att(new Float32Array(uv), 2)); g.setAttribute('page', att(new Float32Array(pg), 1)); g.setIndex(ix);
      const ib = new THREE.InstancedInterleavedBuffer(at.slice(s * 8, (s + n) * 8), 8); g.setAttribute('aDay', new THREE.InterleavedBufferAttribute(ib, 4, 0, true)); g.setAttribute('aNight', new THREE.InterleavedBufferAttribute(ib, 4, 4, true));
      const o = new THREE.InstancedMesh(g, m, n), e = new THREE.Matrix4(); for (let i = 0; i < n; i++) { const a = mt.subarray((s + i) * 12); e.set(a[0], a[3], a[6], a[9], a[1], a[4], a[7], a[10], a[2], a[5], a[8], a[11], 0, 0, 0, 1); o.setMatrixAt(i, e); } o.computeBoundingSphere(); o.receiveShadow = true; o.castShadow = false; scene.add(o);
    }
  }
  return { J, tex, setEnv: e => { for (const m of std) m.envMap = e; } };
}
