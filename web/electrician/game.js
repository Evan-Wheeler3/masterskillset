// The flow: place boxes, lay cable, then cut, strip, connect and cover each box, then switch on.
(() => {
'use strict';
const $ = id => document.getElementById(id), canvas = $('c'); let renderer;
try { renderer = new T.WebGLRenderer({ canvas, antialias: true }); } catch { $('oops').hidden = false; $('oops').textContent = 'This browser has 3D graphics (WebGL) turned off, so the game cannot run here.'; return; }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
const scene = new T.Scene(); scene.background = new T.Color('#d98a62'); const cam = new T.PerspectiveCamera(34, 1, .1, 80);
const hemi = new T.HemisphereLight('#fff0dc', '#a5708a', 2.1), sun = new T.DirectionalLight('#ffd9a8', 2.5); sun.position.set(-4.5, 8, 8); sun.target.position.set(0, 1.5, 0); sun.castShadow = true; sun.shadow.mapSize.setScalar(2048); Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 7, bottom: -5, near: 1, far: 26 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; sun.shadow.radius = 5; scene.add(hemi, sun, sun.target);
const pts = [0, 1, 2].map(() => { const l = new T.PointLight('#ffb765', 0, 9, 1.5); scene.add(l); return l; });
let ratio = Math.min(devicePixelRatio || 1, 2), W = 1, H = 1;

// ---------- camera: frame a point with a given half width and height ----------
const view = { c: V(0, 2, 0), w: 3, h: 2.3, pad: [0, 0] }, now = { x: 0, y: 2, z: 14, tx: 0, ty: 2 };
function aim(c, w, h, top = 0, bottom = 0) { view.c = c; view.w = w; view.h = h; view.pad = [top, bottom]; }
function camTick(k) { const t = Math.tan(cam.fov * Math.PI / 360), free = clamp(1 - (view.pad[0] + view.pad[1]) / H, .35, 1), d = Math.max(view.h / t / free, view.w / t / cam.aspect), off = (view.pad[0] - view.pad[1]) / H * d * t; const y = view.c.y + off; now.x = lerp(now.x, view.c.x, k); now.y = lerp(now.y, y, k); now.z = lerp(now.z, view.c.z + d, k); cam.position.set(now.x, now.y, now.z); cam.lookAt(now.x, now.y, 0); cam.updateMatrixWorld(); }
function resize() { W = innerWidth; H = innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); if (state) frameWall(); } addEventListener('resize', resize);
const scr = v => { const q = v.clone().project(cam); return { x: (q.x + 1) / 2 * W, y: (1 - q.y) / 2 * H }; };
const ray = new T.Raycaster(), pl = new T.Plane(V(0, 0, 1), 0); const onPlane = (x, y, z) => { ray.setFromCamera(new T.Vector2(x / W * 2 - 1, 1 - y / H * 2), cam); pl.constant = -z; return ray.ray.intersectPlane(pl, V(0, 0, 0)) || V(0, 0, z); };

// ---------- tweens, stopped all at once when a room is left ----------
let tweens = []; const ease = t => 1 - Math.pow(1 - t, 3), back = t => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
const tw = (d, f = () => { }, e = ease) => new Promise(r => { tweens.push({ t: 0, d, f, e, r }); });
function tweenTick(dt) { for (const w of tweens.slice()) { w.t += dt; const k = Math.min(1, w.t / w.d); w.f(w.e(k), k); if (k >= 1) { tweens.splice(tweens.indexOf(w), 1); w.r(); } } }
const motion = !matchMedia('(prefers-reduced-motion:reduce)').matches;

// ---------- gestures ----------
// item: { from(), to(), slide?, hold?, start?, move(p, t), cancel?, wrong?(p), auto? }   positions are world points
let step = null, held = null, idle = 0, sayT = null;
const gesture = (text, items) => new Promise(r => { step = { items, r, text }; idle = motion ? 1.2 : 0; say(text); });
function say(t, back2) { $('say').textContent = t; clearTimeout(sayT); if (back2) sayT = setTimeout(() => { if (step) $('say').textContent = step.text; }, 2600); }
const segD = (p, a, b) => { const x = b.x - a.x, y = b.y - a.y, l = x * x + y * y, t = l ? clamp(((p.x - a.x) * x + (p.y - a.y) * y) / l, 0, 1) : 0; return Math.hypot(p.x - a.x - x * t, p.y - a.y - y * t); };
function finish(it) { const s = step; held = null; step = null; s.r(it); }
function down(x, y) {
  idle = 0; if (state?.lay && !step) return layDown(x, y); if (!step) return tapRoom(x, y); let b = null, bd = Math.max(58, Math.min(W, H) * .1);
  for (const it of step.items) { const a = scr(it.from()), d = it.slide || it.tapTo ? segD({ x, y }, a, scr(it.to())) : Math.hypot(a.x - x, a.y - y); if (d < bd) { bd = d; b = it; } }
  if (!b) return; held = { it: b, x, y, far: 0, off: b.from().clone().sub(onPlane(x, y, b.from().z)), sx: x, sy: y }; if (b.slide || b.hold) held.off.set(0, 0, 0); b.start?.(); if (!b.hold) Snd.pick(); canvas.style.cursor = 'grabbing';
}
function move(x, y) {
  if (state?.lay && !step) return layMove(x, y); if (!held || held.auto) return; held.x = x; held.y = y; held.far = Math.max(held.far, Math.hypot(x - held.sx, y - held.sy)); const it = held.it; if (it.hold) return;
  const f = it.from(), t = it.to(); if (it.slide) { const a = scr(f), b = scr(t), l = (b.x - a.x) ** 2 + (b.y - a.y) ** 2, k = clamp(((x - held.sx) * (b.x - a.x) + (y - held.sy) * (b.y - a.y)) / l, 0, 1); held.k = k; it.move(null, k); if (k > .93) finish(it); return; }
  const p = onPlane(x, y, f.z).add(held.off); it.move(p); const s = scr(p), e = scr(t); if (Math.hypot(s.x - e.x, s.y - e.y) < Math.max(26, it.snap || 0)) finish(it);
}
function up() {
  canvas.style.cursor = ''; if (state?.lay && !step) return layUp(); const h = held; if (!h || h.auto) return; if (h.it.hold) { held = null; return; }
  if (h.far < 9) { h.auto = true; const it = h.it, a = it.from().clone(), b = it.to().clone(), s = step; tw(.55, k => { if (step !== s) return; it.slide ? it.move(null, k) : it.move(a.clone().lerp(b, k)); }).then(() => { if (step === s) finish(it); }); return; } // a tap does it for you
  held = null; h.it.wrong?.(onPlane(h.x, h.y, h.it.from().z).add(h.off)); h.it.cancel?.(h.k || 0);
}
function holdTick(dt) { if (held && held.it.hold) { const it = held.it, o = it.k || 0; it.k = Math.min(1, o + dt / it.hold); it.move(null, it.k); if (Math.floor(o * 9) !== Math.floor(it.k * 9)) Snd.ratchet(it.k); if (it.k >= 1) finish(it); } }
canvas.addEventListener('pointerdown', e => { if (e.isPrimary === false) return; e.preventDefault(); try { canvas.setPointerCapture(e.pointerId); } catch { } Snd.start(); down(e.clientX, e.clientY); });
canvas.addEventListener('pointermove', e => { if (e.isPrimary !== false) { ptr.x = e.clientX; ptr.y = e.clientY; move(e.clientX, e.clientY); } }); for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => { if (e.isPrimary !== false) up(); }); const ptr = { x: 0, y: 0 };
// the pointing hand shows the next move until you make it
function handTick(dt) { const h = $('hand'); idle += dt; const pair = held || layDrag || trayDrag ? null : hint(); if (!pair || idle < 1.5) { h.style.opacity = 0; return; } const c = (idle - 1.5) % 2.2, [a, b] = pair, k = b ? smooth(clamp((c - .35) / 1.1, 0, 1)) : 0, o = Math.min(1, c * 4, (2.2 - c) * 4), s = c < .3 || c > 1.75 ? 1.12 : .95 + (b ? 0 : .06 * Math.sin(c * 12)); h.style.opacity = o; h.style.transform = `translate(${lerp(a.x, (b || a).x, k) - 21}px,${lerp(a.y, (b || a).y, k) - 5}px) scale(${s})`; }
function hint() { if (step) { const it = step.items[0]; return [scr(it.from()), it.hold ? null : scr(it.to())]; } if (state?.placing) { const n = state.boxes.findIndex(b => !b.g), bt = n >= 0 && $('tray').querySelector(`[data-t="${state.boxes[n].type}"]`); if (!bt) return null; const r = bt.getBoundingClientRect(); return [{ x: r.x + r.width / 2, y: r.y + r.height / 2 }, scr(state.boxes[n].p)]; } if (state?.lay) return layHint(); return null; }

