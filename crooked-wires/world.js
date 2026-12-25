// The house, the street and the light in them. Everything static is a box or a small shape,
// merged by material, with lamp light and corner shading worked out per vertex at load.
const T = THREE;
const V = (x, y, z) => new T.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rr = (a, b) => a + rnd() * (b - a);

const UP = 3.4, DOWN = -4.2, YARD = -0.4;
const SUN = V(-0.62, 0.40, 0.70).normalize();

// ---------- rooms and lamps ----------
const ROOMS = [
  { id: 'hall', name: 'Hall', b: [-2.5, 2.5, -7, 7], y: 0, lamp: 0 },
  { id: 'living', name: 'Living room', b: [-9, -2.5, 0, 7], y: 0, lamp: 1 },
  { id: 'kitchen', name: 'Kitchen', b: [2.5, 9, 0, 7], y: 0, lamp: 2 },
  { id: 'study', name: 'Study', b: [-9, -2.5, -7, 0], y: 0, lamp: 3 },
  { id: 'laundry', name: 'Laundry', b: [2.5, 9, -7, 0], y: 0, lamp: 4 },
  { id: 'landing', name: 'Landing', b: [-2.5, 2.5, -7, 7], y: UP, lamp: 5 },
  { id: 'bedroom', name: 'Bedroom', b: [-9, -2.5, 0, 7], y: UP, lamp: 6 },
  { id: 'bath', name: 'Bathroom', b: [-9, -2.5, -7, 0], y: UP, lamp: 7 },
  { id: 'play', name: 'Playroom', b: [2.5, 9, 0, 7], y: UP, lamp: 8 },
  { id: 'trophy', name: 'Collection', b: [2.5, 9, -7, 0], y: UP, lamp: 9 },
  { id: 'basement', name: 'Basement', b: [-9, 9, -7, 7], y: DOWN, lamp: 10 },
];
const WARM = [1.0, 0.66, 0.34];
const LAMPS = [
  { p: [0.6, 2.45, 2.2], c: WARM, k: 5 }, { p: [-5.8, 2.4, 3.4], c: WARM, k: 6 },
  { p: [5.4, 2.4, 3.6], c: [1, 0.78, 0.5], k: 6 }, { p: [-5.6, 2.4, -3.4], c: [0.75, 1, 0.55], k: 5.5 },
  { p: [4.9, 2.5, -3.4], c: [0.8, 0.92, 1], k: 5 }, { p: [0.8, UP + 2.45, 0], c: WARM, k: 5 },
  { p: [-5.8, UP + 2.4, 3.6], c: [1, 0.55, 0.5], k: 6 }, { p: [-5.8, UP + 2.5, -3.4], c: [0.7, 0.95, 1], k: 5.5 },
  { p: [5.8, UP + 2.4, 3.6], c: [1, 0.72, 0.4], k: 6 }, { p: [5.8, UP + 2.4, -3.6], c: [0.95, 0.6, 1], k: 5.5 },
  { p: [5.0, DOWN + 3.3, 2.5], c: WARM, k: 8 }, { p: [-2, DOWN + 2.3, 0.4], c: [1, 0.6, 0.45], k: 11 },
  { p: [0, 2.5, 8.2], c: WARM, k: 4 }, { p: [-9.5, 4.2, 15.2], c: [1, 0.8, 0.5], k: 16 },
  { p: [11.5, 4.2, 15.2], c: [1, 0.8, 0.5], k: 16 }, { p: [5.4, 1.4, 14.2], c: [1, 0.85, 0.6], k: 3 },
];
LAMPS.forEach(l => { l.on = 0; l.target = 0; });
LAMPS[15].on = LAMPS[15].target = 1;
function roomAt(x, y, z) {
  if (x < -9 || x > 9 || z < -7 || z > 7) return null;
  const lv = y < -1.6 ? DOWN : y > 2.4 ? UP : 0;
  return ROOMS.find(r => r.y === lv && x >= r.b[0] && x <= r.b[1] && z >= r.b[2] && z <= r.b[3]) || null;
}

// ---------- shaded materials ----------
const lampU = { value: LAMPS.map(() => V(0, 0, 0)) };
function bakePatch(m) {
  m.onBeforeCompile = s => {
    s.uniforms.uLamp = lampU;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 aBase; attribute vec4 aLamp; varying vec3 vBake; uniform vec3 uLamp[16];`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vBake = aBase + uLamp[int(aLamp.x+.5)]*aLamp.y + uLamp[int(aLamp.z+.5)]*aLamp.w;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBake;')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse += vBake*diffuseColor.rgb;');
  };
  m.customProgramCacheKey = () => 'bake';
  return m;
}
// Moving things take one light value from where they stand.
function dynMat(color, light, o = {}) {
  const bare = o.noSpot; o = Object.assign({}, o); delete o.noSpot; // hands skip the torch, which sits right beside them
  const m = new T.MeshStandardMaterial(Object.assign({ color, roughness: 0.78 }, o));
  m.onBeforeCompile = s => {
    s.uniforms.uDyn = light;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvUp = normalize(mat3(modelMatrix)*normal).y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp; uniform vec3 uDyn;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      float rim = pow(1.-saturate(dot(normalize(vNormal),normalize(vViewPosition))),3.);
      reflectedLight.indirectDiffuse += uDyn*(.62+.38*vUp)*diffuseColor.rgb + uDyn*rim*.35;`);
    if (bare) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', T.ShaderChunk.lights_fragment_begin.replace(/NUM_SPOT_LIGHTS/g, '0'));
  };
  m.customProgramCacheKey = () => bare ? 'dynbare' : 'dyn';
  return m;
}
function lightAt(p, out) {
  const r = roomAt(p.x, p.y, p.z);
  if (r) out.set(0.17, 0.13, 0.25); else out.set(0.42, 0.33, 0.5);
  for (let i = 0; i < 16; i++) {
    const l = LAMPS[i]; if (l.on < 0.01) continue;
    const dx = l.p[0] - p.x, dy = l.p[1] - p.y - 1, dz = l.p[2] - p.z, d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > 90) continue;
    const own = r && r.lamp === i || (!r && i > 11) || (r && r.id === 'basement' && i === 11);
    const k = l.on * l.k / (3 + d2) * (own ? 0.8 : 0.12);
    out.x += l.c[0] * k; out.y += l.c[1] * k; out.z += l.c[2] * k;
  }
  return out;
}

// ---------- painted textures ----------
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
const MAT = {};
function mat(name, scale, draw, o = {}) { MAT[name] = { m: bakePatch(new T.MeshStandardMaterial(Object.assign({ map: tex(512, draw, o.n), roughness: o.r || .85 }))), s: scale }; }
function makeMaterials() {
  mat('sidingA', 2, planks('#3f8f9e', '#17404f', 8)); mat('sidingB', 2, planks('#d9663b', '#6b2418', 7));
  mat('sidingC', 2, planks('#e3b23c', '#7a4a16', 6, true)); mat('roof', 2.4, shingles('#7b3566', '#35143a'));
  mat('brick', 1.8, bricks('#a5483f', '#d8b49a')); mat('stone', 2.2, bricks('#6a6480', '#3b3650'));
  mat('hallW', 1.8, paper('#b8433f', '#a83a3a', '#e8a04f', diamond)); mat('livingW', 1.8, paper('#3d7a5a', '#357050', '#d9c25e', leaf));
  mat('kitchenW', 1.6, paper('#f0c75a', '#ecbd48', '#d9643a', dot)); mat('studyW', 1.8, paper('#4a5b9e', '#415292', '#c7a6e0', eyeM));
  mat('laundryW', 1.2, tiles('#a9d8cf', '#bfe4dc', 4, '#5c9a92')); mat('bedW', 1.8, paper('#a45a86', '#984f7b', '#f2c3a2', leaf));
  mat('bathW', 1.0, tiles('#8fc8d8', '#a5d8e4', 4, '#477f95')); mat('playW', 2, paper('#5aa3c9', '#4f97be', '#ffe27a', star));
  mat('trophyW', 1.8, paper('#6b4a9a', '#62428f', '#e88a5a', eyeM)); mat('concrete', 3, blotch('#6e6684', ['#8a80a0', '#544c6a', '#7a6a80'], 90, 10, 60));
  mat('plaster', 3, blotch('#d8c7b4', ['#e8dccb', '#bba890'], 50, 20, 70)); mat('wood', 2, planks('#a8643a', '#4f2417', 6));
  mat('darkwood', 2, planks('#74412f', '#2f1418', 6)); mat('checker', 2, tiles('#f1e3c6', '#c2483c', 4, '#6b2a2a'));
  mat('bathF', 1.6, tiles('#e9eef0', '#3d6f8a', 6, '#345')); mat('carpet', 2.4, paper('#8a3a52', '#7c3049', '#d98a4a', diamond), { r: 1 });
  mat('grass', 5, blotch('#5d8f3a', ['#79ab45', '#44752f', '#94b84e', '#3c6b34'], 420, 6, 34), { r: 1 });
  mat('road', 6, blotch('#5a5270', ['#6a6282', '#4a4460'], 160, 8, 40), { r: 1 }); mat('path', 2, tiles('#c9b08c', '#b89c7a', 3, '#7a6850'));
  mat('dirt', 4, blotch('#5e4038', ['#4a302c', '#74524a'], 100, 8, 40));
  MAT.paint = { m: bakePatch(new T.MeshStandardMaterial({ vertexColors: true, roughness: .72 })), s: 1 };
  MAT.metal = { m: bakePatch(new T.MeshStandardMaterial({ vertexColors: true, roughness: .38, metalness: .25 })), s: 1 };
}

