// Prepares build/: the 3D library, skies, ground textures, thumbnails and three.js. Not in Git (about 200 MB).
//   mkdir -p build && cd build && npm init -y && npm install --ignore-scripts three@0.170.0 pengcut-models-{1,2,3,4,5,6,7,8,9,10} \
//     @netforge/asset-library-files@0.2.0 @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer@0.22 mp4-muxer@5.2.2 sharp && cd ..
//   node build.mjs all        (or one step: vendor, models, repack, sky, thumbs)
// Sky and ground files come from the repo catalogue; the command is in README.md.
// Models: Polyfork (CC BY 4.0, compressed here) and Quaternius / Kenney (CC0). Skies and textures: Poly Haven (CC0). Credits are in the app.
import fs from 'fs'; import path from 'path'; import os from 'os'; import { createRequire } from 'module'; import { pathToFileURL } from 'url';
import { Worker, isMainThread, workerData, parentPort } from 'worker_threads'; import { execFileSync } from 'child_process'; import { kindOf } from './kinds.mjs';
const here = import.meta.dirname, out = path.join(here, 'build'), nm = path.join(out, 'node_modules'), req = createRequire(path.join(out, 'x.js')), get = m => import(pathToFileURL(req.resolve(m)));
const CC0 = 'rocket,speeder_a,cargo_ship,rover,tank,alien_big,mech,robot_walker,robot_large,ninja_brute,yeti,race_car,skyscraper_a,skyscraper_b,demon,ghost,wyvern,castle_a'.split(',');
const SKIP = /tile-|-decal|tab-bar|list-row|tooltip|cursor|selection-corner|gaze-reticle|side-dock|slider|progress|gizmo|radial-pie|avatar-frame|rating|scroll-bar|dialog|content-card|input-field|notification|pagination|segmented-control|stepper|modal|menu-list|colour-swatch|loading-spinner|resize-corner|hit-point-dial|spell-slot|-hand-(only|wrist)|base-hand|finger|thimble|bracelet|knuckle-ring|teleport-arc|laser-pointer|view-cube|virtual-thumb|toast-not|wrist-menu|bounding-box|axis-triad|floating-nameplate|material-swatch|-terrain-(?!blob)/;