// ---------- a room ----------
let state = null, room = null, owner, gen = 0, saved = {}; try { saved = JSON.parse(localStorage.getItem('crooked-wires') || '{}') || {}; } catch { } const store = () => { try { localStorage.setItem('crooked-wires', JSON.stringify(saved)); } catch { } };
const bay = new T.Group(); bay.position.z = BAYZ; scene.add(bay); const portrait = () => W / H < .85;
function frameWall() { const hw = state.hw; const tall = H > 460, by = state.over && !tall && !portrait() ? 1.5 : 0; aim(V(by, 2.02, 0), hw + by + (portrait() ? .12 : .4), 2.2, tall ? 90 : 60, state.over ? (portrait() ? 270 : tall ? 215 : 20) : state.placing ? (tall ? 120 : 80) : 24); }
function clear() { gen++; tweens = []; pulses.length = 0; step = held = layDrag = trayDrag = null; if (room) { scene.remove(room); room.traverse(o => { o.geometry?.dispose(); }); room = null; } while (bay.children.length) bay.remove(bay.children[0]); pts.forEach(p => { p.intensity = 0; }); hemi.intensity = 2.1; sun.intensity = 2.5; for (const id of ['tray', 'next', 'undo', 'after', 'steps', 'top']) $(id).hidden = true; document.body.classList.remove('tray'); $('hand').style.opacity = 0; }
function setup(R) {
  clear(); seed = 11; const hw = portrait() ? 1.72 : 2.65; room = buildRoom(R, hw); scene.add(room); room.setPaper(saved.paper?.[R.id] || R.paper);
  state = { R, hw, boxes: [], links: [], g: gen }; state.panel = { panel: true, p: V(-hw + .72, 1.15, BAYZ + .2), g: breakerMesh() }; state.panel.g.position.set(-hw + .72, 1.15, 0); bay.add(state.panel.g);
  state.boxes = R.boxes.map(([type, u, y]) => ({ type, p: V(u * (hw - .5) + (u < 0 && portrait() ? .1 : 0), y, BAYZ + .2) })); state.links = R.links.map(([a, b]) => ({ a: a < 0 ? state.panel : state.boxes[a], b: state.boxes[b] }));
  owner.home = V(hw + 1.35, 0, 1.0); owner.pos.copy(owner.home); owner.yaw = -.5; owner.goal = null; owner.state = 'patrol'; owner.act = 0; owner.root.visible = !portrait(); frameWall();
}
const ICON = { lamp: '<path d="M16 6h14l7 20H9Z" fill="#c9473a" stroke="#3a2048" stroke-width="2.5"/><path d="M23 26v12M15 40h16" stroke="#3a2048" stroke-width="4" stroke-linecap="round"/>', switch: '<rect x="10" y="4" width="26" height="38" rx="4" fill="#fff" stroke="#3a2048" stroke-width="2.5"/><rect x="18" y="12" width="10" height="13" rx="2" fill="#c9473a" stroke="#3a2048" stroke-width="2"/>', outlet: '<rect x="10" y="4" width="26" height="38" rx="4" fill="#fff" stroke="#3a2048" stroke-width="2.5"/><path d="M19 11v6M27 11v6M19 27v6M27 27v6" stroke="#3a2048" stroke-width="3" stroke-linecap="round"/>' }, NAMES = { lamp: 'Lamp box', switch: 'Switch box', outlet: 'Outlet box' };

