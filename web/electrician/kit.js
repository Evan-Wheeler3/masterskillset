// Small toolkit: seeded random, painted textures, soft cartoon shapes, and grouping them into meshes.
const T = THREE;
const V = (x, y, z) => new T.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rr = (a, b) => a + rnd() * (b - a);
function tex(size, draw, noisy = 0.06) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); draw(g, size);
  for (let i = 0; i < size * 1.5; i++) { // loose brush marks
    g.globalAlpha = noisy * rnd(); g.strokeStyle = rnd() < 0.5 ? '#fff' : '#1a0830'; g.lineWidth = rr(1, 5);
    const x = rnd() * size, y = rnd() * size, a = rr(-0.3, 0.3) + (rnd() < 0.5 ? 1.57 : 0), l = rr(8, 50);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const fill = (g, s, c) => { g.fillStyle = c; g.fillRect(0, 0, s, s); };
function planks(base, dark, n, vertical) {
  return (g, s) => {
    fill(g, s, base); const h = s / n;
    for (let i = 0; i < n; i++) {
      g.save(); if (vertical) { g.translate(s, 0); g.rotate(Math.PI / 2); }
      g.globalAlpha = rnd() * 0.22; g.fillStyle = rnd() < 0.5 ? '#fff' : dark; g.fillRect(0, i * h, s, h);
      g.globalAlpha = 0.25; g.strokeStyle = dark; g.lineWidth = 1.5;
      for (let k = 0; k < 4; k++) { const y = i * h + rr(4, h - 4); g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(s * .3, y + rr(-6, 6), s * .6, y + rr(-6, 6), s, y); g.stroke(); }
      g.globalAlpha = 0.85; g.fillStyle = dark; g.fillRect(0, i * h, s, 4);
      g.fillRect(rnd() * s, i * h, 3, h);
      g.globalAlpha = 0.25; g.fillStyle = '#fff'; g.fillRect(0, i * h + 4, s, 3);
      g.restore();
    }
    g.globalAlpha = 1;
  };
}
function paper(bg, a, b, motif) {
  return (g, s) => {
    fill(g, s, bg); const n = 4, w = s / n;
    for (let i = 0; i < n; i++) {
      if (i % 2) { g.fillStyle = a; g.fillRect(i * w, 0, w, s); }
      g.fillStyle = b; g.fillRect(i * w - 2, 0, 4, s);
      for (let j = 0; j < n; j++) {
        const x = (i + .5) * w, y = (j + (i % 2 ? .5 : 0) + .25) * w;
        g.save(); g.translate(x, y % s); g.fillStyle = b; g.strokeStyle = b; g.lineWidth = 4; motif(g, w); g.restore();
      }
    }
  };
}
const leaf = (g, w) => { for (let k = -1; k < 2; k++) { g.save(); g.rotate(k * .8); g.beginPath(); g.ellipse(0, -w * .16, w * .06, w * .17, 0, 0, 7); g.fill(); g.restore(); } };
const diamond = (g, w) => { g.beginPath(); g.moveTo(0, -w * .28); g.lineTo(w * .17, 0); g.lineTo(0, w * .28); g.lineTo(-w * .17, 0); g.closePath(); g.stroke(); };
const star = (g, w) => { g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? w * .08 : w * .19, a = i * .628 - 1.57; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); };
const dot = (g, w) => { g.beginPath(); g.arc(0, 0, w * .1, 0, 7); g.fill(); };
const eyeM = (g, w) => { g.beginPath(); g.ellipse(0, 0, w * .24, w * .13, 0, 0, 7); g.stroke(); dot(g, w * .7); };
function tiles(a, b, n, grout) {
  return (g, s) => { const w = s / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = (i + j) % 2 ? a : b; g.fillRect(i * w, j * w, w, w); g.globalAlpha = .12 * rnd(); g.fillStyle = '#000'; g.fillRect(i * w, j * w, w, w); g.globalAlpha = 1; g.strokeStyle = grout; g.lineWidth = 3; g.strokeRect(i * w, j * w, w, w); } };
}
function bricks(base, mortar) {
  return (g, s) => { fill(g, s, mortar); const h = s / 8, w = s / 4; for (let j = 0; j < 8; j++) for (let i = -1; i < 4; i++) { g.fillStyle = base; const x = i * w + (j % 2) * w / 2; g.fillRect(x + 3, j * h + 3, w - 6, h - 6); g.globalAlpha = rnd() * .3; g.fillStyle = rnd() < .5 ? '#fff' : '#200820'; g.fillRect(x + 3, j * h + 3, w - 6, h - 6); g.globalAlpha = 1; } };
}
function shingles(a, b) {
  return (g, s) => { fill(g, s, b); const n = 8, w = s / n; for (let j = 0; j < n; j++) for (let i = -1; i <= n; i++) { const x = i * w + (j % 2) * w / 2; g.fillStyle = b; g.fillRect(x, j * w, w, w); g.fillStyle = a; g.beginPath(); g.moveTo(x + 2, j * w); g.lineTo(x + w - 2, j * w); g.lineTo(x + w - 2, j * w + w * .6); g.quadraticCurveTo(x + w / 2, j * w + w * 1.15, x + 2, j * w + w * .6); g.fill(); g.globalAlpha = rnd() * .25; g.fillStyle = rnd() < .5 ? '#fff' : '#100018'; g.fill(); g.globalAlpha = 1; } };
}
function blotch(base, cols, n, r0, r1) {
  return (g, s) => { fill(g, s, base); for (let i = 0; i < n; i++) { g.globalAlpha = .25; g.fillStyle = cols[i % cols.length]; const x = rnd() * s, y = rnd() * s, r = rr(r0, r1); for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) { g.beginPath(); g.ellipse(x + ox, y + oy, r, r * .6, i, 0, 7); g.fill(); } } g.globalAlpha = 1; };
}

