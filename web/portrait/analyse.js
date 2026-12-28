// Photo -> everything the lessons need. Runs entirely in the browser.
import * as G from './geometry.js';
export const W = 800, H = 1000;

let landmarker, segmenter;
export async function load({ lib, wasm, models }) {
  const { FilesetResolver, FaceLandmarker, ImageSegmenter } = await import(lib);
  const f = await FilesetResolver.forVisionTasks(wasm);
  landmarker = await FaceLandmarker.createFromOptions(f, { baseOptions: { modelAssetPath: models + '/face_landmarker.task', delegate: 'CPU' },
    runningMode: 'IMAGE', numFaces: 1, outputFacialTransformationMatrixes: true, minFaceDetectionConfidence: 0.3 });
  segmenter = await ImageSegmenter.createFromOptions(f, { baseOptions: { modelAssetPath: models + '/seg.tflite', delegate: 'CPU' },
    runningMode: 'IMAGE', outputCategoryMask: false, outputConfidenceMasks: true });
}

const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

// Crop to a 4:5 frame with the head in the upper middle and room for the shoulders.
function frame(img) {
  const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
  const c = canvas(Math.round(img.naturalWidth * k), Math.round(img.naturalHeight * k)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  const r = landmarker.detect(c); if (!r.faceLandmarks.length) throw new Error('No face found');
  const L = r.faceLandmarks[0].map(p => [p.x * c.width, p.y * c.height]);
  const top = L[10], chin = L[152], fh = G.dist(top, chin), mid = G.mean(L.slice(0, 468));
  // Ideal frame, then shrunk and slid so it never runs past the edge of the photo unless the head itself does.
  const h = Math.max(fh * 1.75, Math.min(fh * 2.5, c.height, c.width * H / W)), w = h * W / H, fit = (v, len, max) => (len >= max ? (max - len) / 2 : Math.max(0, Math.min(max - len, v)));
  const x = fit(mid[0] - w / 2, w, c.width), y = fit(Math.min(top[1], chin[1]) - fh * 0.62 * Math.min(1, h / (fh * 2.3)), h, c.height);
  const o = canvas(W, H), g = o.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#888'; g.fillRect(0, 0, W, H); g.imageSmoothingQuality = 'high';
  g.drawImage(c, -x * W / w, -y * W / w, c.width * W / w, c.height * W / w);
  return { photo: o, scale: k * W / w, bounds: [-x * W / w, -y * W / w, c.width * W / w, c.height * W / w] };
}

export async function analyse(img) {
  const { photo, scale, bounds } = frame(img);
  const r = landmarker.detect(photo); if (!r.faceLandmarks.length) throw new Error('No face found');
  const L3 = r.faceLandmarks[0].map(p => [p.x * W, p.y * H, p.z * W]), lm = L3.map(p => [p[0], p[1]]);
  const M = r.facialTransformationMatrixes[0].data; // column-major, y up, z towards the viewer
  const s = segmenter.segment(photo), conf = s.confidenceMasks.map(m => { const a = m.getAsFloat32Array(); return { a, w: m.width, h: m.height }; });
  const cls = new Uint8Array(W * H);
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    let b = 0, bv = -1;
    for (let c = 0; c < conf.length; c++) { const { a, w, h } = conf[c], v = a[((y * h / H) | 0) * w + ((x * w / W) | 0)]; if (v > bv) { bv = v; b = c; } }
    const inside = x >= bounds[0] && y >= bounds[1] && x < bounds[0] + bounds[2] && y < bounds[1] + bounds[3];
    cls[i] = inside ? b : 0;
  }
  const fw = G.dist(lm[234], lm[454]) , fh = G.dist(lm[10], lm[152]);
  const m = c => { const k = G.smooth(Uint8Array.from(cls, v => (v === c ? 1 : 0)), W, H, fh * 0.012); const cs = G.components(k, W, H).filter(q => q.area > fh * fh * 0.01); return cs.reduce((a, q) => G.or(a, q.mask), new Uint8Array(W * H)); };
  const mask = { hair: m(1), neck: m(2), face: m(3), clothes: m(4), extra: m(5) };
  mask.person = G.smooth(Uint8Array.from(cls, v => (v ? 1 : 0)), W, H, fh * 0.01);

  const d = photo.getContext('2d').getImageData(0, 0, W, H).data, raw = new Float32Array(W * H);
  for (let i = 0; i < raw.length; i++) raw[i] = (0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]) / 255;
  // Even out exposure: stretch to this sitter's own range, so tones are judged against their skin, not white.
  const inP = []; for (let i = 0; i < raw.length; i += 7) if (mask.person[i]) inP.push(raw[i]);
  const lo = G.percentile(inP, 0.01), hi = G.percentile(inP, 0.99), gray = raw.map(v => Math.min(1, Math.max(0, (v - lo) / (hi - lo))));
  // Sharpness: how much of the tone change around the eyes happens within a couple of pixels.
  const e1 = G.blur(gray, W, H, 1), e6 = G.blur(gray, W, H, 6), q1 = [], q6 = [];
  for (const id of [159, 145, 386, 374, 33, 263]) for (let y = -26; y < 26; y += 2) for (let x = -40; x < 40; x += 2) { const i = (Math.min(H - 3, Math.max(2, lm[id][1] + y)) | 0) * W + (Math.min(W - 3, Math.max(2, lm[id][0] + x)) | 0); q1.push(Math.abs(e1[i + 2] - e1[i - 2]) + Math.abs(e1[i + 2 * W] - e1[i - 2 * W])); q6.push(Math.abs(e6[i + 2] - e6[i - 2]) + Math.abs(e6[i + 2 * W] - e6[i - 2 * W])); }
  const sharpness = G.percentile(q1, 0.9) / (G.percentile(q6, 0.9) + 0.004);
  return { sharpness, blurry: sharpness < 1.55, photo, scale, bounds, L3, lm, M, mask, gray, raw, range: [lo, hi], fw, fh, W, H };
}