async function play(R) {
  setup(R); const my = gen; $('menu').hidden = true; $('top').hidden = false; Snd.start();
  await place(); if (my !== gen) return; await lay(); if (my !== gen) return;
  const order = state.boxes.slice(); $('steps').hidden = false;
  for (let i = 0; i < order.length; i++) { $('steps').innerHTML = order.map((_, k) => `<i class="${k < i ? 'on' : k === i ? 'now' : ''}"></i>`).join(''); await wireBox(order[i], my); if (my !== gen) return; }
  $('steps').hidden = true; await powerOn(my);
}

// ---------- 1. boxes ----------
let trayDrag = null;
function drawTray() { const s = state, types = s.R.free ? ['lamp', 'switch', 'outlet'] : [...new Set(s.boxes.map(b => b.type))]; $('tray').innerHTML = types.map(t => { const n = s.R.free ? 8 - s.boxes.length : s.boxes.filter(b => b.type === t && !b.g).length; return `<button data-t="${t}" ${n ? '' : 'disabled'}><svg viewBox="0 0 46 46">${ICON[t]}</svg>${NAMES[t]}${!s.R.free && n > 1 ? ' ×' + n : ''}</button>`; }).join(''); $('undo').hidden = !s.boxes.some(b => b.g); $('next').hidden = !(s.R.free && s.boxes.length); $('next').textContent = 'Lay cable'; }
function place() {
  state.placing = true; $('tray').hidden = false; document.body.classList.add('tray'); frameWall(); idle = 0; say(state.R.free ? 'Drag boxes anywhere you like' : 'Drag each box up to its mark');
  for (const b of state.boxes) { b.mark = new T.Mesh(new T.PlaneGeometry(BW + .14, BH + .14), new T.MeshBasicMaterial({ color: '#ffd66b', transparent: true, opacity: .75, map: markTex() })); b.mark.position.set(b.p.x, b.p.y, .2); bay.add(b.mark); } drawTray();
  return new Promise(r => { state.placed = () => { state.placing = false; $('tray').hidden = $('undo').hidden = $('next').hidden = true; document.body.classList.remove('tray'); frameWall(); r(); }; });
}
let mT; function markTex() { if (mT) return mT; const c = document.createElement('canvas'); c.width = 128; c.height = 160; const g = c.getContext('2d'); g.strokeStyle = '#fff'; g.lineWidth = 9; g.setLineDash([20, 12]); g.strokeRect(9, 9, 110, 142); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(9, 9, 110, 142); return mT = new T.CanvasTexture(c); }
function freeSpot(x, y, me) { const hw = state.hw; x = clamp(Math.round(x * 10) / 10, -hw + 1.5, hw - .4); y = clamp(Math.round(y * 10) / 10, .55, 3.4); return state.boxes.some(b => b !== me && Math.abs(b.p.x - x) < .72 && Math.abs(b.p.y - y) < .95) ? null : V(x, y, BAYZ + .2); }
$('tray').addEventListener('pointerdown', e => { const b = e.target.closest('[data-t]'); if (!b || b.disabled || trayDrag || !state?.placing) return; e.preventDefault(); Snd.start(); Snd.pick(); const g = boxMesh(); bay.add(g); trayDrag = { type: b.dataset.t, g, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, far: 0 }; trayMove(e); });
function trayMove(e) { const d = trayDrag; if (!d || d.fly) return; d.far = Math.max(d.far, Math.hypot(e.clientX - d.sx, e.clientY - d.sy)); d.p = onPlane(e.clientX, e.clientY - (d.far > 9 ? 34 : 0), BAYZ + .35); d.g.position.set(d.p.x, d.p.y, .35); d.g.rotation.z = Math.sin(d.p.x * 3) * .07; }
addEventListener('pointermove', trayMove);
function trayUp() {
  const d = trayDrag; if (!d || d.fly) return; const s = state; let slot = null, t = null;
  if (s.R.free) { t = d.far < 9 ? [0, .8, -.8, 1.6, 2.4].flatMap(x => [2.8, 1.5, .6].map(y => freeSpot(x * .9, y))).find(q => q) : freeSpot(d.p.x, d.p.y); if (t) { slot = { type: d.type, p: t }; s.boxes.push(slot); } }
  else { let bd = d.far < 9 ? 99 : .75; for (const b of s.boxes) if (!b.g && b.type === d.type) { const q = d.far < 9 ? 1 : Math.hypot(b.p.x - d.p.x, b.p.y - d.p.y); if (q < bd) { bd = q; slot = b; } } if (!slot && s.boxes.some(b => !b.g && Math.hypot(b.p.x - d.p.x, b.p.y - d.p.y) < .6)) say('That mark is for a different box. Try another.'); }
  const a = d.g.position.clone(); d.fly = true; if (!slot) { tw(.25, k => { d.g.position.y = a.y - k * 1.6; d.g.scale.setScalar(1 - k * .9); }).then(() => bay.remove(d.g)); trayDrag = null; return; }
  slot.g = d.g; trayDrag = null; idle = 0; drawTray(); tw(.3, k => { d.g.position.lerpVectors(a, V(slot.p.x, slot.p.y, 0), k); d.g.rotation.z *= 1 - k; }).then(() => { Snd.knock(); puff(slot.p); if (slot.mark) slot.mark.visible = false; if (!s.R.free && s.boxes.every(b => b.g)) tw(.45).then(() => s.placed()); });
}
addEventListener('pointerup', trayUp); addEventListener('pointercancel', trayUp);

