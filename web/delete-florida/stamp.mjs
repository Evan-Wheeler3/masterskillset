// Marks the page with a version made from its own files, so that phones never mix old files with new ones. Run after every change: node web/delete-florida/stamp.mjs
import { createHash } from 'node:crypto'; import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url), files = readdirSync(here).filter(f => /\.(js|css)$/.test(f)).sort();
export const version = () => { const h = createHash('sha256'); for (const f of files) h.update(readFileSync(new URL(f, here))); h.update(readFileSync(new URL('index.html', here), 'utf8').replace(/\?v=\w+/g, '').replace(/name="version" content="\w*"/, '')); return h.digest('hex').slice(0, 10); };
export const stamped = () => /name="version" content="(\w*)"/.exec(readFileSync(new URL('index.html', here), 'utf8'))?.[1];
if (process.argv[1]?.endsWith('stamp.mjs')) { const v = version(), page = new URL('index.html', here); writeFileSync(page, readFileSync(page, 'utf8').replace(/\?v=\w+/g, `?v=${v}`).replace(/name="version" content="\w*"/, `name="version" content="${v}"`)); console.log('version', v); }
