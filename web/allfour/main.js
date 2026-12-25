// Puts it together: camera, controls, screen, and the loop.
import { THREE, V, G, clamp, mix, rnd, damp } from './core.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildWorld, stepWorld, resetGround, ground, waterH, nextTime, sky } from './world.js';
import { buildFx, stepFx, startSound, stepSound, sound, snd, particleCount } from './fx.js';
import { bodies, buildBodies, populate, stepBodies } from './bodies.js';
import { foes, buildFoes, stepFoes, army, summonBoss, boss } from './foes.js';
import { me, COL, buildPlayer, stepPlayer, setElement, startRide, endRide, jump } from './player.js';
import { buildPowers, stepPowers, findAim, press, release, setHeld, unleash, MOVES, cool, aim, resetPowers } from './powers.js';

const $ = id => document.getElementById(id), touch = matchMedia('(pointer: coarse)').matches;
const gl = new THREE.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance' }); gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = .92;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, .1, 1400); G.cam = camera; const cam = { cam: camera, yaw: Math.PI, pitch: -.06, d: 6.2 };
buildWorld(scene); buildFx(scene); buildBodies(scene); buildFoes(scene); populate(); buildPlayer(scene); buildPowers(scene); me.p.y = ground(0, 48);
const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: touch ? 2 : 4 }), comp = new EffectComposer(gl, rt), bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .34, .5, 1.1); comp.addPass(new RenderPass(scene, camera)); comp.addPass(bloom); comp.addPass(new OutputPass());
let ratio = Math.min(devicePixelRatio, touch ? 1.5 : 1.75); function size() { const w = innerWidth, h = innerHeight; gl.setPixelRatio(ratio); gl.setSize(w, h, false); comp.setPixelRatio(ratio); comp.setSize(w, h); bloom.resolution.set(w / 2, h / 2); camera.aspect = w / h; camera.updateProjectionMatrix(); } addEventListener('resize', size); size();

// ---- Discoveries
const FEATS = { firenado: ['Fire tornado', 'Send flame into a tornado'], blizzard: ['Blizzard', 'Freeze a tornado'], storm: ['Lightning storm', 'Strike a tornado with lightning'], spout: ['Waterspout', 'Feed water to a tornado'], volcano: ['New mountain', 'Raise a volcano'], obsidian: ['Black glass', 'Cool lava with water'], lava: ['Kiln fired', 'Lose a soldier to lava'], tsunami: ['High tide', 'Call a tsunami'], wave: ['Wave rider', 'Ride the tsunami inland'], swept: ['Washed out', 'Sweep away 10 soldiers with one wave'], comet: ['Falling star', 'Bring down a comet'], hurricane: ['Eye of it', 'Call a hurricane'], chain: ['Chain reaction', 'Lightning through 5 soldiers'], iceshatter: ['Cold snap', 'Shatter a frozen soldier'], boulder: ['House sized', 'Throw a full-size boulder'], sky: ['Thin air', 'Climb 60 metres up'], demolish: ['Open plan', 'Collapse a building'], cabbage: ['Not the cabbages', 'Upset the trader’s cart'], army: ['Potter’s despair', 'Break 25 soldiers'], colossus: ['Colossus down', 'Topple the Colossus'], all: ['All four', 'Unleash every element at once'] };
let done = new Set(); try { done = new Set(JSON.parse(localStorage.allfour || '[]')); } catch { }
const list = () => { $('feats').replaceChildren(...Object.entries(FEATS).map(([k, [a, b]]) => { const li = document.createElement('li'); li.className = done.has(k) ? 'done' : ''; const s = document.createElement('b'); s.textContent = a; li.append(s, b); return li; })); $('count').textContent = `${done.size} of ${Object.keys(FEATS).length}`; };
let st = 0; G.say = (t, sub = '') => { $('say').textContent = t; $('sub').textContent = sub; $('toast').classList.add('on'); clearTimeout(st); st = setTimeout(() => $('toast').classList.remove('on'), 2100); };
G.feat = k => { if (done.has(k) || G.paused) return; done.add(k); try { localStorage.allfour = JSON.stringify([...done]); } catch { } list(); sound('feat'); setTimeout(() => G.say(FEATS[k][0], `Discovery ${done.size} of ${Object.keys(FEATS).length}`), 350); }; list();