// ---------- shapes ----------
const batches = {}, B = name => batches[name] || (batches[name] = { p: [], n: [], c: [], i: [] }), col3 = new T.Color();
const stack = [new T.Matrix4()];
const tf = () => stack[stack.length - 1];
function at(x, y, z, ry, fn, s = 1, rz = 0) {
  const m = new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, ry || 0, rz)), V(s, s, s));
  stack.push(tf().clone().multiply(m)); fn(); stack.pop();
}
const nm = new T.Matrix3(), tv = V(0, 0, 0), tn = V(0, 0, 0);
function put(g, color, x, y, z, rx = 0, ry = 0, rz = 0, m = 'paint') {
  const M = tf().clone().multiply(new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V(1, 1, 1)));
  nm.getNormalMatrix(M); const q = B(m), st = q.p.length / 3, P = g.attributes.position, N = g.attributes.normal; col3.set(color);
  for (let i = 0; i < P.count; i++) { tv.fromBufferAttribute(P, i).applyMatrix4(M); tn.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); q.p.push(tv.x, tv.y, tv.z); q.n.push(tn.x, tn.y, tn.z); q.c.push(col3.r, col3.g, col3.b); }
  if (g.index) for (let i = 0; i < g.index.count; i++) q.i.push(st + g.index.getX(i)); else for (let i = 0; i < P.count; i++) q.i.push(st + i);
}
// soft-edged box, optional taper (top scale)
function rbox(w, h, d, r = .03, taper = 1) {
  r = Math.min(r, w / 2.01, h / 2.01, d / 2.01);
  const g = new T.BoxGeometry(1, 1, 1, 3, 3, 3), P = g.attributes.position, N = g.attributes.normal;
  const f = (v, L) => { const k = Math.round((v + .5) * 3); return [-L / 2, -L / 2 + r, L / 2 - r, L / 2][k]; };
  for (let i = 0; i < P.count; i++) {
    const x = f(P.getX(i), w), y = f(P.getY(i), h), z = f(P.getZ(i), d);
    const ix = clamp(x, -w / 2 + r, w / 2 - r), iy = clamp(y, -h / 2 + r, h / 2 - r), iz = clamp(z, -d / 2 + r, d / 2 - r);
    tn.set(x - ix, y - iy, z - iz); if (tn.lengthSq() < 1e-9) tn.set(N.getX(i), N.getY(i), N.getZ(i)); tn.normalize();
    const px = ix + tn.x * r, py = iy + tn.y * r, pz = iz + tn.z * r, k = lerp(1, taper, py / h + .5);
    P.setXYZ(i, px * k, py, pz * k); N.setXYZ(i, tn.x, tn.y, tn.z);
  }
  return g;
}
const bx = (c, x, y, z, w, h, d, o = {}) => put(rbox(w, h, d, o.r ?? .03, o.t ?? 1), c, x, y, z, o.rx, o.ry, o.rz, o.m);
const cy = (c, x, y, z, r0, r1, h, o = {}) => put(new T.CylinderGeometry(r0, r1, h, o.s || 16), c, x, y, z, o.rx, o.ry, o.rz, o.m);
const sp = (c, x, y, z, r, sx = 1, sy = 1, sz = 1, o = {}) => put(new T.SphereGeometry(r, o.s || 16, o.t || 12).scale(sx, sy, sz), c, x, y, z, o.rx, o.ry, o.rz, o.m);
const tube = (c, pts, r, o = {}) => put(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => V(...p))), o.n || 16, r, 8), c, 0, 0, 0, 0, 0, 0, o.m);
function lumpy(r, k) { const g = new T.IcosahedronGeometry(r, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { tv.fromBufferAttribute(p, i); const n = 1 + .13 * Math.sin(tv.x * 4 / r + k) * Math.cos(tv.y * 5 / r + k * 2) + .08 * Math.sin(tv.z * 7 / r + k); tv.multiplyScalar(n); tv.y *= .82; p.setXYZ(i, tv.x, tv.y, tv.z); }
  g.computeVertexNormals(); const N = g.attributes.normal, sum = {}, key = i => p.getX(i).toFixed(3) + p.getY(i).toFixed(3) + p.getZ(i).toFixed(3); // share normals between faces, so it reads as soft
  for (let i = 0; i < p.count; i++) { const k = key(i), a = sum[k] || (sum[k] = [0, 0, 0]); a[0] += N.getX(i); a[1] += N.getY(i); a[2] += N.getZ(i); }
  for (let i = 0; i < p.count; i++) { const a = sum[key(i)], l = Math.hypot(...a) || 1; N.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); } return g; }
