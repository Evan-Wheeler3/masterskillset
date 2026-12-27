// Everything that breaks. Buildings lose voxels to the wind; whatever is no longer held up comes away in one piece,
// joins the funnel and hits the next thing. No graphics decisions here beyond moving meshes.
import * as THREE from 'three';
import { Grid, PAL, C, VOX, mesh, solid } from './voxel.js';
import { PROPS, WORLD, rnd } from './town.js';

const R = Math.random, clamp = (v, a, b) => v < a ? a : v > b ? b : v, HALF = WORLD / 2;
const _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _o = new THREE.Object3D(), UP = new THREE.Vector3(0, 1, 0);

function compose(a, o, p, q, s, cx, cy, cz) {      // translate(p) * rotate(q) * scale(s) * translate(-c)
  const { x, y, z, w } = q, x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
  const m0 = (1 - yy - zz) * s, m1 = (xy + wz) * s, m2 = (xz - wy) * s, m4 = (xy - wz) * s, m5 = (1 - xx - zz) * s, m6 = (yz + wx) * s, m8 = (xz + wy) * s, m9 = (yz - wx) * s, m10 = (1 - xx - yy) * s;
  a[o] = m0; a[o + 1] = m1; a[o + 2] = m2; a[o + 3] = 0; a[o + 4] = m4; a[o + 5] = m5; a[o + 6] = m6; a[o + 7] = 0; a[o + 8] = m8; a[o + 9] = m9; a[o + 10] = m10; a[o + 11] = 0;
  a[o + 12] = p.x - m0 * cx - m4 * cy - m8 * cz; a[o + 13] = p.y - m1 * cx - m5 * cy - m9 * cz; a[o + 14] = p.z - m2 * cx - m6 * cy - m10 * cz; a[o + 15] = 1;
}
export function windAt(t, d) { const x = d / t.R; return x < 1 ? t.V * (.55 + .45 * x) : t.V * Math.pow(x, -1.1); }

// What a voxel is worth in dollars of damage; tougher is dearer.
const VALUE = PAL.map(p => p && p.strength < 900 ? Math.round((p.strength / 10) ** 2 * 3) : 0);
export const WORTH = { oak: 700, maple: 700, pine: 600, bush: 90, car: 9000, truck: 12000, tractor: 24000, cow: 1500, bale: 240, fence: 130, rail: 110, pole: 2800, bin: 160, mail: 120, bench: 260, lamp: 1400, plane: 60000 };
const FAR = { bush: 230, fence: 200, rail: 220, bin: 130, mail: 120, bench: 150, bale: 260, lamp: 260 };

