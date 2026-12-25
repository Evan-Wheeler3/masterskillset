// On the Fly: the rules, the controls and the camera.
import * as THREE from 'three';
import { makeWorld, at, Surface, soup } from './world.js';
import { makeFly } from './fly.js';
import { makeGrandpa } from './grandpa.js';
import { makeSound } from './sound.js';

const $ = id => document.getElementById(id), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, mix = THREE.MathUtils.lerp, ease = (r, dt) => 1 - Math.exp(-r * dt), Y = V(0, 1, 0);
const fail = text => { $('start').hidden = false; $('hud').hidden = true; $('pitch').textContent = text; $('play').hidden = true; };
addEventListener('unhandledrejection', e => { console.error(e.reason); if (!window.game?.ready) fail('The house could not load. Check your connection and reload the page.'); });
const touch = matchMedia('(pointer: coarse)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, store = { get: k => { try { return localStorage.getItem('onthefly.' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('onthefly.' + k, v); } catch { /* private window */ } } };
let bonded = store.get('steer') !== 'free'; // bonded: in the air you always face where you fly. Otherwise: look and move separately.
const showHow = () => { $('how').textContent = (touch ? (bonded ? 'Hold a thumb down to fly, and push it to turn, climb or dive. Lift it to hover.' : 'Left thumb flies, right thumb steers.') : bonded ? 'Steer with the mouse. W speeds up, S brakes, A and D turn. Space dashes and takes off, Tab opens your list.' : 'W A S D flies, the mouse steers, Space dashes and takes off, Tab opens your list.') + ' Touch anything to land on it.'; }; showHow();

// ---- Loading
const get = async f => { const r = await fetch('build/' + f); if (!r.ok) throw new Error(f + ' ' + r.status); return r; }, data = await (await get('game.json')).json(), files = new Map();
{
  const reader = (await get('game.bin')).body.getReader(), parts = []; let bytes = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); bytes += value.length; const k = Math.min(1, bytes / data.bytes); $('play').firstElementChild.style.width = k * 100 + '%'; $('play').lastElementChild.textContent = `Loading ${Math.round(k * 100)}%`; }
  const all = new Blob(parts); let from = 0; if (all.size !== data.bytes) throw new Error('The download was cut short');
  for (const [f, n] of data.files) files.set(f, all.slice(from, from += n, f.endsWith('webp') ? 'image/webp' : ''));
}
$('play').lastElementChild.textContent = 'Waking Grandpa';
const blob = f => files.get(f), canvas = $('view'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
let ratio = Math.min(devicePixelRatio, 2); renderer.setPixelRatio(ratio); renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = 1.8; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
const sound = makeSound(data.sounds, blob), world = await makeWorld(renderer, data.room, blob), grandpa = await makeGrandpa(world, data.grandpa, await blob('grandpa.bin').arrayBuffer(), sound), { scene, room } = world;
const camera = new THREE.PerspectiveCamera(70, 1, .006, 60), look = makeFly(); scene.add(look.root, look.shadow); world.hide(look.root); world.hide(look.shadow);

// ---- The fly's state
const TRAITS = { wings: ['Big wings', 'Fly and dash a quarter faster.'], hush: ['Soft buzz', 'Grandpa gets annoyed far more slowly.'], feet: ['Sticky feet', 'Finish anything on your list in two thirds of the time.'], eyes: ['Sharp eyes', 'Time slows down more when the swatter comes.'], heart: ['Strong heart', 'Your energy comes back twice as fast.'], nerve: ['Iron nerve', 'Points for staying close to danger are doubled.'] };
const fly = { pos: V(), vel: V(), up: V(0, 1, 0), landed: null, rest: 0, speed: 0, alive: true, quiet: 1, food: false, energy: 100, traits: new Set(), dash: 0, free: 0, heading: V(-1, 0, 0) };
const view = { frame: new THREE.Quaternion(), up: V(0, 1, 0), yaw: 0, pitch: 0, q: new THREE.Quaternion(), dist: .1, fov: 70, shake: 0, fwd: V(), right: V() };
const game = { mode: 'title', t: 0, day: .03, dayLength: 480, slow: 1, score: 0, best: +(store.get('best') ?? 0), gen: 1, close: 0, done: new Set(), hold: {}, art: new Set(), hint: 0, shown: 0, ready: false, stats: { near: 0 } };
const cake = data.room.cake, cakeAt = at(cake[0], cake[1], cake[2]), cup = data.room.cup, cupAt = at(cup[0], cup[1], cup[3]), pictures = data.room.pictures.map(([x, y, z, rot, w, h]) => ({ p: at(x, y, z), side: V(Math.cos(rot * Math.PI / 180), 0, -Math.sin(rot * Math.PI / 180)), w, h }));
{ // The cup came empty. Pour some tea.
  const hits = [0, 1, 2, 3].map(i => world.ray(V(cupAt.x, mix(cup[2], cup[3], .62), cupAt.z), V(Math.cos(i * Math.PI / 2), 0, Math.sin(i * Math.PI / 2)), .1)?.distance ?? .035), tea = new THREE.Mesh(new THREE.CircleGeometry((hits[0] + hits[1] + hits[2] + hits[3]) / 4 + .0015, 40), new THREE.MeshStandardMaterial({ color: 0x2b0d02, roughness: .04, envMapIntensity: 1.1 }));
  tea.rotation.x = -Math.PI / 2; tea.position.set(cupAt.x + (hits[0] - hits[2]) / 2, mix(cup[2], cup[3], .62), cupAt.z + (hits[1] - hits[3]) / 2); tea.receiveShadow = true; tea.updateMatrixWorld(); scene.add(tea); world.list.push(new Surface('tea', soup(tea, tea.matrixWorld)));
}
const TASKS = [
  { id: 'cake', text: 'Eat carrot cake until I’m sick', secs: 5, at: () => V(cakeAt.x, cakeAt.y + .11, cakeAt.z), on: () => fly.landed && Math.hypot(fly.pos.x - cakeAt.x, fly.pos.z - cakeAt.z) < cake[3] + .006 && fly.pos.y > cakeAt.y + .012, eat: 1 },
  { id: 'tea', text: 'Sip tea from the cup', secs: 3.5, at: () => cupAt.clone(), on: () => fly.landed && fly.pos.distanceTo(cupAt) < .075, eat: 1 },
  { id: 'fan', text: 'Ride the ceiling fan', secs: 6, at: () => world.fan.localToWorld(V(.32, -.4, 0)), on: () => fly.landed?.surface.name === 'fan' },
  { id: 'show', text: 'Block the TV while he’s watching', secs: 4, at: () => world.screen.getWorldPosition(V()), on: () => fly.landed?.surface.name === 'screen' && grandpa.state === 'sit' },
  { id: 'nose', text: 'Stand on Grandpa’s nose', secs: 2.5, at: () => grandpa.nose(), on: () => fly.landed?.surface.name === 'grandpa' && fly.pos.distanceTo(grandpa.nose()) < .062 },
  { id: 'art', text: 'Visit all three paintings', secs: 3, at: () => { const p = pictures.find((_, i) => !game.art.has(i)); return p?.p.clone(); }, count: () => game.art.size },
  { id: 'vase', text: 'Get him to smash his own vase', at: () => { const v = world.vases.find(v => !v.broken); return v?.group.position.clone().add(V(0, .3, 0)); } },
  { id: 'self', text: 'Get him to swat himself', at: () => grandpa.bones.chest.getWorldPosition(V()).add(V(0, .08, 0)) },
], NEED = 6;
for (const t of TASKS) { const li = document.createElement('li'); li.textContent = t.text; t.li = li; $('tasks').append(li); const m = document.createElement('div'), s = document.createElement('span'); s.textContent = t.text; m.append(s); t.mark = m; $('marks').append(m); }
const exit = document.createElement('div'); exit.append(Object.assign(document.createElement('span'), { textContent: 'The way out' })); $('marks').append(exit);

const say = (text, secs = 3.5) => { $('say').textContent = text; $('say').style.opacity = 1; game.sayUntil = game.t + secs; };
const big = (text, small = '') => { const e = $('big'); e.textContent = text; if (small) e.append(Object.assign(document.createElement('small'), { textContent: small })); e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); };
const buzzPhone = p => { try { navigator.vibrate?.(p); } catch { /* not allowed */ } };
const points = n => { game.score += n; };
function finish(id) {
  if (game.done.has(id)) return; const t = TASKS.find(t => t.id === id); game.done.add(id); t.li.classList.add('done'); t.mark.hidden = true; points(1000); sound.notes([69, 74, 77, 81]); buzzPhone(40);
  const left = NEED - game.done.size; if (left === 0) { world.opening = true; big('The window is open!', 'Leave now, or stay and finish your list'); sound.at('window', world.sash.children[0], 1.6); } else big('Crossed off!', t.text); rule();
}
const rule = () => { const n = NEED - game.done.size; $('rule').textContent = n > 0 ? `${n} more and the window opens.` : 'The window is open. Freedom!'; };

