// The stage for Zebra Mode's cutscenes: actors, cameras, speech bubbles, falling things, smoke and the big score at the start.
// A scene is a generator in cuts.js. It says what happens in order, and yields the seconds to wait. Everything runs on the scene's own clock, so fast forward is only a faster clock.
// Places are in metres from the foot of the basket: x to the right as the camera sees it, y up from the ground, z toward the camera.
import * as THREE from 'three';
import { Golfer } from './people.js';
import { rng } from './hole.js';
import { trunk } from './stand.js';
import * as sound from './sound.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), D = Math.PI / 180;
export const ease = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }, spring = k => k >= 1 ? 1 : 1 - Math.exp(-6 * k) * Math.cos(k * 13);
export const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .8, envMapIntensity: .9, ...o });
export function mesh(geo, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(geo, typeof m === 'string' ? mat(m) : m); o.position.set(x, y, z); return o; }
export function paint(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

// Smoke, sparks, stink: soft round dots, each with its own color, size and life
class Puffs {
  constructor(n = 900) {
    this.n = n; this.i = 0; this.p = Array.from({ length: n }, () => null); const g = this.geo = new THREE.BufferGeometry(); this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 4); this.size = new Float32Array(n); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('tint', new THREE.BufferAttribute(this.col, 4)); g.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { tall: { value: 800 } }, vertexShader: 'attribute vec4 tint;attribute float size;uniform float tall;varying vec4 c;void main(){c=tint;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=size*tall*projectionMatrix[1][1]*.5/max(.1,-p.z);}', fragmentShader: 'varying vec4 c;void main(){float d=length(gl_PointCoord-.5)*2.;if(c.a>1.5){if(d>1.)discard;vec2 q=gl_PointCoord-vec2(.36,.34);gl_FragColor=vec4(d>.74?c.rgb*.28:c.rgb+.5*(1.-smoothstep(.06,.14,length(q))),1.);return;}gl_FragColor=vec4(c.rgb,c.a*(1.-smoothstep(.55,1.,d)));if(gl_FragColor.a<.01)discard;}' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6;
  }
  add(o) { this.p[this.i] = o; this.i = (this.i + 1) % this.n; }
  tick(dt, tall) { this.mesh.material.uniforms.tall.value = tall; for (let i = 0; i < this.n; i++) { const o = this.p[i]; if (!o) { this.size[i] = 0; this.col[i * 4 + 3] = 0; continue; } o.t += dt; if (o.t > o.life) { this.p[i] = null; this.size[i] = 0; continue; } const k = o.t / o.life; o.v.y -= o.g * dt; o.v.multiplyScalar(Math.exp(-o.drag * dt)); o.p.addScaledVector(o.v, dt); if (o.p.y < o.floor) { o.p.y = o.floor; if (o.wet) { o.wet(o); this.p[i] = null; this.size[i] = 0; continue; } o.v.y *= -.35; o.v.x *= .7; o.v.z *= .7; } this.pos.set([o.p.x, o.p.y, o.p.z], i * 3); this.col.set([o.c.r, o.c.g, o.c.b, o.crisp ? 2 : o.a * Math.min(1, k * 8) * (1 - k ** 2)], i * 4); this.size[i] = o.s * (1 + (o.grow - 1) * k) * (o.crisp ? Math.min(1, (1 - k) * 5) : 1); } for (const a of ['position', 'tint', 'size']) this.geo.attributes[a].needsUpdate = true; }
}

const LETTER = { ace: ['ACE!', 'gold'], albatross: ['ALBATROSS!', 'gold'], eagle: ['EAGLE!', 'gold'], birdie: ['BIRDIE!', 'birdie'], bogey: ['BOGEY', 'bogey'], double: ['DOUBLE BOGEY', 'fire'], triple: ['TRIPLE BOGEY', 'fire'], worse: ['', 'fire'] };
export function scoreOf(d, one) { const k = one ? 'ace' : d <= -3 ? 'albatross' : d === -2 ? 'eagle' : d === -1 ? 'birdie' : d === 1 ? 'bogey' : d === 2 ? 'double' : d === 3 ? 'triple' : 'worse'; return { kind: LETTER[k][1], text: LETTER[k][0] || `+${d}`, bad: d > 0 && !one, over: d }; }

