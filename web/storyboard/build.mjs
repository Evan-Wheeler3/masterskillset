// Prepares build/ (models, thumbnails, three.js). It is about 20 MB and not in Git.
//   cd web/storyboard && npm install --ignore-scripts --prefix build three@0.170.0 @netforge/asset-library-files@0.2.0 \
//     fitout-assets@1.2.0 @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer@0.22
//   node build.mjs && python3 -m http.server     (then open http://localhost:8000)
// All models are CC0: Quaternius and Kenney through @netforge/asset-library-files, Poly Haven through fitout-assets.
import fs from 'fs'; import path from 'path'; import { createRequire } from 'module'; import { pathToFileURL } from 'url'; import { CATALOG } from './catalog.js';
const here = import.meta.dirname, out = path.join(here, 'build'), nm = path.join(out, 'node_modules'), req = createRequire(path.join(out, 'x.js')), get = m => import(pathToFileURL(req.resolve(m)));
const { NodeIO } = await get('@gltf-transform/core'), { ALL_EXTENSIONS } = await get('@gltf-transform/extensions'), { prune, dedup } = await get('@gltf-transform/functions'), { MeshoptDecoder } = await get('meshoptimizer');
await MeshoptDecoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
fs.mkdirSync(out + '/packs', { recursive: true }); fs.mkdirSync(out + '/vendor', { recursive: true });
const T = nm + '/three/'; fs.copyFileSync(T + 'build/three.module.min.js', out + '/vendor/three.module.min.js'); fs.copyFileSync(T + 'LICENSE', out + '/vendor/three-LICENSE.txt');
for (const f of ['loaders/GLTFLoader.js', 'controls/OrbitControls.js', 'utils/SkeletonUtils.js', 'utils/BufferGeometryUtils.js']) fs.writeFileSync(`${out}/vendor/${path.basename(f)}`, fs.readFileSync(`${T}examples/jsm/${f}`, 'utf8').replace('../utils/', './'));
const keep = /(idle|walk|run|sprint|sit|sitting|wave|punch|death|die|flying|jump_idle|gallop|gun_pointing)$/i; let bytes = 0, n = 0, pack = {}, size = 0; const where = {};
// Models travel as JSON packs of about 600 KB: some hosts will not serve .glb files to every visitor
const flush = () => { if (!size) return; const name = 'p' + String(new Set(Object.values(where)).size).padStart(2, '0'); fs.writeFileSync(`${out}/packs/${name}.json`, JSON.stringify(pack)); for (const id in pack) where[id] = name; pack = {}; size = 0; };
for (const { id } of CATALOG) {
  if (id.startsWith('x_')) continue; let buf;
  if (id.startsWith('f_')) { const lib = JSON.parse(fs.readFileSync(nm + '/fitout-assets/library.json')).assets, k = Object.keys(lib).find(k => 'f_' + k.replace(/[.-]/g, '_') === id); buf = Buffer.from(fs.readFileSync(`${nm}/fitout-assets/${lib[k].files.lite.path}`, 'utf8').match(/[A-Za-z0-9+/=]{2000,}/)[0], 'base64'); }
  else buf = fs.readFileSync(`${nm}/@netforge/asset-library-files/library/lowpoly/${id}.glb`);
  const d = await io.readBinary(new Uint8Array(buf)), seen = new Set(); d.getRoot().listExtensionsUsed().filter(e => e.extensionName.includes('meshopt')).forEach(e => e.dispose()); // so no decoder is needed in the browser
  for (const a of d.getRoot().listAnimations()) { const k = a.getName().split('|').pop(); if (keep.test(k) && !seen.has(k)) { seen.add(k); continue; } a.listChannels().forEach(c => c.dispose()); a.listSamplers().forEach(c => c.dispose()); a.dispose(); }
  d.setLogger({ debug() { }, info() { }, warn() { }, error: console.error }); await d.transform(prune(), dedup()); const b = await io.writeBinary(d); if (size + b.length > 6e5) flush(); pack[id] = Buffer.from(b).toString('base64'); size += b.length; bytes += b.length; n++;
}
flush(); fs.writeFileSync(out + '/packs.json', JSON.stringify(where)); console.log(`${n} models, ${(bytes / 1e6).toFixed(1)} MB`);
const { chromium } = createRequire(import.meta.url)('playwright'), { createServer } = await import('http'); // thumbnails
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' }, srv = createServer((q, r) => { const f = path.join(here, decodeURIComponent(q.url.split('?')[0])); if (q.url === '/thumbs') { r.setHeader('content-type', 'text/html'); return r.end('<script type="importmap">{"imports":{"three":"/build/vendor/three.module.min.js"}}</script><body style="margin:0"><canvas id=c></canvas>'); } if (!f.startsWith(here) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', types[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f)); }).listen(0);
const b = await chromium.launch(), p = await b.newPage(); await p.goto(`http://localhost:${srv.address().port}/thumbs`);
const url = await p.evaluate(async ids => { const { thumbs } = await import('/scene.js'); return thumbs(ids); }, CATALOG.map(c => c.id));
fs.writeFileSync(out + '/thumbs.jpg', Buffer.from(url.split(',')[1], 'base64')); fs.writeFileSync(out + '/thumbs.json', JSON.stringify(CATALOG.map(c => c.id))); await b.close(); srv.close(); console.log('thumbnails done');
