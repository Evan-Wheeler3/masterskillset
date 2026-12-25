// The game: what is on screen, the cameras, the controls and the order things are shown in. The rules are in round.js, and table.js connects them to this phone or to the server.
import * as THREE from 'three';
import { BAG, DISCS, ROOM, STEP, play, release, step } from './flight.js';
import { FEET, PARS, TAP, bagOf, called, holeOf, lookOf, over, person, skyFor, tidy, total, windOf } from './round.js';
import { BOTS } from './bots.js';
import { place } from './real.js';
import { blocked } from './stand.js';
import { SEE } from './alive.js';
import { face, proDisc } from './disc.js';
import { PRESS, build, loadLook } from './photo.js';
import { moodOf } from './mood.js';
import { BUILDS, Golfer, HAIR, HATS, LEGS, LIGHT, RELEASE, SHIRTS, SKINS, TONES, loadPeople } from './people.js';
import { color, dot, el, facts, ranked, record, results, share, stats, tables } from './card.js';
import { forget, friends, host, saved, solo } from './table.js';
import * as sound from './sound.js';

const $ = id => document.getElementById(id), KEY = 'disc-golf', clamp = (x, a, b) => Math.max(a, Math.min(b, x)), still = matchMedia('(prefers-reduced-motion: reduce)').matches, DEG = Math.PI / 180, wait = s => new Promise(r => setTimeout(r, s * 1000));
let save = {}; try { save = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {} const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} };
save.look = lookOf(save.look || { build: 0, skin: 1, hair: 0, tone: 1, hat: 1, shirt: 1, legs: 0 }); save.bag = bagOf(save.bag); save.opts ||= { list: 'all', hole: 1, mood: 'sun', wind: 'some' }; save.bots ||= []; const me = () => ({ name: tidy(save.name) || 'Player', look: save.look, bag: save.bag });
const feet = m => { const f = m * 3.28084; return f < 10 ? `${Math.max(1, Math.round(f))} ft` : `${Math.round(f)} ft`; };

/* The picture */
const gl = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, stencil: true, powerPreference: 'high-performance' }); gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.shadowMap.autoUpdate = false; gl.toneMapping = THREE.ACESFilmicToneMapping;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(56, 1, .1, 900), eye = V(0, 3, 6), look = V(0, 1, -20), UP = V(0, 1, 0), E = V(), T = V(), tmp = V(), q = new THREE.Quaternion();
const flat = (color, opacity) => new THREE.MeshBasicMaterial({ color, toneMapped: false, fog: false, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide }), loose = o => { o.frustumCulled = false; o.visible = false; scene.add(o); return o; };
const arrow = loose(new THREE.Mesh(new THREE.BufferGeometry(), flat('#fbf8ea', .55))), TR = 420, trail = loose(new THREE.Mesh(new THREE.BufferGeometry(), flat('#fff', .34))), shadow = loose(new THREE.Mesh(new THREE.CircleGeometry(.105, 20), new THREE.MeshBasicMaterial({ color: '#0a1a10', transparent: true, opacity: .5, depthWrite: false }))); shadow.rotation.x = -Math.PI / 2;
trail.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TR * 6), 3)); { const ix = []; for (let i = 0; i < TR - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); trail.geometry.setIndex(ix); }
const speck = document.createElement('canvas'); speck.width = speck.height = 32; { const c = speck.getContext('2d'); c.fillStyle = '#fff'; c.translate(16, 16); c.rotate(.7); c.beginPath(); c.ellipse(0, 0, 14, 7, 0, 0, 7); c.fill(); }
const drops = loose(new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(270), 3)), new THREE.PointsMaterial({ size: .075, map: new THREE.CanvasTexture(speck), alphaTest: .1, transparent: true }))); let bits = [];
const burst = (p, color, n, up, wide) => { drops.material.color.set(color); bits = Array.from({ length: n }, () => ({ p: p.clone(), v: V((Math.random() - .5) * wide, Math.random() * up, (Math.random() - .5) * wide), t: 0 })); drops.visible = true; };
const pose = (m, n, spin) => { q.setFromUnitVectors(UP, tmp.set(...n)); m.quaternion.setFromAxisAngle(UP, spin).premultiply(q); };
const shown = new Map(), mine = i => { if (!shown.has(i)) { const m = proDisc(i); m.visible = false; scene.add(m); shown.set(i, m); } return shown.get(i); };   // the disc in the air or in your hand

/* Holes. The next one is fetched while this one is played */
let hole = null, world = null, scans = null, here = 0, mode = 'load'; const fetched = new Map();
const fetchHole = n => { if (!fetched.has(n)) { const dir = `courses/crockett-${n}`, p = (async () => { const d = await fetch(`${dir}/hole.json`).then(r => { if (!r.ok) throw Error(`hole ${n}`); return r.json(); }); return { d, look: await loadLook(d, dir, k => { if (mode === 'load') $('fadeSaid').textContent = `Loading ${Math.round(k * 100)}%`; }, scans || undefined) }; })(); fetched.set(n, p); p.catch(() => fetched.delete(n)); } return fetched.get(n); };
const drop = w => { scene.remove(w); w.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); o.dispose?.(); }); };
let landing = Promise.resolve(); const land = (...a) => landing = landing.catch(() => {}).then(() => settle(...a));   // one at a time, so the last hole asked for is the one that stays
async function settle(n, mood, wind, sky) {
  const same = here === n && world?.kind === mood; if (!same) {
    const { d, look } = await fetchHole(n); const old = scans && fetchedLook !== look ? fetchedLook : null; hole = place(d, wind, sky); if (world) drop(world); if (old) for (const k of ['near', 'far', 'kinds', 'farKinds']) old[k].dispose(); if (here && here !== n) fetched.delete(here); scans ||= look; fetchedLook = look; here = n;
    world = build(hole, look, mood); scene.add(world); scene.fog = world.fog; scene.environment = world.environment; scene.environmentIntensity = world.around; gl.toneMappingExposure = world.exposure; gl.shadowMap.needsUpdate = true; const M = moodOf(mood); LIGHT.sun.value.copy(world.sun); LIGHT.dark.value = M.flat ? .16 : .5; detail(save.detail || 0); aimed = null; for (const m of shown.values()) m.visible = false;
    gl.compile(scene, cam);
  } else hole = place(hole.real, wind, sky);
} let fetchedLook = null;
const fade = async (on, title = '', text = '') => { if (on) { $('fadeIs').textContent = title; $('fadeSaid').textContent = text; } $('fade').classList.toggle('on', on); await wait(still ? .05 : .32); };

/* The round on screen. S: as far as it has been shown. Whatever arrives waits its turn, so a throw is always watched before its score appears */
let S = null, table = null, line = null, pull = null, sent = null, fly = null, clock = 0, busy = false, after = 0, orbit = { a: .5, h: 4 }, frames = 0, aimed = null, turnAt = 0, lined = null, cardOpen = false, waitTap = null; const queue = [], people = new Map(), lies = new Map(), said = new Map();
const my = () => S && table && person(S, table.id), at = id => S.at[id], away = l => Math.hypot(l.x - hole.pin.x, l.z - hole.pin.z), bearing = (l, to = hole.pin) => Math.atan2(to.x - l.x, -(to.z - l.z)), teed = () => S.players.every(p => p.gone || p.away || at(p.id)?.n);
const golfer = p => { let g = people.get(p.id); if (!g) { people.set(p.id, g = new Golfer(p.look)); scene.add(g.root); } else g.dress(p.look); return g; };
const hands = (g, i) => { if (g.holding === i) return; g.holding = i; g.hold(i == null ? null : proDisc(i)); };
// Where everyone waits: beside the tee, by their own disc, or around the basket once they are done
function spot(id) {
  const i = Math.max(0, S.order.indexOf(id)), a = at(id), me_ = id === table.id; if (!a.n || !a.done && !teed()) return [2.5 + (i % 3) * .95, 1.6 + Math.floor(i / 3) * 1.2 + (i % 2) * .5];
  if (a.done) { const b = bearing({ x: 0, z: 0 }) + Math.PI * .62 + i * .5; return [hole.pin.x + Math.sin(b) * 3.7, hole.pin.z - Math.cos(b) * 3.7]; }
  const b = bearing(a.lie); return [a.lie.x + Math.cos(b) * .7 - Math.sin(b) * .5, a.lie.z + Math.sin(b) * .7 + Math.cos(b) * .5];
}
function gather(jump) {   // send everyone where they should be
  for (const [id, g] of people) if (!S.players.some(p => p.id === id && !p.gone)) { g.gone(); people.delete(id); }
  for (const p of S.players) { if (p.gone) continue; const g = golfer(p), a = at(p.id); if (!a || p.away) { g.root.visible = !!a && !p.away; continue; } const up = S.turn === p.id, bag = p.bag; if (up && !(fly && fly.e.id === p.id)) { const [x, z, f] = Golfer.spot(a.lie, { aim: bearing(a.lie) / DEG, hand: 1, putt: a.n && away(a.lie) < 14 }); if (jump) g.place(x, z, f); else g.go(x, z, f); hands(g, bag[0]); } else { const [x, z] = spot(p.id), f = bearing({ x, z }); if (jump) g.place(x, z, f); else g.go(x, z, f); hands(g, null); } }
  for (const [id, m] of lies) if (!at(id)?.disc || at(id).done || S.over) { scene.remove(m); lies.delete(id); }
  for (const p of S.players) { const a = at(p.id); if (p.gone || !a?.disc || a.done || S.over) continue; const m = lies.get(p.id); if (m?.key === `${a.disc}`) continue; if (m) scene.remove(m); const o = proDisc(a.with ?? fly?.e.t?.disc ?? p.bag[0]); o.key = `${a.disc}`; o.position.set(...a.disc.slice(0, 3)); o.quaternion.setFromUnitVectors(UP, tmp.set(...a.disc.slice(3))); scene.add(o); lies.set(p.id, o); }
}
const clean = () => { for (const [, g] of people) g.gone(); people.clear(); for (const [, m] of lies) scene.remove(m); lies.clear(); trail.visible = shadow.visible = arrow.visible = false; for (const m of shown.values()) m.visible = false; PRESS[0].set(999, 999, 0); PRESS[1].set(999, 999, 0); fly = sent = pull = null; };