// ---------- 2. cable ----------
let layDrag = null; const REACH = .62;
const joined = (a, b) => state.links.some(l => l.done && ((l.a === a && l.b === b) || (l.a === b && l.b === a)));
const linkFor = (a, b) => { if (a === b) return null; if (state.R.free) return joined(a, b) ? null : { a, b, extra: true }; return state.links.find(l => !l.done && ((l.a === a && l.b === b) || (l.a === b && l.b === a))); };
const nodes = () => [state.panel, ...state.boxes], openNode = n => state.R.free || state.links.some(l => !l.done && (l.a === n || l.b === n));
function lay() { const s = state; s.lay = true; s.cables = []; idle = 0; if (s.R.free) s.links = []; say(s.R.free ? 'Drag cable between any two boxes' : 'Drag the cable from the panel to the box'); layLook(); return new Promise(r => { s.laid = () => { s.lay = false; $('next').hidden = $('undo').hidden = true; nodes().forEach(n => { if (n.ring) n.ring.visible = false; }); r(); }; }); }
function layLook() { for (const n of nodes()) { if (!n.ring) { n.ring = new T.Mesh(new T.PlaneGeometry(1.15, 1.35), new T.MeshBasicMaterial({ map: glowTex(), color: '#ffcf4a', transparent: true, depthWrite: false })); n.ring.position.set(n.p.x, n.p.y, .19); bay.add(n.ring); } n.ring.visible = openNode(n) && (state.R.free || n.live !== false); } $('undo').hidden = !state.cables.length; if (state.R.free) { const ok = reach().size === state.boxes.length + 1; $('next').hidden = !ok; $('next').textContent = 'Wire them up'; } }
function reach() { const S = new Set([state.panel]); for (let k = 0; k < 12; k++) for (const l of state.links) if (l.done) { if (S.has(l.a)) S.add(l.b); if (S.has(l.b)) S.add(l.a); } return S; }
const nodeAt = (x, y, p) => { let b = null, bd = 1e9; for (const n of nodes()) { const s = scr(n.p), d = Math.hypot(s.x - x, s.y - y); if ((d < 56 || (Math.abs(n.p.x - p.x) < REACH * .7 && Math.abs(n.p.y - p.y) < REACH)) && d < bd) { bd = d; b = n; } } return b; };
let loose = null;
function layDown(x, y) {
  const p = onPlane(x, y, BAYZ + .22); if (loose && loose.s === state) { const e = scr(loose.pts[loose.pts.length - 1].clone().add(bay.position)); if (Math.hypot(e.x - x, e.y - y) < 64) { layDrag = loose; loose = null; Snd.pick(); return; } }
  const n = nodeAt(x, y, p); if (!n || !openNode(n)) return; if (loose) { loose.rope.free(); loose = null; } Snd.pick(); layDrag = { s: state, from: n, pts: [V(n.p.x, n.p.y, .22)], rope: new Rope(bay, '#f2c02e', .042), len: 0 };
}
function layMove(x, y) {
  const d = layDrag; if (!d) return; const w = onPlane(x, y, BAYZ + .22), hw = state.hw, p = V(clamp(w.x, -hw + .12, hw - .12), clamp(w.y, .15, TOPY - .15), .22), P = d.pts, l = P[P.length - 1];
  for (let i = 0; i < P.length - 4; i++) if (P[i].distanceTo(p) < .13) { P.length = i + 1; break; } // drag back over it to take slack in
  if (P[P.length - 1] === l && l.distanceTo(p) > .1) { const n = Math.ceil(l.distanceTo(p) / .2); for (let i = 1; i <= n; i++) P.push(l.clone().lerp(p, i / n)); if ((d.len += .1) > .15) { d.len = 0; Snd.reel(); } }
  d.rope.set(tidy(P)); const n = nodeAt(x, y, w); if (n && n !== d.from && Math.abs(n.p.x - w.x) < REACH * .7 && Math.abs(n.p.y - w.y) < REACH) { const k = linkFor(d.from, n); if (k) snapCable(d, n, k); }
}
function tidy(P) { let q = P.filter((p, i) => i === 0 || i === P.length - 1 || i % 2 === 0); for (let k = 0; k < 2; k++) q = q.map((p, i) => i && i < q.length - 1 ? p.clone().multiplyScalar(.5).addScaledVector(q[i - 1], .25).addScaledVector(q[i + 1], .25) : p); return q; }
function layUp() { const d = layDrag; if (!d) return; layDrag = null; idle = 0; if (d.pts.length < 3) return d.rope.free(); loose = d; say('Pick the end back up and carry on'); }
function snapCable(d, n, k) {
  layDrag = null; idle = 0; k.done = true; d.rope.m.material.color.set('#d9a021'); k.rope = d.rope; k.st = []; if (k.extra) state.links.push(k); state.cables.push(k); d.pts.push(V(n.p.x, n.p.y, .22)); const path = tidy(d.pts); d.rope.set(path); Snd.knock(); puff(n.p); const my = gen, hits = [];
  const near2 = p => nodes().some(m => Math.abs(m.p.x - p.x) < .42 && Math.abs(m.p.y - p.y) < .5); for (let i = 1; i < path.length; i++) for (const x of room.studs) { const a = path[i - 1], b = path[i]; if ((a.x - x) * (b.x - x) < 0) { const p = a.clone().lerp(b, (x - a.x) / (b.x - a.x)); if (!near2(p)) hits.push([p, Math.atan2(b.y - a.y, b.x - a.x)]); } }
  hits.slice(0, 14).forEach(([p, a], i) => tw(.12 + i * .11).then(() => { if (my !== gen || !k.done) return; const s = stapleMesh(); s.position.copy(p); s.rotation.z = a + Math.PI / 2; bay.add(s); k.st.push(s); Snd.staple(i % 6); tw(.16, q => { s.position.z = .3 - .09 * q; }); }));
  layLook(); const s = state, wait = .5 + Math.min(14, hits.length) * .11; if (!s.R.free && s.links.every(l => l.done)) tw(wait).then(() => { if (s.lay && s.links.every(l => l.done)) s.laid(); }); else say(s.R.free ? (reach().size === s.boxes.length + 1 ? 'All joined up. Carry on when you like' : 'Every box needs a way back to the panel') : 'Lovely. Now on to the next box');
}
function layHint() { if (state.R.free && !$('next').hidden) return null; if (loose && loose.s === state) { const l = state.links.find(l => !l.done && (l.a === loose.from || l.b === loose.from)), t = state.R.free ? nodes().find(n => !reach().has(n) && n !== loose.from) : l && (l.a === loose.from ? l.b : l.a); if (t) return [scr(loose.pts[loose.pts.length - 1].clone().add(bay.position)), scr(t.p)]; } if (state.R.free) { const S = reach(), b = state.boxes.find(n => !S.has(n)); return b ? [scr(state.panel.p), scr(b.p)] : null; } const l = state.links.find(l => !l.done); return l ? [scr(l.a.p), scr(l.b.p)] : null; }
$('undo').onclick = () => { const s = state; idle = 0; if (s.placing) { const b = s.boxes.filter(b => b.g).pop(); if (!b) return; bay.remove(b.g); b.g = null; if (b.mark) b.mark.visible = true; if (s.R.free) s.boxes.pop(); drawTray(); } else if (s.lay) { const k = s.cables.pop(); if (!k) return; k.done = false; k.rope.free(); k.st.forEach(m => bay.remove(m)); if (k.extra) s.links.splice(s.links.indexOf(k), 1); layLook(); } Snd.pop(); };
$('next').onclick = () => { if (state.placing) state.placed(); else if (state.lay) state.laid(); };

