import * as THREE from 'three';
import { COURSES, buildTrack } from './track.js';
import { Car, CARS, Score, Rival, touch, clamp, lerp, wrap } from './drive.js';
import { Screen, Rain, Puffs, Marks, fogU, glowTex } from './render.js';
import { buildWorld, envMap, THEMES } from './world.js';
import { buildCar, poseCar, PAINTS } from './car.js';
import { Hud, comma, clock } from './hud.js';
import { Sound, songNames } from './audio.js';
import { read, pad, rumble, touchIn } from './input.js';
import { touch as fingers, setupTouch } from './touch.js';

const $ = i => document.getElementById(i), KEY = 'hako-drift';
const S = { mode: 0, course: 0, car: 0, paint: 0, view: 0, pic: 0, safe: 2, res: 0, scan: 0, bright: 1, music: 3, fx: 4, buzz: 1, song: 0, best: {} };
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY)) || {}); } catch { }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { } };
const MODES = [['drift', 'Drift score', 'Two minutes. Slide for points'], ['race', 'Race', 'Laps against five rivals'], ['cruise', 'Night drive', 'No clock. Weave through traffic']];
const PIC = ['Normal', 'Fix squish'], SAFE = [0, 20, 34, 48], SAFEN = ['None', 'Small', 'Medium', 'Large'];

const screen = new Screen($('c')), hud = new Hud($('h')), sound = new Sound(), scene = new THREE.Scene(), rain = new Rain(), puffs = new Puffs(glowTex()), marks = new Marks();
const lamp = new THREE.PointLight(0xffb878, 60, 26, 1.8), rim = new THREE.DirectionalLight(0x8fa8ff, .5); rim.position.set(-3, 6, -8); scene.add(rain.mesh, puffs.mesh, marks.mesh, lamp, rim, new THREE.HemisphereLight(0x8a7cc0, 0x20141c, .7));
let T, world, st = 'title', sel = 0, back = 'title', t0 = 0, now = 0, fade = 1, G = null, show, showId = '';

let lines = 640, slow = 0, isTouch = false;   // phones draw finer than a CRT needs, and drop back if they can't keep up
setupTouch($('pad')); touchIn.get = () => fingers;
function resize() {
  const W = innerWidth, H = innerHeight, retro = !!S.res; isTouch = pad.last === 'touch'; hud.touch = isTouch; hud.s = isTouch ? 2 : 1; document.body.classList.toggle('touch', isTouch); document.body.classList.toggle('tall', H > W);
  if (isTouch) {
    const a = clamp(W / H, 1.2, 2.2), bw = Math.min(W, H * a), bh = bw / a, h = retro ? 240 : lines; hud.compact = H <= W; hud.m = 18; hud.W = Math.round(240 * a) * 2; $('box').style.cssText = `width:${bw}px;height:${bh}px;margin-top:${H > W ? Math.max(0, (H - bh - 320) / 3) : (H - bh) / 2}px`;
    screen.size(Math.round(h * a / 2) * 2, h, a, retro); $('c').style.imageRendering = retro ? 'pixelated' : 'auto'; screen.out.uniforms.scan.value = S.scan; screen.out.uniforms.lift.value = [.85, 1.15, 1.5][S.bright]; return;
  }
  hud.compact = false; let asp = W / H; if (S.pic === 1) asp = 4 / 3;   // squeezed signal: draw 4:3, let the TV undo the stretch
  asp = clamp(asp, 1.2, 1.9); const boxed = S.pic === 1 ? W / H : clamp(W / H, 1.2, 1.9), bw = Math.min(W, H * boxed), bh = bw / boxed; $('box').style.cssText = `width:${bw}px;height:${bh}px;margin-top:${(H - bh) / 2}px`;
  const h = retro ? 240 : 480; hud.W = Math.round(480 * asp / 2) * 2; screen.size(Math.round(h * asp / 2) * 2, h, asp, retro); $('c').style.imageRendering = retro ? 'pixelated' : 'auto'; hud.m = SAFE[S.safe] + 8; screen.out.uniforms.scan.value = S.scan; screen.out.uniforms.lift.value = [.85, 1.15, 1.5][S.bright];
}
addEventListener('resize', resize);

