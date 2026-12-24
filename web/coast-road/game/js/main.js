import { createGfx } from './gfx.js';
import { createRide, autopilot } from './sim.js';
import { createAudio } from './audio.js';
import { FINISH } from './world.js';
const $ = id => document.getElementById(id), MPH = 2.23694, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } } };
const FILES = { 't/road_d.jpg': 1812, 't/road_n.jpg': 1485, 't/road_r.jpg': 410, 't/sand_d.jpg': 357, 't/sand_n.jpg': 504, 't/grass_d.jpg': 310, 't/rock_d.jpg': 286, 't/rock_n.jpg': 382, 't/trail_d.jpg': 371, 't/sky.jpg': 270, 'm/suv0.bin': 5479, 'm/suv2.bin': 2943, 'm/sedan0.bin': 3443, 'm/sedan2.bin': 1561, 'm/hatch0.bin': 4909, 'm/hatch2.bin': 2674, 'm/board1.bin': 1248, 'm/suv3.bin': 467, 'm/sedan3.bin': 441, 'm/hatch3.bin': 547, 'm/rock0l.bin': 2, 'm/rock2l.bin': 2, 'm/boulderl.bin': 25, 'm/cliffl.bin': 78, 'm/shoes.bin': 714, 'm/rock0m.bin': 8, 'm/rock2m.bin': 5, 'm/boulder.bin': 174, 'm/cliff.bin': 461 };
const total = Object.values(FILES).reduce((a, b) => a + b, 0) * 1000; let got = 0;
const show = (p, t) => { $('bar').style.width = (p * 100).toFixed(1) + '%'; $('stage').textContent = t; };
async function get(p) { const r = await fetch(p); if (!r.ok) throw new Error('Could not load ' + p); const out = []; const rd = r.body.getReader(); for (; ;) { const { done, value } = await rd.read(); if (done) break; out.push(value); got += value.length; show(Math.min(.7, got / total * .7), 'Loading the road, ' + Math.min(99, got / total * 100 | 0) + '%'); } const b = new Blob(out); return p.endsWith('.jpg') ? b : await b.arrayBuffer(); }

