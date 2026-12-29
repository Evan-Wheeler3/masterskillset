// The golfers you see on the course: you, your friends and the computer players. Bodies, clothes and hair come from people.py.
// Each pose says where the hands, feet and hips are, and the elbows and knees are worked out from that.
import * as THREE from 'three';
import { MOVES } from './moves.js';
import { face, goo, ink, softInk, stainable } from './toon.js';

export const SKINS = ['#f0c3a0', '#dba37a', '#bf8458', '#9a6238', '#6f4326', '#4a2c1a'], TONES = ['#17110d', '#3a2416', '#6b4423', '#b98a4c', '#8f3f1c', '#a9a59e'],
  SHIRTS = [['#d8412f', 'Red'], ['#2f6fd0', 'Blue'], ['#f2b721', 'Yellow'], ['#2f9a5a', 'Green'], ['#f3f1ea', 'White'], ['#23272d', 'Black'], ['#ef7fae', 'Pink'], ['#f07d28', 'Orange'], ['#7b52c4', 'Purple'], ['#35b5b8', 'Teal']],
  LEGS = [['#b79e74', 'Khaki shorts'], ['#29374f', 'Navy shorts'], ['#24262a', 'Black shorts'], ['#3d5878', 'Jeans'], ['#a38f6b', 'Khakis'], ['#2b2d31', 'Black pants']], HAIR = ['Short', 'Beard', 'Curly', 'Ponytail', 'Long'], HATS = ['No hat', 'Cap', 'Bucket hat', 'Beanie'], BUILDS = ['Broad', 'Slim'];
