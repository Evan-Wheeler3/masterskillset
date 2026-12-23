import * as THREE from 'three';
import { DISCS, STEP, outcome, play as solve, release, step } from './flight.js';
import { ZONES, challenge, dateOf, today, zone } from './day.js';
import { place } from './real.js';
import { proDisc } from './disc.js';
import { build as buildPhoto, loadLook } from './photo.js';
import { board, connect, post, tidy } from './board.js';
import * as sound from './sound.js';

const $ = id => document.getElementById(id), KEY = 'todays-ctp', clamp = (x, a, b) => Math.max(a, Math.min(b, x)), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let save = { days: {} }; try { save = { days: {}, ...JSON.parse(localStorage.getItem(KEY)) }; } catch {}
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} };
const len = ft => { const i = Math.max(1, Math.round(ft * 12)); return i < 12 ? `${i}"` : `${Math.floor(i / 12)}'${i % 12}"`; };
const how = r => r.ace ? 'In the basket' : len(r.ft), name = r => ZONES[r.zone][1];

const gl = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.shadowMap.autoUpdate = false; gl.toneMapping = THREE.NoToneMapping;
let ratio = Math.min(2, devicePixelRatio || 1); gl.setPixelRatio(ratio);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(56, 1, .05, 900), eye = new THREE.Vector3(0, 3, 6), look = new THREE.Vector3(0, 1, -20), V = (x, y, z) => new THREE.Vector3(x, y, z);
const shadow = new THREE.Mesh(new THREE.CircleGeometry(.2, 20), new THREE.MeshBasicMaterial({ color: '#0a1a10', transparent: true, opacity: .5, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; scene.add(shadow);
const stow = m => { m.rotation.order = 'YXZ'; m.visible = false; scene.add(m); return m; }; let discs = [];
const arrow = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#fbf8ea', toneMapped: false, fog: false, transparent: true, opacity: .5, depthWrite: false, side: THREE.DoubleSide })); arrow.frustumCulled = false; scene.add(arrow);
const TR = 420, trail = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ toneMapped: false, fog: false, transparent: true, opacity: .4, side: THREE.DoubleSide, depthWrite: false })); trail.frustumCulled = false; scene.add(trail);
trail.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TR * 6), 3)); { const ix = []; for (let i = 0; i < TR - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); trail.geometry.setIndex(ix); }
const tape = new THREE.Mesh(new THREE.BoxGeometry(1, .012, .07, 60), new THREE.MeshBasicMaterial({ color: '#ffd23f', toneMapped: false })); tape.visible = false; tape.frustumCulled = false; scene.add(tape); const tapeBase = tape.geometry.attributes.position.array.slice();
// Lay the tape from the disc toward the pin, following the ground so a rise never hides it
function layTape(r, pin, n, e) { const p = tape.geometry.attributes.position, ax = (pin.x - r.x) / n, az = (pin.z - r.z) / n, L = Math.max(.01, n * e); for (let i = 0; i < p.count; i++) { const t = (tapeBase[i * 3] + .5) * L, w = tapeBase[i * 3 + 2], x = r.x + ax * t, z = r.z + az * t; p.setXYZ(i, x - az * w, Math.max(hole.ground(x, z), r.y + (pin.y - r.y) * t / n) + .07 + tapeBase[i * 3 + 1], z + ax * w); } p.needsUpdate = true; }
const drops = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(90 * 3), 3)), new THREE.PointsMaterial({ size: .16, transparent: true })); drops.frustumCulled = false; drops.visible = false; scene.add(drops); let bits = [];

// line: how the throw is set up. aim, tilt and height are chosen first, then the pull only decides power
const FRESH = { aim: 0, tilt: 0, loft: 4 };
let hole, world, day = today(), practice = false, mode = 'home', done = null, lying = null, line = { ...FRESH, hand: save.hand || 1 }, pull = null, fly = null, clock = 0, after = 0, real = null, scans = null;

