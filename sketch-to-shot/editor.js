// One frame: draw it, name the parts, then direct the 3D shot.
import { $, S, W, H, h, fill, btn, icon, frame, saveF, uid, toast, ink, mini, gate, ratio, getStage, stageNow, solo, keep, ctx3, cast, save, pick, shotName } from './core.js';
import { byId, niceName, readLabel, search, POSE_NAMES, wordList, CATALOG } from './catalog.js';
import { drawings, labelled } from './solve.js';
import { readPart } from './sense.js';
import * as store from './store.js';
import { board, del, duplicate, popup, renderAll, halt } from './board.js';

const COLORS = ['#1a1817', '#d6322b', '#e07b1a', '#d9a400', '#2f8f4e', '#1697a6', '#2563b8', '#7a3fa0', '#d4579a', '#8a5a33', '#6f7a80'];
const QUICK = 'horizon,man,woman,car,tree,house,road,grass,river,mountains,table,chair,door,window,dog,lamp,sun,moon'.split(',');
let F = null, tool = 'pen', color = COLORS[0], width = 7, mode = 'sketch', tab = 'labels', undo = [], redo = [], chips = [], onion = false, ref = null, view = { k: 1, x: 0, y: 0 }, q = '';
const pad = $('pad'), cx = pad.getContext('2d'), base = h('canvas', { width: W, height: H }), bx = base.getContext('2d');
export const editing = () => !!F;
const stage3 = () => mode === '3d' && stageNow()?.frame === F && stageNow().solved ? stageNow() : null;

// ---- history ---- covers the drawing, the labels and every 3D setting
const snap = () => JSON.stringify({ strokes: F.strokes, labels: F.labels, three: F.three });
const remember = () => { const s = snap(); if (undo.at(-1) === s) return; undo.push(s); if (undo.length > 120) undo.shift(); redo = []; top(); };
function step(a, b) { if (!a.length) return; b.push(snap()); Object.assign(F, JSON.parse(a.pop())); saveF(F); if (mode === '3d') rebuild(); else { paint(); side(); tools(); } top(); }

// ---- open, close, switch ----
export function open(id, as) {
  halt(); stageNow()?.stop(); F = frame(id); F.three ??= {}; F.three.over ??= {}; undo = []; redo = []; view = { k: 1, x: 0, y: 0 }; ref = null; $('board').hidden = true; $('editor').hidden = false; scrollTo(0, 0);
  const r = S.db.get('r_' + id); if (r) { const i = new Image(); i.onload = () => { ref = i; paint(); }; i.src = r.url; } setMode(as === '3d' && F.strokes.length ? '3d' : 'sketch');
}
export function close() { $('tag').hidden = true; stageNow()?.stop(); if (stageNow()?.over) stageNow().overhead(false); F = null; $('editor').hidden = true; $('board').hidden = false; board(); if (S.view === '3d') renderAll(); }
function top() {
  const O = S.P.order, i = O.indexOf(F.id); $('ftitle').textContent = 'Frame ' + (i + 1); $('fsub').textContent = [mode === '3d' && shotName(F), F.scene].filter(Boolean).join('  ·  ');
  $('prev').disabled = i < 1; $('next').disabled = i >= O.length - 1; $('undo').disabled = !undo.length; $('redo').disabled = !redo.length; $('tsketch').setAttribute('aria-pressed', mode === 'sketch'); $('t3d').setAttribute('aria-pressed', mode === '3d');
}
export async function setMode(m) {
  const st0 = stageNow(); st0?.stop(); if (st0?.over && m !== '3d') st0.overhead(false); mode = m; $('tag').hidden = true; $('ghost').hidden = true; pad.hidden = m === '3d'; $('gl').hidden = m !== '3d'; tab = m === '3d' ? (/cast|cam|look/.test(tab) ? tab : 'cam') : /labels|notes/.test(tab) ? tab : 'labels'; fit(); top(); tools(); side();
  if (m === 'sketch') { $('busy').hidden = true; return paint(); }
  $('busy').hidden = false; $('busy').textContent = stageNow() ? 'Building the shot…' : 'Opening the studio…'; const f = F;
  try {
    await solo(async () => {
      if (F !== f || mode !== '3d') return; const st = await getStage(); hook(st); $('gl').replaceChildren(st.el); fit(); const r = await st.show(f, ctx3(f)); if (!r || F !== f || mode !== '3d') return;
      $('busy').hidden = true; tools(); side(); setTimeout(() => stage3() === st && !st.playing && !st.over && (keep(f, st), top()), 60);
    });
  } catch (e) { console.error(e); $('busy').textContent = '3D could not start in this browser. Your sketch is safe.'; }
}
function hook(st) { st.onselect = k => { if (!F || mode !== '3d') return; if (k) tab = 'cast'; side(); }; st.onchange = () => { saveF(F); clearTimeout(hook.t); hook.t = setTimeout(() => { if (stage3() && !st.playing && !st.over) { keep(F, st); top(); live(); } }, 700); }; }
const rebuild = () => { saveF(F); setMode('3d'); };
const flush = () => { const st = stage3(); clearTimeout(hook.t); if (st && !st.playing && !st.over && $('busy').hidden) keep(F, st); };
function fit() { // size the picture to the room there is
  const g = $('stage'), box = $('room').getBoundingClientRect(), r = mode === '3d' && !stageNow()?.over ? ratio() : W / H, w = Math.max(160, Math.min(box.width, box.height * r)); g.style.width = w + 'px'; g.style.height = w / r + 'px'; if (mode === '3d' && stageNow()) { stageNow().ratio = r; stageNow().size(w, w / r); }
}
new ResizeObserver(() => { if (F) { fit(); if (mode === 'sketch') paint(); } }).observe($('room'));