const on = {
  state(S2, e) { queue.push([S2, e]); pump(); },
  aim(id, a) { if (!S || S.turn !== id || busy || mode !== 'watch') return; const g = people.get(id), p = person(S, id); if (!g || !p.bag.includes(a.disc)) return; hands(g, a.disc); const [x, z] = Golfer.spot(at(id).lie, a); g.at.x = x; g.at.z = z; g.aim(a, a.power); },
  say(id, i) { if (QUICK[i]) said.set(id, [QUICK[i], clock]); },
  link(up) { $('gone').hidden = up; }, no(code, what) { const t = WHY[code] || WHY.error; if (what === 'throw') { sent = null; if (mode === 'send') turn(); hint(t); } else if (!$('setup').hidden) $('setupSaid').textContent = t; else if (code !== 'late') hint(t); },
  gone(code) { leave(); $('palsSaid').textContent = WHY[code] || WHY.off; open('pals'); },
};
const WHY = { none: 'No round has that code. Check it and try again.', started: 'That round has already started.', full: 'That round is full.', off: 'Can\u2019t reach the server. Check your connection and try again.', busy: 'Too many tries. Wait a minute and try again.', elsewhere: 'This round is open in another window.', turn: 'It is not your turn.', skip: 'They are back, so their turn was not skipped.', host: 'Only the player who started the round can do that.', error: 'Something went wrong. Please try again.' };
const QUICK = ['Nice throw!', 'Great putt!', 'Good luck!', 'So close!', 'Ouch!', 'Good round!'];
// Leaving a round starts a new run. Anything still playing out from the old one stops at its next step
let run = 0; const QUIT = {}, live = async p => { const r = run, v = await p; if (r !== run) throw QUIT; return v; };
async function pump() {
  if (busy) return; const r = run; busy = true; try { while (queue.length) { const [S2, e] = queue.shift(); await show(S2, e, queue.length > 4); } } catch (x) { if (x !== QUIT) console.error(x); } if (r !== run) return; busy = false; if (S && table) next();
}
async function show(S2, e, fast) {
  const was = S; if (S2.phase === 'lobby') { S = S2; if (was && was.phase !== 'lobby') { clean(); shut(); } return; }
  const moved = !was || was.phase === 'lobby' || was.k !== S2.k || here !== holeOf(S2) || mode === 'home' || mode === 'load';
  if (e.kind === 'throw' && !moved && !fast && was.phase === 'play') { await flight(S2, e); return; }
  S = S2; if (moved && S.phase === 'play') return enter(); if (S.phase === 'done' && !was?.kept) { finale(); return; }
  if (S.phase === 'play' && !document.hidden) gather(fast);
}
async function enter() {   // walk onto a new hole
  const n = holeOf(S), wind = windOf(S, NORTH[n]); shut(); mode = 'load'; ui(); await live(fade(true, `Hole ${n}`, 'Loading')); for (;;) { try { await live(land(n, S.opts.mood, wind, skyFor(S))); break; } catch (x) { if (x === QUIT) throw x; console.error(x); $('fadeSaid').textContent = 'Could not load. Trying again'; await live(wait(3)); } } clean(); gather(true); cardOpen = false; line = null; frames = 0;
  const started = S.players.some(p => at(p.id)?.n); mode = 'intro'; after = 0; ui(); move(0); warm(); fade(false); const first = person(S, S.turn); tell(`Hole ${n}`, S.k && !started && S.players.length > 1 && first ? `${first.id === table.id ? 'You have' : `${first.name} has`} honors` : `Par ${PARS[n - 1]}. ${FEET[n - 1]} ft`);
  if (!started && !still) await live(Promise.race([wait(4.2), new Promise(r => { waitTap = r; })])); else await live(wait(.9)); waitTap = null; tell(); const j = S.list[S.k + 1]; if (j) setTimeout(() => fetchHole(j).catch(() => {}), 2500);
}
const NORTH = [0, -.969, 1.449, 2.688, 1.673, -.841, 2.002, -3.042, 2.247, -2.628, -2.755, -3.127, -1.493, -2.618, 1.867, .393, -2.396, .57, -.128];   // the way each hole runs, as in its hole.json
function next() {   // everything has been shown: whose move is it?
  if (S.phase === 'lobby') return lobby(); if (S.phase === 'done') return finale();
  if (S.over) { if (!cardOpen) { cardOpen = true; mode = 'scores'; ui(); cheer(); setTimeout(() => { if (S?.over && mode === 'scores') { openCard(true); } }, 900); } else refreshCard(); table.shown(); return; }
  if (S.turn === table.id) { if (mode !== 'turn' && mode !== 'pull' && mode !== 'send' && mode !== 'scout') turn(); } else { if (mode !== 'watch') { mode = 'watch'; turnAt = clock; } ui(); } hud(); table.shown();
}
function cheer() { const rows = ranked(S), best = Math.min(...rows.map(r => S.cards[r.p.id][S.k]?.n ?? 99)); for (const r of rows) people.get(r.p.id)?.feel(S.cards[r.p.id][S.k]?.n === best ? 'cheer' : 'stand'); }

