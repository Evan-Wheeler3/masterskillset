import * as THREE from 'three';
import { arch, DISCS, outcome, play as solve, release, spinOf, step, STEP } from './flight.js';
import { ALL, COURSES, ZONES, challenge, dateOf, rules, today, zone } from './day.js';
import { blow, place } from './real.js';
import { SEE } from './alive.js';
import { blocked } from './stand.js';
import { proDisc } from './disc.js';
import { PRESS, build as buildPhoto, loadLook } from './photo.js';
import { NAMES, skyOf } from './mood.js';
import { able, boxed, create, enter, google, out } from './account.js';
import { again, board, count, deal, ended, join, refresh, send, tidy, verdicts } from './board.js';
import { friends } from './friends.js';
import * as bell from './bell.js';
import { kind, reel } from './reel.js';
import * as sound from './sound.js';
import { PAGES, lesson, numbers } from './learn.js';

const $ = id => document.getElementById(id), KEY = 'todays-ctp', clamp = (x, a, b) => Math.max(a, Math.min(b, x)), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let save = { days: {} }; try { save = { days: {}, ...JSON.parse(localStorage.getItem(KEY)) }; } catch {}
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} };
const len = ft => { const i = Math.max(1, Math.round(ft * 12)); return i < 12 ? `${i}"` : `${Math.floor(i / 12)}'${i % 12}"`; };
const how = r => r.ace ? 'In the basket' : len(r.ft), name = r => ZONES[r.zone][1];

const gl = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.shadowMap.autoUpdate = false; gl.toneMapping = THREE.NoToneMapping;
let ratio = Math.min(2, devicePixelRatio || 1); gl.setPixelRatio(ratio);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(56, 1, .1, 900), eye = new THREE.Vector3(0, 3, 6), look = new THREE.Vector3(0, 1, -20), V = (x, y, z) => new THREE.Vector3(x, y, z);
const shadow = new THREE.Mesh(new THREE.CircleGeometry(.105, 20), new THREE.MeshBasicMaterial({ color: '#0a1a10', transparent: true, opacity: .5, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; scene.add(shadow);
const stow = m => { m.rotation.order = 'YXZ'; m.visible = false; scene.add(m); return m; }; let discs = [];
const path = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide })); path.frustumCulled = false; path.renderOrder = 5; path.visible = false; scene.add(path);
const TR = 420, trail = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ toneMapped: false, fog: false, transparent: true, opacity: .34, side: THREE.DoubleSide, depthWrite: false })); trail.frustumCulled = false; scene.add(trail);
trail.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TR * 6), 3)); { const ix = []; for (let i = 0; i < TR - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); trail.geometry.setIndex(ix); }
const tape = new THREE.Mesh(new THREE.BoxGeometry(1, .012, .07, 60), new THREE.MeshBasicMaterial({ color: '#ffd23f', toneMapped: false })); tape.visible = false; tape.frustumCulled = false; scene.add(tape); const tapeBase = tape.geometry.attributes.position.array.slice();
// Lay the tape from the disc toward the pin, following the ground so a rise never hides it
function layTape(r, pin, n, e) { const p = tape.geometry.attributes.position, ax = (pin.x - r.x) / n, az = (pin.z - r.z) / n, L = Math.max(.01, n * e); for (let i = 0; i < p.count; i++) { const t = (tapeBase[i * 3] + .5) * L, w = tapeBase[i * 3 + 2], x = r.x + ax * t, z = r.z + az * t; p.setXYZ(i, x - az * w, Math.max(hole.ground(x, z), r.y + (pin.y - r.y) * t / n) + .07 + tapeBase[i * 3 + 1], z + ax * w); } p.needsUpdate = true; }
const speck = document.createElement('canvas'); speck.width = speck.height = 32; { const c = speck.getContext('2d'); c.fillStyle = '#fff'; c.translate(16, 16); c.rotate(.7); c.beginPath(); c.ellipse(0, 0, 14, 7, 0, 0, 7); c.fill(); }   // torn leaves and drops of water
const drops = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(90 * 3), 3)), new THREE.PointsMaterial({ size: .075, map: new THREE.CanvasTexture(speck), alphaTest: .1, transparent: true })); drops.frustumCulled = false; drops.visible = false; scene.add(drops); let bits = [];

// line: how the throw is set up. aim, tilt and height are chosen first, then the pull only decides power
const FRESH = { aim: 0, tilt: 0, loft: 4 };
const lineNow = () => line;
// An owner testing any hole with any disc and wind: ?test=id,disc,mph,deg. Works like an owner's extra throw, so nothing counts, and the server turns everyone else away
const TEST = (() => { const m = /^\?test=([\w-]+),(\d+),(\d+),(\d+)(?:,([a-z]+))?$/.exec(location.search); if (!m) return null; const [disc, mph, deg] = m.slice(2, 5).map(Number), course = ALL.find(c => c.id === m[1]); return course && disc > 3 && DISCS[disc] && mph <= 10 && deg < 360 ? { course, disc, wind: { mph, deg }, mood: NAMES[m[5]] ? m[5] : 'sun' } : null; })();
const moodNow = () => TEST ? TEST.mood : challenge(day).look;
const mine = () => TEST ? null : save.days[day] || null;   // today's real throw
let hole, world, day = today(), mode = 'home', done = null, lying = null, line = { ...FRESH, hand: save.hand || 1 }, pull = null, sent = null, fly = null, clock = 0, after = 0, real = null, scans = null, replay = TEST?.wind || null;   // replay: the wind of an owner's extra throw, which never counts

// How to play. page: the one showing. practice: true while throwing at the short hole
let page = 0, practice = false; const guide = lesson(scene, $('tags'));
const drop = w => { scene.remove(w); w.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); o.dispose?.(); }); };
function setHole(c) {
  if (world) drop(world);
  clear(); hole = place(real, board.wind || undefined, TEST ? 0 : rules(day), skyOf(moodNow())); hole.day = c; world = buildPhoto(hole, scans, moodNow()); scene.add(world); scene.fog = world.fog; scene.environment = world.environment; scene.environmentIntensity = world.around; gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = world.exposure; discs[c.disc] ||= stow(proDisc(c.disc, DISCS[c.disc].name)); gl.shadowMap.needsUpdate = true;
  say(); line = { ...FRESH, hand: line.hand }; air();
}
// The wind is this player's own for the day. Until they start, the hole has a light one and nothing shows it
function air() { if (practice || aside) return; document.documentElement.style.setProperty('--disc', DISCS[hole.day.disc].color); if ($('far')) $('far').textContent = `${hole.feet} ft. `; $('today').innerHTML = `<h2>${DISCS[hole.day.disc].kind}</h2><div class="four">${tiles(DISCS[hole.day.disc])}</div>`; if (replay || board.wind) Object.assign(hole, blow(replay || board.wind)); else if (done?.wind) Object.assign(hole, blow(done.wind)); $('mph').textContent = hole.mph; }
const num = n => String(n).replace('-', '\u2212');
const tiles = d => d.numbers ? ['Speed', 'Glide', 'Turn', 'Fade'].map((w, i) => `<span><b>${num(d.numbers[i])}</b>${w}</span>`).join('') : '';
function clear() { if (lying) scene.remove(lying); lying = null; PRESS[0].set(999, 999, 0); PRESS[1].set(999, 999, 0); trail.visible = tape.visible = false; }
function mark(r) { clear(); const m = lying = discs[hole.day.disc].clone(); m.visible = true; m.position.set(r.x, r.y, r.z); m.quaternion.setFromUnitVectors(V(0, 1, 0), V(...r.n)); scene.add(m); PRESS[0].set(r.x, r.z, 0); }
function kit() {
  const d = DISCS[hole.day.disc], right = line.hand > 0; $('name').textContent = d.kind; $('nums').className = d.numbers ? 'four' : ''; $('nums').innerHTML = tiles(d); $('hand').textContent = right ? 'Backhand' : 'Forehand'; $('hand').setAttribute('aria-label', `${$('hand').textContent}. Tap to switch`);
  $('tilt').value = line.tilt; $('loft').value = line.loft; $('tiltL').textContent = right ? 'Hyzer' : 'Anhyzer'; $('tiltR').textContent = right ? 'Anhyzer' : 'Hyzer';
}
function show(m) {
  mode = m; const on = (id, k) => $(id).hidden = !k, setting = m === 'line', ready = m === 'pull', looking = m === 'scout' || m === 'free';
  on('home', m === 'home'); on('end', m === 'end'); on('kit', setting); on('back', ready); on('power', ready); on('top', m !== 'home' && m !== 'end' && m !== 'learn'); on('side', setting || looking); on('hint', setting || ready || looking || m === 'send'); on('say', m === 'rest'); on('leave', m === 'line' && !practice); on('gear', setting); on('learn', m === 'learn'); on('tags', m === 'learn'); on('quit', practice && (setting || ready));
  $('scout').textContent = setting ? 'See the pin' : m === 'free' ? 'Back to result' : 'Back to the tee'; $('hint').className = setting ? 'aim' : 'low'; $('hint').textContent = m === 'send' ? '' : looking ? 'Drag to look around' : setting ? save.aimed ? '' : 'Drag to aim' : 'Pull back for power, let go to throw';
  discs.forEach((d, i) => d.visible = (setting || ready || m === 'send') && i === hole.day.disc); path.visible = setting || ready || m === 'send' && !film || m === 'fly' && !!fly?.arc; if (ready) ticks(); if (m !== 'learn') guide.close(); shadow.visible = m === 'fly'; pull = null; meter(0); aimView();
}
const meter = p => { $('power').firstElementChild.style.clipPath = `inset(${(100 - p * 100).toFixed(1)}% 0 0 0)`; };
function tee() { fly = null; clear(); kit(); show('line'); }

