#!/usr/bin/env node
// The gate. Measures web projects against standards/limits.json and fails on anything new.
//   node scripts/check.mjs skyray                 one project (its folder name, or a path)
//   node scripts/check.mjs --all [--jobs 3]       every web project
//   node scripts/check.mjs --changed <git ref>    only projects changed since that commit (for CI)
//   node scripts/check.mjs --guard <git ref>      the list of allowed old failures may only get shorter
//   --static    skip the browser     --live    measure the copy on the games site     --json    machine-readable result
// These readings change from moment to moment, so an old failure counts as fixed only when it is 20% under the limit
//   --accept    write today's failures to standards/baseline.json. It can only shorten the list; --first allows adding
import { execFileSync, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { proof } from '../web/kit/v1/story.js'; import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Node ignores the proxy unless asked
if (process.env.HTTPS_PROXY && !process.env.NODE_USE_ENV_PROXY) process.exit(spawnSync(process.execPath, ['--disable-warning=UNDICI-EHPA', ...process.argv.slice(1)], { stdio: 'inherit', env: { ...process.env, NODE_USE_ENV_PROXY: '1' } }).status ?? 1);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SITE = 'https://evan-wheeler3.github.io/masterskillset/';
const read = f => JSON.parse(readFileSync(path.join(ROOT, f), 'utf8')), LIMITS = read('standards/limits.json'), BASE = 'standards/baseline.json', INDEX = readFileSync(path.join(ROOT, 'README.md'), 'utf8');
const args = process.argv.slice(2), VALUED = ['--jobs', '--changed', '--guard'], flag = n => args.includes(n), val = n => args[args.indexOf(n) + 1];
const names = args.filter((a, i) => !a.startsWith('--') && !VALUED.includes(args[i - 1])).map(a => path.basename(path.resolve(a)));
const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 });
const every = () => readdirSync(path.join(ROOT, 'web')).filter(d => existsSync(path.join(ROOT, 'web', d, 'index.html')) || existsSync(path.join(ROOT, 'web', d, 'project.json'))).filter(d => d !== 'kit');
function chosen() {
  if (flag('--all')) return every();
  if (flag('--changed')) {
    const files = git('diff', '--name-only', `${val('--changed')}...HEAD`).split('\n'), all = every();
    return files.some(f => /^web\/kit\//.test(f)) ? all.filter(d => usesKit(d) || files.some(f => f.startsWith(`web/${d}/`))) : all.filter(d => files.some(f => f.startsWith(`web/${d}/`)));
  }
  return names;
}
const sources = d => git('ls-files', '-co', '--exclude-standard', `web/${d}`).split('\n').filter(f => f && existsSync(path.join(ROOT, f)));
const isCode = f => /\.(js|mjs|html)$/.test(f) && !/\/(lib|vendor|node_modules|app|tools|build)\//.test(f);
const text = f => readFileSync(path.join(ROOT, f), 'utf8');
const usesKit = d => sources(d).filter(isCode).some(f => text(f).includes('../kit/'));

// ---- What can be read from the files
function statics(d) {
  const out = [], add = (id, ok, note, warn) => out.push({ id, ok: !!ok, note, warn }), dir = path.join(ROOT, 'web', d), manifest = path.join(dir, 'project.json');
  let p = null; try { p = JSON.parse(readFileSync(manifest, 'utf8')); } catch (e) { add('manifest', false, `web/${d}/project.json: ${existsSync(manifest) ? e.message : 'missing'}`); return { p: { name: d }, out }; }
  const bad = ['name', 'about', 'status', 'credits'].filter(k => !p[k]); if (!['live', 'draft'].includes(p.status)) bad.push('status must be live or draft'); if (p.status === 'live' && !p.site) bad.push('site'); for (const [k, v] of Object.entries(p.limits || {})) if (!v.why || !(k in LIMITS.web)) bad.push(`limits.${k} needs {"max", "why"}`);
  add('manifest', !bad.length, bad.join(', '));
  const play = p.play || 'index.html', files = sources(d), code = files.filter(isCode), all = code.map(text).join('\n'), html = existsSync(path.join(dir, play)) ? readFileSync(path.join(dir, play), 'utf8') : '';
  add('readme', existsSync(path.join(dir, 'README.md')), 'README.md is missing');
  const head = [[/<html[^>]* lang=/, 'lang'], [/<title>[^<]+/, 'title'], [/name="viewport"/, 'viewport'], [/name="description"/, 'description']].filter(([r]) => !r.test(html)).map(x => x[1]); add('page', !head.length, `index.html lacks: ${head.join(', ')}`);
  add('index', INDEX.includes(`web/${d}`), 'README.md has no line for it');
  const models = files.filter(f => f.startsWith(`web/${d}/models/`) && f.endsWith('.glb'));
  if (models.length) { const r = spawnSync('node', ['scripts/asset.mjs', 'check', ...models], { cwd: ROOT, encoding: 'utf8' }); if (r.status === 2) add('models', true, 'not checked. Run: npm ci --prefix scripts', true); else add('models', !r.status, r.stdout.trim().split('\n').filter(l => !l.startsWith('ok')).map(l => l.trim()).join(' ').slice(0, 300)); }
  const stories = files.filter(f => f.startsWith(`web/${d}/`) && f.endsWith('.story.txt')); if (stories.length) { const wrong = stories.flatMap(f => proof(readFileSync(path.join(ROOT, f), 'utf8'), { called: true }).map(w => `${path.basename(f)} ${w}`)); add('story', !wrong.length, wrong.slice(0, 4).join('; ')); }
  const sounds = files.filter(f => f.startsWith(`web/${d}/sounds/`) && f.endsWith('.mp3')), book = path.join(dir, 'credits.json');
  if (sounds.length && existsSync(book)) { const r = spawnSync('node', ['scripts/sound.mjs', 'check', ...sounds], { cwd: ROOT, encoding: 'utf8' }); add('sounds', !r.status, (r.stdout + r.stderr).trim().split('\n').filter(l => !l.startsWith('ok')).map(l => l.trim()).join(' ').slice(0, 300)); }
  const versions = [...new Set([...all.matchAll(/three@(\d+\.\d+\.\d+)/g)].map(m => m[1]))]; for (const f of files.filter(f => /three[^/]*\.js$/.test(f))) { const m = text(f).match(/(?:const [\w$]+|REVISION) ?= ?["'](1\d\d)["']/); if (m) versions.push(`0.${m[1]}.0`); }
  const old = [...new Set(versions)].filter(v => v !== LIMITS.three); add('three', !old.length, `three.js ${old.join(', ')}; the standard is ${LIMITS.three}`);
  const cdn = [...new Set([...all.matchAll(/https:\/\/(cdn\.jsdelivr\.net|unpkg\.com|esm\.sh|cdnjs\.cloudflare\.com)/g)].map(m => m[1]))]; add('no-cdn', !cdn.length, `loads code from ${cdn.join(', ')}; use web/kit instead`);
  add('pauses', /visibilitychange|kit\/v1\/audio\.js/.test(all) || !/AudioContext|new Audio\(|<audio/.test(all), 'its sound goes on in a hidden tab (no visibilitychange)');
  add('credits', p.credits === 'none' || existsSync(path.join(dir, p.credits || '-')), p.credits ? `${p.credits} is missing` : 'project.json has no credits');
  const heavy = files.map(f => [f, statSync(path.join(ROOT, f)).size / 1e6]), sum = heavy.reduce((a, b) => a + b[1], 0), max = lim(p, 'fileMB'), big = heavy.filter(x => x[1] > max);
  add('files', !big.length && sum <= lim(p, 'folderMB'), `${sum.toFixed(1)} MB in Git (limit ${lim(p, 'folderMB')})${big.map(b => `, ${b[0]} is ${b[1].toFixed(1)} MB`).join('')}`);
  const leak = code.filter(f => /AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{30,}|sk-(ant-)?[A-Za-z0-9_-]{30,}|-----BEGIN [A-Z ]*PRIVATE KEY|GOCSPX-/.test(text(f))); add('no-keys', !leak.length, `looks like a key in ${leak.join(', ')}`);
  if (!p.test) add('test', false, 'project.json names no test');
  else { const r = spawnSync(p.test, { cwd: ROOT, shell: true, encoding: 'utf8', timeout: 100000 }); const why = (r.stdout + r.stderr).trim().split('\n').slice(-3).join(' / ').slice(0, 300); if (r.status && /ENOENT[\s\S]*build\//.test(r.stdout + r.stderr) && !existsSync(path.join(dir, 'build'))) add('test', true, 'needs the built files; not run', true); else add('test', r.status === 0, r.error ? `"${p.test}" took over 100 seconds` : `"${p.test}" failed: ${why}`); }
  return { p, out, play };
}
const lim = (p, k) => p.limits?.[k]?.max ?? LIMITS.web[k];

// ---- What only a browser can tell
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', json: 'application/json', css: 'text/css', wasm: 'application/wasm', svg: 'image/svg+xml', webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png', mp3: 'audio/mpeg', glb: 'model/gltf-binary' };
// Built files that are not here are borrowed from the site, so that the code that is here gets tested, not the live copy of it
const lent = new Map(), borrow = f => { const [, d, ...rest] = path.relative(ROOT, f).split(path.sep), pj = path.join(ROOT, 'web', d || '-', 'project.json'); if (!existsSync(pj)) return null; const p = read(path.relative(ROOT, pj)), home = path.dirname(p.play || 'index.html'); if (!p.build || !p.site || existsSync(path.join(ROOT, 'web', d, p.build))) return null; const u = `${SITE}${p.site}/${path.posix.relative(home, rest.join('/'))}`; if (!lent.has(u)) lent.set(u, fetch(u).then(async r => r.ok ? Buffer.from(await r.arrayBuffer()) : null, () => null)); return lent.get(u); };
const serve = () => new Promise(ok => { const s = createServer((q, r) => { let f = path.join(ROOT, 'web', decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!f.startsWith(path.join(ROOT, 'web'))) { r.writeHead(403).end(); return; } if (existsSync(f) && statSync(f).isDirectory()) f = path.join(f, 'index.html'); if (/favicon\.ico$/.test(f)) { r.writeHead(204).end(); return; } if (!existsSync(f)) { Promise.resolve(borrow(f)).then(b => b ? r.writeHead(200, { 'content-type': TYPES[path.extname(f).slice(1)] || 'application/octet-stream', 'content-length': b.length }).end(b) : r.writeHead(404).end()); return; } r.writeHead(200, { 'content-type': TYPES[path.extname(f).slice(1)] || 'application/octet-stream', 'content-length': statSync(f).size }); createReadStream(f).pipe(r); }).listen(0, '127.0.0.1', () => ok(s)); });
// Counts what the page asks the graphics card to do. The numbers are the same on any machine, unlike the frame rate
const PROBE = () => {
  const S = window.__gate = { frames: 0, calls: 0, tris: 0, maxCalls: 0, maxTris: 0, tex: 0 }, sizes = new WeakMap(), bound = new WeakMap();
  const tri = (m, n) => m === 4 ? n / 3 : m === 5 || m === 6 ? Math.max(0, n - 2) : 0;
  const tick = () => { S.maxCalls = Math.max(S.maxCalls, S.calls); S.maxTris = Math.max(S.maxTris, S.tris); S.calls = S.tris = 0; S.frames++; raf(tick); }, raf = window.requestAnimationFrame.bind(window); raf(tick);
  for (const C of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) { if (!C) continue; const P = C.prototype, wrap = (k, f) => { const o = P[k]; if (o) P[k] = function (...a) { try { f.apply(this, a); } catch { } return o.apply(this, a); }; };
    wrap('drawArrays', (m, f, n) => { S.calls++; S.tris += tri(m, n); }); wrap('drawElements', (m, n) => { S.calls++; S.tris += tri(m, n); }); wrap('drawArraysInstanced', (m, f, n, i) => { S.calls++; S.tris += tri(m, n) * i; }); wrap('drawElementsInstanced', (m, n, t, o, i) => { S.calls++; S.tris += tri(m, n) * i; });
    const note = (gl, bytes) => { const t = bound.get(gl); if (!t) return; S.tex += bytes - (sizes.get(t) || 0); sizes.set(t, bytes); };
    wrap('bindTexture', function (g, t) { bound.set(this, t); }); wrap('deleteTexture', t => { if (t) { S.tex -= sizes.get(t) || 0; sizes.delete(t); } });
    wrap('texStorage2D', function (g, l, f, w, h) { const b = f >= 0x83F0 && f <= 0x83F3 || f >= 0x8C4C && f <= 0x8C4F || f >= 0x8E8C && f <= 0x8E8F || f >= 0x9270 && f <= 0x93DD ? 1 : f === 0x881A ? 8 : f === 0x8814 ? 16 : f === 0x8229 ? 1 : 4; note(this, w * h * b * (l > 1 ? 1.33 : 1)); });
    wrap('texImage2D', function (g, l, f, ...r) { if (l) return; const s = r.length > 3 ? { width: r[0], height: r[1] } : r[2]; if (s?.width) note(this, s.width * s.height * 4); }); }
};
async function browserChecks(b, base, d, p, play, patience = 75000) {
  const out = [], add = (id, ok, note, warn) => out.push({ id, ok: !!ok, note, warn }), shots = path.join(ROOT, 'standards/shots'); mkdirSync(shots, { recursive: true });
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' }), g = await c.newPage(), errs = new Set(), cdp = await c.newCDPSession(g); let bytes = 0;
  await g.addInitScript(PROBE); await cdp.send('Network.enable'); cdp.on('Network.loadingFinished', e => { bytes += e.encodedDataLength; });
  g.on('pageerror', e => errs.add(e.message.slice(0, 140))); g.on('response', r => { if (r.status() >= 400) errs.add(`${r.status()} ${r.url().slice(-70)}`); }); g.on('requestfailed', r => { if (!/ERR_ABORTED/.test(r.failure()?.errorText)) errs.add(`${r.failure()?.errorText} ${r.url().slice(0, 90)}`); });
  try {
    await g.goto(base + play.replace(/index\.html$/, ''), { waitUntil: 'load', timeout: 40000 });
    // Ready: the named start button is usable, else two quiet seconds on the network
    const start = p.start; let ready = true, last = -1, quiet = 0;
    if (start) ready = await g.waitForFunction(s => { const e = document.querySelector(s); return e && !e.disabled && e.offsetParent; }, start, { timeout: patience }).then(() => true, () => false);
    else for (let i = 0; i < 60 && quiet < 4; i++) { await g.waitForTimeout(500); quiet = bytes === last ? quiet + 1 : 0; last = bytes; }
    add('starts', ready, `${start} never became usable`); const first = bytes / 1e6, max = lim(p, 'firstLoadMB');
    add('download', first <= max, `${first.toFixed(1)} MB before play (limit ${max})`);
    await g.screenshot({ path: path.join(shots, `${d}-1.jpg`), type: 'jpeg', quality: 70, timeout: 45000 }).catch(() => { });
    const small = await g.evaluate(m => [...document.querySelectorAll('button,a[href],input,select')].filter(e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return e.offsetParent && r.width && r.bottom > 0 && r.top < innerHeight && s.visibility !== 'hidden' && +s.opacity > .05 && !(e.tagName === 'A' && s.display === 'inline') && e.type !== 'range' && e.type !== 'checkbox' && Math.min(r.width, r.height) < m; }).map(e => (e.id || e.textContent.trim() || e.tagName).slice(0, 20)), lim(p, 'tapTargetPx')); add('tap-targets', !small.length, `smaller than ${lim(p, 'tapTargetPx')} px: ${[...new Set(small)].slice(0, 6).join(', ')}`);
    if (start && ready) await g.evaluate(s => document.querySelector(s).click(), start); await g.evaluate(() => { Object.assign(window.__gate, { frames: 0, maxCalls: 0, maxTris: 0 }); });
    await g.waitForFunction(() => window.__gate.frames > 40, null, { timeout: 30000 }).catch(() => { }); await g.waitForTimeout(2500); const S = await g.evaluate(() => window.__gate);
    await g.screenshot({ path: path.join(shots, `${d}-2.jpg`), type: 'jpeg', quality: 70, timeout: 45000 }).catch(() => { });
    for (const [id, k, v] of [['draw-calls', 'drawCalls', S.maxCalls], ['triangles', 'triangles', Math.round(S.maxTris)], ['textures', 'textureMB', Math.round(S.tex / 1e6)]]) { add(id, v <= lim(p, k), `${v.toLocaleString('en')} (limit ${lim(p, k).toLocaleString('en')})`); out.at(-1).near = v > lim(p, k) * .8; }
    // Clumsy play: the same random taps, drags and keys every time. Links are left alone. Anything that breaks shows up in no-errors
    let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'KeyW', 'KeyA', 'KeyD', 'Enter', 'Escape'];
    for (const until = Date.now() + 6000; Date.now() < until;) {
      const x = 10 + rnd() * 370, y = 10 + rnd() * 824, k = rnd();
      if (k < .5) { if (await g.evaluate(([x, y]) => !document.elementFromPoint(x, y)?.closest('a, input[type=file], label'), [x, y])) await g.touchscreen.tap(x, y); }
      else if (k < .75) { const t = (type, dx) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x + dx, y }] }); await t('touchStart', 0); for (let i = 1; i < 5; i++) await t('touchMove', i * 14 * (rnd() < .5 ? -1 : 1)); await t('touchEnd'); }
      else await g.keyboard.press(keys[rnd() * keys.length | 0], { delay: 30 });
    }
    const wide = await g.evaluate(() => document.documentElement.scrollWidth - innerWidth); add('fits', wide <= 1, `the page is ${wide} px wider than the phone`);
  } catch (e) { errs.add(e.message.split('\n')[0]); }
  add('no-errors', !errs.size, [...errs].slice(0, 3).join(' | ')); await c.close(); return out;
}

