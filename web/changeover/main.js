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
const V3 = (...a) => new THREE.Vector3(...a), snd = new Sound(), ORD = ['one', 'two', 'three'], BELL = REEL - 12, SWITCH = REEL - 4;

const GOODS = [['kettle', 'Kettle and mug', 'Tea in the booth', 4], ['cushion', 'A cushion under the window', 'Someone may claim it', 5], ['plant', 'Two plants', 'They like the lamp', 5], ['strings', 'String lights', 'A softer sort of booth', 6], ['radio', 'Valve radio', 'Music while you wind', 7], ['feeder', 'Self-lighting lamps', 'One step less for every reel', 12], ['lens', 'A better lens', 'Every reel starts sharp', 14], ['popcorn', 'Popcorn machine', '12 cents a head', 15], ['film:pond', 'Film: It Came from the Pond', 'A monster picture with manners', 18], ['neon', 'Neon for the front', 'You can see it from the bridge', 20], ['plush', 'Red velvet seats', 'More people stay for the credits', 28], ['film:feet', 'Film: Two Left Feet', 'A musical, in colour', 32]];
const has = f => !f.price || owned('film:' + f.id), tune = f => f.music || f.id;

let R, P3, inside, street, booth, hall, T, screen, beam, cam, W = 1, H = 1, last = 0, time = 0;
const G = { phase: 'load', view: 'street', film: FILMS[0], m: [], act: 0, house: 1, foot: 1, open: 0, used: 0, wound: 0, winding: false, note: '', crowd: 0, want: 0, mood: 0, lamp: 1, q: null, reels: [], crank: 0, turn: 0, cat: 0, slide: false, tea: 0 };
const machine = () => ({ reel: null, thread: 0, lit: false, motor: false, spin: 0, pos: 0, glow: 0, focAt: .5, focOk: .5 });

// ---------------------------------------------------------------- cameras
// Every view is fixed: the game takes you to the thing you are working on. The card with the controls covers the bottom of a phone
// or the left of a wide screen, so the picture is shifted to stay in the free part.
const eye = { p: V3(0, 3, 18), t: V3(0, 4, 0), fov: 50 }, side = i => i ? 1 : -1, tall = () => W < H * 1.1;
const VIEWS = {
  street: () => { const wide = W / H, d = wide > 1.1 ? 15.5 : 19; return { p: [wide > 1.1 ? 1.5 : 2.6, 1.9, d], t: wide > 1.1 ? [-3.4, 4.3, 0] : [0, 1.4, 0], fov: wide > 1.1 ? 47 : 60 }; },
  room: () => ({ p: [0, 1.62, tall() ? 1.5 : 1.1], t: [0, 1.15, -2.2], fov: tall() ? 74 : 58 }),
  watch: () => ({ p: [0, 1.56, -2.42], t: [0, tall() ? -.7 : -1.2, -25], fov: tall() ? clamp(2 * Math.atan(.21 / (W / H)) * 57.3, 24, 62) : clamp(2 * Math.atan(.21 / Math.min(1.05, (W - 340) / H)) * 57.3, 24, 62) }),
  thread: i => { const c = onFace(i, 28, -5); return { p: [c.x - side(i) * 1.85, 1.3, c.z + .3], t: [c.x, 1.12, c.z], fov: tall() ? 64 : 45 }; },
  lamp: i => ({ p: [side(i) * .1, 1.42, PZ + .95], t: [side(i) * PX, 1.22, PZ + .36], fov: 58 }),
  bench: () => ({ p: [-.72, 1.7, tall() ? -.1 : .5], t: [-.72, 1.22, 2.3], fov: tall() ? 72 : 48 }),
  cat: () => ({ p: [.12, 1.05, -.95], t: [0, .6, -1.95], fov: tall() ? 72 : 46 }),
  tea: () => ({ p: [.5, 1.62, -1.2], t: [.6, 1.28, -2.15], fov: tall() ? 60 : 44 }),
};
function go(v, i = 0) { G.view = v; G.vi = i; G.finger = null; G.note = ''; snd.near(v === 'watch'); }
function cameraStep(dt, snap) {
  const v = VIEWS[G.view](G.vi), k = snap || calm ? 1 : 1 - Math.exp(-dt * 4.2); eye.p.lerp(V3(...v.p), k); eye.t.lerp(V3(...v.t), k); eye.fov = mix(eye.fov, v.fov, k);
  cam.position.copy(eye.p); cam.lookAt(eye.t); cam.fov = eye.fov; if (inHouse()) tall() ? cam.setViewOffset(W, H, 0, Math.min(125, H * .16), W, H) : cam.setViewOffset(W, H, -165, 0, W, H); else cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
}