/* Your turn */
const REACH = DISCS.map((_, disc) => Math.hypot(...play({ disc, power: 1, aim: 0, tilt: 0, loft: 5, hand: 1 }, { wind: [0, 0], near: () => [], height: () => 0, wet: () => false, out: () => false, pin: { x: 999, y: 0, z: 999 } }).s.p.filter((_, i) => i !== 1)));
const suits = d => { const bag = my().bag, able = bag.filter(i => REACH[i] > d * 1.04 + 4); return able.length ? able.reduce((a, b) => REACH[b] < REACH[a] ? b : a) : bag.reduce((a, b) => REACH[b] > REACH[a] ? b : a); };
const from = () => at(table.id).lie;
function turn() {
  const a = at(table.id), d = away(a.lie), key = `${S.k}.${a.n}.${a.pen}`; if (lined !== key || !line) { lined = key; const putt = a.n > 0 && d < 14; line = { aim: +(bearing(a.lie) / DEG).toFixed(2), tilt: 0, hand: save.hand || 1, putt, disc: putt ? my().bag[0] : suits(d), loft: putt ? 9 : 5 }; } mode = 'turn'; sent = null; pull = null; turnAt = clock; kit(); ui(); share_(true);
}
function kit() {
  const d = DISCS[line.disc], far = away(from()), tap = at(table.id).n > 0 && far <= TAP; const c = $('held').querySelector('canvas').getContext('2d'); c.clearRect(0, 0, 160, 160); c.drawImage(face(line.disc), 0, 0); $('discName').textContent = d.name; $('discIs').textContent = `${d.kind} ${d.numbers.join(' / ').replaceAll('-', '\u2212')}`; document.documentElement.style.setProperty('--disc', d.color);
  const right = line.hand > 0; $('hand').textContent = right ? 'Backhand' : 'Forehand'; $('hand').hidden = line.putt; $('style').hidden = far > 22 || !at(table.id).n; $('style').textContent = line.putt ? 'Switch to a throw' : 'Switch to a putt'; $('loft').max = line.putt ? 30 : 16; $('loft').value = line.loft; $('tilt').value = line.tilt; $('tiltL').textContent = right ? 'Hyzer' : 'Anhyzer'; $('tiltR').textContent = right ? 'Anhyzer' : 'Hyzer'; $('tiltRow').hidden = line.putt;
  for (const k of ['held', 'ways']) $(k).hidden = tap; $('loft').closest('label').hidden = tap; if (tap) $('tiltRow').hidden = true; $('set').textContent = tap ? 'Tap in' : line.putt ? 'Ready to putt' : 'Set line'; $('set').dataset.tap = tap ? 1 : ''; for (const m of shown.values()) m.visible = false;
}
let told = '', toldAt = 0; function share_(now) { if (!line || !table || table.solo) return; const t = `${line.aim.toFixed(1)},${line.tilt},${line.hand},${line.putt},${line.disc},${(pull?.power || 0).toFixed(1)}`; if (t === told && !now || clock - toldAt < .25 && !now) return; told = t; toldAt = clock; table.aim({ aim: line.aim, tilt: line.tilt, hand: line.hand, putt: line.putt, disc: line.disc, power: pull?.power || 0 }); }
// How hard to throw this line to come to the pin, trees aside
function guide() {
  const u = $('power').querySelector('u'); u.hidden = true; if (save.guide === false) return; const h = { ...hole, wood: null, near: () => [] }, l = from(), d = away(l); let best = null; const good = []; for (let p = .04; p <= 1; p += .03) { const o = play({ ...line, aim: bearing(l) / DEG, power: p }, h, l), gone = o.in ? 0 : Math.abs(Math.hypot(o.s.p[0] - l.x, o.s.p[2] - l.z) - d); if (o.in) good.push(p); if (!best || gone < best[0]) best = [gone, p]; }
  if (good.length) best = [0, good[good.length >> 1]]; if (best[0] < Math.max(3, d * .12)) { u.hidden = false; u.style.top = `${(1 - best[1]) * 100}%`; }
}
const sway = () => { if (!line.putt || still && false) return 0; const d = away(from()), t = clock - turnAt; return clamp(d * .3, .4, 5) * (Math.sin(t * 2.5) * .8 + Math.sin(t * 4.1 + 1) * .2); };
const aimNow = () => line.aim + (mode === 'pull' ? sway() : 0);
function letGo(power) { const t = { disc: line.disc, hand: line.hand, power: +power.toFixed(4), aim: +aimNow().toFixed(2), tilt: line.putt ? 0 : line.tilt, loft: line.loft, putt: line.putt }; save.hand = line.hand; keep(); sound.tap(18); mode = 'send'; sent = { t, age: 0 }; ui(); table.do({ do: 'throw', t }); }

/* A throw, from the hand to rest */
async function flight(S2, e) {
  const own = e.id === table.id, g = people.get(e.id), p = person(S2, e.id), a2 = S2.at[e.id]; shut();
  if (e.tap) { S = S2; mode = 'rest'; fly = { e, tap: true, x: hole.pin.x, z: hole.pin.z }; after = 0; ui(); sound.play('tray', 9); world.ring = .5; if (!own) g?.feel('cheer'); await verdict(e, own, p); gather(); return; }
  a2.with = e.t.disc; if (g && !own) { if (mode !== 'watch') { mode = 'watch'; ui(); } const [x, z, f] = Golfer.spot(e.from, e.t); if (g.mode === 'walk' || Math.hypot(g.at.x - x, g.at.z - z) > .6) { g.go(x, z, f); for (let i = 0; i < 60 && g.mode === 'walk' && Math.hypot(g.at.x - x, g.at.z - z) > .3; i++) await live(wait(.1)); } g.at.x = x; g.at.z = z; hands(g, e.t.disc); if (g.mode !== 'aim') { g.aim(e.t, 0); await live(wait(.6)); } g.throw(e.t); await live(wait(RELEASE)); hands(g, null); }
  else if (g) { while (sent && sent.age < .25) await live(wait(.03)); const [x, z, f] = Golfer.spot(e.from, e.t); g.place(x, z, f); hands(g, null); g.throw(e.t); g.t = RELEASE; }
  sound.play('throw', e.t.putt ? 6 : 18); const old = lies.get(e.id); if (old) { scene.remove(old); lies.delete(e.id); }
  await live(new Promise(done => { fly = { e, t: e.t, s: release(e.t, e.from, hole), spin: 0, acc: 0, n: 0, slow: 1, own, done, tip: -1 }; trail.geometry.attributes.position.array.fill(0); trail.geometry.setDrawRange(0, 0); trail.material.color.set(DISCS[e.t.disc].color); trail.visible = !e.t.putt; shadow.visible = true; mode = 'fly'; mine(e.t.disc).visible = true; arrow.visible = false; sent = null; ui(); }));
  sound.slide(0); shadow.visible = false; const m = mine(e.t.disc); m.position.set(...e.rest.slice(0, 3)); m.quaternion.setFromUnitVectors(UP, tmp.set(...e.rest.slice(3))); PRESS[0].set(e.rest[0], e.rest[2], 0); PRESS[1].set(999, 999, 0); fly.x = e.rest[0]; fly.z = e.rest[2]; mode = 'rest'; after = 0; S = S2; ui(); hud(); if (e.in) { g?.feel('cheer'); if (e.n === 1) sound.tap([70, 50, 50, 40, 90]); } else if (e.ob || e.metal) g?.feel('sigh');
  await verdict(e, own, p); m.visible = false; trail.visible = false; gather(); fly = null;
}
async function verdict(e, own, p) {
  const par = PARS[holeOf(S) - 1], n = e.n + e.pen, name = own ? '' : p.name; await live(wait(e.in ? .5 : .35)); if (e.done) tell(called({ n, one: e.n === 1 && e.in, up: e.done === 'up' }, par), e.done === 'up' ? `${n} strokes is the most on one hole` : e.tap || e.n === 1 ? '' : `From ${feet(Math.hypot(e.from.x - hole.pin.x, e.from.z - hole.pin.z))}`, name); else if (e.ob) tell('Out of bounds', '1 stroke penalty', name); else tell(feet(e.far), 'to the pin', name);
  await live(Promise.race([wait(e.done ? 2.4 : own ? 2 : 1.7), new Promise(r => { waitTap = r; })])); waitTap = null; tell();
}
function tell(big, small, top) { const s = $('say'); if (!big) { s.className = ''; return; } s.replaceChildren(...(top ? [el('small', { textContent: top })] : []), big, ...(small ? [el('span', { textContent: small })] : [])); s.className = mode === 'intro' ? 'on high' : 'on'; }
const hears = (what, v) => { const h = fly.s.p[1] - hole.pin.y; if (what === 'slide') return; const w = what === 'metal' ? h > 1.3 ? 'band' : h > .48 ? 'tray' : 'pole' : what === 'chains' && fly.s.ace ? 'ace' : what; sound.play(w, v); if (fly.own) sound.tap(w === 'ace' ? [40, 40, 60] : w === 'ground' ? 9 : w === 'leaves' ? 12 : 32); if (what === 'leaves' || what === 'tree') burst(V(...fly.s.p), '#6f8c34', what === 'tree' ? 8 : 16, 2.2, 4); if (what === 'splash') burst(V(...fly.s.p), '#dfeff5', 40, 4, 3); if (what === 'chains') world.ring = 1; };

