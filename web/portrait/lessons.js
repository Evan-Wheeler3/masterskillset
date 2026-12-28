// Turns the analysed shapes into an ordered list of one-action steps.
// Each step adds layers; a layer is drawn red while new and pale pencil afterwards.
import { W, H } from './analyse.js';
import * as G from './geometry.js';
import * as P from './pencil.js';

const DARK = 0.74, MID = 0.36, PLANE = [0.8, 0.6, 0.42, 0.22, 0.05];
const Z = { guide: 9, shoulders: 1, neck: 2, ear: 2.5, face: 3, mid: 3.5, mass: 4, plane: 5, hair: 6, hairline: 7, feat: 8, edge: 9, mark: 10 };

const tilt = (a, b) => { const d = Math.abs(Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI), t = d > 90 ? 180 - d : d, up = (b[0] - a[0]) * (b[1] - a[1]) < 0;
  return t < 12 ? 'It is almost flat.' : t > 78 ? 'It is almost straight up.' : `It leans ${up ? 'to the right' : 'to the left'}${t > 60 ? ', steeply' : t < 35 ? ', gently' : ''}.`; };
const spot = (a, b) => { const m = G.lerp(a, b, 0.5), flat = Math.abs(b[1] - a[1]) < Math.abs(b[0] - a[0]) * 1.2; return flat && m[1] < H * 0.35 ? 'along the top' : flat && m[1] > H * 0.55 ? 'under the chin' : `down the ${m[0] < W / 2 ? 'left' : 'right'} side`; };
const side = x => (x < W * 0.46 ? 'left' : x > W * 0.54 ? 'right' : 'middle');