// ---- Coming and going
function hatch(first) {
  Object.assign(fly, { landed: null, rest: 0, speed: 0, alive: true, food: false, energy: 100, dash: 0, free: .3 }); fly.pos.set(2.12, 1.35, 1.2); fly.vel.set(-.3, .1, -.2); fly.up.copy(Y); fly.quiet = fly.traits.has('hush') ? .55 : 1;
  view.frame.identity(); view.up.copy(Y); view.yaw = 1.15; view.pitch = -.12; view.dist = .075; view.swing = view.lean = 0; game.going = false; look.root.visible = look.shadow.visible = true; look.body.scale.setScalar(1); goo.visible = false; grandpa.reset(); if (!first) grandpa.anger = 5; look.settle();
  $('gen').textContent = `Fly ${game.gen} of 3`; if (!first) big(['', '', 'The second', 'The last'][game.gen] + ' of your line', 'Your list goes on');
}
function begin() {
  Object.assign(game, { mode: 'play', day: .03, score: 0, gen: 1, hold: {}, hint: 0, sayUntil: 0, close: 0, stats: { near: 0 } }); game.done.clear(); game.art.clear(); fly.traits.clear(); for (const t of TASKS) { t.li.classList.remove('done'); t.mark.hidden = false; }
  world.open = 0; world.opening = false; for (const v of world.vases) { v.broken = false; v.surface.on = true; v.group.visible = true; } for (const s of world.shards) scene.remove(s.m); world.shards.length = 0; rule(); hatch(true); grandpa.enabled = true; show('play');
  say(touch ? (bonded ? 'Hold your thumb down to fly. Push it to turn.' : 'Left thumb flies where you look. Right thumb steers.') : bonded ? 'Click to steer with the mouse. Press W to set off.' : 'Click to steer with the mouse. W flies where you look.', 6);
}
function show(mode) { game.mode = mode; $('start').hidden = mode !== 'title'; $('after').hidden = !['choose', 'end', 'pause'].includes(mode); $('hud').hidden = $('marks').hidden = mode !== 'play' && mode !== 'splat'; $('stick').hidden = true; walk = turn = null; move.x = move.y = 0; keys.clear(); if (mode !== 'play' && document.pointerLockElement) document.exitPointerLock(); }
const goo = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.translate(128, 128); let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 46; i++) { const a = r() * 7, d = r() ** 2 * 105, k = 5 + r() * 22 * (1 - d / 130); g.fillStyle = ['#6d8a2f', '#4f1c14', '#8aa53c', '#35150f'][i % 4]; g.beginPath(); g.ellipse(Math.cos(a) * d, Math.sin(a) * d, k * 1.4, k, a, 0, 7); g.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(.045, .045), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .15, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); m.visible = false; scene.add(m); return m; })();
function splat(h) {
  fly.alive = false; game.mode = 'splat'; game.splatAt = performance.now(); sound.play('splat', 1); buzzPhone([90, 40, 60]); view.shake = calm ? 0 : 1; look.root.visible = look.shadow.visible = false; goo.visible = true; goo.position.copy(h.p).addScaledVector(h.n, .003); goo.quaternion.setFromUnitVectors(V(0, 0, 1), h.n); big('Splat.'); setTimeout(() => sound.at('laugh', grandpa.bones.head, 1), 700);
  fly.pos.copy(h.p).addScaledVector(h.n, .004); fly.landed = null;
}
const ORD = ['first', 'second', 'last'], LINES = ['She lived fast.', 'She never saw thirty minutes.', 'Gone, but her eggs are everywhere.', 'She died as she lived: in the way.'];
function choose() {
  if (game.gen >= 3) return end('swat'); show('choose'); $('fate').textContent = 'Swatted'; $('obit').textContent = `${LINES[Math.random() * LINES.length | 0]} One of her eggs is hatching behind the teapot. What does it inherit?`; $('facts').hidden = true; $('traits').hidden = false; for (const b of ['again', 'resume', 'credit', 'feel', 'steer', 'mute']) $(b).hidden = true;
  const pool = Object.keys(TRAITS).filter(k => !fly.traits.has(k)).sort(() => Math.random() - .5).slice(0, 3); $('traits').replaceChildren(...pool.map(k => { const b = document.createElement('button'); b.append(Object.assign(document.createElement('b'), { textContent: TRAITS[k][0] }), TRAITS[k][1]); b.onclick = () => { fly.traits.add(k); game.gen++; sound.notes([62, 69, 74]); show('play'); hatch(false); lock(); }; return b; })); $('traits').firstChild.focus({ preventScroll: true });
}
function end(why) {
  const time = Math.round((1 - game.day) * 2000); if (why === 'free') points(3000 + Math.max(0, time) + (3 - game.gen) * 1500); if (why === 'night') points(1500); const s = Math.round(game.score), record = s > game.best; if (record) { game.best = s; store.set('best', s); } show('end'); grandpa.enabled = false;
  $('fate').textContent = { free: 'Free as a fly', night: 'A full life', swat: 'The end of the line' }[why]; $('obit').textContent = { free: 'Out of the window and into the evening of your only day. Behind you, an old man shouts at nothing.', night: 'The sun went down and so did you, quietly, of old age. For a fly, that almost never happens.', swat: 'Three generations, one swatter. Grandpa sits back down, and for a moment there is peace.' }[why];
  const fact = (a, b) => { const d = document.createElement('span'); d.append(Object.assign(document.createElement('b'), { textContent: a }), ' ' + b); return d; }; $('facts').hidden = false; $('facts').replaceChildren(fact(s.toLocaleString('en'), record ? 'points, your best yet' : 'points'), fact(`${game.done.size} of ${TASKS.length}`, 'crossed off'), fact(game.stats.near, 'near misses'), ...(record ? [] : [fact(game.best.toLocaleString('en'), 'best')]));
  $('traits').hidden = true; $('again').hidden = $('credit').hidden = $('mute').hidden = false; $('resume').hidden = $('feel').hidden = $('steer').hidden = true; $('again').textContent = 'Hatch again'; $('again').className = 'main'; sound.notes(why === 'free' ? [62, 66, 69, 74, 78, 81] : [69, 65, 62, 57]);
}
function pause() { if (game.mode !== 'play') return; show('pause'); sound.pause(true); $('fate').textContent = 'Paused'; $('obit').textContent = 'Grandpa hasn’t noticed.'; $('facts').hidden = $('traits').hidden = true; for (const b of ['again', 'resume', 'credit', 'mute', 'feel', 'steer']) $(b).hidden = false; $('again').textContent = 'Start the day over'; $('again').className = 'plain'; $('resume').focus({ preventScroll: true }); }

