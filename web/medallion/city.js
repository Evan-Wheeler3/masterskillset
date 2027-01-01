// The city as plain data: where streets run, what stands on each block. No graphics, so the rules and the tests can use it.
// x grows east, z grows south, metres. A tile is one block and is made from its own number, so it is always the same when you come back.
// lots() is the one place that knows buildings. With real() it uses true outlines and heights (manhattan.json, from tools/city_data.py) and invents only the blocks that file does not have.
export const AX = 274, SZ = 80, AVE = 10, ST = 6.2, WALK_A = 5.5, WALK_S = 3.8, I0 = -4, I1 = 8, J0 = -12, J1 = 33;   // spacing, half road widths, pavement widths, map limits
export const AVES = { '-4': '11th Ave', '-3': '10th Ave', '-2': '9th Ave', '-1': '8th Ave', 0: '7th Ave', 1: '6th Ave', 2: '5th Ave', 3: 'Madison Ave', 4: 'Park Ave', 5: 'Lexington Ave', 6: '3rd Ave', 7: '2nd Ave', 8: '1st Ave' };
const DIR = { '-4': 1, '-3': -1, '-2': 1, '-1': -1, 0: 1, 1: -1, 2: 1, 3: -1, 4: 1, 5: 1, 6: -1, 7: 1, 8: -1 };   // which way each avenue runs: 1 is downtown
export const aveDir = i => DIR[i] ?? 1, stDir = j => (47 - j) % 2 === 0 ? 1 : -1, clampI = i => Math.max(I0, Math.min(I1, i)), clampJ = j => Math.max(J0, Math.min(J1, j));
const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
export const streetName = (j, i = 0) => `${i >= 2 ? 'E' : 'W'} ${nth(47 - j)} St`, corner = (i, j) => `${nth(47 - j)} & ${(AVES[i] || '').replace(' Ave', '')}`;
export const random = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const hash = (i, j, k = 0) => Math.imul(i + 91, 73856093) ^ Math.imul(j + 173, 19349663) ^ Math.imul(k + 7, 83492791);

// What kind of place a block is
export function area(i, j) {
  if (j < J0) return i >= -1 && i <= 1 ? 'park' : 'uptown';
  if ((i === 0 || i === -1) && j >= -3 && j <= 4) return 'lights';                 // around Times Square
  if (i >= 0 && i <= 5 && j <= 9) return 'midtown'; if (j >= 18) return 'village'; return i < -1 ? 'west' : 'mixed';
}
// The ground a block covers, inside the kerb (walk) and inside the building line (lot)
export const block = (i, j) => ({ x0: i * AX + AVE, x1: (i + 1) * AX - AVE, z0: j * SZ + ST, z1: (j + 1) * SZ - ST, lx0: i * AX + AVE + WALK_A, lx1: (i + 1) * AX - AVE - WALK_A, lz0: j * SZ + ST + WALK_S, lz1: (j + 1) * SZ - ST - WALK_S });
// Building kinds: 0 brick walk-up, 1 glass tower, 2 limestone, 3 dark brick loft, 4 concrete office
const PLAN = {
  lights: { w: [18, 34], h: [28, 150], kinds: [1, 2, 4, 1], low: .15 }, midtown: { w: [20, 42], h: [45, 210], kinds: [1, 2, 4, 2, 1], low: .12 }, mixed: { w: [9, 24], h: [16, 75], kinds: [0, 2, 3, 0, 4], low: .45 },
  village: { w: [7, 15], h: [13, 27], kinds: [0, 3, 0, 2], low: .8 }, west: { w: [8, 26], h: [13, 55], kinds: [0, 3, 0, 4], low: .6 }, uptown: { w: [10, 22], h: [18, 60], kinds: [2, 0, 2], low: .4 },
};
let book = null; export const real = data => { book = data; };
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
export function lots(i, j) {
  const true_ = book?.[`${i},${j}`]; if (true_) return known(i, j, true_);
  const kind = area(i, j), P = PLAN[kind], b = block(i, j), rnd = random(hash(i, j)), out = []; if (!P) return out; const mid = (b.lz0 + b.lz1) / 2;
  for (const row of [0, 1]) for (let x = b.lx0; x < b.lx1 - 1;) {
    let w = P.w[0] + rnd() * (P.w[1] - P.w[0]); const left = b.lx1 - x, end = x === b.lx0 || left - w < P.w[0]; if (left - w < P.w[0]) w = left; if (end) w = Math.min(left, w * 1.1); const big = rnd() > P.low, t = rnd() ** 1.8, h = P.h[0] + (big ? t : t * .15) * (P.h[1] - P.h[0]);
    const k = P.kinds[rnd() * P.kinds.length | 0], back = h > 40 || end ? 0 : rnd() * 5, z0 = row ? mid + back : b.lz0, z1 = row ? b.lz1 : mid - back;
    out.push({ outline: [[x, z0], [x + w, z0], [x + w, z1], [x, z1]], h: k ? h : Math.min(h, 34), kind: k, seed: rnd(), front: row ? 1 : -1, face: [x, x + w, row ? z1 : z0], steps: k === 1 ? (rnd() < .3 ? 1 : 0) : h > 60 ? 2 : h > 42 ? 1 : 0 }); x += w;
  }
  return out;
}

