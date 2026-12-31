// Loads models packed by scripts/pack_model.mjs. Shared pictures and geometry are freed with free(object).
//   const load = models(renderer, done => bar(done)); const { scene, animations } = await load('models/chest.glb');
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
export function models(renderer, progress) {
  const ktx = new KTX2Loader().setTranscoderPath(new URL('../three-0.180.0/addons/libs/basis/', import.meta.url).href).detectSupport(renderer), gltf = new GLTFLoader().setKTX2Loader(ktx).setMeshoptDecoder(MeshoptDecoder), kept = new Map(); let asked = 0, done = 0;
  return url => { if (!kept.has(url)) { asked++; const p = gltf.loadAsync(url).finally(() => progress?.(++done / asked)); p.catch(() => kept.delete(url)); kept.set(url, p); } return kept.get(url); };
}
export function free(root) { const seen = new Set(); root.traverse(o => { for (const m of [o.material].flat()) if (m && !seen.has(m)) { seen.add(m); for (const v of Object.values(m)) if (v?.isTexture) v.dispose(); m.dispose(); } o.geometry?.dispose(); o.skeleton?.dispose?.(); }); root.removeFromParent(); }
