import * as THREE from 'three';
import { DISCS, STEP, outcome, play as solve, release, step } from './flight.js';
import { daily, make, today } from './hole.js';
import { place } from './real.js';
import { build, disc as makeDisc } from './scene.js';
import { proDisc } from './disc.js';
import { build as buildPhoto, loadLook } from './photo.js';
import * as sound from './sound.js';

const $ = id => document.getElementById(id), THROWS = 3, KEY = 'daily-ctp', clamp = (x, a, b) => Math.max(a, Math.min(b, x)), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let save = { days: {} }; try { save = { days: {}, ...JSON.parse(localStorage.getItem(KEY)) }; } catch {}
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} };
const len = ft => { if (ft < .05) return 'Ace!'; let i = Math.round(ft * 12); return i < 12 ? `${i}"` : i < 1200 ? `${Math.floor(i / 12)}'${i % 12}"` : `${Math.round(ft)}'`; };
const grade = r => r.ob ? '💧' : r.ace ? '🎯' : r.ft <= 10 ? '🟢' : r.ft <= 33 ? '🟡' : r.ft <= 66 ? '🟠' : '🔴';
const words = r => r.ob ? (r.tree ? 'Off a tree and into the water' : 'In the water') : r.ace ? 'Straight in the chains' : (r.ft <= 10 ? 'Parked it' : r.ft <= 33 ? 'Inside the circle' : r.ft <= 66 ? 'Outside the circle' : 'Long walk from here') + (r.tree ? ', off a tree' : '');
const top = list => list.filter(r => !r.ob).sort((a, b) => a.ft - b.ft)[0];

const gl = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.shadowMap.autoUpdate = false; gl.toneMapping = THREE.NoToneMapping;
let ratio = Math.min(2, devicePixelRatio || 1); gl.setPixelRatio(ratio);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(56, 1, .05, 900), eye = new THREE.Vector3(0, 3, 6), look = new THREE.Vector3(0, 1, -20), V = (x, y, z) => new THREE.Vector3(x, y, z);
const shadow = new THREE.Mesh(new THREE.CircleGeometry(.2, 20), new THREE.MeshBasicMaterial({ color: '#0a1a10', transparent: true, opacity: .5, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; scene.add(shadow);
const stow = m => { m.rotation.order = 'YXZ'; m.visible = false; scene.add(m); return m; }, plain = DISCS.map(d => stow(makeDisc(d.color))); let discs = plain, pro = null;
const arrow = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#fbf8ea', toneMapped: false, fog: false, transparent: true, opacity: .5, depthWrite: false, side: THREE.DoubleSide })); arrow.frustumCulled = false; scene.add(arrow);
const TR = 420, trail = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ toneMapped: false, fog: false, transparent: true, opacity: .4, side: THREE.DoubleSide, depthWrite: false })); trail.frustumCulled = false; scene.add(trail);
trail.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TR * 6), 3)); { const ix = []; for (let i = 0; i < TR - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); trail.geometry.setIndex(ix); }
const tape = new THREE.Mesh(new THREE.BoxGeometry(1, .012, .07, 60), new THREE.MeshBasicMaterial({ color: '#ffd23f', toneMapped: false })); tape.visible = false; tape.frustumCulled = false; scene.add(tape); const tapeBase = tape.geometry.attributes.position.array.slice();
// Lay the tape from the disc toward the pin, following the ground so a rise never hides it
function layTape(r, pin, n, e) { const p = tape.geometry.attributes.position, ax = (pin.x - r.x) / n, az = (pin.z - r.z) / n, L = Math.max(.01, n * e); for (let i = 0; i < p.count; i++) { const t = (tapeBase[i * 3] + .5) * L, w = tapeBase[i * 3 + 2], x = r.x + ax * t, z = r.z + az * t; p.setXYZ(i, x - az * w, Math.max(hole.ground(x, z), r.y + (pin.y - r.y) * t / n) + .07 + tapeBase[i * 3 + 1], z + ax * w); } p.needsUpdate = true; }
const drops = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(90 * 3), 3)), new THREE.PointsMaterial({ size: .16, transparent: true })); drops.frustumCulled = false; drops.visible = false; scene.add(drops); let bits = [];

