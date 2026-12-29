// Weighs every object in objects.js and writes weights.js, so all players are scored from the same numbers.
// Fails if an object is unfair: a tiny blade movement would swing the score too much. Needs Playwright's Chromium.
//   node weigh.mjs
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { execSync } from 'child_process';
let pw; const require = createRequire(import.meta.url);
try { pw = require('playwright') } catch { pw = require(path.join(execSync('npm root -g').toString().trim(), 'playwright')) }
const dir = path.dirname(fileURLToPath(import.meta.url));
const browser = await pw.chromium.launch(), page = await browser.newPage();
await page.setContent('<canvas></canvas>'); await page.addScriptTag({ path: dir + '/objects.js' });
const out = await page.evaluate(() => {
  const ctx = document.querySelector('canvas').getContext('2d'), X0 = -20, Y0 = -20, W = 440, H = 340, N = 160, res = {};
  for (const [id, o] of Object.entries(OBJECTS)) {
    const mass = new Float64Array(W * H), owner = new Int16Array(W * H).fill(-1), seen = new Uint8Array(W * H);
    o.parts.forEach((p, k) => {
      const path = new Path2D(p.d), cells = [], span = {};
      if (p.line) ctx.lineWidth = p.line;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const px = x + X0 + .5, py = y + Y0 + .5;
        if (p.line ? !ctx.isPointInStroke(path, px, py) : !ctx.isPointInPath(path, px, py, 'evenodd')) continue;
        seen[y * W + x] = 1; if (!p.rho) continue;
        const a = p.t === 'y' ? y : x, b = p.t === 'y' ? x : y, s = span[a] ??= [b, b];
        s[0] = Math.min(s[0], b); s[1] = Math.max(s[1], b); cells.push([y * W + x, a, b]);
      }
      for (const [i, a, b] of cells) {
        let t = p.t;
        if (isNaN(t)) { const [lo, hi] = span[a], h = (hi - lo + 1) / 2, u = b - (lo + hi) / 2, at = r => r > 0 ? 2 * Math.sqrt(Math.max(0, r * r - u * u)) : 0; t = at(h) - (p.wall ? at(h - p.wall) : 0) }
        mass[i] = p.rho * t; owner[i] = k;
      }
    });
    const total = mass.reduce((a, b) => a + b), share = o.parts.filter(p => p.rho).map((p, k) => Math.round(100 * mass.reduce((a, m, i) => a + (owner[i] === o.parts.indexOf(p) ? m : 0), 0) / total));
    const poses = o.poses.map(r => {
      const c = Math.cos(r * Math.PI / 180), s = Math.sin(r * Math.PI / 180), at = i => { const x = i % W + X0 + .5 - 200, y = Math.floor(i / W) + Y0 + .5 - 150; return [x * c - y * s, x * s + y * c] };
      const box = [1e9, 1e9, -1e9, -1e9];
      seen.forEach((v, i) => { if (!v) return; const [x, y] = at(i); box[0] = Math.min(box[0], x - .5); box[1] = Math.min(box[1], y - .5); box[2] = Math.max(box[2], x + .5); box[3] = Math.max(box[3], y + .5) });
      const w = box[2] - box[0], cum = new Float64Array(N + 1);
      mass.forEach((m, i) => { if (!m) return; const a = at(i)[0] - .5 - box[0]; for (let n = 0; n <= N; n++) cum[n] += m * Math.min(1, Math.max(0, n / N * w - a)) });
      return { r, box: box.map(v => Math.round(v * 10) / 10), cum: [...cum].map(v => Math.round(1e4 * v / total)) };
    });
    res[id] = { share, poses };
  }
  return res;
});
await browser.close();
let bad = 0;
for (const [id, o] of Object.entries(out)) for (const p of o.poses) {
  const n = p.cum.findIndex(v => v >= 5000), half = (n - (p.cum[n] - 5000) / (p.cum[n] - p.cum[n - 1])) / 160;
  // The finest blade step in the game moves it about 0.09% of the object's width. Off by 1% costs 5 points.
  let steep = 0; for (let i = 1; i < 161; i++) steep = Math.max(steep, (p.cum[i] - p.cum[i - 1]) / 100 * 160 * .0009 * 5);
  const ok = steep <= 2 && p.cum[0] === 0 && p.cum[160] === 10000 && p.cum.every((v, i) => !i || v >= p.cum[i - 1]); if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'BAD ', id.padEnd(10), String(p.r).padStart(4) + '°', 'half at', half.toFixed(3), ' points per finest step', steep.toFixed(2), Math.abs(half - .5) < .02 ? ' <- dead centre, too easy?' : '', p === o.poses[0] ? ' shares ' + o.share : '');
}
fs.writeFileSync(dir + '/weights.js', '// Made by weigh.mjs. Do not edit.\n// cum: ten-thousandths of the weight left of the blade, at 161 even steps across the object.\nconst WEIGHTS = {\n' + Object.entries(out).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join(',\n') + '\n};\n');
console.log(bad ? bad + ' unfair' : 'All fair'); process.exit(bad ? 1 : 0);
