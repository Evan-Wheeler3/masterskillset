// Combine the fighting moves of Quaternius' two CC0 animation packs on one skeleton.
//   node fighter.mjs <UAL1 .glb> <UAL2 .glb> <output folder>
// Pack 1 uses other bone names and orientations, so its clips are converted. Forward travel is taken out of
// the clips and written to moves.json, so that the game decides where the fighter really goes.
import { writeFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, quantize, dedup } from '@gltf-transform/functions';
import * as THREE from 'three';

const [, , file1, file2, out] = process.argv, FPS = 30;
const FROM2 = ['Idle_Shield_Loop', 'Idle_Shield_Break', 'Sword_Block', 'Sword_Regular_A', 'Sword_Regular_A_Rec', 'Sword_Regular_B', 'Sword_Regular_B_Rec', 'Sword_Regular_C', 'Shield_OneShot', 'Hit_Knockback', 'LayToIdle'];
const FROM1 = ['Death01', 'Walk_Loop', 'Jog_Fwd_Loop', 'Hit_Chest', 'Hit_Head', 'Sword_Attack', 'Roll'];
const NAMES = { 'DEF-hips': 'pelvis', 'DEF-spine.001': 'spine_01', 'DEF-spine.002': 'spine_02', 'DEF-spine.003': 'spine_03', 'DEF-neck': 'neck_01', 'DEF-head': 'Head' };
for (const [s, t] of [['L', 'l'], ['R', 'r']]) {
  for (const [a, b] of [['shoulder', 'clavicle'], ['upper_arm', 'upperarm'], ['forearm', 'lowerarm'], ['hand', 'hand'], ['thigh', 'thigh'], ['shin', 'calf'], ['foot', 'foot'], ['toe', 'ball']]) NAMES[`DEF-${a}.${s}`] = `${b}_${t}`;
  for (const f of ['index', 'middle', 'ring', 'pinky']) for (const n of [1, 2, 3]) NAMES[`DEF-f_${f}.0${n}.${s}`] = `${f}_0${n}_${t}`;
  for (const n of [1, 2, 3]) NAMES[`DEF-thumb.0${n}.${s}`] = `thumb_0${n}_${t}`;
}
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

async function load(file) {
  const doc = await io.read(file), nodes = doc.getRoot().listNodes(), map = new Map();
  for (const n of nodes) {
    const o = new THREE.Object3D(); o.name = n.getName();
    o.position.fromArray(n.getTranslation()); o.quaternion.fromArray(n.getRotation()); o.scale.fromArray(n.getScale());
    map.set(n, o);
  }
  for (const n of nodes) for (const c of n.listChildren()) map.get(n).add(map.get(c));
  const objs = [...map.values()], by = Object.fromEntries(objs.map(o => [o.name, o])), root = objs.find(o => !o.parent && o.children.length);
  const rest = objs.map(o => [o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]);
  const prop = { translation: 'position', rotation: 'quaternion', scale: 'scale' };
  const clip = name => {
    const an = doc.getRoot().listAnimations().find(a => a.getName() === name);
    if (!an) throw new Error('no clip ' + name);
    const tr = an.listChannels().map(c => {
      const p = prop[c.getTargetPath()], s = c.getSampler(), K = p === 'quaternion' ? THREE.QuaternionKeyframeTrack : THREE.VectorKeyframeTrack;
      return [map.get(c.getTargetNode()), p, new K('a', s.getInput().getArray(), s.getOutput().getArray()).createInterpolant()];
    });
    return {
      dur: Math.max(...an.listSamplers().map(s => s.getInput().getMax([])[0])),
      pose(t) { for (const [o, p, q, s] of rest) { o.position.copy(p); o.quaternion.copy(q); o.scale.copy(s); } for (const [o, p, i] of tr) o[p].fromArray(i.evaluate(t)); root.updateMatrixWorld(true); },
    };
  };
  return { doc, map, by, root, clip };
}
const A = await load(file1), B = await load(file2);
const wq = o => o.getWorldQuaternion(new THREE.Quaternion()), wp = o => o.getWorldPosition(new THREE.Vector3());

