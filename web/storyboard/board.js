// The corkboard: every frame, grouped by scene, in story order.
import { $, S, h, fill, btn, icon, frame, frames, saveF, saveP, newFrame, parse, mini, shotOf, shotName, shoot, toast, uid, now, gate } from './core.js';
import { open, editing } from './editor.js';

export function board() {
  const { P } = S; $('pname').value = P.name; S.script = parse(P.script); $('vsketch').setAttribute('aria-pressed', S.view === 'sketch'); $('v3d').setAttribute('aria-pressed', S.view === '3d');
  const fs = frames(), heads = [...new Set(S.script.scenes.map(s => s.head))], groups = new Map(heads.map(x => [x, []]));
  for (const f of fs) { const k = f.scene || ''; groups.has(k) || groups.set(k, []); groups.get(k).push(f); }
  const secs = fs.reduce((a, f) => a + (f.sec || 3), 0); $('count').textContent = fs.length ? `${fs.length} frame${fs.length > 1 ? 's' : ''}, ${Math.floor(secs / 60)}:${String(Math.round(secs % 60)).padStart(2, '0')}` : '';
  $('hint').textContent = P.id === 'demo' ? 'Sample film. Tap a frame to change it, or start your own under Films.' : fs.length ? '' : 'Draw your first frame, or attach a script to get one card per scene.';
  if (!groups.size) groups.set('', []);
  let n = 0; const num = new Map(); for (const g of groups.values()) for (const f of g) num.set(f.id, ++n);
  P.order = [...groups.values()].flat().map(f => f.id); const g0 = gate(); $('cork').style.setProperty('--ar', g0[2] / g0[3]);
  fill($('cork'), [...groups].filter(([k, g]) => k || g.length || !heads.length).map(([k, g]) => h('section', { className: 'scene' },
    h('h2', { className: 'tape' }, k || (heads.length ? 'No scene yet' : 'All frames')),
    h('div', { className: 'row', 'data-scene': k }, g.map(f => card(f, num.get(f.id))), h('button', { className: 'blank' + (g.length ? ' small' : ''), 'aria-label': 'Add a frame to ' + (k || 'the film'), onclick: () => add(k) }, icon('plus'), g.length ? '' : 'Draw a frame')))));
}
const pic = f => { const u = S.view === '3d' && shotOf(f); return u ? h('img', { src: u, alt: '3D shot' }) : mini(f); };
function card(f, n) {
  const e = h('article', { className: 'card', 'data-id': f.id, style: `--r:${((n * 37) % 5 - 2) * .5}deg` },
    h('button', { className: 'open', 'aria-label': 'Open frame ' + n, onclick: () => open(f.id, S.view) }, pic(f)), h('p', {}, f.note || ''),
    h('div', { className: 'meta' }, h('b', {}, n), h('span', {}, [shotName(f), f.sec + 's'].filter(Boolean).join(' · ')), btn('Frame options', 'more', ev => menu(f, n, ev.currentTarget)), btn('Drag to reorder', 'grip', null, { className: 'grip', onpointerdown: ev => grab(ev, f, e) })));
  return e;
}
export function popup(at, items) {
  $('pop').hidden = false; fill($('pop'), items.filter(Boolean).map(([t, ic, fn, off]) => h('button', { disabled: !!off, onclick: () => { $('pop').hidden = true; fn(); } }, icon(ic), t)));
  const r = at.getBoundingClientRect(), p = $('pop').getBoundingClientRect(); $('pop').style.left = Math.max(8, Math.min(innerWidth - p.width - 8, r.right - p.width)) + 'px'; $('pop').style.top = (r.bottom + p.height + 8 > innerHeight ? Math.max(8, r.top - p.height - 4) : r.bottom + 4) + 'px'; $('pop').querySelector('button')?.focus({ preventScroll: true });
}
function menu(f, n, at) {
  const i = S.P.order.indexOf(f.id); popup(at, [['Open', 'pen', () => open(f.id, S.view)], ['Duplicate', 'copy', () => { duplicate(f); board(); }], ['Move earlier', 'prev', () => move(f, -1), !i], ['Move later', 'next', () => move(f, 1), i === S.P.order.length - 1], ['Delete', 'trash', () => del(f)]]);
}
export function duplicate(f, over = {}) { const c = { ...structuredClone(f), id: uid(), updated: now(), ...over }; delete c.shot; S.P.order.splice(S.P.order.indexOf(f.id) + 1, 0, c.id); saveF(c); saveP(); return c; }
function move(f, d) {
  const o = S.P.order, i = o.indexOf(f.id), b = frame(o[i + d]); if (!b) return;
  if ((b.scene || '') !== (f.scene || '')) { f.scene = b.scene; saveF(f); } else [o[i], o[i + d]] = [o[i + d], o[i]]; // step into the neighbouring scene, or swap
  saveP(); board();
}
function grab(ev, f, el) {
  ev.preventDefault(); const t = ev.currentTarget; t.setPointerCapture(ev.pointerId); el.classList.add('drag'); let over = null, y = ev.clientY, raf;
  const mark = (x, yy) => { const c = document.elementFromPoint(x, yy)?.closest('.card,.row'); over?.classList.remove('over'); over = c === el ? null : c; if (over?.matches('.card')) over.classList.add('over'); };
  const mv = e => { y = e.clientY; mark(e.clientX, y); }, roll = () => { if (y < 80) scrollBy(0, -9); else if (y > innerHeight - 80) scrollBy(0, 9); raf = requestAnimationFrame(roll); }; roll();
  const up = () => {
    cancelAnimationFrame(raf); t.removeEventListener('pointermove', mv); el.classList.remove('drag'); if (!over) return board(); const O = S.P.order, from = O.indexOf(f.id); O.splice(from, 1);
    if (over.matches('.card')) { const o = frame(over.dataset.id), at = O.indexOf(o.id); f.scene = o.scene; O.splice(from <= at ? at + 1 : at, 0, f.id); } else { f.scene = over.dataset.scene; O.push(f.id); }
    saveF(f); saveP(); board();
  };
  t.addEventListener('pointermove', mv); t.addEventListener('pointerup', up, { once: true }); t.addEventListener('pointercancel', () => { over = null; up(); }, { once: true });
}
export function del(f) { const O = S.P.order, i = O.indexOf(f.id); f.del = true; saveF(f); O.splice(i, 1); saveP(); board(); toast('Frame deleted.', 'Undo', () => { delete f.del; saveF(f); O.splice(i, 0, f.id); saveP(); board(); }); }
export function add(scene = '') { const f = newFrame(scene), O = S.P.order, last = O.map(frame).findLastIndex(x => x && (x.scene || '') === scene); O.splice(last < 0 ? O.length : last + 1, 0, f.id); saveF(f); saveP(); open(f.id); }
let run = 0; export const halt = () => { run++; };
export async function renderAll(say = t => { $('state').textContent = t; }, always) {
  const me = ++run, todo = frames().filter(f => f.strokes.length && !shotOf(f));
  for (let i = 0; i < todo.length; i++) {
    if (me !== run || !always && (editing() || S.view !== '3d')) return false; say(`Building 3D shot ${i + 1} of ${todo.length}…`);
    try { await shoot(todo[i]); } catch (e) { console.error(e); say('3D is not available in this browser.'); return false; }
    document.querySelector(`[data-id="${todo[i].id}"] .open`)?.replaceChildren(pic(todo[i])); await new Promise(r => setTimeout(r));
  }
  if (todo.length) { say('All 3D shots are up to date.'); if (!always) board(); } return true;
}
