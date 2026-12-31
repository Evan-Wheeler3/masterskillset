// Builds the game for a web page: node web.mjs <game folder> <output folder>. Models and shoes are bundled into two data files.
import fs from 'fs';import path from 'path';
const [from, to] = process.argv.slice(2); fs.mkdirSync(to, { recursive: true });
for (const f of fs.readdirSync(to)) fs.rmSync(path.join(to, f), { recursive: true });
const ls = d => fs.readdirSync(path.join(from, d)).sort().map(f => d + '/' + f), first = [...ls('p')], gear = [];
for (const f of [...ls('s'), ...ls('t').filter(f => f.startsWith('t/k_'))]) (/s\/low|k_low/.test(f) ? first : gear).push(f);
const at = {}; for (const [n, L] of [['base.bin', first], ['gear.bin', gear]]) { let o = 0; const b = L.map(f => { const d = fs.readFileSync(path.join(from, f)); at[f] = [n, o, d.length]; o += d.length; return d; }); fs.writeFileSync(path.join(to, n), Buffer.concat(b)); }
for (const f of ['css', 'js', 'lib', 'a', 'l', 't']) fs.cpSync(path.join(from, f), path.join(to, f), { recursive: true, filter: q => !/\/k_[^/]*$/.test(q) });
const h = fs.readFileSync(path.join(from, 'index.html'), 'utf8'); if (!h.includes('</head>')) throw new Error('no head');
fs.writeFileSync(path.join(to, 'index.html'), h.replace('</head>', `<meta name="description" content="A realistic downhill longboarding game. Twenty winding roads, traffic to dodge and a board to build.">\n<link rel="icon" href="data:,">\n<script>window.PACK=${JSON.stringify(at)}</script>\n</head>`));
