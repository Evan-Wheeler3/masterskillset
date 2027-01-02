// The ground you can dig anywhere: a block of distances to the surface, in metres (above 0 is air), that tools carve balls out of.
// That grid is too coarse for a handful. So where a hand or a small tool digs, blocks of a fine grid (5 cm) take over, and a chip takes out one broken piece of
// its own size and shape. Chips stay well inside the fine blocks, so that the two grids always agree where they meet.
// Nothing here draws. Each carve is remembered as four numbers and each chip as five, so a saved game is two lists, played again.
// The sea is at height 0. West is -x, Florida is +z
export const CELL = .4, NX = 320, NZ = 48, NY = 32, TOP = 2.4, CHUNK = 16, EX = NX * CELL / 2, EZ = NZ * CELL / 2, UNIT = 1 / 80, FLOOR = TOP - NY * CELL;   // 128 m from coast to coast, 19.2 m wide, 10 m deep
export const BLOCK = 1.6; const FINE = .05, FN = 35, FU = 1 / 200, BX = NX / 4, BZ = NZ / 4, BY = NY / 4, MARGIN = .46, CREASE = Array.from({ length: 24 }, (_, i) => { const y = 1 - (i + .5) / 12, a = i * 2.39996, c = Math.sqrt(1 - y * y); return [Math.cos(a) * c, y, Math.sin(a) * c]; });
export const noise3 = (x, y, z) => Math.sin(x * 1.7 + Math.sin(z * 1.3) * 1.2) * Math.sin(y * 2.1 + z * .7) * .5 + Math.sin(x * 4.3 - z * 3.1 + y * 2.7) * .28 + Math.sin(z * 6.1 + x * 5.3 - y * 4.9) * .16;
// Low land with a beach in the east. Only the last chapter reaches the Gulf, so only there is a beach in the west as well
// west: 1 when the strip ends in a second sea. south: in the last chapter the land on both sides has its real coast. It gives the steps to the nearest sea
export const coast = { west: 1, south: null, real: null }, HEAD = 50.9; const soft = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export const hill = (x, z) => { let shore = (x < 0 ? -x * coast.west : x) + 1.3 * Math.sin(z * .13 + x * .02); if (coast.south) { const bay = soft(.72, 1.12, Math.hypot((x + 56) / 15, z / 12.5) + .09 * Math.sin(x * .6 + z * .5) + .07 * Math.sin(z * .9 - x * .3)), in2 = soft(40, 47, -x), k = soft(8, 13.5, Math.abs(z)) * (1 - in2) + bay * in2; if (k > 0) shore += (50.5 - coast.south(x, z) * 14 - shore) * k; } const t = Math.min(1, Math.max(0, (shore - 44) / 20)), land = .56 + .09 * Math.sin(x * .17 + 1) * Math.cos(z * .14) + .05 * Math.sin(x * .41 - z * .33); return land + (-1.7 - land) * t * t * (3 - 2 * t); };
const clampByte = v => v > 127 ? 127 : v < -127 ? -127 : v;
// Roughness for the fine grid, worked out once: the same every 3.2 m
const GRIT = new Float32Array(64 ** 3); { const w = Math.PI / 32; for (let j = 0, o = 0; j < 64; j++) for (let k = 0; k < 64; k++) for (let i = 0; i < 64; i++, o++) GRIT[o] = Math.sin(w * (5 * i + 2 * k) + 1.3 * Math.sin(w * 4 * j)) * Math.sin(w * (5 * j + 3 * i)) * .55 + Math.sin(w * (11 * i - 9 * k + 7 * j)) * .28 + Math.sin(w * (17 * k + 13 * i - 15 * j)) * .18; }
const PLANES = new Float64Array(96);
export class Ground {
  constructor() { this.d = new Int8Array(NX * NY * NZ); this.cuts = []; this.chips = []; this.dirty = new Set(); this.fine = []; this.block = new Int32Array(BX * BY * BZ).fill(-1); this.fill(); }
  fill() {
    const d = this.d; d.fill(-127); this.cuts = []; for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) { const h = hill(i * CELL - EX, k * CELL - EZ); for (let j = NY - 1; j >= 0; j--) d[i + NX * (k + NZ * j)] = clampByte((FLOOR + j * CELL - h) / UNIT); }
  }
  // Distance to the surface at any point, smooth between the corners
  at(x, y, z) {
    const bu = (x + EX) / BLOCK, bv = (y - FLOOR) / BLOCK, bw = (z + EZ) / BLOCK; if (bu >= 0 && bw >= 0 && bv >= 0 && bu < BX && bw < BZ && bv < BY) { const b = this.block[(bu | 0) + BX * ((bw | 0) + BZ * (bv | 0))]; if (b >= 0) {
      const d = this.fine[b].d; let u = (bu - (bu | 0)) * 32 + 1, v = (bv - (bv | 0)) * 32 + 1, w = (bw - (bw | 0)) * 32 + 1; const i = u | 0, j = v | 0, k = w | 0, o = i + FN * (k + FN * j), Y = FN * FN; u -= i; v -= j; w -= k;
      const a = d[o] + (d[o + 1] - d[o]) * u, c = d[o + FN] + (d[o + FN + 1] - d[o + FN]) * u, e = d[o + Y] + (d[o + Y + 1] - d[o + Y]) * u, f = d[o + Y + FN] + (d[o + Y + FN + 1] - d[o + Y + FN]) * u, p = a + (c - a) * w; return (p + (e + (f - e) * w - p) * v) * FU; } }
    return this.rough(x, y, z);
  }
  // The same, from the coarse grid alone
  rough(x, y, z) {
    let u = (x + EX) / CELL, v = (y - FLOOR) / CELL, w = (z + EZ) / CELL; if (v >= NY - 1) return y - hill(x, z); if (u < 0 || w < 0 || u >= NX - 1 || w >= NZ - 1) return y - hill(x, z) > 0 ? y - hill(x, z) : -1.6; if (v < 0) return -1.6;
    const i = u | 0, j = v | 0, k = w | 0, d = this.d, o = i + NX * (k + NZ * j), X = NX, Y = NX * NZ; u -= i; v -= j; w -= k; const a = d[o] + (d[o + 1] - d[o]) * u, b = d[o + X] + (d[o + X + 1] - d[o + X]) * u, e = d[o + Y] + (d[o + Y + 1] - d[o + Y]) * u, f = d[o + Y + X] + (d[o + Y + X + 1] - d[o + Y + X]) * u, p = a + (b - a) * w; return (p + (e + (f - e) * w - p) * v) * UNIT;
  }
  slope(x, y, z, out, e = .2) { out.x = this.at(x + e, y, z) - this.at(x - e, y, z); out.y = this.at(x, y + e, z) - this.at(x, y - e, z); out.z = this.at(x, y, z + e) - this.at(x, y, z - e); const l = Math.hypot(out.x, out.y, out.z) || 1; out.x /= l; out.y /= l; out.z /= l; return out; }
  // Takes a ball out. Returns how many cubic metres of ground came off
  carve(x, y, z, r, keep = true) {
    x = Math.round(x * 100) / 100; y = Math.round(y * 100) / 100; z = Math.round(z * 100) / 100; r = Math.round(r * 100) / 100; if (keep) this.cuts.push(x, y, z, r);
    const R = r + .9, a = [x + EX, y - FLOOR, z + EZ], lo = a.map(v => Math.max(2, Math.ceil((v - R) / CELL))), hi = a.map((v, i) => Math.min([NX, NY, NZ][i] - 3, Math.floor((v + R) / CELL))); let gone = 0; const d = this.d, rough = Math.min(.16, r * .22);
    for (let j = lo[1]; j <= hi[1]; j++) for (let k = lo[2]; k <= hi[2]; k++) for (let i = lo[0]; i <= hi[0]; i++) { const o = i + NX * (k + NZ * j), was = d[o], X = i * CELL - EX, Y = FLOOR + j * CELL, Z = k * CELL - EZ, ball = r - Math.sqrt((X - x) ** 2 + (Y - y) ** 2 + (Z - z) ** 2); if (was >= 127 || ball + rough < was * UNIT - 1e-6) continue; const v = clampByte((ball + noise3(X * 1.9, Y * 1.9, Z * 1.9) * rough) / UNIT); if (v > was) { gone += (Math.min(16, v) - Math.min(16, was)) * (was < 16 && v > -16 ? 1 : 0) / 32 * (was < -16 ? (v + 16) / Math.max(1, v - was) : 1); d[o] = v; } }
    for (const f of this.fine) if (f.x < x + R && f.x + BLOCK > x - R && f.y < y + R && f.y + BLOCK > y - R && f.z < z + R && f.z + BLOCK > z - R) this.sink(f, [x, y, z, r + .4]);
    for (let j = lo[1] - 1 >> 4; j <= hi[1] + 1 >> 4; j++) for (let k = lo[2] - 1 >> 4; k <= hi[2] + 1 >> 4; k++) for (let i = lo[0] - 1 >> 4; i <= hi[0] + 1 >> 4; i++) this.dirty.add(i + 64 * (k + 64 * j)); return Math.max(0, gone) * CELL ** 3;
  }
  replay(list) { for (let i = 0; i < list.length; i += 4) this.carve(list[i], list[i + 1], list[i + 2], list[i + 3]); }
  // Brings what the coarse grid says into a fine block
  sink(f, near) { const d = f.d; if (!near) { const q = (v, o) => Math.round((v + o) / CELL), I = q(f.x, EX), J = q(f.y, -FLOOR), K = q(f.z, EZ); let solid = I > 1 && J > 1 && K > 1 && I < NX - 7 && J < NY - 7 && K < NZ - 7; for (let j = J - 1; solid && j < J + 7; j++) for (let k = K - 1; solid && k < K + 7; k++) for (let i = I - 1; i < I + 7; i++) if (this.d[i + NX * (k + NZ * j)] > -60) { solid = false; break; } if (solid) { d.fill(-127); this.dirty.add(-1 - f.id); return; } }
    const lo = (c, o) => near ? Math.max(0, Math.ceil((c - near[3] - o) / FINE) + 1) : 0, hi = (c, o) => near ? Math.min(FN - 1, Math.floor((c + near[3] - o) / FINE) + 1) : FN - 1, [x, y, z] = near || [0, 0, 0], i0 = lo(x, f.x), i1 = hi(x, f.x), k0 = lo(z, f.z), k1 = hi(z, f.z), j1 = hi(y, f.y); for (let j = lo(y, f.y); j <= j1; j++) for (let k = k0; k <= k1; k++) for (let i = i0, o = i0 + FN * (k + FN * j); i <= i1; i++, o++) { if (near && d[o] > 60) continue; const v = clampByte(Math.round(this.rough(f.x + (i - 1) * FINE, f.y + (j - 1) * FINE, f.z + (k - 1) * FINE) / FU)); if (!near || v > d[o]) d[o] = v; } this.dirty.add(-1 - f.id); }
  // Turns a part of the ground fine
  refine(x, y, z, r) {
    const q = (v, o, n) => Math.max(0, Math.min(n - 1, Math.floor((v - o) / BLOCK))); for (let j = q(y - r, FLOOR, BY); j <= q(y + r, FLOOR, BY); j++) for (let k = q(z - r, -EZ, BZ); k <= q(z + r, -EZ, BZ); k++) for (let i = q(x - r, -EX, BX); i <= q(x + r, -EX, BX); i++) { const b = i + BX * (k + BZ * j); if (this.block[b] >= 0) continue;
      const f = { id: this.fine.length, x: i * BLOCK - EX, y: j * BLOCK + FLOOR, z: k * BLOCK - EZ, d: new Int8Array(FN ** 3) }; this.sink(f); this.fine.push(f); this.block[b] = f.id; this.touch(f); }
  }
  // The coarse chunks round a fine block, and the block itself, have to be drawn again
  touch(f) { this.dirty.add(-1 - f.id); const q = (v, o) => Math.round((v + o) / CELL); for (const a of [-1, 4]) for (const c of [-1, 4]) for (const e of [-1, 4]) { const X = q(f.x, EX) + a >> 4, Y = q(f.y, -FLOOR) + c >> 4, Z = q(f.z, EZ) + e >> 4; if (X >= 0 && Y >= 0 && Z >= 0) this.dirty.add(X + 64 * (Z + 64 * Y)); } }
  // Breaks one piece out: a ball cut off by flat creases, so that the hole looks torn and not drilled. kind: 0 smooth, 1 crumbly, 2 split like rock.
  // Returns how many cubic metres came off
  chip(x, y, z, r, kind = 1, keep = true) {
    x = Math.round(x * 100) / 100; y = Math.round(y * 100) / 100; z = Math.round(z * 100) / 100; r = Math.round(r * 100) / 100; if (keep) this.chips.push(x, y, z, r, kind); this.refine(x, y, z, r + MARGIN);
    const seed = Math.abs(Math.round(x * 731 + y * 1373 + z * 977)), flat = PLANES; let planes = 0; if (kind) for (let i = 0; i < 24; i++) if ((seed * (i + 3) * 7919 >> 3) % 24 < (kind > 1 ? 11 : 8)) { const c = CREASE[i], n = planes++; flat[n * 4] = c[0]; flat[n * 4 + 1] = c[1]; flat[n * 4 + 2] = c[2]; flat[n * 4 + 3] = r * (kind > 1 ? .62 + (seed >> n) % 4 * .09 : .8 + (seed >> n) % 4 * .06); }
    const bump = kind ? Math.min(.02, r * .1) : .004, R = r + .1; let gone = 0;
    for (const f of this.fine) { if (f.x > x + R || f.x + BLOCK < x - R || f.y > y + R || f.y + BLOCK < y - R || f.z > z + R || f.z + BLOCK < z - R) continue; const d = f.d, lo = (c, o) => Math.max(0, Math.ceil((c - R - o) / FINE) + 1), hi = (c, o) => Math.min(FN - 1, Math.floor((c + R - o) / FINE) + 1); let news = false; const gx = Math.round(f.x / FINE) - 1, gy = Math.round(f.y / FINE) - 1, gz = Math.round(f.z / FINE) - 1, i0 = lo(x, f.x), i1 = hi(x, f.x), k0 = lo(z, f.z), k1 = hi(z, f.z), j1 = hi(y, f.y);
      for (let j = lo(y, f.y); j <= j1; j++) for (let k = k0; k <= k1; k++) { const Y = f.y + (j - 1) * FINE - y, Z = f.z + (k - 1) * FINE - z, row = R * R - Y * Y - Z * Z; if (row <= 0) continue; const w = Math.sqrt(row), from = Math.max(i0, Math.ceil((x - w - f.x) / FINE) + 1), to = Math.min(i1, Math.floor((x + w - f.x) / FINE) + 1); for (let i = from, o = from + FN * (k + FN * j); i <= to; i++, o++) { const was = d[o], far = r + bump - was * FU; if (far <= 0) continue; const X = f.x + (i - 1) * FINE - x, l = X * X + Y * Y + Z * Z; if (l >= far * far) continue; const least = was * FU - bump; let v = r - Math.sqrt(l); for (let p = 0; p < planes * 4 && v > least; p += 4) { const q = flat[p + 3] - X * flat[p] - Y * flat[p + 1] - Z * flat[p + 2]; if (q < v) v = q; } if (v <= least) continue;
        v = clampByte(Math.round((v + GRIT[(i + gx & 63) + 64 * ((k + gz & 63) + 64 * (j + gy & 63))] * bump) / FU)); if (v <= was) continue; d[o] = v; news = true; if (i > 0 && j > 0 && k > 0 && i < 33 && j < 33 && k < 33) gone += Math.min(1, Math.max(0, v / 10 + .5)) - Math.min(1, Math.max(0, was / 10 + .5)); } }
      if (news) this.dirty.add(-1 - f.id); } return gone * FINE ** 3;
  }
  // Finds a small lump that no longer touches anything near a chip. Returns its middle and radius, or null
  adrift(x, y, z, r) {
    const R = r + .15, n = Math.min(26, Math.ceil(R * 2 / FINE)), s = R * 2 / n, M = n + 1, c = new Int8Array(M ** 3), stack = []; for (let j = 0, o = 0; j < M; j++) for (let k = 0; k < M; k++) for (let i = 0; i < M; i++, o++) if (this.at(x - R + i * s, y - R + j * s, z - R + k * s) < 0) { c[o] = 1; if (!i || !j || !k || i === n || j === n || k === n) { c[o] = 2; stack.push(o); } }
    const spread = (list, mark) => { let count = 0, a = 0, b = 0, e = 0; const all = []; while (list.length) { const o = list.pop(), i = o % M, k = (o / M | 0) % M, j = o / M / M | 0; count++; a += i; b += j; e += k; all.push(i, j, k); for (const [ok, q] of [[i > 0, o - 1], [i < n, o + 1], [k > 0, o - M], [k < n, o + M], [j > 0, o - M * M], [j < n, o + M * M]]) if (ok && c[q] === 1) { c[q] = mark; list.push(q); } } return [a / count, b / count, e / count, all]; };
    spread(stack, 2); const o = c.indexOf(1); if (o < 0) return null; c[o] = 3; const [a, b, e, all] = spread([o], 3); let far = 0; for (let i = 0; i < all.length; i += 3) far = Math.max(far, Math.hypot(all[i] - a, all[i + 1] - b, all[i + 2] - e)); return { x: x - R + a * s, y: y - R + b * s, z: z - R + e * s, r: far * s + FINE };
  }
  rechip(list) { for (let i = 0; i < list.length; i += 5) this.chip(list[i], list[i + 1], list[i + 2], list[i + 3], list[i + 4]); }
  // Walks along a line until it meets ground. Returns the distance, or -1
  ray(x, y, z, a, b, c, far) { let t = 0; for (let n = 0; n < 90 && t < far; n++) { const d = this.at(x + a * t, y + b * t, z + c * t); if (d < .015) return t; t += Math.max(.03, Math.min(.5, d * .8)); } return -1; }
}

