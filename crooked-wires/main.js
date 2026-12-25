// The game: input, the owner's mind, jobs, cutscenes and the frame loop.
(() => {
'use strict';
const $ = id => document.getElementById(id), isTouch = matchMedia('(pointer:coarse)').matches;
const canvas = $('c'); let renderer;
try { renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch { $('load').textContent = 'This browser has no 3D graphics (WebGL), so the game cannot run here.'; throw new Error('no webgl'); }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.3;
const scene = new T.Scene(); scene.fog = new T.Fog('#9a5570', 38, 130);
const cam = new T.PerspectiveCamera(72, 1, .04, 320); cam.rotation.order = 'YXZ'; scene.add(cam);
let ratio = Math.min(devicePixelRatio || 1, isTouch ? 1.5 : 1.75);
const resize = () => { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 84 : 70; cam.updateProjectionMatrix(); }; addEventListener('resize', resize); resize();
const sun = new T.DirectionalLight('#ff9d52', 4.2); sun.position.copy(SUN).multiplyScalar(45); sun.castShadow = true; sun.shadow.mapSize.setScalar(isTouch ? 2048 : 3072); Object.assign(sun.shadow.camera, { left: -21, right: 21, top: 19, bottom: -19, near: 5, far: 90 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .035; scene.add(sun);
const torch = new T.SpotLight('#ffe2ae', 0, 17, .5, .65, 1.6); torch.position.set(-.22, -.16, -.1); torch.target.position.set(0, -.03, -4); torch.castShadow = !isTouch; torch.shadow.mapSize.setScalar(1024); torch.shadow.camera.near = .35; torch.shadow.bias = -.002; torch.shadow.normalBias = .02; cam.add(torch, torch.target);

const SPAWN = V(1.2, YARD, 14.7);
const G = { mode: 'load', t: 0, time: 0, caught: 0, shocks: 0, calm: false, traps: [], bulbs: 3, shots: [], picks: [], torch: true };
const P = { pos: SPAWN.clone(), yaw: 0, pitch: 0, vy: 0, eye: 1.55, crouch: false, stam: 1, tired: false, hide: null, held: 0, ph: 0, sp: 0, safe: 0 };
const keys = {}, look = { x: 0, y: 0 }, stick = { x: 0, y: 0 };
let owner, basementDoor, carousel, hands, sparks, motes, bulbs3, sky, ownerSpeed = 0;

// ---------- jobs ----------
const JOBS = [
  { id: 'kitchen', name: 'Kitchen outlet', p: [8.86, 1.4, 4.0], ry: -Math.PI / 2, make: wiringJob, lamps: [2, 4], kind: 'outlet' },
  { id: 'living', name: 'Living room fuse', p: [-8.86, 1.5, 2.2], ry: Math.PI / 2, make: fuseJob, lamps: [1], kind: 'box' },
  { id: 'study', name: 'Study junction box', p: [-5.6, 1.5, -6.86], ry: 0, make: routeJob, lamps: [3, 0], kind: 'junction' },
  { id: 'bedroom', name: 'Bedroom cable', p: [-8.86, UP + 1.4, 4.4], ry: Math.PI / 2, make: breakJob, lamps: [6, 7], kind: 'cable' },
  { id: 'play', name: 'Playroom switches', p: [4.4, UP + 1.45, 6.86], ry: Math.PI, make: switchJob, lamps: [8, 9, 5], kind: 'switch' },
  { id: 'main', name: 'Basement breakers', p: [-8.86, DOWN + 1.6, -2], ry: Math.PI / 2, make: breakerJob, lamps: [10, 11, 12, 13, 14], kind: 'main' },
];
function makeProps() {
  for (const j of JOBS) {
    j.light = lightU(); const g = capture(j.light, () => {
      if (j.kind === 'outlet') { bx('#fff0d8', 0, 0, 0, .3, .44, .04, { rz: .14 }); for (const y of [.1, -.1]) { bx('#2c1c30', -.05, y, .022, .02, .07, .01); bx('#2c1c30', .05, y, .022, .02, .06, .01); } tube('#241a2c', [[-.1, .2, .02], [-.2, .36, .12], [-.26, .2, .16]], .013); tube('#f4ecd8', [[.1, .2, .02], [.18, .32, .1], [.12, .4, .18]], .013); }
      if (j.kind === 'box') { bx('#6f8f9a', 0, 0, .06, .62, .8, .16, { rz: -.03, m: 'metal' }); bx('#5a7682', -.42, 0, .3, .05, .78, .5, { ry: .3, m: 'metal' }); for (let i = 0; i < 6; i++) cy(['#c2483c', '#e8b23a', '#4f86b8'][i % 3], -.14 + (i % 2) * .28, .2 - Math.floor(i / 2) * .2, .15, .05, .05, .07, { rx: 1.57 }); }
      if (j.kind === 'junction') { bx('#8a7a9c', 0, 0, .06, .56, .56, .16, { m: 'metal', rz: .06 }); bx('#33553f', 0, 0, .145, .44, .44, .02, { rz: .06 }); tube('#e8b23a', [[-.2, .28, .06], [-.3, .9, .04], [-.2, 1.6, .03]], .025); tube('#c2483c', [[.2, .28, .06], [.4, .7, .05], [.35, 1.6, .03]], .025); tube('#4f86b8', [[.1, -.1, .16], [.2, -.4, .24], [.3, -.2, .18]], .014); }
      if (j.kind === 'cable') { bx('#8f3b38', 0, 0, .04, .46, .6, .1, { rz: -.05 }); tube('#e8b23a', [[0, .3, .06], [.1, .8, .05], [-.1, 1.7, .03]], .03); tube('#e8b23a', [[0, -.3, .06], [.3, -.6, .12], [.8, -1.2, .06], [1.8, -1.25, .05]], .03); bx('#cfe0b4', 0, .08, .1, .3, .2, .02); }
      if (j.kind === 'switch') { bx('#fff0d8', 0, 0, .02, .95, .4, .05, { rz: .05 }); for (let i = 0; i < 5; i++) bx('#c2483c', -.34 + i * .17, (i % 2) * .05, .06, .08, .16, .06, { rz: .05 }); }
      if (j.kind === 'main') { bx('#4a4060', 0, .1, .1, 1.5, 1.9, .26, { m: 'metal', rz: .02 }); for (let i = 0; i < 3; i++) { bx('#1c1228', -.45 + i * .45, -.15, .25, .3, .9, .03); bx('#c2483c', -.45 + i * .45, -.4, .32, .16, .34, .12); } cy('#fff0d8', 0, .7, .24, .22, .22, .04, { rx: 1.57, s: 24 }); for (let i = 0; i < 4; i++) tube(['#c2483c', '#e8b23a', '#4f86b8', '#4f9a48'][i], [[-.5 + i * .33, 1, .1], [-.7 + i * .5, 1.7, .1], [-.4 + i * .3, 2.5, .05]], .05); }
    }); g.position.set(...j.p); g.rotation.y = j.ry; scene.add(g);
    j.led = new T.Mesh(new T.SphereGeometry(.035, 12, 8), new T.MeshBasicMaterial({ color: '#ff3a20' })); j.led.position.set(0, j.kind === 'main' ? .95 : j.kind === 'outlet' || j.kind === 'switch' ? .27 : .34, j.kind === 'main' ? .24 : .12); g.add(j.led);
    j.v = V(...j.p).add(V(Math.sin(j.ry), 0, Math.cos(j.ry)).multiplyScalar(.2)); j.done = false; j.out = V(Math.sin(j.ry), 0, Math.cos(j.ry));
  }
  for (const [x, y, z] of [[8.5, .92, 1.95], [-5.4, .46, 3.7], [-3.8, .8, -.6], [1.95, .8, 5.4], [6.7, .96, -5.4], [-3.1, UP + .9, .6], [5.0, UP + .85, -3.6], [3.3, UP + .8, 6], [1.95, UP + 1, -6.05]]) { // spare bulbs
    const l = lightU(), g = capture(l, () => { bx('#e8622e', 0, .07, 0, .2, .13, .2, { ry: .3 }); for (const a of [-.045, .045]) for (const b of [-.045, .045]) sp('#fff3c8', a, .16, b, .042); }); g.position.set(x, y, z); scene.add(g); lightAt(V(x, y, z), l.value); G.picks.push({ g, l, p: V(x, y + .12, z), off: 0 });
  }
}
const left = () => JOBS.slice(0, 5).filter(j => !j.done).length;
function drawJobs() { const n = nextJob(); $('jobs').innerHTML = JOBS.map(j => `<li class="${j.done ? 'done' : j === n ? 'now' : ''}">${j.id === 'main' && left() ? '???' : j.name}</li>`).join(''); }
function nextJob() { let b = null, bd = 1e9; for (const j of JOBS) { if (j.done || (j.id === 'main' && left())) continue; const d = j.v.distanceTo(P.pos) + Math.abs(j.v.y - P.pos.y - 1.4) * 3; if (d < bd) { bd = d; b = j; } } return b; }

// ---------- panel ----------
let job = null, puz = null, live = true, dragId = null;
const api = { get live() { return live; }, redraw() { $('pS').innerHTML = puz.svg(); }, say(m) { $('pM').textContent = m; }, spark() { sparks.burst(job.v, 24, 3); },
  shock() { G.shocks++; Snd.zap(); this.say('Zap! The circuit is live. Switch it off first.'); flash(); this.spark(); noise(P.pos, 14); navigator.vibrate?.(120); }, noise() { Snd.clunk(); noise(P.pos, 14); }, win() { finishJob(); } };
function flash() { const f = $('fade'); f.style.cssText = 'background:#fff6d0;opacity:.75;transition:none'; setTimeout(() => { f.style.cssText = 'background:#fff6d0;opacity:0;transition:opacity .4s'; setTimeout(() => { f.style.cssText = ''; }, 420); }, 50); }
function openPanel(j) { job = j; puz = j.puz || (j.puz = j.make(api)); live = true; G.mode = 'panel'; for (const k in keys) keys[k] = 0; $('pT').textContent = puz.title; $('pH').textContent = puz.hint; $('pM').textContent = ''; $('iso').hidden = !!puz.noIsolator; iso(); api.redraw(); $('panel').hidden = false; document.exitPointerLock?.(); hands.poke(); $('act').hidden = true; }
function iso() { $('iso').className = live ? 'live' : ''; $('iso').textContent = live ? 'Circuit is live. Tap to switch it off' : 'Circuit is off. Tap to switch it on'; }
function closePanel() { $('panel').hidden = true; job = null; if (G.mode === 'panel') { G.mode = 'play'; look.x = look.y = 0; lookId = null; lock(); } }
$('iso').onclick = () => { live = !live; Snd.clunk(); iso(); if (live) { if (puz.sound()) return finishJob(); api.say(puz.why()); if (!puz.keepsLive) { sparks.burst(job.v, 18, 2); Snd.fizz(.3); } api.redraw(); } else api.say(puz.keepsLive ? 'Off. Now you can replace a length.' : 'Off. Safe to touch.'); };
$('pX').onclick = closePanel;
$('pS').addEventListener('pointerdown', e => { e.preventDefault(); $('pS').setPointerCapture(e.pointerId); puz.down?.(e, $('pS')); }); $('pS').addEventListener('pointermove', e => puz.move?.(e, $('pS'))); for (const n of ['pointerup', 'pointercancel']) $('pS').addEventListener(n, e => puz.up?.(e, $('pS')));
function lampsOn(j) { j.lamps.forEach((i, k) => { LAMPS[i].target = 1; LAMPS[i].warm = -.25 * k; }); }
function finishJob() {
  const j = job; j.done = true; j.led.material.color.set('#7dff5a'); closePanel(); Snd.powered(); sparks.burst(j.v, 30, 3); drawJobs();
  if (j.id === 'main') return ending(); lampsOn(j);
  if (left() === 0) { basementDoor.lock = false; setDoor(basementDoor, true, V(0, 0, 0)); basementDoor.p.children[0].children.length; say('The basement lock has power again. It just clicked open.', 6); Snd.door(); }
  else say(['Light! He will have noticed that.', 'Fixed. Now move, he is coming to look.', 'One more circuit alive.', 'Fixed. Get out of the light.'][left() % 4], 4);
  setTimeout(() => { if (G.mode === 'play' && owner.state !== 'chase') investigate(V(j.v.x + j.out.x, j.p[1] - 1.45, j.v.z + j.out.z), 1); }, 2600);
}

// ---------- the owner's mind ----------
const SPOTS = [[-5, 0, 2.4], [-7.6, 0, 3.2], [5.6, 0, 2.2], [7.3, 0, 5], [-5.6, 0, -2], [-6.6, 0, -5.4], [4.8, 0, -3.6], [1, 0, 3], [.8, 0, -5.6], [-6, UP, 3], [-6.4, UP, -4.6], [4.6, UP, 3.6], [5.4, UP, -5.4], [1, UP, 1], [0, UP, -5.6], [0, 0, 8.6], [-3, YARD, 11], [4.5, YARD, -9]];
const eyeP = () => V(P.pos.x, P.pos.y + P.eye, P.pos.z);
function noise(p, r) { if (!owner || !owner.enabled || ['chase', 'stun', 'grab', 'joy'].includes(owner.state) || G.mode === 'end') return; const d = Math.hypot(p.x - owner.pos.x, p.z - owner.pos.z) + Math.abs(p.y - owner.pos.y) * 1.6; if (d < r * (G.calm ? .7 : 1)) investigate(p); }
function investigate(p, quiet) { if (p.y < -1.6 && basementDoor.lock) return; owner.state = 'investigate'; owner.goal = p.clone(); owner.path = findPath(owner.pos, p); owner.wait = 1.8; owner.talk = .8; voice(4, true); if (!quiet) G.alert = 2; }
function voice(n, up) { const d = owner.pos.distanceTo(P.pos); Snd.mumble(clamp(.5 - d * .035, 0, .4), n, up, panOf(owner.pos)); owner.talk = .7; }
function panOf(p) { const a = Math.atan2(p.x - P.pos.x, p.z - P.pos.z) - P.yaw; return clamp(-Math.sin(a) * -.7, -.7, .7); }
function canSee() {
  const o = owner, e = V(o.pos.x, o.pos.y + 1.7, o.pos.z), h = eyeP(), d = e.distanceTo(h); if (P.hide || P.safe > 0 || (P.pos.z > 13.9 && P.pos.y < 0)) return 0; const chase = o.state === 'chase', lit = roomLit(P.pos);
  const range = (chase ? 16 : (lit ? 12 : 7.5) * (P.crouch ? .72 : 1)) * (G.calm ? .75 : 1); if (d > range) return 0;
  const a = Math.abs(angDiff(Math.atan2(h.x - e.x, h.z - e.z), o.yaw + (o.pose.hy || 0) * .8)); if (a > (chase ? 2 : 1.0) && d > 1.3) return 0;
  if (!clearLine(e.x, e.y, e.z, h.x, h.y, h.z, shut) && !clearLine(e.x, e.y, e.z, h.x, P.pos.y + .7, h.z, shut)) return 0; return 1 - d / range * .75;
}
function roomLit(p) { const r = roomAt(p.x, p.y, p.z); return r ? LAMPS[r.lamp].on > .5 : p.z < 13; }
function wide(a, b) { const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, nx = -dz / l * .3, nz = dx / l * .3; if (Math.abs(b.y - a.y) > .3) return false; for (const s of [-1, 1]) if (!clearLine(a.x + nx * s, a.y + .62, a.z + nz * s, b.x + nx * s, b.y + .62, b.z + nz * s)) return false; return Math.abs(floorY((a.x + b.x) / 2, a.y, (a.z + b.z) / 2) - a.y) < .5; }
function moveOwner(dt, speed) {
  const o = owner; let tgt = null; while (o.path.length && Math.hypot(o.path[0].x - o.pos.x, o.path[0].z - o.pos.z) < .24) o.path.shift();
  if (o.path.length) { tgt = o.path[0]; for (let i = Math.min(7, o.path.length - 1); i > 0; i--) if (wide(o.pos, o.path[i])) { o.path.splice(0, i); tgt = o.path[0]; break; } }
  let v = 0; if (tgt) {
    const want = Math.atan2(tgt.x - o.pos.x, tgt.z - o.pos.z), d = angDiff(want, o.yaw); o.yaw += clamp(d, -dt * 7, dt * 7); v = speed * clamp(1.2 - Math.abs(d) * .8, .1, 1);
    for (const D of doors) if (!D.open && !D.lock && Math.hypot(D.c.x - o.pos.x, D.c.z - o.pos.z) < 1.15 && Math.abs(D.c.y - 1.1 - o.pos.y) < 1) { setDoor(D, true, o.pos); if (D.c.distanceTo(P.pos) < 12) Snd.door(); }
    const px = o.pos.x, pz = o.pos.z, s = v * dt; o.pos.x += Math.sin(want) * s; o.pos.z += Math.cos(want) * s; pushOut(o.pos, .26, 1.7, none);
    if (Math.hypot(o.pos.x - px, o.pos.z - pz) < s * .25) { o.stuck = (o.stuck || 0) + dt; if (o.stuck > .8) { o.stuck = 0; const n = NAV.n[navNear(o.pos)]; if (n) o.pos.set(n.x, n.y, n.z); o.path = o.goal ? findPath(o.pos, o.goal) : []; } } else o.stuck = 0;
  }
  const f = floorY(o.pos.x, o.pos.y + .1, o.pos.z); if (f > -50) o.pos.y = lerp(o.pos.y, f, 1 - Math.exp(-dt * 14)); o.speed = lerp(o.speed, v, 1 - Math.exp(-dt * 8)); return !tgt;
}
function think(dt) {
  const o = owner; if (!o.enabled) return; const see = canSee(), hot = G.calm ? .78 : 1, near2 = o.pos.distanceTo(P.pos);
  if (o.state === 'stun') { o.stun -= dt; o.speed = lerp(o.speed, 0, .2); if (o.stun <= 0) { o.state = 'search'; o.wait = 5; voice(3); } return; }
  if (o.state !== 'chase') { o.sus = clamp(o.sus + (see ? dt * (.45 + see * 2.1) * (P.crouch ? .6 : 1) * hot : -dt * .3), 0, 1); if (o.sus >= 1) { o.state = 'chase'; o.lost = 0; o.sus = 1; o.repath = 0; o.from = P.pos.clone(); Snd.sting(); voice(3, true); say('He has seen you. Run!', 2.5); } }
  if (o.state === 'chase') {
    o.lost = see ? 0 : o.lost + dt; if (o.lost < .7 && !P.hide) o.seen = P.pos.clone(); o.repath -= dt;
    if (P.pos.z > 13.9 && P.pos.y < 0) { o.state = 'patrol'; o.path = []; o.wait = 2; o.sus = 0; say('He stops at his fence. You are safe in the street.', 3.5); voice(5); return; }
    if (o.repath <= 0) { o.repath = .3; o.goal = o.seen; o.path = Math.abs(o.seen.y - o.pos.y) < .4 && wide(o.pos, o.seen) ? [o.seen.clone()] : findPath(o.pos, o.seen); }
    const there = moveOwner(dt, (3.95 + .09 * JOBS.filter(j => j.done).length) * (G.calm ? .8 : 1));
    if (!P.hide && near2 < 1.05 && Math.abs(o.pos.y - P.pos.y) < 1.1 && P.safe <= 0) return grab(); if (P.hide && P.hide.watched && near2 < 1.7) return grab();
    if (o.lost > (there ? .8 : 4)) { o.state = 'search'; o.wait = 7; o.sus = .35; o.path = []; voice(4); }
    return;
  }
  if (o.sus > .3 && see) { o.speed = lerp(o.speed, 0, .1); o.yaw += clamp(angDiff(Math.atan2(P.pos.x - o.pos.x, P.pos.z - o.pos.z), o.yaw), -dt * 3, dt * 3); if (!o.hm) { o.hm = 1; voice(2, true); } return; } if (o.sus < .1) o.hm = 0;
  if (o.state === 'investigate') { if (moveOwner(dt, 2.35 * hot)) { o.wait -= dt; if (o.wait <= 0) { o.state = 'search'; o.wait = 5; } } return; }
  if (o.state === 'search') { o.wait -= dt; if (moveOwner(dt, 1.9)) { const n = NAV.n[Math.floor(Math.random() * NAV.n.length)]; if (Math.hypot(n.x - o.pos.x, n.z - o.pos.z) < 4.5 && Math.abs(n.y - o.pos.y) < .6) { o.goal = V(n.x, n.y, n.z); o.path = findPath(o.pos, o.goal); } } if (o.wait <= 0) { o.state = 'patrol'; o.path = []; o.wait = .5; } return; }
  if (moveOwner(dt, 1.25)) { o.wait -= dt; if (o.wait <= 0) { o.act = Math.floor(Math.random() * 3); o.wait = 2 + Math.random() * 3.5; const c = SPOTS.filter(s => Math.hypot(s[0] - o.pos.x, s[2] - o.pos.z) > 1.5).map(s => [s, Math.random() * 26 + Math.hypot(s[0] - P.pos.x, s[2] - P.pos.z) * .6 + Math.abs(s[1] - P.pos.y) + Math.abs(s[1] - o.pos.y) * 1.4]).sort((a, b) => a[1] - b[1])[0][0]; o.goal = V(c[0], c[1], c[2]); o.path = findPath(o.pos, o.goal); if (Math.random() < .4) voice(3 + Math.floor(Math.random() * 3)); } }
}

// ---------- caught ----------
let grabT = 0;
function grab() { if (G.mode === 'panel') { $('panel').hidden = true; } G.mode = 'caught'; grabT = 0; owner.state = 'grab'; owner.speed = 0; owner.talk = 2; G.caught++; P.hide = null; $('slats').hidden = true; $('act').hidden = true; Snd.sting(); Snd.mumble(.5, 7, true); navigator.vibrate?.(200); document.exitPointerLock?.(); }
function caughtTick(dt) {
  grabT += dt; const o = owner, d = V(o.pos.x - P.pos.x, 0, o.pos.z - P.pos.z), l = d.length() || 1; d.divideScalar(l); const want = .78; o.pos.x = lerp(o.pos.x, P.pos.x + d.x * want, .2); o.pos.z = lerp(o.pos.z, P.pos.z + d.z * want, .2); o.pos.y = lerp(o.pos.y, P.pos.y, .2); o.yaw += angDiff(Math.atan2(-d.x, -d.z), o.yaw) * .3;
  P.yaw += angDiff(Math.atan2(-d.x, -d.z), P.yaw) * Math.min(1, dt * 12); P.pitch = lerp(P.pitch, .02, dt * 10); P.eye = lerp(P.eye, 1.62, dt * 9); P.sp = 0;
  if (grabT > 1.35) $('fade').classList.add('on');
  if (grabT > 2.1) { const spot = o.from || P.pos; if (G.traps.length < 6 && spot.z < 13) { const n = NAV.n[navNear(spot)]; if (n) G.traps.push(makeTrap(scene, V(n.x, n.y, n.z))); } P.pos.copy(SPAWN); P.yaw = 0; P.pitch = 0; P.safe = 4; P.held = 0; P.stam = 1; o.pos.set(-5, 0, 2.4); o.state = 'patrol'; o.sus = 0; o.path = []; o.goal = null; o.wait = 3; G.mode = 'play'; $('fade').classList.remove('on'); say(G.caught === 1 ? 'He threw you out. He has set a trap where he spotted you.' : 'Out again. He is learning where you go: watch for traps.', 5); lock(); }
}

// ---------- interaction ----------
let target = null;
function findTarget() {
  if (P.hide) return { label: 'Climb out', do: unhide }; const e = eyeP(), f = V(0, 0, -1).applyEuler(cam.rotation); let best = null, bs = .72;
  const tryIt = (p, r, label, fn, los) => { const d = p.clone().sub(e), l = d.length(); if (l > r) return; const s = d.dot(f) / l + (l < .9 ? .15 : 0) - l * .03; if (s > bs && (!los || clearLine(e.x, e.y, e.z, p.x, p.y, p.z, shut))) { bs = s; best = { label, do: fn }; } };
  for (const j of JOBS) if (!j.done) tryIt(j.v, 2.5, 'Fix the ' + ({ outlet: 'outlet', box: 'fuse', junction: 'junction box', cable: 'cable', switch: 'switches', main: 'breakers' })[j.kind], () => openPanel(j));
  for (const d of doors) tryIt(d.open ? d.p.localToWorld(V(.8, 1.2, 0)) : d.c, 2.1, d.lock ? 'Try the basement door' : (d.open ? 'Close ' : 'Open ') + 'the ' + d.name, () => { if (d.lock) { say('Bolted by an electric lock, and it has no power. Fix the other five first.', 4); Snd.clunk(); return; } setDoor(d, !d.open, P.pos); Snd.door(); hands.poke(); if (!P.crouch) noise(P.pos, 5); });
  for (const h of HIDES) tryIt(V(h.p.x, h.p.y + 1.2, h.p.z), 2.1, 'Hide inside', () => { P.hide = h; h.watched = owner.state === 'chase' && canSeeRaw(); h.yawFix = 1; $('slats').hidden = false; Snd.door(); P.yaw = h.ry + Math.PI; P.pitch = 0; });
  for (const p of G.picks) if (!p.off) tryIt(p.p, 2.2, 'Take spare bulbs', () => { if (G.bulbs >= 6) return say('Your pockets are full of bulbs.', 2); G.bulbs = Math.min(6, G.bulbs + 2); p.off = 1; p.g.visible = false; Snd.click(); hands.poke(); }, 0);
  for (const t of G.traps) if (t.armed) tryIt(t.p.clone().add(V(0, .1, 0)), 2.3, 'Disarm the trap', () => { t.armed = false; scene.remove(t.g); Snd.click(); hands.poke(); });
  return best;
}
const canSeeRaw = () => { const h = P.hide; P.hide = null; const s = canSee(); P.hide = h; return s > 0; };
function unhide() { const h = P.hide; P.pos.copy(h.out); P.hide = null; $('slats').hidden = true; Snd.door(); }
function throwBulb() { if (G.mode !== 'play' || P.hide) return; if (!G.bulbs) return say('No spare bulbs. Look on tables and shelves.', 2.5); G.bulbs--; hands.poke(); const m = new T.Mesh(new T.SphereGeometry(.06, 12, 10), new T.MeshBasicMaterial({ color: '#ffe9b0' })); const f = V(0, 0, -1).applyEuler(cam.rotation); m.position.copy(eyeP()).addScaledVector(f, .4); scene.add(m); G.shots.push({ m, v: f.multiplyScalar(11).add(V(0, 2.4, 0)), t: 0 }); }
function shotsTick(dt) { for (const s of G.shots.slice()) { const p = s.m.position, q = p.clone(); s.v.y -= 11 * dt; p.addScaledVector(s.v, dt); s.t += dt; const hitO = p.distanceTo(V(owner.pos.x, owner.pos.y + 1.2, owner.pos.z)) < .75 && owner.enabled; if (hitO || s.t > 4 || !clearLine(q.x, q.y, q.z, p.x, p.y, p.z, shut)) { if (!hitO) p.copy(q); sparks.burst(p, 16, 3); Snd.smash(); scene.remove(s.m); G.shots.splice(G.shots.indexOf(s), 1); if (hitO && owner.state !== 'grab') { owner.state = 'stun'; owner.stun = G.calm ? 4 : 2.8; owner.sus = 0; voice(4, true); } else noise(V(p.x, floorY(p.x, p.y, p.z), p.z), 13); } } }

// ---------- player ----------
function movePlayer(dt) {
  let x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + stick.x, z = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + stick.y; const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; }
  P.held = Math.max(0, P.held - dt); if (P.hide) { P.sp = 0; return; } const run = (keys.ShiftLeft || keys.ShiftRight || (isTouch && l > .93)) && !P.crouch && l > .3 && !P.tired;
  P.stam = clamp(P.stam + (run ? -dt / 5 : dt / 6), 0, 1); if (P.stam <= 0) P.tired = true; if (P.stam > .3) P.tired = false; const sp = P.held > 0 ? 0 : P.crouch ? 1.45 : run ? 4.75 : 2.9, c = Math.cos(P.yaw), s = Math.sin(P.yaw), vx = (x * c + z * s) * sp, vz = (-x * s + z * c) * sp;
  const n = Math.ceil(dt / .02), ox = P.pos.x, oz = P.pos.z; for (let i = 0; i < n; i++) { P.pos.x += vx * dt / n; P.pos.z += vz * dt / n; pushOut(P.pos, .3, P.crouch ? 1.1 : 1.6, shut); P.pos.x = clamp(P.pos.x, -27, 27); P.pos.z = clamp(P.pos.z, -14, 23.5); }
  const f = floorY(P.pos.x, P.pos.y + .02, P.pos.z); if (f > -50) { if (P.pos.y > f + .6) { P.vy -= 12 * dt; P.pos.y = Math.max(f, P.pos.y + P.vy * dt); } else { P.vy = 0; P.pos.y = lerp(P.pos.y, f, 1 - Math.exp(-dt * 16)); } }
  const v = Math.hypot(P.pos.x - ox, P.pos.z - oz) / Math.max(dt, .001); P.sp = lerp(P.sp, v, .25); const a = P.ph; P.ph += v * dt * (run ? 2.3 : 2.7); if (Math.floor(a / Math.PI) !== Math.floor(P.ph / Math.PI)) { const ins = roomAt(P.pos.x, P.pos.y, P.pos.z); Snd.step(P.crouch ? .035 : run ? .2 : .1, !!ins && ins.id !== 'basement'); if (!P.crouch) noise(P.pos, run ? 8.5 : 3.2); }
  P.eye = lerp(P.eye, P.crouch ? .92 : 1.55, 1 - Math.exp(-dt * 10));
  for (const t of G.traps) if (t.armed && P.held <= 0 && Math.hypot(t.p.x - P.pos.x, t.p.z - P.pos.z) < .36 && Math.abs(t.p.y - P.pos.y) < .5) { t.armed = false; scene.remove(t.g); P.held = 2.4; Snd.snap(); say('Snap! Hold still while you work your boot loose.', 2.4); noise(P.pos, 14); }
}
function applyLook() { const k = +$('sens').value * .0023; P.yaw -= look.x * k; P.pitch = clamp(P.pitch - look.y * k, -1.35, 1.35); if (P.hide) { P.yaw = P.hide.ry + Math.PI + clamp(angDiff(P.yaw, P.hide.ry + Math.PI), -.8, .8); P.pitch = clamp(P.pitch, -.5, .5); } }
function eyeCam(dt) { const e = P.hide ? P.hide.eye : eyeP(); cam.position.copy(e); if (!P.hide) { const b = clamp(P.sp / 3, 0, 1.5); cam.position.y -= Math.abs(Math.sin(P.ph)) * .035 * b; cam.position.x += Math.cos(P.ph) * .014 * b * Math.cos(P.yaw); } const sh = G.mode === 'caught' ? .02 : owner.state === 'chase' ? .003 : 0; cam.rotation.set(P.pitch + (Math.random() - .5) * sh, P.yaw + (Math.random() - .5) * sh, Math.cos(P.ph) * .003 * P.sp); }

// ---------- words ----------
let sayT = 0; function say(m, s = 3) { $('say').textContent = m; $('say').style.opacity = 1; sayT = s; }

// ---------- cutscenes ----------
const film = (shots, done) => { G.film = { shots, i: -1, t: 0, done }; $('bars').classList.add('on'); hands.root.visible = false; };
function filmTick(dt) { const F = G.film; F.t += dt; if (F.i < 0 || F.t > F.shots[F.i].d) { F.i++; F.t = 0; if (F.i >= F.shots.length) return endFilm(); F.shots[F.i].go?.(); $('cap').textContent = F.shots[F.i].cap || ''; } const s = F.shots[F.i], k = smooth(clamp(F.t / s.d, 0, 1)), a = s.a, b = s.b; cam.position.set(...a[0].map((v, i) => lerp(v, b[0][i], k))); cam.lookAt(...a[1].map((v, i) => lerp(v, b[1][i], k))); s.tick?.(dt, F.t); }
function endFilm() { const d = G.film.done; G.film = null; $('bars').classList.remove('on'); $('cap').textContent = ''; hands.root.visible = true; d(); }
function intro() {
  G.mode = 'film'; owner.enabled = false; owner.state = 'patrol'; owner.speed = 0; $('title').hidden = true;
  film([
    { d: 4.4, cap: 'The whole street has gone dark. All but one meter.', a: [[13, 1.1, 21], [4, 1.6, 12]], b: [[7.5, 2.4, 20.5], [0, 4, 3]], go() { owner.pos.set(0, 0, 8.4); owner.yaw = .2; } },
    { d: 4.2, cap: 'Mr. Crumbwick says his wiring is fine. It is none of your business.', a: [[.7, 1.3, 11.6], [0, 1.5, 8.4]], b: [[.32, 1.6, 9.6], [0, 1.72, 8.4]], tick(dt, t) { owner.face = cam.position.clone(); if (t > .5) owner.talk = .2; if (t > .5 && !this.v) { this.v = 1; Snd.mumble(.4, 9, false); } } },
    { d: 3.2, cap: '', a: [[1.4, 1.1, 12], [0, 1.3, 7]], b: [[1.4, 1.1, 12.6], [0, 1.3, 7]], tick(dt, t) { owner.face = null; if (t < .1) { owner.goal = V(0, 0, 4); owner.path = findPath(owner.pos, owner.goal); } moveOwner(dt, 1.9); if (t > 2.3 && doors[0].open) { setDoor(doors[0], false, owner.pos); Snd.door(); } } },
  ], begin);
}
function begin() {
  G.mode = 'play'; owner.enabled = true; owner.face = null; owner.state = 'patrol'; owner.pos.set(-5, 0, 2.4); owner.path = []; owner.wait = 2; P.pos.copy(SPAWN); P.yaw = 0; P.pitch = 0; P.safe = 3; hands.root.visible = true; $('hud').hidden = false; $('title').hidden = true; $('touch').hidden = !isTouch; drawJobs(); lock();
  say(isTouch ? 'Left thumb walks, right thumb looks. Push the stick fully to run.' : 'Follow the bolt to the nearest fault. Crouch with C to stay quiet.', 7);
}
function ending() {
  G.mode = 'end'; $('hud').hidden = true; owner.enabled = false; owner.state = 'patrol'; owner.speed = 0; owner.path = []; owner.sus = 0; owner.pos.set(4.6, DOWN, .4); owner.yaw = -Math.PI / 2; owner.talk = 0; P.sp = 0;
  film([
    { d: 4.6, cap: 'So this is where the street\u2019s power went.', a: [[-6.6, DOWN + 1.5, -3.4], [-2, DOWN + 1.4, .4]], b: [[-4.6, DOWN + 1.0, -4.2], [-2, DOWN + 1.7, .4]], go() { LAMPS[11].target = 1; carousel.on = true; } },
    { d: 4.4, cap: 'He was saving it up. It has not turned in forty years.', a: [[1.6, DOWN + 1.5, 2.6], [4.3, DOWN + 1.5, .4]], b: [[2.2, DOWN + 1.6, 1.4], [4.3, DOWN + 1.72, .4]], go() { LAMPS[10].target = 1; }, tick(dt, t) { owner.face = V(-2, DOWN + 1.9, .4); if (t > 1.6) owner.state = 'joy'; } },
    { d: 4.4, cap: 'All it needed was a proper electrician.', a: [[5.4, DOWN + 2.2, -1.4], [0, DOWN + 1.4, .6]], b: [[6.4, DOWN + 2.5, -2.2], [0, DOWN + 1.4, .6]], tick() { owner.face = null; } },
    { d: 5.4, cap: 'And the street has its lights back.', a: [[8, 3, 22], [0, 3.6, 5]], b: [[15, 6, 23.4], [0, 4.4, 5]], go() { [12, 13, 14, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9].forEach((i, k) => { LAMPS[i].target = 1; LAMPS[i].warm = -.5 - k * .12; }); Snd.powered(); } },
  ], () => {
    hands.root.visible = false; const m = Math.floor(G.time / 60), s = String(Math.floor(G.time % 60)).padStart(2, '0'), bad = G.caught * 2 + G.shocks; $('eT').textContent = 'Power restored'; $('eL').textContent = bad === 0 ? 'Not seen, not shocked. He never knew your name.' : bad < 5 ? 'Solid work. He has asked for your card.' : 'You got there, singed and thrown about, but you got there.';
    $('eS').innerHTML = [['Time on the job', m + ':' + s], ['Times thrown out', G.caught], ['Shocks taken', G.shocks]].map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join(''); $('end').hidden = false; G.mode = 'done';
  });
}
function reset() {
  JOBS.forEach(j => { j.done = false; j.puz = null; j.led.material.color.set('#ff3a20'); }); LAMPS.forEach((l, i) => { if (i < 15) { l.on = l.target = 0; l.warm = 0; } }); G.traps.forEach(t => scene.remove(t.g)); G.traps = []; G.picks.forEach(p => { p.off = 0; p.g.visible = true; }); G.bulbs = 3; G.time = G.caught = G.shocks = 0; basementDoor.lock = true; setDoor(basementDoor, false, P.pos); carousel.on = false; P.hide = null; $('slats').hidden = true; Object.assign(P, { held: 0, stam: 1, crouch: false }); owner.state = 'patrol'; owner.face = null; owner.sus = 0; for (const s of G.shots) scene.remove(s.m); G.shots = [];
}
function toTitle() { reset(); G.mode = 'title'; $('hud').hidden = $('pause').hidden = $('end').hidden = true; $('title').hidden = false; hands.root.visible = false; owner.enabled = false; owner.pos.set(0, 0, 8.2); owner.path = []; G.pace = 0; }

// ---------- input ----------
let locked = false, lockWorks = !isTouch, byClick = false, lockFails = 0;
function lock(click) { byClick = !!click; if (isTouch || !lockWorks) return; try { const r = canvas.requestPointerLock(); r?.catch?.(() => { }); } catch { lockWorks = false; } }
document.addEventListener('pointerlockchange', () => { const was = locked; locked = document.pointerLockElement === canvas; if (was && !locked && G.mode === 'play') pause(true); });
document.addEventListener('pointerlockerror', () => { if (locked || G.mode !== 'play') return; if (byClick && ++lockFails > 1) { lockWorks = false; say('Drag to look around. G throws a bulb.', 5); } else say('Click to look around.', 4); });
addEventListener('mousemove', e => { if (locked) { look.x += e.movementX; look.y += e.movementY; } });
let lookId = null, stickId = null, lx = 0, ly = 0, moved = 0, sx = 0, sy = 0;
canvas.addEventListener('pointerdown', e => { if (G.film) return skip(); if (G.mode !== 'play') return; if (locked) { if (e.button === 0 || e.button === 2) throwBulb(); return; } if (!isTouch && lockWorks) lock(true); if (isTouch && e.clientX < innerWidth * .45 && stickId === null) { stickId = e.pointerId; sx = e.clientX; sy = e.clientY; } else if (lookId === null) { lookId = e.pointerId; lx = e.clientX; ly = e.clientY; moved = 0; } });
addEventListener('pointermove', e => { if (e.pointerId === stickId) { const x = (e.clientX - sx) / 48, y = (e.clientY - sy) / 48, l = Math.max(1, Math.hypot(x, y)); stick.x = x / l; stick.y = y / l; $('stick').firstElementChild.style.transform = `translate(${stick.x * 36}px,${stick.y * 36}px)`; } else if (e.pointerId === lookId && !locked) { const k = isTouch ? 2.4 : 1.6; look.x += (e.clientX - lx) * k; look.y += (e.clientY - ly) * k; lx = e.clientX; ly = e.clientY; } });
const lift = e => { if (e.pointerId === stickId) { stickId = null; stick.x = stick.y = 0; $('stick').firstElementChild.style.transform = ''; } if (e.pointerId === lookId) lookId = null; }; addEventListener('pointerup', lift); addEventListener('pointercancel', lift); canvas.addEventListener('contextmenu', e => e.preventDefault());
const crouch = () => { P.crouch = !P.crouch; $('tCrouch').classList.toggle('on', P.crouch); }, torchT = () => { G.torch = !G.torch; Snd.click(); };
const use = () => { if (G.mode === 'play' && target) target.do(); }, skip = () => { if (G.film && G.film.t > .4 || G.film?.i > 0) { if (G.mode === 'end') G.film.t = 99; else endFilm(); } };
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; if (e.repeat) return; if (G.film && ['Space', 'Enter', 'Escape', 'KeyE'].includes(e.code)) return skip(); if (G.mode === 'panel') { if (e.code === 'Escape' || e.code === 'KeyQ') closePanel(); else if (e.code === 'Space' && puz.key) { e.preventDefault(); puz.key(); } return; } if (G.mode === 'paused') { if (e.code === 'Escape') pause(false); return; } if (G.mode !== 'play') return; keys[e.code] = 1; if (/Arrow|Space/.test(e.code)) e.preventDefault(); if (e.code === 'KeyE') use(); if (e.code === 'KeyC') crouch(); if (e.code === 'KeyF') torchT(); if (e.code === 'KeyG') throwBulb(); if (e.code === 'KeyP' || (e.code === 'Escape' && !locked)) pause(true); });
addEventListener('keyup', e => { keys[e.code] = 0; }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
$('act').onclick = use; $('tCrouch').onclick = crouch; $('tThrow').onclick = throwBulb; $('tLight').onclick = torchT; $('menu').onclick = () => pause(true); $('resume').onclick = () => pause(false); $('quit').onclick = toTitle; $('again').onclick = () => { reset(); $('end').hidden = true; doors[0].open || setDoor(doors[0], true, V(0, 0, 9)); intro(); };
$('mute').onclick = () => { const m = Snd.vol > 0; Snd.mute(m); $('mute').textContent = m ? 'Sound on' : 'Sound off'; };
function pause(on) { if (on && G.mode === 'play') { G.mode = 'paused'; for (const k in keys) keys[k] = 0; $('pause').hidden = false; document.exitPointerLock?.(); } else if (!on && G.mode === 'paused') { G.mode = 'play'; $('pause').hidden = true; lock(); } }
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(true); Snd.c?.suspend(); } else Snd.c?.resume(); });
const startWith = calm => { G.calm = calm; Snd.start(); if (G.resume) { const r = G.resume; G.resume = null; begin(); JOBS.forEach(j => { if (r.done.includes(j.id)) { j.done = true; j.led.material.color.set('#7dff5a'); lampsOn(j); } }); G.time = r.time; G.caught = r.caught; G.shocks = r.shocks; if (!left()) { basementDoor.lock = false; } drawJobs(); } else { doors[0].open || setDoor(doors[0], true, V(0, 0, 9)); intro(); } };
$('play').onclick = () => startWith(false); $('calm').onclick = () => startWith(true);
const KEYS = isTouch ? 'Left thumb walks, right thumb looks. Crouch to stay quiet, throw a bulb to draw him away, hide in a wardrobe.' : 'WASD to move, mouse to look, E to use, C to crouch, Shift to run, click to throw a bulb, F for the torch.'; $('keys').textContent = $('keys2').textContent = KEYS; document.body.classList.toggle('touch', isTouch);