/* What is on screen */
const PAGES = ['pals', 'setup', 'golfer', 'bag', 'card', 'map', 'stats', 'help', 'settings']; let back = null;
const open = (id, then) => { back = then || null; for (const p of PAGES) $(p).hidden = p !== id; $(id).scrollTop = 0; ui(); }, shut = () => { if (document.activeElement?.blur) document.activeElement.blur(); for (const p of PAGES) $(p).hidden = true; const b = back; back = null; if (b) b(); ui(); }, paged = () => PAGES.some(p => !$(p).hidden);
const hint = (t, cls = '') => { $('hint').textContent = t; $('hint').className = cls; $('hint').hidden = !t; };
function ui() {
  const p = paged(), T_ = mode === 'turn', on_ = (id, k) => { $(id).hidden = !k; }, playing = !['home', 'load', 'done', 'scores', 'look'].includes(mode); on_('home', mode === 'home' && !p); on_('hud', playing && mode !== 'intro' && !p); on_('side', ['turn', 'watch', 'scout'].includes(mode) && !p); on_('kit', T_ && !p); on_('back', mode === 'pull'); on_('power', mode === 'pull'); on_('talk', mode === 'watch' && !p && !fly); $('tags').hidden = p && $('golfer').hidden || mode === 'home'; $('scout').textContent = mode === 'scout' ? 'Back' : 'See the pin';
  if (mode === 'pull') hint(line.putt ? 'Pull back, then let go when the arrow points at the pin' : 'Pull back for power, let go to throw'); else if (mode === 'scout') hint('Drag to look around'); else if (T_ && !save.aimed && !p) hint('Drag to aim', 'high'); else hint(''); if (T_ || mode === 'pull') arrow.visible = !(at(table.id).n && away(from()) <= TAP); else arrow.visible = false; if (!T_ && mode !== 'pull' && mode !== 'send' && !fly) for (const m of shown.values()) m.visible = false; if (mode === 'watch') watching();
}
function hud() {
  if (!S || S.phase !== 'play' || !hole) return; const n = holeOf(S), id = mode === 'fly' || mode === 'rest' ? fly?.e.id : S.turn || table.id, a = at(id) || at(table.id); $('toPin').textContent = a.done ? 'In' : feet(away(a.lie)); $('holeIs').textContent = `Hole ${n}, par ${PARS[n - 1]}`; const done = a.n + a.pen; $('throwIs').textContent = a.done ? '' : done ? `Throwing ${done + 1}` : 'Tee shot'; $('mph').textContent = hole.mph;
  const all = S.players.filter(p => !p.gone); $('order').replaceChildren(...(all.length < 2 ? [] : S.order.map(id => person(S, id)).filter(p => p && !p.gone).map(p => { const b = at(p.id), t = total(S, p.id), o = el('li', { className: S.turn === p.id ? 'now' : '' }, dot(p), `${p.id === table.id ? 'You' : p.name}${p.on ? '' : ' (offline)'}`, el('b', { textContent: over(t.over) }), b.done ? ' in' : ''); return o; })));
}
function watching() {
  const p = person(S, S.turn); if (!p) return; $('who').textContent = p.away ? '' : p.on ? `${p.name} is up` : `${p.name} lost connection`; const slow = p.on && S.host === table.id && clock - turnAt > 75, off = !p.on && clock - turnAt > 8; $('skipGo').hidden = !(slow || off) || !!p.bot; $('skipGo').textContent = 'Skip turn'; $('skipGo').onclick = () => table.do({ do: 'skip', who: p.id, slow }); $('quick').hidden = table.solo;
}
$('quick').replaceChildren(...QUICK.map((t, i) => { const b = el('button', { className: 'chip', textContent: t }); b.addEventListener('click', () => { table.say(i); said.set(table.id, [t, clock]); }); return b; }));

/* Scorecard and results */
function openCard(end) { open('card', null); $('card').dataset.end = end ? 1 : ''; refreshCard(); }
function refreshCard() {
  if (!S || $('card').hidden) return; const end = !!$('card').dataset.end, done = S.phase === 'done'; $('cardIs').textContent = done ? 'Final results' : end ? `Hole ${holeOf(S)} done` : 'Scorecard'; $('cardShut').hidden = end; $('results').hidden = !end; if (end) $('results').replaceChildren(...results(S)); $('cards').replaceChildren(...tables(S)); $('facts').hidden = !done; if (done) $('facts').replaceChildren(el('h3', { textContent: 'Your round' }), facts(S, table.id));
  const ready = S.ready.includes(table.id), last = S.k + 1 >= S.list.length, b = $('nextGo'); b.hidden = !end || !done && ready || done && !table.solo && S.host !== table.id; b.textContent = done ? 'Play again' : last ? 'See final results' : `Go to hole ${S.list[S.k + 1]}`; const wait_ = S.players.filter(p => !p.gone && p.on && !p.bot && !S.ready.includes(p.id)); $('waiting').textContent = end && !done && ready && wait_.length ? `Waiting for ${wait_.map(p => p.name).join(', ')}` : done && !table.solo && S.host !== table.id ? `${person(S, S.host)?.name || 'The host'} can start another round` : ''; $('shareScore').hidden = $('leaveGo').hidden = !done;
}
function finale() { if (mode !== 'done') { mode = 'done'; if (!S.kept) { record(save, S, table.id); keep(); } const rows = ranked(S); for (const [id, g] of people) g.feel(rows.find(r => r.p.id === id)?.rank === 1 ? 'cheer' : 'stand'); } if (!S.kept) $('card').scrollTop = 0; S.kept = true; if (!$('card').dataset.end || $('card').hidden) openCard(true); else refreshCard(); }
$('nextGo').addEventListener('click', () => { if (S.phase === 'done') { if (table.solo) { const o = S.opts, bots = S.players.filter(p => p.bot).map(p => p.bot - 1); leave(true); startSolo(o, bots); } else table.do({ do: 'again' }); } else table.do({ do: 'ready', k: S.k }); });
$('shareScore').addEventListener('click', () => send(share(S, table.id), $('shareScore'), 'Share result')); $('leaveGo').addEventListener('click', () => { leave(); });
async function send(text, b, was, url) { try { if (navigator.share && matchMedia('(pointer: coarse)').matches) return await navigator.share(url ? { text, url } : { text }); } catch (e) { if (e.name === 'AbortError') return; } try { await navigator.clipboard.writeText(url ? `${text} ${url}` : text); b.textContent = 'Copied'; } catch { b.textContent = 'Could not copy'; } setTimeout(() => { b.textContent = was; }, 1800); }
$('cardGo').addEventListener('click', () => openCard(false));

/* Map: the aerial photo of the hole, with everyone's disc on it */
$('mapGo').addEventListener('click', () => {
  open('map'); const d = hole.real, c = $('mapView'), k = c.getContext('2d'), img = fetchedLook.near.image, x0 = -34, x1 = 34, z0 = -hole.L - 22, z1 = 16, s = Math.min(1000 / (x1 - x0), 1500 / (z1 - z0)); c.width = (x1 - x0) * s; c.height = (z1 - z0) * s; const px = x => (x - x0) * s, pz = z => (z - z0) * s, w = img.width / (d.side * 2), h = img.height / (d.nz - 1); $('mapIs').textContent = `Hole ${here}`;
  k.save(); k.filter = 'brightness(1.12)'; k.translate(0, c.height); k.scale(1, -1); k.drawImage(img, (x0 + d.side) * w, img.height - (z1 - d.z0) * h, (x1 - x0) * w, (z1 - z0) * h, 0, 0, c.width, c.height); k.restore();   // the photo is kept upside down for the graphics card
  k.fillStyle = 'rgb(200 40 20 / .34)'; for (let x = x0; x < x1; x += .5) for (let z = z0; z < z1; z += .5) if (hole.out(x, z)) { const u = Math.round(px(x)), v = Math.round(pz(z)); k.fillRect(u, v, Math.round(px(x + .5)) - u, Math.round(pz(z + .5)) - v); } k.strokeStyle = '#fff'; k.lineWidth = 4; k.setLineDash([14, 12]); k.beginPath(); k.moveTo(px(0), pz(0)); k.lineTo(px(hole.pin.x), pz(hole.pin.z)); k.stroke(); k.setLineDash([]); k.beginPath(); k.arc(px(hole.pin.x), pz(hole.pin.z), 10.06 * s, 0, 7); k.stroke();
  const pt = (x, z, r, f, t) => { k.beginPath(); k.arc(px(x), pz(z), r, 0, 7); k.fillStyle = f; k.fill(); k.strokeStyle = '#0a1d14'; k.lineWidth = 5; k.stroke(); if (t) { k.font = `700 ${Math.round(c.width / 20)}px "Barlow Condensed", sans-serif`; const right = px(x) > c.width * .68; k.textAlign = right ? 'right' : 'left'; k.lineWidth = 9; k.lineJoin = 'round'; k.strokeText(t, px(x) + (right ? -26 : 26), pz(z) + 13); k.fillStyle = '#fff'; k.fillText(t, px(x) + (right ? -26 : 26), pz(z) + 13); } };
  pt(0, 0, 11, '#fff', 'Tee'); pt(hole.pin.x, hole.pin.z, 15, '#ffd23f', 'Pin'); for (const p of S.players) { const a = at(p.id); if (a && a.n && !a.done && !p.gone) pt(a.lie.x, a.lie.z, 13, color(p), p.id === table.id ? 'You' : p.name); } $('mapSaid').textContent = `${FEET[here - 1]} ft from tee to pin. The circle is 33 ft, and red is out of bounds.`;
});