function loadCourse(i) {
  const def = COURSES[i]; if (T?.def === def) return; if (world) { scene.remove(world.group); world.dispose(); }
  T = buildTrack(def); world = buildWorld(T); scene.add(world.group); scene.environment?.dispose(); scene.environment = envMap(screen.r, world.theme); scene.environmentIntensity = .85; lamp.color.set(world.theme.lamp); marks.clear();
}
function drop(m) { if (!m) return; scene.remove(m); m.traverse(o => { if (o.isMesh && o.geometry.type === 'BufferGeometry') o.geometry.dispose(); }); }
function showroom() {
  const id = `${S.car}/${S.course}`; if (id !== showId) { drop(show); show = buildCar(CARS[S.car].id, PAINTS[S.paint][1]); scene.add(show); showId = id; const p = T.at(T.start + 10, -1.5); show.userData.at = { x: p.x, y: p.y, z: p.z, heading: p.h + .5, sl: 0, v: 0, slip: 0, wheel: .4 }; } show.userData.paintM.color.set(PAINTS[S.paint][1]); show.visible = true;
}

function start() {
  stop(); const mode = MODES[S.mode][0], def = COURSES[S.course], spec = CARS[S.car]; if (show) show.visible = false;
  const n = mode === 'race' ? 5 : 0, slot = k => [T.start - 6 - k * 6.5, (k % 2 ? 1 : -1) * T.half * .32], car = new Car(T, spec, ...slot(n)); car.mesh = buildCar(spec.id, PAINTS[S.paint][1]); scene.add(car.mesh); car.travel = -(6 + n * 6.5);
  G = { mode, def, car, sc: new Score(), others: [], time: 0, count: 3.6, lapT: 0, lap: 1, laps: def.laps, left: 120, laps_: [], passes: 0, big: '', bigT: 0, note: '', noteT: 0, camA: car.angle, camK: 0, shake: 0, wrong: 0, end: 0, top: 0, best: S.best[`${mode}/${def.id}`] };
  for (let k = 0; k < n; k++) { const [s, d] = slot(k), c = CARS[(S.car + 1 + k) % 3], r = new Rival(T, s, d, { skill: .96 - k * .05, travel: -(6 + k * 6.5), lane: d }); r.mesh = buildCar(c.id, PAINTS[(S.paint + 1 + k) % PAINTS.length][1]); r.rgb = PAINTS[(S.paint + 1 + k) % PAINTS.length][1]; scene.add(r.mesh); G.others.push(r); }
  if (mode === 'cruise') for (let k = 0; k < 9; k++) { const s = T.start + 90 + k * (T.len - 120) / 9, taxi = k % 3 < 2, r = new Rival(T, s % T.len, (k % 2 ? 1 : -1) * T.half * .42, { traffic: true, cruise: 14 + k % 4 * 2.2, v: 14, seen: 0 }); r.mesh = buildCar('five', taxi ? [0xe8b010, 0x0d6a3a][k & 1] : 0xd8d8d2, { taxi: true }); scene.add(r.mesh); G.others.push(r); }
  marks.clear(); st = 'go'; sound.setSong(S.song); say(songNames[S.song]);
}
function stop() { if (!G) return; drop(G.car.mesh); for (const r of G.others) drop(r.mesh); G = null; sound.engine({ rpm: 0, gas: 0, slip: 0, v: 0, rain: 1, scrape: 0, run: false }); }
const say = (t, d = 2) => { if (G) { G.note = t; G.noteT = d; } }, big = (t, d = .8) => { G.big = t; G.bigT = d; };

