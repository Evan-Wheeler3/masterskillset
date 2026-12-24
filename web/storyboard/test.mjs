// node test.mjs (after build.mjs) : a drawing made from a known camera gives that camera and those positions back; labels; old saves.
import assert from 'assert'; import fs from 'fs'; import { solve, drawings, W, H } from './solve.js'; import { byId, readLabel, setLibrary, known, castLook } from './catalog.js'; import { sample } from './sample.js'; import { project, shape } from './view.js';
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
// Drawn in perspective: a car seen from a known camera, then a real sketch of a hospital room from above
for (const [eye, pitch, yaw] of [[1.7, -.12, .7], [5, -.35, .4], [2.6, -.25, 2.2]]) {
  const cam = { eye, pitch }, z = -8, size = dim('muscle-car-60s'), out = shape(cam, size, yaw, .5, z), foot = project(cam, 3, 0, z), top = project(cam, 3, 1.75, z), id = readLabel('man').id, h = dim(id).h, head = project(cam, 3, h, z);
  const s = solve({ strokes: [{ id: 'c', c: '#aa0000', w: 6, p: [...out, out[0]].flat() }, rect('m', '#000000', foot[0] - 25, head[1], foot[0] + 25, foot[1])], labels: { '#aa0000': 'muscle car', '#000000': 'man' } }, [], i => (/muscle/.test(i) ? size : dim(i))), c = s.objs.find(o => o.key === 'c'), off = Math.abs(((c.fit.yaw - yaw) % Math.PI + Math.PI * 1.5) % Math.PI - Math.PI / 2);
  assert(top && off < .3, `car turned ${c.fit.yaw} should be ${yaw}`); assert(Math.abs(s.pitch - pitch) < .1 && Math.abs(Math.log(s.eye / eye)) < .3, `camera ${s.eye},${s.pitch} should be ${eye},${pitch}`);
}
const K=1600/920,q=(id,c,...p)=>({id,c,w:7,p:p.map((v,i)=>Math.round(i%2?(v-398)*K:v*K))});
const bed={strokes:[
q('w1','#8a5a32',32,732,72,725,105,702,135,690,176,675,175,600,165,550,150,530,138,520,138,500,155,498,285,461,291,465,293,520,298,580,303,640,310,643,350,628,450,590,500,570,555,558,543,520,540,430,550,408,550,398),
q('w2','#8a5a32',540,548,590,550,625,572,680,603,740,607,780,625,850,642,875,655,890,668,898,682),
q('b1','#d9342b',525,608,505,620,580,580,650,581,690,592,744,635,700,655,696,672,650,692,610,715,540,775,480,812,430,838,400,866,382,870,362,825,330,790,291,763,291,752,330,730,380,700,440,655,480,630,505,612,528,606),
q('m1','#1a1a1a',664,604,640,596,605,602,591,620,592,642,625,655,664,662,685,635,686,615,650,597),
q('m2','#1a1a1a',610,660,585,658,540,685,500,712,445,737),q('m3','#1a1a1a',499,684,520,705,545,718,573,724),q('m4','#1a1a1a',450,738,376,741,376,746,460,750,461,780,452,795,448,806),
q('h1','#1b96a5',762,574,831,574,824,530,817,483,699,485,703,560,720,570,770,584,773,700,780,706,786,700,788,574),q('h2','#1b96a5',786,697,819,702,819,731,800,731,765,718,741,712,741,698,775,698),
q('l1','#d9a400',188,646,230,675,265,700,290,735,345,755,390,805,430,853,434,880,445,905,475,916),q('l2','#d9a400',298,640,330,662,380,712,440,735,452,755,455,785,480,815,515,855,545,868,570,902)],
labels:{'#8a5a32':'wall and doorway','#d9342b':'hospital bed','#1a1a1a':'man','#1b96a5':'heartbeat monitor','#d9a400':'light rays'}};
{ const s = solve({ ...bed, three: { over: {} } }, [], dim), o = k => s.objs.find(o => o.key === k); assert.deepEqual(s.missing, []); assert(s.sp.rays && s.room.kind === 'corner' && s.room.walls.some(w => w.doors.length), 'a room corner with a doorway and light rays'); assert(s.pitch < -.3 && s.eye > 2, 'seen from above'); assert(o('b1').fit && Math.abs(Math.sin(2 * o('b1').fit.yaw)) > .7, 'the bed is on the diagonal'); assert(o('m1').lie, 'the man lies down'); assert(o('h1').read.id === 'vital-signs-monitor' && o('h1').x > 1); }
for (const [k, want] of Object.entries({ 'heart monitor': 'vital-signs-monitor', 'iv stand': 'iv-drip-stand', 'light rays': '*rays', 'wall and doorway': '*room', 'pool of blood': '*blood', 'man against wall': 'c', 'fire truck': 'v', 'xylophone gremlin': null })) { const r = readLabel(k), got = r.special ? '*' + r.special : r.id; assert(got === want || byId[got]?.kind === want, `${k} gave ${got}`); }
console.log('ok');
