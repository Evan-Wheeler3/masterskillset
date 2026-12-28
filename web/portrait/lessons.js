// Turns the analysed shapes into an ordered list of one-action steps, and paints any step.
// A step has: stage, say (the instruction), how (exactly where and how), tip, and the layers it adds.
import { W, H } from './analyse.js';
import * as G from './geometry.js';
import * as P from './pencil.js';

const DARK = 0.74, MID = 0.36, PLANE = [0.8, 0.6, 0.42, 0.22, 0.05];
const Z = { cross: 0, shoulders: 1, neck: 2, ear: 2.5, face: 3, mid: 3.5, mass: 4, plane: 5, hair: 6, hat: 6.5, guide: 7, feat: 8, over: 8.5, edge: 9, mark: 10 };
export const STAGES = { block: ['Start', 'Outline', 'Blocks', 'Shadows', 'Middle grey', 'Patches', 'Features', 'Blend', 'Finish'], loomis: ['Start', 'Ball', 'Lines', 'Jaw', 'Blocks', 'Shadows', 'Middle grey', 'Patches', 'Features', 'Blend', 'Finish'] };

// ---- Measurements. The paper box is 16 x 20 cm, or 6 x 7 1/2 inches.
const Q = ['', '¼', '½', '¾'], E8 = ['', '⅛', '¼', '⅜', '½', '⅝', '¾', '⅞'];
export const units = (inch = false) => ({
  inch, box: inch ? '6 inches wide and 7½ inches tall' : '16 cm wide and 20 cm tall', half: inch ? 'at 3 inches and 3¾ inches' : 'at 8 cm and 10 cm',
  len(px) { if (inch) { const q = Math.max(0, Math.round(px / W * 24)), n = q >> 2; return `${n || (q & 3 ? '' : 0)}${Q[q & 3]} in`; } return `${Math.round(px / W * 32) / 2} cm`; },
  small(px) { if (inch) { const q = Math.max(1, Math.round(px / W * 48)), n = q >> 3; return `${n || ''}${E8[q & 7]} inch`; } return `${Math.max(1, Math.round(px / W * 160))} mm`; },
});

const box = p => { const xs = p.map(q => q[0]), ys = p.map(q => q[1]); return { l: Math.min(...xs), r: Math.max(...xs), t: Math.min(...ys), b: Math.max(...ys) }; };
const inside = p => [Math.max(0, Math.min(W, p[0])), Math.max(0, Math.min(H, p[1]))];
const side = x => (x < W * 0.46 ? 'left' : x > W * 0.54 ? 'right' : 'middle');
const spot = (a, b) => { const m = G.lerp(a, b, 0.5), flat = Math.abs(b[1] - a[1]) < Math.abs(b[0] - a[0]) * 1.2; return flat && m[1] < H * 0.35 ? 'along the top' : flat && m[1] > H * 0.55 ? 'under the chin' : `down the ${m[0] < W / 2 ? 'left' : 'right'} side`; };