/* Bag */
function bag(during) {
  const n = () => { $('bagSaid').textContent = during ? 'Pick the disc for this throw.' : `${save.bag.length} of ${ROOM} discs. Tap to add or take out. Faster discs are lower down.`; $('bagIs').textContent = during ? 'Pick a disc' : 'My bag'; }; n(); open('bag', during ? () => { kit(); share_(true); } : () => { save.bag = bagOf(save.bag); keep(); if (S?.phase === 'lobby') table.do({ do: 'me', ...me() }); });
  const list = during ? my().bag : DISCS.map((_, i) => i); $('discs').replaceChildren(...list.map(i => { const d = DISCS[i], held = () => during ? line.disc === i : save.bag.includes(i), pic = document.createElement('canvas'); pic.width = pic.height = 160; setTimeout(() => pic.getContext('2d').drawImage(face(i), 0, 0), 0); const b = el('button', { className: 'disc' }, pic, el('span', {}, el('b', { textContent: d.name }), el('small', { textContent: `${d.kind}. ${ABOUT(d.numbers)}` })), el('span', { className: 'nums' }, d.numbers.join(' / ').replaceAll('-', '\u2212'), el('small', { textContent: `${Math.round(REACH[i] * 3.28 / 10) * 10} ft` }))); b.setAttribute('aria-pressed', held());
    b.addEventListener('click', () => { if (during) { line.disc = i; return shut(); } if (held()) { if (save.bag.length < 3 || d.kind === 'Putter' && save.bag.filter(j => DISCS[j].kind === 'Putter').length < 2) { $('bagSaid').textContent = save.bag.length < 3 ? 'Keep at least 2 discs.' : 'Keep at least one putter.'; return; } save.bag = save.bag.filter(j => j !== i); } else { if (save.bag.length >= ROOM) { $('bagSaid').textContent = 'Your bag is full. Take a disc out first.'; return; } save.bag = [...save.bag, i].sort((a, b) => a - b); } keep(); b.setAttribute('aria-pressed', held()); n(); }); return el('li', {}, b); }));
}
const ABOUT = ([, , t, f]) => t <= -2 ? 'Drifts right, easy to throw far' : f >= 3 && t >= 0 ? 'Hooks left early, fights wind' : t < 0 ? 'Straight, soft finish left' : 'Straight, then left';
$('held').addEventListener('click', () => bag(true)); $('bagGo').addEventListener('click', () => bag(false));

/* My golfer */
function dressing() {
  mode = 'look'; const g = hero(), choose = (t, k, names, colors) => { const row = el('div', { className: colors ? 'dots' : `pick${names.length > 5 ? ' wrap' : ''}` }); row.append(...names.map((n, i) => { const b = el('button', { type: 'button', textContent: colors ? '' : n }); if (colors) { b.style.setProperty('--c', colors[i]); b.setAttribute('aria-label', n); } b.setAttribute('aria-pressed', save.look[k] === i); b.addEventListener('click', () => { save.look = { ...save.look, [k]: i }; keep(); g.dress(save.look); for (const [j, o] of [...row.children].entries()) o.setAttribute('aria-pressed', j === i); }); return b; })); return el('div', {}, el('h3', { textContent: t }), row); };
  $('looks').replaceChildren(choose('Shirt', 'shirt', SHIRTS.map(s => s[1]), SHIRTS.map(s => s[0])), choose('Hat', 'hat', HATS), choose('Hair', 'hair', HAIR), choose('Hair color', 'tone', ['Black', 'Brown', 'Light brown', 'Blond', 'Red', 'Gray'], TONES), choose('Skin', 'skin', SKINS.map((_, i) => `Skin tone ${i + 1}`), SKINS), choose('Bottoms', 'legs', LEGS.map(l => l[1])), choose('Build', 'build', BUILDS)); open('golfer', () => { mode = 'home'; });
}
$('golferGo').addEventListener('click', dressing); for (const i of document.querySelectorAll('.nick')) { i.value = save.name || ''; i.addEventListener('input', () => { save.name = i.value; keep(); for (const o of document.querySelectorAll('.nick')) if (o !== i) o.value = i.value; }); i.addEventListener('change', () => { if (S?.phase === 'lobby') table.do({ do: 'me', ...me() }); }); }

/* Starting a round */
let with_ = false; $('oneHole').replaceChildren(...PARS.map((p, i) => new Option(`Hole ${i + 1}. ${FEET[i]} ft`, i + 1)));
function drawOpts(o, can) { for (const g of document.querySelectorAll('[data-o]')) for (const b of g.children) { b.setAttribute('aria-pressed', o[g.dataset.o] === b.dataset.v); } $('oneHole').hidden = o.list !== 'one'; $('oneHole').value = o.hole; $('opts').disabled = !can; }
const setOpt = o => { save.opts = { ...save.opts, ...o }; keep(); if (with_) table?.do({ do: 'opts', opts: save.opts }); else drawOpts(save.opts, true); };
for (const g of document.querySelectorAll('[data-o]')) for (const b of g.children) b.addEventListener('click', () => setOpt({ [g.dataset.o]: b.dataset.v })); $('oneHole').addEventListener('change', e => setOpt({ hole: +e.target.value }));
$('bots').replaceChildren(...BOTS.map((b, i) => { const o = el('button', { innerHTML: `${b.name}<br><small>${b.level[0].toUpperCase()}${b.level.slice(1)}</small>` }); o.setAttribute('aria-pressed', save.bots.includes(i)); o.addEventListener('click', () => { save.bots = save.bots.includes(i) ? save.bots.filter(j => j !== i) : [...save.bots, i].sort(); keep(); o.setAttribute('aria-pressed', save.bots.includes(i)); }); return o; }));
$('soloGo').addEventListener('click', () => { with_ = false; $('setupIs').textContent = 'New round'; $('setupOut').textContent = 'Close'; $('invite').hidden = $('hereBox').hidden = true; $('botBox').hidden = $('startGo').hidden = false; $('nameBox').hidden = true; $('setupSaid').textContent = ''; drawOpts(save.opts, true); open('setup'); });
function startSolo(opts, bots, from) { stop(); if (!from) forget(); S = null; clean(); table = solo({ me: me(), opts, bots, from, land: () => hole, on }); }
$('startGo').addEventListener('click', () => { sound.wake(); if (with_) table.do({ do: 'start' }); else { shut(); startSolo(save.opts, save.bots); } }); $('resume').addEventListener('click', () => { sound.wake(); if (save.room && Date.now() - save.room.at < 1.2e8) return join(save.room.code); const s = saved(); if (s) startSolo(null, null, s); else home(); });
$('palsGo').addEventListener('click', () => { $('palsSaid').textContent = ''; open('pals'); }); $('code').addEventListener('input', e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });
function join(code) { stop(); S = null; with_ = true; $('palsSaid').textContent = 'Joining'; if ($('pals').hidden) open('pals'); table?.close(); table = friends({ code, me, on }); save.room = { code, at: Date.now() }; keep(); }
const named = () => { if (tidy(save.name)) return true; $('palsSaid').textContent = 'Type your name first, so your friends know who you are.'; document.querySelector('#pals .nick').focus(); return false; };
$('joinForm').addEventListener('submit', e => { e.preventDefault(); sound.wake(); const c = $('code').value.trim(); if (c.length !== 5) { $('palsSaid').textContent = 'The code has 5 letters or numbers.'; return; } if (named()) { $('code').blur(); join(c); } });
$('hostGo').addEventListener('click', async () => { sound.wake(); if (!named()) return; $('hostGo').disabled = true; $('palsSaid').textContent = 'Getting a code'; try { const c = await host(); fresh_ = true; join(c); } catch (e) { $('palsSaid').textContent = WHY[e.message] || WHY.off; } $('hostGo').disabled = false; }); let fresh_ = false;
function lobby() {
  const boss = S.host === table.id; if (fresh_ && boss) { fresh_ = false; table.do({ do: 'opts', opts: save.opts }); } mode = 'home'; with_ = true; if ($('setup').hidden && $('bag').hidden) open('setup'); $('setupIs').textContent = boss ? 'Your round' : `${person(S, S.host)?.name || ''}\u2019s round`; $('setupOut').textContent = 'Leave'; $('invite').hidden = $('hereBox').hidden = false; $('botBox').hidden = true; $('nameBox').hidden = false; $('codeIs').textContent = table.code; drawOpts(S.opts, boss); $('startGo').hidden = !boss; $('setupSaid').textContent = boss ? '' : ''; $('startGo').textContent = S.players.filter(p => p.on).length > 1 ? 'Start round' : 'Start alone';
  $('here').replaceChildren(...S.players.map(p => el('li', {}, dot(p), p.name, el('small', { textContent: [p.id === table.id && 'You', p.id === S.host && 'Host', !p.on && 'Offline'].filter(Boolean).join(', ') })))); if (!boss) $('here').append(el('li', {}, el('small', { textContent: 'Waiting for the host to start', style: 'margin:0' })));
}
const link = () => `${location.origin}${location.pathname}?join=${table.code}`; $('shareGo').addEventListener('click', () => send('Play disc golf with me at Crockett Park.', $('shareGo'), 'Share link', link())); $('copyGo').addEventListener('click', async () => { try { await navigator.clipboard.writeText(link()); $('copyGo').textContent = 'Copied'; } catch { $('copyGo').textContent = 'Could not copy'; } setTimeout(() => { $('copyGo').textContent = 'Copy link'; }, 1800); });
$('setupOut').addEventListener('click', () => { if (with_ && table) leave(); else shut(); });
function stop() { run++; busy = false; queue.length = 0; const f = fly; fly = null; f?.done?.(); waitTap?.(); waitTap = null; tell(); sound.slide(0); fade(false); }
function leave(quiet) { const t = table; stop(); mode = 'home'; if (t) { if (!t.solo && S) { t.do({ do: 'leave' }); } t.quiet = true; if (t.solo) t.close(); else setTimeout(() => t.close(), 300); if (!t.solo) { delete save.room; keep(); } } table = null; S = null; $('gone').hidden = true; if (!quiet) home(); }
async function home() { clean(); shut(); mode = 'home'; const s = saved(), room = save.room && Date.now() - save.room.at < 1.2e8; $('resume').hidden = !s && !room; $('resume').textContent = room ? `Rejoin round ${save.room.code}` : s ? `Continue at hole ${holeOf(s)}` : ''; hero(); ui(); }
function hero() { let g = people.get('hero'); if (!g) { g = new Golfer(save.look); people.set('hero', g); scene.add(g.root); } else g.dress(save.look); const p = hole.pin; g.place(p.x + .95, p.z + .35, Math.PI - .25); hands(g, save.bag[1] ?? save.bag[0]); return g; }