function finish() {
  const { mode, def, sc, car } = G, key = `${mode}/${def.id}`; if (sc.chain) { sc.total += Math.round(sc.chain * sc.mult); sc.chain = 0; } let r; const old = S.best[key];
  if (mode === 'race') { const pos = place(), rec = !old || G.time < old; if (rec) S.best[key] = G.time; const lb = Math.min(...G.laps_), lk = 'lap/' + def.id; if (!S.best[lk] || lb < S.best[lk]) S.best[lk] = lb; r = { head: pos === 1 ? 'You win' : 'Finished', rank: ['S', 'A', 'B', 'C', 'D', 'E'][pos - 1], record: rec, lines: [['Place', `${pos} of 6`, 1], ['Time', clock(G.time)], ['Best lap', clock(lb)], ['Drift', comma(sc.total)], ['Record', clock(S.best[key])]] }; }
  else { const rec = !old || sc.total > old, v = sc.total; if (rec) S.best[key] = v; r = { head: "Time's up", rank: v > 100000 ? 'S' : v > 60000 ? 'A' : v > 30000 ? 'B' : v > 12000 ? 'C' : 'D', record: rec && v > 0, lines: [['Score', comma(v), 1], ['Best slide', comma(sc.best)], ['Top speed', Math.round(G.top * 3.6) + ' km/h'], ['Record', comma(S.best[key])]] }; }
  save(); G.res = r; st = 'result'; t0 = 0; sound.play('lap');
}
const place = () => 1 + G.others.filter(r => !r.traffic && (r.fin || r.travel) > G.car.travel).length;

