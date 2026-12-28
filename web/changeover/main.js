// Changeover: an evening in the booth. This file holds the rules, the cameras, the controls and the main loop.
import * as THREE from 'three';
import { clamp, mix, smooth, rng } from './vox.js';
import { makeBooth, makeHall, makeStreet, setL, onFace, PATH, HUBS, PX, PZ, U, LENS } from './place.js';
import { Projection, makeScreen, makeBeam } from './projection.js';
import { FILMS, REEL, buildReel } from './films.js';
import { Sound } from './sound.js';

const $ = id => document.getElementById(id), { sin, abs, PI, floor } = Math, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, debug = new URLSearchParams(location.search);
const KEY = 'changeover.save', save = { night: 1, money: 0, owned: [], film: 'west', last: null, sound: true }; try { Object.assign(save, JSON.parse(localStorage.getItem(KEY)) || {}); } catch { }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { } }, owned = id => save.owned.includes(id), cash = v => '$' + v.toFixed(2);
const V3 = (...a) => new THREE.Vector3(...a), snd = new Sound(), ORD = ['one', 'two', 'three'], BELL = REEL - 17, CUE1 = REEL - 9, CUE2 = REEL - 2.2;

const GOODS = [['kettle', 'Kettle and mug', 'Tea in the booth', 4], ['cushion', 'A cushion under the window', 'Someone may claim it', 5], ['plant', 'Two plants', 'They like the lamp', 5], ['strings', 'String lights', 'A softer sort of booth', 6], ['radio', 'Valve radio', 'Music while you wind', 7], ['feeder', 'Carbon feeder', 'The lamp minds itself', 12], ['lens', 'A better lens', 'Focus stays where you leave it', 14], ['popcorn', 'Popcorn machine', '12 cents a head', 15], ['film:pond', 'Film: It Came from the Pond', 'A monster picture with manners', 18], ['neon', 'Neon for the front', 'You can see it from the bridge', 20], ['plush', 'Red velvet seats', 'More people stay for the credits', 28], ['film:feet', 'Film: Two Left Feet', 'A musical, in colour', 32]];
const has = f => !f.price || owned('film:' + f.id), tune = f => f.music || f.id;

let R, P3, inside, street, booth, hall, T, screen, beam, cam, W = 1, H = 1, last = 0, time = 0;
const G = { phase: 'load', view: 'street', film: FILMS[0], m: [], act: 0, house: 1, foot: 1, open: 0, used: 0, wound: 0, crowd: 0, want: 0, mood: 0, lamp: 1, q: null, reels: [], strike: 0, crank: 0, turn: 0, cat: 0, slide: false, tea: 0 };
const machine = () => ({ reel: null, thread: 0, lit: false, motor: false, spin: 0, pos: 0, glow: 0, lampAt: .5, lampOk: .5, focAt: .5, focOk: .5, seed: Math.random() * 9 });

// ---------------------------------------------------------------- cameras
const eye = { p: V3(0, 3, 18), t: V3(0, 4, 0), fov: 50, yaw: 0, pitch: 0 }, look = { yaw: 0, pitch: 0 };
const side = i => i ? 1 : -1;
const VIEWS = {
  street: () => { const wide = W / H, d = wide > 1.1 ? 15.5 : 19; return { p: [wide > 1.1 ? 1.5 : 2.6, 1.9, d], t: wide > 1.1 ? [-3.4, 4.3, 0] : [0, 1.4, 0], fov: wide > 1.1 ? 47 : 60, free: .12 }; },
  room: () => { const back = .5 - .5 * Math.cos(look.yaw), z = mix(W < H ? 1.75 : 1.25, -.25, back); return { p: [0, 1.62, z], t: [0, 1.62 - (z + 2.2) * .07, -2.2], fov: W < H ? 76 : 62, free: 9 }; },
  watch: () => ({ p: [0, 1.56, -2.42], t: [0, W < H ? -1.9 : -1.45, -25], fov: clamp(2 * Math.atan(Math.tan(.225) / Math.min(W / H, 1.12) * 1.1) * 57.3, 24, 64), free: .16 }),
  thread: i => { const c = onFace(i, 29, -5), k = 1.85; return { p: [c.x - side(i) * k, 1.42, c.z + .3], t: [c.x, W < H ? 1.0 : 1.08, c.z], fov: W < H ? 64 : 53, free: .06 }; },
  lamp: i => ({ p: [side(i) * .1, 1.42, PZ + .95], t: [side(i) * PX, 1.22, PZ + .36], fov: 52, free: .15 }),
  bench: () => W < H ? { p: [-.95, 1.7, .35], t: [-.95, 1.0, 2.3], fov: 66, free: .1 } : { p: [-.7, 1.75, .6], t: [-.72, 1.1, 2.3], fov: 50, free: .1 },
  cat: () => ({ p: [.12, 1.05, -.95], t: [0, .52, -1.95], fov: W < H ? 68 : 46, free: .15 }),
};
const V = {}; function go(v, i = 0) { G.view = v; G.vi = i; if (v !== 'room') look.yaw = look.pitch = 0; if (v === 'thread') { G.finger = null; if (G.m[i].thread < PATH.length) say('Draw the film along the lights, from the top reel down.'); } if (v === 'lamp' && !G.m[i].lit) say('Two carbon rods, one very bright spark.'); if (v === 'bench') say('Circle your finger to wind the film back.'); snd.near(v === 'watch'); if (v !== 'street') snd.ui(); ui(true); }
function cameraStep(dt, snap) {
  const v = VIEWS[G.view](G.vi), k = snap || calm ? 1 : 1 - Math.exp(-dt * 3.4), d = V3(...v.t).sub(V3(...v.p)), yaw = Math.atan2(-d.x, -d.z), pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); look.free = v.free;
  if (v.free < 1) { look.yaw = clamp(look.yaw, -v.free, v.free); look.pitch = clamp(look.pitch, -v.free, v.free); } else look.pitch = clamp(look.pitch, -.75, .6);
  eye.p.lerp(V3(...v.p), k); eye.fov = mix(eye.fov, v.fov, k); const wy = yaw + look.yaw; let e = (wy - eye.yaw) % (2 * PI); if (e > PI) e -= 2 * PI; if (e < -PI) e += 2 * PI; const f = snap ? 1 : drag.on && v.free > 1 ? 1 : k; eye.yaw += e * f; eye.pitch += (pitch + look.pitch - eye.pitch) * f;
  cam.position.copy(eye.p); if (!calm) { cam.position.y += sin(time * .8) * .006; } cam.rotation.set(eye.pitch, eye.yaw, 0, 'YXZ'); cam.fov = eye.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
}