// ---- Controls
const keys = new Set(), move = { x: 0, y: 0 }, turning = { x: 0, y: 0 }; let walk = null, turn = null, sx = 0, sy = 0, wx = 0, wy = 0, lx = 0, ly = 0, feel = +(store.get('feel') ?? 1); const FEEL = ['slow', 'normal', 'fast'], muteText = () => $('mute').textContent = 'Sound: ' + (muted ? 'off' : 'on'); let muted = store.get('mute') === '1'; muteText(); $('feel').textContent = 'Look speed: ' + FEEL[feel];
const placeStick = () => Object.assign($('stick').style, { left: sx + 'px', top: sy + 'px' });
/** Wherever the thumb is now becomes the middle of the stick. */
function recentre() { sx = wx; sy = wy; move.x = move.y = 0; $('stick').firstElementChild.style.transform = ''; placeStick(); }
const lock = () => { if (!touch) try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch { /* fine without */ } };
canvas.addEventListener('pointerdown', e => { if (game.mode !== 'play') return; if (e.pointerType !== 'touch') { lock(); turn = e.pointerId; lx = e.clientX; ly = e.clientY; return; } try { canvas.setPointerCapture(e.pointerId); } catch { /* gone already */ }
  if (walk === null && (e.clientX < innerWidth * .45 || (bonded && !fly.landed && turn === null))) { walk = e.pointerId; wx = e.clientX; wy = e.clientY; recentre(); $('stick').hidden = false; } else if (turn === null) { turn = e.pointerId; lx = e.clientX; ly = e.clientY; } });
