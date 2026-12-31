// Models and rooms from little cubes, with soft shadows and lamp light painted into the colours, so they cost nothing while playing.
//   const g = grid(16, 16, 16); g.box(0, 0, 0, 15, 0, 15, 0x8a5a36); g.set(8, 1, 8, 0xffc46b, { glow: 2 });
//   const mesh = new THREE.Mesh(geometry(THREE, bake(g, { size: .1, lights: [{ at: [8, 6, 8], color: 0xffc46b, power: 3, reach: 12 }], ambient: 0x202838 })), new THREE.MeshBasicMaterial({ vertexColors: true }));
//   Without lights the colours are plain with soft corners: use a MeshLambertMaterial, for things that move
const lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; export const rgb = c => [lin(c >> 16 & 255), lin(c >> 8 & 255), lin(c & 255)];
const hash = (x, y, z) => { let h = x * 374761393 + y * 668265263 + z * 2147483647 | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function grid(w, h, d) {
  const cells = new Uint32Array(w * h * d), glow = new Map(), at = (x, y, z) => x + w * (y + h * z), inside = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < w && y < h && z < d;
  return { w, h, d, cells, glow, inside, at, get: (x, y, z) => inside(x, y, z) ? cells[at(x, y, z)] : 0,
    // color null clears. glow: how brightly it shines by itself
    set(x, y, z, color, { glow: g } = {}) { if (!inside(x, y, z)) return this; const i = at(x, y, z); cells[i] = color === null ? 0 : color + 1; if (g && color !== null) glow.set(i, g); else glow.delete(i); return this; },
    box(x0, y0, z0, x1, y1, z1, color, o) { for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.set(x, y, z, typeof color === 'function' ? color(x, y, z) : color, o); return this; } };
}
const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], SHADE = [.45, .66, .84, 1];
// closed: sides whose outer faces nobody sees, such as the back of a room's walls: '+x -x +y -y +z -z'. grain: how much cubes differ in brightness.
// A light with group: 1 is painted into a second colour, so that it can flicker (see flicker below)
export function bake(g, { size = 1, origin = [0, 0, 0], lights = [], ambient = 0xffffff, closed = '', grain = .06, sky = 0 } = {}) {
  const shut = ['+x', '-x', '+y', '-y', '+z', '-z'].map(k => closed.includes(k)), pos = [], nor = [], col = [], col2 = [], idx = [], amb = rgb(ambient), up = rgb(sky), L = lights.map(l => ({ ...l, c: rgb(l.color).map(v => v * (l.power ?? 1)), reach: l.reach ?? 12 })), kept = new Map(), lit = L.length > 0;
  const clear = (x, y, z, l) => { const dx = l.at[0] - x, dy = l.at[1] - y, dz = l.at[2] - z, far = Math.hypot(dx, dy, dz), n = Math.ceil(far * 1.4); for (let i = 1; i < n; i++) { const k = i / n; if ((1 - k) * far < (l.gap ?? 1.8)) break; const a = Math.floor(x + dx * k), b = Math.floor(y + dy * k), c = Math.floor(z + dz * k); if (g.get(a, b, c) && !g.glow.has(g.at(a, b, c))) return 0; } return 1; };
  const shine = (x, y, z, n, d) => { const id = ((x * 2048 + y) * 2048 + z) * 6 + d; let s = kept.get(id); if (s) return s; s = [0, 0, 0, 0, 0, 0]; const px = x + n[0] * .5, py = y + n[1] * .5, pz = z + n[2] * .5; for (const l of L) { const dx = l.at[0] - px, dy = l.at[1] - py, dz = l.at[2] - pz, r = Math.hypot(dx, dy, dz), face = (dx * n[0] + dy * n[1] + dz * n[2]) / r; if (r > l.reach * 3 || face <= -.25) continue; const k = (face + .25) / 1.25 / (1 + (r / l.reach * 2) ** 2) * clear(px, py, pz, l); if (k > .001) for (let i = 0; i < 3; i++) s[i + (l.group ? 3 : 0)] += l.c[i] * k; } kept.set(id, s); return s; };
  for (let z = 0; z < g.d; z++) for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    const v = g.cells[g.at(x, y, z)]; if (!v) continue; const base = rgb(v - 1), own = g.glow.get(g.at(x, y, z)), tone = 1 + (hash(x, y, z) - .5) * 2 * grain;
    for (let d = 0; d < 6; d++) {
      const n = DIRS[d], a = x + n[0], b = y + n[1], c = z + n[2]; if (g.get(a, b, c) || shut[d] && !g.inside(a, b, c)) continue;
      const ax = d >> 1, u = (ax + 1) % 3, w = (ax + 2) % 3, first = pos.length / 3, shades = [];
      for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        const p = [x, y, z]; p[ax] += n[ax] > 0 ? 1 : 0; p[u] += i; p[w] += j; const s = [a, b, c], t = [a, b, c], q = [a, b, c]; s[u] += i * 2 - 1; t[w] += j * 2 - 1; q[u] += i * 2 - 1; q[w] += j * 2 - 1;
        const S = !!g.get(...s), T = !!g.get(...t), k = SHADE[S && T ? 0 : 3 - S - T - !!g.get(...q)]; shades.push(k); pos.push(p[0] * size + origin[0], p[1] * size + origin[1], p[2] * size + origin[2]); nor.push(...n);
        const e = lit && !own ? shine(...p, n, d) : null; for (let m = 0; m < 3; m++) { const env = amb[m] + (n[1] > 0 ? up[m] : 0); col.push(own ? base[m] * own : base[m] * tone * k * (e ? env + e[m] : lit ? env : 1)); col2.push(e ? base[m] * tone * k * e[m + 3] : 0); }
      }
      const o = n[ax] > 0 ? [0, 1, 2, 3] : [0, 3, 2, 1], q = o.map(i => shades[i]), f = o.map(i => first + i); if (q[0] + q[2] >= q[1] + q[3]) idx.push(f[0], f[1], f[2], f[0], f[2], f[3]); else idx.push(f[1], f[2], f[3], f[1], f[3], f[0]);
    }
  }
  return { position: new Float32Array(pos), normal: new Float32Array(nor), color: new Float32Array(col), color2: L.some(l => l.group) ? new Float32Array(col2) : null, index: new Uint32Array(idx) };
}
export function geometry(THREE, m) { const o = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color', 'color2']) if (m[k]) o.setAttribute(k, new THREE.BufferAttribute(m[k], 3)); o.setIndex(new THREE.BufferAttribute(m.index, 1)); return o; }
// A material for a baked room in which the lights of group 1 can change: const m = flicker(THREE); m.userData.fire.value = .8
export function flicker(THREE) { const fire = { value: 1 }, m = new THREE.MeshBasicMaterial({ vertexColors: true }); m.userData.fire = fire; m.onBeforeCompile = s => { s.uniforms.uFire = fire; s.vertexShader = 'attribute vec3 color2; uniform float uFire;\n' + s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb += color2 * uFire;'); }; return m; }
