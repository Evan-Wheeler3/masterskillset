// First Heat: the game. Steps, input, cameras and screens. steel.js simulates the bar, smithy.js draws it.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Steel, N, M, TANG, TOTAL, HELD, COLD, WORK, HOT, BURN, colourName, fireAt, goalWidth, goalThick } from './steel.js';
import { loadFiles, makeSmithy, TOP, MM } from './smithy.js';
import { Sound } from './audio.js';
const $ = id => document.getElementById(id), { min, max, abs, sin, cos, PI, random } = Math, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const V = (x, y, z) => new THREE.Vector3(x, y, z), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = { get(k) { try { return localStorage.getItem('firstheat.' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('firstheat.' + k, v); } catch { /* private window */ } } };

const STEPS = [
  { name: 'Heat the steel', how: 'Push the bar into the coals until it glows orange.', done: (m, b) => b.heat(TANG).mean > 1000, part: (m, b) => clamp((b.heat(TANG).mean - 20) / 980) },
  { name: 'Forge the point', how: 'Turn the bar on edge. Strike its far end from both sides.', done: m => m.tip < 9.5, part: m => clamp((24 - m.tip) / 14.5) },
  { name: 'Draw it out', how: 'Lay it flat and work along the middle. Thinner means longer.', done: m => m.length > 168 && m.thick < 5.6, part: (m, b) => min(clamp((m.length - b.len0 - 6) / (162 - b.len0)), 1) * .8 + .2 * clamp((9 - m.thick) / 3.1) },
  { name: 'Hammer the bevel', how: 'Strike along the edge nearest you. Leave the spine thick.', done: m => m.bevel > .62, part: m => m.bevel / .62 },
  { name: 'True it up', how: 'Match the outline and straighten any bend. Then finish.', done: () => false, part: m => (m.straight + m.outline) / 2 },
];

export async function boot() {
  const files = await loadFiles(p => { document.querySelector('#bar i').style.width = p * 92 + '%'; }), canvas = $('view');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.22;
  const R = await makeSmithy(renderer, files), { scene, work, roll, tongs, ta, tb, steel, hammer, head, sparks, aim, sun } = R, camera = new THREE.PerspectiveCamera(50, 1, .02, 14), snd = new Sound(); snd.load(files.audio); snd.on = store.get('sound') !== 'off';
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), composer = new EffectComposer(renderer, target), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .42, .55, 1.15); composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new OutputPass());

  let bar, place, step, turn, tool, push, state = 'title', m, t = 0, said = {}, sayT = 0, shake = 0, stop = 0, press = null, swing = null, travel = 1, from = null, rollA = 0, lastHeat = 0, fizz = 0, endT = 0, hoverX = .17, best = +store.get('best') || 0, freeze = null;
  const cam = { p: V(0, 1.6, 1.4), q: V(0, .7, -1), f: 50 };
  function fresh() { bar = new Steel(); place = 'fire'; step = 0; turn = 0; tool = 'face'; push = .35; m = bar.measure(); rollA = 0; travel = 1; said = {}; press = swing = null; steel.shape(bar, true); steel.heat(bar); bar.heats = 1; paintMap(); labels(); }

  // ---- Layout and cameras. The bar always fits the width of the screen.
  let W = 1, H = 1, ratio = min(devicePixelRatio || 1, 2);
  function size() { W = innerWidth; H = innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); composer.setPixelRatio(ratio); composer.setSize(W, H); bloom.resolution.set(W / 2, H / 2); camera.aspect = W / H; mapCanvas(); }
  function view(kind) {
    const a = W / H, wide = clamp((a - .5) / 1.2);
    if (kind === 'anvil') { const f = mix(52, 40, wide), need = (a < 1 ? mix(.205, .285, clamp((bar.length - 110) / 80)) : .5) / (2 * Math.tan(f * PI / 360) * a), d = max(need, .46), e = turnedUp() ? .58 : .74; return { p: V(.012 + sin(-.10) * d, TOP + sin(e) * d, cos(e) * d), q: V(.004, TOP + mix(.035, .0, wide), -.05), f }; }
    if (kind === 'fire') { const f = mix(56, 42, wide), d = max(.98, .50 / (2 * Math.tan(f * PI / 360) * a)); return { p: V(.1 + .10 * d, .83 + .66 * d, -1.86 + .86 * d), q: V(.1, .84, -1.80), f }; }
    if (kind === 'end') { const f = 42, d = max(.42, .30 / (2 * Math.tan(f * PI / 360) * a)); return { p: V(0, TOP + .30 + d * .22, .2 + d * .98), q: V(0, TOP + mix(.30 - d * .275, .3, a > 1 ? 1 : 0), .2), f }; }
    const s = sin(t * .12) * .12; return { p: V(.55 + s, 1.42, 1.25 + (a < 1 ? .35 : 0)), q: V(a < 1 ? .02 : -.45, .92 - (a < 1 ? .18 : 0), -1.2), f: a < 1 ? 58 : 46 };
  }
  const turnedUp = () => turn & 1;

  // ---- What the bar is doing: poses at the fire and on the anvil, and the way between them
  const poseA = { p: V(), r: 0 }, poseF = { p: V(), r: PI / 2 };
  function restHeight() { let lo = 0; for (let i = 0; i < N; i++) { const s = bar.s[i] - bar.length / 2; if (abs(s + 10) > 130) continue; if (turn & 1) { const a = bar.pz[i] + bar.off[i], b = a + bar.width(i); lo = max(lo, turn === 1 ? b : -a); } else lo = max(lo, bar.th[i * M + 4] / 2, bar.th[i * M + 11] / 2); } return lo * MM; }
  let restY = .004;
  function posing(dt) {
    const L = bar.length, shift = clamp(-L / 2 - 6, -112, -58) + 4; restY += (restHeight() - restY) * min(1, dt * 16); poseA.p.set(shift * MM, TOP + restY, turn & 1 ? 0 : -.004); const zh = -1.63 + mix(.13, .010, push) + .011; poseF.p.set(.1, .826 + (1 - push) * .012, zh);
    travel = min(1, travel + dt / .85); const k = ease(travel), A = place === 'anvil' ? poseF : poseA, B = place === 'anvil' ? poseA : poseF; if (from && travel < 1) A.p.copy(from.p); work.position.lerpVectors(A.p, B.p, k); work.position.y += sin(k * PI) * .13; work.rotation.y = mix(A.r, B.r, k); work.rotation.z = place === 'fire' ? k * -.05 : (1 - k) * -.05;
    const goal = turn * PI / 2; rollA += (goal - rollA) * min(1, dt * 13); if (abs(goal - rollA) < .002) rollA = goal; roll.rotation.x = rollA; tongs.rotation.x = rollA; const lift = abs(goal - rollA); work.position.y += min(lift, 1) * .02;
    const open = (bar.th[8] * MM / 2 - .0052) ; ta.position.y = open; tb.position.y = -open; tongs.visible = roll.visible = true;
  }

  // ---- Striking
  const ray = new THREE.Raycaster(), hit = V(), plane = new THREE.Plane(V(0, 1, 0), 0), ndc = new THREE.Vector2(), inv = new THREE.Matrix4();
  function aimAt(x, y) { ndc.set(x / W * 2 - 1, 1 - y / H * 2); ray.setFromCamera(ndc, camera); const top = TOP + (turn & 1 ? restY * 2 : restY * 2); plane.constant = -top; if (!ray.ray.intersectPlane(plane, hit)) return null; const p = { x: clamp(hit.x, -.19, .16), z: clamp(hit.z, -.05, .055) }; return p; }
  function under(p) { // the point of the bar below the hammer
    const x = (p.x - work.position.x) / MM; let z = (p.z - work.position.z) / MM; if (turn === 2) z = -z; if (turn & 1) { let i = 0; while (i < N - 1 && bar.px[i + 1] < x) i++; const s = x > bar.px[N] ? bar.length + x - bar.px[N] : bar.s[i] + (x - bar.px[i]) / max(.5, cos(bar.dir[i])); const a = bar.pz[i] + bar.off[i], w = bar.width(i); return { s, z: 0, top: work.position.y + (turn === 1 ? -a : a + w) * MM, on: x > HELD - 6 && x < bar.px[N] + 12 }; }
    const q = bar.locate(x, z), w = bar.width(q.i), mid = bar.off[q.i] + w / 2, on = abs(q.z - mid) < w / 2 + 11 && x > HELD - 6 && x < bar.px[N] + 12; return { s: q.s, z: q.z, top: work.position.y + bar.th[q.i * M + clamp(Math.round((q.z - bar.off[q.i]) / w * M - .5), 0, M - 1)] / 2 * MM, on };
  }
  const POWER = .62; // seconds to raise the hammer fully
  function strike(p, power) { const u = under(p); swing = { p, u, power, t: 0, done: false, y0: hammer.position.y, r0: hammer.rotation.z, x0: hammer.position.x, z0: hammer.position.z }; }
  function land() {
    const { p, u, power } = swing, joules = 3 + 15 * power; let r = { miss: true, T: 22, moved: 0 }; if (u.on) r = bar.strike(u.s, u.z, joules, tool, turn);
    const at = V(p.x, u.on ? u.top : TOP, p.z); snd.blow(power, r.T, r.miss); if (!calm) { shake = max(shake, (.25 + power * .75) * (r.T < COLD ? 1.3 : 1)); } stop = .03 + power * .025; navigator.vibrate?.(8 + power * 16 | 0);
    if (r.miss) { say('miss', 'That blow hit bare anvil. Aim at the steel.', 12); sparks.burst(at, 3, power * .5, 850); return; }
    steel.shape(bar); steel.heat(bar); if (r.T > 620) sparks.burst(at, 8 + power * 26 + (r.T - 700) / 30 | 0, power, r.T); if (r.T > 850 && random() < .5) snd.sizzle();
    if (r.cracked) { snd.crack(); say('crack', 'It cracked. Steel this cold cannot stretch, so it tears instead.', 0, 7); } else if (r.T < COLD) say('cold', `Too cold: ${colourName(r.T).toLowerCase()}. The steel barely moves and may crack. Back to the fire.`, 7, 4.5); else if (r.T < WORK - 10) say('cooling', 'It is getting stiff. Reheat it soon.', 14, 3);
    m = bar.measure(); paintMap(); advance();
    if (r.bent > .02) say('straight', 'The bend closes when you strike the hump.', 40); else if (m.bend > 5 && step >= 2) say('bend', 'It is curving. The side you thin gets longer and pushes the bar round. Turn the hump up and tap it.', 45, 6.5);
    else if (step === 1 && bar.blows === 6) say('sides', 'Turn it over now and then, so the point stays in the middle.', 0, 5); else if (step === 2 && m.thick < 7 && !said.pein) say('pein', 'Try the pein, the narrow end of the hammer. It pushes the steel lengthwise instead of sideways.', 0, 6.5);
  }

  // ---- Steps and advice
  function advance() { if (state !== 'play' || step > 3 || !STEPS[step].done(m, bar)) return; step++; snd.chime(); labels(); const tips = [null, 'Orange is the colour you want. Take it to the anvil and stand it on edge with Turn.', 'That is the point. Now lay the bar flat and thin it from the middle outward.', 'Long enough. Now thin only the edge nearest you, to form the bevel.', 'That is a blade. Tap out the bends and check the outline.']; say('step' + step, tips[step], 0, 6.5); }
  function say(key, text, again = 0, secs = 4) { if (said[key] !== undefined && (!again || t - said[key] < again)) return; said[key] = t; const p = document.querySelector('#say p'); p.textContent = text; p.classList.add('on'); sayT = secs; }
  function labels() { const s = STEPS[step]; document.querySelector('#task b').textContent = s.name; document.querySelector('#task span').textContent = s.how; const on = place === 'anvil'; $('turn').hidden = $('tool').hidden = !on; $('turn').lastChild.textContent = ['lying flat', 'spine up', 'flipped over', 'edge up'][turn]; $('tool').lastChild.textContent = tool === 'face' ? 'flat face' : 'narrow pein'; $('go').textContent = on ? 'To the fire' : 'To the anvil'; $('done').hidden = step < 4 || !on; $('go').className = step >= 4 && on ? '' : 'main'; $('acts').classList.toggle('four', step >= 4 && on); }
  function move(to) { if (state !== 'play' || travel < .9 || to === place) return; if (swing) { setTimeout(() => move(to), 90); return; } from = { p: work.position.clone() }; sayT = min(sayT, .01) || 0; place = to; travel = 0; press = null; if (to === 'fire') { bar.heats++; push = .9; turn = 0; } snd.clank(); if (to === 'fire') setTimeout(() => snd.coals(), 600); snd.near(to === 'fire' ? 1 : 0); labels(); }

  // Drawing beside the task: the bar from above, coloured by how far its thickness is from the knife's, inside the outline to reach
  const map = document.querySelector('#map canvas'), mc = map.getContext('2d'); let mw = 1, mh = 1;
  function mapCanvas() { const r = map.getBoundingClientRect(), k = min(devicePixelRatio || 1, 2); if (!r.width) return; mw = r.width; mh = r.height; map.width = mw * k; map.height = mh * k; mc.setTransform(k, 0, 0, k, 0, 0); if (bar) paintMap(); }
  function paintMap() {
    mc.clearRect(0, 0, mw, mh); const k = min((mw - 4) / 212, mh / 44), y0 = mh / 2, X = x => 2 + x * k, col = d => { const a = clamp(abs(d) / 2.6), g = [143, 201, 138], c = d > 0 ? [255, 160, 40] : [90, 150, 225]; const e = abs(d) < .55 ? 0 : a * .75 + .25; return `rgb(${g.map((v, i) => mix(v, c[i], e) | 0).join()})`; };
    for (let i = 0; i < N; i++) { const s = (bar.s[i] + bar.s[i + 1]) / 2, w = bar.width(i); let z = 0; const mz = bar.pz[i] + bar.off[i]; for (let j = 0; j < M; j++) { const d = bar.dz(i, j); mc.fillStyle = s < TANG ? '#8d8378' : col(bar.th[i * M + j] - goalThick(min(s, TOTAL), (z + d / 2) / w)); mc.fillRect(X(bar.px[i]), y0 + (mz + z) * k, bar.dx[i] * k + .7, d * k + .5); z += d; } }
    mc.beginPath(); for (let x = 0; x <= TOTAL; x += 2) mc.lineTo(X(x), y0 - goalWidth(x) / 2 * k); for (let x = TOTAL; x >= 0; x -= 2) mc.lineTo(X(x), y0 + goalWidth(x) / 2 * k); mc.closePath(); mc.lineWidth = 1.6; mc.strokeStyle = '#f7ead9'; mc.setLineDash([4, 3]); mc.stroke(); mc.setLineDash([]);
  }
  const lo = 300, hi = 1330, pos = T => clamp((T - lo) / (hi - lo)) * 100, ok = document.querySelector('#temp .ok'); ok.style.bottom = pos(WORK) + '%'; ok.style.height = pos(HOT) - pos(WORK) + '%';
  function gauge() { const h = place === 'anvil' && press ? bar.heat(press.u.s - 12, press.u.s + 12) : bar.heat(TANG), n = document.querySelector('#temp .now'), T = h.mean; n.style.bottom = pos(T) + '%'; n.firstElementChild.textContent = Math.round(T / 5) * 5 + ' °C'; n.lastElementChild.textContent = colourName(T); const st = $('steps').children; for (let i = 0; i < 5; i++) st[i].style.setProperty('--v', i < step ? 1 : i === step ? clamp(STEPS[i].part(m, bar)) : 0); return h; }

  // ---- Input
  let drag = null;
  canvas.addEventListener('pointerdown', e => { if (state !== 'play') return; if (place === 'fire') { drag = { id: e.pointerId, y: e.clientY, push }; canvas.setPointerCapture?.(e.pointerId); return; } if (travel < 1 || press) return; const p = aimAt(e.clientX, e.clientY); if (p) { press = { id: e.pointerId, p, t: 0, u: under(p) }; try { canvas.setPointerCapture(e.pointerId); } catch { /* already gone */ } } });
  canvas.addEventListener('pointermove', e => { if (drag?.id === e.pointerId) push = clamp(drag.push + (drag.y - e.clientY) / (H * .28)); else if (press?.id === e.pointerId) { const p = aimAt(e.clientX, e.clientY); if (p) { press.p = p; press.u = under(p); } } else if (!press && place === 'anvil' && e.pointerType === 'mouse') { const p = aimAt(e.clientX, e.clientY); if (p) mouse = p; } });
  const up = e => { if (drag?.id === e.pointerId) drag = null; if (press?.id === e.pointerId) { if (e.type === 'pointerup' && !swing) strike(press.p, clamp(press.t / POWER)); press = null; } }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); let mouse = null;
  const doTurn = () => { if (place !== 'anvil' || state !== 'play') return; if (swing) { setTimeout(doTurn, 90); return; } if (turn === 3) { rollA -= 2 * PI; turn = 0; } else turn++; press = null; snd.clank(); labels(); }, doTool = () => { if (place !== 'anvil' || state !== 'play') return; tool = tool === 'face' ? 'pein' : 'face'; said.pein = said.pein ?? t; labels(); };
  $('turn').onclick = doTurn; $('tool').onclick = doTool; $('go').onclick = () => move(place === 'fire' ? 'anvil' : 'fire'); $('done').onclick = finish;
  const show = (id, v) => { $(id).hidden = !v; };
  $('start').onclick = () => { snd.start(); snd.near(1); state = 'play'; show('title', 0); show('hud', 1); mapCanvas(); setTimeout(() => say('start', 'Drag up to push the bar deeper into the coals. Watch the colour, not the clock.', 0, 7), 900); };
  const pause = () => { if (state !== 'play') return; state = 'pause'; press = drag = null; show('pause', 1); show('hud', 0); snd.pause(true); }; $('menu').onclick = pause;
  $('resume').onclick = () => { state = 'play'; show('pause', 0); show('hud', 1); snd.pause(false); };
  const sndLabel = () => { $('snd').textContent = 'Sound: ' + (snd.on ? 'on' : 'off'); }; sndLabel(); $('snd').onclick = () => { snd.setOn(!snd.on); store.set('sound', snd.on ? 'on' : 'off'); sndLabel(); };
  const again = () => { fresh(); snd.start(); snd.pause(false); snd.near(1); state = 'play'; show('pause', 0); show('end', 0); show('hud', 1); mapCanvas(); }; $('restart').onclick = $('again').onclick = again;
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }); addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', e => { if (e.repeat || state === 'title') return; const k = e.key.toLowerCase(); if (k === 'escape' || k === 'p') state === 'pause' ? $('resume').click() : pause(); else if (k === 't') doTurn(); else if (k === 'h') doTool(); else if (k === 'f') move(place === 'fire' ? 'anvil' : 'fire'); });

  // ---- The verdict: every line says what happened to the steel and why
  function finish() {
    if (state !== 'play') return; if (swing) { setTimeout(finish, 90); return; } state = 'end'; endT = 0; show('hud', 0); const r = bar.report(), pct = v => Math.round(v * 100);
    $('verdict').textContent = bar.crack ? 'Cracked' : r.score >= 88 ? 'Master work' : r.score >= 75 ? 'A sound blade' : r.score >= 58 ? 'It will cut' : 'Practice steel'; $('score').innerHTML = `${r.score}<small>out of 100, ${bar.blows} blows, ${bar.heats} heat${bar.heats > 1 ? 's' : ''}</small>`;
    const rows = [
      ['Outline', r.outline * .7 + r.size * .3, r.length > TOTAL + 12 ? `${Math.round(r.length - TOTAL)} mm too long. It was drawn out further than planned, so it ran narrow.` : r.length < TOTAL - 14 ? `${Math.round(TOTAL - r.length)} mm short. There is still length hidden in the thickness.` : `${Math.round(r.length)} mm long, against a plan of ${TOTAL}.`],
      ['Thickness and bevel', r.section, r.bevel < .4 ? 'Edge and spine are nearly equal, so all the bevel must be ground away later.' : r.thick < 3 ? 'The spine is thin. It would flex too much when cutting.' : 'Thick at the spine, thin at the edge. That saves a lot of grinding.'],
      ['Straightness', r.straight, r.bend < 3 ? 'Straight enough to go on to the grinder.' : `Bowed by ${r.bend.toFixed(0)} mm. Tap the hump while the steel is orange.`],
      ['Fire control', r.fire, r.burnt > .15 ? 'Part of it burned. Oxygen got in between the grains, and no later step can repair that.' : r.grain > 1.2 ? 'It soaked too long at yellow. The grains grew large, which makes brittle steel until it is normalised.' : 'Hot enough to move, never burned. The grain stayed fine.'],
      ['Hammer timing', r.care, bar.crack ? 'It was struck cold until it tore.' : bar.coldBlows > 3 ? `${bar.coldBlows} blows landed below ${COLD} °C, where the steel hardens instead of moving.` : 'You struck while it was soft and stopped in time.'],
    ]; $('lines').innerHTML = rows.map(([a, v, w]) => `<div><dt>${a}</dt><dd class="m"><i style="width:${pct(clamp(v))}%"></i></dd><dd class="why">${w}</dd></div>`).join('');
    const old = best; if (r.score > best) { best = r.score; store.set('best', best); } $('next').textContent = old && r.score > old ? `Your best so far. The last one was ${old}.` : 'Next in a real shop: normalise, grind, harden, temper, and fit a handle.'; snd.near(0); setTimeout(() => { show('end', 1); $('end').scrollTop = 0; snd.chime(); }, 1500);
  }

  // ---- Every frame
  const target2 = V(), look = V(); let slow = 0, frames = 0;
  function frame(dt, draw = true) {
    t += dt; if (sayT > 0 && (sayT -= dt) <= 0) document.querySelector('#say p').classList.remove('on'); const live = state === 'play' || state === 'end'; let sdt = dt; if (stop > 0) { stop -= dt; sdt = dt * .15; }
    if (live) { const inFire = place === 'fire' && travel > .6; bar.step(sdt, inFire && state === 'play' ? fireAt(push) : null, place === 'anvil' && travel >= 1 && state === 'play'); if ((lastHeat += dt) > .06) { lastHeat = 0; steel.heat(bar); const h = gauge();
      if (inFire && state === 'play') { m = bar.measure(); if (step === 0) advance(); if (h.hi > BURN) { fizz = 1; say('burn', 'It is burning. Those white sparks are the steel itself. Pull it out!', 6, 4); } else { fizz = 0; if (h.mean > 1130) say('ready' + bar.heats, 'Hot enough. Any longer only grows the grain and builds scale.', 0, 4.5); else if (h.hi > 1180 && bar.heats > 1) say('thin', 'The thin end heats first. Pull back a little if it runs ahead.', 60, 5); } } else fizz = 0; if (state === 'play' && place === 'anvil' && step === 0 && h.mean < 700 && travel >= 1) say('tooSoon', 'Still too cold to forge. It needs to glow orange first.', 9); } }
    if (fizz) for (let i = 0; i < 3; i++) if (random() < dt * 60) { const e = roll.localToWorld(V((bar.length - 8) * MM, 0, 0)); sparks.fizz(e, .02); } if (random() < dt * (place === 'fire' ? 5 : 1.6)) sparks.ember(.1 + (random() - .5) * .6, .86, -2 + (random() - .5) * .4);
    posing(dt); steel.tick(dt);
    if (state === 'end') { endT += dt; const k = ease(endT / 1.6); work.position.lerp(target2.set(-bar.length / 2 * MM, TOP + .30, .2), k); roll.rotation.x = rollA + k * (PI / 2.6 + sin(endT * .5) * .55 - rollA * 1); tongs.visible = k < .1; } else if (state === 'title') { }
    // Hammer: beside the anvil, raised over the aim while you hold, then down
    const hp = hammer.position; let rx = 0, rz = 0; const headTurn = tool === 'pein' ? 1 : 0; head.userData.a = (head.userData.a ?? 0) + (headTurn - (head.userData.a ?? 0)) * min(1, dt * 14); head.rotation.x = head.userData.a * PI; head.position.y = (.044 + .011 * head.userData.a) * 1.3;
    if (swing) { swing.t += dt / .085; const k = min(1, swing.t), e = k * k, y = swing.u.on ? swing.u.top : TOP; if (!swing.done) { hp.set(mix(swing.x0, swing.p.x, ease(k * 1.6)), mix(swing.y0, y, e), mix(swing.z0, swing.p.z, ease(k * 1.6))); rz = mix(swing.r0, 0, e); if (k >= 1) { swing.done = true; swing.b = 0; land(); } } else { swing.b += dt; const b = swing.b / .16; hp.y = y + sin(min(b, 1) * PI / 2) * (.018 + .035 * swing.power); rz = -.22 * sin(min(b, 1) * PI / 2) * (.4 + swing.power); if (b >= 1) swing = null; } hammer.rotation.z = rz; }
    else { let x = .21, y = TOP + .085, z = .07, r = -.30; if (press) { press.t += dt; const k = clamp(press.t / POWER), e = 1 - (1 - k) ** 2; x = press.p.x + .012 * e; y = press.u.top + .035 + .135 * e; z = press.p.z; r = -.18 - .75 * e; } else if (mouse && place === 'anvil') { x = mix(mouse.x, .21, .5); } if (place === 'fire' || state !== 'play') { x = .30; y = TOP + .035; z = .02; r = -.1; } const q = min(1, dt * (press ? 16 : 7)); hp.x += (x - hp.x) * q; hp.y += (y - hp.y) * q; hp.z += (z - hp.z) * q; hammer.rotation.z += (r - hammer.rotation.z) * q; } hammer.rotation.y = -.42; hammer.visible = !(state === 'end' && endT > .5) && !(place === 'fire' && travel > .8 && state === 'play');
    const am = aim.material.uniforms, showAim = press && !swing; am.on.value += ((showAim ? 1 : 0) - am.on.value) * min(1, dt * 18); if (press) { aim.position.set(press.p.x, press.u.top + .001, press.p.z); am.p.value = clamp(press.t / POWER); am.sq.value = tool === 'pein' ? .45 : 1; am.c.value.setRGB(press.u.on ? 1 : .9, press.u.on ? .97 : .25, press.u.on ? .9 : .15); }
    // Camera
    const kind = state === 'title' ? 'title' : state === 'end' ? 'end' : place, g = view(kind), q = state === 'title' && frames < 3 ? 1 : 1 - Math.exp(-dt * (kind === 'end' ? 2.2 : 4.6)); cam.p.lerp(g.p, q); cam.q.lerp(g.q, q); cam.f += (g.f - cam.f) * q; shake *= Math.exp(-dt * 15); camera.position.copy(cam.p); camera.position.y += sin(t * 95) * shake * .0035; camera.position.x += sin(t * 71) * shake * .0016; camera.fov = cam.f; camera.lookAt(look.copy(cam.q)); camera.updateProjectionMatrix();
    R.update(t, dt, bar, place === 'fire' && state !== 'end'); if (draw) composer.render(dt); frames++;
  }
  // Fewer pixels when the phone cannot keep up
  let last = 0, acc = 0, cnt = 0; function loop(now) { requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; if (state === 'pause' && frames > 5) return; if (raw < .25 && raw > 0) { acc += raw; if (++cnt >= 50) { const avg = acc / cnt; slow = avg > 1 / 42 ? slow + 1 : 0; if (slow > 1 && ratio > .8 && !manual) { ratio = max(.8, ratio * .85); slow = 0; size(); } acc = cnt = 0; } } if (!manual) frame(clamp(raw, .001, .05)); }
  let manual = false; fresh(); addEventListener('resize', size); size(); await renderer.compileAsync(scene, camera); frame(.016); document.querySelector('#bar i').style.width = '100%';
  show('load', 0); show('title', 1); if (best) { $('best').hidden = false; $('best').textContent = `Your best blade: ${best} out of 100.`; } requestAnimationFrame(n => { last = n; loop(n); });
  window.forge = { get bar() { return bar; }, set bar(v) { bar = v; }, set step(v) { step = v; labels(); }, set manual(v) { manual = v; }, frame, renderer, R, camera, under, project(s, z) { const v = roll.localToWorld(V(s * MM, 0, z * MM)); v.y = TOP + restY * 2; v.project(camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; }, get state() { return { state, place, step, turn, tool, push, travel, ratio, m, t }; }, refresh() { m = bar.measure(); steel.shape(bar, true); steel.heat(bar); paintMap(); } };
}