// --- one step of play
const DT = 1 / 120;
function tick(inp) {
  const { car, sc, others } = G, counting = G.count > 0; if (counting) { const a = Math.ceil(G.count); G.count -= DT; const b = Math.ceil(G.count); if (a !== b) { if (b > 0) { big(b); sound.play('count'); } else { big('Go', 1); sound.play('go'); if (inp.gas > .5) car.v = 5; } } car.rpm += ((inp.gas > .1 ? .82 + Math.random() * .12 : .16) - car.rpm) * DT * 9; }
  else {
    const auto = st === 'result' ? robot(car) : inp; car.events.length = 0; car.step(DT, auto, true); if (st === 'go') { G.time += DT; G.lapT += DT; }
    let lead = car.travel; for (const r of others) { r.step(DT, [...others, car], lead); const h = touch(car, r); if (h > 0) { G.hitT = (G.hitT || 0); if (now - G.hitT > 250) { G.hitT = now; sound.play(h > 6 ? 'crash' : 'tap', .6); rumble(.5, .5, 120, now); } G.shake = Math.max(G.shake, Math.min(.5, h * .05)); car.place(DT); }
      if (r.traffic) { let g = r.s - car.s; if (g > T.len / 2) g -= T.len; if (g < -T.len / 2) g += T.len; if (r.gap > 0 && g <= 0 && car.v - r.v > 9 && Math.abs(r.d - car.d) < 3.6 && now - (G.hitT || 0) > 600) { G.passes++; sc.near = 0; sc.say('Near miss', 500); sc.wait = 1.25; car.nitro = Math.min(1, car.nitro + .08); sound.play('switch'); } r.gap = g; } }
    if (st === 'go') {
      const tot = sc.total; sc.step(DT, car); if (sc.total > tot) { sound.play(sc.total - tot > 1000 ? 'bank' : 'ok'); }
      const L = 1 + Math.floor(Math.max(0, car.travel) / T.len); if (L > G.lap) { G.laps_.push(G.lapT); if (G.mode === 'race' && L > G.laps) { G.lap = G.laps; finish(); return; } G.lap = L; sound.play('lap'); say(G.mode === 'race' && L === G.laps ? 'Final lap' : `Lap ${clock(G.lapT)}`, 2.4); G.lapT = 0; }
      if (G.mode === 'drift') { const a = Math.ceil(G.left); G.left -= DT; if (a <= 11 && Math.ceil(G.left) !== a && G.left > 0) sound.play('count'); if (G.left <= 0) { G.left = 0; finish(); return; } }
      G.wrong = Math.cos(car.angle - T.h[car.i]) * car.v < -4 ? G.wrong + DT : 0; G.top = Math.max(G.top, car.v);
    }
    for (const e of car.events) { if (e === 'crash') { sound.play('crash', car.hit); G.shake = .3 + car.hit; rumble(1, .7, 300, now, 1); spark(car, 26); } else if (e === 'tap' && now - (G.tapT || 0) > 180) { G.tapT = now; sound.play('tap'); rumble(.3, .5, 90, now); spark(car, 8); } else if (e === 'gear') { sound.play('gear'); G.flame = .12; rumble(.15, .1, 60, now); } else if (e === 'switch') sound.play('switch'); }
    if (car.boost && !G.wasB) sound.play('nitro'); G.wasB = car.boost;
  }
  effects(car, inp); G.bigT -= DT; G.noteT -= DT; G.shake *= Math.exp(-DT * 5);
}
function robot(c) { const a = T.at(c.s + 6 + c.v * .5), e = wrap(Math.atan2(a.x - c.x, a.z - c.z) - c.angle), vm = T.vmax[(c.i + 2) % T.N] * .8, k = Math.abs(T.at(c.s + c.v * .35).k); return { steer: clamp(-e * (c.drifting ? 5 : 3.2), -1, 1), gas: c.v < vm ? 1 : 0, brake: c.v > vm + 2 ? .8 : 0, hand: k > .011 && !c.drifting, nitro: false }; }
let rgb = new THREE.Color(), sprayT = 0;
function neonAt(s) { const n = world.theme.neon; return rgb.set(n[Math.floor(s / 42) % n.length]); }
function spark(c, n) { const h = c.track.h[c.i], q = c.wall || 1, x = c.x - Math.cos(h) * q * .9, z = c.z + Math.sin(h) * q * .9; for (let i = 0; i < n; i++) puffs.add(x, c.y + .3 + Math.random() * .5, z, Math.sin(c.angle) * c.v * .6 + (Math.random() - .5) * 9, 2 + Math.random() * 5, Math.cos(c.angle) * c.v * .6 + (Math.random() - .5) * 9, { life: .3 + Math.random() * .5, s0: .09, s1: .03, c: [5, 2.6, .8], g: 14, drag: .6 }); }
function effects(car, inp) {
  const hd = car.heading, fx = Math.sin(hd), fz = Math.cos(hd), rx = -fz, rz = fx, sp = Math.abs(car.v), slide = Math.abs(car.slip) > .17 && car.drifting, dry = T.inTunnel(car.s);
  const bx = car.x - fx * 1.3, bz = car.z - fz * 1.3, launch = G.count <= 0 && sp < 9 && inp.gas > .8; for (const q of [-1, 1]) marks.put(q, slide || launch, bx + rx * q * .72, car.y, bz + rz * q * .72, rx, rz);
  if ((sprayT += DT) > 1 / 60) { sprayT = 0; const n = neonAt(car.s), a = Math.min(1, sp / 40) * (slide ? 1 : .3) + (launch ? .5 : 0); if (a > .06) for (const q of [-1, 1]) if (Math.random() < a * 1.6) { const k = slide ? .11 : .07; puffs.add(bx + rx * q * .7, car.y + .18, bz + rz * q * .7, Math.sin(car.angle) * car.v * .38 + (Math.random() - .5) * 3, .9 + Math.random() * 1.7 * a, Math.cos(car.angle) * car.v * .38 + (Math.random() - .5) * 3, { life: slide ? .75 + Math.random() * .5 : .35, s0: .25, s1: slide ? 1.9 : 1, c: [(n.r * .7 + .3) * k, (n.g * .7 + .3) * k, (n.b * .7 + .36) * k], drag: 1.7, g: .4, solid: slide ? .08 : .03 }); }
    if (car.scrape > .2) spark(car, 1); }
  G.flame = Math.max(0, (G.flame || 0) - DT); if (G.flame > 0 || car.boost) for (const q of [.42, .56]) if (Math.random() < .5) puffs.add(car.x - fx * 2.4 + rx * -q, car.y + .27, car.z - fz * 2.4 + rz * -q, Math.sin(car.angle) * car.v - fx * 4, 0, Math.cos(car.angle) * car.v - fz * 4, { life: .09, s0: .22, s1: .06, c: car.boost ? [.7, 2, 6] : [6, 2.6, .6], drag: 0 });
  if (slide) rumble(.12 + Math.abs(car.slip) * .25, .3, 100, now); if (car.scrape > .1) rumble(.4, .7, 90, now);
}

