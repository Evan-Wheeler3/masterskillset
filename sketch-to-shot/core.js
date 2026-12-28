// Shared helpers and the film's data: projects, frames, script, cast.
import * as store from './store.js';
export const W = 1600, H = 900;
export const $ = id => document.getElementById(id), now = () => Date.now(), uid = () => now().toString(36) + Math.random().toString(36).slice(2, 7);
export const h = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (v === undefined) continue; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style') e.style.cssText = v; else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v); e.append(...kids.flat().filter(x => x != null && x !== false)); return e; };
export const fill = (el, ...k) => el.replaceChildren(...k.flat().filter(x => x != null && x !== false));
const I = {
  back: 'M15 5l-7 7 7 7', prev: 'M14 6l-6 6 6 6', next: 'M10 6l6 6-6 6', undo: 'M8 5L4 9l4 4M4 9h10a6 6 0 010 12h-3', redo: 'M16 5l4 4-4 4M20 9H10a6 6 0 000 12h3', more: 'M5 12h.01M12 12h.01M19 12h.01', plus: 'M12 5v14M5 12h14', close: 'M6 6l12 12M18 6L6 18',
  pen: 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4', line: 'M5 19L19 5', box: 'M4 6h16v12H4z', oval: 'M12 5c5 0 8 3 8 7s-3 7-8 7-8-3-8-7 3-7 8-7z', erase: 'M8 20h12M5 14l8-9 7 6-8 9H9z', label: 'M4 5h9l7 7-7 7H4zM8 12h.01', move: 'M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3',
  play: 'M7 4l13 8-13 8z', pause: 'M8 5v14M16 5v14', grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01', copy: 'M8 8h12v12H8zM16 8V4H4v12h4', trash: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13', film: 'M4 5h16v14H4zM8 5v14M16 5v14M4 10h4M4 14h4M16 10h4M16 14h4', script: 'M6 3h9l4 4v14H6zM9 11h7M9 15h7', cast: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-5 3-7 7-7s7 2 7 7M17 4a3.5 3.5 0 010 7M18 14c3 0 4 3 4 7', out: 'M12 15V3M8 7l4-4 4 4M5 13v7h14v-7', folder: 'M3 6h7l2 3h9v10H3z',
  cube: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9', cam: 'M3 7h12v10H3zM15 11l6-3v8l-6-3', light: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19', plan: 'M4 4h16v16H4zM12 20l-5-9h10z', reset: 'M4 4v6h6M5 10a8 8 0 111 8', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z', wand: 'M4 20L15 9M17 3v4M15 5h4M20 11v3M18.5 12.5h3',
};
export const icon = n => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', I[n]); s.append(p); return s; };
export const btn = (name, ic, onclick, o = {}) => h('button', { type: 'button', title: name, 'aria-label': name, onclick, ...o, className: 'ic ' + (o.className || '') }, icon(ic));
let toastT; export const toast = (m, act, fn) => { clearTimeout(toastT); fill($('toast'), m, act && h('button', { onclick: () => { $('toast').hidden = true; fn(); } }, act)); $('toast').hidden = false; toastT = setTimeout(() => $('toast').hidden = true, act ? 8000 : 4500); };

// ---- dialogs ----
let onshut = null;
export const sheet = (name, k, after) => { const b = h('div', { className: 'box', role: 'dialog', 'aria-modal': 'true', 'aria-label': name }, h('div', { className: 'top' }, h('h2', {}, name), btn('Close', 'close', () => shut())), k); onshut?.(); onshut = after; fill($('sheet'), b); $('sheet').hidden = false; b.querySelector('textarea,input,.go')?.focus({ preventScroll: true }); return b; };
export const shut = () => { if ($('sheet').hidden) return; $('sheet').hidden = true; $('sheet').replaceChildren(); const f = onshut; onshut = null; f?.(); };

// ---- data ----
export const S = { db: null, P: null, view: 'sketch', script: { scenes: [], cast: [], roles: {} } };
export const RATIOS = { '16:9': 16 / 9, '2.39:1': 2.39, '1.85:1': 1.85, '4:3': 4 / 3, '1:1': 1, '9:16': 9 / 16 };
export const ratio = () => RATIOS[S.P?.ratio] || 16 / 9;
export const frame = id => S.db.get('f_' + id), frames = () => S.P.order.map(frame).filter(f => f && !f.del);
export const saveP = () => { S.P.updated = now(); store.put('p_' + S.P.id, S.P); };
export const saveF = f => { f.updated = now(); store.put('f_' + f.id, f); };
export const newFrame = (scene = '') => ({ id: uid(), pid: S.P.id, strokes: [], labels: {}, note: '', sec: 3, scene, three: { over: {} }, updated: now() });
export const projects = () => [...S.db].filter(([k, v]) => k.startsWith('p_') && !v.del).map(e => e[1]).sort((a, b) => b.updated - a.updated);
export function fresh() { const p = { id: uid(), name: 'Untitled film', script: '', order: [], updated: now() }; S.P = p; saveP(); return p; }
export const shotKey = f => [f.updated, S.P.ratio || '', JSON.stringify(S.P.looks || {}), 2].join('|'); // changes when the picture would
export const shotOf = f => { const s = S.db.get('s_' + f.id); return s?.of === shotKey(f) ? s.url : null; };
export const ctx3 = f => ({ cast: cast(), roles: S.script.roles, scene: f.scene || '', looks: S.P.looks || {}, ratio: ratio() });
export const cast = () => [...new Set([...S.script.cast, ...Object.keys(S.P.looks || {})])];

