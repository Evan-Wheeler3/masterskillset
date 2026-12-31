#!/usr/bin/env node
// Starts a project from a template:  node scripts/new_project.mjs <id> "<Name>" "<one sentence about it>" [--template game|video]
import { cpSync, existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), a = process.argv.slice(2), i = a.indexOf('--template'), kind = i < 0 ? 'game' : a.splice(i, 2)[1], [id, name, about] = a, from = path.join(ROOT, 'templates', kind || '-'), home = kind === 'video' ? 'videos' : 'web';
if (!id || !name || !about || !/^[a-z][a-z0-9-]*$/.test(id) || !existsSync(from)) { console.error('usage: node scripts/new_project.mjs <id-in-lowercase> "<Name>" "<one sentence>" [--template game|video]'); process.exit(2); }
const to = path.join(ROOT, home, id); if (existsSync(to)) { console.error(`${home}/${id} already exists`); process.exit(2); } cpSync(from, to, { recursive: true });
const esc = (s, f) => f.endsWith('.html') ? s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;') : f.endsWith('.json') ? JSON.stringify(s).slice(1, -1) : s;
for (const f of readdirSync(to)) { const p = path.join(to, f), t = readFileSync(p, 'utf8'); writeFileSync(p, t.replaceAll('{{ID}}', id).replaceAll('{{NAME}}', esc(name, f)).replaceAll('{{ABOUT}}', esc(about, f))); }
console.log(`${home}/${id} is ready. Next: ${kind === 'video' ? `node scripts/video.mjs still ${id} 1` : `node scripts/check.mjs ${id}`}, then add a line to README.md`);
