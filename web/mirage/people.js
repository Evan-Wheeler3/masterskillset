// Soldiers: one shared skeleton, clothes chosen per person, and smooth blending between moves.
import * as THREE from './lib/three.module.min.js';
import { fit } from './look.js';
import { geometry, merge, pack, picture } from './assets.js';

const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), S = 1 / 32767;
export class Cast {
  async load() {
    [this.j, this.weave, this.weaveN] = await Promise.all([pack('people'), picture('burlap_c.webp'), picture('cloth_n.webp', { srgb: false })]); const j = this.j; this.names = j.bones.map(b => b[0]); this.parts = {}; this.rigid = {};
    for (const k in j.parts) this.parts[k] = geometry(j.parts[k], j.bin); for (const k in j.rigid) this.rigid[k] = geometry(j.rigid[k], j.bin);
    this.clips = {}; const B = j.bones.length; for (const k in j.clips) { const c = j.clips[k]; this.clips[k] = { ...c, name: k, q: new Int16Array(j.bin, c.q, c.n * B * 4), p: new Float32Array(j.bin, c.p, c.n * 3), len: (c.n - 1) / j.fps }; }
    const x = { key: 'cloth', vp: 'attribute vec4 tint; attribute float ao; varying vec4 vT; varying vec3 vR, vRn; varying float vAo;', vb: 'vT = tint; vR = position; vRn = normal; vAo = ao;', open: 'vAo',
      fp: `varying vec4 vT; varying vec3 vR, vRn; varying float vAo; uniform sampler2D uWv, uWn; float hs(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); } float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(hs(i), hs(i + vec3(1, 0, 0)), f.x), mix(hs(i + vec3(0, 1, 0)), hs(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hs(i + vec3(0, 0, 1)), hs(i + vec3(1, 0, 1)), f.x), mix(hs(i + vec3(0, 1, 1)), hs(i + 1.), f.x), f.y), f.z); } vec2 uvR;`,
      map: `{ vec3 dye = diffuse; vec3 a = abs(vRn); uvR = (a.x > a.y && a.x > a.z ? vR.zy : a.z > a.y ? vR.xy : vR.xz) * 9.; vec3 c = vT.rgb * vT.rgb; float wv = dot(texture2D(uWv, uvR * 1.3).rgb, vec3(.8)); float isC = step(.02, vT.a);
        if (vT.a > .02) { vec3 p = vR * vec3(13., 9., 13.); float n = n3(p + n3(p * 2.1) * 1.6), m = n3(p * 1.4 + 31.), k = n3(p * 3.1 + 7.); vec3 b = c * 1.05; b = mix(b, vec3(.17, .115, .066), smoothstep(.55, .60, n) * .85 * vT.a); b = mix(b, vec3(.36, .275, .17), smoothstep(.56, .60, m) * .8 * vT.a); b = mix(b, vec3(.09, .075, .045), smoothstep(.70, .74, k * .6 + n * .45) * .75 * vT.a); c = b; }
        c = mix(c, vec3(.13, .085, .05), smoothstep(.135, .125, vR.y)); c *= .62 + wv * .85; float dust = smoothstep(.55, .0, vR.y) * .5 + n3(vR * 7.) * .16; c = mix(c, vec3(.42, .31, .20) * (.7 + wv * .5), dust); diffuseColor.rgb = c * dye; }`,
      normal: '{ vec3 d = texture2D(uWn, uvR * 2.).xyz * 2. - 1.; normal = normalize(normal + (d.x * dFdx(-vViewPosition) / max(length(dFdx(vViewPosition)), 1e-6) + d.y * dFdy(-vViewPosition) / max(length(dFdy(vViewPosition)), 1e-6)) * .22); }', uniforms: { uWv: { value: this.weave }, uWn: { value: this.weaveN } } };
    this.mat = fit(new THREE.MeshStandardMaterial({ roughness: .93 }), x);
    this.mats = { guard: 0xffffff, officer: 0xb8b0a4, guide: 0xa9c4d8, you: 0xb9aa95 }; for (const k in this.mats) { const c = this.mats[k]; this.mats[k] = fit(new THREE.MeshStandardMaterial({ roughness: .93, color: c }), x); }
    this.hard = fit(new THREE.MeshStandardMaterial({ roughness: .5, metalness: .25 }), { key: 'hard', vp: 'attribute vec4 tint; varying vec4 vT;', vb: 'vT = tint;', fp: 'varying vec4 vT;', map: 'diffuseColor.rgb = vT.rgb * vT.rgb * 1.6 + .006;' });
    this.merged = {};
  }
  outfit(list) { const k = list.join(); return this.merged[k] ??= merge(list.map(n => this.parts[n])); }
  actor(list, item, kind) { return new Actor(this, list, item, this.mats?.[kind] || this.mat); }
  /** The same clothes with fewer triangles, for people further off. Points that share a small cell become one. */
  coarse(geo, cell) { const p = geo.attributes.position, ix = geo.index.array, map = new Map(), to = new Uint32Array(p.count), out = []; const w = geo.attributes.skinIndex; for (let i = 0; i < p.count; i++) { const k = Math.round(p.getX(i) / cell) + ',' + Math.round(p.getY(i) / cell) + ',' + Math.round(p.getZ(i) / cell) + ',' + (geo.attributes.normal.getX(i) > 0 ? 1 : 0) + (geo.attributes.normal.getZ(i) > 0 ? 1 : 0); if (!map.has(k)) map.set(k, i); to[i] = map.get(k); } for (let i = 0; i < ix.length; i += 3) { const a = to[ix[i]], b = to[ix[i + 1]], c = to[ix[i + 2]]; if (a !== b && b !== c && a !== c) out.push(a, b, c); } const g = new THREE.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(new THREE.BufferAttribute(new Uint32Array(out), 1)); return g; }
  levels(list) { const k = list.join(); return (this.lods ??= {})[k] ??= [this.outfit(list), this.coarse(this.outfit(list), .017), this.coarse(this.outfit(list), .034)]; }
}
export class Actor {
  constructor(cast, list, item, mat) {
    this.cast = cast; this.root = new THREE.Group(); const j = cast.j; this.bones = j.bones.map(b => { const o = new THREE.Bone(); o.name = b[0]; return o; }); this.B = Object.fromEntries(j.bones.map((b, i) => [b[0], this.bones[i]]));
    j.bones.forEach((b, i) => { const p = b[1]; if (p < 0) { this.root.add(this.bones[i]); this.bones[i].position.set(b[2], b[3], b[4]); } else { this.bones[p].add(this.bones[i]); const a = j.bones[p]; this.bones[i].position.set(b[2] - a[2], b[3] - a[3], b[4] - a[4]); } });
    this.skel = new THREE.Skeleton(this.bones, j.bones.map(b => new THREE.Matrix4().makeTranslation(-b[2], -b[3], -b[4]))); this.list = list; this.mesh = this.skin(cast.outfit(list), mat);
    this.hand = new THREE.Group(); this.hand.matrixAutoUpdate = false; this.hand.matrix.fromArray(j.rifleInHand); this.B.hand_r.add(this.hand); if (item) this.give(item);
    this.a = null; this.b = null; this.mix = 1; this.fade = .2; this.rate = 1; this.add = {}; this.q = this.bones.map(() => new THREE.Quaternion()); this.p = new THREE.Vector3(); this.play('idle', 0);
  }
  skin(geo, mat) { const m = new THREE.SkinnedMesh(geo, mat); m.bind(this.skel, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; this.root.add(m); return m; }
  /** Choose how finely to draw this person, from how far away they look. */
  detail(d) { const k = d < 9 ? 0 : d < 26 ? 1 : 2; if (k !== this.lod) { this.lod = k; this.mesh.geometry = this.cast.levels(this.list)[k]; } }
  give(n) { this.item?.removeFromParent(); this.hand.matrix.fromArray(this.cast.j[n === 'binocs' ? 'binocsInHand' : 'rifleInHand']); if (!n) return; this.item = new THREE.Mesh(this.cast.rigid[n], this.cast.hard); this.item.castShadow = true; this.hand.add(this.item); }
  play(name, fade = .22, rate = 1, at = null) { this.rate = rate; if (this.a?.c.name === name) return; const c = this.cast.clips[name]; if (!c) throw new Error('No move called ' + name); this.b = this.a; this.a = { c, t: at ?? (c.loop && this.b?.c.speed && c.speed ? this.b.t / this.b.c.len * c.len : 0) }; this.mix = fade > 0 && this.b ? 0 : 1; this.fade = fade; }
  get done() { return this.a.t >= this.a.c.len - 1e-3; }
  sample(s, i, out) { const c = s.c, B = this.bones.length, f = s.t * this.cast.j.fps, a = Math.min(c.n - 1, f | 0), b = Math.min(c.n - 1, a + 1), k = f - a, A = (a * B + i) * 4, C = (b * B + i) * 4, q = c.q; let d = 0; for (let e = 0; e < 4; e++) d += q[A + e] * q[C + e]; const g = d < 0 ? -1 : 1; return out.set((q[A] * (1 - k) + g * q[C] * k) * S, (q[A + 1] * (1 - k) + g * q[C + 1] * k) * S, (q[A + 2] * (1 - k) + g * q[C + 2] * k) * S, (q[A + 3] * (1 - k) + g * q[C + 3] * k) * S).normalize(); }
  pel(s, o) { const c = s.c, f = s.t * this.cast.j.fps, a = Math.min(c.n - 1, f | 0), b = Math.min(c.n - 1, a + 1), k = f - a; return [0, 1, 2].map(e => c.p[a * 3 + e] * (1 - k) + c.p[b * 3 + e] * k); }
  update(dt) {
    for (const s of [this.a, this.b]) if (s) { s.t += dt * this.rate; const L = s.c.len; s.t = s.c.loop ? ((s.t % L) + L) % L : Math.min(L, s.t); } if (this.mix < 1) { this.mix = Math.min(1, this.mix + dt / this.fade); if (this.mix >= 1) this.b = null; } const k = this.mix * this.mix * (3 - 2 * this.mix);
    for (let i = 0; i < this.bones.length; i++) { this.sample(this.a, i, q0); if (this.b) { this.sample(this.b, i, q1); q0.slerp(q1, 1 - k); } const x = this.add[this.cast.names[i]]; if (x) q0.premultiply(x); this.bones[i].quaternion.copy(q0); }
    const p = this.pel(this.a), r = this.b && this.pel(this.b); this.bones[0].position.set(...(r ? p.map((v, i) => v * k + r[i] * (1 - k)) : p));
  }
  where(bone, out = new THREE.Vector3()) { return this.B[bone].getWorldPosition(out); }
}