const RING = {
  eyeR: [33, 246, 161, 160, 159, 158, 157, 173, 133, 155, 154, 153, 145, 144, 163, 7],
  eyeL: [263, 466, 388, 387, 386, 385, 384, 398, 362, 382, 381, 380, 374, 373, 390, 249],
  browR: [70, 63, 105, 66, 107, 55, 65, 52, 53, 46], browL: [300, 293, 334, 296, 336, 285, 295, 282, 283, 276],
  lips: [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146],
  oval: [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109],
  nostR: [166, 79, 238, 20, 60, 75], nostL: [392, 309, 458, 250, 290, 305],
};
const PAIR = { 70: 300, 63: 293, 105: 334, 66: 296, 107: 336, 46: 276, 53: 283, 52: 282, 65: 295, 55: 285, 127: 356, 162: 389, 21: 251, 54: 284, 103: 332, 67: 297, 109: 338,
  33: 263, 133: 362, 116: 345, 117: 346, 118: 347, 119: 348, 120: 349, 121: 350, 50: 280, 205: 425, 187: 411, 207: 427, 216: 436, 212: 432, 61: 291, 122: 351, 196: 419, 3: 248,
  51: 281, 45: 275, 129: 358, 98: 327, 97: 326, 64: 294, 48: 278, 115: 344, 188: 412, 209: 429, 49: 279, 172: 397, 136: 365, 150: 379, 149: 378, 176: 400, 148: 377, 234: 454, 93: 323,
  132: 361, 58: 288, 193: 417, 226: 446, 204: 424, 160: 387, 158: 385, 153: 380, 144: 373, 247: 467, 30: 260, 27: 257, 56: 286, 190: 414, 81: 311, 78: 308, 178: 402, 37: 267, 181: 405, 84: 314, 123: 352, 40: 270, 91: 321 };