// The server has the throw before the disc leaves the hand. It answers with where it landed and any change in the wind on the way, so nothing on the page can know that beforehand
async function thrown(t) {
  t = { disc: hole.day.disc, hand: t.hand, power: +t.power.toFixed(4), aim: +t.aim.toFixed(2), tilt: +t.tilt.toFixed(1), loft: +t.loft.toFixed(1) }; save.hand = line.hand; keep(); show('send'); sent = { power: t.power, age: 0 }; sound.tap(18);
  if (practice) { const o = solve(t, hole), s = o.s; done = { x: s.p[0], y: s.p[1], z: s.p[2], n: s.n, throw: t, ft: o.ft, ob: o.ob, ace: o.ace }; done.zone = zone(done, hole); sent.ready = true; return; }
  let extra; try { if (replay) extra = await again(day, replay, t, TEST?.course.id, TEST?.mood); else { await send(day, t); if (save.named && !board.name) join(day, save.nick).catch(x => { why = sorry(x); }).finally(() => { delete save.named; keep(); scores(); }); } } catch (x) { if (x.status === 409) return location.reload(); sent = null; show('pull'); if (x.status === 400) { $('hint').textContent = 'The game was updated. Refreshing'; return void setTimeout(() => location.reload(), 1200); } $('hint').textContent = x.status === 429 ? 'Too many tries. Wait a minute, then pull back again' : x.status ? 'Something went wrong on our side. Pull back to try again' : 'No connection. Pull back to try again'; return; }
  if (extra) done = lands(extra); else adopt(); sent.ready = true;
}
// Which part was hit decides the sound: the band is a wide sheet, the tray is wire, the pole is a pipe
function hears(what, v) {
  const s = fly.s, h = s.p[1] - hole.pin.y; if (what === 'slide') return; const w = what === 'metal' ? h > 1.3 ? 'band' : h > .48 ? 'tray' : 'pole' : what === 'chains' && fly.r.ace ? 'ace' : what; if (what === 'chains') world.kick = clamp(v / 5, .5, 2.4);
  sound.play(w, v); sound.tap(w === 'ace' ? [70, 50, 50, 40, 90] : w === 'ground' ? 9 : w === 'leaves' ? 12 : 32);
}
function launch() {
  const r = done, t = r.throw; sent = null; sound.play('throw', 18);
  fly = { t, arc: film ? null : arch(t, hole), s: release(t), r, spin: 0, acc: 0, n: 0, slow: 1 }; trail.geometry.attributes.position.array.fill(0); trail.geometry.setDrawRange(0, 0); trail.material.color.set(DISCS[t.disc].color); trail.visible = true; show('fly'); discs[t.disc].visible = true;
}
function burst(p, color, n, up, spread) { drops.material.color.set(color); bits = Array.from({ length: n }, () => ({ p: p.clone(), v: V((Math.random() - .5) * spread, Math.random() * up, (Math.random() - .5) * spread), t: 0 })); drops.visible = true; }
function landed() {
  const r = fly.r, keepTrail = trail.visible; discs[r.throw.disc].visible = false; mark(r); trail.visible = keepTrail; after = 0; $('say').className = ''; $('next').className = 'go'; show('rest');
  const n = Math.hypot(r.x - hole.pin.x, r.z - hole.pin.z); if (!r.ace && n > .2) { tape.visible = true; tape.userData.n = n; }
  sound.slide(0);
}

function streak() { let n = 0, d = day; if (!save.days[d]) d--; while (save.days[d]) n++, d--; return n; }
function finish() { if (practice) return leave(); if (film) unfilm(); const r = done; $('film').hidden = !again_(); $('over').innerHTML = `${dateOf(day)}. ${DISCS[hole.day.disc].kind}<br>${hole.mph} mph wind${TEST ? `. Test of ${called(TEST.course)}` : replay ? '. Replay' : ''}`; past = false; $('whenNow').setAttribute('aria-pressed', true); $('whenPast').setAttribute('aria-pressed', false); $('share').hidden = !!replay; $('zone').textContent = name(r); $('zone').dataset.z = r.zone; $('best').textContent = r.ace ? how(r) : `${how(r)} from the pin`; $('share').textContent = 'Share'; tab = 'mine'; show('end'); $('end').scrollTop = 0; scores(); trail.visible = tape.visible = false; shot = null; if (!replay) setTimeout(() => { if (mode === 'end') shot ||= picture(); }, 500); }

// The replay flies the same throw again, and records it as a video to send
let film = null, flew = {};
const again_ = () => { const r = done; if (!r?.throw || hole.old && !r.wind) return false; if (flew.r !== r) { const o = solve(r.throw, hole); flew = { r, ok: Math.hypot(o.s.p[0] - r.x, o.s.p[2] - r.z) < .3 }; } return flew.ok; };   // an older throw may no longer fly as it did
function watchAgain() { sound.wake(); clear(); const was = line, R = reel(gl.domElement, dateOf(day), sound.voice()); film = { was, R, on: false, file: null }; line = { ...FRESH, ...done.throw }; fly = null; frames = 0; show('send'); sent = { power: done.throw.power, age: 0, ready: true }; $('sendIt').hidden = true; }
function unfilm() { const f = film; film = null; line = f.was; $('sendIt').hidden = true; if (f.on) f.R.stop(); }
function roll() {   // after each picture of the replay
  const f = film, r = done, rest = mode === 'rest'; if (!f?.R || f.end) return; const s = fly?.s; f.R.frame(rest && after > 1.2 ? { zone: name(r), how: r.ace ? 'In the basket' : `${len(r.ft)} from the pin`, color: getComputedStyle($('zone')).color } : { feet: Math.round(s ? Math.hypot(s.p[0] - hole.pin.x, s.p[2] - hole.pin.z) * 3.28 : hole.feet) });
  if (!f.on) { f.on = true; f.R.start(); } if (rest && after > 3.8) { f.end = true; f.on = false; f.R.stop().then(v => { if (film !== f || !v) return; f.file = v; $('sendIt').textContent = 'Send video'; $('sendIt').hidden = false; $('next').className = 'alt'; }); }
}
$('film').addEventListener('click', watchAgain);
$('sendIt').addEventListener('click', async () => {
  const v = film?.file; if (!v) return; count(day, 'video'); const all = { files: [v], text: `Daily CTP, ${dateOf(day)}. Can you get closer? ${link() && `${link()}/?s`}`.trim() }; try { if (navigator.canShare?.(all) && matchMedia('(pointer: coarse)').matches) return await navigator.share(all); } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(v); a.download = v.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); $('sendIt').textContent = 'Video saved';
});