// ---------- batching ----------
const batches = {}, solids = [];   // solids: [x0,y0,z0,x1,y1,z1]
function B(name) { return batches[name] || (batches[name] = { p: [], n: [], u: [], c: [], t: [], i: [] }); }
const col3 = new T.Color();
// flat grid quad: origin o, edges a,b, normal n
function quad(name, o, a, b, n, step = .55) {
  const la = Math.hypot(...a), lb = Math.hypot(...b); if (la < .001 || lb < .001) return;
  const na = Math.max(1, Math.round(la / step)), nb = Math.max(1, Math.round(lb / step)), q = B(name), s = MAT[name].s, st = q.p.length / 3;
  const cx = o[0] + (a[0] + b[0]) / 2, cy = o[1] + (a[1] + b[1]) / 2, cz = o[2] + (a[2] + b[2]) / 2;
  for (let j = 0; j <= nb; j++) for (let i = 0; i <= na; i++) {
    const x = o[0] + a[0] * i / na + b[0] * j / nb, y = o[1] + a[1] * i / na + b[1] * j / nb, z = o[2] + a[2] * i / na + b[2] * j / nb;
    q.p.push(x, y, z); q.n.push(...n);
    if (Math.abs(n[1]) > .5) q.u.push(x / s, z / s); else if (Math.abs(n[0]) > .5) q.u.push(z / s, y / s); else q.u.push(x / s, y / s);
    q.c.push(1, 1, 1);
    q.t.push(x + clamp(cx - x, -.06, .06) + n[0] * .05, y + clamp(cy - y, -.06, .06) + n[1] * .05, z + clamp(cz - z, -.06, .06) + n[2] * .05);
  }
  // winding from the normal
  const cr = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], f = cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] > 0;
  for (let j = 0; j < nb; j++) for (let i = 0; i < na; i++) {
    const k = st + j * (na + 1) + i, l = k + na + 1;
    if (f) q.i.push(k, k + 1, l + 1, k, l + 1, l); else q.i.push(k, l + 1, k + 1, k, l, l + 1);
  }
}
// box with a material per side: {xn,xp,yn,yp,zn,zp} or one name; null skips
function slab(x0, y0, z0, x1, y1, z1, m, solid = true, step) {
  const g = k => typeof m === 'string' ? m : (k in m ? m[k] : m.all), X = x1 - x0, Y = y1 - y0, Z = z1 - z0;
  g('xn') && quad(g('xn'), [x0, y0, z0], [0, 0, Z], [0, Y, 0], [-1, 0, 0], step); g('xp') && quad(g('xp'), [x1, y0, z0], [0, 0, Z], [0, Y, 0], [1, 0, 0], step);
  g('yn') && quad(g('yn'), [x0, y0, z0], [X, 0, 0], [0, 0, Z], [0, -1, 0], step); g('yp') && quad(g('yp'), [x0, y1, z0], [X, 0, 0], [0, 0, Z], [0, 1, 0], step);
  g('zn') && quad(g('zn'), [x0, y0, z0], [X, 0, 0], [0, Y, 0], [0, 0, -1], step); g('zp') && quad(g('zp'), [x0, y0, z1], [X, 0, 0], [0, Y, 0], [0, 0, 1], step);
  if (solid) solids.push([x0, y0, z0, x1, y1, z1]);
}
// any geometry, coloured, through the current transform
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
  for (let i = 0; i < P.count; i++) {
    tv.fromBufferAttribute(P, i).applyMatrix4(M); tn.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
    q.p.push(tv.x, tv.y, tv.z); q.n.push(tn.x, tn.y, tn.z); q.u.push(0, 0); q.c.push(col3.r, col3.g, col3.b); q.t.push(tv.x + tn.x * .06, tv.y + tn.y * .06, tv.z + tn.z * .06);
  }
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
// collider in the current frame (quarter turns only)
function solid(x, y, z, w, h, d) {
  const a = V(x - w / 2, y, z - d / 2).applyMatrix4(tf()), b = V(x + w / 2, y + h, z + d / 2).applyMatrix4(tf());
  solids.push([Math.min(a.x, b.x), Math.min(a.y, b.y), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.y, b.y), Math.max(a.z, b.z)]);
}

// ---------- walls ----------
const doors = [];
// wall on axis 'x' (runs along x at z=c) or 'z' (runs along z at x=c). neg/pos = material each side
function wall(ax, c, a, b, y, h, neg, pos, holes = [], th = .2) {
  const piece = (s, e, y0, y1) => {
    if (e - s < .01 || y1 - y0 < .01) return;
    if (ax === 'x') slab(s, y0, c - th / 2, e, y1, c + th / 2, { zn: neg, zp: pos, all: 'darkwood' });
    else slab(c - th / 2, y0, s, c + th / 2, y1, e, { xn: neg, xp: pos, all: 'darkwood' });
  };
  let at0 = a;
  for (const H of holes.slice().sort((p, q) => p.at - q.at)) {
    const s = H.at - H.w / 2, e = H.at + H.w / 2, y0 = y + (H.y0 || 0), y1 = y + H.y1;
    piece(at0, s, y, y + h); piece(s, e, y, y0); piece(s, e, y1, y + h); at0 = e;
    frame(ax, c, H, y);
  }
  piece(at0, b, y, y + h);
}
const skirtC = '#f0d9b0';
function skirts() { // skirting boards and picture rails, skipping doorways
  for (const r of ROOMS) {
    if (r.id === 'basement') continue;
    const [x0, x1, z0, z1] = r.b, c = { bath: '#e9f3f3', laundry: '#e9f3f3', living: '#6b3424', study: '#2c2350', trophy: '#2c1c48' }[r.id] || skirtC;
    const run = (ax, fixed, a, b, sgn) => {
      let segs = [[a + .1, b - .1]];
      for (const d of doorHoles) if (d.ax === ax && Math.abs(d.c - fixed) < .05 && d.y === r.y) segs = segs.flatMap(([s, e]) => d.at + d.w / 2 < s || d.at - d.w / 2 > e ? [[s, e]] : [[s, d.at - d.w / 2 - .1], [d.at + d.w / 2 + .1, e]].filter(q => q[1] - q[0] > .05));
      for (const [s, e] of segs) for (const [yy, hh, dd] of [[.12, .24, .05], [2.95, .1, .05]]) {
        const L = e - s, m = (s + e) / 2, f = fixed + sgn * (.1 + dd / 2);
        ax === 'x' ? bx(c, m, r.y + yy, f, L, hh, dd, { r: .015 }) : bx(c, f, r.y + yy, m, dd, hh, L, { r: .015 });
      }
    };
    run('x', z0, x0, x1, 1); run('x', z1, x0, x1, -1); run('z', x0, z0, z1, 1); run('z', x1, z0, z1, -1);
  }
}
const doorHoles = [], windows = [];
function frame(ax, c, H, y) {
  const door = !H.y0, cc = H.fc || (door ? '#f0d9b0' : '#fff0d0'), w = H.w, y0 = H.y0 || 0, h = H.y1 - y0, lean = H.lean ?? rr(-.05, .05);
  if (door) doorHoles.push({ ax, c, at: H.at, w: H.w, y }); else windows.push({ ax, c, at: H.at, y: y + y0 + h / 2, w, h });
  at(ax === 'x' ? H.at : c, y + y0, ax === 'x' ? c : H.at, ax === 'x' ? 0 : Math.PI / 2, () => {
    for (const s of [-1, 1]) bx(cc, s * (w / 2 + .03), h / 2, 0, .15, h + .1, .34, { rz: lean * .6 + s * .025 });
    bx(cc, 0, h + .07, 0, w + .48, .2, .4, { rz: lean });
    if (!door) {
      bx(cc, 0, -.05, 0, w + .4, .13, .5, { rz: lean * .5 }); bx(cc, 0, h / 2, 0, .07, h, .06, { rz: lean }); bx(cc, 0, h * .55, 0, w, .07, .06, { rz: -lean });
      const inside = H.inS || -1;
      for (const s of [-1, 1]) if (H.curtain) for (let k = 0; k < 4; k++) cy(H.curtain, s * (w / 2 + .1 - k * .11), h / 2 - .05, inside * (.24 + (k % 2) * .05), .07, .1, h + .35, { s: 8, rz: s * .03 });
      if (H.curtain) cy('#d9a441', 0, h + .2, inside * .27, .03, .03, w + .9, { rz: Math.PI / 2, s: 8 });
      if (H.boards) for (let k = 0; k < H.boards; k++) bx('#8a5535', rr(-.1, .1), h * (k + .6) / (H.boards + .2), -inside * .2, w + .5, .2, .06, { rz: rr(-.3, .3) });
    }
  });
}
const D = (at, o) => Object.assign({ at, w: 1.25, y1: 2.35 }, o), W = (at, o) => Object.assign({ at, w: 1.7, y0: .95, y1: 2.45 }, o);