export function build(A, S, path = 'block') {
  const steps = [], b = S.blocks, fh = A.fh; let sd = 1;
  const L = (z, draw, o = {}) => ({ z: Z[z], draw, seed: sd++, ...o });
  const poly = (z, p, dark, o = {}) => L(z, (g, c, a, seed) => P.fill(g, p, { dark, color: c, seed, ...o }), { pts: p, solid: o.knock !== false });
  const ln = (z, p, o = {}, x = {}) => L(z, (g, c, a, seed) => P.line(g, p, { color: c, seed, ...o }), { pts: p, ...x });
  const step = (stage, say, tip, add, o = {}) => steps.push({ stage, say, tip, add, ...o });
  const hairDark = S.tone.hair < 0.5 ? DARK : 0.4, clothDark = S.tone.clothes < 0.45 ? DARK : S.tone.clothes < 0.7 ? 0.38 : 0.12;
  const skinClip = b.neck && b.face ? null : b.face;

  const box = [[3, 3], [W - 3, 3], [W - 3, H - 3], [3, H - 3]];
  step('Start', 'Draw a tall box, then a cross through the middle.', 'Make it 16 cm wide and 20 cm tall. It helps you place everything.', [
    ln('guide', box, { closed: true, width: 3, alpha: 0.5 }), ln('guide', [[W / 2, 0], [W / 2, H]], { width: 2, alpha: 0.4 }, { until: 'Features' }), ln('guide', [[0, H / 2], [W, H / 2]], { width: 2, alpha: 0.4 }, { until: 'Features' })]);

  if (path === 'loomis') {
    const l = S.loomis, c = l.ball.c, circ = Array.from({ length: 73 }, (_, i) => [c[0] + l.ball.r * Math.cos(i / 36 * Math.PI), c[1] + l.ball.r * Math.sin(i / 36 * Math.PI)]);
    const u = { until: 'Shadows' }, turn = Math.abs(l.yaw) < 9;
    step('Ball', 'Draw a circle for the top of the head.', 'Keep it light. It ends just below the nose.', [ln('guide', circ, {}, u)]);
    step('Ball', turn ? 'Slice a thin edge off both sides.' : `Draw an oval on the ${side(G.mean(l.sides[0])[0])} side.`, turn ? 'Heads are flat at the sides, not round.' : 'This is the flat side of the head, like a slice cut off the ball.',
      turn ? l.sides.map(s => ln('guide', s, { closed: true }, u)) : [...l.sides.map(s => ln('guide', s, { closed: true }, u)), ...l.cross.map(s => ln('guide', s, { width: 2, alpha: 0.6 }, u))]);
    step('Lines', 'Curve a line around the ball for the eyebrows.', l.pitch > 6 ? 'It bends down, because the head tips down a little.' : l.pitch < -6 ? 'It bends up, because the head tips back a little.' : 'It is nearly straight, because the head is level.', [ln('guide', l.brow, {}, u)]);
    step('Lines', 'Draw a line down the middle of the face.', turn ? 'The face looks straight at you, so it sits in the centre.' : `The face turns, so this line sits closer to the ${l.centre.at(-1)[0] < c[0] ? 'left' : 'right'}.`, [ln('guide', l.centre, {}, u)]);
    step('Lines', 'Mark the hairline, eyebrows, nose and chin.', 'The three gaps between them are about the same size.', Object.values(l.thirds).map(t => ln('guide', t, {}, u)));
    step('Jaw', 'Join the ball to the chin with straight lines.', 'Go down from the side, turn at the jaw corner, then in to the chin.', [ln('guide', l.jaw, { width: 4 }, u)]);
  } else {
    const c = G.mean(S.envelope), e = S.envelope.map((p, i) => [p, S.envelope[(i + 1) % S.envelope.length]]).sort((p, q) => { const a = s => { const m = G.mean(s); return (Math.atan2(m[1] - c[1], m[0] - c[0]) + Math.PI * 2.5 + 1e-6 + Math.PI * .45) % (Math.PI * 2); }; return a(p) - a(q); });
    e.forEach((s, i) => { const m = G.mean(s); step('Outline', i ? (i === e.length - 1 ? 'Close the shape with the last line.' : `Draw line ${i + 1}, ${spot(...s)}.`) : 'Draw one straight line beside the head.', tilt(...s) + (i ? '' : ' Match the tilt with your pencil held up to the photo.'), [ln('guide', s, { over: 16, width: 3.4 }, { until: 'Shadows' })]); });
  }

  // Blocks
  const block = (k, say, tip) => b[k] && step('Blocks', say, tip, [L({ hair: 'hair' }[k] ?? k, (g, c, a, seed) => P.fill(g, b[k], { dark: 0.05, color: c, seed }), { pts: b[k], solid: true })]);
  block('hair', 'Draw the hair as one big shape.', 'Straight sides only. Ignore every strand.');
  block('face', 'Add the face below it.', 'One block. No eyes, nose or mouth yet.');
  block('neck', 'Add the neck.', 'It is wider than most people think.');
  block('shoulders', 'Block in the shoulders.', 'Let the lines run off the bottom of your box.');

  // Two tones
  const where = c => { const y = c.cy, x = c.cx, n = A.lm[1], ch = A.lm[152][1]; if (y > ch - fh * 0.02) return 'neck'; if (y < A.lm[105][1]) return 'forehead'; return Math.abs(x - n[0]) < fh * 0.12 ? 'middle of the face' : `${x < n[0] ? 'left' : 'right'} side of the face`; };
  if (b.hair) step('Shadows', hairDark > 0.5 ? 'Fill the hair with dark pencil.' : 'Fill the hair with one even grey.', 'Keep your strokes going the same way.', [poly('hair', b.hair, hairDark)]);
  S.shadow.slice(0, 5).forEach((c, i) => step('Shadows', i ? `Fill the shadow on the ${where(c)}.` : `Fill the biggest shadow, on the ${where(c)}.`, i ? 'Same dark grey as before. Do not press harder.' : 'Squint at your photo. The dark parts join into one shape.', [poly('mass', c.poly, DARK * 0.86, { angle: -50 })]));
  if (b.shoulders && clothDark > 0.2) step('Shadows', clothDark > 0.5 ? 'Fill the clothes with dark pencil.' : 'Fill the clothes with one even grey.', 'Now you have two tones: paper and pencil.', [poly('shoulders', b.shoulders, clothDark)]);

  // Middle tone
  S.mid.slice(0, 4).forEach((c, i) => step('Middle grey', `Add a lighter grey on the ${where(c)}.`, i ? 'Press half as hard as you did for the shadows.' : 'This grey sits between the shadow and the white paper.', [poly('mid', c.poly, MID, { angle: -50 })]));

  // Planes
  const G2 = [['forehead', 'Split the forehead into flat patches.', 'Think of a head cut from cardboard.'], ['eyes', 'Fill the hollows around the eyes.', 'Just the hollows. Still no eyes.'], ['nose', 'Build the nose from flat patches.', 'A front, two sides and a small shadow under it.'], ['cheeks', 'Turn the cheeks with a few patches.', 'Each patch gets one flat grey. Compare it with its neighbour.'], ['mouth', 'Finish with the mouth area and chin.', 'Squint again. It should already look like a face.']];
  const shadowClips = S.shadow.map(c => c.poly);
  for (const [grp, say, tip] of G2) {
    const ps = S.planes.filter(p => p.group === grp); if (!ps.length) continue;
    step('Patches', say, tip, ps.map(p => L('plane', (g, c, a, seed) => {
      const an = p.side === 'L' ? -70 : p.side === 'R' ? -40 : -56;
      g.save(); if (b.face) { g.beginPath(); b.face.forEach(q => g.lineTo(q[0], q[1])); g.closePath(); g.clip(); }
      P.fill(g, p.poly, { dark: PLANE[p.split ? p.split[1] : p.level], color: c, seed, angle: an });
      if (p.split) for (const cl of shadowClips) P.fill(g, p.poly, { dark: PLANE[p.split[0]], color: c, seed: seed + 50, angle: an, clip: cl });
      g.restore();
    }, { pts: p.poly })));
  }

  // Features
  const zoomTo = (pts, k) => { const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2, w = Math.max((Math.max(...xs) - Math.min(...xs)), (Math.max(...ys) - Math.min(...ys)) * 0.8) * k, h = w * H / W; return [Math.max(0, Math.min(W - w, cx - w / 2)), Math.max(0, Math.min(H - h, cy - h / 2)), w, h]; };
  const E = S.eyes, both = [...E[0].lids, ...E[0].brow, ...E[1].lids, ...E[1].brow], ze = { zoom: zoomTo(both, 1.35) };
  step('Features', 'Fill the eyebrows as two thin wedges.', 'Thicker near the nose, thinner at the outside.', E.map(e => poly('feat', e.brow, 0.78, { knock: false, angle: -20 })), ze);
  E.forEach((e, i) => {
    const n = i ? 'right' : 'left', z = { zoom: zoomTo([...e.lids, ...e.brow], 1.55) };
    const lid = L('feat', (g, c, a, seed) => P.fill(g, e.lids, { dark: 0.04, color: c, seed, edge: false }), { pts: e.lids });
    step('Features', `Draw the ${n} eye with short straight lines.`, 'Three lines on top, two or three below.', [lid, ln('feat', e.upper, { width: 6 }), ln('feat', e.lower, { width: 2.6 })], z);
    const ir = Array.from({ length: 20 }, (_, k) => [e.iris.c[0] + e.iris.r * Math.cos(k / 10 * Math.PI), e.iris.c[1] + e.iris.r * Math.sin(k / 10 * Math.PI)]);
    step('Features', 'Drop a dark circle inside it.', 'The top lid covers part of the circle. Leave a tiny white spot.', [L('feat', (g, c, a, seed) => { P.fill(g, ir, { dark: 0.8, color: c, seed, clip: e.lids }); g.save(); g.fillStyle = P.PAPER; g.beginPath(); g.arc(e.iris.c[0] - e.iris.r * 0.32, e.iris.c[1] - e.iris.r * 0.3, e.iris.r * 0.2, 0, 7); g.fill(); g.restore(); P.line(g, e.upper, { color: c, width: 6, seed }); }, { pts: ir }), ln('feat', e.crease, { width: 2.6, alpha: 0.7 })], z);
  });
  const N = S.nose, zn = { zoom: zoomTo([...N.wingR, ...N.wingL, ...N.base, N.bridge[1], N.bridge2[1]], 2.1) };
  step('Features', 'Draw the bottom of the nose.', 'One bent line, with a small bracket on each side.', [ln('feat', N.wingR, { width: 4 }), ln('feat', N.wingL, { width: 4 }), ln('feat', N.base, { width: 3.4 })], zn);
  step('Features', 'Fill two dark shapes for the nostrils.', 'Flat and slanted, not round holes.', N.nostrils.filter(p => G.polyArea(p) > 40).map(p => poly('feat', p, 0.85, { knock: false, angle: -20 })), zn);
  const M = S.mouth, zm = { zoom: zoomTo([...M.upper, ...M.lower, ...M.shadow], 1.6) };
  step('Features', M.open ? 'Draw the gap between the lips.' : 'Draw the line between the lips.', M.open ? 'Leave the teeth as white paper. Do not outline each tooth.' : 'This is the darkest line of the mouth. Bend it, do not curve it.', M.open ? [L('feat', (g, c, a, seed) => P.fill(g, [...M.line, ...[...M.lineLow].reverse()], { dark: 0.03, color: c, seed }), { pts: M.line })] : [ln('feat', M.line, { width: 5.5 })], zm);
  step('Features', 'Fill the top lip.', 'It faces down, so it is usually darker.', [poly('feat', M.upper, 0.56, { knock: false, angle: -30 }), ...(M.open ? [] : [ln('feat', M.line, { width: 5 })])], zm);
  step('Features', 'Add light grey to the lower lip and a shadow under it.', 'The shadow does more work than the lip line.', [poly('feat', M.lower, 0.28, { knock: false, angle: -30, edge: false }), poly('feat', M.shadow, 0.42, { knock: false, edge: false })], zm);
  if (S.ears.length) step('Features', S.ears.length > 1 ? 'Add the ears as simple blocks.' : 'Add the ear as a simple block.', 'Top lines up with the eyebrow, bottom with the nose.', S.ears.map(e => poly('ear', e.poly, e.tone < S.cuts[0] ? 0.55 : e.tone < S.cuts[1] ? 0.34 : 0.14)));

  // Blend
  const tones = toneMaps(A, S);
  step('Blend', 'Find the sharp edges and the soft edges.', 'Red stays crisp. Blue should melt away.', [L('edge', (g, c, a, seed) => { S.edges.filter(e => !e.sharp).forEach(e => P.haze(g, e.a, e.b)); S.edges.filter(e => e.sharp).forEach((e, i) => P.line(g, [e.a, e.b], { color: P.RED, width: 6, seed: seed + i })); }, { until: 'step', own: true })], { legend: true });
  step('Blend', 'Rub gently across the soft edges.', 'Use a tissue or your finger. Small circles.', [], { image: tones.soft, imageFeatures: true });
  step('Blend', 'Redraw the sharp edges with a pointed pencil.', 'Hair against skin, the jaw, and around the eyes.', S.edges.filter(e => e.sharp).map(e => ln('mark', [e.a, e.b], { width: 4, alpha: 0.75 }, { until: 'step' })), { image: tones.mid });
  // Finish
  step('Finish', 'Press hard on the darkest spots.', `Only ${S.accents.length === 1 ? 'one place' : S.accents.length + ' small places'}. Everything else stays lighter.`, S.accents.map(c => poly('mark', c.poly, 0.85, { knock: false })).map(x => ({ ...x, until: 'step' })), { image: tones.mid });
  step('Finish', 'Lift out the brightest spots with an eraser.', 'Pinch the eraser to a point and dab.', S.lights.map(c => L('mark', (g, col, a, seed) => { P.fill(g, c.poly, { dark: 0, color: col, seed }); P.line(g, c.poly, { closed: true, color: col, width: 4, seed }); }, { until: 'step', pts: c.poly })), { image: tones.accent });
  if (S.hairDark.length || S.hairLight.length) step('Finish', 'Darken the hair in clumps, not strands.', 'Press harder in these shapes. Leave the shiny parts pale.', S.hairDark.map(c => ({ ...poly('mark', c.poly, 0.62, { knock: false, clip: b.hair, angle: -75 }), until: 'step' })), { image: tones.accent });
  step('Finish', 'Add a few loose hairs, then stop.', 'Sign it and write the date.', [], { image: tones.final, done: true });
  return steps;
}

