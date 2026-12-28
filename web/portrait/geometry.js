// Small, dependency-free geometry and image helpers. Images are Float32Array / Uint8Array of w*h.

export function blur(src, w, h, r) {
  let a = Float32Array.from(src), b = new Float32Array(w * h);
  r = Math.max(1, Math.round(r));
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < h; y++) {
      let s = 0; const o = y * w;
      for (let k = -r; k <= r; k++) s += a[o + Math.min(w - 1, Math.max(0, k))];
      for (let x = 0; x < w; x++) {
        b[o + x] = s / (2 * r + 1);
        s += a[o + Math.min(w - 1, x + r + 1)] - a[o + Math.max(0, x - r)];
      }
    }
    // Down the columns, but walking row by row: the same sums, and much faster because memory is read in order.
    const sum = new Float64Array(w), m = 2 * r + 1;
    for (let k = -r; k <= r; k++) { const o = Math.min(h - 1, Math.max(0, k)) * w; for (let x = 0; x < w; x++) sum[x] += b[o + x]; }
    for (let y = 0; y < h; y++) {
      const o = y * w, p = Math.min(h - 1, y + r + 1) * w, q = Math.max(0, y - r) * w;
      for (let x = 0; x < w; x++) { a[o + x] = sum[x] / m; sum[x] += b[p + x] - b[q + x]; }
    }
  }
  return a;
}

// Blur that only averages pixels where mask is set, so features and background do not bleed in.
export function maskedBlur(src, mask, w, h, r) {
  const n = new Float32Array(w * h), d = new Float32Array(w * h);
  for (let i = 0; i < n.length; i++) if (mask[i]) { n[i] = src[i]; d[i] = 1; }
  const a = blur(n, w, h, r), b = blur(d, w, h, r);
  for (let i = 0; i < a.length; i++) a[i] = b[i] > 1e-3 ? a[i] / b[i] : src[i];
  return a;
}

export function and(a, b) { const o = new Uint8Array(a.length); for (let i = 0; i < o.length; i++) o[i] = a[i] && b[i] ? 1 : 0; return o; }
export function or(a, b) { const o = new Uint8Array(a.length); for (let i = 0; i < o.length; i++) o[i] = a[i] || b[i] ? 1 : 0; return o; }
export function minus(a, b) { const o = new Uint8Array(a.length); for (let i = 0; i < o.length; i++) o[i] = a[i] && !b[i] ? 1 : 0; return o; }
export function area(m) { let s = 0; for (let i = 0; i < m.length; i++) s += m[i]; return s; }
const over = (b, t) => { const o = new Uint8Array(b.length); for (let i = 0; i < o.length; i++) o[i] = b[i] > t ? 1 : 0; return o; };

export function dilate(m, w, h, r) { const b = blur(m, w, h, r / 1.7); return over(b, 0.06); }
export function erode(m, w, h, r) { const b = blur(m, w, h, r / 1.7); return over(b, 0.94); }
// Round off a mask: removes specks, whiskers and pinholes below roughly r pixels.
export function smooth(m, w, h, r) { const b = blur(m, w, h, r / 1.7); return over(b, 0.5); }

// minA: blobs smaller than this are skipped, which also skips the cost of building their masks.
export function components(m, w, h, minA = 1) {
  const seen = new Uint8Array(w * h), out = [];
  for (let i = 0; i < m.length; i++) {
    if (!m[i] || seen[i]) continue;
    const px = [i]; seen[i] = 1;
    for (let q = 0; q < px.length; q++) {
      const p = px[q], x = p % w;
      for (const n of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w])
        if (n >= 0 && n < m.length && m[n] && !seen[n]) { seen[n] = 1; px.push(n); }
    }
    if (px.length < minA) continue;
    const mask = new Uint8Array(w * h); let sx = 0, sy = 0;
    for (const p of px) { mask[p] = 1; sx += p % w; sy += (p / w) | 0; }
    out.push({ mask, area: px.length, cx: sx / px.length, cy: sy / px.length });
  }
  return out.sort((a, b) => b.area - a.area);
}

