import { CATALOG, byId, niceName, readLabel, search, POSE_NAMES } from './catalog.js';
import { W, H, drawings, labelled } from './solve.js';
import * as store from './store.js';
import { sample } from './sample.js';

const $ = id => document.getElementById(id), now = () => Date.now(), uid = () => now().toString(36) + Math.random().toString(36).slice(2, 7);
const h = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) k.startsWith('on') ? e.addEventListener(k.slice(2), v) : k === 'style' ? e.style.cssText = v : k in e && k !== 'list' ? e[k] = v : e.setAttribute(k, v); e.append(...kids.filter(x => x != null)); return e; };
const fillEl = (el, ...k) => el.replaceChildren(...k.filter(x => x != null)); // skips empty parts
const press = (el, on) => el.setAttribute('aria-pressed', on);
let toastT; const toast = (m, act, fn) => { clearTimeout(toastT); $('toast').replaceChildren(m, ...(act ? [h('button', { onclick: () => { $('toast').hidden = true; fn(); } }, act)] : [])); $('toast').hidden = false; toastT = setTimeout(() => $('toast').hidden = true, act ? 8000 : 4000); };

// ---------- data ----------
let db, P, F = null, view = 'sketch', stage = null;
const frame = id => db.get('f_' + id), frames = () => P.order.map(frame).filter(f => f && !f.del);
const saveP = () => { P.updated = now(); store.put('p_' + P.id, P); };
const saveF = f => { f.updated = now(); store.put('f_' + f.id, f); };
const newFrame = (scene = '') => ({ id: uid(), pid: P.id, strokes: [], labels: {}, note: '', sec: 3, scene, three: { over: {} }, updated: now() });
const projects = () => [...db].filter(([k, v]) => k.startsWith('p_') && !v.del).map(e => e[1]).sort((a, b) => b.updated - a.updated);
const HEAD = /^\s*(?:\d+[.\s]+)?((?:INT|EXT|EST|I\/E|INT\.?\/EXT)[. ].+?)(?:\s+\d+)?\s*$/i;
function parse(t) {
  const scenes = [], cast = new Set(), roles = {}; let cur = null, blank = true;
  for (const l of (t || '').split(/\r?\n/)) {
    const m = l.match(HEAD) || (/^\.[A-Z]/.test(l) && [0, l.slice(1)]);
    if (m) scenes.push(cur = { head: m[1].trim().toUpperCase(), text: '' });
    else {
      if (cur) cur.text += l + '\n';
      const c = l.trim().replace(/\(.*?\)|\^/g, '').trim();
      if (c && blank && cur && /^[A-Z][A-Z .'’-]{1,24}$/.test(c) && !/(TO|IN|OUT|CUT|FADE|END|LATER|CONTINUOUS)[.:]?$/.test(c)) cast.add(c);
      for (const n of l.matchAll(/\b([A-Z]{3,}(?: [A-Z]{3,})?), ((?:a|an|the|\d)[^.;\n]*)/g)) { cast.add(n[1]); roles[n[1]] = n[2].toLowerCase(); }
    }
    blank = !l.trim();
  }
  return { scenes, cast: [...cast], roles };
}
let script = { scenes: [], cast: [] };
const ctx3 = f => ({ cast: script.cast, roles: script.roles, scene: f.scene || '' });

// ---------- drawing ----------
function ink(c, strokes, scale = 1) {
  c.lineCap = c.lineJoin = 'round';
  for (const s of strokes) {
    const p = s.p; c.strokeStyle = c.fillStyle = s.c; c.lineWidth = s.w * scale; c.beginPath();
    if (p.length < 4) { c.arc(p[0], p[1], s.w / 2, 0, 7); c.fill(); continue; }
    c.moveTo(p[0], p[1]); for (let i = 2; i < p.length - 2; i += 2) c.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2);
    c.lineTo(p[p.length - 2], p[p.length - 1]); c.stroke();
  }
}
function mini(f, w = 480) { const c = h('canvas', { width: w, height: w * H / W }), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, w); x.scale(w / W, w / W); ink(x, f.strokes, 1.5); return c; }

