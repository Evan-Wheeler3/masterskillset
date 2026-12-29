// Things that stand on a world because of a job or the story: singing stones, crashed ships, lost pilots, Ilo's ship.
import * as THREE from 'three';
import { Shape, ring, plant } from './shapes.js';
import { shipMaterial, plainShade } from './shaders.js';
import { buildExplorer } from './walk.js';
import { buildShip, tidyPlan, hex } from './ship.js';
import { tidyHero, palette, LOOKS } from './hero.js';
import { frame, cross } from './planets.js';
import { Rng, seedOf } from './rng.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
function stone(big) { const s = new Shape(), C = hex('#20222b'), D = hex('#3a3d4a'), G = hex('#8ff0ff'), sq = (w, y, t = 0, cx = 0) => ring([cx, y, 0], w, 4, .785 + t); for (let i = 0; i < 3; i++) { const w = 7.6 - i * 1.5, y = i * .32 - .9; s.loft([ring([0, y, 0], w, 12), ring([0, y + (i ? .32 : 1.22), 0], w - .1, 12)], (a, j) => j % 2 ? D : hex('#454957')).cap(ring([0, y + (i ? .32 : 1.22), 0], w - .1, 12), D); }
  const H = big ? 15 : 9, T = [sq(1.7, .3), sq(1.45, H * .55, .22), sq(1.05, H * .93, .42), sq(.2, H, .5)]; s.loft(T, (i, j) => j % 2 ? C : hex('#2b2e3a'), 0, .5); for (let k = 0; k < 4; k++) for (let i = 0; i < (big ? 13 : 8); i++) { const y = 1.5 + i * .82, t = y / (H * .93) * .42, a = .785 + t + k * 1.5708 + .785, r = 1.21 - y / H * .42, w = .16 + ((i * 7 + k * 3) % 5) * .09, n = [Math.cos(-a) * r, y, Math.sin(-a) * r], u = [Math.sin(a), 0, Math.cos(a)]; s.quad([n[0] - u[0] * w, y, n[2] - u[2] * w], [n[0] + u[0] * w, y, n[2] + u[2] * w], [n[0] + u[0] * w, y + .22, n[2] + u[2] * w], [n[0] - u[0] * w, y + .22, n[2] - u[2] * w], G, .9); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; s.crystal([Math.cos(a) * 5.6, -.2, Math.sin(a) * 5.6], [0, 1, 0], .32, 1.5, G, .5, 5); } return s.geometry(); }