addEventListener('pointermove', e => { if (game.mode !== 'play') return; const s = [.6, 1, 1.6][feel];
  if (document.pointerLockElement === canvas) { turning.x -= clamp(e.movementX, -150, 150) * .0024 * s; turning.y -= clamp(e.movementY, -150, 150) * .0024 * s; return; }
  if (e.pointerId === walk) { wx = e.clientX; wy = e.clientY; let dx = wx - sx, dy = wy - sy; const far = Math.hypot(dx, dy); if (bonded && far > 62) { sx += dx * (1 - 62 / far); sy += dy * (1 - 62 / far); placeStick(); } const k = Math.min(1, 48 / (Math.hypot(dx, dy) || 1)); dx *= k; dy *= k; move.x = dx / 48; move.y = -dy / 48; $('stick').firstElementChild.style.transform = `translate(${dx}px,${dy}px)`; }
  else if (e.pointerId === turn) { const k = 3 / Math.min(innerWidth, innerHeight) * s; turning.x -= (e.clientX - lx) * k; turning.y -= (e.clientY - ly) * k; lx = e.clientX; ly = e.clientY; } });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (e.pointerId === walk) { walk = null; move.x = move.y = 0; $('stick').hidden = true; } if (e.pointerId === turn) turn = null; });
const drive = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
addEventListener('keydown', e => { if (game.mode !== 'play') { if (e.code === 'Escape' && game.mode === 'pause') $('resume').click(); return; } if (drive[e.code]) { if (!e.repeat) keys.add(e.code); if (drive[e.code][1] > 0) game.going = true; } else if (e.code === 'Space') { if (!e.repeat) act(); } else if (e.code === 'Tab') $('open').click(); else if (e.code === 'Escape' || e.code === 'KeyP') pause(); else return; e.preventDefault(); });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', pause); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && game.mode === 'play' && !touch && game.t - (game.lockedAt ?? 0) > .5) pause(); else game.lockedAt = game.t; });
for (const t of ['gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(t, e => e.preventDefault());
$('go2').addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); act(); });
$('open').onclick = () => { const h = $('list').hidden = !$('list').hidden; $('open').setAttribute('aria-expanded', !h); $('open').textContent = h ? 'Bucket list' : 'Close list'; };
$('pause').onclick = pause; $('play').onclick = $('again').onclick = async () => { sound.start().then(() => sound.mute(muted)); begin(); lock(); }; $('resume').onclick = () => { sound.pause(false); show('play'); lock(); };
$('mute').onclick = () => { muted = !muted; store.set('mute', muted ? 1 : 0); sound.mute(muted); muteText(); }; const steerText = () => { $('steer').textContent = 'Flying: ' + (bonded ? 'face where you go' : 'look around freely'); showHow(); }; steerText(); $('steer').onclick = () => { bonded = !bonded; store.set('steer', bonded ? 'bonded' : 'free'); game.going = false; steerText(); };
$('feel').onclick = () => { feel = (feel + 1) % 3; store.set('feel', feel); $('feel').textContent = 'Look speed: ' + FEEL[feel]; };

/** One button: take off when standing, dash when flying. */
function act() {
  if (!fly.alive || game.mode !== 'play') return; const fast = fly.traits.has('wings') ? 1.25 : 1;
  if (fly.landed) { const n = fly.landed.n, ix = input(); fly.landed = null; fly.free = .22; fly.dash = .16; fly.vel.copy(n).multiplyScalar(1.5 * fast).addScaledVector(view.fwd, .9 + ix.y * .6).addScaledVector(view.right, ix.x * 1.5); if (fly.vel.dot(n) < .9) fly.vel.addScaledVector(n, .9 - fly.vel.dot(n)); fly.pos.addScaledVector(n, .008); fly.rest = 0; if (bonded) { game.going = true; if (walk !== null) recentre(); } }
  else if (fly.energy >= 30) { const ix = input(), h = helm(), d = view.fwd.clone(); if (bonded) { d.addScaledVector(view.right, h.x * 1.5).addScaledVector(V(0, 1, 0).applyQuaternion(view.q), h.y * 1.1); view.swing = -Math.atan(h.x * 1.5); game.going = true; } else d.multiplyScalar(ix.y || (ix.x ? 0 : 1)).addScaledVector(view.right, ix.x); d.normalize(); fly.energy -= 30; fly.dash = .24; fly.vel.copy(d).multiplyScalar(3.9 * fast); sound.play('whoosh', .25, 1.7); }
  else sound.notes([50], .08);
}
function input() { let x = move.x, y = move.y; for (const k of keys) { x += drive[k][0]; y += drive[k][1]; } const l = Math.hypot(x, y); return l > 1 ? { x: x / l, y: y / l } : { x, y }; }

/** Bonded steering in the air: how hard to turn and climb, and how fast to go. */
function helm() {
  const soft = v => Math.sign(v) * Math.max(0, Math.abs(v) - .1) ** 1.4 / .863, down = k => +drive[k].some((v, i) => v && [...keys].some(c => drive[c][i] === v)), x = clamp(soft(move.x) + down('KeyD') - down('KeyA'), -1, 1), y = clamp(soft(move.y), -1, 1);
  const go = walk !== null || game.thumb ? 1 : down('KeyS') ? 0 : down('KeyW') ? 1 : !touch && game.going ? .55 : 0; return { x, y, go: go * (1 - .4 * Math.abs(x)) };
}