// ---------- board ----------
function board() {
  $('pname').value = P.name; script = parse(P.script);
  press($('vsketch'), view === 'sketch'); press($('v3d'), view === '3d');
  const fs = frames(), heads = [...new Set(script.scenes.map(s => s.head))], groups = new Map(heads.map(x => [x, []]));
  for (const f of fs) { const k = f.scene || ''; groups.has(k) || groups.set(k, []); groups.get(k).push(f); }
  $('hint').textContent = P.id === 'demo' ? 'Sample film. Open a frame to change it, switch to 3D shots, or start your own under Projects.' : fs.length ? '' : 'Draw your first frame, or attach a script to get one card per scene.';
  if (!groups.size) groups.set('', []);
  let n = 0; const num = new Map(); for (const g of groups.values()) for (const f of g) num.set(f.id, ++n);
  P.order = [...groups.values()].flat().map(f => f.id);
  $('cork').replaceChildren(...[...groups].filter(([k, g]) => k || g.length || !heads.length).map(([k, g]) => h('section', { className: 'scene' },
    h('h2', { className: 'tape', style: 'margin:0' }, k || (heads.length ? 'No scene yet' : 'All frames')),
    h('div', { className: 'row', 'data-scene': k }, ...g.map(f => card(f, num.get(f.id))), g.length && heads.length ? null : h('button', { className: 'blank', onclick: () => add(k) }, 'Draw a frame')))));
}
function pic(f) { const s = view === '3d' && db.get('s_' + f.id); return s && s.of === f.updated ? h('img', { src: s.url, alt: '3D shot' }) : mini(f); }
function card(f, n) {
  const e = h('article', { className: 'card', 'data-id': f.id, style: `--r:${((n * 37) % 5 - 2) * .55}deg` },
    h('button', { className: 'open', 'aria-label': 'Open frame ' + n, onclick: () => open(f.id) }, pic(f)), h('p', {}, f.note || ''),
    h('div', { className: 'meta' }, h('span', {}, `${n} · ${f.sec}s`), h('button', { 'aria-label': 'Move earlier', onclick: () => move(f, -1) }, '←'), h('button', { 'aria-label': 'Move later', onclick: () => move(f, 1) }, '→'),
      h('button', { className: 'grip', 'aria-label': 'Drag to reorder', onpointerdown: ev => grab(ev, f, e) }, '⠿'), h('button', { 'aria-label': 'Delete frame ' + n, onclick: () => del(f) }, '✕')));
  return e;
}
function move(f, d) {
  const i = P.order.indexOf(f.id), o = frame(P.order[i + d]); if (!o) return;
  if ((o.scene || '') !== (f.scene || '')) { f.scene = o.scene; saveF(f); } // step into the neighbouring scene
  else [P.order[i], P.order[i + d]] = [P.order[i + d], P.order[i]];
  saveP(); board();
}
function grab(ev, f, el) {
  ev.preventDefault(); const t = ev.target; t.setPointerCapture(ev.pointerId); el.classList.add('drag'); let over = null;
  const mv = e => { const u = document.elementFromPoint(e.clientX, e.clientY), c = u?.closest('.card,.row'); over?.classList.remove('over'); over = c === el ? null : c; if (over?.matches('.card')) over.classList.add('over'); if (e.clientY < 70) scrollBy(0, -14); if (e.clientY > innerHeight - 70) scrollBy(0, 14); };
  const up = () => {
    t.removeEventListener('pointermove', mv); el.classList.remove('drag'); if (!over) return board();
    const from = P.order.indexOf(f.id); P.order.splice(from, 1);
    if (over.matches('.card')) { const o = frame(over.dataset.id), at = P.order.indexOf(o.id); f.scene = o.scene; P.order.splice(from <= at ? at + 1 : at, 0, f.id); } else { f.scene = over.dataset.scene; P.order.push(f.id); }
    saveF(f); saveP(); board();
  };
  t.addEventListener('pointermove', mv); t.addEventListener('pointerup', up, { once: true }); t.addEventListener('pointercancel', () => { over = null; up(); }, { once: true });
}
function del(f) { const i = P.order.indexOf(f.id); f.del = true; saveF(f); P.order.splice(i, 1); saveP(); board(); toast('Frame deleted.', 'Undo', () => { delete f.del; saveF(f); P.order.splice(i, 0, f.id); saveP(); board(); }); }
function add(scene = '') { const f = newFrame(scene); const last = P.order.map(frame).findLastIndex(x => x && (x.scene || '') === scene); P.order.splice(last < 0 ? P.order.length : last + 1, 0, f.id); saveF(f); saveP(); open(f.id); }