function buildHouse() {
  const h = 3.2;
  // ground floor shell
  const cur = { living: '#c94f3d', kitchen: '#5aa3a0', bed: '#6b3f8f', play: '#e8b23a' };
  // front (z=7): three spans so each room keeps its paper
  wall('x', 7, -9.1, -2.5, 0, UP, 'livingW', 'sidingA', [W(-5.8, { w: 2, curtain: cur.living, inS: -1, lean: .05 })]);
  wall('x', 7, -2.5, 2.5, 0, UP, 'hallW', 'sidingA', [D(0, { w: 1.4, y1: 2.45, lean: -.03 })]);
  wall('x', 7, 2.5, 9.1, 0, UP, 'kitchenW', 'sidingA', [W(5.8, { w: 2, curtain: cur.kitchen, inS: -1, lean: -.06 })]);
  wall('x', -7, -9.1, -2.5, 0, UP, 'sidingA', 'studyW', [W(-7.7, { w: 1.2, boards: 2, inS: 1 })]);
  wall('x', -7, -2.5, 2.5, 0, UP, 'sidingA', 'hallW', []);
  wall('x', -7, 2.5, 9.1, 0, UP, 'sidingA', 'laundryW', [D(4.5)]);
  wall('z', -9, -7, 0, 0, UP, 'sidingA', 'studyW', []); wall('z', -9, 0, 7, 0, UP, 'sidingA', 'livingW', [W(4.9, { curtain: cur.living, inS: 1 })]);
  wall('z', 9, -7, 0, 0, UP, 'laundryW', 'sidingA', []); wall('z', 9, 0, 7, 0, UP, 'kitchenW', 'sidingA', [W(5.6, { w: 1.4, inS: -1 })]);
  // ground floor inside
  wall('z', -2.5, -7, 0, 0, h, 'studyW', 'hallW', [D(-5.75)]); wall('z', -2.5, 0, 7, 0, h, 'livingW', 'hallW', [D(3.5)]);
  wall('z', 2.5, -7, 0, 0, h, 'hallW', 'laundryW', [D(-3)]); wall('z', 2.5, 0, 7, 0, h, 'hallW', 'kitchenW', [D(3.5)]);
  wall('x', 0, -9, -2.5, 0, h, 'studyW', 'livingW', [D(-5.4, { w: 1.5 })]); wall('x', 0, 2.5, 9, 0, h, 'laundryW', 'kitchenW', [D(5, { w: 1.5 })]);
  wall('z', 7.3, -7, 0, 0, h, 'laundryW', 'concrete', [D(-.72, { w: 1.05, fc: '#c2483c' })], .16);
  // upstairs
  wall('x', 7, -9.1, -2.5, UP, UP, 'bedW', 'sidingB', [W(-5.8, { curtain: cur.bed, inS: -1, lean: -.07 })]);
  wall('x', 7, -2.5, 2.5, UP, UP, 'hallW', 'sidingB', [W(.7, { w: 1.3, boards: 2, inS: -1 })]);
  wall('x', 7, 2.5, 9.1, UP, UP, 'playW', 'sidingB', [W(6.4, { curtain: cur.play, inS: -1, lean: .08 })]);
  wall('x', -7, -9.1, -2.5, UP, UP, 'sidingB', 'bathW', [W(-5.6, { w: 1.2, inS: 1 })]); wall('x', -7, -2.5, 2.5, UP, UP, 'sidingB', 'hallW', [W(1, { w: 1.2, inS: 1 })]);
  wall('x', -7, 2.5, 9.1, UP, UP, 'sidingB', 'trophyW', [W(6, { boards: 3, inS: 1 })]);
  wall('z', -9, -7, 0, UP, UP, 'sidingB', 'bathW', []); wall('z', -9, 0, 7, UP, UP, 'sidingB', 'bedW', [W(1.9, { curtain: cur.bed, inS: 1 })]);
  wall('z', 9, -7, 0, UP, UP, 'trophyW', 'sidingB', []); wall('z', 9, 0, 7, UP, UP, 'playW', 'sidingB', [W(3, { curtain: cur.play, inS: -1 })]);
  wall('z', -2.5, -7, 0, UP, h, 'bathW', 'hallW', [D(-5.75)]); wall('z', -2.5, 0, 7, UP, h, 'bedW', 'hallW', [D(3.5)]);
  wall('z', 2.5, -7, 0, UP, h, 'hallW', 'trophyW', [D(-4)]); wall('z', 2.5, 0, 7, UP, h, 'hallW', 'playW', [D(3.5)]);
  wall('x', 0, -9, -2.5, UP, h, 'bathW', 'bedW', [D(-5.4, { w: 1.4 })]); wall('x', 0, 2.5, 9, UP, h, 'trophyW', 'playW', [D(6, { w: 1.4 })]);
  // basement
  for (const [ax, c, a, b, n, p] of [['x', 7, -9.1, 9.1, 'stone', 'brick'], ['x', -7, -9.1, 9.1, 'brick', 'stone'], ['z', -9, -7, 7, 'brick', 'stone'], ['z', 9, -7, 7, 'stone', 'brick']]) wall(ax, c, a, b, DOWN, -DOWN, n, p);
  slab(-9, DOWN - .2, -7, 9, DOWN, 7, { yp: 'concrete', all: null });
  // floors
  const fl = (y, t, x0, x1, z0, z1, m, under = 'plaster') => slab(x0, y - t, z0, x1, y, z1, { yp: m, yn: under, all: 'darkwood' });
  const g = (...a) => fl(0, .2, ...a, 'darkwood'), u = (...a) => fl(UP, .2, ...a);
  g(-2.5, 2.5, -7, 7, 'wood'); g(-9, -2.5, 0, 7, 'darkwood'); g(-9, -2.5, -7, 0, 'wood'); g(2.5, 9, 0, 7, 'checker');
  g(2.5, 7.3, -7, 0, 'path'); g(7.3, 9, -1.4, 0, 'path'); g(7.3, 9, -7, -6, 'path');
  u(-.9, 2.5, -7, 7, 'wood'); u(-2.5, -.9, -7, -4.5, 'wood'); u(-2.5, -.9, 1, 7, 'wood'); u(-9, -2.5, 0, 7, 'carpet'); u(-9, -2.5, -7, 0, 'bathF'); u(2.5, 9, 0, 7, 'wood'); u(2.5, 9, -7, 0, 'darkwood');
  slab(-9.1, 6.6, -7.1, 9.1, 6.8, 7.1, { yn: 'plaster', all: 'sidingB' });
  // stairs
  for (let i = 0; i < 14; i++) { const z = 1 - i * 5.5 / 14; slab(-2.4, 0, z - 5.5 / 14, -.95, UP * (i + 1) / 14, z, { yp: 'wood', all: i % 2 ? 'darkwood' : 'wood', zn: null, yn: null }); bx('#c2483c', -1.68, UP * (i + 1) / 14 + .012, z - .2, .8, .025, .4, { r: .01 }); }
  for (let i = 0; i < 17; i++) { const z = -1.4 - i * 4.6 / 17; slab(7.38, DOWN, z - 4.6 / 17, 8.9, DOWN * (i + 1) / 17 , z, { yp: 'darkwood', all: 'darkwood', zp: null, yn: null }); }
  // banisters
  for (let i = 0; i <= 14; i += 2) { const z = 1 - i * 5.5 / 14; cy('#f0d9b0', -.9, UP * i / 14 + .5, z, .035, .05, 1.0, { s: 8, rz: rr(-.06, .06) }); }
  tube('#6b3424', [[-.9, 1.0, 1.1], [-.88, 2.6, -1.7], [-.9, UP + 1, -4.4]], .06);
  sp('#d9a441', -.9, 1.1, 1.15, .11);
  for (let i = 0; i < 11; i++) cy('#f0d9b0', -.82, UP + .5, .95 - i * .54, .035, .05, 1, { s: 8, rz: rr(-.06, .06) });
  tube('#6b3424', [[-.82, UP + 1, 1.05], [-.8, UP + .95, -1.7], [-.82, UP + 1, -4.4]], .06); solids.push([-.9, UP, -4.5, -.76, UP + 1, 1.05]);
  bx('#6b3424', -1.7, UP + .95, 1.08, 1.7, .1, .1); for (let i = 0; i < 4; i++) cy('#f0d9b0', -2.3 + i * .42, UP + .5, 1.08, .035, .05, 1, { s: 8 }); solids.push([-2.5, UP, 1, -.8, UP + 1, 1.15]);
  skirts();
  buildOutside(); furnish();
}