// ---------------------------------------------------------------- the evening
const inHouse = () => G.phase !== 'hub' && G.phase !== 'ledger';
function hub() { G.phase = 'hub'; G.view = 'street'; snd.tune('booth', .4); hushMachines(); weather(); pickFilm(0); show('hub'); $('blurb').textContent = save.night === 1 ? 'You run the projectors at the Luna, a small theater on a quiet street. There is no hurry.' : `Night ${save.night} at the Luna. ${{ rain: 'Soft rain.', snow: 'Snow, not much.', clear: 'A clear sky.' }[G.sky]}`; }
function weather() { G.sky = ['rain', 'clear', 'snow'][(save.night - 1) % 3]; T.weather(G.sky); snd.set('rain', G.sky === 'rain' ? .1 : 0); snd.set('wind', G.sky === 'snow' ? .05 : .012); }
function pickFilm(d) { let i = (FILMS.findIndex(f => f.id === save.film) + d + FILMS.length) % FILMS.length; const f = FILMS[i]; save.film = f.id; $('ftitle').textContent = f.title; $('fkind').textContent = has(f) ? f.kind : `${f.kind}. ${cash(f.price)} to rent for good`; $('open').disabled = !has(f); $('purse').textContent = `${cash(save.money)} in the tin`; T.write(f.title, has(f) ? 'Tonight' : 'Coming soon'); }
function openDoors() {
  keep(); snd.start(); snd.chime(); G.film = FILMS.find(f => f.id === save.film); G.phase = 'prep'; G.m = [machine(), machine()]; G.act = 0; G.house = 1; G.foot = 1; G.open = 0; G.used = G.wound = 0; G.slide = false; G.mood = 0; G.q = { t: 0, sum: 0, good: 0, waits: 0, first: true }; G.reels.forEach(r => r?.dispose()); G.reels = [];
  const r = rng(save.night * 31); G.want = Math.round(clamp(52 + save.night * 3 + r() * 10 + (owned('plush') ? 20 : 0) + (owned('neon') ? 18 : 0) - (G.sky === 'rain' ? 4 : 0) - (save.last === save.film ? 8 : 0), 30, 150)); G.tickets = G.want; G.crowd = G.want * .25; 
  fadeTo(() => { show('hud'); go('thread', 0); snd.tune('booth', owned('radio') ? .6 : .3); snd.set('crowd', .035); });
}
function getReel(n) { return G.reels[n] || (G.reels[n] = buildReel(G.film, n)); }
const cur = () => G.m[G.act], oth = () => G.m[1 - G.act];
const ready = m => m.thread >= PATH.length && m.lit, blurry = () => abs(cur().focAt - cur().focOk) > .001;
function light() { const m = G.m[G.vi], i = G.vi; if (m.lit) return; m.lit = true; snd.strike(); setTimeout(() => { if (G.view === 'lamp' && G.vi === i) go('watch'); }, calm ? 500 : 1300); }
function startShow() { G.phase = 'show'; const a = cur(); a.motor = true; a.pos = -4.4; snd.clunk(); snd.set('crowd', .012, 2); snd.tune(tune(G.film)); soften(a, .3); go('watch'); }
function soften(m, by) { m.focOk = .3 + Math.random() * .4; m.focAt = owned('lens') ? m.focOk : m.focOk + (m.focOk > .5 ? -by : by); $('focus').value = m.focAt; }
function sharpen() { const a = cur(); a.focAt = a.focOk; $('focus').value = a.focAt; snd.click(4); G.note = 'Sharp. Lovely.'; }
function changeover() {
  const a = cur(), b = oth(); if (!ready(b) || a.pos < SWITCH) return; const neat = !G.slide; snd.clunk(); G.act = 1 - G.act; b.pos = 0; b.motor = true; soften(b, .22);
  if (neat) { G.q.good++; setTimeout(() => snd.chime(), 160); } G.slide = false; snd.tune(tune(G.film)); G.used++; Object.assign(a, machine()); go('watch'); G.note = neat ? 'Perfect switch. Nobody noticed a thing.' : 'And the film is back on.';
}
function endShow() { const a = cur(); a.motor = false; G.phase = 'end'; G.used++; G.mood = 1; snd.clap(); snd.tune('booth', .4); go('watch'); const n = save.night; setTimeout(() => { if (G.phase === 'end' && save.night === n) { G.lit = true; G.house = .5001; G.m.forEach(m => m.lit = false); G.want = 0; G.mood = 0; snd.set('crowd', .02, 3); } }, 3500); }
const NOTES = { neat: [['I looked for the join between the reels and never found one.', 'Row C, a retired watchmaker'], ['Not a flicker all night. Lovely.', 'Mrs. Alder, on the aisle']], soft: [['A little soft round the edges, like most good memories.', 'Row F'], ['I took my glasses off and it was perfect.', 'Mr. Pike, row H']], wait: [['Enjoyed the pause. I finally met the man in the next seat.', 'Row E'], ['One moment please, it said. So I had one.', 'Row B, with popcorn']], west: [['The horse was the best thing in it.', 'Age 7, row A']], moon: [['I have written to my grandmother.', 'Row D']], cat: [['Our cat would not have shared the fish.', 'Row G']], pond: [['I have also lost an umbrella. I am not worried now.', 'Row J']], feet: [['Danced all the way to the tram.', 'Two people, one umbrella']] };
function lockUp() {
  const n = G.tickets, q = G.q, sharp = q.t ? q.sum / q.t : 1, tips = Math.round((1 + sharp * 2 + q.good * .75) * 4) / 4, lines = [[`${n} tickets at 25 cents`, n * .25]]; if (owned('popcorn')) lines.push(['Popcorn', n * .12]); if (G.wound) lines.push([`${G.wound} ${G.wound > 1 ? 'reels' : 'reel'} rewound for tomorrow`, G.wound * .5]); lines.push(['Tip jar', tips]); const sum = lines.reduce((a, l) => a + l[1], 0);
  save.money = Math.round((save.money + sum) * 100) / 100; save.last = G.film.id; const pool = save.night % 2 ? NOTES[G.film.id] : q.waits ? NOTES.wait : sharp < .8 ? NOTES.soft : q.good === 2 ? NOTES.neat : NOTES[G.film.id], note = pool[save.night % pool.length]; $('lhead').textContent = `Night ${save.night}`; save.night++; keep();
  $('sums').replaceChildren(...[...lines, ['In the tin', save.money]].map(([a, b]) => { const d = document.createElement('div'); d.className = 'row'; d.append(...[a, cash(b)].map(t => Object.assign(document.createElement('span'), { textContent: t }))); return d; })); $('note').textContent = `“${note[0]}”`; $('who').textContent = `${note[1]}, on the back of a ticket`;
  fadeTo(() => { G.phase = 'ledger'; G.view = 'street'; hushMachines(); snd.near(false); T.write('Good night', 'See you tomorrow'); show('ledger'); snd.coin(); });
}
function hushMachines() { for (const k of ['reelA', 'reelB', 'arc', 'crowd']) snd.set(k, 0); }
function rewound() { G.wound++; G.crank = 0; G.winding = false; snd.chime(); G.note = 'Wound and ready for tomorrow. That is 50 cents more in the tin.'; }

