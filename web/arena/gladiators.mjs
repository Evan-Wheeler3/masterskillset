// Second half of gladiators.py: put a body on the game's skeleton.
//   node gladiators.mjs <build folder> <name>
// Bones keep the names and T-pose directions of fighter.glb, so its clips fit; only the bone lengths change.
import { readFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, quantize } from '@gltf-transform/functions';
import * as THREE from 'three';

const [, , dir, name] = process.argv, io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(`${dir}/fighter.glb`), root = doc.getRoot(), raw = JSON.parse(readFileSync(`${dir}/${name}.raw.json`)), bin = readFileSync(`${dir}/${name}.raw.bin`);
for (const a of root.listAnimations()) a.dispose();
const skinNodes = root.listNodes().filter(n => n.getMesh()), buffer = root.listBuffers()[0];
const V = a => new THREE.Vector3(...a), M3 = a => new THREE.Matrix4().set(a[0], a[1], a[2], 0, a[3], a[4], a[5], 0, a[6], a[7], a[8], 0, 0, 0, 0, 1);
const world = new Map(), old = new Map(); // each bone's direction in the T-pose
const parentOf = n => n.listParents().find(p => p.propertyType === 'Node');
const turnOf = n => { if (!n) return new THREE.Quaternion(); if (!world.has(n)) world.set(n, turnOf(parentOf(n)).clone().multiply(new THREE.Quaternion(...n.getRotation()))); return world.get(n); };
const byName = Object.fromEntries(root.listNodes().map(n => [n.getName(), n])), names = Object.keys(raw.bones);
for (const n of names) if (!byName[n]) throw new Error('no bone ' + n);
for (const n of names) turnOf(byName[n]);
for (const n of names) {
  const p = parentOf(byName[n]), q = p && raw.bones[p.getName()]; if (!q) continue; // the hips keep their place
  const d = V(raw.bones[n].at).sub(V(q.at)).applyMatrix4(M3(q.turn)).applyQuaternion(turnOf(p).clone().invert());
  byName[n].setTranslation(d.toArray());
}
const inverse = new Float32Array(names.length * 16);
names.forEach((n, i) => { // where the bone sits inside the body as it was modelled
  const b = raw.bones[n], m = M3(b.turn).invert().multiply(new THREE.Matrix4().makeRotationFromQuaternion(turnOf(byName[n]))).setPosition(V(b.at));
  m.invert().toArray(inverse, i * 16);
});
const acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buffer);
const skin = doc.createSkin(name).setInverseBindMatrices(acc('MAT4', inverse)).setSkeleton(byName.root); for (const n of names) skin.addJoint(byName[n]);
const mats = {}, mesh = doc.createMesh(name);
for (const p of raw.prims) {
  let o = p.offset; const take = (T, n) => { const a = new T(bin.buffer.slice(bin.byteOffset + o, bin.byteOffset + o + n * 4)); o += n * 4; return a; }, n = p.count;
  const pos = take(Float32Array, n * 3), nor = take(Float32Array, n * 3), uv = take(Float32Array, n * 2), we = take(Float32Array, n * 4), jo = Uint16Array.from(take(Uint32Array, n * 4)), ix = take(Uint32Array, p.indices);
  mesh.addPrimitive(doc.createPrimitive().setMaterial(mats[p.material] ??= doc.createMaterial(p.material)).setIndices(acc('SCALAR', n < 65536 ? Uint16Array.from(ix) : ix))
    .setAttribute('POSITION', acc('VEC3', pos)).setAttribute('NORMAL', acc('VEC3', nor)).setAttribute('TEXCOORD_0', acc('VEC2', uv)).setAttribute('WEIGHTS_0', acc('VEC4', we)).setAttribute('JOINTS_0', acc('VEC4', jo)));
}
const holder = parentOf(skinNodes[0]); for (const n of skinNodes) { n.getMesh().dispose(); n.getSkin()?.dispose(); n.dispose(); }
const node = doc.createNode(name).setMesh(mesh).setSkin(skin); if (holder) holder.addChild(node); else root.listScenes()[0].addChild(node);
await doc.transform(prune({ keepLeaves: true, keepAttributes: true }), quantize({ pattern: /^(?!POSITION)/ }));
await io.write(`${dir}/${name}.glb`, doc);