// ---------- roof, porch, street ----------
function buildOutside() {
  // sagging roof
  const nx = 26, nz = 22, pos = [], idx = [], uv = [];
  const ry = (x, u) => 6.7 + 7.4 * Math.pow(Math.max(0, 1 - Math.abs(u)), .8) + Math.sin(x * .42 + 1) * .42 + (x > 0 ? x * .1 : 0) - Math.max(0, Math.abs(u) - .85) * 2;
  for (const off of [0, -.22]) for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const u = j / nz * 2 - 1, x = lerp(-10.2, 10.2, i / nx); pos.push(x, ry(x, u) + off, u * 8.3); }
  const n1 = (nx + 1) * (nz + 1);
  const geo = new T.BufferGeometry();
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; idx.push(a, b, a + 1, a + 1, b, b + 1, n1 + a, n1 + a + 1, n1 + b, n1 + a + 1, n1 + b + 1, n1 + b); }
  const rim = (a, b) => idx.push(a, b, a + n1, b, b + n1, a + n1, a, a + n1, b, b, a + n1, b + n1);
  for (let j = 0; j < nz; j++) { rim(j * (nx + 1), (j + 1) * (nx + 1)); rim(j * (nx + 1) + nx, (j + 1) * (nx + 1) + nx); } for (let i = 0; i < nx; i++) { rim(i, i + 1); rim(nz * (nx + 1) + i, nz * (nx + 1) + i + 1); }
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const q = B('roof'), st = q.p.length / 3, N = geo.attributes.normal;
  for (let i = 0; i < pos.length / 3; i++) { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; q.p.push(x, y, z); q.n.push(N.getX(i), N.getY(i), N.getZ(i)); q.u.push(x / 2.4, Math.sign(z) * (Math.hypot(z, y - 14)) / 2.4); q.c.push(1, 1, 1); q.t.push(x, y + .4, z); }
  idx.forEach(i => q.i.push(st + i)); solids.push([-9, 6.8, -7, 9, 9, 7]);
  for (const s of [-1, 1]) for (let i = 0; i < 18; i++) quad('sidingB', [-9.1 + i * 1.011, 6.7, s * 7.1], [1.02, 0, 0], [0, ry(-8.6 + i * 1.011, .85) - 6.8, 0], [0, 0, s]);
  // gable ends
  for (const s of [-1, 1]) for (let j = 0; j < 14; j++) { const z0 = -7 + j, u = (z0 + .5) / 8.3, x = s * 9; quad('sidingC', [x, 6.6, z0], [0, 0, 1.01], [0, ry(x, u) - 6.6 - .1, 0], [s, 0, 0]); }
  for (const x of [-9.1, 9.1]) for (const z of [-7.1, 7.1]) bx('#fff0d0', x, 3.3, z, .34, 6.9, .34, { r: .04 });
  // chimney of bent boxes
  at(5.6, 11.6, -1.6, .1, () => { bx('#a5483f', 0, 1, 0, 1.5, 2.6, 1.4, { rz: -.05 }); bx('#8f3b38', .1, 2.7, 0, 1.3, 1.4, 1.2, { rz: .12 }); bx('#a5483f', -.1, 3.8, 0, 1.15, 1.2, 1.1, { rz: -.12 }); bx('#d8b49a', -.12, 4.45, 0, 1.5, .25, 1.4, { rz: -.08 }); for (const k of [-.3, .25]) cy('#5a3040', k - .15, 4.9, 0, .17, .22, .8); });
  // leaning attic room
  at(-3.6, 9.9, 4.9, .06, () => {
    bx('#e3b23c', 0, .5, 0, 3, 2.6, 2.6, { t: 1.14 }); bx('#fff0d0', 0, .55, 1.42, 1.5, 1.5, .12, { rz: .08 }); bx('#2a1840', 0, .55, 1.47, 1.25, 1.25, .1, { rz: .08 });
    bx('#fff0d0', 0, .55, 1.53, .08, 1.3, .06, { rz: .08 }); bx('#fff0d0', 0, .6, 1.53, 1.3, .08, .06, { rz: .08 });
    put(new T.ConeGeometry(2.75, 2.7, 4).rotateY(Math.PI / 4), '#7b3566', .1, 3.0, 0, 0, 0, .09); cy('#d9a441', .0, 4.7, 0, .04, .05, 1.1, { s: 8, rz: .1 }); sp('#d9a441', -.05, 5.3, 0, .13);
  }, 1, -.07);
  // bolted-on side room on stilts, with a pipe
  at(10.4, 4.2, -2.6, 0, () => { bx('#e3b23c', 0, .6, 0, 2.7, 2.6, 3.4, { t: .92, rz: .05 }); put(new T.ConeGeometry(2.6, 1.4, 4).rotateY(Math.PI / 4), '#7b3566', 0, 2.5, 0); bx('#2a1840', 1.33, .8, .2, .1, 1, 1.1); bx('#fff0d0', 1.37, .8, .2, .08, 1.1, .08); for (const z of [-1.3, 1.3]) { cy('#74412f', .9, -2.7, z, .12, .16, 4, { rz: .1, s: 8 }); cy('#74412f', .2, -1.7, z, .07, .07, 2.4, { rz: -.7, s: 8 }); } });
  solids.push([10.8, YARD, -4.2, 11.6, 3, -1]);
  tube('#7f8fa0', [[9.1, 5.6, 1.5], [9.9, 5.6, 1.6], [10.6, 9.5, 1.7], [10.2, 12.3, 1.6], [11.3, 13.2, 1.8]], .16, { n: 40, m: 'metal' });
  // porch
  slab(-2.3, YARD, 7.1, 2.3, 0, 9.4, { yp: 'wood', all: 'darkwood' }); slab(-1.2, YARD, 9.4, 1.2, YARD + .2, 9.9, { all: 'wood' });
  for (const s of [-1, 1]) { cy('#fff0d0', s * 2.05, 1.4, 9.1, .11, .16, 2.9, { rz: s * .06, s: 10 }); solids.push([s * 2.05 - .15, 0, 8.95, s * 2.05 + .15, 2.8, 9.25]); bx('#fff0d0', s * 2.05, .85, 8.1, .1, .1, 1.9); for (let i = 0; i < 4; i++) cy('#fff0d0', s * 2.05, .42, 7.45 + i * .45, .035, .035, .85, { s: 6 }); solids.push([s * 2.05 - .08, 0, 7.1, s * 2.05 + .08, .9, 9.1]); }
  bx('#7b3566', 0, 3.02, 8.4, 5.3, .22, 2.9, { rx: .16, rz: .04 }); bx('#fff0d0', 0, 2.72, 9.65, 5.2, .22, .14, { rz: .04 });
  // ground (a hole under the house)
  const G = -.9; for (const r of [[-60, -9.1, -60, 14], [9.1, 60, -60, 14], [-9.1, 9.1, -60, -7.1], [-9.1, 9.1, 7.1, 14]]) slab(r[0], G, r[2], r[1], YARD, r[3], { yp: 'grass', all: 'dirt' }, true, 2);
  slab(-60, G, 14, 60, YARD - .02, 15.6, { yp: 'path', all: null }, true, 1.5); slab(-60, G, 15.6, 60, YARD - .14, 23, { yp: 'road', all: null }, true, 2); slab(-60, G, 23, 60, YARD, 60, { yp: 'grass', all: null }, true, 3);
  slab(-.8, YARD - .05, 9.9, .8, YARD + .02, 14, { yp: 'path', all: null }, false);
  for (let x = -56; x < 58; x += 5) bx('#e8d9a0', x, YARD - .14, 19.3, 2.4, .02, .18, { r: .005 });
  // picket fence
  const pick = (x0, z0, x1, z1) => {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / .42), a = Math.atan2(-(z1 - z0), x1 - x0);
    for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n), z = lerp(z0, z1, i / n), hh = rr(.95, 1.25); if (rnd() < .05) continue; at(x, YARD, z, a, () => bx('#f3e2c4', 0, hh / 2, 0, .22, hh, .06, { rz: rr(-.09, .09), t: .9 })); }
    for (const y of [.35, .8]) at((x0 + x1) / 2, YARD + y, (z0 + z1) / 2, a, () => bx('#d8c29c', 0, 0, -.06, L, .1, .05));
    solids.push([Math.min(x0, x1) - .08, YARD, Math.min(z0, z1) - .08, Math.max(x0, x1) + .08, YARD + 1.4, Math.max(z0, z1) + .08]);
  };
  pick(-15, 13.7, -1.3, 13.7); pick(1.3, 13.7, 15, 13.7); pick(-15, -12, -15, 13.7); pick(15, -12, 15, 13.7); pick(-15, -12, 15, -12);
  // mailbox
  at(1.9, YARD, 14.4, -.2, () => { cy('#74412f', 0, .55, 0, .06, .08, 1.1, { rz: .12, s: 8 }); bx('#c2483c', -.1, 1.25, 0, .35, .4, .6, { r: .14, rz: .12 }); bx('#ffe27a', .1, 1.4, .1, .04, .3, .1); });
  // trees and bushes
  const tree = (x, z, s, c) => at(x, YARD, z, rr(0, 6), () => {
    tube('#5b3330', [[0, -.2, 0], [.15, 1.2, .1], [-.2, 2.6, 0], [.3, 4.2, .1]], .26, { n: 14 }); tube('#5b3330', [[-.1, 2.2, 0], [-.9, 3, .3], [-1.3, 4, .4]], .12); solid(0, 0, 0, .6, 3, .6);
    for (let i = 0; i < 9; i++) { const a = i * 2.4, r = i ? rr(.7, 1.5) : 0; put(lumpy(rr(.95, 1.5), i), i % 3 ? c : new T.Color(c).offsetHSL(.03, 0, .06), Math.cos(a) * r, 4.4 + rr(-.6, 1.3), Math.sin(a) * r); }
  }, s);
  tree(-12.3, 9.8, 1.1, '#d98a2e'); tree(12.4, 6, 1.25, '#c95a2e'); tree(-12.5, -6, 1.3, '#6f9a3a'); tree(11.5, -9.5, 1, '#d9a83a'); tree(-22, 8, 1.5, '#c95a2e'); tree(23, 11, 1.4, '#6f9a3a'); tree(-26, 27, 1.5, '#d98a2e'); tree(17, 28, 1.3, '#c95a2e'); tree(1, 27, 1.2, '#6f9a3a');
  for (const [x, z, s] of [[-7.8, 8, .8], [-4.2, 8.1, .7], [3.9, 8, .75], [7.9, 8.1, .9], [-10, 3, .8], [9.9, 5, .7], [-13.8, 12.6, 1], [13.6, 12.4, 1], [-8, -8.2, .9], [8, -8.3, .8]]) at(x, YARD, z, 0, () => { for (let i = 0; i < 4; i++) put(lumpy(.75, i + 20), ['#4d7f35', '#5f9340'][i % 2], (i - 1.5) * .5, .4 + (i % 2) * .25, (i % 2) * .2); solid(0, 0, 0, 1.7, 1, 1); }, s);
  // the van
  at(5.6, YARD - .14, 17.4, Math.PI / 2, () => {
    const c = '#f0b429', d = '#c2483c'; bx(c, 0, 1.45, .7, 2.1, 2.0, 3.6, { r: .2 }); bx(c, 0, 1.05, -1.7, 2.05, 1.2, 1.6, { r: .24 }); bx('#2c2350', 0, 1.8, -1.12, 1.85, .85, 1.0, { r: .2, rx: -.3 });
    bx(d, 0, .95, .1, 2.14, .25, 4.9, { r: .06 }); bx('#4a4060', 0, .45, -2.45, 2.1, .3, .3, { r: .1 }); bx('#4a4060', 0, .45, 2.45, 2.1, .3, .3, { r: .1 });
    for (const s of [-1, 1]) { for (const z of [-1.55, 1.6]) { cy('#2a2038', s * .95, .42, z, .43, .43, .3, { rz: Math.PI / 2, s: 22 }); cy('#d8c7b4', s * 1.11, .42, z, .2, .2, .04, { rz: Math.PI / 2, s: 16 }); } sp('#fff6d0', s * .7, .98, -2.48, .17, 1, 1, .4); bx('#8a5535', s * .55, 2.55, .7, .08, .08, 3.6); }
    for (let i = 0; i < 7; i++) bx('#8a5535', 0, 2.56, -.8 + i * .5, 1.1, .06, .08); solid(0, 0, 0, 2.3, 2.6, 5);
    put(boltGeo(.9), '#fff0d0', -1.08, 1.75, .8, 0, -Math.PI / 2, 0); put(boltGeo(.9), '#fff0d0', 1.08, 1.75, .8, 0, Math.PI / 2, 0);
  });
  // cones and toolbox by the van
  for (const [x, z] of [[1.8, 16.4], [9.4, 16.3]]) at(x, YARD - .12, z, 0, () => { bx('#e8622e', 0, .04, 0, .5, .07, .5); cy('#e8622e', 0, .36, 0, .05, .19, .62); cy('#fff0d0', 0, .4, 0, .1, .135, .16); });
  // poles and street lamps
  for (const x of [-20, -4, 12, 28]) at(x, YARD, 24.2, 0, () => { cy('#5b3330', 0, 4.2, 0, .13, .2, 8.6, { rz: x % 3 * .02, s: 10 }); bx('#5b3330', 0, 7.7, 0, .16, .18, 2.6); for (const z of [-1.1, 0, 1.1]) cy('#a9d8cf', 0, 7.95, z, .07, .1, .3, { s: 8 }); });
  for (const x of [-20, -4, 12]) for (const z of [-1.1, 0, 1.1]) tube('#1d1230', [[x, 7.7, 24.2 + z], [x + 5, 6.9, 24.2 + z], [x + 8, 6.7, 24.2 + z], [x + 11, 6.9, 24.2 + z], [x + 16, 7.7, 24.2 + z]], .025);
  tube('#1d1230', [[-20, 7.6, 24.2], [-15, 6.3, 16], [-9.2, 6.2, 6.5]], .025);
  for (const i of [13, 14]) { const [x, , z] = LAMPS[i].p; at(x, YARD, z - .3, 0, () => { tube('#2f4a4a', [[0, 0, 0], [.05, 2.4, 0], [-.05, 4.6, 0], [0, 5.1, .15], [0, 4.95, .32]], .07, { n: 24 }); cy('#2f4a4a', 0, .2, 0, .12, .2, .45); cy('#2f4a4a', 0, 4.9, .3, .08, .36, .3); solid(0, 0, 0, .3, 3, .3); }); }
  // crooked neighbours across the road
  const hs = (x, z, ry, c, rc, s, l) => at(x, YARD, z, ry, () => {
    bx(c, 0, 2, 0, 7, 4, 6, { t: 1.05 }); bx(c, .3, 5, 0, 5.6, 2.6, 5.4, { t: 1.08, rz: .04 }); put(new T.ConeGeometry(5.4, 4, 4).rotateY(Math.PI / 4), rc, .3, 8, 0, 0, 0, l);
    bx(rc, 0, 4.05, 0, 7.8, .3, 6.8); bx('#fff0d0', 0, 1.2, 3.05, 1.5, 2.5, .12, { rz: l }); bx('#6b2a3a', 0, 1.15, 3.12, 1.2, 2.2, .1, { rz: l });
    for (const k of [-2.3, 2.3]) { bx('#fff0d0', k, 2.1, 3.1, 1.5, 1.6, .12, { rz: -l }); bx('#2a1840', k, 2.1, 3.16, 1.2, 1.3, .1, { rz: -l }); bx('#fff0d0', k * .7, 5.2, 3.05, 1.2, 1.3, .12, { rz: l }); bx('#2a1840', k * .7, 5.2, 3.11, .95, 1.05, .1, { rz: l }); }
    bx('#8f3b38', 2, 8.6, -1, .9, 2.6, .9, { rz: -.1 });
  }, s);
  hs(-13, 32, Math.PI, '#8a6fb0', '#3f2a5a', 1, .08); hs(7, 33, Math.PI, '#5f9ea0', '#8a3a3a', 1.1, -.07); hs(26, 31, Math.PI, '#d9845a', '#4a3a6a', 1, .06); hs(-34, 31, Math.PI, '#c9b04a', '#5a2a4a', 1.05, -.06);
  hs(-27, 1, .3, '#c9784a', '#3f2a5a', 1.1, -.08); hs(28, 0, -.3, '#7a9ac0', '#6a2a4a', 1.15, .07); hs(-8, -28, 0, '#7a6aa0', '#3a2a4a', 1.2, .06); hs(16, -30, 0, '#a86a5a', '#3a2a4a', 1.2, -.06);
}
function lumpy(r, k) { const g = new T.IcosahedronGeometry(r, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { tv.fromBufferAttribute(p, i); const n = 1 + .13 * Math.sin(tv.x * 4 / r + k) * Math.cos(tv.y * 5 / r + k * 2) + .08 * Math.sin(tv.z * 7 / r + k); tv.multiplyScalar(n); tv.y *= .82; p.setXYZ(i, tv.x, tv.y, tv.z); }
  g.computeVertexNormals(); const N = g.attributes.normal, sum = {}, key = i => p.getX(i).toFixed(3) + p.getY(i).toFixed(3) + p.getZ(i).toFixed(3); // share normals between faces, so it reads as soft
  for (let i = 0; i < p.count; i++) { const k = key(i), a = sum[k] || (sum[k] = [0, 0, 0]); a[0] += N.getX(i); a[1] += N.getY(i); a[2] += N.getZ(i); }
  for (let i = 0; i < p.count; i++) { const a = sum[key(i)], l = Math.hypot(...a) || 1; N.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); } return g; }