// ---------- 3. one box, on the work mat ----------
// The box lifts off the wall onto a plain mat, so nothing else is behind the wires. Positions below are relative to the box.
const MAT = V(0, 2.75, 2.4), pulses = [];
let matT; function matTex() { if (matT) return matT; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = g.createRadialGradient(128, 128, 10, 128, 128, 150); r.addColorStop(0, '#a59cc6'); r.addColorStop(1, '#7f75a6'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); matT = new T.CanvasTexture(c); matT.colorSpace = T.SRGBColorSpace; return matT; }
async function wireBox(b, my) {
  const G = new T.Group(), L = (x, y, z = .75) => V(x, y, z), wp = v => v.clone().add(G.position).add(bay.position), alive = () => my === gen, tall = H > 460; $('hand').style.opacity = 0; bay.add(G);
  const mat = new T.Mesh(new T.PlaneGeometry(16, 16), new T.MeshBasicMaterial({ map: matTex(), transparent: true, opacity: 0, toneMapped: false })); mat.position.set(MAT.x, MAT.y - .7, MAT.z - .03); bay.add(mat);
  const home = V(b.p.x, b.p.y, 0), look = (y, w, h) => aim(V(MAT.x + .06, MAT.y + y, MAT.z + BAYZ + .7), w, h, tall ? 104 : 66, tall ? 24 : 10), carry = k => { G.position.lerpVectors(home, MAT, k); b.g.position.copy(G.position); mat.material.opacity = Math.min(1, k * 1.3); };
  look(tall ? -.62 : -.73, portrait() ? .92 : .84, tall ? .9 : .76); const props = q => room.tools.forEach(t => { t.visible = q; }); await tw(.6, carry); props(false); if (!alive()) return;
  const ringOf = (r, c = '#fff8e8') => { const m = new T.Mesh(new T.TorusGeometry(r, .016, 8, 36), new T.MeshBasicMaterial({ color: c, toneMapped: false })); G.add(m); return m; };
  const put2 = (m, p) => { m.position.copy(p).sub(G.position).sub(bay.position); };
  // the cable end curls out of the box
  const X = -.36, root = L(X, -.36), head = [L(0, -.08, .12), L(-.12, 0, .5), L(-.3, -.08, .7), root], jacketPts = e => [...head, L(X, -.48), L(X, e)], jacket = new Rope(G, '#f2c02e', .098); Snd.pop();
  await tw(.6, k => jacket.set(jacketPts(lerp(-.5, -1.36, k)))); if (!alive()) return;
  // cut to length
  const cy0 = -1.02, ring = ringOf(.17); ring.position.set(X, cy0, .87); const cut = cutterMesh(); cut.position.copy(L(.42, -.72, .98)); cut.rotation.z = .8; G.add(cut); tw(.4, k => cut.scale.setScalar(Math.max(.01, k * 1.5)), back);
  await gesture('Drag the cutters to the ring to trim the cable', [{ from: () => wp(cut.position), to: () => wp(L(X, cy0, .98)), snap: 46, move: p => { put2(cut, p); cut.rotation.z = lerp(cut.rotation.z, 1.35, .15); }, tapTo: 1 }]); if (!alive()) return;
  const c0 = cut.position.clone(); await tw(.16, k => { cut.position.lerpVectors(c0, L(X + .21, cy0, .98), k); cut.rotation.z = 1.45; }); Snd.snip(); await tw(.1, k => cut.close(k)); if (!alive()) return; ring.visible = false; jacket.set(jacketPts(cy0)); spark(wp(L(X, cy0, .9)), 8);
  const tail = new Rope(G, '#f2c02e', .098); tail.set([L(X, cy0 - .01), L(X, -1.2), L(X, -1.36)]); tw(.6, k => { tail.m.position.y = -k * k * 3; tail.m.position.x = -k * .2; }, t => t).then(() => tail.free()); tw(.4, k => { cut.position.x = lerp(X + .21, 2.2, k); }).then(() => G.remove(cut)); await tw(.25); if (!alive()) return;
  // slide the jacket off
  const pins = PINS[b.type], strip = stripperMesh(); strip.scale.setScalar(1.7); G.add(strip); const JE = -.5, sleeve = new Rope(G, '#f2c02e', .1), J = y => { jacket.set([...head, L(X, JE)]); sleeve.set([L(X, JE - .005 - y), L(X, (JE + cy0) / 2 - y), L(X, cy0 - y)]); strip.position.set(X + .1, JE - .04 - y, .9); }; J(0);
  const wires = pins.map(([c], i) => ({ c, i, rope: new Rope(G, WIRE[c], .053), cu: new Rope(G, '#ef8f4c', .032, { metal: 1 }), e: L(X + (i - 1) * .012, cy0 + .03) }));
  let tight = true; const drawWire = w => {
    const r = L(X + (w.i - 1) * (tight ? .008 : .045), JE + .03, .75), d = w.e.clone().sub(r), dir = w.to || V(tight ? 0 : (w.i - 1) * .1, -1, 0).normalize(), l = d.length(); w.dir = dir;
    const m1 = r.clone().add(V(0, -Math.min(.14, l * .3), .01)), m2 = w.e.clone().addScaledVector(dir, -Math.min(.24, l * .4)); w.rope.set([r, m1, m2, w.e.clone().addScaledVector(dir, w.bare ? -.14 : 0)]); w.cu.set([w.e.clone().addScaledVector(dir, -.16), w.e.clone()]); w.cu.m.visible = !!w.bare;
  }; wires.forEach(drawWire);
  let lk = 0; const slideS = k => { if (Math.abs(k - lk) > .07) { lk = k; Snd.slide(k); } };
  await gesture('Drag down to slide the outer jacket off', [{ slide: 1, from: () => wp(L(X, JE - .12)), to: () => wp(L(X, JE - .72)), move: (_, k) => { J(k * .55); slideS(k); }, cancel: k => tw(.2, q => J(k * .55 * (1 - q))) }]); if (!alive()) return; Snd.pop();
  tw(.6, k => { sleeve.m.position.y = -k * k * 3; }, t => t).then(() => sleeve.free()); strip.visible = false;
  tight = false; const e0 = wires.map(w => w.e.clone()); await tw(.45, k => wires.forEach((w, i) => { w.e.lerpVectors(e0[i], L(X + (i - 1) * .3, -1.06 - (i === 1 ? .03 : 0)), k); drawWire(w); }), back); if (!alive()) return;
  // bare each end
  const todo = wires.slice(); while (todo.length) {
    const its = todo.map(w => { const sl = w.sl || (w.sl = new Rope(G, WIRE[w.c], .055)), P = q => w.e.clone().addScaledVector(w.dir, q), at2 = q => { sl.set([P(-.14 + q), P(.012 + q)]); w.cu.m.visible = q > .002; }, tool = q => { strip.position.copy(P(-.12 + q)).setZ(.9); strip.position.x += .08; }; return { w, slide: 1, from: () => wp(P(-.08)), to: () => wp(P(.32)), start: () => { w.bare = 1; drawWire(w); at2(0); strip.visible = true; tool(0); }, move: (_, k) => { at2(k * .24); tool(k * .24); slideS(k); }, cancel: () => { sl.set([V(0, 0, 0)]); w.bare = 0; drawWire(w); strip.visible = false; } }; });
    const it = await gesture(todo.length === 3 ? 'Drag down each wire to strip the end' : todo.length === 2 ? 'Two more to strip' : 'And the last one', its); if (!alive()) return; const w = it.w; Snd.pop(); w.bare = 1; drawWire(w); todo.splice(todo.indexOf(w), 1); strip.visible = false; tw(.5, k => { w.sl.m.position.y = -k * k * 2.4; }, t => t).then(() => w.sl.free());
  }
  // connect: wires hang on the left, targets stand clear on the right
  const lamp = b.type === 'lamp', DS = lamp ? 1.15 : 1.7, dev = deviceMesh(b.type), D = new T.Group(), devAt = L(lamp ? .74 : .62, -.88, .6); dev.scale.setScalar(DS); D.add(dev); G.add(D);
  const scr3 = pins.map(([c, m], i) => { const s = lamp ? capMesh(m) : screwMesh(m); s.scale.setScalar(lamp ? 1.75 : 1.7); s.position.set(lamp ? -.55 : -.37, (i - 1) * .37, .1); D.add(s); return { s, m, c }; }); let stubs; if (lamp) D.add(stubs = make(() => scr3.forEach(q => tube(WIRE[q.c], [[-.2, q.s.position.y * .55, .05], [-.36, q.s.position.y, .1], [-.54, q.s.position.y, .1]], .045, { n: 10 }))));
  Snd.pop(); await tw(.45, k => { D.position.set(lerp(1.9, devAt.x, k), devAt.y, devAt.z); }, back); if (!alive()) return;
  const pinP = i => { const s = scr3[i].s.position; return V(D.position.x + s.x - .03, D.position.y + s.y, D.position.z + .27); }, nm2 = lamp ? 'cap' : 'screw', todo2 = wires.slice().reverse(), ra = ringOf(.17), rb = ringOf(.12);
  const match = w => { ra.visible = rb.visible = true; ra.position.copy(pinP(w.i)); ra.position.x += .03; rb.position.copy(w.e).setZ(.88); for (const q of wires) q.rope.m.material.emissive.set(q === w ? WIRE[w.c] : '#000').multiplyScalar(.35); scr3.forEach((q, i) => { q.s.scale.setScalar((lamp ? 1.75 : 1.7) * (i === w.i ? 1.12 : 1)); }); }; pulses.push(ra, rb);
  while (todo2.length) {
    const w0 = todo2[0]; match(w0); const it = await gesture(`Drag the ${w0.c} wire to the ${METALN[scr3[w0.i].m]} ${nm2}`, todo2.map(w => { const rest = w.e.clone(); return { w, from: () => wp(w.e), to: () => wp(pinP(w.i)), snap: 42, start: () => match(w), move: p => { const q = p.clone().sub(G.position).sub(bay.position), k = clamp((q.x - rest.x) / (pinP(w.i).x - rest.x), 0, 1); w.e.copy(q).setZ(lerp(.75, pinP(w.i).z, k)); w.to = V((w.i - 1) * .1 * (1 - k) + k, -(1 - k) || -.01, 0).normalize(); drawWire(w); rb.position.copy(w.e).setZ(w.e.z + .1); }, wrong: p => { const q = p.clone().sub(G.position).sub(bay.position); for (let j = 0; j < 3; j++) if (j !== w.i && Math.hypot(q.x - pinP(j).x, q.y - pinP(j).y) < .24) say(`Close. The ${w.c} wire likes the ${METALN[scr3[w.i].m]} ${nm2}`, 1); }, cancel: () => { const a = w.e.clone(); tw(.3, k => { w.e.lerpVectors(a, rest, k); w.to = null; drawWire(w); if (rb.visible) rb.position.copy(w.e).setZ(.88); }); } }; }));
    if (!alive()) return; const w = it.w, a = w.e.clone(); rb.visible = false; todo2.splice(todo2.indexOf(w), 1); w.to = V(1, 0, 0); Snd.staple(3); await tw(.12, k => { w.e.lerpVectors(a, pinP(w.i), k); drawWire(w); }); if (!alive()) return; ra.position.copy(pinP(w.i)); ra.position.x += .03;
    const sc = scr3[w.i].s, z0 = sc.position.z; await gesture(lamp ? 'Press and hold to twist the cap on' : 'Press and hold to tighten the screw', [{ hold: .75, from: () => wp(pinP(w.i)), to: () => wp(pinP(w.i)), move: (_, k) => { sc.rotation.z = -k * 9; sc.position.z = z0 + k * (lamp ? .16 : .13); } }]); if (!alive()) return; Snd.snug(); spark(wp(pinP(w.i)), 8);
  }
  pulses.length = 0; ra.visible = rb.visible = false; wires.forEach(w => w.rope.m.material.emissive.set('#000'));
  // fold it into the box, then the cover
  look(-.5, .84, .98); if (stubs) stubs.visible = false; await tw(.55, k => { D.position.set(lerp(devAt.x, 0, k), lerp(devAt.y, 0, k), lerp(devAt.z, .27, k) + Math.sin(k * 3.14) * .3); D.scale.setScalar(lerp(1, 1 / DS, k)); scr3.forEach(q => { q.s.visible = k < .3; }); wires.forEach(w => { const on = k < .3; w.rope.m.visible = w.cu.m.visible = on; if (on) { w.e.copy(pinP(w.i)); drawWire(w); } }); jacket.m.visible = k < .4; }); if (!alive()) return; Snd.knock(); wires.forEach(w => { w.rope.free(); w.cu.free(); }); jacket.free(); G.remove(strip);
  const plate = plateMesh(b.type), pr = ringOf(.5); pr.scale.y = 1.05; pr.position.z = .6; pulses.push(pr); plate.position.set(.4, -.98, .8); G.add(plate); tw(.35, k => plate.scale.setScalar(Math.max(.01, k)), back);
  await gesture(lamp ? 'Drag the brass ring onto the lamp' : 'Drag the cover plate into place', [{ from: () => wp(plate.position), to: () => wp(L(0, 0, .8)), snap: 48, move: p => { put2(plate, p); } }]); if (!alive()) return; pulses.length = 0; pr.visible = false;
  const p0 = plate.position.clone(); await tw(.22, k => plate.position.lerpVectors(p0, V(0, 0, FZ + .012), k)); Snd.knock(); Snd.done(); spark(wp(L(0, 0, .5)), 22); b.dev = dev; b.G = G; if (lamp) { b.lamp = sconce(saved.shade || SHADES[0]); b.lamp.position.z = .33; G.add(b.lamp); tw(.4, k => b.lamp.scale.setScalar(Math.max(.01, k)), back); } say('Lovely work'); await tw(.6); if (!alive()) return;
  props(true); frameWall(); await tw(.7, k => carry(1 - k)); bay.remove(mat);
}