// ---- Flying, landing and walking
const local = (s, p) => s.object ? s.object.worldToLocal(p.clone()) : p.clone(), global = (s, p) => s.object ? s.object.localToWorld(p.clone()) : p.clone(), dirIn = (s, n) => s.object ? n.clone().transformDirection(new THREE.Matrix4().copy(s.object.matrixWorld).invert()) : n.clone(), dirOut = (s, n) => s.object ? n.clone().transformDirection(s.object.matrixWorld) : n.clone();
function stand(h) { if (h.surface.name === 'screen') { const n = screenFront(); if (h.normal.dot(n) < 0) h.normal.copy(n); }  fly.landed = { surface: h.surface, p: local(h.surface, h.point), ln: dirIn(h.surface, h.normal), n: h.normal.clone() }; fly.pos.copy(h.point); }
function land(h) { const hard = fly.vel.length(); stand(h); fly.rest = 0; fly.dash = 0; fly.vel.set(0, 0, 0); view.swing = 0; if (bonded) { if (walk !== null) recentre(); for (const k of [...keys]) if (drive[k][1] <= 0) keys.delete(k); } if (hard > 2.4 && !calm) view.shake = .25; look.settle(); if (h.surface.name === 'window' && !world.opening) say('Glass! There must be another way out.', 3); if (game.hint === 0) { game.hint = 1; say(bonded && touch ? 'You’ve landed. Left thumb walks, right thumb looks around.' : 'You’re walking. The longer you stay near Grandpa, the more points you get.', 5); } }
const screenFront = () => V(0, 0, 1).transformDirection(world.screen.matrixWorld);
let carry = null;
function moveFly(dt) {
  const i = input(), fast = fly.traits.has('wings') ? 1.25 : 1; carry = null; fly.free -= dt;
  if (fly.landed) {
    const L = fly.landed, s = L.surface; if (!s.on) { fly.landed = null; fly.vel.set(0, .5, 0); fly.free = .2; return; } const before = fly.pos.clone(), was = L.n.clone(); fly.pos.copy(global(s, L.p)); L.n.copy(dirOut(s, L.ln));
    if (s.object) { const q = new THREE.Quaternion().setFromUnitVectors(was, L.n); if (s === world.fanSurface) { q.setFromAxisAngle(Y, -1.15 * dt); view.frame.premultiply(q); } carry = new THREE.Matrix4().makeTranslation(fly.pos.x, fly.pos.y, fly.pos.z).multiply(new THREE.Matrix4().makeRotationFromQuaternion(q)).multiply(new THREE.Matrix4().makeTranslation(-before.x, -before.y, -before.z)); fly.heading.applyQuaternion(q); }
    fly.rest += dt; const n = fly.up, f = view.fwd.clone().addScaledVector(view.pitch > .6 ? n : view.fwd, 0); f.addScaledVector(n, -f.dot(n)); if (f.lengthSq() < .02) f.set(0, 1, 0).applyQuaternion(view.q).addScaledVector(n, -V(0, 1, 0).applyQuaternion(view.q).dot(n)); f.normalize(); const r = V().crossVectors(f, n), d = f.multiplyScalar(i.y).addScaledVector(r, i.x), amount = d.length(); look.travel.copy(d); fly.speed = amount * .17 * fast;
    if (amount > .05) { d.normalize(); fly.heading.lerp(d, ease(12, dt)); const h = world.closest(fly.pos.clone().addScaledVector(d, fly.speed * dt).addScaledVector(L.n, .0035), .03); if (h) stand(h); }
    fly.up.lerp(fly.landed.n, ease(13, dt)).normalize(); return;
  }
  fly.dash = Math.max(0, fly.dash - dt); fly.rest = 0; const near0 = world.closest(fly.pos, .22), top = (fly.free > -.3 || !near0 || near0.surface === world.fanSurface ? 1.25 : mix(.6, 1.25, near0.distance / .22)) * fast, h1 = helm(), wish = bonded ? V().addScaledVector(view.fwd, h1.go * top) : V().addScaledVector(view.fwd, i.y * top).addScaledVector(view.right, i.x * top * .8); if (fly.dash <= 0) fly.vel.lerp(wish, ease(bonded ? (h1.go ? 9 : 6) : i.x || i.y ? 5 : 3.2, dt)); const step = fly.vel.clone().multiplyScalar(dt), len = step.length(); fly.speed = fly.vel.length();
  if (len > 1e-6) { const d = step.clone().divideScalar(len), h = world.ray(fly.pos, d, len + .006); if (h && fly.free <= 0) { land(h); return; } if (!h) fly.pos.add(step); }
  const scoop = fly.free <= 0 && world.fanSurface.closest(fly.pos, .035); if (scoop) { land(scoop); return; } // the blades come to you
  const near = world.closest(fly.pos, .007); if (near) { const away = fly.pos.clone().sub(near.point); if (fly.free <= 0 && fly.vel.dot(near.normal) <= .15) { land(near); return; } if (away.lengthSq() > 0) fly.pos.addScaledVector(near.normal, .0072 - near.distance); }
  const { W, D, H } = room; fly.pos.x = clamp(fly.pos.x, -W + .006, W - .006); fly.pos.y = clamp(fly.pos.y, .006, H - .006); if (world.open < .9) fly.pos.z = clamp(fly.pos.z, -D + .006, D + .12); else fly.pos.z = Math.max(-D + .006, fly.pos.z);
  fly.up.lerp(V(0, 1, 0).addScaledVector(fly.vel, .09).normalize(), ease(8, dt)).normalize(); const f = view.fwd.clone(); fly.heading.lerp(f, ease(9, dt));
}
const M = new THREE.Matrix4();
function poseFly(dt) {
  const n = fly.up, f = fly.heading.clone().addScaledVector(n, -fly.heading.dot(n)); if (f.lengthSq() < 1e-4) f.copy(view.right).cross(n); f.normalize(); const b = f.clone().negate(), r = V().crossVectors(n, b); look.root.quaternion.setFromRotationMatrix(M.makeBasis(r, n, b)); look.root.position.copy(fly.pos); if (!fly.landed) look.root.position.addScaledVector(n, Math.sin(game.t * 7) * .0006 - .004);
  look.up.copy(n); look.eat += ((fly.food ? 1 : 0) - look.eat) * ease(8, dt); look.rub = fly.landed && !fly.food && fly.rest > 1.6 && Math.sin(game.t * .8) > 0; const s = fly.landed?.surface;
  look.update(dt, { flying: !fly.landed, speed: fly.landed ? fly.speed : 0, carry, ground: p => s ? s.closest(p, .012)?.point ?? p.clone() : p.clone() });
  const g = fly.landed ? { point: fly.pos, normal: fly.landed.n, distance: 0 } : world.ray(fly.pos, V(0, -1, 0), .3); look.shadow.visible = !!g && fly.alive; if (g) { look.shadow.position.copy(g.point).addScaledVector(g.normal, .0006); look.shadow.quaternion.setFromUnitVectors(Y, g.normal); look.shadow.material.opacity = .6 * (1 - g.distance / .3); look.shadow.scale.setScalar(1 + g.distance * 9); }
}
function moveCamera(dt) {
  const k = ease(26, dt), target = fly.landed && fly.alive ? fly.up : Y, q = new THREE.Quaternion(); let bank = 0;
  if (bonded && !fly.landed && fly.alive) { const h = helm(), s = [.75, 1, 1.35][feel], w = (view.swing ?? 0) * ease(11, dt); view.swing = (view.swing ?? 0) - w; view.yaw += w - h.x * 2.7 * s * dt; view.pitch += h.y * 1.9 * s * dt; bank = calm ? 0 : -h.x * .16; } view.lean = mix(view.lean ?? 0, bank, ease(5, dt)); view.yaw += turning.x * k; view.pitch = clamp(view.pitch + turning.y * k, -1.45, 1.45); turning.x *= 1 - k; turning.y *= 1 - k;
  if (view.up.dot(target) < -.96) view.up.applyAxisAngle(view.fwd, .12); const next = view.up.clone().lerp(target, ease(fly.landed ? 6 : 4.2, dt)).normalize(); q.setFromUnitVectors(V(0, 1, 0).applyQuaternion(view.frame), next); view.frame.premultiply(q).normalize(); view.up.copy(next);
  view.q.copy(view.frame).multiply(q.setFromEuler(new THREE.Euler(view.pitch, view.yaw, 0, 'YXZ'))); view.fwd.set(0, 0, -1).applyQuaternion(view.q); view.right.set(1, 0, 0).applyQuaternion(view.q); const up = V(0, 1, 0).applyQuaternion(view.q);
  const want = !fly.alive ? .3 : fly.landed ? .06 : .075 + clamp(fly.speed, 0, 4) * .012, eye = fly.pos.clone().addScaledVector(view.up, fly.landed ? .012 : .006).addScaledVector(up, fly.landed ? .014 : .012), tq = new THREE.Quaternion(), back = V(), low = fly.pos.clone().addScaledVector(view.up, .007), lid = world.ray(low, eye.clone().sub(low).normalize(), low.distanceTo(eye) + .006); if (lid) eye.lerpVectors(low, eye, clamp((lid.distance - .006) / low.distanceTo(eye), 0, 1)); let h, best = -1, lift = 0;
  for (const a of [0, .4, .8, 1.2, 1.5]) { if (view.pitch - a < -1.5) break; back.set(0, 0, 1).applyQuaternion(tq.copy(view.q).multiply(q.setFromAxisAngle(V(1, 0, 0), -a))); const hit = world.ray(eye, back, want + .02); let d = hit ? hit.distance - .012 : want; const me = fly.pos.clone().addScaledVector(view.up, .008), to = eye.clone().addScaledVector(back, Math.max(.02, d)).sub(me), l = to.length(); if (world.ray(me, to.divideScalar(l), l)) d = Math.min(d, .015); if (d > best + .008) { best = d; lift = a; h = hit; } if (d > want * .8) break; } // blocked behind: look over the top instead
  view.lift = mix(view.lift ?? 0, lift, ease(7, dt)); tq.copy(view.q).multiply(q.setFromAxisAngle(V(1, 0, 0), -view.lift)); back.set(0, 0, 1).applyQuaternion(tq); h = world.ray(eye, back, want + .02); view.dist = Math.min(mix(view.dist, want, ease(5, dt)), h ? Math.max(.022, h.distance - .012) : 9);
  camera.position.copy(eye).addScaledVector(back, view.dist); camera.quaternion.copy(tq).multiply(q.setFromAxisAngle(V(0, 0, 1), view.lean)); view.shake = Math.max(0, view.shake - dt * 2.4); if (view.shake) { camera.position.addScaledVector(view.right, Math.sin(game.t * 90) * .006 * view.shake).addScaledVector(up, Math.cos(game.t * 77) * .006 * view.shake); }
  const wide = camera.aspect < 1 ? 82 : 68, fov = wide + (calm ? 0 : clamp(fly.speed - 1.2, 0, 3) * 5) - (1 - game.slow) * (calm ? 0 : 9); view.fov += (fov - view.fov) * ease(7, dt); if (Math.abs(camera.fov - view.fov) > .01) { camera.fov = view.fov; camera.updateProjectionMatrix(); }
}

