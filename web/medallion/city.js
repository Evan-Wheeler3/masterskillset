// The city as plain data: where the roads run, what stands between them. No graphics, so the rules and the tests can use it.
// x grows east, z grows south, metres, from 7th Ave and 47th St. Roads, widths, lanes, missing stretches, Broadway and buildings are real (manhattan.json, made by tools/city_data.py).
// Avenue i and street j are numbered outwards from there. Tile i,j is the block south-east of their crossing. Past the edge of the data, plain blocks are invented as scenery.
export const I0 = -4, I1 = 8, J0 = -12, J1 = 33, PARK = 2.5; const X0 = -2400, Z0 = -2000, CELLS = 2600, GRID = 2;
export const AVES = { '-4': '11th Ave', '-3': '10th Ave', '-2': '9th Ave', '-1': '8th Ave', 0: '7th Ave', 1: '6th Ave', 2: '5th Ave', 3: 'Madison Ave', 4: 'Park Ave', 5: 'Lexington Ave', 6: '3rd Ave', 7: '2nd Ave', 8: '1st Ave' };
export const clampI = i => Math.max(I0, Math.min(I1, i)), clampJ = j => Math.max(J0, Math.min(J1, j));
let AV = [], SV = [], book = {}; const cellI = new Int16Array(CELLS), cellJ = new Int16Array(CELLS), BW = new Float32Array(CELLS * 4), store = new Map();
// A road: at is its middle, half its half width kerb to kerb, dir 1 south or east, -1 north or west, 0 both ways, row from the middle to the houses, mid the island down the middle
function road([at, half, dir, lanes, row, mid, open]) {
  const side = (dir ? 2 * half : half - mid / 2) - (dir ? 2 : 1) * PARK, n = Math.max(1, Math.min(dir ? lanes : Math.round(lanes / 2), Math.floor(side / 2.75))), w = side / n; return { at, half, dir, row, mid, open, n, w };
}
// The lanes of a road, as offsets from its middle. People drive on the right
const fill = (r, street) => { r.lanes = []; for (const d of r.dir ? [r.dir] : [1, -1]) for (let k = 0; k < r.n; k++) { const right = street ? d : -d; r.lanes.push(r.dir ? { off: -r.half + PARK + (k + .5) * r.w, dir: d } : { off: right * (r.mid / 2 + (k + .5) * r.w), dir: d }); } return r; };
const EDGE_A = (n, at) => fill(road([at, 10, n % 2 ? -1 : 1, 3, 15, 0, '']), false), EDGE_S = (n, at) => fill(road([at, 5, n % 2 ? -1 : 1, 1, 9, 0, '']), true), past = new Map();
export const ave = i => { if (i >= I0 && i <= I1) return AV[i - I0]; const k = 'a' + i; if (!past.has(k)) past.set(k, EDGE_A(i, i < I0 ? AV[0].at - (I0 - i) * 274 : AV.at(-1).at + (i - I1) * 274)); return past.get(k); };
export const street = j => { if (j >= J0 && j <= J1) return SV[j - J0]; const k = 's' + j; if (!past.has(k)) past.set(k, EDGE_S(j, j < J0 ? SV[0].at - (J0 - j) * 80 : SV.at(-1).at + (j - J1) * 80)); return past.get(k); };
export const ax = i => ave(i).at, sz = j => street(j).at, aveDir = i => ave(i).dir, stDir = j => street(j).dir, aLen = j => sz(j + 1) - sz(j), sLen = i => ax(i + 1) - ax(i);
const cell = v => Math.max(0, Math.min(CELLS - 1, Math.floor(v))), pick = (t, at, v, v0) => { let n = t[cell((v - v0) / GRID)]; while (at(n + 1) <= v) n++; while (at(n) > v) n--; return n; };
export const colOf = x => pick(cellI, ax, x, X0), rowOf = z => pick(cellJ, sz, z, Z0);
// Can you drive between two crossings? Avenue i from street j to j + 1, or street j from avenue i to i + 1
export const openA = (i, j) => i < I0 || i > I1 || j < J0 || j >= J1 ? false : AV[i - I0].open[j - J0] === '1', openS = (i, j) => j < J0 || j > J1 || i < I0 || i >= I1 ? false : SV[j - J0].open[i - I0] === '1';
// Broadway, which ignores the grid: where its middle is at this z, or null where it is closed to cars
export function broadway(z) { const n = cell((z - Z0) / GRID) * 4, half = BW[n + 1]; return half ? { x: BW[n] + (z - Z0 - (n / 4 + .5) * GRID) * BW[n + 2], half, slope: BW[n + 2] } : null; }
export const onBroadway = (x, z, more = 0) => { const b = broadway(z); return !!b && Math.abs(x - b.x) / Math.hypot(1, b.slope) < b.half + more; };
export function real(data) {
  AV = data.aves.map(r => fill(road(r), false)); SV = data.streets.map(r => fill(road(r), true)); book = data.blocks; past.clear(); store.clear(); bare.clear(); BW.fill(0);
  for (let n = 0, i = I0 - 6, j = J0 - 20; n < CELLS; n++) { const x = X0 + n * GRID, z = Z0 + n * GRID; while (ax(i + 1) <= x) i++; while (sz(j + 1) <= z) j++; cellI[n] = i; cellJ[n] = j; }
  for (const [half, ...v] of data.broadway) for (let k = 0; k + 3 < v.length; k += 2) { let [xa, za, xb, zb] = v.slice(k, k + 4); if (zb < za) [xa, za, xb, zb] = [xb, zb, xa, za]; const s = (xb - xa) / (zb - za); for (let n = cell((za - Z0) / GRID); n <= cell((zb - Z0) / GRID); n++) BW.set([xa + (Z0 + (n + .5) * GRID - za) * s, half, s, 0], n * 4); }
}
// For the shader: every 2 m, which road is nearest and what it looks like
export function tables() {
  const row = (at, of, v0) => { const a = new Float32Array(CELLS * 4), b = new Float32Array(CELLS * 4); for (let n = 0; n < CELLS; n++) { const v = v0 + (n + .5) * GRID, c = of(v), r = v - at(c).at < at(c + 1).at - v ? at(c) : at(c + 1); a.set([r.at, r.half, r.w, r.n], n * 4); b.set([r.dir, r.mid, 0, 0], n * 4); } return [a, b]; }, [xa, xb] = row(ave, colOf, X0), [za, zb] = row(street, rowOf, Z0), all = new Float32Array(CELLS * 20); [xa, xb, za, zb, BW].forEach((t, k) => all.set(t, k * CELLS * 4)); return { data: all, w: CELLS, h: 5, x0: X0, z0: Z0, step: GRID };
}
const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
export const streetName = (j, i = 0) => `${i >= 2 ? 'E' : 'W'} ${nth(47 - j)} St`, corner = (i, j) => `${nth(47 - j)} & ${(AVES[i] || '').replace(' Ave', '')}`;
export const random = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const hash = (i, j, k = 0) => Math.imul(i + 91, 73856093) ^ Math.imul(j + 173, 19349663) ^ Math.imul(k + 7, 83492791);