// ---- Controls
const I = { x: 0, y: 0, jump: false }, keys = {}; const strike = $('strike'), raise = $('raise'), ride = $('ride'), mega = $('mega'), hop = $('jump'), four = $('four');
function pickEl(i) { if (me.ride) endRide(); setHeld(false); G.el = i; setElement(i); document.body.style.setProperty('--el', COL[i].c); document.querySelectorAll('#els button').forEach((b, k) => b.setAttribute('aria-pressed', k === i)); [strike, raise, ride, mega].forEach((b, k) => b.firstElementChild.textContent = MOVES[i][k]); if (!G.paused) sound('drum', .35); }
document.querySelectorAll('#els button').forEach((b, i) => b.addEventListener('pointerdown', e => { e.preventDefault(); pickEl(i); }));
const turn = (dx, dy) => { const k = touch ? .0062 : .0034; cam.yaw -= dx * k; cam.pitch = clamp(cam.pitch - dy * k * .8, -1.15, .95); };
const down = { strike: () => press('strike'), raise: () => press('raise'), ride: startRide, mega: () => press('mega'), jump: () => { I.jump = true; jump(); }, four: unleash }, upk = { strike: () => release('strike'), raise: () => release('raise'), ride: endRide, jump: () => I.jump = false };
for (const b of [strike, raise, ride, mega, hop, four]) { let last = null, id = null; b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (id !== null) return; id = e.pointerId; try { b.setPointerCapture(id); } catch { } last = e; b.classList.add('down'); down[b.id](); }); b.addEventListener('pointermove', e => { if (e.pointerId !== id) return; turn(e.clientX - last.clientX, e.clientY - last.clientY); last = e; }); const end = e => { if (e.pointerId !== id) return; id = null; b.classList.remove('down'); upk[b.id]?.(); }; b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end); }
let stick = null, lookId = null, lx = 0, ly = 0; const view = $('view');
view.addEventListener('pointerdown', e => { if (G.paused) return; $('toys').hidden = true; if (e.pointerType === 'mouse') { view.requestPointerLock?.()?.catch?.(() => { }); if (document.pointerLockElement === view) press(e.button === 2 ? 'raise' : 'strike'); else { lookId = e.pointerId; lx = e.clientX; ly = e.clientY; } return; } if (!stick && e.clientX < innerWidth * .46) { stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; const s = $('stick'); s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; s.classList.add('on'); } else if (lookId === null) { lookId = e.pointerId; lx = e.clientX; ly = e.clientY; } });
addEventListener('pointermove', e => { if (document.pointerLockElement === view) { turn(e.movementX, e.movementY); return; } if (stick && e.pointerId === stick.id) { let x = (e.clientX - stick.x) / 48, y = (e.clientY - stick.y) / 48; const L = Math.hypot(x, y); if (L > 1) { x /= L; y /= L; } I.x = x; I.y = -y; $('stick').firstElementChild.style.transform = `translate(${x * 34}px,${y * 34}px)`; } else if (e.pointerId === lookId) { turn(e.clientX - lx, e.clientY - ly); lx = e.clientX; ly = e.clientY; } });
const lift = e => { if (e.pointerType === 'mouse' && document.pointerLockElement === view) release(e.button === 2 ? 'raise' : 'strike'); if (stick && e.pointerId === stick.id) { stick = null; I.x = I.y = 0; $('stick').classList.remove('on'); $('stick').firstElementChild.style.transform = ''; } if (e.pointerId === lookId) lookId = null; }; addEventListener('pointerup', lift); addEventListener('pointercancel', lift); addEventListener('contextmenu', e => e.preventDefault());
const km = { KeyF: 'strike', KeyE: 'raise', ShiftLeft: 'ride', KeyQ: 'mega', Space: 'jump', KeyR: 'four' };
addEventListener('keydown', e => { if (G.paused || e.repeat && !km[e.code]) return; const moving = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']; if (moving.includes(e.code)) { keys[e.code] = 1; e.preventDefault(); wasd(); } if (km[e.code]) { e.preventDefault(); if (!e.repeat) down[km[e.code]](); } const n = +e.key; if (n >= 1 && n <= 4) pickEl(n - 1); if (e.code === 'KeyT') { document.exitPointerLock?.(); toys(); } });
addEventListener('keyup', e => { if (keys[e.code]) { delete keys[e.code]; wasd(); } if (km[e.code]) upk[km[e.code]]?.(); }); addEventListener('blur', () => { for (const k in keys) delete keys[k]; wasd(); setHeld(false); if (me.ride) endRide(); I.jump = false; });
function wasd() { I.x = (keys.KeyD || keys.ArrowRight || 0) - (keys.KeyA || keys.ArrowLeft || 0); I.y = (keys.KeyW || keys.ArrowUp || 0) - (keys.KeyS || keys.ArrowDown || 0); }

// ---- Toys menu
const toys = () => { $('toys').hidden = !$('toys').hidden; }; $('menu').addEventListener('click', toys);
function rebuild() { resetPowers(); resetGround(); populate(); cab = false; foes.length = 0; if (boss.on) { boss.on = false; boss.g.visible = false; } me.p.y = Math.max(me.p.y, ground(me.p.x, me.p.z) + .1); G.say('The island is whole again'); }
$('army').onclick = () => { army(24, me.p); toys(); G.say('Clay army'); }; $('boss').onclick = () => { summonBoss(me.p); toys(); }; $('reset').onclick = () => { rebuild(); toys(); }; $('time').onclick = () => G.say(nextTime()); $('mute').onclick = e => { snd.on = !snd.on; e.currentTarget.textContent = snd.on ? 'Sound off' : 'Sound on'; };
$('go').onclick = () => { startSound(); G.paused = false; $('start').classList.add('gone'); setTimeout(() => $('start').hidden = true, 700); $('hud').hidden = false; army(14, V(0, 0, 32)); hint(0); if (!touch) view.focus(); };
const hints = touch ? ['Left thumb moves. Drag the right side to look.', 'Hold Boulder to grow it, let go to throw.', 'Swap elements at the bottom, then mix them. Try flame on a tornado.', 'Toys, top right: clay armies, the Colossus, night.'] : ['Click to capture the mouse. WASD moves, click strikes, right-click raises.', 'Hold strike to grow a boulder. Shift rides, Q is the big one.', 'Keys 1 to 4 swap elements. Mix them: try flame on a tornado.', 'T opens Toys: clay armies, the Colossus, night.'];
function hint(i) { const h = $('hint'); if (i >= hints.length) { h.classList.remove('on'); return; } h.textContent = hints[i]; h.classList.add('on'); setTimeout(() => hint(i + 1), 5500); }
pickEl(0);

// ---- Loop
let lastT = 0, cab = false, slowF = 0, frames = 0, acc = 0, fs = 0, hy = 0; const look = V(), want = V(), tmp = V();
function camStep(dt) {
  if (G.paused) { const a = Math.PI + Math.sin(performance.now() / 9000) * .35; look.set(0, 6, 0); camera.position.set(Math.sin(a) * -7 + 3, 6.4, 55); camera.lookAt(-Math.sin(a) * 9, 9, 0); if (innerWidth < innerHeight) camera.fov = 72; camera.updateProjectionMatrix(); return; }
  const por = innerHeight > innerWidth, sp = me.v.length(), D = (por ? 7.4 : 6) + (me.ride ? 1.8 : 0) + (G.unbound > 0 ? 3 : 0); cam.d = damp(cam.d, D, 3, dt); hy = Math.abs(hy - me.p.y) > 6 ? me.p.y : damp(hy, me.p.y, 14, dt); const cp = Math.cos(cam.pitch), f = V(Math.sin(cam.yaw) * cp, Math.sin(cam.pitch), Math.cos(cam.yaw) * cp), r = V(-Math.cos(cam.yaw), 0, Math.sin(cam.yaw)); look.set(me.p.x, hy + 1.95, me.p.z).addScaledVector(r, por ? .35 : .85);
  let d = cam.d; for (let s = .6; s <= d; s += .35) { tmp.copy(look).addScaledVector(f, -s); if (tmp.y < Math.max(ground(tmp.x, tmp.z), Math.min(waterH(tmp.x, tmp.z), look.y - .5)) + .35) { d = Math.max(.9, s - .35); break; } } camera.position.copy(look).addScaledVector(f, -d); const m = Math.max(ground(camera.position.x, camera.position.z), waterH(camera.position.x, camera.position.z)) + .3; if (camera.position.y < m) camera.position.y = m; G.shake = Math.min(2, G.shake) * Math.exp(-dt * 3.2); const k = G.shake * .32, t = performance.now() / 1000; camera.position.x += Math.sin(t * 61) * k; camera.position.y += Math.sin(t * 73 + 1) * k; camera.lookAt(tmp.copy(camera.position).add(f)); camera.rotation.z += Math.sin(t * 53) * k * .05; const fov = (por ? 70 : 60) + clamp((sp - 9) / 20) * 13; camera.fov = damp(camera.fov, fov, 4, dt); camera.updateProjectionMatrix();
}
export function step(dt) {
  G.slowmo = Math.max(0, (G.slowmo || 0) - dt); G.slow = damp(G.slow, G.slowmo > 0 ? .28 : 1, 9, dt); const d = dt * G.slow; G.dt = d; G.t += d;
  if (!G.paused) { findAim(cam); stepPowers(d); stepPlayer(d, I, cam); const n = d > .021 ? 2 : 1; for (let i = 0; i < n; i++) stepBodies(d / n); stepFoes(d, me); if (!cab && bodies.some(b => b.cabbage && b.st === 1)) { cab = true; G.feat('cabbage'); } } else stepPlayer(d, { x: 0, y: 0 }, cam);
  camStep(dt); stepWorld(d, scene, me.p); stepFx(d, camera); stepSound(dt);
  if (++frames % 6 === 0) { four.style.setProperty('--p', G.unbound > 0 ? G.unbound / 20 : G.power); four.classList.toggle('ready', G.power >= 1 && G.unbound <= 0); mega.style.setProperty('--p', 1 - cool[G.el] / 9); mega.classList.toggle('wait', cool[G.el] > 0); $('bar').hidden = !boss.on; if (boss.on) $('bar').firstElementChild.style.transform = `scaleX(${boss.hp / 100})`; }
}
const auto = !new URLSearchParams(location.search).has('test');
function loop(t) { requestAnimationFrame(loop); const raw = Math.min(.2, (t - lastT) / 1000 || .016); lastT = t; if (document.hidden) return; step(Math.min(raw, 1 / 24)); comp.render(raw);
  acc += raw; if (++fs >= 50) { const f = fs / acc; if (f < 40 && ratio > .7) { ratio = Math.max(.7, ratio * .85); size(); } else if (f < 33 && bloom.enabled && ratio <= .75) bloom.enabled = false; fs = acc = 0; } }
if (auto) requestAnimationFrame(loop); else window.T = { G, me, cam, foes, boss, bodies, step, render: () => comp.render(.016), press, release, pickEl, aim, startRide, endRide, jump, unleash, army, summonBoss, nextTime, I, THREE, V, ground, particleCount, gl, camera };
$('go').disabled = false; $('go').textContent = 'Start bending';