// One chunk as triangles (surface nets): a point in each cell the surface passes, and a square for each edge that crosses it
const S = CHUNK + 1, slot = new Int32Array(S * S * S); let P = new Float32Array(30000), N = new Float32Array(30000), A = new Float32Array(10000), I = new Uint32Array(60000); const g = { x: 0, y: 0, z: 0 };
// How much open space a point on the surface sees: 1 in the open, less in corners and tunnels
const WAYS = [[0, 0], [.75, 0], [-.75, 0], [0, .75], [0, -.75]];
function open(G, x, y, z, n) { const ax = Math.abs(n.y) < .9 ? n.z : 0, ay = Math.abs(n.y) < .9 ? 0 : -n.z, az = Math.abs(n.y) < .9 ? -n.x : n.y, l = Math.hypot(ax, ay, az) || 1, ux = ax / l, uy = ay / l, uz = az / l, vx = n.y * uz - n.z * uy, vy = n.z * ux - n.x * uz, vz = n.x * uy - n.y * ux; let free = 0, all = 0; for (const [p, q] of WAYS) for (const r of [.55, 1.2, 2.1]) { const w = 1 / r; all += w; if (G.at(x + (n.x + ux * p + vx * q) * r, y + (n.y + uy * p + vy * q) * r, z + (n.z + uz * p + vz * q) * r) > 0) free += w; } return .1 + .9 * free / all; }
export function mesh(ground, ci, cj, ck) {
  const d = ground.d, Y = NX * NZ, x0 = ci * CHUNK - 1, y0 = cj * CHUNK - 1, z0 = ck * CHUNK - 1; let n = 0, m = 0; slot.fill(-1);
  for (let j = 0; j < S; j++) for (let k = 0; k < S; k++) for (let i = 0; i < S; i++) {
    const X = x0 + i, J = y0 + j, Z = z0 + k; if (X < 0 || J < 0 || Z < 0 || X >= NX - 1 || J >= NY - 1 || Z >= NZ - 1) continue; const o = X + NX * (Z + NZ * J), v0 = d[o], v1 = d[o + 1], v2 = d[o + NX], v3 = d[o + NX + 1], v4 = d[o + Y], v5 = d[o + Y + 1], v6 = d[o + Y + NX], v7 = d[o + Y + NX + 1], s = (v0 > 0) + (v1 > 0) + (v2 > 0) + (v3 > 0) + (v4 > 0) + (v5 > 0) + (v6 > 0) + (v7 > 0); if (s === 0 || s === 8) continue;
    let a = 0, b = 0, c = 0, q = 0; const e = (p, r, x, y, z, ax) => { if (p > 0 !== r > 0) { const t = p / (p - r); a += x + (ax === 0 ? t : 0); b += y + (ax === 1 ? t : 0); c += z + (ax === 2 ? t : 0); q++; } };
    e(v0, v1, 0, 0, 0, 0); e(v2, v3, 0, 0, 1, 0); e(v4, v5, 0, 1, 0, 0); e(v6, v7, 0, 1, 1, 0); e(v0, v4, 0, 0, 0, 1); e(v1, v5, 1, 0, 0, 1); e(v2, v6, 0, 0, 1, 1); e(v3, v7, 1, 0, 1, 1); e(v0, v2, 0, 0, 0, 2); e(v1, v3, 1, 0, 0, 2); e(v4, v6, 0, 1, 0, 2); e(v5, v7, 1, 1, 0, 2);
    const x = (X + a / q) * CELL - EX, y = (J + b / q) * CELL + FLOOR, z = (Z + c / q) * CELL - EZ; if (n * 3 + 3 > P.length) { const big = (T, w) => { const B = new w(T.length * 2); B.set(T); return B; }; P = big(P, Float32Array); N = big(N, Float32Array); A = big(A, Float32Array); I = big(I, Uint32Array); }
    ground.slope(Math.max(.9 - EX, Math.min(EX - .9, x)), y, Math.max(.9 - EZ, Math.min(EZ - .9, z)), g); P[n * 3] = x; P[n * 3 + 1] = y; P[n * 3 + 2] = z; N[n * 3] = g.x; N[n * 3 + 1] = g.y; N[n * 3 + 2] = g.z; A[n] = open(ground, x, y, z, g); slot[i + S * (k + S * j)] = n++;
  }
  // Squares that lie wholly in fine blocks are left out: the fine ones are drawn there
  const B = ground.block, fine = (X, J, Z) => B[(X >> 2) + BX * ((Z >> 2) + BZ * (J >> 2))] >= 0;
  const quad = (a, b, c, e, flip) => { if (a < 0 || b < 0 || c < 0 || e < 0) return; if (!flip) { I[m++] = a; I[m++] = c; I[m++] = b; I[m++] = b; I[m++] = c; I[m++] = e; } else { I[m++] = a; I[m++] = b; I[m++] = c; I[m++] = b; I[m++] = e; I[m++] = c; } };
  for (let j = 1; j < S; j++) for (let k = 1; k < S; k++) for (let i = 1; i < S; i++) { const X = x0 + i, J = y0 + j, Z = z0 + k; if (X >= NX - 1 || J >= NY - 1 || Z >= NZ - 1) continue; const o = X + NX * (Z + NZ * J), v = d[o] > 0, c = i + S * (k + S * j);
    const f = fine(X, J, Z); if (v !== d[o + 1] > 0 && !(f && fine(X, J - 1, Z) && fine(X, J, Z - 1) && fine(X, J - 1, Z - 1))) quad(slot[c], slot[c - S * S], slot[c - S], slot[c - S - S * S], !v); if (v !== d[o + Y] > 0 && !(f && fine(X, J, Z - 1) && fine(X - 1, J, Z) && fine(X - 1, J, Z - 1))) quad(slot[c], slot[c - S], slot[c - 1], slot[c - 1 - S], !v); if (v !== d[o + NX] > 0 && !(f && fine(X - 1, J, Z) && fine(X, J - 1, Z) && fine(X - 1, J - 1, Z))) quad(slot[c], slot[c - 1], slot[c - S * S], slot[c - 1 - S * S], !v); }
  return m ? { position: P.slice(0, n * 3), normal: N.slice(0, n * 3), ao: A.slice(0, n), index: n < 65536 ? new Uint16Array(I.subarray(0, m)) : I.slice(0, m) } : null;
}

