// Sketch -> layout. Pure geometry with no graphics, so it can be tested alone (test.mjs).
// Drawing space is 1600 x 900.
import { readLabel, byId } from './catalog.js';
export const W = 1600, H = 900;
const FOV = 38 * Math.PI / 180, TAN = Math.tan(FOV / 2);

export function bounds(strokes) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const s of strokes) for (let i = 0; i < s.p.length; i += 2) { x0 = Math.min(x0, s.p[i]); x1 = Math.max(x1, s.p[i]); y0 = Math.min(y0, s.p[i + 1]); y1 = Math.max(y1, s.p[i + 1]); }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}
function near(a, b, A, B, gap) {
  if (A.x0 - gap > B.x1 || B.x0 - gap > A.x1 || A.y0 - gap > B.y1 || B.y0 - gap > A.y1) return false;
  const inside = (p, q) => p.x0 >= q.x0 - 4 && p.x1 <= q.x1 + 4 && p.y0 >= q.y0 - 4 && p.y1 <= q.y1 + 4;
  if (inside(A, B) || inside(B, A)) return true; // windows in a house, eyes in a face
  const seg = (px, py, q, i) => { // distance from a point to one segment
    const ax = q[i], ay = q[i + 1], bx = q[i + 2] ?? ax, by = q[i + 3] ?? ay, dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
    const t = l ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)) : 0;
    return Math.hypot(px - ax - t * dx, py - ay - t * dy);
  };
  const scan = (p, q) => { for (let i = 0; i < p.length; i += 2) for (let j = 0; j < q.length; j += 2) if (seg(p[i], p[i + 1], q, j) < gap) return true; return false; };
  return scan(a.p, b.p) || scan(b.p, a.p);
}
// Strokes of one colour that touch or nearly touch are one drawing.
export function drawings(strokes) {
  const B = strokes.map(s => bounds([s])), parent = strokes.map((_, i) => i), root = i => parent[i] === i ? i : (parent[i] = root(parent[i]));
  for (let i = 0; i < strokes.length; i++) for (let j = 0; j < i; j++) {
    const a = strokes[i], b = strokes[j];
    if (a.c !== b.c || (a.l || '') !== (b.l || '') || root(i) === root(j)) continue;
    if (near(a, b, B[i], B[j], 24 + (a.w + b.w) / 2)) parent[root(i)] = root(j);
  }
  const m = new Map(); strokes.forEach((s, i) => { const r = root(i); m.has(r) ? m.get(r).push(s) : m.set(r, [s]); });
  return [...m.values()].map(ss => ({ key: ss[0].id, color: ss[0].c, own: ss[0].l || '', strokes: ss, ...bounds(ss) }));
}
export function labelled(frame, cast = []) {
  return drawings(frame.strokes).map(d => {
    const label = d.own || frame.labels[d.color] || ''; let r = readLabel(label, cast);
    if (!r && d.w > W * .55 && d.h < H * .12) r = { special: 'horizon', words: '', text: '', auto: true };
    return { ...d, label, read: r };
  }).filter(d => !(d.w < 10 && d.h < 10 && !d.label));
}