export function createWreck(scene, plan, { pieces = 4500, maxBodies = 150 }, on) {
  const matB = solid(), matI = solid(), matS = solid({ sway: 1 }), root = new THREE.Group(); scene.add(root);
  // ---- buildings, and a map of which one stands on each square metre
  const map = new Int16Array(WORLD * WORLD), buildings = []; let voxTotal = 0, voxGone = 0, dollars = 0;
  for (const b of plan.B) {
    const g = b.g, m = new THREE.Mesh(mesh(g), matB); m.position.set(b.ox, 0, b.oz); m.scale.setScalar(VOX); m.castShadow = m.receiveShadow = true; root.add(m); m.updateMatrixWorld(); m.matrixAutoUpdate = false;
    let n = 0; for (let i = g.nx * g.nz; i < g.d.length; i++) if (g.d[i]) n++; voxTotal += n;
    const B = { ...b, id: buildings.length, mesh: m, n, n0: n, w: g.nx * VOX, h: g.ny * VOX, d: g.nz * VOX, dirty: false, loose: false, wait: 0, acc: 0, peeled: false, down: false, cx: b.ox + g.nx * VOX / 2, cz: b.oz + g.nz * VOX / 2 };
    { let sum = 0, k = 0; for (let e = b.roof * g.nx * g.nz; e < g.d.length; e++) if (g.d[e]) { sum += PAL[g.d[e]].strength; k++; } B.holds = Math.max(37 + b.roof * .16, k ? sum / k * .98 : 0); }   // wind that lifts the roof off
    buildings.push(B);
    for (let z = 0; z < B.d; z++) for (let x = 0; x < B.w; x++) map[(b.ox + x + HALF | 0) + WORLD * (b.oz + z + HALF | 0)] = B.id + 1;
  }
  const buildingAt = (x, z) => { const i = x + HALF | 0, k = z + HALF | 0; return i < 0 || k < 0 || i >= WORLD || k >= WORLD ? null : buildings[map[i + WORLD * k] - 1] || null; };

  // ---- loose pieces: one instanced cube each, moved by hand
  const N = pieces, px = new Float32Array(N), py = new Float32Array(N), pz = new Float32Array(N), vx = new Float32Array(N), vy = new Float32Array(N), vz = new Float32Array(N), ang = new Float32Array(N), spin = new Float32Array(N), ax = new Float32Array(N * 3), sz = new Float32Array(N * 3), life = new Float32Array(N), goR = new Float32Array(N), goH = new Float32Array(N), st = new Uint8Array(N); // 0 off, 1 loose, 2 in the funnel, 3 at rest, 4 thrown
  const cube = new THREE.BoxGeometry(1, 1, 1); cube.translate(.5, .5, .5); cube.deleteAttribute('uv'); cube.setAttribute('color', new THREE.BufferAttribute(new Float32Array(72).fill(1), 3));
  const inst = new THREE.InstancedMesh(cube, matI, N); inst.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); inst.frustumCulled = false; inst.castShadow = true; inst.receiveShadow = true; inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage); inst.instanceMatrix.array.fill(0); root.add(inst);
  const M = inst.instanceMatrix.array, IC = inst.instanceColor.array; let head = 0, budget = 0;
  function piece(x, y, z, ux, uy, uz, c, s = VOX, shape = 0) {
    let i = head; for (let k = 0; k < 12 && st[i] && st[i] !== 3; k++) i = (i + 1) % N; head = (i + 1) % N;
    px[i] = x; py[i] = y; pz[i] = z; vx[i] = ux; vy[i] = uy; vz[i] = uz; st[i] = 1; life[i] = 5 + R() * 7; goR[i] = 1 + R() * R() * 2.2; goH[i] = 3 + R() * 62; ang[i] = R() * 6; spin[i] = (R() - .5) * 16;
    const a = R() * 6.28, b = R() * 2 - 1, q = Math.sqrt(1 - b * b); ax[i * 3] = q * Math.cos(a); ax[i * 3 + 1] = b; ax[i * 3 + 2] = q * Math.sin(a);
    const k = s * (.6 + R() * .5); sz[i * 3] = k * (shape ? 3.2 : 1); sz[i * 3 + 1] = k * (shape ? .5 : 1); sz[i * 3 + 2] = k * (shape ? .7 : 1);
    const l = .85 + R() * .25; IC[i * 3] = c[0] * l; IC[i * 3 + 1] = c[1] * l; IC[i * 3 + 2] = c[2] * l; colorDirty = true; return i;
  }
  let colorDirty = false;
  function writePiece(i) {
    const s = Math.sin(ang[i] / 2); _q.set(ax[i * 3] * s, ax[i * 3 + 1] * s, ax[i * 3 + 2] * s, Math.cos(ang[i] / 2)); const { x, y, z, w } = _q, o = i * 16, a = sz[i * 3], b = sz[i * 3 + 1], c = sz[i * 3 + 2];
    M[o] = (1 - 2 * (y * y + z * z)) * a; M[o + 1] = 2 * (x * y + w * z) * a; M[o + 2] = 2 * (x * z - w * y) * a; M[o + 4] = 2 * (x * y - w * z) * b; M[o + 5] = (1 - 2 * (x * x + z * z)) * b; M[o + 6] = 2 * (y * z + w * x) * b; M[o + 8] = 2 * (x * z + w * y) * c; M[o + 9] = 2 * (y * z - w * x) * c; M[o + 10] = (1 - 2 * (x * x + y * y)) * c;
    M[o + 12] = px[i] - (M[o] + M[o + 4] + M[o + 8]) / 2; M[o + 13] = py[i] - (M[o + 1] + M[o + 5] + M[o + 9]) / 2; M[o + 14] = pz[i] - (M[o + 2] + M[o + 6] + M[o + 10]) / 2; M[o + 15] = 1;
  }

  // ---- whole objects: props and torn-off sections share one kind of body
  const props = [], sets = {}, packs = [];
  for (const p of plan.props) (sets[p.type] ||= []).push(p);
  for (const [type, list] of Object.entries(sets)) {
    const T = PROPS[type], geo = mesh(T.g), im = new THREE.InstancedMesh(geo, T.sway ? matS : matI, list.length); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); root.add(im); const src = new Float32Array(list.length * 16), set = { im, src, list: [], far: FAR[type] || 460 }; packs.push(set);
    const cols = [...T.g.d].filter(Boolean); T.vox = cols.length; T.cols = Array.from({ length: 24 }, () => PAL[cols[R() * cols.length | 0]].rgb);
    list.forEach((p, i) => {
      const s = T.s * p.k, g = T.g, q = new THREE.Quaternion().setFromAxisAngle(UP, p.r), b = { T, type, im, i, s, p: new THREE.Vector3(p.x, g.ny * s / 2, p.z), q, c: [g.nx / 2, g.ny / 2, g.nz / 2], rad: Math.min(g.nx, g.ny, g.nz) * s * .5, mass: T.mass, state: 0, tint: null, plan: p };
      b.src = src; set.list.push(b); compose(src, i * 16, b.p, q, s, ...b.c); const c = new THREE.Color(T.color ? T.color[rnd() * T.color.length | 0] : '#ffffff'); if (T.tint) c.setRGB(.88 + rnd() * .24, .88 + rnd() * .2, .85 + rnd() * .2); b.tint = [c.r, c.g, c.b]; im.setColorAt(i, c); p.body = b; props.push(b);
    });
  }
  const grid = new Map(), key = (x, z) => (x + HALF >> 4) + 64 * (z + HALF >> 4); for (const b of props) { const k = key(b.p.x, b.p.z); (grid.get(k) || grid.set(k, []).get(k)).push(b); }
  const bodies = [];
  // Only what the camera or the shadow can see goes to the graphics card.
  function pack(cam, fx, fz, x, z) {
    for (const { im, src, list, far } of packs) {
      const A = im.instanceMatrix.array, K = im.instanceColor.array; let n = 0;
      for (const b of list) {
        if (b.state === 3) continue; const dx = b.p.x - cam.x, dz = b.p.z - cam.z, f = dx * fx + dz * fz, d = Math.hypot(dx, dz), t = Math.hypot(b.p.x - x, b.p.z - z);
        if (t > 90 && (d > far || f < d * .5 - 12)) continue; const o = n * 16, e = b.i * 16; for (let i = 0; i < 16; i++) A[o + i] = src[e + i]; K[n * 3] = b.tint[0]; K[n * 3 + 1] = b.tint[1]; K[n * 3 + 2] = b.tint[2]; n++;
      }
      im.count = n; im.instanceMatrix.needsUpdate = im.instanceColor.needsUpdate = true;
    }
  }
  const show = b => { if (b.im) { compose(b.src, b.i * 16, b.p, b.q, b.s, ...b.c); } else { compose(b.mesh.matrix.elements, 0, b.p, b.q, b.s, ...b.c); b.mesh.matrixWorldNeedsUpdate = true; } };
  function loosen(b, v) { Object.assign(b, { state: 1, v: v || new THREE.Vector3(), w: new THREE.Vector3((R() - .5) * 5, (R() - .5) * 5, (R() - .5) * 5), life: 9 + R() * 12, goR: 1.05 + R() * .9 + (b.rad > 3 ? .5 : 0), goH: 6 + R() * 40, hits: 0, rest: 0, thrown: 0, held: false }); bodies.push(b); }
  function remove(b) { b.state = 3; if (!b.im) { root.remove(b.mesh); b.mesh.geometry.dispose(); } }
  function burst(b, f = .5) {
    const n = Math.min(b.T ? 26 : 90, (b.T ? b.T.vox * .1 : b.n * .5) | 0) + 3, g = b.g;
    for (let i = 0; i < n; i++) {
      let c; if (b.T) { c = b.T.cols[R() * 24 | 0]; c = [c[0] * b.tint[0], c[1] * b.tint[1], c[2] * b.tint[2]]; _v.set((R() - .5) * g_(b, 'nx'), (R() - .5) * g_(b, 'ny'), (R() - .5) * g_(b, 'nz')); }
      else { const e = b.cells[R() * b.cells.length | 0]; const x = e % g.nx, zy = e / g.nx | 0, z = zy % g.nz, y = zy / g.nz | 0; c = PAL[g.d[e]].rgb; _v.set(x + .5 - b.c[0], y + .5 - b.c[1], z + .5 - b.c[2]); }
      _v.multiplyScalar(b.s).applyQuaternion(b.q); piece(b.p.x + _v.x, Math.max(.3, b.p.y + _v.y), b.p.z + _v.z, b.v.x * f + (R() - .5) * 12, b.v.y * f + R() * 9, b.v.z * f + (R() - .5) * 12, c, Math.min(.6, b.s * 1.5), R() < .3);
    }
    on.crack(b.p, clamp(n / 40, .2, 1), b.T ? 'wood' : 'big'); on.puff(b.p.x, b.p.y, b.p.z, 2 + b.rad * 1.4, .5); remove(b);
  }
  const g_ = (b, k) => b.T.g[k];

  // ---- taking buildings apart
  function carve(B, x, y, z, r, push, force) {          // x, y, z in the building's voxels; force beats material strength
    const g = B.g, r2 = r * r; let hit = 0, best = 0; const kinds = {};
    for (let j = Math.max(1, Math.floor(y - r)); j <= y + r && j < g.ny; j++) for (let k = Math.max(0, Math.floor(z - r)); k <= z + r && k < g.nz; k++) for (let i = Math.max(0, Math.floor(x - r)); i <= x + r && i < g.nx; i++) {
      const q = (i - x) ** 2 + (j - y) ** 2 + (k - z) ** 2; if (q > r2 + R() * r) continue; const e = i + g.nx * (k + g.nz * j), c = g.d[e]; if (!c) continue; const m = PAL[c]; if (m.strength > force) continue;
      g.d[e] = 0; hit++; dollars += VALUE[c]; kinds[m.kind] = (kinds[m.kind] || 0) + 1; if (kinds[m.kind] > best) best = kinds[m.kind], B.kind = m.kind;
      if (budget > 0 && (hit < 8 || R() < .4)) { budget--; piece(B.ox + (i + .5) * VOX, (j + .5) * VOX, B.oz + (k + .5) * VOX, push.x + (R() - .5) * 9, push.y + R() * 8, push.z + (R() - .5) * 9, m.rgb, VOX, m.kind === 'wood' && R() < .45); }
    }
    if (hit) { B.n -= hit; voxGone += hit; B.dirty = B.loose = true; on.dust(B.g, B.kind, hit); if (R() < .3 + hit * .02) { _v.set(B.ox + x * VOX, y * VOX, B.oz + z * VOX); on.crack(_v, clamp(hit / 40, .08, .7), B.kind); } if (R() < .2) on.puff(B.ox + x * VOX, y * VOX, B.oz + z * VOX, 2.5, .35); }
    return hit;
  }
  function release(B, cells, v) {                        // cells leave the building as one body, or as crumbs
    const g = B.g, n = cells.length; if (!n) return; for (const e of cells) dollars += VALUE[g.d[e]]; B.n -= n; voxGone += n; B.dirty = true;
    if (n < 10 || bodies.length >= maxBodies) { const keep = Math.min(n, 60); for (let i = 0; i < n; i++) { const e = cells[i], c = g.d[e]; g.d[e] = 0; if (R() * n < keep) { const x = e % g.nx, zy = e / g.nx | 0; piece(B.ox + x * VOX, (zy / g.nz | 0) * VOX, B.oz + zy % g.nz * VOX, v.x + (R() - .5) * 4, v.y + R() * 3, v.z + (R() - .5) * 4, PAL[c].rgb); } } return; }
    let a = [1e9, 1e9, 1e9], b = [-1, -1, -1]; for (const e of cells) { const x = e % g.nx, zy = e / g.nx | 0, z = zy % g.nz, y = zy / g.nz | 0; a = [Math.min(a[0], x), Math.min(a[1], y), Math.min(a[2], z)]; b = [Math.max(b[0], x), Math.max(b[1], y), Math.max(b[2], z)]; }
    const s = new Grid(b[0] - a[0] + 1, b[1] - a[1] + 1, b[2] - a[2] + 1), own = []; for (const e of cells) { const x = e % g.nx, zy = e / g.nx | 0, i = s.i(x - a[0], (zy / g.nz | 0) - a[1], zy % g.nz - a[2]); s.d[i] = g.d[e]; own.push(i); g.d[e] = 0; }
    const m = new THREE.Mesh(mesh(s), matB); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.frustumCulled = false; root.add(m); const c = [s.nx / 2, s.ny / 2, s.nz / 2];
    const body = { mesh: m, g: s, cells: own, n, s: VOX, c, p: new THREE.Vector3(B.ox + (a[0] + c[0]) * VOX, (a[1] + c[1]) * VOX, B.oz + (a[2] + c[2]) * VOX), q: new THREE.Quaternion(), rad: Math.min(...c) * VOX + .4, mass: clamp(n / 90, 1, 9), from: B, grace: .5 };
    loosen(body, v); body.w.multiplyScalar(.35); show(body); on.crack(body.p, clamp(n / 300, .3, 1), 'big'); return body;
  }
  const seen = new Uint8Array(200000), stack = new Int32Array(200000);
  function settle(B, wind) {                             // whatever no longer reaches the ground comes away
    const g = B.g, X = g.nx, L = X * g.nz, D = g.d, len = D.length; seen.fill(0, 0, len); let n = 0;
    for (let i = 0; i < L; i++) if (D[i]) { seen[i] = 1; stack[n++] = i; }
    const spread = out => { while (n) { const e = stack[--n], x = e % X, z = (e % L) / X | 0; if (out) out.push(e); for (const f of [x > 0 ? e - 1 : -1, x < X - 1 ? e + 1 : -1, z > 0 ? e - X : -1, z < g.nz - 1 ? e + X : -1, e - L, e + L]) if (f >= 0 && f < len && D[f] && !seen[f]) { seen[f] = 1; stack[n++] = f; } } };
    if (!n) for (let i = L; i < 2 * L; i++) if (D[i]) { seen[i] = 1; stack[n++] = i; } spread();
    for (let e = L; e < len; e++) if (D[e] && !seen[e]) { const part = []; seen[e] = 1; stack[n++] = e; spread(part); release(B, part, new THREE.Vector3((R() - .5) * 2, wind > 45 ? 5 : 0, (R() - .5) * 2)); }
  }
  function peel(B, tor) {                                   // the roof goes in two or three big sections
    const g = B.g, y0 = B.roof, long = g.nx >= g.nz, len = long ? g.nx : g.nz, k = len > 60 ? 4 : len > 28 ? 3 : 2, parts = Array.from({ length: k }, () => []); B.peeled = true;
    for (let e = y0 * g.nx * g.nz; e < g.d.length; e++) if (g.d[e]) { const u = long ? e % g.nx : (e / g.nx | 0) % g.nz; parts[Math.min(k - 1, u * k / len | 0)].push(e); }
    parts.forEach(p => release(B, p, new THREE.Vector3((tor.x - B.cx) * .1, 9 + R() * 5, (tor.z - B.cz) * .1))); B.loose = true; on.puff(B.cx, y0 * VOX, B.cz, 7, .6); on.roof(B);
  }
  function blast(x, y, z, r, force = 500) {
    for (const B of buildings) if (!(x < B.ox - r || z < B.oz - r || x > B.ox + B.w + r || z > B.oz + B.d + r)) carve(B, (x - B.ox) / VOX, y / VOX, (z - B.oz) / VOX, r / VOX * (.7 + R() * .3), { x: 0, y: 14, z: 0 }, force);
    for (const b of props) if (b.state === 0 && Math.hypot(b.p.x - x, b.p.z - z) < r * 1.4) { loosen(b, new THREE.Vector3((b.p.x - x) * 1.6, 14 + R() * 10, (b.p.z - z) * 1.6)); on.taken(b); }
  }

  let props0 = props.length; const near = [];
  function step(dt, tor) {
    budget = Math.min(260, budget + dt * 1500); let throws = 14;
    const { x: tx, z: tz, R: r, V } = tor, soft = 1 + tor.hail; let load = 0; for (const b of bodies) if (b.held) load++; const reach = r * Math.pow(V / 30, .92) + 2;
    // wind on buildings
    for (const B of buildings) {
      B.wait -= dt; const qx = clamp(tx, B.ox, B.ox + B.w) - tx, qz = clamp(tz, B.oz, B.oz + B.d) - tz, d = Math.hypot(qx, qz);
      if (d < reach && B.n > 0 && tor.on) {
        const w = windAt(tor, d) * soft; if (!B.peeled && w > B.holds && Math.hypot(B.cx - tx, B.cz - tz) < r * 1.2 + Math.min(B.w, B.d) * .55) peel(B, tor);
        const g = B.g; B.acc += dt * (12 + (w - 28) * .95) * clamp(Math.sqrt(B.n0 / 1500), .7, 2.6) * (tor.fire > 0 ? 1.4 : 1); let n = Math.min(12, B.acc | 0); B.acc -= n;
        while (n-- > 0) {
          let x = R() * g.nx | 0, y = 1 + R() * (g.ny - 1) | 0, z = R() * g.nz | 0; const a = R();
          if (a < .45) { for (y = g.ny - 1; y > 0 && !g.get(x, y, z); y--); if (y < 1) continue; }
          else if (a < .73) { const s = R() < .5 ? 1 : -1; for (x = s > 0 ? 0 : g.nx - 1; x >= 0 && x < g.nx && !g.get(x, y, z); x += s); } else { const s = R() < .5 ? 1 : -1; for (z = s > 0 ? 0 : g.nz - 1; z >= 0 && z < g.nz && !g.get(x, y, z); z += s); }
          const c = g.get(x, y, z); if (!c) continue; const wx = B.ox + x * VOX - tx, wz = B.oz + z * VOX - tz, dd = Math.hypot(wx, wz) + .1, ww = windAt(tor, dd) * soft * (1 + Math.min(.15, y * .004)), s = PAL[c].strength;
          if (R() < (ww - s) / s * 1.6 + .02 * (ww > s * .85)) carve(B, x, y, z, 1 + tor.power * .2 + R() * .8, { x: wz / dd * 12, y: 6, z: -wx / dd * 12 }, ww * 1.15);
        }
      }
      if (B.dirty || B.loose) near.push(B);
    }
    // the slow part, a few buildings a frame
    let done = 0; near.sort((a, b) => a.wait - b.wait);
    for (const B of near) {
      if (B.wait > 0 || done >= 2) break; done += B.g.d.length > 40000 ? 2 : 1;
      if (B.loose) { B.loose = false; settle(B, tor.on ? windAt(tor, Math.hypot(B.cx - tx, B.cz - tz)) : 0); }
      if (B.dirty) { B.dirty = false; mesh(B.g, B.mesh.geometry); } B.wait = .1 + B.g.d.length / 5e5;
      if (B.fuel && B.n < B.n0 * .8) { B.fuel = false; on.fuel(B); blast(B.cx, 2, B.cz, 15); }
      if (B.water && B.n < B.n0 * .75) { B.water = false; on.water(B); }
      if (!B.down && B.n < B.n0 * .3) { B.down = true; on.leveled(B); }
    } near.length = 0;
    // wind on standing props
    if (tor.on) for (let k = (tz - reach + HALF >> 4); k <= (tz + reach + HALF >> 4); k++) for (let i = (tx - reach + HALF >> 4); i <= (tx + reach + HALF >> 4); i++) { const l = grid.get(i + 64 * k); if (l) for (const b of l) if (b.state === 0) {
      const w = windAt(tor, Math.hypot(b.p.x - tx, b.p.z - tz)); if (b.T.sway && w > 31 && R() < dt * 5 && budget > 0) { budget--; piece(b.p.x + (R() - .5) * 5, b.p.y + R() * 3, b.p.z + (R() - .5) * 5, 0, 5, 0, b.T.cols[R() * 24 | 0], .4); }
      if (w > b.T.wind * .72 && load < tor.grip && R() < dt * 3.5 * (w / b.T.wind)) { if (bodies.length >= maxBodies) { b.v = new THREE.Vector3(0, 8, 0); burst(b); } else { loosen(b, new THREE.Vector3(0, 6, 0)); load++; } on.taken(b); }
    } }
    load = 0;
    // bodies in the air
    const vt = 15 + V * .27;
    for (let i = bodies.length - 1; i >= 0; i--) {
      const b = bodies[i]; if (b.state === 3) { bodies.splice(i, 1); continue; }
      const p = b.p, v = b.v, c = tor.axis(p.y), dx = p.x - c[0], dz = p.z - c[1], d = Math.hypot(dx, dz) + .01, w = windAt(tor, d); b.life -= dt; b.thrown -= dt; if (b.grace) b.grace = Math.max(0, b.grace - dt);
      const lift = 22 + b.mass * 2.4; b.held = tor.on && b.life > 0 && b.thrown <= 0 && w > lift && p.y < tor.H * .85 && load < tor.grip; if (b.held) load++;
      if (b.held) {
        b.rest = 0; const ro = r * b.goR * (1 + p.y / tor.H * .7) + 1, k = Math.min(1, dt * 5 / (1 + b.mass * .12)), nx = dx / d, nz = dz / d, vr = clamp((ro - d) * 2.4, -24, 20), up = clamp((b.goH - p.y) * .9, -8, 15);
        v.x += (-nz * -vt + nx * vr + tor.vx - v.x) * k - nx * vt * vt / Math.max(d, r) * dt; v.z += (nx * -vt + nz * vr + tor.vz - v.z) * k - nz * vt * vt / Math.max(d, r) * dt; v.y += (up - v.y) * k;
      } else if (!b.rest) { v.y -= 24 * dt; const f = Math.exp(-dt * .25); v.x *= f; v.z *= f; }
      else { b.rest += dt; if (b.rest > 16) { p.y -= dt * .5; show(b); if (b.rest > 20) { remove(b); bodies.splice(i, 1); } } if (w > lift + 6 && tor.on) { b.life = 6 + R() * 8; b.rest = 0; v.y = 6; } continue; }
      p.addScaledVector(v, dt); const sp = v.length();
      if (b.w.lengthSq() > .001) { _v.copy(b.w); const a = _v.length(); b.q.premultiply(_q.setFromAxisAngle(_v.multiplyScalar(1 / a), a * dt)); }
      // into a building
      if (sp > 10 && !b.grace && p.y < 42) { const B = buildingAt(p.x, p.z); if (B && p.y - b.rad < B.h) {
        const x = (p.x - B.ox) / VOX, y = Math.max(1, p.y / VOX), z = (p.z - B.oz) / VOX, rr = (b.rad + .5) / VOX * (b.thrown > 0 ? 1.35 : 1), hit = carve(B, x, y, z, Math.min(9, rr), { x: v.x * .3, y: 4, z: v.z * .3 }, sp * 1.7 + b.mass * 6 + (b.thrown > 0 ? 45 : 0));
        if (hit > 4) { v.multiplyScalar(b.held ? .7 : .55); b.hits++; b.grace = .16; on.slam(b, hit); if (!b.T?.tough && b.hits > 1 + b.mass * .3) { burst(b, .6); bodies.splice(i, 1); continue; } }
      } }
      const floor = Math.max(.15, b.rad * .8); if (p.y < floor) {
        p.y = floor; if (!b.held && (sp > 17 && !b.T?.tough && R() < .75 || !b.T && b.n > 40)) { burst(b, .45); bodies.splice(i, 1); continue; }
        if (Math.abs(v.y) > 5) { on.crack(p, .25, b.T ? 'thud' : 'big'); on.puff(p.x, .5, p.z, 2, .4); } v.y = Math.abs(v.y) * .3; v.x *= .7; v.z *= .7; b.w.multiplyScalar(.6); if (sp < 3.5) { v.set(0, 0, 0); b.rest = .001; }
      }
      show(b);
    }
    // loose pieces
    for (let i = 0; i < N; i++) {
      const s = st[i]; if (!s) continue; const dx0 = px[i] - tx, dz0 = pz[i] - tz;
      if (s === 3) { if (tor.on && dx0 * dx0 + dz0 * dz0 < reach * reach && R() < dt * 2.5) { st[i] = 1; vy[i] = 4; life[i] = 4 + R() * 6; } continue; }
      const c = tor.axis(py[i]), dx = px[i] - c[0], dz = pz[i] - c[1], d = Math.sqrt(dx * dx + dz * dz) + .01; life[i] -= dt;
      if (s !== 4 && tor.on && life[i] > 0 && d < reach * 1.25 + py[i] * .3) {
        const ro = r * goR[i] * (.9 + py[i] / tor.H), t = vt * (.8 + .3 / goR[i]), k = Math.min(1, dt * 6), nx = dx / d, nz = dz / d, vr = clamp((ro - d) * 2.6, -26, 20), cf = t * t / Math.max(d, r) * dt; st[i] = 2;
        vx[i] += (nz * t + nx * vr + tor.vx - vx[i]) * k - nx * cf; vz[i] += (-nx * t + nz * vr + tor.vz - vz[i]) * k - nz * cf; vy[i] += (clamp((goH[i] - py[i]) * .8, -6, 19) - vy[i]) * k;
      } else { vy[i] -= 20 * dt; const f = 1 - dt * .5; vx[i] *= f; vz[i] *= f; if (s === 4 && life[i] < 0) st[i] = 1; }
      px[i] += vx[i] * dt; py[i] += vy[i] * dt; pz[i] += vz[i] * dt; ang[i] += spin[i] * dt;
      if (s === 4 && throws > 0 && py[i] < 40) { const B = buildingAt(px[i], pz[i]); if (B && py[i] < B.h) { const X = (px[i] - B.ox) / VOX, Y = Math.max(1, py[i] / VOX), Z = (pz[i] - B.oz) / VOX; if (B.g.get(X | 0, Y | 0, Z | 0)) { throws--; carve(B, X, Y, Z, 1.3 + tor.power * .2, { x: vx[i] * .2, y: 3, z: vz[i] * .2 }, 64 + tor.power * 10); st[i] = 1; vx[i] *= -.2; vz[i] *= -.2; } } }
      const fl = sz[i * 3 + 1] * .5; if (py[i] < fl) { py[i] = fl; if (Math.abs(vy[i]) < 3 && st[i] !== 2) { st[i] = 3; ang[i] = Math.round(ang[i] / 1.5708) * 1.5708; ax[i * 3] = ax[i * 3 + 2] = 0; ax[i * 3 + 1] = 1; } vy[i] = Math.abs(vy[i]) * .35; vx[i] *= .6; vz[i] *= .6; spin[i] *= .6; }
      writePiece(i);
    }
    inst.instanceMatrix.needsUpdate = true; if (colorDirty) { inst.instanceColor.needsUpdate = true; colorDirty = false; }
  }
  function fling(tor, dir) {                             // everything in the funnel leaves towards one point ahead
    const ax_ = tor.x + dir.x * 75, az = tor.z + dir.z * 75, sp = tor.fling; let n = 0;
    const aim = (x, y, z) => { _v.set(ax_ - x + (R() - .5) * 34, 0, az - z + (R() - .5) * 34); const t = _v.length() / sp; _v.multiplyScalar(1 / t); _v.y = (3 + R() * 8 - y) / t + 12 * t; return _v; };
    for (const b of bodies) if (b.held) { b.v.copy(aim(b.p.x, b.p.y, b.p.z)); b.thrown = 2.6; b.life = Math.max(b.life, 3); b.held = false; n += 1 + b.mass; }
    for (let i = 0; i < N; i++) if (st[i] === 2 && R() < .8) { aim(px[i], py[i], pz[i]); vx[i] = _v.x; vy[i] = _v.y; vz[i] = _v.z; st[i] = 4; life[i] = 2.4; n += .15; }
    return n;
  }
  function gust(tor, reach, force) {                     // a ring of wind: strips what faces it and scatters what is loose
    const { x, z } = tor;
    for (const B of buildings) { const qx = clamp(x, B.ox, B.ox + B.w) - x, qz = clamp(z, B.oz, B.oz + B.d) - z, d = Math.hypot(qx, qz); if (d > reach || !B.n) continue;
      for (let i = 0; i < 9; i++) { const ux = B.cx - x + (R() - .5) * B.w, uz = B.cz - z + (R() - .5) * B.d, l = Math.hypot(ux, uz) + .1, h = 1 + R() * Math.min(26, B.g.ny - 1); for (let q = Math.max(0, d - 1); q < d + Math.max(B.w, B.d); q += .5) { const X = (x + ux / l * q - B.ox) / VOX, Z = (z + uz / l * q - B.oz) / VOX; if (B.g.get(X | 0, h | 0, Z | 0)) { carve(B, X, h, Z, 1.6 + force / 60, { x: ux / l * 24, y: 7, z: uz / l * 24 }, force * soft_(tor) * (1.15 - .4 * d / reach)); break; } } } }
    for (const b of props) if (b.state === 0) { const dx = b.p.x - x, dz = b.p.z - z, d = Math.hypot(dx, dz) + .1; if (d < reach && force > b.T.wind * .8 && bodies.length < maxBodies) { loosen(b, new THREE.Vector3(dx / d * 30, 8 + R() * 7, dz / d * 30)); b.thrown = 1.6; on.taken(b); } }
    for (const b of bodies) { const dx = b.p.x - x, dz = b.p.z - z, d = Math.hypot(dx, dz) + .1; if (d < reach && b.state !== 3) { b.v.x += dx / d * 26; b.v.z += dz / d * 26; b.thrown = 1.2; b.rest = 0; } }
    for (let i = 0; i < N; i++) if (st[i]) { const dx = px[i] - x, dz = pz[i] - z, d = Math.hypot(dx, dz) + .1; if (d < reach) { vx[i] += dx / d * 34; vz[i] += dz / d * 34; vy[i] += 7 * R(); st[i] = 1; life[i] = Math.min(life[i], .2); } }
  }
  const soft_ = t => 1 + t.hail;
  function topAt(x, z) { const B = buildingAt(x, z); if (!B) return 0; const i = (x - B.ox) / VOX | 0, k = (z - B.oz) / VOX | 0; for (let y = B.g.ny - 1; y > 0; y--) if (B.g.get(i, y, k)) return (y + 1) * VOX; return 0; }
  const solidAt = (x, y, z) => { const B = buildingAt(x, z); return !!B && B.g.get((x - B.ox) / VOX | 0, y / VOX | 0, (z - B.oz) / VOX | 0) > 0; };
  function stone(x, y, z) { const i = piece(x, y, z, 6, -34, 3, [.86, .92, .96], .42); life[i] = 0; }
  return { root, step, pack, gust, topAt, solidAt, stone, dollars: () => dollars, fling, blast, buildings, props, bodies, buildingAt, held: () => { let n = 0; for (const b of bodies) if (b.held) n++; return n; }, pieces: () => { let n = 0; for (let i = 0; i < N; i++) if (st[i] === 2) n++; return n; }, share: () => voxGone / voxTotal, gone: () => voxGone, total: voxTotal,
    dispose() { scene.remove(root); root.traverse(o => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); }); } };
}
