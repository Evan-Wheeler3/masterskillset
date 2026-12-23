// Grows hardwood trees with ez-tree (MIT) and saves their meshes for trees.py.
//   node grow.mjs <ez-tree package folder> <three.module.js> <output folder>
import { writeFileSync, mkdirSync, readFileSync } from 'fs'; import { register } from 'module'; import { pathToFileURL } from 'url'; import { resolve } from 'path';
const [ez, three, out] = process.argv.slice(2).map(p => resolve(p)); mkdirSync(out, { recursive: true });
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { return s === 'three' ? { url: ${JSON.stringify(pathToFileURL(three).href)}, shortCircuit: true } : n(s, c); }`));
globalThis.document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {}, style: {} }) };
const { Tree } = await import(pathToFileURL(ez + '/build/ez-tree.es.js').href);
const full = { children: { 0: 16, 1: 7, 2: 5 }, start: { 1: .2, 2: .1, 3: 0 } }, kinds = {   // preset, seed, branches, leaves, trunk thickness
  oak1: ['oak_large', 11, full, { count: 13, size: 3.3 }, .62],
  oak2: ['oak_medium', 5, full, { count: 14, size: 2.9 }, .8],
  oak3: ['oak_medium', 77, { ...full, angle: { 1: 48, 2: 40, 3: 32 } }, { count: 14, size: 2.8 }, .8],
  ash1: ['ash_large', 21, { children: { 0: 15, 1: 7, 2: 5 } }, { count: 15, size: 3.3 }, .6],
  ash2: ['ash_medium', 8, { children: { 0: 15, 1: 7, 2: 5 } }, { count: 14, size: 2.9 }, .65],
  pine: ['pine_medium', 4, { children: { 0: 130 } }, { count: 34, size: 3.2 }, .8],
};
// ez-tree numbers its leaves in 16 bits, which runs out at this many
const quads = n => Uint32Array.from({ length: n / 4 * 6 }, (_, i) => (i / 6 | 0) * 4 + [0, 1, 2, 0, 2, 3][i % 6]);
for (const [name, [preset, seed, branch, leaves, trunk]] of Object.entries(kinds)) {
  const o = JSON.parse(readFileSync(`${ez}/src/lib/presets/${preset}.json`)), t = new Tree(); o.seed = seed; for (const k in branch) Object.assign(o.branch[k], branch[k]); Object.assign(o.leaves, leaves); o.branch.radius[0] *= trunk; t.loadFromJson(o);
  const head = {}, parts = []; let at = 0;
  for (const [k, m] of [['wood', t.branchesMesh], ['leaf', t.leavesMesh]]) for (const [a, arr, T] of [['p', m.geometry.attributes.position.array, Float32Array], ['uv', m.geometry.attributes.uv.array, Float32Array], ['i', k === 'leaf' ? quads(m.geometry.attributes.position.count) : m.geometry.index.array, Uint32Array]]) { const b = Buffer.from(new T(arr).buffer); head[k + a] = [at, b.length / 4]; at += b.length; parts.push(b); }
  writeFileSync(`${out}/${name}.bin`, Buffer.concat(parts)); writeFileSync(`${out}/${name}.json`, JSON.stringify({ ...head, leaf: o.leaves.type, bark: o.bark.type })); console.log(name, head.woodi[1] / 3, 'wood', head.leafi[1] / 3, 'leaf triangles');
}