function boltGeo(s) { const h = new T.Shape(); [[.1, .5], [-.3, -.06], [-.03, -.06], [-.12, -.5], [.3, .1], [.04, .1]].forEach(([x, y], i) => i ? h.lineTo(x * s, y * s) : h.moveTo(x * s, y * s)); return new T.ExtrudeGeometry(h, { depth: .03, bevelEnabled: false }); }

// ---------- furniture ----------
const HIDES = [];
function furnish() {
  const wardrobe = (x, y, z, ry, c) => { at(x, y, z, ry, () => { bx(c, 0, 1.15, 0, 1.3, 2.3, .75, { t: 1.06, rz: .02 }); bx('#2c1c30', 0, 1.15, .36, 1.08, 1.98, .05); for (const s of [-1, 1]) { bx(c, s * .28, 1.15, .41, .5, 1.9, .05, { rz: .02 }); for (let i = 0; i < 6; i++) bx('#2c1c30', s * .28, 1.2 + i * .11, .44, .36, .035, .02, { r: .005 }); sp('#d9a441', s * .07, 1.0, .46, .04); } bx(c, 0, 2.38, 0, 1.6, .16, .95, { rz: .04 }); for (const s of [-1, 1]) sp(c, s * .55, .05, .25, .1); solid(0, 0, 0, 1.3, 2.3, .8); }); const f = V(Math.sin(ry), 0, Math.cos(ry)); HIDES.push({ p: V(x, y, z), out: V(x + f.x * .95, y, z + f.z * .95), ry, eye: V(x + f.x * .3, y + 1.5, z + f.z * .3) }); };
  const picture = (x, y, z, ry, w, h, c, k) => at(x, y, z, ry, () => { bx('#d9a441', 0, 0, .04, w, h, .07, { rz: k * .1 }); bx(c, 0, 0, .08, w - .16, h - .16, .03, { rz: k * .1, r: .01 }); sp('#f2c9a2', 0, h * .08, .1, h * .17, 1, 1.2, .2); sp('#2c1c48', 0, -h * .25, .1, h * .25, 1.1, .7, .1); for (const s of [-1, 1]) sp('#1a0f28', s * h * .06, h * .12, .14, .018); });
  const lampFix = i => { const l = LAMPS[i], c = ['#c2483c', '#3d7a5a', '#e8622e', '#4a5b9e', '#7f8fa0', '#d9a441', '#a45a86', '#e9f3f3', '#5aa3c9', '#6b4a9a', '#7f8fa0'][i], cl = i > 9 ? -.2 : i > 4 ? 6.6 : 3.2; cy('#2c1c30', l.p[0], (l.p[1] + cl) / 2 + .1, l.p[2], .015, .015, cl - l.p[1] - .1, { s: 6 }); put(new T.CylinderGeometry(.1, .36, .32, 20, 1, true), c, l.p[0], l.p[1] + .13, l.p[2], .06, 0, .08); put(new T.CylinderGeometry(.095, .35, .31, 20, 1, true).scale(-1, 1, 1), '#fff0d0', l.p[0], l.p[1] + .13, l.p[2], .06, 0, .08); };
  for (let i = 0; i < 11; i++) lampFix(i);
  const chair = (x, y, z, ry, c) => at(x, y, z, ry, () => { bx(c, 0, .48, 0, .5, .08, .5); bx(c, 0, .95, -.23, .5, .85, .07, { rx: -.12, t: 1.15 }); for (const a of [-.2, .2]) for (const b of [-.2, .2]) cy(c, a, .23, b, .035, .025, .46, { s: 8 }); solid(0, 0, 0, .5, 1, .5); });
  const plant = (x, y, z, s = 1) => at(x, y, z, rr(0, 6), () => { cy('#c95a2e', 0, .22, 0, .24, .16, .44); for (let i = 0; i < 9; i++) { const a = i * .7; sp('#4d8f45', Math.cos(a) * .24, .75 + (i % 3) * .18, Math.sin(a) * .24, .3, .28, 1.2, .1, { rz: -Math.cos(a) * .6, rx: Math.sin(a) * .6, s: 8, t: 8 }); } solid(0, 0, 0, .45, .9, .45); }, s);
  const books = (x0, x1, y, z, d) => { let x = x0; while (x < x1) { const w = rr(.04, .09), h = rr(.22, .34); bx(['#c2483c', '#3d7a5a', '#d9a441', '#4a5b9e', '#a45a86', '#f0d9b0'][Math.floor(rnd() * 6)], x + w / 2, y + h / 2, z, w - .008, h, d, { r: .008, rz: rnd() < .12 ? .15 : 0 }); x += w; } };
  const shelf = (x, y, z, ry, c) => at(x, y, z, ry, () => { bx(c, 0, 1.1, -.16, 1.6, 2.2, .06); for (const s of [-1, 1]) bx(c, s * .8, 1.1, 0, .07, 2.25, .4, { rz: s * .02 }); for (let i = 0; i < 5; i++) { bx(c, 0, .08 + i * .53, 0, 1.6, .06, .4); if (i < 4) books(-.74, .3 + rnd() * .4, .11 + i * .53, .02, .26); } solid(0, 0, 0, 1.7, 2.25, .45); });
  const rug = (x, y, z, w, d, a, b) => { bx(a, x, y + .012, z, w, .025, d, { r: .01 }); bx(b, x, y + .02, z, w - .4, .025, d - .4, { r: .01 }); bx(a, x, y + .028, z, w - .7, .025, d - .7, { r: .01 }); };
  // hall
  rug(.6, 0, 4, 1.6, 4, '#4a2a5a', '#d9a441'); at(1.95, 0, 5.8, -Math.PI / 2, () => { bx('#74412f', 0, .75, 0, 1.2, .09, .5); for (const a of [-.5, .5]) for (const b of [-.17, .17]) cy('#74412f', a, .36, b, .03, .045, .74, { s: 8, rz: a * .15 }); solid(0, 0, 0, 1.2, .8, .5); at(.2, .8, 0, .3, () => { bx('#c2483c', 0, .08, 0, .3, .15, .24, { r: .05 }); tube('#2c1c30', [[-.2, .17, 0], [0, .25, 0], [.2, .17, 0]], .035); }); });
  at(2.15, 0, 0, -Math.PI / 2, () => { bx('#6b3424', 0, 1.15, 0, .62, 2.3, .42, { t: 1.1, rz: .04 }); bx('#6b3424', .05, 2.45, 0, .85, .25, .52, { rz: .04 }); cy('#fff0d0', .03, 1.85, .22, .23, .23, .04, { rx: Math.PI / 2, s: 24 }); bx('#2c1c30', .03, 1.9, .25, .025, .16, .01); bx('#2c1c30', .08, 1.85, .25, .12, .025, .01); bx('#2c1c30', 0, .9, .21, .34, .9, .02); cy('#d9a441', 0, .75, .24, .11, .11, .03, { rx: Math.PI / 2 }); solid(0, 0, 0, .65, 2.3, .45); });
  plant(-1.9, 0, 6.3, 1.1); picture(-2.38, 1.8, 5.3, Math.PI / 2, .8, 1, '#4a5b9e', 1); picture(2.38, 1.9, 1.6, -Math.PI / 2, .7, .9, '#3d7a5a', -1); picture(-.9, 1.8, -6.88, 0, .9, 1.1, '#6b4a9a', 1); plant(1.9, 0, -6.4);
  // living room
  rug(-5.8, 0, 3.6, 3.6, 2.8, '#d9a441', '#c2483c');
  at(-5.6, 0, 5.9, Math.PI, () => { const c = '#c95a4a'; bx(c, 0, .35, 0, 2.3, .45, .95, { r: .12 }); bx(c, 0, .85, -.38, 2.3, .95, .3, { r: .14, rx: -.1 }); for (const s of [-1, 1]) { bx(c, s * 1.15, .5, 0, .3, .75, 1, { r: .14 }); bx('#e07a5e', s * .52, .64, .05, 1, .2, .75, { r: .09 }); cy('#4f2417', s * 1.05, .06, .35, .05, .03, .14, { s: 8 }); } bx('#e8b23a', -.7, .92, -.1, .45, .42, .16, { r: .08, rz: .3, rx: -.3 }); solid(0, 0, 0, 2.5, 1, 1); });
  at(-5.7, 0, 3.9, .1, () => { cy('#74412f', 0, .42, 0, .62, .6, .07, { s: 24 }); for (let i = 0; i < 3; i++) cy('#74412f', Math.cos(i * 2.1) * .35, .2, Math.sin(i * 2.1) * .35, .035, .045, .42, { s: 8 }); cy('#fff0d0', .15, .51, 0, .07, .05, .12); bx('#5aa3a0', -.2, .47, .1, .3, .03, .22, { ry: .4 }); solid(0, 0, 0, 1, .46, 1); });
  at(-7, 0, .55, 0, () => { bx('#6b3424', 0, .32, 0, 1.5, .5, .5, { t: 1.05 }); bx('#74412f', .05, .95, 0, .95, .75, .55, { r: .08, rz: -.03 }); bx('#25303a', -.05, .97, .27, .62, .52, .04, { r: .08 }); for (const k of [0, .14]) cy('#d9a441', .38, 1.1 - k, .29, .035, .035, .04, { rx: 1.57 }); cy('#7f8fa0', -.15, 1.55, 0, .01, .01, .55, { rz: .5, s: 6 }); cy('#7f8fa0', .15, 1.55, 0, .01, .01, .55, { rz: -.4, s: 6 }); solid(0, 0, 0, 1.5, 1.3, .55); });
  shelf(-3.6, 0, .4, 0, '#6b3424'); plant(-8.4, 0, 6.4, 1.2); at(-3.3, 0, 6.2, Math.PI * .8, () => { bx('#3d6f8a', 0, .4, 0, .85, .4, .85, { r: .13 }); bx('#3d6f8a', 0, .95, -.36, .85, 1.1, .24, { r: .12, rx: -.14 }); for (const s of [-1, 1]) bx('#3d6f8a', s * .44, .6, .05, .2, .35, .8, { r: .1 }); }); solids.push([-3.8, 0, 5.7, -2.8, 1.2, 6.7]);
  picture(-3.4, 2, 6.88, Math.PI, .8, 1, '#a45a86', -1); picture(-2.62, 1.9, 1.7, -Math.PI / 2, 1, .8, '#6b4a9a', 1);
  // kitchen: counters along the far wall
  at(8.6, 0, 3.4, -Math.PI / 2, () => {
    for (let i = 0; i < 4; i++) { const x = -1.65 + i * .82; if (i === 0) { bx('#f0e0c0', x, .46, 0, .8, .9, .66, { r: .05 }); bx('#2c1c30', x, .42, .33, .55, .4, .03); bx('#d9a441', x, .72, .36, .5, .04, .04); for (const a of [-.18, .18]) for (const b of [-.15, .15]) cy('#2c1c30', x + a, .925, b, .13, .13, .03); } else { bx(['', '#4f97a0', '#458b94', '#4f97a0'][i], x, .42, 0, .8, .84, .62, { rz: .01 * i }); bx('#d9a441', x + .25, .6, .33, .04, .16, .04); } }
    bx('#f0d9b0', .4, .88, .02, 2.5, .09, .72); bx('#a9b8c4', .8, .91, 0, .6, .05, .42, { m: 'metal' }); tube('#a9b8c4', [[.8, .9, -.25], [.8, 1.25, -.25], [.8, 1.3, -.08], [.8, 1.18, 0]], .025, { m: 'metal' });
    cy('#c2483c', -1.85, 1.03, .15, .13, .12, .2); for (let i = 0; i < 2; i++) bx('#4f97a0', -.9 + i * 2.3, 2.2, -.12, .9, .75, .38, { rz: .03 - i * .07 }); solid(0, 0, 0, 3.4, .92, .7);
  });
  at(3.0, 0, 1.0, Math.PI / 2, () => { bx('#e9c0b0', 0, .95, 0, .85, 1.9, .75, { r: .12, rz: -.02, t: 1.05 }); bx('#7f8fa0', .3, 1.5, .4, .04, .35, .06, { m: 'metal' }); bx('#7f8fa0', .3, .9, .4, .04, .4, .06, { m: 'metal' }); bx('#c98a7a', 0, 1.25, .375, .84, .03, .02); solid(0, 0, 0, .9, 1.95, .8); });
  at(5.6, 0, 4.3, 0, () => { cy('#f0d9b0', 0, .78, 0, .85, .85, .07, { s: 28 }); cy('#c2483c', 0, .4, 0, .09, .13, .75); cy('#c2483c', 0, .05, 0, .4, .46, .08); cy('#fff', .3, .83, .2, .17, .12, .03); cy('#5aa3a0', -.3, .9, -.1, .06, .06, .16); solid(0, 0, 0, 1.3, .8, 1.3); });
  chair(4.4, 0, 4.4, Math.PI / 2, '#4f97a0'); chair(5.7, 0, 5.6, Math.PI, '#4f97a0'); wardrobe(3.1, 0, 5.9, Math.PI / 2, '#e8a04f'); picture(8.88, 2.1, 1, -Math.PI / 2, .7, .7, '#e8b23a', 1); plant(8.4, 0, 6.4, .9);
  // study
  at(-4.4, 0, -.7, Math.PI, () => { bx('#6b3424', 0, .76, 0, 1.7, .09, .8, { rz: .015 }); for (const s of [-1, 1]) bx('#74412f', s * .6, .37, 0, .42, .72, .7); bx('#f0e0c0', -.2, .82, .05, .4, .02, .3, { ry: .2 }); cy('#3d7a5a', .55, 1.1, -.1, .08, .2, .16); cy('#d9a441', .55, .93, -.1, .02, .06, .25, { s: 8 }); solid(0, 0, 0, 1.7, .8, .8); }); shelf(-8.75, 0, -5.4, Math.PI / 2, '#2c2350'); shelf(-8.75, 0, -1.2, Math.PI / 2, '#2c2350'); wardrobe(-8.5, 0, -3.3, Math.PI / 2, '#4a7a6a');
  rug(-5.6, 0, -3.8, 2.8, 2.2, '#2c2350', '#c95a2e'); at(-3.2, 0, -3.3, -Math.PI / 2, () => { cy('#74412f', 0, .35, 0, .05, .28, .7); sp('#4f97a0', 0, .98, 0, .33, 1, 1, 1, { s: 24, t: 18 }); put(new T.TorusGeometry(.38, .025, 8, 28), '#d9a441', 0, .98, 0, 0, .4, .3); solid(0, 0, 0, .6, 1.2, .6); });
  // laundry
  for (const z of [-5.9, -4.9]) at(6.7, 0, z, -Math.PI / 2, () => { bx('#e9f3f3', 0, .48, 0, .9, .96, .8, { r: .08 }); cy('#7f8fa0', 0, .45, .4, .28, .28, .05, { rx: 1.57, s: 24, m: 'metal' }); cy('#25405a', 0, .45, .42, .21, .21, .05, { rx: 1.57, s: 24 }); bx('#c2483c', .25, .83, .4, .1, .06, .04); solid(0, 0, 0, .9, 1, .85); });
  at(3.1, 0, -5.2, 0, () => { put(new T.CylinderGeometry(.38, .28, .6, 14), '#d9a441', 0, .3, 0); for (let i = 0; i < 5; i++) sp(['#c2483c', '#5aa3c9', '#fff0d0'][i % 3], Math.cos(i * 1.3) * .15, .62 + i * .03, Math.sin(i * 1.3) * .15, .18, 1.2, .7, 1); solid(0, 0, 0, .65, .7, .65); });
  tube('#fff0d0', [[2.7, 2.4, -1.2], [4.8, 2.15, -1.2], [7.1, 2.4, -1.2]], .012); for (let i = 0; i < 6; i++) bx(['#c2483c', '#5aa3c9', '#e8b23a'][i % 3], 3.3 + i * .6, 2.0, -1.2, .36, .5 - (i % 2) * .15, .02, { r: .008, rz: rr(-.08, .08) });
  // the padlocked look round the basement door
  bx('#e8b23a', 7.2, 2.75, -.72, .05, .45, 1.1, { rx: .07 }); put(boltGeo(.36), '#2c1c30', 7.16, 2.75, -.72, 0, -Math.PI / 2, 0);
  // landing
  rug(.8, UP, 2.4, 1.5, 4.4, '#c2483c', '#e8a04f'); plant(1.9, UP, 6.3); picture(2.38, UP + 1.8, .6, -Math.PI / 2, .9, 1.1, '#c95a2e', 1); at(1.95, UP, -6.3, -Math.PI / 2, () => { bx('#74412f', 0, .5, 0, .8, 1, .5, { t: 1.08 }); cy('#5aa3a0', 0, 1.2, 0, .1, .15, .4); solid(0, 0, 0, .8, 1, .5); });
  // bedroom
  at(-4.2, UP, 5.2, Math.PI, () => { bx('#6b3424', 0, .32, .1, 1.7, .3, 2.5, { rz: .01 }); bx('#6b3424', 0, .95, -1.2, 1.8, 1.7, .14, { t: 1.12, rx: -.06 }); bx('#6b3424', 0, .55, 1.35, 1.8, .9, .12); bx('#fff0d0', 0, .56, .05, 1.6, .28, 2.35, { r: .1 }); bx('#4a7a9e', 0, .63, .45, 1.68, .3, 1.65, { r: .12 }); for (const s of [-1, 1]) bx('#fff6e6', s * .4, .78, -.8, .68, .2, .42, { r: .1, rx: -.15 }); solid(0, 0, .05, 1.8, .85, 2.6); });
  wardrobe(-8.45, UP, 6.2, Math.PI / 2, '#8a5a9a'); at(-3.1, UP, 1.0, -Math.PI / 2, () => { bx('#6b3424', 0, .45, 0, 1.3, .9, .5, { t: 1.05 }); for (let i = 0; i < 3; i++) { bx('#8a5535', 0, .2 + i * .27, .26, 1.1, .22, .04); sp('#d9a441', 0, .2 + i * .27, .3, .035); } put(new T.CylinderGeometry(.42, .42, .05, 28), '#d9a441', 0, 1.5, -.1, 1.57, 0, 0); put(new T.CylinderGeometry(.36, .36, .05, 28), '#a5c8d8', 0, 1.5, -.08, 1.57, 0, 0, 'metal'); solid(0, 0, 0, 1.3, .95, .5); }); rug(-6.4, UP, 3.6, 2.2, 2.4, '#6b3f8f', '#f2c3a2');
  // bathroom
  at(-8.2, UP, -3.4, Math.PI / 2, () => { bx('#f4f8f8', 0, .38, 0, 1.9, .62, .9, { r: .24, t: 1.08 }); bx('#8fc8d8', 0, .69, 0, 1.6, .03, .62, { r: .01 }); for (const a of [-.7, .7]) for (const b of [-.3, .3]) sp('#d9a441', a, .07, b, .09); tube('#d9a441', [[-.95, .7, 0], [-.95, 1.05, 0], [-.75, 1.05, 0]], .035, { m: 'metal' }); sp('#ffd84a', .3, .78, .1, .1, 1.2, .9, 1); sp('#ffd84a', .4, .9, .1, .065); solid(0, 0, 0, 2, .75, 1); });
  at(-3.2, UP, -2.6, -Math.PI / 2, () => { cy('#f4f8f8', 0, .4, 0, .12, .2, .8); bx('#f4f8f8', 0, .85, 0, .7, .2, .52, { r: .09 }); put(new T.CylinderGeometry(.34, .34, .05, 24), '#d9a441', 0, 1.7, -.42, 1.57, 0, 0); put(new T.CylinderGeometry(.29, .29, .05, 24), '#a5c8d8', 0, 1.7, -.4, 1.57, 0, 0, 'metal'); solid(0, 0, 0, .7, .95, .55); });
  at(-7.9, UP, -6.4, 0, () => { bx('#f4f8f8', 0, .75, -.2, .55, .5, .22, { r: .06 }); cy('#f4f8f8', 0, .25, .1, .2, .15, .5); cy('#c2483c', 0, .5, .14, .28, .24, .09, { s: 20 }); solid(0, 0, 0, .6, 1, .7); });
  // playroom
  rug(5.7, UP, 3.6, 3, 3, '#e8b23a', '#c2483c'); at(8.2, UP, 5.6, -Math.PI * .75, () => { for (const s of [-1, 1]) { tube('#c2483c', [[s * .22, .05, -.6], [s * .22, -.02, 0], [s * .22, .12, .65]], .04); cy('#e8b23a', s * .18, .4, -.25, .035, .035, .6, { s: 6 }); cy('#e8b23a', s * .18, .4, .25, .035, .035, .6, { s: 6 }); } bx('#f0d9b0', 0, .78, 0, .42, .42, .85, { r: .17 }); bx('#f0d9b0', 0, 1.15, .42, .22, .65, .28, { r: .1, rx: .4 }); bx('#f0d9b0', 0, 1.4, .66, .22, .24, .5, { r: .1, rx: .25 }); tube('#c2483c', [[0, 1.5, .4], [0, 1.2, .2], [0, .95, -.05]], .07); solid(0, 0, 0, .9, 1.2, .9); });
  for (const [x, z, c, y] of [[7.4, .8, '#c2483c', 0], [7.75, .75, '#3d7a5a', 0], [7.57, .78, '#e8b23a', .32], [3.3, 1.3, '#5aa3c9', 0]]) bx(c, x, UP + .16 + y, z, .32, .32, .32, { ry: x * 3 }); shelf(8.7, UP, 1.4, -Math.PI / 2, '#c2483c'); at(3.3, UP, 6.0, 0, () => { bx('#5aa3c9', 0, .35, 0, 1.0, .7, .6, { r: .06 }); bx('#e8b23a', 0, .74, 0, 1.06, .1, .66); put(boltGeo(.3), '#e8b23a', 0, .35, .31); solid(0, 0, 0, 1, .8, .6); });
  at(4.2, UP, .7, 0, () => { sp('#b06a44', 0, .45, 0, .38, 1, 1.05, .9); sp('#b06a44', 0, 1.02, .02, .3); for (const s of [-1, 1]) { sp('#b06a44', s * .22, 1.27, 0, .11); sp('#b06a44', s * .36, .55, .15, .14, .8, 1.5, .8, { rz: s * .6 }); sp('#b06a44', s * .22, .14, .3, .17, .9, .8, 1.3); sp('#1a0f28', s * .1, 1.08, .28, .035); } sp('#e8c49a', 0, .95, .27, .12, 1, .8, .7); sp('#1a0f28', 0, 1, .36, .035); solid(0, 0, 0, .7, 1.2, .7); });
  // collection room: jars of light bulbs
  for (const [x, z, r] of [[3.4, -6.5, 0], [8.6, -1.9, -Math.PI / 2]]) at(x, UP, z, r, () => { bx('#3f2a5a', 0, 1.1, -.18, 1.5, 2.2, .06); for (const s of [-1, 1]) bx('#3f2a5a', s * .75, 1.1, 0, .07, 2.2, .45); for (let i = 0; i < 4; i++) { bx('#3f2a5a', 0, .1 + i * .62, 0, 1.5, .06, .45); if (i < 3) for (let k = 0; k < 5; k++) { sp('#ffe9a8', -.56 + k * .28, .33 + i * .62, .02, .085, 1, 1.15, 1); cy('#a9b8c4', -.56 + k * .28, .2 + i * .62, .02, .045, .045, .12, { s: 10, m: 'metal' }); } } solid(0, 0, 0, 1.6, 2.2, .5); });
  wardrobe(8.45, UP, -4.6, -Math.PI / 2, '#c2784a'); at(5.4, UP, -3.4, 0, () => { bx('#74412f', 0, .8, 0, 1.9, .1, 1); for (const a of [-.8, .8]) for (const b of [-.38, .38]) cy('#74412f', a, .38, b, .05, .05, .78, { s: 8 }); for (let i = 0; i < 7; i++) { sp(i % 2 ? '#ffe9a8' : '#ff9a7a', -.7 + i * .23, .95, (i % 3 - 1) * .25, .09, 1, 1.15, 1); } bx('#f0e0c0', .3, .86, .3, .5, .01, .35, { ry: .3 }); solid(0, 0, 0, 1.9, .85, 1); });
  // basement: crates, pillars, cable drums
  const crate = (x, z, s, y = 0) => at(x, DOWN + y, z, rr(-.15, .15), () => { bx('#8a5535', 0, s / 2, 0, s, s, s); for (const k of [-1, 1]) { bx('#b07a4a', 0, s / 2 + k * s * .42, s / 2 + .01, s, .1, .04); bx('#b07a4a', k * s * .42, s / 2, s / 2 + .01, .1, s, .04); bx('#b07a4a', 0, s / 2 + k * s * .42, -s / 2 - .01, s, .1, .04); bx('#b07a4a', s / 2 + .01, s / 2 + k * s * .42, 0, .04, .1, s); bx('#b07a4a', -s / 2 - .01, s / 2 + k * s * .42, 0, .04, .1, s); } });
  for (const [x, z, s] of [[4.2, -5.8, 1.1], [3, -6.1, .9], [5.8, 5.8, 1.2], [7.6, 5.6, 1.4], [8, 3.6, 1], [-8, 6, 1.2], [-6.6, 6.2, 1]]) { crate(x, z, s); solids.push([x - s / 2, DOWN, z - s / 2, x + s / 2, DOWN + s, z + s / 2]); } crate(4.1, -5.85, .8, 1.1);
  for (const [x, z] of [[3.4, -2.6], [3.4, 3.6], [-7, 3.8], [-7, -5]]) { slab(x - .25, DOWN, z - .25, x + .25, -.2, z + .25, 'brick'); }
  for (const [x, z] of [[1.5, -5.9], [7.8, .8]]) at(x, DOWN, z, 0, () => { for (const y of [.05, .75]) cy('#b07a4a', 0, y, 0, .6, .6, .09, { s: 24 }); cy('#c2483c', 0, .4, 0, .42, .42, .62, { s: 20 }); solid(0, 0, 0, 1.1, .8, 1.1); });
  tube('#c2483c', [[1.5, DOWN + .05, -5.3], [0, DOWN + .04, -4.4], [-1, DOWN + .04, -3.6], [-2, DOWN + .1, -2.6]], .05, { n: 30 }); tube('#e8b23a', [[-8.8, DOWN + 1, -2], [-8.4, DOWN + .06, -2.2], [-6.5, DOWN + .04, -1], [-4.6, DOWN + .06, 0]], .05, { n: 30 });
  // carousel base is solid; the ride itself moves (actors.js)
  solids.push([-4.4, DOWN, -2, .4, DOWN + 3.2, 2.8]);
}