// ---- canvas ----
function paint(redraw = true, live) {
  if (redraw) {
    bx.fillStyle = '#fff'; bx.fillRect(0, 0, W, H); if (ref) { bx.globalAlpha = .35; const k = Math.min(W / ref.width, H / ref.height); bx.drawImage(ref, (W - ref.width * k) / 2, (H - ref.height * k) / 2, ref.width * k, ref.height * k); bx.globalAlpha = 1; }
    if (onion) { const p = frame(S.P.order[S.P.order.indexOf(F.id) - 1]); if (p) { bx.globalAlpha = .16; ink(bx, p.strokes); bx.globalAlpha = 1; } } ink(bx, F.strokes);
  }
  cx.drawImage(base, 0, 0); if (live) ink(cx, [live]); const g = gate();
  if (g[2] < W || g[3] < H) { cx.fillStyle = '#1f1c1955'; cx.beginPath(); cx.rect(0, 0, W, H); cx.rect(...g); cx.fill('evenodd'); }
  if (live) return; chips = []; const k = Math.max(1, Math.min(2.4, 14 * W / ((pad.clientWidth || W) * view.k) / 22)); cx.font = `600 ${22 * k}px Barlow, sans-serif`; cx.textBaseline = 'middle';
  for (const d of drawings(F.strokes)) {
    const t = d.own || F.labels[d.color], auto = !t && labelled(F, cast(), S.P.looks || {}).find(q => q.key === d.key)?.read?.auto; if (auto) continue; const s = t || 'Name this', w = cx.measureText(s).width + 20 * k, hh = 32 * k, x = Math.max(4, Math.min(W - w - 4, d.x0)); let y = Math.max(4, d.y0 - 40 * k);
    for (let n = 0; n < 6 && chips.some(c => x < c.x + c.w && x + w > c.x && y < c.y + c.h && y + hh > c.y); n++) y += hh + 4; if (y > H - hh) y = H - hh - 4; chips.push({ x, y, w, h: hh, d });
    cx.fillStyle = t ? '#fffffff2' : d.color; cx.strokeStyle = d.color; cx.lineWidth = 2 * k; cx.beginPath(); cx.roundRect(x, y, w, hh, 6 * k); cx.fill(); cx.stroke(); cx.fillStyle = t ? '#1a1817' : '#fff'; cx.fillText(s, x + 10 * k, y + hh / 2 + k);
  }
}
const place = () => { const m = $('stage'), w = m.clientWidth, hh = m.clientHeight; view.k = Math.max(1, Math.min(6, view.k)); view.x = Math.min(0, Math.max(w - w * view.k, view.x)); view.y = Math.min(0, Math.max(hh - hh * view.k, view.y)); pad.style.transform = view.k > 1 ? `translate(${view.x}px,${view.y}px) scale(${view.k})` : ''; $('unzoom').hidden = view.k <= 1 || mode === '3d'; };
{
  let s = null, last = null, start = null, changed = false, fingers = new Map(), pinch = null, grab = null;
  const at = e => { const r = pad.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * W), Math.round((e.clientY - r.top) / r.height * H)]; };
  const near = p => drawings(F.strokes).filter(d => p[0] > d.x0 - 30 && p[0] < d.x1 + 30 && p[1] > d.y0 - 30 && p[1] < d.y1 + 30).map(d => [Math.min(...d.strokes.flatMap(q => { const a = []; for (let i = 0; i < q.p.length; i += 2) a.push(Math.hypot(q.p[i] - p[0], q.p[i + 1] - p[1])); return a; })) + Math.sqrt(d.w * d.h) * .04, d]).sort((a, b) => a[0] - b[0])[0]?.[1];
  const rub = ([x, y]) => {
    const R = Math.max(16, width * 1.4) / Math.sqrt(view.k), out = []; let hit = false;
    for (const q of F.strokes) {
      let cur = [], parts = [], cut = false; const pts = []; // fill long gaps so the eraser cannot jump over them
      for (let i = 0; i < q.p.length; i += 2) { if (i) { const a = q.p[i - 2], b = q.p[i - 1], n = Math.floor(Math.hypot(q.p[i] - a, q.p[i + 1] - b) / 12); for (let j = 1; j <= n; j++) pts.push(a + (q.p[i] - a) * j / (n + 1), b + (q.p[i + 1] - b) * j / (n + 1)); } pts.push(q.p[i], q.p[i + 1]); }
      for (let i = 0; i < pts.length; i += 2) if (Math.hypot(pts[i] - x, pts[i + 1] - y) < R + q.w / 2) { cut = true; if (cur.length) parts.push(cur); cur = []; } else cur.push(Math.round(pts[i]), Math.round(pts[i + 1]));
      if (cur.length) parts.push(cur); if (!cut) out.push(q); else { hit = true; parts.filter(p => p.length > 2).forEach((p, i) => out.push({ ...q, id: i ? uid() : q.id, p })); }
    }
    if (hit) { if (!changed) remember(); changed = true; F.strokes = out; paint(); }
  };
  const shape = (a, b, sq) => { let [x, y] = b; if (sq) { const d = Math.max(Math.abs(x - a[0]), Math.abs(y - a[1])); x = a[0] + d * Math.sign(x - a[0] || 1); y = a[1] + d * Math.sign(y - a[1] || 1); } if (tool === 'line') { const o = []; for (let i = 0; i <= 12; i++) o.push(Math.round(a[0] + (b[0] - a[0]) * i / 12), Math.round(a[1] + (b[1] - a[1]) * i / 12)); return o; } if (tool === 'box') { const o = [], c = [[a[0], a[1]], [x, a[1]], [x, y], [a[0], y], [a[0], a[1]]]; for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) o.push(Math.round(c[i][0] + (c[i + 1][0] - c[i][0]) * j / 8), Math.round(c[i][1] + (c[i + 1][1] - c[i][1]) * j / 8)); return [...o, a[0], a[1]]; } const o = []; for (let i = 0; i <= 36; i++) { const t = i / 36 * 2 * Math.PI; o.push(Math.round((a[0] + x) / 2 + Math.cos(t) * (x - a[0]) / 2), Math.round((a[1] + y) / 2 + Math.sin(t) * (y - a[1]) / 2)); } return o; };
  const drop = () => { s = null; grab = null; paint(); };
  pad.addEventListener('pointerdown', e => {
    if (e.button) return; e.preventDefault(); $('tag').hidden = true; document.activeElement?.blur?.(); fingers.set(e.pointerId, e); pad.setPointerCapture(e.pointerId);
    if (fingers.size === 2) { const [a, b] = [...fingers.values()]; if (changed && s === 'rub') step(undo, []); drop(); pinch = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2, v: { ...view } }; return; }
    if (fingers.size > 2 || pinch) return; const p = at(e); start = last = p; changed = false;
    if (tool === 'label') return; if (tool === 'move') { const c = chips.find(c => p[0] > c.x && p[0] < c.x + c.w && p[1] > c.y && p[1] < c.y + c.h), d = c?.d || near(p); if (d) { remember(); grab = d.strokes.map(q => [q, q.p.slice()]); } return; }
    if (tool === 'erase') { s = 'rub'; rub(p); } else { s = { id: uid(), c: color, w: width, p: [...p] }; if (/line|box/.test(tool)) s.k = 1; paint(false, s); }
  });
  pad.addEventListener('pointermove', e => {
    if (!fingers.has(e.pointerId)) return; fingers.set(e.pointerId, e);
    if (pinch && fingers.size === 2) { const [a, b] = [...fingers.values()], r = $('stage').getBoundingClientRect(), d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), k = Math.max(1, Math.min(6, pinch.v.k * d / pinch.d)), mx = (a.clientX + b.clientX) / 2 - r.left, my = (a.clientY + b.clientY) / 2 - r.top, ox = pinch.x - r.left, oy = pinch.y - r.top; view = { k, x: mx - (ox - pinch.v.x) * k / pinch.v.k, y: my - (oy - pinch.v.y) * k / pinch.v.k }; return place(); }
    if (grab) { const p = at(e), dx = p[0] - start[0], dy = p[1] - start[1]; for (const [q, o] of grab) q.p = o.map((v, i) => v + (i % 2 ? dy : dx)); changed = true; return paint(); }
    if (!s) return; if (/line|box|oval/.test(tool)) { s.p = shape(start, last = at(e), e.shiftKey); return paint(false, s); }
    const ev = e.getCoalescedEvents?.() || []; for (const c of ev.length ? ev : [e]) { const p = at(c); if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 4) continue; last = p; s === 'rub' ? rub(p) : s.p.push(...p); } if (s !== 'rub') paint(false, s);
  });
  const end = e => {
    if (!fingers.delete(e.pointerId)) return; if (pinch) { if (!fingers.size) { pinch = null; paint(); } return; } const p = start, still = p && Math.hypot(last[0] - p[0], last[1] - p[1]) < 10 && !(s?.p?.length > 8);
    const chip = still && chips.find(c => p[0] > c.x && p[0] < c.x + c.w && p[1] > c.y && p[1] < c.y + c.h); if (tool === 'label' || (chip && !changed && tool !== 'erase')) { const d = chip?.d || near(p); s = grab = null; paint(); return d ? tagAt(d) : toast('Tap a drawing to name it.'); }
    if (s && s !== 'rub') { if (/line|box|oval/.test(tool) && still) return drop(); remember(); F.strokes.push(s); changed = true; } s = grab = null; if (changed) { saveF(F); paint(); side(); tools(); }
  };
  pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', e => { fingers.delete(e.pointerId); pinch = null; if (s && s !== 'rub') s = null; paint(); });
  pad.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); const r = $('stage').getBoundingClientRect(), k = Math.max(1, Math.min(6, view.k * Math.exp(-e.deltaY / 200))), x = e.clientX - r.left, y = e.clientY - r.top; view = { k, x: x - (x - view.x) * k / view.k, y: y - (y - view.y) * k / view.k }; place(); }, { passive: false });
}
// ---- naming ----
let words, tagD; const suggest = v => { words ??= wordList().filter(w => w.length < 24); const t = v.trim().toLowerCase(), last = t.split(' ').pop(), names = cast(), used = new Set(Object.values(F.labels)); if (!t) return [...names, ...QUICK].filter(x => !used.has(x)).slice(0, 14); return [...new Set([...names.filter(n => n.toLowerCase().startsWith(last)), ...words.filter(w => w.startsWith(t)), ...words.filter(w => last.length > 1 && w.startsWith(last)), ...words.filter(w => t.length > 2 && w.includes(' ' + t))])].filter(w => w !== t).slice(0, 10); };
const chipsFor = (input, box, done) => { const go = () => fill(box, suggest(input.value).map(w => h('button', { type: 'button', onpointerdown: e => e.preventDefault(), onclick: () => { const v = input.value.trim(), l = v.toLowerCase().split(' ').pop(); input.value = v && w.toLowerCase().startsWith(l) && !w.toLowerCase().startsWith(v.toLowerCase()) ? v.slice(0, v.length - l.length) + w : w; input.dispatchEvent(new Event('input')); done?.(); } }, w))); input.addEventListener('input', go); go(); };
export function tagAt(d) {
  tagD = d; const inp = h('input', { id: 'tagin', autocomplete: 'off', autocapitalize: 'off', enterkeyhint: 'done', value: d.own || F.labels[d.color] || '', placeholder: 'tired cop running' }), box = h('div', { className: 'chips' }), say = h('small');
  fill($('tag'), h('label', { htmlFor: 'tagin' }, 'What is this?'), h('div', { className: 'two' }, inp, h('button', { className: 'go' }, 'Done')), say, box); chipsFor(inp, box, () => { if (!/ $/.test(inp.value)) $('tag').requestSubmit(); }); const up = () => { const [t] = explain(inp.value.trim(), 1); say.textContent = inp.value.trim() ? t : ''; }; inp.addEventListener('input', up); up(); $('tag').hidden = false; inp.focus(); inp.select();
}
$('tag').addEventListener('submit', e => { e.preventDefault(); const v = $('tagin').value.trim(); $('tag').hidden = true; name(tagD, v); });
$('tag').addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); $('tag').hidden = true; } });
function name(d, v) { // the label goes on the colour while that colour is one drawing, else on this drawing alone
  remember(); const ids = new Set(d.strokes.map(q => q.id)), same = drawings(F.strokes).filter(x => x.color === d.color);
  if (same.length === 1) { F.labels[d.color] = v; F.strokes.forEach(q => { if (ids.has(q.id)) delete q.l; }); } else F.strokes.forEach(q => { if (ids.has(q.id)) v ? q.l = v : delete q.l; });
  saveF(F); paint(); side(); tools();
}
const SP = { horizon: 'Sets the camera', sun: 'Lights the shot', sunset: 'Golden light', moon: 'Moonlit night', night: 'Night sky', cloud: 'Clouds', rain: 'Rain', fog: 'Fog', snowfall: 'Falling snow', sky: 'Open sky', road: 'Road, painted where you drew it', path: 'Path, painted where you drew it', river: 'River, painted where you drew it', grass: 'Grass, painted where you drew it', sand: 'Sand, painted where you drew it', dirt: 'Dirt, painted where you drew it', snow: 'Snow, painted where you drew it', water: 'Water, painted where you drew it', floor: 'Indoors' };
const explain = (t, n, d) => { // d: the drawing, once the whole picture has been read
  if (!t) return ['Needs a name', 1]; if (d?.read?.special === 'part') return [d.read.say, 0]; if (!d && readPart(t)) return ['A part. It joins the thing it belongs to.', 0]; const r = readLabel(t, cast(), S.P.looks || {}); if (r.special) return [(r.spelled ? `Read as “${r.spelled}”: ` : '') + (SP[r.special] || r.special), 0]; if (!r.id) return ['No match yet. It will show as a plain box.', 1]; const k = /[ck]/.test(byId[r.id].kind);
  return [`${r.spelled ? `Read as “${r.spelled}”: ` : ''}${r.crowd ? 'Many: ' : r.many > 1 ? r.many + ' × ' : n > 1 ? n + ' × ' : ''}${niceName(r.id)}${k && r.pose ? ', ' + POSE_NAMES[r.pose].toLowerCase() : ''}${r.hold ? ', holding ' + niceName(r.hold).toLowerCase() : ''}`, 0];
};

