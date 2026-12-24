import { createGfx } from './gfx.js';
import { createRide, autopilot } from './sim.js';
import { createAudio } from './audio.js';
import { unpack } from './unpack.js';
import { FINISH } from './world.js';
const $ = id => document.getElementById(id), MPH = 2.23694, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } } };
const FILES = { 't/road_d.jpg': 1812, 't/road_n.jpg': 1485, 't/road_r.jpg': 410, 't/sand_d.jpg': 357, 't/sand_n.jpg': 504, 't/grass_d.jpg': 310, 't/rock_d.jpg': 286, 't/rock_n.jpg': 382, 't/trail_d.jpg': 371, 't/sky.jpg': 270, 'p/suv0.bin': 1003, 'p/suv2.bin': 592, 'p/sedan0.bin': 606, 'p/sedan2.bin': 301, 'p/hatch0.bin': 841, 'p/hatch2.bin': 446, 'p/board2.bin': 160, 'p/suv3.bin': 112, 'p/sedan3.bin': 103, 'p/hatch3.bin': 131, 'p/rock0l.bin': 1, 'p/rock2l.bin': 1, 'p/boulderl.bin': 11, 'p/cliffl.bin': 31, 'm/shoe.bin': 324, 't/shoe_d.jpg': 138, 't/shoe_n.jpg': 243, 't/shoe_r.jpg': 9, 'p/rock0m.bin': 3, 'p/rock2m.bin': 2, 'p/boulder.bin': 73, 'p/cliff.bin': 171, 'a/roll.mp3': 140, 'a/skid.mp3': 51, 'a/gravel.mp3': 50, 'a/wind.mp3': 288, 'a/sea.mp3': 804, 'a/cloth.mp3': 114, 'a/car.mp3': 42, 'a/pass.mp3': 48, 'a/horn.mp3': 11, 'a/crash.mp3': 40, 'a/rail.mp3': 17, 'a/board.mp3': 31, 'a/fall1.mp3': 13, 'a/fall2.mp3': 12, 'a/fall3.mp3': 8, 'a/stones.mp3': 19, 'a/woosh.mp3': 17, 'a/scrape.mp3': 16, 'a/bump1.mp3': 2, 'a/bump2.mp3': 2, 'a/bump3.mp3': 2 };
const total = Object.values(FILES).reduce((a, b) => a + b, 0) * 1000; let got = 0;
const show = (p, t) => { $('bar').style.width = (p * 100).toFixed(1) + '%'; $('stage').textContent = t; };
async function get(p) { const r = await fetch(p); if (!r.ok) throw new Error('Could not load ' + p); const out = []; const rd = r.body.getReader(); for (; ;) { const { done, value } = await rd.read(); if (done) break; out.push(value); got += value.length; show(Math.min(.7, got / total * .7), 'Loading the road, ' + Math.min(99, got / total * 100 | 0) + '%'); } const b = new Blob(out); return p.endsWith('.jpg') ? b : await b.arrayBuffer(); }