export function toneMaps(A, S) {
  const { gray, mask, fh } = A, n = W * H, person = G.or(G.or(mask.face, mask.hair), G.or(mask.neck, G.or(mask.clothes, G.or(mask.extra, S.oval))));
  const al = G.blur(person, W, H, 1.6), alpha = al.map((v, i) => { const x = i % W, y = (i / W) | 0; const f = Math.min(1, (H - y) / 130, x / 60, (W - x) / 60); return v * Math.max(0, f) ** 0.8; });
  const region = r => { const o = new Float32Array(n).fill(1); for (const m of [G.or(S.skin, S.oval), mask.hair, mask.clothes, mask.extra]) { const b = G.maskedBlur(gray, m, W, H, r); for (let i = 0; i < n; i++) if (m[i]) o[i] = b[i]; } for (let i = 0; i < n; i++) if (person[i] && o[i] === 1) o[i] = gray[i]; return o; };
  // Shapes are found on evened-out tones, but the finished drawing keeps the sitter's real skin tone.
  const sr = [], sg = []; for (let i = 0; i < n; i += 9) if (S.clean[i]) { sr.push(A.raw[i]); sg.push(gray[i]); }
  const mr = Math.min(0.82, Math.max(0.2, G.percentile(sr, 0.5))), mg = Math.min(0.95, Math.max(0.1, G.percentile(sg, 0.5)));
  const k = Math.min(2, Math.max(0.75, Math.log(mr) / Math.log(mg)));
  const lift = v => { const t = Math.min(1, Math.max(0, v)); return 0.04 + 0.96 * Math.pow(t, k); };
  const soft = region(fh * 0.014), sm = region(fh * 0.005), fine = G.blur(gray, W, H, 1), wide = G.blur(gray, W, H, fh * 0.03);
  const mid = soft.map((v, i) => 0.35 * v + 0.65 * sm[i]);
  const accent = mid.map((v, i) => { const q = 0.25 * sm[i] + 0.75 * fine[i]; return q < 0.3 ? q * 0.85 : v * 0.6 + q * 0.4; });
  const final = fine.map((v, i) => v + 0.45 * (v - wide[i]) * (mask.hair[i] ? 1.1 : 0.6));
  const mk = t => P.graphite(t.map(lift), alpha);
  return { soft: mk(soft), mid: mk(mid), accent: mk(accent), final: mk(final) };
}