// ---- toolbars ----
const seg = (list, cur, set, label) => h('span', { className: 'seg', role: 'group', 'aria-label': label }, list.map(([k, n]) => h('button', { 'aria-pressed': k === cur, onclick: () => set(k) }, n)));
function tools() {
  if (mode === '3d') {
    const st = stage3(), T3 = F.three; return fill($('tools'), h('div', { className: 'bar' }, btn('Play this shot', 'play', () => playShot(), { disabled: !st }), btn('Plan view', 'plan', () => { const on = !st.over; if (!on) saveF(F); st.over = on; fit(); st.overhead(on); tools(); side(); }, { disabled: !st, 'aria-pressed': !!st?.over }), btn('Match my drawing', 'reset', () => { remember(); delete T3.cam; st.resetCam(); st.onchange(); side(); }, { disabled: !st }), btn('New frame from this angle', 'copy', () => { flush(); const c = duplicate(F, { note: '' }); c.three.cam = st.camState(); saveF(c); toast('New frame added after this one.', 'Open it', () => open(c.id, '3d')); top(); }, { disabled: !st }), btn('Save picture', 'out', () => save(`${S.P.name} ${S.P.order.indexOf(F.id) + 1}.png`, st.shot(1920, 'image/png', 32)), { disabled: !st }),
      h('label', { className: 'mix' }, icon('pen'), h('input', { type: 'range', min: 0, max: 100, value: 0, 'aria-label': 'Show my sketch over the shot', oninput: e => { const g = $('ghost'); if (g.hidden) g.src = mini(F, 1200).toDataURL(); g.hidden = e.target.value === '0'; g.style.opacity = e.target.value / 100; } }))));
  }
  const t = (id, ic, n) => btn(n, ic, () => { tool = id; tools(); }, { 'aria-pressed': tool === id });
  const dot = h('i', { style: `width:${Math.max(3, width / 1.7)}px;height:${Math.max(3, width / 1.7)}px;background:${color}` }), any = !COLORS.includes(color);
  fill($('tools'), h('div', { className: 'bar' }, t('pen', 'pen', 'Draw'), t('line', 'line', 'Straight line'), t('box', 'box', 'Box'), t('oval', 'oval', 'Circle'), t('erase', 'erase', 'Erase'), t('move', 'move', 'Move a drawing'), t('label', 'label', 'Name a drawing'), h('label', { className: 'th' }, h('input', { type: 'range', min: 2, max: 44, value: width, 'aria-label': 'Line thickness', oninput: e => { width = +e.target.value; dot.style.width = dot.style.height = Math.max(3, width / 1.7) + 'px'; } }), h('span', {}, dot)), btn('More', 'more', e => popup(e.currentTarget, [[onion ? 'Hide previous frame' : 'Trace previous frame', 'copy', () => { onion = !onion; paint(); }], [ref ? 'Remove reference picture' : 'Add reference picture', 'eye', () => ref ? dropRef() : addRef()], ['Clear the canvas', 'trash', () => { remember(); F.strokes = []; F.labels = {}; saveF(F); paint(); side(); tools(); }, !F.strokes.length]]))),
    h('div', { className: 'sw', role: 'group', 'aria-label': 'Color' }, COLORS.map(c => h('button', { 'aria-label': 'Color ' + c + (F.labels[c] ? ', ' + F.labels[c] : ''), title: F.labels[c] || '', 'aria-pressed': c === color, onclick: () => { color = c; if (/erase|label|move/.test(tool)) tool = 'pen'; tools(); } }, h('i', { style: '--c:' + c, className: F.strokes.some(s => s.c === c) ? 'on' : '' }))), h('label', { className: 'any', 'aria-pressed': any, title: 'Any color' }, h('input', { type: 'color', value: color, 'aria-label': 'Any color', oninput: e => { color = e.target.value; tool = 'pen'; }, onchange: tools }), h('i', { style: any ? '--c:' + color : '' }))));
}
function addRef() { pick('image/*', async f => { const u = URL.createObjectURL(f), i = new Image(); i.onload = () => { const k = Math.min(1, 1200 / Math.max(i.width, i.height)), c = h('canvas', { width: i.width * k, height: i.height * k }); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); const url = c.toDataURL('image/jpeg', .8); store.put('r_' + F.id, { url }, { sync: false }); const j = new Image(); j.onload = () => { ref = j; paint(); }; j.src = url; URL.revokeObjectURL(u); toast('Reference added. It stays on this device.'); }; i.onerror = () => toast('That picture could not be opened.'); i.src = u; }); }
function dropRef() { ref = null; store.put('r_' + F.id, null, { sync: false }); paint(); }
function playShot() { const st = stage3(); if (!st) return; if (st.playing) return st.stop(); if (st.over) { st.over = false; fit(); st.overhead(false); } const m = st.prepare(F.sec || 3); st.rest(); if (!m.camera && !m.people) toast('Nothing moves yet. Add a camera move, or give someone a place to walk to.'); $('ghost').hidden = true; const b = $('tools').querySelector('button'); b.classList.add('on'); st.play(F.sec || 3, () => setTimeout(() => { st.stop(); tools(); }, 500)); }

