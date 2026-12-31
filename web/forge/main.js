// First Heat: the working day. rules.js has the customers and the money, steel.js moves the metal, smithy.js and stations.js draw it.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Steel, DESIGNS, N, M, TANG, HELD, COLD, WORK, READY, BURN } from './steel.js';
import { loadFiles, makeSmithy, TOP, MM } from './smithy.js';
import { HANDLES, TARGETS, AT } from './stations.js';
import { CAST, UPGRADES, cost, slots, known, plan, patience, price, timing, worth } from './rules.js';
import { Sound } from './audio.js';
const $ = id => document.getElementById(id), { min, max, abs, sin, cos, PI, random, round } = Math, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => { t = clamp(t); return t * t * (3 - 2 * t); }, pick = a => a[random() * a.length | 0], avg = a => a.reduce((s, v) => s + v, 0) / max(1, a.length);
const V = (x, y, z) => new THREE.Vector3(x, y, z), Q = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = { get(k) { try { return localStorage.getItem('firstheat.' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('firstheat.' + k, v); } catch { /* private window */ } } };

const PATH = ['fire', 'anvil', 'quench', 'temper', 'grind', 'handle', 'test'];
const TASKS = { counter: ['At the counter', 'Tap an order to start.'], fire: ['Heating', 'Steel heats by itself. Hold to pump and hurry it, but do not let it burn.'], quench: ['Quench', 'Tap when the glow drops to cherry red.'], temper: ['Temper', 'Tap at bronze. It keeps cooking while you see to another order.'], grind: ['Grind', 'Hold, and drag the blade across the wheel.'], handle: ['Handle', 'Tap the one on the order.'], test: ['Test the edge', 'Tap when the marker is in the middle.'] };
const HOW = ['Hold on the ring to raise the hammer. Let go when the rings meet.', 'Follow the ring. A steady run of perfect blows hits harder.', 'Now the edge. Keep it hot.'];

export async function boot() {
  const files = await loadFiles(p => { document.querySelector('#bar i').style.width = p * 92 + '%'; }), canvas = $('view');
  document.documentElement.style.setProperty('--people', `url(${URL.createObjectURL(new Blob([files.data['customers.webp']], { type: 'image/webp' }))})`);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.22;
  const R = await makeSmithy(renderer, files), { scene, rigs, hammer, head, sparks, smoke, st, shop, aim, sun, ember } = R, camera = new THREE.PerspectiveCamera(50, 1, .02, 14), snd = new Sound(); snd.load(files.audio); snd.on = store.get('sound') !== 'off';
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), composer = new EffectComposer(renderer, target), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .42, .55, 1.15); composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new OutputPass());

  let save = { gold: 0, day: 1, up: {}, known: ['knife'], stars: {}, made: 0 }; try { const s = JSON.parse(store.get('save')); if (s?.known) save = { ...save, ...s }; } catch { /* start fresh */ } save.up = { hammer: 0, bellows: 0, oil: 0, stone: 0, slot: 0, bench: 0, ...save.up }; save.stars ||= {}; const keep = () => store.set('save', JSON.stringify(save));
  // The day: orders on the board, pieces in work, and the piece in hand (cur)
  let soon = null, state = 'title', day = null, tomorrow = null, orders = [], cur = null, uid = 0, t = 0, clock = 0, hint = 0;
  // The hands
  let turn = 0, rollA = 0, press = null, swing = null, spot = null, lastS = -99, combo = 0, meter = null, act = null, spin = 0, wait = 0, after = null, restY = .004;
  let shake = 0, stop = 0, level = .36, pumpT = 0, heatT = 0, sayT = 0, boardT = 0;
  const place = () => cur ? cur.stage : 'counter', bar = () => cur.bar, busy = () => wait > 0 || !!act || !!swing;

  // ---- Layout and cameras. The bar always fits the width of the screen.
  let W = 1, H = 1, ratio = min(devicePixelRatio || 1, 2); const cam = { p: V(0, 1.6, 1.4), q: V(0, .7, -1), f: 50 };
  function size() { W = innerWidth; H = innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); composer.setPixelRatio(ratio); composer.setSize(W, H); bloom.resolution.set(W / 2, H / 2); camera.aspect = W / H; }
  const slotX = p => .1 + (slots(save) === 3 ? [0, -.19, .19] : [-.10, .10])[p.slot];
  function view(kind) {
    const a = W / H, wide = clamp((a - .5) / 1.2), fit = (w, f) => w / (2 * Math.tan(f * PI / 360) * a), L = cur ? bar().length : 190;
    if (kind === 'anvil') { const f = mix(52, 40, wide), d = max(fit(a < 1 ? .098 + L * MM : .5, f), .46), e = turn & 1 ? .58 : .78; return { p: V(.012 - .1 * d, TOP + sin(e) * d, cos(e) * d), q: V(.004, TOP + mix(.052, 0, wide), -.02), f }; }
    if (kind === 'fire') { const f = mix(56, 42, wide), d = max(.98, fit(slots(save) === 3 ? .60 : .50, f)); return { p: V(.1 + .06 * d, .83 + .66 * d, -1.86 + .86 * d), q: V(.1, .86, -1.80), f }; }
    if (kind === 'temper') { const x = slotX(cur), f = mix(50, 40, wide), d = max(.52, fit(.24, f)); return { p: V(x + .1 * d, .86 + .78 * d, -1.74 + .62 * d), q: V(x, .85, -1.74), f }; }
    if (kind === 'quench') { const f = mix(52, 42, wide), d = max(.95, fit(.46, f)); return { p: AT.quench.clone().add(V(.16, .74 + .34 * d, .9 * d)), q: AT.quench.clone().add(V(0, mix(.68, .68, wide), 0)), f }; }
    if (kind === 'grind') { const f = mix(52, 40, wide), d = max(.74, fit(.36, f)); return { p: AT.grind.clone().add(V(-.16 * d, .84 + .62 * d, .18 + .72 * d)), q: AT.grind.clone().add(V(0, mix(.84, .84, wide), .12)), f }; }
    if (kind === 'handle') { const f = 42, w = bar().design.axe ? 330 : L + (bar().design.both ? 108 : 75), d = max(.46, fit(w * MM * 1.16, f)); return { p: V(0, TOP + .30 + d * .22, .2 + d * .98), q: V(0, TOP + mix(.27, .29, wide), .2), f }; }
    if (kind === 'test') { const f = mix(48, 38, wide), d = max(.70, fit(.33, f)); return { p: V(.20 * d, TOP + .10 + .42 * d, .90 * d), q: V(0, TOP + .10, 0), f }; }
    if (kind === 'counter') { const f = mix(62, 46, wide), d = clamp(fit(1.36, f), 1.9, 2.35); return { p: V(mix(.0, .12, wide), 1.52, 1.3 - d), q: V(0, mix(1.36, 1.38, wide), 1.3), f }; }
    const s = sin(t * .12) * .12; return { p: V(.55 + s, 1.42, 1.25 + (a < 1 ? .35 : 0)), q: V(a < 1 ? .02 : -.45, .92 - (a < 1 ? .18 : 0), -1.2), f: a < 1 ? 58 : 46 };
  }

  // ---- Where each piece is
  const away = Q(0, PI / 2, 0), down = Q(0, 0, -PI / 2), chopQ = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, -1), V(1, 0, 0), V(0, -1, 0))), tilt = new THREE.Quaternion(), X1 = V(1, 0, 0);
  function restHeight() { const b = bar(); let lo = 0; for (let i = 0; i < N; i += 2) { if (turn & 1) lo = max(lo, turn === 1 ? b.off[i] + b.width(i) : -b.off[i]); else lo = max(lo, b.th[i * M + 4] / 2, b.th[i * M + 11] / 2); } return lo * MM; }
  function pose(p) {
    const b = p.bar, L = b.length * MM, axe = b.design.axe, s = p.stage;
    if (s === 'handle') { tilt.setFromAxisAngle(X1, PI / 2.5 + sin(t * .9) * .35); return axe ? { p: V(-.03, TOP + .30, .06), q: Q(PI / 2 - .25, sin(t * .7) * .35, 0) } : { p: V(-L / 2 + .032, TOP + .30, .2), q: Q(0, sin(t * .7) * .17, 0).multiply(tilt) }; }
    if (s === 'fire') return { p: V(slotX(p), .83, -1.609), q: away.clone().multiply(Q(0, 0, -.05)) };
    if (s === 'temper') return { p: V(slotX(p), .876, -1.610), q: away.clone().multiply(Q(-.12, 0, -.05)) };
    if (s === 'quench') { const k = act?.kind === 'plunge' ? act.t : 0, d = k ? ease(k / .28) * (1 - ease((k - 1.05) / .4)) : 0; return { p: AT.quench.clone().add(V(0, mix(.535 + L + .055, .535 + .072, d) + (d ? sin(k * 14) * .006 : 0), 0)), q: down }; }
    if (s === 'grind') { const a = .62, r = st.WR + .0022 + (press ? 0 : .02); return { p: AT.grind.clone().add(V(-p.grindS * MM, .62 + cos(a) * r, sin(a) * r)), q: Q(a, 0, 0) }; }
    if (s === 'test') { let k = 0; if (act?.kind === 'chop') k = act.t < .09 ? (act.t / .09) ** 2 : act.t < .34 ? 1 : 1 - ease((act.t - .34) / .3); const u = 1 - k; tilt.setFromAxisAngle(X1, u * .85); if (axe) return { p: V(0, TOP + .05 + L - .004 + u * .16, u * .10), q: tilt.clone().multiply(down) }; const edge = (b.off[60] + b.width(60)) * MM; return { p: V(0, TOP + .05 + edge - .003 + u * .10, L * .62 + u * .05), q: tilt.clone().multiply(chopQ) }; }
    return { p: V(clamp(-b.length / 2 - 4, -166, -58) * MM, TOP + restY, turn & 1 ? 0 : -.004), q: Q(0, 0, 0) };
  }
  function posing(dt) {
    if (cur?.stage === 'anvil') restY += (restHeight() - restY) * min(1, dt * 16);
    for (const g of rigs) if (!orders.some(o => o.piece?.rig === g)) g.work.visible = false;
    for (const o of orders) { const p = o.piece; if (!p) continue; const { work, roll, tongs, ta, tb, grip } = p.rig, mine = p === cur; p.travel = min(1, p.travel + dt / .42); const to = pose(p), k = ease(p.travel);
      if (p.travel < 1 && p.from) { work.position.lerpVectors(p.from.p, to.p, k); work.position.y += sin(k * PI) * .12; work.quaternion.slerpQuaternions(p.from.q, to.q, k); } else { work.position.copy(to.p); work.quaternion.copy(to.q); }
      let a = 0; if (mine) { const goal = p.stage === 'anvil' ? turn * PI / 2 : 0; if (abs(goal - rollA) > PI) rollA += goal > rollA ? 2 * PI : -2 * PI; rollA += (goal - rollA) * min(1, dt * 19); if (abs(goal - rollA) < .002) rollA = goal; a = rollA; work.position.y += min(abs(goal - rollA), 1) * .02; } roll.rotation.x = tongs.rotation.x = a;
      const open = p.bar.th[8] * MM / 2 - .0052; ta.position.y = open; tb.position.y = -open; const late = PATH.indexOf(p.stage) > 4; tongs.visible = !late; grip.visible = late && !!p.handle; work.visible = state !== 'title' && (mine || p.stage === 'fire' || p.stage === 'temper'); p.rig.steel.tick(dt); }
  }
  const refresh = p => { p.bar.form(); p.rig.steel.shape(p.bar, true); p.rig.steel.heat(p.bar); };

  // ---- Moving a piece on, and moving yourself between pieces
  const later = (s, f) => { wait = s; after = f; };
  function light() { const k = place(), to = k === 'quench' ? AT.quench : k === 'grind' ? AT.grind : k === 'counter' ? V(0, 0, 1) : null; sun.position.set(-2.1, 2.55, .75); sun.target.position.set(0, TOP, 0); if (k === 'counter') { sun.position.set(-1.6, 2.6, -.6); sun.target.position.set(0, 1, 1); } else if (to) { sun.position.add(to); sun.target.position.copy(to).setY(.62); } }
  function moved(p, stage) { p.from = { p: p.rig.work.position.clone(), q: p.rig.work.quaternion.clone() }; p.travel = 0; p.stage = stage; }
  function arrive() { // the piece in hand has reached a station, or you have walked to it
    press = act = meter = spot = null; pumpT = 0; hint = 0; snd.grind(0); const k = place(), b = cur?.bar; st.block.visible = false; snd.near(k === 'fire' || k === 'temper' ? 1 : .15); light(); const tm = timing(save);
    if (k === 'anvil') { stance(); lastS = -99; newSpot(); }
    if (k === 'quench') { turn = 0; meter = { lo: 700, hi: 1010, v: 0, zone: tm.quench, bg: 'linear-gradient(90deg,#ffb347,#f3690f 28%,#d63a0a 52%,#a82008 72%,#4a0f08)' }; }
    if (k === 'temper') meter = { v: cur.temper, zone: tm.temper, bg: 'linear-gradient(90deg,#cfd0d2,#ecd58c 22%,#d79a45 38%,#a86430 52%,#6e3a5c 68%,#4a4a9a 84%,#3a78b8)' };
    if (k === 'test') { st.block.visible = true; const kind = pick(TARGETS), z = tm.chop * (.75 + .25 * avg([cur.q.quench, cur.q.temper, cur.q.grind])); st.target(kind); meter = { v: 0, dir: 1, speed: tm.speed, zone: [.5 - z, .5 + z], bg: 'linear-gradient(90deg,#3a2a20,#5a4028 50%,#3a2a20)' }; }
    if (cur) cur.rig.steel.tint.setRGB(1, 1, 1); showMeter(); showCombo(); task(); board();
  }
  function next(stage) { // move the piece in hand to its next station
    const p = cur; moved(p, stage); snd.clank();
    if (stage === 'temper') { p.temper = 0; p.bar.polish.fill(.62); p.bar.T.fill(200); refresh(p); } if (stage === 'grind') { p.slot = -1; p.bar.polish.fill(.12); for (let i = 0; i < N; i++) if (p.bar.s[i] < TANG - 6) p.bar.polish[i] = .5; p.hot = new Float32Array(N); p.grindS = TANG + 18; p.q.grind = 1; refresh(p); }
    if (stage === 'handle') { p.bar.polish.fill(1); refresh(p); } arrive();
  }
  function go(o) { // tap an order: take it, or walk to it. Nothing: back to the counter.
    if (state !== 'play' || o?.piece && o.piece === cur && !(cur.stage === 'fire' && hot(cur))) return; if (o?.done) return;
    if (busy()) { if (cur?.stage === 'anvil' && wait <= 0) setTimeout(() => state === 'play' && go(o), 90); return; } if (cur?.stage === 'quench') { say('Quench this one first.', 1.6); snd.no(); return; }
    if (o && !o.piece) { const used = orders.filter(x => x.piece && x.piece.slot >= 0).map(x => x.piece.slot), slot = [0, 1, 2].slice(0, slots(save)).find(s => !used.includes(s)), rig = rigs.find(g => !orders.some(x => x.piece?.rig === g)); if (slot === undefined || !rig) { say('The fire is full. Finish a piece first.', 2); snd.no(); return; } put(); take(o, slot, rig); cur = o.piece; arrive(); return; }
    put(); cur = o ? o.piece : null; if (cur?.stage === 'fire' && hot(cur)) { const T = cur.bar.heat(), good = T.mean < 1185 && T.hi < BURN; moved(cur, 'anvil'); rollA = 0; if (good) { snd.perfect(3); } snd.clank(); } arrive();
  }
  const hot = p => p.bar.heat().mean > READY;
  function put() { if (cur?.stage === 'anvil') { cur.bar.heats++; combo = 0; moved(cur, 'fire'); snd.clank(); } }
  function take(o, slot, rig) { const p = o.piece = { order: o, bar: new Steel(o.kind), rig, slot, stage: 'fire', travel: 0, q: {}, hits: [], run: 0, temper: 0, handle: null, grindS: TANG }; rig.grip.clear(); rig.steel.tint.setRGB(1, 1, 1); p.from = { p: V(slotX(p) + .1, 1.0, -1.1), q: away.clone() }; refresh(p); snd.clank(); }

  // ---- Striking
  const ray = new THREE.Raycaster(), hitP = V(), plane = new THREE.Plane(V(0, 1, 0), 0), ndc = new THREE.Vector2();
  function aimAt(x, y) { ndc.set(x / W * 2 - 1, 1 - y / H * 2); ray.setFromCamera(ndc, camera); plane.constant = -(TOP + restY * 2); return ray.ray.intersectPlane(plane, hitP) ? { x: hitP.x, z: hitP.z } : null; }
  const world = (s, z) => { const b = bar(), at = cur.rig.work.position, i = b.at(s), a = b.off[i], w = b.width(i); if (turn & 1) return V(at.x + s * MM, at.y + (turn === 1 ? -a : a + w) * MM, 0); return V(at.x + s * MM, at.y + b.th[i * M + clamp(round((z - a) / w * M - .5), 0, M - 1)] / 2 * MM, at.z + z * MM); };
  function aimed(p) { const b = bar(), at = cur.rig.work.position, s = (p.x - at.x) / MM, z = turn & 1 ? 0 : (p.z - at.z) / MM; if (spot && abs(s - spot.s) < 28 && (turn & 1 || abs(z - spot.z) < 34)) return { ...spot, near: true, on: true }; const i = b.at(s); return { s, z: clamp(z, b.off[i], b.off[i] + b.width(i)), near: false, on: s > HELD && s < b.length + 8 && (turn & 1 || (z > b.off[i] - 10 && z < b.off[i] + b.width(i) + 10)) }; }
  const beat = () => timing(save, combo).beat, grade = c => { const e = abs(c - 1); return e < timing(save).perfect ? 1 : e < .30 ? .72 : .35; };
  function release(u, c) { swing = { u, g: grade(c), early: c < 1, t: 0, y0: hammer.position.y, r0: hammer.rotation.z, x0: hammer.position.x, z0: hammer.position.z, at: u.on ? world(u.s, u.z) : V(cur.rig.work.position.x + u.s * MM, TOP, 0) }; }
  function land() {
    const b = bar(), { u, g, at, early } = swing; if (!u.on) { combo = 0; cur.hits.push(.1); snd.blow(.5, 22, true); popup('Missed', at, 'bad'); showCombo(); return; }
    const power = (g === 1 ? 1.1 : g > .7 ? .78 : .42) * (1 + .18 * save.up.hammer) * (combo >= 5 ? 1.2 : 1), r = b.strike(u.s, u.z, power, g, turn & 1), cold = r.T < COLD, perfect = g === 1 && u.near && !cold;
    if (perfect) { combo++; cur.run = max(cur.run, combo); day.run = max(day.run, combo); snd.perfect(combo); } else combo = 0; cur.hits.push(cold ? .2 : g * (u.near ? 1 : .8));
    snd.blow(.3 + g * .7, r.T, false); if (!calm) shake = max(shake, .3 + g * .75); stop = perfect ? .05 : .02; navigator.vibrate?.(perfect ? 22 : 9); cur.rig.steel.shape(b); cur.rig.steel.heat(b); if (r.T > 620) sparks.burst(at, 8 + g * 22 + min(combo, 8) * 5 | 0, g + min(combo, 8) * .05, r.T + (perfect ? 60 : 0));
    popup(cold ? 'Too cold!' : perfect ? 'Perfect!' : g > .7 ? 'Good' : early ? 'Too soon' : 'Too late', at, cold || g < .7 ? 'bad' : perfect ? 'top' : ''); showCombo(); lastS = u.s; if (b.phase === 0 && b.blows % 2 === 0) turn = turn === 1 ? 3 : 1;
    if (r.next) { snd.chime(); if (b.phase === 2) { spot = null; popup('Shaped!', at, 'top'); later(.45, () => next('quench')); return; } b.phase++; lastS = -99; stance(); } newSpot(); task();
  }
  const stance = () => { turn = bar().phase === 0 && !bar().design.axe ? 1 : 0; };
  function newSpot() { spot = bar().phase < 3 ? bar().spot(lastS, random()) : null; }

  function tap() { // the timing stations share one gesture
    if (!meter || act || cur.travel < 1 || wait > 0) return; const [a, b] = meter.zone, c = (a + b) / 2, d = abs(meter.v - c) / ((b - a) / 2), g = d < .42 ? 1 : d < 1 ? .8 : max(.1, .55 - (d - 1) * .25), word = g === 1 ? 'Perfect!' : g === .8 ? 'Good' : place() === 'test' ? 'Off line' : meter.v < a ? 'Too soon' : 'Too late', cls = g === 1 ? 'top' : g === .8 ? '' : 'bad', p = cur;
    if (place() === 'temper' && meter.v < a - .12) { say('Not yet. Wait for bronze, or see to another order.', 1.8); return; }
    if (place() === 'quench') { p.q.quench = g; act = { kind: 'plunge', t: 0 }; later(1.5, () => next('temper')); } if (place() === 'temper') { p.q.temper = g; act = { kind: 'set', t: 0 }; later(.45, () => next('grind')); } if (place() === 'test') { act = { kind: 'chop', t: 0 }; p.q.test = g; snd.swish(); }
    Object.assign(act, { g, word, cls }); if (place() !== 'test') { popup(word, p.rig.work.position.clone().add(V(0, .02, 0)), cls); g > .7 ? snd.perfect(g === 1 ? 5 : 1) : snd.no(); }
  }
  function fitHandle(k) { if (state !== 'play' || place() !== 'handle' || cur.handle || cur.travel < 1) return; const p = cur; p.handle = k; st.handle(k, p.bar.design, p.rig.grip); snd.blow(.4, 700); const right = k === p.order.want; popup(right ? 'Just right' : 'Not what they asked for', V(0, TOP + .33, .2), right ? 'top' : 'bad'); if (!right) snd.no(); $('woods').hidden = true; later(.75, () => next('test')); }

  // ---- Customers
  function deliver() {
    const p = cur, o = p.order, r = worth(o, p), sx = o.x; day.gold += r.total; day.tips += r.tip; day.served++; day.log.push(r); save.gold += r.total; save.made++; keep(); o.done = 1.5; o.mood = r.stars > 1 ? 1 : 2; p.rig.work.visible = false; o.piece = null; cur = null; arrive(); snd.coin(); const v = V(sx, 1.72, 1.3); soon = () => popup(`+${r.total} gold`, v, 'top'); o.say = r.stars > 2 ? pick(['Beautiful work!', 'Worth every coin!', 'You are an artist!']) : r.stars > 1 ? pick(['That will do nicely.', 'Good, solid work.']) : r.wood ? pick(['I have seen better.', 'Hm. It is a blade, I suppose.']) : 'I asked for a different handle!'; speak(o);
  }
  function speak(o) { say(`“${o.say}”`, 1.6); }
  function customers(dt) {
    if (state === 'play') { day.t += dt; const n = orders.filter(o => !o.done).length;
      if (day.queue.length && n < 4 && orders.length < 4 && (day.t >= day.next || !n && day.t > day.empty + 2.2)) { const q = day.queue.shift(), used = orders.map(o => o.who), who = pick([0, 1, 2, 3, 4, 5].filter(i => !used.includes(i) && CAST[i].wants.includes(q.kind))) ?? pick([0, 1, 2, 3, 4, 5].filter(i => !used.includes(i))), left = patience(save, q); orders.push({ id: ++uid, ...q, who, left, max: left, mood: 0, x: 1.5, z: 2.1, piece: null, done: 0 }); day.next = day.t + day.gap; snd.bell(); hint = 0; boards(); }
      for (const o of [...orders]) {
        if (o.done) { o.done -= dt; if (o.done <= 0) { orders.splice(orders.indexOf(o), 1); day.empty = day.t; boards(); } continue; }
        o.left -= dt * (o.piece ? .8 : 1); o.mood = o.left / o.max < .33 ? 2 : 0; if (o.left < 12 && !o.warned) { o.warned = true; snd.no(); }
        if (o.left <= 0) { if (o.piece === cur && cur) { if (busy()) continue; } day.lost++; o.done = 1.4; o.mood = 2; o.say = pick(['I have waited long enough!', 'Too slow! I am leaving.']); speak(o); snd.no(); if (o.piece) { o.piece.rig.work.visible = false; const mine = o.piece === cur; o.piece = null; if (mine) { cur = null; arrive(); } } boards(); } }
      if (!day.queue.length && !orders.length && wait <= 0) finish(); }
    const show = view_() === 'counter'; shop.front.visible = show; const row = orders.filter(o => !(o.done && o.done < .8)), gap = min(.46, 1.25 / max(1, row.length));
    shop.people.forEach((m, i) => { const o = orders[i]; m.visible = show && !!o; if (!o) return; const leaving = o.done && o.done < .8, k = row.indexOf(o), gx = leaving ? -1.4 : -(k - (row.length - 1) / 2) * gap, gz = leaving ? 2.2 : 1.32 + (k % 2) * .13, far = Math.hypot(gx - o.x, gz - o.z); o.x += clamp(gx - o.x, -dt * 1.9, dt * 1.9); o.z += clamp(gz - o.z, -dt * 1.2, dt * 1.2); o.bob = (o.bob || 0) + (min(1, far * 6) - (o.bob || 0)) * min(1, dt * 8); if (o.shown !== o.mood) { o.shown = o.mood; o.pop = 1; } o.pop = max(0, (o.pop || 0) - dt * 4); m.position.set(o.x, 1.255 + abs(sin(t * 8 + i)) * .025 * o.bob + sin(t * 1.6 + i * 2) * .003 + sin(o.pop * PI) * .02, o.z); m.rotation.set(0, PI, sin(t * 8 + i) * .02 * o.bob); m.material.uniforms.at.value.set(o.who, o.mood); m.material.uniforms.dim.value = .92 - (o.z - 1.3) * .35; });
  }

  // ---- Words on the screen
  function popup(text, at, cls = '') { if (state !== 'play') return; const e = document.createElement('b'), v = at.clone().project(camera); e.className = 'pop ' + cls; e.textContent = text; e.style.left = clamp((v.x + 1) / 2 * W, 90, W - 90) + 'px'; e.style.top = clamp((1 - v.y) / 2 * H - 60, W > H ? 60 : 236, H - 190) + 'px'; $('hud').append(e); setTimeout(() => e.remove(), 800); }
  const showCombo = () => { const e = $('combo'); e.hidden = combo < 2 || place() !== 'anvil'; e.firstElementChild.textContent = combo; e.classList.toggle('hot', combo >= 5); e.lastElementChild.textContent = combo >= 5 ? 'on fire' : 'in a row'; };
  function say(text, s = 3) { const p = document.querySelector('#say p'); sayT = s; if (p.textContent !== text) p.textContent = text; p.classList.add('on'); }
  function task() { const k = place(), a = k === 'anvil' ? [bar().design.steps[bar().phase], HOW[bar().phase]] : TASKS[k]; document.querySelector('#task b').textContent = a[0]; document.querySelector('#task span').textContent = k === 'counter' && !orders.length ? 'The next customer is on the way.' : a[1]; $('go').hidden = k !== 'fire'; $('woods').hidden = k !== 'handle' || !!cur.handle; $('temp').hidden = !(k === 'fire' || k === 'anvil'); $('back').hidden = k === 'counter' || k === 'quench' || k === 'test'; }
  function showMeter() { const e = $('meter'); e.hidden = !meter; if (!meter) return; e.style.background = meter.bg; const z = e.children[0]; z.style.left = meter.zone[0] * 100 + '%'; z.style.width = (meter.zone[1] - meter.zone[0]) * 100 + '%'; }
  const lo = 300, hi = 1290, pos = T => clamp((T - lo) / (hi - lo)) * 100, ok = document.querySelector('#temp .ok'); ok.style.bottom = pos(READY) + '%'; ok.style.height = pos(1200) - pos(READY) + '%';
  $('woods').innerHTML = Object.entries(HANDLES).map(([k, h]) => `<button data-k="${k}"><i style="background:${h.swatch}"></i>${h.name}</button>`).join(''); $('woods').onclick = e => { const k = e.target.closest('button')?.dataset.k; if (k) fitHandle(k); };

  // The order board: one card each, with the face, the weapon, the handle, the patience left and what the piece needs now
  const outline = d => { const p = []; for (let x = 0; x <= d.L; x += 3) p.push(`${x},${d.top(x).toFixed(1)}`); for (let x = d.L; x >= 0; x -= 3) p.push(`${x},${d.bot(x).toFixed(1)}`); return [p, d]; };
  const picture = (kind, wood) => { const [p, d] = outline(DESIGNS[kind]), c = HANDLES[wood].swatch; return d.axe ? `<svg viewBox="-20 -36 330 108"><path d="M-10 10H300" stroke="${c}" stroke-width="17" stroke-linecap="round"/><polygon transform="translate(26 -26) matrix(0 .66 .66 0 0 0)" points="${p.join(' ')}"/></svg>` : `<svg viewBox="-72 -36 ${d.L + 84} 72"><rect x="-64" y="-12" width="106" height="24" rx="9" fill="${c}"/><rect x="40" y="${d.both ? -26 : -16}" width="8" height="${d.both ? 52 : 32}" rx="3" fill="#d9a04a"/><polygon points="${p.slice(15, -15).join(' ')}"/></svg>`; };
  function status(o) { const p = o.piece; if (o.done) return ['', '']; if (!p) return ['New', 'new']; if (p.stage === 'fire') { const h = p.bar.heat(); return h.hi > BURN ? ['Burning!', 'bad'] : h.mean > READY ? ['Hot!', 'go'] : ['Heating', '', clamp((h.mean - 20) / (READY - 20))]; } if (p.stage === 'temper') { const z = timing(save).temper; return p.temper > z[1] ? ['Too long!', 'bad'] : p.temper > z[0] ? ['Pull it!', 'go'] : ['Tempering', '', p.temper / z[0]]; } if (p.stage === 'anvil') return ['Forging', '', (p.bar.phase + p.bar.done) / 3]; return [{ quench: 'Quench', grind: 'Grind', handle: 'Handle', test: 'Test' }[p.stage], p === cur ? '' : 'go']; }
  function boards() { $('cards').innerHTML = orders.map(o => `<button class="card" data-id="${o.id}" aria-label="${CAST[o.who].name}: ${DESIGNS[o.kind].name}, ${HANDLES[o.want].name} handle"><i class="face" style="--c:${o.who}"></i>${picture(o.kind, o.want)}<span class="chip"><s></s><b></b></span><u><s></s></u></button>`).join(''); board(); task(); }
  function board() { for (const e of $('cards').children) { const o = orders.find(x => x.id == e.dataset.id); if (!o) continue; const [txt, cls, v] = status(o), k = clamp(o.left / o.max), was = o.told; e.classList.toggle('sel', !!cur && o.piece === cur); e.classList.toggle('gone', !!o.done); e.classList.toggle('late', k < .33 && !o.done); e.style.setProperty('--m', o.mood); const c = e.children[2]; c.className = 'chip ' + cls; c.lastElementChild.textContent = txt; c.firstElementChild.style.width = (v || 0) * 100 + '%'; const u = e.children[3].firstElementChild; u.style.width = k * 100 + '%'; u.style.background = k > .55 ? '#8fd46a' : k > .33 ? '#ffc04a' : '#ff5a3c'; if (cls && cls !== was && o.piece && o.piece !== cur) cls === 'bad' ? snd.no() : snd.ding(o.piece.stage === 'temper' ? 1 : 0); o.told = cls; } $('gold').textContent = day ? `${day.gold} / ${day.goals[day.gold < day.goals[0] ? 0 : day.gold < day.goals[1] ? 1 : 2]}` : ''; $('rank').innerHTML = day ? [0, 1, 2].map(i => `<i class="${day.gold >= day.goals[i] ? 'on' : ''}">★</i>`).join('') : ''; const left = day ? day.queue.length + orders.filter(o => !o.done).length : 0; $('dayno').textContent = day ? `Day ${day.n} · ${left} left` : ''; }
  $('cards').onclick = e => { const o = orders.find(x => x.id == e.target.closest('button')?.dataset.id); if (o) go(o); };
  function gauge() { if (!cur || $('temp').hidden) return; const h = bar().heat(), n = document.querySelector('#temp .now'), T = h.mean; n.style.bottom = pos(T) + '%'; n.firstElementChild.textContent = round(T / 10) * 10 + ' °C'; if (cur.stage === 'fire') { $('go').classList.toggle('now', T > READY); $('go').textContent = T > READY ? 'To the anvil' : 'Heating…'; } }

  // ---- The day and the evening
  function open() { state = 'play'; day = tomorrow?.n === save.day ? tomorrow : plan(save); tomorrow = null; orders = []; cur = null; clock = 0; combo = 0; level = .36; wait = 0; after = null; for (const id of ['title', 'end', 'pause', 'shop']) $(id).hidden = true; $('hud').hidden = false; snd.start(); snd.coals(); boards(); arrive(); frames = min(frames, 2); banner(`Day ${day.n}`); }
  function banner(text) { const e = $('banner'); e.textContent = text; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
  function evening() {
    state = 'shop'; day = null; orders = []; cur = null; for (const id of ['title', 'end', 'pause', 'hud']) $(id).hidden = true; $('shop').hidden = false; $('shop').scrollTop = 0; snd.near(.4); $('purse').textContent = save.gold; $('dayhead').textContent = `Day ${save.day}`; const fresh = known(save).filter(k => !known({ ...save, day: save.day - 1 }).includes(k))[0], p = tomorrow = tomorrow?.n === save.day ? tomorrow : plan(save);
    $('news').innerHTML = (fresh ? `${picture(fresh, 'walnut')}<span>New today: customers will ask for a <b>${DESIGNS[fresh].name.toLowerCase()}</b>.</span>` : '') + `<span>${p.queue.length} customers. Earn ${p.goals[0]} gold to pass the day${save.stars[save.day] ? `. Your best: ${'★'.repeat(save.stars[save.day])}` : ''}.</span>`;
    $('buys').innerHTML = Object.entries(UPGRADES).map(([k, u]) => { const c = cost(save, k); return `<button data-b="${k}" ${c === null || save.gold < c ? 'class="off"' : ''}><span><b>${u.name}</b><small>${u.note}${u.costs.length > 1 ? `. ${save.up[k]} of ${u.costs.length}` : ''}</small></span><em>${c === null ? 'Done' : c + ' gold'}</em></button>`; }).join('');
  }
  $('buys').onclick = e => { const k = e.target.closest('button')?.dataset.b; if (!k) return; const c = cost(save, k); if (c === null || save.gold < c) { snd.no(); return; } save.gold -= c; save.up[k]++; keep(); snd.coin(); const y = $('shop').scrollTop; evening(); $('shop').scrollTop = y; };
  $('open').onclick = open;
  function finish() {
    state = 'end'; $('hud').hidden = true; snd.grind(0); const stars = day.goals.filter(g => day.gold >= g).length, pass = stars > 0, L = day.log, n = day.n; if (pass) { save.stars[n] = max(save.stars[n] || 0, stars); save.day = max(save.day, n + 1); } keep();
    $('verdict').textContent = pass ? ['', 'Doors closed', 'A good day', 'The talk of the town'][stars] : 'Not enough today'; $('stars').innerHTML = '★'.repeat(stars) + `<i>${'★'.repeat(3 - stars)}</i>`; $('pay').innerHTML = `<b>${day.gold} gold</b> <span>${day.tips ? day.tips + ' of it in tips. ' : ''}${day.served} served${day.lost ? `, ${day.lost} walked out` : ''}. ${pass ? stars < 3 ? `${day.goals[stars]} earns the next star.` : '' : `You need ${day.goals[0]} to pass. You keep the gold.`}</span>`; $('again').textContent = pass ? 'Next day' : 'Try the day again';
    const m = k => avg(L.map(r => r.q[k])), rows = [['Hammering', m('hammer'), L.some(r => r.burnt) ? 'Something burned. White-hot steel throws sparks and is ruined there.' : 'Hot steel is soft. Clean blows stretch it, cold ones only bruise it.'], ['Quench', m('quench'), 'Cooling fast from cherry red locks the carbon in place. That makes the edge hard.'], ['Temper', m('temper'), 'Gentle heat to bronze trades a little hardness for toughness. Blue is too soft for a keen edge.'], ['Grinding', m('grind'), 'Keep it moving. If one spot gets hot, the edge there goes soft again.'], ['Cutting test', m('test'), 'A straight, clean cut shows the customer what they paid for.']];
    $('lines').innerHTML = L.length ? rows.map(([a, v, w]) => `<div><dt>${a}</dt><dd class="m"><i style="width:${round(clamp(v) * 100)}%"></i></dd><dd class="why">${w}</dd></div>`).join('') : ''; $('end').hidden = false; $('end').scrollTop = 0; pass ? snd.coin() : snd.no();
  }

  // ---- Input
  let grab = null;
  canvas.addEventListener('pointerdown', e => {
    if (state !== 'play') return; const k = place(); if (k === 'counter') { ndc.set(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2); ray.setFromCamera(ndc, camera); const h = ray.intersectObjects(shop.people.filter(m => m.visible))[0]; if (h) go(orders[shop.people.indexOf(h.object)]); return; }
    try { canvas.setPointerCapture(e.pointerId); } catch { /* already gone */ } if (k === 'fire') { press = { id: e.pointerId }; return; } if (k === 'grind') { press = { id: e.pointerId }; grab = { x: e.clientX, s: cur.grindS }; cur.grindTo = cur.grindS; return; } if (meter) { tap(); return; }
    if (k !== 'anvil' || cur.travel < 1 || press || !spot || wait > 0) return; const p = aimAt(e.clientX, e.clientY); if (p) press = { id: e.pointerId, t: 0, u: aimed(p) }; });
  canvas.addEventListener('pointermove', e => { if (press?.id !== e.pointerId) return; if (place() === 'grind' && grab) { const g = view('grind'), mm = 2 * Math.tan(g.f * PI / 360) * g.p.distanceTo(g.q) / H * 1000; cur.grindTo = clamp(grab.s - (e.clientX - grab.x) * mm * 1.25, TANG, bar().length - 4); } else if (place() === 'anvil' && press.u && !press.u.near) { const p = aimAt(e.clientX, e.clientY); if (p) press.u = aimed(p); } });
  const up = e => { if (press?.id !== e.pointerId) return; const p = press; press = grab = null; if (place() === 'anvil' && e.type === 'pointerup' && state === 'play' && p.u && !swing) release(p.u, p.t / beat()); }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  $('go').onclick = () => { if (place() !== 'fire') return; if (hot(cur)) go(cur.order); else { say('Still too cold to forge. Hold to pump the bellows.', 2); snd.no(); } }; $('back').onclick = () => go(null);
  const pause = () => { if (state !== 'play') return; state = 'pause'; press = null; snd.grind(0); $('pause').hidden = false; $('hud').hidden = true; snd.pause(true); }; $('menu').onclick = pause; $('resume').onclick = () => { state = 'play'; $('pause').hidden = true; $('hud').hidden = false; snd.pause(false); };
  const sndLabel = () => { $('snd').textContent = 'Sound: ' + (snd.on ? 'on' : 'off'); }; sndLabel(); $('snd').onclick = () => { snd.setOn(!snd.on); store.set('sound', snd.on ? 'on' : 'off'); sndLabel(); }; $('quit').onclick = () => { snd.pause(false); evening(); };
  $('start').onclick = () => { snd.start(); save.made || save.day > 1 ? evening() : open(); }; $('again').onclick = evening;
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }); addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', e => { if (e.repeat) return; const k = e.key.toLowerCase(); if (k === 'escape' || k === 'p') state === 'pause' ? $('resume').click() : pause(); else if (state !== 'play') return; else if (k >= '1' && k <= '4') { const o = orders[k - 1]; if (o) go(o); } else if (k === ' ') { e.preventDefault(); if (meter) tap(); else if (place() === 'fire') hot(cur) ? go(cur.order) : press = { id: 'key' }; else if (place() === 'anvil' && spot && !press && cur.travel >= 1) press = { id: 'key', t: 0, u: { ...spot, near: true, on: true } }; } else if (k === 'c') go(null); }); addEventListener('keyup', e => { if (e.key === ' ' && press?.id === 'key') up({ pointerId: 'key', type: 'pointerup' }); });

  // ---- What happens at each station, every frame
  const TINT = [[.96, .97, 1], [1, .87, .52], [.95, .60, .24], [.72, .36, .17], [.48, .22, .42], [.26, .28, .68], [.22, .50, .80]], tintAt = v => { const x = clamp(v) * 6, i = min(5, x | 0); return TINT[i].map((c, k) => mix(c, TINT[i + 1][k], x - i)); };
  function cooking(dt) { // everything in the fire, whether or not you are looking
    for (const o of orders) { const p = o.piece; if (!p) continue; if (p.stage === 'temper' && !(p === cur && act)) { p.temper = min(1.05, p.temper + dt / timing(save).cook); p.rig.steel.tint.setRGB(...tintAt(p.temper)); }
      if (p.stage === 'fire' && p.travel >= 1) { p.bar.step(dt, level * (1 + .2 * save.up.bellows)); if (p.bar.heat().hi > BURN) { if (random() < dt * 30) sparks.fizz(p.rig.work.localToWorld(V((p.bar.length - 8) * MM, 0, 0)), .03); if (p.bar.burnt > .5) { const phase = p.bar.phase; p.bar = new Steel(o.kind); p.burnt = true; o.left -= 6; refresh(p); say(phase ? 'Burned right through! You have to start it again.' : 'Burned! Here is a fresh bar.', 2.6); snd.quench(); shake = .5; } else if (p === cur && p.bar.burnt > .02) say('It is burning! Get it out.', 1.2); } } }
  }
  function stations(dt, sdt) {
    const k = place(), pump = k === 'fire' && press; level += ((pump ? 1.45 : .36) - level) * min(1, dt * (pump ? 7 : 4)); if (pump) { if ((pumpT -= dt) <= 0) { snd.pump(); pumpT = .62; } if (random() < dt * 26) sparks.ember(.1 + (random() - .5) * .5, .86, -2 + (random() - .5) * .35); } cooking(sdt);
    if (wait > 0 && (wait -= dt) <= 0) { const f = after; after = null; f?.(); return; } if (!cur) return; const p = cur, b = p.bar, there = p.travel >= 1;
    if (k === 'anvil') { b.step(sdt); if (there && !press && !swing && wait <= 0 && b.heat().mean < 830) say('It has gone stiff. Put it back in the fire.', 1.2); }
    if (k === 'quench') { if (act) { const w = act.t; act.t += dt; const c = clamp((act.t - .08) / .4); for (let i = 0; i < b.T.length; i++) b.T[i] = min(b.T[i], mix(b.T[i], 70, c * min(1, dt * 16))); if (w < .14 && act.t >= .14) { snd.quench(); st.oil.uniforms.heat.value = 1.4; sparks.burst(AT.quench.clone().setY(.55), 34, 1.1, 1010); shake = .7; } if (act.t > .13 && act.t < 1.2) { st.oil.uniforms.heat.value = max(st.oil.uniforms.heat.value, 1.3 - act.t * .8); if (random() < dt * 46) smoke.puff(AT.quench.x + (random() - .5) * .16, .56, AT.quench.z + (random() - .5) * .16, .05 + random() * .05, act.t < .6 ? 1 : 0); } } else { if (there) meter.v += dt / timing(save).cool; const T = mix(meter.hi, meter.lo, clamp(meter.v)); for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) b.T[i * M + j] = 22 + (T - 22) * ease((b.s[i] - 6) / 34); if (meter.v >= 1) tap(); } }
    if (k === 'temper') { if (act) act.t += dt; else { meter.v = p.temper; if (there && orders.length > 1 && !hint) { hint = 1; if (day.n < 3) say('This cooks by itself. See to another order.', 2.4); } } }
    if (k === 'grind') { const on = press && there && wait <= 0; spin += ((on ? 15 : 9) - spin) * min(1, dt * 3); st.wheel.rotation.x += spin * dt; snd.grind(on ? 1 : 0); if (on) { p.grindS += clamp((p.grindTo ?? p.grindS) - p.grindS, -dt * 330, dt * 330); const r = 21 + 3 * save.up.stone, rate = 5.5 * (1 + .35 * save.up.stone), hot = p.hot; let dry = true; for (let i = 0; i < N; i++) { const x = (b.s[i] + b.s[i + 1]) / 2 - p.grindS; hot[i] = max(0, hot[i] - dt * .8); if (abs(x) < r) { if (b.polish[i] < .97) dry = false; b.polish[i] = min(1, b.polish[i] + dt * rate * (1 - (x / r) ** 2)); if (abs(x) < 6) hot[i] += dt * 1.8; } } const at = AT.grind.clone().add(V(0, .62 + cos(.62) * .27, sin(.62) * .27)); for (let i = 0; i < 5; i++) if (random() < dt * 60) sparks.grit(at); if (dry && hot[b.at(p.grindS)] > .7) { p.q.grind = max(.3, p.q.grind - dt * .12); say('Clean there. Move along the blade.', 1); } heatT += dt; if (heatT > .09) { heatT = 0; b.form(); p.rig.steel.shape(b, true); } if (ground(b) > .985) { b.polish.fill(1); refresh(p); popup('Clean!', at, 'top'); snd.chime(); snd.grind(0); press = null; later(.35, () => next('handle')); } } }
    if (k === 'test') { if (act) { const w = act.t; act.t += dt; if (w < .085 && act.t >= .085) { snd.chop(act.g); st.cut(act.g); shake = .4 + act.g * .5; stop = .05; popup(act.word, V(0, TOP + .13, 0), act.cls); navigator.vibrate?.(15); for (let i = 0; i < 9; i++) smoke.puff((random() - .5) * .04, TOP + .08, 0, .012, 0); } if (act.t > .85) { deliver(); return; } } else if (there) { meter.v += meter.dir * dt * meter.speed; if (meter.v > 1) { meter.v = 1; meter.dir = -1; } if (meter.v < 0) { meter.v = 0; meter.dir = 1; } } }
    if (meter) $('meter').children[1].style.left = clamp(meter.v) * 100 + '%';
  }
  const ground = b => { let a = 0, c = 0; for (let i = 0; i < N; i++) if (b.s[i] > TANG - 4) { a += min(1, b.polish[i] / .96) * b.dx[i]; c += b.dx[i]; } return a / c; };
  function hammering(dt) {
    const hp = hammer.position; let rz = 0; head.position.y = .044 * 1.3; hammer.rotation.y = -.42; hammer.visible = !!cur && place() === 'anvil' || state === 'title' || state === 'shop'; if (!hammer.visible) { swing = null; return; }
    if (press?.u && cur) press.t += dt;
    if (swing) { swing.t += dt; const k = min(1, swing.t / .07), e = k * k; if (!swing.done) { hp.set(mix(swing.x0, swing.at.x, ease(k * 1.6)), mix(swing.y0, swing.at.y, e), mix(swing.z0, swing.at.z, ease(k * 1.6))); rz = mix(swing.r0, 0, e); if (k >= 1) { swing.done = true; swing.b = 0; if (press) press.t = 0; land(); } } else { swing.b += dt; const b = min(1, swing.b / .08); hp.y = swing.at.y + sin(b * PI / 2) * .045; rz = -.25 * b; if (b >= 1) { swing = null; if (press) press.t = 0; } } hammer.rotation.z = rz; return; }
    let x = .20, y = TOP + .085, z = .07, r = -.30; if (press?.u && cur) { if (press.u.near && spot) press.u = { ...spot, near: true, on: true }; const c = press.t / beat(), k = clamp(c), e = 1 - (1 - k) ** 2, a = world(press.u.s, press.u.z); x = a.x + .012 * e; y = a.y + .035 + .125 * e; z = a.z; r = -.18 - .75 * e; if (c > 1.5) { const p = press; press = null; release(p.u, 9); return; } } const f = min(1, dt * (press ? 22 : 9)); hp.x += (x - hp.x) * f; hp.y += (y - hp.y) * f; hp.z += (z - hp.z) * f; hammer.rotation.z += (r - hammer.rotation.z) * f;
  }
  const emberC = ember.color.clone(), look = V(), am = aim.material.uniforms, view_ = () => state === 'title' || state === 'shop' ? 'title' : state === 'end' ? 'counter' : place(); let slow = 0, frames = 0, lastView = '';
  function frame(dt, draw = true) {
    t += dt; if (sayT > 0 && (sayT -= dt) <= 0) document.querySelector('#say p').classList.remove('on'); let sdt = dt; if (stop > 0) { stop -= dt; sdt = dt * .15; }
    if (state === 'play') { clock += dt; stations(dt, sdt); if ((boardT += dt) > .1) { boardT = 0; for (const o of orders) if (o.piece?.rig.work.visible && o.piece.stage !== 'grind') o.piece.rig.steel.heat(o.piece.bar); gauge(); board(); } }
    customers(dt); if (random() < dt * 2) sparks.ember(.1 + (random() - .5) * .6, .86, -2 + (random() - .5) * .4); posing(dt); hammering(state === 'play' ? dt : .016);
    const kind = view_(), show = state === 'play' && kind === 'anvil' && cur.travel >= 1 && spot && !swing && wait <= 0; am.on.value += ((show ? 1 : 0) - am.on.value) * min(1, dt * 22); am.t.value = t; if (show) { const u = press?.u || spot, a = world(u.s, u.z), c = press ? press.t / beat() : 0, g = grade(c); aim.position.set(a.x, a.y + .001, a.z); am.p.value = c; g === 1 && press ? am.c.value.setRGB(.45, 1, .35) : c > 1.05 ? am.c.value.setRGB(1, .35, .2) : am.c.value.setRGB(1, .97, .88); }
    const cut = (kind === 'counter') !== (lastView === 'counter') || (kind === 'title') !== (lastView === 'title'); lastView = kind; const g = view(kind), k = frames < 3 || cut ? 1 : 1 - Math.exp(-dt * 8.5); cam.p.lerp(g.p, k); cam.q.lerp(g.q, k); cam.f += (g.f - cam.f) * k; shake *= Math.exp(-dt * 15); camera.position.copy(cam.p); camera.position.y += sin(t * 95) * shake * .0035; camera.position.x += sin(t * 71) * shake * .0016; camera.fov = cam.f; camera.lookAt(look.copy(cam.q)); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); if (soon) { soon(); soon = null; }
    const cold = kind === 'grind' || kind === 'handle' || kind === 'test' || kind === 'counter' || kind === 'quench' || kind === 'temper', e = kind === 'temper' ? [slotX(cur) + .35, 1.5, -1.25] : kind === 'grind' ? [1.3, 1.35, .75] : kind === 'quench' ? [-.3, 1.2, .9] : kind === 'counter' ? [-.6, 1.5, -.4] : kind === 'handle' || kind === 'test' ? [.35, 1.35, .75] : [.1, 1.05, -1.5]; ember.position.set(...e);
    const lit = cur || orders.find(o => o.piece?.stage === 'fire')?.piece; R.update(t, dt, lit?.bar, clamp(level * .95, .4, 1.22), lit?.rig.roll); ember.intensity *= kind === 'temper' ? .75 : cold ? .3 : 1; kind === 'temper' ? ember.color.setRGB(1, .93, .82) : cold ? ember.color.setRGB(1, .72, .5) : ember.color.copy(emberC); if (draw) composer.render(dt); frames++;
  }
  // Fewer pixels when the phone cannot keep up
  let last = 0, acc = 0, cnt = 0, manual = false; function loop(now) { requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; if (state === 'pause' && frames > 5) return; if (raw < .25 && raw > 0) { acc += raw; if (++cnt >= 50) { const a = acc / cnt; slow = a > 1 / 42 ? slow + 1 : 0; if (slow > 1 && ratio > .8 && !manual) { ratio = max(.8, ratio * .85); slow = 0; size(); } acc = cnt = 0; } } if (!manual) frame(clamp(raw, .001, .05)); }
  addEventListener('resize', size); size(); { const b = new Steel('knife'); rigs.forEach((g, i) => { g.steel.shape(b, true); g.steel.heat(b); g.work.visible = true; if (!i) for (const k in HANDLES) st.handle(k, b.design, g.grip); }); } st.block.visible = shop.front.visible = true; shop.people.forEach(m => { m.visible = true; }); st.target('apple'); await renderer.compileAsync(scene, camera); st.block.visible = false; frame(.016); document.querySelector('#bar i').style.width = '100%';
  $('load').hidden = true; $('title').hidden = false; if (save.made) $('start').textContent = 'Back to the forge'; requestAnimationFrame(n => { last = n; loop(n); });
  window.forge = { set manual(v) { manual = v; }, frame, open, evening, go, save, get day() { return day; }, get orders() { return orders; }, get cur() { return cur; }, get state() { return { state, place: place(), id: cur?.order.id, T: cur?.bar.heat().mean, travel: cur?.travel, combo, meter, act: act && { t: act.t }, wait, spot, press: press?.t, beat: beat(), swing: !!swing, blows: cur?.bar.blows, gold: save.gold, clock, orders: orders.map(o => ({ id: o.id, kind: o.kind, want: o.want, left: o.left, done: o.done, stage: o.piece?.stage, slot: o.piece?.slot, T: o.piece?.stage === 'fire' ? o.piece.bar.heat().mean : 0, temper: o.piece?.temper, st: status(o)[0] })) }; }, spotAt() { const v = world(spot.s, spot.z).project(camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; } };
}