// Paint the paper as it should look at step i.
export function paint(ctx, steps, i, { highlight = true, fade = 0.5 } = {}) {
  const cur = steps[i], stages = [...new Set(steps.map(s => s.stage))], si = stages.indexOf(cur.stage);
  ctx.save(); ctx.fillStyle = P.PAPER; ctx.fillRect(-9999, -9999, 29999, 29999); ctx.restore();
  const gone = u => u && (u === 'step' || (stages.includes(u) && si >= stages.indexOf(u)));
  const old = []; steps.slice(0, i).forEach(s => s.add.forEach(l => { if (!gone(l.until)) old.push(l); }));
  old.sort((a, b) => a.z - b.z || a.seed - b.seed);
  // Working sheets share the screen's own size and zoom, so close-ups stay crisp.
  const sheet = () => { const c = document.createElement('canvas'); c.width = ctx.canvas.width; c.height = ctx.canvas.height; const q = c.getContext('2d'); q.setTransform(ctx.getTransform()); return [c, q]; };
  const lay = c => { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(c, 0, 0); ctx.restore(); };
  const [o, g] = sheet();
  if (cur.image) { g.drawImage(cur.image, 0, 0); if (cur.imageFeatures) { const [f, fg] = sheet(); old.filter(l => l.z === Z.feat).forEach(l => l.draw(fg, P.INK, 1, l.seed)); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 0.22; g.drawImage(f, 0, 0); g.restore(); } }
  else old.forEach(l => l.draw(g, P.INK, 1, l.seed));
  ctx.save(); ctx.globalAlpha = cur.image ? (cur.add.length ? 0.72 : 1) : highlight ? fade + (si >= stages.indexOf('Patches') && stages.includes('Patches') ? 0.15 : 0) : 1; lay(o); ctx.restore();
  // New marks go on their own sheet, with anything that sits in front of them cut away first.
  const [n, ng] = sheet(); cur.add.forEach(l => l.draw(ng, highlight ? P.RED : P.INK, 1, l.seed));
  if (cur.add.length && !cur.image) { const top = Math.max(...cur.add.map(l => l.z)); ng.globalCompositeOperation = 'destination-out'; ng.fillStyle = '#000';
    old.filter(l => l.solid && l.z > top).forEach(l => { ng.beginPath(); l.pts.forEach(p => ng.lineTo(p[0], p[1])); ng.closePath(); ng.fill(); }); }
  lay(n);
}

