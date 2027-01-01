// Sketch -> layout. Pure geometry with no graphics, so it can be tested alone (test.mjs).
// Drawing space is 1600 x 900.
import { readLabel, byId, GROUND } from './catalog.js';
import { readPose, facing } from './pose.js';
import * as view from './view.js';
import { sense } from './sense.js';
import { camera, read, slant, profile, cropped, inside, MOUNT, sitTop } from './infer.js';
export const W = 1600, H = 900;
const FOV = 38 * Math.PI / 180, WIDE = Math.tan(FOV / 2);
const kindId = id => byId[id]?.kind || 'p';

export function bounds(strokes) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const s of strokes) for (let i = 0; i < s.p.length; i += 2) { x0 = Math.min(x0, s.p[i]); x1 = Math.max(x1, s.p[i]); y0 = Math.min(y0, s.p[i + 1]); y1 = Math.max(y1, s.p[i + 1]); }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}
const seg = (px, py, q, i) => { // distance from a point to one segment
  const ax = q[i], ay = q[i + 1], bx = q[i + 2] ?? ax, by = q[i + 3] ?? ay, dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
};
function gapOf(a, b) { let m = 1e9; const scan = (p, q) => { for (let i = 0; i < p.length; i += 2) for (let j = 0; j < q.length; j += 2) m = Math.min(m, seg(p[i], p[i + 1], q, j)); }; for (const s of a) for (const t of b) { scan(s.p, t.p); scan(t.p, s.p); } return m; }
function near(a, b, A, B, gap) {
  if (A.x0 - gap > B.x1 || B.x0 - gap > A.x1 || A.y0 - gap > B.y1 || B.y0 - gap > A.y1) return false;
  const inside = (p, q) => p.x0 >= q.x0 - 4 && p.x1 <= q.x1 + 4 && p.y0 >= q.y0 - 4 && p.y1 <= q.y1 + 4;
  if (inside(A, B) || inside(B, A)) return true; // windows in a house, eyes in a face
  const scan = (p, q) => { for (let i = 0; i < p.length; i += 2) for (let j = 0; j < q.length; j += 2) if (seg(p[i], p[i + 1], q, j) < gap) return true; return false; };
  return scan(a.p, b.p) || scan(b.p, a.p);
}
// Strokes of one colour that touch or nearly touch are one drawing. A limb or head drawn a little apart joins its body.
export function drawings(strokes) {
  const B = strokes.map(s => bounds([s])), parent = strokes.map((_, i) => i), root = i => parent[i] === i ? i : (parent[i] = root(parent[i]));
  for (let i = 0; i < strokes.length; i++) for (let j = 0; j < i; j++) {
    const a = strokes[i], b = strokes[j];
    if (a.c !== b.c || (a.l || '') !== (b.l || '') || root(i) === root(j)) continue;
    if (near(a, b, B[i], B[j], 24 + (a.w + b.w) / 2)) parent[root(i)] = root(j);
  }
  const m = new Map(); strokes.forEach((s, i) => { const r = root(i); m.has(r) ? m.get(r).push(s) : m.set(r, [s]); });
  let g = [...m.values()].map(ss => ({ key: ss[0].id, color: ss[0].c, own: ss[0].l || '', strokes: ss, ...bounds(ss) })).sort((a, b) => b.w * b.h + b.h * b.h - a.w * a.h - a.h * a.h);
  for (let i = 0; i < g.length; i++) for (let j = g.length - 1; j > i; j--) {
    const a = g[i], b = g[j], big = Math.max(a.w, a.h), small = Math.max(b.w, b.h); if (a.color !== b.color || a.own !== b.own || small > big * .55 || big < 60) continue;
    if (b.x0 > a.x1 + big * .2 || b.x1 < a.x0 - big * .2 || b.y0 > a.y1 + big * .1 || b.y1 < a.y0 - big * .3 || gapOf(a.strokes, b.strokes) > big * .16) continue;
    a.strokes = [...a.strokes, ...b.strokes]; Object.assign(a, bounds(a.strokes)); g.splice(j, 1); j = g.length;
  }
  const at = new Map(strokes.map((s, i) => [s.id, i])); return g.sort((a, b) => at.get(a.key) - at.get(b.key));
}
export function labelled(frame, cast = [], looks = {}) {
  const out = drawings(frame.strokes).map(d => {
    let label = d.own || frame.labels[d.color] || '', r = readLabel(label, cast, looks); if (r?.spelled) label = r.spelled;
    if (!r && d.w > W * .55 && d.h < H * .12) r = { special: 'horizon', words: '', text: '', auto: true };
    return { ...d, label, read: r };
  }).filter(d => !(d.w < 10 && d.h < 10 && !d.label));
  return Object.assign(out, sense(out, cast, looks, W, H)); // .made: whole things put together from their parts, .faces: people seen close
}