function setHole(c) {
  if (world) { scene.remove(world); world.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); o.dispose?.(); }); }
  clear(); hole = place(real, c.seed); hole.day = c; world = buildPhoto(hole, scans); scene.add(world); scene.fog = world.fog; scene.environment = world.environment; gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = world.exposure; discs[c.disc] ||= stow(proDisc(c.disc, DISCS[c.disc].name)); gl.shadowMap.needsUpdate = true;
  const down = Math.round(hole.drop * 3.28); $('feet').textContent = `${hole.feet} ft`; $('mph').textContent = hole.mph; $('about').textContent = down < -5 ? `${-down} ft downhill` : down > 5 ? `${down} ft uphill` : 'Flat'; sound.breeze(hole.mph); line = { ...FRESH, hand: line.hand };
}
function clear() { if (lying) scene.remove(lying); lying = null; trail.visible = tape.visible = false; }
function mark(r) { clear(); const m = lying = proDisc(hole.day.disc, DISCS[hole.day.disc].name); m.position.set(r.x, r.y, r.z); m.quaternion.setFromUnitVectors(V(0, 1, 0), V(...r.n)); scene.add(m); }
function kit() {
  const d = DISCS[hole.day.disc], right = line.hand > 0; $('name').textContent = d.name; $('what').textContent = d.note.replace(/left|right/g, w => right ? w : w === 'left' ? 'right' : 'left'); $('hand').textContent = right ? 'Backhand' : 'Forehand'; $('hand').setAttribute('aria-label', `${$('hand').textContent}. Tap to switch`);
  $('tilt').value = line.tilt; $('loft').value = line.loft; $('tiltL').textContent = right ? 'Hyzer' : 'Anhyzer'; $('tiltR').textContent = right ? 'Anhyzer' : 'Hyzer';
}
function show(m) {
  mode = m; const on = (id, k) => $(id).hidden = !k, setting = m === 'line', ready = m === 'pull', looking = m === 'scout' || m === 'free';
  on('home', m === 'home'); on('end', m === 'end'); on('kit', setting); on('back', ready); on('power', ready); on('top', m !== 'home' && m !== 'end'); on('side', setting || looking); on('hint', setting || ready || looking); on('say', m === 'rest'); on('hush', setting); on('leave', practice && setting); on('fresh', practice && setting);
  $('scout').textContent = setting ? 'See the pin' : m === 'free' ? 'Back to result' : 'Back to the tee'; $('hint').className = setting ? '' : 'low'; $('hint').textContent = looking ? 'Drag to look around' : setting ? 'Drag left or right to aim' : 'Pull back for power, let go to throw';
  discs.forEach((d, i) => d.visible = (setting || ready) && i === hole.day.disc); arrow.visible = setting || ready; shadow.visible = m === 'fly'; pull = null; meter(0);
}
const meter = p => { $('power').firstElementChild.style.clipPath = `inset(${(100 - p * 100).toFixed(1)}% 0 0 0)`; };
function tee() { fly = null; clear(); kit(); show('line'); }

function thrown(t) {
  sound.play('throw', 18);
  // Rounded before it flies, so the saved throw can be replayed exactly. The result is saved the moment you let go: reloading can't take it back
  t = { disc: hole.day.disc, hand: t.hand, power: +t.power.toFixed(4), aim: +t.aim.toFixed(2), tilt: +t.tilt.toFixed(1), loft: +t.loft.toFixed(1) }; const o = solve(t, hole), s = o.s, r = { throw: t, ft: o.ft, ob: o.ob, ace: o.ace, tree: o.tree, x: s.p[0], y: s.p[1], z: s.p[2], n: s.n }; r.zone = zone(r, hole);
  if (!practice) { r.at = Date.now(); done = save.days[day] = r; } save.hand = line.hand; keep(); if (!practice && board.me) send(board.me.name);
  fly = { t, s: release(t), r, spin: 0, acc: 0, n: 0, slow: 1 }; trail.geometry.attributes.position.array.fill(0); trail.geometry.setDrawRange(0, 0); trail.material.color.set(DISCS[t.disc].color); trail.visible = true; show('fly'); discs[t.disc].visible = true;
}
function burst(p, color, n, up, spread) { drops.material.color.set(color); bits = Array.from({ length: n }, () => ({ p: p.clone(), v: V((Math.random() - .5) * spread, Math.random() * up, (Math.random() - .5) * spread), t: 0 })); drops.visible = true; }
function landed() {
  const r = fly.r, keepTrail = trail.visible; discs[r.throw.disc].visible = false; mark(r); trail.visible = keepTrail; after = 0; show('rest');
  const n = Math.hypot(r.x - hole.pin.x, r.z - hole.pin.z); if (!r.ace && n > .2) { tape.visible = true; tape.userData.n = n; }
  if (r.ace) sound.play('ace'); else if (r.zone === 1) sound.play('close');
}