// ---------- 4. power, and the finished room ----------
async function powerOn(my) {
  const P = state.panel, s = state; aim(V(P.p.x, P.p.y, .2), .8, .85, 110, 20); const y = k => { P.g.lever.position.y = lerp(-.2, .16, k); }, w = q => V(P.p.x, P.p.y + q, BAYZ + .5);
  await gesture('Push the breaker up to switch on', [{ slide: 1, from: () => w(-.2), to: () => w(.18), move: (_, k) => y(k), cancel: k => tw(.2, q => y(k * (1 - q))) }]); if (my !== gen) return; y(1); P.g.lever.children[0].material.color.set('#7dd35a'); P.g.lever.children[0].material.vertexColors = false; P.g.lever.children[0].material.needsUpdate = true; Snd.clunk(); s.over = true; frameWall(); say('Here it comes');
  room.cover.visible = true; await tw(1.15, k => { room.cover.position.y = TOPY / 2 + (1 - k) * 5; room.cover.position.z = -.008; }); if (my !== gen) return; Snd.knock(); room.skirt.visible = true; room.frame.visible = false; owner.root.visible = true; if (portrait()) owner.pos.set(s.hw + .8, 0, 1.5); owner.goal = V(portrait() ? s.hw * .7 : s.hw + .55, 0, 1.6);
  Snd.power(); s.boxes.forEach((b, i) => { if (b.type === 'outlet') { b.nl = nightlight(); b.nl.position.set(0, .14, FZ + .06); b.G.add(b.nl); tw(.5, k => b.nl.scale.setScalar(Math.max(.01, k)), back); spark(b.p.clone().setZ(.3), 14); } }); s.lit = 1; s.glow = 0; setLit(true); await tw(1.5, k => { s.dusk = k; }); if (my !== gen) return; owner.state = 'joy'; Snd.hum(); saved.done = saved.done || {}; saved.done[s.R.id] = 1; store();
  say(s.boxes.some(b => b.type === 'switch') ? 'All done. Try the switch on the wall' : 'All done. Mr. Crumbwick is thrilled'); const i = ROOMS.indexOf(s.R); $('afterT').textContent = s.R.name + (s.R.free ? ' is wired' : ' has power'); $('nextJob').hidden = i >= ROOMS.length - 1; $('nextJob').textContent = 'Next: ' + (ROOMS[i + 1]?.name || ''); $('shadeRow').hidden = !s.boxes.some(b => b.lamp); swatches(); $('after').hidden = false;
}
function setLit(on) { state.lit = on; state.boxes.forEach(b => { if (b.type === 'switch') b.dev.lever.rotation.x = on ? -.45 : .45; }); }
function swatches() { const s = state, cur = saved.paper?.[s.R.id] || s.R.paper; $('walls').innerHTML = Object.keys(PAPERS).slice(0, 5).map(k => `<button data-k="${k}" aria-label="${k} wallpaper" class="${k === cur ? 'sel' : ''}" style="background:${PAPERS[k][0]}"></button>`).join(''); const sh = saved.shade || SHADES[0]; $('shades').innerHTML = SHADES.map((c, i) => `<button data-c="${c}" aria-label="Lampshade ${i + 1}" class="${c === sh ? 'sel' : ''}" style="background:${c}"></button>`).join(''); }
$('walls').onclick = e => { const k = e.target.dataset.k; if (!k) return; saved.paper = saved.paper || {}; saved.paper[state.R.id] = k; room.setPaper(k); Snd.pop(); store(); swatches(); }; $('shades').onclick = e => { const c = e.target.dataset.c; if (!c) return; saved.shade = c; state.boxes.forEach(b => { if (b.lamp) { b.lamp.shade.material.color.set(c); b.lamp.shade.material.emissive.set(c); } }); Snd.pop(); store(); swatches(); };
function tapRoom(x, y) { if (!state?.over) return; const p = { x, y }; for (const b of state.boxes) if (b.type === 'switch') { const s = scr(b.p); if (Math.hypot(s.x - p.x, s.y - p.y) < 60) { setLit(!state.lit); Snd.staple(state.lit ? 4 : 0); return; } } const c = scr(room.cat.position.clone().add(V(0, .2, 0))); if (Math.hypot(c.x - x, c.y - y) < 60) { Snd.purr(); tw(.5, k => { room.cat.scale.setScalar(1 + Math.sin(k * 3.14) * .12); }); } }
function lightTick(dt) { const s = state; if (!s || s.dusk === undefined) return; s.glow = lerp(s.glow, s.lit ? 1 : 0, 1 - Math.exp(-dt * 9)); hemi.intensity = lerp(2.1, 1.0, s.dusk); sun.intensity = lerp(2.5, .75, s.dusk); let i = 0; for (const b of s.boxes) if (b.lamp) { const q = s.glow * s.dusk; b.lamp.shade.material.emissiveIntensity = q * .75; b.lamp.bulb.material.color.setRGB(.5 + q * 2, .42 + q * 1.4, .35 + q * .6); b.lamp.halo.material.opacity = q * .34; if (i < 3) { pts[i].position.set(b.p.x, b.p.y + .25, .75); pts[i].intensity = q * 10; i++; } } }

