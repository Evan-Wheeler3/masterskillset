// Gathers what the website serves into dist/. Run before wrangler.
import { createHash } from 'crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'fs';
import { ALL } from '../day.js';
import { MOODS } from '../mood.js';
const at = p => new URL(p, import.meta.url), D = at('dist/'), SITE = 'https://dailyctp.com';
rmSync(D, { recursive: true, force: true }); mkdirSync(new URL('vendor/', D), { recursive: true });
for (const f of ['account.js', 'alive.js', 'basket.js', 'board.js', 'courses.js', 'day.js', 'disc.js', 'flight.js', 'game.js', 'hole.js', 'learn.js', 'mood.js', 'reel.js', 'friends.js', 'bell.js', 'photo.js', 'real.js', 'shapes.js', 'solid.js', 'sound.js', 'stand.js']) cpSync(at(`../${f}`), new URL(f, D));
// The pictures are kept by browsers for a day, so their folder is named after what is in them: a new look never mixes with an old one
const hash = createHash('sha256'); for (const f of readdirSync(at('../look')).sort()) hash.update(f).update(readFileSync(at(`../look/${f}`))); const LOOK = `look-${hash.digest('hex').slice(0, 8)}`;
for (const f of ['photo.js']) writeFileSync(new URL(f, D), readFileSync(new URL(f, D), 'utf8').replaceAll('look/', `${LOOK}/`));
cpSync(at('../look'), new URL(LOOK, D), { recursive: true }); cpSync(at('../sounds'), new URL('sounds', D), { recursive: true }); for (const { id } of ALL) { for (const f of ['hole.json', 'near.jpg', 'far.jpg', 'kinds.jpg', 'farkinds.jpg', 'poster.jpg', ...['sun', ...Object.keys(MOODS)].map(m => `poster-${m}.jpg`)]) if (existsSync(at(`../courses/${id}/${f}`))) cpSync(at(`../courses/${id}/${f}`), new URL(`courses/${id}/${f}`, D)); const { far, buildings, pads, ...play } = JSON.parse(readFileSync(at(`../courses/${id}/hole.json`))); writeFileSync(new URL(`courses/${id}/play.json`, D), JSON.stringify(play)); }   // play.json: only what the server needs to score a throw
 cpSync(at('about.html'), new URL('about.html', D)); cpSync(at('about.js'), new URL('about.js', D)); for (const f of ['owner.html', 'owner.js']) cpSync(at(f), new URL(f, D)); for (const f of ['push.js', 'manifest.webmanifest', 'icon.svg', 'icon.png', 'share.jpg']) cpSync(at(f), new URL(f, D));
for (const f of ['three.module.min.js', 'three.core.min.js']) cpSync(at(`node_modules/three/build/${f}`), new URL(`vendor/${f}`, D));
const say = 'One Hole. One Throw. Every Day. Closest To The Pin!';
let h = readFileSync(at('../index.html'), 'utf8'); const swap = (a, b) => { if (h.split(a).length !== 2) throw Error(`index.html: ${a}`); h = h.replace(a, b); };
swap('https://cdn.jsdelivr.net/npm/three@0.180.0/build/', './vendor/'); h = h.replace(/<meta name="claude:search"[^>]*>\n/, '');
swap('class="go">Done</button>\n</section>', 'class="go">Done</button>\n  <a id="visits" href="owner" hidden>Visitor numbers</a>\n  <a id="info" href="about">About, credits and deleting your data</a>\n</section>');
swap('</style>', '#info, #visits { color: var(--dim); font-size: 15px; padding: 12px 0; text-align: center; }\n</style>');
swap('<title>Daily CTP</title>', `<title>Daily CTP: One Hole. One Throw. Every Day.</title>\n<meta name="description" content="${say}">\n<link rel="canonical" href="${SITE}/">\n<link rel="icon" href="icon.svg" type="image/svg+xml">\n<meta name="theme-color" content="#4b80ab">\n<meta property="og:title" content="Daily CTP">\n<meta property="og:description" content="${say}">\n<meta property="og:url" content="${SITE}/">\n<meta property="og:image" content="${SITE}/share.jpg?2">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta property="og:image:alt" content="A disc on the grass near a disc golf basket, with the words Daily CTP. One Hole. One Throw. Every Day. Closest To The Pin!">\n<meta property="og:type" content="website">\n<meta property="og:site_name" content="Daily CTP">\n<link rel="apple-touch-icon" href="icon.png">\n<link rel="manifest" href="manifest.webmanifest">\n<meta name="twitter:card" content="summary_large_image">`);
writeFileSync(new URL('index.html', D), h);
const map = h.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1], sum = createHash('sha256').update(map).digest('base64');
writeFileSync(new URL('_headers', D), `/*
  Content-Security-Policy: default-src 'self'; script-src 'self' 'sha256-${sum}'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' blob: data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
/${LOOK}/*
  Cache-Control: public, max-age=86400
/vendor/*
  Cache-Control: public, max-age=86400
`);
let n = 0, b = 0; (function walk(d) { for (const e of readdirSync(d, { withFileTypes: true })) { const u = new URL(e.name + (e.isDirectory() ? '/' : ''), d); if (e.isDirectory()) walk(u); else n++, b += statSync(u).size; } })(D); console.log(`dist: ${n} files, ${(b / 1e6).toFixed(1)} MB`);