function streak() { let n = 0, d = day; if (!save.days[d]) d--; while (save.days[d]) n++, d--; return n; }
function finish() { const r = done; $('over').textContent = `${dateOf(day)}. Hole ${hole.day.course.hole}, ${hole.day.course.park}`; $('zone').textContent = name(r); $('best').textContent = r.ace ? how(r) : `${how(r)} from the pin`; $('share').textContent = 'Copy result'; show('end'); $('end').scrollTop = 0; scores(); trail.visible = tape.visible = false; }

// Leaderboard and score log
let tab = 'board'; const flown = new Map();
const lands = t => { const o = solve(t, today0()), s = o.s, r = { throw: t, ft: o.ft, ob: o.ob, ace: o.ace, tree: o.tree, x: s.p[0], y: s.p[1], z: s.p[2], n: s.n }; r.zone = zone(r, today0()); return r; };
let held = null; const today0 = () => hole?.day.n === day ? hole : held ||= place(real, challenge(day).seed);
function standings() {   // everyone's throw for today, flown again here
  const disc = challenge(day).disc, all = []; for (const p of board.players) { const e = p.days[day]; if (!e || e.t.disc !== disc) continue; const k = JSON.stringify(e.t); if (!flown.has(k)) flown.set(k, lands(e.t)); all.push({ id: p.id, name: p.name, at: e.at, r: flown.get(k) }); }
  all.sort((a, b) => a.r.ob - b.r.ob || b.r.ace - a.r.ace || a.r.ft - b.r.ft || a.at - b.at); all.forEach((p, i) => { const q = all[i - 1]; p.rank = q && q.r.ob === p.r.ob && how(q.r) === how(p.r) ? q.rank : i + 1; }); return all;
}
const item = (cls, ...cells) => { const li = document.createElement('li'); li.className = cls; for (const [tag, t] of cells) { const e = document.createElement(tag); e.textContent = t; li.append(e); } return li; };
function scores() {
  if (mode !== 'end') return; const mine = tab === 'mine', live = board.state === 'on'; $('tabBoard').setAttribute('aria-pressed', !mine); $('tabMine').setAttribute('aria-pressed', mine); $('facts').hidden = !mine; $('rows').className = mine ? 'days' : ''; $('join').hidden = mine || !live || !!board.me;
  if (mine) {
    const all = Object.entries(save.days).sort((a, b) => b[0] - a[0]), counted = all.map(e => e[1]).filter(r => !r.ob), feet = counted.map(r => r.ace ? 0 : r.ft), best = Math.min(...feet), fact = (k, v) => `<span>${k} <b>${v}</b></span>`;
    $('facts').innerHTML = fact('Days played', all.length) + fact('Streak', streak()) + (feet.length ? fact('Average', len(feet.reduce((a, b) => a + b, 0) / feet.length)) + fact('Best', best === 0 ? 'Ace' : len(best)) : ''); $('rows').replaceChildren(...all.slice(0, 60).map(([n, r]) => item('', ['span', dateOf(+n)], ['small', name(r)], ['b', r.ace ? '0"' : len(r.ft)])));
    $('status').textContent = counted.length < all.length ? 'OB throws are left out of the average.' : ''; return;
  }
  const all = standings(), me = all.find(p => p.id === board.id), top = all.slice(0, 50); if (me && !top.includes(me)) top.push(me);
  $('rows').replaceChildren(...top.map(p => item(p.id === board.id ? 'me' : '', ['i', p.rank], ['span', p.name], ['small', name(p.r)], ['b', p.r.ace ? '0"' : len(p.r.ft)])));
  $('status').textContent = failed ? 'Your score did not save. Tap Leaderboard to try again.' : { wait: 'Loading the leaderboard', slow: 'The leaderboard is taking a while. Still trying.', off: 'The leaderboard is not available here. Your score is saved on this device.', read: 'You can see this leaderboard, but your access does not let you post to it.' }[board.state] ?? (all.length ? '' : 'No scores yet today.');
}
let failed = false;
const pack = r => ({ t: r.throw, ft: +r.ft.toFixed(2), z: r.zone, at: r.at || Date.now() });
async function send(name) { if (board.state !== 'on') return; try { failed = false; await post(name, Object.fromEntries(Object.entries(save.days).map(([n, r]) => [n, pack(r)]))); } catch { failed = board.state === 'on'; } scores(); }
// Runs when the leaderboard changes. A throw made on another device counts here too
function synced() {
  if (board.me && real) {
    let more = false; for (const [n, e] of Object.entries(board.me.days)) { if (+n === day) { if (!save.days[n] || JSON.stringify(save.days[n].throw) !== JSON.stringify(e.t)) { save.days[n] = { ...lands(e.t), at: e.at }; more = true; } } else if (!save.days[n] && e.ft !== null && e.z !== null) { save.days[n] = { throw: e.t, ft: e.ft, zone: e.z, ob: e.z === 6, ace: e.z === 0, at: e.at }; more = true; } }
    if (more) { keep(); const was = done; done = save.days[day] || null; if (done && done !== was && hole && !practice) { if (mode === 'home') { $('start').textContent = 'See your result'; mark(done); } else if (['line', 'pull', 'scout', 'end'].includes(mode)) { mark(done); finish(); } } }
    if (Object.keys(save.days).some(n => !board.me.days[n]) && !sending) { sending = true; send(board.me.name).finally(() => { sending = false; }); }
  }
  scores();
}
let sending = false;
$('tabBoard').addEventListener('click', () => { tab = 'board'; if (failed && board.me) send(board.me.name); scores(); }); $('tabMine').addEventListener('click', () => { tab = 'mine'; scores(); });
$('nick').value = save.nick || ''; $('nick').addEventListener('input', e => { save.nick = e.target.value; keep(); });
$('join').addEventListener('submit', async e => { e.preventDefault(); const n = tidy($('nick').value); if (!n) return $('nick').focus(); $('enter').disabled = true; await send(n); $('enter').disabled = false; $('nick').blur(); });
function text() { const url = /^https?:/.test(location.href) && !/claude/.test(location.hostname) && self === self.top ? '\n' + location.href.split(/[?#]/)[0] : ''; return `Today's CTP, ${dateOf(day)}\n${name(done)}${done.ace ? '' : `, ${how(done)}`}\nHole ${hole.day.course.hole}, ${hole.day.course.park}${url}`; }

// Controls. Setting the line: drag sideways to aim. Throwing: only how far you pull back counts
const reach = () => Math.min(innerHeight * .34, 300), power = e => clamp((e.clientY - pull.y - 14) / reach(), 0, 1), orbit = { a: .5, h: 4 };
$('view').addEventListener('pointerdown', e => {
  sound.wake(); sound.breeze(hole?.mph || 0); if (mode === 'rest' && after > 1) return practice ? tee() : finish(); if (pull || !['line', 'pull', 'scout', 'free'].includes(mode)) return;
  try { $('view').setPointerCapture(e.pointerId); } catch {} pull = { id: e.pointerId, y: e.clientY, px: e.clientX, py: e.clientY, power: 0 };
});
$('view').addEventListener('pointermove', e => {
  if (!pull || e.pointerId !== pull.id) return; const dx = e.clientX - pull.px, dy = e.clientY - pull.py; pull.px = e.clientX; pull.py = e.clientY;
  if (mode === 'line') turn(dx * .06); else if (mode === 'pull') meter(pull.power = power(e)); else { orbit.a -= dx * .006; orbit.h = clamp(orbit.h + dy * .03, 1.2, 14); }
});
$('view').addEventListener('pointerup', e => { if (!pull || e.pointerId !== pull.id) return; const p = mode === 'pull' ? power(e) : 0; pull = null; meter(0); if (p > .06) thrown({ ...line, power: p }); });
$('view').addEventListener('pointercancel', () => { pull = null; meter(0); });
const turn = by => { line.aim = clamp(line.aim + by, -30, 30); };
addEventListener('keydown', e => { if (mode === 'line' && e.target.type !== 'range' && /^Arrow(Left|Right)$/.test(e.key)) turn(e.key === 'ArrowLeft' ? -.5 : .5); });
$('hand').addEventListener('click', () => { line.hand *= -1; line.tilt *= -1; kit(); });
$('tilt').addEventListener('input', e => { const v = +e.target.value; line.tilt = Math.abs(v) < 2 ? 0 : v; }); $('loft').addEventListener('input', e => { line.loft = +e.target.value; });
$('set').addEventListener('click', () => show('pull')); $('back').addEventListener('click', () => show('line'));
const survey = m => { orbit.a = .5; orbit.h = 4; show(m); };
$('scout').addEventListener('click', () => mode === 'free' ? finish() : mode === 'scout' ? show('line') : survey('scout')); $('look').addEventListener('click', () => survey('free'));
$('hush').addEventListener('click', e => { const m = e.target.getAttribute('aria-pressed') !== 'true'; e.target.setAttribute('aria-pressed', m); e.target.textContent = m ? 'Unmute' : 'Mute'; sound.mute(m); });
// Practice uses setups from before day 1, so it never gives away a real one
const drill = () => { sound.wake(); practice = true; setHole(challenge(-1 - Math.floor(Math.random() * 5000))); tee(); };
const begin = () => { sound.wake(); if (practice || hole.day.n !== day) { practice = false; setHole(challenge(day)); } if (done) { mark(done); finish(); } else tee(); };
for (const id of ['warm', 'again', 'fresh']) $(id).addEventListener('click', drill); $('leave').addEventListener('click', begin);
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
  if (mode === 'home') { const a = still ? .5 : .5 + clock * .025, d = W < H ? 5.6 : 6.5; E.set(pin.x + Math.sin(a) * d, pin.y + 1.35, pin.z + Math.cos(a) * d); E.y = Math.max(E.y, hole.height(E.x, E.z) + .9); T.set(pin.x, pin.y + (W < H ? 1.45 : 1.6), pin.z); if (W >= H) { T.x -= Math.cos(a) * 1.6; T.z += Math.sin(a) * 1.6; } }
  else if (mode === 'end') { const a = still ? .6 : .6 + clock * .06; E.set(pin.x + Math.sin(a) * 7, pin.y + 3.4, pin.z + Math.cos(a) * 7); T.set(pin.x, pin.y - (W < H ? 2.6 : -.8), pin.z); if (W >= H) { T.x -= Math.cos(a) * 2.1; T.z += Math.sin(a) * 2.1; } }
  else if (mode === 'scout' || mode === 'free') { E.set(pin.x + Math.sin(orbit.a) * 12, pin.y + orbit.h, pin.z + Math.cos(orbit.a) * 12); E.y = Math.max(E.y, hole.height(E.x, E.z) + .7); T.set(pin.x, pin.y + .8, pin.z); }
  else if (mode === 'line' || mode === 'pull') {
    const p = pull?.power || 0, a = line.aim * Math.PI / 180, l = line.loft * Math.PI / 180, f = [Math.sin(a), -Math.cos(a)], g0 = hole.height(0, 0), back = W < H ? 3.5 : 3;
    E.set(-f[0] * back, g0 + 2.35, -f[1] * back); T.set(f[0] * 30, g0 + 2.35 - (W < H ? mode === 'pull' ? 5.5 : 8.2 : 4.6) + clamp(hole.drop, -4, 2) * .3, f[1] * 30); ease = 1 - Math.exp(-dt * 9);
    const m = discs[hole.day.disc], t = line.tilt * Math.PI / 180, b = p * 1.1, n = Math.cos(t) * Math.cos(l); m.position.set(-f[0] * b + Math.cos(a) * -p * .25 * line.hand, g0 + 1.25 + (still ? 0 : Math.sin(clock * 1.7) * .012), -f[1] * b + Math.sin(a) * -p * .25 * line.hand); pose(m, [Math.sin(t) * Math.cos(a) - f[0] * Math.sin(l), n, Math.sin(t) * Math.sin(a) - f[1] * Math.sin(l)], .4); m.scale.setScalar(1.9);
    if (aimed !== a) { aimArrow(a); aimed = a; }
  }
  if (mode === 'fly') {
    const { t, s, r } = fly, close = Math.hypot(s.p[0] - pin.x, s.p[2] - pin.z), goal = close < 9 && s.air && !still ? .42 : 1; fly.slow += (goal - fly.slow) * Math.min(1, dt * 6); fly.acc += dt * fly.slow; let alive = true;
    while (fly.acc >= STEP && alive) {
      fly.acc -= STEP; alive = step(s, t, hole, (what, v) => { sound.play(what, v); if (what === 'leaves' || what === 'tree') burst(V(...s.p), '#8fae45', 36, 2.5, 5); if (what === 'chains') fly.ring = world.ring = 1; });
      if (fly.n % 5 === 0 && fly.n / 5 < TR && s.air) { const i = fly.n / 5, a = trail.geometry.attributes.position.array, [vx, , vz] = s.v, l = Math.hypot(vx, vz) || 1, rx = -vz / l, rz = vx / l, ry = -(s.n[0] * rx + s.n[2] * rz) / Math.max(.3, s.n[1]), k = .05 / Math.hypot(1, ry); a.set([s.p[0] - rx * k, s.p[1] - ry * k, s.p[2] - rz * k, s.p[0] + rx * k, s.p[1] + ry * k, s.p[2] + rz * k], i * 6); trail.geometry.attributes.position.needsUpdate = true; trail.geometry.setDrawRange(0, i * 6); }
      fly.n++;
    }
    const m = discs[t.disc], sp = Math.hypot(...s.v), hs = Math.hypot(s.v[0], s.v[2]) || 1; fly.spin -= t.hand * dt * fly.slow * Math.min(40, sp * 2.4); m.position.set(...s.p); pose(m, s.n, fly.spin); m.scale.setScalar(1.9 + Math.min(1.6, s.t * .8) * (s.air ? 1 : .6));
    const gy = hole.height(s.p[0], s.p[2]); shadow.position.set(s.p[0], gy + .06, s.p[2]); shadow.material.opacity = clamp(.6 - (s.p[1] - gy) * .04, .15, .6); shadow.scale.setScalar(1 + (s.p[1] - gy) * .1);
    if (sp > 2 && hs > 1) { fly.dx = s.v[0] / hs; fly.dz = s.v[2] / hs; } const near = clamp(1 - close / 22, 0, 1), dx = fly.dx ?? 0, dz = fly.dz ?? -1; E.set(s.p[0] - dx * 5.2, Math.max(s.p[1] + 1.5, gy + 1.4), s.p[2] - dz * 5.2); E.y = Math.max(E.y, hole.height(E.x, E.z) + 1.1); T.set(s.p[0] + dx * 8, s.p[1] - .4, s.p[2] + dz * 8).lerp(tmp.set(pin.x, pin.y + .9, pin.z), near * .55); ease = 1 - Math.exp(-dt * (s.t < .35 ? 14 : 7));
    if (!alive) landed();
  }
  if (mode === 'rest') {
    after += dt; const r = fly.r, x = (r.x + pin.x) / 2, z = (r.z + pin.z) / 2, n = Math.hypot(r.x - pin.x, r.z - pin.z), ux = n > .5 ? (r.x - pin.x) / n : .6, uz = n > .5 ? (r.z - pin.z) / n : .8;
    E.set(...(fly.view ||= vantage(r, n, ux, uz))); E.y = Math.max(E.y, hole.height(E.x, E.z) + 1); T.set(x, (r.y + pin.y) / 2 + .3 + (W < H ? E.distanceTo(tmp.set(x, r.y, z)) * .17 : .2), z); ease = 1 - Math.exp(-dt * 3.2);
    const k = clamp((after - .25) / .8, 0, 1), e = 1 - (1 - k) ** 3; if (tape.visible) layTape(r, pin, n, e);
    $('say').innerHTML = `<b>${after > .9 ? name(r) : ''}</b><span>${r.ace ? '' : len(r.ft * e)}</span>${after > 1.7 ? `<small>${practice ? 'Tap to throw again' : 'Tap to go on'}</small>` : ''}`;
  }
  if (frames < 3) { eye.copy(E); look.copy(T); } eye.lerp(E, ease); look.lerp(T, ease); cam.position.copy(eye); cam.lookAt(look); world.sky.position.copy(eye);

  world.tick?.(cam, clock, hole.wind);
  const F = world.basket.flag, a = F.geometry.attributes.position, b = F.base, blow = clamp(hole.mph / 12, .15, 1); F.rotation.y = Math.PI / 2 - hole.dir; for (let i = 0; i < a.count; i++) { const x = b[i * 3], y = b[i * 3 + 1], w = Math.sin(x * 9 - clock * (3 + hole.mph * .7)) * .09 * x; a.setXYZ(i, x * (.45 + .55 * blow), y - x * (1 - blow) * .8, w); } a.needsUpdate = true;
  world.ring = Math.max(0, (world.ring || 0) - dt * .8); world.basket.links.rotation.set(Math.sin(clock * 34) * .06 * world.ring, 0, Math.cos(clock * 29) * .06 * world.ring);
  if (bits.length) { const p = drops.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const d = bits[i]; if (!d) { p.setXYZ(i, 0, -999, 0); continue; } d.v.y -= 7 * dt; d.p.addScaledVector(d.v, dt); d.t += dt; p.setXYZ(i, d.p.x, d.p.y, d.p.z); } p.needsUpdate = true; drops.material.opacity = clamp(1.4 - bits[0].t, 0, 1); if (bits[0].t > 1.4) bits = [], drops.visible = false; }
  // The wind arrow turns with the view: up means it blows away from you
  cam.getWorldDirection(tmp); $('arrow').setAttribute('transform', `rotate(${((hole.dir - Math.atan2(tmp.x, -tmp.z)) * 180 / Math.PI).toFixed(1)})`);
  const tag = $('tag'), P = tmp.set(pin.x, pin.y + 2.85, pin.z).project(cam), seen = (mode === 'line' || mode === 'pull' || mode === 'fly') && P.z < 1 && Math.abs(P.x) < 1.1; tag.hidden = !seen; if (seen) { tag.textContent = mode !== 'fly' ? 'Pin' : `${Math.round(Math.hypot(fly.s.p[0] - pin.x, fly.s.p[2] - pin.z) * 3.28)} ft`; tag.style.transform = `translate(${(P.x * .5 + .5) * W}px, ${(-P.y * .5 + .5) * H}px) translate(-50%, calc(-100% - 7px))`; }
}
const tmp2 = V(0, 0, 0), tmp3 = V(0, 0, 0);
setInterval(() => { const w = $('wait'); if (w) { const d = new Date(), s = Math.max(0, Math.floor((new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) - d) / 1000)); w.textContent = today() !== day ? 'ready, reopen to play' : [s / 3600, s / 60 % 60, s % 60].map(x => String(Math.floor(x)).padStart(2, '0')).join(':'); } }, 500);
document.addEventListener('visibilitychange', () => { if (!document.hidden && (mode === 'home' || mode === 'end') && !practice && today() !== day) location.reload(); });

