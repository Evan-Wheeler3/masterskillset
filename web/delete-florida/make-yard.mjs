// Makes models/yard.glb and yard-parts.js: the machines you drive, by Polyfork (CC BY 4.0). Every part that moves stays a part of its own, and yard-parts.js says where each one turns.
// How to get the models: polyfork.mjs.   node web/delete-florida/make-yard.mjs /tmp/pf
import { writeFileSync } from 'node:fs'; import { empty, gather, mul, open, pack, put } from './polyfork.mjs';
const MOVES = /^(turntable|boom|boom-lower|boom-upper|dipper|bucket|blade-lift|blade-pitch|lift-arm|tilt|steer-hitch|loader-boom|loader-bucket|dig-boom|dig-chain|quick-hitch|swing-bracket|lift|wheel-\w+|steer-bar)$/;
// drop: what is left out. flip: its working end is at the back. still: these parts do not move after all
const LIST = {
  atv: ['snowmobile', 'Snowmobile', { drop: /^(ski|windscreen)/, low: .3, up: .1, rims: [[.47, .6], [-.47, .6], [.49, -.72], [-.49, -.72]] }], mower: ['riding-lawn-tractor', 'Riding Lawn Tractor', {}], tractor: ['compact-tractor', 'Compact Tractor', {}],
  skid: ['skid-steer-loader', 'Skid Steer Loader', {}], mini: ['mini-excavator', 'Mini Excavator', { drop: /^blade-ram/ }], trencher: ['chain-trencher', 'Chain Trencher', {}], backhoe: ['backhoe-loader', 'Backhoe Loader', { flip: true }], loader: ['wheeled-loader', 'Wheeled Loader', {}], digger: ['tracked-excavator', 'Tracked Excavator', {}],
  dozer: ['crawler-bulldozer', 'Crawler Bulldozer', { still: /^turntable$/ }], carrier: ['multi-wheel-crawler-loader', 'Multi Wheel Crawler Loader', { still: /^turntable$/ }], crane: ['mobile-crane', 'Mobile Crane', { drop: /^(load|slung|fall|hook|crane-hook|jack|outrigger)/ }],
  plough: ['horse-plough', 'Horse Plough', {}], anchor: ['ship-anchor', 'Ship Anchor', { drop: /^chain/ }], driver: ['groundworker', 'Groundworker', { sit: true }],
};
const parts = {}; let toy = 0; const at = n => mul(n.getWorldMatrix(), [0, 0, 0], 1), r3 = v => +v.toFixed(3);
// Sits down: bent at the hip and the knee, hands at a wheel. [bone, turn about x, y, z]
const SIT = { LeftUpLeg: [-1.45, 0, .1], RightUpLeg: [-1.45, 0, -.1], LeftLeg: [1.25, 0, 0], RightLeg: [1.25, 0, 0], LeftArm: [0, -1.15, -.75], RightArm: [0, 1.15, .75], LeftForeArm: [0, -.5, 0], RightForeArm: [0, .5, 0], Spine: [.06, 0, 0] };
const quat = (x, y, z) => { const [a, b, c] = [x, y, z].map(v => Math.cos(v / 2)), [p, q, r] = [x, y, z].map(v => Math.sin(v / 2)); return [p * b * c + a * q * r, a * q * c - p * b * r, a * b * r + p * q * c, a * b * c - p * q * r]; };
for (const [name, [file, , o]] of Object.entries(LIST)) {
  const d = await open(file), nodes = d.getRoot().listScenes()[0].listChildren(), list = [], sets = []; if (o.sit) for (const n of d.getRoot().listNodes()) if (SIT[n.getName()]) n.setRotation(quat(...SIT[n.getName()]));
  const add = (id, up, pos) => { list.push([id, up, ...pos.map(r3)]); sets.push(empty()); return list.length - 1; }, walk = async (n, k) => { const id = n.getName(); if (o.drop?.test(id)) return; if (MOVES.test(id) && !o.still?.test(id)) { const p = at(n), q = worlds[k]; worlds.push(p); k = add(id, k, p.map((v, i) => v - q[i])); } const low = o.low && id === 'machine' ? (...c) => Math.max(...c.map(p => p[1])) > o.low : undefined; await gather(n, sets[k], worlds[k], low); for (const c of n.listChildren()) await walk(c, k); }, worlds = [[0, 0, 0]];
  add(name, -1, [0, 0, 0]); for (const n of nodes) await walk(n, 0);
  // The four-wheeler: nobody had one, so it is a snowmobile without its skis on the wheels of a lawn tractor
  if (o.rims) { const w = (await open('riding-lawn-tractor')).getRoot().listNodes().filter(n => /^wheel-r[lr]$/.test(n.getName())); for (const [i, [x, z]] of o.rims.entries()) { const src = w.find(n => at(n)[0] > 0 === x > 0), k = add('wheel-' + i, 0, [x, .27 - o.up, z]); for (const m of [src, ...src.listChildren()]) await gather(m, sets[k], at(src)); } }
  let n = 0; list.forEach((p, i) => { const s = sets[i]; if (o.flip) { for (const a of [s.P, s.N]) for (let j = 0; j < a.length; j += 3) { a[j] = -a[j]; a[j + 2] = -a[j + 2]; } p[2] = -p[2]; p[4] = -p[4]; } if (o.up && i === 0) for (let j = 1; j < s.P.length; j += 3) s.P[j] += 0; if (s.I.length) { n += put(`${name}-${p[0]}`, s, toy); p.push(toy++); } else p.push(-1); }); parts[name] = list; console.log(name, n, list.map(p => p[0]).join(' '));
}
writeFileSync(new URL('yard-parts.js', import.meta.url), `// Made by make-yard.mjs. Of each machine its parts: name, which part it hangs on, where it turns (x, y, z, in metres from that part) and its number in models/yard.glb\nexport const PARTS = {\n${Object.entries(parts).map(([k, l]) => `  ${k}: ${JSON.stringify(l)},`).join('\n')}\n};\n`);
await pack('yard', Object.values(LIST).map(l => l[1]));