export function build(A, S, path = 'block', U = units()) {
  const steps = [], b = S.blocks, fh = A.fh, C = U.len; let sd = 1;
  // Layers draw themselves twice in life: `fresh` in red outline with true pencil grey, later in plain pencil.
  const L = (z, draw, o = {}) => ({ z: Z[z], draw, seed: sd++, ...o });
  const poly = (z, p, dark, o = {}) => L(z, (g, c, t, seed) => P.fill(g, p, { dark, line: c, seed, t, ...o }), { pts: p, solid: o.knock !== false });
  const ln = (z, p, o = {}, x = {}) => L(z, (g, c, t, seed) => P.line(g, p, { color: c, seed, t, ...o }), { pts: p, ...x });
  const step = (stage, say, how, tip, add, o = {}) => steps.push({ stage, say, how, tip, add, ...o });
  const at = p => { p = inside(p); return `${C(p[0])} from the left, ${C(p[1])} from the top`; };
  const grey = t => (t < 0.45 ? DARK : t < 0.7 ? 0.4 : 0.12), wanted = d => (d > 0.6 ? 'dark' : d > 0.3 ? 'middle grey' : 'very light grey');

  step('Start', 'Draw a tall box, then a cross through the middle.', `Make the box ${U.box}. Put the cross ${U.half}.`, 'Use a ruler and press very lightly. The box tells you where everything goes.', [
    ln('cross', [[3, 3], [W - 3, 3], [W - 3, H - 3], [3, H - 3]], { closed: true, width: 4, alpha: 0.55 }), ln('cross', [[W / 2, 0], [W / 2, H]], { width: 2.4, alpha: 0.42 }, { until: 'Blend' }), ln('cross', [[0, H / 2], [W, H / 2]], { width: 2.4, alpha: 0.42 }, { until: 'Blend' })]);

  const u = { until: 'Shadows', guide: true };
  if (path === 'loomis') {
    const l = S.loomis, c = l.ball.c, circ = Array.from({ length: 73 }, (_, i) => [c[0] + l.ball.r * Math.sin(i / 36 * Math.PI), c[1] - l.ball.r * Math.cos(i / 36 * Math.PI)]), flat = Math.abs(l.yaw) < 9, chin = l.centre.at(-1), sx = side(G.mean(l.sides[0])[0]);
    step('Ball', 'Draw a circle for the top of the head.', `Make it ${C(l.ball.r * 2)} across. Its centre is ${at(c)}.`, 'Go round lightly several times without stopping. The wobbles even out.', [ln('guide', circ, {}, u)]);
    step('Ball', flat ? 'Slice a thin edge off both sides.' : `Draw an oval on the ${sx} side of the ball.`, flat ? 'Draw one steep line near each side of the circle.' : `It is ${C(box(l.sides[0]).r - box(l.sides[0]).l)} wide and ${C(box(l.sides[0]).b - box(l.sides[0]).t)} tall.`, 'Heads are flat at the sides, like a ball with a slice cut off.', flat ? l.sides.map(s => ln('guide', s, { closed: true }, u)) : [...l.sides.map(s => ln('guide', s, { closed: true }, u)), ...l.cross.map(s => ln('guide', s, { width: 2, alpha: 0.6 }, u))]);
    step('Lines', 'Curve a line around the ball for the eyebrows.', `It crosses the ball about ${C(G.mean(l.brow)[1])} from the top of the box.`, l.pitch > 6 ? 'It sags in the middle, because the head tips down a little.' : l.pitch < -6 ? 'It lifts in the middle, because the head tips back a little.' : 'It is almost straight, because the head is level.', [ln('guide', l.brow, {}, u)]);
    step('Lines', 'Draw a line down the middle of the face.', `Start at the top of the ball. End at the chin, ${at(chin)}.`, flat ? 'The face looks straight at you, so this line splits it into equal halves.' : `The face is turned, so this line sits closer to the ${chin[0] < c[0] ? 'left' : 'right'}.`, [ln('guide', l.centre, {}, u)]);
    const T = l.thirds, my = p => G.mean(p)[1]; step('Lines', 'Mark the hairline, nose and chin.', `Put them ${C(Math.max(0, my(T.hair)))}, ${C(my(T.nose))} and ${C(my(T.chin))} from the top of the box.`, 'Hairline to brows, brows to nose, nose to chin: three gaps of about the same size.', [T.hair, T.nose, T.chin].map(p => ln('guide', p, {}, u)));
    step('Jaw', 'Join the ball to the chin with straight lines.', 'Go down from each side, turn at the jaw corner, then in to the chin.', 'Do one side, then the other. Check that the jaw corners sit level with the mouth.', [ln('guide', l.jaw, { width: 4 }, u)]);
  } else {
    const c = G.mean(S.envelope), n = S.envelope.length, ang = s => { const m = G.mean(s); return (Math.atan2(m[1] - c[1], m[0] - c[0]) + Math.PI * 2.95) % (Math.PI * 2); };
    const e = S.envelope.map((p, i) => { const q = S.envelope[(i + 1) % n]; return [p, q]; }).sort((p, q) => ang(p) - ang(q)).map(s => { const f = Math.abs(s[1][1] - s[0][1]) < Math.abs(s[1][0] - s[0][0]) * 0.6; return (f ? s[0][0] <= s[1][0] : s[0][1] <= s[1][1]) ? s : [s[1], s[0]]; }); // always left to right, or top to bottom
    const tips = ['Hold your pencil up to the photo and copy its tilt. Then carry that tilt down to your paper.', 'Look at the empty space beside the head, not at the head itself.', 'Let the lines cross a little at the corners. That is fine.', 'Use the cross to check yourself. Is this line above or below the middle?', 'Draw it in one stroke from your shoulder. Do not scratch at it.', 'Lean back and look. Does the whole shape tilt like the head in the photo?'];
    e.forEach((s, i) => step('Outline', i === n - 1 ? 'Close the shape with the last line.' : `Draw ${i ? `line ${i + 1}` : 'a straight line'}, ${spot(...s)}${i ? '' : ' of the head'}.`.replace('chin of the head', 'chin'), `Start ${at(s[0])}. End ${at(s[1])}.`, i === n - 1 ? tips[5] : tips[Math.min(i, 4)], [ln('guide', s, { over: 16, width: 3.4 }, u)]));
  }

  // ---- Blocks
  const block = (k, say, how, tip) => b[k] && step('Blocks', say, how, tip, [poly(k, b[k], 0.05)]);
  const sz = p => { const q = box(p); return { w: C(Math.min(W, q.r) - Math.max(0, q.l)), t: C(Math.max(0, q.t)), l: C(Math.max(0, q.l)), b: C(Math.min(H, q.b)), n: p.length }; };
  if (b.hat) { const q = sz(b.hat); block('hat', 'Draw the hat as one big shape.', `It is ${q.w} wide. Its highest point is ${q.t} from the top.`, 'Straight sides only. Leave out badges and folds.'); }
  if (b.hair) { const q = sz(b.hair); block('hair', 'Draw the hair as one big shape.', `It is ${q.w} wide. Its highest point is ${q.t} from the top.`, 'Straight sides only. Ignore every strand and curl.'); }
  if (b.face) { const q = sz(b.face); block('face', b.hair || b.hat ? 'Add the face as one block below it.' : 'Draw the face as one block.', `It is ${q.w} wide. The chin is ${C(A.lm[152][1])} from the top.`, 'Leave it empty. No eyes, nose or mouth yet.'); }
  if (b.neck) { const q = sz(b.neck); block('neck', 'Add the neck.', `It is ${q.w} wide, tucked under the jaw.`, 'Compare it with the face. Necks are wider than most people think.'); }
  block('shoulders', 'Block in the shoulders.', 'Slope them down from the neck and off the edge of your box.', 'One shoulder is often higher. Check them against the cross.');
  step('Blocks', path === 'loomis' ? 'Rub out the ball and its lines.' : 'Rub out the outline.', 'The dotted red lines have done their job. Keep the box and the cross.', 'Dab with the eraser first, then rub. It keeps the paper smooth for shading.', steps.flatMap(s => s.add).filter(l => l.guide).map(l => L('mark', (g, c, t) => P.line(g, l.pts, { color: c, width: 3, alpha: 0.7, dash: [10, 14], t, closed: l.pts.length > 40 && G.dist(l.pts[0], l.pts.at(-1)) < 4 }), { until: 'step', pts: l.pts })), { noGuides: true });

  // ---- Two tones
  const where = c => { const y = c.cy, x = c.cx, n = A.lm[1], ch = A.lm[152][1]; if (y > ch - fh * 0.02) return 'neck'; if (y < A.lm[105][1]) return 'forehead'; return Math.abs(x - n[0]) < fh * 0.12 ? 'middle of the face' : `${x < n[0] ? 'left' : 'right'} side of the face`; };
  const dHair = grey(S.tone.hair), dHat = grey(S.tone.hat), dCl = grey(S.tone.clothes);
  if (b.hat) step('Shadows', `Fill the hat with ${wanted(dHat)} pencil.`, 'Shade back and forth in one direction, right up to the edges.', 'Treat it as one flat shape. Badges and shine come at the end.', [poly('hat', b.hat, dHat)]);
  if (b.hair) step('Shadows', `Fill the hair with ${wanted(dHair)} pencil.`, dHair > 0.6 ? 'Use your soft pencil. Shade back and forth in one direction.' : 'Press lightly. Shade back and forth in one direction.', 'Do not draw strands. One even grey is what you want.', [poly('hair', b.hair, dHair)]);
  S.shadow.forEach((c, i) => { const q = sz(c.poly); step('Shadows', i ? `Fill the shadow on the ${where(c)}.` : `Fill the biggest shadow, on the ${where(c)}.`, `Draw its edge with straight lines, then fill it. It is ${q.w} wide.`, i ? 'Use the same grey as the last shadow. Do not press harder.' : 'Squint at the photo until it blurs. The dark parts join into one shape.', [poly('mass', c.poly, DARK * 0.86, { angle: -50 })]); });
  if (b.shoulders) step('Shadows', `Fill the clothes with ${wanted(dCl)} pencil.`, 'Shade the whole shape the same. Skip collars, buttons and folds.', 'Lean back. You should see a head already, with no features at all.', [poly('shoulders', b.shoulders, dCl)]);

  // ---- Middle grey
  S.mid.forEach((c, i) => step('Middle grey', `Add a lighter grey on the ${where(c)}.`, 'Shade it half as dark as the shadow next to it.', i ? 'Everything still white is the light side. Leave it as clean paper.' : 'Hold the pencil further back. Your hand presses less.', [poly('mid', c.poly, MID, { angle: -50 })]));

  // ---- Flat patches
  const groups = [['forehead', 'Split the forehead into flat patches.', 'A wide front, two sides that turn away, and a wedge between the brows.', 'Think of a head cut from cardboard. Each patch is one flat piece.'], ['eyes', 'Shade the hollows around the eyes.', 'Do the part under the brow first, then the part below the eye.', 'Only the hollows. The eyes themselves come later.'], ['nose', 'Build the nose from flat patches.', 'A narrow front, two sloping sides, and a small shadow underneath.', 'Leave the front pale. The dark side is what makes a nose stand out.'], ['cheeks', 'Shade the cheeks in a few patches.', 'Work from the side of the face in towards the nose.', 'Compare each patch with the one beside it. Is it lighter or darker?'], ['mouth', 'Finish with the mouth area and chin.', 'Shade the patches around the mouth. Do not draw lips yet.', 'Squint at your drawing and the photo together. They should start to match.']];
  const cl = S.shadow.map(c => c.poly);
  for (const [grp, say, how, tip] of groups) {
    const ps = S.planes.filter(p => p.group === grp); if (!ps.length) continue;
    step('Patches', say, how, tip, ps.map(p => L('plane', (g, c, t, seed) => {
      const an = p.side === 'L' ? -70 : p.side === 'R' ? -40 : -56; g.save(); if (b.face) { g.beginPath(); b.face.forEach(q => g.lineTo(q[0], q[1])); g.closePath(); g.clip(); }
      P.fill(g, p.poly, { dark: PLANE[p.split ? p.split[1] : p.level], line: c, seed, angle: an, t });
      if (p.split) for (const k of cl) P.fill(g, p.poly, { dark: PLANE[p.split[0]], line: c, seed: seed + 50, angle: an, clip: k, t });
      g.restore();
    }, { pts: p.poly })));
  }

  // ---- Features
  const zoomTo = (pts, k) => { const q = box(pts), cx = (q.l + q.r) / 2, cy = (q.t + q.b) / 2, w = Math.min(W, Math.max(q.r - q.l, (q.b - q.t) * 0.8) * k), h = w * H / W; return [Math.max(0, Math.min(W - w, cx - w / 2)), Math.max(0, Math.min(H - h, cy - h / 2)), w, h]; };
  const E = S.eyes, both = E.flatMap(e => [...e.lids, ...e.brow]);
  step('Features', 'Draw the eyebrows as two thin wedges.', `They sit about ${C(G.mean(E.flatMap(e => e.brow))[1])} from the top. Fill them in.`, 'Thicker near the nose, thinner at the outside. No single hairs.', E.map(e => poly('feat', e.brow, 0.78, { knock: false, angle: -20 })), { zoom: zoomTo(both, 1.35) });
  const eyeGap = G.dist(E[0].upper[3], E[1].upper[3]) / ((E[0].w + E[1].w) / 2) ;
  E.forEach((e, i) => {
    const n = i ? 'right' : 'left', z = { zoom: zoomTo([...e.lids, ...e.brow], 1.55) }, q = box(e.lids), inner = i ? q.l : q.r, outer = i ? q.r : q.l;
    step('Features', `Draw the ${n} eye with short straight lines.`, `It is ${C(q.r - q.l)} wide, ${C((q.t + q.b) / 2)} from the top. Three lines on top, three below.`, i ? (eyeGap < 1.9 ? 'Check the gap. About one more eye should fit between the two.' : 'Check that both eyes sit on the same line before you go on.') : 'Make the top lid thicker. It throws a small shadow.', [L('feat', (g, c, t, seed) => P.fill(g, e.lids, { dark: 0.04, seed, edge: false, t: Math.min(1, t * 2) }), { pts: e.lids }), ln('feat', e.upper, { width: 7 }), ln('feat', e.lower, { width: 3 })], z);
    const r = e.iris.r, c0 = e.iris.c, ir = Array.from({ length: 24 }, (_, k) => [c0[0] + r * Math.sin(k / 12 * Math.PI), c0[1] - r * Math.cos(k / 12 * Math.PI)]);
    step('Features', `Add a dark circle inside the ${n} eye.`, `It is ${U.small(r * 2)} across. The top lid hides part of it. Add the fold line above.`, i ? 'Both circles should look the same way. Check before you fill this one.' : 'Leave one tiny white dot. That is what makes an eye look alive.', [L('feat', (g, c, t, seed) => { P.fill(g, ir, { dark: 0.8, line: c, seed, clip: e.lids, t }); if (t > 0.5) { g.fillStyle = P.PAPER; g.beginPath(); g.arc(c0[0] - r * 0.32, c0[1] - r * 0.3, r * 0.2, 0, 7); g.fill(); } }, { pts: ir }), ln('feat', e.crease, { width: 3, alpha: 0.7 })], z);
  });
  const N = S.nose, zn = { zoom: zoomTo([...N.wingR, ...N.wingL, ...N.base, N.bridge[1], N.bridge2[1]], 2.1) }, nw = box([...N.wingR, ...N.wingL]);
  step('Features', 'Draw the bottom of the nose.', `It is ${C(nw.r - nw.l)} wide, ${C(A.lm[2][1])} from the top. One bent line with a small bracket each side.`, 'Do not draw lines up the sides of the nose. The grey patches already show them.', [ln('feat', N.base, { width: 3.4 }), ln('feat', N.wingR, { width: 4 }), ln('feat', N.wingL, { width: 4 })], zn);
  step('Features', 'Fill two small dark shapes for the nostrils.', 'Make them flat and slanted, just above the bottom line.', 'Not round holes. Often one is thinner because the head is turned.', N.nostrils.filter(p => G.polyArea(p) > 40).map(p => poly('feat', p, 0.85, { knock: false, angle: -20 })), zn);
  const M = S.mouth, zm = { zoom: zoomTo([...M.upper, ...M.lower, ...M.shadow], 1.6) }, mw = box(M.line);
  step('Features', M.open ? 'Draw the gap between the lips.' : 'Draw the line between the lips.', `It is ${C(mw.r - mw.l)} wide, ${C(G.mean(M.line)[1])} from the top.`, M.open ? 'Leave the teeth as white paper. Never outline each tooth.' : 'Find the corners first: they sit roughly below the eyes, not the nose. Then join them.', M.open ? [L('feat', (g, c, t, seed) => P.fill(g, [...M.line, ...[...M.lineLow].reverse()], { dark: 0.03, line: c, seed, t }), { pts: [...M.line, ...[...M.lineLow].reverse()] })] : [ln('feat', M.line, { width: 6 })], zm);
  step('Features', 'Fill the top lip with grey.', 'Start at the middle line and stop at the lip edge.', 'The top lip faces down, so it is usually the darker one.', [poly('feat', M.upper, 0.56, { knock: false, angle: -30 }), ...(M.open ? [] : [ln('feat', M.line, { width: 5 })])], zm);
  step('Features', 'Shade the lower lip and the shadow under it.', 'Press lightly on the lip and a little harder below it.', 'Do not outline the lower lip. The shadow below shows where it ends.', [poly('feat', M.lower, 0.28, { knock: false, angle: -30, edge: false }), poly('feat', M.shadow, 0.42, { knock: false, edge: false })], zm);
  if (S.ears.length) step('Features', S.ears.length > 1 ? 'Add the ears as simple blocks.' : 'Add the ear as a simple block.', `${S.ears.length > 1 ? 'They run' : 'It runs'} from ${C(Math.min(...S.ears.map(e => box(e.poly).t)))} to ${C(Math.max(...S.ears.map(e => box(e.poly).b)))} from the top of the box.`, 'Keep ears plain. Too much detail there pulls your eye off the face.', S.ears.map(e => poly('ear', e.poly, e.tone < S.cuts[0] ? 0.55 : e.tone < S.cuts[1] ? 0.34 : 0.14)));
  if (S.glasses) { const s = S.glasses; step('Features', 'Draw the glasses over the top.', 'Draw each lens with straight sides. Then join them and add the arms.', 'Check where the frame crosses the eyebrows and cheeks. Copy that exactly.', [...s.lens.map(p => ln('over', p, { closed: true, width: 9, alpha: 0.9 })), ln('over', s.bridge, { width: 8 }), ...s.arms.map(p => ln('over', p, { width: 7 }))], { zoom: zoomTo([...s.lens.flat(), ...s.arms.flat()], 1.2) }); }

  // ---- Blend
  const T = S.tones ||= toneMaps(A, S), sharp = S.edges.filter(e => e.sharp), soft = S.edges.filter(e => !e.sharp);
  step('Blend', 'Find the sharp edges and the soft edges.', 'Red edges stay crisp. Blue edges should melt away.', 'Edges are soft where the face turns slowly, and sharp where one thing ends.', [L('edge', (g, c, t, seed) => { sharp.forEach((e, i) => P.line(g, [e.a, e.b], { color: P.RED, width: 6, seed: seed + i, t: Math.min(1, t * 2) })); soft.forEach(e => P.haze(g, e.a, e.b, Math.max(0, t * 2 - 1))); }, { until: 'step' })], { legend: true });
  step('Blend', 'Rub gently across the soft edges.', 'Wrap a tissue round your finger. Use small circles, dark towards light.', 'Clean the tissue often. Never rub the white parts.', [], { image: T.soft, ghosts: true });
  step('Blend', 'Redraw the sharp edges with a pointed pencil.', 'Go along each red line once, firmly.', 'Sharpen first. A blunt pencil makes everything look out of focus.', sharp.map(e => ln('mark', [e.a, e.b], { width: 4, alpha: 0.8 }, { until: 'step' })), { image: T.mid });
  // ---- Finish
  const mark = (p, d, o = {}) => ({ ...poly('mark', p, d, { knock: false, ...o }), until: 'step' }), nA = S.accents.length;
  if (nA) step('Finish', nA === 1 ? 'Press hard on the darkest spot.' : 'Press hard on the darkest spots.', `Use your softest pencil. Only ${nA === 1 ? 'this one place' : `these ${nA} small places`}.`, 'If you darken everything, nothing looks dark. Stop early.', S.accents.map(c => mark(c.poly, 0.85)), { image: T.mid });
  if (S.lights.length) step('Finish', 'Lift out the brightest spots with an eraser.', 'Pinch the eraser to a point and dab inside the red shapes.', 'Dab, then look. Two or three bright spots are plenty.', S.lights.map(c => ({ ...poly('mark', c.poly, 0, {}), until: 'step' })), { image: T.accent });
  if (b.hair && S.hairDark.length) step('Finish', 'Darken the hair in clumps, not strands.', 'Press harder inside these shapes. Follow the way the hair grows.', 'Leave the shiny parts pale. The contrast is what makes hair look real.', S.hairDark.map(c => mark(c.poly, 0.62, { clip: b.hair, angle: -75 })), { image: T.accent });
  step('Finish', b.hair ? 'Add a few loose hairs, then stop.' : 'Tidy the edges, then stop.', b.hair ? 'Five or six quick flicks at the edge of the hair are enough.' : 'Rub out smudges around the head and what is left of the cross.', 'Sign it and write the date. Your next one will be better, and you will want to compare.', [], { image: T.final, done: true });
  return steps;
}