// A block with hardly a house on it is a square or a park
const bare = new Map(), open_ = (i, j) => { const k = `${i},${j}`; if (!bare.has(k)) { const b = block(i, j); let sum = 0; for (const [, , ...v] of book[k] || []) { let s = 0; for (let n = 0; n < v.length; n += 2) { const m = (n + 2) % v.length; s += v[n] * v[m + 1] - v[m] * v[n + 1]; } sum += Math.abs(s) / 200; } bare.set(k, sum < .14 * (b.lx1 - b.lx0) * (b.lz1 - b.lz0)); } return bare.get(k); };
// What kind of place a block is
export function area(i, j) {
  if (j < J0) return i >= -1 && i <= 1 ? 'park' : 'uptown'; if (i >= I0 && i < I1 && j < J1 && open_(i, j)) return 'park';
  if ((i === 0 || i === -1) && j >= -3 && j <= 4) return 'lights';                 // around Times Square
  if (i >= 0 && i <= 5 && j <= 11) return 'midtown'; if (j >= 18) return 'village'; return i < -1 ? 'west' : 'mixed';
}
// The ground a block covers, inside the kerb (walk) and inside the building line (lot)
export const block = (i, j) => { const a = ave(i), b = ave(i + 1), c = street(j), d = street(j + 1); return { x0: a.at + a.half, x1: b.at - b.half, z0: c.at + c.half, z1: d.at - d.half, lx0: a.at + a.row, lx1: b.at - b.row, lz0: c.at + c.row, lz1: d.at - d.row }; };
// Building kinds: 0 brick walk-up, 1 glass tower, 2 limestone, 3 dark brick loft, 4 concrete office
const PLAN = {
  lights: { w: [18, 34], h: [28, 150], kinds: [1, 2, 4, 1], low: .15 }, midtown: { w: [20, 42], h: [45, 210], kinds: [1, 2, 4, 2, 1], low: .12 }, mixed: { w: [9, 24], h: [16, 75], kinds: [0, 2, 3, 0, 4], low: .45 },
  village: { w: [7, 15], h: [13, 27], kinds: [0, 3, 0, 2], low: .8 }, west: { w: [8, 26], h: [13, 55], kinds: [0, 3, 0, 4], low: .6 }, uptown: { w: [10, 22], h: [18, 60], kinds: [2, 0, 2], low: .4 },
};
// What a building is made of is not in the data, so it is guessed from its height and its year
function known(i, j, list) {
  const b = block(i, j), place = area(i, j), rnd = random(hash(i, j)), D = b.lz1 - b.lz0; return list.map(([h10, year, ...v]) => {
    const pts = [], o = []; for (let n = 0; n < v.length; n += 2) { pts.push([v[n] / 10, v[n + 1] / 10]); o.push([b.lx0 + v[n] / 10, b.lz0 + v[n + 1] / 10]); } let turn = 0, face = null, wide = 2.5; for (let n = 0; n < o.length; n++) { const a = o[n], c = o[(n + 1) % o.length]; turn += a[0] * c[1] - c[0] * a[1]; } if (turn < 0) o.reverse();
    for (let n = 0; n < pts.length; n++) { const a = pts[n], c = pts[(n + 1) % pts.length]; for (const [z, f] of [[0, -1], [D, 1]]) if (Math.abs(a[1] - z) < .9 && Math.abs(c[1] - z) < .9 && Math.abs(a[0] - c[0]) > wide) { wide = Math.abs(a[0] - c[0]); face = [b.lx0 + Math.min(a[0], c[0]), b.lx0 + Math.max(a[0], c[0]), b.lz0 + z, f]; } }
    const h = h10 / 10, q = rnd(), old = year && year < 1946, xs = o.map(p => p[0]), zs = o.map(p => p[1]), full = Math.abs(turn) / 2 / ((Math.max(...xs) - Math.min(...xs)) * (Math.max(...zs) - Math.min(...zs)) || 1);
    const kind = h < 26 ? (old || q < .6 ? (q < .62 ? 0 : q < .85 ? 3 : 2) : 4) : old ? (place === 'mixed' || place === 'village' ? (q < .5 ? 3 : q < .75 ? 0 : 2) : q < .7 ? 2 : 3) : year > 1975 || h > 110 ? (q < .7 ? 1 : 4) : q < .5 ? 4 : q < .8 ? 1 : 2;
    return { outline: o, h, kind, seed: rnd(), front: face ? face[3] : 1, face, steps: old && h > 62 && full > .82 && o.length < 12 ? 2 : old && h > 44 && full > .82 ? 1 : 0 };
  });
}
// Is there a wall here? along 0: on the line x = at, 1: on the line z = at
export const built = (list, along, at, v) => list.some(l => l.h > 12 && l.outline.some((a, n) => { const b = l.outline[(n + 1) % l.outline.length], u = along; return Math.abs(a[u] - at) < 1 && Math.abs(b[u] - at) < 1 && Math.min(a[1 - u], b[1 - u]) <= v && Math.max(a[1 - u], b[1 - u]) >= v; }));
export function lots(i, j) { const k = i * 1000 + j; if (!store.has(k)) { if (store.size > 260) store.delete(store.keys().next().value); store.set(k, houses(i, j)); } return store.get(k); }
function houses(i, j) {
  const true_ = book[`${i},${j}`]; if (true_) return known(i, j, true_); if (i >= I0 && i < I1 && j >= J0 && j < J1) return [];
  const kind = area(i, j), P = PLAN[kind], b = block(i, j), rnd = random(hash(i, j)), out = []; if (!P) return out; const mid = (b.lz0 + b.lz1) / 2;
  for (const row of [0, 1]) for (let x = b.lx0; x < b.lx1 - 1;) {
    let w = P.w[0] + rnd() * (P.w[1] - P.w[0]); const left = b.lx1 - x, end = x === b.lx0 || left - w < P.w[0]; if (left - w < P.w[0]) w = left; if (end) w = Math.min(left, w * 1.1); const big = rnd() > P.low, t = rnd() ** 1.8, h = P.h[0] + (big ? t : t * .15) * (P.h[1] - P.h[0]);
    const k = P.kinds[rnd() * P.kinds.length | 0], back = h > 40 || end ? 0 : rnd() * 5, z0 = row ? mid + back : b.lz0, z1 = row ? b.lz1 : mid - back;
    out.push({ outline: [[x, z0], [x + w, z0], [x + w, z1], [x, z1]], h: k ? h : Math.min(h, 34), kind: k, seed: rnd(), front: row ? 1 : -1, face: [x, x + w, row ? z1 : z0], steps: k === 1 ? (rnd() < .3 ? 1 : 0) : h > 60 ? 2 : h > 42 ? 1 : 0 }); x += w;
  }
  return out;
}

