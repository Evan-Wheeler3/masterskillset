// Makes models/kit.glb: hand tools, and machines of the crew that have no moving parts. How to get the models: polyfork.mjs.   node web/delete-florida/make-kit.mjs /tmp/pf
import { empty, gather, open, pack, put } from './polyfork.mjs';
// name here: [file, how many triangles are kept, its full name]. Keep the order: kit.js has the same list
const LIST = { hoe: ['garden-hoe', 400, 'Garden Hoe'], snow: ['snow-shovel', 600, 'Snow Shovel'], camp: ['mining-shovel', 450, 'Mining Shovel'], dozer: ['crawler-bulldozer', 3400, 'Crawler Bulldozer'], shovel: ['shovel', 200, 'Shovel'] };
for (const [i, [name, [file, keep]]] of Object.entries(LIST).entries()) { const set = empty(); for (const n of (await open(file)).getRoot().listNodes()) await gather(n, set); console.log(name, put(name, set, i, keep)); }
await pack('kit', Object.values(LIST).map(l => l[2]));