// A fine block as triangles, the same way. It reaches one square over its edge, which hides the seam to the coarse ground
const FS = FN - 1, place = new Int32Array(FS ** 3), h = { x: 0, y: 0, z: 0 };
export function meshFine(ground, id) {
  const f = ground.fine[id], d = f.d, Y = FN * FN, big = (T, w) => { const B = new w(T.length * 2); B.set(T); return B; }; let n = 0, m = 0;
  for (let j = 0, c = 0; j < FS; j++) for (let k = 0; k < FS; k++) for (let i = 0; i < FS; i++, c++) {
    const o = i + FN * (k + FN * j), v0 = d[o] > 0, v1 = d[o + 1] > 0, v2 = d[o + FN] > 0, v3 = d[o + FN + 1] > 0, v4 = d[o + Y] > 0, v5 = d[o + Y + 1] > 0, v6 = d[o + Y + FN] > 0, v7 = d[o + Y + FN + 1] > 0, s = v0 + v1 + v2 + v3 + v4 + v5 + v6 + v7; place[c] = -1; if (s === 0 || s === 8) continue; let a = 0, b = 0, e = 0, q = 0;
    for (let w = 0; w < 4; w++) { const A = w & 1, C = w >> 1; let p = d[o + A * FN + C * Y], r = d[o + 1 + A * FN + C * Y]; if (p > 0 !== r > 0) { a += p / (p - r); e += A; b += C; q++; } p = d[o + A + C * FN]; r = d[o + A + C * FN + Y]; if (p > 0 !== r > 0) { a += A; e += C; b += p / (p - r); q++; } p = d[o + A + C * Y]; r = d[o + A + C * Y + FN]; if (p > 0 !== r > 0) { a += A; b += C; e += p / (p - r); q++; } }
    if (n * 3 + 3 > P.length) { P = big(P, Float32Array); N = big(N, Float32Array); A = big(A, Float32Array); I = big(I, Uint32Array); }
    const x = f.x + (i - 1 + a / q) * FINE, y = f.y + (j - 1 + b / q) * FINE, z = f.z + (k - 1 + e / q) * FINE; ground.slope(x, y, z, h, .032); P[n * 3] = x; P[n * 3 + 1] = y; P[n * 3 + 2] = z; N[n * 3] = h.x; N[n * 3 + 1] = h.y; N[n * 3 + 2] = h.z;
    // Small hollows are darker too: how much ground stands round this point, a hand away
    let free = 0; for (const [u, w] of NEAR) { const X = x + h.x * .09 + u * .12, Z = z + h.z * .09 + w * .12; if (ground.at(X, y + h.y * .09 + .03, Z) > 0) free++; } A[n] = open(ground, x, y, z, h) * (.3 + .7 * free / 6); place[c] = n++;
  }
  const quad = (a, b, c, e, flip) => { if (a < 0 || b < 0 || c < 0 || e < 0) return; if (!flip) { I[m++] = a; I[m++] = c; I[m++] = b; I[m++] = b; I[m++] = c; I[m++] = e; } else { I[m++] = a; I[m++] = b; I[m++] = c; I[m++] = b; I[m++] = e; I[m++] = c; } };
  for (let j = 1; j < FS; j++) for (let k = 1; k < FS; k++) for (let i = 1; i < FS; i++) { const o = i + FN * (k + FN * j), v = d[o] > 0, c = i + FS * (k + FS * j), W = FS * FS; if (v !== d[o + 1] > 0) quad(place[c], place[c - W], place[c - FS], place[c - FS - W], !v); if (v !== d[o + Y] > 0) quad(place[c], place[c - FS], place[c - 1], place[c - 1 - FS], !v); if (v !== d[o + FN] > 0) quad(place[c], place[c - 1], place[c - W], place[c - 1 - W], !v); }
  return m ? { position: P.slice(0, n * 3), normal: N.slice(0, n * 3), ao: A.slice(0, n), index: new Uint16Array(I.subarray(0, m)) } : null;
}
const NEAR = Array.from({ length: 6 }, (_, i) => [Math.cos(i * 1.047), Math.sin(i * 1.047)]);