async function boot() {
  const names = Object.keys(FILES), files = {}; await Promise.all(names.map(async n => { const f = await get(n); files[n.replace('p/', 'm/')] = n.startsWith('p/') ? await unpack(f) : f; }));
  const gfx = await createGfx($('c'), files, show), audio = await createAudio(files);
  const phone = matchMedia('(pointer: coarse)').matches, test = /test/.test(location.search);
  // quality levels: detail, and how many million pixels to draw. The lowest one still looks sharp on a phone.
  const LAST = 7, TOP = phone ? 2 : 0; const LEVELS = [[2, 3.6], [2, 2.6], [2, 1.9], [2, 1.5], [1, 1.2], [1, .95], [1, .75], [0, .6]]; let level = 0, scale = 1, out = 0, cost = 0, want = null, resized = false;
  const fit = keep => { scale = Math.min(devicePixelRatio || 1, Math.sqrt(LEVELS[level][1] * 1e6 / (innerWidth * innerHeight))); if (!keep) out = scale; gfx.size(innerWidth, innerHeight, scale, out); };
  const setLevel = (n, keep) => { level = Math.max(0, Math.min(LEVELS.length - 1, n)); if (gfx.tier !== LEVELS[level][0]) gfx.tier = LEVELS[level][0]; fit(keep); };
  const gl = gfx.R.getContext(), px4 = new Uint8Array(4), finish = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px4); };
  // how long the graphics chip really needs for one frame, in milliseconds
  const measure = (g, n) => { const a = []; for (let i = 0; i < n; i++) { finish(); const t = performance.now(); gfx.frame(g, .016, i * .016); finish(); a.push(performance.now() - t); } return a.sort((x, y) => x - y)[n >> 1]; };
  async function tune() { // try a busy scene while loading and settle on the sharpest level that keeps up
    const g = createRide(3, 700); g.v = 18; g.cars = ['suv', 'sedan', 'hatch'].map((kind, i) => ({ id: 900 + i, kind, tint: i, s: g.s + 9 + i * 9, d: i % 2 ? 1.8 : -1.8, dir: i % 2 ? 1 : -1, v: 8, gap: 9 }));
    const limit = phone ? 8 : 11.5; setLevel(LEVELS.length - 1); measure(g, 2); for (let l = TOP; l < LEVELS.length; l++) { show(.97 + l * .003, 'Tuning the picture for your device'); await new Promise(r => setTimeout(r)); setLevel(l); if (gfx.frame(g, .016, 0), finish(), cost = measure(g, 5), cost < limit) break; if (cost > 120) { setLevel(LEVELS.length - 1); break; } } }
  await gfx.warm(p => show(.96 + p * .01, 'Warming up')); if (test) setLevel(phone ? 4 : 5); else await tune();
  addEventListener('resize', () => { resized = true; });
  let mode = 'menu', ride = createRide(3), seed = 1, time = 0, cp = { s: 0, score: 0, time: 0 }, best = store.get('coastroad.best') || 0; const key = {}, touch = { steer: 0, tuck: 0, slide: 0 };
  const best$ = () => { $('best').textContent = best ? 'Best score ' + best.toLocaleString() : ''; }; best$();
  const panel = n => { for (const p of ['menu', 'over', 'paused']) $(p).hidden = p !== n; $('hud').hidden = n === 'menu'; document.body.classList.toggle('riding', !n); };
  const go = from => { ride = createRide(from ? seed : ++seed, from ? cp.s : 0); if (from) { ride.score = cp.score; ride.time = cp.time; } else cp = { s: 0, score: 0, time: 0 }; mode = 'ride'; audio.start(); audio.pause(false); panel(null); touch.steer = touch.tuck = touch.slide = 0; $('go').classList.remove('on'); void $('go').offsetWidth; $('go').classList.add('on'); };
  const pause = () => { if (mode === 'ride') { mode = 'paused'; audio.pause(true); panel('paused'); $('perf').textContent = `${Math.round(innerWidth * scale)} × ${Math.round(innerHeight * scale)} pixels, ${Math.round(1 / avg)} frames a second, picture level ${LEVELS.length - level} of ${LEVELS.length}, ${cost.toFixed(1)} ms`; $('resume').focus(); } else if (mode === 'paused') { mode = 'ride'; audio.pause(false); panel(null); } };
  const end = () => { const done = ride.state === 'done', sc = Math.round(ride.score); if (sc > best) { best = sc; store.set('coastroad.best', sc); best$(); } mode = 'over'; $('otitle').textContent = done ? 'You made it down' : ride.why; $('stats').innerHTML = [['Score', sc.toLocaleString()], ['Top speed', Math.round(ride.top * MPH) + ' mph'], ['Close passes', ride.passes], ['Distance', Math.min(100, Math.round(ride.s / FINISH * 100)) + '%']].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join(''); $('again').hidden = done || cp.s === 0; $('again').textContent = 'Retry from ' + Math.round(cp.s / FINISH * 100) + '%'; panel('over'); ($('again').hidden ? $('restart') : $('again')).focus(); };
  $('start').onclick = () => go(false); $('restart').onclick = () => go(false); $('again').onclick = () => go(true); $('resume').onclick = pause; $('quit').onclick = () => go(false); $('pause').onclick = pause;
  // stance: which foot rides in front
  let goofy = store.get('coastroad.goofy') === true; const stance = v => { goofy = gfx.goofy = v; store.set('coastroad.goofy', v); $('regular').setAttribute('aria-checked', !v); $('goofy').setAttribute('aria-checked', v); $('regular').tabIndex = v ? -1 : 0; $('goofy').tabIndex = v ? 0 : -1; }; stance(goofy);
  $('regular').onclick = () => stance(false); $('goofy').onclick = () => stance(true); $('stance').onkeydown = e => { if (/Arrow/.test(e.code)) { stance(!goofy); $(goofy ? 'goofy' : 'regular').focus(); e.preventDefault(); e.stopPropagation(); } };
  const home = () => { audio.pause(false); ride = createRide(3 + (time | 0)); mode = 'menu'; panel('menu'); $('start').focus({ preventScroll: true }); }; $('home1').onclick = $('home2').onclick = home;
  // music on or off, on the menu and while paused
  let music = store.get('coastroad.music') !== false; const setMusic = v => { music = v; audio.music(v); store.set('coastroad.music', v); for (const b of ['song1', 'song2']) { $(b).textContent = v ? 'Music on' : 'Music off'; $(b).setAttribute('aria-pressed', v); } }; setMusic(music);
  $('song1').onclick = $('song2').onclick = () => setMusic(!music);
  for (const ev of ['click', 'keydown', 'touchend']) addEventListener(ev, () => audio.start(), { capture: true, passive: true });
  addEventListener('click', e => { if (e.target.closest?.('.panel button')) audio.hit('tap'); });
  let muted = store.get('coastroad.mute') || false; const snd = () => { audio.mute(muted); $('sound').textContent = muted ? 'Sound off' : 'Sound on'; $('sound').setAttribute('aria-pressed', !muted); }; snd(); $('sound').onclick = () => { muted = !muted; store.set('coastroad.mute', muted); snd(); };
  addEventListener('keydown', e => { if (e.target.closest?.('button') && (e.code === 'Space' || e.code === 'Enter')) return; key[e.code] = 1; if (/Arrow|Space/.test(e.code)) e.preventDefault(); if (e.repeat) return; if (e.code === 'Escape' || e.code === 'KeyP') pause(); if (e.code === 'KeyM') $('sound').click(); if (e.code === 'KeyR' && mode !== 'menu') go(cp.s > 0); if (mode === 'menu' && (e.code === 'Space' || e.code === 'Enter')) go(false); });
  addEventListener('keyup', e => key[e.code] = 0); addEventListener('blur', () => { for (const k in key) key[k] = 0; if (mode === 'ride') pause(); }); document.addEventListener('visibilitychange', () => { audio.sleep(document.hidden); if (document.hidden && mode === 'ride') pause(); });
  // touch: drag anywhere on the left to lean, hold the buttons on the right
  const pad = $('pad'); let pid = null, px = 0; pad.addEventListener('pointerdown', e => { pid = e.pointerId; px = e.clientX; try { pad.setPointerCapture(pid); } catch { } }); pad.addEventListener('pointermove', e => { if (e.pointerId === pid) touch.steer = Math.max(-1, Math.min(1, (e.clientX - px) / 62)); }); for (const t of ['pointerup', 'pointercancel']) pad.addEventListener(t, e => { if (e.pointerId === pid) { pid = null; touch.steer = 0; } });
  for (const b of ['tuck', 'slide']) { const el = $('b' + b), s = v => e => { e.preventDefault(); touch[b] = v; el.classList.toggle('down', !!v); }; el.addEventListener('pointerdown', s(1)); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(t, s(0)); }
  const input = () => { let steer = (key.ArrowRight || key.KeyD ? 1 : 0) - (key.ArrowLeft || key.KeyA ? 1 : 0) + touch.steer, tuck = key.ArrowUp || key.KeyW || touch.tuck, slide = key.ArrowDown || key.KeyS || key.Space || touch.slide; for (const p of navigator.getGamepads?.() || []) if (p) { if (Math.abs(p.axes[0]) > .12) steer += p.axes[0]; tuck ||= p.buttons[0]?.pressed || p.buttons[7]?.pressed; slide ||= p.buttons[1]?.pressed || p.buttons[6]?.pressed; } return { steer: Math.max(-1, Math.min(1, steer)), tuck: !!tuck, slide: !!slide, goofy }; };
  const pop = (big, small) => { const e = $('pop'); e.innerHTML = ''; const a = document.createElement('b'), b = document.createElement('span'); a.textContent = big; b.textContent = small; e.append(a, b); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); };
  let last = performance.now(), avg = 1 / 60; const fin = gfx.post.fin.uniforms; gfx.post.calm = still;
  // times five real frames, so checking never draws anything extra or disturbs the view
  let probe = null; const time5 = done => { probe = { a: [], done }; };
  const drawFrame = (dt, t) => { if (!probe) return gfx.frame(ride, dt, t); finish(); const t0 = performance.now(); gfx.frame(ride, dt, t); finish(); probe.a.push(performance.now() - t0); if (probe.a.length === 5) { const p = probe; probe = null; cost = p.a.sort((x, y) => x - y)[2]; p.done(cost); } };
  let shown = ''; const put = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
  function tick(dt) {
    // Any change of picture size happens here, just before a frame is drawn. Resizing the canvas wipes it, so doing it
    // after drawing shows one black frame. Mid-ride the canvas keeps its size and only what is drawn inside it changes.
    if (resized) { resized = false; fit(); } if (want !== null) { const n = want; want = null; setLevel(n, mode === 'ride'); }
    time += dt; if (mode !== 'paused') { const n = Math.max(1, Math.round(dt * 120)); if (dt > 0) for (let i = 0; i < n; i++) ride.step(dt / n, mode === 'menu' ? { ...autopilot(ride), goofy } : input()); }
    if (mode === 'menu' && (ride.state === 'done' || ride.state === 'crash' || ride.s > 1100)) ride = createRide(3 + (time | 0));
    for (const e of ride.events.splice(0)) { if (mode === 'menu') continue; if (e.t === 'pass') { pop('+' + e.pts, (e.tight ? 'Inches away' : 'Close pass') + (e.combo > 1 ? ' ×' + e.combo : '')); audio.hit('pass', 5, e); } if (e.t === 'horn') audio.hit('horn', 5, e); if (e.t === 'done') audio.hit('done'); if (e.t === 'crash') { audio.hit('crash', e.f, e); $('go').classList.remove('on'); } if (e.t === 'thud') { audio.hit('thud', e.f, e); (ride.fxq ||= []).push(e); } if (e.t === 'scrape') { audio.hit('scrape', e.f); (ride.fxq ||= []).push(e); } }
    if (mode === 'ride' && ride.off && ride.balance < .8 && !ride.warned) { ride.warned = 1; pop('Gravel', 'Steer back before you lose it'); audio.hit('warn'); } if (!ride.off) ride.warned = 0;
    if (mode === 'ride') { const c = Math.floor(ride.s / 300) * 300; if (ride.state === 'ride' && c > cp.s && c < FINISH) { cp = { s: c, score: ride.score, time: ride.time }; audio.hit('check'); pop('Checkpoint', Math.round(c / FINISH * 100) + '% down'); } if ((ride.state === 'crash' && (ride.body.still > .5 || ride.crashT > 4.5 || ride.body.h < -9)) || (ride.state === 'done' && (ride.v < 6 || ride.s > FINISH + 14))) end(); }
    fin.rush.value = ride.state === 'ride' ? ride.tuck * Math.min(1, ride.v / 24) : 0;
    fin.hurt.value += ((ride.state === 'crash' && mode !== 'menu' ? Math.min(1, .25 + ride.crashT * .25) : 0) - fin.hurt.value) * Math.min(1, dt * 4);
    drawFrame(mode === 'paused' ? 0 : dt, time); audio.update(ride, time, mode);
    // the numbers change ten times a second: redrawing soft-shadowed text every frame costs the phone real time
    const k = mode + Math.floor(time * 10); if (k !== shown) { shown = k; put('mph', '' + Math.round(ride.v * MPH)); put('score', Math.round(ride.score).toLocaleString()); put('combo', ride.combo > 1 ? '×' + ride.combo : ''); $('prog').style.transform = `scaleX(${Math.min(1, ride.s / FINISH).toFixed(3)})`; }
  }
  // Keeps the sharpest picture that runs smoothly. Mid-ride it only ever eases off, and quickly, when frames start
  // arriving late. It tries for a sharper picture again on the menu, on pause and after a run, never while you ride.
  // A level that turned out too heavy is left alone for longer each time.
  let lates = 0, calm = 0, settle = 1, lastMode = '', nextUp = 0, capped = 0, seen = 0, even = 0; const tooHeavy = {}, budget = phone ? 8.5 : 11.5;
  const easeOff = () => { const now = performance.now(); tooHeavy[level] = (tooHeavy[level] || 0) + 1; nextUp = now + 20000 * 2 ** Math.min(4, tooHeavy[level]); lates = Math.min(lates, .05); settle = .4; seen = even = calm = 0; want = level + 1; };
  function adapt(dt) {
    if (document.hidden || dt > .5 || probe || want !== null) return; const now = performance.now(), late = dt > .0235 ? 1 : 0;
    if (mode !== lastMode) { lastMode = mode; settle = .7; } if (settle > 0) { settle -= dt; return; } // starting and stopping always costs a frame or two
    seen++; even = Math.abs(dt - 1 / 30) < .005 ? even + 1 : 0; avg += (dt - avg) * .04; lates += (late - lates) * .025; calm = lates < .04 ? calm + dt : 0; if (capped && (lates < .5 || now > capped)) capped = 0;
    if (lates > .13 && !capped) {
      if (level >= LAST || seen < 12 || (even > 2 && even < 12)) return;
      // An even 30 a second is usually battery saver, not a struggling graphics chip: time a few frames to find out.
      if (even >= 12) { even = 0; time5(c => { if (c < 20) { capped = performance.now() + 30000; seen = even = 0; } else easeOff(); }); } else easeOff(); return;
    }
    if (mode === 'ride' || level <= TOP || calm < 1.2 || now < nextUp) return; calm = 0;
    const same = LEVELS[level - 1][0] === LEVELS[level][0];
    time5(c => { const more = LEVELS[level - 1][1] / LEVELS[level][1], guess = c * (.35 + .65 * more) * (same ? 1 : 1.2); if (guess < budget) want = level - 1; else nextUp = performance.now() + 20000; });
  }
  window.game = { gfx, audio, adapt, tick, go, get ride() { return ride; }, set ride(r) { ride = r; }, get mode() { return mode; }, setLevel, get info() { return { level, scale: +scale.toFixed(2), tier: gfx.tier, fps: 1 / avg, tris: gfx.R.info.render.triangles, calls: gfx.R.info.render.calls }; }, input, key };
  panel('menu'); $('load').hidden = true; $('ready').hidden = false; $('start').focus({ preventScroll: true });
  last = performance.now(); if (!test) requestAnimationFrame(function loop(t) { requestAnimationFrame(loop); let dt = Math.max(0, (t - last) / 1000); last = t; adapt(dt); for (const h of [1 / 60, 1 / 120, 1 / 30]) if (Math.abs(dt - h) < h * .22) { dt = h; break; } tick(Math.min(.1, dt)); });
}
boot().catch(e => { console.error(e); $('stage').textContent = /WebGL|context/i.test(e.message) ? 'This browser could not start 3D graphics. Try Chrome, Edge or Safari with hardware acceleration on.' : 'Something went wrong while loading: ' + e.message + '. Reload to try again.'; });