// ---------------------------------------------------------------- the evening
const inHouse = () => G.phase !== 'hub' && G.phase !== 'ledger';
function hub() { G.phase = 'hub'; G.view = 'street'; look.yaw = look.pitch = 0; snd.tune('booth', .4); hushMachines(); weather(); pickFilm(0); show('hub'); $('blurb').textContent = save.night === 1 ? 'You run the projectors at the Luna, a small theater on a quiet street. There is no hurry.' : `Night ${save.night} at the Luna. ${{ rain: 'Soft rain.', snow: 'Snow, not much.', clear: 'A clear sky.' }[G.sky]}`; }
function weather() { G.sky = ['rain', 'clear', 'snow'][(save.night - 1) % 3]; T.weather(G.sky); snd.set('rain', G.sky === 'rain' ? .1 : 0); snd.set('wind', G.sky === 'snow' ? .05 : .012); }
function pickFilm(d) { let i = (FILMS.findIndex(f => f.id === save.film) + d + FILMS.length) % FILMS.length; const f = FILMS[i]; save.film = f.id; $('ftitle').textContent = f.title; $('fkind').textContent = has(f) ? f.kind : `${f.kind}. ${cash(f.price)} to rent for good`; $('open').disabled = !has(f); $('purse').textContent = `${cash(save.money)} in the tin`; T.write(f.title, has(f) ? 'Tonight' : 'Coming soon'); }
function openDoors() {
  keep(); snd.start(); snd.chime(); G.film = FILMS.find(f => f.id === save.film); G.phase = 'prep'; G.m = [machine(), machine()]; G.act = 0; G.house = 1; G.foot = 1; G.open = 0; G.used = G.wound = 0; G.slide = false; G.mood = 0; G.q = { t: 0, sum: 0, good: 0, waits: 0, first: true }; G.reels.forEach(r => r?.dispose()); G.reels = [];
  const r = rng(save.night * 31); G.want = Math.round(clamp(52 + save.night * 3 + r() * 10 + (owned('plush') ? 20 : 0) + (owned('neon') ? 18 : 0) - (G.sky === 'rain' ? 4 : 0) - (save.last === save.film ? 8 : 0), 30, 150)); G.tickets = G.want; G.crowd = G.want * .25; look.yaw = look.pitch = 0;
  fadeTo(() => { show('hud'); go('room'); snd.tune('booth', owned('radio') ? .6 : .3); snd.set('crowd', .035); say(save.night === 1 ? 'People are finding their seats. Two projectors, three reels. Drag to look around.' : `${G.want} people tonight.`); });
}
function getReel(n) { return G.reels[n] || (G.reels[n] = buildReel(G.film, n)); }
const cur = () => G.m[G.act], oth = () => G.m[1 - G.act];
// The one thing worth doing next. Everything else in the booth is optional.
function next() {
  const a = cur(), b = oth();
  if (G.phase === 'prep') { if (a.thread < PATH.length) return ['Thread the first reel', () => go('thread', 0)]; if (!a.lit) return ['Light the lamp', () => go('lamp', 0)]; return ['Start the show', startShow]; }
  if (G.phase === 'show' && a.reel < 2) { const i = 1 - G.act; if (b.thread < PATH.length) return [`Thread reel ${ORD[a.reel + 1]}`, () => go('thread', i)]; if (!b.lit) return ['Light the other lamp', () => go('lamp', i)]; if (!b.motor && a.pos >= BELL) return ['Start the motor', startMotor]; if (b.motor) return ['Change over', changeover]; }
  if (G.phase === 'end') return G.house < .5 ? ['Bring up the lights', lightsUp] : ['Lock up for the night', lockUp]; return null;
}
function startShow() { G.phase = 'show'; const a = cur(); a.motor = true; a.pos = -5.5; snd.clunk(); snd.set('crowd', .012, 2); snd.tune(tune(G.film)); a.focAt = clamp(a.focOk + (sin(a.seed) > 0 ? .2 : -.2)); go('watch'); say('Lights down. Turn the focus until the picture is sharp.'); }
function startMotor() { oth().motor = true; snd.clunk(); if (G.view !== 'watch') go('watch'); say(G.slide ? 'Whenever you like.' : 'Motor running. Change over at the second dot.'); ui(true); }
function changeover() {
  const a = cur(), b = oth(), d = a.pos - CUE2; snd.clunk(); G.act = 1 - G.act; b.pos = 0; if (owned('lens')) b.focAt = b.focOk; else b.focAt = clamp(b.focOk + (sin(b.seed * 3) > 0 ? .11 : -.11));
  const neat = !G.slide && d > -.6; if (neat) { G.q.good++; setTimeout(() => snd.chime(), 160); } G.slide = false; snd.tune(tune(G.film));
  say(neat ? 'Seamless. Nobody down there knows you exist.' : a.pos >= REEL ? 'And we are back. They were glad of the stretch.' : 'A little early. Nobody minded.'); G.used++; Object.assign(a, machine()); ui(true);
}
function endShow() { const a = cur(); a.motor = false; G.phase = 'end'; G.used++; G.mood = 1; snd.clap(); snd.tune('booth', .4); say('They are clapping.'); ui(true); }
function lightsUp() { snd.clunk(); G.house = .5001; G.lit = true; G.m.forEach(m => m.lit = false); snd.set('crowd', .05); say('Coats on. Someone is still humming the tune.'); setTimeout(() => { if (G.phase === 'end') { G.want = 0; G.mood = 0; snd.set('crowd', .012, 3); } }, 3500); ui(true); }
const NOTES = { neat: [['I looked for the join between the reels and never found one.', 'Row C, a retired watchmaker'], ['Not a flicker all night. Lovely.', 'Mrs. Alder, on the aisle']], soft: [['A little soft round the edges, like most good memories.', 'Row F'], ['I took my glasses off and it was perfect.', 'Mr. Pike, row H']], wait: [['Enjoyed the pause. I finally met the man in the next seat.', 'Row E'], ['One moment please, it said. So I had one.', 'Row B, with popcorn']], west: [['The horse was the best thing in it.', 'Age 7, row A']], moon: [['I have written to my grandmother.', 'Row D']], cat: [['Our cat would not have shared the fish.', 'Row G']], pond: [['I have also lost an umbrella. I am not worried now.', 'Row J']], feet: [['Danced all the way to the tram.', 'Two people, one umbrella']] };
function lockUp() {
  const n = G.tickets, q = G.q, sharp = q.t ? q.sum / q.t : 1, tips = Math.round((1 + sharp * 2 + q.good * .75) * 4) / 4, lines = [[`${n} tickets at 25 cents`, n * .25]]; if (owned('popcorn')) lines.push(['Popcorn', n * .12]); if (G.wound) lines.push([`${G.wound} ${G.wound > 1 ? 'reels' : 'reel'} rewound for tomorrow`, G.wound * .5]); lines.push(['Tip jar', tips]); const sum = lines.reduce((a, l) => a + l[1], 0);
  save.money = Math.round((save.money + sum) * 100) / 100; save.last = G.film.id; const pool = save.night % 2 ? NOTES[G.film.id] : q.waits ? NOTES.wait : sharp < .8 ? NOTES.soft : q.good === 2 ? NOTES.neat : NOTES[G.film.id], note = pool[save.night % pool.length]; $('lhead').textContent = `Night ${save.night}`; save.night++; keep();
  $('sums').replaceChildren(...[...lines, ['In the tin', save.money]].map(([a, b]) => { const d = document.createElement('div'); d.className = 'row'; d.append(...[a, cash(b)].map(t => Object.assign(document.createElement('span'), { textContent: t }))); return d; })); $('note').textContent = `“${note[0]}”`; $('who').textContent = `${note[1]}, on the back of a ticket`;
  fadeTo(() => { G.phase = 'ledger'; G.view = 'street'; look.yaw = look.pitch = 0; hushMachines(); snd.near(false); T.write('Good night', 'See you tomorrow'); show('ledger'); snd.coin(); });
}
function hushMachines() { for (const k of ['reelA', 'reelB', 'arc', 'crowd']) snd.set(k, 0); }
function rewound() { G.wound++; G.crank = 0; snd.chime(); say(G.wound < G.used ? 'One done. There is another.' : 'Wound and ready for tomorrow.'); if (G.wound >= G.used) setTimeout(() => G.view === 'bench' && go('room'), 1300); ui(true); }