// Leaderboard and score log
let tab = 'mine', why = '';
// A throw as the server keeps it, with where the disc lies worked out again
const lands = e => { const s = e.lie ? { p: e.lie.slice(0, 3), n: e.lie.slice(3) } : solve(e.t, place(real, e.wind, TEST ? 0 : rules(day), hole?.sky)).s; return { x: s.p[0], y: s.p[1], z: s.p[2], n: s.n, throw: e.t, wind: e.wind, ft: e.ft, zone: e.zone, ob: e.zone === 6, ace: e.zone === 0, at: e.at }; };
const item = (cls, z, ...cells) => { const li = document.createElement('li'); li.className = cls; li.dataset.z = z; for (const [tag, t] of cells) { const e = document.createElement(tag); e.textContent = t; li.append(e); } return li; };
const local = () => board.state === 'on' && done && !replay && !board.days[day] ? 'This throw is only on this device, so it is not on the leaderboard.' : '';
function scores() {
  if (mode !== 'end') return; account(); judge(); $('when').hidden = $('past').hidden = true; $('beat').textContent = !replay && done && beaten(board.beat) ? `${beaten(board.beat)} today` : ''; $('again').hidden = !TEST && (!board.owner || !board.days[day]); const mine = tab === 'mine'; $('tabMine').setAttribute('aria-pressed', mine); $('tabBoard').setAttribute('aria-pressed', tab === 'board'); $('tabPals').setAttribute('aria-pressed', tab === 'pals'); $('pals').hidden = tab !== 'pals'; $('stats').hidden = !mine; $('rows').hidden = tab !== 'board'; $('log').hidden = !mine; $('join').hidden = tab === 'pals' || board.state !== 'on' || !!board.name || !board.days[day];
  if (mine) {
    // Off fairway and OB count as days played, but stay out of the bars and the averages
    const all = Object.entries(save.days).sort((a, b) => b[0] - a[0]), counted = all.map(e => e[1]).filter(r => r.zone < 5), feet = r => r.ace ? 0 : r.ft, mean = a => a.reduce((s, r) => s + feet(r), 0) / a.length, fact = (k, v) => `<span>${k} <b>${v}</b></span>`;
    const by = [0, 1, 2, 3, 4].map(z => counted.filter(r => r.zone === z)), most = Math.max(1, ...by.map(a => a.length)), now = save.days[day]?.zone;
    const bars = '<li class="head"><span>' + (counted.length < all.length ? 'Off fairway and OB not counted' : '') + '</span><span>Average</span></li>' + by.map((a, z) => `<li data-z="${z}" class="${z === now ? 'now' : ''}"><span>${z ? ZONES[z][1] : 'Ace'}</span><i class="${a.length ? 'has' : ''}" style="--w:${Math.round(a.length / most * 100)}%">${a.length}</i><span>${a.length && z ? len(mean(a)) : '\u2013'}</span></li>`).join('');
    $('facts').innerHTML = fact('Rounds played', all.length) + fact('Day streak', streak()) + fact('Average from pin', counted.length ? len(mean(counted)) : '\u2013'); if ($('bars').drawn !== bars) $('bars').innerHTML = $('bars').drawn = bars;
    $('log').replaceChildren(...all.slice(0, 60).map(([n, r]) => item('', r.zone, ['span', dateOf(+n)], ['small', name(r)], ['b', r.ace ? '0"' : len(r.ft)])));
    $('status').textContent = why || local(); return;
  }
  $('when').hidden = tab !== 'board' || day < 2; if (tab === 'board' && past) return before();
  if (tab === 'pals') { $('status').textContent = ''; return; }
  $('rows').replaceChildren(...board.rows.map(p => item(p.me ? 'me' : '', p.zone, ['i', p.rank], ['span', p.name], ['small', name(p)], ['b', p.zone ? len(p.ft) : '0"'])));
  $('status').textContent = why || (board.state === 'wait' ? 'Loading the leaderboard' : board.state === 'off' ? 'The leaderboard can\u2019t be reached. Your score is safe.' : local() || (board.players > board.rows.length ? `${board.players} players today` : board.rows.length ? '' : 'No scores yet today.'));
}
const beaten = n => n > 0 ? `Closer than ${n}% of players` : '';
// Yesterday, once it is over: who won, and where this player came
let past = false, old = null;
async function before() {
  $('join').hidden = $('rows').hidden = true; $('status').textContent = old?.day === day - 1 ? '' : 'Loading yesterday'; if (old?.day !== day - 1) { try { old = await ended(day - 1); } catch { $('status').textContent = 'Yesterday can\u2019t be reached right now.'; return; } if (tab !== 'board' || !past || mode !== 'end') return; $('status').textContent = ''; }
  const c = challenge(old.day), m = old.mine, n = old.players, nth = k => `${k}${k % 100 > 10 && k % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][k % 10] || 'th'}`; $('past').hidden = false; $('rows').hidden = !old.rows.length;
  $('pastWhere').textContent = `${dateOf(old.day)}. ${called(c.course)}`; $('pastAll').textContent = `${n} ${n === 1 ? 'player' : 'players'}, ${old.aces || 'no'} ${old.aces === 1 ? 'ace' : 'aces'}`; $('pastMe').textContent = m ? [m.rank ? `You finished ${nth(m.rank)}: ${m.zone ? len(m.ft) : 'ace'}` : `You: ${m.zone ? len(m.ft) : 'ace'}`, beaten(m.beat)].filter(Boolean).join('. ') : 'You did not play this one.';
  $('rows').replaceChildren(...old.rows.map(p => item(p.me ? 'me' : '', p.zone, ['i', p.rank], ['span', p.name], ['small', name(p)], ['b', p.zone ? len(p.ft) : '0"'])));
}
for (const [id, v] of [['whenNow', false], ['whenPast', true]]) $(id).addEventListener('click', () => { past = v; $('whenNow').setAttribute('aria-pressed', !v); $('whenPast').setAttribute('aria-pressed', v); scores(); });
// Takes in what the server says. It knows best: its throws replace the ones here
function adopt() {
  if (board.state !== 'on' || !real || practice || aside) return; for (const [n, e] of Object.entries(board.days)) if (save.days[n]?.at !== e.at || !save.days[n].wind || e.lie && save.days[n].x !== e.lie[0]) save.days[n] = lands(e); keep(); if (replay) return;
  const was = done; done = save.days[day] || null; if (hole) air(); if (!done || done === was || !hole) return;
  if (mode === 'home') { $('start').textContent = 'See your result'; mark(done); } else if (['line', 'pull', 'scout', 'end'].includes(mode)) { mark(done); finish(); }
}
const sorry = x => x.status === 422 || x.status === 400 ? 'Please pick a different name.' : x.status === 429 ? 'Too many tries. Wait a minute and try again.' : 'That did not save. Please try again.';
let busy = false;
// Counted once a day per browser: that the page was opened, and what kind of place the link was on
const cameBy = () => { if (/[?&][sg]\b/.test(location.search)) return 'share'; let h = ''; try { h = new URL(document.referrer).hostname; } catch {} return !h || h === location.hostname ? 'direct' : /reddit/.test(h) ? 'reddit' : /facebook|fb\.|messenger/.test(h) ? 'facebook' : /instagram/.test(h) ? 'instagram' : /google|bing|duckduckgo|yahoo/.test(h) ? 'search' : 'other'; };
function visit() {
  if (code && !asked) { asked = true; pals.invited(code); }
  if (save.seen === day) { if (code) history.replaceState(null, '', location.pathname); return; } count(day, 'open', `from ${cameBy()}`, ...(save.seen || Object.keys(save.days).length || Object.keys(board.days).length ? [] : ['new'])); save.seen = day; keep(); if (/^\?(s=?|g=\w+)$/.test(location.search)) history.replaceState(null, '', location.pathname);
}
async function sync() { if (busy || !real) return; busy = true; try { await refresh(day); if (TEST && !board.owner) return location.replace('./'); adopt(); visit(); if ($('lab').hidden) lab(); account(); ring(); } catch {} busy = false; scores(); }
setInterval(() => { if (mode === 'end' && !document.hidden) { if (tab === 'board') sync(); if (tab === 'pals') pals.load(); } }, 45000);
const pals = friends({ day, name: () => board.name, named: () => sync(), row: p => p.rank ? item(p.me ? 'me' : '', p.zone, ['i', p.rank], ['span', p.name], ['small', name(p)], ['b', p.zone ? len(p.ft) : '0"']) : item(p.me ? 'me none' : 'none', '', ['i', ''], ['span', p.name], ['small', 'Not yet'], ['b', '']), week: p => item(p.me ? 'me none' : 'none', '', ['i', p.rank], ['span', p.name], ['small', `${p.throws} ${p.throws === 1 ? 'throw' : 'throws'}`], ['b', p.points]) });
$('tabPals').addEventListener('click', () => { tab = 'pals'; why = ''; scores(); pals.draw(); pals.load(); });
const code = /[?&]g=([a-z2-9]{12})\b/.exec(location.search)?.[1]; let asked = false;
$('tabBoard').addEventListener('click', () => { tab = 'board'; why = ''; scores(); sync(); }); $('tabMine').addEventListener('click', () => { tab = 'mine'; why = ''; scores(); });
$('nick').value = save.nick || ''; $('nick').addEventListener('input', e => { save.nick = e.target.value; keep(); });
$('join').addEventListener('submit', async e => { e.preventDefault(); const n = tidy($('nick').value); if (!n) return $('nick').focus(); $('enter').disabled = true; why = ''; try { await join(day, n); $('nick').blur(); tab = 'board'; } catch (x) { why = sorry(x); } $('enter').disabled = false; scores(); });
const link = () => /^https?:/.test(location.href) && !/claude/.test(location.hostname) && self === self.top ? location.origin : '';
const text = () => `Daily CTP, ${dateOf(day)}\n${done.ace ? 'ACE!' : `${name(done)}, ${how(done)} from the pin`}\n${beaten(board.beat) ? `${beaten(board.beat)}\n` : ''}Can you ${done.ace ? 'match it' : 'get closer'}? ${link() && `${link()}/?s`}`.trim();
// The picture to share: where the disc stopped, the pin, and the score
let shot = null;
async function picture() {
  const r = done, w = 1080, h = 1350, pin = hole.pin, n = Math.hypot(r.x - pin.x, r.z - pin.z), ux = n > .5 ? (r.x - pin.x) / n : .6, uz = n > .5 ? (r.z - pin.z) / n : .8; await document.fonts?.ready;
  const at = vantage(r, n, ux, uz), c = document.createElement('canvas'), k = c.getContext('2d'); c.width = w; c.height = h; if (mode !== 'end') return null;
  gl.setPixelRatio(1); gl.setSize(w, h, false); cam.aspect = w / h; cam.fov = 64; cam.setViewOffset(w, h, 0, 170, w, h);   /* raised, so the score below never covers the disc */ cam.position.set(at[0], Math.max(at[1], hole.height(at[0], at[2]) + 1), at[2]); cam.lookAt((r.x + pin.x) / 2, (r.y + pin.y) / 2 + .5 + n * .05, (r.z + pin.z) / 2); cam.updateMatrixWorld();
  if (!r.ace && n > .2) { layTape(r, pin, n, 1); tape.visible = true; } world.sky.position.copy(cam.position); world.tick?.(cam, clock, hole.wind); gl.render(scene, cam); k.drawImage(gl.domElement, 0, 0, w, h); tape.visible = false; gl.setPixelRatio(ratio); size();
  const shade = (y0, y1, a, b) => { const s = k.createLinearGradient(0, y0, 0, y1); s.addColorStop(0, a); s.addColorStop(1, b); k.fillStyle = s; k.fillRect(0, Math.min(y0, y1), w, Math.abs(y1 - y0)); }; shade(0, 330, 'rgb(12 52 92 / .8)', 'rgb(12 52 92 / 0)'); shade(h, h - 640, 'rgb(6 36 22 / .88)', 'rgb(6 36 22 / 0)');
  const big = '"Barlow Condensed", "Arial Narrow", sans-serif', word = (t, x, y, font, color, align = 'left', edge = 0) => { k.font = font; k.textAlign = align; if (edge) { k.lineJoin = 'round'; k.strokeStyle = k.fillStyle = '#0a1d14'; k.lineWidth = edge; k.strokeText(t, x, y + edge * .6); k.strokeText(t, x, y); } k.fillStyle = color; k.fillText(t, x, y); };
  word('Daily CTP', 60, 128, `700 96px ${big}`, '#fff'); word(dateOf(day), w - 60, 124, `700 60px ${big}`, '#ffd23f', 'right');
  const z = name(r); word(z, w / 2, h - 268, `700 ${z.length > 8 ? 190 : 230}px ${big}`, getComputedStyle($('zone')).color, 'center', 14); word(r.ace ? 'In the basket' : `${len(r.ft)} from the pin`, w / 2, h - 164, `700 84px ${big}`, '#fff', 'center');
  word(r.ace ? 'Can you match it?' : 'Can you get closer?', 60, h - 56, `700 50px ${big}`, '#fff'); word('dailyctp.com', w - 60, h - 56, `700 50px ${big}`, '#ffd23f', 'right');
  const b = await new Promise(y => c.toBlob(y, 'image/jpeg', .9)); return b && new File([b], 'daily-ctp.jpg', { type: 'image/jpeg' });
}