// ---------- queries against the boxes ----------
const cells = new Map(), CS = 2;
function indexSolids() { solids.forEach((b, i) => { for (let x = Math.floor(b[0] / CS - .3); x <= Math.floor(b[3] / CS + .3); x++) for (let z = Math.floor(b[2] / CS - .3); z <= Math.floor(b[5] / CS + .3); z++) { if (Math.abs(x) > 15 || Math.abs(z) > 15) continue; const k = x * 100 + z; cells.has(k) ? cells.get(k).push(b) : cells.set(k, [b]); } }); }
const none = [];
const near = (x, z) => cells.get(Math.floor(x / CS) * 100 + Math.floor(z / CS)) || none;
const STEP = .56;
function floorY(x, y, z) { let f = -99; for (const b of near(x, z)) if (x > b[0] && x < b[3] && z > b[2] && z < b[5] && b[4] <= y + STEP && b[4] > f) f = b[4]; return f; }
function blocked(x, y, z, r, h = 1.6) {
  for (const b of near(x, z)) if (b[4] > y + STEP && b[1] < y + h) { const dx = x - clamp(x, b[0], b[3]), dz = z - clamp(z, b[2], b[5]); if (dx * dx + dz * dz < r * r) return true; }
  return false;
}
function pushOut(p, r, h, extra) {
  for (let k = 0; k < 3; k++) for (const list of [near(p.x, p.z), extra]) for (const b of list) {
    if (b[4] <= p.y + STEP || b[1] >= p.y + h) continue;
    const cx = clamp(p.x, b[0], b[3]), cz = clamp(p.z, b[2], b[5]); let dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
    if (d >= r) continue;
    if (d > 1e-5) { p.x = cx + dx / d * r; p.z = cz + dz / d * r; }
    else { const m = [p.x - b[0], b[3] - p.x, p.z - b[2], b[5] - p.z], i = m.indexOf(Math.min(...m)); if (i === 0) p.x = b[0] - r; if (i === 1) p.x = b[3] + r; if (i === 2) p.z = b[2] - r; if (i === 3) p.z = b[5] + r; }
  }
}
function hitBox(b, ox, oy, oz, dx, dy, dz) { // t in 0..1 or -1; ignores boxes that hold the start
  let t0 = -1e9, t1 = 1e9, a, c;
  if (Math.abs(dx) < 1e-9) { if (ox < b[0] || ox > b[3]) return -1; } else { a = (b[0] - ox) / dx; c = (b[3] - ox) / dx; if (a > c) { const q = a; a = c; c = q; } t0 = a; t1 = c; }
  if (Math.abs(dy) < 1e-9) { if (oy < b[1] || oy > b[4]) return -1; } else { a = (b[1] - oy) / dy; c = (b[4] - oy) / dy; if (a > c) { const q = a; a = c; c = q; } if (a > t0) t0 = a; if (c < t1) t1 = c; }
  if (t0 > t1) return -1;
  if (Math.abs(dz) < 1e-9) { if (oz < b[2] || oz > b[5]) return -1; } else { a = (b[2] - oz) / dz; c = (b[5] - oz) / dz; if (a > c) { const q = a; a = c; c = q; } if (a > t0) t0 = a; if (c < t1) t1 = c; }
  return t0 > t1 || t0 < 0 || t0 > 1 ? -1 : t0;
}
const seen = new Set();
function clearLine(ox, oy, oz, tx, ty, tz, extra = none) {
  const dx = tx - ox, dy = ty - oy, dz = tz - oz, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 1.2)); seen.clear(); let last = null;
  for (const b of extra) if (hitBox(b, ox, oy, oz, dx, dy, dz) >= 0) return false;
  for (let i = 0; i <= n; i++) { const l = near(ox + dx * i / n, oz + dz * i / n); if (l === last) continue; last = l; for (const b of l) if (!seen.has(b)) { seen.add(b); if (hitBox(b, ox, oy, oz, dx, dy, dz) >= 0) return false; } }
  return true;
}