const flip = a => a.map(i => PAIR[i] ?? i);

// Head planes, in the spirit of the Asaro planes of the head: each named, each a handful of landmarks.
const SIDE_PLANES = [
  ['side of the forehead', 'forehead', [54, 67, 105, 70, 127, 162]],
  ['upper eye socket', 'eyes', [70, 105, 107, 193, 133, 33, 226]],
  ['under the eye', 'eyes', [226, 33, 133, 193, 122, 120, 118, 117]],
  ['side of the nose', 'nose', [193, 196, 51, 45, 98, 129, 209, 122]],
  ['front of the cheek', 'cheeks', [117, 118, 120, 122, 209, 129, 216, 187, 50]],
  ['cheekbone', 'cheeks', [127, 70, 226, 117, 50, 123, 234]],
  ['side of the cheek', 'cheeks', [234, 123, 50, 187, 172, 58, 132]],
  ['corner of the jaw', 'mouth', [187, 216, 61, 204, 176, 149, 150, 172]],
];
const MID_PLANES = [
  ['front of the forehead', 'forehead', [67, 109, 10, 338, 297, 334, 336, 107, 105]],
  ['between the brows', 'forehead', [107, 336, 417, 193]],
  ['bridge of the nose', 'nose', [193, 417, 419, 281, 51, 196]],
  ['ball of the nose', 'nose', [51, 281, 275, 1, 45]],
  ['under the nose', 'nose', [98, 45, 1, 275, 327, 2]],
  ['above the mouth', 'mouth', [129, 98, 2, 327, 358, 436, 291, 0, 61, 216]],
  ['mouth', 'mouth', [61, 0, 291, 17]],
  ['below the mouth', 'mouth', [61, 17, 291, 424, 200, 204]],
  ['chin', 'mouth', [204, 200, 424, 400, 377, 152, 148, 176]],
];

