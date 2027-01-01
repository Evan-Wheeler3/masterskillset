// node bench.mjs [first seed] [how many] [folder of another version] : how often a rough sketch is understood.
// Makes random shots whose camera and layout are known, draws each the way people do (flat side views, legs left out, things
// running off the picture, wobble, misjudged sizes, spelling slips), solves the drawing and compares. test.mjs holds the floor.
import fs from 'fs'; import os from 'os'; import { Worker, parentPort, workerData } from 'worker_threads'; import { pathToFileURL } from 'url'; import path from 'path';
const W = 1600, H = 900, T = Math.tan(19 * Math.PI / 180);
const COLORS = ['#1b1b1b', '#d93025', '#e37b1a', '#d9a400', '#2f8f4e', '#1797a6', '#2563b8', '#7b3fa0', '#d4569a', '#8a5a33'];
function rng(s) { s = (s * 7919 + 13) % 2147483647 || 1; for (let i = 0; i < 5; i++) s = s * 16807 % 2147483647; const r = () => (s = s * 16807 % 2147483647) / 2147483647; return Object.assign(r, { in: (a, b) => a + (b - a) * r(), of: a => a[Math.floor(r() * a.length)], n: s => s * Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(6.283 * r()) }); }
// Flat drawings in a unit box, y down. `open` ones have legs that may be left out.
const G = {
  stand: [[.5, .0, .72, .05, .72, .12, .5, .17, .28, .12, .28, .05, .5, 0], [.5, .17, .5, .55], [.5, .27, .1, .48], [.5, .27, .9, .48], [.5, .55, .2, 1], [.5, .55, .8, 1]],
  sit: [[.25, 0, .42, .05, .42, .17, .25, .22, .08, .17, .08, .05, .25, 0], [.25, .22, .25, .64, .85, .64, .88, 1], [.25, .36, .7, .5]],
  sideChair: [[0, 0, .05, .55, 1, .55, 1, 1], [.05, .55, .03, 1]], halfChair: [[0, 0, .04, .55, 1, .55, 1, 1]], frontChair: [[.1, .55, .1, 0, .9, 0, .9, .55], [0, .55, 1, .55, 1, .62, 0, .62, 0, .55], [.05, .62, .05, 1], [.95, .62, .95, 1]],
  table: [[0, 0, 1, 0, 1, .12, 0, .12, 0, 0], [.07, .12, .07, 1], [.93, .12, .93, 1]], halfTable: [[0, 0, 1, 0, 1, .14, 0, .14, 0, 0], [.85, .14, .86, 1], [.93, .14, .93, 1]], lineTable: [[0, .02, 1, 0], [.1, 0, .1, 1], [.9, 0, .9, 1]],
  box: [[0, 0, 1, 0, 1, 1, 0, 1, 0, 0]], shelf: [[0, 0, 1, 0, 1, 1, 0, 1, 0, 0], [0, .33, 1, .33], [0, .66, 1, .66]], window: [[0, 0, 1, 0, 1, 1, 0, 1, 0, 0], [.5, 0, .5, 1], [0, .5, 1, .5]],
  sofa: [[.1, .5, .1, 0, .9, 0, .9, .5], [0, .35, 1, .35, 1, 1, 0, 1, 0, .35]], bed: [[0, 0, 0, 1], [0, .5, 1, .5, 1, 1], [0, .8, 1, .8]],
  car: [[0, .8, 0, .5, .2, .42, .33, 0, .7, 0, .82, .42, 1, .5, 1, .8, 0, .8], [.15, .8, .2, .62, .3, .8, .22, 1, .15, .8], [.7, .8, .76, .62, .86, .8, .78, 1, .7, .8]],
  house: [[0, .4, .5, 0, 1, .4, 0, .4], [.05, .4, .05, 1, .95, 1, .95, .4], [.42, 1, .42, .65, .58, .65, .58, 1]], tree: [[.5, 1, .5, .5], [.5, .5, .1, .4, .1, .1, .5, 0, .9, .1, .9, .4, .5, .5]],
};
const THINGS = { man: ['man woman waitress cop cowboy', 'stand'], chair: ['chair', 'sideChair halfChair frontChair'], table: ['table desk', 'table halfTable lineTable'], sofa: ['sofa', 'sofa'], bed: ['bed', 'bed'], shelf: ['bookcase fridge', 'shelf box'], car: ['car taxi', 'car'], house: ['house barn', 'house'], tree: ['tree', 'tree'] };
const slip = (w, r) => { if (w.length < 4) return w; const i = 1 + Math.floor(r() * (w.length - 2)); return r() < .5 ? w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2) : w.slice(0, i) + w.slice(i + 1); };
export const KINDS = ['flat room', 'flat street', 'angled', 'horizon'];
// A shot: { frame, cam, things: [{ key, x, depth, size, mounted }], kind }
export function shot(seed, lib) {
  const r = rng(seed), kind = KINDS[seed % 4], flat = kind !== 'angled', street = kind === 'flat street' || kind === 'horizon';
  for (let go = 0; go < 400; go++) {
    const cam = flat ? { eye: street ? r.in(.8, 2.4) : r.in(.9, 1.7), pitch: r.in(-.07, .03) } : { eye: r.in(1.5, 4), pitch: -r.in(.2, .6) };
    const pr = (x, y, z) => { const c = Math.cos(cam.pitch), s = Math.sin(cam.pitch), cy = y - cam.eye, f = z * c + cy * s; return f < .2 ? null : [W / 2 + x / f / (T * W / H) * W / 2, H / 2 - (cy * c - z * s) / f / T * H / 2]; };
    const base = street ? r.in(6, 13) : flat ? r.in(2.2, 5) : r.in(4, 9), want = flat ? (street ? r.of([['man', 'car'], ['man', 'house'], ['car', 'house'], ['man', 'man', 'tree'], ['man', 'car', 'house']]) : r.of([['seated', 'table', 'window'], ['man', 'sofa'], ['bed', 'window'], ['table', 'chair'], ['man', 'table', 'chair'], ['shelf', 'man'], ['seated', 'table'], ['sofa', 'window', 'man'], ['man', 'window']])) : r.of([['table', 'man'], ['bed', 'man'], ['car', 'man'], ['table', 'shelf'], ['sofa', 'table'], ['house', 'car']]);
    const col = COLORS.toSorted(() => r() - .5), labels = {}, strokes = [], things = [], boxes = []; let bad = false, n = 0;
    const word = w => (r() < .2 ? slip(w, r) : w), warp = { s: r.in(2, 7) };
    const line = (c, pts, close) => { const p = []; for (let i = 2; i < pts.length; i += 2) { const L = Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]), m = Math.max(2, Math.ceil(L / 22)); for (let j = i === 2 ? 0 : 1; j <= m; j++) { const t = j / m; p.push(pts[i - 2] + (pts[i] - pts[i - 2]) * t + r.n(warp.s * .4), pts[i - 1] + (pts[i + 1] - pts[i - 1]) * t + r.n(warp.s * .4)); } }
      const q = []; let run = []; const end = () => { if (run.length > 3) strokes.push({ id: 's' + seed + '_' + n++, c, w: 6, p: run.map(v => +v.toFixed(1)) }); run = []; }; for (let i = 0; i < p.length; i += 2) { if (p[i] < 0 || p[i] > W || p[i + 1] < 0 || p[i + 1] > H) end(); else run.push(p[i], p[i + 1]); } end(); return q; };
    const put = (glyph, c, x, z, size, h, opts = {}) => { // flat: a picture of the front, at the size it would appear
      const a = pr(x, opts.y || 0, z), b = pr(x, (opts.y || 0) + h, z), k = pr(x + size.w / 2, 0, z); if (!a || !b || !k) return false; const e = Math.exp(r.n(.1)), hp = (a[1] - b[1]) * e, wp = (k[0] - a[0]) * 2 * Math.exp(r.n(.12)), y1 = a[1] + r.n(8), x0 = a[0] - wp / 2; if (x0 < -wp * .1 || x0 + wp > W + wp * .1 || y1 - hp < 15 || y1 > H + hp * .4 || hp < 70 || (opts.y && y1 > H)) return false;
      if (boxes.some(q => !opts.over && Math.min(q[2], x0 + wp) - Math.max(q[0], x0) > Math.min(wp, q[2] - q[0]) * .35)) return false; boxes.push([x0, y1 - hp, x0 + wp, y1]); const f = opts.flip ? -1 : 1; for (const s of G[glyph]) line(c, s.map((v, i) => i % 2 ? y1 - hp + v * hp : x0 + (f > 0 ? v : 1 - v) * wp)); return true; };
    for (const w of want) {
      if (bad) break; const c = col.pop(), first = strokes.length; let ok = false;
      for (let t = 0; t < 25 && !ok; t++) {
        strokes.length = first; const z = w === 'house' || w === 'tree' ? base * r.in(1.6, 2.8) : base * r.in(.85, 1.25), x = r.in(-1, 1) * z * T * W / H * .85, flip = r() < .5;
        if (w === 'window') { const far = base * 1.25 + r.in(.6, 2), s = { w: r.in(1, 2.2), h: r.in(.9, 1.4) }; ok = put('window', c, r.in(-.9, .9) * far * T * W / H, far, s, s.h, { y: r.in(.8, 1.1) }); if (ok) { labels[c] = word('window'); things.push({ key: strokes[first].id, mounted: true, depth: far }); } continue; }
        if (w === 'seated') { const s = { w: .5 }, c2 = col.at(-1), nb = boxes.length; ok = put(r.of(['sideChair', 'halfChair']), c, x, z, s, .88, { flip }) && strokes.length > first; if (!ok) continue; const second = strokes.length; ok = put('sit', c2, x + (flip ? -.12 : .12), z, { w: .62 }, 1.3, { flip, over: true }) && strokes.length > second; if (!ok) { boxes.length = nb; continue; } col.pop(); labels[c] = word('chair'); labels[c2] = word(r.of(['man', 'woman'])); things.push({ key: strokes[first].id, x, depth: z }, { key: strokes[second].id, x, depth: z, sits: strokes[first].id, faces: flip ? -1 : 1 }); continue; }
        const [words, glyphs] = THINGS[w], name = r.of(words.split(' ')), m = lib(name); if (!m) return null;
        if (flat) { const side = /car|bed/.test(w) || (w === 'chair'), s = { w: side ? Math.max(m.w, m.d) : w === 'chair' ? m.d : m.w }; ok = put(r.of(glyphs.split(' ')), c, x, z, w === 'man' ? { w: m.h * .36 } : s, m.h, { flip }) && strokes.length > first; }
        else if (w === 'man') ok = put('stand', c, x, z, { w: m.h * .36 }, m.h) && strokes.length > first;
        else { // drawn as a box seen at an angle, with the edges that can be seen
          const yaw = r.in(.3, 1.2), C = Math.cos(yaw), S = Math.sin(yaw), e = Math.exp(r.n(.06)), v = []; for (const j of [0, 1]) for (const [a, b] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]) v.push(pr(x + (a * m.w * C + b * m.d * S) * e, j * m.h * e, z - (-a * m.w * S + b * m.d * C) * e)); if (v.some(p => !p || p[0] < 20 || p[0] > W - 20 || p[1] < 15 || p[1] > H - 20)) continue;
          const x0 = Math.min(...v.map(p => p[0])), x1 = Math.max(...v.map(p => p[0])); if (x1 - x0 < 170 || boxes.some(q => Math.min(q[2], x1) - Math.max(q[0], x0) > 30)) continue; boxes.push([x0, 0, x1, 0]); const back = [0, 1, 2, 3].reduce((a, b) => v[b][1] < v[a][1] ? b : a), E = [[4, 5], [5, 6], [6, 7], [7, 4]], low = [0, 1, 2, 3].filter(i => i !== back);
          for (const [a, b] of E) line(c, [...v[a], ...v[b]]); for (const i of low) line(c, [...v[i], ...v[i + 4]]); if (w !== 'table') for (const i of low) for (const j of low) if (i < j && Math.abs(i - j) !== 2) line(c, [...v[i], ...v[j]]); ok = true;
        }
        if (ok) { labels[c] = word(name); things.push({ key: strokes[first].id, x, depth: z }); }
      }
      if (!ok) bad = true;
    }
    if (bad) continue; if (kind === 'horizon') { const c = col.pop(), y = H / 2 + Math.tan(cam.pitch) / T * H / 2; line(c, [8, y + r.n(5), W - 8, y + r.n(5)]); labels[c] = 'horizon'; }
    return { kind, seed, cam, things, frame: { strokes, labels, three: {} } };
  }
  return null;
}
// How far off the answer is. `ok` is what a person would accept: right tilt, right distances, believable sizes.
export function judge(s, S) {
  const deg = Math.abs(S.pitch - s.cam.pitch) * 57.3, logs = [], scale = [], bad = []; let lost = 0;
  for (const t of s.things) { const o = S.objs.find(o => o.key === t.key); if (!o || !o.read.id) { lost++; bad.push('label'); continue; } if (t.mounted) continue; logs.push(Math.abs(Math.log(o.depth / t.depth))); if (!t.sits) scale.push(Math.abs(Math.log(o.want.h / o.size.h))); if (t.sits && o.seat?.key !== t.sits) bad.push('seat'); if (t.sits && Math.sign(o.look) !== t.faces) bad.push('facing'); }
  const far = Math.max(0, ...logs), big = Math.max(0, ...scale); if (deg > 8) bad.push('tilt'); if (far > .4) bad.push('distance'); if (big > .4) bad.push('size'); return { ok: !bad.length, bad: [...new Set(bad)], deg, far, big, lost };
}
export async function run(from, n, dir = import.meta.dirname, each) {
  const at = f => import(pathToFileURL(path.resolve(dir, f))), { solve } = await at('solve.js'), { setLibrary, readLabel, byId } = await at('catalog.js'); setLibrary(JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'build/lib.json'))));
  const { byId: lib } = await at('catalog.js'), size = id => ({ w: lib[id]?.w || 1, h: lib[id]?.h || 1, d: lib[id]?.d || 1 }), sum = {};
  for (let i = from; i < from + n; i++) { const s = shot(i, w => lib[readLabel(w)?.id]); if (!s) continue; const S = solve(s.frame, [], size), j = judge(s, S), a = sum[s.kind] ??= { n: 0, ok: 0, bad: {}, deg: [], far: [] }; a.n++; a.ok += j.ok; a.deg.push(j.deg); a.far.push(j.far); for (const b of j.bad) a.bad[b] = (a.bad[b] || 0) + 1; each?.(s, S, j); }
  return sum;
}
export const rate = sum => { const v = Object.values(sum); return v.reduce((a, b) => a + b.ok, 0) / v.reduce((a, b) => a + b.n, 0); };
// The same, shared between processor cores.
export async function runAll(from, n, dir) {
  const k = Math.max(1, Math.min(4, os.availableParallelism() - 1)), parts = await Promise.all(Array.from({ length: k }, (_, i) => new Promise((ok, no) => { const a = Math.floor(n * i / k), b = Math.floor(n * (i + 1) / k), w = new Worker(new URL(import.meta.url), { workerData: { from: from + a, n: b - a, dir } }); w.on('message', ok); w.on('error', no); }))), sum = {};
  for (const p of parts) for (const [kind, q] of Object.entries(p)) { const a = sum[kind] ??= { n: 0, ok: 0, bad: {}, deg: [], far: [] }; a.n += q.n; a.ok += q.ok; a.deg.push(...q.deg); a.far.push(...q.far); for (const [b, v] of Object.entries(q.bad)) a.bad[b] = (a.bad[b] || 0) + v; } return sum;
}
if (workerData?.n != null) parentPort.postMessage(await run(workerData.from, workerData.n, workerData.dir));
else if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const [from = 1, n = 400, dir] = process.argv.slice(2), t = Date.now(), sum = await runAll(+from, +n, dir), med = a => a.sort((x, y) => x - y)[a.length >> 1];
  for (const k of KINDS) { const a = sum[k]; if (a) console.log(k.padEnd(12), `${a.ok}/${a.n}`.padEnd(9), `${Math.round(a.ok / a.n * 100)}%`.padEnd(5), `tilt off ${med(a.deg).toFixed(1)}°, distance off ${Math.round((Math.exp(med(a.far)) - 1) * 100)}%`.padEnd(42), JSON.stringify(a.bad)); }
  console.log('all', Math.round(rate(sum) * 100) + '%', `in ${((Date.now() - t) / 1000).toFixed(0)} s`);
}