async function boot() {
  const names = Object.keys(FILES), files = {}; await Promise.all(names.map(async n => files[n] = await get(n)));
  const gfx = await createGfx($('c'), files, show), audio = createAudio();
  const phone = matchMedia('(pointer: coarse)').matches, test = /test/.test(location.search);
  // quality levels: detail, and how many million pixels to draw. The lowest one still looks sharp on a phone.
  const LEVELS = [[2, 3.6], [2, 2.6], [2, 1.9], [2, 1.5], [1, 1.2], [1, .95], [1, .75], [0, .6]]; let level = 0, scale = 1, cost = 0;
  const fit = () => { scale = Math.min(devicePixelRatio || 1, Math.sqrt(LEVELS[level][1] * 1e6 / (innerWidth * innerHeight))); gfx.size(innerWidth, innerHeight, scale); };
  const setLevel = n => { level = Math.max(0, Math.min(LEVELS.length - 1, n)); if (gfx.tier !== LEVELS[level][0]) gfx.tier = LEVELS[level][0]; fit(); };
  const gl = gfx.R.getContext(), px4 = new Uint8Array(4), finish = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px4); };
  // how long the graphics chip really needs for one frame, in milliseconds
  const measure = (g, n) => { const a = []; for (let i = 0; i < n; i++) { finish(); const t = performance.now(); gfx.frame(g, .016, i * .016); finish(); a.push(performance.now() - t); } return a.sort((x, y) => x - y)[n >> 1]; };
  async function tune() { // try a busy scene while loading and settle on the sharpest level that keeps up
    const g = createRide(3, 700); g.v = 18; g.cars = ['suv', 'sedan', 'hatch'].map((kind, i) => ({ id: 900 + i, kind, tint: i, s: g.s + 9 + i * 9, d: i % 2 ? 1.8 : -1.8, dir: i % 2 ? 1 : -1, v: 8, gap: 9 }));
    const budget = phone ? 10.5 : 12; setLevel(LEVELS.length - 1); measure(g, 2); for (let l = phone ? 2 : 0; l < LEVELS.length; l++) { show(.97 + l * .003, 'Tuning the picture for your device'); await new Promise(r => setTimeout(r)); setLevel(l); if (gfx.frame(g, .016, 0), finish(), cost = measure(g, 5), cost < budget) break; if (cost > 120) { setLevel(LEVELS.length - 1); break; } } }
  if (test) setLevel(phone ? 4 : 5); else await tune();
  addEventListener('resize', fit);
  let mode = 'menu', ride = createRide(3), seed = 1, time = 0, cp = { s: 0, score: 0, time: 0 }, best = store.get('coastroad.best') || 0; const key = {}, touch = { steer: 0, tuck: 0, slide: 0 };
  const best$ = () => { $('best').textContent = best ? 'Best score ' + best.toLocaleString() : ''; }; best$();
  const panel = n => { for (const p of ['menu', 'over', 'paused']) $(p).hidden = p !== n; $('hud').hidden = n === 'menu'; document.body.classList.toggle('riding', !n); };
  const go = from => { ride = createRide(from ? seed : ++seed, from ? cp.s : 0); if (from) { ride.score = cp.score; ride.time = cp.time; } else cp = { s: 0, score: 0, time: 0 }; mode = 'ride'; audio.start(); audio.pause(false); panel(null); touch.steer = touch.tuck = touch.slide = 0; $('go').classList.remove('on'); void $('go').offsetWidth; $('go').classList.add('on'); };
  const pause = () => { if (mode === 'ride') { mode = 'paused'; audio.pause(true); panel('paused'); $('perf').textContent = `${Math.round(innerWidth * scale)} × ${Math.round(innerHeight * scale)} pixels, ${Math.round(1 / avg)} frames a second, picture level ${LEVELS.length - level} of ${LEVELS.length}, ${cost.toFixed(1)} ms`; $('resume').focus(); } else if (mode === 'paused') { mode = 'ride'; audio.pause(false); panel(null); } };
  const end = () => { const done = ride.state === 'done', sc = Math.round(ride.score); if (sc > best) { best = sc; store.set('coastroad.best', sc); best$(); } mode = 'over'; $('otitle').textContent = done ? 'You made it down' : ride.why; $('stats').innerHTML = [['Score', sc.toLocaleString()], ['Top speed', Math.round(ride.top * MPH) + ' mph'], ['Close passes', ride.passes], ['Distance', Math.min(100, Math.round(ride.s / FINISH * 100)) + '%']].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join(''); $('again').hidden = done || cp.s === 0; $('again').textContent = 'Retry from ' + Math.round(cp.s / FINISH * 100) + '%'; panel('over'); ($('again').hidden ? $('restart') : $('again')).focus(); };
  $('start').onclick = () => go(false); $('restart').onclick = () => go(false); $('again').onclick = () => go(true); $('resume').onclick = pause; $('quit').onclick = () => go(false); $('pause').onclick = pause;
  let muted = store.get('coastroad.mute') || false; const snd = () => { audio.mute(muted); $('sound').textContent = muted ? 'Sound off' : 'Sound on'; $('sound').setAttribute('aria-pressed', !muted); }; snd(); $('sound').onclick = () => { muted = !muted; store.set('coastroad.mute', muted); snd(); };
  addEventListener('keydown', e => { if (e.target.closest?.('button') && (e.code === 'Space' || e.code === 'Enter')) return; key[e.code] = 1; if (/Arrow|Space/.test(e.code)) e.preventDefault(); if (e.repeat) return; if (e.code === 'Escape' || e.code === 'KeyP') pause(); if (e.code === 'KeyM') $('sound').click(); if (e.code === 'KeyR' && mode !== 'menu') go(cp.s > 0); if (mode === 'menu' && (e.code === 'Space' || e.code === 'Enter')) go(false); });
  addEventListener('keyup', e => key[e.code] = 0); addEventListener('blur', () => { for (const k in key) key[k] = 0; if (mode === 'ride') pause(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'ride') pause(); });
  // touch: drag anywhere on the left to lean, hold the buttons on the right
  const pad = $('pad'); let pid = null, px = 0; pad.addEventListener('pointerdown', e => { pid = e.pointerId; px = e.clientX; try { pad.setPointerCapture(pid); } catch { } }); pad.addEventListener('pointermove', e => { if (e.pointerId === pid) touch.steer = Math.max(-1, Math.min(1, (e.clientX - px) / 62)); }); for (const t of ['pointerup', 'pointercancel']) pad.addEventListener(t, e => { if (e.pointerId === pid) { pid = null; touch.steer = 0; } });
  for (const b of ['tuck', 'slide']) { const el = $('b' + b), s = v => e => { e.preventDefault(); touch[b] = v; el.classList.toggle('down', !!v); }; el.addEventListener('pointerdown', s(1)); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(t, s(0)); }
  const input = () => { let steer = (key.ArrowRight || key.KeyD ? 1 : 0) - (key.ArrowLeft || key.KeyA ? 1 : 0) + touch.steer, tuck = key.ArrowUp || key.KeyW || touch.tuck, slide = key.ArrowDown || key.KeyS || key.Space || touch.slide; for (const p of navigator.getGamepads?.() || []) if (p) { if (Math.abs(p.axes[0]) > .12) steer += p.axes[0]; tuck ||= p.buttons[0]?.pressed || p.buttons[7]?.pressed; slide ||= p.buttons[1]?.pressed || p.buttons[6]?.pressed; } return { steer: Math.max(-1, Math.min(1, steer)), tuck: !!tuck, slide: !!slide }; };
  const pop = (big, small) => { const e = $('pop'); e.innerHTML = ''; const a = document.createElement('b'), b = document.createElement('span'); a.textContent = big; b.textContent = small; e.append(a, b); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); };
  let acc = 0, last = performance.now(), slow = 0, avg = 1 / 60; const fin = gfx.post.fin.uniforms; gfx.post.calm = still;
  function tick(dt) {
    time += dt; if (mode !== 'paused') { acc = Math.min(.1, acc + dt); while (acc >= 1 / 120) { ride.step(1 / 120, mode === 'menu' ? autopilot(ride) : input()); acc -= 1 / 120; } }
    if (mode === 'menu' && (ride.state !== 'ride' || ride.s > 1100)) ride = createRide(3 + (time | 0));
    for (const e of ride.events.splice(0)) { if (mode === 'menu') continue; if (e.t === 'pass') { pop('+' + e.pts, (e.tight ? 'Inches away' : 'Close pass') + (e.combo > 1 ? ' ×' + e.combo : '')); audio.hit('pass'); } if (e.t === 'crash') audio.hit('crash'); }
    if (mode === 'ride') { const c = Math.floor(ride.s / 300) * 300; if (ride.state === 'ride' && c > cp.s && c < FINISH) { cp = { s: c, score: ride.score, time: ride.time }; pop('Checkpoint', Math.round(c / FINISH * 100) + '% down'); } if ((ride.state === 'crash' && ride.crashT > 1.5) || (ride.state === 'done' && (ride.v < 6 || ride.s > FINISH + 14))) end(); }
    fin.hurt.value += ((ride.state === 'crash' && mode !== 'menu' ? 1 : 0) - fin.hurt.value) * Math.min(1, dt * 4);
    gfx.frame(ride, mode === 'paused' ? 0 : dt, time); audio.update(ride, time);
    $('mph').textContent = Math.round(ride.v * MPH); $('score').textContent = Math.round(ride.score).toLocaleString(); $('prog').style.width = Math.min(100, ride.s / FINISH * 100) + '%'; $('combo').textContent = ride.combo > 1 ? '×' + ride.combo : '';
  }
  // if frames run late for a while, check the graphics chip is really the cause (not battery saver) and ease off one level
  function adapt(dt) { if (document.hidden || dt > .5) return; avg += (dt - avg) * .04; slow = avg > 1 / 45 ? slow + 1 : 0; if (slow > 120) { slow = 0; if (level < LEVELS.length - 1 && (cost = measure(ride, 3)) > 16) setLevel(level + 1); } }
  window.game = { gfx, tick, go, get ride() { return ride; }, set ride(r) { ride = r; }, get mode() { return mode; }, setLevel, get info() { return { level, scale: +scale.toFixed(2), tier: gfx.tier, fps: 1 / avg, tris: gfx.R.info.render.triangles, calls: gfx.R.info.render.calls }; }, input, key };
  panel('menu'); $('load').hidden = true; $('ready').hidden = false; $('start').focus({ preventScroll: true });
  last = performance.now(); if (!test) requestAnimationFrame(function loop(t) { requestAnimationFrame(loop); const dt = Math.max(0, (t - last) / 1000); last = t; adapt(dt); tick(Math.min(.1, dt)); });
}
boot().catch(e => { console.error(e); $('stage').textContent = /WebGL|context/i.test(e.message) ? 'This browser could not start 3D graphics. Try Chrome, Edge or Safari with hardware acceleration on.' : 'Something went wrong while loading: ' + e.message + '. Reload to try again.'; });