// ---------------------------------------------------------------- screens and buttons
let sayT = 0; function say(t) { $('say').textContent = t; $('say').style.opacity = 1; sayT = 7; }
function show(id) { for (const k of ['hub', 'shop', 'ledger', 'hud']) $(k).hidden = k !== id; $('mute').hidden = false; }
let fade = { v: 0, to: 1, fn: null }; function fadeTo(fn) { fade.to = 0; fade.fn = fn; }
const SPOTS = [
  ['left', () => onFace(0, 46, 0), () => G.phase === 'prep' ? 'Left projector' : null, () => go(G.m[0].thread < PATH.length ? 'thread' : 'lamp', 0)],
  ['right', () => onFace(1, 46, 0), () => G.phase === 'show' && G.act === 0 && cur().reel < 2 && !oth().lit ? 'Right projector' : null, () => go(G.m[1].thread < PATH.length ? 'thread' : 'lamp', 1)],
  ['left2', () => onFace(0, 46, 0), () => G.phase === 'show' && G.act === 1 && cur().reel < 2 && !oth().lit ? 'Left projector' : null, () => go(G.m[0].thread < PATH.length ? 'thread' : 'lamp', 0)],
  ['window', () => V3(0, 1.98, -2.2), () => G.phase === 'show' ? 'Watch the film' : 'Look into the hall', () => go('watch')],
  ['bench', () => V3(-.7, 1.05, 2.1), () => G.used > G.wound ? 'Rewind a reel' : null, () => go('bench')],
  ['tea', () => V3(.72, 1.36, -2.1), () => owned('kettle') ? (G.tea > 0 ? 'Drink your tea' : 'Pour some tea') : null, () => { if (G.tea > 0) { G.tea--; snd.sip(); say(G.tea ? 'Just right.' : 'Last of the pot. There is always more.'); } else { G.tea = 3; snd.pour(); say('Steam on the window. That is the evening sorted.'); } ui(true); }],
  ['cat', () => V3(0, .82, -1.9), () => owned('cushion') ? 'Say hello to Sprocket' : null, () => { go('cat'); pet(); }],
];
let petted = 0; function pet() { snd.purr(); G.cat = 1; say(['Sprocket permits this.', 'A very small engine starts up.', 'Sprocket has seen this film. Sprocket liked the first reel.', 'Purring, in time with the projector.'][petted++ % 4]); }
const spotEls = SPOTS.map(([id, , , act]) => { const b = document.createElement('button'); b.className = 'spot'; b.id = 'spot-' + id; b.onclick = act; $('spots').append(b); return b; });
let sig = ''; function ui(force) {
  if ($('hud').hidden) return; const n = next(), v = G.view, acts = [], a = cur();
  if (v === 'lamp' && !G.m[G.vi].lit) acts.push(['Hold to bring the carbons together', null, 'go', 'strike']); else if (v === 'thread' && G.m[G.vi].thread < PATH.length) acts.push(['Do it for me', () => { G.auto = true; }, 'plain']); else if (v === 'bench' && G.wound < G.used) acts.push(['Hold to wind', null, 'go', 'wind']); else if (v === 'cat') acts.push(['Scratch behind the ears', pet, 'go']); else if (n) acts.push([...n, 'go']);
  if (v !== 'room') acts.push([v === 'watch' ? 'Turn around' : 'Step back', () => go('room'), 'plain']); else if (G.phase === 'show' && !n) acts.push(['Watch the film', () => go('watch'), 'go']);
  const s = v + G.phase + acts.map(x => x[0]).join() + G.vi; if (s === sig && !force) return; sig = s;
  $('acts').replaceChildren(...acts.map(([t, fn, c, hold]) => { const b = document.createElement('button'); b.textContent = t; b.className = c; b.id = 'act-' + (hold || t.toLowerCase().replace(/\W+/g, '-')); if (fn) b.onclick = () => { fn(); ui(); }; if (hold) { const on = e => { if (e.repeat || e.key && e.key !== ' ' && e.key !== 'Enter') return; e.preventDefault(); G.hold = hold; if (e.pointerId != null) b.setPointerCapture(e.pointerId); }, off = () => G.hold = null; b.onpointerdown = b.onkeydown = on; b.onpointerup = b.onpointercancel = b.onkeyup = b.onblur = off; } return b; })); G.hold = null;
  $('knobs').hidden = !(v === 'watch' && G.phase === 'show'); $('ntitle').textContent = G.film.title; if (!$('knobs').hidden) { $('lamp').value = a.lampAt; $('focus').value = a.focAt; }
}
function hudStep(dt) {
  if ((sayT -= dt) < 0 && !G.slide) $('say').style.opacity = 0; const a = cur(); $('nreel').textContent = G.phase === 'prep' ? 'Doors are open' : G.phase === 'show' ? `Reel ${ORD[a.reel]} of three` : 'The end'; $('bar').hidden = G.phase !== 'show'; $('bar').firstChild.style.transform = `scaleX(${clamp(a.pos / REEL)})`;
  const v = V3(); SPOTS.forEach(([, pos, label], i) => { const e = spotEls[i], t = G.view === 'room' && label(); e.hidden = !t; if (!t) return; if (e.textContent !== t) e.textContent = t; v.copy(pos()).applyMatrix4(cam.matrixWorldInverse); const front = v.z < 0; v.applyMatrix4(cam.projectionMatrix); const key = /projector/.test(t), w = e.offsetWidth; e.classList.toggle('key', key); let x = (v.x * .5 + .5) * W, y = (.5 - v.y * .5) * H; if (key && W < H) y = H * .25; const off = !front || x < -20 || x > W + 20; if (off && !key && i !== 4) { e.hidden = true; return; } if (off) { x = (front ? v.x : -v.x) < 0 ? 0 : W; y = H * (i === 4 ? .52 : .42); } e.style.transform = `translate(${clamp(x - w / 2, 8, W - w - 8)}px, ${clamp(y - 22, 90, H - 190)}px)`; });
  ui();
}
function shop() { show('shop'); $('purse2').textContent = cash(save.money); $('goods').replaceChildren(...GOODS.map(([id, name, why, price]) => { const li = document.createElement('li'), d = document.createElement('div'), b = document.createElement('button'), o = owned(id); d.append(Object.assign(document.createElement('b'), { textContent: name }), why); b.textContent = o ? 'Yours' : '$' + price; b.disabled = o || save.money < price; b.setAttribute('aria-label', o ? `${name}, yours` : `Buy ${name} for ${price} dollars`); b.onclick = () => { save.money = Math.round((save.money - price) * 100) / 100; save.owned.push(id); keep(); snd.coin(); dress(); const y = $('shop').scrollTop; shop(); $('shop').scrollTop = y; }; li.append(d, b); return li; })); }
function dress() { for (const [k, g] of Object.entries(booth.items)) g.visible = owned(k); booth.cat.visible = owned('cushion'); hall.setPlush(owned('plush')); T.neon.visible = T.nb.visible = owned('neon'); }

