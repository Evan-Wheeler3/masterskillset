// Puts it together: camera, controls, screen, and the loop.
import { ctx, THREE, V, G, PHONE, clamp, mix, rnd, damp, angDiff } from './core.js';
import { Post } from './post.js';
import { buildWorld, stepWorld, resetGround, place, ARENAS, snapLook, ground, waterH, nextTime, sky, grassAmount, uniforms } from './world.js';
import { bolt, buildFx, stepFx, startSound, stepSound, sound, snd, particleCount, fxq, puff, shock } from './fx.js';
import { bodies, buildBodies, populate, stepBodies, show, ISLES } from './bodies.js';
import { foes, buildFoes, stepFoes, army, summonBoss, boss } from './foes.js';
import { me, rig, act, COL, buildPlayer, stepPlayer, setElement, startRide, endRide, jump } from './player.js';
import { buildStyles, stopStyles } from './styles.js';
import { D, op, tally, roll, ROLL, STYLES, buildDuel, startDuel, endDuel, stepDuel, rematch, wanted, asRival, doit, duelPress, duelRelease, drop, swing } from './duel.js';
import { net, web, seek, stop } from './net.js';
import { guest, url, forget, code, enter, clean } from './link.js';
import { load, models, Crowd } from './skins.js';
import { siege, stepModes } from './modes.js';
import { buildMoves, stepMoves, stopMoves, skill, SKILLS, wait, waitP } from './moves.js';
import { buildPowers, stepPowers, findAim, windup, raiseP, press, release, setHeld, unleash, MOVES, cool, tornado, aim, resetPowers } from './powers.js';
import { loadMoves, clipLen } from './rig.js';
import { buildVfx, stepVfx, clearVfx, HUE, KIND, blob, halo, jet, ring } from './vfx.js';
import { EL, MOVE, POWER, JUMP, DODGE, ALL4, icon } from './icons.js';

const $ = id => document.getElementById(id), touch = matchMedia('(pointer: coarse)').matches;
const gl = new THREE.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance' }); gl.shadowMap.enabled = true; gl.shadowMap.type = PHONE ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; gl.shadowMap.autoUpdate = false; gl.info.autoReset = false;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, .1, 1400); G.cam = camera; const cam = { cam: camera, yaw: Math.PI, pitch: -.06, d: 6.2 };
await Promise.all([loadMoves(), load('warrior', 'warrior'), load('raider', 'rogue'), load('whale'), load('manta')]); buildWorld(scene); buildFx(scene); buildVfx(scene); buildBodies(scene); buildFoes(scene); populate(); buildPlayer(scene); buildPowers(scene); buildStyles(scene); buildMoves(scene); buildDuel(scene); me.p.set(0, ground(0, 0), 0);
rig.swing = swing(rig, () => G.el); const post = new Post(gl, PHONE ? 2 : 4);
// Quality steps down until the game holds its frame rate. If a step makes no difference (a phone in Low Power Mode
// is capped at 30), it goes back up and stays there.
const TIERS = PHONE ? [[1.5, 1, .62], [1.25, .8, .55], [1.05, .6, .48], [.85, .4, .4], [.7, .25, .32]] : [[1.75, 1, 1], [1.4, .8, .85], [1.1, .6, .7], [.85, .4, .55]]; let tier = 0, ratio = 1;
function setTier(t) { tier = t; ratio = Math.min(devicePixelRatio, TIERS[t][0]); grassAmount(TIERS[t][1]); fxq.k = TIERS[t][2]; size(); }
function size() { const w = innerWidth, h = innerHeight; gl.setPixelRatio(ratio); gl.setSize(w, h, false); post.size(w, h, ratio); camera.aspect = w / h; camera.updateProjectionMatrix(); } addEventListener('resize', size); setTier(0);

// ---- Discoveries
const FEATS = { reflect: ['Return to sender', 'Strike as an attack reaches you'], master: ['First win', 'Win a duel'], siege: ['Unbroken', 'Reach wave 10 of the siege'], spirits: ['Lightkeeper', 'Find all 12 spirit lights'], firenado: ['Fire tornado', 'Send flame into a tornado'], blizzard: ['Blizzard', 'Freeze a tornado'], storm: ['Lightning storm', 'Strike a tornado with lightning'], spout: ['Waterspout', 'Feed water to a tornado'], volcano: ['New mountain', 'Raise a volcano'], obsidian: ['Black glass', 'Cool lava with water'], lava: ['Kiln fired', 'Lose a soldier to lava'], tsunami: ['High tide', 'Call a tsunami'], wave: ['Wave rider', 'Ride the tsunami inland'], swept: ['Washed out', 'Sweep away 10 soldiers with one wave'], comet: ['Falling star', 'Bring down a comet'], hurricane: ['Eye of it', 'Call a hurricane'], chain: ['Chain reaction', 'Lightning through 5 soldiers'], iceshatter: ['Cold snap', 'Shatter a frozen soldier'], boulder: ['House sized', 'Throw a full-size boulder'], sky: ['Thin air', 'Climb 60 metres up'], demolish: ['Open plan', 'Collapse a building'], cabbage: ['Not the cabbages', 'Upset the trader’s cart'], army: ['Potter’s despair', 'Break 25 soldiers'], colossus: ['Colossus down', 'Topple the Colossus'], all: ['All four', 'Unleash every element at once'] };
let done = new Set(); try { done = new Set(JSON.parse(localStorage.allfour || '[]').filter(k => FEATS[k])); } catch { }
const list = () => { $('feats').replaceChildren(...Object.entries(FEATS).map(([k, [a, b]]) => { const li = document.createElement('li'); li.className = done.has(k) ? 'done' : ''; const s = document.createElement('b'); s.textContent = a; li.append(s, b); return li; })); $('count').textContent = `${done.size} of ${Object.keys(FEATS).length}`; };
// Names of combinations are worth reading on the island, not in the middle of a duel
G.note = t => { if (!D.on) G.say(t); };
let st = 0; G.say = (t, sub = '', ms = 2100) => { $('say').textContent = t; $('sub').textContent = sub; $('toast').classList.add('on'); clearTimeout(st); st = setTimeout(() => $('toast').classList.remove('on'), ms); };
G.feat = k => { if (done.has(k) || G.paused || ctx.who) return; done.add(k); try { localStorage.allfour = JSON.stringify([...done]); } catch { } list(); if (D.on) return; sound('feat'); setTimeout(() => G.say(FEATS[k][0], `Discovery ${done.size} of ${Object.keys(FEATS).length}`), 350); }; list();

