// People: everyone wears the same suit, in their own colours. body() makes one, reach() brings a hand to a place.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { character } from '../kit/v1/character.js';
import { suitMats } from './look.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export function people(scene, P, sg) {
  const body = (env) => { const root = clone(sg.scene), mats = suitMats(P, env), c = character(THREE, root, sg.animations, { walk: 1.35, run: 3.4 }), kill = []; root.traverse(o => { if (o.isMesh) { if (!o.isSkinnedMesh) return kill.push(o); o.material = mats[o.material.name.replace(/\..*/, '')] || mats.hard; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } }); kill.forEach(o => o.removeFromParent()); const g = new THREE.Group(); g.add(root); scene.add(g); return { g, root, c, mats, bone: n => root.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(n)), env(e) { for (const m of Object.values(mats)) if (m.envMap !== e) m.envMap = e; } }; };
  // By turning the upper arm and the forearm
  const A = V(), B = V(), C = V(), D = V(), H = V(), pole = V(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), aim = (bone, from, to, want) => { C.copy(to).sub(from).normalize(); D.copy(want).sub(from).normalize(); qa.setFromUnitVectors(C, D); bone.getWorldQuaternion(qb); qa.multiply(qb); bone.parent.getWorldQuaternion(qb).invert(); bone.quaternion.copy(qb.multiply(qa)); bone.updateWorldMatrix(false, true); };
  const reach = (b, s, target, k = 1) => { const u = b.bone('DEF-upper_arm.' + s), f = b.bone('DEF-forearm.' + s), h = b.bone('DEF-hand.' + s); if (!u || k <= 0) return; const was = [u.quaternion.clone(), f.quaternion.clone()]; u.getWorldPosition(A); f.getWorldPosition(B); h.getWorldPosition(H); const l1 = A.distanceTo(B), l2 = B.distanceTo(H), d = Math.min(A.distanceTo(target), (l1 + l2) * .995), dir = pole.copy(target).sub(A).normalize().clone(), x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), y = Math.sqrt(Math.max(0, l1 * l1 - x * x)), side = V(s === 'L' ? .45 : -.45, -1, -.25).applyQuaternion(b.g.quaternion); side.addScaledVector(dir, -side.dot(dir)).normalize(); const elbow = A.clone().addScaledVector(dir, x).addScaledVector(side, y); aim(u, A, B, elbow); f.getWorldPosition(B); h.getWorldPosition(H); aim(f, B, H, target); if (k < 1) { u.quaternion.slerpQuaternions(was[0], u.quaternion.clone(), k); f.quaternion.slerpQuaternions(was[1], f.quaternion.clone(), k); } b.root.updateWorldMatrix(false, true); };
  // Something held out in the right hand, pointing where the body faces
  const hand = V(), hold = (b, thing) => { b.bone('DEF-hand.R').getWorldPosition(hand); thing.position.copy(hand); thing.quaternion.copy(b.g.quaternion); thing.translateX(0); thing.translateY(.035); thing.translateZ(.075); };
  // Colours for who somebody is
  const wear = (b, cloth, hard, visor) => { b.mats.cloth.color.set(cloth); b.mats.hard.color.set(hard); if (visor) b.mats.visor.color.set(visor); };
  return { body, reach, hold, wear };
}