// Start: the picture shows at once, and the hole loads behind it
async function start() {
  const c = challenge(day), dir = `courses/${c.course.id}`, go = $('start'); $('intro').textContent = `Based on hole ${c.course.hole} from ${c.course.park}`; $('poster').style.backgroundImage = `url(${dir}/poster.jpg)`; go.disabled = true; go.onclick = null;
  try {
    real = await fetch(`${dir}/hole.json`).then(r => { if (!r.ok) throw Error(r.status); return r.json(); }); scans = await loadLook(real, dir, p => { go.textContent = `Loading ${Math.round(p * 100)}%`; }); setHole(c);
  } catch (e) { console.error(e); go.textContent = 'Could not load. Tap to retry'; go.disabled = false; go.onclick = () => start().then(() => { if (hole) connect(synced); }); return; }
  done = save.days[day] || null; $('deal').innerHTML = [`${hole.feet} ft`, DISCS[c.disc].name, `${hole.mph} mph wind`].map(t => `<span>${t}</span>`).join(''); if (done) mark(done);
  go.textContent = done ? 'See your result' : 'Play!'; go.disabled = false; go.onclick = begin; $('warm').hidden = false; frames = 0; move(0); gl.render(scene, cam); $('poster').classList.add('gone');
}
requestAnimationFrame(frame); start().then(() => { if (hole) connect(synced); });
// For the screenshot checks
self.ctp = { hold: false, view: (from, to, fov) => { cam.position.set(...from); cam.fov = fov; cam.updateProjectionMatrix(); cam.lookAt(...to); gl.render(scene, cam); }, skip: s => { for (let i = 0; i < s * 30; i++) move(1 / 30); gl.render(scene, cam); }, until: m => { for (let i = 0; i < 900 && mode !== m; i++) move(1 / 30); }, throwNow: t => thrown({ ...line, ...t }), get hole() { return hole; }, get mode() { return mode; }, get line() { return line; }, get done() { return done; }, board, standings, play: n => { practice = true; setHole(challenge(n)); tee(); } };
