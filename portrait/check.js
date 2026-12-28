// "Check my drawing": straighten a photo of the page, line the drawn face up with the real one, name the biggest slips.
import { W, H, findFace } from './analyse.js';
import * as G from './geometry.js';
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

export function shrink(img, max = 1500) { const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, k = Math.min(1, max / Math.max(w, h)), c = canvas(Math.round(w * k), Math.round(h * k)), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height); return c; }

// Look for the drawn box: four long, thin, dark lines that close into a 4:5 shape. Returns corners (tl, tr, br, bl) or null.
export function findBox(c) {
  const k = 420 / Math.max(c.width, c.height), w = Math.round(c.width * k), h = Math.round(c.height * k), t = canvas(w, h), g = t.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data, a = new Float32Array(w * h); for (let i = 0; i < a.length; i++) a[i] = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255;
  // A pencil line is darker than the paper on BOTH sides, which rules out table edges and the rims of shaded areas.
  const V = new Uint8Array(w * h), Hz = new Uint8Array(w * h), r = 4;
  for (let y = r; y < h - r; y++) for (let x = r; x < w - r; x++) { const i = y * w + x, v = Math.min(a[i], (a[i] + a[i + 1]) / 2, (a[i] + a[i - 1]) / 2); if (Math.min(a[i - r], a[i + r]) - v > 0.035) V[i] = 1; const q = Math.min(a[i], (a[i] + a[i + w]) / 2, (a[i] + a[i - w]) / 2); if (Math.min(a[i - r * w], a[i + r * w]) - q > 0.035) Hz[i] = 1; }
  // Lines as position at the middle of the picture plus slope.
  const peaks = (m, up) => { const len = up ? h : w, span = up ? w : h, S = 49, acc = new Float32Array(S * span); const sl = s => (s - 24) / 24 * 0.42;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m[y * w + x]) { const p = up ? x : y, q = (up ? y : x) - len / 2; for (let s = 0; s < S; s++) { const b = Math.round(p - q * sl(s)); if (b >= 0 && b < span) acc[s * span + b]++; } }
    const out = []; for (let n = 0; n < 14; n++) { let best = 0, bi = -1; for (let i = 0; i < acc.length; i++) if (acc[i] > best) { best = acc[i]; bi = i; } if (best < len * 0.16) break; const s = (bi / span) | 0, b = bi % span; out.push({ b, m: sl(s) }); for (let ds = -5; ds <= 5; ds++) for (let db = -7; db <= 7; db++) { const S2 = s + ds, B = b + db; if (S2 >= 0 && S2 < S && B >= 0 && B < span) acc[S2 * span + B] = 0; } } return out; };
  const vs = peaks(V, true), hs = peaks(Hz, false), X = (v, q) => { const y = (q.b + q.m * (v.b - v.m * h / 2 - w / 2)) / (1 - q.m * v.m); return [v.b + v.m * (y - h / 2), y]; };
  const sup = (m, p, q, up) => { let s = 0; const n = 48; for (let i = 1; i < n; i++) { const [x, y] = G.lerp(p, q, i / n).map(Math.round); let ok = 0; for (let e = -2; e <= 2; e++) { const xx = up ? x + e : x, yy = up ? y : y + e; if (xx >= 0 && yy >= 0 && xx < w && yy < h && m[yy * w + xx]) ok = 1; } s += ok; } return s / (n - 1); };
  let best = null;
  for (const l of vs) for (const r2 of vs) { if (r2.b - l.b < w * 0.25) continue; for (const t2 of hs) for (const b of hs) { if (b.b - t2.b < h * 0.25) continue;
    const q = [X(l, t2), X(r2, t2), X(r2, b), X(l, b)]; if (q.some(p => p[0] < -4 || p[1] < -4 || p[0] > w + 4 || p[1] > h + 4)) continue;
    const ww = (G.dist(q[0], q[1]) + G.dist(q[3], q[2])) / 2, hh = (G.dist(q[0], q[3]) + G.dist(q[1], q[2])) / 2, asp = ww / hh; if (asp < 0.66 || asp > 0.98) continue;
    const s = [sup(Hz, q[0], q[1]), sup(V, q[1], q[2], true), sup(Hz, q[3], q[2]), sup(V, q[0], q[3], true)], lo = Math.min(...s); if (lo < 0.5) continue;
    const score = s.reduce((p, v) => p + v, 0) + lo * 2 + ww * hh / (w * h) * 1.5 - Math.abs(asp - 0.8) * 2; if (!best || score > best.score) best = { score, q }; } }
  return best && best.q.map(p => [p[0] / k, p[1] / k]);
}

