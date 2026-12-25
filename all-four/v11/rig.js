// A jointed fighter. The body is a model bound to thirteen bones; every bending stance is a pose in the table below,
// so the player and the masters move the same way whoever they look like.
import { THREE, V, G, clamp, mix } from './core.js';
import { dress, uniforms as U } from './world.js';
import { toon, ink } from './art.js';
import { models } from './skins.js';

const TREE = [['hip'], ['ch', 'hip'], ['hd', 'ch'], ['aL', 'ch'], ['eL', 'aL'], ['hL', 'eL'], ['aR', 'ch'], ['eR', 'aR'], ['hR', 'eR'], ['lL', 'hip'], ['kL', 'lL'], ['lR', 'hip'], ['kR', 'lR']];
/** Builds the bones at the model's own joints. The models stand with arms straight out, so the arm bones are bound turned a quarter. */
function skeleton(j) {
  const J = {}, d = (a, b) => V(j[a][0] - j[b][0], j[a][1] - j[b][1], j[a][2] - j[b][2]);
  for (const [n, p] of TREE) { const b = J[n] = new THREE.Bone(); b.name = n; if (!p) { b.position.set(0, j.hip[1], j.hip[2]); continue; } const o = d(n, p), s = n.at(-1); if (n[0] === 'e' || n[0] === 'h' && n !== 'hd') b.position.set(0, -Math.hypot(o.x, o.y), o.z); else b.position.copy(o); if (n[0] === 'a') b.rotation.z = s === 'L' ? Math.PI / 2 : -Math.PI / 2; J[p].add(b); }
  J.hip.updateMatrixWorld(true); return J;
}
// Poses: hip drop, hip turn [x,y,z], chest [x,y,z], arms [shoulder x, out, twist, elbow], legs [forward, out, knee]
export const POSE = {
  idle: { h: .03, hp: [0, .25, 0], ch: [.03, .1, 0], L: [-.55, .25, 0, -1.15], R: [-.25, .28, 0, -1], l: [-.2, .1, .25], r: [.16, .14, .3] },
  fall: { h: 0, hp: [.1, 0, 0], ch: [.05, 0, 0], L: [-.5, 1.4, 0, -.5], R: [-.5, 1.4, 0, -.5], l: [-.75, .1, 1.1], r: [.1, .1, .75] },
  glide: { h: 0, hp: [1.15, 0, 0], ch: [-.2, 0, 0], L: [.2, 1.5, 0, -.1], R: [.2, 1.5, 0, -.1], l: [.15, .08, .15], r: [.25, .08, .4] },
  surf: { h: .3, hp: [.12, 1.05, 0], ch: [.1, -.25, 0], L: [-.9, 1.15, 0, -.4], R: [.3, 1.2, 0, -.6], l: [-.6, .5, 1], r: [-.35, .55, .95] },
  jet: { h: 0, hp: [1.05, 0, 0], ch: [-.25, 0, 0], L: [.45, .32, 0, -.08], R: [.45, .32, 0, -.08], l: [.1, .06, .12], r: [.2, .06, .3] },
  ball: { h: .28, hp: [.15, 0, 0], ch: [.1, 0, 0], L: [-.7, .9, 0, -.7], R: [-.7, .9, 0, -.7], l: [-1.15, .55, 1.9], r: [-1.15, .55, 1.9] },
  wind: { h: .3, hp: [.14, .4, 0], ch: [.12, .35, 0], L: [-.75, .3, -.5, -1.7], R: [.55, .3, 0, -2], l: [-.75, .4, 1], r: [.2, .5, .75] },
  hit: { h: .1, hp: [-.7, 0, 0], ch: [-.3, 0, 0], L: [-1.6, .7, 0, -.4], R: [-1.6, .7, 0, -.4], l: [-1, .2, .6], r: [-.6, .2, .4] },
  // Earth: low, square, heavy
  eHold: { h: .32, hp: [0, 0, 0], ch: [-.08, 0, 0], L: [-2.1, .25, 0, -.75], R: [-2.1, .25, 0, -.75], l: [-.75, .62, 1.15], r: [-.75, .62, 1.15] },
  eHit: { h: .34, hp: [.05, -.35, 0], ch: [.12, -.55, 0], L: [.35, .3, 0, -1.9], R: [-1.5, .05, 0, -.02], l: [-1.05, .42, 1.25], r: [.35, .45, .5] },
  eUp: { h: .1, hp: [0, 0, 0], ch: [-.22, 0, 0], L: [-2.75, .2, 0, -.35], R: [-2.75, .2, 0, -.35], l: [-.5, .55, .75], r: [-.5, .55, .75] },
  eDown: { h: .42, hp: [.25, 0, 0], ch: [.35, 0, 0], L: [-.9, .25, 0, -.2], R: [-.9, .25, 0, -.2], l: [-1, .6, 1.5], r: [-1, .6, 1.5] },
  // Water: long, circling
  wA: { h: .12, hp: [0, .5, 0], ch: [0, .45, .12], L: [-1.2, .9, 0, -.5], R: [-2.2, .9, 0, -.8], l: [-.45, .3, .5], r: [.3, .35, .45] },
  wB: { h: .16, hp: [.08, -.35, 0], ch: [.1, -.4, -.08], L: [-.6, 1.1, 0, -.6], R: [-1.55, .1, 0, -.15], l: [-.7, .25, .8], r: [.4, .3, .4] },
  wUp: { h: .22, hp: [.1, 0, 0], ch: [.2, 0, 0], L: [-1.25, .1, 0, -.1], R: [-1.25, .1, 0, -.1], l: [-.9, .3, 1], r: [.4, .3, .5] },
  // Fire: straight, sharp
  fA: { h: .15, hp: [.05, .4, 0], ch: [.08, .5, 0], L: [-1.55, .02, 0, 0], R: [.5, .25, 0, -1.8], l: [-.8, .15, .75], r: [.45, .2, .3] },
  fB: { h: .15, hp: [.05, -.4, 0], ch: [.08, -.5, 0], L: [.5, .25, 0, -1.8], R: [-1.55, .02, 0, 0], l: [.45, .2, .3], r: [-.8, .15, .75] },
  fBoth: { h: .22, hp: [.1, 0, 0], ch: [.12, 0, 0], L: [-1.5, -.1, 0, -.12], R: [-1.5, -.1, 0, -.12], l: [-.85, .3, .9], r: [.4, .35, .5] },
  fSky: { h: .08, hp: [0, .5, 0], ch: [-.1, .4, 0], L: [-2.8, .15, 0, -.1], R: [-.3, .9, 0, -.4], l: [-.4, .25, .4], r: [.25, .3, .3] },
  // Air: upright, spinning
  aA: { h: .05, hp: [0, .9, 0], ch: [0, .6, .1], L: [-1.45, .7, 0, -.25], R: [-1.2, .1, 0, -1.2], l: [-.5, .15, .4], r: [.2, .2, .35] },
  aB: { h: .05, hp: [0, -.9, 0], ch: [0, -.6, -.1], L: [-1.2, .1, 0, -1.2], R: [-1.45, .7, 0, -.25], l: [.2, .2, .35], r: [-.5, .15, .4] },
  aUp: { h: -.02, hp: [0, 0, 0], ch: [-.15, 0, 0], L: [-2.5, .75, 0, -.4], R: [-2.5, .75, 0, -.4], l: [-.15, .12, .1], r: [-.05, .12, .2] },
  all: { h: -.02, hp: [-.05, 0, 0], ch: [-.22, 0, 0], L: [-.5, 1.25, 0, -.3], R: [-.5, 1.25, 0, -.3], l: [.05, .1, .15], r: [-.3, .12, .75] },
  // Advanced styles
  spear: { h: .14, hp: [.05, -.5, 0], ch: [.1, -.5, 0], L: [-1.3, .1, 0, -.9], R: [-1.6, .02, 0, 0], l: [.45, .2, .3], r: [-.8, .15, .75] },
  slam: { h: .5, hp: [.35, 0, 0], ch: [.5, 0, 0], L: [-1.1, .5, 0, 0], R: [-1.1, .5, 0, 0], l: [-1.2, .65, 1.75], r: [-1.2, .65, 1.75] },
  zap: { h: .1, hp: [0, -.6, 0], ch: [0, -.55, 0], L: [.4, .7, 0, -.7], R: [-1.57, 0, 0, 0], l: [-.4, .3, .4], r: [.3, .35, .35] },
  cut: { h: .16, hp: [.1, .9, 0], ch: [.1, .7, .25], L: [-1.3, 1.35, 0, 0], R: [-1, .6, 0, -1.2], l: [-.6, .3, .7], r: [.4, .3, .4] },
  hold: { h: .04, hp: [0, 0, 0], ch: [-.1, 0, 0], L: [-1.7, .45, 0, -.5], R: [-1.7, .45, 0, -.5], l: [-.3, .2, .3], r: [.2, .2, .3] },
  fly: { h: 0, hp: [1.25, 0, 0], ch: [-.2, 0, 0], L: [-2.7, .1, 0, -.1], R: [.3, .25, 0, -.2], l: [.12, .05, .08], r: [.2, .05, .5] },
};
/** Cloth takes the element's colour; skin, hair and leather keep theirs. The edge of the body catches the element's light. */
function cloth(m, un) {
  const base = m.onBeforeCompile; m.onBeforeCompile = (s, r) => {
    base(s, r); Object.assign(s.uniforms, un); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vHd; varying vec3 vRp;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vRp=position; vHd=vec2(0.); for(int i=0;i<4;i++){ if(skinIndex[i]>1.5&&skinIndex[i]<2.5) vHd.x+=skinWeight[i]; if(skinIndex[i]>8.5) vHd.y+=skinWeight[i]; }');
    // The outfit is drawn over the model in its resting pose: robe, dark trousers and boots, belt, sash, wrist wraps and a crest on the back
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uEl; uniform vec4 uFit; uniform float uDye, uAura; varying vec2 vHd; varying vec3 vRp;\nfloat band(float x,float w){ return 1.-smoothstep(w*.8,w,abs(x)); }').replace('#include <map_fragment>', `#include <map_fragment>
 { vec3 q=diffuseColor.rgb; float L=dot(q,vec3(.3,.59,.11)), mx=max(q.r,max(q.g,q.b)), sk=smoothstep(.0,.05,q.r-q.g)*smoothstep(.0,.04,q.g-q.b)*smoothstep(.12,.3,mx), hd=smoothstep(.2,.6,vHd.x), ax=abs(vRp.x);
   float body=(1.-hd)*uDye, arm=smoothstep(uFit.z-.02,uFit.z+.02,ax), leg=smoothstep(.35,.65,vHd.y)*(1.-arm); vec3 robe=uEl*(.3+L*2.6), deep=mix(vec3(.05,.055,.09),uEl,.13)*(.6+L*1.7), trim=mix(vec3(.92,.80,.56),uEl,.12)*(.75+L*.6);
   vec3 c=mix(robe,deep,leg); c=mix(c,deep*.55,step(vRp.y,uFit.y*.62)*(1.-arm)); c=mix(c,trim,band(vRp.y-uFit.x-.06,.04)*(1.-arm)); c=mix(c,deep*1.25,band(vRp.y-uFit.x-.06,.013)*(1.-arm));
   float cy=mix(uFit.x,uFit.w,.62); c=mix(c,deep*1.3,band(vRp.x*.8+vRp.y-cy,.05)*step(.0,vRp.z)*(1.-arm)*(1.-leg)); float r=length(vec2(vRp.x,vRp.y-cy-.02)); if(vRp.z<0.) c=mix(c,trim,(band(r-.1,.018)+(1.-smoothstep(.04,.05,r)))*(1.-arm));
   float wr=smoothstep(uFit.z+.01,uFit.z+.03,ax); c=mix(c,trim*mix(.6,1.,step(.4,fract((ax-uFit.z)*22.))),wr); c=mix(c,trim,band(ax-uFit.z,.022));
   diffuseColor.rgb=mix(q*1.3,c,body*(1.-sk*.55*(1.-wr))); }`).replace('#include <opaque_fragment>', 'outgoingLight+=diffuseColor.rgb*.14+(uEl*.7+.25)*pow(1.-max(dot(normal,normalize(vViewPosition)),0.),2.6)*uAura;\n#include <opaque_fragment>');
  }; m.customProgramCacheKey = () => 'fighter'; return m;
}
export function makeRig(scene, pal) {
  const g = new THREE.Group(), un = { uEl: { value: new THREE.Color('#9dbb3c') }, uDye: { value: pal.dye ?? .92 }, uAura: { value: .4 }, uFit: { value: new THREE.Vector4() } }, trim = toon({ color: '#fff', side: THREE.DoubleSide }), eyes = new THREE.MeshBasicMaterial({ color: '#1a1210' }), white = new THREE.MeshBasicMaterial({ color: '#f3ece0' }); scene.add(g); let mesh, line;
  const sash = [-1, 1].map(s => { const n = 11, q = new THREE.BufferGeometry(), ix = []; q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); q.setIndex(ix); const o = new THREE.Mesh(q, trim); o.frustumCulled = false; o.castShadow = true; scene.add(o); return { s, m: o, p: Array.from({ length: n }, () => V()), o: Array.from({ length: n }, () => V()), init: false }; });
  const R = { g, eyes, sash, un, lh: V(), rh: V(), fl: V(), fr: V(), cur: clone(POSE.idle), ph: 0,
    /** Changes who this fighter looks like. */
    wear(name) { const M = models[name] || Object.values(models).find(m => m.r.j); if (!M || R.name === name) return; R.name = name; if (mesh) { g.remove(mesh, line); mesh.skeleton.dispose(); } const J = R.J = skeleton(M.r.j), j = M.r.j; R.H = j.hip[1]; un.uFit.value.set(j.hip[1], j.kL[1], (Math.abs(j.eL[0]) * .7 + Math.abs(j.hL[0]) * .3), j.hd[1]); R.leg = j.kL[1]; R.k = R.H / .95; R.mat ||= cloth(dress(toon({}), 4), un); R.mat.map = M.map; R.mat.needsUpdate = true;
      mesh = new THREE.SkinnedMesh(M.geo, R.mat); mesh.add(J.hip); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; g.add(mesh); mesh.updateMatrixWorld(true); const p = g.position.clone(), y = g.rotation.y; g.position.set(0, 0, 0); g.rotation.y = 0; g.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(TREE.map(b => J[b[0]]))); line = new THREE.SkinnedMesh(M.geo, ink); line.frustumCulled = false; g.add(line); line.bind(mesh.skeleton, mesh.bindMatrix); g.position.copy(p); g.rotation.y = y;
      if (name === 'warrior' || name === 'ranger') { const y = mix(j.hd[1], M.r.top, name === 'ranger' ? .3 : .35), face = new THREE.Mesh(M.geo); face.geometry.computeBoundingSphere(); for (const s of [-1, 1]) { const h = new THREE.Raycaster(V(s * .062, y, 1), V(0, 0, -1)).intersectObject(face)[0]; if (!h) continue; const w = new THREE.Mesh(eyeG, eyes), q = new THREE.Mesh(eyeG, white); w.position.set(s * .062, y - j.hd[1], h.point.z - j.hd[2]); w.scale.set(.42, .72, .22); q.scale.set(.32, .24, .3); q.position.set(.014, .02, .04); w.add(q); J.hd.add(w); } } },
    paint(t) { un.uEl.value.set(t); trim.color.set(t); },
    show(v) { g.visible = v; sash.forEach(s => s.m.visible = v); } }; R.wear(pal.skin); R.paint(pal.trim); return R;
}
const eyeG = new THREE.SphereGeometry(.05, 10, 8);
const clone = o => JSON.parse(JSON.stringify(o)), n = V();

// ---- Recorded motion: clips keyed by an animator (Quaternius), turned into rotations for these thirteen bones
const NB = TREE.length, IX = Object.fromEntries(TREE.map((b, i) => [b[0], i])); let clips = {}, data = null;
export const loadMoves = () => fetch(new URL('./assets/moves.json', import.meta.url)).then(r => { if (!r.ok) throw new Error('moves'); return r.json(); }).then(o => { data = new Int16Array(Uint8Array.from(atob(o.d), c => c.charCodeAt(0)).buffer); clips = o.clips; });
export const clipLen = n => clips[n]?.[2] ?? 1;
const quats = () => Array.from({ length: NB }, () => new THREE.Quaternion()), pose = () => ({ q: quats(), p: V() }), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), eu = new THREE.Euler(), UP = V(0, 1, 0), W = NB * 4 + 3;
function sample(name, t, loop, o) { const [s, c, d] = clips[name]; let f = t / d * (c - 1); f = loop ? ((f % (c - 1)) + c - 1) % (c - 1) : clamp(f, 0, c - 1); const a = Math.floor(f), k = f - a, A = (s + a) * W, B = (s + Math.min(a + 1, c - 1)) * W; for (let i = 0; i < NB; i++) o.q[i].fromArray(data, A + i * 4).normalize().slerp(qa.fromArray(data, B + i * 4).normalize(), k); for (let i = 0; i < 3; i++) o.p.setComponent(i, mix(data[A + NB * 4 + i], data[B + NB * 4 + i], k) / 8000); return o; }
const LEGS = new Set(['hip', 'lL', 'kL', 'lR', 'kR'].map(k => IX[k]));
/** Mixes b into a. legs: how much of it the hips and legs take. */
function blend(a, b, k, legs = 1) { for (let i = 0; i < NB; i++) { const w = LEGS.has(i) ? k * legs : k; if (w > .001) a.q[i].slerp(b.q[i], w); } a.p.lerp(b.p, k * legs); }
/** Bending moves that play a recorded clip: [clip, start, end, legs]. The rest are poses driven by springs. */
const ACTS = { fA: ['jab', .1, .62, .9], fB: ['cross', .08, .62, .9], fBoth: ['shoot', 0, 1, .9], fSky: ['cast1', .1, .95], aUp: ['cast2', .12, .92],
  eHit: ['throw', .16, .72, 1], slam: ['swC', .1, .62, 1], wA: ['swA', .12, 1, .9], wB: ['swB', .1, 1, .9], cut: ['swB', .1, 1, .9], aA: ['hook', .28, 1, .9], aB: ['slash', .16, .56, .9], zap: ['cross', .08, .62, .9], spear: ['cross', .08, .62, .9] };
const P0 = pose(), P1 = pose(), P2 = pose();
/** The pose table as a body on springs: hips lead, then the chest, then the arms, so a strike snaps, overshoots and settles. */
function spring(R, o, A, dt) {
  const T = clone(POSE[o.pose]), cur = R.cur, vel = R.vel ||= clone(POSE.idle, 0); if (!R.vz) { R.vz = 1; for (const q in vel) vel[q] = Array.isArray(vel[q]) ? vel[q].map(() => 0) : 0; }
  if (A) { const heavy = R.hv, u = R.tt < heavy ? -1 : 1; if (u > 0) { T.ch = A.ch; T.L = A.L; T.R = A.R; if (!o.free) { T.h = A.h; T.hp = A.hp; T.l = A.l; T.r = A.r; } } else { T.h = A.h + .1; T.hp = [A.hp[0] * .3, -A.hp[1] * .8 - .12, 0]; T.ch = [A.ch[0] * -.4 - .06, -A.ch[1] * .9 - .15, 0]; for (const q of ['L', 'R']) T[q] = [A[q][0] * .35 + .35, A[q][1] + .3, 0, -1.75]; if (!o.free) { T.l = A.l; T.r = A.r; } } }
  const m = Math.min(dt, .034), go = (x, i, to, w) => { const v = (i === null ? vel[x] : vel[x][i]) + ((to - (i === null ? cur[x] : cur[x][i])) * w * w - 1.25 * w * (i === null ? vel[x] : vel[x][i])) * m; if (i === null) { vel[x] = v; cur[x] += v * m; } else { vel[x][i] = v; cur[x][i] += v * m; } }, f = A ? 1 : .55;
  go('h', null, T.h, 22 * f); for (const [q, w] of [['hp', 25], ['ch', 22], ['L', 18], ['R', 18], ['l', 21], ['r', 21]]) for (let i = 0; i < T[q].length; i++) go(q, i, T[q][i], w * f);
}
function euler(cur, o, face, out) {
  const e = (k, x, y, z, ord) => out.q[IX[k]].setFromEuler(eu.set(x, y, z, ord || 'XYZ')); e('hip', ...cur.hp); e('ch', ...cur.ch); e('hd', -(cur.hp[0] + cur.ch[0]) * .85, -(cur.hp[1] + cur.ch[1]) * .85, 0); out.p.set(0, -cur.h * .9, 0);
  for (const [q, sg] of [['L', 1], ['R', -1]]) { const a = cur[q], l = cur[q === 'L' ? 'l' : 'r']; e('a' + q, a[0] - (face && a[0] < -.9 ? o.pitch * .8 : 0), a[2], sg * a[1], 'ZXY'); e('e' + q, Math.min(a[3], .05), 0, 0); out.q[IX['h' + q]].identity(); e('l' + q, l[0], sg * l[1] * .7, sg * l[1], 'ZXY'); e('k' + q, Math.max(0, l[2]), 0, 0); }
}
/** How long a fighter is on the ground after a giant blow, and from when they may roll out of it early. */
export const KD = 1.5, KD_ROLL = .62;
/** What being hit, thrown down, rolling, leaping or landing does to the whole body: [clip, seconds, weight, loop] or nothing. */
export function clipOf(F, dt) {
  if (F.down) { F.downT = (F.downT || 0) + dt; return ['knock', F.downT * 1.2]; } F.downT = 0;
  if (F.kd > 0) { F.kd = Math.max(0, F.kd - dt); const t = KD - F.kd; return t < .78 ? ['knock', t * 1.35] : ['getup', .12 + (t - .78) * 1.95]; }
  if (F.dashT > 0 && !(F.rollT > 0)) F.rollT = .46; if (F.rollT > 0) { F.rollT -= dt; return ['roll', (1 - F.rollT / .46) * .82]; }
  if (F.hurtT > 0) { F.hurtT -= dt; const [c, l, k, w] = HURT[F.hurtC] || HURT.light; return [c, (l - F.hurtT) * k, w]; }
  if (F.mood && F.on && !(F.act && F.at > 0)) return [F.mood, G.t, 1, true];
  if (!F.on && !F.ride && !F.glide && !(F.unb > 0) && F.act !== 'slam' && !(F.act && F.at > 0)) { F.airT = (F.airT || 0) + dt; if (F.airT > .07) return ['leap', .16 + F.airT * 1.5]; return null; }
  if (F.on) { if (F.airT > .3) F.landT = .34; F.airT = 0; if (F.landT > 0) { F.landT -= dt; return ['nland', .1 + (.34 - F.landT) * 1.7, Math.hypot(F.v.x, F.v.z) > 3 ? .4 : .9]; } }
  return null;
}
/** Flinches: [clip, length, speed, weight] */
export const HURT = { light: ['chest', .26, 1.25, .75], head: ['head', .3, 1.3, .8], heavy: ['brk', .5, 1.5, 1] };
const ease = x => x * x * (3 - 2 * x);
/** Moves a rig. o: pose, act, an (changes when a move starts), dur, run (0–1), sp speed, pitch, face, dt, p, yaw, v, t, free (legs stay in the base pose), clip [name, seconds] to play whole */
export function stepRig(R, o) {
  const { dt } = o, J = R.J, k = o.run; if (R.an !== o.an) { R.an = o.an; R.tt = 0; R.act = o.act; R.hv = clamp((o.dur || .3) * .22, .045, .13); R.swing?.(); } R.tt = (R.tt || 0) + dt;
  const C = o.act && !o.clip && ACTS[o.act], A = o.act && !C && POSE[o.act];
  // Ground: a guard stance into a run, with the hips turned the way the body travels
  const speed = clamp(o.sp / 7.5, .55, 1.7); R.ph += dt * speed; let rel = o.sp > 1 ? Math.atan2(Math.sin(Math.atan2(o.v.x, o.v.z) - o.yaw), Math.cos(Math.atan2(o.v.x, o.v.z) - o.yaw)) : 0, back = Math.abs(rel) > 1.85; if (back) rel -= Math.sign(rel) * Math.PI; R.rel = mix(R.rel || 0, rel * k, 1 - Math.exp(-dt * 12)); R.pr = (R.pr || 0) + dt * speed * (back ? -1 : 1);
  const base = sample('guard', o.t + (R.off ||= Math.random() * 9), true, P0); if (k > .02) blend(base, sample('jog', R.pr, true, P1), ease(k));
  spring(R, o, A, dt); const want = o.pose !== 'idle' || A ? 1 : 0; R.wp = mix(R.wp || 0, want, 1 - Math.exp(-dt * (want ? 24 : 9))); if (R.wp > .01) { euler(R.cur, o, o.face && A, P1); blend(base, P1, R.wp, o.pose !== 'idle' ? 1 : 1 - k * .85); }
  // Recorded moves over the top. Each is played to last as long as the move does.
  R.wc = mix(R.wc || 0, C ? 1 : 0, 1 - Math.exp(-dt * (C ? 26 : 10))); if (C) R.lc = [C, Math.min(1, R.tt / Math.max(.18, o.dur || .4))]; if (R.wc > .01 && R.lc) { const [[c, a, b, l], u] = R.lc; blend(base, sample(c, mix(a, b, u), false, P1), R.wc, o.free || o.pose !== 'idle' ? 0 : (l ?? 1) * (1 - k * .9)); }
  // Falls and knockbacks take the whole body
  R.ww = mix(R.ww || 0, o.clip ? 1 : 0, 1 - Math.exp(-dt * (o.clip ? o.clip[3] ? 7 : 28 : 9))); if (o.clip) R.lw = o.clip; if (R.ww > .01 && R.lw) blend(base, sample(R.lw[0], R.lw[1], !!R.lw[3], P2), R.ww * (R.lw[2] || 1));
  // The body leans into its own acceleration
  const lv = R.lv ||= V(), ac = R.ac ||= V(); n.subVectors(o.v, lv).divideScalar(Math.max(dt, .004)).clampLength(0, 60); lv.copy(o.v); ac.lerp(n, 1 - Math.exp(-dt * 7)); const sy = Math.sin(o.yaw), cy = Math.cos(o.yaw), fw = (ac.x * sy + ac.z * cy) * .007, sd = (ac.x * cy - ac.z * sy) * .007;
  R.g.position.copy(o.p); R.g.rotation.y = o.yaw; J.hip.position.set(base.p.x * R.H, R.H * (1 + base.p.y), clamp(base.p.z, -1, 1) * R.H); TREE.forEach(([b], i) => J[b].quaternion.copy(base.q[i]));
  J.hip.quaternion.premultiply(qb.setFromAxisAngle(UP, R.rel)).premultiply(qb.setFromEuler(eu.set(clamp(fw, -.3, .3), 0, clamp(-sd, -.3, .3) - (o.lean || 0)))); J.ch.quaternion.premultiply(qb.setFromAxisAngle(UP, -R.rel * .8)); if (o.face) { J.ch.quaternion.premultiply(qb.setFromEuler(eu.set(-o.pitch * .25, 0, 0))); }
  if (o.debug) sample(o.debug[0], o.debug[1], false, P0).q.forEach((q, i) => J[TREE[i][0]].quaternion.copy(q));
  R.g.updateMatrixWorld(true); J.hL.getWorldPosition(R.lh); J.hR.getWorldPosition(R.rh); R.fl.set(0, -R.leg, 0).applyMatrix4(J.kL.matrixWorld); R.fr.set(0, -R.leg, 0).applyMatrix4(J.kR.matrixWorld);
  for (const q2 of R.sash) { const P2 = q2.p, O = q2.o; P2[0].set(q2.s * .05, .02, -.17).applyMatrix4(J.ch.matrixWorld); if (!q2.init || P2[1].distanceTo(P2[0]) > 5) { q2.init = true; for (let i = 0; i < P2.length; i++) { P2[i].copy(P2[0]); O[i].copy(P2[0]); } } for (let i = 1; i < P2.length; i++) { const a = P2[i], b = O[i]; n.subVectors(a, b).multiplyScalar(.93); n.y -= 7 * dt * dt; n.x += (Math.sin(o.t * 5 + i + q2.s) * 5 - o.v.x * .8) * dt * dt; n.z += (Math.cos(o.t * 4.3 + i * 1.2) * 4 - o.v.z * .8) * dt * dt; b.copy(a); a.add(n); } for (let q = 0; q < 3; q++) for (let i = 1; i < P2.length; i++) { n.subVectors(P2[i], P2[i - 1]); const d = n.length() || 1; P2[i].copy(P2[i - 1]).addScaledVector(n, .15 / d); } const at = q2.m.geometry.attributes.position, sx = Math.cos(o.yaw), sz = -Math.sin(o.yaw); P2.forEach((a, i) => { const w = .028 + i * .008; at.setXYZ(i * 2, a.x - sx * w, a.y, a.z - sz * w); at.setXYZ(i * 2 + 1, a.x + sx * w, a.y, a.z + sz * w); }); at.needsUpdate = true; q2.m.geometry.computeVertexNormals(); }
}
