// Painted pieces made once at start-up: the cloud sheet, leaf cards, the great tree and drifting petals.
import { THREE, V, PHONE, clamp, mix, seeded, noise } from './core.js';

/** Puffy clouds painted from overlapping balls. Red is light, green is height in the cloud, alpha is cover. Wraps sideways. */
export function cloudSheet() {
  const W = 2048, Hh = 512, d = new Uint8Array(W * Hh * 4), z = new Float32Array(W * Hh).fill(-1e9), R = seeded(23), L = V(-.5, .74, .45).normalize();
  const ball = (cx, cy, r, zc, base, top) => { for (let y = Math.max(0, Math.floor(cy - r)); y < Math.min(Hh, cy + r); y++) for (let x = Math.floor(cx - r); x < cx + r; x++) { const dx = (x - cx) / r, dy = (y - cy) / r, q = dx * dx + dy * dy; if (q >= 1) continue; const k = y * W + ((x % W) + W) % W, nz = Math.sqrt(1 - q), Z = zc + nz * r; const cover = clamp((1 - Math.sqrt(q)) * r * .55) * clamp((y - base) / 9 + .2); if (Z < z[k]) { d[k * 4 + 3] = Math.max(d[k * 4 + 3], cover * 255); continue; } if (cover < .5 && d[k * 4 + 3] > cover * 255) continue; z[k] = Z; d[k * 4] = clamp((dx * L.x + dy * L.y + nz * L.z) * .62 + .3) * 255; d[k * 4 + 1] = clamp((y - base) / (top - base)) * 255; d[k * 4 + 3] = Math.max(d[k * 4 + 3], cover * 255); } };
  const cloud = (cx, base, w, h) => { const n = 26 + w * .3; for (let i = 0; i < n; i++) { const u = (R() + R() + R()) / 1.5 - 1, hump = (1 - u * u) * (.65 + .35 * Math.sin(u * 7 + cx)), r = h * (.13 + .2 * R()) * (.45 + .55 * hump) + 3; ball(cx + u * w, base + r * .5 + R() * Math.max(0, h * hump - r), r, R() * 34 - (i < n * .3 ? 30 : 0), base, base + h); } };
  for (let i = 0; i < 15; i++) cloud(i * 137 + R() * 60, 26 + R() * 24, 70 + R() * 80, 70 + R() * 150); for (let i = 0; i < 13; i++) cloud(i * 158 + R() * 90, 215 + R() * 170, 34 + R() * 56, 22 + R() * 42);
  const t = new THREE.DataTexture(d, W, Hh); t.wrapS = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

/** Left half: a spray of small leaves. Right half: a drooping needle branch. The corner is solid, for trunks. */
export function leafSheet() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d', { willReadFrequently: true }), R = seeded(5);
  for (let i = 0; i < 230; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * 98, v = 165 + i / 230 * 90 | 0; g.save(); g.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); g.rotate(R() * 6.3); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.ellipse(0, 0, 12 + R() * 7, 6.5 + R() * 4, 0, 0, 6.3); g.fill(); g.restore(); }
  for (let k = 0; k < 2; k++) for (let i = 0; i < 74; i++) { const u = i / 74, y = 8 + u * 226, w = (24 + 88 * Math.sin(Math.min(1, u * 1.25) * 2.1)) * (.75 + R() * .3), v = 150 + k * 50 + R() * 50 | 0; for (const s of [-1, 1]) { g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.moveTo(384, y - 9); g.lineTo(384 + s * w, y + 26 + R() * 12); g.lineTo(384, y + 9); g.fill(); } }
  g.fillStyle = '#fff'; g.fillRect(0, 0, 14, 14); const px = g.getImageData(0, 0, 512, 256).data; for (let i = 0; i < px.length; i += 4) if (px[i + 3] < 8) px[i] = px[i + 1] = px[i + 2] = 205;
  const t = new THREE.DataTexture(new Uint8Array(px.buffer), 512, 256); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 2; t.needsUpdate = true; return t;
}
const geo = (p, n, c, u) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); return g; };
const TRI = [0, 1, 2, 0, 2, 3];
/** Clumps of leaf cards. Every card is shaded as part of one soft round crown, so it reads as foliage, not paper. */
export function crown(blobs, per, size, seed = 1, lo = .5, hi = 1.12) {
  const p = [], n = [], c = [], u = [], R = seeded(seed); let y0 = 1e9, y1 = -1e9; for (const b of blobs) { y0 = Math.min(y0, b[1] - b[4]); y1 = Math.max(y1, b[1] + b[4]); }
  for (const [x, y, z, r, ry] of blobs) for (let i = 0; i < per; i++) { const h = 1 - 2 * (i + .5) / per, a = i * 2.39996 + R(), s = Math.sqrt(1 - h * h), d = V(Math.cos(a) * s, h, Math.sin(a) * s), o = V(x + d.x * r * .8, y + h * ry * .8, z + d.z * r * .8), f = d.clone().add(V(R() - .5, R() - .35, R() - .5).multiplyScalar(1.1)).normalize(), t = V(0, 1, 0).cross(f).normalize().applyAxisAngle(f, R() * 6.3), b = f.clone().cross(t), k = size * r * (.8 + R() * .5), sh = V(o.x * .35, (o.y - (y0 + y1) / 2) * .5, o.z * .35).normalize().multiplyScalar(.7).add(d).normalize(), v = mix(lo, hi, clamp((o.y - y0) / (y1 - y0)) * .65 + (h * .5 + .5) * .35);
    const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([e, g]) => [o.clone().addScaledVector(t, e * k).addScaledVector(b, g * k), .25 + e * .21, .5 + g * .42]); for (const m of TRI) { p.push(q[m][0].x, q[m][0].y, q[m][0].z); n.push(sh.x, sh.y, sh.z); c.push(v, v, v); u.push(q[m][1], q[m][2]); } }
  return geo(p, n, c, u);
}
export function needles() {
  const p = [], n = [], c = [], u = []; for (let i = 0; i < 6; i++) { const y = -1.15 + i * .66, r = 1.62 * (1 - i / 6.6), m = 8 - (i >> 1); for (let j = 0; j < m; j++) { const a = j / m * 6.283 + i * .7, x = Math.cos(a), z = Math.sin(a), w = r * .62, q = [[.02, -1], [.02, 1], [1, 1], [1, -1]].map(([d, s]) => [x * r * d - z * w * s, y + .52 * (1 - d) - .3 * d * (r / 1.6) + (d < .5 ? .1 : 0), z * r * d + x * w * s, .75 + s * .23, .03 + d * .93, d]); for (const k of TRI) { const [X, Y, Z, U, W, d] = q[k], v = mix(.42, 1, d) * (.8 + i * .06); p.push(X, Y, Z); const N = V(x * .8 + X * .2, .75, z * .8 + Z * .2).normalize(); n.push(N.x, N.y, N.z); c.push(v * .2, v * .46, v * .24); u.push(U, W); } } }
  return geo(p, n, c, u);
}
const tube = (pts, r0, r1, seg = 7) => { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 1, seg), p = g.attributes.position, c = new THREE.CatmullRomCurve3(pts); for (let i = 0; i < p.count; i++) { const k = Math.floor(i / (seg + 1)) / 10, o = c.getPointAt(k), r = mix(r0, r1, k ** .8) * (.85 + .3 * noise(i % (seg + 1) * 1.7 + 9, k * 6)); p.setXYZ(i, o.x + (p.getX(i) - o.x) * r, o.y + (p.getY(i) - o.y) * r, o.z + (p.getZ(i) - o.z) * r); } g.computeVertexNormals(); return g; };
/** The great blossom tree on the highest peak. */
export function greatTree(scene, at, leaves, bark) {
  const g = new THREE.Group(); g.position.copy(at); const T = (pts, a, b) => { const m = new THREE.Mesh(tube(pts.map(q => V(...q)), a, b), bark); g.add(m); };
  T([[0, -9, 0], [-1, 6, 1], [1.5, 15, 0], [0, 25, -1]], 5.6, 1.6); for (const [x, y, z] of [[-19, 25, 3], [18, 28, 2], [-8, 34, -6], [9, 36, 6], [2, 27, 15]]) T([[0, 10, 0], [x * .35, 16, z * .4], [x * .75, y * .84, z * .8], [x, y, z]], 2.3, .5); for (let i = 0; i < 7; i++) { const a = i * .9 + .3, x = Math.cos(a), z = Math.sin(a); T([[x, 2, z], [x * 6, -1.5, z * 6], [x * 10, -8, z * 10], [x * 11.5, -22, z * 11.5]], 1.7, .35); }
  const B = [[0, 38, 0, 15, 9], [-20, 28, 3, 11, 6.5], [20, 31, 2, 12, 7], [-10, 37, -8, 12, 7.5], [11, 40, 7, 12, 8], [1, 28, 16, 10, 5.5], [-13, 31, 12, 9, 5.5], [14, 28, -9, 9, 5.5], [-27, 24, -3, 6.5, 4], [28, 26, 6, 7, 4]]; const m = new THREE.Mesh(crown(B, PHONE ? 60 : 95, .36, 9, .52, 1.12), leaves); m.frustumCulled = false; g.add(m); scene.add(g); return g;
}
/** Petals on the wind, moved entirely on the graphics chip. */
export function petals(U, common) {
  const g = new THREE.InstancedBufferGeometry(), n = PHONE ? 150 : 320, o = new Float32Array(n * 4); for (let i = 0; i < o.length; i++) o[i] = Math.random(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 0, .5, .3, 1, 0, 0, 0, -.5, .3], 3)); g.setIndex([0, 3, 1, 1, 3, 2]); g.setAttribute('o', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: U, vertexShader: common + `attribute vec4 o; uniform vec3 uP; uniform float uSnow; varying vec3 vC; void main(){ vec3 T=vec3(38.,15.,38.), q=o.xyz*T+vec3(uT*(1.3+o.w),-uT*(.5+o.w*.5),uT*.6)+vec3(sin(uT*.9+o.w*40.),0.,cos(uT*.7+o.x*30.))*.9; vec3 c=uP+vec3(0.,4.,0.); q=mod(q-c+T*.5,T)-T*.5+c; float a=uT*(1.5+o.w*2.)+o.x*20., b=uT*1.7+o.y*20.; vec3 v=position*mix(.05,.10,o.w); v.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*v.yz; v.xz=mat2(cos(b),sin(b),-sin(b),cos(b))*v.xz; vC=mix(vec3(1.,.5,.66),vec3(1.,.8,.86),o.y)*(uAmb*.45+uSunC*.6); vC=mix(vC,vec3(1.),uSnow*.7); gl_Position=projectionMatrix*viewMatrix*vec4(q+v,1.); }`, fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor=vec4(vC,1.); }' })); m.frustumCulled = false; return m;
}
const ramp = new THREE.DataTexture(new Uint8Array([92, 92, 92, 255, 150, 150, 150, 255, 255, 255, 255, 255, 255, 255, 255, 255]), 4, 1); ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true;
export const toon = o => new THREE.MeshToonMaterial({ gradientMap: ramp, ...o });
/** Ink line: the same shape, pushed out a little and seen from inside. */
export const ink = new THREE.MeshBasicMaterial({ color: '#1d1a2b', side: THREE.BackSide }); ink.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <skinning_vertex>', '#include <skinning_vertex>\n#ifdef USE_SKINNING\n vec3 iN=normalize(objectNormal);\n#else\n vec3 iN=normalize(normal);\n#endif\n { vec4 c=modelViewMatrix*vec4(transformed,1.); transformed+=iN*clamp(-c.z*.0021,.006,.06); }'); };