if (!isMainThread) {
  const { NodeIO, getBounds } = await get('@gltf-transform/core'), { ALL_EXTENSIONS } = await get('@gltf-transform/extensions'), { prune, dedup, meshopt, textureCompress, resample, simplify, weld } = await get('@gltf-transform/functions'), { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } = await get('meshoptimizer'), sharp = (await get('sharp')).default;
  await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
  for (const { id, file } of workerData) try {
    const d = await io.read(file), r = d.getRoot(); d.setLogger({ debug() { }, info() { }, warn() { }, error() { } });
    r.listExtensionsUsed().filter(e => e.extensionName.includes('meshopt')).forEach(e => e.dispose());
    const b = getBounds(r.listScenes()[0]), size = b.max.map((m, i) => +(m - b.min[i]).toFixed(3)), joints = r.listSkins()[0]?.listJoints().map(j => j.getName());
    const seen = new Set(); for (const a of r.listAnimations()) { const k = a.getName().split('|').pop().replace(/^(Man_)?/i, ''); if (/^(idle|walk|run|swim|fly|flying|gallop|flying_idle|fast_flying)$/i.test(k) && !seen.has(k)) { seen.add(k); a.setName(k); continue; } a.listChannels().forEach(c => c.dispose()); a.listSamplers().forEach(c => c.dispose()); a.dispose(); }
    let tris = 0; for (const m of r.listMeshes()) for (const p of m.listPrimitives()) tris += (p.getIndices()?.getCount() || p.getAttribute('POSITION').getCount()) / 3;
    await d.transform(dedup(), prune(), resample(), ...(tris > 14000 ? [weld(), simplify({ simplifier: MeshoptSimplifier, ratio: Math.max(.25, 12000 / tris), error: .004 })] : []), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], quality: 82 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
    parentPort.postMessage({ id, size, kind: kindOf(id, joints, size), buf: await io.writeBinary(d) });
  } catch (e) { parentPort.postMessage({ id, err: String(e.message).slice(0, 200) }); }
} else {
  const step = process.argv[2] || 'all', on = s => step === 'all' || step === s;
  if (on('vendor')) {
    fs.mkdirSync(out + '/vendor', { recursive: true }); const T = nm + '/three/';
    fs.copyFileSync(T + 'build/three.module.min.js', out + '/vendor/three.module.min.js'); fs.copyFileSync(T + 'LICENSE', out + '/vendor/three-LICENSE.txt');
    for (const f of ['loaders/GLTFLoader.js', 'controls/OrbitControls.js', 'utils/SkeletonUtils.js', 'utils/BufferGeometryUtils.js']) fs.writeFileSync(`${out}/vendor/${path.basename(f)}`, fs.readFileSync(`${T}examples/jsm/${f}`, 'utf8').replace('../utils/', './'));
    fs.copyFileSync(nm + '/mp4-muxer/build/mp4-muxer.mjs', out + '/vendor/mp4-muxer.js'); fs.copyFileSync(nm + '/mp4-muxer/LICENSE', out + '/vendor/mp4-muxer-LICENSE.txt');
    for (const [a, b] of [['meshopt_decoder.module.js', 'meshopt_decoder.js'], ['meshopt_decoder_reference.js', 'meshopt_reference.js']]) fs.copyFileSync(`${nm}/meshoptimizer/${a}`, `${out}/vendor/${b}`);
  }
  if (on('models')) {
    const jobs = [], title = {}, seen = {};
    for (let i = 1; i <= 10; i++) {
      const dir = `${nm}/pengcut-models-${i}`;
      for (const m of fs.readFileSync(dir + '/CREDITS.md', 'utf8').matchAll(/`glb\/(.+?)\.glb`: (.+?) by Polyfork \((\S+?)\)/g)) title[m[1]] = m[2];
      for (const f of fs.readdirSync(dir + '/glb')) { const raw = f.slice(0, -4); if (SKIP.test(raw)) continue; jobs.push({ raw, file: `${dir}/glb/${f}` }); }
    }
    jobs.sort((a, b) => (a.raw < b.raw ? -1 : 1)); for (const j of jobs) { const n = j.raw.replace(/-([0-9a-f]{6}|base)$/, ''); seen[n] = (seen[n] || 0) + 1; j.id = seen[n] > 1 ? n + '-' + seen[n] : n; title[j.id] = title[j.raw]; }
    for (const id of CC0) { const file = `${nm}/@netforge/asset-library-files/library/lowpoly/${id}.glb`; if (fs.existsSync(file)) jobs.push({ id, file }); }
    const N = Math.max(1, os.cpus().length - 1), done = []; let bad = 0;
    await Promise.all([...Array(N)].map((_, i) => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: jobs.filter((_, j) => j % N === i).map(({ id, file }) => ({ id, file })) }); w.on('message', m => m.err ? (bad++, console.log(m.id, m.err)) : done.push(m)); w.on('error', no); w.on('exit', ok); })));
    // Models travel as JSON packs of about 350 KB: some hosts will not serve .glb files to every visitor
    fs.rmSync(out + '/packs', { recursive: true, force: true }); fs.mkdirSync(out + '/packs', { recursive: true });
    done.sort((a, b) => a.kind + a.id < b.kind + b.id ? -1 : 1); let pack = {}, size = 0, n = 0, bytes = 0; const lib = [];
    const flush = () => { if (size) fs.writeFileSync(`${out}/packs/${n++}.json`, JSON.stringify(pack)); pack = {}; size = 0; };
    for (const m of done) { if (size && size + m.buf.length > 3.5e5) flush(); pack[m.id] = Buffer.from(m.buf).toString('base64'); size += m.buf.length; bytes += m.buf.length; lib.push([m.id, title[m.id] || m.id.replace(/_/g, ' '), m.kind, ...m.size, n]); } flush();
    fs.writeFileSync(out + '/lib.json', JSON.stringify(lib)); console.log(`${lib.length} models in ${n} packs, ${(bytes / 1e6).toFixed(0)} MB, ${bad} failed`);
  }
  if (on('models') || on('repack')) { // models that everyday labels use go in small packs, the long tail in big ones: quick frames, fewer files
    const c = await import('./catalog.js'), lib = JSON.parse(fs.readFileSync(out + '/lib.json')), src = ['catalog.js', 'world.js', 'scene.js'].map(f => fs.readFileSync(path.join(here, f), 'utf8')).join('\n'), at = lib[0].length - 1, all = {};
    for (const f of fs.readdirSync(out + '/packs')) Object.assign(all, JSON.parse(fs.readFileSync(`${out}/packs/${f}`))); c.setLibrary(lib);
    const common = r => new RegExp(`(^|[^a-z0-9-])${r[0]}([^a-z0-9-]|$)`, 'm').test(src) || c.readLabel(r[0].replace(/-/g, ' ').split(' ').at(-1))?.id === r[0]; let pack = {}, size = 0, n = 0; const files = [], flush = () => { if (size) files.push(pack), n++; pack = {}; size = 0; }, first = lib.filter(common), rest = lib.filter(r => !first.includes(r));
    for (const [rows, max] of [[first, 4.7e5], [rest, 2.6e6]]) { for (const r of rows) { const b = all[r[0]]; if (!b) throw Error('no model ' + r[0]); if (size && size + b.length > max) flush(); pack[r[0]] = b; size += b.length; r[at] = n; } flush(); }
    fs.rmSync(out + '/packs', { recursive: true, force: true }); fs.mkdirSync(out + '/packs'); files.forEach((p, i) => fs.writeFileSync(`${out}/packs/${i}.json`, JSON.stringify(p))); fs.writeFileSync(out + '/lib.json', JSON.stringify(lib)); console.log(`${first.length} common, ${rest.length} other, ${n} packs`);
  }
  if (on('sky')) {
    const sharp = (await get('sharp')).default, dl = path.join(here, '../../assets/downloads'), dest = out + '/env'; fs.mkdirSync(dest, { recursive: true });
    const sky = { day: 'kloofendal_48d_partly_cloudy_puresky', golden: 'belfast_sunset_puresky', overcast: 'overcast_soil_puresky', night: 'dikhololo_night', dusk: 'qwantani_dusk_2_puresky' };
    execFileSync('python3', ['-I', path.join(here, 'sky.py'), dl, dest, ...Object.entries(sky).flat()], { stdio: 'inherit' });
    const tex = { grass: ['terrain/aerial_grass_rock', 'diff'], forest: ['terrain/forrest_ground_01', 'diff'], sand: ['terrain/gravelly_sand', 'diff'], snow: ['terrain/snow_02', 'diff'], dirt: ['terrain/brown_mud_dry', 'diff'], asphalt: ['materials/asphalt_02', 'diff'], concrete: ['materials/concrete_floor_worn_001', 'diff'], wood: ['materials/wood_floor_worn', 'diff'] };
    for (const [k, [p, d]] of Object.entries(tex)) { const dir = `${dl}/${p}/1k`, f = fs.readdirSync(dir); await sharp(`${dir}/${f.find(x => x.includes('_' + d))}`).resize(1024).webp({ quality: 78 }).toFile(`${dest}/${k}.webp`); await sharp(`${dir}/${f.find(x => x.includes('nor_dx'))}`).resize(512).removeAlpha().toColourspace('srgb').webp({ quality: 80 }).toFile(`${dest}/${k}_n.webp`); }
    console.log('sky and ground done');
  }
  if (on('thumbs')) {
    const { chromium } = createRequire(import.meta.url)('playwright'), { createServer } = await import('http');
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg' }, srv = createServer((q, r) => { const f = path.join(here, decodeURIComponent(q.url.split('?')[0])); if (q.url === '/thumbs') { r.setHeader('content-type', 'text/html'); return r.end('<script type="importmap">{"imports":{"three":"/build/vendor/three.module.min.js"}}</script>'); } if (!f.startsWith(here) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', types[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f)); }).listen(0);
    const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] }), ids = JSON.parse(fs.readFileSync(out + '/lib.json')).map(l => l[0]), size = 400, sheets = [...Array(Math.ceil(ids.length / size)).keys()]; fs.mkdirSync(out + '/thumbs', { recursive: true });
    const run = async () => { const p = await b.newPage(); p.on('pageerror', e => console.log(e.message)); await p.goto(`http://localhost:${srv.address().port}/thumbs`); while (sheets.length) { const s = sheets.shift(), url = await p.evaluate(async ids => { const { thumbs } = await import('/scene.js'); return thumbs(ids); }, ids.slice(s * size, s * size + size)); fs.writeFileSync(`${out}/thumbs/${s}.webp`, Buffer.from(url.split(',')[1], 'base64')); console.log('thumbs', s); } };
    await Promise.all([run(), run(), run()]); await b.close(); srv.close();
  }
}