function boltGeo(s) { const h = new T.Shape(); [[.1, .5], [-.3, -.06], [-.03, -.06], [-.12, -.5], [.3, .1], [.04, .1]].forEach(([x, y], i) => i ? h.lineTo(x * s, y * s) : h.moveTo(x * s, y * s)); return new T.ExtrudeGeometry(h, { depth: .03, bevelEnabled: false }); }

const PAINT = new T.MeshStandardMaterial({ vertexColors: true, roughness: .68 }), METAL = new T.MeshStandardMaterial({ vertexColors: true, roughness: .32, metalness: .35 });
const dynMat = (color, _l, o = {}) => new T.MeshStandardMaterial(Object.assign({ color, roughness: .7 }, o));
// draw with the helpers above, get back one group
function capture(_l, fn, o = {}) {
  const keep = {}; for (const k of ['paint', 'metal']) { keep[k] = batches[k]; delete batches[k]; }
  fn(); const g = new T.Group();
  for (const k of ['paint', 'metal']) {
    const q = batches[k]; if (q) {
      const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(q.p, 3)); b.setAttribute('normal', new T.Float32BufferAttribute(q.n, 3)); b.setAttribute('color', new T.Float32BufferAttribute(q.c, 3)); b.setIndex(q.i);
      const m = new T.Mesh(b, o.own ? (k === 'metal' ? METAL : PAINT).clone() : k === 'metal' ? METAL : PAINT); m.castShadow = o.shadow !== false; m.receiveShadow = true; g.add(m);
    }
    delete batches[k]; if (keep[k]) batches[k] = keep[k];
  }
  return g;
}
const make = (fn, o) => capture(null, fn, o);
let glowT; function glowTex() { if (glowT) return glowT; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return glowT = new T.CanvasTexture(c); }