export function toneMaps(A, S) {
  const { gray, mask, fh } = A, n = W * H, person = G.or(G.or(mask.face, mask.hair), G.or(mask.neck, G.or(mask.clothes, G.or(mask.extra, S.oval))));
  const al = G.blur(person, W, H, 1.6), [bx, , bw] = A.bounds, x0 = Math.max(0, bx), x1 = Math.min(W, bx + bw), alpha = al.map((v, i) => { const x = i % W, y = (i / W) | 0; const f = Math.min(1, (H - y) / 130, (x - x0) / 60, (x1 - x) / 60); return v * Math.max(0, f) ** 0.8; });
  const region = r => { const o = new Float32Array(n).fill(1); for (const m of [G.or(S.skin, S.oval), mask.hair, mask.clothes, mask.extra]) { const b = G.maskedBlur(gray, m, W, H, r); for (let i = 0; i < n; i++) if (m[i]) o[i] = b[i]; } for (let i = 0; i < n; i++) if (person[i] && o[i] === 1) o[i] = gray[i]; return o; };
  // Shapes are found on evened-out tones, but the finished drawing keeps the sitter's real skin tone.
  const sr = [], sg = []; for (let i = 0; i < n; i += 9) if (S.clean[i]) { sr.push(A.raw[i]); sg.push(gray[i]); }
  const mr = Math.min(0.82, Math.max(0.2, G.percentile(sr, 0.5))), mg = Math.min(0.95, Math.max(0.1, G.percentile(sg, 0.5))), k = Math.min(2, Math.max(0.75, Math.log(mr) / Math.log(mg)));
  const lift = v => { const t = Math.min(1, Math.max(0, v)); return 0.04 + 0.96 * Math.pow(t, k); };
  const lazy = f => { let c; return () => (c ||= P.graphite(f().map(lift), alpha)); }; let sm, fine, midT; const small = () => (sm ||= region(fh * 0.005)), fin = () => (fine ||= G.blur(gray, W, H, 1));
  const mid = () => (midT ||= region(fh * 0.014).map((v, i) => 0.35 * v + 0.65 * small()[i]));
  return { soft: lazy(() => region(fh * 0.014)), mid: lazy(mid), accent: lazy(() => mid().map((v, i) => { const q = 0.25 * small()[i] + 0.75 * fin()[i]; return q < 0.3 ? q * 0.85 : v * 0.6 + q * 0.4; })),
    final: lazy(() => { const wide = G.blur(gray, W, H, fh * 0.03); return fin().map((v, i) => v + 0.45 * (v - wide[i]) * (mask.hair[i] ? 1.1 : 0.6)); }) };
}