// natural(id, d) -> {w, h, d} real size in metres of the model for a drawing (after posing)
const PERSON = /[ck]/, RIDE = { wheelchair: .35, horse: .3, bicycle: .4, bike: .4, motorcycle: .4, chair: .45, armchair: .4, bench: .5, sofa: .45, couch: .45, throne: .2, stool: .5, scooter: .4 };
export function solve(frame, cast, natural, { looks = {}, swap, scene = '' } = {}) {
  const all = labelled(frame, cast, looks), sp = {}, objs = [], missing = [], faces = all.faces.map(f => person(f, looks, swap));
  // Seen close: stand back and use a longer lens, as a film crew would, instead of a wide lens in someone's face
  const lead = faces.reduce((a, b) => !a || b.face.s > a.face.s ? b : a, null), tall = lead && H / lead.face.s, dF = lead && Math.max(.6, Math.min(7, .5 + tall * 2.3)), TAN = lead ? tall / 2 / dF : WIDE;
  for (const d of [...all, ...all.made]) {
    if (!d.read) missing.push(d);
    else if (d.read.special) (sp[d.read.special] ??= []).push(d);
    else { if (d.read.close && !d.read.who && kindId(d.read.id) === 'c' && !UNIFORM.test(d.read.id + ' ' + d.read.words)) d.read = { ...d.read, id: 'x_human', ids: null }; const id = swap?.(d.key); if (id && byId[id]) { d.read.id = id; } objs.push(d); }
  }
  // "man in a wheelchair" with no wheelchair drawn apart: it needs one all the same
  for (const o of [...objs]) { const m = o.read.words.match(new RegExp('\\b(?:in|on|riding|riding on) (?:a |an |the |his |her )?(' + Object.keys(RIDE).join('|') + ')\\b')); if (!m || !PERSON.test(kindId(o.read.id)) || objs.some(q => q !== o && (' ' + q.read.words + ' ').includes(' ' + m[1]))) continue; const y0 = o.y0 + o.h * RIDE[m[1]]; objs.push({ ...o, key: o.key + '~', own: m[1], label: m[1], ghost: true, y0, h: o.y1 - y0, read: { ...readLabel(m[1]) } }); }
  // A wall drawn as a plain slab outdoors is a wall to place; lines that meet a floor are a room
  if (lead) delete sp.room; let room = sp.room ? view.roomOf(sp.room.flatMap(d => d.strokes)) : null;
  if (sp.room && (!room || (room.kind === 'line' && sp.horizon))) { room = null; for (const d of sp.room) if (/wall/.test(d.read.words) && d.h > 60) objs.push({ ...d, read: { ...d.read, special: undefined, id: 'x_wall' } }); else (sp.floor ??= []).push({ ...d, strokes: [] }); }
  for (const o of objs) { o.kind = o.read.id ? kindId(o.read.id) : 'p'; o.fig = /[ck]/.test(o.kind) && !o.read.some && !o.read.crowd && !o.read.close && o.y1 < H - 14 ? readPose(o) : null; o.look = facing(o.fig); }
  hands(objs);
  for (const o of objs) {
    o.size = natural(o.read.id, o);
    if (o.read.some || o.read.crowd) o.many = o.read.many || Math.max(3, Math.min(o.read.crowd ? (o.kind === 'n' ? 60 : 30) : 8, Math.round(o.w / Math.max(24, o.h * (o.size.w / o.size.h) * 1.25)) * (o.read.crowd ? (o.kind === 'n' ? 5 : 2.6) : 1)));
    if (o.many && o.read.many === 1) o.many = 0;
  }
  const hz = sp.horizon?.[0], flies = o => /plane|airliner|jet|turboprop|aircraft|helicopter|balloon|bird|gull|crow|eagle|parrot|pigeon|^bat|butterfly|bee$|dragon|wyvern|pteranodon|speeder|cargo_ship|hover|kite|volantin/.test(o.read.id || '');
  // Who stands, sits or leans on what: read from the picture alone, before the camera is known
  const seatOf = (o, cx = (o.x0 + o.x1) / 2) => objs.find(s => s !== o && ((/(^|-)(chair|wheelchair|sofa|bench|stool|throne|armchair|booth|seat|log|bed|trolley|examination-couch)(-|$)/.test(s.read.id || '') && (!o.read.pose || /sit|lie/.test(o.read.pose))) || /horse|donkey|camel|mule|elephant|bicycle|bmx|trail-bike|moped|scooter|snowmobile/.test(s.read.id || '')) && cx > s.x0 - s.w * .1 && cx < s.x1 + s.w * .1 && (o.y0 + o.h * .55) > s.y0 - s.h * .25 && o.y0 < s.y0 + s.h * .3 && o.y1 < s.y1 + s.h * .25);
  for (const o of objs) {
    // A person running off the bottom edge is a close-up: judge how much shows from the size of the head
    o.cut = o.kind === 'c' && !o.many && (o.y1 > H - 14 || o.read.close) && !seatOf(o);
    if (o.cut) { const hd = headLoop(o); o.seen = Math.max(.32, Math.min(o.size.h, hd ? .27 * o.h / hd : o.read.close ? .55 : .62 * o.h / Math.max(60, o.w))); }
  }
  // Someone drawn only from a counter or wall upwards is standing behind it
  for (const o of objs) if (o.kind === 'c' && !o.cut && !o.many) {
    const cx = (o.x0 + o.x1) / 2;
    o.behind = objs.find(s => /counter|desk|table|wall|fence|barrier|barricade|bar-|podium/.test(s.read.id || '') && cx > s.x0 && cx < s.x1 && o.y1 > s.y0 - 26 && o.y1 < s.y0 + s.h * .35);
    if (o.behind) o.fig = null;
    if (!o.behind) o.seat = seatOf(o);
  }
  for (const o of objs) if (o.kind === 'c' && !o.cut && !o.many && !o.seat && !o.behind) { // up on a stage, roof, boat or truck
    const cx = (o.x0 + o.x1) / 2; o.stand = objs.find(s => s !== o && /stage|platform|pier|dock|boat|canoe|raft|roof|podium|galleon|sloop|truck|crate|balcony|stairs|steps|scaffold|tank$/.test(s.read.id || '') && cx > s.x0 && cx < s.x1 && o.y1 > s.y0 - 30 && o.y1 < s.y0 + s.h * .75);
  }
  for (const o of objs) { // a seat drawn from the side says which way it and its sitter face, more surely than the sitter's limbs do
    if (o.seat) { o.tall = sitTop(byId[o.read.id]?.h || 1.72); const p = SEAT.test(o.seat.read.id) ? profile(o.seat) : 0; if (p && Math.sign(o.look) !== p) o.look = p * .9; o.seat.turned = Math.abs(o.look) > .3 ? Math.sign(o.look) : p; }
    else if (SEAT.test(o.read.id || '')) o.turned ||= profile(o);
  }
  const stand = o => !o.held && !o.seat && !o.behind && !o.stand && !MOUNT.test(o.read.id || '') && !o.many && o.read.id && o.kind !== 'n' && o.y1 < H - 14 && !flies(o);
  const feet = objs.filter(o => o.kind !== 'b' && stand(o)).map(o => o.y1), sky = ['sky', 'sun', 'sunset', 'moon', 'cloud', 'night'].some(k => sp[k]);
  // Ground drawn right up to the top of the picture means there is no sky in it: the camera looks down
  const high = !hz && !sky && Object.entries(sp).some(([k, l]) => GROUND.has(k) && k !== 'floor' && l.some(d => d.y0 < 40 && d.y1 > H * .3));
  const level = hz ? -Math.atan((1 - (hz.y0 + hz.y1) / H) * TAN) : null, ceil = objs.some(o => o.kind === 's') && !hz && !sky && !objs.some(o => o.kind === 'v' || o.kind === 'n' || (o.kind === 'b' && !/^x_|door/.test(o.read.id)));
  const clues = objs.filter(o => o.read.id && o.size.h > .4 && !o.held && !o.many && !o.ghost && !o.behind && !o.stand && !flies(o) && !MOUNT.test(o.read.id) && !/^x_(mountain|wall)$/.test(o.read.id) && !LIE.test(o.seat?.read.id || '')).map(o => Object.assign(o, { sits: o.seat }));
  for (const o of clues) o.sitters = clues.filter(q => q.sits === o);
  const sight = lead ? null : sighted(objs, room, level, high, stand, flies), cam = sight || (!lead && clues.length ? camera(clues, { pitch: level, high, indoor: ceil }) : null);
  let hy = cam ? H / 2 * (1 + Math.tan(cam.pitch) / TAN) : hz ? (hz.y0 + hz.y1) / 2 : lead ? H / 2 : high ? -260 : Math.max(H * .12, Math.min(H * .47, feet.length ? Math.min(...feet) - 60 : H));
  hy = Math.max(-H * 2.4, Math.min(H * 1.3, hy));
  const ndc = y => 1 - 2 * y / H, pitch = -Math.atan(ndc(hy) * TAN), tE = y => Math.tan(pitch + Math.atan(ndc(y) * TAN));
  const xAt = (x, y, d) => { const vx = (2 * x / W - 1) * TAN * W / H, vy = ndc(y) * TAN; return vx * d / (Math.cos(pitch) - vy * Math.sin(pitch)); }; // sideways metres at forward distance d
  for (const o of objs) o.fly = flies(o) && o.y1 < (feet.length ? Math.max(hy + 30, Math.min(...feet) - 40) : hy + 60);
  // A crowd whose feet are out of frame: we look over their heads
  for (const o of objs) o.over = !!o.many && o.kind === 'c' && o.y1 > H - 14;
  // Camera height: a drawing of known real size, standing on the ground, fixes it exactly
  const est = [];
  for (const o of objs) {
    if (o.over) { const px = Math.max(230, (H - o.y0) * 2.1), d = 1.75 / (px / H * 2 * TAN); est.push([2, 1.75 - d * tE(o.y0)]); continue; }
    if (o.stand) { const d = o.size.h / Math.max(.02, tE(o.y0) - tE(o.y1)); if (-tE(o.stand.y1) > .012) est.push([2.5, d * -tE(o.stand.y1)]); continue; }
    if (o.fly || o.behind || o.seat || o.held || o.many || o.kind === 'b' || o.kind === 'n' || !o.read.id) continue;
    const top = tE(o.y0), bot = -tE(o.y1);
    if (o.cut) { const d = o.seen / Math.max(.02, top - tE(Math.min(o.y1, H))); est.push([3, o.size.h - d * top]); }
    else if (bot > .012 && top + bot > .02) est.push([o.kind === 'c' ? 3 : o.h > 60 && o.size.h > .4 ? 1 : .2, o.size.h * bot / (bot + top)]);
  }
  let eye = 1.6;
  if (est.length) { const best = Math.max(...est.map(e => e[0])), v = est.filter(e => e[0] === best).map(e => e[1]).sort((a, b) => a - b); eye = v[v.length >> 1]; }
  else { const b = objs.find(o => o.kind === 'b' || o.kind === 'n'); if (b && -tE(b.y1) > .01) eye = Math.max(1.6, b.size.h * -tE(b.y1) / Math.max(.02, tE(b.y0) - tE(b.y1)) * .6); else if (high) eye = 12; }
  eye = cam ? cam.eye : Math.max(.35, Math.min(45, eye));
  for (const f of faces) f.size = natural(f.read.id, f); for (const f of faces) { const l = f.face.limb, m = l && f.size.marks?.[l.p]; if (m) { f.face.cx -= Math.sign(l.x) * (m[0] - l.m0) * f.face.s; f.face.cy += (m[1] - l.y) * f.face.s; } } const eyesAt = f => f.size.marks?.eyeY ?? f.size.h * (f.face.beast ? .8 : .935);
  if (lead) eye = Math.max(.05, eyesAt(lead) - dF * tE(lead.face.cy));

  for (const o of objs) {
    const cx = (o.x0 + o.x1) / 2, bot = -tE(o.y1), top = tE(o.y0), span = Math.max(.004, top + bot); let y = 0, d;
    if (o.read.id === 'x_mountain') d = 420;
    else if (o.over) d = 1.75 / (Math.max(230, (H - o.y0) * 2.1) / H * 2 * TAN);
    else if (o.cut) d = o.seen / Math.max(.02, top - tE(Math.min(o.y1, H)));
    else if (o.fly) d = Math.min(300, Math.max(o.size.h / span, .6 * Math.hypot(o.size.w, o.size.d) / Math.max(.01, (o.w / W) * 2 * TAN * W / H)));
    else if (cam && !o.fly && clues.includes(o) && !o.seat) d = Math.min(260, read({ eye, pitch }, o)[0]);
    else if (bot > .006) d = Math.min(260, eye / bot);
    else d = Math.max(eye / .02, Math.min(160, o.size.h / span)); // feet above the horizon: far off, on the ground
    d = Math.max(.6, d); if (o.fly) y = Math.max(0, eye - d * bot);
    const mid = o.fig && !o.held ? (o.fig.j.f0[0] + o.fig.j.f1[0] + 2 * o.fig.j.hip[0]) / 4 : cx; // an outstretched arm should not shift the body
    Object.assign(o, { depth: d, y, x: xAt(mid, o.fig ? o.y1 : (o.y0 + o.y1) / 2, d) });
    const hM = o.cut || o.over ? o.size.h : Math.max(.02, (o.fly ? d * span : eye + d * top - y)), wM = Math.abs(xAt(o.x1, (o.y0 + o.y1) / 2, d) - xAt(o.x0, (o.y0 + o.y1) / 2, d));
    o.want = { w: Math.max(.02, wM), h: hM };
  }
  for (const o of objs) if (lead && !o.held && o.size.h < 1.1 && /[pas]/.test(o.kind) && o.read.id) { const cx = (o.x0 + o.x1) / 2, d = Math.max(.25, o.size.h / Math.max(.002, tE(o.y0) - tE(o.y1))); Object.assign(o, { depth: d, x: xAt(cx, o.y1, d), y: eye + d * tE(o.y1), loose: true }); } // in a close-up things are held up to the lens, not lying far off
  for (const o of objs) if (o.behind) { const d = o.behind.depth + .75; Object.assign(o, { depth: d, y: 0, x: xAt((o.x0 + o.x1) / 2, o.y0, d), want: { w: o.size.w, h: o.size.h } }); }
  for (const o of objs) if (o.fit) Object.assign(o, { x: o.fit.x, depth: -o.fit.z, y: 0, want: { w: o.size.w * o.fit.k, h: o.size.h * o.fit.k } });
  for (const o of objs) if (o.seat && LIE.test(o.seat.read.id) && !(o.read.pose && o.read.pose !== 'lie')) { // on a bed: lying along it unless drawn upright
    const a = axis(o), s = o.seat; if (!a) continue; const [hx, hy2, bx, by] = a, dx = hx - bx, dy = hy2 - by, f = s.fit; let ends = null;
    if (f) { const wide = s.size.w > s.size.d, l = Math.max(s.size.w, s.size.d) * f.k * .4, ux = wide ? Math.cos(f.yaw) : Math.sin(f.yaw), uz = wide ? -Math.sin(f.yaw) : Math.cos(f.yaw), e = q => view.project({ eye, pitch }, f.x + q * l * ux, .5, f.z + q * l * uz); ends = [e(1), e(-1)]; }
    const along = ends?.[0] && ends[1] ? Math.abs((ends[0][0] - ends[1][0]) * dx + (ends[0][1] - ends[1][1]) * dy) / (Math.hypot(ends[0][0] - ends[1][0], ends[0][1] - ends[1][1]) * Math.hypot(dx, dy) || 1) : 0;
    if (Math.abs(dx) > Math.abs(dy) * .5 || along > .8 || o.read.pose === 'lie') { o.lie = true; s.head = ends?.[0] && ends[1] ? (Math.hypot(ends[0][0] - hx, ends[0][1] - hy2) < Math.hypot(ends[1][0] - hx, ends[1][1] - hy2) ? 1 : -1) : 0; if (/hospital|trolley|examination/.test(s.read.id) && o.read.ids?.length > 2 && !o.read.who && !swap?.(o.key)) o.read = { ...o.read, id: byId['patient-in-gown'] ? 'patient-in-gown' : o.read.id, ids: null }; }
  }
  const top0 = o => tE(o.y0);
  for (const o of objs) if (o.stand) { const s = o.stand, d = s.depth + Math.min(1.2, s.size.d * .25) * (/stage|dock|pier|platform/.test(s.read.id) ? 1 : 0); Object.assign(o, { depth: d, y: 0, x: xAt((o.x0 + o.x1) / 2, o.y0, d), want: { ...o.want, h: Math.max(.02, d * (top0(o) - tE(o.y1))) } }); }
  for (const o of objs) if (o.seat) Object.assign(o, { depth: o.seat.depth, x: xAt((o.x0 + o.x1) / 2, o.y0, o.seat.depth), want: { ...o.want, h: o.size.h } });
  // Small things drawn on a table, shelf, counter or car sit on it
  for (const o of objs) {
    if (o.size.h > .75 || o.fly || o.held || !['p', 'a', 's'].includes(o.kind)) continue;
    const cx = (o.x0 + o.x1) / 2, t = objs.filter(s => s !== o && (s.kind === 's' || s.kind === 'v') && s.h > o.h * .8 && cx > s.x0 - 10 && cx < s.x1 + 10 && o.y1 < s.y0 + s.h * .65 && o.y1 > s.y0 - 40).sort((a, b) => a.y0 - b.y0)[0];
    if (!t) continue; const d = t.depth;
    Object.assign(o, { on: t.key, depth: d, x: xAt(cx, o.y1, d), y: t.want.h, want: { w: xAt(o.x1, o.y1, d) - xAt(o.x0, o.y1, d), h: d * (tE(o.y0) - tE(o.y1)) } });
  }
  for (const f of faces) { // the drawn eyes land on the real eyes
    const { cx, cy, s } = f.face, d = dF * lead.face.s / s, x = xAt(cx, cy, d), ez = f.size.marks?.eyeZ ?? (f.face.beast ? f.size.d * .36 : .09), ry = Math.atan2(-x, d) + f.face.turn;
    objs.push(Object.assign(f, { kind: kindId(f.read.id), fig: null, look: 0, depth: d + Math.cos(ry) * ez, x: x - Math.sin(ry) * ez, y: f === lead ? 0 : eye + d * tE(cy) - eyesAt(f), ry, want: { w: f.size.w, h: f.size.h } }));
  }
  const ground = (x, y) => { const d = Math.min(900, eye / Math.max(.002, -tE(y))); return { x: xAt(x, y, d), z: -d }; };
  const at = (x, y, d) => ({ x: xAt(x, y, d), y: eye + d * tE(y), z: -d }); // a drawn point, d metres in front of the camera
  const screen = (x, z) => { const u = Math.atan2(-eye, -z) - pitch, y = H / 2 * (1 - Math.tan(u) / TAN), vy = ndc(y) * TAN; return [W / 2 * (1 + x / -z * (Math.cos(pitch) - vy * Math.sin(pitch)) / (TAN * W / H)), y]; };
  const G = grounds(sp, hy, ground, screen);
  const C = { eye, pitch }, ws = room && view.walls(C, room);
  return { room: ws && { kind: room.kind, tall: room.posts && view.groundAt(C, ...room.posts[0].foot) ? Math.max(2.3, Math.min(8, eye - view.groundAt(C, ...room.posts[0].foot)[1] * view.slope(C, room.posts[0].top[1]))) : null, walls: ws, at: (x, y) => view.onWall(ws, C, x, y) }, sighted: !!sight, inside: inside(objs, sp, scene), objs, sp, missing, eye, pitch, fov: 2 * Math.atan(TAN) * 180 / Math.PI, close: !!lead, hy, high, ground, at, all, ...G, dir: (x, y) => ({ x: xAt(x, y, 1), y: tE(y), z: -1 }) };
}
// Who a face belongs to: the look chosen for that character or uniform, else a lifelike person
const UNIFORM = /police|officer|cop|nurse|doctor|surgeon|firefighter|sheriff|santa|chef|soldier|knight|samurai|pirate|astronaut|clown|robot|skeleton|zombie|alien|vampire|werewolf|orc|elf|monster|statue|mannequin/;
function person(f, looks, swap) {
  const own = swap?.(f.key), who = f.who, keep = who?.id && (f.face.beast || looks[who.who] || UNIFORM.test(who.id + ' ' + who.words)), turn = { left: -.95, right: .95, back: Math.PI, away: Math.PI }[who?.face];
  const head = f.face.beast && .4 * (byId[own || who.id]?.h || 1); // an animal's head: about two fifths of its height
  return { ...f, face: { ...f.face, ...(head && { s: f.face.beast / head }), turn: turn ?? f.face.turn }, read: { ...(who || {}), text: f.label, words: f.words, id: own && byId[own] ? own : keep ? who.id : 'x_human', ids: null, some: undefined, many: undefined, face: undefined, close: undefined } };
}
const SEAT = /chair$|armchair|throne|recliner/;
const LIE = /bed$|trolley$|examination-couch|sofa|cot$/;
function axis(o) { // head and middle of a drawn body, whichever way up
  const m = Math.max(o.w, o.h); let head = null; for (const s of o.strokes) { const b = bounds([s]), n = s.p.length; if (n > 10 && Math.max(b.w, b.h) < m * .6 && Math.min(b.w, b.h) > m * .07 && Math.hypot(s.p[0] - s.p[n - 2], s.p[1] - s.p[n - 1]) < Math.max(b.w, b.h) * .4) { head = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, s]; break; } }
  if (!head) return o.fig ? [...o.fig.j.head, ...o.fig.j.hip] : null; let x = 0, y = 0, n = 0; for (const s of o.strokes) if (s !== head[2]) for (let i = 0; i < s.p.length; i += 2) { x += s.p[i]; y += s.p[i + 1]; n++; } return n ? [head[0], head[1], x / n, y / n] : null;
}
// Something drawn at an angle, or the corner of a room, says where the camera is
const BOXY = /^(s|v|b)$/, LOW = /bed$|couch|sofa|trolley|bath|rowboat|canoe|raft/;
function sighted(objs, room, pitch, high, stand, flies) {
  const boxy = objs.filter(o => BOXY.test(o.kind) && o.read.id && !/^x_/.test(o.read.id) && !o.held && !o.many && !o.ghost && !flies(o) && o.w > 90 && o.h > 60 && Math.max(o.size.w, o.size.d) > .5 && !cropped(o) && !o.seat);
  for (const o of boxy) { o.t = view.target(o.strokes, o.size, LOW.test(o.read.id) ? .55 : 0); o.skew = (o.t.area / (o.w * o.h) < .66 || (o.t.area / (o.w * o.h) < .9 && view.corner(o.t.hull, o.t.box))) && o.w > 150 && o.h > 110 && o.kind !== 'b' && slant(o.strokes) > .2; if (o.kind === 's' && o.w > 150 && slant(o.strokes) > .36) o.skew = true; }
  if (boxy.some(o => o.skew)) for (const o of boxy) if (o.kind === 's' && o.t.area / (o.w * o.h) < .92 && slant(o.strokes) > .12) o.skew = true; // one camera: when one thing is seen at an angle, its neighbours are too
  if (!boxy.some(o => o.skew) && !room?.sure) return null;
  const doors = (room?.doors || []).flatMap(d => [d.a, d.b]).map(v => ({ ...v, h: 2.05, w: .2 })), list = boxy.filter(o => o.skew || room?.sure).sort((a, b) => b.t.area - a.t.area).slice(0, 5); for (const o of list) o.t.w = o.skew ? 1.2 : .5;
  const known = [...doors, ...(room?.posts || []).map(v => ({ ...v, h: 2.7, w: .08 })), ...objs.filter(o => !list.includes(o) && stand(o) && o.h > 60 && !(PERSON.test(o.kind) && list.some(s => LOW.test(s.read.id) && (o.x0 + o.x1) / 2 > s.x0 && (o.x0 + o.x1) / 2 < s.x1 && o.y0 < s.y1 && o.y1 > s.y0))).map(o => ({ foot: [(o.x0 + o.x1) / 2, o.y1], top: [(o.x0 + o.x1) / 2, o.y0], h: o.size.h, w: PERSON.test(o.kind) ? .4 : .2 }))];
  const cam = view.findCamera({ boxes: list.map(o => o.t), known, room, pitch, guess: high || boxy.some(o => o.skew) ? -.32 : -.16 });
  for (const o of list) { const a = view.fitBox(cam, o.t), f = a && view.fitBox(cam, o.t, .05, a.yaw); if (!f || f.iou < .42) continue; o.fit = { ...f, k: Math.max(.8, Math.min(1.25, Math.sqrt(o.t.area / f.A))) }; }
  return cam;
}
function headLoop(o) { for (const s of o.strokes) { const b = bounds([s]), n = s.p.length; if (n > 12 && b.y0 < o.y0 + o.h * .15 && b.h < o.h * .75 && Math.hypot(s.p[0] - s.p[n - 2], s.p[1] - s.p[n - 1]) < b.h * .35) return b.h; } const f = readPose({ ...o, h: o.h }); return f && f.r > o.w * .05 ? f.r * 2 : 0; }

