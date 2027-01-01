// Opens every piece in a real browser, and checks that it draws a picture, that it moves, and that touch changes it.
// Add --shots <folder> [--size 390x844] [--only id,id] [--time seconds] [--frames n] [--tag name] [--taps n] to save pictures.
import assert from 'node:assert/strict'; import { execFileSync } from 'node:child_process'; import { createReadStream, existsSync, statSync } from 'node:fs'; import { createServer } from 'node:http'; import { createRequire } from 'node:module'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = k => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; }, shots = arg('--shots'), [width, height] = (arg('--size') || (shots ? '390x844' : '120x200')).split('x').map(Number), only = arg('--only'), frames = +(arg('--frames') || (shots ? 90 : 6));
let pw; const req = createRequire(import.meta.url); try { pw = req('playwright'); } catch { pw = createRequire(path.join(execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim(), 'x.js'))('playwright'); }
const KIND = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }, server = createServer((q, r) => { const f = path.join(WEB, new URL(q.url, 'http://x').pathname); if (!f.startsWith(WEB) || !existsSync(f) || !statSync(f).isFile()) return r.writeHead(404).end(); r.writeHead(200, { 'content-type': KIND[path.extname(f)] || 'text/plain' }); createReadStream(f).pipe(r); });
await new Promise(ok => server.listen(0, '127.0.0.1', ok)); const browser = await pw.chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width, height } }), wrong = []; page.on('pageerror', e => wrong.push(e.message)); page.on('console', m => { if (m.type() === 'error') wrong.push(m.text()); });
  await page.goto(`http://127.0.0.1:${server.address().port}/afterimage/index.html?test`); await page.waitForFunction(() => window.__test, null, { timeout: 60000 }).catch(() => { throw new Error(wrong.join('\n') || 'never started'); });
  const names = await page.evaluate(() => { __test.loop.stop(); return __test.PIECES.map(p => p.id); });
  for (const [i, id] of names.entries()) {
    if (only && !only.split(',').includes(id)) continue;
    const r = await page.evaluate(([i, frames, shot, at, taps]) => {
      const T = __test, gl = document.getElementById('view').getContext('webgl2'), w = gl.canvas.width, h = gl.canvas.height; T.hold(shot ? 3 : 8); if (i) T.go(i, true); T.mix = 1; if (at) T.s.time = at; for (let j = 0; j < taps; j++) { T.s.tap = true; T.step(1); }
      const grab = n => { T.step(n); const a = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; }, far = (a, b) => { let d = 0; for (let j = 0; j < a.length; j++) d += Math.abs(a[j] - b[j]); return d / a.length; };
      const began = performance.now(), a = grab(frames), ms = (performance.now() - began) / frames; if (shot) return { ms, url: (T.step(1), document.getElementById('view').toDataURL('image/jpeg', .9)) };
      let sum = 0, sq = 0; for (let j = 0; j < a.length; j += 4) { const v = a[j] + a[j + 1] + a[j + 2]; sum += v; sq += v * v; } const n = a.length / 4, mean = sum / n / 3, spread = Math.sqrt(sq / n - (sum / n) ** 2) / 3, b = grab(6);
      T.s.touch = T.s.down = true; for (let j = 0; j < 8; j++) { T.s.px = w * (.3 + j * .05); T.s.py = h * .5; T.want[0] += .12; T.want[1] += .04; T.step(1); } const c = grab(1); T.s.touch = T.s.down = false; return { ms, mean, spread, moves: far(a, b), touch: far(b, c), gl: gl.getError() };
    }, [i, frames, !!shots, +(arg('--time') || 0), +(arg('--taps') || 0)]);
    if (shots) { const { writeFileSync, mkdirSync } = await import('node:fs'); mkdirSync(shots, { recursive: true }); writeFileSync(path.join(shots, `${id}-${width}${arg('--tag') || ''}.jpg`), Buffer.from(r.url.split(',')[1], 'base64')); console.log(id, `${r.ms.toFixed(0)} ms a frame in software`); continue; }
    assert.ok(r.mean > 3 && r.mean < 235, `${id}: brightness ${r.mean}`); assert.ok(r.spread > 6, `${id}: flat picture, ${r.spread}`); assert.ok(r.moves > .15, `${id}: nothing moves, ${r.moves}`); assert.ok(r.touch > .5, `${id}: touch does nothing, ${r.touch}`); assert.equal(r.gl, 0, `${id}: WebGL error ${r.gl}`);
    console.log(`${id}: brightness ${r.mean.toFixed(0)}, moves ${r.moves.toFixed(1)}, touch ${r.touch.toFixed(1)}`);
  }
  if (!shots && !only) { // the change-over must show the old picture burning away, not black
    const r = await page.evaluate(() => { const T = __test, gl = document.getElementById('view').getContext('webgl2'), w = gl.canvas.width, h = gl.canvas.height, mean = () => { const a = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a); let s = 0; for (let j = 0; j < a.length; j += 4) s += a[j] + a[j + 1] + a[j + 2]; return s / (a.length / 4) / 3; }; T.go(1, true); T.mix = 1; T.step(3); const before = mean(); T.go(0); T.step(1); return { before, during: mean(), gl: gl.getError() }; });
    assert.equal(r.gl, 0, `change-over: WebGL error ${r.gl}`); assert.ok(r.during > r.before * .7, `change-over goes dark: ${r.before} to ${r.during}`);
  }
  assert.deepEqual(wrong, []); if (!shots) console.log('All six draw, move and react.');
} finally { await browser.close(); server.close(); }