export function shapes(A, lm = A.lm) {
  const { mask, gray, fh } = A, P = ids => ids.map(i => lm[i]), big = fh * fh;
  const S = {};
  // ---- 1. Envelope
  const headM = G.or(mask.hair, mask.face), chinY = lm[152][1];
  for (let i = 0; i < headM.length; i++) if (((i / W) | 0) > chinY + fh * 0.03) headM[i] = 0;
  const head = G.components(headM, W, H)[0];
  const hc = G.contour(head.mask, W, H), ha = G.polyArea(G.hull(hc)); // a sixth line only when five would miss by a lot
  const onPaper = p => p[0] > 10 && p[1] > 10 && p[0] < W - 10 && p[1] < H - 10;
  S.envelope = G.envelope(hc, 5, onPaper); if ((G.polyArea(S.envelope) > ha * 1.09 || !S.envelope.every(onPaper))) S.envelope = G.envelope(hc, 6, onPaper);
  // ---- 2. Blocks. The face runs up under the hair so the two always meet without a gap.
  const oval = G.fillMask([P(RING.oval)], W, H);
  const one = (m, o) => { const c = G.components(m, W, H)[0]; return c && c.area > big * 0.02 ? G.simplify(c.mask, W, H, o) : null; };
  const sm = (m, k) => G.smooth(m, W, H, fh * k);
  const open = (m, k) => sm(G.dilate(G.erode(sm(m, 0.03), W, H, fh * k), W, H, fh * k), 0.04);
  S.blocks = {
    shoulders: one(sm(mask.clothes, 0.06), { min: 5, max: 9, target: 0.95 }),
    neck: one(sm(G.dilate(mask.neck, W, H, fh * 0.03), 0.04), { min: 4, max: 8, target: 0.93 }),
    face: one(sm(G.or(oval, mask.face), 0.05), { min: 6, max: 9, target: 0.965 }),
    hair: one(sm(mask.hair, 0.05), { min: 6, max: 10, target: 0.9 }),
  };
  // ---- Tone map with eyes, brows, lips and nostrils painted out, so they cannot leak into the big shapes
  const feat = G.dilate(G.fillMask([RING.eyeR, RING.eyeL, RING.browR, RING.browL, RING.lips, RING.nostR, RING.nostL].map(P), W, H), W, H, fh * 0.025);
  const skin = G.or(G.or(mask.face, mask.neck), G.minus(oval, mask.hair)), clean = G.minus(skin, feat);
  const bigTone = G.maskedBlur(gray, clean, W, H, fh * 0.022);
  const v = []; const faceOnly = G.and(clean, G.or(mask.face, oval));
  for (let i = 0; i < clean.length; i += 5) if (faceOnly[i]) v.push(bigTone[i]);
  const [t1, t2] = G.otsu3(v); S.cuts = [t1, t2]; S.spread = G.percentile(v, 0.95) - G.percentile(v, 0.05); S.contrast = S.spread * (A.range[1] - A.range[0]) / Math.max(0.35, A.range[1]); // light against shadow on the skin, as shot
  const pick = (m, minA, o) => G.components(m, W, H).filter(c => c.area > big * minA).map(c => ({ ...c, poly: G.simplify(c.mask, W, H, o) })).filter(c => c.poly);
  const tone = (m) => { let s = 0, n = 0; for (let i = 0; i < m.length; i += 3) if (m[i]) { s += gray[i]; n++; } return n ? s / n : 1; };
  S.tone = { hair: tone(mask.hair), clothes: tone(mask.clothes) };
  const eT = lm[105][1] - fh * 0.05, eB = lm[2][1] + fh * 0.1, earM = sm(G.minus(mask.face, G.dilate(oval, W, H, fh * 0.015)).map((q, i) => (q && i > eT * W && i < eB * W ? 1 : 0)), 0.02);
  S.ears = G.components(earM, W, H).filter(c => c.area > big * 0.006 && c.cy > lm[105][1] - fh * 0.05 && c.cy < lm[152][1] - fh * 0.15).slice(0, 2).map(c => ({ poly: G.simplify(c.mask, W, H, { min: 4, max: 6, target: 0.9 }), tone: tone(c.mask) })).filter(e => e.poly);
  const flesh = G.minus(skin, G.dilate(earM, W, H, fh * 0.02)); // ears wait for their own step
  // ---- 3 & 4. Two tones, then a middle tone
  const dark = Uint8Array.from(bigTone, (q, i) => (flesh[i] && q < t1 ? 1 : 0)), midm = Uint8Array.from(bigTone, (q, i) => (flesh[i] && q < t2 ? 1 : 0)); // runs under the shadow, so no gaps
  S.shadow = pick(open(dark, 0.022), 0.012, { min: 4, max: 9, target: 0.88 });
  const under = S.shadow.length ? G.fillMask(S.shadow.map(c => c.poly), W, H) : new Uint8Array(W * H);
  S.mid = pick(open(midm, 0.03), 0.014, { min: 4, max: 9, target: 0.86 }).filter(c => G.area(G.minus(c.mask, under)) > big * 0.016);
  // ---- 5. Planes, each toned from the photo; a plane cut by a big shadow is split along it
  const shadowM = S.shadow.length ? G.fillMask(S.shadow.map(c => c.poly), W, H) : new Uint8Array(W * H);
  const lvl = q => Math.max(0, Math.min(4, Math.round((q - G.percentile(v, 0.03)) / (G.percentile(v, 0.97) - G.percentile(v, 0.03)) * 4)));
  const defs = [...MID_PLANES, ...SIDE_PLANES.flatMap(([n, g, p]) => [[n, g, p, 'R'], [n, g, flip(p), 'L']])];
  // Landmarks stop short of the hairline and the face edge, so rim points are pushed out; the face block trims them.
  const mid = lm[6], up = [lm[10][0] - lm[152][0], lm[10][1] - lm[152][1]], rim = new Set(RING.oval), TOP = new Set([10, 109, 338, 67, 297, 54, 284]);
  const PO = ids => ids.map(i => { const p = lm[i]; return TOP.has(i) ? [p[0] + up[0] * 0.26 + (p[0] - mid[0]) * 0.12, p[1] + up[1] * 0.26] : rim.has(i) ? G.lerp(mid, p, 1.14) : p; });
  S.planes = defs.map(([name, group, ids, side]) => {
    const poly = PO(ids), pm = G.and(G.fillMask([poly], W, H), skin), a = G.polyArea(poly);
    const med = m => { const q = []; for (let i = 0; i < m.length; i++) if (m[i] && clean[i]) q.push(bigTone[i]); return q.length > 40 ? G.percentile(q, 0.5) : null; };
    const inn = G.and(pm, shadowM), out = G.minus(pm, shadowM), fi = G.area(inn) / (G.area(pm) || 1);
    const whole = med(pm) ?? 0.6;
    return { name, group, side, poly, area: a, level: lvl(whole), split: fi > 0.22 && fi < 0.78 ? [lvl(med(inn) ?? whole), lvl(med(out) ?? whole)] : null };
  }).filter(p => p.area > big * 0.0012);
  const mo = S.planes.find(p => p.name === 'mouth'), ab = S.planes.find(p => p.name === 'above the mouth'); if (mo && ab) { mo.level = ab.level; mo.split = null; }
  // ---- 6. Features from simple shapes
  const iris = [[468, 469, 470, 471, 472], [473, 474, 475, 476, 477]].map(q => ({ c: lm[q[0]], r: G.mean(q.slice(1).map(i => [G.dist(lm[i], lm[q[0]]), 0]))[0] }));
  const eye = f => {
    const e = { lids: P(f([33, 160, 158, 133, 153, 144])), upper: P(f([33, 160, 158, 133])), lower: P(f([133, 153, 144, 33])), crease: P(f([247, 30, 27, 56, 190])), brow: P(f([46, 70, 105, 107, 55, 52])) };
    const c = G.mean(e.lids); e.iris = G.dist(iris[0].c, c) < G.dist(iris[1].c, c) ? iris[0] : iris[1]; e.w = G.dist(e.upper[0], e.upper[3]); return e;
  };
  S.eyes = [eye(a => a), eye(flip)].sort((a, b) => a.iris.c[0] - b.iris.c[0]);
  S.nose = { wingR: P([49, 129, 98]), wingL: P(flip([49, 129, 98])), base: P([98, 97, 2, 326, 327]), ball: P([51, 281, 275, 1, 45]), bridge: P([193, 196, 51]), bridge2: P(flip([193, 196, 51])), nostrils: [P(RING.nostR), P(RING.nostL)] };
  const gap = G.dist(lm[13], lm[14]) / fh;
  S.mouth = { open: gap > 0.02, line: P([61, 81, 13, 311, 291]), lineLow: P([61, 178, 14, 402, 291]), upper: P([61, 40, 37, 0, 267, 270, 291, 311, 13, 81]), lower: P([61, 178, 14, 402, 291, 321, 405, 181, 91]), shadow: P([181, 405, 424, 200, 204]).map((p, i) => i > 1 ? G.lerp(p, lm[17], 0.45) : p) };
  // ---- 7. Edges: how quickly does the tone change across each side of the shadow shapes?
  const fine = G.blur(gray, W, H, 1), at = p => fine[Math.max(0, Math.min(H - 1, p[1] | 0)) * W + Math.max(0, Math.min(W - 1, p[0] | 0))];
  S.edges = [];
  const sides = (poly, src) => poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length], L = G.dist(a, b); if (L < fh * 0.06) return;
    if ([a, b].every(p => p[1] > H - 12 || p[0] < 12 || p[0] > W - 12)) return;
    const md = G.lerp(a, b, 0.5), mi = (md[1] | 0) * W + (md[0] | 0); if (src !== 'hair' && (mask.hair[mi] || md[1] < lm[10][1])) return;
    const n = [(b[1] - a[1]) / L, (a[0] - b[0]) / L]; let q = [];
    for (let t = 0.15; t < 0.9; t += 0.1) { // steepest short step versus the whole change, searched around the line
      const c = G.lerp(a, b, t); let st = 0, mn = 1, mx = 0;
      for (let k = -30; k <= 30; k += 3) { const o = [c[0] + n[0] * k, c[1] + n[1] * k], o2 = [c[0] + n[0] * (k + 7), c[1] + n[1] * (k + 7)]; const u = at(o), w2 = at(o2); st = Math.max(st, Math.abs(u - w2)); mn = Math.min(mn, u); mx = Math.max(mx, u); }
      q.push([st / (mx - mn + 0.08), mx - mn]);
    }
    const mm = G.lerp(a, b, 0.5); if (S.edges.some(e => { const u = [(e.b[0] - e.a[0]), (e.b[1] - e.a[1])], l = Math.hypot(...u), v = [mm[0] - e.a[0], mm[1] - e.a[1]], t = (v[0] * u[0] + v[1] * u[1]) / l / l; return t > -0.1 && t < 1.1 && Math.abs(v[0] * u[1] - v[1] * u[0]) / l < fh * 0.045 && Math.abs(u[0] * n[0] + u[1] * n[1]) / l < 0.35; })) return;
    q.sort((x, y) => x[0] - y[0]); const m = q[q.length >> 1]; S.edges.push({ a, b, sharp: m[0] > 0.5 && m[1] > 0.16, src });
  });
  S.shadow.slice(0, 5).forEach(s => sides(s.poly, 'shadow'));
  if (S.blocks.face) sides(S.blocks.face, 'face');
  if (S.blocks.hair) sides(S.blocks.hair, 'hair');
  // ---- 8. Darkest accents and brightest lights, inside the face only
  const f2 = G.blur(gray, W, H, 3), faceIn = G.or(oval, G.fillMask([S.mouth.upper], W, H)), fv = []; for (let i = 0; i < f2.length; i += 3) if (faceIn[i] && !mask.hair[i]) fv.push(f2[i]);
  const dk = G.percentile(fv, 0.045), lt = G.percentile(fv, 0.955);
  S.accents = pick(Uint8Array.from(f2, (q, i) => (faceIn[i] && !mask.hair[i] && q < dk ? 1 : 0)), 0.0006, { min: 4, max: 7, target: 0.85 }).slice(0, 9);
  S.lights = pick(sm(Uint8Array.from(f2, (q, i) => (faceIn[i] && clean[i] && q > lt ? 1 : 0)), 0.012), 0.0012, { min: 4, max: 6, target: 0.85 }).slice(0, 5);
  // ---- Hair: dark clumps and light clumps
  const hb = G.blur(gray, W, H, fh * 0.012), hv = []; for (let i = 0; i < hb.length; i += 5) if (mask.hair[i]) hv.push(hb[i]);
  if (hv.length) { const a = G.percentile(hv, 0.3), b = G.percentile(hv, 0.82);
    S.hairDark = pick(sm(Uint8Array.from(hb, (q, i) => (mask.hair[i] && q < a ? 1 : 0)), 0.02), 0.006, { min: 4, max: 8, target: 0.82 }).slice(0, 4);
    S.hairLight = pick(sm(Uint8Array.from(hb, (q, i) => (mask.hair[i] && q > b ? 1 : 0)), 0.015), 0.002, { min: 4, max: 7, target: 0.82 }).slice(0, 4);
  } else S.hairDark = S.hairLight = [];
  S.loomis = loomis(A, lm);
  S.clean = clean; S.skin = skin; S.bigTone = bigTone; S.oval = oval;
  return S;
}

