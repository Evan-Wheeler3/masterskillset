// Course shapes. No graphics here, so the driving rules can be tested alone.
// Each corner is [x, z, radius, height]. Straights join the corners; +z is "ahead" at the start line.
export const STEP = 3;
export const COURSES = [
  { id: 'kabuki', name: 'Kabuki Loop', jp: '歌舞伎', note: 'Tight streets, wall-to-wall neon', theme: 'city', half: 8, laps: 3,
    pts: [[0, -150, 34, 0], [0, 340, 36, 0], [-180, 340, 32, 2], [-180, 500, 34, 4], [-400, 500, 44, 5], [-400, 270, 34, 3], [-270, 200, 34, 2], [-270, 40, 32, 0], [-420, -30, 36, 0], [-420, -230, 40, 0], [-190, -270, 60, 0], [-110, -150, 36, 0]] },
  { id: 'bay', name: 'Bay Line', jp: '湾岸線', note: 'Flat-out expressway and a tunnel', theme: 'bay', half: 9.5, laps: 2,
    pts: [[0, -420, 130, 14], [0, 560, 120, 14], [-250, 760, 130, 20], [-560, 640, 120, 24], [-520, 330, 110, 16], [-760, 120, 120, 10], [-700, -260, 130, 12], [-420, -330, 110, 16], [-300, -620, 100, 16], [-60, -640, 100, 14]], tunnel: [0.47, 0.6] },
  { id: 'pass', name: 'Hachi Pass', jp: '八峠', note: 'Mountain hairpins above the city', theme: 'pass', half: 6.6, laps: 2,
    pts: [[0, -120, 40, 0], [0, 230, 28, 6], [-210, 262, 21, 14], [-200, 176, 21, 18], [-66, 150, 20, 24], [-72, 72, 20, 28], [-250, 82, 26, 36], [-330, 190, 40, 42], [-450, 120, 36, 44], [-430, -20, 30, 38], [-270, -30, 24, 31], [-262, -120, 24, 25], [-430, -140, 28, 17], [-440, -270, 40, 9], [-200, -300, 60, 2], [-120, -190, 40, 0]] },
];