// --- camera
const camV = new THREE.Vector3(), prev = new THREE.Vector3(), tgt = new THREE.Vector3(); let fov = 62;
function camera(dt, inp) {
  const c = screen.cam; prev.copy(c.position);
  if (!G || !['go', 'result', 'pause'].includes(st)) { const a = show.userData.at, t = now / 1000, title = st === 'title', ang = a.heading + Math.PI * .8 + Math.sin(t * .16) * .75 + (title ? 0 : 0), r = title ? 5.6 : 5.9; c.position.set(a.x + Math.sin(ang) * r, a.y + 1.05 + Math.sin(t * .23) * .3, a.z + Math.cos(ang) * r); tgt.set(a.x, a.y + (title ? 1.05 : .75), a.z); if (!title) { const e = ang + Math.PI / 2; tgt.x -= Math.sin(e) * -1.35; tgt.z -= Math.cos(e) * -1.35; } c.up.set(0, 1, 0); c.lookAt(tgt); fov = 52; }
  else {
    const car = G.car, view = st === 'result' ? 3 : S.view, bk = inp.look; G.camA += wrap(car.angle + car.slip * .32 - G.camA) * Math.min(1, dt * 7.5); const pull = car.boost ? 1 : 0; G.camK += (pull - G.camK) * Math.min(1, dt * 3); const a = G.camA + (bk ? Math.PI : 0), sh = G.shake + (car.v > 50 ? .02 : 0) + G.camK * .035, j = () => (Math.random() - .5) * sh * .5;
    if (view === 3) { const t = now / 1000 * .35; c.position.set(car.x + Math.sin(t) * 6.5, car.y + 1.6, car.z + Math.cos(t) * 6.5); tgt.set(car.x, car.y + .7, car.z); }
    else if (view === 2) { const h = car.angle + car.slip * .75 + (bk ? Math.PI : 0); c.position.set(car.x + Math.sin(h) * 1.25, car.y + 1.14 + j(), car.z + Math.cos(h) * .9); tgt.set(car.x + Math.sin(h) * 12, car.y + 1 + car.sl * 12 * Math.cos(car.slip), car.z + Math.cos(h) * 12); }
    else { const d = (view ? 7.6 : 5.7) + G.camK * .7 + clamp(car.v / 62, 0, 1) * .8, y = view ? 2.75 : 1.95; const p = T.at(car.s - d * Math.cos(a - T.h[car.i])); c.position.set(car.x - Math.sin(a) * d + j(), Math.max(car.y - car.sl * d * .75, p.y) + y + j(), car.z - Math.cos(a) * d + j()); const q = T.find(c.position.x, c.position.z, car.i), lim = T.half - .5; if (Math.abs(q.d) > lim) { const e = T.at(q.s, Math.sign(q.d) * lim); c.position.x = e.x; c.position.z = e.z; } tgt.set(car.x + Math.sin(a) * 6, car.y + .95 + car.sl * 6 * (bk ? -1 : 1), car.z + Math.cos(a) * 6); }
    c.up.set(0, 1, 0); c.lookAt(tgt); if (view < 3) c.rotateZ(clamp((car.turn || 0) * .025, -.04, .04)); fov += ((view === 2 ? 72 : 60) + clamp(car.v / 62, 0, 1.2) * 15 + G.camK * 9 - fov) * Math.min(1, dt * 5); if (view === 3) fov = 50;
  }
  c.fov = fov; c.updateProjectionMatrix(); c.updateMatrixWorld(); if (dt > 0) camV.subVectors(c.position, prev).divideScalar(dt).clampLength(0, 80); world.sky.position.copy(c.position);
}