async function getStage() { if (!stage) { const m = await import('./scene.js'); stage = new m.Stage(); stage.LIGHTS = m.LIGHTS; stage.PLACES = m.PLACES; stage.onchange = () => { saveF(F); clearTimeout(getStage.t); getStage.t = setTimeout(keepShot, 500); }; stage.onselect = () => side(); } return stage; }
async function shoot(f) { const st = await getStage(); const r = await st.show(f, ctx3(f)); if (!r) return null; const url = st.shot(800); store.put('s_' + f.id, { url, of: f.updated }, { sync: false }); return url; }
let run = 0; async function renderAll() {
  const me = ++run; const todo = frames().filter(f => f.strokes.length && db.get('s_' + f.id)?.of !== f.updated);
  for (let i = 0; i < todo.length; i++) { if (me !== run || F || view !== '3d') return; $('state').textContent = `Building 3D shot ${i + 1} of ${todo.length}…`; try { await shoot(todo[i]); } catch (e) { console.error(e); $('state').textContent = '3D is not available in this browser.'; return; } document.querySelector(`[data-id="${todo[i].id}"] .open`)?.replaceChildren(pic(todo[i])); await new Promise(r => setTimeout(r)); }
  if (todo.length) $('state').textContent = 'All 3D shots are up to date.';
}

// ---------- editor ----------
const COLORS = ['#1a1817', '#d6322b', '#e07b1a', '#d9a400', '#2f8f4e', '#1697a6', '#2563b8', '#7a3fa0', '#d4579a', '#8a5a33', '#6f7a80'];
let tool = 'pen', color = COLORS[0], width = 7, mode = 'sketch', undo = [], redo = [];
const pad = $('pad'), cx = pad.getContext('2d');
const snap = () => JSON.stringify({ strokes: F.strokes, labels: F.labels });
const remember = () => { undo.push(snap()); if (undo.length > 80) undo.shift(); redo = []; };
function back2(a, b) { if (!a.length) return; b.push(snap()); Object.assign(F, JSON.parse(a.pop())); saveF(F); paint(); side(); tools(); }
function paint(live) {
  cx.fillStyle = '#fff'; cx.fillRect(0, 0, W, H); ink(cx, F.strokes); if (live) ink(cx, [live]);
  const k = Math.max(1, Math.min(2.2, 13 * W / (pad.clientWidth || W) / 22)); cx.font = `600 ${22 * k}px Barlow, sans-serif`; cx.textBaseline = 'middle';
  if (!live) for (const d of drawings(F.strokes)) { const t = d.own || F.labels[d.color]; if (!t) continue; const w = cx.measureText(t).width + 18 * k, x = Math.max(4, Math.min(W - w - 4, d.x0)), y = Math.max(4, d.y0 - 40 * k); cx.fillStyle = '#fffffff0'; cx.strokeStyle = d.color; cx.lineWidth = 2; cx.beginPath(); cx.roundRect(x, y, w, 32 * k, 6 * k); cx.fill(); cx.stroke(); cx.fillStyle = '#1a1817'; cx.fillText(t, x + 9 * k, y + 17 * k); }
}
function open(id) {
  run++; F = frame(id); F.three ??= {}; F.three.over ??= {}; undo = []; redo = []; mode = 'sketch'; $('board').hidden = true; $('editor').hidden = false; scrollTo(0, 0); tools(); setMode('sketch');
}
function title() { const i = P.order.indexOf(F.id); $('ftitle').textContent = `Frame ${i + 1}${F.scene ? ': ' + F.scene : ''}`; $('prev').disabled = i < 1; $('next').disabled = i > P.order.length - 2; }
function close() { $('tag').hidden = true; F = null; $('editor').hidden = true; $('board').hidden = false; board(); if (view === '3d') renderAll(); }
async function setMode(m) {
  mode = m; title(); press($('tsketch'), m === 'sketch'); press($('t3d'), m === '3d'); $('tag').hidden = true;
  pad.hidden = $('tools').hidden = m === '3d'; $('gl').hidden = $('tools3').hidden = m !== '3d'; $('ghost').hidden = true;
  if (m === 'sketch') { paint(); side(); return; }
  $('busy').hidden = false; $('busy').textContent = 'Building the shot…'; side(); const f = F;
  try {
    const st = await getStage(); $('gl').replaceChildren(st.el); st.size($('stage').clientWidth); const r = await st.show(f, ctx3(f)); if (!r || F !== f || mode !== '3d') return;
    $('busy').hidden = true; keepShot(); tools3(); side();
  } catch (e) { console.error(e); $('busy').textContent = '3D could not start in this browser. Your sketch is safe.'; }
}
const keepShot = () => { if (F && mode === '3d' && stage?.frame === F) store.put('s_' + F.id, { url: stage.shot(800), of: F.updated }, { sync: false }); };
const rebuild = () => { saveF(F); setMode('3d'); };