/* Settings, stats, help */
const vol = { music: 35, sfx: 100, ...save.vol }; function ears() { sound.volume(vol.sfx / 100, vol.music / 100); for (const k of ['music', 'sfx']) { $(k).value = vol[k]; $(k + 'N').textContent = vol[k] || 'Off'; } sound.buzz(!save.calm); $('buzz').textContent = save.calm ? 'Off' : 'On'; $('guide').textContent = save.guide === false ? 'Off' : 'On'; }
for (const k of ['music', 'sfx']) $(k).addEventListener('input', e => { vol[k] = +e.target.value; save.vol = vol; keep(); sound.wake(); ears(); }); $('sfx').addEventListener('change', () => sound.play('chains', 14)); $('buzz').addEventListener('click', () => { save.calm = !save.calm; keep(); ears(); sound.tap(30); }); $('buzzRow').hidden = !navigator.vibrate; $('guide').addEventListener('click', () => { save.guide = save.guide === false; keep(); ears(); });
const menu = () => { $('quitGo').hidden = !table; $('quitGo').textContent = table?.solo ? 'Save and go home' : 'Leave this round'; $('quitGo').dataset.sure = ''; open('settings'); }; $('gear').addEventListener('click', menu); $('setGo').addEventListener('click', menu);
$('quitGo').addEventListener('click', () => { if (!table.solo && !$('quitGo').dataset.sure) { $('quitGo').dataset.sure = 1; $('quitGo').textContent = 'Tap again to leave. You can\u2019t come back in.'; return; } leave(); });
$('statsGo').addEventListener('click', () => { $('statsIn').replaceChildren(...stats(save)); open('stats'); }); $('helpGo').addEventListener('click', () => open('help')); for (const b of document.querySelectorAll('.shut')) b.addEventListener('click', shut); ears(); sound.load();

/* Controls */
const reach = () => Math.min(innerHeight * .34, 300), power = e => clamp((e.clientY - pull.y - 14) / reach(), 0, 1), meter = p => { $('power').firstElementChild.style.clipPath = `inset(${(100 - p * 100).toFixed(1)}% 0 0 0)`; };
$('view').addEventListener('pointerdown', e => { sound.wake(); waitTap?.(); if (pull || !['turn', 'pull', 'scout'].includes(mode)) return; try { $('view').setPointerCapture(e.pointerId); } catch {} pull = { id: e.pointerId, x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, power: 0 }; });
$('view').addEventListener('pointermove', e => {
  if (!pull || e.pointerId !== pull.id) return; const dx = e.clientX - pull.px, dy = e.clientY - pull.py; pull.px = e.clientX; pull.py = e.clientY;
  if (mode === 'turn') { line.aim += dx * (line.putt ? .025 : .06) * (1 + Math.min(4, Math.max(0, Math.abs(dx) - 6) / 8)); if (!save.aimed && Math.abs(e.clientX - pull.x) > 30) { save.aimed = 1; keep(); hint(''); } } else if (mode === 'pull') { meter(pull.power = power(e)); $('hint').classList.toggle('off', pull.power > .02); } else { orbit.a -= dx * .006; orbit.h = clamp(orbit.h + dy * .03, 1.2, 14); }
});
$('view').addEventListener('pointerup', e => { if (!pull || e.pointerId !== pull.id) return; const p = mode === 'pull' ? power(e) : 0; pull = null; meter(0); if (mode === 'pull') $('hint').classList.remove('off'); if (p > .04) letGo(p); }); $('view').addEventListener('pointercancel', () => { pull = null; meter(0); });
addEventListener('keydown', e => { if (mode === 'turn' && e.target.type !== 'range' && /^Arrow(Left|Right)$/.test(e.key)) line.aim += e.key === 'ArrowLeft' ? -.5 : .5; });
$('hand').addEventListener('click', () => { line.hand *= -1; line.tilt *= -1; kit(); }); $('style').addEventListener('click', () => { line.putt = !line.putt; line.loft = line.putt ? 9 : 5; line.tilt = 0; kit(); }); $('tilt').addEventListener('input', e => { const v = +e.target.value; line.tilt = Math.abs(v) < 2 ? 0 : v; }); $('loft').addEventListener('input', e => { line.loft = +e.target.value; });
$('set').addEventListener('click', () => { if ($('set').dataset.tap) { mode = 'send'; sent = { age: 0 }; ui(); return table.do({ do: 'throw', t: { tap: true } }); } mode = 'pull'; turnAt = clock; meter(0); ui(); guide(); }); $('back').addEventListener('click', () => { mode = 'turn'; ui(); });
let wasIn = null; $('scout').addEventListener('click', () => { if (mode === 'scout') { mode = null; if (S.turn === table.id) turn(); else { mode = 'watch'; ui(); } return; } wasIn = mode; orbit = { a: bearing(from()) + Math.PI, h: 4 }; mode = 'scout'; ui(); });

