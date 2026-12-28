// Perspective: finds the camera that explains a drawing. Things drawn at an angle, the lines where walls meet the floor,
// doors and people all have known sizes or right angles, so one camera height and tilt fits them best. Pure geometry.
export const W = 1600, H = 900, TAN = Math.tan(19 * Math.PI / 180);
const ndc = y => 1 - 2 * y / H, hyp = Math.hypot;
export const slope = (cam, y) => Math.tan(cam.pitch + Math.atan(ndc(y) * TAN)); // rise per metre forward along a picture row
export function groundAt(cam, x, y, h = 0) { // where a picture point meets the floor (or a level h above it); null above the horizon
  const s = -slope(cam, y); if (s < .012 || cam.pitch + Math.atan(ndc(y) * TAN) < -1.5) return null; const d = (cam.eye - h) / s, vy = ndc(y) * TAN;
  return [(2 * x / W - 1) * TAN * W / H * d / (Math.cos(cam.pitch) - vy * Math.sin(cam.pitch)), -d];
}
export function project(cam, x, y, z) {
  const d = -z, cy = y - cam.eye, c = Math.cos(cam.pitch), s = Math.sin(cam.pitch), f = d * c + cy * s, u = cy * c - d * s; if (f < .08) return null;
  return [W / 2 + x / f / (TAN * W / H) * W / 2, H / 2 - u / f / TAN * H / 2];
}
export function hull(p) { p = p.toSorted((a, b) => a[0] - b[0] || a[1] - b[1]); const half = q => { const h = []; for (const c of q) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (c[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (c[0] - h.at(-2)[0]) <= 0) h.pop(); h.push(c); } return h.slice(0, -1); }; return [...half(p), ...half(p.toReversed())]; }
const signed = p => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
export const area = p => Math.abs(signed(p));
function overlap(a, b) { // area shared by two convex outlines
  let out = a; const n = b.length;
  for (let i = 0; i < n && out.length; i++) { const p = b[i], q = b[(i + 1) % n], side = r => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]), src = out; out = [];
    for (let j = 0; j < src.length; j++) { const c = src[j], d = src[(j + 1) % src.length], s = side(c), t = side(d); if (s >= 0) out.push(c); if (s * t < 0) { const k = s / (s - t); out.push([c[0] + (d[0] - c[0]) * k, c[1] + (d[1] - c[1]) * k]); } } }
  return out.length > 2 ? area(out) : 0;
}
const box = p => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of p) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return [(a + c) / 2, (b + d) / 2, c - a, d - b]; };
export function shape(cam, s, yaw, x, z) { // outline of a box standing on the floor
  const c = Math.cos(yaw), n = Math.sin(yaw), out = []; for (const i of [-.5, .5]) for (const k of [-.5, .5]) for (const j of [0, 1]) { const a = i * s.w, b = k * s.d, p = project(cam, x + a * c + b * n, j * s.h, z - a * n + b * c); if (!p) return null; out.push(p); } return hull(out);
}
function place(cam, s, yaw, t) { // slide the box until its outline is centred on the drawing
  let g = groundAt(cam, t.box[0], Math.min(H * 1.3, t.box[1] + t.box[3] * .15)); if (!g) return null; let [x, z] = g, o;
  for (let i = 0; i < 4; i++) { o = shape(cam, s, yaw, x, z); if (!o) return null; const b = box(o), p = groundAt(cam, b[0], b[1], s.h / 2), q = groundAt(cam, t.box[0], t.box[1], s.h / 2); if (!p || !q) return null; x += q[0] - p[0]; z += q[1] - p[1]; if (z > -.3 || z < -140) return null; }
  o = shape(cam, s, yaw, x, z); if (!o) return null; const A = area(o), I = overlap(o, t.hull); return { yaw, x, z, A, iou: I / (A + t.area - I) };
}
export function corner(h, b) { // is the near corner of the outline a point, with sides rising both ways? Then it is seen at an angle
  const y1 = b[1] + b[3] / 2, x0 = b[0] - b[2] / 2, low = h.filter(p => p[1] > y1 - b[3] * .07).map(p => (p[0] - x0) / b[2]); return low.length && Math.max(...low) - Math.min(...low) < .34 && Math.min(...low) > .1 && Math.max(...low) < .9;
}
export function fitBox(cam, t, step = Math.PI / 12, around = null) {
  let best = null; const list = around == null ? Array.from({ length: Math.round(Math.PI / step) }, (_, i) => i * step) : [-3, -2, -1, 0, 1, 2, 3].map(i => around + i * step);
  for (const s of t.sizes) for (const yaw of list) { const r = place(cam, s, yaw, t); if (r && (!best || r.iou > best.iou)) best = Object.assign(r, { s }); } return best;
}
export const target = (strokes, size, low) => { const p = []; for (const s of strokes) for (let i = 0; i < s.p.length; i += 2) p.push([s.p[i], s.p[i + 1]]); let h = hull(p); if (signed(h) < 0) h = h.toReversed(); return { hull: h, area: Math.max(1, area(h)), box: box(h), sizes: low ? [size, { ...size, h: size.h * low }] : [size] }; };