// ---- Controls. In a duel every move goes through duel.js, which also tells the other phone.
const push = k => D.on ? duelPress(k) : k === 'four' ? windup(k, unleash) : k === 'mega' ? windup(k, () => press('mega')) : press(k), pull = k => D.on ? duelRelease(k) : release(k), use = i => D.on ? doit(i) : skill(i), letGo = () => D.on ? drop() : setHeld(false);
const I = { x: 0, y: 0, jump: false }, keys = {}; const strike = $('strike'), raise = $('raise'), ride = $('ride'), mega = $('mega'), hop = $('jump'), dodgeB = $('dodge');
/** The biggest button is the element's giant move, until the charge is full: then it is All four. */
const full = () => G.power >= 2 && G.unbound <= 0, top4 = () => { const f = full(); icon(mega, f ? ALL4 : MOVE[G.el][3], f ? 'All four' : MOVES[G.el][3]); mega.classList.toggle('ready', f); mega.classList.toggle('full', !f && G.power >= 1 && G.unbound <= 0); };
icon(hop, JUMP, 'Jump'); icon(dodgeB, DODGE, 'Dodge roll'); const els = STYLES.map((c, i) => { const b = document.createElement('button'); b.style.setProperty('--c', c.c); icon(b, EL[i], c.n); $('els').append(b); return b; });
/** Picks an element. */
function pickEl(i) { if (me.ride) endRide(); letGo(); G.el = i; G.adv = false; const C = COL[i]; setElement(i, false); document.body.style.setProperty('--el', C.c); els.forEach((b, k) => b.setAttribute('aria-pressed', k === i)); [strike, raise, ride].forEach((b, k) => icon(b, MOVE[i][k], MOVES[i][k])); pills.forEach((b, k) => icon(b, POWER[i][k], SKILLS[i][k][0])); top4(); if (!G.paused) { sound('drum', .35); shock(V(me.p.x, me.p.y + 1, me.p.z), 2, new THREE.Color(C.c).toArray(), .3); } }
const pills = ['s0', 's1', 's2'].map($); pills.forEach((b, i) => { b.addEventListener('pointerdown', e => { e.preventDefault(); soon(() => use(i)); b.classList.add('down'); setTimeout(() => b.classList.remove('down'), 140); }); });
els.forEach((b, i) => b.addEventListener('pointerdown', e => { e.preventDefault(); pickEl(i); }));
const turn = (dx, dy) => { const k = touch ? .0062 : .0034; cam.yaw -= dx * k; cam.pitch = clamp(cam.pitch - dy * k * .8, -1.15, .95); };
/** Rolls the way the stick points, as seen from the camera. */
const evade = () => { const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw); return roll(s * I.y - c * I.x, c * I.y + s * I.x); };
// A press that comes a moment too early is kept and used as soon as it can be. Holding strike keeps attacking.
let early = null, hold1 = false, heldT = 0; const soon = f => { if (f() || !D.on) return true; early = { f, t: .4 }; return false; };
const tap = () => { if (!push('strike')) return false; heldT = 0; return true; };
function hands(dt) {
  if (D.phase !== 'fight') { early = null; return; } if (early) { if (early.f()) early = null; else if ((early.t -= dt) <= 0) early = null; }
  if (me.hs) { heldT += dt; if (!hold1 && heldT > .1 || G.el === 0 && heldT > 1.05) pull('strike'); } else if (hold1 && !early && !G.chg && me.stun <= 0 && me.sta > .45) tap();
}
const down = { strike: () => { hold1 = true; if (D.on) soon(tap); else push('strike'); }, raise: () => push('raise'), ride: startRide, mega: () => push(full() ? 'four' : 'mega'), dodge: () => soon(evade), jump: () => { I.jump = true; jump(); } }, upk = { strike: () => { hold1 = false; if (!D.on || heldT > .1) pull('strike'); }, raise: () => pull('raise'), ride: endRide, jump: () => I.jump = false };
for (const b of [strike, raise, ride, mega, hop, dodgeB]) { let last = null, id = null, far = 0; b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (id !== null) return; id = e.pointerId; try { b.setPointerCapture(id); } catch { } last = e; far = 0; b.classList.add('down'); down[b.id](); }); b.addEventListener('pointermove', e => { if (e.pointerId !== id) return; far += Math.hypot(e.clientX - last.clientX, e.clientY - last.clientY); if (far > 16 && !D.on) turn(e.clientX - last.clientX, e.clientY - last.clientY); last = e; }); const end = e => { if (e.pointerId !== id) return; id = null; b.classList.remove('down'); upk[b.id]?.(); }; b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end); }
let stick = null, lookId = null, lx = 0, ly = 0; const view = $('view');
view.addEventListener('pointerdown', e => { if (G.paused) return; $('toys').hidden = true; if (e.pointerType === 'mouse') { view.requestPointerLock?.()?.catch?.(() => { }); if (document.pointerLockElement === view) down[e.button === 2 ? 'raise' : 'strike'](); else { lookId = e.pointerId; lx = e.clientX; ly = e.clientY; } return; } if (!stick && e.clientX < innerWidth * .46) { stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; const s = $('stick'); s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; s.classList.add('on'); } else if (lookId === null) { lookId = e.pointerId; lx = e.clientX; ly = e.clientY; } });
addEventListener('pointermove', e => { if (document.pointerLockElement === view) { turn(e.movementX, e.movementY); return; } if (stick && e.pointerId === stick.id) { let x = (e.clientX - stick.x) / 48, y = (e.clientY - stick.y) / 48; const L = Math.hypot(x, y); if (L > 1) { x /= L; y /= L; } else if (L < .1) x = y = 0; I.x = x; I.y = -y; $('stick').firstElementChild.style.transform = `translate(${x * 34}px,${y * 34}px)`; } else if (e.pointerId === lookId) { turn(e.clientX - lx, e.clientY - ly); lx = e.clientX; ly = e.clientY; } });
const noStick = () => { stick = null; I.x = I.y = 0; const s = $('stick'); s.classList.remove('on'); s.style.left = s.style.top = s.firstElementChild.style.transform = ''; };
// Stops the phone's own long-press and double-tap behaviour while playing
for (const q of [view, $('pad'), $('els')]) q.addEventListener('touchstart', e => { if (!G.paused) e.preventDefault(); }, { passive: false });
const lift = e => { if (e.pointerType === 'mouse' && document.pointerLockElement === view) upk[e.button === 2 ? 'raise' : 'strike'](); if (stick && e.pointerId === stick.id) { noStick(); } if (e.pointerId === lookId) lookId = null; }; addEventListener('pointerup', lift); addEventListener('pointercancel', lift); addEventListener('contextmenu', e => e.preventDefault());
const km = { KeyF: 'strike', KeyE: 'raise', ShiftLeft: 'ride', KeyQ: 'mega', KeyV: 'dodge', AltLeft: 'dodge', Space: 'jump', KeyR: 'four' };
addEventListener('keydown', e => { if (G.paused || e.repeat && !km[e.code]) return; const moving = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']; if (moving.includes(e.code)) { keys[e.code] = 1; e.preventDefault(); wasd(); } if (km[e.code]) { e.preventDefault(); if (!e.repeat) (km[e.code] === 'four' ? push('four') : down[km[e.code]]()); } const n = +e.key; if (D.on) { if (n >= 1 && n <= 3) soon(() => use(n - 1)); } else if (n >= 1 && n <= 4) pickEl(n - 1); const q = ['KeyZ', 'KeyX', 'KeyC'].indexOf(e.code); if (q >= 0) use(q); if (e.code === 'KeyT' && !D.on) { document.exitPointerLock?.(); toys(); } });
addEventListener('keyup', e => { if (keys[e.code]) { delete keys[e.code]; wasd(); } if (km[e.code]) upk[km[e.code]]?.(); }); addEventListener('blur', () => { for (const k in keys) delete keys[k]; wasd(); hold1 = false; early = null; letGo(); if (me.ride) endRide(); I.jump = false; });
function wasd() { I.x = (keys.KeyD || keys.ArrowRight || 0) - (keys.KeyA || keys.ArrowLeft || 0); I.y = (keys.KeyW || keys.ArrowUp || 0) - (keys.KeyS || keys.ArrowDown || 0); }


// ---- Toys menu
const toys = () => { $('toys').hidden = !$('toys').hidden; }; $('menu').addEventListener('click', toys);
G.rebuild = id => { stopStyles(); stopMoves(); resetPowers(); resetGround(id); snapLook(); populate(); cab = false; foes.length = 0; boss.on = false; boss.g.visible = false; me.p.y = Math.max(me.p.y, ground(me.p.x, me.p.z) + .1); if (me.ride) endRide(); G.unbound = 0; }; G.look = (y, p) => { cam.yaw = y; cam.pitch = p; };
$('army').onclick = () => { army(24, me.p, 3, 4); toys(); G.say('Clay army'); }; $('boss').onclick = () => { summonBoss(me.p); toys(); }; $('reset').onclick = () => { G.mode = null; G.rebuild(); G.say('The island is whole again'); toys(); }; $('time').onclick = () => G.say(nextTime()); $('mute').onclick = e => { snd.on = !snd.on; $('mute').textContent = snd.on ? 'Sound off' : 'Sound on'; };
$('tsiege').onclick = () => { siege(); showHud(); }; $('home').onclick = () => home();
// The six benders to pick from. The rest load once the first one is on screen.
const BENDERS = [['warrior', 'Rua'], ['ranger', 'Wren'], ['monk', 'Old Dorje'], ['rogue', 'Nox'], ['wizard', 'Haru'], ['cleric', 'Ansel']]; let who = 0; try { who = clamp(+localStorage.allfourWho || 0, 0, 5) | 0; } catch { }
function choose(i) { who = (i + 6) % 6; const [skin, name] = BENDERS[who]; $('prev').parentElement.setAttribute('aria-label', name); if (models[skin]) rig.wear(skin); try { localStorage.allfourWho = who; } catch { } }
const cast = Promise.all(BENDERS.map(([n]) => load(n, n))); choose(who); $('prev').onclick = () => choose(who - 1); $('next').onclick = () => choose(who + 1);
// ---- Home, matches and results
let style = 0, arena = 0, level = 0, ease = 0; try { const o = JSON.parse(localStorage.allfourDuel || '{}'), n = (v, m) => Number.isFinite(v) ? clamp(v | 0, 0, m) : 0; style = n(o.style, 3); arena = n(o.arena, 3); level = n(o.level, 4); ease = Number.isFinite(o.ease) ? clamp(o.ease, 0, 5) : level > 1 ? 1 : 0; } catch { }
const keep = () => { try { localStorage.allfourDuel = JSON.stringify({ style, arena, level, ease }); } catch { } };
const chips = STYLES.map((c, i) => { const b = document.createElement('button'); const o = document.createElement('b'); icon(o, EL[i], c.n); o.removeAttribute('aria-label'); b.append(o, c.n); b.style.setProperty('--c', c.c); b.setAttribute('aria-pressed', false); b.onclick = () => { setStyle(i); demo = 0; act(['eUp', 'wA', 'fBoth', 'aUp', 'eUp', 'wUp', 'zap', 'cut'][i], .7, false); }; return b; }); $('styles').append(...chips);
function setStyle(i) { style = i; pickEl(i); chips.forEach((b, k) => b.setAttribute('aria-pressed', k === i)); keep(); }
function setArena(i) { arena = (i + ARENAS.length) % ARENAS.length; G.rebuild(ARENAS[arena].id); me.p.set(0, ground(0, 0), 0); me.v.set(0, 0, 0); keep(); }
let demo = 0; function showOff(dt) { me.mood = 'rest'; me.yaw = innerHeight > innerWidth ? .12 : -.25; if ((demo += dt) > 4.5) { demo = 0; act(['eUp', 'wA', 'fBoth', 'aUp', 'eUp', 'wUp', 'hold', 'aA'][style], .7, false); } }
const panelOff = () => $('panel').hidden = true;
/** A full-screen message. buttons: [label, action], the first one is the main one. */
G.panel = (title, text, buttons, share, score) => { $('codebox').hidden = true; $('panel').classList.toggle('see', !!score); $('score').hidden = !score; if (score) $('score').replaceChildren(...score.map(([n, l]) => { const d = document.createElement('div'), b = document.createElement('b'); b.textContent = n; d.append(b, l); return d; })); document.exitPointerLock?.(); $('ptitle').textContent = title; $('ptext').textContent = text; $('invite').hidden = !share; $('pbtns').replaceChildren(...buttons.map(([t, f], i) => { const b = document.createElement('button'); b.className = 'big' + (i ? ' quiet' : ''); b.textContent = t; b.onclick = () => { panelOff(); f(); }; return b; })); $('panel').hidden = false; $('toast').classList.remove('on'); };
const badge = () => { for (const [k, s] of [['us', style], ['them', op.style]]) { const b = $(k).querySelector('.el'); icon(b, EL[s], STYLES[s].n); b.style.color = STYLES[s].c; } };
function showHud() { if (D.on) badge();  if (!D.on) me.mood = null; panelOff(); G.paused = false; $('start').classList.add('gone'); $('hud').hidden = false; $('hud').className = D.on ? 'duel' : G.mode === 'siege' ? 'free siege' : 'free'; $('toys').hidden = true; if (!touch) view.focus(); }
function home() { document.exitPointerLock?.(); if (me.ride) endRide(); letGo(); if (net.mode !== 'off') stop(); endDuel(); G.mode = null; G.paused = true; G.heat = 0; G.unbound = 0; panelOff(); $('hud').hidden = true; $('start').classList.remove('gone'); setHeld(false); noStick(); me.stun = me.at = 0; setArena(arena); setStyle(style); cam.pitch = -.06; tab(); }
G.home = home;
function free() { startSound(); endDuel(); G.mode = null; G.rebuild(); me.p.set(0, ground(0, 48) + .1, 48); me.v.set(0, 0, 0); G.look(Math.PI, -.2); G.power = 2; for (const l of lights) l[1] = Math.max(l[1], ground(l[0], l[2]) + 1.4); army(14, V(0, 0, 32), 1, 2); setStyle(style); showHud(); }
const mine = () => ({ skin: BENDERS[who][0], el: style, arena });
function dress() { pickEl(style); }
const CPU = [['monk', 'Master Oda', 0], ['ranger', 'Tula', 1], ['rogue', 'Kesh', 2], ['wizard', 'Anwei', 3], ['cleric', 'The Magistrate', 0]];
function practice() { startSound(); arena = (arena + 1) % 4; keep(); const [skin, name] = CPU[level]; let st = CPU[level][2]; if (st === style) st = (st + 1) % 4; if (window.T?.rivalStyle >= 0) st = T.rivalStyle; dress(); const o = { skin: models[skin] ? skin : 'warrior', name, style: st, level, arena: ARENAS[arena].id }; D.ease = ease; startDuel(o); showHud(); }
let court = 0, foeName = '';
function online() { startSound(); seek(mine()); waiting(); }
// ---- Playing a friend: one starts a room and roams the island until the other types its code
const roomB = $('room'), box = $('codebox'), field = box.querySelector('input');
/** Starts your room and puts you on the island. Your friend walking in starts the duel. */
function host() { forget(); label(); free(); seek(mine()); tab(); }
function tab() { const on = web && !guest() && net.mode === 'seek' && !D.on; if (roomB.hidden === on) roomB.hidden = !on; if (on) { const l = net.line, t = l === 'wait' ? 'Tap to send' : l === 'down' ? 'No connection. Trying again' : 'Opening the room'; if (roomB.w !== code() + t) { roomB.w = code() + t; roomB.children[1].textContent = code(); roomB.children[2].textContent = t; } } }
/** Sends the code through whatever the phone offers, or copies it. */
async function invite() {
  const text = `Duel me in All Four. Room code: ${code()}`, say = t => { roomB.children[2].textContent = t; roomB.w = ''; }; I.x = I.y = 0;
  if (navigator.share) { try { await navigator.share({ title: 'All Four', text, url: url() }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(text + ' ' + url()); say('Copied'); } catch { say('Tell your friend this code'); }
}
roomB.onclick = invite;
const quit = () => { forget(); label(); home(); }, label = () => $('go').textContent = web && guest() ? `Join room ${guest()}` : 'Play a friend'; label();
function friend() { startSound(); if (!web) return online(); if (guest()) return online(); G.panel('Play a friend', 'Start a room and explore while you wait, or type the code of a friend\u2019s room.', [['Start a room', host], ['Join a room', askCode], ['Cancel', home]]); }
function askCode() { if (net.mode !== 'off') stop(); G.panel('Join a room', 'Type the 4 letters your friend sees.', [['Join', tryCode], ['Cancel', quit]]); box.hidden = false; field.value = ''; field.focus(); }
function tryCode() { if (!enter(field.value)) { const t = clean(field.value); askCode(); field.value = t; $('ptext').textContent = t.length < 4 ? 'The code has 4 letters.' : 'That is your own room. Type your friend\u2019s code.'; return; } field.blur(); label(); online(); }
box.onsubmit = e => { e.preventDefault(); tryCode(); }; field.oninput = () => { const c = clean(field.value); if (field.value !== c) field.value = c; };
function lobby() {
  if (!guest()) return; const l = net.line, c = guest(); G.panel(l === 'full' ? 'Room is full' : `Joining room ${c}`, l === 'full' ? 'Two people are already fighting. You will get in when one leaves.' : l === 'away' ? 'Nobody has answered yet. Check the code, and ask your friend to keep the game open on their screen.' : l === 'down' ? 'No connection. Trying again.' : 'The duel starts by itself.', [['Change code', askCode], ['Cancel', quit]]);
}
function waiting() { if (net.mode !== 'seek' || D.on) return; if (web) { lobby(); return; } const no = net.ok === false; G.panel(no ? 'Not connected' : 'Play a friend', no ? 'Online play works when this page is open in Claude and you are signed in.' : !net.ok ? 'Connecting' : net.here ? 'Waiting for them to press Play a friend.' : 'Invite a friend, then both press Play a friend.', [['Practise while you wait', practice], ['Cancel', home]], !!net.ok); }
let shownW = ''; net.hooks.status = () => { if (net.mode === 'off' && net.ok === false && !D.on && !$('panel').hidden) { G.panel('Not connected', web ? 'The connection could not start. Check your internet and try again.' : 'Online play works when this page is open in Claude, you are signed in, and the page is shared with your friend.', [['Practice', practice], ['Home', home]]); return; } const k = net.mode + net.ok + net.here + net.line; tab(); if (k !== shownW) { shownW = k; if (!$('panel').hidden && (!web || guest())) waiting(); } };
net.hooks.found = (o, first) => { const q = BENDERS.find(b => b[0] === o.skin) || BENDERS[0], st = Number.isFinite(o.el) ? clamp(o.el | 0, 0, 3) : 0, a = Number.isFinite(o.arena) ? clamp(o.arena | 0, 0, 3) : 0; court = first ? arena : a; foeName = q[1]; endDuel(); dress(); const d = { online: true, first, skin: models[q[0]] ? q[0] : 'warrior', name: foeName, style: st, arena: ARENAS[court].id }; startDuel(d); showHud(); tab(); };
net.hooks.left = why => { if (!D.on || !D.online) return; endDuel(); again = false; if (web && !guest()) { host(); G.say(`${foeName} left`, 'Your room is still open'); return; } G.panel('Opponent left', why === 'gone' ? 'The connection closed.' : 'They closed the page or lost their connection.', [[web ? 'Join again' : 'Wait for them', online], ['Home', web ? quit : home]]); };
let again = false; const next = () => { again = false; G.paused = false; rematch(ARENAS[++court % 4].id); };
const score = () => [[Math.round(tally.dealt), 'Damage'], [Math.round(tally.best), 'Best hit'], [tally.slips, 'Perfect rolls'], [`${tally.t / 60 | 0}:${String(tally.t % 60 | 0).padStart(2, '0')}`, 'Time']];
D.end = r => { if (r === 'win') G.feat('master'); if (D.online) { G.panel(r === 'win' ? 'You win' : r === 'lose' ? 'You lose' : 'Draw', `${D.wins[0]} to ${D.wins[1]} against ${foeName}`, [['Rematch', next], ['Home', home]], false, score()); again = true; return; } const top = level === 4, w = r === 'win', easier = () => { level--; keep(); practice(); }, low = level > 0; ease = w ? Math.max(0, D.ease - .3) : D.ease; if (w && !top) level++; keep(); G.panel(w ? 'You win' : r === 'lose' ? 'You lose' : 'Draw', w ? top ? 'You have beaten every master.' : `Next is ${CPU[level][1]}, level ${level + 1} of 5.` : `${D.name} wins this one, and will go easier on you next time.`, [[w && !top ? 'Next opponent' : 'Fight again', practice], ...(!w && low ? [['Easier opponent', easier]] : []), ['Home', home]], false, score()); };
$('go').onclick = friend; $('gobot').onclick = practice; $('gofree').onclick = free; $('leave').onclick = home;
cast.then(() => { choose(who); for (const n of ['prev', 'next']) $(n).disabled = false; }).catch(() => { });


// ---- Spirit lights to find, and birds
const lights = [...ISLES.map(([x, y, z]) => [x, y + 1.4, z]), [16, 58, -90], [-14, 7, -60], [51, -1.8, 26], [0, 27, -8], [-39, 6.5, 20], [84, 26, 4], [-70, 30, -30]], got = new Set(), orb = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.42, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 3.2, 3) }), lights.length); orb.frustumCulled = false; scene.add(orb);
const flock = new Crowd(scene, 'manta', 9, {}, false), whale = new Crowd(scene, 'whale', 2, {}, false), ob = new THREE.Object3D();
function living(dt) { orb.visible = !place.a; if (!place.a) lights.forEach((l, i) => { const on = !got.has(i); ob.position.set(l[0], l[1] + Math.sin(G.t * 1.7 + i) * .25, l[2]); ob.rotation.set(0, G.t + i, 0); ob.scale.setScalar(on ? 1 + Math.sin(G.t * 4 + i) * .1 : 0); ob.updateMatrix(); orb.setMatrixAt(i, ob.matrix); if (on && !G.paused) { if (Math.random() < dt * 5 && me.p.distanceTo(ob.position) < 70) puff('zap', ob.position, null, 1.2, 1, .7, 2); if (Math.hypot(me.p.x - l[0], me.p.y + 1 - l[1], me.p.z - l[2]) < 2.6) { got.add(i); sound('feat'); shock(ob.position, 5, [.8, 2, 1.8], .5); G.power = Math.min(2, G.power + .5); G.say(`${got.size} of ${lights.length}`, 'Spirit lights'); if (got.size === lights.length) G.feat('spirits'); } } }); orb.instanceMatrix.needsUpdate = true;
  // Sky mantas circle the peaks in two loose flocks, and a pair of sky whales drift past far above
  for (let i = 0; i < 9; i++) { const g = i < 5 ? 0 : 1, k = i - g * 5, a = (g ? -1 : 1) * (G.t * .075 + k * .13) + g * 2.4, R = 46 + g * 26 + (k % 2) * 7, y = 27 + g * 15 + Math.sin(G.t * .5 + i * 1.7) * 3 + (k % 3) * 2.5; ob.position.set(Math.cos(a) * R, y, Math.sin(a) * R - 12); ob.rotation.set(Math.cos(G.t * .5 + i * 1.7) * -.12, -a + (g ? Math.PI : 0), g ? -.3 : .3); ob.scale.setScalar(.62 + (i * 7 % 5) * .1); ob.updateMatrix(); flock.m.setMatrixAt(i, ob.matrix); flock.frame(i, 'fly', G.t * 1.3 + i * .7); } flock.done(9);
  for (let i = 0; i < 2; i++) { const a = -G.t * .016 + i * .5 - 1.25, R = 118 + i * 26; ob.position.set(Math.cos(a) * R, 56 + i * 13 + Math.sin(G.t * .3 + i) * 3, Math.sin(a) * R); ob.rotation.set(0, -a + Math.PI, 0); ob.scale.setScalar(6.5 - i * 2.4); ob.updateMatrix(); whale.m.setMatrixAt(i, ob.matrix); whale.frame(i, 'fly', G.t * .45 + i); } whale.done(2); }