// ---- Rules
function rules(dt) {
  const head = grandpa.face(), d = fly.pos.distanceTo(head), feet = fly.traits.has('feet') ? 1.5 : 1; let ring = 0; fly.food = false;
  for (const t of TASKS) { const on = t.on?.(); if (on && t.eat) { fly.food = true; fly.energy = Math.min(100, fly.energy + 14 * dt); } if (game.done.has(t.id) || !t.on) continue; if (on) { game.hold[t.id] = (game.hold[t.id] ?? 0) + dt * feet; ring = Math.max(ring, game.hold[t.id] / t.secs); if (game.hold[t.id] >= t.secs) { finish(t.id); ring = 0; } } }
  if (fly.landed && !game.done.has('art')) pictures.forEach((p, i) => { if (game.art.has(i)) return; const v = fly.pos.clone().sub(p.p), x = v.dot(p.side); if (Math.abs(x) < p.w / 2 + .07 && Math.abs(v.y) < p.h / 2 + .07 && v.length() < .6 && v.addScaledVector(p.side, -x).setY(0).length() < .1) { const k = 'art' + i; game.hold[k] = (game.hold[k] ?? 0) + dt * feet; ring = Math.max(ring, game.hold[k] / 1); if (game.hold[k] > 1) { game.art.add(i); sound.notes([74, 77]); if (game.art.size === 3) finish('art'); else say(['', 'A masterpiece. Two to go.', 'Moving. One to go.'][game.art.size], 2.5); } } });
  fly.energy = Math.min(100, fly.energy + dt * (fly.traits.has('heart') ? 22 : 11)); const risk = fly.landed && d < 2 ? (1 - d / 2) * (1 + grandpa.anger / 25) * (fly.traits.has('nerve') ? 2 : 1) : 0; game.close = risk; points(risk * 34 * dt);
  $('ring').style.opacity = ring > 0 ? 1 : 0; if (ring) $('ringfill').setAttribute('stroke-dasharray', `${Math.min(1, ring) * 100} 100`);
}
function strike(h) {
  const broke = world.vases.findIndex(v => !v.broken && v.group.position.clone().add(V(0, .14, 0)).distanceTo(h.p) < .19); if (broke >= 0) { world.breakVase(broke, h.n.clone().negate()); sound.at('vase', world.vases[broke].group, 1.4); grandpa.annoy(12); finish('vase'); }
  if (h.surface?.name === 'screen' || h.p.distanceTo(world.screen.getWorldPosition(V())) < .2) { world.tv.jolt(); sound.at('static', world.screen, .8); }
  if (h.surface?.name === 'grandpa' && !h.slipper && fly.alive) { const d = fly.pos.distanceTo(h.p); if (d > h.r + .012) finish('self'); }
  if (!fly.alive) return; const v = fly.pos.clone().sub(h.p), out = Math.abs(v.dot(h.n)), side = v.addScaledVector(h.n, -v.dot(h.n)).length();
  if (side < h.r && out < .035) splat(h); else if ((h.near && h.surface) || fly.pos.distanceTo(h.p) < .4) { game.stats.near++; const n = Math.round((250 + grandpa.anger * 5) * (fly.traits.has('nerve') ? 2 : 1) / 10) * 10; points(n); fly.energy = Math.min(100, fly.energy + 35); grandpa.annoy(5); if (!game.done.has('vase') || broke < 0) big('Missed me!', `+${n}`); view.shake = calm ? 0 : .35; buzzPhone(25); }
}
const MOOD = [[0, 'Grandpa is dozing'], [14, 'Grandpa hears something'], [27, 'Grandpa has the swatter'], [58, 'Grandpa is up'], [82, 'Grandpa is furious']];
let hudAt = 0; const proj = V();
function hud(now) {
  const a = grandpa.attack, hot = a && a.near !== false && fly.pos.distanceTo(a.p) < .35 ? clamp(a.t / a.wind, 0, 1) : grandpa.slipper.on && !grandpa.slipper.done && fly.pos.distanceTo(grandpa.slipper.to) < .3 ? clamp(grandpa.slipper.t / .75, 0, 1) : 0; $('danger').style.opacity = hot * hot * .8; $('go2').classList.toggle('now', hot > .3); $('golabel').textContent = fly.landed ? 'Fly!' : 'Dash';
  const show = (e, p) => { if (!p) { e.style.display = 'none'; return; } const p2 = !$('list').hidden; proj.copy(p).project(camera); const vis = proj.z < 1 && Math.abs(proj.x) < 1 && proj.y < .74 && proj.y > -1 && !(p2 && proj.x > 0) && p.distanceTo(fly.pos) > .22; e.style.display = vis ? '' : 'none'; if (vis) { e.style.transform = `translate(${(proj.x + 1) / 2 * innerWidth}px,${(1 - proj.y) / 2 * innerHeight}px)`; e.firstChild.style.opacity = Math.hypot(proj.x * camera.aspect, proj.y) < .55 || !$('list').hidden ? 1 : 0; } };
  for (const t of TASKS) if (!game.done.has(t.id)) show(t.mark, t.at()); show(exit, world.opening ? at(0, -room.D, 1.25) : null);
  if (now - hudAt < 90) return; hudAt = now; const h = world.hour, m = Math.floor(h % 1 * 60 / 5) * 5, hh = Math.floor(h); $('clock').textContent = `${(hh + 11) % 12 + 1}:${String(m).padStart(2, '0')} ${hh < 12 ? 'am' : 'pm'}`; $('score').textContent = Math.round(game.score).toLocaleString('en'); $('anger').style.transform = `scaleX(${grandpa.anger / 100})`; $('anger').style.background = `hsl(${mix(44, 2, clamp(grandpa.anger / 75, 0, 1))} 82% 54%)`; $('temper').textContent = grandpa.state === 'sit' && grandpa.anger >= 58 ? 'Grandpa is getting up' : [...MOOD].reverse().find(q => grandpa.anger >= q[0])[1]; $('energy').setAttribute('stroke-dasharray', `${fly.energy} 100`); if (game.sayUntil < game.t || !$('list').hidden) $('say').style.opacity = 0;
}
function hints() { if (fly.landed?.surface.name === 'screen' && grandpa.state !== 'sit' && !game.done.has('show') && game.sayUntil < game.t) say('He’s not watching. Let him sit down first.', 3); for (const e of grandpa.events.splice(0)) { if (e === 'windup' && game.hint < 3 && fly.pos.distanceTo(grandpa.attack.p) < .3) { game.hint = 3; say(touch ? 'He’s swinging! Tap the button to get away.' : 'He’s swinging! Press Space to get away.', 3); } if (e === 'slipper') say('Incoming slipper!', 2); if (e === 'rise' && !game.rose) { game.rose = true; say('He’s getting up. Stay away from him and he’ll calm down.', 5); } if (e === 'tired') say('He’s running out of puff. He’ll sit down soon.', 4); if (e === 'armed' && !game.armed) { game.armed = true; say('He found the swatter.', 3); } } if (game.hint === 1 && fly.rest > 5) { game.hint = 2; say(touch ? 'Tap the button to take off. In the air it’s a dash.' : 'Space takes off. In the air it’s a dash.', 5); } }