// ---------- sparkles ----------
const N = 160, sp0 = new Float32Array(N * 3).fill(-99), sv = [], sl = new Float32Array(N); for (let i = 0; i < N; i++) sv.push(V(0, 0, 0)); const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(sp0, 3)); const sm = new T.Points(sg, new T.PointsMaterial({ size: .09, color: '#ffe08a', map: glowTex(), transparent: true, depthWrite: false, blending: T.AdditiveBlending })); sm.frustumCulled = false; scene.add(sm); let si = 0;
function spark(p, n) { for (let i = 0; i < n; i++) { si = (si + 1) % N; sp0.set([p.x, p.y, p.z + .1], si * 3); const a = Math.random() * 6.28, v = .4 + Math.random() * 1.1; sv[si].set(Math.cos(a) * v, Math.sin(a) * v + .5, Math.random() * .4); sl[si] = .5 + Math.random() * .4; } } const puff = p => spark(p, 9);
function sparkTick(dt) { for (let i = 0; i < N; i++) if (sl[i] > 0) { sl[i] -= dt; sv[i].y -= 2.4 * dt; for (let a = 0; a < 3; a++) sp0[i * 3 + a] += sv[i].getComponent(a) * dt; if (sl[i] <= 0) sp0[i * 3 + 1] = -99; } sg.attributes.position.needsUpdate = true; }

