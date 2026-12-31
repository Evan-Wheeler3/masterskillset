// The angler: walking, wading, paddling, the camera, and the rod in hand.
import * as THREE from 'three';
import * as World from './world.js';
import { mat } from './gfx.js';
import * as Assets from './assets.js';
import { GEAR } from './data.js';
import { clamp, mix, smooth } from './world.js';
const V = () => new THREE.Vector3(), damp = (a, b, k, dt) => mix(a, b, 1 - Math.exp(-k * dt)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export class Player {
  constructor(G) {
    this.G = G; const h = this.model = Assets.hero.scene; this.root = new THREE.Group(); h.scale.setScalar(.72); this.root.add(h); G.scene.add(this.root);
    h.traverse(o => { if (o.isMesh) { const map = o.material.map; map.anisotropy = 4; o.material = mat({ vertexColors: false, map }, { key: 'hero' }); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
    this.mix = new THREE.AnimationMixer(h); this.act = {}; for (const c of Assets.hero.animations) this.act[c.name] = this.mix.clipAction(c); this.now = null; this.play('Idle');
    this.hand = h.getObjectByName('handslotr') || h.getObjectByName('handslot.r'); this.head = h.getObjectByName('head'); this.chest = h.getObjectByName('chest'); this.handL = h.getObjectByName('handslotl') || h.getObjectByName('handslot.l');
    this.dress(); this.pos = V().set(World.HOME.x - 4, 0, World.HOME.z + 5); this.pos.y = World.height(this.pos.x, this.pos.z); this.vel = V(); this.yaw = -2.2; this.cam = { yaw: .75, pitch: .22, dist: 5.4, want: 5.4, pos: V(), look: V(), ready: false }; this.boat = null; this.decks = []; this.sit = null; this.step = 0;
    this.bend = V(); this.rodU = { uB: { value: V() }, uL: { value: 2.7 } }; this.rodMat = mat({ side: THREE.DoubleSide }, { key: 'rod', uniforms: this.rodU, vpars: 'uniform vec3 uB;uniform float uL;', vert: '{float t=clamp(position.y/uL,0.,1.);t*=t;transformed+=uB*t;}' }); this.rodDir = V().set(0, 1, 0); this.setRod();
  }
  dress() {
    // A straw hat with a ribbon and two flies stuck in it
    const pts = [[.0, .50], [.24, .49], [.36, .43], [.41, .30], [.44, .165], [.455, .06], [.62, .03], [.80, -.05], [.83, -.08], [.80, -.075], [.6, .0], [.44, .02]].map(p => new THREE.Vector2(p[0], p[1])), g = new THREE.LatheGeometry(pts, 18).toNonIndexed(), P = g.attributes.position, c = new Float32Array(P.count * 3), r = World.rng(2);
    for (let i = 0; i < P.count; i += 3) { const ys = [P.getY(i), P.getY(i + 1), P.getY(i + 2)], q = Math.max(...[0, 1, 2].map(k => Math.hypot(P.getX(i + k), P.getZ(i + k)))), v = .85 + r() * .25, rib = Math.min(...ys) > .05 && Math.max(...ys) < .17 && q < .5; for (let k = 0; k < 3; k++) c.set(rib ? [.55 * v, .09 * v, .06 * v] : [.72 * v, .47 * v, .17 * v], (i + k) * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals();
    this.hat = new THREE.Mesh(g, mat({ side: THREE.DoubleSide, flatShading: true })); this.hat.castShadow = true; this.hat.position.set(0, .82, -.02); this.hat.rotation.x = -.07; this.hat.scale.set(1.12, 1.05, 1.12); this.head?.add(this.hat);
    this.pack = Assets.mesh('backpack'); this.pack.scale.setScalar(1.15); this.pack.position.set(0, -.36, -.5); this.pack.rotation.y = Math.PI; this.chest?.add(this.pack);
  }
  setRod() { if (this.rod) this.G.scene.remove(this.rod); const t = GEAR.rod.tiers[this.G.S.gear.rod]; this.rod = new THREE.Mesh(Assets.geo(t.prop), this.rodMat); this.rod.castShadow = true; this.rod.frustumCulled = false; this.rodU.uL.value = Assets.size(t.prop)[1]; this.G.scene.add(this.rod); }
  play(n, o = {}) { const a = this.act[n]; if (!a || this.now === a && !o.once) return; a.reset(); a.setLoop(o.once ? THREE.LoopOnce : THREE.LoopRepeat); a.clampWhenFinished = true; a.timeScale = o.speed ?? 1; a.fadeIn(o.fade ?? .22).play(); this.now?.fadeOut(o.fade ?? .22); this.now = a; }
  ground(x, z, y) { let g = World.height(x, z); for (const d of this.decks) { const dx = x - d.x, dz = z - d.z, c = Math.cos(d.a), s = Math.sin(d.a), u = dx * c + dz * s, v = -dx * s + dz * c; if (Math.abs(u) < d.len / 2 && Math.abs(v) < d.w / 2) { const h = d.y + (d.arch || 0) * (1 - (u / d.len * 2) ** 2); if (y > h - .75 && h > g) g = h; } } return g; }
  onDeck() { return this.pos.y > World.height(this.pos.x, this.pos.z) + .25; }
  blocked(x, z, y) {
    const g = this.ground(x, z, y), wet = World.level(x, z) - g; if (wet > GEAR.waders.tiers[this.G.S.gear.waders].v && wet > World.level(this.pos.x, this.pos.z) - this.pos.y) return 'deep'; if (Math.abs(x) > 632 || z < -632 || z > 600) return true; if (g - y > .55) return true;
    const k = World.height(x, z) >= g - .05 && World.slope(x, z) > 1.25 && g > y ? true : false; return k; }
  update(dt, inp) {
    const G = this.G, c = this.cam, fishing = G.fishing, run = inp.run && !fishing.busy; c.yaw -= inp.lx; c.pitch = clamp(c.pitch + inp.ly, -.5, 1.25); c.want = clamp(c.want + inp.zoom, 2.4, 11);
    let mx = inp.mx, mz = inp.mz; const m = Math.min(1, Math.hypot(mx, mz)), free = !fishing.locked && !this.hold && !G.ui.open; if (this.sit && m > .3) { this.sit = null; }
    if (this.boat) this.paddle(dt, free ? mx : 0, free ? mz : 0);
    else if (!this.sit) {
      const a = Math.atan2(-mx, -mz) + c.yaw, sp = (run ? 6.6 : 3.5) * m * (G.buff('quick') ? 1.25 : 1) * (free ? 1 : 0) * (fishing.busy ? .45 : 1), wet = clamp((World.level(this.pos.x, this.pos.z) - this.pos.y) / 1.2), slow = 1 - wet * .55;
      this.vel.x = damp(this.vel.x, -Math.sin(a) * sp * slow * (m ? 1 : 0), 11, dt); this.vel.z = damp(this.vel.z, -Math.cos(a) * sp * slow * (m ? 1 : 0), 11, dt);
      let x = this.pos.x + this.vel.x * dt, z = this.pos.z + this.vel.z * dt; for (const t of G.near(x, z)) { const d = Math.hypot(x - t[0], z - t[1]), q = t[2] + .32; if (d < q && d > 1e-4 && (t[3] === undefined || this.pos.y < t[3])) { x = t[0] + (x - t[0]) / d * q; z = t[1] + (z - t[1]) / d * q; } }
      let b = this.blocked(x, z, this.pos.y); if (b) { if (b === 'deep' && m) G.hint('deep', 'Too deep to wade. Better waders, a dock or a canoe would help.'); if (!this.blocked(x, this.pos.z, this.pos.y)) z = this.pos.z; else if (!this.blocked(this.pos.x, z, this.pos.y)) x = this.pos.x; else { x = this.pos.x; z = this.pos.z; } }
      this.pos.x = x; this.pos.z = z; const g = this.ground(x, z, this.pos.y + .1); this.pos.y = g > this.pos.y ? damp(this.pos.y, g, 18, dt) : damp(this.pos.y, g, 12, dt);
      const v = Math.hypot(this.vel.x, this.vel.z); if (v > .4 && !fishing.busy) this.yaw += wrap(Math.atan2(this.vel.x, this.vel.z) - this.yaw) * (1 - Math.exp(-11 * dt));
      if (fishing.busy) this.yaw += wrap(fishing.facing - this.yaw) * (1 - Math.exp(-8 * dt));
      if (!this.hold && !fishing.pose) this.play(v > 4.8 ? 'Running_A' : v > .35 ? 'Walking_A' : 'Idle'); if (this.now === this.act.Walking_A) this.now.timeScale = clamp(v / 2.1, .6, 1.8); if (this.now === this.act.Running_A) this.now.timeScale = clamp(v / 6, .8, 1.3);
      this.step += v * dt; if (this.step > (v > 4.8 ? 2.1 : 1.35)) { this.step = 0; const w = World.level(x, z) - this.pos.y; if (w > .06) { G.audio.play('splash', .12 + w * .15, 1.3 + Math.random() * .4); G.water.ring(x, z, .8); } else G.audio.play('step', this.onDeck() ? .22 : .13, (this.onDeck() ? .7 : .95) + Math.random() * .25); }
    } else { this.play(this.sit.floor ? 'Sit_Floor_Idle' : 'Sit_Chair_Idle'); this.pos.set(this.sit.x, this.sit.y, this.sit.z); this.yaw = this.sit.a; this.vel.set(0, 0, 0); }
    this.root.position.copy(this.pos); this.root.rotation.y = this.yaw; if (this.boat) this.root.position.y += Math.sin(G.time * 1.3) * .02; this.mix.update(dt); this.root.updateMatrixWorld(true); this.updateRod(dt); this.updateCam(dt);
  }
  paddle(dt, mx, mz) {
    const b = this.boat, G = this.G; if (!G.fishing.busy) { b.v += -mz * dt * 3.2; b.w += -mx * dt * 2.1 * (mz > .1 ? -1 : 1); } b.v *= Math.exp(-dt * .75); b.w *= Math.exp(-dt * 2.4); b.a += b.w * dt; const f = World.flow(b.x, b.z), nx = b.x + (Math.sin(b.a) * b.v + f[0] * .55 * (G.fishing.busy ? .3 : 1)) * dt, nz = b.z + (Math.cos(b.a) * b.v + f[1] * .55 * (G.fishing.busy ? .3 : 1)) * dt; const ok = (x, z) => World.depth(x, z) > .32 && World.shore(x, z) < .5 && z < 600 && !G.near(x, z).some(t => Math.hypot(t[0] - x, t[1] - z) < t[2] + .5 && World.height(t[0], t[1]) + t[2] > World.level(x, z));
    if (ok(nx, nz)) { b.x = nx; b.z = nz; } else if (ok(nx, b.z)) { b.x = nx; b.v *= .96; } else if (ok(b.x, nz)) { b.z = nz; b.v *= .96; } else b.v *= -.25;
    const y = World.level(b.x, b.z); b.m.position.set(b.x, y - .24 + Math.sin(G.time * 1.3) * .02, b.z); b.m.rotation.set(Math.sin(G.time * .9) * .015, b.a, Math.sin(G.time * 1.1) * .025 - b.w * .06); this.pos.set(b.x - Math.sin(b.a) * .5, y - .07, b.z - Math.cos(b.a) * .5); this.yaw = G.fishing.busy ? this.yaw + wrap(G.fishing.facing - this.yaw) * (1 - Math.exp(-6 * dt)) : b.a; if (!G.fishing.pose) this.play('Sit_Floor_Idle');
    b.t = (b.t || 0) + Math.abs(b.v) * dt; if (b.t > 1.7) { b.t = 0; G.audio.play('splash', .13, .8 + Math.random() * .2); G.water.ring(b.x + Math.cos(b.a) * .6, b.z - Math.sin(b.a) * .6, 1); }
  }
  updateRod(dt) {
    const f = this.G.fishing, hp = this.hand.getWorldPosition(V()), fw = V().set(Math.sin(this.yaw), 0, Math.cos(this.yaw)), rt = V().set(-fw.z, 0, fw.x); this.rod.visible = !this.hold && !this.G.camp?.placing && !this.sit; let d = V();
    if (f.rodPose) d.copy(fw).multiplyScalar(Math.cos(f.rodPose.pitch)).addScaledVector(rt, f.rodPose.side).add(V().set(0, Math.sin(f.rodPose.pitch), 0)); else d.copy(fw).multiplyScalar(this.boat ? .9 : .5).addScaledVector(rt, .18).add(V().set(0, .85, 0));
    d.normalize(); this.rodDir.lerp(d, 1 - Math.exp(-(f.rodPose ? 26 : 9) * dt)).normalize(); this.rod.position.copy(hp).addScaledVector(this.rodDir, -.32); this.rod.quaternion.setFromUnitVectors(V().set(0, 1, 0), this.rodDir); const L = this.rodU.uL.value;
    const pull = f.pull ? V().copy(f.pull).applyQuaternion(this.rod.quaternion.clone().invert()) : V(); pull.y = -Math.min(L * .4, pull.length() ** 2 / L * .55); this.bend.lerp(pull, 1 - Math.exp(-14 * dt)); this.rodU.uB.value.copy(this.bend); this.tip = V().set(0, L, 0).add(this.bend).applyQuaternion(this.rod.quaternion).add(this.rod.position);
  }
  updateCam(dt) {
    const c = this.cam, f = this.G.fishing, fw = V().set(Math.sin(c.yaw) * Math.cos(c.pitch), Math.sin(c.pitch), Math.cos(c.yaw) * Math.cos(c.pitch)); let dist = c.want, tgt = V().copy(this.pos); tgt.y += this.sit || this.boat ? 1.05 : 1.35; const rt = V().set(Math.cos(c.yaw), 0, -Math.sin(c.yaw)); tgt.addScaledVector(rt, f.busy ? .62 : .28);
    if (this.hold) { const a = this.yaw + .35; dist = 2.5; fw.set(Math.sin(a), .13, Math.cos(a)); tgt.copy(this.pos); tgt.y += .98; tgt.addScaledVector(V().set(Math.cos(a), 0, -Math.sin(a)), innerWidth > 760 ? .55 : 0); if (innerWidth <= 760) { tgt.y -= .55; dist = 3.4; } }
    else if (f.focus) { const v = V().copy(f.focus).sub(tgt), k = Math.min(2.6, v.length() * .2); tgt.addScaledVector(v.normalize(), k); dist = c.want + k * .8 + .6; }
    if (!c.ready) { c.look.copy(tgt); c.d = dist; c.ready = true; } const k = this.hold ? 5 : 13; c.look.lerp(tgt, 1 - Math.exp(-k * dt)); c.d = damp(c.d, dist, 6, dt); let d = c.d; const clear = q => { const x = c.look.x + fw.x * q, y = c.look.y + fw.y * q, z = c.look.z + fw.z * q; return y > World.surface(x, z) + .28; }; for (let q = .8; q <= c.d + .01; q += .35) if (!clear(q)) { d = Math.max(.9, q - .4); break; } c.s = d < (c.s ?? d) ? damp(c.s, d, 24, dt) : damp(c.s ?? d, d, 4, dt);
    const cam = this.G.cam, p = V().copy(c.look).addScaledVector(fw, c.s); p.y = Math.max(p.y, World.surface(p.x, p.z) + .3); this.model.visible = c.s > 1.15 || !!this.hold; if (this.hold) { c.hp = c.hp ? c.hp.lerp(p, 1 - Math.exp(-5 * dt)) : V().copy(cam.position); cam.position.copy(c.hp); } else { c.hp = null; cam.position.copy(p); } cam.lookAt(c.look); cam.updateMatrixWorld();
  }
}