export class Stage {
  // set: { scene, world, hole }. star: the player it is about. cast: the others. layer: the element that words go into
  constructor({ scene, world, hole, star, cast, seed, layer, score, calm, act, done }) {
    Object.assign(this, { scene, world, hole, layer, score, calm, done }); this.rand = rng(seed); this.rand(); this.t = 0; this.tasks = []; this.root = new THREE.Group(); scene.add(this.root); this.crew = []; this.words = []; this.flying = []; this.quake = 0; this.e = V(0, 1.6, 5); this.l = V(0, 1, 0); this.fov = 40; this.view = null; this.over = false; this.saved = { m: null }; this.junk = []; this.caps = []; this.snaps = []; this.before = [];
    this.front = this.pickFront(); this.puffs = new Puffs(); scene.add(this.puffs.mesh); this.dark = 0; this.basket = world.basket; this.saved = { p: this.basket.position.clone(), q: this.basket.quaternion.clone(), s: this.basket.scale.clone(), v: this.basket.visible };
    this.star = this.actor(star, .95, .55); this.others = cast.map((p, i) => this.actor(p, [-2.1, 2.6, -2.9, 3.3, -1.3][i], [-.5, -.7, -1.3, -1.4, -1.9][i])); this.big = document.createElement('div'); this.big.className = `score ${score.kind}`; const who = document.createElement('span'); who.className = 'whose'; who.textContent = star.name; this.letters = score.text.split(' ').map(w => { const row = document.createElement('div'); row.className = 'word'; row.style.setProperty('--n', Math.max(5, w.length)); const o = [...w].map(c => { const b = document.createElement('b'); b.textContent = c; b.dataset.c = c; row.append(b); return b; }); this.big.append(row); return o; }).flat(); this.big.append(who); this.who = who; this.big.setAttribute('aria-label', `${star.name}: ${score.text}`); layer.replaceChildren(this.big);
    this.frame([.45, 1.5, 6.4], [.45, 1.25, 0], { w: 3.2, h: 3.6 }); const self = this; this.go(function* () { yield* self.intro(); yield* act(self); yield .25; self.over = true; });
  }
  // The side of the basket with the fewest trees and the flattest ground
  pickFront() { const h = this.hole, pin = h.pin; let best = 0, least = 1e9; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, fx = Math.sin(a), fz = Math.cos(a); let bad = 0; for (let z = -2; z <= 8; z += 1) for (let x = -3; x <= 3; x += 1) { const u = pin.x + fz * x + fx * z, v = pin.z - fx * x + fz * z; bad += Math.abs(h.height(u, v) - pin.y) * (z < 4 ? .5 : .25); if (h.out(u, v)) bad += .4; for (const t of h.wood.near(u, v)) { const b = trunk(t, h.height(u, v) + 1); if (b && Math.hypot(u - b[0], v - b[1]) < .6) bad += z > .5 ? 6 : 1.5; } } if (bad < least) { least = bad; best = a; } } return best; }
  // From stage places to the park, and which way to face
  at(x, y, z) { const s = Math.sin(this.front), c = Math.cos(this.front), p = this.hole.pin, u = p.x + c * x + s * z, v = p.z - s * x + c * z; return V(u, this.ground(u, v) + y, v); }
  ground(x, z) { return this.hole.height(x, z); }
  toward(dx, dz) { const s = Math.sin(this.front), c = Math.cos(this.front); return Math.atan2(c * dx + s * dz, -(-s * dx + c * dz)); }
  spin(o, turn = 0) { o.rotation.order = 'YXZ'; o.rotation.y = this.front + turn; return o; }
  put(o, x, y, z, turn) { o.position.copy(this.at(x, y, z)); if (turn !== undefined) this.spin(o, turn); if (!o.parent) this.root.add(o); return o; }
  actor(p, x, z, dx = 0, dz = 1) { const g = new Golfer(p.look, true); g.soft = true; g.who = p; this.scene.add(g.root); this.crew.push(g); this.stand(g, x, z, dx, dz); return g; }
  stand(g, x, z, dx, dz) { g.then = undefined; const p = this.at(x, 0, z); g.place(p.x, p.z, dx === undefined ? undefined : this.toward(dx, dz)); g.sx = x; g.sz = z; }
  turnTo(g, dx, dz) { g.then = this.toward(dx, dz); if (g.mode === 'act') g.face = g.then; }
  walk(g, x, z, pace = 1.5, dx, dz) { const p = this.at(x, 0, z); g.go(p.x, p.z, dx === undefined ? undefined : this.toward(dx, dz), pace); }
  // Tasks
  go(f) { this.tasks.push({ it: f.call(this, this), at: this.t }); }
  *tween(long, f) { const t0 = this.t; for (;;) { const k = Math.min(1, (this.t - t0) / long); f(k); if (k >= 1) return; yield 0; } }
  // Cameras. w and h: how many metres must fit in the picture where it is looking, on any screen
  frame(e, l, { w = 3, h = 2.4, over = 0 } = {}) { const to = { e: V(...e), l: V(...l), w, h }; this.view = over && this.view ? { from: this.now(), to, t: this.t, over } : { from: to, to, t: this.t, over: 0 }; }
  now() { const { from, to, t, over } = this.view, k = over ? ease((this.t - t) / over) : 1; const z = this.calm ? 1 : 1 - .055 * ease((this.t - t - over) / 3.2); return { e: from.e.clone().lerp(to.e, k), l: from.l.clone().lerp(to.l, k), w: (from.w + (to.w - from.w) * k) * z, h: (from.h + (to.h - from.h) * k) * z }; }   // each shot creeps in a little, so none stands dead still
  // Words over someone's head, or over a thing
  say(who, text, long = 2, { up, cls = '' } = {}) { const b = document.createElement('div'); b.className = `bubble ${cls}`; b.textContent = text; this.layer.append(b); const w = { b, who, end: this.t + long, from: this.t, up: up ?? (who.root ? 2.12 * who.root.scale.y : who.up ?? .3) }; for (const o of this.words) if (o.who === who) o.end = 0; this.words.push(w); return w; }
  sfx(name, o) { sound.synth(name, o); } play(name, v) { sound.play(name, v); }
  puff({ at, n = 12, color = '#fff', speed = 1, up = 1, size = .2, life = 1, g = 0, drag = 1.5, grow = 2, a = .8, wide = .1, floor }) { const colors = [].concat(color).map(c => new THREE.Color(c)); for (let i = 0; i < n; i++) { const r = () => this.rand() - .5, p = at.clone().add(V(r() * wide * 2, r() * wide, r() * wide * 2)); this.puffs.add({ p, v: V(r() * 2 * speed, up * (.5 + this.rand()), r() * 2 * speed), t: 0, life: life * (.7 + this.rand() * .6), g, drag, grow, a, s: size * (.6 + this.rand() * .8), c: colors[Math.floor(this.rand() * colors.length)], floor: floor ?? -1e9 }); } }
  shake(n) { if (!this.calm) this.quake = Math.max(this.quake, n); }
  // Paper that flutters down: money, confetti, feathers
  flutter(map, n, { w = .16, h = .07, x = 0, z = 0, wide = 2.6, top = 4.5, spread = 3, colors, fall = 1.25 } = {}) {
    const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: .8 }), n); im.frustumCulled = false; this.root.add(im); const it = Array.from({ length: n }, () => { const a = (this.rand() - .5) * 2 * wide + x, b = (this.rand() - .5) * 2 * wide + z, p = this.at(a, 0, b); return { p: V(p.x, p.y + top + this.rand() * spread, p.z), floor: p.y + .012 + this.rand() * .02, r: this.rand() * 6, s: 2 + this.rand() * 4, q: this.rand() * 6 }; }), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), one = V(1, 1, 1); if (colors) it.forEach((_, i) => im.setColorAt(i, new THREE.Color(colors[i % colors.length])));
    this.flying.push(dt => { it.forEach((o, i) => { const air = o.p.y > o.floor; if (air) { o.q += dt * o.s; o.p.y = Math.max(o.floor, o.p.y - dt * fall * (1 + .5 * Math.sin(o.q))); o.p.x += Math.sin(o.q * .7 + o.r) * dt * .5; o.p.z += Math.cos(o.q * .6 + o.r) * dt * .4; } E.set(air ? Math.sin(o.q) * 1.2 - 1.57 : -1.57, 0, o.r + (air ? o.q * .3 : 0), 'YXZ'); im.setMatrixAt(i, M.compose(o.p, Q.setFromEuler(E), one)); }); im.instanceMatrix.needsUpdate = true; }); return im;
  }
  // A soft patch of shade that follows something, so it sits on the ground
  shade(o, rx, rz = rx, a = .42) { SHADE ||= paint(64, 64, k => { const g = k.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, 'rgba(4,16,10,1)'); g.addColorStop(.6, 'rgba(4,16,10,.65)'); g.addColorStop(1, 'rgba(4,16,10,0)'); k.fillStyle = g; k.fillRect(0, 0, 64, 64); }); const m = new THREE.Mesh(new THREE.PlaneGeometry(rx * 2, rz * 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: SHADE, transparent: true, depthWrite: false, opacity: a, toneMapped: false, fog: false })); this.root.add(m); m.renderOrder = 2; this.flying.push(() => { const y = this.ground(o.position.x, o.position.z); m.visible = o.visible && !!o.parent; m.position.set(o.position.x, y + .03, o.position.z); m.rotation.y = o.rotation.y; m.material.opacity = a * clamp(1.2 - (o.position.y - y) * .3, .1, 1); }); return m; }

  // The score, huge, one letter after another
  *intro() {
    const { kind, bad, over } = this.score, L = this.letters, n = L.length, gap = Math.min(.11, .75 / n), good = !bad, hold = 1.15 + gap * n; this.star.act(good ? 'cheer' : 'down'); for (const o of this.others) o.act(good ? 'cheer' : 'laugh'); if (good) this.star.say_ = 'grin'; else this.star.say_ = 'frown';
    this.frame(good ? [-1.2, 1.1, 5.2] : [2.4, 2.6, 6], [.6, 1.2, 0], { w: 3, h: 3.6 }); this.frame([.5, 1.35, 4.8], [.6, 1.3, 0], { w: 2.6, h: 3.2, over: hold + .4 });
    if (kind === 'gold') { this.sfx('fanfare'); this.go(function* (s) { for (let i = 0; i < 7; i++) { const p = s.at(s.rand() * 5 - 2.5, 3 + s.rand() * 1.6, -2 - s.rand() * 2), c = ['#ffd23f', '#ff5a7a', '#5ad1ff', '#8dff6a', '#c58bff'][i % 5]; for (let j = 0; j < 34; j++) { const a = s.rand() * 6.28, b = Math.acos(2 * s.rand() - 1), v = 2.6 + s.rand(); s.puffs.add({ p: p.clone(), v: V(Math.sin(b) * Math.cos(a) * v, Math.cos(b) * v, Math.sin(b) * Math.sin(a) * v), t: 0, life: 1.1, g: 1.6, drag: 1.6, grow: .4, a: 1, s: .13, c: new THREE.Color(c), floor: -1e9 }); } s.sfx('pop'); yield .24; } }); }
    else if (kind === 'birdie') { this.sfx('chirp'); this.flutter(null, 46, { w: .13, h: .04, wide: 2.4, top: 1.8, spread: 2.4, fall: .8, colors: ['#5ad1ff', '#ffffff', '#ffd23f'] }); } else this.sfx(kind === 'fire' ? 'doom' : 'womp');
    this.go(function* (s) { for (let i = 0; i < n; i++) { if (kind !== 'birdie') { s.shake(kind === 'bogey' ? .05 : .1); s.sfx('thud', { v: kind === 'bogey' ? .5 : .8 }); } else s.sfx('pop', { rate: 1 + i * .09 }); yield gap; } });
    const t0 = this.t, more = bad ? Math.min(1.25, 1 + Math.max(0, over - 2) * .05) : 1; this.big.classList.add('on');
    for (;;) {
      const t = this.t - t0, out = ease((t - hold) / .28); L.forEach((b, i) => {
        const k = (t - i * gap) / (kind === 'birdie' ? .5 : .24), q = clamp(k, 0, 1), sway = Math.sin(t * 7 + i * .8); let x = 0, y = 0, r = 0, z = 1; if (kind === 'birdie') { const p = 1 - spring(k); x = -p * 60; y = -Math.sin(q * 3.1) * 40 * p + sway * 4 * q; r = p * -50 + sway * 3 * q; z = .4 + .6 * spring(k); }
        else { const e = q * q; z = 1 + (1 - e) * (kind === 'bogey' ? 1.4 : 3.4); y = (1 - e) * (kind === 'bogey' ? -190 : -50); r = kind === 'bogey' ? (i % 2 ? 5 : -4) * q : 0; if (kind === 'gold' && k > 1) { y += sway * 3; z *= 1 + Math.max(0, .18 - (k - 1) * .2); } if (kind === 'fire') { x += (this.rand() - .5) * 5 * q; y += (this.rand() - .5) * 5 * q; }
          if (kind === 'bogey' && i === n - 2 && t > gap * n + .4) { const f = t - gap * n - .4; r += Math.min(118, f * 330) + (f < .5 ? Math.sin(f * 30) * 6 : 0); y += f * f * 700; if (!this.fell) { this.fell = true; this.sfx('squeak'); } } }
        b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${r.toFixed(1)}deg) scale(${(z * more).toFixed(3)})`; b.style.opacity = clamp(k * 4, 0, 1) * (1 - out);
      }); const w = clamp((t - gap * n - .05) / .2, 0, 1); this.who.style.opacity = w * (1 - out); this.who.style.transform = `translateY(${(1 - w) * 26}px)`; if (t > hold + .28) break; yield 0;
    }
    this.big.remove(); for (const o of this.others) o.mode = 'stand'; this.star.mode = 'stand'; this.star.say_ = undefined;
  }

  tick(dt, W, H) {
    const n = Math.max(1, Math.ceil(dt / .034)), h = dt / n; for (let i = 0; i < n && !this.over; i++) { this.t += h; for (let j = 0; j < this.tasks.length; j++) { const k = this.tasks[j]; let left = 40; while (k && !k.end && k.at <= this.t && left--) { let r; try { r = k.it.next(); } catch (x) { console.error(x); this.over = true; k.end = true; break; } if (r.done) k.end = true; else { if (!r.value) { k.at = this.t + 1e-6; break; } k.at += r.value; } } } this.tasks = this.tasks.filter(k => !k.end); for (const f of this.before) f(h); this.flap(); this.level ||= (x, z) => this.ground(x, z); for (const g of this.crew) g.tick(h, this.level); for (const f of this.flying) f(h); this.puffs.tick(h, H * Math.min(2, devicePixelRatio || 1)); this.quake *= Math.exp(-h * 5); }
    const v = this.now(), aspect = W / H, e = this.at(v.e.x, v.e.y, v.e.z), l = this.at(v.l.x, v.l.y, v.l.z); e.y = Math.max(e.y, this.ground(e.x, e.z) + .12); const d = e.distanceTo(l); this.fov = clamp(2 * Math.atan(Math.max(v.h / 2, v.w / 2 / aspect) / d) / D, 8, 85); if (this.quake > .002) { const s = this.quake; e.x += Math.sin(this.t * 71) * s; e.y += Math.sin(this.t * 83) * s; l.x += Math.sin(this.t * 67) * s; l.y += Math.cos(this.t * 77) * s; } this.e.copy(e); this.l.copy(l);
    if (this.over && !this.told) { this.told = true; this.done(); }
  }
  // Whoever has a speech bubble moves their mouth. Captions and washes of color run on the scene's clock
  flap() { this.eyesOn(); for (const g of this.crew) { const w = this.words.find(w => w.who === g && this.t < w.end && !/huge/.test(w.b.className)); if (w) { if (!g.flaps) { g.flaps = true; g.mood_ = g.say_; } g.say_ = ['talk', 'oh', 'talk2', g.mood_ || 'calm', 'talk2', 'talk'][Math.floor(this.t * 10) % 6]; } else if (g.flaps) { g.flaps = false; g.say_ = g.mood_; } } for (const w of this.words) if (w.who.lips) w.who.lips.scale.y = this.t < w.end - .1 ? .6 + .5 * Math.abs(Math.sin(this.t * 14)) : 1; this.caps = this.caps.filter(c => this.t < c.end || (c.b.remove(), false)); const w = this.wash_; if (w && w.long) { const k = clamp((this.t - w.t) / w.long, 0, 1); w.a = w.from + (w.to - w.from) * k; w.d.style.opacity = w.a; } }
  // Everyone looks at whoever is talking: with the head if they are just standing there, else with the eyes
  eyesOn() { const w = this.words.findLast(w => this.t < w.end && w.who), t = w && (w.who.root ? w.who.root.position : w.who.position); for (const g of this.crew) { if (!g.root.visible) continue; const to = g.eyes_ || (w && w.who !== g ? t : null); if (!to || Math.hypot(to.x - g.at.x, to.z - g.at.z) > 12) { g.peek = null; if (g.auto) { g.watch = null; g.auto = false; } continue; } const d = (Math.atan2(to.x - g.at.x, -(to.z - g.at.z)) - g.face - (g.gaze || 0) * D) / D, a = ((d + 540) % 360 + 360) % 360 - 180; g.peek = [clamp(a, -38, 38), 0]; if (!g.watch || g.auto) { g.auto = true; g.watch = V(to.x, g.root.position.y + 1.6, to.z); } } }
  after(canvas) { for (const f of this.snaps.splice(0)) f(canvas); }
  // Bubbles follow whoever is talking. Called once the camera is in place
  label(cam, W, H) { const p = V(); this.words = this.words.filter(w => { if (this.t > w.end) { w.b.remove(); return false; } if (w.who.root) p.copy(w.who.root.position).add(V(0, w.up + w.who.now.lift - (.948 - w.who.now.hy) * 1.05, 0)); else p.copy(w.who.position).add(V(0, w.up, 0)); p.project(cam); const k = spring((this.t - w.from) / .4), half = w.b.offsetWidth / 2 + 8, x = clamp((p.x * .5 + .5) * W, half, W - half), y = clamp((-p.y * .5 + .5) * H, w.b.offsetHeight + 16, H - 90); w.b.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%) scale(${k.toFixed(3)})`; return true; }); }
  end() { for (const g of this.crew) g.gone(); this.scene.remove(this.root, this.puffs.mesh); const free = o => { o.geometry?.dispose(); for (const m of [].concat(o.material || [])) { m.map?.dispose(); m.dispose(); } o.dispose?.(); }; this.root.traverse(free); for (const o of this.junk) o.traverse(free); SHADE = null; free(this.puffs.mesh); const b = this.basket, s = this.saved; b.position.copy(s.p); b.quaternion.copy(s.q); b.scale.copy(s.s); b.visible = s.v; this.layer.replaceChildren(); }
}
let SHADE = null;