function tools() {
  const t = (id, name) => h('button', { 'aria-pressed': tool === id, onclick: () => { tool = id; tools(); } }, name);
  const dot = h('i', { style: `width:${Math.max(3, width / 1.6)}px;height:${Math.max(3, width / 1.6)}px` });
  $('tools').replaceChildren(h('span', { className: 'seg' }, t('pen', 'Draw'), t('erase', 'Erase'), t('label', 'Label')),
    h('span', { className: 'sw' }, ...COLORS.map(c => h('button', { 'aria-label': 'Color ' + c + (F.labels[c] ? ', ' + F.labels[c] : ''), title: F.labels[c] || '', 'aria-pressed': c === color, onclick: () => { color = c; if (tool !== 'pen') tool = 'pen'; tools(); } }, h('i', { style: '--c:' + c })))),
    h('input', { type: 'color', value: color, id: 'pick', 'aria-label': 'Any color', oninput: e => { color = e.target.value; tool = 'pen'; }, onchange: tools }),
    h('label', { className: 'th' }, 'Line', h('input', { type: 'range', min: 2, max: 44, value: width, 'aria-label': 'Line thickness', oninput: e => { width = +e.target.value; dot.style.width = dot.style.height = Math.max(3, width / 1.6) + 'px'; } }), dot),
    h('span', { className: 'pair' }, h('button', { disabled: !undo.length, onclick: () => back2(undo, redo) }, 'Undo'), h('button', { disabled: !redo.length, onclick: () => back2(redo, undo) }, 'Redo'), h('button', { disabled: !F.strokes.length, onclick: () => { remember(); F.strokes = []; saveF(F); paint(); side(); tools(); } }, 'Clear')));
}
{ // pen, eraser, and tapping a drawing to label it
  let s = null, last = null, changed = false;
  const at = e => { const r = pad.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * W), Math.round((e.clientY - r.top) / r.height * H)]; };
  const rub = ([x, y]) => {
    const R = Math.max(16, width * 1.4), out = []; let hit = false;
    for (const q of F.strokes) {
      let cur = [], parts = [], cut = false; const pts = []; // fill long gaps so the eraser cannot jump over them
      for (let i = 0; i < q.p.length; i += 2) { if (i) { const a = q.p[i - 2], b = q.p[i - 1], n = Math.floor(Math.hypot(q.p[i] - a, q.p[i + 1] - b) / 12); for (let j = 1; j <= n; j++) pts.push(a + (q.p[i] - a) * j / (n + 1), b + (q.p[i + 1] - b) * j / (n + 1)); } pts.push(q.p[i], q.p[i + 1]); }
      for (let i = 0; i < pts.length; i += 2) if (Math.hypot(pts[i] - x, pts[i + 1] - y) < R + q.w / 2) { cut = true; if (cur.length) parts.push(cur); cur = []; } else cur.push(Math.round(pts[i]), Math.round(pts[i + 1]));
      if (cur.length) parts.push(cur); if (!cut) out.push(q); else { hit = true; parts.filter(p => p.length > 2).forEach((p, i) => out.push({ ...q, id: i ? uid() : q.id, p })); }
    }
    if (hit) { if (!changed) remember(); changed = true; F.strokes = out; paint(); }
  };
  pad.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button) return; e.preventDefault(); $('tag').hidden = true; document.activeElement?.blur?.(); const p = at(e);
    if (tool === 'label') { const d = drawings(F.strokes).filter(d => p[0] > d.x0 - 30 && p[0] < d.x1 + 30 && p[1] > d.y0 - 44 && p[1] < d.y1 + 30).sort((a, b) => a.w * a.h - b.w * b.h)[0]; return d ? tagAt(d) : toast('Tap a drawing to label it.'); }
    pad.setPointerCapture(e.pointerId); last = p; changed = false; if (tool === 'erase') { s = 'rub'; rub(p); } else { s = { id: uid(), c: color, w: width, p }; paint(s); }
  });
  pad.addEventListener('pointermove', e => {
    if (!s) return; const ev = e.getCoalescedEvents?.() || []; for (const q of ev.length ? ev : [e]) { const p = at(q); if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 4) continue; last = p; s === 'rub' ? rub(p) : s.p.push(...p); } if (s !== 'rub') paint(s);
  });
  const end = () => { if (!s) return; if (s !== 'rub') { remember(); F.strokes.push(s); changed = true; } s = null; if (changed) { saveF(F); paint(); side(); tools(); } };
  pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end);
  let tagD; const tagAt = d => { tagD = d; const t = $('tag'), k = $('stage').clientWidth / W; t.hidden = false; t.style.left = Math.max(4, Math.min($('stage').clientWidth - 280, d.x0 * k)) + 'px'; t.style.top = Math.min($('stage').clientHeight - 100, Math.max(4, d.y0 * k)) + 'px'; $('tagin').value = d.own || F.labels[d.color] || ''; $('tagin').focus(); $('tagin').select(); };
  $('tag').addEventListener('submit', e => {
    e.preventDefault(); remember(); const v = $('tagin').value.trim(), ids = new Set(tagD.strokes.map(q => q.id)), same = drawings(F.strokes).filter(d => d.color === tagD.color);
    if (same.length === 1) { F.labels[tagD.color] = v; F.strokes.forEach(q => { if (ids.has(q.id)) delete q.l; }); } else F.strokes.forEach(q => { if (ids.has(q.id)) v ? q.l = v : delete q.l; });
    $('tag').hidden = true; saveF(F); paint(); side(); tools();
  });
}
const SP = { horizon: 'sets the camera', sun: 'lights the shot', sunset: 'golden light', moon: 'moonlit night', night: 'night sky', cloud: 'clouds', rain: 'rain', sky: 'open sky', road: 'a road to the horizon', river: 'a river', grass: 'grassy ground', desert: 'desert ground', snow: 'snowy ground', water: 'water', floor: 'indoors' };
const explain = (t, n) => { const r = readLabel(t, script.cast); if (!t) return ['Needs a label', 1]; if (r.special) return [SP[r.special], 0]; if (!r.id) return ['No match. Shows as a plain box; pick a model in 3D.', 1]; const k = byId[r.id].kind === 'c' || byId[r.id].kind === 'k'; return [`${n > 1 ? n + ' × ' : ''}${niceName(r.id)}${k && r.pose ? ', ' + POSE_NAMES[r.pose].toLowerCase() : ''}`, 0]; };
function side() {
  if (!F) return; const el = $('side'); if (mode === '3d') return side3(el);
  const ds = labelled(F, script.cast), colors = [...new Set(F.strokes.map(s => s.c))], own = ds.filter(d => d.own);
  const row = (c, val, n, set, id) => { const sm = h('small'), up = v => { const [t, bad] = !v && ds.some(d => d.color === c && d.read?.auto) ? ['Looks like the horizon', 0] : explain(v, n); sm.textContent = t; sm.className = bad ? 'no' : ''; }; up(val); return h('div', { className: 'lab' }, h('i', { style: '--c:' + c }), h('input', { value: val, id, list: 'names', placeholder: 'car, tired cop running, horizon…', autocomplete: 'off', 'aria-label': 'Label for color ' + c, oninput: e => { set(e.target.value.trim()); up(e.target.value.trim()); saveF(F); paint(); } }), sm); };
  const sc = script.scenes.find(s => s.head === F.scene);
  fillEl(el, h('h2', {}, 'Labels'), h('p', {}, colors.length ? 'One label per color. To name a single drawing, choose Label and tap it.' : 'Draw with a color, then say what that color is. Use a new color for each thing.'),
    ...colors.filter(c => ds.some(d => d.color === c && !d.own)).map(c => row(c, F.labels[c] || '', ds.filter(d => d.color === c && !d.own).length, v => { F.labels[c] = v; }, 'lab' + c.slice(1))),
    ...own.map(d => row(d.color, d.own, 1, v => { d.strokes.forEach(s => v ? s.l = v : delete s.l); }, 'own' + d.key)),
    h('button', { className: 'go', disabled: !F.strokes.length, onclick: () => setMode('3d') }, 'Make the 3D shot'),
    h('h2', {}, 'Notes'), h('textarea', { id: 'note', rows: 3, value: F.note, 'aria-label': 'Notes or dialogue', placeholder: 'Action, dialogue, camera move', oninput: e => { F.note = e.target.value; saveF(F); } }),
    h('label', { className: 'sl', style: 'grid-template-columns:1fr 90px' }, 'Seconds on screen', h('input', { id: 'sec', type: 'number', min: 1, max: 60, value: F.sec, onchange: e => { F.sec = Math.max(1, Math.min(60, +e.target.value || 3)); saveF(F); } })),
    ...(script.scenes.length ? [h('h2', {}, 'Scene'), h('select', { id: 'scene', 'aria-label': 'Scene', onchange: e => { F.scene = e.target.value; saveF(F); title(); side(); } }, h('option', { value: '' }, 'No scene'), ...[...new Set(script.scenes.map(s => s.head))].map(x => h('option', { value: x, selected: x === F.scene }, x))), sc && h('div', { className: 'lines' }, sc.text.trim())] : []));
}
let q = '';
function side3(el) {
  if (!stage?.solved || !$('busy').hidden) return el.replaceChildren(h('p', {}, 'Placing your drawings…'));
  const S = stage.solved, d = S.objs.find(o => o.key === stage.sel);
  if (!d) return fillEl(el, h('h2', {}, 'In this shot'), h('p', {}, 'Drag an object to move it. Drag the background to turn the camera, scroll or pinch to move closer.'), ...S.objs.map(o => h('button', { style: 'text-align:left;overflow:hidden;text-overflow:ellipsis', onclick: () => stage.select(o.key) }, o.label || niceName(o.read.id))), S.missing.length ? h('p', {}, `${S.missing.length} drawing${S.missing.length > 1 ? 's have' : ' has'} no label, so ${S.missing.length > 1 ? 'they are' : 'it is'} left out.`) : null);
  const v = F.three.over[d.key] ?? {}, sl = (name, k, min, max, step, def) => h('label', { className: 'sl' }, name, h('input', { type: 'range', min, max, step, value: v[k] ?? def, oninput: e => stage.set(d.key, { [k]: +e.target.value }), onchange: () => stage.onchange() }));
  const lib = h('div', { className: 'lib' }), fill = () => lib.replaceChildren(...search(q, 48).map(c => { const i = THUMBS.indexOf(c.id); return h('button', { onclick: () => { F.three.over[d.key] = { ...F.three.over[d.key], id: c.id }; rebuild(); } }, h('b', { style: `background-position:-${i % 16 * 64}px -${Math.floor(i / 16) * 64}px` }), niceName(c.id)); })); fill();
  fillEl(el, h('button', { onclick: () => stage.select(null) }, 'All objects'), h('h2', {}, d.label || niceName(d.read.id)),
    /[ck]/.test(byId[d.read.id]?.kind) ? h('label', { className: 'sl' }, 'Pose', h('select', { onchange: e => { F.three.over[d.key] = { ...F.three.over[d.key], pose: e.target.value }; rebuild(); } }, ...Object.entries(POSE_NAMES).map(([k, n]) => h('option', { value: k, selected: k === (v.pose || d.read.pose || 'stand') }, n)))) : null,
    sl('Turn', 'turn', -180, 180, 1, 0), sl('Size', 'size', .3, 3, .02, 1), sl('Raise', 'up', -1, 6, .02, 0), h('button', { onclick: () => { delete F.three.over[d.key]; rebuild(); } }, 'Reset to my drawing'),
    h('h2', {}, 'Use a different model'), h('input', { type: 'search', id: 'libq', value: q, placeholder: `Search ${CATALOG.length} models`, 'aria-label': 'Search models', oninput: e => { q = e.target.value; fill(); } }), lib);
}
function tools3() {
  const T3 = F.three, sel = (name, opts, cur, auto, set) => h('label', { className: 'f' }, name, h('select', { onchange: e => set(e.target.value || undefined) }, h('option', { value: '' }, `Auto (${opts[auto].toLowerCase()})`), ...Object.entries(opts).map(([k, n]) => h('option', { value: k, selected: k === cur }, n))));
  $('tools3').replaceChildren(sel('Light', stage.LIGHTS, T3.light, stage.auto.light, v => { T3.light = v; rebuild(); }), sel('Place', stage.PLACES, T3.place, stage.auto.place, v => { T3.place = v; rebuild(); }),
    h('span', { className: 'seg' }, ...[['color', 'Color'], ['clay', 'Clay']].map(([k, n]) => h('button', { 'aria-pressed': (T3.look || 'color') === k, onclick: () => { T3.look = k; stage.look(k); stage.onchange(); tools3(); } }, n))),
    h('label', { className: 'f' }, 'Lens', h('input', { type: 'range', min: 12, max: 80, step: 1, value: 92 - stage.cam.fov, 'aria-label': 'Lens, wide to long', oninput: e => { stage.cam.fov = 92 - e.target.value; stage.cam.updateProjectionMatrix(); stage.draw(); }, onchange: () => { T3.cam = stage.camState(); stage.onchange(); } })),
    h('label', { className: 'f' }, 'My sketch', h('input', { type: 'range', min: 0, max: 100, value: 0, 'aria-label': 'Show my sketch over the shot', oninput: e => { const g = $('ghost'); if (g.hidden) g.src = mini(F, 1200).toDataURL(); g.hidden = e.target.value === '0'; g.style.opacity = e.target.value / 100; } })),
    h('button', { onclick: () => { delete T3.cam; stage.resetCam(); stage.onchange(); tools3(); } }, 'Match my drawing'), h('button', { onclick: () => save(`${P.name} frame ${P.order.indexOf(F.id) + 1}.png`, stage.shot(1920, 'image/png')) }, 'Save picture'));
}