// ---- Traffic lights: avenues and streets take turns, and green moves along the avenue. The shader in looks.js uses the same sums
export const CYCLE = 24, lightAt = (i, j, t) => { const p = (((t - j * (aveDir(i) || 1) * 5.5 - i * 3) % CYCLE) + CYCLE) % CYCLE; return { ave: p < 12 ? 0 : p < 14 ? 1 : 2, st: p < 15 ? 2 : p < 21 ? 0 : p < 23 ? 1 : 2 }; };   // 0 green, 1 yellow, 2 red
// Houses near a spot, with a box round each so that most can be skipped
function around(x, z, r, each) { const i = colOf(x), j = rowOf(z); for (const I of [i - 1, i, i + 1]) for (const J of [j - 1, j, j + 1]) { if (I !== i && (I < i ? x - ax(i) > r + 24 : ax(I) - x > r + 24) || J !== j && (J < j ? z - sz(j) > r + 24 : sz(J) - z > r + 24)) continue; for (const l of lots(I, J)) { const b = l.box ||= [Math.min(...l.outline.map(p => p[0])), Math.max(...l.outline.map(p => p[0])), Math.min(...l.outline.map(p => p[1])), Math.max(...l.outline.map(p => p[1]))]; if (x > b[0] - r && x < b[1] + r && z > b[2] - r && z < b[3] + r) each(l); } } }
const within = (o, x, z) => { let c = false; for (let n = 0, m = o.length - 1; n < o.length; m = n++) if (o[n][1] > z !== o[m][1] > z && x < (o[m][0] - o[n][0]) * (z - o[n][1]) / (o[m][1] - o[n][1]) + o[n][0]) c = !c; return c; };
export const inHouse = (x, z) => { let hit = false; around(x, z, 0, l => { hit ||= within(l.outline, x, z); }); return hit; };
// Keeps a round thing out of buildings and on the map. Returns which way it was pushed, or null
export function wall(p, r) {
  let n = null; const edge = (k, v, s) => { if ((p[k] - v) * s < 0) { p[k] = v; n = { x: k === 'x' ? s : 0, z: k === 'z' ? s : 0 }; } };
  for (let go = 0; go < 3; go++) { let moved = false; around(p.x, p.z, r, l => { const o = l.outline, inside = within(o, p.x, p.z); let best = 1e9, bx, bz, mx, mz; for (let k = 0; k < o.length; k++) { const a = o[k], b = o[(k + 1) % o.length], ex = b[0] - a[0], ez = b[1] - a[1], t = Math.max(0, Math.min(1, ((p.x - a[0]) * ex + (p.z - a[1]) * ez) / (ex * ex + ez * ez || 1))), qx = a[0] + ex * t, qz = a[1] + ez * t, d = Math.hypot(p.x - qx, p.z - qz); if (d < best) { best = d; bx = qx; bz = qz; const q = Math.hypot(ex, ez) || 1; mx = ez / q; mz = -ex / q; } }
    if (!inside && best >= r) return; let nx = (p.x - bx) / (best || 1), nz = (p.z - bz) / (best || 1); if (inside) { nx = -nx; nz = -nz; } if (best < 1e-4) { nx = mx; nz = mz; } p.x = bx + nx * (r + 1e-3); p.z = bz + nz * (r + 1e-3); n = { x: nx, z: nz }; moved = true; }); if (!moved) break; }
  edge('x', ax(I0) - 9, 1); edge('x', ax(I1) + 9, -1); edge('z', sz(J0) - 5, 1); edge('z', sz(J1) + 7, -1); return n;
}
// Is this spot on a pavement? A closed stretch of road counts as one, and so does the island in Park Ave
export function onWalk(x, z) { if (onBroadway(x, z)) return false; const i = colOf(x), j = rowOf(z), a = x - ax(i) < ax(i + 1) - x ? i : i + 1, s = z - sz(j) < sz(j + 1) - z ? j : j + 1, A = ave(a), S = street(s), da = Math.abs(x - A.at), inA = da < A.half, inS = Math.abs(z - S.at) < S.half; if (inS && (inA || openS(i, s))) return false; if (inA && openA(a, j)) return A.mid > 0 && da < A.mid / 2 && z > sz(j) + 14 && z < sz(j + 1) - 14; return true; }