// Ball-and-plane head, placed in 3D from the measured head rotation, then projected back on the photo.
export function loomis(A, lm) {
  const m = A.M, col = i => { const v = [m[i * 4], m[i * 4 + 1], m[i * 4 + 2]], l = Math.hypot(...v); return v.map(q => q / l); };
  const X = col(0), Y = col(1), Z = col(2), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const toHead = i => { const p = [lm[i][0], -lm[i][1], -A.L3[i][2]]; return [dot(p, X), dot(p, Y), dot(p, Z)]; };
  const toImg = p => { const c = [0, 1, 2].map(k => p[0] * X[k] + p[1] * Y[k] + p[2] * Z[k]); return Object.assign([c[0], -c[1]], { z: c[2] }); };
  const av = (ids, k) => ids.reduce((s, i) => s + toHead(i)[k], 0) / ids.length;
  const brow = av([105, 334, 107, 336], 1), nose = av([2], 1), chin = av([152], 1), cx = av([9, 168, 6, 152], 0), front = av([9], 2);
  const hw = (av([356, 454], 0) - av([127, 234], 0)) / 2 * 0.97, third = brow - nose, R = Math.hypot(hw, third), r = third, c = [cx, brow, front - R * 0.98];
  const arc = (f, a, b, n = 40) => Array.from({ length: n + 1 }, (_, i) => toImg(f(a + (b - a) * i / n)));
  const vis = pts => { let best = [], cur = []; const cz = toImg(c).z; for (const p of pts) { if (p.z >= cz - 1) cur.push(p); else { if (cur.length > best.length) best = cur; cur = []; } } return cur.length > best.length ? cur : best; };
  const PI = Math.PI, side = s => arc(t => [c[0] + s * hw, c[1] + r * Math.cos(t), c[2] + r * Math.sin(t)], 0, 2 * PI);
  const sideCross = s => [[toImg([c[0] + s * hw, c[1] + r, c[2]]), toImg([c[0] + s * hw, c[1] - r, c[2]])], [toImg([c[0] + s * hw, c[1], c[2] - r]), toImg([c[0] + s * hw, c[1], c[2] + r])]];
  const near = X[2] > 0 ? 1 : -1, yaw = Math.asin(Z[0]) * 180 / PI, pitch = Math.asin(-Z[1]) * 180 / PI, roll = Math.atan2(X[1], X[0]) * 180 / PI;
  // horizontal face lines wrap around the front of a box-like face, half width narrowing towards the chin
  const wrap = (y, k) => arc(t => [c[0] + hw * k * Math.sin(t), y, c[2] + R * 0.98 * (0.62 + 0.38 * Math.cos(t)) - (1 - k) * R * 0.1], -PI / 2 * 0.92, PI / 2 * 0.92, 24);
  const hair = brow + third;
  return { ball: { c: toImg(c), r: R }, near, yaw, pitch, roll, sides: Math.abs(yaw) < 9 ? [side(-1), side(1)] : [side(near)], cross: Math.abs(yaw) < 9 ? [] : sideCross(near),
    brow: vis(arc(t => [c[0] + R * Math.sin(t), c[1], c[2] + R * Math.cos(t)], -PI, PI, 80)),
    centre: [...vis(arc(t => [c[0], c[1] + R * Math.sin(t), c[2] + R * Math.cos(t)], PI * 0.5, -PI * 0.13, 30)), toImg([c[0], nose, front]), toImg([c[0], chin, front - R * 0.04])],
    thirds: { hair: wrap(hair, 0.9), brow: wrap(brow, 1), nose: wrap(nose, 0.92), chin: wrap(chin, 0.45) },
    jaw: [127, 58, 172, 149, 152, 378, 397, 288, 356].map(i => lm[i]), measured: { upper: third, lower: nose - chin } };
}