// ---------------------------------------------------------------- hands
const drag = { on: false }; const ray = new THREE.Raycaster();
function onPlane(x, y, i) { ray.setFromCamera(new THREE.Vector2(x / W * 2 - 1, 1 - y / H * 2), cam); const { origin: o, direction: d } = ray.ray, X = onFace(i, 0, 0).x, t = (X - o.x) / d.x; return t > 0 ? V3(X, o.y + d.y * t, o.z + d.z * t) : null; }
function toScreen(v) { v = v.clone().project(cam); return [(v.x * .5 + .5) * W, (.5 - v.y * .5) * H]; }
function input() {
  const c = $('c'); c.onpointerdown = e => { snd.start(); drag.on = true; drag.x = e.clientX; drag.y = e.clientY; drag.a = null; c.setPointerCapture(e.pointerId); if (G.view === 'thread') feed(e.clientX, e.clientY); if (G.view === 'cat') pet(); };
  c.onpointermove = e => { if (!drag.on) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
    if (G.view === 'thread' && G.m[G.vi].thread < PATH.length) return feed(e.clientX, e.clientY);
    if (G.view === 'bench' && G.wound < G.used) { const p = toScreen(booth.bench[0].position), q = Math.atan2(e.clientY - p[1], e.clientX - p[0]); if (drag.a != null) { let d = q - drag.a; if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; wind(abs(d)); } drag.a = q; return; }
    const k = eye.fov / 57.3 / H; look.yaw += dx * k * 1.15; look.pitch += dy * k; };
  c.onpointerup = c.onpointercancel = () => { drag.on = false; G.finger = null; };
  addEventListener('keydown', e => { if (e.target.matches('input')) return; const d = { ArrowLeft: [.16, 0], ArrowRight: [-.16, 0], ArrowUp: [0, .1], ArrowDown: [0, -.1] }[e.key]; if (d && inHouse()) { look.yaw += d[0]; look.pitch += d[1]; } if (e.key === 'Escape' && inHouse() && G.view !== 'room') go('room'); });
  $('lamp').oninput = e => { cur().lampAt = +e.target.value; tuned('lamp'); }; $('focus').oninput = e => { cur().focAt = +e.target.value; tuned('foc'); };
  $('prev').onclick = () => { snd.start(); snd.ui(); pickFilm(-1); }; $('nextf').onclick = () => { snd.start(); snd.ui(); pickFilm(1); }; $('open').onclick = openDoors; $('toshop').onclick = () => { snd.start(); snd.ui(); shop(); }; $('back').onclick = $('home').onclick = () => { snd.ui(); hub(); };
  $('mute').onclick = () => { save.sound = !save.sound; snd.start(); snd.setOn(save.sound); keep(); mute(); }; mute(); snd.on = save.sound;
  document.addEventListener('visibilitychange', () => { last = 0; if (snd.c) document.hidden ? snd.c.suspend() : snd.c.resume(); }); addEventListener('resize', resize);
}
const mute = () => { $('wave').style.opacity = save.sound ? 1 : 0; $('mute').setAttribute('aria-pressed', save.sound); };
let near = {}; function tuned(k) { const a = cur(), d = abs(a[k + 'At'] - a[k + 'Ok']); if (d < .035 && !near[k]) { near[k] = true; snd.click(4); say(k === 'lamp' ? 'Bright and steady.' : 'Sharp.'); } if (d > .08) near[k] = false; }
function feed(x, y) { const m = G.m[G.vi]; if (m.thread >= PATH.length) return; G.finger = onPlane(x, y, G.vi); let hit = true; while (hit && m.thread < PATH.length) { const p = toScreen(onFace(G.vi, ...PATH[m.thread])); hit = Math.hypot(p[0] - x, p[1] - y) < Math.max(24, H * .036); if (hit) step(m); } }
function step(m) { snd.click(m.thread); m.thread++; if (m.thread === PATH.length) { m.reel = G.phase === 'prep' ? 0 : cur().reel + 1; getReel(m.reel); G.finger = null; G.auto = false; snd.clunk(); say('Threaded. Snug as you like.'); const i = G.vi; setTimeout(() => G.view === 'thread' && go('lamp', i), calm ? 300 : 900); } }
function wind(a) { G.turn += a; G.crank += a / (PI * 2 * 7); if (floor(G.turn * 1.6) !== floor((G.turn - a) * 1.6)) snd.hiss(1900, .04, .12, 4); if (G.crank >= 1) rewound(); }

