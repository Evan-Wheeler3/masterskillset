// The ground you can dig anywhere: a block of distances to the surface, in metres (above 0 is air), that tools carve balls out of.
// Nothing here draws. Each carve is remembered as four numbers, so a saved game is the list of carves, played again.
export const CELL = .4, NX = 104, NZ = 104, NY = 440, TOP = 2.4, CHUNK = 16, EDGE = NX * CELL / 2, UNIT = 1 / 80, FLOOR = TOP - NY * CELL;   // 41.6 m wide, 176 m deep
export const CORE = { y: -160, r: 8.5 };
export const noise3 = (x, y, z) => Math.sin(x * 1.7 + Math.sin(z * 1.3) * 1.2) * Math.sin(y * 2.1 + z * .7) * .5 + Math.sin(x * 4.3 - z * 3.1 + y * 2.7) * .28 + Math.sin(z * 6.1 + x * 5.3 - y * 4.9) * .16;
export const hill = (x, z) => .22 * Math.sin(x * .17 + 1) * Math.cos(z * .14) + .1 * Math.sin(x * .41 - z * .33) - .15;
const clampByte = v => v > 127 ? 127 : v < -127 ? -127 : v;
export class Ground {
  constructor() { this.d = new Int8Array(NX * NY * NZ); this.cuts = []; this.dirty = new Set(); this.fill(); }
  fill() {
    const d = this.d; d.fill(-127); this.cuts = []; for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) { const h = hill(i * CELL - EDGE, k * CELL - EDGE); for (let j = NY - 1; j > NY - 12; j--) d[i + NX * (k + NZ * j)] = clampByte((FLOOR + j * CELL - h) / UNIT); }
    for (let j = 0; j < 60; j++) for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) { const x = i * CELL - EDGE, y = FLOOR + j * CELL, z = k * CELL - EDGE, v = CORE.r - Math.hypot(x, y - CORE.y, z) + noise3(x * .6, y * .6, z * .6) * 1.1; if (v > -1.6) d[i + NX * (k + NZ * j)] = clampByte(v / UNIT); }
  }
  // Distance to the surface at any point, smooth between the corners
  at(x, y, z) {
    let u = (x + EDGE) / CELL, v = (y - FLOOR) / CELL, w = (z + EDGE) / CELL; if (v >= NY - 1) return y - hill(x, z); if (u < 0 || w < 0 || u >= NX - 1 || w >= NZ - 1) return y - hill(x, z) > 0 ? y - hill(x, z) : -1.6; if (v < 0) return -1.6;
    const i = u | 0, j = v | 0, k = w | 0, d = this.d, o = i + NX * (k + NZ * j), X = NX, Y = NX * NZ; u -= i; v -= j; w -= k; const a = d[o] + (d[o + 1] - d[o]) * u, b = d[o + X] + (d[o + X + 1] - d[o + X]) * u, e = d[o + Y] + (d[o + Y + 1] - d[o + Y]) * u, f = d[o + Y + X] + (d[o + Y + X + 1] - d[o + Y + X]) * u, p = a + (b - a) * w; return (p + (e + (f - e) * w - p) * v) * UNIT;
  }
  slope(x, y, z, out) { const e = .2; out.x = this.at(x + e, y, z) - this.at(x - e, y, z); out.y = this.at(x, y + e, z) - this.at(x, y - e, z); out.z = this.at(x, y, z + e) - this.at(x, y, z - e); const l = Math.hypot(out.x, out.y, out.z) || 1; out.x /= l; out.y /= l; out.z /= l; return out; }
  // Takes a ball out. Returns how many cubic metres of ground came off
  carve(x, y, z, r, keep = true) {
    x = Math.round(x * 100) / 100; y = Math.round(y * 100) / 100; z = Math.round(z * 100) / 100; r = Math.round(r * 100) / 100; if (keep) this.cuts.push(x, y, z, r);
    const R = r + .9, a = [x + EDGE, y - FLOOR, z + EDGE], lo = a.map(v => Math.max(2, Math.ceil((v - R) / CELL))), hi = a.map((v, i) => Math.min([NX, NY, NZ][i] - 3, Math.floor((v + R) / CELL))); let gone = 0; const d = this.d, rough = Math.min(.16, r * .22);
    for (let j = lo[1]; j <= hi[1]; j++) for (let k = lo[2]; k <= hi[2]; k++) for (let i = lo[0]; i <= hi[0]; i++) { const o = i + NX * (k + NZ * j), was = d[o], X = i * CELL - EDGE, Y = FLOOR + j * CELL, Z = k * CELL - EDGE, ball = r - Math.sqrt((X - x) ** 2 + (Y - y) ** 2 + (Z - z) ** 2); if (was >= 127 || ball + rough < was * UNIT - 1e-6) continue; const v = clampByte((ball + noise3(X * 1.9, Y * 1.9, Z * 1.9) * rough) / UNIT); if (v > was) { gone += (Math.min(16, v) - Math.min(16, was)) * (was < 16 && v > -16 ? 1 : 0) / 32 * (was < -16 ? (v + 16) / Math.max(1, v - was) : 1); d[o] = v; } }
    for (let j = lo[1] - 1 >> 4; j <= hi[1] + 1 >> 4; j++) for (let k = lo[2] - 1 >> 4; k <= hi[2] + 1 >> 4; k++) for (let i = lo[0] - 1 >> 4; i <= hi[0] + 1 >> 4; i++) this.dirty.add(i + 64 * (k + 64 * j)); return Math.max(0, gone) * CELL ** 3;
  }
  replay(list) { for (let i = 0; i < list.length; i += 4) this.carve(list[i], list[i + 1], list[i + 2], list[i + 3]); }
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
    const x = (X + a / q) * CELL - EDGE, y = (J + b / q) * CELL + FLOOR, z = (Z + c / q) * CELL - EDGE; if (n * 3 + 3 > P.length) { const big = (T, w) => { const B = new w(T.length * 2); B.set(T); return B; }; P = big(P, Float32Array); N = big(N, Float32Array); A = big(A, Float32Array); I = big(I, Uint32Array); }
    ground.slope(x, y, z, g); P[n * 3] = x; P[n * 3 + 1] = y; P[n * 3 + 2] = z; N[n * 3] = g.x; N[n * 3 + 1] = g.y; N[n * 3 + 2] = g.z; A[n] = open(ground, x, y, z, g); slot[i + S * (k + S * j)] = n++;
  }
  const quad = (a, b, c, e, flip) => { if (a < 0 || b < 0 || c < 0 || e < 0) return; if (!flip) { I[m++] = a; I[m++] = c; I[m++] = b; I[m++] = b; I[m++] = c; I[m++] = e; } else { I[m++] = a; I[m++] = b; I[m++] = c; I[m++] = b; I[m++] = e; I[m++] = c; } };
  for (let j = 1; j < S; j++) for (let k = 1; k < S; k++) for (let i = 1; i < S; i++) { const X = x0 + i, J = y0 + j, Z = z0 + k; if (X >= NX - 1 || J >= NY - 1 || Z >= NZ - 1) continue; const o = X + NX * (Z + NZ * J), v = d[o] > 0, c = i + S * (k + S * j);
    if (v !== d[o + 1] > 0) quad(slot[c], slot[c - S * S], slot[c - S], slot[c - S - S * S], !v); if (v !== d[o + Y] > 0) quad(slot[c], slot[c - S], slot[c - 1], slot[c - 1 - S], !v); if (v !== d[o + NX] > 0) quad(slot[c], slot[c - 1], slot[c - S * S], slot[c - 1 - S * S], !v); }
  return m ? { position: P.slice(0, n * 3), normal: N.slice(0, n * 3), ao: A.slice(0, n), index: n < 65536 ? new Uint16Array(I.subarray(0, m)) : I.slice(0, m) } : null;
}