// ---- Directions. A place is on a street: { i, j, along: 'ave' | 'st', at } where at is metres from the corner (i, j) towards the next one
export const spot = (p, side = 0) => p.along === 'ave' ? { x: ax(p.i) + side * ave(p.i).half, z: sz(p.j) + p.at } : { x: ax(p.i) + p.at, z: sz(p.j) + side * street(p.j).half };
// The nearest stretch of road that is open
export function nearest(x, z) {
  x = Math.max(ax(I0), Math.min(ax(I1), x)); z = Math.max(sz(J0), Math.min(sz(J1), z)); const ci = Math.min(I1 - 1, colOf(x)), cj = Math.min(J1 - 1, rowOf(z)); let best = null, far = 1e9; const put = (d, p) => { if (d < far) { far = d; best = p; } };
  for (let w = 0; w < 9 && (!best || w < 2); w++) for (let i = ci - w; i <= ci + 1 + w; i++) for (let j = cj - w; j <= cj + 1 + w; j++) { if (openA(i, j)) { const at = Math.max(0, Math.min(aLen(j), z - sz(j))); put(Math.hypot(Math.max(0, Math.abs(x - ax(i)) - ave(i).half), z - sz(j) - at), { i, j, along: 'ave', at }); } if (openS(i, j)) { const at = Math.max(0, Math.min(sLen(i), x - ax(i))); put(Math.hypot(x - ax(i) - at, Math.max(0, Math.abs(z - sz(j)) - street(j).half)) + .01, { i, j, along: 'st', at }); } }
  return best;
}
// The quickest way that follows the one-way signs. hx, hz: the way the car points, because turning round costs time. Returns corners to drive through, then the place
export function route(x, z, hx, hz, to) {
  const from = nearest(x, z), key = (i, j) => (i - I0) * 100 + j - J0, best = new Map(), open = [], ends = p => p.along === 'ave' ? [[p.i, p.j], [p.i, p.j + 1]] : [[p.i, p.j], [p.i + 1, p.j]], put = (i, j, c, via) => { const k = key(i, j); if (c < (best.get(k)?.c ?? 1e9)) { best.set(k, { c, i, j, via }); open.push([c, k]); } };
  const wrong = (p, n) => (p.along === 'ave' ? aveDir(p.i) : stDir(p.j)) === -n, goal = spot(to);
  if (from.along === to.along && from.i === to.i && from.j === to.j) return [goal];
  for (const [n, [i, j]] of ends(from).entries()) { const dx = ax(i) - x, dz = sz(j) - z, ahead = dx * hx + dz * hz; put(i, j, Math.hypot(dx, dz) + (ahead < 0 ? 130 : 0) + (wrong(from, n ? 1 : -1) ? 300 : 0), null); }
  while (open.length) { let o = 0; for (let n = 1; n < open.length; n++) if (open[n][0] < open[o][0]) o = n; const [c, k] = open[o]; open[o] = open[open.length - 1]; open.pop(); const n = best.get(k); if (c > n.c) continue; const { i, j } = n, a = aveDir(i), s = stDir(j), via = k; for (const [di, dj, ok, can] of [[0, 1, a >= 0, openA(i, j)], [0, -1, a <= 0, openA(i, j - 1)], [1, 0, s >= 0, openS(i, j)], [-1, 0, s <= 0, openS(i - 1, j)]]) { if (!can) continue; const I = i + di, J = j + dj, len = Math.abs(ax(I) - ax(i)) + Math.abs(sz(J) - sz(j)), last = n.via == null ? null : best.get(n.via), turn = last && (last.i === i) !== (di === 0) ? 14 : 0; put(I, J, c + len + turn + (ok ? 0 : len * 6 + 200), via); } }
  const e = ends(to).map(([i, j], n) => ({ n: best.get(key(i, j)), c: (best.get(key(i, j))?.c ?? 1e9) + Math.hypot(ax(i) - goal.x, sz(j) - goal.z) + (wrong(to, n ? -1 : 1) ? 500 : 0) })).sort((a, b) => a.c - b.c)[0].n, path = [goal]; for (let n = e; n; n = n.via == null ? null : best.get(n.via)) path.unshift({ x: ax(n.i), z: sz(n.j), i: n.i, j: n.j }); return path;
}
export const pathLength = (x, z, path) => { let d = 0; for (const p of path) { d += Math.hypot(p.x - x, p.z - z); x = p.x; z = p.z; } return d; };