// ---------------------------------------------------------------- screens and buttons
function show(id) { for (const k of ['hub', 'shop', 'ledger', 'hud']) $(k).hidden = k !== id; $('mute').hidden = false; }
let fade = { v: 0, to: 1, fn: null }; function fadeTo(fn) { fade.to = 0; fade.fn = fn; }
let petted = 0; function pet() { if (G.view !== 'cat') go('cat'); snd.purr(); G.cat = 1; G.note = ['Sprocket permits this.', 'A very small engine starts up.', 'Sprocket has seen this film. Sprocket liked the first reel.', 'Purring, in time with the projector.'][petted++ % 4]; }
function tea() { if (G.view !== 'tea') go('tea'); G.tea ? snd.sip() : snd.pour(); G.note = ['A fresh cup.', 'Just right.', 'Still warm.', 'Last sip.'][G.tea]; G.tea = (G.tea + 1) % 4; }
function rewind() { if (G.view !== 'bench') go('bench'); G.winding = true; G.note = ''; }
// Everything you can do right now: a title, one sentence, at most one gold button, and a few small ones.
// tap: touching the picture anywhere does the same as the gold button.
function stage() {
  const v = G.view, a = cur(), b = oth(), more = [], w = ORD[(G.phase === 'prep' ? 0 : a.reel + 1)];
  if (v === 'thread') return G.m[G.vi].thread < PATH.length ? { title: `Thread reel ${w}`, text: 'Touch the glowing dot, then follow the line down with your finger.', more: [['Do it for me', () => { G.auto = true; }]] } : { title: 'Threaded', text: 'That is the fiddly part done.' };
  if (v === 'lamp') return G.m[G.vi].lit ? { title: 'Lamp lit', text: 'Nice and bright.' } : { title: 'Light the lamp', text: 'The film needs a bright light behind it.', main: ['Light the lamp', light], tap: 1 };
  if (G.phase === 'prep') return { title: 'Everything is ready', text: `${G.want} people are waiting for ${G.film.title}.`, main: ['Start the show', startShow], tap: 1 };
  if (G.phase === 'end') return { title: 'The end', text: G.lit ? 'Coats on. Someone is still humming the tune.' : 'They are clapping!', main: ['Close up for the night', lockUp] };
  const setUp = [`Set up reel ${w}`, () => go('thread', 1 - G.act)], last = a.reel === 2;
  if (G.slide) return ready(b) ? { title: 'Ready when you are', text: 'The audience is having a chat. No rush.', main: ['Switch projectors', changeover], tap: 1 } : { title: 'A little pause', text: `Reel ${w} is not set up yet. No rush, nobody minds.`, main: setUp };
  if (a.pos < 0) return { title: 'Here we go', text: 'Lights down, curtain up.' };
  if (!last && ready(b) && a.pos >= SWITCH) return { title: 'Switch now', text: 'Tap to change to the other projector.', main: ['Switch now', changeover], tap: 1, hot: 1 };
  if (!last && ready(b) && a.pos >= BELL) return { title: 'Get ready to switch', text: 'This reel is almost over. Tap when the bar is full.', main: ['Wait for it', null], fill: 1 };
  if (v !== 'watch') { if (owned('cushion')) more.push(['Pet Sprocket', pet]); if (owned('kettle')) more.push([G.tea ? 'Sip tea' : 'Pour tea', tea]); if (G.used > G.wound && !G.winding) more.push(['Rewind a reel', rewind]); return { title: 'Your break', text: G.winding ? 'Round and round it goes.' : G.note || 'A bell will call you back to the film.', main: ['Back to the film', () => go('watch')], more }; }
  if (blurry()) return { title: 'The picture is blurry', text: 'Move the slider until it looks sharp.', slider: 1, more: [['Do it for me', sharpen]] };
  if (!last && !ready(b)) return { title: `Reel ${w} is next`, text: (G.note ? G.note + ' ' : '') + 'Set it up now while this one plays.', main: setUp };
  more.push(['Skip ahead', () => { a.pos = Math.max(a.pos, last ? REEL - 7 : BELL - .3); G.note = ''; }]); if (owned('cushion') || owned('kettle') || G.used > G.wound) more.push(['Take a break', () => go('room')]);
  return { title: last ? 'Last reel' : 'All set', text: last ? 'Nothing left to do. Enjoy the ending.' : 'Enjoy the film. A bell rings when it is time to switch.', more };
}
let now = null, sig = '';
function hudStep() {
  if ($('hud').hidden) return; const s = now = stage(), a = cur(), k = s.title + s.main?.[0] + (s.more || []).map(m => m[0]).join() + s.slider;
  if (k !== sig) { sig = k; $('title').textContent = s.title; $('knob').hidden = !s.slider; const make = ([t, fn], c) => { const b = document.createElement('button'); b.className = c; b.append(Object.assign(document.createElement('span'), { textContent: t })); b.disabled = !fn; b.onclick = () => { snd.start(); fn(); hudStep(); }; return b; };
    $('main').replaceChildren(...(s.main ? [make(s.main, 'go' + (s.hot ? ' hot' : '') + (s.fill ? ' fill' : ''))] : [])); $('more').replaceChildren(...(s.more || []).map(m => make(m, 'plain'))); $('more').hidden = !s.more?.length; }
  if ($('text').textContent !== s.text) $('text').textContent = s.text; if (s.fill) $('main').firstChild.style.setProperty('--f', clamp((a.pos - BELL) / (SWITCH - BELL)));
  const p = G.phase === 'show'; $('reels').hidden = !p; if (p) [...$('reels').children].forEach((e, i) => e.firstChild.style.transform = `scaleX(${i < a.reel ? 1 : i > a.reel ? 0 : clamp(a.pos / REEL)})`);
}
function shop() { show('shop'); $('purse2').textContent = cash(save.money); $('goods').replaceChildren(...GOODS.map(([id, name, why, price]) => { const li = document.createElement('li'), d = document.createElement('div'), b = document.createElement('button'), o = owned(id); d.append(Object.assign(document.createElement('b'), { textContent: name }), why); b.textContent = o ? 'Yours' : '$' + price; b.disabled = o || save.money < price; b.setAttribute('aria-label', o ? `${name}, yours` : `Buy ${name} for ${price} dollars`); b.onclick = () => { save.money = Math.round((save.money - price) * 100) / 100; save.owned.push(id); keep(); snd.coin(); dress(); const y = $('shop').scrollTop; shop(); $('shop').scrollTop = y; }; li.append(d, b); return li; })); }
function dress() { for (const [k, g] of Object.entries(booth.items)) g.visible = owned(k); booth.cat.visible = owned('cushion'); hall.setPlush(owned('plush')); T.neon.visible = T.nb.visible = owned('neon'); }