/* Every frame */
let W = 0, H = 0, ratio = 1; const LEVELS = [[2, 1], [1.6, .7], [1.3, .5], [1, .35]]; let seen = [], trial = 0, fixed = false;
function size() { W = innerWidth; H = innerHeight; gl.setSize(W, H, false); cam.aspect = W / H; cam.fov = W < H ? 58 : 44; cam.updateProjectionMatrix(); } addEventListener('resize', size);
function detail(n) { save.detail = n; const [most, grass] = LEVELS[n]; ratio = Math.min(most, devicePixelRatio || 1); gl.setPixelRatio(ratio); size(); if (world) for (const m of world.grass) m.geometry.instanceCount = Math.round(m.userData.full * grass); }
// Picture detail suits the phone: if frames come slowly it steps down, and remembers. Never during a throw
function pace(raw) { if (fixed || self.dg.blind || frames < 40 || raw > 250 || mode === 'load') return; seen.push(raw); if (seen.length < 45 || mode === 'fly' || mode === 'send') { if (seen.length > 400) seen.shift(); return; } const mid = seen.sort((a, b) => a - b)[Math.floor(seen.length * .6)], n = save.detail || 0; seen = []; if (trial && mid > trial * .92) { detail(n - 1); keep(); fixed = true; return; } trial = 0; if (mid > 20 && n < LEVELS.length - 1) { trial = mid; detail(n + 1); keep(); } }
function warm() { const was = []; scene.traverse(o => { was.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; }); gl.render(scene, cam); for (const [o, v, f] of was) { o.visible = v; o.frustumCulled = f; } }
function aimArrow(a, l) { const key = `${a},${l.x},${l.z}`; if (key === aimed) return; aimed = key; const pts = [], ix = [], w = .13, N = 16, s = Math.sin(a), c = Math.cos(a), long = Math.min(1, away(l) / 11); for (let i = 0; i <= N; i++) { const d = (1.6 + i * .62) * long, k = i < N - 3 ? w : i === N - 3 ? w * 3 : w * (N - i); for (const e of [-1, 1]) { const x = l.x + s * d + c * k * e, z = l.z - c * d + s * k * e; pts.push(x, hole.height(x, z) + .1, z); } if (i < N) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } arrow.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); arrow.geometry.setIndex(ix); }
// A place to look from, coming closer until no tree is in the way
function clear(x, y, z, ux, uz, dist, high, turns = [0, .35, -.35, .8, -.8]) { let o; for (const k of [1, .75, .5, .3]) for (const t of turns) { const c = Math.cos(t), s = Math.sin(t), dx = ux * c - uz * s, dz = ux * s + uz * c; o = [x + dx * dist * k, 0, z + dz * dist * k]; o[1] = Math.max(y + high * k, hole.height(o[0], o[2]) + .9); let ok = true; for (let i = 0; i <= 12 && ok; i++) { const q = i / 12; ok = !blocked(hole.wood.near, o[0] + (x - o[0]) * q, o[1] + (y + 1 - o[1]) * q, o[2] + (z - o[2]) * q, .2); } if (ok) return o; } return o; }
const tagOf = new Map(); function tags() {
  const keep_ = new Set(), put = (key, cls, x, y, z, fill) => { tmp.set(x, y, z).project(cam); if (tmp.z > 1 || Math.abs(tmp.x) > 1.15 || Math.abs(tmp.y) > 1.2) return; keep_.add(key); let t = tagOf.get(key); if (!t) { t = el('div', { className: cls }); tagOf.set(key, t); $('tags').append(t); } fill(t); t.style.transform = `translate(${(tmp.x * .5 + .5) * W}px, ${Math.max(46, (-tmp.y * .5 + .5) * H)}px) translate(-50%, -100%)`; }, words = (t, w) => { if (t.said !== w) t.textContent = t.said = w; };
  if (S && table && hole && mode !== 'load' && !$('tags').hidden) { const pin = hole.pin; if (['turn', 'pull', 'fly', 'intro'].includes(mode)) put('pin', 'tag', pin.x, pin.y + 2.8, pin.z, t => words(t, mode === 'fly' ? `${Math.round(Math.hypot(fly.s.p[0] - pin.x, fly.s.p[2] - pin.z) * 3.28)} ft` : 'Pin'));
    for (const p of S.players) { const g = people.get(p.id), talk = said.get(p.id); if (!g?.root.visible || p.id === table.id && !talk || S.players.length < 2) continue; put(p.id, 'name', g.at.x, g.root.position.y + 2.05, g.at.z, t => { const w = talk && clock - talk[1] < 4 ? talk[0] : ''; if (t.key === p.name + w + p.look.shirt) return; t.key = p.name + w + p.look.shirt; t.style.setProperty('--c', color(p)); t.replaceChildren(...(w ? [el('em', { textContent: w })] : []), el('span', { textContent: p.name })); }); } }
  for (const [k, t] of tagOf) if (!keep_.has(k)) { t.remove(); tagOf.delete(k); } for (const [k, v] of said) if (clock - v[1] > 4) said.delete(k);
}
let last = performance.now(); function frame(now) { requestAnimationFrame(frame); const raw = now - last; last = now; if (self.dg.hold || !world || mode === 'load' && !document.hidden && $('fade').classList.contains('on')) return; move(Math.min(.05, raw / 1000), raw); if (!self.dg.blind) gl.render(scene, cam); }
function move(dt, raw = 16) {
  clock += dt; if (!hole) return; frames++; pace(raw); let ease = 1 - Math.exp(-dt * 5), see = null, wide = 1.1; const pin = hole.pin, tall = W < H, mineNow = table && S && S.phase === 'play' && at(table.id);
  if (mode === 'home' || mode === 'look') { const g = people.get('hero'), close = mode === 'look', d = close ? 2.9 : 5.2, a = still ? .2 : .2 + Math.sin(clock * .15) * .16, x = pin.x + (close ? .95 : .5), z = pin.z + .3; E.set(x + Math.sin(a) * d, pin.y + 1.45, z + Math.cos(a) * d); E.y = Math.max(E.y, hole.height(E.x, E.z) + .8); T.set(x, pin.y + (close ? tall ? .25 : 1 : tall ? .75 : 1.2), z); if (!tall) { T.x += Math.cos(a) * .9; } if (g && close) g.face = Math.PI - .25 + (still ? 0 : Math.sin(clock * .5) * .5); see = [pin.x + .5, pin.y + 1, pin.z]; }
  else if (mode === 'intro') { after += dt; const k = still ? 1 : clamp((after - .5) / 3.2, 0, 1), e = k * k * (3 - 2 * k), z = pin.z - 9 + (12.5 - pin.z) * e, up = 4.5 + Math.sin(e * Math.PI) * 9 - e * 1.5; E.set(pin.x * (1 - e) + 3 * Math.sin(e * 3), hole.height(pin.x * (1 - e), z) + up, z); T.set(pin.x, pin.y + 1, pin.z).lerp(tmp.set(0, 1.4, -14), Math.max(0, e * 1.3 - .3)); if (k < .35) T.z = pin.z; ease = after < .1 ? 1 : 1 - Math.exp(-dt * 6); see = [0, 1.4, 0]; }
  else if (mode === 'scout') { E.set(pin.x + Math.sin(orbit.a) * 11, pin.y + orbit.h, pin.z - Math.cos(orbit.a) * 11); E.y = Math.max(E.y, hole.height(E.x, E.z) + .7); T.set(pin.x, pin.y + .8, pin.z); see = [pin.x, pin.y + 1, pin.z]; }
  else if (['turn', 'pull', 'send'].includes(mode) && line && mineNow) {
    const l = mineNow.lie, a = line.aim * DEG, b = aimNow() * DEG, f = [Math.sin(a), -Math.cos(a)], g0 = hole.height(l.x, l.z), d = away(l), back = tall ? 1.95 : 1.8, p = sent?.t ? sent.t.power + .3 * (1 - Math.exp(-sent.age * 6)) : pull?.power || 0; if (sent) sent.age += dt;
    E.set(l.x - f[0] * back, Math.max(g0 + 1.86, hole.height(l.x - f[0] * back, l.z - f[1] * back) + 1.5), l.z - f[1] * back); T.set(l.x + f[0] * 30, g0 + 1.86 - (tall ? mode === 'turn' ? 7.6 : 4.6 : 4) + clamp((pin.y - g0) * 30 / Math.max(12, d), -6, 5) * .5, l.z + f[1] * 30); if (at(table.id).n && d < 9) T.y -= tall ? 1.5 : 1; ease = 1 - Math.exp(-dt * 9);
    const m = mine(line.disc), t = (line.putt ? 0 : line.tilt) * DEG, lo = Math.min(line.loft, 14) * DEG, s = p * .5, n = Math.cos(t) * Math.cos(lo); m.visible = !$('set').dataset.tap; m.position.set(l.x - f[0] * s + Math.cos(a) * -p * .16 * line.hand, g0 + (line.putt ? 1.3 : 1.25) + (still ? 0 : Math.sin(clock * 1.7) * .012), l.z - f[1] * s + Math.sin(a) * -p * .16 * line.hand); pose(m, [Math.sin(t) * Math.cos(a) - f[0] * Math.sin(lo), n, Math.sin(t) * Math.sin(a) - f[1] * Math.sin(lo)], .4); if (arrow.visible) aimArrow(b, l); share_();
  } else if (mode === 'watch' && S?.turn && at(S.turn)) { const l = at(S.turn).lie, a = bearing(l), o = clear(l.x, hole.height(l.x, l.z), l.z, -Math.sin(a) * .98 + Math.cos(a) * -.2, Math.cos(a) * .98 + Math.sin(a) * -.2, 5.4, 2); if (!move.at || move.key !== `${l.x},${l.z}`) { move.at = o; move.key = `${l.x},${l.z}`; } E.set(...move.at); T.set(l.x + Math.sin(a) * 4 + Math.cos(a) * .5, hole.height(l.x, l.z) + (tall ? .7 : 1), l.z - Math.cos(a) * 4 + Math.sin(a) * .5); ease = 1 - Math.exp(-dt * 2.6); see = [l.x, hole.height(l.x, l.z) + 1.1, l.z]; wide = 1.5; if ((clock * 2 | 0) !== ((clock - dt) * 2 | 0)) watching(); }
  else if (mode === 'scores' || mode === 'done') { const a = (still ? 0 : clock * .05) + .4; E.set(pin.x + Math.sin(a) * 8.5, pin.y + 3, pin.z + Math.cos(a) * 8.5); E.y = Math.max(E.y, hole.height(E.x, E.z) + 1); T.set(pin.x, pin.y + 1, pin.z); see = [pin.x, pin.y + 1, pin.z]; wide = 3; }
  if (mode === 'fly' && fly?.s) {
    const { t, s } = fly, close = Math.hypot(s.p[0] - pin.x, s.p[2] - pin.z), goal = close < 9 && s.air && !still && !t.putt ? .42 : t.putt ? .7 : 1; fly.slow += (goal - fly.slow) * Math.min(1, dt * 6); fly.acc += dt * fly.slow; let alive = true; const a = trail.geometry.attributes.position, b = a.array;
    while (fly.acc >= STEP && alive) { fly.acc -= STEP; fly.p = [...s.p]; fly.tn = [...s.n]; alive = step(s, t, hole, hears); if (fly.n % 5 === 0 && fly.n / 5 < TR && s.air) { const i = fly.n / 5, [vx, , vz] = s.v, l = Math.hypot(vx, vz) || 1, rx = -vz / l, rz = vx / l, ry = -(s.n[0] * rx + s.n[2] * rz) / Math.max(.3, s.n[1]), k = .03 / Math.hypot(1, ry); b.set([s.p[0] - rx * k, s.p[1] - ry * k, s.p[2] - rz * k, s.p[0] + rx * k, s.p[1] + ry * k, s.p[2] + rz * k], i * 6); fly.tip = i; } fly.n++; }
    const k = alive ? fly.acc / STEP : 1, p0 = fly.p || s.p, n0 = fly.tn || s.n, at_ = s.p.map((v, i) => p0[i] + (v - p0[i]) * k), lean = s.n.map((v, i) => n0[i] + (v - n0[i]) * k); if (s.air && fly.tip >= 0 && fly.tip < TR - 1) { const o = fly.tip * 6, c = [0, 1, 2].map(i => (b[o + i] + b[o + i + 3]) / 2); for (let i = 0; i < 6; i++) b[o + 6 + i] = b[o + i] - c[i % 3] + at_[i % 3]; a.needsUpdate = true; trail.geometry.setDrawRange(0, (fly.tip + 1) * 6); }
    const m = mine(t.disc), sp = Math.hypot(...s.v), hs = Math.hypot(s.v[0], s.v[2]) || 1, gy = hole.height(at_[0], at_[2]); fly.spin -= t.hand * dt * fly.slow * Math.min(40, sp * 2.4); m.visible = true; m.position.set(...at_); pose(m, lean, fly.spin); if (at_[1] - gy < .3) PRESS[1].set(at_[0], at_[2], 0); else PRESS[1].set(999, 999, 0); shadow.position.set(at_[0], gy + .012, at_[2]); shadow.material.opacity = clamp(.6 - (at_[1] - gy) * .04, .15, .6); shadow.scale.setScalar(1 + (at_[1] - gy) * .1);
    if (sp > 2 && hs > 1) { fly.dx = s.v[0] / hs; fly.dz = s.v[2] / hs; } const near = clamp(1 - close / 22, 0, 1), dx = fly.dx ?? 0, dz = fly.dz ?? -1, far = t.putt ? 2.6 : 3.5; E.set(at_[0] - dx * far, Math.max(at_[1] + .7, gy + .75), at_[2] - dz * far); E.y = Math.max(E.y, hole.height(E.x, E.z) + .6); T.set(at_[0] + dx * 8, at_[1] - .4, at_[2] + dz * 8).lerp(tmp.set(pin.x, pin.y + .9, pin.z), near * .55);
    const mx = at_[0] - (fly.lx ?? at_[0]), mz = at_[2] - (fly.lz ?? at_[2]); fly.lx = at_[0]; fly.lz = at_[2]; eye.x += mx; eye.z += mz; look.x += mx; look.z += mz; ease = 1 - Math.exp(-dt * 6); const up = 1 - Math.exp(-dt * 7); eye.y += (E.y - eye.y) * up; look.y += (T.y - look.y) * up; sound.slide(s.air || !alive ? 0 : sp); see = at_; if (!alive) fly.done();
  } else if (mode === 'rest' && fly) { after += dt; const x = fly.x, z = fly.z, y = hole.height(x, z), n = Math.hypot(x - pin.x, z - pin.z), ux = n > .5 ? (x - pin.x) / n : .6, uz = n > .5 ? (z - pin.z) / n : .8; fly.view ||= clear(x, y, z, ux, uz, 2.6 + Math.min(n, 40) * .2, 1.6 + Math.min(n, 45) * .16, [.16, -.16, .5, -.5, 1, -1]); E.set(...fly.view); T.set(x + (pin.x - x) * .35, (y + (pin.y - y) * .35) + .4, z + (pin.z - z) * .35); ease = 1 - Math.exp(-dt * 3.2); see = [x, y + .2, z]; wide = 1.5; }
  if (frames < 3 && mode !== 'intro') { eye.copy(E); look.copy(T); } if (eye.distanceTo(E) > 60) { eye.copy(E); look.copy(T); } eye.lerp(E, ease); look.lerp(T, ease); if (mode !== 'fly') eye.y = Math.max(eye.y, hole.height(eye.x, eye.z) + .5); cam.position.copy(eye); cam.lookAt(look);
  const act = mode === 'fly' && fly?.s ? { x: fly.s.p[0], y: fly.s.p[1], z: fly.s.p[2] } : mode === 'watch' && S?.turn && at(S.turn) ? { x: at(S.turn).lie.x, y: hole.height(at(S.turn).lie.x, at(S.turn).lie.z) + 1.3, z: at(S.turn).lie.z } : ['home', 'look'].includes(mode) ? { x: eye.x, y: eye.y, z: eye.z } : { x: pin.x, y: pin.y + 1, z: pin.z };
  for (const [id, g] of people) { g.watch = S?.turn === id && mode !== 'fly' ? { x: pin.x, y: pin.y + 1, z: pin.z } : act; g.tick(dt, hole.height); if (id === table?.id && S?.phase === 'play') { const hide = ['turn', 'pull', 'send'].includes(mode) || Math.hypot(g.at.x - eye.x, g.at.z - eye.z) < 2.2; g.body.visible = !hide; } else g.body.visible = Math.hypot(g.at.x - eye.x, g.at.z - eye.z) > .7; }
  world.sky.position.copy(eye); if (see) SEE.set(see[0], see[1], see[2], wide); else SEE.set(0, 0, 0, 0); world.tick?.(cam, clock, hole.wind);
  const F = world.basket.flag, a = F.geometry.attributes.position, b = F.base, blow = clamp(hole.mph / 12, .15, 1); F.rotation.y = Math.PI / 2 - hole.dir; for (let i = 0; i < a.count; i++) { const x = b[i * 3], y = b[i * 3 + 1]; a.setXYZ(i, x * (.45 + .55 * blow), y - x * (1 - blow) * .8, Math.sin(x * 9 - clock * (3 + hole.mph * .7)) * .09 * x); } a.needsUpdate = true;
  world.ring = Math.max(0, (world.ring || 0) - dt * .8); world.basket.links.rotation.set(Math.sin(clock * 34) * .06 * world.ring, 0, Math.cos(clock * 29) * .06 * world.ring);
  if (bits.length) { const p = drops.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const d = bits[i]; if (!d) { p.setXYZ(i, 0, -999, 0); continue; } d.v.y -= 7 * dt; d.p.addScaledVector(d.v, dt); d.t += dt; p.setXYZ(i, d.p.x, d.p.y, d.p.z); } p.needsUpdate = true; drops.material.opacity = clamp(1.4 - bits[0].t, 0, 1); if (bits[0].t > 1.4) { bits = []; drops.visible = false; } }
  cam.updateMatrixWorld(); cam.getWorldDirection(tmp); $('arrow').setAttribute('transform', `rotate(${((hole.dir - Math.atan2(tmp.x, -tmp.z)) / DEG).toFixed(1)})`); tags();
}

