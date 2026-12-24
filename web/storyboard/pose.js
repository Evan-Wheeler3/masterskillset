// Reads the pose of a drawn figure: fits a jointed stick man to the strokes and returns where the joints are.
// Works on loose sketches (a limb drawn apart from the body, a square head) because it matches shape, not strokes.
const S = [['neck', 'hip'], ['neck', 'e0'], ['e0', 'h0'], ['neck', 'e1'], ['e1', 'h1'], ['hip', 'k0'], ['k0', 'f0'], ['hip', 'k1'], ['k1', 'f1'], ['head', 'neck']];
const LEN = [.3, .16, .17, .16, .17, .24, .24, .24, .24, .13], NAMES = ['head', 'neck', 'hip', 'e0', 'h0', 'e1', 'h1', 'k0', 'f0', 'k1', 'f1'];
// Starting guesses, y down, about one unit tall. 0 is the limb drawn on the left, 1 on the right.
const mk = (a) => Object.fromEntries(NAMES.map((n, i) => [n, [a[i * 2], a[i * 2 + 1]]]));
const START = {
  stand: mk([0, .08, 0, .2, 0, .5, -.09, .33, -.13, .48, .09, .33, .13, .48, -.06, .74, -.1, 1, .06, .74, .1, 1]),
  wide: mk([0, .08, 0, .2, 0, .5, -.16, .22, -.32, .22, .16, .22, .32, .22, -.08, .74, -.16, 1, .08, .74, .16, 1]),
  up: mk([0, .16, 0, .28, 0, .56, -.12, .18, -.18, .02, .12, .18, .18, .02, -.06, .78, -.1, 1, .06, .78, .1, 1]),
  right: mk([0, .08, 0, .2, 0, .5, -.06, .34, -.06, .5, .15, .24, .32, .22, -.06, .74, -.1, 1, .06, .74, .1, 1]),
  run: mk([.1, .08, .06, .2, 0, .48, -.08, .3, -.2, .36, .16, .3, .28, .2, -.08, .7, -.26, .78, .16, .62, .16, .84]),
  sit: mk([0, .1, 0, .26, 0, .62, .06, .42, .2, .5, .08, .42, .24, .5, .24, .62, .24, 1, .28, .62, .28, 1]),
  kneel: mk([0, .1, 0, .24, 0, .6, .08, .38, .18, .42, .1, .38, .22, .42, -.02, .94, -.24, 1, .22, .64, .22, 1]),
  lie: mk([0, .1, .13, .12, .42, .14, .22, .2, .36, .22, .24, .06, .38, .04, .66, .1, .9, .1, .66, .18, .92, .2]),
};
const flip = p => Object.fromEntries(Object.entries(p).map(([k, [x, y]]) => [k.replace(/[01]/, d => 1 - d), [-x, y]]));
const ALL = Object.entries(START).flatMap(([k, p]) => (/stand|wide|up/.test(k) ? [[k, p]] : [[k, p], [k, flip(p)]]));

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7]];
const cache = new Map();
export function readPose(d) {
  const key = d.strokes.map(s => s.id + ':' + s.p.length + ':' + s.p[0] + ',' + s.p[1] + ',' + s.p.at(-1)).join('|');
  if (!cache.has(key)) { if (cache.size > 300) cache.clear(); cache.set(key, fit(d)); } return cache.get(key);
}
function fit(d) {
  const size = Math.max(d.h, d.w); if (size < 70) return null;
  const pts = []; for (const s of d.strokes) for (let i = 0; i < s.p.length; i += 2) { const x = s.p[i], y = s.p[i + 1]; if (i) { const a = s.p[i - 2], b = s.p[i - 1], n = Math.floor(Math.hypot(x - a, y - b) / (size * .025)); for (let j = 1; j <= n; j++) pts.push([a + (x - a) * j / (n + 1), b + (y - b) * j / (n + 1)]); } pts.push([x, y]); }
  const step = Math.max(1, Math.floor(pts.length / 110)), P = pts.filter((_, i) => i % step === 0).map(([x, y]) => [(x - d.x0) / size, (y - d.y0) / size]);
  // The head: a loop near the top (or the outer end, for someone lying down)
  let loop = null; for (const s of d.strokes) { const l = headOf(s, d, size); if (l && (!loop || l[1] < loop[1])) loop = l; }
  const r = loop ? loop[2] : .075;
  // Nearest drawn point for any spot, on a coarse grid, so each guess is cheap to score
  const N = 56, grid = new Float32Array(N * N).fill(9), cell = 1.3 / N; for (let gy = 0; gy < N; gy++) for (let gx = 0; gx < N; gx++) { const x = gx * cell - .15, y = gy * cell - .15; let m = 9; for (const p of P) { const v = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (v < m) m = v; } grid[gy * N + gx] = Math.sqrt(m); }
  const nearAt = (x, y) => { const gx = Math.round((x + .15) / cell), gy = Math.round((y + .15) / cell); return gx < 0 || gy < 0 || gx >= N || gy >= N ? .5 : grid[gy * N + gx]; };
  const cost = (q, len, full) => {
    let c = 0, g = 0, s = 0; const cover = [], hx = q.head[0], hy = q.head[1], Q = S.map(([a, b]) => { const A = q[a], B = q[b], dx = B[0] - A[0], dy = B[1] - A[1]; return [A[0], A[1], dx, dy, dx * dx + dy * dy]; });
    for (const [x, y] of P) { const hd = Math.sqrt((x - hx) ** 2 + (y - hy) ** 2); let m = hd < r ? (r - hd) * .4 : hd - r; m *= m; for (const [ax, ay, dx, dy, l] of Q) { let t = l ? ((x - ax) * dx + (y - ay) * dy) / l : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const u = x - ax - t * dx, w = y - ay - t * dy, v = u * u + w * w; if (v < m) m = v; } c += Math.min(Math.sqrt(m), .12); } c /= P.length;
    for (let i = 0; i < 9; i++) { const [ax, ay, dx, dy] = Q[i]; let near = 0; for (let t = .2; t <= 1; t += .2) { const m = nearAt(ax + dx * t, ay + dy * t); g += Math.min(m, .07); if (m < .045) near++; } cover[i] = near / 5; }
    for (let i = 0; i < 10; i++) { const l = Math.sqrt(Q[i][4]) / (i === 9 && loop ? Math.max(.1, r * 1.25) : LEN[i] * len) - 1; s += (l > 0 ? l * l : l * l * 1.4) * (i ? 1 : 3); } { const [nx, ny, dx, dy] = Q[0], ex = nx + dx - hx, ey = ny + dy - hy, l = Math.hypot(ex, ey) || 1, off = Math.abs((nx - hx) * ey - (ny - hy) * ex) / l; s += 260 * off * off; } s /= 12; // head, neck and hip in one line
    if (loop) s += .2 * ((hx - loop[0]) ** 2 + (hy - loop[1]) ** 2) / (r * r + .001);
    const v = c + .45 * g / 45 + .022 * s; return full ? { v, c, cover } : v;
  };
  const refine = (b, st, n) => { const { q, len } = b; for (let it = 0; it < n; it++) { let moved = false; for (const n of NAMES) for (const [dx, dy] of DIRS) { const o = q[n]; q[n] = [o[0] + dx * st, o[1] + dy * st]; const w = cost(q, len); if (w < b.v - 1e-6) { b.v = w; moved = true; } else q[n] = o; } if (!moved) { st *= .5; if (st < .012) break; } } };
  const tries = [];
  for (const [name, p0] of ALL) {
    const xs = Object.values(p0).map(p => p[0]), ys = Object.values(p0).map(p => p[1]).concat(p0.head[1] - .075), ax = Math.min(...xs), bx = Math.max(...xs), ay = Math.min(...ys), by = Math.max(...ys), kx = d.w / size / (bx - ax), ky = d.h / size / (by - ay), len = Math.max(.6, Math.min(1.7, name === 'sit' ? ky * .77 : name === 'lie' ? kx : ky));
    if ((kx / ky > 3.5 || ky / kx > 5) && name !== 'stand' && name !== 'lie') continue;
    const q = Object.fromEntries(Object.entries(p0).map(([k, [x, y]]) => [k, [(x - ax) * kx, (y - ay) * ky]])); if (loop) { const [mx, my] = [loop[0] - q.head[0], loop[1] - q.head[1]]; q.head = loop.slice(0, 2); if (name !== 'lie') { q.neck = [q.neck[0] + mx, Math.max(q.neck[1], loop[1] + r * 1.15)]; for (const e of ['e0', 'e1', 'h0', 'h1']) q[e] = [q[e][0] + mx * .7, q[e][1]]; q.hip[0] += mx * .5; } }
    const b = { q, len, name, v: cost(q, len) }; tries.push(b);
  }
  tries.sort((a, b) => a.v - b.v); for (const b of tries.slice(0, 7)) refine(b, .09, 5); const top = tries.slice(0, 7).sort((a, b) => a.v - b.v).slice(0, 3); for (const b of top) refine(b, .05, 14); const best = top.sort((a, b) => a.v - b.v)[0];
  const f = cost(best.q, best.len, true); if (f.c > .034) return null;
  const J = Object.fromEntries(Object.entries(best.q).map(([k, [x, y]]) => [k, [x * size + d.x0, y * size + d.y0]])), has = i => (f.cover[i] + f.cover[i + 1]) / 2 >= .6;
  const onHead = i => Math.hypot(best.q['h' + i][0] - best.q.head[0], best.q['h' + i][1] - best.q.head[1]) < r * 1.5 && Math.hypot(best.q['e' + i][0] - best.q.head[0], best.q['e' + i][1] - best.q.head[1]) < r * 1.7;
  return { j: J, arm: [has(1) && !onHead(0), has(3) && !onHead(1)], leg: [has(5), has(7)], r: r * size, err: f.c, size };
}
function headOf(s, d, size) { // centre and radius of the first loop in a stroke
  const p = s.p; if (p.length < 10) return null; const n = p.length / 2;
  for (let i = 0; i < n - 4; i++) for (let j = n - 1; j > i + 4; j--) {
    if (Math.hypot(p[i * 2] - p[j * 2], p[i * 2 + 1] - p[j * 2 + 1]) > size * .13) continue;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, len = 0; for (let k = i; k <= j; k++) { x0 = Math.min(x0, p[k * 2]); x1 = Math.max(x1, p[k * 2]); y0 = Math.min(y0, p[k * 2 + 1]); y1 = Math.max(y1, p[k * 2 + 1]); if (k > i) len += Math.hypot(p[k * 2] - p[k * 2 - 2], p[k * 2 + 1] - p[k * 2 - 1]); }
    const w = x1 - x0, h = y1 - y0; if (w < size * .05 || h < size * .05 || w > size * .5 || h > size * .45 || w / h > 2.2 || h / w > 2.6) continue; if (y0 > d.y0 + d.h * .3) continue;
    return [((x0 + x1) / 2 - d.x0) / size, ((y0 + y1) / 2 - d.y0) / size, (w + h) / 4 / size];
  }
  return null;
}
// Which way the figure faces: -1 left, 1 right, 0 toward us
export function facing(f) {
  if (!f) return 0; const { j } = f, s = f.size; let v = 0;
  for (const i of [0, 1]) { if (f.leg[i]) v += 1.6 * (j['k' + i][0] - (j.hip[0] + j['f' + i][0]) / 2) / s; if (f.arm[i]) v += .9 * (j['h' + i][0] - j.neck[0]) / s; }
  v += 1.2 * (j.head[0] - j.neck[0]) / s * (Math.abs(j.head[1] - j.neck[1]) > .06 * s ? 1 : 0);
  if (f.arm[0] !== f.arm[1]) { const i = f.arm[0] ? 0 : 1; v += .35 * (j['h' + i][0] - j.neck[0]) / s; }
  return Math.max(-1, Math.min(1, v * 3.2));
}