// ---------------------------------------------------------------- hands
const drag = { on: false }, ray = new THREE.Raycaster();
function onPlane(x, y, i) { ray.setFromCamera(new THREE.Vector2(x / W * 2 - 1, 1 - y / H * 2), cam); const { origin: o, direction: d } = ray.ray, X = onFace(i, 0, 0).x, t = (X - o.x) / d.x; return t > 0 ? V3(X, o.y + d.y * t, o.z + d.z * t) : null; }
function toScreen(v) { v = v.clone().project(cam); return [(v.x * .5 + .5) * W, (.5 - v.y * .5) * H]; }
function input() {
  const c = $('c'); c.onpointerdown = e => { snd.start(); if (!inHouse()) return; if (G.view === 'thread') { drag.on = true; c.setPointerCapture(e.pointerId); feed(e.clientX, e.clientY); } else if (G.view === 'cat') pet(); else if (now?.tap && now.main[1]) now.main[1](); };
  c.onpointermove = e => { if (drag.on && G.view === 'thread') feed(e.clientX, e.clientY); }; c.onpointerup = c.onpointercancel = () => { drag.on = false; G.finger = null; };
  addEventListener('keydown', e => { if (e.repeat || e.target.closest?.('button, input') || !inHouse() || (e.key !== ' ' && e.key !== 'Enter')) return; e.preventDefault(); (now?.main?.[1] || (G.view === 'thread' && now?.more?.[0][1]))?.(); });
  $('focus').oninput = e => { const a = cur(); a.focAt = +e.target.value; if (abs(a.focAt - a.focOk) < .045) sharpen(); };
  $('prev').onclick = () => { snd.start(); snd.ui(); pickFilm(-1); }; $('nextf').onclick = () => { snd.start(); snd.ui(); pickFilm(1); }; $('open').onclick = openDoors; $('toshop').onclick = () => { snd.start(); snd.ui(); shop(); }; $('back').onclick = $('home').onclick = () => { snd.ui(); hub(); };
  $('mute').onclick = () => { save.sound = !save.sound; snd.start(); snd.setOn(save.sound); keep(); mute(); }; mute(); snd.on = save.sound;
  document.addEventListener('visibilitychange', () => { last = 0; if (snd.c) document.hidden ? snd.c.suspend() : snd.c.resume(); }); addEventListener('resize', resize);
}
const mute = () => { $('wave').style.opacity = save.sound ? 1 : 0; $('mute').setAttribute('aria-pressed', save.sound); };
// Following the line: come near either of the next two dots and the film catches on, so cutting a corner is fine.
function feed(x, y) { const m = G.m[G.vi]; G.finger = onPlane(x, y, G.vi); const R = Math.max(38, H * .055); let hit = true; while (hit && m.thread < PATH.length) { hit = false; for (const k of [0, 1]) { if (m.thread + k >= PATH.length || k && !m.thread) continue; const p = toScreen(onFace(G.vi, ...PATH[m.thread + k])); if (Math.hypot(p[0] - x, p[1] - y) < R) { for (let j = 0; j <= k; j++) step(m); hit = true; break; } } } }
function step(m) { snd.click(m.thread); m.thread++; if (m.thread === PATH.length) { m.reel = G.phase === 'prep' ? 0 : cur().reel + 1; getReel(m.reel); G.finger = null; G.auto = false; snd.clunk(); const i = G.vi; setTimeout(() => { if (G.view !== 'thread' || G.vi !== i) return; go('lamp', i); if (owned('feeder')) light(); }, calm ? 300 : 800); } }
function wind(a) { G.turn += a; G.crank += a / (PI * 2 * 7); if (floor(G.turn * 1.6) !== floor((G.turn - a) * 1.6)) snd.hiss(1900, .04, .12, 4); if (G.crank >= 1) rewound(); }