let hole, world, day = 0, practice = false, mode = 'home', list = [], lying = [], sel = { disc: 1, tilt: 0, hand: 1 }, pull = null, fly = null, clock = 0, after = 0, taught = !!save.taught, best0 = null;
Object.assign(sel, save.sel); if (!DISCS[sel.disc]) sel.disc = 1;

function setHole(h) {
  if (world) { scene.remove(world); world.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); o.dispose?.(); }); }
  for (const m of lying) scene.remove(m); lying = []; hole = h; world = h.real ? buildPhoto(h, scans) : build(h); scene.add(world); scene.fog = world.fog; scene.environment = world.environment || null; gl.toneMapping = world.photo ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping; gl.toneMappingExposure = world.exposure || 1; document.body.classList.toggle('photo', !!world.photo); for (const m of discs) m.visible = false; discs = world.photo ? (pro ||= DISCS.map((d, i) => stow(proDisc(i, d.name)))) : plain; gl.shadowMap.needsUpdate = true;
  $('feet').textContent = `${h.feet} ft`; $('mph').textContent = h.mph; const down = Math.round(h.drop * 3.28); $('about').textContent = h.about + (down < -5 ? `, ${-down} ft downhill` : down > 5 ? `, ${down} ft uphill` : ''); sound.breeze(h.mph);
  trail.visible = tape.visible = false; best0 = null;
}
function mark(r) { const m = world.photo ? proDisc(r.disc, DISCS[r.disc].name) : makeDisc(DISCS[r.disc].color); m.position.set(r.x, r.y, r.z); m.quaternion.setFromUnitVectors(V(0, 1, 0), V(...r.n)); if (r.ob) m.visible = false; scene.add(m); lying.push(m); }
function tally() {
  $('left').innerHTML = practice ? '' : Array.from({ length: THROWS }, (_, i) => list[i] ? `<div style="--c:${DISCS[list[i].disc].color}"><i></i>${list[i].ob ? 'Water' : len(list[i].ft)}</div>` : '<div><i></i></div>').join('');
}
function kit() {
  $('discs').innerHTML = DISCS.map((d, i) => `<button data-i="${i}" aria-pressed="${i === sel.disc}" style="--c:${d.color}"><i></i>${d.name}</button>`).join('');
  $('what').textContent = DISCS[sel.disc].note.replace(/left|right/g, w => sel.hand > 0 ? w : w === 'left' ? 'right' : 'left'); $('hand').textContent = sel.hand > 0 ? 'Backhand' : 'Forehand'; $('hand').setAttribute('aria-label', `${$('hand').textContent}. Tap to switch`); $('tilt').value = sel.tilt;
}
function show(m) {
  mode = m; const on = (id, k) => $(id).hidden = !k, playing = m === 'aim' || m === 'scout';
  on('home', m === 'home'); on('end', m === 'end'); on('kit', m === 'aim'); on('top', m !== 'home' && m !== 'end'); on('left', m !== 'home' && m !== 'end'); on('side', playing || m === 'free'); on('hint', playing || m === 'free'); on('pull', false); on('say', m === 'rest'); on('leave', practice && m === 'aim'); on('fresh', practice && m === 'aim'); on('hush', m === 'aim'); on('scout', true);
  $('scout').textContent = m === 'aim' ? 'See the pin' : m === 'free' ? 'Back to result' : 'Back to the tee';
  $('hint').textContent = m === 'scout' || m === 'free' ? 'Drag to look around' : taught ? '' : 'Pull back, then let go to throw'; discs.forEach((d, i) => d.visible = m === 'aim' && i === sel.disc); arrow.visible = m === 'aim'; shadow.visible = m === 'fly';
}
function tee() { fly = null; pull = null; tape.visible = false; trail.visible = false; kit(); tally(); show('aim'); }