// ---- rooms ---- corners, floor lines and doorways from the lines labelled "wall", "room" or "doorway"
function simplify(p, e) { if (p.length < 3) return p; const a = p[0], b = p.at(-1), l = hyp(b[0] - a[0], b[1] - a[1]) || 1; let m = 0, k = 0; for (let i = 1; i < p.length - 1; i++) { const d = l < 2 ? hyp(p[i][0] - a[0], p[i][1] - a[1]) : Math.abs((b[0] - a[0]) * (a[1] - p[i][1]) - (a[0] - p[i][0]) * (b[1] - a[1])) / l; if (d > m) { m = d; k = i; } } return m > e ? [...simplify(p.slice(0, k + 1), e).slice(0, -1), ...simplify(p.slice(k), e)] : [a, b]; }
const far = (a, b) => hyp(a[0] - b[0], a[1] - b[1]);
export function roomOf(strokes) {
  const seg = []; for (const s of strokes) { const p = []; for (let i = 0; i < s.p.length; i += 2) p.push([s.p[i], s.p[i + 1]]); const q = simplify(p, 20); for (let i = 1; i < q.length; i++) if (far(q[i], q[i - 1]) > 36) seg.push([q[i - 1], q[i]]); }
  const up = ([a, b]) => Math.abs(a[0] - b[0]) < .42 * Math.abs(a[1] - b[1]); let V = seg.filter(up).map(([a, b]) => (a[1] < b[1] ? { top: a, foot: b } : { top: b, foot: a })), F = seg.filter(s => !up(s)).map(([a, b]) => (a[0] < b[0] ? [a, b] : [b, a]));
  for (let i = 0; i < V.length; i++) for (let j = V.length - 1; j > i; j--) { const a = V[i], b = V[j]; if (far(a.foot, b.top) < 40) { a.foot = b.foot; V.splice(j, 1); } else if (far(b.foot, a.top) < 40) { a.top = b.top; V.splice(j, 1); } }
  F = F.filter(([p, q]) => { // a bent door post: the slanted bit belongs to the post
    if (Math.abs(p[0] - q[0]) > .85 * Math.abs(p[1] - q[1])) return true; const [t, f] = p[1] < q[1] ? [p, q] : [q, p]; for (const v of V) { if (far(p, q) > .6 * far(v.top, v.foot)) continue; if (far(v.top, f) < 30) { v.top = t; return false; } if (far(v.foot, t) < 30) { v.foot = f; return false; } } return true; });
  V = V.filter(v => v.foot[1] - v.top[1] > 70); const pairs = [];
  for (let i = 0; i < V.length; i++) for (let j = 0; j < V.length; j++) { const a = V[i], b = V[j], w = b.top[0] - a.top[0], h = (a.foot[1] - a.top[1] + b.foot[1] - b.top[1]) / 2; if (w < 36) continue; const lid = F.find(([p, q]) => far(p, a.top) < 50 && far(q, b.top) < 50); if (lid) pairs.push({ a, b, lid, w, h }); }
  const sill = p => F.find(([a, b]) => far(a, p.a.foot) < 45 && far(b, p.b.foot) < 45), toward = p => F.some(([a, b]) => (far(b, p.a.foot) < 50 && a[1] > b[1] + 40) || (far(a, p.b.foot) < 50 && b[1] > a[1] + 40)), back = pairs.filter(p => sill(p) && (p.w > p.h * 1.25 || toward(p))).sort((a, b) => b.w - a.w)[0];
  const inner = pairs.filter(p => p !== back && p.w < p.h * 1.6), used = new Set(inner.flatMap(p => [p.a, p.b])), lids = new Set(pairs.map(p => p.lid)); let floor = F.filter(s => !lids.has(s) && far(...s) > 50);
  const doors = [], windows = []; for (const p of inner) { const s = sill(p); (s && floor.some(f => f !== s && Math.max(f[0][1], f[1][1]) > Math.max(...s.map(q => q[1])) + 40) ? windows : doors).push(p); if (s) floor = floor.filter(f => f !== s); }
  if (back) { // the far wall drawn as a rectangle, with or without lines running toward us
    const l = back.a.foot, r = back.b.foot, side = (c, s) => floor.filter(([a, b]) => far(s < 0 ? b : a, c) < 60 && (s < 0 ? a : b)[1] > c[1] + 30).map(([a, b]) => (s < 0 ? a : b))[0]; return { kind: 'box', posts: [back.a, back.b], corners: [l, r], left: side(l, -1), right: side(r, 1), doors, windows, sure: !!(side(l, -1) || side(r, 1)) };
  }
  const run = (c, s) => { // points along the floor line to one side of a corner, through doorways
    const pts = []; for (const f of floor) { const [n, m] = s < 0 ? [f[1], f[0]] : f; if ((m[0] - c[0]) * s < 40 || (n[0] - c[0]) * s < -45) continue; if (far(n, c) < 70 || doors.some(d => far(n, d.a.foot) < 70 || far(n, d.b.foot) < 70 || far(m, d.a.foot) < 70 || far(m, d.b.foot) < 70)) pts.push(n, m); } if (!pts.length) return null;
    let k = 0, w = 0; for (const p of pts) { const dx = (p[0] - c[0]) * s; if (dx < 25) continue; k += dx * (p[1] - c[1]); w += dx * dx; } return w ? [c[0] + s * 400, c[1] + 400 * k / w] : null; };
  let best = null; for (const v of V) if (!used.has(v)) { const l = run(v.foot, -1), r = run(v.foot, 1); if (l && r) best ??= { c: v.foot, l, r, n: 2 }; }
  if (!best) for (const a of floor) for (const b of floor) if (a !== b && far(a[1], b[0]) < 45 && a[0][1] > a[1][1] + 25 && b[1][1] > b[0][1] + 25) { const c = [(a[1][0] + b[0][0]) / 2, (a[1][1] + b[0][1]) / 2], l = run(c, -1), r = run(c, 1); if (l && r) best ??= { c, l, r, n: 1 }; }
  if (best && best.l[1] > best.c[1] - 10 && best.r[1] > best.c[1] - 10 && best.l[1] + best.r[1] > 2 * best.c[1] + 40) return { kind: 'corner', corners: [best.c], left: best.l, right: best.r, doors, windows, sure: true };
  floor.sort((a, b) => (b[1][0] - b[0][0]) - (a[1][0] - a[0][0])); const line = floor.find(f => f[1][0] - f[0][0] > W * .3) || (doors.length && floor[0]); if (line && !(pairs.length && !doors.length && !windows.length)) return { kind: 'line', line, doors, windows, sure: false };
  return doors.length ? { kind: 'doors', doors, windows, sure: false } : null;
}
const dirOf = (a, b) => { const x = b[0] - a[0], z = b[1] - a[1], l = hyp(x, z) || 1; return [x / l, z / l]; };
function square(cam, c, l, r) { // the two floor lines of a corner on the ground, and how far from a right angle they are
  const C = groundAt(cam, ...c), L = groundAt(cam, ...l), R = groundAt(cam, ...r); if (!C || !L || !R) return null; const a = dirOf(C, L), b = dirOf(C, R); return { C, a, b, off: Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1]))) - Math.PI / 2 };
}

