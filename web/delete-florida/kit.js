// models/kit.glb holds many things in one mesh. This takes them apart again: one geometry each, with its colours in the corners. Keep the order of make-kit.mjs
import * as THREE from 'three';
const LIST = ['mug', 'pan', 'hoe', 'snow', 'guitar', 'anchor', 'toilet', 'guard', 'bus', 'excavator', 'loco', 'light', 'jet', 'galleon', 'castle', 'moai', 'skull', 'cheese', 'pizza', 'pop', 'dozer', 'shovel'];
export async function unpack(load) {
  const { scene } = await load('models/kit.glb'), sets = LIST.map(() => ({ position: [], normal: [], color: [] })), v = new THREE.Vector3(), N = new THREE.Matrix3(); scene.updateMatrixWorld(true);
  scene.traverse(m => { if (!m.isMesh) return; const a = m.geometry.attributes, ix = m.geometry.index; N.getNormalMatrix(m.matrixWorld); for (let i = 0; i < ix.count; i++) { const o = ix.getX(i), s = sets[Math.round(a._toy.getX(o))]; v.fromBufferAttribute(a.position, o).applyMatrix4(m.matrixWorld); s.position.push(v.x, v.y, v.z); v.fromBufferAttribute(a.normal, o).applyMatrix3(N).normalize(); s.normal.push(v.x, v.y, v.z); s.color.push(a.color.getX(o), a.color.getY(o), a.color.getZ(o)); } });
  return Object.fromEntries(sets.map((s, i) => { const g = new THREE.BufferGeometry(); for (const k in s) g.setAttribute(k, new THREE.Float32BufferAttribute(s[k], 3)); g.computeBoundingSphere(); return [LIST[i], g]; }));
}