function thrown(t) {
  sound.play('throw', 18); if (!taught) { taught = save.taught = true; }
  // The result is known, and saved, the moment you let go, so reloading can't take a throw back
  const o = solve(t, hole), s = o.s, r = { disc: t.disc, ft: o.ft, ob: !!o.ob, ace: !!o.ace, tree: !!o.tree, x: s.p[0], y: s.p[1], z: s.p[2], n: s.n };
  best0 = top(list); list.push(r); if (!practice) { save.days[day] = list; } save.sel = { ...sel }; keep();
  fly = { t, s: release(t), r, spin: 0, acc: 0, n: 0, slow: 1 }; const a = trail.geometry.attributes.position.array; a.fill(0); trail.geometry.setDrawRange(0, 0); trail.material.color.set(DISCS[t.disc].color); trail.visible = true;
  show('fly'); discs[t.disc].visible = true;
}
function burst(p, color, n, up, spread) { drops.material.color.set(color); bits = Array.from({ length: n }, () => ({ p: p.clone(), v: V((Math.random() - .5) * spread, Math.random() * up, (Math.random() - .5) * spread), t: 0 })); drops.visible = true; }
function landed() {
  const r = fly.r, m = discs[r.disc]; m.visible = false; mark(r); after = 0; show('rest'); tally();
  const d = V(r.x - hole.pin.x, 0, r.z - hole.pin.z), n = d.length();
  if (!r.ob && !r.ace && n > .2) { tape.visible = true; tape.userData.n = n; }
  if (r.ace) sound.play('ace'); else if (!r.ob && r.ft <= 10) sound.play('close');
}
function next() { if (practice || list.length < THROWS) tee(); else finish(); }