// ---------- light bake ----------
const AO = []; for (let i = 0; i < 9; i++) { const a = i * 2.4, y = 1 - (i + .5) / 9 * .9, r = Math.sqrt(1 - y * y); AO.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
const BASE = []; // basement meshes, hidden while they cannot be seen
async function bakeAll(scene, progress) {
  let total = 0, done = 0; for (const k in batches) total += batches[k].p.length / 3;
  let tick = performance.now();
  for (const k in batches) {
    const q = batches[k], n = q.p.length / 3, base = new Float32Array(n * 3), lamp = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const x = q.t[i * 3], y = q.t[i * 3 + 1], z = q.t[i * 3 + 2], nx = q.n[i * 3], ny = q.n[i * 3 + 1], nz = q.n[i * 3 + 2];
      const inside = x > -9.02 && x < 9.02 && z > -7.02 && z < 7.02 && y < 6.6, far = Math.abs(x) > 18 || z > 24 || z < -14;
      let ao = 1;
      if (!far) { // corner shading: short rays round the normal
        let t = Math.abs(ny) > .9 ? [1, 0, 0] : [0, 1, 0], bxx = t[1] * nz - t[2] * ny, by = t[2] * nx - t[0] * nz, bz = t[0] * ny - t[1] * nx, l = Math.hypot(bxx, by, bz) || 1; bxx /= l; by /= l; bz /= l;
        const cxx = ny * bz - nz * by, ccy = nz * bxx - nx * bz, cz = nx * by - ny * bxx; let free = 0;
        for (const r of AO) { const dx = (bxx * r[0] + nx * r[1] + cxx * r[2]) * 1.1, dy = (by * r[0] + ny * r[1] + ccy * r[2]) * 1.1, dz = (bz * r[0] + nz * r[1] + cz * r[2]) * 1.1; let hit = 1; for (const b of near(x, z)) { const h = hitBox(b, x, y, z, dx, dy, dz); if (h >= 0 && h < hit) hit = h; } free += hit; }
        ao = .28 + .72 * free / AO.length;
      }
      let r, g, bb;
      if (inside) {
        const base0 = y < -.3 ? .5 : 1; r = .2 * base0; g = .155 * base0; bb = .28 * base0;
        const rm = roomAt(x, y, z); // soft dusk light near windows
        if (rm) for (const w of windows) { const wx = w.ax === 'x' ? w.at : w.c, wz = w.ax === 'x' ? w.c : w.at, bb0 = rm.b; if (Math.abs(w.y - y) > 2.6 || wx < bb0[0] - .2 || wx > bb0[1] + .2 || wz < bb0[2] - .2 || wz > bb0[3] + .2) continue; const dx = wx - x, dy = w.y - y, dz = wz - z, d2 = dx * dx + dy * dy + dz * dz, f = Math.max(.15, (dx * nx + dy * ny + dz * nz) / Math.sqrt(d2)) * 1.1 / (1.6 + d2); r += f * .8; g += f * .42; bb += f * .62; }
      } else { const s = .72 + .28 * ny; r = .42 * s; g = .34 * s; bb = .56 * s; }
      base[i * 3] = r * ao; base[i * 3 + 1] = g * ao; base[i * 3 + 2] = bb * ao;
      let a1 = 0, i1 = 0, a2 = 0, i2 = 0;
      if (!far || z < 26) for (let j = 0; j < 16; j++) {
        const L = LAMPS[j].p, dx = L[0] - x, dy = L[1] - y, dz = L[2] - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > 170) continue;
        const f = (dx * nx + dy * ny + dz * nz) / Math.sqrt(d2 + .01); let v = LAMPS[j].k * (Math.max(0, f) * .85 + .15) / (1.8 + d2) * ao; if (v < a2 || v < .008) continue;
        if (!clearLine(x, y, z, L[0], L[1], L[2])) v *= roomAt(x, y, z) && roomAt(x, y, z).lamp === j ? .22 : 0;
        if (v > a1) { a2 = a1; i2 = i1; a1 = v; i1 = j; } else if (v > a2) { a2 = v; i2 = j; }
      }
      lamp.set([i1, a1, i2, a2], i * 4);
      if ((++done & 511) === 0 && performance.now() - tick > 40) { progress(done / total); await new Promise(r => setTimeout(r)); tick = performance.now(); }
    }
    const g = new T.BufferGeometry(), f = (a, s) => new T.Float32BufferAttribute(a, s);
    g.setAttribute('position', f(q.p, 3)); g.setAttribute('normal', f(q.n, 3)); g.setAttribute('uv', f(q.u, 2)); if (MAT[k].m.vertexColors) g.setAttribute('color', f(q.c, 3));
    g.setAttribute('aBase', new T.BufferAttribute(base, 3)); g.setAttribute('aLamp', new T.BufferAttribute(lamp, 4)); g.setIndex(q.i);
    if (k === 'roof') MAT[k].m.side = T.DoubleSide;
    // one mesh per area, so rooms out of view are not drawn
    const parts = {}, bb = {};
    for (let i = 0; i < q.i.length; i += 3) {
      let x = 0, y = 0, z = 0; for (let j = 0; j < 3; j++) { const v = q.i[i + j] * 3; x += q.p[v] / 3; y += q.p[v + 1] / 3; z += q.p[v + 2] / 3; }
      const inside = Math.abs(x) < 9.3 && Math.abs(z) < 7.3, r = Math.abs(x) < 9.05 && Math.abs(z) < 7.05 && y < -.05 ? 'base' : inside && y < 6.7 ? (y < 3.3 ? 'g' : 'u') + (x < -2.5 ? 'l' : x > 2.5 ? 'r' : 'm') : Math.abs(x) > 18 || z > 25 || z < -14 ? 'far' + (z > 22 ? 's' : 'n') : 'yard';
      if (!parts[r]) { parts[r] = []; bb[r] = new T.Box3(); } for (let j = 0; j < 3; j++) { const v = q.i[i + j]; parts[r].push(v); bb[r].expandByPoint(tv.set(q.p[v * 3], q.p[v * 3 + 1], q.p[v * 3 + 2])); }
    }
    for (const r in parts) {
      const h = new T.BufferGeometry(); for (const n in g.attributes) h.setAttribute(n, g.attributes[n]); h.setIndex(parts[r]); h.boundingBox = bb[r]; h.boundingSphere = bb[r].getBoundingSphere(new T.Sphere());
      const m = new T.Mesh(h, MAT[k].m); m.castShadow = k !== 'grass' && k !== 'road' && !r.startsWith('far'); m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m); if (r === 'base') BASE.push(m);
    }
    delete batches[k];
  }
}