/* Start */
async function start() {
  try { await Promise.all([loadPeople(), land(1, 'sun', { mph: 4, deg: 40 })]); } catch (e) { console.error(e); $('fadeSaid').textContent = 'Could not load. Tap to try again'; $('fade').style.pointerEvents = 'auto'; $('fade').onclick = () => location.reload(); return; }
  if (document.documentElement.dataset.solo != null) { $('palsGo').hidden = true; document.querySelector('#home header p').textContent = '18 real holes. Your bag.'; delete save.room; }   // a copy with no server behind it
  home(); frames = 0; move(0); warm(); const code = /[?&]join=([A-Za-z0-9]{5})\b/.exec(location.search)?.[1]; if (code) { history.replaceState(null, '', location.pathname); $('code').value = code.toUpperCase(); $('palsSaid').textContent = tidy(save.name) ? '' : 'Type your name, then tap Join.'; if (tidy(save.name)) join(code.toUpperCase()); else open('pals'); } fade(false); for (const i of save.bag) setTimeout(() => face(i), 400 + i * 120);
}
// For the tests
self.dg = { hold: false, blind: false, snap() { this.hold = true; move(0); gl.render(scene, cam); }, get mode() { return mode; }, get S() { return S; }, get hole() { return hole; }, get line() { return line; }, get id() { return table?.id; }, get busy() { return busy; }, throw: t => { Object.assign(line, t); letGo(t.power); }, info: () => gl.info.render };
size(); start().then(() => requestAnimationFrame(frame));