// Outer boundary of a single blob, as pixel-corner points in order.
export function contour(m, w, h) {
  const at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && m[y * w + x];
  let s = m.indexOf(1); if (s < 0) return [];
  const sx = s % w, sy = (s / w) | 0, pts = [];
  let x = sx, y = sy, d = 0; // 0 right, 1 down, 2 left, 3 up; blob kept on the right hand
  const step = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const cell = [[[0, -1], [0, 0]], [[0, 0], [-1, 0]], [[-1, 0], [-1, -1]], [[-1, -1], [0, -1]]]; // [left, right] cell ahead
  for (let n = 0; n < 4 * w * h; n++) {
    pts.push([x, y]); x += step[d][0]; y += step[d][1];
    if (x === sx && y === sy) break;
    const [l, r] = cell[d];
    if (at(x + l[0], y + l[1])) d = (d + 3) % 4; else if (!at(x + r[0], y + r[1])) d = (d + 1) % 4;
  }
  return pts;
}

export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export const mean = ps => ps.reduce((s, p) => [s[0] + p[0] / ps.length, s[1] + p[1] / ps.length], [0, 0]);
export const polyArea = p => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
const tri = (a, b, c) => Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2;

export function intersect(p, u, q, v) {
  const c = u[0] * v[1] - u[1] * v[0];
  if (Math.abs(c) < 1e-6) return null;
  const t = ((q[0] - p[0]) * v[1] - (q[1] - p[1]) * v[0]) / c;
  return [p[0] + u[0] * t, p[1] + u[1] * t];
}

// Canvas-backed polygon fill, reused for every mask test.
const pads = new Map();
export function fillMask(polys, w, h) {
  let cx = pads.get(w + 'x' + h);
  if (!cx) { cx = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true }); pads.set(w + 'x' + h, cx); }
  cx.clearRect(0, 0, w, h); cx.beginPath();
  for (const p of polys) { p.forEach((q, i) => (i ? cx.lineTo(q[0], q[1]) : cx.moveTo(q[0], q[1]))); cx.closePath(); }
  cx.fill();
  const d = cx.getImageData(0, 0, w, h).data, m = new Uint8Array(w * h);
  for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 127 ? 1 : 0;
  return m;
}
export function iou(a, b) { let i = 0, u = 0; for (let k = 0; k < a.length; k++) { i += a[k] & b[k]; u += a[k] | b[k]; } return i / (u || 1); }

// The "art teacher" simplifier. Drop the least important corners until n are left, then replace every
// side with the best straight line through the outline it stands for, and re-cut the corners where
// neighbouring lines meet. Sides therefore average the wobble instead of tracing it.
function straighten(c, n) {
  const N = c.length, keep = [];
  const stepN = Math.max(1, Math.floor(N / 400));
  for (let i = 0; i < N; i += stepN) keep.push(i);
  while (keep.length > n) {
    let best = 1e18, bi = 0;
    for (let i = 0; i < keep.length; i++) {
      const t = tri(c[keep[(i + keep.length - 1) % keep.length]], c[keep[i]], c[keep[(i + 1) % keep.length]]);
      if (t < best) { best = t; bi = i; }
    }
    keep.splice(bi, 1);
  }
  const K = keep.length, lines = keep.map((s, i) => {
    let e = keep[(i + 1) % K]; if (e <= s) e += N;
    const L = e - s, a = s + Math.round(L * 0.1), b = e - Math.round(L * 0.1), pts = [];
    for (let k = a; k <= b; k += Math.max(1, (L / 60) | 0)) pts.push(c[k % N]);
    const m = mean(pts); let xx = 0, xy = 0, yy = 0;
    for (const p of pts) { const dx = p[0] - m[0], dy = p[1] - m[1]; xx += dx * dx; xy += dx * dy; yy += dy * dy; }
    const t = 0.5 * Math.atan2(2 * xy, xx - yy);
    return [m, [Math.cos(t), Math.sin(t)]];
  });
  return blunt(keep.map((s, i) => {
    const v = c[s], A = lines[(i + K - 1) % K], B = lines[i];
    const lim = 0.45 * Math.min(dist(v, c[keep[(i + 1) % K]]), dist(v, c[keep[(i + K - 1) % K]]));
    const p = intersect(A[0], A[1], B[0], B[1]);
    return p && dist(p, v) < lim ? p : v;
  }));
}
// Snap off needle-sharp corners; nobody blocks in with needles.
function blunt(p) {
  for (let i = 0; i < p.length && p.length > 4; i++) {
    const v = p[i], a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length], la = dist(a, v), lb = dist(b, v);
    const cos = ((a[0] - v[0]) * (b[0] - v[0]) + (a[1] - v[1]) * (b[1] - v[1])) / (la * lb || 1);
    if (cos > 0.82) { const cut = Math.min(la, lb) * 0.3; p.splice(i, 1, lerp(v, a, cut / la), lerp(v, b, cut / lb)); i++; }
  }
  return p;
}

