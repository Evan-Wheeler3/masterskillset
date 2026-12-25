// A jointed fighter. The body is a model bound to thirteen bones; every bending stance is a pose in the table below,
// so the player and the masters move the same way whoever they look like.
import { THREE, V, clamp, mix } from './core.js';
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
function cloth(m, un) { const base = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { base(s, r); Object.assign(s.uniforms, un); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHd;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vHd=0.; for(int i=0;i<4;i++) if(skinIndex[i]>1.5&&skinIndex[i]<2.5) vHd+=skinWeight[i];');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uEl; uniform float uDye, uAura; varying float vHd;').replace('#include <map_fragment>', '#include <map_fragment>\n { vec3 q=diffuseColor.rgb; float L=dot(q,vec3(.3,.59,.11)), mx=max(q.r,max(q.g,q.b)), sk=smoothstep(.0,.05,q.r-q.g)*smoothstep(.0,.04,q.g-q.b)*smoothstep(.12,.3,mx); diffuseColor.rgb=mix(q*1.25,uEl*(.2+L*3.5),uDye*(1.-sk*.85)*(1.-smoothstep(.2,.6,vHd))); }').replace('#include <opaque_fragment>', 'outgoingLight+=uEl*pow(1.-max(dot(normal,normalize(vViewPosition)),0.),2.4)*uAura;\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'fighter'; return m; }
export function makeRig(scene, pal) {
  const g = new THREE.Group(), un = { uEl: { value: new THREE.Color('#9dbb3c') }, uDye: { value: pal.dye ?? .68 }, uAura: { value: .35 } }, trim = toon({ color: '#fff', side: THREE.DoubleSide }), eyes = new THREE.MeshBasicMaterial({ color: '#1a1210' }), white = new THREE.MeshBasicMaterial({ color: '#f3ece0' }); scene.add(g); let mesh, line;
  const sash = [-1, 1].map(s => { const n = 11, q = new THREE.BufferGeometry(), ix = []; q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); q.setIndex(ix); const o = new THREE.Mesh(q, trim); o.frustumCulled = false; o.castShadow = true; scene.add(o); return { s, m: o, p: Array.from({ length: n }, () => V()), o: Array.from({ length: n }, () => V()), init: false }; });
  const R = { g, eyes, sash, un, lh: V(), rh: V(), fl: V(), fr: V(), cur: clone(POSE.idle), ph: 0,
    /** Changes who this fighter looks like. */
    wear(name) { const M = models[name] || Object.values(models).find(m => m.r.j); if (!M || R.name === name) return; R.name = name; if (mesh) { g.remove(mesh, line); mesh.skeleton.dispose(); } const J = R.J = skeleton(M.r.j), j = M.r.j; R.H = j.hip[1]; R.leg = j.kL[1]; R.k = R.H / .95; R.mat ||= cloth(dress(toon({}), 4), un); R.mat.map = M.map; R.mat.needsUpdate = true;
      mesh = new THREE.SkinnedMesh(M.geo, R.mat); mesh.add(J.hip); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; g.add(mesh); mesh.updateMatrixWorld(true); const p = g.position.clone(), y = g.rotation.y; g.position.set(0, 0, 0); g.rotation.y = 0; g.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(TREE.map(b => J[b[0]]))); line = new THREE.SkinnedMesh(M.geo, ink); line.frustumCulled = false; g.add(line); line.bind(mesh.skeleton, mesh.bindMatrix); g.position.copy(p); g.rotation.y = y;
      if (name === 'warrior' || name === 'ranger') { const y = mix(j.hd[1], M.r.top, name === 'ranger' ? .3 : .35), face = new THREE.Mesh(M.geo); face.geometry.computeBoundingSphere(); for (const s of [-1, 1]) { const h = new THREE.Raycaster(V(s * .062, y, 1), V(0, 0, -1)).intersectObject(face)[0]; if (!h) continue; const w = new THREE.Mesh(eyeG, eyes), q = new THREE.Mesh(eyeG, white); w.position.set(s * .062, y - j.hd[1], h.point.z - j.hd[2]); w.scale.set(.42, .72, .22); q.scale.set(.32, .24, .3); q.position.set(.014, .02, .04); w.add(q); J.hd.add(w); } } },
    paint(t) { un.uEl.value.set(t); trim.color.set(t); },
    show(v) { g.visible = v; sash.forEach(s => s.m.visible = v); } }; R.wear(pal.skin); R.paint(pal.trim); return R;
}
const eyeG = new THREE.SphereGeometry(.05, 10, 8);
const clone = o => JSON.parse(JSON.stringify(o)), n = V();
/** Moves a rig toward a pose. o: pose, act, run (0–1), sp speed, pitch, face, dt, p, yaw, v, t, free (legs stay in the base pose) */
export function stepRig(R, o) {
  const { dt } = o, A = o.act && POSE[o.act], K = 1 - Math.exp(-dt * (A ? 21 : 11)), T = clone(POSE[o.pose]), J = R.J, cur = R.cur; R.ph += o.sp * dt * 1.55; const s = Math.sin(R.ph), c = Math.cos(R.ph), k = o.run;
  if (k > .05) { const x = (a, b) => mix(a, b, k); T.h = x(T.h, .05 + .05 * Math.abs(c)); T.hp = [x(0, .2), x(.25, s * .16), 0]; T.ch = [x(.03, .14), x(.1, -s * .34), 0]; T.L = [x(T.L[0], s * 1.0), .16, 0, x(-1, -1.4)]; T.R = [x(T.R[0], -s * 1.0), .16, 0, x(-1, -1.4)]; T.l = [x(T.l[0], -s * 1.0 - .15), .04, x(.2, .3 + Math.max(0, c) * 1.45)]; T.r = [x(T.r[0], s * 1.0 - .15), .04, x(.2, .3 + Math.max(0, -c) * 1.45)]; } else if (o.pose === 'idle') T.ch[0] += Math.sin(o.t * 2) * .025;
  if (A) { T.ch = A.ch; T.L = A.L; T.R = A.R; if (!o.free && k < .4) { T.h = A.h; T.hp = A.hp; T.l = A.l; T.r = A.r; } else if (k) T.hp = [T.hp[0], A.hp[1] * .4, 0]; }
  cur.h = mix(cur.h, T.h, K); for (const q of ['hp', 'ch', 'L', 'R', 'l', 'r']) for (let i = 0; i < T[q].length; i++) cur[q][i] = mix(cur[q][i], T[q][i], K);
  R.g.position.copy(o.p); R.g.rotation.y = o.yaw; J.hip.position.y = R.H - cur.h * R.k; J.hip.rotation.set(cur.hp[0], cur.hp[1], cur.hp[2] - (o.lean || 0)); J.ch.rotation.set(...cur.ch); J.hd.rotation.set(-(cur.hp[0] + cur.ch[0]) * .85 - (o.face ? o.pitch * .5 : 0), -(cur.hp[1] + cur.ch[1]) * .85, 0);
  for (const [q, sg] of [['L', 1], ['R', -1]]) { const a = cur[q], l = cur[q === 'L' ? 'l' : 'r']; J['a' + q].rotation.set(a[0] - (A && o.face && a[0] < -.9 ? o.pitch * .8 : 0), a[2], sg * a[1], 'ZXY'); J['e' + q].rotation.x = a[3]; J['l' + q].rotation.set(l[0], sg * l[1] * .7, sg * l[1], 'ZXY'); J['k' + q].rotation.x = l[2]; }
  R.g.updateMatrixWorld(true); J.hL.getWorldPosition(R.lh); J.hR.getWorldPosition(R.rh); R.fl.set(0, -R.leg, 0).applyMatrix4(J.kL.matrixWorld); R.fr.set(0, -R.leg, 0).applyMatrix4(J.kR.matrixWorld);
  for (const q2 of R.sash) { const P2 = q2.p, O = q2.o; P2[0].set(q2.s * .05, .02, -.17).applyMatrix4(J.ch.matrixWorld); if (!q2.init || P2[1].distanceTo(P2[0]) > 5) { q2.init = true; for (let i = 0; i < P2.length; i++) { P2[i].copy(P2[0]); O[i].copy(P2[0]); } } for (let i = 1; i < P2.length; i++) { const a = P2[i], b = O[i]; n.subVectors(a, b).multiplyScalar(.93); n.y -= 7 * dt * dt; n.x += (Math.sin(o.t * 5 + i + q2.s) * 5 - o.v.x * .8) * dt * dt; n.z += (Math.cos(o.t * 4.3 + i * 1.2) * 4 - o.v.z * .8) * dt * dt; b.copy(a); a.add(n); } for (let q = 0; q < 3; q++) for (let i = 1; i < P2.length; i++) { n.subVectors(P2[i], P2[i - 1]); const d = n.length() || 1; P2[i].copy(P2[i - 1]).addScaledVector(n, .15 / d); } const at = q2.m.geometry.attributes.position, sx = Math.cos(o.yaw), sz = -Math.sin(o.yaw); P2.forEach((a, i) => { const w = .028 + i * .008; at.setXYZ(i * 2, a.x - sx * w, a.y, a.z - sz * w); at.setXYZ(i * 2 + 1, a.x + sx * w, a.y, a.z + sz * w); }); at.needsUpdate = true; q2.m.geometry.computeVertexNormals(); }
}