// ---------- menu ----------
function menu() { const last = ROOMS.find(r => !saved.done?.[r.id]) || ROOMS[5]; setup(last); state.menu = true; $('menu').hidden = false; if (portrait()) aim(V(0, 1.2, 0), state.hw + .1, 2.2, 0, H * .45); $('rooms').innerHTML = ROOMS.map((r, i) => `<button data-i="${i}" class="${r.free ? 'free' : saved.done?.[r.id] ? 'did' : ''}">${r.name}<small>${saved.done?.[r.id] && !r.free ? 'Done. Wire it again' : r.note}</small></button>`).join(''); const demo = state; demo.boxes.forEach(b => { const g = boxMesh(); g.position.set(b.p.x, b.p.y, 0); bay.add(g); }); demo.links.forEach(l => { const r = new Rope(bay, '#f2c02e', .042), a = l.a.p, b = l.b.p; r.set([V(a.x, a.y, .22), V(lerp(a.x, b.x, .3), a.y + .1, .22), V(lerp(a.x, b.x, .7), b.y - .1, .22), V(b.x, b.y, .22)]); }); now.x = view.c.x; }
$('rooms').onclick = e => { const b = e.target.closest('[data-i]'); if (b) play(ROOMS[+b.dataset.i]); }; $('back').onclick = $('toRooms').onclick = menu; $('nextJob').onclick = () => play(ROOMS[ROOMS.indexOf(state.R) + 1]);
$('mute').onclick = () => { Snd.start(); $('mute').textContent = Snd.toggle() ? 'Sound off' : 'Sound on'; }; document.addEventListener('visibilitychange', () => { document.hidden ? Snd.c?.suspend() : Snd.c?.resume(); });

// ---------- frame ----------
let last = 0, time = 0, slow = 0, frames = 0;
function tick(dt) {
  time += dt; tweenTick(dt); holdTick(dt); camTick(1 - Math.exp(-dt * 5)); handTick(dt); lightTick(dt); sparkTick(dt); Snd.music();
  if (state?.placing || state?.lay) { const p = .55 + .3 * Math.sin(time * 4); state.boxes.forEach(b => { if (b.mark) b.mark.material.opacity = p; }); nodes().forEach(n => { if (n.ring) n.ring.material.opacity = p; }); }
  for (const r of pulses) { const k = 1 + .09 * Math.sin(time * 5); r.scale.set(k, k, 1); }
  if (room) room.cat.scale.y = 1 + Math.sin(time * 1.6) * .025; if (owner.goal) { const d = owner.goal.clone().sub(owner.pos); d.y = 0; const l = d.length(); if (l > .08) { owner.yaw += angDiff(Math.atan2(d.x, d.z), owner.yaw) * Math.min(1, dt * 6); owner.pos.addScaledVector(d.normalize(), Math.min(l, dt * 1.3)); owner.speed = lerp(owner.speed, 1.3, .15); } else owner.goal = null; } else { owner.speed = lerp(owner.speed, 0, .15); owner.yaw += angDiff(-.35, owner.yaw) * Math.min(1, dt * 4); }
  owner.animate(dt, time, state?.over ? cam.position : V(clamp((ptr.x / W - .5) * 6, -3, 3), 1.8, .9));
}
function frame(t) { requestAnimationFrame(frame); const raw = (t - last) / 1000; last = t; tick(clamp(raw || .016, .001, .05)); renderer.render(scene, cam); if (raw < .4) { slow = lerp(slow, raw, .03); if (++frames > 120 && slow > .026 && ratio > .8) { ratio *= .8; frames = 0; resize(); } } }
resize(); owner = new Neighbour(scene); menu(); camTick(1); window.__g = { tick, renderer, scene, cam, hint, ROOMS, play, get state() { return state; }, get step() { return step; }, isLay: () => !!state?.lay, over: () => !$('after').hidden }; requestAnimationFrame(frame);
})();