// Both packs share the same body in the same T-pose: use it to match bone orientations
A.clip('A_TPose').pose(0); B.clip('A_TPose').pose(0);
const pairs = Object.entries(NAMES).filter(([a, b]) => A.by[a] && B.by[b]);
const fix = Object.fromEntries(pairs.map(([a, b]) => [b, wq(A.by[a]).invert().multiply(wq(B.by[b]))]));
const tall = wp(B.by.pelvis).y / wp(A.by['DEF-hips']).y;
console.log(pairs.length, 'bones matched, hip height ratio', tall.toFixed(3));

const doc = B.doc, buffer = doc.getRoot().listBuffers()[0], nodeOf = new Map([...B.map].map(([n, o]) => [o, n]));
const old = new Set(); // clips share keyframe data, so collect before disposing
for (const a of doc.getRoot().listAnimations()) { for (const c of a.listSamplers()) for (const x of [c.getInput(), c.getOutput(), c]) if (x) old.add(x); old.add(a); }
for (const x of old) x.dispose();
const order = []; B.root.traverse(o => { if (Object.values(NAMES).includes(o.name)) order.push(o); });
const info = {};
const fresh = await load(file2); // the clips of B, read from an untouched copy

for (const [src, names] of [[fresh, FROM2], [A, FROM1]]) for (const name of names) {
  const c = src.clip(name), n = Math.max(2, Math.round(c.dur * FPS) + 1), times = new Float32Array(n), rot = order.map(() => new Float32Array(n * 4)), hip = new Float32Array(n * 3);
  const travel = [], speed = []; let last, start;
  for (let i = 0; i < n; i++) {
    const t = times[i] = Math.min(c.dur, i / FPS); c.pose(t);
    const bone = o => src === A ? A.by[pairs.find(p => p[1] === o.name)?.[0]] : fresh.by[o.name];
    order.forEach((o, k) => {
      const s = bone(o); if (!s) return;
      const w = wq(s); if (src === A) w.multiply(fix[o.name]);
      o.quaternion.copy(wq(o.parent).invert().multiply(w)); o.updateWorldMatrix(false, true);
      const q = o.quaternion; if (i && q.x * rot[k][i * 4 - 4] + q.y * rot[k][i * 4 - 3] + q.z * rot[k][i * 4 - 2] + q.w * rot[k][i * 4 - 1] < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      q.toArray(rot[k], i * 4);
    });
    const p = wp(bone(B.by.pelvis)); if (src === A) p.multiplyScalar(tall);
    start ??= p.clone(); travel.push(+(p.x - start.x).toFixed(3), +(p.z - start.z).toFixed(3));
    B.by.pelvis.parent.worldToLocal(new THREE.Vector3(0, p.y, 0)).toArray(hip, i * 3);
    const hand = wp(bone(B.by[name.startsWith('Shield') ? 'hand_l' : 'hand_r'])); speed.push(last ? hand.distanceTo(last) * FPS : 0); last = hand;
  }
  const an = doc.createAnimation(name), input = doc.createAccessor().setType('SCALAR').setArray(times).setBuffer(buffer);
  const add = (node, path, type, arr) => { const quat = type === 'VEC4'; if (quat) arr = Int16Array.from(arr, v => Math.round(Math.max(-1, Math.min(1, v)) * 32767)); const s = doc.createAnimationSampler().setInput(input).setOutput(doc.createAccessor().setType(type).setArray(arr).setNormalized(quat).setBuffer(buffer)); an.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath(path).setSampler(s)); };
  order.forEach((o, k) => add(nodeOf.get(o), 'rotation', 'VEC4', rot[k]));
  add(nodeOf.get(B.by.pelvis), 'translation', 'VEC3', hip);
  const peak = speed.indexOf(Math.max(...speed));
  info[name] = { duration: +c.dur.toFixed(3), hit: +(peak / FPS).toFixed(3), travel: /Loop$/.test(name) ? undefined : travel };
  console.log(name.padEnd(22), c.dur.toFixed(2), 's  fastest hand', Math.max(...speed).toFixed(1), 'm/s at', (peak / FPS).toFixed(2), ' ends', travel.slice(-2).join(', '));
}
await doc.transform(prune(), dedup(), quantize());
await io.write(out + '/fighter.glb', doc);
writeFileSync(out + '/moves.json', JSON.stringify({ fps: FPS, clips: info }));