// ---- panels ----
function side() {
  if (!F) return; const T = mode === '3d' ? [['cam', 'Camera'], ['cast', 'Set'], ['look', 'Light & look'], ['notes', 'Notes']] : [['labels', 'Names'], ['notes', 'Notes']];
  fill($('tabs'), T.map(([k, n]) => h('button', { role: 'tab', 'aria-selected': tab === k, onclick: () => { tab = k; side(); } }, n))); const el = $('side'); const y = el.dataset.t === tab ? el.scrollTop : 0; el.dataset.t = tab;
  if (tab === 'notes') notes(el); else if (tab === 'labels') labels(el); else if (!stage3() || !$('busy').hidden) fill(el, h('p', {}, 'Placing your drawings…')); else ({ cast: setPanel, cam: camPanel, look: lookPanel })[tab](el, stage3()); el.scrollTop = y;
}
function labels(el) {
  const ups = [], ds = labelled(F, cast(), S.P.looks || {}), colors = [...new Set(F.strokes.map(s => s.c))], own = ds.filter(d => d.own);
  const row = (c, val, n, set, id, key) => {
    const find = () => labelled(F, cast(), S.P.looks || {}).find(d => key ? d.key === key : d.color === c && !d.own) || {};
    const sm = h('small'), auto = ds.some(d => d.color === c && d.read?.auto), up = v => { const [t, bad] = !v && auto ? ['Looks like the horizon', 0] : explain(v, n, find()); sm.textContent = t; sm.className = bad ? 'no' : ''; }, now = () => up(key ? ds.find(d => d.key === key)?.strokes[0]?.l || '' : F.labels[c] || ''); ups.push(now); up(val); // one name can change what the others mean
    return h('div', { className: 'lab' }, h('i', { style: '--c:' + c }), h('input', { value: val, id, list: 'names', placeholder: 'car, tired cop running, horizon…', autocomplete: 'off', autocapitalize: 'off', 'aria-label': 'Name for color ' + c, onfocus: remember, oninput: e => { set(e.target.value.trim()); for (const f of ups) f(); saveF(F); paint(); } }), sm);
  };
  fill(el, h('p', {}, colors.length ? 'Name each color. When a color is used for two things, tap the tag on each drawing.' : 'Pick a color and draw. Then say what it is: “man”, “red car”, “river”. Use a new color for each thing.'),
    colors.filter(c => ds.some(d => d.color === c && !d.own)).map(c => row(c, F.labels[c] || '', ds.filter(d => d.color === c && !d.own).length, v => { F.labels[c] = v; }, 'lab' + c.slice(1))),
    own.map(d => row(d.color, d.own, 1, v => { d.strokes.forEach(s => v ? s.l = v : delete s.l); }, 'own' + d.key, d.key)), F.strokes.length > 0 && h('button', { className: 'go', onclick: () => setMode('3d') }, icon('cube'), 'Make the 3D shot'));
}
function notes(el) {
  const sc = S.script.scenes.find(s => s.head === F.scene), heads = [...new Set(S.script.scenes.map(s => s.head))];
  fill(el, h('label', { className: 'col' }, 'Action, dialogue, sound', h('textarea', { id: 'note', rows: 4, value: F.note, placeholder: 'RAY: You’re late.', oninput: e => { F.note = e.target.value; saveF(F); } })),
    h('div', { className: 'two' }, h('label', { className: 'col' }, 'Seconds', h('input', { id: 'sec', type: 'number', inputmode: 'decimal', min: .5, max: 60, step: .5, value: F.sec, onchange: e => { F.sec = e.target.value = Math.max(.5, Math.min(60, +e.target.value || 3)); saveF(F); } })), h('label', { className: 'col', style: 'flex:3' }, 'Scene', heads.length ? h('select', { id: 'scene', onchange: e => { F.scene = e.target.value; saveF(F); top(); side(); } }, h('option', { value: '' }, 'No scene'), heads.map(x => h('option', { value: x, selected: x === F.scene }, x)), F.scene && !heads.includes(F.scene) && h('option', { value: F.scene, selected: true }, F.scene)) : h('input', { id: 'scene', value: F.scene || '', placeholder: 'EXT. RIVERBANK - DAY', onchange: e => { F.scene = e.target.value.trim().toUpperCase(); saveF(F); top(); } }))),
    sc && h('div', { className: 'lines' }, sc.text.trim()));
}
const slider = (name, min, max, stp, val, input, done, show) => { const out = h('output', {}, show ? show(val) : ''); return h('label', { className: 'sl' }, name, h('input', { type: 'range', min, max, step: stp, value: val, onpointerdown: remember, onkeydown: remember, oninput: e => { input(+e.target.value); if (show) out.textContent = show(+e.target.value); }, onchange: () => done?.() }), out); };
const chipsRow = (name, list, cur, set) => h('div', { className: 'pickrow' }, h('h3', {}, name), h('div', { className: 'opts' }, list.map(([k, n]) => h('button', { 'aria-pressed': k === cur, onclick: () => set(k) }, n))));
const live = () => { if (tab === 'cam' && mode === '3d') side(); };
function camPanel(el, st) {
  const { SHOTS, ANGLES, MOVES } = st.M, T3 = F.three, d = st.describe(), pickShot = o => { remember(); if (!st.frameShot(o)) return toast(o.side === 'over' ? 'Over the shoulder needs two people in the shot.' : 'There is nothing to frame yet.'); side(); top(); }, mm = [18, 24, 35, 50, 85, 135];
  if (st.over) return fill(el, h('p', {}, 'The set from above. Drag people, cars and props to block the scene, or drag the red camera. Turn plan view off to look through the lens.'));
  fill(el, chipsRow('Shot', Object.entries(SHOTS).map(([k, v]) => [k, v[0]]), d.size, size => pickShot({ size })), chipsRow('Angle', Object.entries(ANGLES), d.angle, angle => pickShot({ angle })), chipsRow('From', [['front', 'Front'], ['three', 'Three-quarter'], ['profile', 'Profile'], ['back', 'Behind'], ['over', 'Over the shoulder']], null, s => pickShot({ side: s })),
    chipsRow('Lens', mm.map(m => [m, m + 'mm']), mm.find(m => Math.abs(m - d.mm) < 1.5), m => { remember(); st.setMM(m); side(); }), slider('Zoom', 14, 200, 1, d.mm, v => st.setMM(v), null, v => v + 'mm'), slider('Height', .1, Math.max(8, Math.ceil(d.height)), .05, st.cam.position.y, v => st.setHeight(v), null, v => v.toFixed(1) + 'm'),
    chipsRow('Movement', Object.entries(MOVES), T3.move || 'static', k => { remember(); T3.move = k; if (k === 'custom' && !T3.cam2) { T3.cam ??= st.camState(); T3.cam2 = st.camState(); } saveF(F); st.drawPath(); side(); top(); if (k !== 'static' && k !== 'custom') playShot(); }),
    T3.move === 'custom' ? h('div', { className: 'acts' }, seg([[false, 'Start frame'], [true, 'End frame']], !!st.editEnd, on => { st.editEnd = on; st.setCam(on ? T3.cam2 : T3.cam || st.start); st.draw(); side(); }, 'Edit'), h('p', {}, st.editEnd ? 'Frame the last picture of the move.' : 'Frame the first picture, then set the end frame.')) : T3.move && T3.move !== 'static' && T3.move !== 'hand' && slider('Amount', .2, 2, .05, T3.amt ?? 1, v => { T3.amt = v; }, () => { saveF(F); playShot(); }, v => Math.round(v * 100) + '%'),
    slider('Blur', 0, 3, .1, T3.dof || 0, v => { T3.dof = st.aperture = v; st.draw(); }, () => st.onchange(), v => v ? v.toFixed(1) : 'off'));
  if (T3.move !== 'custom') st.editEnd = false;
}
function setPanel(el, st) {
  const Z = st.solved, d = Z.objs.find(o => o.key === st.sel);
  if (!d) return fill(el, h('p', {}, st.over ? 'Drag things to block the scene.' : 'Tap something in the picture, or here, to change it. Drag it to move it.'), h('div', { className: 'objs' }, Z.objs.map(o => h('button', { onclick: () => st.select(o.key) }, thumb(o.read.id), h('span', {}, o.label || niceName(o.read.id))))), Z.missing.length > 0 && h('p', { className: 'no' }, `${Z.missing.length} drawing${Z.missing.length > 1 ? 's have' : ' has'} no name, so ${Z.missing.length > 1 ? 'they are' : 'it is'} left out.`));
  const v = F.three.over[d.key] ??= {}, person = /[ck]/.test(byId[d.read.id]?.kind), alive = person || /[av]/.test(d.kind), put = (o, re) => { remember(); Object.assign(v, o); re ? rebuild2(d.key) : (saveF(F), st.set(d.key, v), st.onchange(), side()); };
  const lib = h('div', { className: 'lib' }), go = () => fill(lib, (l => l.length ? l : q ? [] : CATALOG.filter(c => c.kind === (d.kind || 'p')).slice(0, 60))(search(q || d.read.words || '', 60)).map(c => h('button', { title: niceName(c.id), 'aria-pressed': c.id === d.read.id, onclick: () => put({ id: c.id }, true) }, thumb(c.id), h('span', {}, niceName(c.id))))); go();
  fill(el, h('div', { className: 'head' }, btn('All objects', 'back', () => st.select(null)), thumb(d.read.id), h('b', {}, d.label || niceName(d.read.id)), btn('Reset to my drawing', 'reset', () => { remember(); delete F.three.over[d.key]; rebuild2(d.key); })),
    person && !d.many && h('label', { className: 'sl' }, 'Pose', h('select', { onchange: e => put({ pose: e.target.value }, true) }, Object.entries(POSE_NAMES).filter(([k]) => k !== 'drawn' || d.fig).map(([k, n]) => h('option', { value: k, selected: k === d.pose }, n))), h('output')),
    slider('Turn', -180, 180, 1, v.turn || 0, x => st.set(d.key, { turn: x }), () => st.onchange(), x => x + '°'), slider('Size', .3, 3, .02, v.size || 1, x => st.set(d.key, { size: x }), () => st.onchange(), x => Math.round(x * 100) + '%'), !d.held && slider('Raise', -1, 6, .02, v.up || 0, x => st.set(d.key, { up: x }), () => st.onchange(), x => x.toFixed(1) + 'm'),
    h('div', { className: 'acts' }, (person || d.kind === 'v') && h('label', { className: 'pill' }, h('input', { type: 'color', value: v.tint || d.read.tint || '#888888', onchange: e => put({ tint: e.target.value }, true) }), person ? 'Clothes' : 'Paint'), alive && !d.held && h('button', { 'aria-pressed': st.aimAt === d.key, onclick: () => { remember(); st.aimAt = st.aimAt ? null : d.key; side(); } }, st.aimAt ? 'Tap the ground…' : v.to ? 'Move the end point' : 'Set where they go'), v.to && h('button', { onclick: () => { remember(); delete v.to; saveF(F); st.drawPath(); st.draw(); side(); } }, 'Stay put'), !d.held && h('button', { 'aria-pressed': F.three.focus === d.key, onclick: () => { remember(); F.three.focus = F.three.focus === d.key ? undefined : d.key; if (F.three.focus && !F.three.dof) F.three.dof = st.aperture = 1; st.draw(); st.onchange(); side(); } }, 'Focus here')),
    h('input', { type: 'search', id: 'libq', value: q, placeholder: `Swap it: search ${CATALOG.length} models`, 'aria-label': 'Search models', oninput: e => { q = e.target.value; go(); } }), lib);
}
async function rebuild2(k) { saveF(F); await setMode('3d'); stage3()?.select(k); }
export function thumb(id) { const c = byId[id], b = h('i', { className: 'tb' }); if (c && !id.startsWith('x_')) b.style.cssText = `background-image:url(build/thumbs/${Math.floor(c.i / 400)}.webp);background-position:${(c.i % 400 % 20) / 19 * 100}% ${rowOf(c.i)}%`, b.style.backgroundSize = `2000% ${rows(c.i) * 100}%`; return b; }
const rows = i => Math.ceil(Math.min(400, CATALOG.filter(c => c.pack != null).length - Math.floor(i / 400) * 400) / 20), rowOf = i => Math.floor(i % 400 / 20) / Math.max(1, rows(i) - 1) * 100;
function lookPanel(el, st) {
  const { LIGHTS, PLACES, BACKS } = st.M, T3 = F.three, A = st.auto, set = (k, v) => { remember(); if (v === undefined) delete T3[k]; else T3[k] = v; rebuild(); }, row = (n, k, list) => chipsRow(n, [['', 'Auto'], ...Object.entries(list)], T3[k] || '', v => set(k, v || undefined));
  fill(el, chipsRow('Style', [['color', 'Color'], ['noir', 'Black and white'], ['ink', 'Pen and ink'], ['clay', 'Clay']], T3.look || 'color', k => { remember(); T3.look = k; st.look(k); st.onchange(); side(); }), row('Light', 'light', LIGHTS), row('Ground', 'place', PLACES), chipsRow('Background', Object.entries(BACKS), T3.back || 'none', k => set('back', k)), chipsRow('Set dressing', [['on', 'Grass, stones, plants'], ['none', 'Only what I drew']], T3.dress || 'on', k => set('dress', k === 'on' ? undefined : k)), h('p', {}, `Auto reads your labels and the scene heading. Here it chose ${LIGHTS[A.light].toLowerCase()} on ${PLACES[A.place].toLowerCase()}.`));
}
// ---- wiring ----
export function keys(e) {
  if (!F || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
  if (c && k === 'z') { e.preventDefault(); e.shiftKey ? step(redo, undo) : step(undo, redo); } else if (c && k === 'y') { e.preventDefault(); step(redo, undo); } else if (c || e.altKey) return; else if (k === 'escape') { if (stage3()?.sel) stage3().select(null); } else if (k === ' ' && mode === '3d') { e.preventDefault(); playShot(); } else if (k === 'tab') return; else if (mode === 'sketch') { const t = { b: 'pen', p: 'pen', l: 'line', r: 'box', o: 'oval', e: 'erase', v: 'move', n: 'label' }[k]; if (t) { tool = t; tools(); } else if (k === '[' || k === ']') { width = Math.max(2, Math.min(44, width + (k === ']' ? 2 : -2))); tools(); } }
}
const go = d => { flush(); const id = S.P.order[S.P.order.indexOf(F.id) + d]; if (id) open(id, mode); };
$('back').onclick = () => { flush(); close(); }; $('tsketch').onclick = () => { flush(); setMode('sketch'); }; $('t3d').onclick = () => { if (!F.strokes.length) return toast('Draw something first.'); if (mode !== '3d') setMode('3d'); };
$('fmenu').onclick = e => { const i = S.P.order.indexOf(F.id), n = S.P.order.length; popup(e.currentTarget, [['Previous frame', 'prev', () => go(-1), !i], ['Next frame', 'next', () => go(1), i === n - 1], ['Duplicate this frame', 'copy', () => { flush(); open(duplicate(F).id, mode); }], ['Delete this frame', 'trash', () => { const f = F; close(); del(f); }]]); };
$('prev').onclick = () => go(-1); $('next').onclick = () => go(1); $('undo').onclick = () => step(undo, redo); $('redo').onclick = () => step(redo, undo); $('unzoom').onclick = () => { view = { k: 1, x: 0, y: 0 }; place(); paint(); };