function streak() { let n = 0, d = day; if (!(save.days[d]?.length >= THROWS)) d--; while (save.days[d]?.length >= THROWS) n++, d--; return n; }
function finish() {
  const b = top(list), all = Object.values(save.days).filter(l => l.length >= THROWS).map(top).filter(Boolean).sort((a, b) => a.ft - b.ft);
  $('over').textContent = `Hole ${day}, ${hole.feet} ft`; $('best').textContent = b ? len(b.ft) : 'All wet';
  $('rows').innerHTML = list.map(r => `<div style="--c:${DISCS[r.disc].color}"><span>${DISCS[r.disc].name}</span><u><i style="width:${r.ob ? 0 : clamp(100 - r.ft * .9, 4, 100)}%"></i></u><b>${r.ob ? 'Water' : len(r.ft)}</b></div>`).join('');
  $('facts').innerHTML = `<span>Streak <b>${streak()}</b></span><span>Your best ever <b>${all[0] ? len(all[0].ft) : 'none yet'}</b></span><span>Next hole in <b id="wait"></b></span>`; $('share').textContent = 'Copy result'; show('end'); trail.visible = false; tape.visible = false;
}
function text() { const b = top(list), url = /^https?:/.test(location.href) && !/claude/.test(location.hostname) && self === self.top ? '\n' + location.href.split(/[?#]/)[0] : ''; return `Daily CTP ${day}: ${b ? len(b.ft) : 'all wet'}\n${list.map(grade).join('')} ${hole.feet} ft, ${hole.mph} mph wind${url}`; }

// Controls: pull back anywhere on the picture. How far is power, sideways is aim.
const reach = () => Math.min(innerHeight * .34, 300);
const read = e => { const dy = e.clientY - pull.y, dx = e.clientX - pull.x; pull.power = clamp((dy - 14) / reach(), 0, 1); pull.aim = clamp(-dx / reach() * 26, -30, 30); pull.px = e.clientX; pull.py = e.clientY; };
$('view').addEventListener('pointerdown', e => {
  sound.wake(); sound.breeze(hole?.mph || 0); if (mode === 'rest' && after > .7) return next(); if (pull) return;
  if (mode === 'aim' || mode === 'scout' || mode === 'free') { try { $('view').setPointerCapture(e.pointerId); } catch {} pull = { id: e.pointerId, x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, power: 0, aim: 0 }; }
});
$('view').addEventListener('pointermove', e => { if (!pull || e.pointerId !== pull.id) return; if (mode !== 'aim') { orbit.a -= (e.clientX - pull.px) * .006; orbit.h = clamp(orbit.h + (e.clientY - pull.py) * .03, 1.2, 14); pull.px = e.clientX; pull.py = e.clientY; } else read(e); });
$('view').addEventListener('pointerup', e => { if (!pull || e.pointerId !== pull.id) return; if (mode === 'aim') { read(e); const p = pull; pull = null; $('pull').hidden = true; if (p.power > .06) thrown({ disc: sel.disc, power: p.power, aim: p.aim, tilt: sel.tilt, hand: sel.hand }); } else pull = null; });
$('view').addEventListener('pointercancel', () => { pull = null; $('pull').hidden = true; });
$('discs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { sel.disc = +b.dataset.i; kit(); show('aim'); $('discs').children[sel.disc].focus({ preventScroll: true }); } });
$('hand').addEventListener('click', () => { sel.hand *= -1; kit(); });
$('tilt').addEventListener('input', e => { let v = +e.target.value; if (Math.abs(v) < 2) v = 0; sel.tilt = v; });
const orbit = { a: .5, h: 4 };
$('scout').addEventListener('click', () => { if (mode === 'free') return finish(); if (mode === 'scout') return tee(); orbit.a = .5; orbit.h = 4; show('scout'); });
$('hush').addEventListener('click', e => { const m = e.target.getAttribute('aria-pressed') !== 'true'; e.target.setAttribute('aria-pressed', m); e.target.textContent = m ? 'Unmute' : 'Mute'; sound.mute(m); });
const drill = () => { sound.wake(); practice = true; list = []; setHole(make(Math.floor(Math.random() * 1e9), Math.floor(Math.random() * 7))); tee(); };
const begin = () => { sound.wake(); practice = false; const d = today(); if (d !== day || !hole || hole.day !== day) { day = d; const h = daily(day); h.day = day; setHole(h); } list = save.days[day] || []; list.forEach(mark); if (list.length >= THROWS) finish(); else tee(); };
// Real holes are extra files made by course.py. The button shows only when there is one
let real = null, scans = null; const FOLDER = 'courses/crockett-1';
async function visit() { sound.wake(); const b = $('real'), name = b.textContent; if (!scans) { b.disabled = true; try { scans = await loadLook(real, FOLDER, p => { b.textContent = `Loading ${Math.round(p * 100)}%`; }); } catch (e) { b.textContent = 'Could not load. Tap to retry'; return; } finally { b.disabled = false; } b.textContent = name; } practice = true; list = []; setHole(place(real, Math.floor(Math.random() * 1e9))); tee(); }
fetch(FOLDER + '/hole.json').then(r => r.ok ? r.json() : null).then(d => { if (!d) return; real = d; $('real').textContent = `Try ${d.name}`; $('real').hidden = false; }).catch(() => {});
$('real').addEventListener('click', visit); $('start').addEventListener('click', begin); $('warm').addEventListener('click', drill); $('again').addEventListener('click', drill); $('fresh').addEventListener('click', drill);
$('leave').addEventListener('click', () => { hole = null; begin(); });
$('look').addEventListener('click', () => { if (practice) return; orbit.a = .5; orbit.h = 4; show('free'); });
$('share').addEventListener('click', async () => {
  const t = text(); try { if (navigator.share && self === self.top && matchMedia('(pointer: coarse)').matches) return await navigator.share({ text: t }); } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(t); $('share').textContent = 'Copied'; } catch { $('share').textContent = 'Could not copy'; }
});

let W = 0, H = 0;
function size() { W = innerWidth; H = innerHeight; gl.setSize(W, H, false); cam.aspect = W / H; cam.fov = W < H ? 58 : 44; cam.updateProjectionMatrix(); }
addEventListener('resize', size); size();

const q = new THREE.Quaternion(), UP = V(0, 1, 0), tmp = V(0, 0, 0);
function pose(m, n, spin) { q.setFromUnitVectors(UP, tmp.set(...n)); m.quaternion.setFromAxisAngle(UP, spin).premultiply(q); }
function aimArrow(a) {
  const pts = [], ix = [], w = .13, N = 16, s = Math.sin(a), c = Math.cos(a); for (let i = 0; i <= N; i++) { const d = 1.6 + i * .62, k = i < N - 3 ? w : i === N - 3 ? w * 3 : w * 3 * (N - i) / 3; for (const e of [-1, 1]) { const x = s * d + c * k * e, z = -c * d + s * k * e; pts.push(x, hole.height(x, z) + .1, z); } if (i < N) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  arrow.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); arrow.geometry.setIndex(ix);
}
// Where to stand to see the tape: behind the disc and a little to one side, coming closer until no tree is in the way
function vantage(r, n, ux, uz) {
  let at; for (const k of [1, .8, .6, .45, .3, .16, .07]) for (const e of [1, -1]) {
    const back = (2.6 + Math.min(n, 40) * .3) * k, side = (.16 * n + .5) * k * e; at = [r.x + ux * back - uz * side, Math.max(r.y, hole.pin.y) + 1.6 + (.7 + Math.min(n, 45) * .42) * k, r.z + uz * back + ux * side]; let clear = true;
    for (let i = 0; i <= 14 && clear; i++) { const q = i / 14, x = at[0] + (r.x - at[0]) * q, y = at[1] + (r.y - at[1]) * q, z = at[2] + (r.z - at[2]) * q; clear = !hole.near(x, z).some(t => { const d = Math.hypot(x - t.x, z - t.z), h = y - t.y; return d < t.r + .25 || (t.pine ? h > t.low - .4 && d < t.R * (1 - (h - t.low) / (t.h - t.low)) + .4 : Math.hypot(d, (h - t.mid) * t.R / (t.v || t.R)) < t.R + .5); }); }
    if (clear) return at;
  } return at;
}
let aimed = null, last = performance.now(), slowFrames = 0, frames = 0;
function frame(now) { requestAnimationFrame(frame); const raw = now - last; last = now; if (!self.ctp.hold) { move(Math.min(.05, raw / 1000), raw); gl.render(scene, cam); } }
function move(dt, raw = 16) {
  clock += dt; if (!hole) return;
  if (++frames > 40 && raw < 400) { slowFrames += raw > 26 ? 1 : -.5; slowFrames = Math.max(0, slowFrames); if (slowFrames > 45 && world.grass?.[0].geometry.instanceCount > 5000) { for (const m of world.grass) m.geometry.instanceCount = Math.round(m.geometry.instanceCount * .6); slowFrames = 0; } else if (slowFrames > 45 && ratio > 1) { ratio = Math.max(1, ratio - .35); gl.setPixelRatio(ratio); size(); slowFrames = 0; } }
  let ease = 1 - Math.exp(-dt * 5); const E = tmp2, T = tmp3, pin = hole.pin;
  if (mode === 'home' || mode === 'end') { const a = still ? .6 : .6 + clock * .06; E.set(pin.x + Math.sin(a) * 7, pin.y + 3.4, pin.z + Math.cos(a) * 7); T.set(pin.x, pin.y - (W < H ? 1.1 : -.8), pin.z); if (W >= H) { T.x -= Math.cos(a) * 2.1; T.z += Math.sin(a) * 2.1; } }
  else if (mode === 'scout' || mode === 'free') { E.set(pin.x + Math.sin(orbit.a) * 12, pin.y + orbit.h, pin.z + Math.cos(orbit.a) * 12); E.y = Math.max(E.y, hole.height(E.x, E.z) + .7); T.set(pin.x, pin.y + .8, pin.z); }
  else if (mode === 'aim') {
    const p = pull?.power || 0, a = (pull?.aim || 0) * Math.PI / 180, f = [Math.sin(a), -Math.cos(a)], g0 = hole.height(0, 0), back = W < H ? 3.5 : 3;
    E.set(-f[0] * back, g0 + 2.35, -f[1] * back); T.set(f[0] * 30, g0 + 2.35 - (W < H ? 7.2 : 4.6) + clamp(hole.drop, -4, 2) * .3, f[1] * 30); ease = 1 - Math.exp(-dt * 9);
    const m = discs[sel.disc], t = sel.tilt * Math.PI / 180, reachBack = p * 1.1; m.position.set(-f[0] * reachBack + Math.cos(a) * -p * .25 * sel.hand, g0 + 1.25 + (still ? 0 : Math.sin(clock * 1.7) * .012), -f[1] * reachBack + Math.sin(a) * -p * .25 * sel.hand); pose(m, [Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a)], .4); m.scale.setScalar(1.9);
    if (aimed !== a) { aimArrow(a); aimed = a; }
    const el = $('pull'); $('hint').hidden = !!pull; if (pull && p > 0) { el.hidden = false; el.textContent = p > .06 ? `${Math.round(p * 100)}%` : 'Cancel'; el.style.transform = `translate(${clamp(pull.px - 34, 8, W - 90)}px, ${Math.max(90, pull.py - 100)}px)`; } else el.hidden = true;
  }
  if (mode === 'fly') {
    const { t, s, r } = fly, close = Math.hypot(s.p[0] - pin.x, s.p[2] - pin.z), goal = close < 9 && s.air && !still ? .42 : 1; fly.slow += (goal - fly.slow) * Math.min(1, dt * 6); fly.acc += dt * fly.slow; let alive = true;
    while (fly.acc >= STEP && alive) {
      fly.acc -= STEP; alive = step(s, t, hole, (what, v) => { sound.play(what, v); if (what === 'splash') burst(V(...s.p), '#dff3f2', 90, 6, 4); if (what === 'leaves' || what === 'tree') burst(V(...s.p), '#8fae45', 36, 2.5, 5); if (what === 'chains') fly.ring = world.ring = 1; });
      if (fly.n % 5 === 0 && fly.n / 5 < TR && s.air) { const i = fly.n / 5, a = trail.geometry.attributes.position.array, [vx, , vz] = s.v, l = Math.hypot(vx, vz) || 1, rx = -vz / l, rz = vx / l, ry = -(s.n[0] * rx + s.n[2] * rz) / Math.max(.3, s.n[1]), k = .05 / Math.hypot(1, ry); a.set([s.p[0] - rx * k, s.p[1] - ry * k, s.p[2] - rz * k, s.p[0] + rx * k, s.p[1] + ry * k, s.p[2] + rz * k], i * 6); trail.geometry.attributes.position.needsUpdate = true; trail.geometry.setDrawRange(0, i * 6); }
      fly.n++;
    }
    const m = discs[t.disc], sp = Math.hypot(...s.v), hs = Math.hypot(s.v[0], s.v[2]) || 1; fly.spin -= t.hand * dt * fly.slow * Math.min(40, sp * 2.4); m.position.set(...s.p); pose(m, s.n, fly.spin); m.scale.setScalar(1.9 + Math.min(1.6, s.t * .8) * (s.air ? 1 : .6));
    const gy = hole.height(s.p[0], s.p[2]); shadow.position.set(s.p[0], (hole.wet(s.p[0], s.p[2]) ? Math.max(gy, hole.water[0].y) : gy) + .06, s.p[2]); shadow.material.opacity = clamp(.6 - (s.p[1] - gy) * .04, .15, .6); shadow.scale.setScalar(1 + (s.p[1] - gy) * .1);
    if (sp > 2 && hs > 1) { fly.dx = s.v[0] / hs; fly.dz = s.v[2] / hs; } const near = clamp(1 - close / 22, 0, 1), dx = fly.dx ?? 0, dz = fly.dz ?? -1; E.set(s.p[0] - dx * 5.2, Math.max(s.p[1] + 1.5, gy + 1.4), s.p[2] - dz * 5.2); E.y = Math.max(E.y, hole.height(E.x, E.z) + 1.1); T.set(s.p[0] + dx * 8, s.p[1] - .4, s.p[2] + dz * 8).lerp(tmp.set(pin.x, pin.y + .9, pin.z), near * .55); ease = 1 - Math.exp(-dt * (s.t < .35 ? 14 : 7));
    if (!alive) landed();
  }
  if (mode === 'rest') {
    after += dt; const r = fly.r, x = (r.x + pin.x) / 2, z = (r.z + pin.z) / 2, n = Math.hypot(r.x - pin.x, r.z - pin.z), ux = n > .5 ? (r.x - pin.x) / n : .6, uz = n > .5 ? (r.z - pin.z) / n : .8;
    E.set(...(fly.view ||= vantage(r, n, ux, uz))); E.y = Math.max(E.y, hole.height(E.x, E.z) + 1); T.set(x, (r.y + pin.y) / 2 + .3 + (W < H ? E.distanceTo(tmp.set(x, r.y, z)) * .17 : .2), z); ease = 1 - Math.exp(-dt * 3.2);
    const k = clamp((after - .25) / .8, 0, 1), e = 1 - (1 - k) ** 3; if (tape.visible) layTape(r, pin, n, e);
    const line = r.ob ? 'Water' : r.ace ? 'Ace!' : len(Math.max(.1, r.ft * e)), better = !practice && best0 && !r.ob && r.ft < best0.ft; $('say').innerHTML = `${line}<small>${after > .9 ? words(r) + (better ? '. New best' : '') : '&nbsp;'}</small>${after > 1.7 ? '<small>Tap to go on</small>' : ''}`;
  }
  if (frames < 3) { eye.copy(E); look.copy(T); } eye.lerp(E, ease); look.lerp(T, ease); cam.position.copy(eye); cam.lookAt(look); world.sky.position.copy(eye);

  world.tick?.(cam, clock, hole.wind);
  const F = world.basket.flag, a = F.geometry.attributes.position, b = F.base, blow = clamp(hole.mph / 12, .15, 1); F.rotation.y = Math.PI / 2 - hole.dir; for (let i = 0; i < a.count; i++) { const x = b[i * 3], y = b[i * 3 + 1], w = Math.sin(x * 9 - clock * (3 + hole.mph * .7)) * .09 * x; a.setXYZ(i, x * (.45 + .55 * blow), y - x * (1 - blow) * .8, w); } a.needsUpdate = true;
  world.ring = Math.max(0, (world.ring || 0) - dt * .8); world.basket.links.rotation.set(Math.sin(clock * 34) * .06 * world.ring, 0, Math.cos(clock * 29) * .06 * world.ring); for (const w of world.water) w.material.uniforms.t.value = clock;
  if (bits.length) { const p = drops.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const d = bits[i]; if (!d) { p.setXYZ(i, 0, -999, 0); continue; } d.v.y -= 7 * dt; d.p.addScaledVector(d.v, dt); d.t += dt; p.setXYZ(i, d.p.x, d.p.y, d.p.z); } p.needsUpdate = true; drops.material.opacity = clamp(1.4 - bits[0].t, 0, 1); if (bits[0].t > 1.4) bits = [], drops.visible = false; }
  // The wind arrow turns with the view: up means it blows away from you
  cam.getWorldDirection(tmp); $('arrow').setAttribute('transform', `rotate(${((hole.dir - Math.atan2(tmp.x, -tmp.z)) * 180 / Math.PI).toFixed(1)})`);
  const tag = $('tag'), P = tmp.set(pin.x, pin.y + 2.85, pin.z).project(cam), seen = (mode === 'aim' || mode === 'fly') && P.z < 1 && Math.abs(P.x) < 1.1; tag.hidden = !seen; if (seen) { tag.textContent = mode === 'aim' ? 'Pin' : `${Math.round(Math.hypot(fly.s.p[0] - pin.x, fly.s.p[2] - pin.z) * 3.28)} ft`; tag.style.transform = `translate(${(P.x * .5 + .5) * W}px, ${(-P.y * .5 + .5) * H}px) translate(-50%, calc(-100% - 7px))`; }
}
const tmp2 = V(0, 0, 0), tmp3 = V(0, 0, 0);
setInterval(() => { const w = $('wait'); if (w) { const d = new Date(), s = Math.max(0, Math.floor((new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) - d) / 1000)); w.textContent = today() !== day ? 'ready, reopen to play' : [s / 3600, s / 60 % 60, s % 60].map(x => String(Math.floor(x)).padStart(2, '0')).join(':'); } }, 500);
document.addEventListener('visibilitychange', () => { if (!document.hidden && (mode === 'home' || mode === 'end') && !practice && today() !== day) location.reload(); });