// ---------------------------------------------------------------- every frame
const L3 = (m, i, r, g, b) => m.uniforms.uL.value[i].set(r, g, b), PT = Array.from({ length: PATH.length + 2 }, () => V3());
function update(dt) {
  time += dt; fade.v += clamp(fade.to - fade.v, -dt * 2.2, dt * 1.6); if (fade.to === 0 && fade.v <= 0) { fade.to = 1; const f = fade.fn; fade.fn = null; f?.(); cameraStep(0, true); }
  if (!inHouse()) { T.walk(time, G.phase === 'hub' ? 'in' : 'by'); streetLight(); T.rain.material.uniforms.time.value = time; cameraStep(dt); return; }
  // Machines
  G.m.forEach((m, i) => {
    m.spin = mix(m.spin, m.motor ? 1 : 0, 1 - Math.exp(-dt * 2.5)); const on = G.phase === 'show' && i === G.act; if (m.motor && on && !G.slide) m.pos = Math.min(REEL, m.pos + dt * (debug.has('fast') ? 6 : 1));
    if (m.lit) m.glow = mix(m.glow, 1, 1 - Math.exp(-dt * 2)); else m.glow = mix(m.glow, G.view === 'lamp' && G.vi === i ? G.strike * (.4 + Math.random() * .7) : 0, 1 - Math.exp(-dt * 14));
    if (on && m.pos > 0) { m.lampOk = owned('feeder') ? m.lampAt : clamp(.5 + .3 * sin(m.pos * .055 + m.seed) + .06 * sin(m.pos * .21), .1, .9); if (!owned('lens')) m.focOk = clamp(.5 + .2 * sin(m.pos * .05 + m.seed * 2), .1, .9); } else if (!on) { m.lampOk = clamp(.5 + .3 * sin(m.seed), .1, .9); m.lampAt = m.lampOk; m.focOk = clamp(.5 + .2 * sin(m.seed * 2), .1, .9); if (!m.motor || G.phase === 'prep') m.focAt = m.focOk; }
  });
  const a = cur(), b = oth();
  if (G.view === 'lamp' && !G.m[G.vi].lit) { G.strike = clamp(G.strike + (G.hold === 'strike' ? dt / 1.3 : -dt * 2)); if (G.hold === 'strike' && Math.random() < dt * 9) snd.hiss(4000, .05, .12, 1); if (G.strike >= 1) { const m = G.m[G.vi]; m.lit = true; G.strike = 0; G.hold = null; snd.strike(); say('There she goes.'); setTimeout(() => { if (G.view === 'lamp') go(G.phase === 'show' ? 'watch' : 'room'); }, 1700); } } else G.strike = 0;
  if (G.hold === 'wind' && G.view === 'bench') wind(dt * 11); if (G.auto && G.view === 'thread' && (G.at = (G.at || 0) + dt) > .28) { G.at = 0; if (G.m[G.vi].thread < PATH.length) step(G.m[G.vi]); }
  // The show
  let dBright = 0, blur = 0;
  if (G.phase === 'show') {
    const dl = Math.max(0, abs(a.lampAt - a.lampOk) - .03), df = Math.max(0, abs(a.focAt - a.focOk) - .025); dBright = (.36 + .64 * Math.exp(-((dl / .2) ** 2))) * a.glow; blur = clamp(df / .3); if (G.slide) { dBright = a.glow * .62; blur = 0; } if (a.pos > 3 && !G.slide) { G.q.t += dt; G.q.sum += dt * (dBright * .5 + (1 - blur) * .5); }
    const was = G.pp ?? 0; G.pp = a.pos; if (a.reel < 2) { if (was < BELL && a.pos >= BELL) { snd.bell(); say(b.lit ? 'Nearly time. Start the motor when a dot blinks in the top right corner.' : 'This reel is nearly done. No rush.'); ui(true); } if (a.pos >= REEL && !G.slide) { G.slide = true; G.q.waits++; snd.tune('booth', .4); snd.set('crowd', .035); say('A little pause. People stretch and chat. Take your time.'); ui(true); } } else if (a.pos >= REEL) endShow();
    if (!G.slide) snd.set('crowd', .008);
  }
  const showing = G.phase === 'show'; G.lit = showing ? false : G.phase === 'prep' ? true : G.lit && G.phase === 'end' && G.house >= .5 ? true : G.lit; const hs = G.phase === 'prep' || (G.phase === 'end' && G.house > .4 && G.lit); G.house = mix(G.house, hs ? 1 : G.phase === 'end' ? .1 : .0, 1 - Math.exp(-dt * (hs ? 1.4 : .8))); if (hs) G.house = Math.max(G.house, .5001); G.foot = mix(G.foot, G.phase === 'prep' || G.phase === 'end' ? 1 : 0, 1 - Math.exp(-dt * .9)); G.open = clamp(G.open + (showing ? dt / 4.5 : G.phase === 'end' ? -dt / 6 : 0)); const op = smooth(0, 1, G.open); hall.curtain.forEach(c => c.scale.x = mix(1, .1, op));
  G.crowd += clamp(G.want - G.crowd, -dt * 9, dt * 2.2); if (G.phase === 'end' && !G.want && !G.sold) G.sold = 1;
  // The picture runs at 24 frames a second, like the real thing
  const f = floor(time * 24); if (f !== G.frame) { G.frame = f; const flash = t => (a.pos >= t && a.pos < t + 1.5 && sin((a.pos - t) * 12.6) > -.3) ? 1 : 0, count = showing && a.pos < 0 && !G.slide ? (a.pos > -3.4 ? `${Math.min(3, Math.ceil(-a.pos / 1.1))}|${(1 - (-a.pos / 1.1) % 1).toFixed(2)}` : null) : null; P3.render({ film: G.film, reel: showing && a.pos >= 0 && a.reel != null ? getReel(a.reel) : null, t: a.pos, count, slide: G.slide, bright: showing ? (a.pos < -3.4 ? .0 : dBright) : 0, blur, cue: showing && a.reel < 2 && !G.slide ? Math.max(flash(CUE1), flash(CUE2)) : 0 }, time); }
  beam.visible = showing && a.pos > -3.4; beam.from(G.act ? PX : -PX); beam.material.uniforms.time.value = time; beam.material.uniforms.k.value = calm ? 2.4 : 3; screen.material.uniforms.base.value = .0 + G.house * .05;
  hall.people(G.crowd, time, G.mood); if (G.mood && !(G.lit)) G.mood = Math.max(.001, G.mood - dt * .12);
  // Things that turn
  G.m.forEach((m, i) => {
    const [r0, r1] = booth.reels[i], u = clamp(m.pos / REEL), has = m.reel != null || G.view === 'thread' && G.vi === i || m.thread > 0; r0.visible = has; r1.visible = true; const s0 = Math.sqrt(mix(1, .1, u)), s1 = Math.sqrt(mix(.1, 1, u)); r0.film.scale.set(1, s0, s0); r1.film.scale.set(1, s1, s1); r1.film.visible = m.thread === PATH.length; const w = m.spin * (i === G.act && showing && !G.slide ? 1 : .25); r0.rotation.x -= dt * w * 2.2 / s0; r1.rotation.x -= dt * w * 2.2 / s1; booth.rollers[i].forEach((q, k) => q.rotation.x += dt * m.spin * 7 * (k % 2 ? -1 : 1));
    const fl = calm ? 1 : .94 + Math.random() * .1; booth.peep[i].material.uniforms.k.value = m.glow * 5 * fl; booth.eye[i].material.uniforms.k.value = m.glow * (i === G.act && showing ? 6 : 1) * fl; const c = m.glow * fl * .9; L3(booth.mat, 5 + i, c * 1.3, c * .92, c * .55);
    // Film strip
    const n = m.thread, pts = PT; let k = 0; if (n > 0 || G.view === 'thread' && G.vi === i && m.reel == null) { pts[k++].copy(onFace(i, HUBS[0][0] - 9 * s0, HUBS[0][1] - 1)); for (let j = 0; j < n; j++) pts[k++].copy(onFace(i, ...PATH[j])); if (n === PATH.length) pts[k++].copy(onFace(i, HUBS[1][0] + 9 * s1 * .4, HUBS[1][1] + 9 * s1 * .5)); else if (G.finger && G.vi === i) pts[k++].copy(G.finger); }
    const N = PATH.length + 2; for (let j = 0; j < N; j++) { const s = booth.strip[i * N + j]; s.visible = j < k - 1; if (s.visible) { s.position.copy(pts[j]).add(pts[j + 1]).multiplyScalar(.5); s.lookAt(pts[j + 1]); s.scale.z = pts[j].distanceTo(pts[j + 1]) + .01; } }
  });
  const th = G.view === 'thread' && G.m[G.vi].thread < PATH.length; booth.dots.forEach((d, j) => { const n = G.m[G.vi || 0].thread; d.visible = th && j >= n; if (d.visible) { d.position.copy(onFace(G.vi, ...PATH[j])); const q = j === n ? 1.25 + sin(time * 5) * .3 : .55; d.scale.setScalar(q); d.material.uniforms.k.value = j === n ? 3.2 : .8; } });
  const left = G.used - G.wound; booth.bench.forEach((g, i) => { const s = left > 0 ? Math.sqrt(i ? 1 - G.crank * .95 : .05 + G.crank * .95) : i ? .22 : G.wound ? 1 : .22; g.film.scale.set(1, s, s); g.film.visible = G.used > 0; g.spin.rotation.x = G.turn * (i ? .8 : 1); }); booth.crank.rotation.z = G.turn;
  const ct = booth.cat; G.cat = Math.max(0, G.cat - dt * .25); ct.body.scale.y = 1 + sin(time * 1.6) * .025 + sin(time * 40) * .006 * G.cat; ct.head.rotation.z = sin(time * .4) * .06 + G.cat * .18; ct.head.rotation.y = sin(time * .23) * .3; ct.tail.rotation.y = -.5 + sin(time * (1 + G.cat * 2)) * .22;
  // Light in the booth and the hall
  G.lamp = mix(G.lamp, showing && G.view !== 'bench' ? .13 : 1, 1 - Math.exp(-dt * 1.3)); const l = G.lamp, st = owned('strings') ? .55 : 0; L3(booth.mat, 0, .075 + .06 * l, .08 + .05 * l, .12 + .03 * l); L3(booth.mat, 1, 1.25 * l, .88 * l, .52 * l); L3(booth.mat, 2, .72, .46, .23); L3(booth.mat, 3, st, st * .62, st * .32); L3(booth.mat, 4, 2.2, 2.2, 2.4); L3(booth.mat, 7, .5, .26, .1); booth.bulb.material.uniforms.k.value = .5 + 3 * l; const pl = .16 + .2 * l; booth.posters.forEach(p => p.material.uniforms.k.value = pl); booth.clock.material.uniforms.k.value = pl * 1.2;
  const h = G.house, ft = G.foot; L3(hall.mat, 0, .035 + .09 * h, .04 + .07 * h, .075 + .06 * h); L3(hall.mat, 1, .72 * h, .5 * h, .3 * h); L3(hall.mat, 2, .8 * ft, .46 * ft, .26 * ft); L3(hall.mat, 4, 2.1, 2.1, 2.2); hall.sconce.material.uniforms.k.value = .12 + 2 * h; hall.foot.material.uniforms.k.value = .06 + 2.4 * ft; hall.stars.material.uniforms.k.value = 1.1 - .4 * h;
  snd.set('reelA', G.m[0].spin * (G.view === 'watch' ? .16 : .3), .15); snd.set('reelB', G.m[1].spin * (G.view === 'watch' ? .16 : .3), .15); snd.set('arc', Math.max(G.m[0].glow, G.m[1].glow) * .035, .2); snd.set('room', .05);
  cameraStep(dt); hudStep(dt);
}
function streetLight() { const chase = floor(time * 3) & 1, k = G.phase === 'ledger' ? .35 : 1, n = owned('neon') ? .5 : 0; T.glow.bulbA.material.uniforms.k.value = k * (calm ? 2.6 : chase ? 3.2 : 1.6); T.glow.bulbB.material.uniforms.k.value = k * (calm ? 2.6 : chase ? 1.6 : 3.2); T.glow.lobby.material.uniforms.k.value = 1.1 * k; T.bd.material.uniforms.k.value = .55 + .5 * k; L3(T.mat, 0, .1, .125, .21); L3(T.mat, 1, 1.0 * k, .66 * k, .36 * k); L3(T.mat, 2, 1.1, .8, .48); L3(T.mat, 3, .8, .5 + n * .5, .34 + n * 1.1); L3(T.mat, 5, .8 * k, .5 * k, .24 * k); T.road.material.uniforms.time.value = time; }
function resize() { W = innerWidth; H = innerHeight; const d = Math.min(devicePixelRatio || 1, 2) * scale; R.setPixelRatio(d); R.setSize(W, H, false); cam.aspect = W / H; P3.resize(W * d, H * d); }
let scale = 1, slow = 0; function frame(now) { const dt = Math.min(.1, last ? (now - last) / 1000 : .016); last = now; slow = mix(slow, dt, .04); if (slow > .03 && scale > .5 && time > 4) { scale -= .15; slow = .016; resize(); } update(dt); P3.present(inHouse() ? inside : street, cam, time, clamp(fade.v)); }
const breathe = m => new Promise(r => { $('msg').textContent = m; setTimeout(r, 30); });

