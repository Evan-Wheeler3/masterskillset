// The city: ground, photos, buildings, trees, lights and bridges, loaded around the jet as it flies.
import * as THREE from 'three';
import { U, groundMat, solidMat, treeMat, lampMat, carMat, autoMat } from './shaders.js';
import { Builder } from './models.js';
const SIZE = 49152, HALF = SIZE / 2, CHUNK = 1536;
const span = l => SIZE / 2 ** l;
const unzip = async b => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());

export class World {
  constructor(scene, url, quality) { Object.assign(this, { scene, url, q: quality, packs: new Map(), chunks: new Map(), cells: new Map(), land: new Map(), uploads: [], jobs: [], busy: 0, shown: new Set() }); this.root = new THREE.Group(); scene.add(this.root); this.frame = 0; this.version = 0; }
  async load(progress) {
    const got = {}, tell = () => progress(Object.values(got).reduce((a, b) => a + b, 0));
    const get = async (name, zip) => { const r = await fetch(this.url + name); if (!r.ok) throw new Error(`${name}: ${r.status}`); const rd = r.body.getReader(), all = []; for (;;) { const { done, value } = await rd.read(); if (done) break; all.push(value); got[name] = (got[name] || 0) + value.length; tell(); } const b = await new Blob(all).arrayBuffer(); return zip ? unzip(b) : b; };
    const [city, ground, water, tall, base] = await Promise.all([get('city.json'), get('ground.bin', 1), get('water.bin', 1), get('tall.bin', 1), get('photo/base.bin')]);
    this.city = JSON.parse(new TextDecoder().decode(city)); const h = new Uint16Array(ground.buffer), n = 1025; this.grids = [0, 1].map(k => { const a = new Float32Array(n * n); for (let y = 0; y < n; y++) { let v = 0; for (let x = 0; x < n; x++) { v = (v + h[k * n * n + y * n + x]) & 65535; a[y * n + x] = v / 10; } } return a; });
    const wt = i => { const t = new THREE.DataTexture(water.slice(i * 2048 * 2048, (i + 1) * 2048 * 2048), 2048, 2048, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
    U.waterFar.value = wt(0); U.waterNear.value = wt(1); const w = this.city.water; U.waterInfo.value.set(w[0].size, w[0].reach, w[1].size, w[1].reach); this.shore = water;
    this.has = new Set(this.city.tiles); this.addPack('base', base); this.basePack = base;
    this.solid = solidMat(); this.tree = treeMat(); this.lamp = lampMat(); this.car = carMat(); this.auto = autoMat(); this.tree.uniforms.reach.value = this.q.trees;
    const quad = this.quad = new THREE.BufferGeometry(); quad.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); quad.setIndex([0, 1, 2, 0, 2, 3]);
    { // one car: a body and a cabin, 4.6 m long
      const p = [], n = [], box = (w, y0, y1, z0, z1, i) => { const P = (x, y, z) => [x * (y && y1 > 1 ? w - .12 : w), y ? y1 : y0, z ? z1 - (y && y1 > 1 ? i : 0) : z0 + (y && y1 > 1 ? i : 0)], f = (a, b, c, d, m) => { for (const q of [a, b, c, a, c, d]) { p.push(...P(...q)); n.push(...m); } }; f([-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1], [0, 0, 1]); f([1, 0, 0], [-1, 0, 0], [-1, 1, 0], [1, 1, 0], [0, 0, -1]); f([1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 0]); f([-1, 0, 0], [-1, 0, 1], [-1, 1, 1], [-1, 1, 0], [-1, 0, 0]); f([-1, 1, 1], [1, 1, 1], [1, 1, 0], [-1, 1, 0], [0, 1, 0]); };
      box(.92, -.5, .94, -2.3, 2.3, 0); box(.84, .95, 1.5, -1.5, 1.0, .5); this.carGeo = [new THREE.BufferAttribute(new Float32Array(p), 3), new THREE.BufferAttribute(new Float32Array(n), 3)]; }
    for (const _ of this.buildings(new DataView(tall.buffer), 0, 'tall')); // the towers of the whole map, always in view
    this.bridges = this.city.bridges.map(b => this.bridge(b)); const bb = new Builder(); for (const b of this.bridges) b.draw(bb); { const m = new THREE.Mesh(bb.geometry(), this.solid); m.layers.enable(1); m.layers.enable(3); this.scene.add(m); }
    this.top = this.tile(0, 0, 0); for (let i = 0; i < 400 && !this.top.tex; i++) { this.request(this.top); this.pump(); await new Promise(r => setTimeout(r, 15)); }
  }
  ground(x, z) { const near = Math.max(Math.abs(x), Math.abs(z)) < 8191, s = near ? 16384 : SIZE, a = this.grids[near ? 1 : 0], u = Math.min(1023.999, Math.max(0, (x / s + .5) * 1024)), v = Math.min(1023.999, Math.max(0, (z / s + .5) * 1024)), i = u | 0, j = v | 0, fx = u - i, fy = v - j, o = j * 1025 + i; return (a[o] * (1 - fx) + a[o + 1] * fx) * (1 - fy) + (a[o + 1025] * (1 - fx) + a[o + 1026] * fx) * fy; }
  wet(x, z) { const near = Math.max(Math.abs(x), Math.abs(z)) < 6100, s = near ? 12288 : SIZE, i = Math.floor((x / s + .5) * 2048), j = Math.floor((z / s + .5) * 2048); return this.shore[(near ? 2048 * 2048 : 0) + j * 2048 + i] > 128; }

  // ---------- photo tiles: a tile is replaced by its four children once all four have arrived, so there are never holes
  tile(l, x, y) { return { l, x, y, s: span(l), x0: -HALF + x * span(l), z0: -HALF + y * span(l), kids: null, tex: null, mesh: null, asked: false, used: 0 }; }
  split(t) { if (t.kids) return t.kids.length > 0; const l = t.l + 1, ok = l <= 4 || this.has.has(`${l}/${t.x * 2}/${t.y * 2}`); t.kids = ok ? [0, 1, 2, 3].map(i => this.tile(l, t.x * 2 + (i & 1), t.y * 2 + (i >> 1))) : []; return ok; }
  addPack(key, buf) { const n = new DataView(buf).getUint32(0, true), h = new Uint32Array(buf, 4, n * 4), at = new Map(); let o = 4 + n * 16; for (let i = 0; i < n; i++) { at.set(`${h[i * 4]}/${h[i * 4 + 1]}/${h[i * 4 + 2]}`, [o, h[i * 4 + 3]]); o += h[i * 4 + 3]; } this.packs.set(key, { buf, at, used: this.frame }); }
  request(t) {
    if (t.tex || t.asked) return; const key = t.l > 2 ? `${t.l}_${t.x >> 2}_${t.y >> 2}` : 'base', p = this.packs.get(key);
    if (!p) { if (this.busy < 5) { this.busy++; this.packs.set(key, { wait: true }); fetch(`${this.url}photo/${key}.bin`).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then(b => this.addPack(key, b)).catch(() => setTimeout(() => this.packs.delete(key), 3000)).finally(() => this.busy--); } return; }
    if (p.wait) return; p.used = this.frame; const a = p.at.get(`${t.l}/${t.x}/${t.y}`); if (!a) return; t.asked = true;
    createImageBitmap(new Blob([new Uint8Array(p.buf, ...a)], { type: 'image/webp' })).then(b => { this.uploads.push([t, b]); }).catch(() => { t.asked = false; });
  }
  lost() { // the graphics card forgot everything: load the photos again
    for (const t of this.live || []) { t.tex.dispose(); t.mesh.geometry.dispose(); t.mesh.material.dispose(); this.root.remove(t.mesh); t.tex = t.mesh = null; t.asked = false; } this.live?.clear(); this.shown = new Set();
  }
  pump() { // hand finished pictures to the graphics card, a few per frame
    for (let k = 0; k < this.q.uploads && this.uploads.length; k++) {
      const [t, b] = this.uploads.shift(), x = new THREE.Texture(b); x.flipY = false; x.generateMipmaps = true; x.minFilter = THREE.LinearMipmapLinearFilter; x.anisotropy = this.q.aniso; x.colorSpace = THREE.NoColorSpace; x.wrapS = x.wrapT = THREE.ClampToEdgeWrapping; x.needsUpdate = true; x.onUpdate = () => { b.close?.(); x.onUpdate = null; };
      t.tex = x; t.mesh = this.patch(t); this.renderer?.initTexture(x); (this.live ||= new Set()).add(t);
    }
  }
  patch(t) {
    const n = t.l > 5 ? 16 : 32, m = n + 1, s = t.s, cx = t.x0 + s / 2, cz = t.z0 + s / 2, cy = this.ground(cx, cz), pos = new Float32Array((m * m + 4 * m) * 3), nor = new Int8Array((m * m + 4 * m) * 3), e = Math.max(s / n, 12), drop = s * .02 + 4; let k = 0;
    const put = (i, j, d) => { const x = t.x0 + i / n * s, z = t.z0 + j / n * s, dx = this.ground(x - e, z) - this.ground(x + e, z), dz = this.ground(x, z - e) - this.ground(x, z + e), q = 127 / Math.hypot(dx, 2 * e, dz); pos[k * 3] = x - cx; pos[k * 3 + 1] = this.ground(x, z) - cy - d; pos[k * 3 + 2] = z - cz; nor[k * 3] = dx * q; nor[k * 3 + 1] = 2 * e * q; nor[k * 3 + 2] = dz * q; k++; };
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) put(i, j, 0); for (let i = 0; i < m; i++) put(i, 0, drop); for (let i = 0; i < m; i++) put(i, n, drop); for (let i = 0; i < m; i++) put(0, i, drop); for (let i = 0; i < m; i++) put(n, i, drop);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('nor', new THREE.BufferAttribute(nor, 3, true)); g.setIndex(this.index(n)); g.computeBoundingSphere();
    const mat = groundMat(); mat.uniforms.map = { value: t.tex }; mat.uniforms.box = { value: new THREE.Vector3(t.x0, t.z0, s) };
    const o = new THREE.Mesh(g, mat); o.layers.enable(3); o.position.set(cx, cy, cz); o.updateMatrixWorld(); o.matrixAutoUpdate = false; o.visible = false; this.root.add(o); return o;
  }
  index(n) { if ((this.idx ||= {})[n]) return this.idx[n]; const m = n + 1, a = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = j * m + i; a.push(o, o + m, o + 1, o + 1, o + m, o + m + 1); } const b = m * m, side = (at, base, flip) => { for (let i = 0; i < n; i++) { const p = at(i), q = at(i + 1), r = base + i, s = base + i + 1; flip ? a.push(p, q, r, q, s, r) : a.push(p, r, q, q, r, s); } }; side(i => i, b, true); side(i => n * m + i, b + m, false); side(i => i * m, b + 2 * m, false); side(i => i * m + n, b + 3 * m, true); return this.idx[n] = new THREE.BufferAttribute(new Uint16Array(a), 1); }
  photos(c) {
    const next = new Set(), ask = [], K = this.q.detail;
    const visit = t => {
      t.used = this.frame; const dx = Math.max(t.x0 - c.x, 0, c.x - t.x0 - t.s), dz = Math.max(t.z0 - c.z, 0, c.z - t.z0 - t.s), dy = Math.max(0, c.y - 160), d = Math.hypot(dx, dz, dy);
      if (d < t.s * K && this.split(t)) { let ready = true; for (const k of t.kids) { k.used = this.frame; if (!k.tex) { ready = false; ask.push([k, d / k.s]); } } if (ready) { t.kids.forEach(visit); return; } }
      if (t.mesh) next.add(t);
    }; if (!this.top.tex) this.request(this.top); visit(this.top);
    for (const t of this.shown) if (!next.has(t)) t.mesh && (t.mesh.visible = false); for (const t of next) t.mesh.visible = true; this.shown = next;
    ask.sort((a, b) => a[1] - b[1]); let n = 0; for (const [t] of ask) { if (this.uploads.length + n > 8) break; if (!t.asked) { this.request(t); n++; } } this.pending = ask.length;
    if (this.live?.size > this.q.tiles) { const old = [...this.live].filter(t => t.used < this.frame - 60 && t.l > 1).sort((a, b) => a.used - b.used).slice(0, 8); for (const t of old) { t.tex.dispose(); t.mesh.geometry.dispose(); t.mesh.material.dispose(); this.root.remove(t.mesh); t.tex = t.mesh = null; t.asked = false; this.live.delete(t); } }
    if (this.packs.size > 44) { let o = null, k0; for (const [k, p] of this.packs) if (k !== 'base' && !p.wait && (!o || p.used < o.used)) { o = p; k0 = k; } if (o && o.used < this.frame - 300) this.packs.delete(k0); }
  }

  // ---------- land chunks
  *buildings(v, o, id, cx = 0, cz = 0, counts = null) {
    const wide = id === 'tall', nb = counts ? counts[0] : v.getUint32(0, true), nv = counts ? counts[1] : v.getUint32(4, true); if (!counts) o = 8; let p = o + nb * 14; const st = wide ? 8 : 4, rd = wide ? i => v.getInt32(i, true) / 20 : i => v.getInt16(i, true) / 20;
    let V = 0, X = 0; for (let i = 0; i < nb; i++) { const k = v.getUint8(o + i * 14 + 6), n = v.getUint8(o + i * 14 + 7); V += n * 4 + (k >> 4 ? 14 : n + 80); X += n * 6 + (k >> 4 ? 18 : (n - 2) * 3 + 120); }
    const pos = new Float32Array(V * 3), nk = new Int8Array(V * 4), tint = new Uint8Array(V * 4), fac = new Int16Array(V * 2), idx = V > 65535 ? new Uint32Array(X) : new Uint16Array(X), y0 = this.ground(cx, cz), mine = []; let a = 0, b = 0;
    const put = (x, y, z, nx, ny, nz, k, c0, c1, c2, s, u, w) => { pos[a * 3] = x; pos[a * 3 + 1] = y - y0; pos[a * 3 + 2] = z; nk[a * 4] = nx * 127; nk[a * 4 + 1] = ny * 127; nk[a * 4 + 2] = nz * 127; nk[a * 4 + 3] = k; tint[a * 4] = c0; tint[a * 4 + 1] = c1; tint[a * 4 + 2] = c2; tint[a * 4 + 3] = s; fac[a * 2] = u * 10; fac[a * 2 + 1] = w * 10; return a++; };
    for (let i = 0; i < nb; i++) {
      const q = o + i * 14, base = v.getUint16(q, true) / 10, h = v.getUint16(q + 2, true) / 10, m = v.getUint16(q + 4, true) / 10, kr = v.getUint8(q + 6), k = kr & 15, roof = kr >> 4, n = v.getUint8(q + 7), c = [0, 1, 2, 3, 4, 5].map(j => v.getUint8(q + 8 + j)), seed = (i * 97 + 31) & 255, top = base + h, lo = m > 0 ? base + m : base - 2.5, R = new Float32Array(n * 2); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (let j = 0; j < n; j++) { const x = R[j * 2] = rd(p), z = R[j * 2 + 1] = -rd(p + st / 2); p += st; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      let u = 0; for (let j = 0; j < n; j++) { const x = R[j * 2], z = R[j * 2 + 1], X = R[(j + 1) % n * 2], Z = R[(j + 1) % n * 2 + 1], l = Math.hypot(X - x, Z - z) || 1, nx = -(Z - z) / l, nz = (X - x) / l, s = put(x, lo, z, nx, 0, nz, k, c[0], c[1], c[2], seed, u, lo - base); put(X, lo, Z, nx, 0, nz, k, c[0], c[1], c[2], seed, u + l, lo - base); put(X, top, Z, nx, 0, nz, k, c[0], c[1], c[2], seed, u + l, h); put(x, top, z, nx, 0, nz, k, c[0], c[1], c[2], seed, u, h); idx[b++] = s; idx[b++] = s + 1; idx[b++] = s + 2; idx[b++] = s; idx[b++] = s + 2; idx[b++] = s + 3; u = k === 3 ? u + l : 0; }
      if (roof) { // a pitched roof along the longer side, with eaves
        const P = j => [R[j * 2], R[j * 2 + 1]], [A, B, C, D] = [0, 1, 2, 3].map(P), W = Math.hypot(C[0] - B[0], C[1] - B[1]), L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, ax = (B[0] - A[0]) / L, az = (B[1] - A[1]) / L, bx = (C[0] - B[0]) / W, bz = (C[1] - B[1]) / W, e = .5, rise = Math.min(W * .32, 4.2), ey = top - e * .64, ry = top + rise, sl = Math.hypot(W / 2, rise), ny = W / 2 / sl, nh = rise / sl;
        const ex = (Q, sa, sb) => [Q[0] + ax * e * sa + bx * e * sb, Q[1] + az * e * sa + bz * e * sb], a1 = ex(A, -1, -1), b1 = ex(B, 1, -1), c1 = ex(C, 1, 1), d1 = ex(D, -1, 1), mx = (p1, p2) => [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2], r1 = mx(a1, d1), r2 = mx(b1, c1), col = [c[3], c[4], c[5], seed];
        const face = (pts, nx, ny2, nz, kk, cc) => { const s = a; for (const q2 of pts) put(q2[0], q2[2], q2[1], nx, ny2, nz, kk, ...cc, 0, 30); for (let j = 1; j < pts.length - 1; j++) { idx[b++] = s; idx[b++] = s + j; idx[b++] = s + j + 1; } };
        face([[...a1, ey], [...b1, ey], [...r2, ry], [...r1, ry]], -bx * nh, ny, -bz * nh, 5, col); face([[...c1, ey], [...d1, ey], [...r1, ry], [...r2, ry]], bx * nh, ny, bz * nh, 5, col);
        const m1 = mx(A, D), m2 = mx(B, C), wc = [c[0], c[1], c[2], seed]; face([[...B, top], [...C, top], [...m2, ry - .3]], ax, 0, az, 6, wc); face([[...D, top], [...A, top], [...m1, ry - .3]], -ax, 0, -az, 6, wc);
      } else { const s = a; for (let j = 0; j < n; j++) put(R[j * 2], top, R[j * 2 + 1], 0, 1, 0, 5, c[3], c[4], c[5], seed, 0, h);
        if (n === 4) { idx.set([s, s + 1, s + 2, s, s + 2, s + 3], b); b += 6; } else { const pts = []; for (let j = 0; j < n; j++) pts.push(new THREE.Vector2(R[j * 2], -R[j * 2 + 1])); for (const f of THREE.ShapeUtils.triangulateShape(pts, [])) { idx[b++] = s + f[0]; idx[b++] = s + f[1]; idx[b++] = s + f[2]; } }
        // air handlers and stair heads on the bigger flat roofs
        const A = (x1 - x0) * (z1 - z0), K = A < 420 || h < 5 ? 0 : Math.min(4, 1 + (A / 1500 | 0)), me = { R, cx: 0, cz: 0 }; let sd = seed * 131 + i; const rnd = () => (sd = (sd * 16807 + 7) % 2147483647) / 2147483647, ex = R[2] - R[0], ez = R[3] - R[1], el = Math.hypot(ex, ez) || 1, ux = ex / el, uz = ez / el;
        for (let q3 = 0; q3 < K; q3++) { const mx = x0 + (x1 - x0) * (.2 + .6 * rnd()), mz = z0 + (z1 - z0) * (.2 + .6 * rnd()), hx = 1.6 + rnd() * 3.4, hz = 1.4 + rnd() * 2, hy = 1.4 + rnd() * (h > 40 ? 3.4 : 1.4), P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a1, b1]) => [mx + ux * hx * a1 - uz * hz * b1, mz + uz * hx * a1 + ux * hz * b1]); if (!P.every(p2 => this.inside(me, p2[0], p2[1]))) continue; const g3 = 120 + rnd() * 70 | 0;
          for (let j = 0; j < 4; j++) { const p1 = P[j], p2 = P[(j + 1) % 4], l = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), nx = (p2[1] - p1[1]) / l, nz = -(p2[0] - p1[0]) / l, s2 = put(p1[0], top, p1[1], nx, 0, nz, 6, g3, g3, g3, seed, 0, 30); put(p2[0], top, p2[1], nx, 0, nz, 6, g3, g3, g3, seed, l, 30); put(p2[0], top + hy, p2[1], nx, 0, nz, 6, g3, g3, g3, seed, l, 30); put(p1[0], top + hy, p1[1], nx, 0, nz, 6, g3, g3, g3, seed, 0, 30); idx[b++] = s2; idx[b++] = s2 + 2; idx[b++] = s2 + 1; idx[b++] = s2; idx[b++] = s2 + 3; idx[b++] = s2 + 2; }
          const s3 = a; for (const p2 of P) put(p2[0], top + hy, p2[1], 0, 1, 0, 5, g3, g3, g3, seed, 0, h); idx[b++] = s3; idx[b++] = s3 + 2; idx[b++] = s3 + 1; idx[b++] = s3; idx[b++] = s3 + 3; idx[b++] = s3 + 2; } }
      const B = { R, cx, cz, lo, top: top + (roof ? 2 : 0), x0: x0 + cx, x1: x1 + cx, z0: z0 + cz, z1: z1 + cz }; mine.push(B);
      for (let gx = Math.floor(B.x0 / 64); gx <= Math.floor(B.x1 / 64); gx++) for (let gz = Math.floor(B.z0 / 64); gz <= Math.floor(B.z1 / 64); gz++) { const key = gx * 4096 + gz; let l = this.cells.get(key); if (!l) this.cells.set(key, l = []); l.push(B); }
      if (i % 120 === 119) yield;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('nk', new THREE.BufferAttribute(nk, 4)); g.setAttribute('tint', new THREE.BufferAttribute(tint, 4, true)); g.setAttribute('fac', new THREE.BufferAttribute(fac, 2)); g.setIndex(new THREE.BufferAttribute(idx.subarray(0, b), 1)); g.computeBoundingSphere(); // normals are not normalised here: the shader does it
    if (wide) { const hi = mine.filter(m => m.top - this.ground((m.x0 + m.x1) / 2, (m.z0 + m.z1) / 2) > 75), bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(hi.flatMap(m => [(m.x0 + m.x1) / 2, m.top + 4, (m.z0 + m.z1) / 2])), 3)); bg.setAttribute('kind', new THREE.BufferAttribute(new Uint8Array(hi.length).fill(3), 1)); this.beacons = new THREE.Points(bg, this.lamp); this.beacons.renderOrder = 4; this.beacons.frustumCulled = false; this.scene.add(this.beacons); }
    if (nb) { const mesh = new THREE.Mesh(g, this.solid); mesh.layers.enable(1); mesh.layers.enable(3); this.version++; mesh.position.set(cx, y0, cz); mesh.updateMatrixWorld(); mesh.matrixAutoUpdate = false; this.scene.add(mesh); this.made = { mesh, mine, end: p }; } else this.made = { mesh: null, mine, end: p };
  }
  *build(id, ch, v, o) {
    const [X, Y] = id.split('_').map(Number), cx = -HALF + (X + .5) * CHUNK, cz = -HALF + (Y + .5) * CHUNK, n = [0, 1, 2, 3, 4].map(i => v.getUint32(o + i * 4, true)); ch.parts = [];
    yield* this.buildings(v, o + 20, id, cx, cz, n); const { mesh, mine, end } = this.made; if (mesh) ch.parts.push(mesh); ch.mine = mine; yield; let p = end;
    const add = (o3, y0) => { o3.position.set(cx, y0, cz); o3.updateMatrixWorld(); o3.matrixAutoUpdate = false; this.scene.add(o3); ch.parts.push(o3); return o3; }, y0 = this.ground(cx, cz), ball = new THREE.Sphere(new THREE.Vector3(0, 0, 0), CHUNK * .75);
    if (n[2]) { const at = new Float32Array(n[2] * 4), leaf = new Uint8Array(n[2] * 3); for (let i = 0; i < n[2]; i++) { const q = p + i * 8, x = v.getUint16(q, true) / 40 - CHUNK / 2, z = v.getUint16(q + 2, true) / 40 - CHUNK / 2, c = v.getUint16(q + 6, true); at.set([x, this.ground(x + cx, z + cz) - y0, z, v.getUint16(q + 4, true) / 100], i * 4); leaf[i * 3] = (c >> 11) * 8; leaf[i * 3 + 1] = (c >> 5 & 63) * 4; leaf[i * 3 + 2] = (c & 31) * 8; if (i % 3000 === 2999) yield; }
      const g = new THREE.InstancedBufferGeometry(); g.index = this.quad.index; g.setAttribute('position', this.quad.attributes.position); g.setAttribute('at', new THREE.InstancedBufferAttribute(at, 4)); g.setAttribute('leaf', new THREE.InstancedBufferAttribute(leaf, 3, true)); g.instanceCount = n[2]; g.boundingSphere = ball; ch.trees = add(new THREE.Mesh(g, this.tree), y0); ch.trees.layers.enable(1); this.version++; }
    p += n[2] * 8; yield;
    if (n[3]) { const pos = new Float32Array(n[3] * 3), kind = new Uint8Array(n[3]); for (let i = 0; i < n[3]; i++) { const q = p + i * 8; pos.set([v.getInt16(q, true) / 20, v.getInt16(q + 6, true) / 10 - y0, -v.getInt16(q + 2, true) / 20], i * 3); kind[i] = v.getInt16(q + 4, true); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('kind', new THREE.BufferAttribute(kind, 1)); g.boundingSphere = ball; ch.lamps = add(new THREE.Points(g, this.lamp), y0); ch.lamps.renderOrder = 4; }
    p += n[3] * 8; yield;
    if (n[4]) { const A = [], B = [], G = []; let s = X * 77 + Y; const rnd = () => (s = (s * 16807 + 11) % 2147483647) / 2147483647; for (let i = 0; i < n[4]; i++) { const q = p + i * 16, g = j => v.getInt16(q + j * 2, true), a = [g(0) / 15, g(6) / 10 - y0, -g(1) / 15], b = [g(2) / 15, g(7) / 10 - y0, -g(3) / 15], sp = g(4), L = Math.hypot(b[0] - a[0], b[2] - a[2]), ox = -(b[2] - a[2]) / L * 3.2, oz = (b[0] - a[0]) / L * 3.2, k = Math.max(L / g(5), rnd() < L / g(5) ? 1 : 0) | 0; for (let j = 0; j < k; j++) { const back = sp < 20 && j & 1, f = back ? -1 : 1, P = back ? b : a, Q = back ? a : b; A.push(P[0] + ox * f, P[1], P[2] + oz * f); B.push(Q[0] + ox * f, Q[1], Q[2] + oz * f); G.push(sp / L * (.85 + rnd() * .3), rnd(), 0); } }
      if (A.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(A), 3)); g.setAttribute('b', new THREE.BufferAttribute(new Float32Array(B), 3)); g.setAttribute('go', new THREE.BufferAttribute(new Float32Array(G), 3)); g.boundingSphere = ball; ch.cars = add(new THREE.Points(g, this.car), y0); ch.cars.renderOrder = 3; const m = new THREE.InstancedBufferGeometry(), I = a => new THREE.InstancedBufferAttribute(new Float32Array(a), 3); m.setAttribute('position', this.carGeo[0]); m.setAttribute('nor', this.carGeo[1]); m.setAttribute('a', I(A)); m.setAttribute('b', I(B)); m.setAttribute('go', I(G)); m.instanceCount = A.length / 3; m.boundingSphere = ball; ch.autos = add(new THREE.Mesh(m, this.auto), y0); } }
    ch.ready = true;
  }
  drop(id, ch) { this.jobs = this.jobs.filter(j => j.id !== id); for (const p of ch.parts || []) { this.scene.remove(p); p.geometry.dispose(); } if (ch.mine) { const gone = new Set(ch.mine), seen = new Set(); for (const b of ch.mine) for (let gx = Math.floor(b.x0 / 64); gx <= Math.floor(b.x1 / 64); gx++) for (let gz = Math.floor(b.z0 / 64); gz <= Math.floor(b.z1 / 64); gz++) seen.add(gx * 4096 + gz); for (const k of seen) { const l = this.cells.get(k)?.filter(b => !gone.has(b)); l?.length ? this.cells.set(k, l) : this.cells.delete(k); } } this.chunks.delete(id); }
  lands(c) {
    if (this.beacons) this.beacons.visible = U.night.value > .05; const R = this.q.land, lit = U.night.value > 0, want = [], X = (c.x + HALF) / CHUNK, Y = (c.z + HALF) / CHUNK, r = Math.ceil(R / CHUNK) + 1; const dist = (i, j) => Math.hypot(Math.max(i - X, 0, X - i - 1), Math.max(j - Y, 0, Y - j - 1)) * CHUNK;
    for (let i = Math.max(0, Math.floor(X) - r); i <= Math.min(31, X + r); i++) for (let j = Math.max(0, Math.floor(Y) - r); j <= Math.min(31, Y + r); j++) { const d = dist(i, j); if (d < R) want.push([d, i, j]); } want.sort((a, b) => a[0] - b[0]);
    for (const [, i, j] of want) { const id = `${i}_${j}`; if (this.chunks.has(id)) continue; const key = `${i >> 2}_${j >> 2}`, L = this.land.get(key); if (!L) { if ([...this.land.values()].filter(x => x.wait).length > 1) break; this.land.set(key, { wait: true }); fetch(`${this.url}land/${key}.bin`).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then(unzip).then(u => { const v = new DataView(u.buffer), at = []; let o = 0; for (let k = 0; k < 16; k++) { at.push(o + 4); o += 4 + v.getUint32(o, true); } this.land.set(key, { v, at, used: this.frame }); }).catch(() => setTimeout(() => this.land.delete(key), 3000)); continue; } if (L.wait) continue; L.used = this.frame; const ch = {}; this.chunks.set(id, ch); this.jobs.push({ id, run: this.build(id, ch, L.v, L.at[(i & 3) * 4 + (j & 3)]) }); }
    for (const [id, ch] of this.chunks) { const [i, j] = id.split('_').map(Number), d = dist(i, j); if (d > R + 900) { this.drop(id, ch); continue; } if (ch.trees) ch.trees.visible = d < this.q.trees; if (ch.lamps) ch.lamps.visible = lit && U.night.value > .05; if (ch.cars) { ch.cars.visible = lit; ch.autos.visible = d < 1100; } }
    if (this.land.size > 9) { let k0, o = null; for (const [k, L] of this.land) if (!L.wait && (!o || L.used < o.used)) { o = L; k0 = k; } if (o && o.used < this.frame - 600) this.land.delete(k0); }
  }
  update(c, ms = 4) {
    this.frame++; this.pump(); if (this.frame % 5 === 0) this.photos(c); if (this.frame % 20 === 1) this.lands(c);
    const t = performance.now(); while (this.jobs.length && performance.now() - t < ms) if (this.jobs[0].run.next().done) this.jobs.shift();
  }
  ready(c) { const id = `${Math.floor((c.x + HALF) / CHUNK)}_${Math.floor((c.z + HALF) / CHUNK)}`; return !this.jobs.length && this.chunks.get(id)?.ready && !this.pending; }

  // ---------- what is solid
  inside(b, x, z) { x -= b.cx; z -= b.cz; const R = b.R, n = R.length / 2; let c = false; for (let i = 0, j = n - 1; i < n; j = i++) { const zi = R[i * 2 + 1], zj = R[j * 2 + 1]; if (zi > z !== zj > z && x < (R[j * 2] - R[i * 2]) * (z - zi) / (zj - zi) + R[i * 2]) c = !c; } return c; }
  roof(x, z, y = 1e9) { let h = -1e9; for (const b of this.cells.get(Math.floor(x / 64) * 4096 + Math.floor(z / 64)) || []) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && b.top > h && b.lo < y && this.inside(b, x, z)) h = b.top; return h; }
  hits(x, y, z) { if (y < this.ground(x, z) + 1.2) return this.wet(x, z) ? 'water' : 'ground'; if (y < this.roof(x, z, y)) return 'building'; for (const b of this.bridges) if (b.hits(x, y, z)) return 'bridge'; for (const s of this.shapes || []) if (Math.abs(x - s.x) < s.r && Math.abs(z - s.z) < s.r && s.hits(x, y, z)) return 'building'; return null; }
  bridge(b) {
    const P = b.p.map(p => new THREE.Vector3(p[0], p[2], -p[1])), N = P.length, me = this, dir = i => new THREE.Vector3().subVectors(P[Math.min(N - 1, i + 1)], P[Math.max(0, i - 1)]).setY(0).normalize(), c = P[N >> 1], style = b.style || (b.kind === 'standard_gauge' ? 'rail' : 'road'), bs = new THREE.Box3().setFromPoints(P).expandByScalar(40), w = b.w / 2;
    const at = (x, z) => { let best = 1e9, y = 0, side = 0, t = 0; for (let i = 0; i < N - 1; i++) { const a = P[i], q = P[i + 1], dx = q.x - a.x, dz = q.z - a.z, k = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(a.x + dx * k - x, a.z + dz * k - z); if (d < best) { best = d; y = a.y + (q.y - a.y) * k; side = Math.sign((x - a.x) * dz - (z - a.z) * dx); t = (i + k) / (N - 1); } } return { d: best, y, side, t }; };
    const piers = []; { let run = 0; const gap = style === 'truss' ? 92 : style === 'arch' ? 48 : 58; for (let i = 1; i < N - 1; i++) { run += P[i].distanceTo(P[i - 1]); if (run >= gap) { run = 0; const g = me.ground(P[i].x, P[i].z); if (P[i].y - g > 5 && !(style === 'arch' && me.wet(P[i].x, P[i].z))) piers.push([P[i], g, dir(i)]); } } }
    return { ...b, P, at, middle: c, box: bs,
      hits(x, y, z) { if (x < bs.min.x || x > bs.max.x || z < bs.min.z || z > bs.max.z) return false; const q = at(x, z); if (q.d < w + 2 && Math.abs(y - q.y + 1) < 3) return true; for (const [p, g] of piers) if (y > g && y < p.y && Math.hypot(p.x - x, p.z - z) < 4) return true; return false; },
      draw(m) {
        const deck = b.kind === 'pedestrian' ? [150, 146, 138] : style === 'rail' ? [88, 84, 80] : [112, 112, 110], conc = style === 'rail' ? [92, 80, 72] : [176, 172, 162], steel = style === 'arch' ? [226, 230, 232] : [122, 134, 128], up = (p, y) => new THREE.Vector3(p.x, p.y + y, p.z);
        for (let i = 0; i < N - 1; i++) { const a = P[i], q = P[i + 1], da = dir(i), dq = dir(i + 1), ra = new THREE.Vector3(-da.z, 0, da.x).multiplyScalar(w), rq = new THREE.Vector3(-dq.z, 0, dq.x).multiplyScalar(w), A = a.clone().sub(ra), B = a.clone().add(ra), C = q.clone().add(rq), D = q.clone().sub(rq), t = style === 'rail' ? 2.6 : 1.8;
          m.quad(B, C, D, A, 6, deck); m.quad(up(A, -t), up(D, -t), up(C, -t), up(B, -t), 6, conc.map(v => v * .6)); m.quad(up(A, -t), up(A, 1), up(D, 1), up(D, -t), 6, conc); m.quad(up(C, -t), up(C, 1), up(B, 1), up(B, -t), 6, conc); m.quad(A, D, up(D, 1), up(A, 1), 6, conc); m.quad(C, B, up(B, 1), up(C, 1), 6, conc);
          if (style === 'road' && b.w > 12) { const o = new THREE.Vector3(-da.z, 0, da.x).multiplyScalar(.25), l = up(a, .06), r = up(q, .06); m.quad(l.clone().add(o), r.clone().add(o), r.clone().sub(o), l.clone().sub(o), 6, [222, 190, 90]); } }
        for (const [p, g, d] of piers) m.box(p.x, (p.y + g) / 2 - 1.5, p.z, 1.1, (p.y - g) / 2, w * .8, Math.atan2(-d.z, d.x), 6, conc);
        if (style === 'truss' || style === 'arch') { // steel over the river part
          const on = P.map((p, i) => me.wet(p.x, p.z) ? i : -1).filter(i => i >= 0), i0 = Math.max(0, on[0] - 1), i1 = Math.min(N - 1, on[on.length - 1] + 1), len = P[i0].distanceTo(P[i1]), K = style === 'arch' ? 16 : Math.round(len / 9), pt = k => { const f = i0 + (i1 - i0) * k / K, i = Math.min(N - 2, f | 0); return P[i].clone().lerp(P[i + 1], f - i); }, D = dir((i0 + i1) >> 1), R = new THREE.Vector3(-D.z, 0, D.x);
          const top = k => style === 'arch' ? Math.sin(Math.PI * k / K) * 27 : 7 + 4.5 * Math.abs(Math.sin(Math.PI * k / K * 3)); const T = style === 'arch' ? .95 : .34;
          for (const s of [-1, 1]) for (let k = 0; k < K; k++) { const o = R.clone().multiplyScalar(s * (w - (style === 'arch' ? 3 : .3))), lean = R.clone().multiplyScalar(style === 'arch' ? -s * 3.2 * Math.sin(Math.PI * k / K) : 0), lean2 = R.clone().multiplyScalar(style === 'arch' ? -s * 3.2 * Math.sin(Math.PI * (k + 1) / K) : 0), a = pt(k).add(o), q = pt(k + 1).add(o), a2 = up(a, top(k)).add(lean), q2 = up(q, top(k + 1)).add(lean2); m.beam(a2, q2, T, 6, steel); if (k) m.beam(a, a2, style === 'arch' ? .16 : .24, 6, steel); if (style === 'truss') { m.beam(k & 1 ? a : a2, k & 1 ? q2 : q, .2, 6, steel); if (s < 0) m.beam(a2, a2.clone().addScaledVector(R, b.w - .6), .18, 6, steel); } else if (s < 0 && k > 2 && k < K - 1 && k % 2) m.beam(a2, pt(k).add(R.clone().multiplyScalar((w - 3) - 3.2 * Math.sin(Math.PI * k / K))).add(new THREE.Vector3(0, top(k), 0)), .35, 6, steel); }
        }
      } };
  }
}