// Things small enough to carry, drawn touching a person or by their hand, go in the hand
const LONG = /rod|rifle|sword|katana|spear|staff|pole|bow|axe|broom|shovel|paddle|hammer|guitar|kite|torch|umbrella|naginata|musket|matchlock|wrench|pickaxe|knife|pistol|crossbow|wand|cue|bat$/;
function hands(objs) {
  const people = objs.filter(o => /[ck]/.test(o.kind) && !o.many);
  for (const o of objs) {
    const c = byId[o.read.id]; if (!c || people.includes(o) || !(/[pn]/.test(o.kind) || /tablet|laptop/.test(c.id)) || c.id === 'x_fire' || Math.max(c.w, c.h, c.d) > 2.7) continue;
    let best = null; for (const p of people) {
      if (o.h > p.h * 1.9 || (c.h > .55 && !LONG.test(c.id) && !/case|bag|basket|bucket|lantern|balloon/.test(c.id))) continue; const g = gapOf(o.strokes, p.strokes); if (g > p.h * (LONG.test(c.id) ? .2 : .1) || (o.y1 > p.y1 - p.h * .04 && !LONG.test(c.id)) || (o.y1 < p.y0 && !/balloon|umbrella|kite/.test(c.id))) continue; if (!best || g < best.g) best = { g, p };
    }
    if (!best) continue; const p = best.p, f = p.fig, pts = o.strokes.flatMap(s => { const a = []; for (let i = 0; i < s.p.length; i += 2) a.push([s.p[i], s.p[i + 1]]); return a; });
    // which hand: the drawn one nearest to the thing, else the side the thing is on
    let hand = null, side = (o.x0 + o.x1) / 2 > (p.x0 + p.x1) / 2 ? 1 : 0; const nearest = q => pts.reduce((a, b) => Math.hypot(b[0] - q[0], b[1] - q[1]) < Math.hypot(a[0] - q[0], a[1] - q[1]) ? b : a);
    if (f) { const c = [0, 1].filter(i => f.arm[i]).map(i => [i, nearest(f.j['h' + i])]).map(([i, n]) => [i, Math.hypot(n[0] - f.j['h' + i][0], n[1] - f.j['h' + i][1]), n]).sort((a, b) => a[1] - b[1])[0]; if (c && c[1] < p.h * .25) { side = c[0]; hand = c[2]; } }
    hand ??= nearest(f ? [f.j.neck[0] + (side ? 1 : -1) * p.h * .12, f.j.neck[1] + p.h * .2] : [(p.x0 + p.x1) / 2, p.y0 + p.h * .45]);
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]); let far = pts.reduce((a, b) => dist(b, hand) > dist(a, hand) ? b : a), butt = pts.reduce((a, b) => dist(b, far) > dist(a, far) ? b : a), hook = null;
    if (o.read.id === 'x_rod') { // rod tip is the highest point; what hangs beyond it is the line
      const tip = pts.reduce((a, b) => b[1] < a[1] ? b : a), px = (p.x0 + p.x1) / 2, s = Math.sign(tip[0] - px) || 1, back = pts.filter(q => (q[0] - tip[0]) * s <= 0), out = pts.filter(q => (q[0] - tip[0]) * s > -20 && q[1] > tip[1] + 25);
      far = tip; butt = back.reduce((a, b) => dist(b, tip) > dist(a, tip) ? b : a, tip); hook = out.length ? out.reduce((a, b) => b[1] > a[1] ? b : a) : null;
      if (hook && dist(hook, butt) < 20) hook = null; if (butt === tip) butt = hand;
      const t = Math.max(0, Math.min(.45, ((hand[0] - butt[0]) * (far[0] - butt[0]) + (hand[1] - butt[1]) * (far[1] - butt[1])) / (dist(far, butt) ** 2 || 1))); hand = [butt[0] + (far[0] - butt[0]) * t, butt[1] + (far[1] - butt[1]) * t];
    }
    o.held = p.key; (p.holds ??= []).push(Object.assign(o, { grip: { side, hand, butt, far, hook, long: LONG.test(c.id) } }));
    if (!p.look) p.look = side ? .5 : -.5; else if (Math.abs(p.look) < .35) p.look = side ? .4 : -.4;
  }
}