// ---- Traffic lights: avenues and streets take turns, and green moves along the avenue. The shader in looks.js uses the same sums
export const CYCLE = 24, lightAt = (i, j, t) => { const p = (((t - j * aveDir(i) * 5.5 - i * 3) % CYCLE) + CYCLE) % CYCLE; return { ave: p < 12 ? 0 : p < 14 ? 1 : 2, st: p < 15 ? 2 : p < 21 ? 0 : p < 23 ? 1 : 2 }; };   // 0 green, 1 yellow, 2 red
// Keeps a round thing out of buildings. Returns how it was pushed, or null
export function wall(p, r) {
  const i = Math.floor(p.x / AX), j = Math.floor(p.z / SZ), b = block(i, j); let n = null; const edge = (k, v, s) => { if ((p[k] - v) * s < 0) { p[k] = v; n = { x: k === 'x' ? s : 0, z: k === 'z' ? s : 0 }; } };
  const cx = Math.max(b.lx0, Math.min(b.lx1, p.x)), cz = Math.max(b.lz0, Math.min(b.lz1, p.z)), dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
  if (d < r) { if (d > 1e-6) { n = { x: dx / d, z: dz / d }; p.x = cx + n.x * r; p.z = cz + n.z * r; } else { const o = [[p.x - b.lx0, -1, 0], [b.lx1 - p.x, 1, 0], [p.z - b.lz0, 0, -1], [b.lz1 - p.z, 0, 1]].sort((a, c) => a[0] - c[0])[0]; n = { x: o[1], z: o[2] }; p.x += n.x * (o[0] + r); p.z += n.z * (o[0] + r); } }
  edge('x', I0 * AX - AVE + 1, 1); edge('x', I1 * AX + AVE - 1, -1); edge('z', J0 * SZ - ST + 1, 1); edge('z', J1 * SZ + ST - 1, -1); return n;
}
// Is this spot on a pavement?
export const onWalk = (x, z) => { const b = block(Math.floor(x / AX), Math.floor(z / SZ)); return x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1; };

// ---- Directions. A place is on a street: { i, j, along: 'ave' | 'st', at } where at is metres from the corner (i, j) towards the next one
export const spot = (p, side = 0) => p.along === 'ave' ? { x: p.i * AX + side * AVE, z: p.j * SZ + p.at } : { x: p.i * AX + p.at, z: p.j * SZ + side * ST };
export function nearest(x, z) {
  const ai = clampI(Math.round(x / AX)), sj = clampJ(Math.round(z / SZ)), da = Math.abs(x - ai * AX), ds = Math.abs(z - sj * SZ);
  return da - AVE < ds - ST ? { i: ai, j: Math.max(J0, Math.min(J1 - 1, Math.floor(z / SZ))), along: 'ave', at: z - Math.max(J0, Math.min(J1 - 1, Math.floor(z / SZ))) * SZ } : { i: Math.max(I0, Math.min(I1 - 1, Math.floor(x / AX))), j: sj, along: 'st', at: x - Math.max(I0, Math.min(I1 - 1, Math.floor(x / AX))) * AX };
}
// The quickest way that follows the one-way signs. hx, hz: the way the car points, because turning round costs time. Returns corners to drive through, then the place
export function route(x, z, hx, hz, to) {
  const from = nearest(x, z), key = (i, j) => (i - I0) * 100 + j - J0, best = new Map(), open = [], ends = p => p.along === 'ave' ? [[p.i, p.j], [p.i, p.j + 1]] : [[p.i, p.j], [p.i + 1, p.j]], put = (i, j, c, via) => { const k = key(i, j); if (c < (best.get(k)?.c ?? 1e9)) { best.set(k, { c, i, j, via }); open.push([c, k]); } };
  const wrong = (p, n) => (p.along === 'ave' ? aveDir(p.i) : stDir(p.j)) !== n, goal = spot(to);
  if (from.along === to.along && from.i === to.i && from.j === to.j) return [goal];
  for (const [n, [i, j]] of ends(from).entries()) { const dx = i * AX - x, dz = j * SZ - z, ahead = dx * hx + dz * hz; put(i, j, Math.hypot(dx, dz) + (ahead < 0 ? 130 : 0) + (wrong(from, n ? 1 : -1) ? 60 : 0), null); }
  while (open.length) { let o = 0; for (let n = 1; n < open.length; n++) if (open[n][0] < open[o][0]) o = n; const [c, k] = open[o]; open[o] = open[open.length - 1]; open.pop(); const n = best.get(k); if (c > n.c) continue; const { i, j } = n, a = aveDir(i), s = stDir(j), via = k; for (const [di, dj, len, ok] of [[0, 1, SZ, a > 0], [0, -1, SZ, a < 0], [1, 0, AX, s > 0], [-1, 0, AX, s < 0]]) { const I = i + di, J = j + dj; if (I < I0 || I > I1 || J < J0 || J > J1) continue; const last = n.via == null ? null : best.get(n.via), turn = last && (last.i === i) !== (di === 0) ? 14 : 0; put(I, J, c + len + turn + (ok ? 0 : len * 2 + 30), via); } }
  const e = ends(to).map(([i, j], n) => ({ n: best.get(key(i, j)), c: best.get(key(i, j)).c + Math.hypot(i * AX - goal.x, j * SZ - goal.z) + (wrong(to, n ? -1 : 1) ? 120 : 0) })).sort((a, b) => a.c - b.c)[0].n, path = [goal]; for (let n = e; n; n = n.via == null ? null : best.get(n.via)) path.unshift({ x: n.i * AX, z: n.j * SZ, i: n.i, j: n.j }); return path;
}
export const pathLength = (x, z, path) => { let d = 0; for (const p of path) { d += Math.hypot(p.x - x, p.z - z); x = p.x; z = p.z; } return d; };