const HEAD = /^\s*(?:\d+[A-Z]?[.\s]+)?((?:INT|EXT|EST|I\/E|INT\.?\/EXT)[. ].+?)(?:\s+\d+[A-Z]?)?\s*$/i;
export function parse(t) {
  const scenes = [], names = new Set(), roles = {}; let cur = null, blank = true;
  for (const l of (t || '').split(/\r?\n/)) {
    const m = l.match(HEAD) || (/^\.[A-Z]/.test(l) && [0, l.slice(1)]);
    if (m) scenes.push(cur = { head: m[1].trim().toUpperCase(), text: '' });
    else {
      if (cur) cur.text += l + '\n';
      const c = l.trim().replace(/\(.*?\)|\^/g, '').trim();
      if (c && blank && cur && /^[A-Z][A-Z .'’-]{1,24}$/.test(c) && !/(TO|IN|OUT|CUT|FADE|END|LATER|CONTINUOUS)[.:]?$/.test(c)) names.add(c);
      for (const n of l.matchAll(/\b([A-Z]{3,}(?: [A-Z]{3,})?), ((?:a|an|the|\d)[^.;\n]*)/g)) { names.add(n[1]); roles[n[1]] = n[2].toLowerCase(); }
    }
    blank = !l.trim();
  }
  return { scenes, cast: [...names], roles };
}

// ---- drawing ----
export function ink(c, strokes, scale = 1) {
  c.lineCap = c.lineJoin = 'round';
  for (const s of strokes) {
    const p = s.p; c.strokeStyle = c.fillStyle = s.c; c.lineWidth = s.w * scale; c.beginPath();
    if (p.length < 4) { c.arc(p[0], p[1], s.w / 2 * scale, 0, 7); c.fill(); continue; }
    c.moveTo(p[0], p[1]); for (let i = 2; i < p.length - 2; i += 2) s.k ? c.lineTo(p[i], p[i + 1]) : c.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2); // k: straight sides and sharp corners
    c.lineTo(p[p.length - 2], p[p.length - 1]); c.stroke();
  }
}
// The part of the 16:9 canvas that the film's format shows
export const gate = () => { const r = ratio(), w = Math.min(W, H * r), hh = Math.min(H, W / r); return [(W - w) / 2, (H - hh) / 2, w, hh]; };
export function mini(f, w = 480, thick = 1.5) { const g = gate(), c = h('canvas', { width: w, height: Math.round(w * g[3] / g[2]) }), x = c.getContext('2d'), k = w / g[2]; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.scale(k, k); x.translate(-g[0], -g[1]); ink(x, f.strokes, thick); return c; }

// ---- files ----
export const toBlob = u => { const [m, b] = u.split(','), s = atob(b), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new Blob([a], { type: m.slice(5).split(';')[0] }); };
export async function save(name, data) {
  const blob = typeof data === 'string' ? toBlob(data) : data; name = name.replace(/[^\w .-]+/g, '').replace(/\s+/g, ' ');
  if (window.claude?.use) { try { const d = await claude.use('downloads'); if (!d) return toast('Downloads are not available in this view.'); await d.save({ filename: name, data: blob }); toast('Saved.'); } catch { toast('The file was not saved.'); } return; }
  const a = h('a', { href: URL.createObjectURL(blob), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000);
}
export const pick = (accept, fn) => { const i = h('input', { type: 'file', accept }); i.onchange = () => i.files[0] && fn(i.files[0]); i.click(); };

// ---- the one 3D stage ----
let stage = null, loading; export const stageNow = () => stage;
export const getStage = () => loading ??= import('./scene.js').then(async m => { await m.library(); stage = new m.Stage(); stage.M = m; return stage; }).catch(e => { loading = null; throw e; });
let line = Promise.resolve(); export const solo = fn => { const p = line.then(fn); line = p.catch(() => { }); return p; }; // one job on the stage at a time
export const keep = (f, st) => { f.shot = st.describe(); store.put('f_' + f.id, f); store.put('s_' + f.id, { url: st.shot(960, 'image/jpeg', 14), of: shotKey(f) }, { sync: false }); };
export const shoot = f => solo(async () => { const st = await getStage(), r = await st.show(f, ctx3(f)); if (!r) return null; keep(f, st); return shotOf(f); });
export const shotName = f => { const s = f.shot; if (!s) return ''; const a = { low: 'low', high: 'high', top: 'overhead' }[s.angle], v = f.three?.move; return [s.size, a, s.mm + 'mm', v && v !== 'static' && MOVE[v]].filter(Boolean).join(' · '); };
export const MOVE = { push: 'push in', pull: 'pull out', panL: 'pan left', panR: 'pan right', tiltU: 'tilt up', tiltD: 'tilt down', trackL: 'track left', trackR: 'track right', craneU: 'crane up', craneD: 'crane down', orbitL: 'orbit left', orbitR: 'orbit right', zoomI: 'zoom in', zoomO: 'zoom out', dolly: 'dolly zoom', hand: 'handheld', custom: 'camera move' };