// 3x3 map taking four points to four points.
export function homography(a, b) {
  const M = []; a.forEach(([x, y], i) => { const [u, v] = b[i]; M.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]); });
  for (let i = 0; i < 8; i++) { let p = i; for (let r = i; r < 8; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r; [M[i], M[p]] = [M[p], M[i]]; for (let r = 0; r < 8; r++) if (r !== i) { const f = M[r][i] / M[i][i]; for (let c = i; c < 9; c++) M[r][c] -= f * M[i][c]; } }
  const h = M.map((r, i) => r[8] / r[i]); return ([x, y]) => { const w = h[6] * x + h[7] * y + 1; return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w]; };
}
export function straighten(c, q) {
  const f = homography([[0, 0], [W, 0], [W, H], [0, H]], q), src = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height), o = canvas(W, H), g = o.getContext('2d', { willReadFrequently: true }), im = g.createImageData(W, H), s = src.data, d = im.data, w = c.width;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) { const [u, v] = f([x, y]), x0 = Math.floor(u), y0 = Math.floor(v); if (x0 < 0 || y0 < 0 || x0 >= w - 1 || y0 >= c.height - 1) { d[i] = d[i + 1] = d[i + 2] = 238; d[i + 3] = 255; continue; } const fx = u - x0, fy = v - y0, j = (y0 * w + x0) * 4; for (let k = 0; k < 3; k++) d[i + k] = (s[j + k] * (1 - fx) + s[j + 4 + k] * fx) * (1 - fy) + (s[j + w * 4 + k] * (1 - fx) + s[j + w * 4 + 4 + k] * fx) * fy; d[i + 3] = 255; }
  g.putImageData(im, 0, 0); return o;
}

// The handful of points a face is judged by. "left" and "right" are as seen on the page.
const POINTS = { eyeA: [33, 133, 159, 145], eyeB: [362, 263, 386, 374], nose: [2], mouthA: [61], mouthB: [291], chin: [152], sideA: [234], sideB: [454] };
export const key = lm => Object.fromEntries(Object.entries(POINTS).map(([k, ids]) => [k, G.mean(ids.map(i => lm[i]))]));
export const facePoints = c => { const f = findFace(c); return f && key(f.L3); };