// ---- Run
if (flag('--guard')) {
  // Everything has a place: no stray files or folders at the top, and every folder in web/ is a project. videos/ is checked by video.mjs
  const top = [...new Set(git('ls-files').split('\n').filter(Boolean).map(f => f.split('/')[0]))].filter(f => !LIMITS.layout.top.includes(f)), odd = [...new Set(git('ls-files', 'web').split('\n').filter(Boolean).map(f => f.split('/')[1]))].filter(f => !LIMITS.layout.web.includes(f) && !existsSync(path.join(ROOT, 'web', f, 'project.json')));
  if (top.length || odd.length) { console.log(`FAIL no place for: ${[...top, ...odd.map(f => `web/${f}`)].join(', ')}. Games go in web/, films in videos/, both with scripts/new_project.mjs; notes in docs/, tools in scripts/`); process.exit(1); }
  let old; try { old = JSON.parse(git('show', `${val('--guard')}:${BASE}`)); } catch { console.log(`${val('--guard')} has no baseline yet`); process.exit(0); }
  const now = existsSync(path.join(ROOT, BASE)) ? read(BASE) : {}, more = Object.entries(now).flatMap(([d, l]) => l.filter(x => !(old[d] || []).includes(x)).map(x => `${d}: ${x}`));
  console.log(more.length ? `FAIL these were added to ${BASE}; fix them instead:\n   ${more.join('\n   ')}` : 'PASS the list of old failures has not grown'); process.exit(more.length ? 1 : 0);
}
const list = chosen(); if (!list.length) { console.log(flag('--changed') ? 'No web project changed' : 'usage: node scripts/check.mjs <project> | --all | --changed <ref>'); process.exit(flag('--changed') ? 0 : 2); }
for (const d of list) if (!existsSync(path.join(ROOT, 'web', d))) { console.error(`web/${d} does not exist`); process.exit(2); }
const base = existsSync(path.join(ROOT, BASE)) ? read(BASE) : {}, results = {}; let b, server;
if (!flag('--static')) { let pw; const req = createRequire(import.meta.url); try { pw = req('playwright'); } catch { pw = createRequire(path.join(execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim(), 'x.js'))('playwright'); } b = () => pw.chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] }); server = await serve(); }
// One browser per worker: pages in the same browser wait for each other's drawing
const slow = [], queue = [...list], work = async () => {
  const mine = await b?.();
  for (let d; d = queue.shift();) {
    const { p, out, play } = statics(d);
    if (b && play) { const local = path.join(ROOT, 'web', d), built = !p.build || existsSync(path.join(local, p.build)), live = flag('--live') || !built && p.borrow === false, lend = !built && !live; // borrow: false when the site packs its files differently
      if (!built && !p.site) out.push({ id: 'browser', ok: true, warn: true, note: `${p.build} is not built, and there is no live copy to measure` }); else { if (live || lend) out.push({ id: 'browser', ok: true, warn: true, note: live ? 'measured the live copy' : `${p.build} is not built here, so the built files came from the live copy` }); const run = (browser, patience) => browserChecks(browser, live ? `${SITE}${p.site}/` : `http://127.0.0.1:${server.address().port}/${d}/`, d, p, live ? 'index.html' : play, patience), got = await run(mine);
      if (got.some(o => o.id === 'starts' && !o.ok)) { slow.push({ d, out, run }); continue; } out.push(...got); } }
    results[d] = out; if (!flag('--json')) show(d, out);
  }
  await mine?.close();
};
function show(d, out) {
  const known = new Set(base[d]), bad = out.filter(o => !o.ok), fresh = bad.filter(o => !known.has(o.id)), fixed = [...known].filter(k => out.some(o => o.id === k && o.ok && !o.warn && !o.near));
  console.log(`${fresh.length ? 'FAIL' : 'PASS'} ${d}: ${out.filter(o => o.ok).length} of ${out.length}`);
  for (const o of bad) console.log(`   ${known.has(o.id) ? 'known' : 'NEW  '} ${o.id}: ${o.note}`); for (const o of out.filter(o => o.warn)) console.log(`   note  ${o.id}: ${o.note}`);
  if (fixed.length) console.log(`   fixed: ${fixed.join(', ')}. Run with --accept to lock it in`);
}
await Promise.all(Array.from({ length: Math.min((flag('--jobs') && +val('--jobs')) || 2, list.length) }, work));
// A game that never started gets one more try alone, with twice the time: on a busy machine it may only have been slow
if (slow.length) { const own = await b(); for (const { d, out, run } of slow) { out.push(...await run(own, 150000)); results[d] = out; if (!flag('--json')) show(d, out); } await own.close(); }
server?.close();
if (flag('--json')) console.log(JSON.stringify(results, null, 1));
if (flag('--accept')) { for (const [d, out] of Object.entries(results)) { const ran = new Set(out.map(o => o.id)), old = base[d] || [], bad = out.filter(o => !o.ok || o.near && old.includes(o.id)).map(o => o.id); base[d] = [...new Set([...(flag('--first') ? bad : bad.filter(x => old.includes(x))), ...old.filter(x => !ran.has(x))])].sort(); if (!base[d].length) delete base[d]; } writeFileSync(path.join(ROOT, BASE), JSON.stringify(Object.fromEntries(Object.entries(base).sort()), null, 1) + '\n'); }
process.exit(!flag('--accept') && Object.entries(results).some(([d, o]) => o.some(x => !x.ok && !(base[d] || []).includes(x.id))) ? 1 : 0);