// known: [{foot:[x,y], top:[x,y], h, w}] upright things of known height; boxes: [{hull, area, box, sizes, w}]
const memo = new Map();
export function findCamera(q) { const k = JSON.stringify(q); let v = memo.get(k); if (!v) { if (memo.size > 60) memo.clear(); memo.set(k, v = fitCamera(q)); } return { ...v }; }
function fitCamera({ boxes, known, room, pitch = null, guess = -.25 }) {
  const cost = cam => {
    let c = .1 * ((cam.pitch - guess) / .7) ** 2 + .07 * Math.log(cam.eye / 2) ** 2 + (cam.eye > 5 ? .05 * (cam.eye - 5) : 0) + (cam.pitch > .1 ? cam.pitch : 0);
    for (const b of boxes) { const f = b.near == null ? fitBox(cam, b) : fitBox(cam, b, .07, b.near); c += b.w * (f ? 1 - f.iou + .25 * Math.min(1, Math.abs(Math.log(f.A / b.area))) : 1.4); }
    for (const k of known) { const g = groundAt(cam, ...k.foot); if (!g) { c += k.w * 1.5; continue; } const h = cam.eye - g[1] * slope(cam, k.top[1]); c += k.w * Math.min(1.5, h > .05 ? Math.log(h / k.h) ** 2 * 2.2 : 1.5); }
    if (room?.kind === 'corner') { const q = square(cam, room.corners[0], room.left, room.right); c += q ? .9 * Math.min(1.2, (q.off / .5) ** 2) : 1.6; }
    if (room?.kind === 'box') { const [l, r] = room.corners; for (const q of [room.left && square(cam, l, room.left, r), room.right && square(cam, r, l, room.right)]) if (q) c += .5 * Math.min(1.2, (q.off / .5) ** 2); }
    return c;
  };
  let best = { v: 1e9 }; const tryIt = (p, e) => { const v = cost({ pitch: p, eye: e }); if (v < best.v) best = { v, pitch: p, eye: e }; };
  const P = pitch != null ? [pitch] : [.05, 0, -.06, -.13, -.2, -.28, -.36, -.45, -.54, -.64, -.75, -.87, -1]; for (const p of P) for (const e of [.7, 1, 1.4, 1.8, 2.3, 2.9, 3.6, 4.6, 6, 8]) tryIt(p, e);
  for (let dp = .05, de = .14; dp > .006; dp /= 2, de /= 2) for (let i = 0; i < 3; i++) { const { pitch: p, eye: e } = best; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) if (pitch == null || !a) tryIt(Math.max(-1.05, p + a * dp), e * (1 + b * de)); if (best.pitch === p && best.eye === e) break; }
  for (const b of boxes) b.near = fitBox(best, b)?.yaw; best.v = 1e9; tryIt(best.pitch, best.eye); // then once more with fine turns
  for (let dp = .05, de = .16; dp > .004; dp /= 2, de /= 2) for (let i = 0; i < 4; i++) { const { pitch: p, eye: e } = best; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) if (pitch == null || !a) tryIt(Math.max(-1.05, p + a * dp), e * (1 + b * de)); if (best.pitch === p && best.eye === e) break; for (const b of boxes) b.near = fitBox(best, b, .07, b.near)?.yaw ?? b.near; }
  return best;
}
// Walls on the floor plan: { p: point, u: direction along the wall, n: normal into the room, a, b: extent along u, doors: [{ t0, t1 }] }
export function walls(cam, room) {
  if (!room) return null; const out = [], R = 16, near = C => Math.max(3, -C[1] + 3), wall = (p, u, a, b) => { let n = [-u[1], u[0]]; if ((0 - p[0]) * n[0] + (0 - p[1]) * n[1] < 0) n = [-n[0], -n[1]]; const w = { p, u, n, a, b, doors: [] }; out.push(w); return w; };
  if (room.kind === 'corner') { const q = square(cam, room.corners[0], room.left, room.right); if (!q) return null; const m = [q.a[0] + q.b[0], q.a[1] + q.b[1]], l = hyp(...m) || 1, c = [m[0] / l, m[1] / l], k = Math.SQRT1_2, r1 = [c[0] * k - c[1] * k, c[0] * k + c[1] * k], r2 = [c[0] * k + c[1] * k, -c[0] * k + c[1] * k], [a, b] = r1[0] * q.a[0] + r1[1] * q.a[1] > r2[0] * q.a[0] + r2[1] * q.a[1] ? [r1, r2] : [r2, r1]; if (c[1] < .05) return null; wall(q.C, a, 0, R); wall(q.C, b, 0, R); }
  else if (room.kind === 'box') { const L = groundAt(cam, ...room.corners[0]), Q = groundAt(cam, ...room.corners[1]); if (!L || !Q) return null; const u = dirOf(L, Q), len = hyp(Q[0] - L[0], Q[1] - L[1]), w = wall(L, u, 0, len); wall(L, w.n, 0, near(L)); wall(Q, w.n, 0, near(Q)); }
  else { const d = room.doors[0], ln = room.line || [d.a.foot, d.b.foot], A = groundAt(cam, ...ln[0]), B = groundAt(cam, ...ln[1]); if (!A || !B) return null; let u = dirOf(A, B); if (Math.abs(u[1]) < .3 || room.kind === 'doors') u = [1, 0]; wall([(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], u, -R, R); }
  for (const d of room.doors) { // hang each doorway on the wall it was drawn on
    const A = groundAt(cam, ...d.a.foot), B = groundAt(cam, ...d.b.foot); if (!A || !B) continue; const m = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], w = out.map(w => [Math.abs((m[0] - w.p[0]) * w.n[0] + (m[1] - w.p[1]) * w.n[1]), w]).filter(([, w]) => { const t = (m[0] - w.p[0]) * w.u[0] + (m[1] - w.p[1]) * w.u[1]; return t > w.a - .5 && t < w.b + .5; }).sort((a, b) => a[0] - b[0])[0]?.[1]; if (!w) continue;
    const at = q => (q[0] - w.p[0]) * w.u[0] + (q[1] - w.p[1]) * w.u[1], c = (at(A) + at(B)) / 2, half = Math.max(.45, Math.min(1.3, Math.abs(at(A) - at(B)) / 2)); w.doors.push({ t0: Math.max(w.a + .1, c - half), t1: c + half, h: 2.08 });
  }
  return out;
}
export function onWall(ws, cam, x, y) { // the spot on a wall behind a picture point
  const vy = ndc(y) * TAN, c = Math.cos(cam.pitch), s = Math.sin(cam.pitch), vx = (2 * x / W - 1) * TAN * W / H, dx = vx, dz = -(c - vy * s), dy = vy * c + s; let best = null;
  for (const w of ws) { const k = dx * w.n[0] + dz * w.n[1]; if (k > -1e-3) continue; const t = (w.p[0] * w.n[0] + w.p[1] * w.n[1]) / k; if (t <= 0) continue; const u = (dx * t - w.p[0]) * w.u[0] + (dz * t - w.p[1]) * w.u[1]; if (u < w.a - .2 || u > w.b + .2) continue; if (!best || t < best.t) best = { t, u, y: cam.eye + dy * t, wall: w, x: dx * t, z: dz * t }; } return best;
}