export function compare(ref, drawn, U) {
  const ks = Object.keys(ref).filter(k => drawn[k]), a = ks.map(k => ref[k]), d = ks.map(k => drawn[k]); let wt = ks.map(() => 1), map, T;
  // The page has been straightened already, so only size and place are lined up, never tilt.
  // Robust line-up: points that disagree lose their vote, so one misplaced eye cannot tilt the whole face.
  for (let k = 0; k < 14; k++) {
    const sum = wt.reduce((x, y) => x + y, 0), wm = P => P.reduce((q, p, i) => [q[0] + p[0] * wt[i] / sum, q[1] + p[1] * wt[i] / sum], [0, 0]), ma = wm(a), md = wm(d); let sr = 0, q = 0;
    d.forEach((p, i) => { const x = p[0] - md[0], y = p[1] - md[1], u = a[i][0] - ma[0], v = a[i][1] - ma[1]; sr += wt[i] * (x * u + y * v); q += wt[i] * (x * x + y * y); }); sr /= q;
    map = p => { const x = p[0] - md[0], y = p[1] - md[1]; return [sr * x + ma[0], sr * y + ma[1]]; }; T = [sr, 0, 0, sr, ma[0] - sr * md[0], ma[1] - sr * md[1]];
    wt = d.map((p, i) => 1 / (1 + (G.dist(map(p), a[i]) / (k < 4 ? 20 : 7)) ** 2));
  }
  const D = Object.fromEntries(ks.map((k, i) => [k, map(d[i])])), out = [], add = (err, part, title, fix) => out.push({ err: Math.abs(err), part, title, fix }), mm = v => U.small(Math.abs(v));
  const mid = (o, p, q) => G.lerp(o[p], o[q], 0.5), eA = D.eyeA[1] - ref.eyeA[1], eB = D.eyeB[1] - ref.eyeB[1];
  if (eA * eB > 0 && Math.min(Math.abs(eA), Math.abs(eB)) > 9) add((eA + eB) / 2, 'eyes', `Both eyes are too ${eA < 0 ? 'high' : 'low'}`, `Move them ${eA < 0 ? 'down' : 'up'} about ${mm((eA + eB) / 2)}.`);
  else [['eyeA', eA, 'left'], ['eyeB', eB, 'right']].forEach(([k, e, n]) => add(e, k, `The ${n} eye is too ${e < 0 ? 'high' : 'low'}`, `Move it ${e < 0 ? 'down' : 'up'} about ${mm(e)}.`));
  const gap = (D.eyeB[0] - D.eyeA[0]) - (ref.eyeB[0] - ref.eyeA[0]); add(gap, 'eyes', `The eyes are too ${gap > 0 ? 'far apart' : 'close together'}`, `Move each one ${gap > 0 ? 'in' : 'out'} about ${mm(gap / 2)}.`);
  const mw = G.dist(D.mouthA, D.mouthB) - G.dist(ref.mouthA, ref.mouthB); add(mw, 'mouth', `The mouth is too ${mw > 0 ? 'wide' : 'narrow'}`, `${mw > 0 ? 'Bring each corner in' : 'Push each corner out'} about ${mm(mw / 2)}.`);
  const mh = mid(D, 'mouthA', 'mouthB')[1] - mid(ref, 'mouthA', 'mouthB')[1]; add(mh, 'mouth', `The mouth is too ${mh < 0 ? 'high' : 'low'}`, `Move it ${mh < 0 ? 'down' : 'up'} about ${mm(mh)}.`);
  const no = D.nose[1] - ref.nose[1]; add(no, 'nose', `The nose is too ${no > 0 ? 'long' : 'short'}`, `${no > 0 ? 'Raise' : 'Lower'} the bottom of it about ${mm(no)}.`);
  const ch = D.chin[1] - ref.chin[1]; add(ch, 'chin', `The chin is too ${ch > 0 ? 'long' : 'short'}`, `${ch > 0 ? 'Raise' : 'Lower'} it about ${mm(ch)}.`);
  if (D.sideA) { const fw = G.dist(D.sideA, D.sideB) - G.dist(ref.sideA, ref.sideB); add(fw, 'sides', `The face is too ${fw > 0 ? 'wide' : 'narrow'}`, `${fw > 0 ? 'Trim' : 'Widen'} each side by about ${mm(fw / 2)}.`); }
  return { T, D, all: out, errors: out.filter(e => e.err > (e.part === 'sides' ? 14 : 9)).sort((p, q) => q.err - p.err).slice(0, 3) }; // 9 px is about 2 mm: closer than that is good drawing
}
// Outline of where each part belongs, for showing on top of the drawing.
export const TARGET = { eyeA: [[[33, 160, 158, 133, 153, 144], 1]], eyeB: [[[263, 387, 385, 362, 380, 373], 1]], mouth: [[[61, 40, 37, 0, 267, 270, 291, 321, 17, 91], 1]], nose: [[[129, 98, 2, 327, 358], 0]], chin: [[[172, 150, 176, 152, 400, 379, 397], 0]], sides: [[[127, 234, 132, 58], 0], [[356, 454, 361, 288], 0]] };
TARGET.eyes = [...TARGET.eyeA, ...TARGET.eyeB];