// Fewest corners that still match the blob to `target` overlap.
export function simplify(mask, w, h, { min = 4, max = 10, target = 0.9 } = {}) {
  const c = contour(mask, w, h); if (c.length < 8) return null;
  // Overlap is judged on a quarter-size copy: just as good for picking corners, and far quicker on a phone.
  const q = 4, sw = Math.ceil(w / q), sh = Math.ceil(h / q), small = new Uint8Array(sw * sh); for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) small[y * sw + x] = mask[Math.min(h - 1, y * q + 2) * w + Math.min(w - 1, x * q + 2)];
  let best = null, score = -1;
  for (let n = min; n <= max; n++) {
    const p = straighten(c, n), s = iou(fillMask([p.map(a => [a[0] / q, a[1] / q])], sw, sh), small);
    if (s > score + 0.004) { best = p; score = s; }
    if (s >= target) break;
  }
  return best;
}

export function hull(pts) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = ps => { const o = []; for (const q of ps) {
    while (o.length > 1 && (o.at(-1)[0] - o.at(-2)[0]) * (q[1] - o.at(-2)[1]) - (o.at(-1)[1] - o.at(-2)[1]) * (q[0] - o.at(-2)[0]) <= 0) o.pop(); o.push(q); }
    o.pop(); return o; };
  return [...half(p), ...half(p.reverse())];
}

// Wrap a convex outline in n straight lines, adding as little extra area as possible.
export function envelope(pts, n, ok = () => true) {
  let h = hull(pts);
  while (h.length > n) {
    let best = null;
    for (let i = 0; i < h.length; i++) {
      const K = h.length, a = h[(i + K - 1) % K], b = h[i], c = h[(i + 1) % K], d = h[(i + 2) % K];
      const p = intersect(a, [b[0] - a[0], b[1] - a[1]], c, [d[0] - c[0], d[1] - c[1]]);
      if (!p) continue;
      if ((p[0] - b[0]) * (b[0] - a[0]) + (p[1] - b[1]) * (b[1] - a[1]) < -1e-6) continue;
      if ((p[0] - c[0]) * (d[0] - c[0]) + (p[1] - c[1]) * (d[1] - c[1]) > 1e-6) continue;
      const t = tri(b, p, c) * (ok(p) ? 1 : 12); if (!best || t < best.t) best = { t, p, i };
    }
    if (!best) break;
    const j = (best.i + 1) % h.length; h[best.i] = best.p; h.splice(j, 1);
  }
  return h;
}

// Three-class Otsu: returns the two cut points that best split the values.
export function otsu3(vals) {
  const H = new Float64Array(64); for (const v of vals) H[Math.min(63, Math.max(0, (v * 64) | 0))]++;
  const P = [0], M = [0]; for (let i = 0; i < 64; i++) { P.push(P[i] + H[i]); M.push(M[i] + H[i] * i); }
  const f = (a, b) => { const p = P[b] - P[a]; return p ? (M[b] - M[a]) ** 2 / p : 0; };
  let best = -1, r = [21, 42];
  for (let a = 1; a < 62; a++) for (let b = a + 1; b < 63; b++) { const s = f(0, a) + f(a, b) + f(b, 64); if (s > best) { best = s; r = [a, b]; } }
  return r.map(v => v / 64);
}
export function percentile(vals, q) { const s = Float32Array.from(vals).sort(); return s[Math.min(s.length - 1, (s.length * q) | 0)] ?? 0; }
