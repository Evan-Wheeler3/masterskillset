// node test.mjs (after build.mjs) : a drawing made from a known camera gives that camera and those positions back; labels; old saves.
import assert from 'assert'; import fs from 'fs'; import { solve, drawings, W, H } from './solve.js'; import { byId, readLabel, setLibrary, known, castLook } from './catalog.js'; import { sample } from './sample.js';
setLibrary(JSON.parse(fs.readFileSync(new URL('build/lib.json', import.meta.url))));
const T = Math.tan(19 * Math.PI / 180), rect = (id, c, x0, y0, x1, y1) => ({ id, c, w: 6, p: [x0, y0, x1, y0, x1, y1, x0, y1, x0, y0] });
for (const [eye, pitch, near] of [[1.6, 0, 9], [3, -.12, 11], [.6, .1, 9], [12, -.3, 32]]) {
  const px = (x, y, d) => { const cy = y - eye, f = d * Math.cos(pitch) + cy * Math.sin(pitch), u = cy * Math.cos(pitch) - d * Math.sin(pitch); return [W / 2 + x / f / (T * W / H) * W / 2, H / 2 - u / f / T * H / 2]; };
  const strokes = [], put = [['a', '#a00000', -1, near, 1.75, .3], ['b', '#00a000', 3, near + 13, 6, 2]];
  for (const [id, c, x, d, h, w] of put) { const [cx, y1] = px(x, 0, d), y0 = px(x, h, d)[1], k = px(x + w, 0, d)[0] - cx; strokes.push(rect(id, c, cx - k, y0, cx + k, y1)); }
  const hy = H / 2 + Math.tan(pitch) / T * H / 2; strokes.push({ id: 'h', c: '#000000', w: 5, p: [10, hy, 1590, hy] });
  const s = solve({ strokes, labels: { '#a00000': 'man', '#00a000': 'house', '#000000': 'horizon' } }, [], id => ({ w: 1, h: byId[id].h, d: 1 }));
  assert(Math.abs(s.eye - eye) < eye * .03, `eye ${s.eye} should be ${eye}`);
  put.forEach(([id, , x, d]) => { const o = s.objs.find(o => o.key === id); assert(Math.abs(o.depth - d) < d * .04 && Math.abs(o.x - x) < .15 + d * .01, `${id}: ${o.x},${o.depth} should be ${x},${d}`); });
}
assert.equal(drawings([rect('1', '#111111', 0, 0, 50, 50), rect('2', '#111111', 300, 0, 350, 50), rect('3', '#111111', 10, 10, 20, 20)]).length, 2);
for (const [k, want] of Object.entries({ 'cop car': /police/, 'red barn': /barn/, 'school bus': /bus/, horse: /horse/, 'fishing pole': /rod/, dog: /dog|hound|terrier|retriever|corgi/, sofa: /sofa|couch/ })) { const r = readLabel(k); assert(r?.id && byId[r.id] && want.test(r.id), `${k} gave ${r?.id}`); }
for (const k of ['man', 'woman', 'old man', 'boy', 'crowd', 'tired cop running left']) assert.equal(byId[readLabel(k).id].kind, 'c', k);
for (const id of ['x_person', 'police_car', 'tree_oak', 'x_barn', 'f_bench_painted']) { const n = known(id); assert(n == null || byId[n], `old id ${id} gave ${n}`); } // saved by version 1
assert.equal(castLook('zzz'), null);
const dim = id => ({ w: byId[id]?.w || 1, h: byId[id]?.h || 1, d: byId[id]?.d || 1 });
for (const f of sample().frames) { const s = solve(f, ['RAY', 'MAE'], dim); assert(Number.isFinite(s.eye) && s.objs.every(o => Number.isFinite(o.depth) && Number.isFinite(o.x)), f.id); }
const cu = solve(sample().frames[3], ['RAY'], dim).objs[0]; assert(cu.cut && cu.seen < .8, 'a drawn close-up stays a close-up');
console.log('ok');