// ---- Loop
let lastT = 0, even = 1 / 60, cab = false, slowF = 0, frames = 0, acc = 0, fs = 0, hy = 0; const look = V(), want = V(), tmp = V();
/** In a duel, whatever stands between the camera and you is left out of the picture. */
// In a duel nothing may hide the fight: effects thin out close to the camera, and so does a tornado wrapped around it.
G.thin = t => !D.on ? 1 : clamp((Math.hypot(t.x - cam.cam.position.x, t.z - cam.cam.position.z) - t.R) / 9, .15, 1);
function unblock(f, d) { uniforms.uN.value = 9;  const h = Math.hypot(f.x, f.z) || 1, L = (d - .9) * h; for (const b of bodies) { if (b.isle) continue; const x = b.p.x - camera.position.x, z = b.p.z - camera.position.z, s = clamp((x * f.x + z * f.z) / h, 0, L), tall = b.type === 'pine' || b.type === 'blossom', r = (tall ? 2.4 : b.type === 'ice' ? Math.max(b.e.x, b.e.y * .55) : Math.max(b.e.x, b.e.z)) * 1.35 + .6, hid = Math.hypot(x - f.x / h * s, z - f.z / h * s) < r && Math.abs(b.p.y - camera.position.y) < Math.max(b.e.y, b.R) + 2; if (hid !== !!b.hid) { b.hid = hid; show(b); } } }
/** The two moments the camera is taken from you: meeting your rival, and the last blow. Returns true while it has it. */
const cA = V(), cB = V(), qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), mA = new THREE.Matrix4(); let ko = 0, koA = 0;
function shotAt(p, a, r, h, to, wide) { cA.set(p.x + Math.sin(a) * r, p.y + h, p.z + Math.cos(a) * r); const m = Math.max(ground(cA.x, cA.z), waterH(cA.x, cA.z)) + .4; if (cA.y < m) cA.y = m; cB.set(p.x, p.y + to, p.z); qA.setFromRotationMatrix(mA.lookAt(cA, cB, camera.up)); return wide; }
function cine(dt) {
  const P = D.phase; if (P === 'end' || P === 'over') {
    if (P === 'end' && D.t > 1.5) return false; const won = me.down ? op : me, por = innerHeight > innerWidth; if (!ko) { ko = 1; koA = won.yaw + .55; clearVfx(); for (const t of G.tornados) t.life = 0; } koA += dt * .1; won.yaw = damp(won.yaw, koA - .45, .4, dt);
    camera.fov = shotAt(won.p, koA, por ? 5.2 : 4.6, 1.35, por ? .5 : 1, por ? 50 : 44); camera.position.copy(cA); camera.quaternion.copy(qA); camera.updateProjectionMatrix(); uniforms.uN.value = 2; unhide(); return true; }
  ko = 0; if (P !== 'wait' && !(P === 'count' && !D.round && D.t > 1.15)) return false;
  if (D.round) return false; const face = Math.atan2(me.p.x - op.p.x, me.p.z - op.p.z), u = P === 'wait' ? 0 : 1 - (D.t - 1.15) / 1.85; camera.fov = shotAt(op.p, face + .75 - u * .4, 4.4 - u * .5, 1.25, 1.05, innerHeight > innerWidth ? 50 : 40); camera.position.copy(cA); camera.quaternion.copy(qA); camera.updateProjectionMatrix(); uniforms.uN.value = 2; cam.d = 13; return true;
}
const unhide = () => { for (const b of bodies) if (b.hid) { b.hid = false; show(b); } };
function camStep(dt) {
  if (G.paused) { const por = innerHeight > innerWidth, y = me.p.y, a = Math.sin(performance.now() / 5000) * .1; camera.fov = por ? 50 : 40; const D = por ? 6 : 5.2; camera.position.set(me.p.x + Math.sin(a) * D + (por ? 0 : 1.4), y + 1.15, me.p.z + Math.cos(a) * D); camera.lookAt(me.p.x + (por ? 0 : 1.4), y + (por ? .3 : 1.35), me.p.z); camera.updateProjectionMatrix(); return; }
  if (D.on && cine(dt)) return;
  const por = innerHeight > innerWidth, sp = me.v.length(), Z = (por ? D.on ? 9.6 : 8.4 : D.on ? 8 : 7) * (G.chg ? .86 : D.phase === 'end' ? .72 : 1) + (me.ride ? 1.8 : 0) + (G.unbound > 0 ? 3 : 0); cam.d = damp(cam.d, Z, 3, dt); hy = Math.abs(hy - me.p.y) > 6 ? me.p.y : damp(hy, me.p.y, 14, dt); const cp = Math.cos(cam.pitch), f = V(Math.sin(cam.yaw) * cp, Math.sin(cam.pitch), Math.cos(cam.yaw) * cp), r = V(-Math.cos(cam.yaw), 0, Math.sin(cam.yaw)); look.set(me.p.x, hy + 1.95, me.p.z).addScaledVector(r, por ? .35 : .85);
  let d = cam.d; for (let s = .6; s <= d; s += .35) { tmp.copy(look).addScaledVector(f, -s); if (tmp.y < Math.max(ground(tmp.x, tmp.z), Math.min(waterH(tmp.x, tmp.z), look.y - .5)) + .35) { d = Math.max(.9, s - .35); break; } } camera.position.copy(look).addScaledVector(f, -d); uniforms.uN.value = 3; if (D.on) unblock(f, d); const m = Math.max(ground(camera.position.x, camera.position.z), waterH(camera.position.x, camera.position.z)) + .3; if (camera.position.y < m) camera.position.y = m; G.shake = Math.min(D.on ? .7 : 2, G.shake) * Math.exp(-dt * 3.2); const k = G.shake * .32, t = performance.now() / 1000; camera.position.x += Math.sin(t * 61) * k; camera.position.y += Math.sin(t * 73 + 1) * k; camera.lookAt(tmp.copy(camera.position).add(f)); camera.rotation.z += Math.sin(t * 53) * k * .05; const fov = (por ? 78 : 66) + clamp((sp - 9) / 20) * 13; camera.fov = damp(camera.fov, fov, 4, dt); camera.updateProjectionMatrix();
}
const ebar = $('ebar').firstElementChild, bars = ['us', 'them'].map(k => document.querySelector(`#${k} .fill`)), lags = ['us', 'them'].map(k => document.querySelector(`#${k} .lag`)), pips = ['us', 'them'].map(k => document.querySelector(`#${k} span`)), late = [100, 100]; let pipW = '';
// The sight sits on whatever your next attack will hit. Brackets mean locked on; an arrow points to a rival out of view.
const sight = $('aim'), arrow = $('off'), at = V(), sx = V(); let lockW = '';
function reticle(dt) {
  const foe = aim.foe, W = innerWidth, H = innerHeight; if (foe) at.set(foe.p.x, foe.p.y + 1.05 * (foe.k || 1), foe.p.z); else at.copy(aim.p); const d = at.distanceTo(camera.position); at.project(camera); camera.updateMatrixWorld(); G.hit = Math.max(0, (G.hit || 0) - dt);
  const x = (at.x + 1) / 2 * W, y = (1 - at.y) / 2 * H, k = 1 - Math.exp(-dt * (foe ? 40 : 60)), s = foe ? clamp(19 / d, .95, 1.9) : 1; if (Math.hypot(sx.x - x, sx.y - y) > 260) sx.set(x, y, s); else { sx.x = mix(sx.x, x, k); sx.y = mix(sx.y, y, k); sx.z = mix(sx.z, s, 1 - Math.exp(-dt * 14)); } sight.style.transform = `translate(${sx.x.toFixed(1)}px,${sx.y.toFixed(1)}px) scale(${sx.z.toFixed(3)})`;
  const c = (foe ? 'lock' : '') + (G.hit > 0 ? G.hitBig ? ' hit hard' : ' hit' : ''); if (c !== lockW) sight.className = lockW = c;
  let out = false; if (D.on && D.phase === 'fight') { at.set(op.p.x, op.p.y + 1, op.p.z).applyMatrix4(camera.matrixWorldInverse); const z = at.z, ax = at.x, ay = at.y; at.applyMatrix4(camera.projectionMatrix); out = z > 0 || Math.abs(at.x) > 1.02 || Math.abs(at.y) > 1.02; if (out) { const a = Math.atan2(z > 0 ? -Math.abs(ay) - 1 : ay, ax), m = 34, cx = Math.cos(a), cy = -Math.sin(a), t = Math.min((W / 2 - m) / Math.max(.001, Math.abs(cx)), (H * .3) / Math.max(.001, Math.abs(cy))); arrow.style.transform = `translate(${W / 2 + cx * t}px,${H * .45 + cy * t}px) rotate(${-a}rad)`; } } if (arrow.hidden === out) arrow.hidden = !out;
}
/** Keeps the rival in view when no thumb is on the look side: gently, and hardly at all when they are right beside you. */
function follow(dt) {
  const x = op.p.x - me.p.x, z = op.p.z - me.p.z, far = Math.hypot(x, z), e = angDiff(cam.yaw, Math.atan2(x, z)), k = clamp(far / 7, .12, 1);
  cam.yaw += Math.sign(e) * Math.max(0, Math.abs(e) - .09) * (1 - Math.exp(-dt * 4 * k)); cam.pitch += (clamp(-.3 + Math.atan2(op.p.y - me.p.y, far + 3) * .7, -.6, .4) - cam.pitch) * (1 - Math.exp(-dt * 1.4 * k));
}
// ---- What a blow looks like on screen: a number where it landed, a mark on the sight, and for you an arc showing where it came from
const pops = Array.from({ length: 6 }, () => { const e = document.createElement('b'); e.className = 'pop'; $('hud').append(e); return { e, t: 9, n: 0, F: null, p: V(), s: 1 }; }), arc = $('dir'), red = $('hurt'), tell = $('tell'); let arcT = 0, arcY = 0, beatT = 0, chain = 0, chainT = 0;
G.onHit = (F, q) => {
  const mine = F === me; let o = pops.find(o => o.F === F && o.t < .45); if (!o) { o = pops.reduce((a, b) => b.t > a.t ? b : a); o.n = 0; o.F = F; o.x = rnd(-.3, .3); } o.n += q; o.t = 0; o.s = 1.5; const n = Math.max(1, Math.round(o.n)); if (o.w !== n) { o.w = n; o.e.textContent = n; } const c = 'pop' + (mine ? ' me' : '') + (o.n > 13 ? ' huge' : ''); if (o.c !== c) o.e.className = o.c = c;
  if (mine) { if (q > 1) { arcT = Math.min(1.1, .55 + q / 25); arc.set = true; } sound(q > 7 ? 'heavy' : 'ouch', clamp(.35 + q / 18)); G.pain = Math.min(1, (G.pain || 0) + q / 22); if (q > 2) bump(0); }
  else { G.hit = q > 7 ? .24 : .14; G.hitBig = q > 7; sound(q > 7 ? 'heavy' : 'hit', clamp(.3 + q / 16)); if (q > 7) navigator.vibrate?.(18); if (q > 2) bump(1); }
};
const bump = i => { const b = $(i ? 'them' : 'us'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); };
function marks(dt) {
  for (const o of pops) { if (o.t > 1) { if (o.on) { o.on = false; o.e.style.opacity = 0; } continue; } o.t += dt; o.s = damp(o.s, 1, 12, dt); at.set(o.F.p.x, o.F.p.y + 2.15 + (o.F === me ? .1 : .35) + out3(Math.min(1, o.t)) * .7, o.F.p.z); const front = o.p.copy(at).applyMatrix4(camera.matrixWorldInverse).z < 0; at.project(camera); o.on = true; o.e.style.opacity = front ? clamp((1 - o.t) * 3).toFixed(2) : 0; o.e.style.transform = `translate(${((at.x + 1 + o.x * .12) / 2 * innerWidth).toFixed(1)}px,${clamp((1 - at.y) / 2 * innerHeight, 90, innerHeight - 260).toFixed(1)}px) translate(-50%,-50%) scale(${o.s.toFixed(2)})`; }
  if (arc.set) { arc.set = false; arcY = Math.atan2(op.p.x - me.p.x, op.p.z - me.p.z); } arcT = Math.max(0, arcT - dt); const live = D.phase === 'fight'; if (arcT > 0 || arc.on) { arc.on = arcT > 0; arc.style.opacity = clamp(arcT * 2.2).toFixed(2); arc.style.transform = `rotate(${(-angDiff(cam.yaw, arcY)).toFixed(3)}rad)`; }
  const low = live && me.hp < 30 && me.hp > 0; if (low && (beatT -= dt) < 0) { beatT = .55 + me.hp / 60; sound('pulse', .7); } const v = Math.max(clamp((G.pain || 0) * .9), low ? .2 + .22 * clamp(beatT * 2) : 0), w = v.toFixed(2); if (red.w !== w) red.style.opacity = red.w = w;
  const t = live && op.tell > 0 && !op.down; if (t) { at.set(op.p.x, op.p.y + 3.3, op.p.z); const z = tmp.copy(at).applyMatrix4(camera.matrixWorldInverse).z; at.project(camera); tell.style.transform = `translate(${((at.x + 1) / 2 * innerWidth).toFixed(1)}px,${Math.max(96, (1 - at.y) / 2 * innerHeight).toFixed(1)}px)`; tell.style.opacity = z < 0 ? 1 : 0; } if (tell.hidden === t) { tell.hidden = !t; if (t) sound('parry', .4); }
  { let hot = live && me.dashCd <= 0 && (op.cue > 0 && op.cue < .3 || op.tell > 0 && op.tell < .5); if (live && !hot && me.dashCd <= 0) for (const s of G.shots) if (s.who === 1 && Math.hypot(s.p.x - me.p.x, s.p.z - me.p.z) < 9 && (me.p.x - s.p.x) * s.v.x + (me.p.z - s.p.z) * s.v.z > 0) { hot = true; break; } if (dodgeB.hot !== hot) { dodgeB.hot = hot; dodgeB.classList.toggle('now', hot); } }
  G.spent = Math.max(0, (G.spent || 0) - dt); const s = clamp(me.sta ?? 1).toFixed(2) + (G.spent > 0); if (strike.w !== s) { strike.w = s; strike.style.setProperty('--p', clamp(me.sta ?? 1).toFixed(3)); strike.classList.toggle('dry', D.on && me.sta < .2); if (G.spent > 0 && !strike.no) { strike.no = true; sound('empty'); strike.classList.add('no'); setTimeout(() => { strike.no = false; strike.classList.remove('no'); }, 260); } }
}
const out3 = f => 1 - (1 - f) ** 3; let phaseW = '';
export function step(dt) {
  G.slowmo = Math.max(0, (G.slowmo || 0) - dt); G.slow = damp(G.slow, G.slowmo > 0 ? .28 : 1, 9, dt); if (G.stop > 0) G.stop -= dt; const d = dt * G.slow * (G.stop > 0 ? .06 : 1); G.dt = d; G.t += d;
  if (!G.paused) { findAim(cam); if (D.on) hands(dt); if (D.on) stepDuel(d, dt); stepPowers(d); stepMoves(d); { const go = !D.on || D.phase === 'fight' || D.phase === 'end'; ctx.as(0, G.pool(), () => stepPlayer(d, go ? I : { x: 0, y: 0 }, cam)); } const n = d > .021 ? 2 : 1; for (let i = 0; i < n; i++) stepBodies(d / n); stepFoes(d, me); stepModes(d); if (D.on && D.phase !== 'over' && touch && lookId === null) follow(dt); if (!cab && bodies.some(b => b.cabbage && b.st === 1)) { cab = true; G.feat('cabbage'); } } else { showOff(d); stepPlayer(d, { x: 0, y: 0 }, cam); }
  if (!D.on && !G.paused) G.power = Math.min(2, G.power + d / 9); living(d); camStep(dt); if (!G.paused) { reticle(dt); if (D.on) marks(dt); } stepWorld(d, scene, me.p); stepFx(d, camera); stepVfx(d); stepSound(dt);
  if (++frames % 6 === 0) { top4(); const dial = (b, p) => { const v = clamp(p).toFixed(3); if (b.dial === v) return; b.dial = v; b.style.setProperty('--p', v); b.classList.toggle('wait', p < 1); }; dial(mega, G.power); mega.style.setProperty('--q', clamp(G.power - 1).toFixed(3)); pills.forEach((b, i) => dial(b, waitP(i))); dial(raise, raiseP()); dial(dodgeB, 1 - (me.dashCd || 0) / ROLL); const en = me.en ?? 1; dial(ride, en); ride.classList.toggle('wait', en < .25 && !me.ride); const on = boss.on && !D.on; $('bar').hidden = !on; if (on) { $('bar').querySelector('i').style.transform = `scaleX(${boss.hp / 100})`; $('bname').textContent = boss.name; } if (G.mode === 'siege') $('hp').firstElementChild.style.transform = `scaleX(${me.hp / 100})`; }
  if (D.on && D.phase !== phaseW) { phaseW = D.phase; $('hud').classList.toggle('film', phaseW !== 'fight'); $('us').className = $('them').className = ''; }
  if (D.on && frames % 2 === 0) { ebar.style.transform = `scaleX(${op.hp / 100})`; $('us').classList.toggle('low', me.hp < 30); $('them').classList.toggle('low', op.hp < 30); bars[0].style.transform = `scaleX(${me.hp / 100})`; bars[1].style.transform = `scaleX(${op.hp / 100})`; late[0] = Math.max(me.hp, late[0] - dt * 60); late[1] = Math.max(op.hp, late[1] - dt * 60); lags.forEach((l, i) => l.style.transform = `scaleX(${late[i] / 100})`); const w = D.wins.join(); if (w !== pipW) { pipW = w; pips.forEach((p, i) => [...p.querySelectorAll('em')].forEach((c, k) => c.classList.toggle('on', k < D.wins[i]))); } if (again && wanted() && D.phase === 'over') { again = false; $('ptext').textContent = `${foeName} wants a rematch.`; } }
}
setArena(arena); snapLook(); setStyle(style);
const auto = !new URLSearchParams(location.search).has('test'); let sf = 0, tries = [], locked = false;
// Building a shader mid-fight freezes a phone for a moment. So every effect is drawn once while loading, and the
// shaders are held on to: three.js would otherwise throw one away whenever its last ring or tornado fades.
const kinds = new Set(), toss = THREE.Material.prototype.dispose; THREE.Material.prototype.dispose = function () { const k = (this.vertexShader || '') + (this.fragmentShader || '') || this.type; if (kinds.has(k)) toss.call(this); else kinds.add(k); };
const held = new Set(); function hold() { for (const p of gl.info.programs) if (!held.has(p)) { held.add(p); p.usedTimes++; } }
function warm() {
  findAim(cam); G.mode = 'warm'; const far = V(0, -400, 0); shock(far, 1, [0, 0, 0], .1); tornado(1, 1, .1, far); bolt(far, V(0, -399, 0)); const was = []; scene.traverse(o => { was.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; });
  gl.shadowMap.needsUpdate = true; post.render(scene, camera, .016); hold(); for (const [o, v, f] of was) { o.visible = v; o.frustumCulled = f; } G.mode = null; G.rebuild(ARENAS[arena].id);
}
function draw(dt) { if (!PHONE || (sf ^= 1)) gl.shadowMap.needsUpdate = true; gl.info.reset(); post.render(scene, camera, dt); if (gl.info.programs.length !== held.size) hold(); }
function govern(raw) { acc += raw; if (++fs < 70) return; const f = fs / acc; fs = acc = 0; if (locked || G.paused) return; if (f < 48 && tier < TIERS.length - 1) { tries.push(f); if (tries.length === 3 && f < tries[0] * 1.08) { locked = true; setTier(1); return; } setTier(tier + 1); } }
function loop(t) { requestAnimationFrame(loop); const raw = Math.min(.2, (t - lastT) / 1000 || .016); lastT = t; if (document.hidden) return; even = Math.abs(raw - even) < .012 ? even + (raw - even) * .15 : raw; step(Math.min(even, 1 / 24)); draw(raw); govern(raw); }
warm(); if (auto) requestAnimationFrame(loop); else window.T = { scene, asRival, skill, SKILLS, wait, G, me, cam, foes, boss, bodies, step, render: () => { gl.shadowMap.needsUpdate = true; draw(.016); }, press, release, pickEl, aim, startRide, endRide, jump, unleash, army, summonBoss, nextTime, I, THREE, V, ground, waterH, particleCount, gl, camera, siege, D, op, net, place, ARENAS, setArena, setStyle, practice, online, home, free, host, enter, doit, duelPress, duelRelease, push, pull, use, cool, sky, setTier, level: (n, e = 0) => { level = n; ease = e; }, clipLen, rig, roll: () => evade(), tally, down, upk };
for (const n of ['go', 'gobot', 'gofree']) $(n).disabled = false; $('msg').textContent = '';