// ---------------------------------------------------------------- every frame
const L3 = (m, i, r, g, b) => m.uniforms.uL.value[i].set(r, g, b), PT = Array.from({ length: PATH.length + 2 }, () => V3());
function update(dt) {
  time += dt; fade.v += clamp(fade.to - fade.v, -dt * 2.2, dt * 1.6); if (fade.to === 0 && fade.v <= 0) { fade.to = 1; const f = fade.fn; fade.fn = null; f?.(); cameraStep(0, true); }
  if (!inHouse()) { T.walk(time, G.phase === 'hub' ? 'in' : 'by'); streetLight(); T.rain.material.uniforms.time.value = time; cameraStep(dt); return; }
  // Machines
  G.m.forEach((m, i) => {
    m.spin = mix(m.spin, m.motor ? 1 : 0, 1 - Math.exp(-dt * 2.5)); const on = G.phase === 'show' && i === G.act; if (m.motor && on && !G.slide) m.pos = Math.min(REEL, m.pos + dt * (debug.has('fast') ? 6 : 1));
    m.glow = mix(m.glow, m.lit ? 1 : 0, 1 - Math.exp(-dt * 3));
  });
  const a = cur(), b = oth();
  if (G.winding) wind(dt * 12); if (G.auto && G.view === 'thread' && (G.at = (G.at || 0) + dt) > .2) { G.at = 0; if (G.m[G.vi].thread < PATH.length) step(G.m[G.vi]); }
  // The show
  let dBright = 0, blur = 0;
  if (G.phase === 'show') {
    dBright = a.glow * (G.slide ? .62 : 1); blur = G.slide ? 0 : clamp(abs(a.focAt - a.focOk) / .3); if (a.pos > 5 && !G.slide) { G.q.t += dt; G.q.sum += dt * (1 - blur); }
    const was = G.pp ?? 0; G.pp = a.pos; if (a.reel < 2) { if (was < BELL && a.pos >= BELL) { G.note = ''; snd.bell(); if (ready(b)) { b.motor = true; if (G.view !== 'watch') go('watch'); } } if (a.pos >= REEL && !G.slide) { G.slide = true; G.q.waits++; snd.tune('booth', .4); snd.set('crowd', .035); if (ready(b)) go('watch'); } } else if (a.pos >= REEL) endShow();
    if (!G.slide) snd.set('crowd', .008);
  }
  const showing = G.phase === 'show'; G.lit = showing ? false : G.phase === 'prep' ? true : G.lit && G.phase === 'end' && G.house >= .5 ? true : G.lit; const hs = G.phase === 'prep' || (G.phase === 'end' && G.house > .4 && G.lit); G.house = mix(G.house, hs ? 1 : G.phase === 'end' ? .1 : .0, 1 - Math.exp(-dt * (hs ? 1.4 : .8))); if (hs) G.house = Math.max(G.house, .5001); G.foot = mix(G.foot, G.phase === 'prep' || G.phase === 'end' ? 1 : 0, 1 - Math.exp(-dt * .9)); G.open = clamp(G.open + (showing ? dt / 4.5 : G.phase === 'end' ? -dt / 6 : 0)); const op = smooth(0, 1, G.open); hall.curtain.forEach(c => c.scale.x = mix(1, .1, op));
  G.crowd += clamp(G.want - G.crowd, -dt * 9, dt * 2.2); if (G.phase === 'end' && !G.want && !G.sold) G.sold = 1;
  // The picture runs at 24 frames a second, like the real thing
  const f = floor(time * 24); if (f !== G.frame) { G.frame = f; const flash = t => (a.pos >= t && a.pos < t + 1.5 && sin((a.pos - t) * 12.6) > -.3) ? 1 : 0, count = showing && a.pos < 0 && !G.slide ? (a.pos > -3.35 ? `${Math.min(3, Math.ceil(-a.pos / 1.1))}|${(1 - (-a.pos / 1.1) % 1).toFixed(2)}` : null) : null; P3.render({ film: G.film, reel: showing && a.pos >= 0 && a.reel != null ? getReel(a.reel) : null, t: a.pos, count, slide: G.slide, bright: showing ? (a.pos < -3.4 ? .0 : dBright) : 0, blur, cue: showing && a.reel < 2 && !G.slide ? Math.max(flash(BELL), flash(SWITCH)) : 0 }, time); }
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
  const th = G.view === 'thread' && G.m[G.vi].thread < PATH.length; booth.dots.forEach((d, j) => { const n = G.m[G.vi || 0].thread; d.visible = th && j >= n; if (d.visible) { d.position.copy(onFace(G.vi, ...PATH[j])); const q = j === n ? 1.7 + sin(time * 5) * .4 : .6; d.scale.setScalar(q); d.material.uniforms.k.value = j === n ? 3.2 : .8; } });
  booth.guide.forEach((g, j) => { g.visible = th && j >= G.m[G.vi].thread - 1; if (g.visible) { const p = onFace(G.vi, ...PATH[j]), q = onFace(G.vi, ...PATH[j + 1]); g.position.copy(p).add(q).multiplyScalar(.5); g.lookAt(q); g.scale.z = p.distanceTo(q); } });
  booth.ghost.visible = th && !drag.on && !G.auto; if (booth.ghost.visible) { const n = G.m[G.vi].thread, L = PATH.length - 1, u = Math.min(L, n + (time * 2.6) % (L - n + 1.6)), j = Math.min(L - 1, floor(u)); if (n < L) booth.ghost.position.lerpVectors(onFace(G.vi, ...PATH[j]), onFace(G.vi, ...PATH[j + 1]), u - j); else booth.ghost.visible = false; }
  const left = G.used - G.wound; booth.bench.forEach((g, i) => { const s = left > 0 ? Math.sqrt(i ? 1 - G.crank * .95 : .05 + G.crank * .95) : i ? .22 : G.wound ? 1 : .22; g.film.scale.set(1, s, s); g.film.visible = G.used > 0; g.spin.rotation.x = G.turn * (i ? .8 : 1); }); booth.crank.rotation.z = G.turn;
  const ct = booth.cat; G.cat = Math.max(0, G.cat - dt * .25); ct.body.scale.y = 1 + sin(time * 1.6) * .025 + sin(time * 40) * .006 * G.cat; ct.head.rotation.z = sin(time * .4) * .06 + G.cat * .18; ct.head.rotation.y = sin(time * .23) * .3; ct.tail.rotation.y = -.5 + sin(time * (1 + G.cat * 2)) * .22;
  // Light in the booth and the hall
  G.lamp = mix(G.lamp, showing && G.view !== 'bench' ? .13 : 1, 1 - Math.exp(-dt * 1.3)); const l = G.lamp, st = owned('strings') ? .55 : 0; L3(booth.mat, 0, .075 + .06 * l, .08 + .05 * l, .12 + .03 * l); L3(booth.mat, 1, 1.25 * l, .88 * l, .52 * l); L3(booth.mat, 2, .72, .46, .23); L3(booth.mat, 3, st, st * .62, st * .32); L3(booth.mat, 4, 2.2, 2.2, 2.4); L3(booth.mat, 7, .5, .26, .1); booth.bulb.material.uniforms.k.value = .5 + 3 * l; const pl = .16 + .2 * l; booth.posters.forEach(p => p.material.uniforms.k.value = pl); booth.clock.material.uniforms.k.value = pl * 1.2;
  const h = G.house, ft = G.foot; L3(hall.mat, 0, .035 + .09 * h, .04 + .07 * h, .075 + .06 * h); L3(hall.mat, 1, .72 * h, .5 * h, .3 * h); L3(hall.mat, 2, .8 * ft, .46 * ft, .26 * ft); L3(hall.mat, 4, 2.1, 2.1, 2.2); hall.sconce.material.uniforms.k.value = .12 + 2 * h; hall.foot.material.uniforms.k.value = .06 + 2.4 * ft; hall.stars.material.uniforms.k.value = 1.1 - .4 * h;
  snd.set('reelA', G.m[0].spin * (G.view === 'watch' ? .16 : .3), .15); snd.set('reelB', G.m[1].spin * (G.view === 'watch' ? .16 : .3), .15); snd.set('arc', Math.max(G.m[0].glow, G.m[1].glow) * .035, .2); snd.set('room', .05);
  cameraStep(dt); hudStep();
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
  dress(); resize(); input(); G.m = [machine(), machine()]; hub(); cameraStep(0, true); P3.render({ film: G.film, bright: 0, blur: 0, cue: 0 }, 0); $('load').hidden = true; if (debug.has('test')) window.game = { G, P3, R, cam, update, go, save, getReel, stage, light, changeover, FILMS, T, hall, booth, cameraStep, openDoors, inside, hub, dress, fade, frame, snd, buildReel }; R.setAnimationLoop(frame);
}
