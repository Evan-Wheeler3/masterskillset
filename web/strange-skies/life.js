// Animals. Every world with air grows its own: something that grazes in herds, something small that hops, and something that flies.
import * as THREE from 'three';
import { Rng, hash, clamp, mix } from './rng.js';
import { Shape } from './shapes.js';
import { speciesOf, toDir } from './planets.js';
import { creatureMaterial, creatureShade } from './shaders.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), still = { range: () => 0 }, FAR = 620, MOST = 90;
const dark = (c, k) => c.map(v => v * k), eye = [.012, .012, .02];

// `give` tells the shader what a corner belongs to: 0 body, 1 to 2 a leg and where in the step it is, 2.5 neck and head, 3.5 a wing
const BODY = {
  herd(s, r, c) {
    const six = r.next() < .35, fat = r.range(.20, .32), long = r.range(.44, .62), neck = r.range(.18, .62), hump = r.range(-.04, .14), stripe = r.next() < .5, B = .74, seg = [[-long, .5, .02], [-long * .55, .95, hump * .4], [0, 1, hump], [long * .55, .92, hump * .3], [long, .45, .03]].map(([z, w, y]) => Array.from({ length: 8 }, (_, i) => { const a = i / 8 * 6.283; return [Math.cos(a) * fat * w, B + y + Math.sin(a) * fat * w * .95, z]; }));
    s.loft(seg, (i, j) => j > 4 ? c.belly : stripe && (i + j) % 2 === 0 ? c.mark : c.skin); s.cap(seg[0], c.skin).cap(seg[4], c.skin); for (let i = 0; i < 5; i++) if (hump > .03) s.crystal([0, B + hump * .8 + fat * .85, -long * .5 + i * long * .26], [0, 1, .35], .05, r.range(.10, .20), c.horn, .1, 4);
    const pair = six ? [-.72, 0, .72] : [-.66, .66]; pair.forEach((z, i) => { for (const k of [1, -1]) { const g = 1 + ((i + (k > 0 ? 1 : 0)) % 2 ? .5 : .02); s.tube([[k * fat * .72, B - .02, z * long], [k * fat * .82, .36, z * long + .03], [k * fat * .78, .03, z * long]], [.085, .05, .035], 5, (n) => n ? dark(c.skin, .7) : c.skin, 0, g); s.blob([k * fat * .78, .03, z * long - .02], [.055, .035, .065], 0, 0, still, dark(c.skin, .3), 0, g); } });
    const N = [[0, B + .06, -long * .9], [0, B + .10 + neck * .6, -long - .10], [0, B + .14 + neck, -long - .20]], h = N[2]; s.tube(N, [.11, .075, .065], 6, (i) => i ? c.skin : c.mark, 0, 2.5); s.blob([h[0], h[1] + .03, h[2] - .10], [.085, .08, .16], 1, .04, r, y => y > h[1] ? c.skin : c.belly, 0, 2.5); for (const k of [1, -1]) { s.blob([k * .075, h[1] + .06, h[2] - .12], .022, 0, 0, still, eye, 0, 2.5); const q = r.s % 3; if (q === 0) s.tube([[k * .05, h[1] + .09, h[2]], [k * .16, h[1] + .22, h[2] + .02], [k * .13, h[1] + .36, h[2] - .06]], [.022, .016, .004], 4, c.horn, .15, 2.5); else if (q === 1) s.tri([k * .05, h[1] + .08, h[2] + .02], [k * .22, h[1] + .17, h[2] + .06], [k * .08, h[1] + .02, h[2] + .08], c.mark, 0, 2.5); else s.crystal([k * .04, h[1] + .08, h[2] - .04], [k * .5, 1, .3], .025, .2, c.horn, .35, 4, 2.5); }
    s.tube([[0, B + .06, long * .95], [0, B - .12, long + .16], [0, B - .3, long + .20]], [.05, .03, .012], 4, c.mark);
  },
  hopper(s, r, c) {
    const round = r.range(.26, .36), ears = r.int(1, 3); s.blob([0, .46, .04], [round, round * .92, round * 1.25], 1, .05, r, y => y > .5 ? c.skin : y > .34 ? c.mark : c.belly); for (const k of [1, -1]) { s.blob([k * round * .8, .28, .18], [.10, .17, .19], 0, 0, still, dark(c.skin, .8), 0, 1.02); s.blob([k * round * .85, .05, .05], [.07, .05, .22], 0, 0, still, c.belly, 0, 1.02); s.blob([k * .12, .10, -.26], [.045, .10, .06], 0, 0, still, c.belly, 0, 1.4); s.blob([k * round * .55, .60, -round * .95], .058, 0, 0, still, [.9, .9, .85]); s.blob([k * round * .60, .60, -round * 1.04], .036, 0, 0, still, eye); }
    for (let i = 0; i < ears; i++) { const x = (i - (ears - 1) / 2) * .17; s.tube([[x, .70, -.06], [x * 1.7, .96, .04], [x * 2.1, 1.12, .14]], [.045, .032, .02], 4, c.skin); s.blob([x * 2.1, 1.14, .15], .055, 0, 0, still, c.horn, .55); } s.blob([0, .48, round * 1.25 + .06], [.09, .09, .12], 0, .1, r, c.horn, .2);
  },
  flyer(s, r, c) {
    const wide = r.range(.75, 1.15), tail = r.range(.35, .8); s.loft([[-.46, .02], [-.28, .09], [0, .13], [.30, .07], [.5, .02]].map(([z, w]) => Array.from({ length: 6 }, (_, i) => { const a = i / 6 * 6.283; return [Math.cos(a) * w, Math.sin(a) * w * .8, z]; })), (i, j) => j > 3 ? c.belly : c.skin); for (const k of [1, -1]) { const g = q => Math.abs(q[0]) > .1 ? 3.5 : 0; s.tri([k * .08, .03, -.16], [k * wide * .5, .05, -.24], [k * .08, .02, .22], c.skin, 0, g).tri([k * wide * .5, .05, -.24], [k * wide * .45, .03, .20], [k * .08, .02, .22], c.mark, 0, g).tri([k * wide * .5, .05, -.24], [k * wide, .05, .12], [k * wide * .45, .03, .20], c.horn, .12, g); s.blob([k * .055, .04, -.36], .02, 0, 0, still, eye); } s.tri([0, .02, .40], [-.16, .02, .5 + tail], [.16, .02, .5 + tail], c.mark).tri([0, .03, .42], [0, .26, .62], [0, .02, .60], c.horn);
  },
};
export class Life {
  constructor(land) {
    this.land = land; const w = this.w = land.w; this.cells = new Map(); this.kinds = speciesOf(w).map(k => { const s = new Shape(); BODY[k.body](s, new Rng(k.seed), k.c); const g = s.geometry(true); for (const n of ['at', 'info', 'act']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); } const m = new THREE.Mesh(g, creatureMaterial(land.u, FAR, k.body)); m.userData.shade = creatureShade(land.u, FAR, k.body); m.frustumCulled = false; m.visible = false; land.root.add(m); return { ...k, m }; }); this.all = [];
  }
  spawn(n) { // the same animals always live in the same place
    const w = this.w, out = [], step = 2 / 2 ** n.l; this.kinds.forEach((k, i) => { const r = new Rng(hash(w.seed, 900 + i, n.f, n.i, n.j)); if (r.next() > [.62, .7, .6][i]) return; const cx = r.range(.2, .8), cy = r.range(.2, .8), many = i === 0 ? r.int(3, 7) : i === 1 ? r.int(4, 8) : r.int(5, 11); for (let q = 0; q < many; q++) { const d = toDir(n.f, -1 + (n.i + cx + r.range(-.09, .09)) * step, -1 + (n.j + cy + r.range(-.09, .09)) * step, [0, 0, 0]), h = w.height(...d); if (k.body !== 'flyer' && (h < 3 || w.normal(d, 5).slope > .5)) continue; const up = V(...d), f = V(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).cross(up).normalize(); out.push({ k, up, f, h, home: up.clone(), size: k.size * r.range(.75, 1.15) * (q && r.next() < .2 ? .55 : 1), v: 0, want: 0, t: r.range(0, 5), ph: r.range(0, 6), amp: 0, low: 0, turn: 0, fly: r.range(24, 60), ring: r.range(25, 70), spin: r.next() < .5 ? 1 : -1, r }); } }); return out;
  }
  update(dt, cells, me, ship, time) { // me and ship: places counted from the middle of the world; ship is null unless it is flying low
    const w = this.w, seen = new Set(); let born = 0; for (const [t, n, d] of cells) if (t === 'far' && d < 420) { seen.add(n.key); if (!this.cells.has(n.key) && born < 1) { this.cells.set(n.key, { list: this.spawn(n), n }); born++; } } for (const [k, c] of this.cells) if (!seen.has(k) && this.land.far(c.n) > 800) this.cells.delete(k);
    const n = this.kinds.map(() => 0); this.all = []; const cam = this.land.cam;
    for (const { list } of this.cells.values()) for (const a of list) {
      const k = a.k, i = this.kinds.indexOf(k), R = w.R; let x = a.up.x * (R + a.h), y = a.up.y * (R + a.h), z = a.up.z * (R + a.h); const far = Math.hypot(x - cam[0], y - cam[1], z - cam[2]); if (far > FAR) continue;
      if (k.body === 'flyer') { const e = time * k.speed / a.ring * a.spin + a.ph, u = V(.31, .77, .55).cross(a.home).normalize(), s = u.clone().cross(a.home); if (a.base === undefined) a.base = Math.max(0, a.h); a.up.copy(a.home).multiplyScalar(R).addScaledVector(u, Math.cos(e) * a.ring).addScaledVector(s, Math.sin(e) * a.ring).normalize(); a.f.copy(u).multiplyScalar(-Math.sin(e) * a.spin).addScaledVector(s, Math.cos(e) * a.spin).normalize(); a.h = a.base + a.fly + Math.sin(time * .4 + a.ph) * 6; a.amp = clamp(.55 + Math.sin(time * .31 + a.ph * 2) * .9, .12, 1); a.ph2 = (a.ph2 || 0) + dt * (5 + 5 * a.amp) / Math.sqrt(a.size); }
      else {
        let scare = null; const shy = k.body === 'hopper' ? 11 : 7; if (me && Math.hypot(x - me.x, y - me.y, z - me.z) < shy) scare = me; else if (ship && Math.hypot(x - ship.x, y - ship.y, z - ship.z) < 70) scare = ship; if (scare) { a.f.set(x - scare.x, y - scare.y, z - scare.z); a.want = k.speed * (k.body === 'herd' ? 3.6 : 2.6); a.t = 2.5; a.low = 0; a.turn = 0; a.scared = true; }
        else if ((a.t -= dt) < 0) { a.scared = false; const rest = a.r.next() < .55; a.want = rest ? 0 : k.speed; a.t = a.r.range(2.5, 8); a.graze = rest && a.r.next() < .75; a.turn = rest ? 0 : a.r.range(-.35, .35); if (a.up.distanceTo(a.home) * R > 90) { a.f.copy(a.home).sub(a.up); a.turn = 0; } }
        if (a.turn) a.f.applyAxisAngle(a.up, a.turn * dt); a.f.addScaledVector(a.up, -a.f.dot(a.up)).normalize(); a.v += (a.want - a.v) * (1 - Math.exp(-dt * 3)); if (a.v > .05) { const d = a.up.clone().multiplyScalar(R).addScaledVector(a.f, a.v * dt).normalize(), h = w.height(d.x, d.y, d.z); if (h < 1.5 || h - a.h > a.v * dt * 1.3 + .05) { a.f.applyAxisAngle(a.up, 1.9 * (a.spin)); a.turn = 0; } else { a.up.copy(d); a.h = h; } }
        a.amp += (clamp(a.v / k.speed * .8) - a.amp) * (1 - Math.exp(-dt * 6)); a.low += ((a.graze && !a.scared && a.v < .3 ? 1 : 0) - a.low) * (1 - Math.exp(-dt * 2)); a.ph2 = (a.ph2 || a.ph) + dt * (k.body === 'hopper' ? 9 : 2.6 + a.v * 2.4 / a.size);
      }
      x = a.up.x * (R + a.h); y = a.up.y * (R + a.h); z = a.up.z * (R + a.h); this.all.push([x, y, z, a.size, k, a]); const q = n[i]; if (q >= MOST) continue; n[i]++; const A = this.land.anchor || (this.land.anchor = cam.map(Math.round)), g = k.m.geometry.attributes; g.at.array.set([x - A[0], y - A[1], z - A[2], a.size], q * 4); g.info.array.set([a.f.x, a.f.y, a.f.z, a.ph], q * 4); g.act.array.set([a.ph2 % 6283, a.amp, a.low, 0], q * 4);
    }
    this.kinds.forEach((k, i) => { k.m.visible = n[i] > 0; k.m.geometry.instanceCount = n[i]; if (n[i]) { for (const c of ['at', 'info', 'act']) { const a = k.m.geometry.attributes[c]; a.clearUpdateRanges(); a.addUpdateRange(0, n[i] * 4); a.needsUpdate = true; } k.m.position.set(...this.land.anchor); k.m.updateMatrixWorld(); } });
  }
  dispose() { for (const k of this.kinds) { k.m.removeFromParent(); k.m.geometry.dispose(); k.m.material.dispose(); k.m.userData.shade.dispose(); } }
}