// ---- painted ground ---- every ground label becomes an area of the picture, or the ground everywhere
const E = 46, isWay = k => /road|path|river/.test(k);
function chains(strokes) { // join strokes end to end into longer lines
  const c = strokes.filter(s => s.p.length > 3).map(s => { const a = []; for (let i = 0; i < s.p.length; i += 2) a.push([s.p[i], s.p[i + 1]]); return a; });
  for (let again = true; again;) { again = false; outer: for (let i = 0; i < c.length; i++) for (let j = 0; j < c.length; j++) if (i !== j) { const a = c[i], b = c[j], d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 34; if (d(a.at(-1), b[0])) c[i] = [...a, ...b]; else if (d(a.at(-1), b.at(-1))) c[i] = [...a, ...b.toReversed()]; else if (d(a[0], b[0])) c[i] = [...a.toReversed(), ...b]; else continue; c.splice(j, 1); again = true; break outer; } }
  return c;
}
const lenOf = c => c.reduce((s, p, i) => i ? s + Math.hypot(p[0] - c[i - 1][0], p[1] - c[i - 1][1]) : 0, 0);
const edge = ([x, y]) => y < E ? 0 : x > W - E ? 1 : y > H - E ? 2 : x < E ? 3 : -1; // top right bottom left
const snap = p => { const e = edge(p); return e === 0 ? [p[0], -2] : e === 1 ? [W + 2, p[1]] : e === 2 ? [p[0], H + 2] : e === 3 ? [-2, p[1]] : p; };
const CORNER = [[W + 2, -2], [W + 2, H + 2], [-2, H + 2], [-2, -2]];
function around(a, b) { // corners passed when following the picture edge from a to b, the short way
  const e = edge(a), f = edge(b); if (e < 0 || f < 0 || e === f) return []; const cw = [], cc = []; for (let i = e; i !== f; i = (i + 1) % 4) cw.push(CORNER[i]); for (let i = e; i !== f; i = (i + 3) % 4) cc.push(CORNER[(i + 3) % 4]); return cw.length <= cc.length ? cw : cc;
}
function hull(p) { p = p.toSorted((a, b) => a[0] - b[0] || a[1] - b[1]); const half = q => { const h = []; for (const c of q) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (c[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (c[0] - h.at(-2)[0]) <= 0) h.pop(); h.push(c); } return h.slice(0, -1); }; return [...half(p), ...half(p.toReversed())]; }
const areaOf = p => Math.abs(p.reduce((s, q, i) => { const r = p[(i + 1) % p.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0) / 2);
function grounds(sp, hy, ground, screen) {
  const regions = [], everywhere = [], ways = [];
  for (const [k, list] of Object.entries(sp)) {
    if (!GROUND.has(k)) continue; const open = []; let any = false;
    const push = (poly, mid) => { if (areaOf(poly) > 900) { regions.push({ k, poly }); any = true; if (mid) ways.push({ k, mid }); } };
    for (const c of chains(list.flatMap(d => d.strokes))) {
      const len = lenOf(c), a = c[0], b = c.at(-1), hl = hull(c), per = lenOf([...hl, hl[0]]), gap = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (len < 40) continue;
      if (len > per * 1.45) push(hl); // scribbled in
      else if (gap < Math.max(60, len * .16)) push(c);
      else if (!isWay(k) && k !== 'water' && edge(a) >= 0 && edge(b) >= 0 && areaOf([...c, ...around(b, a)]) > W * H * .03) push([...c.slice(0, -1), snap(b), ...around(b, a), snap(a)]);
      else open.push(c);
    }
    open.sort((a, b) => lenOf(b) - lenOf(a));
    if ((isWay(k) || k === 'water') && open.length > 1 && lenOf(open[1]) > lenOf(open[0]) * .3) { // two edges: the ground between them
      let a = open[0], b = open[1]; const d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]); if (d(a[0], b[0]) + d(a.at(-1), b.at(-1)) > d(a[0], b.at(-1)) + d(a.at(-1), b[0])) b = b.toReversed();
      if (a[0][1] > a.at(-1)[1]) { a = a.toReversed(); b = b.toReversed(); } // from far to near
      const reach = c => { const p = c[0], q = c[Math.min(c.length - 1, 4)]; if (hy > -50 && p[1] > hy && p[1] < hy + 90 && q[1] > p[1]) { const t = (p[1] - hy - 3) / (q[1] - p[1]); return [[p[0] - (q[0] - p[0]) * t, hy + 3], ...c]; } return [snap(p), ...c]; };
      a = reach(a); b = reach(b); const ea = snap(a.at(-1)), eb = snap(b.at(-1)); a = [...a, ea]; b = [...b, eb];
      push([...a, ...around(ea, eb), ...b.toReversed(), ...around(b[0], a[0])], Array.from({ length: 21 }, (_, i) => { const f = c => { const L = lenOf(c) * i / 20; let s = 0; for (let j = 1; j < c.length; j++) { const l = Math.hypot(c[j][0] - c[j - 1][0], c[j][1] - c[j - 1][1]); if (s + l >= L) { const t = l ? (L - s) / l : 0; return [c[j - 1][0] + (c[j][0] - c[j - 1][0]) * t, c[j - 1][1] + (c[j][1] - c[j - 1][1]) * t]; } s += l; } return c.at(-1); }, p = f(a), q = f(b); return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; }));
    } else for (const c of open) {
      const b = bounds([{ p: c.flat() }]);
      if (isWay(k) || (k === 'water' && b.h > b.w * .6 && b.h > 200)) { // one line: a strip of ordinary width along it
        const w = { road: 7, path: 2, river: 6, water: 6 }[k] / 2, P = [snap(c[0]), ...c, snap(c.at(-1))].map(([x, y]) => [x, Math.max(y, hy + 3)]).map(p => ground(...p)).filter((p, i, a) => !i || Math.hypot(p.x - a[i - 1].x, p.z - a[i - 1].z) > .3); if (P.length < 2) continue;
        const L = [], R = []; P.forEach((p, i) => { const q = P[i + 1] || p, o = P[i - 1] || p, dx = q.x - o.x, dz = q.z - o.z, l = Math.hypot(dx, dz) || 1; L.push(screen(p.x - dz / l * w, Math.min(-.3, p.z + dx / l * w))); R.push(screen(p.x + dz / l * w, Math.min(-.3, p.z - dx / l * w))); }); push([...L, ...R.toReversed()], c);
      } else if (b.w > W * .4) { const l = c[0][0] < c.at(-1)[0] ? c : c.toReversed(); if (b.y0 > hy + 40) push([[-2, l[0][1]], ...l, [W + 2, l.at(-1)[1]], [W + 2, H + 2], [-2, H + 2]]); } // a shoreline: everything in front of it
    }
    if (!any) everywhere.push(k);
  }
  return { regions, everywhere, ways };
}
