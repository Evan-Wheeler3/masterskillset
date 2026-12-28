// Screens and tools. Everything runs on the phone: the photo is never sent anywhere.
import * as E from './analyse.js';
import * as G from './geometry.js';
import * as P from './pencil.js';
import * as C from './check.js';
import { build, before, fresh, plain, units, STAGES } from './lessons.js';
const { W, H } = E, FULL = [0, 0, W, H], app = document.getElementById('app'), $ = (s, r = app) => r.querySelector(s), $$ = (s, r = app) => [...r.querySelectorAll(s)];
const dpr = Math.min(3, window.devicePixelRatio || 1), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const I = { back: '<path d="M14 5l-7 7 7 7"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>', down: '<path d="M5 9l7 7 7-7"/>', grid: '<path d="M4 4h16v16H4zM4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16"/>', zoom: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5M8 10.5h5M10.5 8v5"/>', photo: '<rect x="4" y="4" width="16" height="16" rx="1"/><circle cx="12" cy="10.5" r="3"/><path d="M6 20c1-4 11-4 12 0"/>', check: '<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 12l3 3 5-6"/>', ok: '<path d="M4 12l5 5L20 6"/>', bang: '<path d="M12 4v10M12 19.5v.1"/>', again: '<path d="M5 12a7 7 0 1 0 2.2-5.1M7 3v4.2h4.2"/>' };
const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;

// ---- Saved work, kept in this browser only
const db = { open: () => new Promise((ok, no) => { const r = indexedDB.open('portrait-lessons', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = no; }),
  async run(mode, f) { try { const d = await (db.p ||= db.open()); return await new Promise((ok, no) => { const q = f(d.transaction('kv', mode).objectStore('kv')); q.onsuccess = () => ok(q.result); q.onerror = no; }); } catch { return null; } } };
let job = null; // { photo: Blob, edits, path, at: { block, loomis }, inch, name }
const save = () => job && db.run('readwrite', s => s.put({ ...job, when: Date.now() }, 'job'));

// ---- The face finder: about 34 MB, fetched once with real progress
const FILES = { wasm: ['vendor/vision_wasm_internal.wasm', 13793926], face: ['vendor/face.bin', 3758596], seg: ['vendor/seg.bin', 16371837] };
let engine, got = 0, total = Object.values(FILES).reduce((a, f) => a + f[1], 0);
const startEngine = () => engine ||= (async () => {
  got = 0; const bytes = {}, store = await Promise.resolve().then(() => caches.open('portrait-vendor-1')).catch(() => null);
  await Promise.all(Object.entries(FILES).map(async ([k, [url, size]]) => {
    let r = await store?.match(url).catch(() => null); const cached = !!r; r ||= await fetch(url); if (!r.ok) throw new Error('download');
    const parts = [], rd = r.body.getReader(); let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; got += value.length; $('.meter i')?.style.setProperty('width', `${Math.min(100, got / total * 100)}%`); }
    const b = new Uint8Array(n); let o = 0; for (const p of parts) { b.set(p, o); o += p.length; } bytes[k] = b; if (n !== size) throw new Error('download');
    if (!cached) store?.put(url, new Response(b)).catch(() => {});
  }));
  const real = window.fetch, at = u => new URL(u, document.baseURI).href, wasm = at(FILES.wasm[0]); // hand the bytes over instead of downloading twice
  window.fetch = (u, o) => (at(u.url || u) === wasm ? Promise.resolve(new Response(bytes.wasm, { headers: { 'Content-Type': 'application/wasm' } })) : real(u, o));
  try { await E.load({ lib: at('vendor/vision_bundle.js'), wasmJs: at('vendor/vision_wasm_internal.js'), wasm, face: bytes.face, seg: bytes.seg }); } finally { window.fetch = real; }
})().catch(e => { engine = null; throw e; });

// ---- Small helpers
const screen = html => { player?.stop(); player = null; app.innerHTML = html; };
const top = (title, back) => `<header>${back ? `<button class="ic back" aria-label="Back">${svg('back')}</button>` : '<span style="width:12px"></span>'}<div class="where"><b>${title}</b></div></header>`;
const tick = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
const picker = (label, cls = 'go') => `<label class="btn ${cls}">${label}<input type="file" accept="image/*"></label>`;
const onPick = f => $$('input[type=file]').forEach(i => i.onchange = () => i.files[0] && f(i.files[0]));
const canvasFor = el => { const r = el.getBoundingClientRect(), c = document.createElement('canvas'); c.width = Math.round(r.width * dpr); c.height = Math.round(r.width * dpr * 1.25); return c; };
const view = (g, v = FULL) => { const c = g.canvas; g.setTransform(c.width / v[2], 0, 0, c.height / v[3], -v[0] * c.width / v[2], -v[1] * c.height / v[3]); g.zoom = v[2] / W; };
const image = async blob => { const im = new Image(), u = URL.createObjectURL(blob); im.src = u; try { await im.decode(); } catch { throw new Error('unreadable'); } finally { setTimeout(() => URL.revokeObjectURL(u), 1000); } return im; };
const gridOn = (g, k) => { g.strokeStyle = 'rgba(22,92,230,.6)'; g.lineWidth = 2 * k; g.beginPath(); for (let i = 1; i < 4; i++) { g.moveTo(W * i / 4, 0); g.lineTo(W * i / 4, H); } for (let i = 1; i < 5; i++) { g.moveTo(0, H * i / 5); g.lineTo(W, H * i / 5); } g.stroke(); };
const redMarks = (g, layers, k) => layers.filter(l => l.pts).forEach(l => { const fill = l.solid !== undefined; g.beginPath(); l.pts.forEach(p => g.lineTo(p[0], p[1])); if (fill) g.closePath(); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 15 * k; g.stroke(); g.strokeStyle = 'rgb(214,16,44)'; g.lineWidth = 8 * k; g.stroke(); if (fill) { g.fillStyle = 'rgba(214,16,44,.22)'; g.fill(); } });

let A, B, S, U, runs = {}, player = null;
const lesson = p => runs[p] ||= build(B, S, p, U);
const reshape = () => { U = units(job.inch); B = E.applyEdits(A, job.edits || {}); S = E.shapes(B); runs = {}; };

// ---- Home
async function home() {
  const old = job || await db.run('readonly', s => s.get('job')); const url = old && URL.createObjectURL(old.photo);
  screen(`<div class="hero" role="img" aria-label="The same portrait three times: straight lines, blocks of shadow, finished pencil drawing"></div><div class="home"><h1>Draw a portrait from your photo</h1><p>One small step at a time. You never have to guess what comes next.</p>
    ${old ? `<button class="resume"><img alt="" src="${url}"><div><b>Carry on</b><span>${esc(old.name || 'Your portrait')}</span></div></button>` : ''}
    <div class="row">${picker(old ? 'Pick a new photo' : 'Pick a photo', 'go' + (old ? ' alt' : ''))}<button class="go alt sample">Try a sample</button></div><button class="link kit-open">What you need to draw with</button><small>Your photo never leaves this device.</small></div>`);
  if (old) $('.resume').onclick = () => { job = old; analyse(true); };
  $('.sample').onclick = async () => begin(await (await fetch('sample.jpg')).blob()); $('.kit-open').onclick = kit; onPick(begin); startEngine().catch(() => {});
}
function kit() {
  screen(top('What you need', true) + `<div class="page"><h1>You only need a few things</h1><ul class="kit"><li><b>Two pencils</b><span>An HB (or #2) for lines and light grey. A 4B or 6B for the dark parts.</span></li><li><b>Paper</b><span>Any plain sheet that fits a box ${units().box.replace('cm wide and', 'by')} (6 by 7½ inches).</span></li><li><b>An eraser</b><span>A kneadable one is best, because you can pinch it to a point.</span></li><li><b>A ruler</b><span>For the box, the cross and quick measuring.</span></li><li><b>A tissue</b><span>For blending near the end.</span></li></ul><p>Allow an hour or two. You can stop at any step, and your place is saved here.</p></div><footer><button class="go">Got it</button></footer>`);
  $('.back').onclick = $('.go').onclick = home;
}
async function begin(blob) {
  try { const im = await image(blob), c = C.shrink(im, 1800); job = { photo: await new Promise(r => c.toBlob(r, 'image/jpeg', 0.92)), edits: {}, at: {}, path: null, inch: /^en-US/.test(navigator.language), name: 'Not started yet' }; } catch { return trouble('This picture would not open', 'Try another one, or take a screenshot of it and use that.'); }
  analyse(false);
}
function trouble(title, text, again) { screen(top('Your photo', true) + `<div class="page" style="justify-content:center"><h1>${title}</h1><p>${text}</p></div><footer>${again ? '<button class="go alt retry">Try again</button>' : ''}${picker('Pick another photo')}</footer>`); $('.back').onclick = home; if (again) $('.retry').onclick = again; onPick(begin); }
async function analyse(resume) {
  screen(`<div class="load" role="status"><h1>${resume ? 'Getting your lesson back' : 'Reading the face'}</h1><p>${got < total ? 'The first time takes longer: 34 MB to download.' : 'This takes a few seconds.'}</p><div class="meter"><i style="width:${got / total * 100}%"></i></div></div>`);
  try { await startEngine(); } catch (e) { console.warn(e); return trouble('The download stopped', 'Check your connection, then try again. Your photo is still here.', () => analyse(resume)); }
  if (!$('.load')) return; $('.load p').textContent = 'Finding the big shapes and the shadows.'; await tick(); await tick();
  try { A = await E.analyse(await image(job.photo)); reshape(); } catch (e) { console.warn(e); return e instanceof E.NoFace ? trouble('I could not find a face', 'Pick a photo where both eyes show and the face is not turned all the way sideways. Closer is better.') : trouble('Something went wrong with this photo', 'Try another one with the whole head in the picture.'); }
  save(); resume && job.path ? play(job.path) : checks();
}

// ---- Photo checks
function checks() {
  const flat = S.contrast < 0.28, t = Math.abs(S.loomis.yaw), rows = [
    [!A.blurry, A.blurry ? 'A bit blurry' : 'Sharp enough', A.blurry ? 'Eyes and mouth may be a little off. A sharper photo works better.' : 'The eyes and mouth are clear.'],
    [!flat, flat ? 'The light is very flat' : 'Good light', flat ? 'Shadows are hard to find. Stand side-on to a window and try again.' : 'There is a clear light side and shadow side.'],
    [t < 35, t < 9 ? 'Facing you' : t < 35 ? 'Turned a little' : 'Turned a long way', t < 35 ? 'A good angle to learn from.' : 'This angle is harder. Facing the camera is easier.']];
  if (A.faces > 1) rows.push([true, 'More than one face', 'The lesson uses the biggest one.']);
  const bad = rows.some(r => !r[0]);
  screen(top('Your photo', true) + `<div class="stage"><div class="paper"></div></div><div class="under"><div class="checks">${rows.map(([ok, b, s]) => `<div class="${ok ? '' : 'warn'}">${svg(ok ? 'ok' : 'bang')}<p><b>${b}</b><span>${s}</span></p></div>`).join('')}</div></div><footer>${picker('Pick another', 'go alt')}<button class="go next">${bad ? 'Use it anyway' : 'Use this one'}</button></footer>`);
  const c = canvasFor($('.paper')), g = c.getContext('2d'); view(g); g.fillStyle = P.PAPER; g.fillRect(0, 0, W, H); g.drawImage(cutout(), 0, 0); $('.paper').append(c);
  $('.back').onclick = home; $('.next').onclick = () => dots(); onPick(begin);
}
function cutout() { const o = P.make(), g = o.getContext('2d'), im = g.createImageData(W, H), pm = G.blur(A.mask.person, W, H, 1.5); for (let i = 0; i < W * H; i++) { im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = 18 + 232 * A.gray[i]; im.data[i * 4 + 3] = 255 * pm[i]; } g.putImageData(im, 0, 0); return o; }

// ---- Drag handles over a picture, with a magnifier. pts: [{ p:[x,y], up?:only moves up and down }]
function handles(host, pts, { size = [W, H], paint, extra, done }) {
  const r = host.getBoundingClientRect(), c = document.createElement('canvas'), k = size[0] / r.width, px = k; c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr); host.append(c); const g = c.getContext('2d'); let cur = null;
  const draw = () => { g.setTransform(c.width / size[0], 0, 0, c.height / size[1], 0, 0); paint(g); extra?.(g, px);
    pts.forEach(h => { g.beginPath(); g.arc(h.p[0], h.p[1], (h === cur ? 4 : 6.5) * px, 0, 7); g.fillStyle = 'rgb(214,16,44)'; g.fill(); g.lineWidth = 2.5 * px; g.strokeStyle = '#fff'; g.stroke(); });
    if (cur) { const [x, y] = cur.p, R = 58 * px, q = [x < size[0] / 2 ? size[0] - R * 1.15 : R * 1.15, R * 1.15]; g.save(); g.beginPath(); g.arc(...q, R, 0, 7); g.clip(); g.fillStyle = P.PAPER; g.fill(); g.translate(q[0], q[1]); g.scale(2.6, 2.6); g.translate(-x, -y); paint(g); g.restore(); g.lineWidth = 3 * px; g.strokeStyle = '#fff'; g.beginPath(); g.arc(...q, R, 0, 7); g.stroke(); g.strokeStyle = 'rgb(214,16,44)'; g.lineWidth = 2 * px; g.beginPath(); g.moveTo(q[0] - 12 * px, q[1]); g.lineTo(q[0] + 12 * px, q[1]); g.moveTo(q[0], q[1] - 12 * px); g.lineTo(q[0], q[1] + 12 * px); g.stroke(); } };
  const at = e => { const b = c.getBoundingClientRect(); return [(e.clientX - b.left) * size[0] / b.width, (e.clientY - b.top) * size[1] / b.height]; }; let off;
  c.onpointerdown = e => { const p = at(e), h = pts.map(h => [G.dist(h.p, p), h]).sort((a, b) => a[0] - b[0])[0]; if (h[0] > 34 * px) return; cur = h[1]; off = [cur.p[0] - p[0], cur.p[1] - p[1]]; c.setPointerCapture(e.pointerId); draw(); };
  c.onpointermove = e => { if (!cur) return; const p = at(e); cur.p = [cur.up ? cur.p[0] : Math.max(0, Math.min(size[0], p[0] + off[0])), Math.max(0, Math.min(size[1], p[1] + off[1]))]; draw(); };
  c.onpointerup = c.onpointercancel = () => { if (cur) { const h = cur; cur = null; draw(); done?.(h); } }; draw(); return draw;
}
function dots(from) {
  const ed = job.edits || {}; let hist = [];
  screen(top('Fix the dots', true) + `<div class="stage"><div class="paper"></div></div><div class="under"><h1>Are the dots in the right place?</h1><p>Drag any that look wrong. Eyes, brows, nose, mouth and jaw matter most. The dashed line is the edge of the hair.</p><label style="display:flex;gap:10px;align-items:center;min-height:44px"><input type="checkbox" id="glasses" style="width:22px;height:22px;accent-color:var(--ink)" ${(ed.glasses ?? A.hasGlasses) ? 'checked' : ''}> Wearing glasses</label></div><footer><button class="go alt undo" disabled style="flex:.6;opacity:.5">Undo</button><button class="go next">Looks right</button></footer>`);
  const pts = Object.values(E.DOTS).map(id => ({ id, p: [...(ed.dots?.[id] || A.lm[id])] })), edge = (ed.hair || E.hairline(A)).map((p, i) => ({ hair: i, up: true, p: [...p] })), all = [...pts, ...edge]; let last = all.map(h => [...h.p]);
  const draw = handles($('.paper'), all, { paint: g => g.drawImage(A.photo, 0, 0), extra(g, px) { g.setLineDash([9 * px, 6 * px]); for (const [s, w] of [['#fff', 5], ['rgb(214,16,44)', 2.5]]) { g.strokeStyle = s; g.lineWidth = w * px; g.beginPath(); edge.forEach(h => g.lineTo(...h.p)); g.stroke(); } g.setLineDash([]); }, done() { hist.push(last); last = all.map(h => [...h.p]); $('.undo').disabled = false; $('.undo').style.opacity = 1; } });
  $('.undo').onclick = () => { const q = hist.pop(); if (!q) return; all.forEach((h, i) => h.p = [...q[i]]); last = q; draw(); if (!hist.length) { $('.undo').disabled = true; $('.undo').style.opacity = .5; } };
  $('.back').onclick = () => (from ? play(job.path) : checks());
  $('.next').onclick = async () => {
    const moved = pts.filter(h => G.dist(h.p, A.lm[h.id]) > 1.5), h0 = E.hairline(A), hair = edge.some((h, i) => Math.abs(h.p[1] - h0[i][1]) > 2) ? edge.map(h => h.p) : null, g = $('#glasses').checked;
    job.edits = { dots: Object.fromEntries(moved.map(h => [h.id, h.p])), hair, ...(g !== A.hasGlasses ? { glasses: g } : {}) };
    $('.next').textContent = 'Working…'; await tick(); await tick(); reshape(); save(); from ? play(job.path) : ways();
  };
}