// Controls. Setting the line: drag sideways to aim. Throwing: only how far you pull back counts
const reach = () => Math.min(innerHeight * .34, 300), power = e => clamp((e.clientY - pull.y - 14) / reach(), 0, 1), orbit = { a: .5, h: 4 };
$('view').addEventListener('pointerdown', e => {
  sound.wake(); if (pull || !['line', 'pull', 'scout', 'free'].includes(mode)) return;
  try { $('view').setPointerCapture(e.pointerId); } catch {} pull = { id: e.pointerId, x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, power: 0 };
});
$('view').addEventListener('pointermove', e => {
  if (!pull || e.pointerId !== pull.id) return; const dx = e.clientX - pull.px, dy = e.clientY - pull.py; pull.px = e.clientX; pull.py = e.clientY;
  if (mode === 'line') { turn(dx * .06); if (!save.aimed && Math.abs(e.clientX - pull.x) > 30) { save.aimed = 1; keep(); $('hint').classList.add('off'); } } else if (mode === 'pull') { meter(pull.power = power(e)); $('hint').classList.toggle('off', pull.power > .02); } else { orbit.a -= dx * .006; orbit.h = clamp(orbit.h + dy * .03, 1.2, 14); }
});
$('view').addEventListener('pointerup', e => { if (!pull || e.pointerId !== pull.id) return; const p = mode === 'pull' ? power(e) : 0; pull = null; meter(0); if (mode === 'pull') $('hint').classList.remove('off'); if (p > .06) thrown({ ...line, power: p }); });
$('view').addEventListener('pointercancel', () => { pull = null; meter(0); if (mode === 'pull') $('hint').classList.remove('off'); });
const turn = by => { line.aim = clamp(line.aim + by, -30, 30); };
addEventListener('keydown', e => { if (mode === 'line' && e.target.type !== 'range' && /^Arrow(Left|Right)$/.test(e.key)) turn(e.key === 'ArrowLeft' ? -.5 : .5); });
$('hand').addEventListener('click', () => { line.hand *= -1; line.tilt *= -1; kit(); });
$('tilt').addEventListener('input', e => { const v = +e.target.value; line.tilt = Math.abs(v) < 2 ? 0 : v; }); $('loft').addEventListener('input', e => { line.loft = +e.target.value; });
$('next').addEventListener('click', () => mode === 'rest' && finish()); $('set').addEventListener('click', () => show('pull')); $('back').addEventListener('click', () => show('line'));
const survey = m => { orbit.a = .5; orbit.h = 4; show(m); };
$('scout').addEventListener('click', () => mode === 'free' ? finish() : mode === 'scout' ? show('line') : survey('scout')); $('look').addEventListener('click', () => survey('free'));
// Settings. Volumes run from 0 to 100 and are remembered
const vol = { music: save.quiet || save.mute ? 0 : 50, sfx: save.mute ? 0 : 100, ...save.vol }; delete save.quiet; delete save.mute;
function ears() { sound.volume(vol.sfx / 100, vol.music / 100); for (const k of ['music', 'sfx']) { $(k).value = vol[k]; $(k + 'N').textContent = vol[k] || 'Off'; } sound.buzz(!save.still); $('buzz').textContent = save.still ? 'Off' : 'On'; $('buzz').setAttribute('aria-pressed', !save.still); }
for (const k of ['music', 'sfx']) $(k).addEventListener('input', e => { vol[k] = +e.target.value; save.vol = vol; keep(); sound.wake(); ears(); }); $('sfx').addEventListener('change', () => sound.play('chains', 14));
$('buzz').addEventListener('click', () => { save.still = !save.still; keep(); ears(); sound.tap(30); }); $('buzzRow').hidden = !navigator.vibrate;
function settings(open) { $('settings').hidden = !open; if (open) { ring(); lab(); account(); $('accountSaid').textContent = ''; if ($('visits')) $('visits').hidden = !board.owner; sound.wake(); $('who').value = board.name || save.nick || ''; $('whoSaid').textContent = ''; $('settings').scrollTop = 0; } else { $('who').blur(); scores(); } }
document.querySelectorAll('.gear').forEach(b => b.addEventListener('click', () => settings(true))); $('closed').addEventListener('click', () => settings(false));
// Owners try holes here. Today's own hole waits for the real throw, so testing never helps a score. told: what they said of each hole
const called = c => c.park === 'Crockett Park' ? `Crockett hole ${c.hole}` : `${c.park}, hole ${c.hole}`, days = challenge(day).course; let told = null;
const pick = { id: TEST?.course.id || days.id, disc: TEST?.disc, mood: TEST?.mood || 'sun', ...(TEST?.wind || { mph: 5, deg: 0 }) }, held = id => id === days.id && !board.days[day], test = (id, disc, mph, deg) => location.assign(`?test=${id},${disc},${mph},${deg},${pick.mood}`);
const left = () => ALL.filter(c => !told?.[c.id] && !held(c.id) && c.park !== 'Crockett Park');
function next() { const c = left()[0]; if (!c) return; const disc = c.discs[Math.floor(Math.random() * c.discs.length)]; test(c.id, disc, 2 + Math.floor(Math.random() * 7), DISCS[disc].speed < 25.9 ? [0, 50, 310][Math.floor(Math.random() * 3)] : Math.floor(Math.random() * 12) * 30); }
async function lab() {
  $('lab').hidden = !board.owner; judge(); if (!board.owner) return; if (!told) { try { told = await verdicts(); } catch { told = null; } judge(); }
  const c = ALL.find(c => c.id === pick.id), groups = {}; if (!DISCS[pick.disc]) pick.disc = c.discs[0]; for (const q of ALL) (groups[q.where?.split(', ').pop() || q.park] ||= []).push(q);
  $('labHole').replaceChildren(...Object.entries(groups).sort((a, b) => (b[0] === 'Crockett Park') - (a[0] === 'Crockett Park') || a[0].localeCompare(b[0])).map(([n, l]) => { const g = document.createElement('optgroup'); g.label = n; g.append(...l.map(q => { const o = document.createElement('option'), v = told?.[q.id]; o.value = q.id; o.textContent = `${called(q)}${v ? v.ok ? ' (good)' : ' (skipped)' : ''}`; o.selected = q.id === pick.id; return o; })); return g; }));
  $('labDisc').replaceChildren(...DISCS.map((d, i) => { const o = document.createElement('option'); o.value = i; o.textContent = `${d.kind} ${d.numbers?.join(' / ')}${c.discs.includes(i) ? '' : ' (not used here)'}`; o.selected = i === pick.disc; return o; }).slice(4));
  $('labMph').value = pick.mph; $('labMphN').textContent = `${pick.mph} mph`; const at = [...$('labDeg').options].map(o => +o.value); $('labDeg').value = at.sort((a, b) => Math.abs(a - pick.deg) - Math.abs(b - pick.deg))[0]; $('labGo').disabled = held(pick.id); const n = left().length; $('labNext').hidden = !n; $('labCount').textContent = told && n ? `${n} new holes to review.` : told ? 'Every new hole is reviewed.' : '';
  $('labSaid').textContent = held(pick.id) ? 'This is today\u2019s hole. Make your real throw first, then you can test it.' : ['crockett-4', 'crockett-14'].includes(pick.id) ? 'Too long for any disc so far, so it is not in the daily game.' : '';
}
function judge() { $('judge').hidden = !TEST || !board.owner; if (!TEST) return; const v = told?.[TEST.course.id]; $('judgeIs').textContent = `Should ${called(TEST.course)} be in the daily game?${v ? v.ok ? ' You said good.' : ' You said skip.' : ''}`; if (v?.note && !$('judgeNote').value) $('judgeNote').value = v.note; }
const say_ = async ok => { $('judgeSaid').textContent = 'Saving'; try { await verdicts(TEST.course.id, ok, $('judgeNote').value.trim()); (told ||= {})[TEST.course.id] = { ok, note: $('judgeNote').value }; $('judgeSaid').textContent = 'Saved.'; judge(); if (left().length) next(); } catch { $('judgeSaid').textContent = 'That did not save. Please try again.'; } };
$('judgeGood').addEventListener('click', () => say_(1)); $('judgeBad').addEventListener('click', () => say_(0)); $('labNext').addEventListener('click', next);
$('labHole').addEventListener('change', e => { pick.id = e.target.value; const d = ALL.find(c => c.id === pick.id).discs; if (!d.includes(pick.disc)) pick.disc = d[0]; lab(); }); $('labDisc').addEventListener('change', e => { pick.disc = +e.target.value; }); $('labDeg').addEventListener('change', e => { pick.deg = +e.target.value; }); $('labMph').addEventListener('input', e => { pick.mph = +e.target.value; $('labMphN').textContent = `${pick.mph} mph`; });
$('labMood').replaceChildren(...Object.entries(NAMES).map(([v, t]) => new Option(t, v, false, v === pick.mood))); $('labMood').addEventListener('change', e => { pick.mood = e.target.value; });
$('labGo').addEventListener('click', () => test(pick.id, pick.disc, pick.mph, pick.deg));
// The daily reminder
const clockAt = h => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`; $('bellAt').replaceChildren(...Array.from({ length: 17 }, (_, i) => new Option(clockAt(i + 6), i + 6, false, i + 6 === (save.bell || 9))));
async function ring() {
  const there = board.state === 'on' && !TEST, on = there && await bell.isOn(); $('bell').hidden = !there || !bell.can && !bell.needsHome; $('bellAsk').hidden = $('bell').hidden || on; $('bellAt').hidden = $('bellGo').hidden = !bell.can;
  $('bellText').textContent = bell.can ? on ? `On, at ${clockAt(save.bell || 9)}, unless you have already played.` : 'One notification a day, only if you have not played yet.' : 'On iPhone, tap your browser\u2019s Share button, then Add to Home Screen. Open Daily CTP from there and turn this on in Settings. If your stats are missing there, save your account here first, then tap Sign in there.'; $('bellGo').textContent = on ? 'Turn off' : 'Turn on'; $('bellGo').dataset.on = on ? 1 : '';
}
const bells = async f => { $('bellGo').disabled = true; $('bellSaid').textContent = ''; try { await f(); } catch (e) { $('bellSaid').textContent = e.message === 'denied' ? 'Notifications are blocked for this site. Allow them in your browser\u2019s settings first.' : 'That did not work. Please try again.'; } $('bellGo').disabled = false; ring(); };
$('bellGo').addEventListener('click', () => bells(async () => { if ($('bellGo').dataset.on) return bell.off(); await bell.on(+$('bellAt').value); save.bell = +$('bellAt').value; keep(); }));
$('bellAt').addEventListener('change', () => { if ($('bellGo').dataset.on) bells(async () => { await bell.on(+$('bellAt').value); save.bell = +$('bellAt').value; keep(); }); });
$('bellAsk').addEventListener('click', () => { settings(true); $('bell').scrollIntoView({ block: 'center' }); });
// Accounts. Never needed to play: they only carry the stats to another phone
function account() {
  const on = board.state === 'on' && (able() || board.google), W = board.ways || {}, S = board.saved; $('account').hidden = !on; $('keepIt').hidden = !on || S || !!TEST || tab !== 'mine' || !Object.keys(board.days).length; if (!on) return;
  $('accountIs').textContent = S ? 'Account saved' : 'Your account'; $('accountText').textContent = S ? `You sign in with ${[W.google && 'Google', W.face && 'your face, fingerprint or phone lock'].filter(Boolean).join(', or ')}. On another phone, open Settings there and sign in.` : 'Save your stats and streak, and see them on any phone. No password needed.';
  document.querySelectorAll('.save').forEach(b => { b.hidden = !able() || S && (W.face || b.closest('#keepIt')); b.textContent = S ? 'Add face or fingerprint' : 'Save my account'; }); document.querySelectorAll('.google').forEach(b => { b.hidden = !board.google || S && W.google; b.lastChild.textContent = S ? 'Sign in with Google too' : 'Continue with Google'; }); $('signin').hidden = S || !able(); $('signout').hidden = !S; if (S) $('whose').hidden = true;
}
// Signing in or out changes whose throws these are, so what this phone remembers is dropped and the page starts again
const TOLD = { in: 'You are signed in. Your stats are here.', saved: 'Saved. Your stats are safe.', linked: 'Done. You can now sign in with Google too.', new: 'Your account is ready. If you saved one before without Google, sign out and tap Sign in.', out: 'You are signed out.', stopped: 'Nothing was changed.', taken: 'That Google account already has its own Daily CTP account.', has: 'This account already has a Google sign-in.', owner: 'This phone runs the game, so save this account first. Then sign in to another.', whose: 'This phone has scores nobody has saved.', error: 'That did not work. Please try again.' };
const reopen = word => { save.days = {}; delete save.nick; keep(); location.replace(`${location.pathname}?account=${word}`); }, arrived = /^\?account=([a-z]+)$/.exec(location.search)?.[1];
if (TOLD[arrived]) { history.replaceState(null, '', location.pathname); if (['in', 'new'].includes(arrived)) { save.days = {}; delete save.nick; keep(); } }
const passkey = async (f, done_, word) => { const b = document.querySelectorAll('#account button, #keepIt button'), t = $('accountSaid'); b.forEach(x => { x.disabled = true; }); t.textContent = ''; try { await f(); if (word) return reopen(word); if (done_) { await refresh(day); adopt(); t.textContent = done_; $('who').value = board.name || save.nick || ''; } } catch (e) { if (e.message === 'whose') ask(mine => passkey(() => enter(mine), '', 'in')); t.textContent = e.name === 'NotAllowedError' || e.name === 'AbortError' ? 'Nothing was changed.' : e.name === 'InvalidStateError' ? 'This phone already has your account.' : TOLD[e.message] || (e.status === 404 ? 'That account was deleted.' : TOLD.error); } b.forEach(x => { x.disabled = false; }); account(); scores(); };
addEventListener('pageshow', e => { if (e.persisted) document.querySelectorAll('#account button, #keepIt button').forEach(b => { b.disabled = false; }); });
// Before signing in on a phone that has unsaved throws: whose are they? Someone else's are never taken
let then = null; const ask = f => { then = f; $('accountSaid').textContent = ''; $('whose').hidden = false; $('whose').scrollIntoView({ block: 'center' }); }, whose = f => board.saved || !Object.keys(board.days).length ? f(false) : ask(f);
$('whoseMine').addEventListener('click', () => { $('whose').hidden = true; then?.(true); }); $('whoseNot').addEventListener('click', () => { $('whose').hidden = true; $('accountSaid').textContent = 'Ask them to save their account here first. Then you can sign in, and nothing gets mixed up.'; });
document.querySelectorAll('.save').forEach(b => b.addEventListener('click', () => { if ($('settings').hidden) settings(true); passkey(create, board.saved ? 'Added.' : 'Saved. Your stats are safe.'); })); $('signin').addEventListener('click', () => whose(mine => passkey(() => enter(mine), '', 'in')));
document.querySelectorAll('.google').forEach(b => b.addEventListener('click', () => { const here = !!b.closest('#keepIt'); if ($('settings').hidden) settings(true); if (boxed()) { $('accountSaid').textContent = 'Google does not work inside this app. Open dailyctp.com in Safari or Chrome.'; return; } const go = how => passkey(() => google(how)); if (board.saved) go('link'); else if (here) go('mine'); else whose(mine => go(mine ? 'mine' : 'enter')); }));
$('signout').addEventListener('click', () => passkey(out, '', 'out'));
// A name picked before the first throw is kept here, and goes on the leaderboard with that throw
$('named').addEventListener('submit', async e => {
  e.preventDefault(); const n = tidy($('who').value), say = t => { $('whoSaid').textContent = t; }; if (!n) return say('Type a name first.'); $('nick').value = save.nick = n; $('who').blur();
  if (board.state === 'on' && !board.name && !board.days[day]) { save.named = true; keep(); return say('Saved. It goes on the leaderboard with your next throw.'); }
  keep(); $('whoGo').disabled = true; try { await join(day, n); say('Saved.'); } catch (x) { say(sorry(x)); } $('whoGo').disabled = false; scores();
});
// Back to the first screen. A wind already picked stays picked
function goHome() { if (film) unfilm(); if (TEST) return location.assign('./'); fly = null; replay = null; tab = 'mine'; done = save.days[day] || null; clear(); air(); if (done) mark(done); $('start').textContent = done ? 'See your result' : 'Play!'; $('home').style.backgroundImage = 'none'; show('home'); }
document.querySelectorAll('.homeward').forEach(b => b.addEventListener('click', goHome)); ears(); sound.load();
// Tapping Play is what fetches the wind, so it can't be seen and passed over by reloading
async function begin() {
  sound.wake(); const go = $('start');
  if (!TEST && !done && !board.wind) { go.disabled = true; go.textContent = 'Checking the wind'; try { await deal(day); } catch (x) { go.disabled = false; go.textContent = x.status === 429 ? 'Busy. Tap to try again' : 'No connection. Tap to retry'; return; } go.disabled = false; go.textContent = 'Play!'; adopt(); }
  if (done) { mark(done); finish(); } else { air(); tee(); }
}
$('again').addEventListener('click', async () => { const b = $('again'); b.disabled = true; try { if (!TEST) replay = (await again(day)).wind; done = null; air(); tee(); b.textContent = 'Throw again'; } catch (x) { b.textContent = x.status === 429 ? 'Wait a minute, then tap again' : 'No connection. Tap to retry'; } b.disabled = false; });
$('share').addEventListener('click', async () => {
  const t = text(); count(day, 'share'); try { if (navigator.share && self === self.top && matchMedia('(pointer: coarse)').matches) { const f = await (shot ||= picture()).catch(() => null), all = { text: t, files: [f] }; return await navigator.share(f && navigator.canShare?.(all) ? all : { text: t }); } } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(t); $('share').textContent = 'Copied'; } catch { $('share').textContent = 'Could not copy'; }
});
// The pages of How to play
function learn(i) {
  page = i; const p = PAGES[i], d = DISCS[hole.day.disc]; $('step').textContent = `${i + 1} of ${PAGES.length}`; $('lessonTitle').textContent = p.title; $('lesson').className = p.view === 'tee' ? 'pad' : ''; $('lessonText').innerHTML = p.numbers ? `<ul id="four">${numbers(d.numbers || [9, 5, -1, 2], p.numbers)}</ul>` : p.html || `<p>${p.text}</p>`;
  $('prev').disabled = !i; $('more').textContent = p.last ? 'Done' : 'Next'; $('try').hidden = !p.last; $('skip').hidden = !!p.last; $('more').className = p.last ? 'alt' : 'go'; clear(); show('learn'); guide.open(p, hole); frames = Math.min(frames, 2);
}
// How to play is shown on hole 1, which is open enough to see every flight. aside: the day's own hole, kept meanwhile
let aside = null;
function swap(to) { scene.remove(world); ({ hole, world, real, scans } = to); scene.add(world); scene.fog = world.fog; scene.environment = world.environment; scene.environmentIntensity = world.around; gl.toneMappingExposure = world.exposure; gl.shadowMap.needsUpdate = true; frames = 0; }
async function open() {
  const c = COURSES[0]; if (hole.real.id === c.id) return learn(0); const b = $('how'), was = { hole, world, real, scans }; b.disabled = $('start').disabled = true; b.textContent = 'Loading';
  try { const dir = `courses/${c.id}`, d = await fetch(`${dir}/hole.json`).then(r => { if (!r.ok) throw Error(r.status); return r.json(); }), look = await loadLook(d, dir, undefined, scans), h = place(d); h.day = { ...hole.day, course: c }; aside = was; clear(); swap({ hole: h, world: buildPhoto(h, look, moodNow()), real: d, scans: look }); say(); learn(0); b.textContent = 'How to play'; } catch (e) { console.error(e); if (aside) { swap(aside); aside = null; } b.textContent = 'Could not load. Tap to retry'; }
  b.disabled = $('start').disabled = false;
}
function unlearn() { guide.close(); if (aside) { const w = world, s = scans; clear(); swap(aside); aside = null; drop(w); for (const k of ['near', 'far', 'kinds', 'farKinds']) s[k].dispose(); say(); air(); } show('home'); if (done) mark(done); adopt(); }
$('how').addEventListener('click', () => { if (!hole) return; sound.wake(); count(day, 'learn'); open(); }); $('prev').addEventListener('click', () => page && learn(page - 1)); $('more').addEventListener('click', () => page < PAGES.length - 1 ? learn(page + 1) : unlearn()); $('skip').addEventListener('click', unlearn);
// The practice hole: the same field with the pin brought close, an easy disc and no wind
let full = null;
$('try').addEventListener('click', () => {
  sound.wake(); full ||= { hole, line }; const z = -46, x = 0; practice = true; done = null; hole = { ...full.hole, ...blow({ mph: 0, deg: 0 }), day: { ...full.hole.day, disc: 4 }, L: -z, feet: Math.round(-z * 3.28084), pin: { x, z, y: full.hole.ground(x, z) } }; hole.drop = hole.pin.y; discs[4] ||= stow(proDisc(4, DISCS[4].name)); pinAt(); line = { ...FRESH, hand: line.hand };
  document.documentElement.style.setProperty('--disc', DISCS[4].color); $('mph').textContent = 0; tee();
});
const dim = () => [[0, 0], [hole.pin.x, hole.pin.z]].some(([x, z]) => { let n = 0; for (let i = 0; i < 16; i++) n += [2, 5].includes(hole.real.kind && hole.surface(x + Math.sin(i * .39) * 4, z + Math.cos(i * .39) * 4)); return n > 8; });   // the tee or the pin is under trees
function say() { document.body.classList.toggle('shade', dim() && world?.kind !== 'snow'); document.body.classList.toggle('snow', world?.kind === 'snow'); const down = Math.round(hole.drop * 3.28); $('feet').textContent = `${hole.feet} ft`; $('about').textContent = down < -5 ? `${-down} ft downhill` : down > 5 ? `${down} ft uphill` : 'Flat'; $('sky').textContent = hole.sky === 'snow' ? 'Snow: short skips' : hole.sky === 'rain' ? 'Wet: long slides' : ''; }
function pinAt() { const p = hole.pin; world.basket.position.set(p.x, p.y, p.z); gl.shadowMap.needsUpdate = true; say(); }
function leave() { clear(); discs.forEach(d => d.visible = false); practice = false; fly = sent = null; ({ hole, line } = full); full = null; done = mine(); pinAt(); air(); $('try').textContent = 'Practice again'; learn(PAGES.length - 1); adopt(); }
$('quit').addEventListener('click', leave);

let W = 0, H = 0;
function size() { W = innerWidth; H = innerHeight; gl.setSize(W, H, false); cam.aspect = W / H; cam.fov = W < H ? 58 : 44; cam.updateProjectionMatrix(); aimView(); }
// On the home screen the view is centred on its window, not on the whole page
const win = { w: 1, h: 1, f: 1, seat: 0 };
function aimView() {
  win.seat = W >= H ? 0 : mode === 'line' ? H - $('kit').offsetHeight - 40 : mode === 'pull' || mode === 'send' ? H * .64 : 0;   // how far down the screen the disc sits on the tee: just above the panel, whatever the phone or hole
  if (mode === 'learn' && (W > H || PAGES[page].view !== 'tee')) { const wide = W > H, b = $('lesson').getBoundingClientRect(); return wide ? cam.setViewOffset(W, H, (W - b.left) / 2, 0, W, H) : cam.setViewOffset(W, H, 0, H / 2 - (b.top + 50) / 2, W, H); }   // the middle of what the page leaves clear
  if (mode !== 'home') return cam.clearViewOffset(); const b = $('frame').getBoundingClientRect(); win.w = b.width || W; win.h = b.height || H; win.f = H / 2 / Math.tan(cam.fov * Math.PI / 360); cam.setViewOffset(W, H, W / 2 - b.left - win.w / 2, H / 2 - b.top - win.h / 2, W, H); }
addEventListener('resize', size); size(); document.fonts?.ready.then(aimView);

const q = new THREE.Quaternion(), UP = V(0, 1, 0), tmp = V(0, 0, 0);
function pose(m, n, spin) { q.setFromUnitVectors(UP, tmp.set(...n)); m.quaternion.setFromAxisAngle(UP, spin).premultiply(q); }
// The path this throw would take in still air, feathering out halfway: the wind and the end are left to judge. Before the pull it shows a firm throw. During it, it grows with the power, and it stays up while the disc flies
const FIRM = .8;
function aimPath(t, power) {
  const key = [t.disc ?? hole.day.disc, t.hand, t.aim.toFixed(2), t.tilt, t.loft, power.toFixed(3), eye.x.toFixed(1), eye.y.toFixed(1), eye.z.toFixed(1)].join(); if (key === aimed) return; aimed = key; ribbon(arch({ disc: hole.day.disc, ...t, power: Math.max(power, .02) }, hole));
}
function ribbon(p) {
  const pts = [], col = [], ix = []; if (p.length < 3) return path.geometry.setIndex([]);
  p.forEach((q, i) => {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], t = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), away = V(q[0] - eye.x, q[1] - eye.y, q[2] - eye.z), d = away.length(), flat = t.clone().cross(V(q[3], q[4], q[5])).normalize(), face = t.clone().cross(away).normalize(); if (face.dot(flat) < 0) face.negate();
    const show = clamp((Math.hypot(q[0] - p[0][0], q[2] - p[0][2]) - .25) / .5, 0, 1) * (1 - Math.max(0, (q[6] - .08) / .92)) ** 1.7;   // a wide band that leans with the disc, and a thin bright line that always faces you
    for (const [v, w, o] of [[flat, .035 + d * .011, .5], [face, .008 + d * .0032, .95]]) for (const e of [-1, 1]) { pts.push(q[0] + v.x * w * e, q[1] + v.y * w * e, q[2] + v.z * w * e); col.push(1, .965, .78, show * o); }
    if (i) for (const o of [0, 2]) { const n = i * 4 + o, m = n - 4; ix.push(m, m + 1, n, m + 1, n + 1, n); }
  });
  path.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); path.geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); path.geometry.setIndex(ix);
}
// A line on the power gauge for every 100 feet this disc would carry on this line in still air, or every 50 for a short throw
function ticks(t = line) {
  const at = [0]; for (let i = 1; i <= 25; i++) at.push(arch({ ...t, disc: hole.day.disc, power: i / 25 }, hole).carry * 3.28); const out = [], tall = innerHeight * .4 - 6, by = Math.max(...at) < 230 ? 50 : 100; let low = -1;
  for (let ft = by; ft < 700; ft += by) { const i = at.findIndex(c => c >= ft); if (i < 1) break; const p = (i - 1 + (ft - at[i - 1]) / (at[i] - at[i - 1])) / 25; if (low >= 0 && (p - low) * tall < 15) continue; low = p; const e = document.createElement('b'); e.textContent = ft; e.style.bottom = `${p * 100}%`; out.push(e); }
  if (out.length) out.at(-1).textContent += ' ft'; $('ticks').replaceChildren(...out);
}
// Where to stand to see the tape: behind the disc and a little to one side, coming closer until no tree is in the way
function vantage(r, n, ux, uz) {
  let at; for (const k of [1, .8, .6, .45, .3, .16, .07]) for (const e of [1, -1]) {
    const back = (2.6 + Math.min(n, 40) * .3) * k, side = (.16 * n + .5) * k * e; at = [r.x + ux * back - uz * side, Math.max(r.y, hole.pin.y) + 1.6 + (.7 + Math.min(n, 45) * .42) * k, r.z + uz * back + ux * side]; let clear = true;
    for (let i = 0; i <= 14 && clear; i++) { const q = i / 14, x = at[0] + (r.x - at[0]) * q, y = at[1] + (r.y - at[1]) * q, z = at[2] + (r.z - at[2]) * q; clear = !blocked(hole.wood.near, x, y, z, .25); }
    if (clear) return at;
  } return at;
}
// Picture detail suits the phone: if frames come slowly it steps down, and remembers. Never during a throw, where the change itself would show
const LEVELS = [[2, 1], [1.6, .7], [1.3, .5], [1, .35]]; let watch = [], trial = 0, fixed = false;
function detail(n) { save.detail = n; keep(); const [most, grass] = LEVELS[n]; ratio = Math.min(most, devicePixelRatio || 1); gl.setPixelRatio(ratio); size(); for (const m of world.grass) m.geometry.instanceCount = Math.round(m.userData.full * grass); }
function pace(raw) {
  if (fixed || frames < 30 || raw > 250) return; watch.push(raw); if (watch.length < 45 || mode === 'fly' || mode === 'send') { if (watch.length > 400) watch.shift(); return; }
  const mid = watch.sort((a, b) => a - b)[Math.floor(watch.length * .6)], n = save.detail || 0; watch = [];
  if (trial && mid > trial * .92) { detail(n - 1); fixed = true; return; }   // less detail did not help, as when a phone saves power by drawing half as often
  trial = 0; if (mid > 20 && n < LEVELS.length - 1) { trial = mid; detail(n + 1); }
}
let aimed = null, last = performance.now(), frames = 0;
// Which side of the pin the home screen looks from: the usual one, unless a tree stands in the way there
function side() {
  if (hole.side !== undefined) return hole.side; const p = hole.pin; let best = -1e9;
  for (let i = 0; i < 24; i++) {
    const a = .5 + Math.ceil(i / 2) * (i % 2 ? 1 : -1) * .26; let room = 1.5;
    for (const o of [-.25, 0, .25]) for (const d of [2, 4, 6.3]) { const x = p.x + Math.sin(a + o) * d + Math.cos(a) * d * .2, z = p.z + Math.cos(a + o) * d - Math.sin(a) * d * .2; for (const t of hole.trees) room = Math.min(room, Math.hypot(x - t.x, z - t.z) - (t.low > 4 ? .75 : .85) * Math.max(t.R, .3 * t.h)); }
    room -= Math.abs(a - .5) * .15; if (room > best + .01) { best = room; hole.side = a; }
  }
  return hole.side;
}
function frame(now) { requestAnimationFrame(frame); const raw = now - last; last = now; if (!self.ctp.hold) { move(Math.min(.05, raw / 1000), raw); gl.render(scene, cam); if (film) roll(); } }
function move(dt, raw = 16) {
  clock += dt; if (!hole) return;
  frames++; pace(raw);
  let ease = 1 - Math.exp(-dt * 5); const E = tmp2, T = tmp3, pin = hole.pin;
  if (mode === 'home') {   // the pin on the left of the window and today's disc on the right
    const a = side() + (still ? 0 : Math.sin(clock * .12) * .2), d = 3.5 * win.f / win.h, s = win.w * .23 * d / win.f, rx = Math.cos(a), rz = -Math.sin(a); E.set(pin.x + Math.sin(a) * d + rx * s, pin.y + 1.5, pin.z + Math.cos(a) * d + rz * s); E.y = Math.max(E.y, hole.height(E.x, E.z) + .9); T.set(pin.x + rx * s, pin.y + 1.38, pin.z + rz * s);
  }
  else if (mode === 'end') { const a = still ? .6 : .6 + clock * .06; E.set(pin.x + Math.sin(a) * 7, pin.y + 3.4, pin.z + Math.cos(a) * 7); T.set(pin.x, pin.y + 1, pin.z); }
  else if (mode === 'scout' || mode === 'free') { E.set(pin.x + Math.sin(orbit.a) * 12, pin.y + orbit.h, pin.z + Math.cos(orbit.a) * 12); E.y = Math.max(E.y, hole.height(E.x, E.z) + .7); T.set(pin.x, pin.y + .8, pin.z); }
  else if (mode === 'learn' && PAGES[page].view !== 'tee') {
    const v = PAGES[page].view, a = still ? .5 : .5 + Math.sin(clock * .15) * .3, side = Math.tan(cam.fov * Math.PI / 360) * cam.aspect;
    if (v === 'pin') { E.set(pin.x + Math.sin(a) * 6, pin.y + 1.9, pin.z + Math.cos(a) * 6); E.y = Math.max(E.y, hole.height(E.x, E.z) + .9); T.set(pin.x, pin.y + .95, pin.z); }
    else if (v === 'rings') { const d = Math.min(95, 23 / side); E.set(pin.x, pin.y + d * .72, pin.z + d * .7); T.set(pin.x, pin.y, pin.z); }
    else if (v === 'top') { const d = Math.max(1, .62 / side * .6); E.set(0, 78 * d, -46 + 76 * d); T.set(0, -2, -46); }
    else { E.set(0, 25, 34); T.set(0, 0, -52); }
  }
  else if (mode === 'line' || mode === 'pull' || mode === 'send' || mode === 'learn') {
    const demo = mode === 'learn', line = demo ? guide.pose(PAGES[page].demo, clock) : lineNow();
    if (sent && (sent.age += dt) > 1.5) $('hint').textContent = 'Throwing';
    const p = demo ? line.power : sent ? sent.power + .3 * (1 - Math.exp(-sent.age * 6)) : pull?.power || 0, a = line.aim * Math.PI / 180, l = line.loft * Math.PI / 180, f = [Math.sin(a), -Math.cos(a)], g0 = hole.height(0, 0), back = W < H ? 1.95 : 1.8;
    E.set(-f[0] * back, g0 + 1.86, -f[1] * back); T.set(f[0] * 30, g0 + 1.86 - (W < H ? mode === 'pull' ? 4.6 : demo ? 9 : 7.6 : 4) + clamp(hole.drop, -4, 2) * .3, f[1] * 30); if (win.seat && !demo) T.y = E.y - 30 * Math.tan(Math.atan(.61 / back) - Math.atan((win.seat - H / 2) / (H / 2 / Math.tan(cam.fov * Math.PI / 360)))); ease = 1 - Math.exp(-dt * 9);
    const m = discs[hole.day.disc], t = line.tilt * Math.PI / 180, b = p * .5, n = Math.cos(t) * Math.cos(l); m.position.set(-f[0] * b + Math.cos(a) * -p * .16 * line.hand, g0 + 1.25 + (still ? 0 : Math.sin(clock * 1.7) * .012), -f[1] * b + Math.sin(a) * -p * .16 * line.hand); pose(m, [Math.sin(t) * Math.cos(a) - f[0] * Math.sin(l), n, Math.sin(t) * Math.sin(a) - f[1] * Math.sin(l)], .4);
    if (demo) { m.visible = path.visible = true; const pull = PAGES[page].demo === 'pull'; if (pull && $('power').hidden) ticks({ ...line }); $('power').hidden = !pull; if (pull) meter(p); aimPath(line, PAGES[page].demo === 'pull' ? p : FIRM); } else aimPath(line, sent ? sent.power : mode === 'pull' ? p : FIRM); if (sent?.ready && sent.age > .3) launch();
  }
  if (mode === 'fly') {
    if (fly.arc) ribbon(fly.arc); const { t, s, r } = fly, close = Math.hypot(s.p[0] - pin.x, s.p[2] - pin.z), goal = close < 9 && s.air && !still ? .42 : 1; fly.slow += (goal - fly.slow) * Math.min(1, dt * 6); fly.acc += dt * fly.slow; let alive = true;
    while (fly.acc >= STEP && alive) {
      fly.acc -= STEP; fly.p = [...s.p]; fly.tn = [...s.n]; alive = step(s, t, hole, (what, v) => { hears(what, v); if (what === 'leaves' || what === 'tree') burst(V(...s.p), '#6f8c34', what === 'tree' ? 8 : 16, 2.2, 4); });
      if (fly.n % 5 === 0 && fly.n / 5 < TR && s.air && !(s.L && close < .6)) { const i = fly.n / 5, a = trail.geometry.attributes.position.array, [vx, , vz] = s.v, l = Math.hypot(vx, vz) || 1, rx = -vz / l, rz = vx / l, ry = -(s.n[0] * rx + s.n[2] * rz) / Math.max(.3, s.n[1]), k = .03 / Math.hypot(1, ry); a.set([s.p[0] - rx * k, s.p[1] - ry * k, s.p[2] - rz * k, s.p[0] + rx * k, s.p[1] + ry * k, s.p[2] + rz * k], i * 6); fly.tip = i; }
      fly.n++;
    }
    const k = alive ? fly.acc / STEP : 1, from = fly.p || s.p, was = fly.tn || s.n, at = s.p.map((v, i) => from[i] + (v - from[i]) * k), lean = s.n.map((v, i) => was[i] + (v - was[i]) * k);   // where the disc is right now, between two steps
    if (s.air && !(s.L && close < .6) && fly.tip >= 0 && fly.tip < TR - 1) { const a = trail.geometry.attributes.position, b = a.array, o = fly.tip * 6, c = [0, 1, 2].map(i => (b[o + i] + b[o + i + 3]) / 2); for (let i = 0; i < 6; i++) b[o + 6 + i] = b[o + i] - c[i % 3] + at[i % 3]; a.needsUpdate = true; trail.geometry.setDrawRange(0, (fly.tip + 1) * 6); }
    const m = discs[t.disc], sp = Math.hypot(...s.v), hs = Math.hypot(s.v[0], s.v[2]) || 1; fly.spin += dt * fly.slow * (s.L ? clamp(spinOf(s), -40, 40) : -t.hand * Math.min(40, sp * 2.4)); m.position.set(...at); pose(m, lean, fly.spin); if (at[1] - hole.height(at[0], at[2]) < .3) PRESS[1].set(at[0], at[2], 0); else PRESS[1].set(999, 999, 0);
    const gy = hole.height(at[0], at[2]); shadow.position.set(at[0], gy + .012, at[2]); shadow.material.opacity = clamp(.6 - (at[1] - gy) * .04, .15, .6); shadow.scale.setScalar(1 + (at[1] - gy) * .1);
    if (sp > 2 && hs > 1) { fly.dx = s.v[0] / hs; fly.dz = s.v[2] / hs; } const near = clamp(1 - close / 22, 0, 1), dx = fly.dx ?? 0, dz = fly.dz ?? -1; const far = 3.5; E.set(at[0] - dx * far, Math.max(at[1] + .7, gy + .75), at[2] - dz * far); E.y = Math.max(E.y, hole.height(E.x, E.z) + .6); T.set(at[0] + dx * 8, at[1] - .4, at[2] + dz * 8).lerp(tmp.set(pin.x, pin.y + .9, pin.z), near * .55);
    // The camera rides with the disc, so uneven frames never shake it. Only its place around the disc is eased
    const mx = at[0] - (fly.lx ?? at[0]), mz = at[2] - (fly.lz ?? at[2]); fly.lx = at[0]; fly.lz = at[2]; eye.x += mx; eye.z += mz; look.x += mx; look.z += mz; ease = 1 - Math.exp(-dt * 6); const up = 1 - Math.exp(-dt * 7); eye.y += (E.y - eye.y) * up; look.y += (T.y - look.y) * up;
    sound.slide(s.air || !alive ? 0 : sp * (s.roll ? .35 : 1)); if (!alive) landed();
  }
  if (mode === 'rest') {
    after += dt; const r = fly.r, x = (r.x + pin.x) / 2, z = (r.z + pin.z) / 2, n = Math.hypot(r.x - pin.x, r.z - pin.z), ux = n > .5 ? (r.x - pin.x) / n : .6, uz = n > .5 ? (r.z - pin.z) / n : .8;
    E.set(...(fly.view ||= vantage(r, n, ux, uz))); E.y = Math.max(E.y, hole.height(E.x, E.z) + 1); T.set(x, (r.y + pin.y) / 2 + .3 + (W < H ? E.distanceTo(tmp.set(x, r.y, z)) * .17 : .2), z); ease = 1 - Math.exp(-dt * 3.2);
    const k = clamp((after - .25) / .8, 0, 1), e = 1 - (1 - k) ** 3; if (tape.visible) layTape(r, pin, n, e);
    if (after > 1.5 && !$('say').classList.contains('on')) { $('sayZone').textContent = name(r); $('sayFeet').textContent = r.ace ? '' : len(r.ft); $('say').className = name(r).length > 3 ? 'on long' : 'on'; }   // first a clear look at the lie, then the score
  }
  if (frames < 3) { eye.copy(E); look.copy(T); } eye.lerp(E, ease); look.lerp(T, ease); cam.position.copy(eye); cam.lookAt(look);
  if (mode === 'home' && discs[hole.day.disc]) {
    const m = discs[hole.day.disc], [x, y, z] = [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)].map(v => v.applyQuaternion(cam.quaternion)), far = .211 * win.f / Math.min(win.w * .42, win.h * .62), swing = still ? 0 : 1;
    m.visible = true; m.position.copy(cam.position).addScaledVector(z, -far).addScaledVector(x, win.w * .22 * far / win.f); const toEye = z.clone(); z.addScaledVector(y, .3 + swing * Math.sin(clock * .9) * .16).addScaledVector(x, swing * Math.sin(clock * .65) * .26 - .12).normalize();
    const flash = toEye.add(world.sun).normalize(), off = flash.angleTo(z), least = .5; if (off < least) { const turn = V(0, 0, 0).crossVectors(flash, z); if (turn.lengthSq() < 1e-4) turn.copy(y); z.applyAxisAngle(turn.normalize(), least - off); }   // never straight at the sun, which turns the whole disc white
    m.quaternion.setFromUnitVectors(UP, z);
  }
  world.sky.position.copy(eye); if (mode === 'learn') { cam.updateMatrixWorld(); guide.tick(dt, cam, W, H, still); }

  {   // trees never hide what you are watching
    const it = mode === 'fly' ? discs[fly.t.disc].position : mode === 'rest' ? tmp.set(fly.r.x, fly.r.y + .2, fly.r.z) : ['home', 'scout', 'free', 'end'].includes(mode) || mode === 'learn' && PAGES[page].view === 'pin' ? tmp.set(pin.x, pin.y + 1, pin.z) : null; SEE.set(...(it || tmp.set(0, 0, 0)), it ? mode === 'fly' ? 1.1 : 1.5 : 0);
  }
  world.tick?.(cam, clock, hole.wind);
  const F = world.basket.flag, a = F.geometry.attributes.position, b = F.base, blow = clamp(hole.mph / 12, .15, 1); F.rotation.y = Math.PI / 2 - hole.dir; for (let i = 0; i < a.count; i++) { const x = b[i * 3], y = b[i * 3 + 1], w = Math.sin(x * 9 - clock * (3 + hole.mph * .7)) * .09 * x; a.setXYZ(i, x * (.45 + .55 * blow), y - x * (1 - blow) * .8, w); } a.needsUpdate = true;
  { const f = mode === 'fly' && fly?.s && (fly.s.L || fly.s.rattle) ? discs[fly.t.disc] : null; world.basket.sway(dt * (f ? fly.slow : 1), f && { p: V(0, 0, 0).copy(f.position).sub(world.basket.position), n: UP.clone().applyQuaternion(f.quaternion) }, world.kick); world.kick = 0; }   // the chains part around the disc, swing back and settle
  if (bits.length) { const p = drops.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const d = bits[i]; if (!d) { p.setXYZ(i, 0, -999, 0); continue; } d.v.y -= 7 * dt; d.p.addScaledVector(d.v, dt); d.t += dt; p.setXYZ(i, d.p.x, d.p.y, d.p.z); } p.needsUpdate = true; drops.material.opacity = clamp(1.4 - bits[0].t, 0, 1); if (bits[0].t > 1.4) bits = [], drops.visible = false; }
  // The wind arrow turns with the view: up means it blows away from you
  cam.getWorldDirection(tmp); $('arrow').setAttribute('transform', `rotate(${((hole.dir - Math.atan2(tmp.x, -tmp.z)) * 180 / Math.PI).toFixed(1)})`);
  const tag = $('tag'), P = tmp.set(pin.x, pin.y + 2.85, pin.z).project(cam), seen = (mode === 'line' || mode === 'pull' || mode === 'fly') && P.z < 1 && Math.abs(P.x) < 1.1; tag.hidden = !seen; if (seen) { tag.textContent = mode !== 'fly' ? 'Pin' : `${Math.round(Math.hypot(fly.s.p[0] - pin.x, fly.s.p[2] - pin.z) * 3.28)} ft`; tag.style.transform = `translate(${(P.x * .5 + .5) * W}px, ${Math.max(48, (-P.y * .5 + .5) * H)}px) translate(-50%, calc(-100% - 7px))`; }
}
const tmp2 = V(0, 0, 0), tmp3 = V(0, 0, 0);
setInterval(() => { const w = $('wait'); if (w) { const d = new Date(), s = Math.max(0, Math.floor((new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) - d) / 1000)); w.textContent = today() !== day ? 'ready, reopen to play' : [s / 3600, s / 60 % 60, s % 60].map(x => String(Math.floor(x)).padStart(2, '0')).join(':'); } }, 500);
document.addEventListener('visibilitychange', () => { if (document.hidden && film && !film.file) finish(); if (!document.hidden && (mode === 'home' || mode === 'end') && today() !== day) location.reload(); });

// Draws everything once, out of sight, so nothing has to be prepared in the middle of a throw
function warm() { const was = []; scene.traverse(o => { was.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; }); gl.render(scene, cam); for (const [o, v, f] of was) { o.visible = v; o.frustumCulled = f; } }
// Start: the picture shows at once, and the hole loads behind it
async function start() {
  const c = TEST ? { n: day, course: TEST.course, disc: TEST.disc } : challenge(day), dir = `courses/${c.course.id}`, go = $('start'); if (TEST) document.querySelector('#home h1').textContent = 'Test hole'; $('intro').innerHTML = `<b id="far"></b>Based on hole ${c.course.hole} from ${c.course.park}${c.course.where ? `<br>${c.course.where}` : ''}`; $('home').style.backgroundImage = `url(${dir}/poster-${moodNow()}.jpg), url(${dir}/poster.jpg)`; go.disabled = true; go.onclick = null;
  try {
    real = await fetch(`${dir}/hole.json`).then(r => { if (!r.ok) throw Error(r.status); return r.json(); }); scans = await loadLook(real, dir, p => { go.textContent = `Loading ${Math.round(p * 100)}%`; }); setHole(c);
  } catch (e) { console.error(e); go.textContent = 'Could not load. Tap to retry'; go.disabled = false; go.onclick = () => start().then(() => { if (hole) sync(); }); return; }
  done = mine(); air(); if (done) mark(done);
  go.textContent = done ? 'See your result' : 'Play!'; go.disabled = false; $('how').disabled = false; go.onclick = begin; frames = 0; detail(save.detail || 0); warm(); move(0); gl.render(scene, cam); $('home').style.backgroundImage = 'none';
}
requestAnimationFrame(frame); start().then(async () => { if (hole) await sync(); if (TOLD[arrived]) { settings(true); $('accountSaid').textContent = TOLD[arrived]; $('account').scrollIntoView({ block: 'center' }); if (arrived === 'whose') { ask(() => passkey(() => google('mine'))); $('accountSaid').textContent = TOLD.whose; } } });
// For the screenshot checks
self.ctp = { hold: false, view: (from, to, fov) => { cam.position.set(...from); cam.fov = fov; cam.updateProjectionMatrix(); cam.lookAt(...to); cam.updateMatrixWorld(); world.tick?.(cam, performance.now() / 1000, hole.wind); gl.render(scene, cam); }, skip: s => { for (let i = 0; i < s * 30; i++) move(1 / 30); gl.render(scene, cam); }, until: m => { for (let i = 0; i < 900 && mode !== m; i++) move(1 / 30); }, step: dt => { move(dt); const m = discs[hole.day.disc]; cam.updateMatrixWorld(); const a = m.position.clone().project(cam); return [a.x * W / 2, -a.y * H / 2, cam.position.distanceTo(m.position)]; }, throwNow: t => thrown({ ...line, ...t }), get hole() { return hole; }, get mode() { return mode; }, get line() { return line; }, get done() { return done; }, get film() { return film; }, roll: () => film && roll(), learn, picture: () => shot ||= picture(), board, sync };
