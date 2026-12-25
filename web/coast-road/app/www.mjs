// Copies the finished game into www/, leaving out work files, and adds the phone plugins.
import fs from 'fs';import path from 'path';
const from = path.resolve(process.argv[2] || '../game'), to = path.resolve('www');
if (!fs.existsSync(from + '/p') || !fs.existsSync(from + '/lib/three.module.js')) { console.error('The models and pictures are missing from ' + from + '. See README.md in web/coast-road.'); process.exit(1); }
fs.rmSync(to, { recursive: true, force: true });
let n = 0, size = 0; for (const f of ['index.html', 'css', 'js', 'lib', 'a', 'l', 'p', 's', 't']) fs.cpSync(path.join(from, f), path.join(to, f), { recursive: true, filter: q => { const s = fs.statSync(q); if (s.isFile()) { n++; size += s.size; } return true; } });
console.log(n, 'files,', (size / 1e6).toFixed(1), 'MB');