export class Sites {
  constructor(scene, u) { this.scene = scene; this.mat = shipMaterial(u); this.mat.uniforms.uBurn.value = .35; this.shade = plainShade(); this.live = new Map(); this.stand = { pace: 0, beat: 0, ground: true, swim: false, pitch: 0 }; }
  add(g) { const m = new THREE.Mesh(g, this.mat); m.userData.shade = this.shade; m.frustumCulled = false; this.scene.add(m); return m; }
  // list: [{ id, kind: 'stone' | 'last' | 'wreck', w: world, d: direction, who, gone }]
  sync(list) {
    for (const [id, o] of this.live) if (!list.some(q => q.id === id)) { for (const m of o.parts) { m.removeFromParent(); m.free?.(); m.geometry?.dispose(); } this.live.delete(id); }
    for (const q of list) { const old = this.live.get(q.id); if (old) { old.gone = q.gone; continue; } const o = { ...q, parts: [] }; if (q.kind === 'stone' || q.kind === 'last') { o.parts.push(this.add(stone(q.kind === 'last'))); if (q.kind === 'last') { const h = buildShip(tidyPlan({ parts: { nose: 'dart', wing: 'swept' }, paint: { hull: '#1f7a5c', stripe: '#f5d547', dark: '#2b3038', metal: '#8d949c', glass: '#16354a', glow: '#ffd45c' } })), b = this.add(h.body), g = this.add(h.gear); o.ship = [b, g, h.leg]; o.parts.push(b, g); } }
      else { const r = new Rng(seedOf(q.who || q.id)), s = plant('wreck', q.w.look, r.int(1, 1e6)), h = tidyHero({ helmet: r.pick(Object.keys(LOOKS.helmet.of)), suit: r.pick(['plain', 'scarf', 'coat']), paint: { hull: r.pick(['#f0a32f', '#e9e4d6', '#2a9d9a', '#7d1f3a']), stripe: r.pick(['#2f6fd0', '#e2542b', '#f5d547']) } }); for (let i = 1; i < s.g.length; i += 2) s.g[i] = 0; for (let i = 0; i < s.g.length; i += 2) s.g[i] = .2; o.parts.push(this.add(s.geometry())); o.pilot = buildExplorer(this.mat, this.shade, palette(h.paint), h); this.scene.add(o.pilot); o.parts.push(o.pilot); } this.live.set(q.id, o); }
  }
  at(o, x = 0, z = 0, y = 0) { const w = o.w, [X, Z] = frame(o.d), r = o.d.map((v, i) => v * w.R + X[i] * x + Z[i] * z), l = Math.hypot(...r), d = r.map(v => v / l), h = w.floor(...d) + y; return V(...d.map(v => v * (w.R + h))); }
  // where you stand to use it, counted from the middle of the world
  spot(o) { return o.kind === 'wreck' ? this.at(o, 5.6, 5.2) : this.at(o, 0, 4.4, .5); }
  near(w, r) { let b = null; for (const o of this.live.values()) { if (o.w !== w || o.gone) continue; const d = this.spot(o).distanceTo(r); if (!b || d < b.d) b = { o, d }; } return b; }
  blocks(w, r) { const out = []; for (const o of this.live.values()) if (o.w === w && this.at(o).distanceTo(r) < 60) { if (o.kind === 'wreck') out.push([...this.at(o).toArray(), 5, 6]); else out.push([...this.at(o).toArray(), 1.9, 12]); } return out; }
  update(dt, w, off, S, time, foot) {
    const W0 = V(w.x, w.y, w.z).add(off), m = new THREE.Matrix4(); for (const o of this.live.values()) { const here = o.w === w; for (const p of o.parts) p.visible = here; if (!here) continue; const [X, Z] = frame(o.d), q = new THREE.Quaternion().setFromRotationMatrix(m.makeBasis(V(...X), V(...o.d), V(...cross(X, o.d)))), c = (o.base ||= this.at(o)).clone().add(W0), far = c.length(); if (far > 60000) { for (const p of o.parts) p.visible = false; continue; } o.parts[0].position.copy(c); o.parts[0].quaternion.copy(q);
      if (o.kind === 'wreck') { o.parts[0].scale.setScalar(7.5); if (o.pilot) { o.pilot.visible = !o.gone && far < 500; o.pilot.position.copy(this.at(o, 4.4, 4.0)).add(W0); const f = foot ? foot.r.clone().sub(this.at(o, 4.4, 4)).addScaledVector(V(...o.d), 0) : V(...X), u = V(...o.d); f.addScaledVector(u, -f.dot(u)).normalize(); const x = u.clone().cross(f.clone().negate()).normalize(); o.pilot.quaternion.setFromRotationMatrix(m.makeBasis(x, u, f.clone().negate())); o.pilot.pose(this.stand, dt, Math.sin(time * 1.4) > .2); } } else if (o.ship) for (let i = 0; i < 2; i++) { const p = o.parts[1 + i]; p.position.copy(this.at(o, 17, 6, o.ship[2])).add(W0); p.quaternion.copy(q); }
      if (!o.gone) { const up = V(...o.d), a = c.clone().addScaledVector(up, o.kind === 'wreck' ? 4 : 9), k = Math.min(1, far / 160), col = o.kind === 'wreck' ? [1, .35, .2] : [.45, .9, 1], n = 1.1 + far * .0016; S.add(a, a.clone().addScaledVector(up, 900), col, (.9 + .3 * Math.sin(time * 2)) * (.15 + k), n, n * .3); if (o.kind !== 'wreck') for (let i = 0; i < 5; i++) { const t = (time * .25 + i * .2) % 1, z = 2.4 + t * 3, h = c.clone().addScaledVector(up, 1 + t * 11), A = time * .6 + i * 1.257, x = V(...X).multiplyScalar(Math.cos(A) * z).addScaledVector(V(...Z), Math.sin(A) * z); if (far < 400) S.add(h.clone().add(x), h.clone().add(x).addScaledVector(up, .5), col, 3 * (1 - t), .06, .01); } } }
  }
}