// ---- Two ways in
function ways() {
  const w = (k, b, s) => `<button class="way" data-k="${k}"><canvas width="${112 * dpr}" height="${140 * dpr}"></canvas><div><b>${b}</b><span>${s}</span></div></button>`;
  screen(top('Pick a way to start', true) + `<div class="page"><h1>How do you want to start?</h1><p>Both end with the same shading. You can switch later.</p><div class="ways">${w('block', 'Big shapes', 'A few straight lines, then blocks of shadow. Best for your first portrait.')}${w('loomis', 'Ball and jaw', 'Build the head from a ball. Good for learning to draw heads from any side.')}</div></div>`);
  $$('.way').forEach(b => { const k = b.dataset.k, R = lesson(k), i = k === 'block' ? R.findLastIndex(s => s.stage === 'Shadows') : R.findLastIndex(s => s.stage === 'Jaw'), c = $('canvas', b); c.getContext('2d').drawImage(plain(R, i, c.width, c.height), 0, 0); b.onclick = () => play(k); });
  $('.back').onclick = () => dots();
}

// ---- The lesson player
function play(path, to) {
  const R = lesson(path); job.path = path; let i = Math.max(0, Math.min(R.length - 1, to ?? job.at[path] ?? 0)), tool = {}, V = [...FULL], raf, t = 1, old, now, rv, fade = 0.5, settle;
  screen(`<header><button class="ic back" aria-label="Step back">${svg('back')}</button><button class="where" aria-haspopup="dialog"><b></b><span></span>${svg('down')}</button><button class="ic close" aria-label="Save and leave">${svg('close')}</button></header><div class="bars" aria-hidden="true"></div><div class="stage"><div class="paper"><button class="again" aria-label="Watch this step again" title="Watch this step again">${svg('again')}</button></div></div><div class="say" aria-live="polite"></div><footer>${['grid', 'zoom', 'photo', 'check'].map(k => `<button class="tool" data-k="${k}" ${k === 'check' ? '' : 'aria-pressed="false"'}>${svg(k)}${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}<button class="go">Next</button></footer>`);
  const host = $('.paper'), c = canvasFor(host), g = c.getContext('2d'), cw = c.width, ch = c.height; c.setAttribute('role', 'img'); host.prepend(c);
  const blit = q => { const s = [rv[0], rv[1], rv[2], rv[3]]; g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(q, (s[0] - V[0]) / V[2] * cw, (s[1] - V[1]) / V[3] * ch, s[2] / V[2] * cw, s[3] / V[3] * ch); };
  const show = () => { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = P.PAPER; g.fillRect(0, 0, cw, ch); blit(old); if (now) blit(now); view(g, V); const k = V[2] / W; if (tool.photo) { g.globalAlpha = fade; g.drawImage(A.photo, 0, 0); g.globalAlpha = 1; redMarks(g, R[i].add, k * 0.6); } if (tool.grid) gridOn(g, k); };
  const render = () => { rv = [...V]; old = before(R, i, cw, ch, rv); now = fresh(R, i, cw, ch, rv, t); show(); };
  const run = () => { cancelAnimationFrame(raf); const n = R[i].add.length; if (calm || !n) { t = 1; return render(); } t = 0; render(); const ms = Math.min(4200, 1400 + 450 * n), t0 = performance.now() + 250; const f = q => { t = Math.max(0, Math.min(1, (q - t0) / ms)); now = fresh(R, i, cw, ch, rv, t); show(); if (t < 1) raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); };
  const thumb = () => { const q = $('.thumb canvas'), z = q.getContext('2d'), v = tool.zoom ? V : FULL; z.setTransform(1, 0, 0, 1, 0, 0); z.clearRect(0, 0, q.width, q.height); view(z, v); z.imageSmoothingQuality = 'high'; z.drawImage(A.photo, 0, 0); redMarks(z, R[i].add, v[2] / W * 1.2); if (tool.grid) gridOn(z, v[2] / W * 2.5); };
  const setView = v => { const w = Math.max(W / 6, Math.min(W, v[2])), h = w * H / W; V = [Math.max(0, Math.min(W - w, v[0])), Math.max(0, Math.min(H - h, v[1])), w, h]; tool.zoom = w < W * 0.98; marks(); };
  const marks = () => $$('.tool').forEach(b => { if (b.dataset.k !== 'check') { b.classList.toggle('on', !!tool[b.dataset.k]); b.setAttribute('aria-pressed', !!tool[b.dataset.k]); } });
  const say = () => { const s = R[i], extra = tool.grid ? `<b>Grid</b> Each square is ${U.inch ? '1½ inches' : '4 cm'}. Rule the same grid on your paper and copy one square at a time.` : `<b>Tip</b> ${esc(s.tip)}`;
    $('.say').innerHTML = `<button class="thumb" aria-label="See the photo large"><canvas width="${150 * dpr}" height="${Math.round(187.5 * dpr)}"></canvas><span>Photo</span></button><div><h1>${esc(s.say)}</h1><p>${esc(s.how)}</p></div><p class="tip">${extra}</p>`; thumb(); $('.thumb').onclick = () => { fade = 1; toggle('photo', !tool.photo); }; };
  function overlays() { $('.legend')?.remove(); $('.slide')?.remove(); $('.again').hidden = !R[i].add.length || calm || !!tool.photo; $('.again').style.display = $('.again').hidden ? 'none' : '';
    if (tool.photo) { host.insertAdjacentHTML('beforeend', `<label class="slide">Drawing<input id="fade" type="range" min="0" max="1" step=".01" value="${fade}" aria-label="Fade between drawing and photo">Photo</label>`); $('#fade').oninput = e => { fade = +e.target.value; show(); }; }
    else if (R[i].legend) host.insertAdjacentHTML('beforeend', '<div class="legend"><span><i style="height:4px;background:var(--red)"></i>Keep crisp</span><span><i style="height:14px;border-radius:7px;background:#165ce655"></i>Make soft</span></div>'); }
  function toggle(k, on = !tool[k]) { if (k === 'zoom') { if (tool.zoom) setView(FULL); else { const q = R[i].zoom, p = R[i].add.flatMap(l => l.pts || []), m = p.length ? G.mean(p) : [W / 2, H / 2]; setView(q || [m[0] - W / 4, m[1] - H / 4, W / 2, H / 2]); } cancelAnimationFrame(raf); t = 1; render(); } else tool[k] = on; marks(); say(); overlays(); show(); }
  function go(n) {
    if (n >= R.length) return finished(); if (n < 0) return ways(); i = n; job.at[path] = i; const s = R[i], names = STAGES[path].filter(x => R.some(q => q.stage === x)), part = R.filter(q => q.stage === s.stage), k = part.indexOf(s) + 1; job.name = `${s.stage}, step ${i + 1} of ${R.length}`; save();
    $('.where b').textContent = s.stage; $('.where span').textContent = part.length > 1 ? `${k} of ${part.length}` : ''; $('.bars').innerHTML = names.map(x => { const m = R.filter(q => q.stage === x).length, a = names.indexOf(x) - names.indexOf(s.stage); return `<i style="--n:${Math.sqrt(m)};--p:${a < 0 ? 100 : a ? 0 : k / part.length * 100}%"></i>`; }).join('');
    $('.go').textContent = s.done ? 'Finish' : 'Next'; c.setAttribute('aria-label', `Drawing after: ${s.say}`); setView(s.zoom || FULL); tool.photo = false; marks(); say(); overlays(); $('.say').scrollTop = 0; run();
  }
  // Pinch to zoom, drag to move
  const P2 = new Map(); let g0;
  const mid = () => { const q = [...P2.values()]; return q.length > 1 ? { m: G.lerp(q[0], q[1], 0.5), d: G.dist(q[0], q[1]) } : { m: q[0], d: 1 }; }, begin2 = () => { g0 = P2.size ? { ...mid(), V: [...V] } : null; };
  c.onpointerdown = e => { P2.set(e.pointerId, [e.clientX, e.clientY]); c.setPointerCapture(e.pointerId); begin2(); };
  c.onpointermove = e => { if (!P2.has(e.pointerId)) return; P2.set(e.pointerId, [e.clientX, e.clientY]); if (P2.size < 2 && !tool.zoom) return; const b = c.getBoundingClientRect(), q = mid(), w = Math.max(W / 6, Math.min(W, g0.V[2] * g0.d / q.d)), h = w * H / W, fx = g0.V[0] + (g0.m[0] - b.left) / b.width * g0.V[2], fy = g0.V[1] + (g0.m[1] - b.top) / b.height * g0.V[3]; setView([fx - (q.m[0] - b.left) / b.width * w, fy - (q.m[1] - b.top) / b.height * h, w, h]); show(); clearTimeout(settle); settle = setTimeout(() => { if (player === me) { cancelAnimationFrame(raf); t = 1; render(); thumb(); } }, 180); };
  c.onpointerup = c.onpointercancel = e => { P2.delete(e.pointerId); begin2(); };
  $('.back').onclick = () => go(i - 1); $('.go').onclick = () => go(i + 1); $('.again').onclick = run; $('.close').onclick = home; $('.where').onclick = () => menu(path, i, go);
  $$('.tool').forEach(b => b.onclick = () => (b.dataset.k === 'check' ? checkStart(path, i) : toggle(b.dataset.k)));
  const me = player = { stop() { cancelAnimationFrame(raf); clearTimeout(settle); }, key(k) { if (k === 'ArrowRight') go(i + 1); if (k === 'ArrowLeft' && i) go(i - 1); }, resize() { play(path, i); }, go, R }; go(i);
}
addEventListener('keydown', e => { if (!document.querySelector('dialog[open]') && !/INPUT/.test(e.target.tagName)) player?.key(e.key); });
let rs, size = [innerWidth, innerHeight]; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(() => { if (Math.abs(innerWidth - size[0]) + Math.abs(innerHeight - size[1]) > 60) { size = [innerWidth, innerHeight]; player?.resize(); } }, 200); });

function menu(path, i, go) {
  const R = lesson(path), names = STAGES[path].filter(x => R.some(q => q.stage === x)), d = document.createElement('dialog'), other = path === 'block' ? 'loomis' : 'block';
  d.innerHTML = `<div class="menu"><h2>Go to a part</h2><div>${names.map(n => `<button data-n="${n}" ${R[i].stage === n ? 'aria-current="step"' : ''}>${n}<span>${R.filter(s => s.stage === n).length}</span></button>`).join('')}</div><h2>Settings</h2><div><button class="unit">Measure in ${job.inch ? 'centimetres' : 'inches'}</button><button class="fix">Fix the dots on the photo</button><button class="swap">Switch to ${other === 'block' ? 'Big shapes' : 'Ball and jaw'}</button></div><button class="x" style="border:0;font-weight:700">Close</button></div>`;
  document.body.append(d); d.showModal(); d.onclose = () => d.remove(); d.onclick = e => { if (e.target === d) d.close(); }; const on = (s, f) => $(s, d).onclick = () => { d.close(); f?.(); };
  $$('[data-n]', d).forEach(b => b.onclick = () => { d.close(); go(R.findIndex(s => s.stage === b.dataset.n)); }); on('.x'); on('.fix', () => dots(true)); on('.swap', () => play(other)); on('.unit', () => { job.inch = !job.inch; U = units(job.inch); runs = {}; play(path, i); });
}
function finished() {
  const R = lesson(job.path);
  screen(top('Finished', true) + `<div class="stage"><div class="paper"></div></div><div class="under"><h1>You drew a portrait</h1><p>Prop it up across the room and look again tomorrow. Mistakes are much easier to see with fresh eyes. Then check it, or start another.</p></div><footer><button class="go alt chk">Check my drawing</button><button class="go hm">Done</button></footer>`);
  const c = canvasFor($('.paper')); c.getContext('2d').drawImage(plain(R, R.length - 1, c.width, c.height), 0, 0); $('.paper').append(c); $('.back').onclick = () => play(job.path); $('.chk').onclick = () => checkStart(job.path, R.length - 1); $('.hm').onclick = home;
}

// ---- Check my drawing
function checkStart(path, i, note) {
  screen(top('Check my drawing', true) + `<div class="page"><h1>${note ? esc(note) : 'Take a photo of your drawing'}</h1><ul class="kit"><li><b>Lay it flat in good light</b><span>By a window is best. Keep your own shadow off it.</span></li><li><b>Hold the phone straight above</b><span>Tilted photos stretch the face.</span></li><li><b>Get all four corners of your box in</b><span>They are used to straighten the picture.</span></li></ul><p>The photo stays on this device.</p></div><footer>${picker('Take or pick a photo')}</footer>`);
  $('.back').onclick = () => play(path, i); onPick(async f => { let im; try { im = await image(f); } catch { return checkStart(path, i, 'That picture would not open. Try another.'); } corners(C.shrink(im), path, i); });
}
function corners(c, path, i) {
  const q = C.findBox(c), m = 0.1, pts = (q || [[m, m], [1 - m, m], [1 - m, 1 - m], [m, 1 - m]].map(p => [p[0] * c.width, p[1] * c.height])).map(p => ({ p: [Math.max(0, Math.min(c.width, p[0])), Math.max(0, Math.min(c.height, p[1]))] }));
  screen(top('Check my drawing', true) + `<div class="stage"><div class="paper" style="aspect-ratio:${c.width}/${c.height};width:min(100cqw, ${100 * c.width / c.height}cqh)"></div></div><div class="under"><h1>${q ? 'Do the dots sit on your box?' : 'Drag the dots to the corners of your box'}</h1><p>${q ? 'Drag any corner that is off.' : 'The box was too faint to find by itself.'}</p></div><footer><button class="go">Check it</button></footer>`);
  handles($('.paper'), pts, { size: [c.width, c.height], paint: g => g.drawImage(c, 0, 0), extra(g, px) { g.strokeStyle = 'rgb(214,16,44)'; g.lineWidth = 2 * px; g.beginPath(); pts.forEach(h => g.lineTo(...h.p)); g.closePath(); g.stroke(); } });
  $('.back').onclick = () => checkStart(path, i);
  $('.go').onclick = async () => { $('.go').textContent = 'Checking…'; await tick(); await tick(); const flat = C.straighten(c, pts.map(h => h.p)), R = lesson(path); R.findIndex(s => s.stage === 'Features') > i ? early(flat, path, i) : (p => (p && !['Features', 'Patches'].includes(R[i].stage) ? result(flat, p, path, i) : placeDots(flat, p, path, i)))(C.facePoints(flat)); };
}
function placeDots(flat, start, path, i) {
  const ref = start || C.key(B.lm), pts = Object.entries(ref).filter(([k]) => !k.startsWith('side')).map(([k, p]) => ({ k, p: [...p] }));
  screen(top('Check my drawing', true) + `<div class="stage"><div class="paper"></div></div><div class="under"><h1>${start ? 'Are the dots in the right place?' : 'Put the dots on your drawing'}</h1><p>They belong on the middle of each eye, just under the nose, both mouth corners and the bottom of the chin. Drag any that are off.</p></div><footer><button class="go">Check it</button></footer>`);
  handles($('.paper'), pts, { paint: g => g.drawImage(flat, 0, 0) }); $('.back').onclick = () => checkStart(path, i); $('.go').onclick = () => result(flat, Object.fromEntries(pts.map(h => [h.k, h.p])), path, i);
}
function result(flat, drawn, path, i) {
  const r = C.compare(C.key(B.lm), drawn, U), n = r.errors.length, words = ['', 'One thing to fix', 'Two things to fix', 'Three things to fix'];
  screen(top('Check my drawing', true) + `<div class="stage"><div class="paper"></div></div><div class="under"><h1>${n ? words[n] : 'This is very close'}</h1>${n ? `<div class="errs">${r.errors.map((e, k) => `<div><i>${k + 1}</i><p><b>${esc(e.title)}</b><span>${esc(e.fix)}</span></p></div>`).join('')}</div>` : `<p>Every part I can measure is within ${U.inch ? 'a tenth of an inch' : '2 mm'} of the photo. Go on to the next step.</p>`}</div><footer><button class="go alt pts">Move the dots</button><button class="go bk">Back to the lesson</button></footer>`);
  const c = canvasFor($('.paper')), g = c.getContext('2d'); view(g); g.fillStyle = P.PAPER; g.fillRect(0, 0, W, H); g.save(); g.transform(...r.T); g.drawImage(flat, 0, 0); g.restore(); const put = [];
  r.errors.forEach((e, k) => { const all = []; for (const [ids, closed] of C.TARGET[e.part]) { const p = ids.map(q => B.lm[q]); all.push(...p); g.beginPath(); p.forEach(q => g.lineTo(q[0], q[1])); if (closed) g.closePath(); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 11; g.stroke(); g.strokeStyle = 'rgb(200,15,42)'; g.lineWidth = 6; g.stroke(); }
    const x = Math.min(W - 40, Math.max(...all.map(p => p[0])) + 44); let y = G.mean(all.filter(p => p[0] > x - 120))[1] || G.mean(all)[1]; while (put.some(q => Math.abs(q[0] - x) < 60 && Math.abs(q[1] - y) < 60)) y += 62; put.push([x, y]); g.fillStyle = 'rgb(200,15,42)'; g.beginPath(); g.arc(x, y, 27, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '700 34px AH, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(k + 1, x, y + 2); });
  $('.paper').append(c); $('.back').onclick = () => checkStart(path, i); $('.bk').onclick = () => play(path, i); $('.pts').onclick = () => placeDots(flat, drawn, path, i);
}
// Before there are features, there is nothing to measure: lay the target shapes over the drawing instead.
function early(flat, path, i) {
  const R = lesson(path), seen = R.slice(0, i + 1).flatMap(s => s.add).filter(l => l.pts && l.until !== 'step' && l.z > 0), blocks = seen.filter(l => !l.guide), use = blocks.length ? blocks : seen;
  screen(top('Check my drawing', true) + `<div class="stage"><div class="paper"></div></div><div class="under"><h1>Compare your lines with the red ones</h1><p>Look for the place where they are furthest apart and fix that first. Once the eyes, nose and mouth are in, this check measures them for you.</p></div><footer><button class="go">Back to the lesson</button></footer>`);
  const c = canvasFor($('.paper')), g = c.getContext('2d'); view(g); g.drawImage(flat, 0, 0); use.forEach(l => { g.beginPath(); l.pts.forEach(p => g.lineTo(p[0], p[1])); if (l.solid !== undefined) g.closePath(); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = 'rgba(200,15,42,.9)'; g.lineWidth = 5; g.stroke(); });
  $('.paper').append(c); $('.back').onclick = () => checkStart(path, i); $('.go').onclick = () => play(path, i);
}

home();
if (new URLSearchParams(location.search).has('test')) window.T = { E, C, P, G, begin, play, checks, dots, ways, corners, result, lesson, plain, analyse, get player() { return player; }, get A() { return A; }, get B() { return B; }, get S() { return S; }, get job() { return job; }, set job(j) { job = j; } };