// ---- Painting. view = [x, y, w, h] on the paper; each sheet is a canvas of cw x ch device pixels.
// Sheets are kept and reused by name: phones run out of canvas memory otherwise.
const pool = new Map();
function sheet(cw, ch, v, name) { let c = pool.get(name); if (!c) pool.set(name, c = document.createElement('canvas')); c.width = cw; c.height = ch; const g = c.getContext('2d'); g.setTransform(cw / v[2], 0, 0, ch / v[3], -v[0] * cw / v[2], -v[1] * ch / v[3]); g.zoom = v[2] / W; return [c, g]; }
const oldLayers = (steps, i) => { const stages = [...new Set(steps.map(s => s.stage))], si = stages.indexOf(steps[i].stage), gone = l => l.until && (l.until === 'step' || (stages.includes(l.until) && si >= stages.indexOf(l.until)) || (steps[i].noGuides && l.guide)); return steps.slice(0, i).flatMap(s => s.add).filter(l => !gone(l)).sort((a, b) => a.z - b.z || a.seed - b.seed); };

// Everything already on the paper, faded back.
export function before(steps, i, cw, ch, v, faded = true, tag = '') {
  const cur = steps[i], [o, g] = sheet(cw, ch, v, 'all'), old = oldLayers(steps, i), raw = (q, c) => { q.save(); q.setTransform(1, 0, 0, 1, 0, 0); q.drawImage(c, 0, 0); q.restore(); };
  if (cur.image) { g.imageSmoothingQuality = 'high'; g.drawImage(cur.image(), 0, 0); if (cur.ghosts) { const [f, fg] = sheet(cw, ch, v, 'ghost'); old.filter(l => l.z === Z.feat).forEach(l => l.draw(fg, P.INK, 1, l.seed)); g.globalAlpha = 0.22; raw(g, f); g.globalAlpha = 1; } } else old.forEach(l => l.draw(g, P.INK, 1, l.seed));
  const [c, q] = sheet(cw, ch, v, 'old' + tag); q.save(); q.setTransform(1, 0, 0, 1, 0, 0); q.fillStyle = P.PAPER; q.fillRect(0, 0, cw, ch); q.restore();
  q.globalAlpha = !faded || (cur.image && !cur.add.length) ? 1 : cur.image ? 0.72 : 0.58; raw(q, o); return c;
}
// This step's own marks at time t, with whatever sits in front of them cut away.
export function fresh(steps, i, cw, ch, v, t = 1, red = true, tag = '') {
  const cur = steps[i], [c, g] = sheet(cw, ch, v, 'new' + tag), n = cur.add.length, span = n > 1 ? Math.max(1 / n, 0.3) : 1;
  cur.add.forEach((l, k) => { const s = n > 1 ? k / (n - 1) * (1 - span) : 0, q = Math.min(1, Math.max(0, (t - s) / span)); if (q > 0) l.draw(g, red ? P.RED : P.INK, q, l.seed); });
  if (n && !cur.image) { const top = Math.max(...cur.add.map(l => l.z)); g.globalCompositeOperation = 'destination-out'; oldLayers(steps, i).filter(l => l.solid && l.z > top).forEach(l => { g.beginPath(); l.pts.forEach(p => g.lineTo(p[0], p[1])); g.closePath(); g.fill(); }); }
  return c;
}
// Whole drawing after step i in plain pencil.
export function plain(steps, i, cw, ch, v = [0, 0, W, H]) { const c = before(steps, i, cw, ch, v, false, 'P'); if (!steps[i].image) { const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(fresh(steps, i, cw, ch, v, 1, false, 'P'), 0, 0); } return c; }