export function buildTrack(def) {
  const P = def.pts, n = P.length, raw = [];
  for (let i = 0; i < n; i++) {
    const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n];
    let ux = a[0] - b[0], uz = a[1] - b[1], vx = c[0] - b[0], vz = c[1] - b[1];
    const lu = Math.hypot(ux, uz), lv = Math.hypot(vx, vz); ux /= lu; uz /= lu; vx /= lv; vz /= lv;
    const half = Math.acos(ux * vx + uz * vz) / 2, cut = Math.min(b[2] / Math.tan(half), lu * .495, lv * .495), r = cut * Math.tan(half);
    let mx = ux + vx, mz = uz + vz; const lm = Math.hypot(mx, mz), dc = r / Math.sin(half);
    const cx = b[0] + mx / lm * dc, cz = b[1] + mz / lm * dc;
    const a0 = Math.atan2(b[1] + uz * cut - cz, b[0] + ux * cut - cx); let da = Math.atan2(b[1] + vz * cut - cz, b[0] + vx * cut - cx) - a0;
    da = Math.atan2(Math.sin(da), Math.cos(da));
    for (let k = 0; k <= 16; k++) raw.push([cx + r * Math.cos(a0 + da * k / 16), cz + r * Math.sin(a0 + da * k / 16), b[3]]);
  }
  const m = raw.length, cum = [0];
  for (let i = 0; i < m; i++) { const a = raw[i], b = raw[(i + 1) % m]; cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const N = Math.round(cum[m] / STEP), x = new Float64Array(N), y = new Float64Array(N), z = new Float64Array(N);
  for (let i = 0, j = 0; i < N; i++) {
    const s = i / N * cum[m]; while (cum[j + 1] < s) j++;
    const f = (s - cum[j]) / (cum[j + 1] - cum[j] || 1), a = raw[j], b = raw[(j + 1) % m];
    x[i] = a[0] + (b[0] - a[0]) * f; z[i] = a[1] + (b[1] - a[1]) * f; y[i] = a[2] + (b[2] - a[2]) * f;
  }
  const smooth = (v, k) => { for (; k--;) { const o = v.slice(); for (let i = 0; i < N; i++) v[i] = (o[(i + N - 1) % N] + 2 * o[i] + o[(i + 1) % N]) / 4; } };
  smooth(x, 14); smooth(z, 14); smooth(y, 160);
  const h = new Float64Array(N), k = new Float64Array(N), sl = new Float64Array(N), at = new Float64Array(N + 1);
  for (let i = 0; i < N; i++) {
    const p = (i + N - 1) % N, q = (i + 1) % N, l = Math.hypot(x[q] - x[p], z[q] - z[p]);
    h[i] = Math.atan2(x[q] - x[p], z[q] - z[p]); sl[i] = (y[q] - y[p]) / l; at[i + 1] = at[i] + Math.hypot(x[q] - x[i], z[q] - z[i]);
  }
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ds = at[N] / N;
  for (let i = 0; i < N; i++) k[i] = wrap(h[(i + 1) % N] - h[(i + N - 1) % N]) / (2 * ds);
  smooth(k, 3);
  const grid = new Map(), G = 40, key = (a, b) => a * 10007 + b;
  for (let i = 0; i < N; i++) { const q = key(Math.floor(x[i] / G), Math.floor(z[i] / G)); grid.has(q) ? grid.get(q).push(i) : grid.set(q, [i]); }
  const T = {
    def, N, x, y, z, h, k, sl, ds, len: ds * N, half: def.half,
    // Point on the course: s metres along, d metres to the right of the centre line.
    at(s, d = 0, o = {}) {
      const f = ((s / ds) % N + N) % N, i = Math.floor(f) % N, j = (i + 1) % N, t = f - Math.floor(f);
      o.h = h[i] + wrap(h[j] - h[i]) * t; o.k = k[i] + (k[j] - k[i]) * t; o.sl = sl[i] + (sl[j] - sl[i]) * t;
      o.x = x[i] + (x[j] - x[i]) * t - Math.cos(o.h) * d; o.z = z[i] + (z[j] - z[i]) * t + Math.sin(o.h) * d; o.y = y[i] + (y[j] - y[i]) * t; o.i = i;
      return o;
    },
    // Where a world point is on the course, searching near sample `hint`.
    find(px, pz, hint, o = {}) {
      let b = hint, bd = 1e9;
      for (let q = -10; q <= 10; q++) { const i = (hint + q + N) % N, e = (x[i] - px) ** 2 + (z[i] - pz) ** 2; if (e < bd) { bd = e; b = i; } }
      const sn = Math.sin(h[b]), cs = Math.cos(h[b]), dx = px - x[b], dz = pz - z[b];
      o.i = b; o.s = ((b * ds + dx * sn + dz * cs) % T.len + T.len) % T.len; o.d = -dx * cs + dz * sn; return o;
    },
    // Distance from any world point to the nearest centre line (up to about R metres), and which sample.
    near(px, pz, R = 60) {
      let best = 1e9, bi = -1; const c = Math.ceil(R / G), gx = Math.floor(px / G), gz = Math.floor(pz / G);
      for (let a = -c; a <= c; a++) for (let b = -c; b <= c; b++) for (const i of grid.get(key(gx + a, gz + b)) || []) { const e = (x[i] - px) ** 2 + (z[i] - pz) ** 2; if (e < best) { best = e; bi = i; } }
      return [Math.sqrt(best), bi];
    },
    inTunnel(s) { const t = def.tunnel; if (!t) return 0; const f = ((s / T.len) % 1 + 1) % 1; return f > t[0] && f < t[1] ? 1 : 0; },
  };
  // Fastest sensible speed at each sample: corner grip, then braking distance worked backwards.
  const vmax = T.vmax = new Float64Array(N).map((_, i) => Math.min(66, Math.sqrt(25 / Math.max(Math.abs(k[i]), 1e-4))));
  for (let i = 2 * N - 1; i >= 0; i--) { const q = (i + 1) % N; vmax[i % N] = Math.min(vmax[i % N], Math.sqrt(vmax[q] ** 2 + 2 * 13 * ds)); }
  T.start = T.find(def.pts[0][0], 0, T.near(def.pts[0][0], 0, 200)[1]).s;
  return T;
}