// --- menus
const adj = (k, n, d) => { S[k] = (S[k] + d + n) % n; };
const rowsFor = {
  menu: () => [{ label: 'Mode', val: MODES[S.mode][1], f: d => adj('mode', 3, d), side: MODES[S.mode][2] }, { label: 'Course', val: COURSES[S.course].name, f: d => { adj('course', 3, d); fade = 1; loadCourse(S.course); showId = ''; }, side: COURSES[S.course].note }, { label: 'Car', val: CARS[S.car].name, f: d => adj('car', 3, d), side: CARS[S.car].note }, { label: 'Paint', val: PAINTS[S.paint][0], f: d => adj('paint', PAINTS.length, d), swatch: PAINTS[S.paint][1] }, { label: 'Start engine', go: () => { fade = 1; start(); }, side: bestLine() }, { label: 'How to drift', go: () => { back = st; st = 'help'; } }, { label: isTouch ? 'Settings' : 'TV setup', go: () => { back = st; st = 'tv'; sel = 0; } }],
  tv: () => [...(isTouch ? [] : [{ label: 'Picture', val: PIC[S.pic], f: d => adj('pic', 2, d) }, { label: 'Edges', val: SAFEN[S.safe], f: d => adj('safe', 4, d) }]), { label: 'Look', val: S.res ? '1998' : 'Smooth', f: d => adj('res', 2, d) }, { label: 'Lines', val: S.scan ? 'On' : 'Off', f: d => adj('scan', 2, d) }, { label: 'Bright', val: ['Low', 'Medium', 'High'][S.bright], f: d => adj('bright', 3, d) }, { label: 'Music', val: S.music ? `${S.music} of 5` : 'Off', f: d => adj('music', 6, d) }, { label: 'Effects', val: S.fx ? `${S.fx} of 5` : 'Off', f: d => adj('fx', 6, d) }, { label: 'Song', val: songNames[S.song], f: d => { adj('song', songNames.length, d); sound.setSong(S.song); } }, ...(isTouch ? [] : [{ label: 'Rumble', val: S.buzz ? 'On' : 'Off', f: d => adj('buzz', 2, d) }])],
  pause: () => [{ label: 'Keep driving', go: () => { st = 'go'; } }, { label: 'Restart', go: () => { fade = 1; start(); } }, { label: 'Camera', val: ['Close', 'Far', 'Bonnet'][S.view], f: d => adj('view', 3, d) }, { label: 'How to drift', go: () => { back = 'pause'; st = 'help'; } }, { label: isTouch ? 'Settings' : 'TV setup', go: () => { back = 'pause'; st = 'tv'; sel = 0; } }, { label: 'Quit to menu', go: () => { fade = 1; stop(); st = 'menu'; sel = 4; } }],
};
function bestLine() { const m = MODES[S.mode][0], b = S.best[`${m}/${COURSES[S.course].id}`]; return !b || m === 'cruise' ? '' : 'Record ' + (m === 'race' ? clock(b) : comma(b)); }
function apply() { pad.rumble = !!S.buzz; sound.levels({ music: S.music / 5, fx: S.fx / 5 }); resize(); }
// A tap on the picture picks the row or button drawn there. Tapping a setting steps it on; its left arrow steps it back.
function tapped(p) {
  if (!fingers.taps.length) return; const box = $('box').getBoundingClientRect(), k = 480 / box.height; for (const [cx, cy] of fingers.taps) { const x = (cx - box.left) * k, y = (cy - box.top) * k, h = (hud.hits || []).findLast(h => x >= h.x && x <= h.x + h.w && y >= h.y && y < h.y + h.h); if (!h) continue; if (h.press) p.add(h.press); else { sel = h.row; const r = rowsFor[st]?.()[sel]; p.add(r?.f && x < hud.m + 100 ? 'left' : 'ok'); } } fingers.taps.length = 0;
}
function ui(p) {
  if (p.has('music')) { S.song = (S.song + 1) % songNames.length; say(sound.setSong(S.song)); save(); }
  if (st === 'title') { if (p.has('ok') || p.has('pause') && pad.on) { sound.play('ok'); st = 'menu'; sel = 4; } return; }
  if (st === 'go') { if (p.has('cam')) S.view = (S.view + 1) % 3; if (p.has('pause')) { st = 'pause'; sel = 0; sound.play('back'); sound.engine({ rpm: 0, gas: 0, slip: 0, v: 0, rain: 1, scrape: 0, run: false }); } return; }
  if (st === 'result') { if (t0 < .8) return; if (p.has('ok')) { fade = 1; start(); } else if (p.has('back') || p.has('pause')) { fade = 1; stop(); st = 'menu'; sel = 4; } return; }
  const out = p.has('back') || p.has('pause'); if (st === 'help') { if (out || p.has('ok')) { sound.play('back'); st = back; } return; }
  const rows = rowsFor[st](); if (p.has('up')) { sel = (sel + rows.length - 1) % rows.length; sound.play('move'); } if (p.has('down')) { sel = (sel + 1) % rows.length; sound.play('move'); }
  const r = rows[sel], d = (p.has('right') ? 1 : 0) - (p.has('left') ? 1 : 0); if (r.f && (d || p.has('ok'))) { r.f(d || 1); sound.play('move'); apply(); save(); } else if (r.go && p.has('ok')) { sound.play('ok'); r.go(); return; }
  if (out) { sound.play('back'); if (st === 'tv') { st = back; sel = 0; } else if (st === 'pause') st = 'go'; else st = 'title'; }
}