// ---- Every frame
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); } addEventListener('resize', resize); resize();
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); fail('The phone ran out of graphics memory. Close other tabs and reload the page.'); });
let last = performance.now(), frames = 0, since = last, slowFor = 0, tick = 0;
function frame(now) {
  const real = clamp((now - last) / 1000, 0, .05); last = now; if (game.mode !== 'pause') step(real, now); renderer.shadowMap.needsUpdate = world.sun.visible && tick++ % 2 === 0; renderer.render(scene, camera);
  frames++; if (now - since > 1000) { const fps = frames * 1000 / (now - since); game.fps = fps; frames = 0; since = now; slowFor = game.mode === 'play' && fps < 45 ? slowFor + 1 : 0; if (slowFor >= 3 && ratio > .8) { ratio = Math.max(.8, ratio - .25); renderer.setPixelRatio(ratio); resize(); slowFor = 0; } }
}
function step(real, now) {
  const playing = game.mode === 'play', a = grandpa.attack, held = playing && ((a?.locked && a.near && !a.done && fly.pos.distanceTo(a.p) < .5) || (grandpa.slipper.on && !grandpa.slipper.done && grandpa.slipper.t > .72 && fly.pos.distanceTo(grandpa.slipper.to) < .3)); const goal = held ? (!a?.locked ? .45 : fly.traits.has('eyes') ? .17 : mix(.27, .5, grandpa.anger / 100)) : game.mode === 'splat' ? .35 : 1; game.slow += (goal - game.slow) * ease(held ? 30 : 9, real);
  const dt = real * game.slow, mine = real * mix(game.slow, 1, .25); game.t += dt;
  if (playing) { game.day += dt / game.dayLength; if (game.day >= 1) { end('night'); return; } } world.setDay(game.mode === 'title' ? .66 : game.day); if (world.opening) world.open = Math.min(1, world.open + dt / 1.6); world.update(game.t, dt);
  const hit = grandpa.update(game.t, dt, fly);
  if (playing) { moveFly(mine); rules(dt); hints(); } if (hit) { if (hit.slipper || playing) strike(hit); } if (playing && fly.pos.z > room.D + .3) { end('free'); }
  if (game.mode === 'title' || game.mode === 'end') tour(game.t); else moveCamera(real); if (look.root.visible) poseFly(mine); if (playing || game.mode === 'splat') hud(now); else $('danger').style.opacity = 0; if (game.mode === 'splat' && now - game.splatAt > 1900) choose();
  const flying = playing && !fly.landed; sound.buzz(flying ? .55 + clamp(fly.speed, 0, 3) * .14 : 0, .82 + clamp(fly.speed, 0, 4) * .13, mix(.45, 1, game.slow)); sound.listen(camera, world.screen, world.sash.children[0]); const night = clamp((game.day - .78) * 6, 0, 1), tense = clamp((grandpa.anger - 24) / 40, 0, 1), m = playing ? 1 : .6; sound.level('music_calm', .3 * m, mix(.8, 1, game.slow)); sound.level('music_tense', .34 * tense * m, mix(.8, 1, game.slow)); sound.level('birds', .3 * (1 - night)); sound.level('crickets', .22 * night); sound.level('tv', .5); sound.level('tick', .25); sound.level('munch', fly.food && playing ? .5 : 0);
}
/** The title: a slow drift past the cake, with the room behind it. */
function tour(t) {
  if (game.mode === 'title') { fly.landed = null; const top = V(cakeAt.x + .055, cakeAt.y + .2, cakeAt.z + .045); game.perch ??= (() => { const h = world.ray(top, V(0, -1, 0), .4); stand(h); fly.up.copy(h.normal); look.settle(); return fly.landed; })(); fly.landed = game.perch; fly.pos.copy(game.perch.p); fly.heading.set(.35, 0, 1); fly.speed = 0; fly.food = Math.sin(t * .6) > .2; fly.rest = 3; }
  const title = game.mode === 'title', wide = camera.aspect > 1, a = title ? .75 + (calm ? 0 : Math.sin(t * .11) * .25) : t * .05, c = title ? fly.pos : V(-.4, .9, 0), r = title ? (wide ? .075 : .085) : 2.1;
  camera.position.set(c.x + Math.sin(a) * r, c.y + (title ? .024 : .9), c.z + Math.cos(a) * r); const aim = c.clone(); if (title) { const side = V(Math.cos(a), 0, -Math.sin(a)); aim.addScaledVector(side, wide ? -.034 : -.002); aim.y += wide ? -.004 : -.03; } camera.lookAt(aim); const fov = wide ? 52 : 66; if (camera.fov !== fov) { camera.fov = view.fov = fov; camera.updateProjectionMatrix(); }
}
world.setDay(.66); world.update(0, 0); step(.016, 0); renderer.compile(scene, camera); renderer.setAnimationLoop(frame); files.forEach((_, k) => { if (k.endsWith('webp')) files.delete(k); });
$('play').disabled = false; $('play').firstElementChild.remove(); $('play').textContent = 'Hatch'; Object.assign(game, { ready: true, fly, view, world, grandpa, camera, renderer, look, act, step, begin, helm, isBonded: () => bonded, setBonded: b => { bonded = b; }, hatch, splat, finish, end, moveInput: move, sound, TASKS, V }); window.game = game;