// ---------- frame ----------
const V3 = V(0, 0, 0); let last = 0, slow = 0, frames = 0, beat = 0, oph = 0, fizz = 0;
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; tick(clamp(raw, .001, .05)); renderer.render(scene, cam);
  if (G.mode === 'play' && raw < .5) { slow = lerp(slow, raw, .02); if (++frames > 150 && slow > .027 && ratio > .7) { ratio *= .82; frames = 0; resize(); if (ratio < 1) { torch.castShadow = false; } } }
}
function tick(dt) {
  G.t += dt; const t = G.t, playing = G.mode === 'play' || G.mode === 'panel';
  if (playing) { G.time += dt; P.safe = Math.max(0, P.safe - dt); if (G.mode === 'play') { applyLook(); movePlayer(dt); } think(dt); shotsTick(dt); } if (G.mode === 'panel') puz.tick?.(dt, $('pS'));
  if (G.mode === 'caught') caughtTick(dt);
  if (playing || G.mode === 'caught') eyeCam(dt); if (G.film) filmTick(dt);
  if (G.mode === 'title' || G.mode === 'load') { const a = Math.sin(t * .11) * .42 - .12; const far = cam.aspect < 1 ? 23.5 : 19.5; cam.position.set(Math.sin(a) * far, 1.5 + Math.sin(t * .17) * .4, Math.cos(a) * far * .9 + 3); cam.lookAt(cam.aspect < 1 ? 0 : -4.6, cam.aspect < 1 ? -1.2 : 1.7, 4); if (owner) { if (!owner.path.length) { G.pace = (G.pace || 0) - dt; if (G.pace <= 0) { G.pace = 2.5; owner.goal = V(owner.pos.x > 0 ? -1.3 : 1.3, 0, 8.5); owner.path = findPath(owner.pos, owner.goal); } } moveOwner(dt, 1.2); owner.face = owner.path.length ? null : cam.position.clone(); } }
  const hx = look.x, hy = look.y; look.x = look.y = 0;
  if (!owner) return;
  // lamps
  LAMPS.forEach((l, i) => { if (l.target && l.on < 1) { l.warm = (l.warm || 0) + dt; l.on = l.warm > .9 ? 1 : l.warm > 0 ? (Math.random() < .4 ? .9 : .15) : 0; } lampU.value[i].set(...l.c).multiplyScalar(l.on * (i === 11 ? .9 + .1 * Math.sin(t * 9) : 1)); });
  bulbs3.forEach(b => { if (!b) return; const o = b.l.on; b.m.material.color.setRGB(.06 + o * b.l.c[0] * 2.4, .05 + o * b.l.c[1] * 2.4, .06 + o * b.l.c[2] * 2.4); b.s.material.opacity = o * .55; });
  // the owner
  owner.animate(dt, t, owner.face || ((owner.state === 'chase' || owner.state === 'grab' || (owner.sus > .3)) && playing | G.mode === 'caught' ? cam.position : null)); const op = owner.phase; if (Math.floor(oph / Math.PI) !== Math.floor(op / Math.PI) && owner.speed > .2) { const d = owner.pos.distanceTo(P.pos); if (playing || G.film) Snd.step(clamp(.34 - d * .026, 0, .3) * (Math.abs(owner.pos.y - P.pos.y) > 1.5 ? .7 : 1), true, panOf(owner.pos)); } oph = op;
  doors.forEach((d, i) => { if (Math.abs(d.a - d.to) > .001) { d.a = lerp(d.a, d.to, 1 - Math.exp(-dt * 7)); d.p.rotation.y = d.base + d.a; } if ((i + Math.floor(t * 10)) % 12 === 0) lightAt(V(d.c.x + (P.pos.x > d.c.x ? .2 : -.2), d.c.y - 1, d.c.z + (P.pos.z > d.c.z ? .2 : -.2)), d.light.value); });
  JOBS.forEach(j => lightAt(V(j.v.x, j.v.y - 1, j.v.z), j.light.value)); if (Math.floor(t * 4) % 4 === 0) G.picks.forEach(p => lightAt(p.p, p.l.value));
  fizz -= dt; if (fizz < 0) { fizz = .35 + Math.random() * 1.1; const j = pick(JOBS.filter(j => !j.done)); if (j) { sparks.burst(j.v, 5, 1.4); const d = j.v.distanceTo(P.pos); if (playing) Snd.fizz(clamp(.16 - d * .02, 0, .14)); } }
  const under = cam.position.y < -.4 || (cam.position.x > 5 && cam.position.z < 1 && cam.position.z > -7 && basementDoor.open && cam.position.y < 2.4); carousel.g.visible = under; BASE.forEach(m => { m.visible = under; }); carousel.update(dt, t, carousel.on); sparks.update(dt); motes(dt, t, cam.position); sky.material.uniforms.t.value = t; sky.position.copy(cam.position);
  const inHouse = playing || G.mode === 'caught'; hands.root.visible = inHouse && !P.hide && G.mode !== 'caught'; if (hands.root.visible) { lightAt(P.pos, hands.light.value); hands.light.value.addScalar(.06); hands.update(dt, t, P.sp, P.ph, hx, hy, P.crouch ? 1 : 0, G.torch, cam.aspect); } torch.intensity = inHouse && G.torch ? (roomAt(P.pos.x, P.pos.y, P.pos.z) ? 21 : 7) : 0; torch.visible = true;
  if (++sunF % 3 === 0 || G.film) sun.shadow.needsUpdate = true;
  if (inHouse) hud(dt, t);
  const d = owner.pos.distanceTo(P.pos); Snd.music(G.mode === 'end' || G.mode === 'done' ? 'waltz' : owner.state === 'chase' && playing ? 'chase' : 'sneak', playing ? clamp(1 - d / 12, 0, 1) : .2);
  if (playing && (d < 6 || owner.state === 'chase')) { beat -= dt; if (beat < 0) { beat = lerp(.5, 1.1, clamp(d / 7, 0, 1)); Snd.heart(); } }
}
let sunF = 0; sun.shadow.autoUpdate = false;
function hud(dt, t) {
  sayT -= dt; if (sayT < 0) $('say').style.opacity = 0; if (G.mode === 'play') { target = findTarget(); const a = $('act'); a.hidden = !target; if (target) { const s = (isTouch ? '' : 'E  ') + target.label; if (a.textContent !== s) a.textContent = s; } } $('dot').hidden = G.mode !== 'play' || !!target;
  const o = owner, s = o.state === 'chase' ? 1 : o.sus; $('lid').style.transform = `translateY(${(1 - s) * 13 - (o.state === 'investigate' || o.state === 'search' ? 5 : 0) - 9}px)`; const md = P.hide ? (o.state === 'chase' && P.hide.watched ? 'He saw you get in' : 'Hidden') : { chase: 'Chasing you', stun: 'Dazed', search: 'Searching', investigate: 'Coming to look' }[o.state] || (s > .3 ? 'What was that?' : ''); if ($('mood').textContent !== md) $('mood').textContent = md; $('iris').style.transform = `translateX(${panOf(o.pos) * 14}px)`;
  $('vig').style.opacity = clamp(.35 + (o.state === 'chase' ? .5 + .15 * Math.sin(t * 7) : s * .4), 0, 1); const b = 'Spare bulbs: ' + G.bulbs; if ($('bulbs').textContent !== b) $('bulbs').textContent = b; $('stam').firstElementChild.style.width = P.stam * 100 + '%';
  if (Math.floor(t * 2) !== Math.floor((t - dt) * 2)) drawJobs();
  const j = nextJob(), m = $('mark'); if (j && G.mode === 'play') { V3.copy(j.v); V3.y += .45; const dist = V3.distanceTo(cam.position); V3.project(cam); const bh = V3.z > 1; let x = V3.x * (bh ? -1 : 1), y = bh ? -.8 : V3.y; if (bh) x = x < 0 ? -.9 : .9; x = clamp(x, -.9, .9); y = clamp(y, -.62, .6); m.style.transform = `translate(${(x + 1) / 2 * innerWidth - 24}px,${(1 - y) / 2 * innerHeight - 30}px)`; const dy = j.v.y - P.pos.y, s2 = Math.round(dist) + ' m' + (dy > 2.6 ? ', upstairs' : dy < -1.5 ? ', downstairs' : ''); if (m.lastElementChild.textContent !== s2) m.lastElementChild.textContent = s2; m.style.display = dist < 1.9 ? 'none' : ''; } else m.style.display = 'none';
}

