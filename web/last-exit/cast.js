// The cast, drawn and animated in code. Every feature is a point in a small 3D head space, so heads can turn, nod and tilt.
'use strict';
const Cast = (() => {
  let c, P, T, S; // context, pose, projection terms, character sheet
  const INK = '#1a1026';
  const setPose = p => {
    P = p; const ya = p.yaw || 0, pi = p.pitch || 0, ro = p.roll || 0;
    T = { cy: Math.cos(ya), sy: Math.sin(ya), cp: Math.cos(pi), sp: Math.sin(pi), cr: Math.cos(ro), sr: Math.sin(ro), k: clamp(Math.abs(ya) / .55), s: Math.sign(ya) || 1 };
  };
  // Head space: x right, y down, z toward the viewer. The neck is the pivot.
  let ZO = 0; // extra depth while drawing hair that sits behind the face
  function pj(x, y, z) {
    z += ZO;
    const x1 = x * T.cy + z * T.sy, z1 = -x * T.sy + z * T.cy;
    const y1 = y * T.cp + z1 * T.sp * .8, py = y1 - 90;
    return [x1 * T.cr - py * T.sr, x1 * T.sr + py * T.cr + 90];
  }
  const faceZ = (x, y) => 46 * Math.sqrt(Math.max(.02, 1 - (x / 92) ** 2 - ((y - 5) / 190) ** 2));
  const pf = (x, y, dz = 0) => pj(x, y, faceZ(x, y) + dz);
  function spline(p, closed, move = true) {
    const n = p.length, g = i => closed ? p[(i + n) % n] : p[clamp(i, 0, n - 1)];
    if (move) c.moveTo(p[0][0], p[0][1]);
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const a = g(i - 1), b = g(i), d = g(i + 1), e = g(i + 2), q = .17;
      c.bezierCurveTo(b[0] + (d[0] - a[0]) * q, b[1] + (d[1] - a[1]) * q, d[0] - (e[0] - b[0]) * q, d[1] - (e[1] - b[1]) * q, d[0], d[1]);
    }
  }
  function shape(pts, fill, line = INK, w = 2.2, closed = true) {
    c.beginPath(); spline(pts, closed); if (fill) { c.fillStyle = fill; c.fill(); } if (line) { c.strokeStyle = line; c.lineWidth = w; c.stroke(); }
  }
  function poly(pts, fill, line = INK, w = 2.2, closed = true) {
    c.beginPath(); pts.forEach((p, i) => p.length === 2 ? c[i ? 'lineTo' : 'moveTo'](p[0], p[1]) : c.quadraticCurveTo(p[0], p[1], p[2], p[3]));
    if (closed) c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (line) { c.strokeStyle = line; c.lineWidth = w; c.lineJoin = 'round'; c.stroke(); }
  }
  // A brush stroke that swells in the middle, like a pen line.
  function pen(a, m, b, w, col = INK) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * w, ny = dx / l * w;
    c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo(m[0] + nx, m[1] + ny, b[0], b[1]); c.quadraticCurveTo(m[0] - nx, m[1] - ny, a[0], a[1]); c.fillStyle = col; c.fill();
  }

  // ---------- hair ----------
  // A lock is [rootX, rootY, midX, midY, tipX, tipY, width, depthRoot, depthTip, swayAmount]
  function lockPath(L, ox = 0, oy = 0) {
    const [x0, y0, mx, my, x1, y1, w, z0 = 60, z1 = 70, sw = 1] = L, t = P.t || 0;
    const wr = P.fr ? 34 * Math.sqrt(Math.max(0, 1 - (x0 / 96) ** 2)) : 0;
    const s = sw * (Math.sin(t * 1.7 + x0 * .05 + y1 * .02) * 1.6 + (P.wind || 0) * (6 + Math.sin(t * 9 + x0 * .2) * 4) * Math.max(.3, (y1 - y0) / 120));
    const a = pj(x0, y0, z0 + wr), m = pj(mx + s * .4, my, (z0 + z1) / 2 + 6 + wr * .7), b = pj(x1 + s, y1, z1 + wr * .3);
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * w / 2, ny = dx / l * w / 2;
    return { a, m, b, nx, ny, ox, oy };
  }
  function traceLock(q) {
    const { a, m, b, nx, ny, ox, oy } = q;
    c.moveTo(a[0] + nx + ox, a[1] + ny + oy);
    c.quadraticCurveTo(m[0] + nx * 1.15 + ox, m[1] + ny * 1.15 + oy, b[0] + ox, b[1] + oy);
    c.quadraticCurveTo(m[0] - nx * .95 + ox, m[1] - ny * .95 + oy, a[0] - nx + ox, a[1] - ny + oy);
  }
  function lock(L, H, hl = true) {
    const q = lockPath(L), { a, m, b, nx, ny } = q;
    c.beginPath(); traceLock(q); c.fillStyle = L[10] || H.base; c.fill();
    c.beginPath(); c.ellipse(a[0], a[1], Math.hypot(nx, ny), Math.hypot(nx, ny) * .55, Math.atan2(ny, nx), 0, TAU); c.fill();
    c.save(); c.beginPath(); traceLock(q); c.clip();
    // Shade the side away from the light, then a soft-edged gloss band.
    c.beginPath(); const s = nx > 0 ? 1 : -1;
    const h0 = [lerp(a[0], m[0], .55) + s * nx * 1.1, lerp(a[1], m[1], .55) + s * ny * 1.1];
    c.moveTo(h0[0], h0[1]); c.quadraticCurveTo(m[0] + s * nx * .1, m[1] + s * ny * .1, b[0], b[1]);
    c.lineTo(b[0] + 60, b[1]); c.lineTo(h0[0] + 60, h0[1]); c.closePath(); c.fillStyle = L[11] || H.dark; c.fill();
    c.restore();
    const f = .3, cut = k => { const A = [a[0] + nx * k, a[1] + ny * k], M = [m[0] + nx * k * 1.1, m[1] + ny * k * 1.1];
      const p0 = [lerp(A[0], M[0], f), lerp(A[1], M[1], f)], p1 = [lerp(M[0], b[0], f), lerp(M[1], b[1], f)];
      c.moveTo(lerp(p0[0], p1[0], f), lerp(p0[1], p1[1], f)); c.quadraticCurveTo(p1[0], p1[1], b[0], b[1]); };
    c.beginPath(); cut(1); cut(-1); c.strokeStyle = H.line; c.lineWidth = 1.8; c.stroke();
  }
  // Hair under the fringe, so no scalp shows through when the head turns.
  function hairline(H, y) { shape([[-88, -20, 6], [-74, y + 14, 46], [-40, y - 4, 76], [0, y - 10, 86], [40, y - 4, 76], [74, y + 14, 46], [88, -20, 6], [84, -100, 0], [0, -126, 20], [-84, -100, 0]].map(p => pj(...p)), H.base, null); }
  function gloss(H, y, wid, amp) {
    // The zig-zag shine band that runs round the crown.
    const n = 15, up = [], dn = [];
    for (let i = 0; i <= n; i++) {
      const x = lerp(-wid, wid, i / n), z = 78 * Math.sqrt(Math.max(0, 1 - (x / 90) ** 2)) + 14, f = 1 - (2 * i / n - 1) ** 2;
      up.push(pj(x, y - 9 * f + (i % 2 ? 3 : 0) + (x / wid) ** 2 * 26, z)); dn.push(pj(x, y + amp * f + (i % 2 ? -6 : 7) * f + (x / wid) ** 2 * 26, z));
    }
    poly(up.concat(dn.reverse()), H.shine, null);
  }

  // ---------- face ----------
  const FRONT = [[-77, -34], [-74, 14], [-61, 50], [-30, 83], [0, 96], [30, 83], [61, 50], [74, 14], [77, -34]];
  const THREE = [[-82, -34], [-79, 16], [-62, 54], [-16, 88], [20, 98], [44, 84], [64, 46], [61, 16], [71, -34]];
  function contour() {
    const j = S.jaw || 0, pts = FRONT.map((f, i) => {
      const q = T.s > 0 ? THREE[i] : [-THREE[8 - i][0], THREE[8 - i][1]];
      let x = lerp(f[0], q[0], T.k), y = lerp(f[1], q[1], T.k);
      const side = i === 4 ? 0 : 1; if (i > 1 && i < 7) { x += Math.sign(i - 4) * side * j * (i === 3 || i === 5 ? 9 : 5); y += j * (i === 4 ? 6 : 3); }
      const py = (y + (P.pitch || 0) * 46 * (y > 20 ? .8 : .2)) - 90; return [x * T.cr - py * T.sr, x * T.sr + py * T.cr + 90];
    });
    return pts;
  }
  function eye(side) {
    const E = S.eye, ex = 36 * side, far = side * T.s > 0 ? T.k : 0, o = clamp((P.open ?? 1) * (E.lid || 1), 0, 1.15);
    const [cx, cy] = pf(ex, 14 + (E.y || 0)), w = (E.w || 21) * (1 - far * .3), h = (E.h || 24), R = P.roll || 0;
    c.save(); c.translate(cx, cy); c.rotate(R); if (side < 0) c.scale(-1, 1); // Drawn as the right eye; the outer corner is at +w.
    const tilt = E.tilt || 0, mood = P.mood, top = -h * .72 * o, low = h * .5 * Math.min(1, .35 + o * .65);
    const inner = [-w * .92, 4 - tilt * .3], outer = [w, -2 - tilt];
    if (P.eyes === 'happy' || o < .12) {
      const up = P.eyes === 'happy' ? -13 : 7;
      pen(inner, [0, up + 4], [w + 3, outer[1] + 3], 2.6, E.lash || INK);
      if (S.fem) { pen([w - 1, 1], [w + 5, 3], [w + 8, P.eyes === 'happy' ? 6 : -1], 1, E.lash || INK); }
    } else {
      const lid = () => { c.beginPath(); c.moveTo(inner[0], inner[1]); c.bezierCurveTo(-w * .62, top * 1.12, w * .5, top * 1.18, outer[0], outer[1]); c.bezierCurveTo(w * .86, low * .8, w * .35, low * 1.12, 0, low * 1.08); c.bezierCurveTo(-w * .4, low, -w * .75, low * .6, inner[0], inner[1]); };
      lid(); c.fillStyle = '#fdf8f6'; c.fill(); c.save(); c.clip();
      c.fillStyle = 'rgba(120,96,150,.42)'; c.fillRect(-w - 5, top * 1.3, w * 3, -top * .34 + 4);
      const gx = (P.gx || 0) * 6 * side - far * side * 0, gy = (P.gy || 0) * 5, ir = (E.iris || 14.5) * (1 - far * .16), ih = (E.irisH || 17.5) * (P.eyes === 'shock' ? .62 : 1), iw = ir * (P.eyes === 'shock' ? .62 : 1);
      c.translate(gx - 1, gy - 1.5 + (E.sleepy || 0));
      const g = c.createLinearGradient(0, -ih, 0, ih); g.addColorStop(0, E.c0); g.addColorStop(.45, E.c1); g.addColorStop(1, E.c2);
      c.beginPath(); c.ellipse(0, 0, iw, ih, 0, 0, TAU); c.fillStyle = g; c.fill(); c.strokeStyle = E.c0; c.lineWidth = 2.2; c.stroke();
      c.beginPath(); c.ellipse(0, ih * .58, iw * .6, ih * .28, 0, 0, TAU); c.fillStyle = E.c3; c.globalAlpha = .75; c.fill(); c.globalAlpha = 1;
      c.beginPath(); c.ellipse(0, 0, iw * .42, ih * .46, 0, 0, TAU); c.fillStyle = E.pupil || '#140a1e'; c.fill();
      if (E.ring) { c.beginPath(); c.ellipse(0, 0, iw * .68, ih * .7, 0, 0, TAU); c.strokeStyle = E.ring; c.lineWidth = 1.6; c.stroke(); }
      if (P.eyes !== 'dead') {
        const m = side, wob = P.tear ? Math.sin((P.t || 0) * 11) * .8 : 0; // Highlights sit on the same side in both eyes.
        c.fillStyle = '#fff'; c.beginPath(); c.ellipse(-m * iw * .38 + wob, -ih * .4, iw * .36, ih * .27, 0, 0, TAU); c.fill();
        c.beginPath(); c.ellipse(m * iw * .4 - wob, ih * .4, iw * .19, ih * .13, 0, 0, TAU); c.fill();
      }
      c.restore();
      // Upper lashes: a heavy tapering stroke, the anchor of the whole face.
      const lw = S.fem ? 5.2 : 4;
      c.beginPath(); c.moveTo(inner[0] - 1, inner[1] + 1); c.bezierCurveTo(-w * .64, top * 1.16, w * .5, top * 1.24, outer[0] + (S.fem ? 5 : 2), outer[1] + 1);
      c.lineTo(outer[0] - 1, outer[1] + 3); c.bezierCurveTo(w * .5, top * 1.12 + lw, -w * .5, top * 1.05 + lw * .8, inner[0] - 1, inner[1] + 1); c.fillStyle = E.lash || INK; c.fill();
      if (S.fem) { pen([w - 2, outer[1] - 3], [w + 5, outer[1] - 5], [w + 9, outer[1] - 9], 1.3, E.lash || INK); pen([w - 1, outer[1] + 1], [w + 5, outer[1] + 1], [w + 9, outer[1] - 1], 1, E.lash || INK); }
      pen([w * .75, low * .62], [w * .3, low * 1.16], [-w * .35, low * 1.04], .9, E.lash || INK);
      pen([-w * .5, top * 1.15 - 5], [w * .15, top * 1.3 - 6], [w * .95, top * .4 - 5], .8, S.skin.line);
      if (P.tear) { c.fillStyle = 'rgba(210,240,255,.9)'; c.beginPath(); c.ellipse(-2, low * 1.02, w * .62, 2.6, 0, 0, TAU); c.fill(); }
    }
    c.restore();
    // Brows
    const B = { calm: [0, 0], sad: [-9, 3], angry: [9, 5], worry: [-7, -1], hard: [6, 4], shock: [-2, -8], smile: [-2, -3], smug: side * T.s > 0 ? [-4, -7] : [5, 3] }[P.brow || 'calm'];
    const by = -20 + (S.browY || 0) + B[1], a = pf(ex - side * 19, by + B[0], 6), b = pf(ex + side * 22, by + 3 - B[0] * .55, 0), m = pf(ex + side * 4, by - 6 + (P.brow === 'sad' ? 3 : 0), 6);
    pen(a, m, b, S.browW || 2.4, S.brow || S.hair.dark);
    if (P.tear > 1) {
      const y0 = 40, k = ((P.t || 0) * .5 + side * .3 + 1) % 1, q = pf(ex + side * 6, y0 + k * 34), r = pf(ex + side * 4, y0 - 8);
      c.strokeStyle = 'rgba(200,235,255,.8)'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(r[0], r[1]); c.lineTo(q[0], q[1]); c.stroke();
      c.fillStyle = '#eefaff'; c.beginPath(); c.arc(q[0], q[1], 3.4, 0, TAU); c.fill();
    }
  }
  function mouth() {
    const m = P.mouth || 'line', o = P.talk || 0, y = 62, L = S.skin.mouth;
    const at = (x, dy) => pf(x, y + dy, -2);
    if (o > .05) {
      const w = [9, 13, 10][Math.floor((P.t || 0) * 7) % 3] * (S.fem ? 1 : 1.2) * (m === 'grit' ? 1.5 : 1), h = 4 + o * 13, up = m === 'smile' || m === 'grin' ? -3 : m === 'frown' ? 3 : 0;
      const a = at(-w, up), b = at(w, up), t = at(0, -1), d = at(0, h);
      c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo(t[0], t[1], b[0], b[1]); c.bezierCurveTo(b[0] - 1, d[1], a[0] + 1, d[1], a[0], a[1]); c.fillStyle = '#7a2438'; c.fill();
      c.save(); c.clip(); c.fillStyle = '#e8808a'; c.beginPath(); c.ellipse(d[0], d[1] + 1, w * .8, h * .4, 0, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.fillRect(a[0], a[1] - 4, w * 3, 5.5); c.restore();
      c.strokeStyle = L; c.lineWidth = 2; c.stroke(); return;
    }
    if (m === 'grin') { const a = at(-17, -4), b = at(18, -6), t = at(0, 3), d = at(1, 16); c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo(t[0], t[1], b[0], b[1]); c.quadraticCurveTo(d[0], d[1] + 3, a[0], a[1]); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = L; c.lineWidth = 2; c.stroke(); return; }
    if (m === 'grit') { const a = at(-14, 0), b = at(14, 0), d = at(14, 9), e = at(-14, 9); poly([a, b, d, e], '#fff', L, 2); const f = at(0, 0), g = at(0, 9); pen(f, f, g, .8, L); pen(a, at(0, 5), b, .3, L); return; }
    const k = { line: [0, 0, 11], smile: [-4, 5, 14], frown: [3, -5, 12], small: [0, 0, 6], smirk: [0, 0, 13], wobble: [2, -4, 11] }[m] || [0, 0, 11];
    let a = at(-k[2], k[0]), b = at(k[2], k[0]); const d = at(0, k[1]);
    if (m === 'smirk') { b = at(15, -6); a = at(-10, 2); }
    pen(a, d, b, 1.5, L); if (S.fem) pen(at(-4, 9), at(0, 11), at(4, 9), .8, S.skin.line);
  }
  function drawHead() {
    const K = S.skin, H = S.hair, ct = contour();
    // Neck
    const nx = T.sy * 14; const nk = S.neck || 1;
    poly([[-25 * nk + nx * .5, 60], [-23 * nk + nx * .3, 105, -34 * nk, 138], [36 * nk, 138], [23 * nk + nx * .4, 105, 26 * nk + nx, 60]], K.base);
    poly([[-25 * nk + nx * .5, 60], [-24 * nk + nx * .3, 96, -24 * nk, 104], [2 + nx, 128, 24 * nk + nx * .5, 100], [26 * nk + nx, 60]], K.shade, null);
    // Ears
    for (const s of [-1, 1]) { if (S.noEars) break; if (s * T.s > 0 && T.k > .5) continue; const e = pj(80 * s, 18, -6); c.beginPath(); c.ellipse(e[0], e[1], 11, 20, s * .2 + (P.roll || 0), 0, TAU); c.fillStyle = K.base; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); c.beginPath(); c.ellipse(e[0], e[1] + 1, 5, 11, s * .2, 0, TAU); c.fillStyle = K.shade; c.fill(); }
    // Skull and face
    const top = []; for (let i = 0; i <= 8; i++) { const a = Math.PI * (1 + i / 8), x = Math.cos(a) * 80, y = -34 + Math.sin(a) * 78; const py = y - 90; top.push([x * T.cr - py * T.sr, x * T.sr + py * T.cr + 90]); }
    const face = () => { c.beginPath(); spline(ct, false); top.slice().reverse().forEach(p => c.lineTo(p[0], p[1])); c.closePath(); };
    face(); c.fillStyle = K.base; c.fill(); c.save(); face(); c.clip();
    // Side shadow, then the shadow the fringe throws on the forehead.
    const sh = -T.s; const e0 = pf(sh * 60, -40), e1 = pf(sh * 57, 20), e2 = pf(sh * 40, 62), e3 = pf(sh * 8, 100);
    c.beginPath(); c.moveTo(e0[0], e0[1]); c.quadraticCurveTo(e1[0], e1[1], e2[0], e2[1]); c.quadraticCurveTo(e3[0], e3[1], e3[0] + sh * 4, e3[1] + 30); c.lineTo(sh * 160, 130); c.lineTo(sh * 160, -120); c.closePath(); c.fillStyle = K.shade; c.fill();
    c.fillStyle = K.shade; c.beginPath(); P.fr = 1; for (const L of S.fringe) { traceLock(lockPath(L, -T.s * 5, 11)); } P.fr = 0; c.fill('nonzero');
    if (S.capY != null) { c.beginPath(); const q = pj(0, S.capY, 90); c.ellipse(q[0], q[1] - 30, 84, 48, 0, 0, TAU); c.fill(); }
    if (P.blush) for (const s of [-1, 1]) { const b = pf(44 * s, 40); const g = c.createRadialGradient(b[0], b[1], 0, b[0], b[1], 19); g.addColorStop(0, `rgba(255,96,110,${.42 * P.blush})`); g.addColorStop(1, 'rgba(255,96,110,0)'); c.fillStyle = g; c.fillRect(b[0] - 22, b[1] - 22, 44, 44); if (S.fem) for (let i = -1; i < 2; i++) pen([b[0] + i * 7 + 3, b[1] - 4], [b[0] + i * 7, b[1]], [b[0] + i * 7 - 3, b[1] + 4], .8, 'rgba(220,70,90,.6)'); }
    c.restore();
    c.beginPath(); spline(ct, false); c.strokeStyle = INK; c.lineWidth = 2.6; c.stroke();
    // Nose
    const n0 = pf(1, 26, 6), n1 = pf(3, 41, 15), n2 = pf(-2 * T.s, 45, 6); 
    if (T.k > .25) { pen(n0, pf(2, 34, 11), n1, .9, K.line); pen(n1, pf(1, 46, 11), n2, 1.3, K.line); } else pen(pf(-3, 43, 12), pf(0, 45, 14), pf(4, 42, 12), 1.5, K.line);
    if (S.lines) { for (const s of [-1, 1]) { pen(pf(s * 22, 44), pf(s * 29, 52), pf(s * 27, 66), 1, K.line); pen(pf(s * 26, 36), pf(s * 38, 42), pf(s * 48, 37), .9, K.line); } pen(pf(-16, -34), pf(0, -37), pf(18, -34), .8, K.line); }
    mouth(); eye(T.s > 0 ? 1 : -1); eye(T.s > 0 ? -1 : 1);
    if (S.face) S.face();
  }

  // ---------- bodies ----------
  const sway = () => Math.sin((P.t || 0) * 1.9) * 1.6;
  function shoulders(w, drop, fill, shade, k = 0) {
    const b = sway(), l = -w + k, r = w + k;
    const path = () => { c.beginPath(); c.moveTo(-34, 118 + b); c.bezierCurveTo(-60, 138 + b, l + 24, 140 + drop + b, l, 172 + drop + b); c.bezierCurveTo(l - 16, 205 + drop, l - 22, 300, l - 26, 420); c.lineTo(r + 26, 420); c.bezierCurveTo(r + 22, 300, r + 16, 205 + drop, r, 172 + drop + b); c.bezierCurveTo(r - 24, 140 + drop + b, 60, 138 + b, 34, 118 + b); c.closePath(); };
    path(); c.fillStyle = fill; c.fill(); c.save(); path(); c.clip(); const s = -T.s;
    c.fillStyle = shade; c.beginPath(); c.moveTo(s * w * .5, 120); c.quadraticCurveTo(s * w * .72, 230, s * w * .58, 420); c.lineTo(s * 260, 420); c.lineTo(s * 260, 110); c.closePath(); c.fill();
    return { path, end() { c.restore(); path(); c.strokeStyle = INK; c.lineWidth = 2.6; c.stroke(); } };
  }
  function fold(x0, y0, x1, y1, bend, w = 2) { pen([x0, y0], [(x0 + x1) / 2 + bend, (y0 + y1) / 2], [x1, y1], w, 'rgba(26,16,38,.75)'); }

  // ---------- sheets ----------
  const HIBI = {
    name: 'HIBIKI', color: '#ffb14a', blip: 620, fem: 1,
    skin: { base: '#ffe3d1', shade: '#eab2a6', line: '#b0606a', mouth: '#7d2c3c' },
    hair: { base: '#23405e', dark: '#142640', line: '#0a1224', shine: '#5fa9c4' }, brow: '#142640',
    eye: { w: 24, h: 29, iris: 17, irisH: 21, tilt: 3, c0: '#6a2410', c1: '#e8762a', c2: '#ffd46a', c3: '#fff0a8', lash: '#120c20' },
    fringe: [[-52, -92, -84, -40, -72, 26, 40, 40, 30], [-34, -100, -60, -50, -50, 0, 34, 60, 80], [-14, -106, -34, -50, -22, -2, 34, 70, 92], [6, -108, 2, -56, 6, 6, 32, 74, 94, 1, '#e8462e', '#a82430'], [24, -104, 34, -54, 26, -6, 34, 70, 90], [40, -98, 62, -46, 52, 2, 34, 56, 78], [54, -90, 88, -36, 74, 32, 38, 36, 26]],
    back() { const H = this.hair, b = pj(0, -20, -30); shape([[-60, -100], [0, -130], [60, -100], [96, -40], [98, 30], [84, 92], [50, 84], [0, 90], [-50, 84], [-84, 92], [-98, 30], [-96, -40]].map(p => pj(p[0], p[1], -20)), H.dark, H.line, 2.4);
      for (const L of [[-78, -10, -104, 40, -84, 100, 40, -10, 0], [-60, 20, -80, 70, -58, 106, 38, -30, -10], [78, -10, 104, 40, 86, 98, 40, -10, 0], [60, 20, 80, 70, 60, 104, 38, -30, -10]]) lock([...L, 1, H.dark, '#0d1a30'], H); },
    top() { const H = this.hair;
      shape([[-88, -10], [-98, -60], [-74, -116], [-30, -138], [10, -141], [56, -128], [90, -84], [94, -30], [86, -6], [64, -62], [20, -84], [-20, -84], [-62, -62]].map(p => pj(p[0], p[1], -20)), H.base, H.line, 2.4);
      for (const L of [[-10, -128, -70, -116, -96, -60, 40, 10, 10], [18, -130, 74, -120, 98, -66, 40, 10, 10]]) lock([...L, .3], H);
      lock([4, -132, -14, -166, -34, -158, 11, 20, 30, 2.5], H); lock([8, -132, 22, -170, 44, -164, 10, 20, 30, 2.5], H);
      for (const L of [[-76, -50, -100, 10, -78, 66, 34, 24, 34], [76, -50, 102, 10, 80, 70, 34, 24, 34]]) lock(L, H);
      hairline(H, this.part || -66); P.fr = 1; this.fringe.forEach(L => lock(L, H)); P.fr = 0; gloss(H, -74, 62, 5); },
    body() {
      poly([[-30, 104], [-44, 180, -30, 300], [40, 300], [46, 180, 32, 104]], '#22232e', INK); poly([[-28, 112], [0, 132, 30, 112], [32, 124], [0, 146, -30, 124]], '#343646', INK, 2);
      const j = shoulders(112, 6, '#f0662a', '#b53a2a');
      c.fillStyle = '#fff1dc'; c.fillRect(-190, 214, 74, 15); c.fillRect(116, 214, 74, 15); c.fillStyle = '#22232e'; c.fillRect(-190, 232, 74, 6); c.fillRect(116, 232, 74, 6);
      poly([[-40, 118], [-20, 210, -14, 420], [16, 420], [22, 210, 40, 118]], '#22232e', INK); poly([[-12, 150], [0, 160, 12, 150], [14, 420], [-14, 420]], '#2c2e3c', null);
      fold(-78, 190, -96, 280, 10); fold(80, 190, 98, 276, -10); fold(-70, 250, -88, 330, 8);
      c.fillStyle = '#fff1dc'; c.fillRect(50, 236, 46, 25); c.strokeStyle = INK; c.lineWidth = 2; c.strokeRect(50, 236, 46, 25); c.fillStyle = '#c2272d'; c.font = '900 15px "Saira",sans-serif'; c.textAlign = 'center'; c.fillText('ARAO', 73, 255);
      j.end(); const b = sway();
      for (const s of [-1, 1]) { const m = p => p.map((v, i) => i % 2 ? v + b : v * s); poly([m([14, 158]), m([44, 128, 40, 100]), m([68, 110, 76, 140]), m([54, 176, 26, 200])], s === -T.s ? '#c4452a' : '#ff8240', INK, 2.4); poly([m([22, 170]), m([52, 142, 64, 136])], null, 'rgba(255,240,220,.8)', 2.5, false); }
    },
  };
  const NAGI = {
    name: 'NAGI', color: '#8fe0ff', blip: 330,
    skin: { base: '#fbdcc6', shade: '#dca79b', line: '#a65c62', mouth: '#7a3440' }, jaw: .5, neck: 1.15, browW: 3, browY: 3,
    hair: { base: '#8fa6bd', dark: '#5d7390', line: '#212c44', shine: '#dcecf4' }, brow: '#4a5c78',
    eye: { w: 20, h: 21, iris: 13, irisH: 16, tilt: 1, c0: '#1c4260', c1: '#3d93b8', c2: '#a5ecf0', c3: '#e6ffff', sleepy: 0, lid: .95 },
    fringe: [[-50, -92, -92, -44, -84, 8, 36, 40, 34], [-30, -102, -68, -44, -56, 8, 34, 60, 84], [-8, -106, -44, -58, -26, 12, 32, 70, 92], [14, -106, 4, -56, -8, -10, 30, 74, 94], [28, -104, 46, -58, 26, -4, 34, 70, 90], [44, -98, 72, -52, 58, 10, 36, 56, 78], [56, -90, 96, -44, 84, 4, 34, 36, 26]],
    back() { const H = this.hair; shape([[-60, -96], [0, -128], [60, -96], [92, -40], [90, 30], [60, 74], [0, 80], [-60, 74], [-90, 30], [-92, -40]].map(p => pj(p[0], p[1], -20)), H.dark, H.line); for (const L of [[-74, 0, -98, 40, -96, 72, 34, -10, 0], [-50, 30, -70, 70, -58, 98, 34, -30, -10], [74, 0, 98, 40, 98, 70, 34, -10, 0], [50, 30, 70, 70, 60, 98, 34, -30, -10]]) lock([...L, 1, H.dark, '#48597a'], H); },
    top() { const H = this.hair;
      shape([[-86, -4], [-98, -60], [-74, -118], [-30, -140], [14, -142], [58, -128], [90, -84], [94, -30], [84, -4], [64, -62], [20, -84], [-20, -84], [-62, -62]].map(p => pj(p[0], p[1], -20)), H.base, H.line, 2.4); gloss(H, -90, 62, 6);
      for (const L of [[-34, -124, -84, -138, -112, -104, 34, 10, 0], [-10, -132, -40, -170, -76, -160, 30, 10, 0], [14, -134, 22, -176, -8, -184, 28, 10, 0], [34, -128, 72, -166, 88, -148, 30, 10, 0], [50, -112, 104, -120, 116, -82, 32, 10, 0], [-74, -56, -104, -14, -92, 36, 30, 14, 20], [76, -56, 106, -14, 94, 36, 30, 14, 20]]) lock(L, H);
      hairline(H, this.part || -66); P.fr = 1; this.fringe.forEach(L => lock(L, H)); P.fr = 0;
      // Rally headset
      const a = []; for (let i = 0; i <= 12; i++) { const t = Math.PI * (1 + i / 12); a.push(pj(Math.cos(t) * 101, -28 + Math.sin(t) * 122, -4)); } shape(a, null, '#14141c', 11, false); shape(a, null, '#3d4152', 5, false);
      const s = -T.s, e = pj(94 * s, 12, 4), m0 = pj(90 * s, 36, 24), m1 = pj(70 * s, 74, 70), m2 = pj(26 * s, 78, 96);
      c.beginPath(); c.moveTo(...m0); c.quadraticCurveTo(...m1, ...m2); c.strokeStyle = '#14141c'; c.lineWidth = 5; c.stroke(); c.beginPath(); c.ellipse(m2[0], m2[1], 9, 7, 0, 0, TAU); c.fillStyle = '#23242e'; c.fill();
      c.beginPath(); c.ellipse(e[0], e[1], 20, 30, 0, 0, TAU); c.fillStyle = '#d8dde4'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.6; c.stroke(); c.beginPath(); c.ellipse(e[0] + s * 3, e[1], 11, 19, 0, 0, TAU); c.fillStyle = '#e04a34'; c.fill(); c.stroke(); },
    body() {
      const j = shoulders(130, 2, '#e9e4da', '#a9a7b8'); poly([[-46, 114], [-20, 200, -22, 420], [26, 420], [24, 200, 46, 114]], '#5a6f86', INK); poly([[-30, 124], [0, 150, 30, 124], [16, 172, 0, 176], [-16, 172, -30, 124]], this.skin.shade, null); fold(-92, 190, -108, 300, 12); fold(94, 190, 110, 296, -12); fold(-60, 260, -76, 350, 8);
      j.end(); const b = sway(); for (const s of [-1, 1]) { const m = p => p.map((v, i) => i % 2 ? v + b : v * s); poly([m([24, 190]), m([50, 140, 42, 108]), m([74, 118, 86, 140]), m([64, 190, 48, 232])], s === -T.s ? '#b9b6c4' : '#fbf7ef', INK, 2.4); }
    },
  };
  const JUNO = {
    name: 'JUNO', part: -86, color: '#ff7ab8', blip: 480, fem: 1,
    skin: { base: '#f7d9cf', shade: '#d09ca6', line: '#9c5468', mouth: '#a02348' }, browY: 3,
    hair: { base: '#e9e6f4', dark: '#aaa3cf', line: '#352c56', shine: '#ffffff' }, brow: '#7b739f',
    eye: { w: 24, h: 22, iris: 14.5, irisH: 17.5, tilt: 6, c0: '#5a1040', c1: '#cf2f7a', c2: '#ff9ac6', c3: '#ffe0f0', lash: '#1b0e2a', lid: .92, y: 1 },
    fringe: [[16, -108, -58, -92, -82, 8, 44, 60, 50], [18, -108, -46, -70, -58, 24, 30, 66, 72], [22, -108, 56, -92, 66, -18, 40, 66, 72], [30, -106, 86, -80, 84, 28, 40, 50, 40]],
    back() { const H = this.hair, w = Math.sin((P.t || 0) * 1.3) * 4 + (P.wind || 0) * 22 - T.sy * 34; c.save(); c.translate(-T.sy * 26, 0); ZO = -8; shape([pj(-50, -104, -20), pj(0, -128, -20), pj(50, -104, -20), pj(94, -40, -20), [102 + w * .2, 60], [122 + w * .5, 180], [112 + w, 330], [70 + w, 420], [-70 + w, 420], [-112 + w, 330], [-122 + w * .5, 180], [-102 + w * .2, 60], pj(-94, -40, -20)], H.dark, H.line, 2.4);
      for (const [x, d] of [[-84, 8], [-58, -4], [58, 4], [84, -8]]) pen([x, 40], [x * 1.35 + d + w * .5, 200], [x * 1.1 + w, 410], 6, '#8d85b8'); c.restore(); },
    top() { const H = this.hair, w = Math.sin((P.t || 0) * 1.3) * 3 + (P.wind || 0) * 16;
      for (const s of [-1, 1]) lock([76 * s, -50, 114 * s, 80, 92 * s + w, 230, 40, 14, 0, 1.4], H);
      shape([[-88, 0], [-96, -60], [-72, -114], [-28, -136], [12, -138], [56, -126], [88, -84], [92, -30], [86, 0], [70, -56], [22, -100], [-14, -84], [-66, -50]].map(p => pj(p[0], p[1], -20)), H.base, H.line, 2.4);
      pen(pj(16, -108, 86), pj(18, -126, 50), pj(20, -138, 10), 1.4, H.line);
      hairline(H, this.part || -66); P.fr = 1; this.fringe.forEach(L => lock(L, H)); P.fr = 0; gloss(H, -112, 50, 4);
      // Earring: a tiny road sign
      const e = pj(-T.s * 84, 52, 6); c.fillStyle = '#ffd23a'; c.strokeStyle = INK; c.lineWidth = 2; c.save(); c.translate(e[0], e[1] + 12); c.rotate(Math.PI / 4 + sway() * .05); c.fillRect(-7, -7, 14, 14); c.strokeRect(-7, -7, 14, 14); c.restore(); },
    face() { if (P.shades === 0) return; const up = P.shades === 2; if (!up) return;
      const L = x => pf(x, 12, 14), a = L(-64), b = L(-6), d = L(6), e = L(64); for (const [p, q] of [[a, b], [d, e]]) { poly([[p[0], p[1] - 12], [q[0], q[1] - 10], [q[0] - 3, q[1] + 12], [p[0] + 4, p[1] + 15]], 'rgba(40,12,50,.93)', INK, 2.4); pen([p[0] + 8, p[1] - 6], [p[0] + 16, p[1]], [p[0] + 14, p[1] + 9], 2, '#ff7ab8'); } pen(b, L(0), d, 2); },
    body() {
      poly([[-30, 104], [-52, 200, -40, 420], [44, 420], [54, 200, 32, 104]], '#1c1428', INK); poly([[-24, 118], [0, 200, 24, 118]], this.skin.base, INK, 2); pen([-24, 112], [0, 130], [24, 112], 3.5, '#c2185b');
      const j = shoulders(108, 8, '#f5f2fa', '#b7aed0'); poly([[-46, 116], [-30, 230, -46, 420], [50, 420], [32, 230, 46, 116]], '#1c1428', INK); poly([[-22, 112], [0, 206, 22, 112]], this.skin.base, INK, 2); pen([-26, 116], [0, 134], [26, 116], 3.5, '#c2185b'); fold(-74, 200, -92, 300, 10); fold(76, 200, 94, 296, -10); j.end();
      const b = sway(); for (const s of [-1, 1]) { const m = p => p.map((v, i) => i % 2 ? v + b : v * s); poly([m([40, 300]), m([44, 190, 34, 106]), m([60, 88, 84, 96]), m([98, 130, 88, 150]), m([98, 176]), m([70, 220, 40, 300])], s === -T.s ? '#c6bedb' : '#ffffff', INK, 2.4); }
    },
  };
  const MATO = {
    name: 'OLD MATO', color: '#b9e07a', blip: 200, lines: 1,
    skin: { base: '#e8b893', shade: '#c08468', line: '#7d4438', mouth: '#5e2a26' }, jaw: 1.6, neck: 1.35, browW: 7, browY: 5, brow: '#f1ece2',
    hair: { base: '#f1ece2', dark: '#bdb5b0', line: '#4a3f44', shine: '#ffffff' },
    eye: { w: 17, h: 14, iris: 9.5, irisH: 11, tilt: -3, c0: '#2a1c14', c1: '#5c4028', c2: '#a88050', c3: '#e0c090', lid: .85, y: 2 },
    fringe: [[-60, -60, -92, -24, -84, 24, 26, 20, 14], [60, -60, 92, -24, 84, 24, 26, 20, 14]], capY: -44,
    back() { const H = this.hair; shape([[-60, -96], [0, -116], [60, -96], [90, -40], [92, 24], [60, 56], [0, 60], [-60, 56], [-92, 24], [-90, -40]].map(p => pj(p[0], p[1], -20)), H.dark, H.line); },
    top() { const H = this.hair;
      for (const L of [[-78, -30, -110, 0, -102, 40, 34, 0, 0], [-76, 0, -104, 30, -90, 66, 30, 0, 6], [78, -30, 110, 0, 102, 40, 34, 0, 0], [76, 0, 104, 30, 90, 66, 30, 0, 6]]) lock(L, H);
      // Cap
      shape([[-90, -40], [-92, -84], [-60, -128], [0, -146], [60, -128], [92, -84], [90, -40]].map(p => pj(p[0], p[1], 8)), '#3f7a5c', INK, 2.6); 
      const sh = -T.s; poly([pj(sh * 30, -140, 20), pj(sh * 52, -90, 40), pj(sh * 48, -44, 60), pj(sh * 90, -40, 8), pj(sh * 92, -90, 8)], '#2a5546', null);
      shape([[-88, -46, 20], [-50, -58, 84], [0, -62, 104], [50, -58, 84], [88, -46, 20], [66, -34, 104], [0, -34, 142], [-66, -34, 104]].map(p => pj(...p)), '#2f5f4c', INK, 2.6);
      const e = pj(0, -92, 86); c.beginPath(); c.ellipse(e[0], e[1], 19 * T.cy + 3, 19, 0, 0, TAU); c.fillStyle = '#ffe9b8'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); c.fillStyle = '#c2402d'; c.font = '900 25px "Dela Gothic One",sans-serif'; c.textAlign = 'center'; c.fillText('的', e[0], e[1] + 9); },
    face() { const K = this.hair; for (const s of [T.s, -T.s]) { const a = pf(2 * s, 48, 12), m = pf(26 * s, 48, 12), b = pf(44 * s, 66, 4), m2 = pf(20 * s, 64, 12); poly([a, [...m, ...b], [...m2, ...a]], K.base, K.line, 2); } const n = pf(0, 38, 18); c.beginPath(); c.ellipse(n[0], n[1], 14, 11, 0, 0, TAU); c.fillStyle = '#dc9a78'; c.fill(); c.beginPath(); c.arc(n[0], n[1], 14, .5, 2.7); c.strokeStyle = this.skin.line; c.lineWidth = 2.2; c.stroke(); },
    body() { const j = shoulders(142, 10, '#56718c', '#3a4c6a'); poly([[-46, 116], [-34, 180, 0, 190], [34, 180, 46, 116], [30, 134, 0, 138], [-30, 134, -46, 116]], '#e8e2d4', INK); pen([0, 188], [2, 300], [0, 420], 2); fold(-96, 200, -112, 320, 12); fold(98, 200, 114, 316, -12); c.fillStyle = '#e8e2d4'; c.fillRect(-104, 230, 58, 26); c.strokeStyle = INK; c.lineWidth = 2; c.strokeRect(-104, 230, 58, 26); c.fillStyle = '#2a3a52'; c.font = '900 17px "Dela Gothic One",sans-serif'; c.textAlign = 'center'; c.fillText('マト', -75, 250); j.end();
      const b = sway(); for (const s of [-1, 1]) { const m = p => p.map((v, i) => i % 2 ? v + b : v * s); poly([m([2, 184]), m([46, 150, 44, 110]), m([72, 120, 80, 138]), m([60, 180, 34, 214])], s === -T.s ? '#465c78' : '#6884a0', INK, 2.4); } },
  };
  const SHIRO = {
    name: 'SHIROGANE', color: '#a8f0c0', blip: 270,
    skin: { base: '#efe6e2', shade: '#b9a9bb', line: '#7d6680', mouth: '#6a4458' }, jaw: .3, neck: 1.05, browW: 2, browY: 4,
    hair: { base: '#c9d4d0', dark: '#8c9ca4', line: '#28343c', shine: '#ffffff' }, brow: '#8c9ca4', capY: -48,
    eye: { w: 21, h: 14, iris: 10.5, irisH: 12.5, tilt: 4, c0: '#1a5c40', c1: '#3fbf86', c2: '#c0ffd8', c3: '#f0fff6', lid: .82, ring: '#e8fff2', y: 1 },
    fringe: [[-60, -56, -88, -20, -80, 34, 24, 26, 26], [60, -56, 88, -20, 80, 34, 24, 26, 26]],
    back() { const H = this.hair; shape([[-60, -96], [0, -116], [60, -96], [88, -40], [88, 30], [60, 70], [0, 76], [-60, 70], [-88, 30], [-88, -40]].map(p => pj(p[0], p[1], -20)), H.dark, H.line); },
    top() { const H = this.hair; for (const L of [[-78, -40, -96, 0, -82, 56, 26, 6, 10], [78, -40, 96, 0, 82, 56, 26, 6, 10]]) lock(L, H); P.fr = 1; this.fringe.forEach(L => lock(L, H)); P.fr = 0;
      // Toll collector's peaked cap
      shape([[-88, -52, 20], [-104, -96, 0], [-80, -136, 0], [0, -158, 20], [80, -136, 0], [104, -96, 0], [88, -52, 20], [0, -66, 96]].map(p => pj(...p)), '#1d2b2c', INK, 2.6);
      const sh = -T.s; poly([pj(sh * 30, -150, 20), pj(sh * 58, -110, 40), pj(sh * 50, -60, 70), pj(sh * 88, -52, 20), pj(sh * 104, -96, 0), pj(sh * 80, -136, 0)], '#101a1c', null);
      const band = [[-89, -52, 22], [-50, -62, 82], [0, -66, 100], [50, -62, 82], [89, -52, 22]].map(p => pj(...p)), b2 = [[89, -38, 22], [50, -46, 84], [0, -48, 102], [-50, -46, 84], [-89, -38, 22]].map(p => pj(...p)); shape(band.concat(b2), '#2fae78', INK, 2);
      shape([[-80, -40, 40], [-44, -48, 92], [0, -50, 106], [44, -48, 92], [80, -40, 40], [54, -30, 112], [0, -26, 134], [-54, -30, 112]].map(p => pj(...p)), '#0e1516', INK, 2.4); pen(pj(-50, -36, 108), pj(-10, -38, 124), pj(26, -36, 122), 2, '#7d9c94');
      const e = pj(0, -86, 92); c.beginPath(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 - Math.PI / 2; c[i ? 'lineTo' : 'moveTo'](e[0] + Math.cos(a) * 15 * T.cy, e[1] + Math.sin(a) * 15); } c.closePath(); c.fillStyle = '#e9d27a'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); pen([e[0], e[1] - 9], [e[0], e[1]], [e[0], e[1] + 9], 2.6, '#5c4a14'); },
    face() { // Round spectacles, which can flash white
      for (const s of [T.s, -T.s]) { const q = pf(36 * s, 15, 12), r = 25 * (s * T.s > 0 ? 1 - T.k * .26 : 1); c.beginPath(); c.ellipse(q[0], q[1], r, 25, 0, 0, TAU); c.fillStyle = P.glare ? `rgba(226,255,240,${P.glare})` : 'rgba(190,255,225,.10)'; c.fill(); c.strokeStyle = '#d9c06a'; c.lineWidth = 3.4; c.stroke(); c.strokeStyle = INK; c.lineWidth = 1; c.stroke(); if (!P.glare) pen([q[0] - r * .55, q[1] - 13], [q[0] - r * .1, q[1] - 21], [q[0] + r * .4, q[1] - 18], 2, 'rgba(255,255,255,.8)'); }
      pen(pf(-11, 13, 16), pf(0, 8, 18), pf(11, 13, 16), 1.8, '#d9c06a'); },
    body() { const j = shoulders(116, 0, '#1d2b2c', '#101a1c'); poly([[-26, 110], [0, 190, 26, 110], [16, 132, 0, 134], [-16, 132, -26, 110]], '#f4f6f2', INK, 2); poly([[-9, 138], [9, 138], [7, 152], [12, 230], [0, 246], [-12, 230], [-7, 152]], '#2fae78', INK, 2); pen([0, 240], [3, 330], [0, 420], 2.2, '#050a0a'); for (const y of [268, 312, 356]) { c.beginPath(); c.arc(-16, y, 5, 0, TAU); c.arc(18, y, 5, 0, TAU); c.fillStyle = '#e9d27a'; c.fill(); } fold(-80, 190, -96, 300, 9); fold(82, 190, 98, 296, -9); j.end();
      const b = sway(); for (const s of [-1, 1]) { const m = p => p.map((v, i) => i % 2 ? v + b : v * s); poly([m([4, 246]), m([34, 180, 30, 104]), m([48, 108, 60, 126]), m([76, 168]), m([58, 170]), m([64, 186]), m([30, 226, 4, 246])], s === -T.s ? '#142022' : '#2b3d3e', INK, 2.4); m; c.fillStyle = '#e9d27a'; c.fillRect(s * 104 - 17, 168 + b, 34, 8); } },
  };

  // The people of Shinonome share head shapes with the leads; hair, clothes and props are their own.
  const kin = (from, o) => Object.assign(Object.create(from), { fringe: from.fringe, hair: from.hair, skin: from.skin, eye: from.eye, brow: from.brow, name: from.name, color: from.color }, o);
  const plain = L => L.map(l => l.slice(0, 9)), collar = (a, b) => { const y = sway(); for (const s of [-1, 1]) { const m = p => p.map((v, i) => i % 2 ? v + y : v * s); poly([m([6, 176]), m([44, 134, 40, 104]), m([68, 114, 78, 138]), m([58, 178, 34, 206])], s === -T.s ? b : a, INK, 2.4); } };
  const FUMI = kin(HIBI, {
    name: 'FUMI', color: '#ffc0a0', blip: 520, lines: 1, hair: { base: '#8a4a38', dark: '#5c2c28', line: '#2c1418', shine: '#d88a68' }, brow: '#5c2c28', skin: { base: '#f8d4b8', shade: '#d89c84', line: '#a05848', mouth: '#8a3438' }, eye: { w: 21, h: 21, iris: 14, irisH: 17, tilt: 0, c0: '#3a2414', c1: '#8a5a30', c2: '#d8a868', c3: '#ffe8b8', lash: '#2c1418', lid: .92 }, fringe: [[-46, -84, -84, -44, -76, 20, 34, 30, 24], [-20, -92, -60, -56, -56, -4, 32, 50, 60], [10, -92, 40, -60, 54, -6, 34, 50, 60], [48, -84, 88, -40, 78, 22, 34, 30, 24]],
    top() { const H = this.hair; for (const L of [[-76, -40, -98, 10, -80, 60, 28, 20, 28], [76, -40, 98, 10, 80, 60, 28, 20, 28]]) lock(L, H); P.fr = 1; this.fringe.forEach(L => lock(L, H)); P.fr = 0;
      shape([[-94, -34, 0], [-100, -88, -10], [-62, -136, -10], [0, -152, -6], [62, -136, -10], [100, -88, -10], [94, -34, 0], [58, -72, 74], [0, -84, 92], [-58, -72, 74]].map(p => pj(...p)), '#fbf6ee', INK, 2.6); const s = -T.s; poly([pj(s * 34, -146, 0), pj(s * 60, -110, 40), pj(s * 58, -72, 74), pj(s * 94, -34, 0), pj(s * 100, -88, -10), pj(s * 62, -136, -10)], '#d2c8d0', null);
      for (let i = 0; i < 5; i++) { const q = pj(-64 + i * 32, -100 - (i % 2) * 18, 66 - Math.abs(i - 2) * 16); c.beginPath(); c.arc(q[0], q[1], 4.5, 0, TAU); c.fillStyle = '#e8788a'; c.fill(); } for (const e of [-1, 1]) lock([s * 88, -52, s * 88 + 20 + e * 12, -30 + e * 6, s * 96 + e * 14, 6 + e * 8, 22, 0, 0, 1, '#fbf6ee', '#d2c8d0'], { ...H, line: INK }); },
    body() { const j = shoulders(114, 10, '#d8788a', '#a84e68'); poly([[-60, 150], [-46, 250, -60, 420], [62, 420], [48, 250, 60, 150], [30, 196, 0, 198], [-30, 196, -60, 150]], '#fbf6ee', INK, 2.4); poly([[-34, 116], [0, 164, 34, 116]], this.skin.base, INK, 2); fold(-84, 200, -98, 300, 10); fold(86, 200, 100, 296, -10); pen([-26, 270], [2, 280], [30, 270], 1.6); c.fillStyle = '#e8b868'; c.beginPath(); c.ellipse(0, 242, 19, 13, 0, 0, TAU); c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); for (const k of [-7, 0, 7]) pen([k - 3, 235], [k, 242], [k + 3, 249], 1, '#8a5a28'); j.end(); collar('#e890a0', '#b85a72'); },
  });
  const OGATA = kin(SHIRO, {
    name: 'OGATA', color: '#9ac0ff', blip: 180, lines: 1, jaw: 1.4, neck: 1.25, browW: 6.5, browY: 4, brow: '#4a4a56', skin: { base: '#e6b894', shade: '#bc8468', line: '#7a4438', mouth: '#5e2a26' }, hair: { base: '#8a8a98', dark: '#5e5e70', line: '#24242e', shine: '#c8c8d8' }, eye: { w: 18, h: 13, iris: 9.5, irisH: 11, tilt: -2, c0: '#1c1c24', c1: '#4a4a58', c2: '#9090a8', c3: '#d0d0e0', lid: .8, y: 2 },
    top() { const H = this.hair; for (const L of [[-78, -40, -94, 0, -84, 46, 24, 6, 10], [78, -40, 94, 0, 84, 46, 24, 6, 10]]) lock(L, H); P.fr = 1; this.fringe.forEach(L => lock(L, H)); P.fr = 0;
      shape([[-90, -50, 20], [-108, -92, 0], [-84, -126, 0], [0, -142, 20], [84, -126, 0], [108, -92, 0], [90, -50, 20], [0, -64, 96]].map(p => pj(...p)), '#2c4a86', INK, 2.6); const s = -T.s; poly([pj(s * 30, -134, 20), pj(s * 58, -104, 40), pj(s * 50, -58, 70), pj(s * 90, -50, 20), pj(s * 108, -92, 0), pj(s * 84, -126, 0)], '#1c3060', null);
      const b1 = [[-90, -52, 22], [-50, -62, 82], [0, -66, 100], [50, -62, 82], [90, -52, 22]], b2 = [[90, -38, 22], [50, -46, 84], [0, -48, 102], [-50, -46, 84], [-90, -38, 22]]; shape(b1.concat(b2).map(p => pj(...p)), '#e8e0c8', INK, 2); shape([[-80, -40, 40], [-44, -48, 92], [0, -50, 106], [44, -48, 92], [80, -40, 40], [54, -30, 112], [0, -26, 134], [-54, -30, 112]].map(p => pj(...p)), '#14141c', INK, 2.4); pen(pj(-50, -36, 108), pj(-10, -38, 124), pj(26, -36, 122), 2, '#7d8c9c');
      const e = pj(0, -92, 92); c.fillStyle = '#ffd24a'; c.beginPath(); c.roundRect(e[0] - 19 * T.cy, e[1] - 13, 38 * T.cy, 26, 5); c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); c.fillStyle = '#1c3060'; c.font = '900 20px "Saira",sans-serif'; c.textAlign = 'center'; c.fillText('99', e[0], e[1] + 7); },
    face() { for (let i = -5; i < 6; i++) for (let k = 0; k < 2; k++) { const q = pf(i * 7 + k * 3, 80 + k * 7 - Math.abs(i) * 1.5, -2); c.fillStyle = 'rgba(70,60,70,.45)'; c.fillRect(q[0], q[1], 1.8, 3); } const n = pf(0, 39, 17); c.beginPath(); c.arc(n[0], n[1], 12, .4, 2.8); c.strokeStyle = this.skin.line; c.lineWidth = 2.4; c.stroke(); },
    body() { const j = shoulders(138, 6, '#2c4a86', '#1c3060'); poly([[-28, 112], [0, 200, 28, 112], [16, 134, 0, 136], [-16, 134, -28, 112]], '#f4f2ea', INK, 2); poly([[-9, 140], [9, 140], [12, 236], [0, 252], [-12, 236]], '#a83a38', INK, 2); pen([0, 246], [3, 330], [0, 420], 2.2); for (const y of [276, 322, 368]) for (const e of [-18, 20]) { c.beginPath(); c.arc(e, y, 5.5, 0, TAU); c.fillStyle = '#ffd24a'; c.fill(); } fold(-96, 196, -110, 310, 10); fold(98, 196, 112, 306, -10); c.fillStyle = '#f4f2ea'; c.fillRect(52, 236, 48, 18); c.strokeStyle = INK; c.lineWidth = 2; c.strokeRect(52, 236, 48, 18); j.end(); collar('#3c5c9c', '#223a6c'); },
  });
  const SOTA = kin(NAGI, {
    name: 'SOTA', color: '#c8e88a', blip: 380, skin: { base: '#fbdcc0', shade: '#d8a48c', line: '#9c5c50', mouth: '#7a3440' }, hair: { base: '#b07840', dark: '#7a4c28', line: '#38200f', shine: '#f0c888' }, brow: '#7a4c28', eye: { w: 22, h: 23, iris: 13.5, irisH: 17, tilt: -1, c0: '#2a3414', c1: '#6a8a38', c2: '#c8e07a', c3: '#f8ffd0', lid: 1 },
    top() { const H = this.hair; shape([[-88, -4], [-100, -60], [-76, -118], [-30, -138], [14, -140], [58, -128], [92, -84], [98, -30], [86, -4], [64, -62], [20, -84], [-20, -84], [-62, -62]].map(p => pj(p[0], p[1], -20)), H.base, H.line, 2.4); for (const L of [[-50, -112, -104, -110, -114, -66, 34, 10, 0], [-10, -130, -50, -156, -82, -138, 28, 10, 0], [20, -132, 62, -160, 90, -136, 28, 10, 0], [54, -110, 108, -106, 116, -62, 34, 10, 0], [-76, -50, -106, -4, -90, 44, 32, 18, 24], [76, -50, 106, -4, 92, 44, 32, 18, 24]]) lock(L, H); hairline(H, -66); P.fr = 1; this.fringe.forEach(L => lock(L, H)); P.fr = 0; gloss(H, -84, 60, 5); },
    face() { for (const s of [T.s, -T.s]) { const q = pf(37 * s, 14, 12), r = 30 * (s * T.s > 0 ? 1 - T.k * .26 : 1); c.beginPath(); c.roundRect(q[0] - r, q[1] - 24, r * 2, 47, 14); c.fillStyle = 'rgba(230,245,255,.10)'; c.fill(); c.strokeStyle = '#2a2430'; c.lineWidth = 4.4; c.stroke(); } pen(pf(-9, 10, 16), pf(0, 7, 18), pf(9, 10, 16), 2.4, '#2a2430'); },
    body() { const j = shoulders(118, 8, '#5c7a4a', '#3c5438'); poly([[-34, 114], [-20, 210, -22, 420], [24, 420], [22, 210, 34, 114]], '#f0e4c8', INK); fold(-84, 194, -98, 296, 10); fold(86, 194, 100, 292, -10); j.end(); collar('#e8d8b0', '#b8a480');
      // Daifuku, held in both arms
      const b = sway() * 1.4, wag = Math.sin((P.t || 0) * 9) * .25, W = '#fffaf2', D = '#d8ccd4'; c.save(); c.translate(6, 222 + b); c.save(); c.translate(74, 20); c.rotate(wag); shape([[0, 16], [26, 6], [36, -20], [18, -36], [2, -22], [-6, 0]], W, INK, 2.4); c.restore(); shape([[-66, 10], [-44, -16], [20, -22], [70, -4], [82, 40], [60, 84], [-50, 88], [-76, 50]], W, INK, 2.6); shape([[-40, 62], [20, 70], [70, 44], [60, 84], [-50, 88]], D, null);
      c.save(); c.translate(-44, -26); c.rotate(Math.sin((P.t || 0) * 1.7) * .06); for (const s of [-1, 1]) { shape([[s * 14, -30], [s * 34, -62], [s * 48, -22]], W, INK, 2.4); shape([[s * 24, -32], [s * 34, -50], [s * 40, -26]], '#f0b0b0', null); } shape([[-46, -4], [-36, -34], [0, -42], [36, -34], [46, -4], [36, 24], [0, 34], [-36, 24]], W, INK, 2.6); for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 19, -8, 5, 6.5, 0, 0, TAU); c.fillStyle = '#1a1220'; c.fill(); c.beginPath(); c.arc(s * 19 - 1.5, -10.5, 2, 0, TAU); c.fillStyle = '#fff'; c.fill(); c.beginPath(); c.ellipse(s * 30, 6, 7, 4, 0, 0, TAU); c.fillStyle = 'rgba(255,130,130,.45)'; c.fill(); } c.beginPath(); c.ellipse(0, 3, 6.5, 4.8, 0, 0, TAU); c.fillStyle = '#1a1220'; c.fill(); pen([-10, 11], [-5, 16], [0, 9], 1.7); pen([0, 9], [5, 16], [10, 11], 1.7); shape([[-5, 14], [5, 14], [5, 25], [0, 28], [-5, 25]], '#ff8a9a', INK, 1.6); c.restore();
      shape([[-104, 96], [-60, 60], [30, 62], [44, 84], [20, 96], [-60, 112], [-98, 150]], '#5c7a4a', INK, 2.6); shape([[30, 58], [58, 62], [60, 86], [34, 88]], this.skin.base, INK, 2.2); c.restore(); },
  });
  const RIN = kin(HIBI, {
    name: 'RIN', color: '#ffe04a', blip: 700, hair: { base: '#f4d06a', dark: '#c08a38', line: '#5a3414', shine: '#fff6c8' }, brow: '#a87428', eye: { w: 23, h: 26, iris: 15.5, irisH: 19, tilt: 7, c0: '#123c5c', c1: '#2a8ad8', c2: '#8ae8ff', c3: '#e0ffff', lash: '#2a1810' }, fringe: plain(HIBI.fringe),
    back() { const w = Math.sin((P.t || 0) * 1.6) * 6 + (P.wind || 0) * 20 - T.sy * 20, H = this.hair; for (const s of [-1, 1]) { lock([70 * s, -96, 150 * s + w, -70, 142 * s + w, 60, 46, 6, 0, 1.2, H.dark, '#8a5c24'], H); lock([74 * s, -90, 134 * s + w, -40, 118 * s + w, 100, 40, 6, 0, 1.2], H); } HIBI.back.call(this); },
    top() { HIBI.top.call(this); for (const s of [-1, 1]) { const q = pj(76 * s, -92, -10); c.beginPath(); c.arc(q[0], q[1], 11, 0, TAU); c.fillStyle = '#e8462e'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.4; c.stroke(); } const g = [-1, 1].map(s => pj(33 * s, -82, 78)); pen(pj(-92, -72, 0), pj(0, -100, 100), pj(92, -72, 0), 7, '#2a2430'); for (const q of g) { c.beginPath(); c.ellipse(q[0], q[1], 27, 19, 0, 0, TAU); c.fillStyle = '#2a2430'; c.fill(); c.beginPath(); c.ellipse(q[0], q[1], 20, 13, 0, 0, TAU); c.fillStyle = '#ff9a3a'; c.fill(); c.beginPath(); c.ellipse(q[0] - 6, q[1] - 4, 8, 4, -.4, 0, TAU); c.fillStyle = '#fff0c0'; c.fill(); } },
    body() { const j = shoulders(106, 6, '#ffd83a', '#d09a20'); c.fillStyle = '#22222c'; c.fillRect(-190, 206, 76, 12); c.fillRect(114, 206, 76, 12); poly([[-34, 116], [-14, 210, -12, 420], [14, 420], [16, 210, 34, 116]], '#22222c', INK); pen([0, 150], [1, 280], [0, 420], 2.6, '#c8c8d8'); c.beginPath(); c.arc(62, 238, 21, 0, TAU); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.2; c.stroke(); c.fillStyle = '#22222c'; c.font = '900 28px "Saira",sans-serif'; c.textAlign = 'center'; c.fillText('2', 62, 248); fold(-76, 190, -92, 290, 10); j.end(); collar('#ffe878', '#c8941c'); },
  });
  // The first Hibiki, from a recording: no red streak, rally overalls.
  const FIRST = kin(HIBI, { name: 'HIBIKI, 1997', color: '#ffe8c0', blip: 640, fringe: plain(HIBI.fringe), hair: { base: '#34507a', dark: '#22365a', line: '#121c34', shine: '#8ac0e0' },
    body() { const j = shoulders(110, 6, '#f8f2e6', '#c0b4b8'); for (const s of [-1, 1]) { c.fillStyle = '#d8402e'; c.beginPath(); c.moveTo(s * 70, 120); c.lineTo(s * 92, 120); c.lineTo(s * 84, 420); c.lineTo(s * 62, 420); c.fill(); } pen([0, 140], [2, 280], [0, 420], 2.4); c.fillStyle = '#fff'; c.fillRect(-56, 222, 44, 24); c.strokeStyle = INK; c.lineWidth = 2; c.strokeRect(-56, 222, 44, 24); c.fillStyle = '#c2272d'; c.font = '900 15px "Saira",sans-serif'; c.textAlign = 'center'; c.fillText('ARAO', -34, 240); fold(-80, 194, -96, 290, 10); fold(82, 194, 98, 286, -10); j.end(); collar('#fffaf0', '#c8bcc0'); } });
  const FAKE = kin(NAGI, { name: 'NAGI', color: '#7dffb0', eye: { ...NAGI.eye, c0: '#0c4a34', c1: '#2aa870', c2: '#9affc8', c3: '#e8fff2' } });
  const sheets = { hibi: HIBI, nagi: NAGI, juno: JUNO, mato: MATO, shiro: SHIRO, fumi: FUMI, ogata: OGATA, sota: SOTA, rin: RIN, first: FIRST, fake: FAKE };

  // Draws one figure with the head centre at the origin of the current transform.
  function draw(ctx, who, pose) {
    c = ctx; S = sheets[who]; setPose(pose); c.lineJoin = 'round'; c.lineCap = 'round';
    c.save(); c.translate(0, sway() * .5); ZO = -48; S.back(); ZO = 0; c.restore();
    S.body(); c.save(); c.translate(0, sway() * .8); drawHead(); S.top(); if (who === 'mato' || who === 'shiro') { /* cap covers brows drawn earlier */ } c.restore();
  }
  // Expression presets used by the script.
  const MOODS = {
    calm: { brow: 'calm', mouth: 'line' }, smile: { brow: 'smile', mouth: 'smile', blush: .4 }, grin: { brow: 'smile', mouth: 'grin', blush: .5 }, laugh: { brow: 'smile', mouth: 'grin', eyes: 'happy', blush: .8 },
    soft: { brow: 'worry', mouth: 'smile', blush: .5, open: .86 }, smirk: { brow: 'smug', mouth: 'smirk', open: .82 }, flat: { brow: 'hard', mouth: 'line', open: .62 }, tired: { brow: 'worry', mouth: 'line', open: .6 },
    angry: { brow: 'angry', mouth: 'grit', open: .95 }, hard: { brow: 'hard', mouth: 'frown', open: .9 }, sad: { brow: 'sad', mouth: 'frown', open: .8 }, cry: { brow: 'sad', mouth: 'wobble', open: .82, tear: 2, blush: .9 }, tears: { brow: 'worry', mouth: 'smile', open: .85, tear: 2, blush: .9 }, wet: { brow: 'sad', mouth: 'small', open: .95, tear: 1, blush: .5 },
    shock: { brow: 'shock', mouth: 'small', eyes: 'shock', open: 1.12 }, worry: { brow: 'worry', mouth: 'small' }, shut: { brow: 'calm', mouth: 'line', open: 0 }, shutsmile: { brow: 'worry', mouth: 'smile', open: 0, blush: .5 }, shutsad: { brow: 'sad', mouth: 'frown', open: 0 }, dead: { brow: 'calm', mouth: 'line', eyes: 'dead', open: .75 }, glare: { brow: 'hard', mouth: 'line', glare: .92 },
  };
  return { draw, sheets, MOODS };
})();