// Compare a drawing with the photo: line the two faces up, then name the biggest slips in plain words.
export function compare(ref, drawn, mmPerPx = 160 / W) {
  const ids = [33, 133, 362, 263, 1, 2, 61, 291, 152, 10, 234, 454, 172, 397], a = ids.map(i => ref[i]), d = ids.map(i => drawn[i]);
  // Robust line-up: points that disagree lose their vote, so one misplaced eye cannot tilt the whole face.
  let wt = ids.map(() => 1), map;
  for (let k = 0; k < 12; k++) {
    const sum = wt.reduce((x, y) => x + y, 0), wm = P2 => P2.reduce((q, p, i) => [q[0] + p[0] * wt[i] / sum, q[1] + p[1] * wt[i] / sum], [0, 0]), ma = wm(a), md = wm(d);
    let sr = 0, si = 0, q = 0;
    d.forEach((p, i) => { const x = p[0] - md[0], y = p[1] - md[1], u = a[i][0] - ma[0], v = a[i][1] - ma[1]; sr += wt[i] * (x * u + y * v); si += wt[i] * (x * v - y * u); q += wt[i] * (x * x + y * y); }); sr /= q; si /= q;
    map = p => { const x = p[0] - md[0], y = p[1] - md[1]; return [sr * x - si * y + ma[0], si * x + sr * y + ma[1]]; };
    wt = d.map((p, i) => 1 / (1 + (G.dist(map(p), a[i]) / 4) ** 2));
  }
  const D = drawn.map(map);
  const c = (L, i) => G.mean(i.map(k => L[k])), out = [], mm = v => { const n = Math.max(1, Math.round(Math.abs(v) * mmPerPx)); return `${n} mm`; };
  const add = (err, at, target, title, fix) => out.push({ err: Math.abs(err), at, target, title, fix });
  const eyeIds = [[33, 133, 159, 145], [263, 362, 386, 374]].sort((p, r) => c(ref, p)[0] - c(ref, r)[0]);
  eyeIds.forEach((e, k) => { const r = c(ref, e), t = c(D, e), dy = t[1] - r[1], n = k ? 'right' : 'left'; add(dy, t, r, `The ${n} eye is too ${dy < 0 ? 'high' : 'low'}`, `Move it ${dy < 0 ? 'down' : 'up'} about ${mm(dy)}.`); });
  const span = (L, i, j) => G.dist(L[i], L[j]);
  const w = span(D, 61, 291) - span(ref, 61, 291); add(w, G.mean([D[61], D[291]]), G.mean([ref[61], ref[291]]), `The mouth is too ${w > 0 ? 'wide' : 'narrow'}`, `${w > 0 ? 'Bring each corner in' : 'Push each corner out'} about ${mm(w / 2)}.`);
  const ch = D[152][1] - ref[152][1]; add(ch, D[152], ref[152], `The chin is too ${ch > 0 ? 'long' : 'short'}`, `${ch > 0 ? 'Raise' : 'Lower'} it about ${mm(ch)}.`);
  const no = D[2][1] - ref[2][1]; add(no, D[2], ref[2], `The nose is too ${no > 0 ? 'long' : 'short'}`, `${no > 0 ? 'Raise' : 'Lower'} the bottom about ${mm(no)}.`);
  const fw = span(D, 234, 454) - span(ref, 234, 454); add(fw, D[454], ref[454], `The face is too ${fw > 0 ? 'wide' : 'narrow'}`, `${fw > 0 ? 'Trim' : 'Widen'} each side by about ${mm(fw / 2)}.`);
  return { aligned: D, errors: out.sort((p, r) => r.err - p.err).slice(0, 3) };
}