export async function boot() {
  R = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); R.outputColorSpace = THREE.LinearSRGBColorSpace; R.toneMapping = THREE.NoToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = false; R.setClearColor(0x05070c, 1);
  $('c').addEventListener('webglcontextlost', e => { e.preventDefault(); R.setAnimationLoop(null); $('load').hidden = false; $('msg').textContent = 'The graphics were interrupted. Reload the page to go back to the booth.'; });
  cam = new THREE.PerspectiveCamera(50, 1, .04, 120); P3 = new Projection(R, calm); inside = new THREE.Scene(); street = new THREE.Scene(); street.background = new THREE.Color(0x0e1526);
  await Promise.race([Promise.all(['40px Limelight', '700 20px Oswald', '700 17px Overpass'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 3000))]).catch(() => { });
  await breathe('Laying the bricks'); T = makeStreet(street, owned); await breathe('Hanging the curtain'); hall = makeHall(inside, owned('plush')); await breathe('Oiling the projectors'); booth = makeBooth(inside, owned); screen = makeScreen(inside); beam = makeBeam(inside); beam.from(-PX);
  dress(); resize(); input(); G.m = [machine(), machine()]; hub(); cameraStep(0, true); P3.render({ film: G.film, bright: 0, blur: 0, cue: 0 }, 0); $('load').hidden = true; if (debug.has('test')) window.game = { G, P3, R, cam, update, go, next, save, look, getReel, FILMS, T, hall, booth, cameraStep, openDoors, inside, hub, dress, fade, frame, snd, buildReel }; R.setAnimationLoop(frame);
}