day = today(); { const h = daily(day); h.day = day; setHole(h); } const done = save.days[day]?.length || 0;
$('title').textContent = `Daily CTP ${day}`; $('intro').textContent = done >= THROWS ? 'You have thrown today. Come back at midnight for the next hole.' : `${hole.feet} ft, ${hole.mph} mph wind. You get three throws, and only the closest to the pin counts.`;
$('start').textContent = done >= THROWS ? 'See your result' : done ? `Carry on, ${THROWS - done} left` : 'Play today’s hole'; $('start').disabled = false; $('warm').hidden = false; show('home'); $('home').hidden = false; requestAnimationFrame(frame);
// For the screenshot checks
self.ctp = { hold: false, view: (from, to, fov) => { cam.position.set(...from); cam.fov = fov; cam.updateProjectionMatrix(); cam.lookAt(...to); gl.render(scene, cam); }, get discs() { return discs; }, skip: s => { for (let i = 0; i < s * 30; i++) move(1 / 30); gl.render(scene, cam); }, until: m => { for (let i = 0; i < 900 && mode !== m; i++) move(1 / 30); }, throwNow: t => thrown({ hand: 1, tilt: 0, aim: 0, ...t }), get hole() { return hole; }, get mode() { return mode; }, get list() { return list; }, setHole: (s, k) => { practice = true; list = []; setHole(make(s, k)); tee(); }, get real() { return real; }, visit };