// natural(id, d) -> {w, h, d} real size in metres of the model for a drawing (after posing)
export function solve(frame, cast, natural) {
  const all = labelled(frame, cast), sp = {}, objs = [], missing = [];
  for (const d of all) {
    if (!d.read) missing.push(d);
    else if (d.read.special) (sp[d.read.special] ??= []).push(d);
    else objs.push(d);
  }
  // Both edges of a road or river are one road
  for (const k of ['road', 'river']) if (sp[k]?.length > 1) { const s = sp[k].flatMap(d => d.strokes); sp[k] = [{ ...sp[k][0], strokes: s, ...bounds(s) }]; }
  const hz = sp.horizon?.[0];
  let hy = hz ? (hz.y0 + hz.y1) / 2 : null;
  if (hy == null) { // no horizon drawn: just above the middle, but above where people stand
    const feet = objs.filter(o => o.read.id && byId[o.read.id]?.kind !== 'b').map(o => o.y1).filter(y => y < H * .97);
    hy = Math.min(H * .47, feet.length ? Math.min(...feet) - 60 : H);
    hy = Math.max(hy, H * .12);
  }
  hy = Math.max(-H * .3, Math.min(H * 1.3, hy));
  const ndc = y => 1 - 2 * y / H, pitch = -Math.atan(ndc(hy) * TAN);
  const elev = y => pitch + Math.atan(ndc(y) * TAN); // angle above the horizon
  const tE = y => Math.tan(elev(y));
  const xAt = (x, y, d) => { // sideways metres at forward distance d
    const vx = (2 * x / W - 1) * TAN * W / H, vy = ndc(y) * TAN, f = Math.cos(pitch) - vy * Math.sin(pitch);
    return vx * d / f;
  };
  for (const o of objs) {
    o.kind = o.read.id ? byId[o.read.id].kind : 'p';
    o.size = natural(o.read.id, o);
    o.fly = /plane|helicopter|bird|bat$|bee|dragon|wyvern|robot_flyer|rocket|meteor|balloon|pendant|satellite|speeder|cargo_ship/.test(o.read.id || '') && o.y1 < hy + 30;
    // A person running off the bottom edge is a close-up: judge how much shows from how wide they are
    o.cut = o.kind === 'c' && (o.y1 > H - 14 || o.read.close);
    if (o.cut) o.seen = o.read.close ? .55 : Math.max(.45, Math.min(o.size.h, .62 * o.h / Math.max(60, o.w)));
  }
  // Someone drawn only from a counter or wall upwards is standing behind it
  for (const o of objs) if (o.kind === 'c' && !o.cut) {
    const cx = (o.x0 + o.x1) / 2;
    o.behind = objs.find(s => /counter|desk|table|wall|fence|barrier/.test(s.read.id || '') && cx > s.x0 && cx < s.x1 && o.y1 > s.y0 - 26 && o.y1 < s.y0 + s.h * .35);
  }
  // Camera height: a drawing of known real size, standing on the ground, fixes it exactly
  const est = [];
  for (const o of objs) {
    if (o.fly || o.behind || o.kind === 'b' || o.kind === 'n' || !o.read.id) continue;
    const top = tE(o.y0), bot = -tE(o.y1);
    if (o.cut) { const d = o.seen / Math.max(.02, top - tE(Math.min(o.y1, H))); est.push([3, o.size.h - d * top]); }
    else if (bot > .012 && top + bot > .02) est.push([o.kind === 'c' ? 3 : o.h > 60 ? 1 : .2, o.size.h * bot / (bot + top)]);
  }
  let eye = 1.6;
  if (est.length) { const best = Math.max(...est.map(e => e[0])), v = est.filter(e => e[0] === best).map(e => e[1]).sort((a, b) => a - b); eye = v[v.length >> 1]; }
  else { const b = objs.find(o => o.kind === 'b' || o.kind === 'n'); if (b && -tE(b.y1) > .01) eye = Math.max(1.6, b.size.h * -tE(b.y1) / Math.max(.02, tE(b.y0) - tE(b.y1)) * .6); }
  eye = Math.max(.35, Math.min(45, eye));

  for (const o of objs) {
    const cx = (o.x0 + o.x1) / 2, bot = -tE(o.y1), top = tE(o.y0), span = Math.max(.004, top + bot);
    let y = 0, d;
    if (o.read.id === 'x_mountain') d = 420;
    else if (o.cut) d = o.seen / Math.max(.02, top - tE(Math.min(o.y1, H)));
    else if (o.fly) d = Math.min(300, o.size.h / span);
    else if (bot > .006) d = Math.min(260, eye / bot);
    else d = Math.max(eye / .02, Math.min(160, o.size.h / span)); // feet above the horizon: far off, on the ground
    d = Math.max(.6, d);
    if (o.fly) y = eye - d * bot;
    Object.assign(o, { depth: d, y, x: xAt(cx, (o.y0 + o.y1) / 2, d) });
    const hM = o.cut ? o.size.h : Math.max(.02, (o.fly ? d * span : eye + d * top - y));
    const wM = Math.abs(xAt(o.x1, (o.y0 + o.y1) / 2, d) - xAt(o.x0, (o.y0 + o.y1) / 2, d));
    o.want = { w: Math.max(.02, wM), h: hM };
  }
  for (const o of objs) if (o.behind) { const d = o.behind.depth + .75; Object.assign(o, { depth: d, y: 0, x: xAt((o.x0 + o.x1) / 2, o.y0, d), want: { w: o.size.w, h: o.size.h } }); }
  // Small things drawn on a table, shelf, counter or car sit on it
  for (const o of objs) {
    if (o.size.h > .75 || o.fly || !['p', 'a'].includes(o.kind)) continue;
    const cx = (o.x0 + o.x1) / 2;
    const t = objs.filter(s => s !== o && (s.kind === 's' || s.kind === 'v') && cx > s.x0 - 10 && cx < s.x1 + 10 && o.y1 < s.y0 + s.h * .65 && o.y1 > s.y0 - 40).sort((a, b) => a.y0 - b.y0)[0];
    if (!t) continue;
    const d = t.depth;
    Object.assign(o, { on: t.key, depth: d, x: xAt(cx, o.y1, d), y: t.want.h, want: { w: xAt(o.x1, o.y1, d) - xAt(o.x0, o.y1, d), h: d * (tE(o.y0) - tE(o.y1)) } });
  }
  const ground = (x, y) => { const d = Math.min(400, eye / Math.max(.004, -tE(y))); return { x: xAt(x, y, d), z: -d }; };
  return { objs, sp, missing, eye, pitch, fov: 38, hy, ground, all, dir: (x, y) => ({ x: xAt(x, y, 1), y: tE(y), z: -1 }) };
}