let last = 0, acc = 0; const nrm = new THREE.Vector3(), at = new THREE.Vector3(), carH = new THREE.Vector2();
function frame(ms, fixed, fake) {
  const dt = fixed ?? Math.min(.05, (ms - last) / 1000 || 0); last = ms; now = fixed ? now + dt * 1000 : ms; t0 += dt; fogU.time.value = now / 1000 % 600; const inp = Object.assign(read(now), fake); if ((pad.last === 'touch') !== isTouch) resize(); tapped(inp.press); ui(inp.press); const driving = isTouch && st === 'go'; if ($('pad').hidden === driving) { $('pad').hidden = !driving; fingers.release(); }
  if (!G) showroom(); else if (show) show.visible = false;
  if (G && (st === 'go' || st === 'result')) { acc += dt; while (acc >= DT && G) { acc -= DT; tick(inp); } puffs.step(dt); }
  const live = st === 'go' || st === 'result';
  if (G) { const c = G.car, br = inp.brake > .1 || inp.hand; poseCar(c.mesh, { x: c.x, y: c.y, z: c.z, heading: c.heading, slip: c.slip, sl: c.sl, v: live ? c.v : 0, wheel: c.drifting ? clamp(-c.slip * .9 - c.steer * .2, -.6, .6) : -c.steer * .4, roll: clamp(-(c.turn || 0) * c.v * .0032, -.09, .09), pitch: clamp((inp.brake - inp.gas * .5) * .03, -.03, .04), shake: Math.random() * .004 }, dt, br); for (const r of G.others) { poseCar(r.mesh, { ...r, x: r.x, y: r.y, z: r.z, v: live ? r.v : 0, roll: 0, wheel: 0 }, dt, false); } }
  else poseCar(show, show.userData.at, 0, false);
  const f = G ? G.car : show.userData.at; camera(dt, inp); const tn = G ? T.inTunnel(G.car.s) : 0; rain.step(dt, camV, tn ? 0 : 1);
  // the nearest street lamp lights the car as it sweeps past
  const gap = world.lampGap, sNow = G ? G.car.s : T.start, li = Math.round(sNow / gap), lp = T.at(li * gap, (li & 1 ? 1 : -1) * (T.half - 1.5)); lamp.position.set(lp.x, lp.y + 6.2, lp.z); lamp.intensity = tn ? 0 : 130;
  const R = world.road.uniforms, hd = f.heading, sl = G ? G.car.sl : T.at(T.start + 10).sl, hh = T.h[G ? G.car.i : T.near(f.x, f.z)[1]]; R.car.value.set(f.x, f.y, f.z, 0); R.carH.value.set(Math.sin(hd), Math.cos(hd)); R.under.value.set(world.theme.under).multiplyScalar(1.1); R.brake.value = G && (inp.brake > .1 || inp.hand) ? 1 : 0;
  nrm.set(-Math.sin(hh) * sl, 1, -Math.cos(hh) * sl).normalize(); at.set(f.x, f.y, f.z); marks.mesh.visible = !!G;
  fade = Math.max(0, fade - dt * 2.2); const o = screen.out.uniforms; o.fast.value = G && live ? clamp((G.car.v - 42) / 40, 0, .5) + G.camK * .6 : 0; o.flash.value = -fade;
  screen.mirror(scene, world.road, at, nrm); screen.draw(scene);
  hud.begin(hud.W); const pd = pad.last === 'pad'; if (st === 'title') hud.title(now / 1000, pad, sound.ready);
  else if (st === 'help') hud.help(pad.on); else if (st === 'tv') hud.calibrate(rowsFor.tv(), sel, pd); else if (st === 'menu' || st === 'pause') { const r = rowsFor[st](); hud.menu(st === 'menu' ? 'Tonight' : 'Paused', r, sel, pd, r[sel].side); }
  else if (st === 'result') hud.result(G.res, t0, pd);
  else { hud.race({ T, mode: G.mode, sc: G.sc, car: G.car, dots: [...G.others, { x: G.car.x, z: G.car.z, me: 1 }], pos: G.mode === 'race' ? place() : 0, lap: G.lap, laps: G.laps, time: G.time, left: G.left, best: G.best, passes: G.passes, big: G.bigT > 0 ? String(G.big) : '', bigK: 1 + Math.max(0, G.bigT - .6), note: G.noteT > 0 ? G.note : '', noteT: G.noteT, wrong: G.wrong > .8 }); }
  if (G && st === 'go') { const c = G.car; sound.engine({ run: true, rpm: c.rpm, gas: inp.gas, slip: c.slip, drift: c.drifting, v: Math.abs(c.v), rain: tn ? .1 : 1, scrape: c.scrape, boost: c.boost, pitch: [1, 1.12, .92][S.car] }); }
}
addEventListener('keydown', e => { sound.wake(); if (e.code === 'KeyF' && !e.metaKey && !e.ctrlKey) document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => { }); });
for (const e of ['pointerdown', 'pointerup', 'touchend', 'click']) addEventListener(e, () => sound.wake()); document.addEventListener('visibilitychange', () => { if (document.hidden && st === 'go') { st = 'pause'; sel = 0; } });
let moved; addEventListener('mousemove', () => { document.body.style.cursor = 'default'; clearTimeout(moved); moved = setTimeout(() => document.body.style.cursor = 'none', 1500); });

(async () => {
  try { await Promise.all([...document.fonts].map(f => f.load())); } catch { }
  loadCourse(S.course); apply(); $('load')?.remove();
  window.hako = { frame, S, get G() { return G; }, get T() { return T; }, set(s, i = 0) { st = s; sel = i; }, get st() { return st; }, start, loadCourse, robot, apply, run(sec) { for (let i = 0; i < sec * 120 && G; i++) tick(robot(G.car)); } };
  if (location.hash === '#test') return; const loop = ms => { sound.ctx && navigator.userActivation?.hasBeenActive && !sound.ready && sound.wake(); try { const d = ms - last; if (isTouch && lines > 480 && st === 'go' && d < 200 && (slow = slow * .98 + (d > 21 ? .02 : 0)) > .6) { lines = 480; resize(); } frame(ms); } finally { requestAnimationFrame(loop); } }; requestAnimationFrame(loop);
})();