// ---------- boot ----------
async function boot(saved) {
  const bar = $('load').firstElementChild, txt = $('load').lastElementChild, wait = () => new Promise(r => setTimeout(r, 20)); await wait();
  makeMaterials(); sky = buildSky(scene); await wait(); buildHouse(); indexSolids(); txt.textContent = 'Checking the wiring'; await bakeAll(scene, p => { bar.style.width = p * 92 + '%'; }); txt.textContent = 'Waking the owner'; await wait();
  buildNav(); basementDoor = makeDoors(scene); refreshShut(); owner = new Neighbour(scene); carousel = makeCarousel(scene); hands = makeHands(cam); hands.root.visible = false; sparks = makeSparks(scene); motes = makeMotes(scene); bulbs3 = makeBulbs(scene); makeProps(); bar.style.width = '100%';
  if (saved && saved.done) { G.resume = saved; $('play').textContent = 'Carry on'; } G.ready = true; toTitleQuiet(); sun.shadow.needsUpdate = true; $('load').hidden = true; $('go').hidden = false; last = performance.now(); requestAnimationFrame(frame);
}
function toTitleQuiet() { G.mode = 'title'; owner.enabled = false; owner.pos.set(0, 0, 8.2); }
const hot = window.claude?.hot; hot?.snapshot?.(() => ['play', 'panel', 'paused', 'caught'].includes(G.mode) ? { done: JOBS.filter(j => j.done).map(j => j.id), time: G.time, caught: G.caught, shocks: G.shocks } : {});
hot?.ready ? hot.ready(boot) : boot(hot?.data ?? {});
window.__g = { G, P, JOBS, tick, cam, renderer, scene, keys, get owner() { return owner; }, begin, openPanel, api, get puz() { return puz; }, finish: () => { puz.solve(); finishJob(); }, HIDES, grab, setDoor, get left() { return left(); }, endFilm };
})();