let kit = null, want = null;
export const loadPeople = () => want ||= fetch('look/people.bin').then(r => { if (!r.ok) throw Error('people'); return r.arrayBuffer(); }).then(b => {
  const n = new DataView(b).getUint32(0, true), info = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), geo = {};
  for (const [k, [at, v, t]] of Object.entries(info.parts)) { let o = 4 + n + at; const g = new THREE.BufferGeometry(), take = (A, size, len) => { const a = new A(b.slice(o, o + len)); o += Math.ceil(len / 4) * 4; return a; }, i16 = take(Int16Array, 3, v * 6), pos = new Float32Array(v * 3); for (let i = 0; i < pos.length; i++) pos[i] = i16[i] / 16000 * (32767 / 32767); const four = (a, m) => { const f = new Float32Array(v * 3); for (let i = 0; i < v; i++) for (let j = 0; j < 3; j++) f[i * 3 + j] = a[i * 4 + j] / m; return f; };
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(four(take(Int8Array, 4, v * 4), 127), 3)); g.setAttribute('color', new THREE.BufferAttribute(four(take(Uint8Array, 4, v * 4), 127), 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(take(Uint8Array, 4, v * 4), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(take(Uint8Array, 4, v * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(take(Uint16Array, 1, t * 2), 1)); geo[k] = g; }
  return kit = { ...info, geo };
}).catch(e => { want = null; throw e; });

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), D = Math.PI / 180, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k);
// Shadows: the ground's own shadow picture is drawn once per hole, so a golfer's is their body pressed flat along the sunlight
export const LIGHT = { sun: { value: V(.5, .7, .3) }, dark: { value: .5 } };
function cast(plane) {
  const m = new THREE.MeshBasicMaterial({ color: '#04100a', transparent: true, depthWrite: false, fog: false, toneMapped: false, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
  m.onBeforeCompile = f => { f.uniforms.plane = plane; f.uniforms.sun = LIGHT.sun; f.uniforms.dark = LIGHT.dark; f.vertexShader = f.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 plane;uniform vec3 sun;varying float vHigh;').replace('#include <project_vertex>', 'vec4 w=modelMatrix*vec4(transformed,1.);float above=max(0.,(w.y-dot(plane.xyz,vec3(w.x,1.,w.z)))/(sun.y-plane.x*sun.x-plane.z*sun.z));w.xyz-=sun*above;w.y=dot(plane.xyz,vec3(w.x,1.,w.z))+.035;vHigh=above;gl_Position=projectionMatrix*viewMatrix*w;'); f.fragmentShader = f.fragmentShader.replace('#include <common>', '#include <common>\nuniform float dark;varying float vHigh;').replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a=dark*(1.-smoothstep(1.4,4.,vHigh)*.5);'); }; return m;
}
// Jiggle: the seat and the belly are soft in Zebra Mode. They lag behind the body and swing past where it stops. jig: how far each is from rest right now, and how much bigger it is
const SOFT_ = 'uniform vec3 jigR,jigL,jigB;uniform vec2 jigW;';
const WOBBLE = 'vec3 jr=transformed-vec3(.075,.915,.095),jl=transformed-vec3(-.075,.915,.095),jb=transformed-vec3(0.,1.1,-.1);float wr=exp(-dot(jr,jr)/.0085),wl=exp(-dot(jl,jl)/.0085),wb=exp(-dot(jb,jb)/.016);transformed+=jigR*wr+jigL*wl+jigB*wb+(jr*wr+jl*wl)*jigW.x+jb*wb*jigW.y;';
function soften(m, jig) { const was = m.onBeforeCompile, key = m.customProgramCacheKey(); m.customProgramCacheKey = () => `soft${key}`; m.onBeforeCompile = (f, r) => { was.call(m, f, r); Object.assign(f.uniforms, jig); f.vertexShader = f.vertexShader.replace('#include <common>', `#include <common>\n${SOFT_}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${WOBBLE}`); }; return m; }
function cloth(color, rough, hide) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, vertexColors: true, envMapIntensity: .9 }); if (hide) { m.customProgramCacheKey = () => 'under'; m.onBeforeCompile = f => { f.vertexShader = f.vertexShader.replace('#include <common>', '#include <common>\nvarying float vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=position.y-max(0.,-position.z)*.1;'); f.fragmentShader = f.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRest;').replace('void main() {', 'void main() {if(vRest>1.705)discard;'); }; } return m;
}

// Poses, in metres. The target is straight ahead, along -z. Turns are degrees, right is +
// hip: x, y, z. turn: hips, chest, head. bend: forward, sideways. r, l: hands. rf, lf: feet, with x, height, z and which way the toes point. flat: how level the disc is held
const pose = (o, from = STAND) => ({ ...from, ...o }), STAND = { hx: 0, hy: .948, hz: 0, ht: 0, ct: 0, bend: 3, side: 0, rx: .27, ry: .86, rz: -.05, lx: -.27, ly: .86, lz: -.04, rfx: .11, rfy: 0, rfz: .02, rft: 9, lfx: -.11, lfy: 0, lfz: -.02, lft: -9, flat: 0, head: 0, nod: 0, lift: 0, pitch: 0, roll: 0, yaw: 0, tuck: 0, wide: 0, puff: 0 };   // for Zebra Mode. lift: off the ground. pitch, roll, yaw: the whole body turned about the hips. tuck: the hips alone. wide: elbows out. puff: a bigger chest
const BACK = [   // backhand: side on to the target, reach back, pull across the chest, let go and follow through
  pose({ hy: .885, ht: -82, ct: -80, bend: 9, rx: -.38, ry: 1.14, rz: -.12, lx: -.36, ly: 1.08, lz: .12, rfx: .03, rfz: -.25, rft: -72, lfx: .0, lfz: .27, lft: -92, flat: 1, head: -14, nod: 4 }),
  pose({ hy: .845, hz: .1, ht: -118, ct: -148, bend: 12, rx: -.2, ry: 1.17, rz: .56, lx: -.42, ly: .98, lz: .02, rfx: .03, rfz: -.3, rft: -88, lfx: .0, lfz: .27, lft: -104, flat: 1, head: -92, nod: 4 }),
  pose({ hy: .845, hz: -.03, ht: -72, ct: -104, bend: 12, rx: -.36, ry: 1.15, rz: .08, lx: -.26, ly: .92, lz: .2, rfx: .03, rfz: -.3, rft: -74, lfx: 0, lfz: .25, lft: -84, flat: 1, head: -50, nod: 6 }),
  pose({ hy: .86, hz: -.12, ht: -44, ct: -52, bend: 10, rx: -.3, ry: 1.19, rz: -.66, lx: -.2, ly: .9, lz: .22, rfx: .03, rfz: -.3, rft: -52, lfx: .02, lfy: .03, lfz: .2, lft: -58, flat: 1, head: -16, nod: 2 }),
  pose({ hy: .89, hz: -.16, ht: 14, ct: 34, bend: 6, rx: .62, ry: 1.42, rz: -.3, lx: -.32, ly: 1.02, lz: -.02, rfx: .03, rfz: -.3, rft: -4, lfx: -.12, lfy: .06, lfz: .12, lft: -10, flat: 0, head: 0, nod: -4 }),
], FORE = [   // forehand: open to the target, elbow leading, a snap from the side
  pose({ hy: .885, ht: 38, ct: 34, bend: 8, rx: .5, ry: 1.12, rz: .02, lx: -.3, ly: 1.02, lz: -.2, rfx: .13, rfz: .24, rft: 58, lfx: -.1, lfz: -.27, lft: 4, flat: 1, head: 4, nod: 3 }),
  pose({ hy: .86, hz: .08, ht: 58, ct: 74, bend: 8, side: 6, rx: .5, ry: 1.2, rz: .52, lx: -.28, ly: 1.1, lz: -.34, rfx: .13, rfz: .24, rft: 72, lfx: -.1, lfz: -.3, lft: 10, flat: 1, head: 10, nod: 3 }),
  pose({ hy: .86, hz: -.03, ht: 22, ct: 40, bend: 10, side: 8, rx: .55, ry: 1.06, rz: .2, lx: -.34, ly: 1.0, lz: -.12, rfx: .13, rfz: .24, rft: 50, lfx: -.1, lfz: -.3, lft: 0, flat: 1, head: 2, nod: 4 }),
  pose({ hy: .87, hz: -.1, ht: -2, ct: 4, bend: 11, side: 8, rx: .55, ry: 1.07, rz: -.42, lx: -.36, ly: .96, lz: .02, rfx: .13, rfy: .03, rfz: .2, rft: 20, lfx: -.1, lfz: -.3, lft: 0, flat: 1, head: 0, nod: 3 }),
  pose({ hy: .9, hz: -.14, ht: -26, ct: -42, bend: 8, rx: -.12, ry: 1.24, rz: -.6, lx: -.4, ly: .98, lz: .16, rfx: .1, rfy: .06, rfz: .12, rft: -6, lfx: -.1, lfz: -.3, lft: -6, flat: 0, head: 0, nod: 0 }),
], SOFT = [   // a putt: facing the basket, a small dip, then a push from the legs
  pose({ hy: .9, hz: .02, ct: -12, ht: -8, bend: 13, rx: .02, ry: 1.02, rz: -.4, lx: -.3, ly: .92, lz: -.06, rfx: .08, rfz: -.17, rft: 0, lfx: -.12, lfz: .2, lft: -26, flat: 1, head: 0, nod: 2 }),
  pose({ hy: .82, hz: .06, ct: -20, ht: -10, bend: 25, rx: -.04, ry: .82, rz: -.24, lx: -.3, ly: .88, lz: .06, rfx: .08, rfz: -.17, rft: 0, lfx: -.12, lfz: .2, lft: -26, flat: 1, head: 0, nod: -8 }),
  pose({ hy: .88, hz: -.03, ct: -10, ht: -6, bend: 17, rx: .02, ry: 1.02, rz: -.5, lx: -.3, ly: .92, lz: .1, rfx: .08, rfz: -.17, rft: 0, lfx: -.12, lfy: .02, lfz: .18, lft: -20, flat: 1, head: 0, nod: -4 }),
  pose({ hy: .94, hz: -.12, ct: 2, ht: -2, bend: 11, rx: .07, ry: 1.3, rz: -.68, lx: -.34, ly: 1.0, lz: .18, rfx: .08, rfz: -.17, rft: 0, lfx: -.12, lfy: .1, lfz: .16, lft: -8, flat: 1, head: 0, nod: -3 }),
  pose({ hy: .94, hz: -.12, ct: 6, ht: 0, bend: 8, rx: .1, ry: 1.52, rz: -.58, lx: -.34, ly: 1.02, lz: .14, rfx: .08, rfz: -.17, rft: 0, lfx: -.12, lfy: .08, lfz: .14, lft: -8, flat: 0, head: 0, nod: -3 }),
];
const OVER = [   // overhead, for a tomahawk or a thumber: front foot toward the target, arm cocked behind the head, then over the top
  pose({ hy: .9, ht: 26, ct: 30, bend: 3, rx: .4, ry: 1.72, rz: .02, lx: -.3, ly: 1.2, lz: -.36, rfx: .12, rfz: .22, rft: 40, lfx: -.1, lfz: -.24, lft: 0, flat: .3, head: 2, nod: 0 }),
  pose({ hy: .87, hz: .1, ht: 44, ct: 58, bend: -9, side: -4, rx: .42, ry: 1.74, rz: .42, lx: -.26, ly: 1.5, lz: -.46, rfx: .12, rfz: .24, rft: 58, lfx: -.1, lfy: .05, lfz: -.28, lft: 4, flat: .3, head: 4, nod: -8 }),
  pose({ hy: .87, hz: 0, ht: 18, ct: 26, bend: 0, side: -8, rx: .34, ry: 1.98, rz: .2, lx: -.34, ly: 1.2, lz: -.24, rfx: .12, rfz: .24, rft: 44, lfx: -.1, lfz: -.32, lft: 0, flat: .3, head: 0, nod: -4 }),
  pose({ hy: .88, hz: -.1, ht: -4, ct: -6, bend: 10, side: -9, rx: .27, ry: 2.02, rz: -.3, lx: -.36, ly: 1.0, lz: .0, rfx: .11, rfy: .04, rfz: .2, rft: 16, lfx: -.1, lfz: -.32, lft: 0, flat: .3, head: 0, nod: 0 }),
  pose({ hy: .88, hz: -.16, ht: -22, ct: -34, bend: 26, rx: -.02, ry: .98, rz: -.6, lx: -.38, ly: 1.0, lz: .14, rfx: .1, rfy: .08, rfz: .1, rft: -4, lfx: -.1, lfz: -.32, lft: -4, flat: 0, head: 0, nod: -8 }),
];
const BEAT = [0, .3, .42, .5, .74, 1.5], KEYS = Object.keys(STAND), blend = (a, b, k) => { const o = {}; for (const n of KEYS) o[n] = mix(a[n], b[n], k); return o; };
export const RELEASE = .5;   // seconds from the start of a throw to when the disc leaves the hand
const overhead = t => t?.way === 'tomahawk' || t?.way === 'thumber', setFor = t => t.putt ? SOFT : overhead(t) ? OVER : t.hand > 0 ? BACK : FORE;

const tmpR = V(), LIPS = {};
// Mouths, drawn once each
function lip(name) {
  if (LIPS[name]) return LIPS[name]; const c = document.createElement('canvas'); c.width = 256; c.height = 192; const k = c.getContext('2d'); k.translate(128, 96); k.lineJoin = k.lineCap = 'round'; const line = (w, col) => { k.lineWidth = w; k.strokeStyle = col; k.stroke(); }, fill = col => { k.fillStyle = col; k.fill(); };
  if (name === 'grin') { k.beginPath(); k.moveTo(-104, -34); k.quadraticCurveTo(0, 4, 104, -34); k.quadraticCurveTo(84, 78, 0, 80); k.quadraticCurveTo(-84, 78, -104, -34); k.closePath(); fill('#5a1016'); k.save(); k.clip(); k.beginPath(); k.ellipse(0, 78, 52, 34, 0, 0, 7); fill('#d4545c'); k.beginPath(); k.moveTo(-110, -44); k.quadraticCurveTo(0, 0, 110, -44); k.lineTo(96, 12); k.quadraticCurveTo(0, 42, -96, 12); fill('#fffdf4'); for (let x = -66; x < 90; x += 33) { k.beginPath(); k.moveTo(x, -40); k.lineTo(x * .93, 40); line(3, '#cfc7b8'); } k.restore(); k.beginPath(); k.moveTo(-104, -34); k.quadraticCurveTo(0, 4, 104, -34); k.quadraticCurveTo(84, 78, 0, 80); k.quadraticCurveTo(-84, 78, -104, -34); line(9, '#7c2f2c'); }
  else if (name === 'frown') { k.beginPath(); k.moveTo(-74, 40); k.quadraticCurveTo(0, -56, 74, 40); k.quadraticCurveTo(0, -14, -74, 40); fill('#4b0d12'); line(12, '#7c2f2c'); }
  else if (name === 'flat') { k.beginPath(); k.moveTo(-46, 8); k.lineTo(46, 8); line(11, '#7c2f2c'); }
  else if (name === 'scream') { k.beginPath(); k.ellipse(0, 4, 66, 84, 0, 0, 7); fill('#42090e'); k.save(); k.clip(); k.beginPath(); k.ellipse(0, 88, 46, 44, 0, 0, 7); fill('#d4545c'); k.beginPath(); k.ellipse(0, -84, 60, 24, 0, 0, 7); fill('#fffdf4'); k.restore(); k.beginPath(); k.ellipse(0, 4, 66, 84, 0, 0, 7); line(10, '#7c2f2c'); }
  else if (name === 'smooch') { k.beginPath(); k.ellipse(0, -10, 40, 24, 0, 0, 7); k.ellipse(0, 22, 36, 24, 0, 0, 7); fill('#d23b4e'); k.beginPath(); k.ellipse(0, 6, 17, 12, 0, 0, 7); fill('#5a1016'); }
  else if (name === 'talk') { k.beginPath(); k.ellipse(0, 6, 52, 40, 0, 0, 7); fill('#42090e'); k.save(); k.clip(); k.beginPath(); k.ellipse(0, 46, 36, 24, 0, 0, 7); fill('#d4545c'); k.fillStyle = '#fffdf4'; k.fillRect(-60, -40, 120, 20); k.restore(); k.beginPath(); k.ellipse(0, 6, 52, 40, 0, 0, 7); line(9, '#7c2f2c'); }
  else if (name === 'calm' || name === 'smile') { const d = name === 'smile' ? 44 : 16, w = name === 'smile' ? 78 : 52; k.beginPath(); k.moveTo(-w, -d * .4); k.quadraticCurveTo(0, d * 1.5, w, -d * .4); line(12, '#5a1a1c'); }
  else if (name === 'smirk') { k.beginPath(); k.moveTo(-58, 14); k.quadraticCurveTo(20, 34, 72, -26); line(13, '#5a1a1c'); k.beginPath(); k.moveTo(62, -40); k.quadraticCurveTo(84, -30, 80, -8); line(8, '#5a1a1c'); }
  else if (name === 'grit') { const p = () => { k.beginPath(); k.roundRect(-82, -36, 164, 74, 26); }; p(); fill('#fffdf4'); k.save(); k.clip(); k.beginPath(); for (let x = -54; x < 80; x += 27) { k.moveTo(x, -40); k.lineTo(x, 40); } k.moveTo(-90, 2); k.lineTo(90, 2); line(5, '#8a7f72'); k.restore(); p(); line(12, '#4a1216'); }
  else if (name === 'oh') { k.beginPath(); k.ellipse(0, 6, 30, 38, 0, 0, 7); fill('#42090e'); line(11, '#5a1a1c'); }
  else if (name === 'talk2') { k.beginPath(); k.moveTo(-84, -26); k.quadraticCurveTo(0, -8, 84, -26); k.quadraticCurveTo(60, 58, 0, 60); k.quadraticCurveTo(-60, 58, -84, -26); k.closePath(); fill('#42090e'); k.save(); k.clip(); k.beginPath(); k.ellipse(0, 58, 44, 28, 0, 0, 7); fill('#d4545c'); k.fillStyle = '#fffdf4'; k.fillRect(-90, -34, 180, 26); k.restore(); k.beginPath(); k.moveTo(-84, -26); k.quadraticCurveTo(0, -8, 84, -26); k.quadraticCurveTo(60, 58, 0, 60); k.quadraticCurveTo(-60, 58, -84, -26); k.closePath(); line(10, '#5a1a1c'); }
  else if (name === 'tongue') { k.beginPath(); k.moveTo(-70, -10); k.quadraticCurveTo(0, 26, 70, -10); line(12, '#4a1216'); k.beginPath(); k.roundRect(4, 2, 42, 72, 21); fill('#ee6b78'); line(9, '#4a1216'); k.beginPath(); k.moveTo(25, 14); k.lineTo(25, 48); line(5, '#b53a4a'); }
  else { k.beginPath(); k.moveTo(-70, 8); for (let i = 0; i <= 14; i++) k.lineTo(-70 + i * 10, 8 + (i % 2 ? -14 : 14)); line(13, '#5f7a2a'); }
  const t = LIPS[name] = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
let EYE = null; const eyeball = () => { if (EYE) return EYE; const c = document.createElement('canvas'); c.width = 256; c.height = 128; const k = c.getContext('2d'); k.fillStyle = '#fff'; k.fillRect(0, 0, 256, 128); k.fillStyle = '#101418'; k.beginPath(); k.ellipse(64, 64, 11, 15, 0, 0, 7); k.fill(); EYE = new THREE.CanvasTexture(c); EYE.colorSpace = THREE.SRGBColorSpace; return EYE; };
// For the cutscenes: hats sit higher, so there is room for eyebrows, and the mouth is bigger
const LIFTED = {}; const lifted = n => LIFTED[n] ||= kit.geo[n].clone().translate(0, .009, .004);
const PLATES = {}; const plate = b => PLATES[b] ||= (() => { const skin = new THREE.Mesh(kit.geo[`skin${b}`], new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = new THREE.Raycaster(), p = new THREE.PlaneGeometry(.108, .081, 12, 10), a = p.attributes.position; p.rotateY(Math.PI); for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i) + 1.592; ray.set(tmpR.set(x, y, -1), new THREE.Vector3(0, 0, 1)); const h = ray.intersectObject(skin)[0]; a.setXYZ(i, x, y - 1.53, Math.min(h ? h.point.z : -.05, -.05) - .0105); } p.computeVertexNormals(); return p; })();
const FACES = {}; function makeMask(g) {
  const b = g.look.build, geo = FACES[b] ||= (() => { const skin = new THREE.Mesh(kit.geo[`skin${b}`], new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = new THREE.Raycaster(), p = new THREE.PlaneGeometry(.088, .066, 10, 8), a = p.attributes.position; p.rotateY(Math.PI); for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i) + 1.597; ray.set(tmpR.set(x, y, -1), new THREE.Vector3(0, 0, 1)); const h = ray.intersectObject(skin)[0]; a.setXYZ(i, x, y - 1.53, (h ? h.point.z : -.07) - .0035 - .005); } p.computeVertexNormals(); return p; })();
  const lips = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ transparent: true, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2 })), eyes = new THREE.Group(); lips.frustumCulled = false; for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.031, 20, 16), new THREE.MeshStandardMaterial({ map: eyeball(), roughness: .25 })); e.position.set(s * .034, .148, -.115); e.rotation.y = Math.PI; e.scale.z = 1.25; eyes.add(e); } eyes.position.set(0, 0, 0); g.bones[3].add(lips, eyes); lips.visible = eyes.visible = false; return { lips, eyes, is: undefined };
}
const stride = v => mix(.21, .33, clamp((v - 1.8) / 2.5, 0, 1)) + clamp((v - 6) / 4, 0, 1) * .12;   // metres for each radian of the step
const X = V(), Y = V(), Z = V(), M = new THREE.Matrix4(), A = V(), B = V(), C = V(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ');
const FIRM = new Set(['lift', 'pitch', 'roll', 'yaw', 'flat']);
export class Golfer {
  constructor(look, toon = false) {
    this.toon = toon; this.goo = toon ? goo() : null; this.sq = 0; this.sv = 0; this.vel = {}; this.root = new THREE.Group(); this.root.visible = false; this.at = V(); this.face = 0; this.goal = null; this.now = { ...STAND }; this.mode = 'stand'; this.t = 0; this.phase = 0; this.clock = Math.random() * 9; this.plane = { value: new THREE.Vector4(0, 0, 0, 0) }; this.watch = null; this.disc = null; this.speed = 0; this.high = 0; this.vy = 0; this.soft = false; this.jig = { jigR: { value: V() }, jigL: { value: V() }, jigB: { value: V() }, jigW: { value: new THREE.Vector2() } }; this.dress(look);
  }
  dress(look) {
    const same = JSON.stringify(look); if (same === this.worn) return; this.worn = same; this.look = look; if (this.body) { this.root.remove(this.body); this.body.traverse(o => o.material?.dispose()); }
    const g = this.body = new THREE.Group(), J = kit.joints[look.build], b = look.build; this.rest = J.map(p => V(...p)); this.bones = J.map(() => { const o = new THREE.Bone(); g.add(o); return o; }); const S = this.skeleton = new THREE.Skeleton(this.bones, this.rest.map(p => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z))), flat = cast(this.plane);
    const put = (name, m) => { for (const [mat, shade] of [[m, 0], [flat, 1]]) { const o = new THREE.SkinnedMesh(this.toon && /^hat/.test(name) ? lifted(name) : kit.geo[name], mat); o.bind(S, new THREE.Matrix4()); o.frustumCulled = false; o.receiveShadow = !shade; if (shade) o.renderOrder = 2; g.add(o); if (!shade) { this.part[name.replace(/\d/, '')] = o; if (this.toon) { stainable(m, this.goo); if (!(look.hat && /^hair/.test(name)) && name !== 'shades') { const h = new THREE.SkinnedMesh(o.geometry, /^(shirt|pants|short)/.test(name) ? softInk(SOFT_, WOBBLE, this.jig) : ink()); h.bind(S, new THREE.Matrix4()); h.frustumCulled = false; h.isHull = true; o.add(h); } } } } }; this.part = {};
    put(`skin${b}`, cloth(SKINS[look.skin], .62)); if (look.legs < 3) put(`calf${b}`, cloth(SKINS[look.skin], .62)); put(`shirt${b}`, soften(cloth(SHIRTS[look.shirt][0], .9), this.jig)); put(`${look.legs > 2 ? 'pants' : 'short'}${b}`, soften(cloth(LEGS[look.legs][0], .92), this.jig)); put(`shoes${b}`, cloth('#6d7078', .8)); put(`hair${look.hair}`, cloth(TONES[look.tone], .75, look.hat > 0)); put('shades', cloth('#0b0d10', .18)); this.shades = g.children.slice(-2); this.mask = null; this.was = null; if (look.hat) put(`hat${look.hat - 1}`, cloth([, '#2b3440', '#8d8a5c', '#7d2f2b'][look.hat], .92));
    g.scale.setScalar(b ? .945 : 1.01); this.root.add(g); this.k = g.scale.x; if (this.disc) g.add(this.disc);
    if (this.toon) { this.bones[3].scale.setScalar(1.34); for (const i of [6, 9]) this.bones[i].scale.setScalar(1.28); for (const i of [12, 15]) this.bones[i].scale.setScalar(1.14); this.mug_ = face(this, lip, plate(b)); }
  }
  hold(mesh) { if (this.disc) this.body.remove(this.disc); this.disc = mesh; if (mesh) this.body.add(mesh); }
  place(x, z, face) { this.at.set(x, 0, z); if (face !== undefined) this.face = face; this.goal = null; this.mode = 'stand'; this.root.visible = true; }
  // Walk somewhere, then look at something
  // pace: how fast, for someone who is walked by their player
  go(x, z, then, pace) { if (!this.root.visible) return this.place(x, z, then); if (Math.hypot(x - this.at.x, z - this.at.z) < .15) { this.goal = null; if (then !== undefined) this.then = then; return; } this.goal = { x, z, then, pace }; this.mode = 'walk'; }
  // Walked by hand: a velocity in metres a second, or nothing to stop. free(x, z) says where there is room
  stroll(vx, vz, dt, free) { const v = Math.hypot(vx, vz); this.goal = null; this.then = undefined; if (v < .15) { if (this.mode === 'walk') { this.mode = 'stand'; this.speed = 0; } return; } this.mode = 'walk'; this.speed += (v - this.speed) * Math.min(1, dt * 8); const s = this.speed * dt / v, x = this.at.x + vx * s, z = this.at.z + vz * s; if (free(x, z)) this.at.set(x, 0, z); else if (free(x, this.at.z)) this.at.x = x; else if (free(this.at.x, z)) this.at.z = z; this.phase += this.speed * dt / stride(this.speed); this.swing(Math.atan2(vx, -vz), dt * 10); }
  // Zebra Mode: a jump, and an emote or a piece of acting from moves.js. long: how many seconds, or forever
  jump(v = 4.4) { if (this.high > 0 || this.vy) return false; this.vy = v; this.high = .001; return true; }
  act(name, long = Infinity, arg) { this.goal = null; this.speed = 0; this.mode = 'act'; this.doing = name; this.arg = arg; this.long = long; this.t = 0; if (this.toon) this.sv -= 1.1; }
  squash(n = 1) { this.sv -= 3.2 * n; }   // flattened by a blow or a landing, then springs back
  aim(t, power = 0) { this.goal = null; this.mode = 'aim'; this.throwing = t; this.power = power; this.root.visible = true; }
  throw(t) { this.goal = null; this.throwing = t; this.mode = 'throw'; this.t = 0; this.from = { ...this.now }; this.root.visible = true; this.let = false; }
  feel(what) { if (this.mode === 'walk') return; this.mode = what; this.t = 0; }   // cheer or sigh
  // Where to stand so the disc leaves from the lie
  static spot(lie, t) { const a = t.aim * D, s = t.putt ? -.05 : overhead(t) ? -.27 : t.hand > 0 ? .32 : -.5; return [lie.x + Math.cos(a) * s, lie.z + Math.sin(a) * s, a]; }
  want(dt) {   // the pose to be in right now
    const c = this.clock, breath = Math.sin(c * 1.7) * .006, carry = this.disc ? { rx: .3, ry: .9, rz: -.02, flat: .001 } : {};
    if (this.high > .02 && (this.mode === 'walk' || this.mode === 'stand')) { const up = clamp(this.vy / 4, -1, 1), c_ = Math.cos(this.phase); return pose({ hy: .93, bend: 8 - up * 8, rx: .42, ry: 1.5 + up * .2, rz: -.1, lx: -.42, ly: 1.5 + up * .2, lz: -.1, rfy: .3 + c_ * .08, rfz: .12 + c_ * .2, lfy: .3 - c_ * .08, lfz: .12 - c_ * .2, nod: -4 }); }
    if (this.mode === 'act') { if (this.t > this.long) this.mode = 'stand'; else return pose({ ...MOVES[this.doing](this.t, this.arg), ...this.over }); }
    if (this.mode === 'walk') {
      const v = this.speed, run = clamp((v - 1.8) / 2.5, 0, 1), dash = clamp((v - 6) / 4, 0, 1), s = mix(.33, .52, run) + dash * .1, p = this.phase, foot = q => { const w = Math.sin(q), u = Math.cos(q); return [u * s, Math.max(0, -w) * mix(.11, .3, run)]; }, [rz, ry] = foot(p), [lz, ly] = foot(p + Math.PI), swing = mix(.2, .3, run), high = mix(0, .28, run);
      return pose({ hy: .93 - run * .04 + Math.abs(Math.sin(p)) * mix(.02, .06, run), hz: 0, bend: mix(4, 13, run) + dash * 13, ht: Math.cos(p) * -7, ct: Math.cos(p) * 9, rfz: -rz, rfy: ry, rft: 4, rfx: .09, lfz: -lz, lfy: ly, lft: -4, lfx: -.09, rx: .28, lx: -.28, rz: Math.cos(p) * swing - .06 - high * .4, lz: -Math.cos(p) * swing - .06 - high * .4, ry: .9 + high, ly: .9 + high, flat: this.disc ? .001 : 0 });
    }
    if (this.mode === 'aim') { const s = setFor(this.throwing), k = ease(clamp(this.power * 1.15, 0, 1)); const o = blend(s[0], s[1], k); o.ry += breath * 2; return o; }
    if (this.mode === 'throw') { const s = setFor(this.throwing), t = this.t, last = { ...STAND, ...carry }; if (t < BEAT[1]) return blend(this.from, s[1], ease(t / BEAT[1])); for (let i = 1; i < 5; i++) if (t < BEAT[i + 1]) { const k = (t - BEAT[i]) / (BEAT[i + 1] - BEAT[i]); return blend(s[i], i < 4 ? s[i + 1] : last, i < 3 ? k : ease(i < 4 ? Math.sqrt(k) : k)); } this.mode = 'stand'; return last; }
    if (this.mode === 'cheer') { const t = this.t, hop = Math.abs(Math.sin(t * 6)) * .12 * clamp(2.2 - t, 0, 1), k = clamp(2.6 - t, 0, 1); if (t > 2.8) this.mode = 'stand'; return blend({ ...STAND, ...carry }, pose({ hy: .93 + hop, rx: .3, ry: 1.86 + hop, rz: -.12, lx: -.3, ly: 1.84 + hop, lz: -.12, bend: -5, nod: -12, rfy: hop, lfy: hop, rfx: .15, lfx: -.15 }), ease(Math.min(1, k * 1.5))); }
    if (this.mode === 'sigh') { const t = this.t; if (t > 2.4) this.mode = 'stand'; return pose({ bend: 14, nod: 24, rx: .19, ry: 1.0, rz: -.04, lx: -.2, ly: 1.42, lz: -.28, hy: .92, ct: 6 }); }
    const w = Math.sin(c * .43) * .025; if (this.toon && this.flaps) { const a = c * 6.5, m = Math.sin(a), q = Math.sin(a * .61 + 1); return pose({ hx: w * 2, side: -w * 60 + q * 3, hy: .943 + Math.abs(m) * .008, bend: 6 + q * 4, ct: q * 7, rx: .25 + q * .05, ry: 1.14 + m * .11, rz: -.3 - q * .05, lx: -.25 + m * .04, ly: 1.08 - q * .12, lz: -.27 }); } return pose({ hx: w, side: -w * 60, hy: .946 + breath, ry: (carry.ry || .86) + breath, ly: .86 + breath, rx: carry.rx || .27, rz: carry.rz ?? -.05, flat: carry.flat || 0, lx: -.27 });
  }
  tick(dt, ground) {
    if (!this.root.visible) return; this.clock += dt; this.t += dt;
    if (this.mode === 'walk' && this.goal) {
      const g = this.goal, dx = g.x - this.at.x, dz = g.z - this.at.z, d = Math.hypot(dx, dz), most = g.pace ? g.pace * (d > 2 ? 1.6 : 1.05) : d > 14 ? 5.6 : d > 5 ? 3.4 : 1.6; this.speed += (Math.min(most, .5 + d * 2) - this.speed) * Math.min(1, dt * 3); const s = Math.min(d, this.speed * dt); this.at.x += dx / (d || 1) * s; this.at.z += dz / (d || 1) * s; this.phase += s / stride(this.speed); this.swing(Math.atan2(dx, -dz), dt * 7);
      if (d < .06) { this.mode = 'stand'; this.then = g.then; this.goal = null; this.speed = 0; }
    } else if (this.mode === 'aim' || this.mode === 'throw') this.swing(this.throwing.aim * D, dt * 9);
    else if (this.then !== undefined) this.swing(this.then, dt * 4);
    if (this.high > 0) { this.vy -= 11.5 * dt; this.high += this.vy * dt; if (this.high <= 0) { this.high = 0; this.vy = 0; this.now.hy -= .1; } }
    const to = this.want(dt), k = this.mode === 'throw' ? 1 : 1 - Math.exp(-dt * (this.mode === 'act' ? 26 : this.mode === 'walk' || this.high ? 16 : 9)); if (this.mode !== 'act' && this.now.yaw) this.now.yaw = 0; if (this.toon && this.flaps) to.nod += Math.sin(this.clock * 11) * 4;
    if (this.toon && this.mode !== 'throw' && dt > 0) { const N = Math.ceil(dt / .012), h = dt / N, W = this.mode === 'act' ? 31 : 19; for (const n of KEYS) { if (FIRM.has(n)) { this.now[n] += (to[n] - this.now[n]) * k; continue; } let v = this.vel[n] || 0, x = this.now[n]; for (let i = 0; i < N; i++) { v += ((to[n] - x) * W * W - v * W * 1.08) * h; x += v * h; } this.vel[n] = v; this.now[n] = (n === 'rfy' || n === 'lfy') && x < 0 ? 0 : x; } for (let i = 0; i < N; i++) { this.sv += (-this.sq * 380 - this.sv * 9) * h; this.sq += this.sv * h; } this.sq = clamp(this.sq, -.42, .3); this.body.scale.set(this.k * (1 - this.sq * .55), this.k * (1 + this.sq), this.k * (1 - this.sq * .55)); }
    else for (const n of KEYS) this.now[n] += (to[n] - this.now[n]) * k;
    const y = ground(this.at.x, this.at.z), e = .5, gx = (ground(this.at.x + e, this.at.z) - ground(this.at.x - e, this.at.z)) / (2 * e), gz = (ground(this.at.x, this.at.z + e) - ground(this.at.x, this.at.z - e)) / (2 * e); this.plane.value.set(gx, y - gx * this.at.x - gz * this.at.z, gz, 0);
    this.root.position.set(this.at.x, y + this.high, this.at.z); this.root.rotation.y = -this.face; const c = Math.cos(this.face), s = Math.sin(this.face); this.up = (x, z) => gx * (x * c - z * s) + gz * (x * s + z * c); this.solve(); this.wobble(dt); if (this.mug_) this.mug_.tick(dt, this.flaps ? this.say_ : to.mouth || this.say_, to.eyes || this.stare); else this.mug(to.mouth, to.eyes);
  }
  // The soft parts are weights on springs, dragged around by the hips
  wobble(dt) {
    const J = this.jig; if (!this.soft || dt <= 0) return; const hip = this.bones[0], tip = (x, y, z, o) => o.set(x, y, z).applyQuaternion(hip.quaternion).add(hip.position).applyQuaternion(this.body.quaternion).add(this.body.position).add(tmpR.set(0, this.root.position.y, 0));
    const w = this.was ||= { p: [V(), V(), V()], v: [V(), V(), V()], s: [V(), V(), V()], fresh: true }, inv = Q.copy(this.body.quaternion).multiply(hip.quaternion).invert(); [[.075, -.03, .1, J.jigR], [-.075, -.03, .1, J.jigL], [0, .15, -.1, J.jigB]].forEach(([x, y, z, u], i) => {
      tip(x, y, z, A); if (w.fresh) { w.p[i].copy(A); return; } B.copy(A).sub(w.p[i]).divideScalar(Math.max(dt, .008)); w.p[i].copy(A); C.copy(B).sub(w.v[i]); w.v[i].copy(B); C.clampLength(0, 3).applyQuaternion(inv);   // how the hips just changed speed
      const o = u.value, v = w.s[i], n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; v.addScaledVector(C, i > 1 ? -.5 : -.85); for (let j = 0; j < n; j++) { v.addScaledVector(o, -(i > 1 ? 330 : 260) * h).multiplyScalar(Math.exp(-h * 5.5)); o.addScaledVector(v, h); } if (o.length() > .075) { o.setLength(.075); v.multiplyScalar(.6); }
    }); w.fresh = false; const big = this.mode === 'act' && /twerk/.test(this.doing) ? .55 : .12; J.jigW.value.x += (big - J.jigW.value.x) * Math.min(1, dt * 5); J.jigW.value.y += (.12 - J.jigW.value.y) * Math.min(1, dt * 5);
  }
  // A face: a mouth drawn onto the skin, and eyes that pop out from behind the shades
  mug(mouth = this.say_, eyes = this.stare) {
    if (!mouth && !eyes && !this.mask) return; const m = this.mask ||= makeMask(this); if (m.is !== mouth) { m.is = mouth; m.lips.visible = !!mouth; if (mouth) m.lips.material.map = lip(mouth); } m.big = (m.big || 0) + ((eyes || 0) - (m.big || 0)) * .25; m.eyes.visible = m.big > .03; m.eyes.scale.setScalar(Math.max(.01, m.big)); for (const s of this.shades) s.visible = m.big < .3;
  }
  swing(to, k) { let d = (to - this.face) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; this.face += d * Math.min(1, k); }
  set(i, p, q) { this.bones[i].position.copy(p); this.bones[i].quaternion.copy(q); }
  limb(i, from, to, pole, l1, l2, arm) {   // two bones that reach from one point to another, bending toward the pole
    A.subVectors(to, from); let d = A.length(); const most = (l1 + l2) * .998; if (d > most) d = most; A.normalize(); B.copy(pole).addScaledVector(A, -pole.dot(A)).normalize(); const k = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), h = Math.sqrt(1 - k * k) * l1, mid = from.clone().addScaledVector(A, k * l1).addScaledVector(B, h), end = from.clone().addScaledVector(A, d);
    const turn = (a, b) => { C.subVectors(b, a).normalize(); if (arm) { X.copy(C).multiplyScalar(arm); Z.copy(pole).addScaledVector(C, -pole.dot(C)).normalize(); Y.crossVectors(Z, X); } else { Y.copy(C).negate(); Z.copy(pole).addScaledVector(C, -pole.dot(C)).normalize().negate(); X.crossVectors(Y, Z); } return new THREE.Quaternion().setFromRotationMatrix(M.makeBasis(X, Y, Z)); };
    const q2 = turn(mid, end); this.set(i, from, turn(from, mid)); this.set(i + 1, mid, q2); return [end, q2];
  }
  solve() {
    { const b = this.body, n = this.now, turned = n.pitch || n.roll || n.yaw; b.position.set(0, n.lift, 0); if (turned) { b.quaternion.setFromEuler(E.set(-n.pitch * D, -n.yaw * D, -n.roll * D)); b.position.add(A.set(0, .95, 0).sub(B.set(0, .95, 0).applyQuaternion(b.quaternion))); } else b.quaternion.identity(); if (n.lift > .01 || turned) this.up = () => 0; }
    const p = this.now, R = this.rest, k = 1 / this.k, turn = (yaw, pitch, roll) => new THREE.Quaternion().setFromEuler(E.set(-pitch * D, -yaw * D, -roll * D)), on = (q, i, j, at) => R[i].clone().sub(R[j]).applyQuaternion(q).add(at);
    const hip = V(p.hx, p.hy, p.hz), hq = turn(p.ht, p.bend * .35 + p.tuck, p.side * .3); this.set(0, hip, hq); const sq = turn(mix(p.ht, p.ct, .5), p.bend * .7, p.side * .7), sp = on(hq, 1, 0, hip); this.set(1, sp, sq); const cq = turn(p.ct, p.bend, p.side), cp = on(sq, 2, 1, sp); this.set(2, cp, cq);
    let see = p.head, nod = p.nod; if (this.watch && this.mode !== 'throw' && this.mode !== 'cheer' && this.mode !== 'sigh' && this.mode !== 'act') { const dx = this.watch.x - this.at.x, dz = this.watch.z - this.at.z, d = Math.hypot(dx, dz); if (d > .8) { see = ((Math.atan2(dx, -dz) - this.face) / D + 900) % 360 - 180; nod = clamp(-Math.atan2(this.watch.y - this.root.position.y - 1.6, d) / D, -35, 30); } } see = p.ct + clamp(((see - p.ct + 900) % 360) - 180, -78, 78); this.gaze = this.gaze === undefined ? see : this.gaze + (see - this.gaze) * .14; this.tip = (this.tip || 0) + (nod - (this.tip || 0)) * .14; const hp = on(cq, 3, 2, cp); this.set(3, hp, turn(this.gaze, this.tip, 0));
    for (const [side, i, x, y, z] of [[1, 4, p.rx, p.ry, p.rz], [-1, 7, p.lx, p.ly, p.lz]]) {
      const from = on(cq, i, 2, cp), pole = V(side * .45, -.55, .75).applyQuaternion(cq), l1 = R[i + 1].distanceTo(R[i]), l2 = R[i + 2].distanceTo(R[i + 1]); if (p.flat > .5) pole.set(side * .5, .1, .8).applyQuaternion(cq); else if (p.flat > .1 && side > 0) pole.set(.8, -.1, -.5).applyQuaternion(cq); else if (p.wide > .01) pole.set(side * (.45 + p.wide * .6), -.55, .75 * (1 - p.wide)).applyQuaternion(cq); const [end, q] = this.limb(i, from, V(x, y, z), pole.normalize(), l1, l2, side); let hq = q;
      if (side > 0 && this.disc) { const lean = (this.mode === 'aim' || this.mode === 'throw') && this.throwing && !this.throwing.putt ? (this.throwing.tilt || 0) * D : 0, N = p.flat > .01 ? V(Math.sin(lean), Math.cos(lean), 0) : V(1, 0, 0), fwd = V(1, 0, 0).applyQuaternion(q); if (p.flat <= .01) N.applyAxisAngle(V(0, 1, 0), 0); Z.copy(N).negate(); X.copy(fwd).addScaledVector(N, -fwd.dot(N)).normalize(); Y.crossVectors(Z, X); hq = new THREE.Quaternion().setFromRotationMatrix(M.makeBasis(X, Y, Z)); this.disc.position.copy(end).add(V(.1, -.085, 0).applyQuaternion(hq)); this.disc.quaternion.setFromUnitVectors(V(0, 1, 0), N); this.disc.scale.setScalar(k); } this.set(i + 2, end, hq);
    }
    for (const [i, x, y, z, t] of [[10, p.rfx, p.rfy, p.rfz, p.rft], [13, p.lfx, p.lfy, p.lfz, p.lft]]) { const from = on(hq, i, 0, hip), a = t * D, to = V(x, R[i + 2].y + y + this.up(x, z) * k, z), pole = V(Math.sin(a * .6 + p.ht * D * .4), 0, -Math.cos(a * .6 + p.ht * D * .4)); const [end] = this.limb(i, from, to, pole, R[i + 1].distanceTo(R[i]), R[i + 2].distanceTo(R[i + 1]), 0); this.set(i + 2, end, turn(t, -y * 120, 0)); }
  }
  gone() { this.root.removeFromParent(); this.body.traverse(o => { for (const m of [].concat(o.material || [])) m.dispose(); }); this.skeleton.dispose(); }
}
