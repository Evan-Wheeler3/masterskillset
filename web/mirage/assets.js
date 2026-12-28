// Loads the packed models and pictures written by the build scripts, and reports progress in bytes.
import * as THREE from './lib/three.module.min.js';

export const dir = 'build/';
let sizes = {}, total = 1, done = 0, onStep = () => {};
export async function begin(names, step) {
  onStep = step; sizes = await (await fetch(dir + 'files.json')).json();
  total = names.reduce((s, n) => s + (sizes[n] || 0), 0) || 1;
}
async function pull(name) {
  const r = await fetch(dir + name); if (!r.ok) throw new Error(`Could not load ${name} (${r.status})`);
  const b = await r.blob(); done += sizes[name] || b.size; onStep(Math.min(1, done / total)); return b;
}
export const bytes = async n => (await pull(n)).arrayBuffer();
export const data = async n => JSON.parse(await (await pull(n)).text());

export async function pack(name) {
  const [j, b] = await Promise.all([data(name + '.json'), bytes(name + '.bin')]); j.bin = b; return j;
}
/** A geometry from one stored part. `ao` holds how open each point is to the sky. */
export function geometry(p, bin) {
  const g = new THREE.BufferGeometry(), n = p.n, q = new Uint16Array(bin, p.pos, n * 4), u = new Uint16Array(bin, p.uv, n * 2), nn = new Int8Array(bin, p.nor, n * 4);
  const pos = new Float32Array(n * 3), nor = new Int8Array(n * 3), uv = new Float32Array(n * 2), ao = new Uint8Array(n), k = p.span / 65535, ku = p.us / 65535;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 3; c++) { pos[i * 3 + c] = q[i * 4 + c] * k + p.lo[c]; nor[i * 3 + c] = nn[i * 4 + c]; }
    uv[i * 2] = u[i * 2] * ku + p.ul[0]; uv[i * 2 + 1] = u[i * 2 + 1] * ku + p.ul[1]; ao[i] = q[i * 4 + 3] >> 8;
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3, true));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('ao', new THREE.BufferAttribute(ao, 1, true));
  g.setIndex(new THREE.BufferAttribute(p.wide ? new Uint32Array(bin, p.idx, p.i) : new Uint16Array(bin, p.idx, p.i), 1));
  if (p.jnt !== undefined) { g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(bin, p.jnt, n * 4), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(bin, p.wgt, n * 4), 4, true)); }
  if (p.col !== undefined) g.setAttribute('tint', new THREE.BufferAttribute(new Uint8Array(bin, p.col, n * 4), 4, true));
  return g;
}
/** Several geometries with the same attributes as one. */
export function merge(list, mats) {
  const out = new THREE.BufferGeometry(); let nv = 0, ni = 0; for (const g of list) { nv += g.attributes.position.count; ni += g.index.count; }
  for (const k in list[0].attributes) {
    const a = list[0].attributes[k]; if (!list.every(g => g.attributes[k])) continue; const d = new a.array.constructor(nv * a.itemSize); let o = 0;
    for (const g of list) { d.set(g.attributes[k].array.subarray(0, g.attributes[k].count * a.itemSize), o); o += g.attributes[k].count * a.itemSize; }
    out.setAttribute(k, new THREE.BufferAttribute(d, a.itemSize, a.normalized));
  }
  const ix = new Uint32Array(ni); let v = 0, i = 0; list.forEach((g, m) => { const s = i; for (let k = 0; k < g.index.count; k++) ix[i++] = g.index.array[k] + v; v += g.attributes.position.count; if (mats) out.addGroup(s, i - s, m); });
  out.setIndex(new THREE.BufferAttribute(ix, 1)); return out;
}
let aniso = 8; export const setAniso = a => { aniso = a; };
export async function picture(name, { srgb = true, repeat = true, mip = true } = {}) {
  const blob = await pull(name); let img;
  try { img = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); }
  catch { img = new Image(); img.src = URL.createObjectURL(blob); await img.decode(); }
  const t = new THREE.Texture(img); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = mip; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.anisotropy = aniso; t.needsUpdate = true; return t;
}