// ---------- sky ----------
function buildSky(scene) {
  const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: SUN }, t: { value: 0 } },
    vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 sun; uniform float t;
    float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    float fb(vec2 p){float a=0.,s=.5;for(int i=0;i<4;i++){a+=s*n(p);p*=2.1;s*=.5;}return a;}
    void main(){ vec3 v=normalize(d); float y=max(v.y,0.); vec3 c=mix(vec3(1.,.50,.24),vec3(.86,.30,.42),smoothstep(0.,.22,y)); c=mix(c,vec3(.27,.17,.46),smoothstep(.12,.6,y)); c=mix(c,vec3(.10,.08,.26),smoothstep(.5,1.,y));
      float s=max(dot(v,sun),0.); c+=vec3(1.,.55,.2)*pow(s,14.)*.55; c=mix(c,vec3(1.,.93,.7)*1.5,smoothstep(.9962,.997,s));
      vec2 q=v.xz/(v.y+.18)*1.3; float k=smoothstep(.48,.72,fb(q+t*.008)); float e=smoothstep(.45,.75,fb(q+sun.xz*.12+t*.008)); vec3 cc=mix(vec3(1.,.62,.45),vec3(.48,.24,.46),e); c=mix(c,cc,k*smoothstep(.02,.2,v.y)*.85);
      gl_FragColor=vec4(c,1.); 
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const s = new T.Mesh(new T.SphereGeometry(150, 32, 20), m); s.frustumCulled = false; scene.add(s); return s;
}