// ---------- dialogs ----------
const sheet = (...k) => { $('sheet').replaceChildren(...k); $('sheet').hidden = false; $('sheet').querySelector('textarea,input,button')?.focus(); }, shut = () => { $('sheet').hidden = true; $('sheet').replaceChildren(); clearTimeout(playT); };
$('sheet').addEventListener('pointerdown', e => e.target === $('sheet') && shut());
const toBlob = u => { const [m, b] = u.split(','), s = atob(b), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new Blob([a], { type: m.slice(5).split(';')[0] }); };
async function save(name, data) {
  const blob = typeof data === 'string' ? toBlob(data) : data; name = name.replace(/[^\w .-]+/g, '');
  if (window.claude?.use) { try { const d = await claude.use('downloads'); if (!d) return toast('Downloads are not available here.'); await d.save({ filename: name, data: blob }); } catch { toast('The file was not saved.'); } return; }
  const a = h('a', { href: URL.createObjectURL(blob), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000);
}
const pick = (accept, fn) => { const i = h('input', { type: 'file', accept }); i.onchange = () => i.files[0] && fn(i.files[0]); i.click(); };
function scriptBox() {
  const t = h('textarea', { id: 'scripttext', value: P.script || '', placeholder: 'EXT. DESERT HIGHWAY - SUNSET\n\nPaste your screenplay here…', 'aria-label': 'Script' }), info = h('p'), up = () => { const s = parse(t.value); info.textContent = s.scenes.length ? `${s.scenes.length} scenes. ${s.cast.length ? 'Cast: ' + s.cast.join(', ') + '. Use these names as labels.' : ''}` : 'Scene headings start with INT. or EXT.'; }; t.oninput = up; up();
  const keep = () => { P.script = t.value; script = parse(P.script); saveP(); };
  sheet(h('div', { className: 'box', role: 'dialog', 'aria-label': 'Script' }, h('h2', {}, 'Script'), t, info, h('div', { className: 'acts' }, h('button', { className: 'go', onclick: () => { keep(); shut(); board(); } }, 'Save script'),
    h('button', { onclick: () => { keep(); const have = new Set(frames().map(f => f.scene)); for (const s of script.scenes) if (!have.has(s.head)) { have.add(s.head); const f = newFrame(s.head); f.note = s.text.trim().split('\n')[0].slice(0, 140); saveF(f); P.order.push(f.id); } saveP(); shut(); board(); } }, 'Save and add a frame per scene'),
    h('button', { onclick: () => pick('.txt,.fountain,.fdx,.md', async f => { let x = await f.text(); if (/\.fdx$/i.test(f.name)) x = [...new DOMParser().parseFromString(x, 'text/xml').querySelectorAll('Content > Paragraph')].map(p => { const s = [...p.querySelectorAll('Text')].map(q => q.textContent).join(''), k = p.getAttribute('Type'); return (/Dialogue|Parenthetical/.test(k) ? '' : '\n') + (/Character|Scene Heading/.test(k) ? s.toUpperCase() : s); }).join('\n').trim(); t.value = x; up(); }) }, 'Open a file'), h('button', { onclick: shut }, 'Cancel'))));
}
function projectBox() {
  const go = p => { P = p; shut(); board(); if (view === '3d') renderAll(); };
  sheet(h('div', { className: 'box', role: 'dialog', 'aria-label': 'Projects' }, h('h2', {}, 'Projects'), ...projects().map(p => h('div', { className: 'plist' }, h('button', { onclick: () => go(p) }, `${p.name} (${p.order.length} frame${p.order.length === 1 ? '' : 's'})`), h('button', { 'aria-label': 'Delete ' + p.name, onclick: e => { if (e.target.dataset.sure) { p.del = true; p.updated = now(); store.put('p_' + p.id, p); if (P === p) { P = projects()[0] || fresh(); board(); } projectBox(); } else { e.target.dataset.sure = 1; e.target.textContent = 'Really delete?'; } } }, 'Delete'))),
    h('div', { className: 'acts' }, h('button', { className: 'go', onclick: () => { go(fresh()); $('pname').select(); } }, 'New project'), h('button', { onclick: () => save(P.name + '.storyboard.json', new Blob([JSON.stringify({ storyboard: 1, project: P, frames: frames() })], { type: 'application/json' })) }, 'Save a copy of this one'),
      h('button', { onclick: () => pick('.json', async f => { try { const d = JSON.parse(await f.text()); if (!d.storyboard) throw 0; const p = { ...d.project, id: uid(), order: [], updated: now() }; for (const x of d.frames) { const n = { ...x, id: uid(), pid: p.id }; saveF(n); p.order.push(n.id); } P = p; saveP(); go(p); } catch { toast('That is not a storyboard file.'); } }) }, 'Open a copy'), h('button', { onclick: shut }, 'Close'))));
}
function fresh() { const p = { id: uid(), name: 'Untitled film', script: '', order: [], updated: now() }; P = p; saveP(); return p; }
let playT; function play() {
  const fs = frames(); if (!fs.length) return toast('There are no frames to play yet.'); const img = h('img', { alt: '' }), cap = h('p'); let i = 0, on = true; const btn = h('button', { onclick: () => { on = !on; btn.textContent = on ? 'Pause' : 'Play'; clearTimeout(playT); if (on) show(); } }, 'Pause');
  const show = () => { if (i >= fs.length) { i = 0; on = false; btn.textContent = 'Play again'; return; } const f = fs[i], s = view === '3d' && db.get('s_' + f.id); img.src = s && s.of === f.updated ? s.url : mini(f, 1200).toDataURL(); cap.textContent = f.note; playT = setTimeout(() => { i++; show(); }, f.sec * 1000); };
  sheet(h('div', { className: 'play', role: 'dialog', 'aria-label': 'Playback' }, img, cap, h('div', { className: 'acts' }, btn, h('button', { onclick: shut }, 'Close')))); show();
}

// ---------- start ----------
$('pname').onchange = e => { P.name = e.target.value.trim() || 'Untitled film'; e.target.value = P.name; saveP(); };
$('bnew').onclick = () => add(frames().at(-1)?.scene || ''); $('bscript').onclick = scriptBox; $('bprojects').onclick = projectBox; $('bplay').onclick = play;
$('vsketch').onclick = () => { view = 'sketch'; run++; board(); }; $('v3d').onclick = () => { view = '3d'; board(); renderAll(); };
$('back').onclick = close; $('tsketch').onclick = () => setMode('sketch'); $('t3d').onclick = () => setMode('3d');
$('prev').onclick = () => open(P.order[P.order.indexOf(F.id) - 1]); $('next').onclick = () => open(P.order[P.order.indexOf(F.id) + 1]);
addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('sheet').hidden) shut(); else $('tag').hidden = true; } if (F && mode === 'sketch' && (e.ctrlKey || e.metaKey) && !/INPUT|TEXTAREA/.test(e.target.tagName) && /^[zy]$/i.test(e.key)) { e.preventDefault(); e.shiftKey || e.key === 'y' ? back2(redo, undo) : back2(undo, redo); } });
new ResizeObserver(() => { if (F && mode === '3d' && stage) stage.size($('stage').clientWidth); }).observe($('stage'));
$('names').append(...CATALOG.flatMap(c => c.names.slice(0, 3)).concat(Object.keys(SP)).map(n => h('option', { value: n })));
let THUMBS = []; fetch('build/thumbs.json').then(r => r.json()).then(t => { THUMBS = t; }).catch(() => { });
store.status(t => { $('state').textContent = t; });
db = await store.all();
if (!db.has('p_demo')) { const s = sample(); store.put('p_demo', s.project, { sync: false }); s.frames.forEach(f => store.put('f_' + f.id, f, { sync: false })); }
P = projects()[0] || fresh(); board();
store.connect(ids => { if (F || !$('sheet').hidden) return toast('Newer work from another device is ready.', 'Load', () => { if (F) close(); P = projects()[0]; board(); }); P = projects()[0] || P; board(); });
