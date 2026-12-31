// Ties it together: loading, the ride loop, input, automatic picture quality and moving between pages.
import { createGfx } from './gfx.js';
import { createRide, autopilot } from './sim.js';
import { createAudio } from './audio.js';
import { unpack } from './unpack.js';
import { setWorld, FINISH } from './world.js';
import { SETTINGS, LEVELS, roadOf, goalMet, goalText, byId } from './levels.js';
import { setupOf } from './gear.js';
import { save, store, restore, loadSave, nextLevel, settle, levelOpen, finished } from './progress.js';
import { createUI, $, el, star, money, goalList, far, quick } from './ui.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wait = ms => new Promise(r => setTimeout(r, ms));
const MODELS = ['suv0', 'suv2', 'suv3', 'sedan0', 'sedan2', 'sedan3', 'hatch0', 'hatch2', 'hatch3', 'rock0l', 'rock2l', 'boulderl', 'cliffl', 'rock0m', 'rock2m', 'boulder', 'cliff'];
const TIPS = ['Tuck on the straights. Let go before the bend.', 'Steer first, then slide: the board swings the way you steer.', 'The closer the pass, the more it pays.', 'Gravel throws the board around. Steer back to the road before you lose it.', 'A streak lasts seven seconds. Keep passing cars.', 'Big soft wheels forgive gravel. Small hard ones love to slide.', 'Long slides pay out when you let go.', 'A crash still pays most of what you earned.'];
const phone = matchMedia('(pointer: coarse)').matches, test = /test/.test(location.search), stillness = matchMedia('(prefers-reduced-motion: reduce)').matches;
const files = {}; let got = 0, expect = 6.4e6, shown = 0;
const bar = (p, t) => { shown = clamp(p, 0, 1); $('loadbar').style.transform = `scaleX(${shown.toFixed(3)})`; if (t) $('stage').textContent = t; };
// everything the game needs comes through here, with a second try for a dropped connection
// (on the web page the models come bundled: window.PACK says which bundle holds each file, and where)
const packs = {};
async function get(p) {
  const k = window.PACK?.[p]; if (k) { const b = await (packs[k[0]] ||= get(k[0])).catch(e => { delete packs[k[0]]; throw e; }), part = b.slice(k[1], k[1] + k[2]); return /\.(jpg|webp)$/.test(p) ? new Blob([part]) : part; }
  for (let n = 0; ; n++) try {
    const r = await fetch(p); if (!r.ok) throw new Error('Could not load ' + p); const out = [], rd = r.body.getReader(); for (; ;) { const { done, value } = await rd.read(); if (done) break; out.push(value); got += value.length; if (loading) bar(Math.min(.72, got / expect * .72)); }
    const b = new Blob(out); return /\.(jpg|webp)$/.test(p) ? b : await b.arrayBuffer();
  } catch (e) { if (n >= 2) throw e; await wait(500 * (n + 1)); }
}
let loading = true;

async function boot() {
  try { window.Capacitor?.Plugins?.StatusBar?.hide().catch(() => { }); } catch { }
  await restore(); loadSave(); const S = save.set;
  const sounds = createAudio.files.map(async f => { try { files[f] = await get(f); } catch { } });
  await Promise.all([...MODELS.map(async n => { files[`m/${n}.bin`] = await unpack(await get(`p/${n}.bin`)); }), ...sounds]);
  const gfx = await createGfx($('c'), files, get, (p, t) => bar(.72 + p * .1)), audio = await createAudio(files, get); await gfx.rig.set(save.gear);
  // ---------- picture quality: detail, and how many million pixels to draw. The lowest one still looks sharp on a phone.
  const LEVELS_Q = [[2, 3.6], [2, 2.6], [2, 1.9], [2, 1.5], [1, 1.2], [1, .95], [1, .75], [0, .6]], TOPS = { auto: phone ? 2 : 0, sharp: phone ? 1 : 0, smooth: phone ? 5 : 4 }; let q = 0, scale = 1, out = 0, cost = 0, want = null, resized = false; const LAST = 7, top = () => TOPS[S.picture] ?? 2;
  const fit = keep => { scale = Math.min(devicePixelRatio || 1, Math.sqrt(LEVELS_Q[q][1] * 1e6 / (innerWidth * innerHeight))); if (!keep) out = scale; gfx.size(innerWidth, innerHeight, scale, out); };
  const setQ = (n, keep) => { q = clamp(n, 0, LAST); if (gfx.tier !== LEVELS_Q[q][0]) gfx.tier = LEVELS_Q[q][0]; fit(keep); };
  const gl = gfx.R.getContext(), px4 = new Uint8Array(4), finish = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px4); };
  const measure = (g, n) => { const a = []; for (let i = 0; i < n; i++) { finish(); const t = performance.now(); gfx.frame(g, .016, i * .016); finish(); a.push(performance.now() - t); } return a.sort((x, y) => x - y)[n >> 1]; };
  // draws a busy scene behind the loading screen and settles on the sharpest level that keeps up
  async function tune(from) {
    const g = createRide(3, 0); g.v = 18; g.cars = ['suv', 'sedan', 'hatch'].map((kind, i) => ({ id: 900 + i, kind, tint: i, s: g.s + 9 + i * 9, d: i % 2 ? 1.8 : -1.8, dir: i % 2 ? 1 : -1, v: 8, gap: 9 })); const limit = phone ? 8 : 11.5;
    if (from === undefined) { setQ(LAST); measure(g, 2); } for (let l = clamp(from ?? top(), top(), LAST); l <= LAST; l++) { await wait(0); setQ(l); gfx.frame(g, .016, 0); finish(); cost = measure(g, 5); if (cost < limit) break; if (cost > 120) { setQ(LAST); break; } }
  }
  addEventListener('resize', () => { resized = true; });

  // ---------- the ride
  let mode = 'menu', ride = null, level = nextLevel(), endless = false, seed = 1, time = 0, cp = null, paid = 0, tries = 0, met = [], lesson = null, busy = false, built = '', tuned = false, startAt = 0, endAt = 0;
  const key = {}, touch = { steer: 0, tuck: 0, slide: 0 }, setup = () => setupOf(save.gear);
  const calm = () => { gfx.post.calm = stillness || S.calm; };
  const veil = async on => { $('fade').classList.toggle('on', on); if (on) await wait(230); };
  // load a road if it is not the one already built, then make sure its start is ready
  async function road(l, end, from) {
    const id = l.id + (end ? '+' : ''); level = l; endless = end; game.level = l; setWorld(roadOf(l, end));
    if (id !== built) {
      loading = false; busy = true; built = ''; const set = SETTINGS.find(s => s.id === l.set); $('loadname').textContent = l.name; $('load').classList.add('solid'); $('loadtip').textContent = tuned ? TIPS[Math.random() * TIPS.length | 0] : ''; if (tuned) bar(0); $('stage').textContent = end ? set.name + ', endless' : set.name; ui.show('load'); await wait(30);
      const a = tuned ? 0 : .80; await gfx.world(l.look, p => bar(a + (.94 - a) * p), from); await gfx.warm(p => bar(.94 + p * .04)); const c = l.set; if (test) setQ(phone ? 4 : 5); else await tune(tuned ? Math.max(top(), q - 1) : undefined); await audio.place(c, l.look); tuned = true; built = id; busy = false; $('load').classList.remove('solid');
    } else if (!gfx.readyAt(from)) { busy = true; await gfx.build(from, 180); busy = false; }
  }
  const fresh = from => { ride = createRide(++seed, from, setup()); ride.from = from; };
  const run = () => { mode = 'ride'; met = []; endAt = 0; touch.steer = touch.tuck = touch.slide = 0; startAt = time; ui.show(null); audio.start(); audio.pause(false); $('goals').classList.remove('dim'); $('pop').classList.remove('on'); hudGoals(true); last = performance.now(); };
  async function play(l, end = false) {
    if (busy) return; audio.start(); busy = true; await veil(true); busy = false; try { await road(l, end, 0); } catch (e) { return fail(e, () => play(l, end)); } cp = null; paid = 0; tries = 0; fresh(0); if (!save.taught) { lesson = { step: 0, t: 0, l: 0, r: 0 }; ride.nextIn = ride.nextSame = 1e9; } else lesson = null; run(); if (!lesson && !end) say(l.name, ''); await veil(false);
  }
  // back on the board straight after a fall: from the last checkpoint, with a little less score each time
  async function retry(fromTop) {
    if (busy) return; const c = fromTop ? null : cp; busy = true; await veil(true); busy = false; await road(level, endless, c ? c.s : 0); fresh(c ? c.s : 0); if (c) { Object.assign(ride, c.had, { score: Math.round(c.score * .85) }); ride.had = { passes: c.had.passes, tight: c.had.tight }; ride.scrapes = Math.max(1, ride.scrapes); tries++; } else { cp = null; paid = 0; tries = 0; } if (lesson) { lesson = { step: 0, t: 0, l: 0, r: 0 }; ride.nextIn = ride.nextSame = 1e9; } run(); await veil(false);
  }
  const snap = s => { const { time: t, passes, tight, comboBest, offT, scrapes, slideBest, top: v } = ride; cp = { s, score: ride.score, had: { time: t, passes, tight, comboBest, offT, scrapes, slideBest, top: v } }; };
  const fail = (e, again) => { console.error(e); busy = false; built = ''; $('stage').textContent = 'That road did not load. Check your connection.'; $('loadtip').replaceChildren(el('button', { class: 'main', onclick: again }, 'Try again')); veil(false); ui.show('load'); };
  const pause = () => { if (mode === 'ride' && ride.state === 'ride') { mode = 'paused'; audio.pause(true); goalList($('pgoals'), level, level.goals.map((g, i) => save.stars[level.id]?.[i] || goalMet(g, ride))); $('pgoals').hidden = endless; ui.show('paused'); $('resume').focus({ preventScroll: true }); } else if (mode === 'paused') { if (ui.page !== 'paused') return ui.back(); mode = 'ride'; audio.pause(false); ui.show(null); last = performance.now(); } };
  function end() {
    if (mode !== 'ride') return; mode = 'over'; endAt = time; const r = settle(level, ride, endless, paid), done = r.done, i = LEVELS.indexOf(level), next = LEVELS[i + 1]; paid = r.paid; if (lesson && done) learned();
    $('otitle').textContent = done ? (r.fresh[0] ? level.name + ' complete' : 'You made it down') : ride.why; $('osub').textContent = endless ? `${far(ride.s)} down ${level.name}` + (r.far ? ', your furthest yet' : `. Your furthest is ${far(save.endless[level.id].dist)}`) : r.record ? 'A new best score' : '';
    $('ogoals').hidden = endless; if (!endless) goalList($('ogoals'), level, save.stars[level.id] || [0, 0, 0], r.fresh);
    $('ostats').replaceChildren(...[['Score', r.score.toLocaleString()], ['Top speed', quick(ride.top)], ['Close passes', ride.passes], !endless && !done && ['Got to', Math.round(ride.s / FINISH * 100) + '%'], done && ['Time', Math.floor(ride.time / 60) + ':' + String(Math.floor(ride.time % 60)).padStart(2, '0')]].filter(Boolean).map(([a, b]) => el('div', {}, el('dt', {}, a), el('dd', {}, String(b)))));
    $('ocash').replaceChildren(...r.lines.map(([a, n]) => el('div', {}, el('dt', {}, a), el('dd', {}, '+' + money(n)))), el('div', { class: 'sum' }, el('dt', {}, 'Cash'), el('dd', {}, money(save.cash))));
    $('onews').textContent = r.opened.join('. '); const go = done && !endless && next && levelOpen(next), can = !done && cp && cp.s > 0; $('again').textContent = can ? `Retry from ${Math.round(cp.s / FINISH * 100)}%` : go ? 'Next: ' + next.name : endless ? 'Go again' : done ? 'Ride it again' : 'Try again'; $('again').onclick = () => can ? retry(false) : go ? play(next) : retry(true);
    const e = done && !endless ? go : false; $('onward').hidden = !done || endless; $('onward').textContent = 'Endless'; $('onward').onclick = () => play(level, true); $('top').hidden = !(can || go); $('top').textContent = go ? 'Ride it again' : 'From the top'; $('top').onclick = () => retry(true); ui.show('over'); $('again').focus({ preventScroll: true }); if (r.fresh.some(Boolean) || r.feats.length) { audio.hit('done'); buzz('good'); }
  }
  async function home() { if (busy) return; await veil(true); audio.pause(false); const n = nextLevel(); mode = 'menu'; if (built === '') { try { await road(n, false, 0); } catch (e) { return fail(e, home); } } fresh(0); cruise(); ui.show('menu'); await veil(false); $('play').focus({ preventScroll: true }); }
  const cruise = () => { ride = createRide(3 + (time | 0), 0); if (!gfx.readyAt(0)) gfx.build(0, 120); };

  // ---------- phone buzz and tilt
  const H = window.Capacitor?.Plugins?.Haptics, buzz = (k, f = 1) => { if (!S.buzz) return; try { if (H) k === 'good' ? H.notification({ type: 'SUCCESS' }) : H.impact({ style: k === 'crash' ? 'HEAVY' : f > .6 ? 'MEDIUM' : 'LIGHT' }); else navigator.vibrate?.(k === 'crash' ? [60, 40, 90] : k === 'good' ? [20, 50, 20] : Math.round(10 + 14 * f)); } catch { } };
  let tilt = null, zero = null, heard = 0; const onTilt = e => { if (e.gamma === null) return; heard = performance.now(); const a = (screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI / 180, b = e.beta * Math.PI / 180, g = e.gamma * Math.PI / 180, x = Math.cos(b) * Math.sin(g), y = -Math.sin(b); tilt = Math.asin(clamp(x * Math.cos(a) - y * Math.sin(a), -1, 1)); };
  async function useTilt(on) { removeEventListener('deviceorientation', onTilt); tilt = null; if (!on) return; try { if (DeviceOrientationEvent.requestPermission && await DeviceOrientationEvent.requestPermission() !== 'granted') throw 0; addEventListener('deviceorientation', onTilt); await wait(900); if (!heard) throw 0; game.tiltNote = ''; } catch { removeEventListener('deviceorientation', onTilt); S.tilt = false; store(); game.tiltNote = 'This phone or app will not share its tilt here'; if (ui.page === 'settings') ui.show('settings'); } }

  // ---------- the garage: a slow turntable you can spin with a finger
  const VIEWS = { deck: { yaw: 1.15, roll: .62, pitch: 0, lift: .42, side: 0, high: .15, dist: 2.0, feet: 0, aim: .06, fov: 40, glow: 1.35 }, art: { yaw: 1.25, roll: -1.30, pitch: 0, lift: .45, side: 0, high: .15, dist: 2.0, feet: 0, aim: .06, fov: 40, glow: 1.35 }, trucks: { yaw: .55, roll: -1.05, pitch: 0, lift: .42, side: 0, high: .16, dist: 1.35, feet: 0, aim: .06, fov: 40, glow: 1.35 }, wheels: { yaw: .95, roll: .12, pitch: 0, lift: .36, side: 0, high: .14, dist: 1.45, feet: 0, aim: .05, fov: 40, glow: 1.35 }, shoes: { yaw: 1.25, roll: .40, pitch: 0, lift: .36, side: 0, high: .16, dist: 1.3, feet: 1, aim: .13, fov: 40, glow: 1.35 } };
  const OF = { deck: 'deck', stain: 'art', grip: 'deck', art: 'art', trucks: 'trucks', metal: 'trucks', wheels: 'wheels', urethane: 'wheels', shoes: 'shoes', dye: 'shoes', skin: 'shoes' }; let view = null, spin = 0, spinV = 0, held = false;
  const stage = dt => { if (!view) { gfx.stage = null; return; } const v = VIEWS[view], wide = innerWidth > innerHeight || innerWidth >= 760 && innerHeight >= 380, near = innerWidth / innerHeight < .75 ? 1.62 * Math.max(1, .557 * innerHeight / innerWidth) : 1, t = { ...v, glow: v.glow * (level?.look === 'dusk' ? .72 : 1), dist: v.dist * near * (wide ? 1.15 : 1), ox: wide ? -.42 : 0, oy: wide ? 0 : .50 }; const c = gfx.stage ||= { ...t }, k = 1 - Math.exp(-dt * 7); if (!held) { spin += spinV * dt; spinV += ((stillness ? 0 : .22) - spinV) * Math.min(1, dt * 1.5); } for (const n in t) if (n !== 'yaw') c[n] += (t[n] - c[n]) * k; c.base = (c.base ?? t.yaw) + (t.yaw - (c.base ?? t.yaw)) * k; c.yaw = c.base + spin; };
  let gx = 0, gt = 0; const spinner = $('spin'); spinner.addEventListener('pointerdown', e => { held = true; gx = e.clientX; gt = e.timeStamp; spinV = 0; try { spinner.setPointerCapture(e.pointerId); } catch { } }); spinner.addEventListener('pointermove', e => { if (!held) return; const d = (e.clientX - gx) * .011; spin += d; spinV = clamp(d / Math.max(.008, (e.timeStamp - gt) / 1000), -9, 9); gx = e.clientX; gt = e.timeStamp; }); for (const t of ['pointerup', 'pointercancel']) spinner.addEventListener(t, () => held = false);

  // ---------- what the pages may ask for
  const game = {
    level, canTilt: 'DeviceOrientationEvent' in window && phone, canBuzz: phone && !!(H || navigator.vibrate), tiltNote: '',
    play, dress: g => gfx.rig.set(g), bought() { audio.hit('buy'); buzz('good'); },
    view(slot) { const was = view; view = slot ? OF[slot] : null; if (view && !was) { spin = 0; spinV = 0; if (ride.state !== 'ride' || mode === 'over') { const s = clamp(ride.s, 0, FINISH === Infinity ? ride.s : FINISH - 5); ride = createRide(3, Math.max(0, s - 3)); } ride.cars.length = 0; ride.haz.length = 0; Object.assign(ride, { d: 1.6, v: 0, yaw: 0, lean: 0, slide: 0, commit: 0, tuck: 0, balance: 1, off: false }); } },
    settings() { calm(); audio.music(S.music); audio.mute(!S.sound); gfx.goofy = S.goofy; $('unit').textContent = S.units === 'mph' ? 'mph' : 'km/h'; if (S.tilt !== !!game.tilting) { game.tilting = S.tilt; useTilt(S.tilt); } if (game.pic !== S.picture) { if (game.pic) { want = S.picture === 'smooth' ? Math.max(q, top()) : top(); lates = 0; nextUp = 0; for (const k in tooHeavy) delete tooHeavy[k]; } game.pic = S.picture; } },
    perf: () => `Drawing ${Math.round(innerWidth * scale)} × ${Math.round(innerHeight * scale)} pixels at ${Math.round(1 / avg)} frames a second (level ${LAST + 1 - q} of ${LAST + 1}, ${cost.toFixed(1)} ms).`
  };
  const ui = createUI(game);
  $('play').onclick = () => play(nextLevel()); $('resume').onclick = $('pause').onclick = pause; $('redo').onclick = () => { mode = 'ride'; retry(true); }; for (const b of document.querySelectorAll('.home')) b.onclick = () => { if (mode === 'paused') { mode = 'ride'; settleQuietly(); } home(); };
  const settleQuietly = () => { settle(level, Object.assign(ride, { why: '' }), endless, paid); save.total.crashes--; store(); };
  for (const ev of ['click', 'keydown', 'touchend']) addEventListener(ev, () => audio.start(), { capture: true, passive: true });
  addEventListener('click', e => { if (e.target.closest?.('button') && !e.target.closest('#touch')) audio.hit('tap'); });

  // ---------- controls
  addEventListener('keydown', e => { if (e.target.closest?.('button') && (e.code === 'Space' || e.code === 'Enter')) return; if (e.target.matches?.('input')) return; key[e.code] = 1; if (mode === 'ride' && /Arrow|Space/.test(e.code)) e.preventDefault(); if (e.repeat) return; if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'ride' || mode === 'paused') pause(); else if (!$('bar').hidden) ui.back(); } if (e.code === 'KeyM') { S.sound = !S.sound; store(); game.settings(); } if (e.code === 'KeyR' && (mode === 'ride' || mode === 'over') && !busy) { if (mode === 'ride' && ride.state === 'crash') end(); retry(!(cp && ride.state !== 'done')); } });
  addEventListener('keyup', e => key[e.code] = 0); addEventListener('blur', () => { for (const k in key) key[k] = 0; if (mode === 'ride') pause(); }); document.addEventListener('visibilitychange', () => { audio.sleep(document.hidden); if (document.hidden && mode === 'ride') pause(); });
  // touch: drag anywhere on the left to lean, hold the buttons on the right. After a fall, a tap goes straight to the result
  const pad = $('pad'); let pid = null, px = 0; pad.addEventListener('pointerdown', e => { if (ride.state === 'crash' && ride.crashT > .7) return end(); pid = e.pointerId; px = e.clientX; try { pad.setPointerCapture(pid); } catch { } }); pad.addEventListener('pointermove', e => { if (e.pointerId === pid) { const m = 62; if (Math.abs(e.clientX - px) > m * 1.5) px = e.clientX - Math.sign(e.clientX - px) * m * 1.5; touch.steer = clamp((e.clientX - px) / m, -1, 1); } }); for (const t of ['pointerup', 'pointercancel']) pad.addEventListener(t, e => { if (e.pointerId === pid) { pid = null; touch.steer = 0; } });
  for (const b of ['tuck', 'slide']) { const e = $('b' + b), s = v => ev => { ev.preventDefault(); touch[b] = v; e.classList.toggle('down', !!v); }; e.addEventListener('pointerdown', s(1)); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) e.addEventListener(t, s(0)); }
  let padWas = {}; const pads = () => { let steer = 0, tuck = false, slide = false; for (const p of navigator.getGamepads?.() || []) if (p) { if (Math.abs(p.axes[0]) > .12) steer += p.axes[0]; tuck ||= p.buttons[0]?.pressed || p.buttons[7]?.pressed; slide ||= p.buttons[1]?.pressed || p.buttons[6]?.pressed; const st = p.buttons[9]?.pressed; if (st && !padWas.st) (mode === 'ride' || mode === 'paused') ? pause() : mode === 'over' && $('again').click(); padWas.st = st; } return { steer, tuck, slide }; };
  const input = () => { const p = pads(); let t = 0; if (S.tilt && tilt !== null && pid === null) { zero ??= tilt; t = clamp(tilt / .42, -1, 1); } const steer = ((key.ArrowRight || key.KeyD ? 1 : 0) - (key.ArrowLeft || key.KeyA ? 1 : 0) + touch.steer + t + p.steer) * S.sens; return { steer: clamp(steer, -1, 1), tuck: !!(key.ArrowUp || key.KeyW || touch.tuck || p.tuck), slide: !!(key.ArrowDown || key.KeyS || key.Space || touch.slide || p.slide), goofy: S.goofy }; };

  // ---------- messages on the road
  const say = (big, small) => { const e = $('pop'); e.replaceChildren(el('b', {}, big), el('span', {}, small)); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); };
  const tip = (a, b) => { const e = $('tip'); if (!a) return e.classList.remove('on'); const k = a + b; if (e.dataset.k !== k) { e.dataset.k = k; e.replaceChildren(a, el('small', {}, b || '')); } e.classList.add('on'); };
  const hudGoals = first => { if (endless) { $('goals').replaceChildren(); return; } const now = level.goals.map(g => goalMet(g, ride)); if (first) { goalList($('goals'), level, level.goals.map((g, i) => save.stars[level.id]?.[i])); met = now; return; } now.forEach((v, i) => { if (v && !met[i] && i > 0 && ride.state === 'ride' && level.goals[i].t !== 'clean' && level.goals[i].t !== 'time') { say(goalText(level.goals[i], S.units), 'Goal done. Now reach the bottom'); audio.hit('check'); buzz('good'); } }); met = now; };
  const learned = () => { lesson = null; save.taught = true; store(); tip(null); for (const b of ['btuck', 'bslide']) $(b).classList.remove('wanted'); };
  // the first ride teaches one thing at a time on an empty road, then lets the traffic in
  function teach(dt, i) {
    const L = lesson, need = [[phone ? 'Drag on the left side to steer' : 'Lean with A and D', 'Follow the bends and stay off the gravel'], [phone ? 'Hold Tuck' : 'Hold W to tuck', 'Get low and pick up speed'], [phone ? 'Steer, then hold Slide' : 'Steer, then hold S to slide', 'The board turns sideways and brakes'], ['Now the traffic', 'Pass close for points. Keep passing to build a streak'], []][L.step]; if (ride.state !== 'ride') return tip(null); L.t += dt;
    if (L.step === 0) { if (i.steer < -.3) L.l += dt; if (i.steer > .3) L.r += dt; if (L.l > .3 && L.r > .3 && L.t > 3) L.step = 1, L.t = 0, L.k = 0, audio.hit('check'); }
    else if (L.step === 1) { L.k += ride.tuck > .7 ? dt : 0; if (L.k > 1.2) L.step = 2, L.t = 0, L.k = 0, audio.hit('check'); }
    else if (L.step === 2) { L.k += ride.slide > .5 ? dt : 0; if (L.k > .6) { L.step = 3; L.t = 0; audio.hit('check'); ride.nextIn = ride.s; ride.nextSame = ride.s + 40; } }
    else if (L.t > 5) return learned(); tip(...need); $('btuck').classList.toggle('wanted', L.step === 1); $('bslide').classList.toggle('wanted', L.step === 2);
  }

  let last = performance.now(), avg = 1 / 60; const fin = gfx.post.fin.uniforms;
  // times five real frames, so checking never draws anything extra or disturbs the view
  let probe = null; const time5 = done => { probe = { a: [], done }; };
  const drawFrame = (dt, t) => { if (!probe) return gfx.frame(ride, dt, t); finish(); const t0 = performance.now(); gfx.frame(ride, dt, t); finish(); probe.a.push(performance.now() - t0); if (probe.a.length === 5) { const p = probe; probe = null; cost = p.a.sort((x, y) => x - y)[2]; p.done(cost); } };
  let seen0 = ''; const put = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
  function events() {
    for (const e of ride.events.splice(0)) {
      if (mode === 'menu') continue; const { t } = e;
      if (t === 'pass') { say('+' + e.pts, (e.tight ? 'Inches away' : 'Close pass') + (e.combo > 1 ? ' ×' + e.combo : '')); audio.hit('pass', 5, e); buzz('pass', e.tight ? 1 : .3); }
      if (t === 'slid') { say('+' + e.pts, `Slide, ${e.time.toFixed(1)} seconds`); audio.hit('pass', 5, e); }
      if (t === 'horn') audio.hit('horn', 5, e); if (t === 'done') { audio.hit('done'); buzz('good'); } if (t === 'crash') { audio.hit('crash', e.f, e); buzz('crash'); tip(null); }
      if (t === 'thud') { audio.hit('thud', e.f, e); (ride.fxq ||= []).push(e); } if (t === 'scrape') { audio.hit(e.curb ? 'thump' : 'scrape', e.f, e); if (!e.curb) (ride.fxq ||= []).push(e); buzz('hit', 1); } if (t === 'cone' || t === 'thump') { audio.hit(t, e.f, e); buzz('hit', 1); }
    }
  }
  function tick(dt) {
    // Any change of picture size happens here, just before a frame is drawn. Resizing the canvas wipes it, so doing it
    // after drawing shows one black frame. Mid-ride the canvas keeps its size and only what is drawn inside it changes.
    if (busy || !ride) return; if (resized) { resized = false; fit(); } if (want !== null) { const n = want; want = null; setQ(n, mode === 'ride'); }
    time += dt; const i = mode === 'ride' ? input() : null;
    if (mode !== 'paused' && !view && dt > 0) { const n = Math.max(1, Math.round(dt * 120)); for (let k = 0; k < n; k++) ride.step(dt / n, mode === 'menu' ? { ...autopilot(ride), goofy: S.goofy } : i || { steer: 0 }); }
    if (mode === 'menu' && !view && (ride.state !== 'ride' || ride.s > (FINISH === Infinity ? 1500 : FINISH - 80))) cruise();
    events();
    if (mode === 'ride') {
      if (lesson) teach(dt, i); if (ride.off && ride.balance < .8 && !ride.warned) { ride.warned = 1; say(level.road.ground === 'snow' ? 'Deep snow' : 'Gravel', 'Steer back before you lose it'); audio.hit('warn'); } if (!ride.off) ride.warned = 0;
      const c = Math.floor(ride.s / 300) * 300; if (!endless && ride.state === 'ride' && c > (cp?.s || 0) && c < FINISH - 60) { snap(c); audio.hit('check'); say('Checkpoint', Math.round(c / FINISH * 100) + '% down'); }
      if (endless && ride.state === 'ride') { const k = Math.floor(ride.s / 1000); if (k > (ride.km || 0)) { ride.km = k; say(far(k * 1000), 'Traffic is getting heavier'); audio.hit('check'); } }
      if (ride.state === 'crash' && (ride.body.still > .35 || ride.crashT > 3.4 || ride.body.h < -9 || ride.crashT > .7 && (key.Space || key.Enter)) || ride.state === 'done' && (ride.v < 6 || ride.s > FINISH + 14)) end();
    }
    fin.rush.value = ride.state === 'ride' ? ride.tuck * Math.min(1, ride.v / 24) : 0; fin.hurt.value += ((ride.state === 'crash' && mode !== 'menu' ? Math.min(1, .25 + ride.crashT * .25) : 0) - fin.hurt.value) * Math.min(1, dt * 4);
    stage(dt); drawFrame(mode === 'paused' && !view ? 0 : dt, time); audio.update(ride, time, view ? 'menu' : mode);
    // the numbers change ten times a second: redrawing soft-shadowed text every frame costs the phone real time
    const k = mode + Math.floor(time * 10); if (k !== seen0 && (mode === 'ride' || mode === 'paused')) { seen0 = k; put('mph', '' + Math.round(ride.v * (S.units === 'mph' ? 2.23694 : 3.6))); put('score', Math.round(ride.score).toLocaleString()); put('combo', ride.combo > 1 ? '×' + ride.combo : ''); $('prog').style.transform = `scaleX(${endless ? (ride.s % 1000 / 1000).toFixed(3) : Math.min(1, ride.s / FINISH).toFixed(3)})`; if (mode === 'ride') { hudGoals(); $('goals').classList.toggle('dim', time - startAt > 6); } }
  }
  // Keeps the sharpest picture that runs smoothly. Mid-ride it only ever eases off, and quickly, when frames start
  // arriving late. It tries for a sharper picture again on the menu, on pause and after a run, never while you ride.
  // A level that turned out too heavy is left alone for longer each time.
  let lates = 0, easy = 0, rest = 1, lastMode = '', nextUp = 0, capped = 0, seen = 0, even = 0; const tooHeavy = {}, budget = phone ? 8.5 : 11.5;
  const easeOff = () => { const now = performance.now(); tooHeavy[q] = (tooHeavy[q] || 0) + 1; nextUp = now + 20000 * 2 ** Math.min(4, tooHeavy[q]); lates = Math.min(lates, .05); rest = .4; seen = even = easy = 0; want = q + 1; };
  function adapt(dt) {
    if (busy || document.hidden || dt > .5 || probe || want !== null) return; const now = performance.now(), late = dt > .0235 ? 1 : 0, m = mode + (view ? 1 : 0);
    if (m !== lastMode) { lastMode = m; rest = .7; } if (rest > 0) { rest -= dt; return; } // starting and stopping always costs a frame or two
    seen++; even = Math.abs(dt - 1 / 30) < .005 ? even + 1 : 0; avg += (dt - avg) * .04; lates += (late - lates) * .025; easy = lates < .04 ? easy + dt : 0; if (capped && (lates < .5 || now > capped)) capped = 0;
    if (lates > .13 && !capped) {
      if (q >= LAST || seen < 12 || (even > 2 && even < 12)) return;
      // An even 30 a second is usually battery saver, not a struggling graphics chip: time a few frames to find out.
      if (even >= 12) { even = 0; time5(c => { if (c < 20) { capped = performance.now() + 30000; seen = even = 0; } else easeOff(); }); } else easeOff(); return;
    }
    if (mode === 'ride' || q <= top() || easy < 1.2 || now < nextUp) return; easy = 0;
    const same = LEVELS_Q[q - 1][0] === LEVELS_Q[q][0];
    time5(c => { const more = LEVELS_Q[q - 1][1] / LEVELS_Q[q][1], guess = c * (.35 + .65 * more) * (same ? 1 : 1.2); if (guess < budget) want = q - 1; else nextUp = performance.now() + 20000; });
  }
  window.game = { gfx, audio, ui, adapt, tick, play, retry, home, end, save, store, byId, setQ, get ride() { return ride; }, set ride(r) { ride = r; }, get mode() { return mode; }, get busy() { return busy; }, get level() { return level; }, get info() { return { q, scale: +scale.toFixed(2), tier: gfx.tier, fps: 1 / avg, tris: gfx.R.info.render.triangles, calls: gfx.R.info.render.calls }; }, input, key };
  // the graphics chip can be taken away on phones that run low on memory: start again rather than show nothing
  $('c').addEventListener('webglcontextlost', e => { e.preventDefault(); store(); if (mode === 'ride') pause(); let n = 0; try { n = +sessionStorage.getItem('lost') || 0; sessionStorage.setItem('lost', n + 1); } catch { n = 9; } if (n < 3) setTimeout(() => location.reload(), 400); else { ui.show('load'); $('stage').textContent = 'The picture stopped. Close other apps or tabs and open the game again.'; } });
  game.settings(); await road(level, false, 0); loading = false; cruise(); ui.show('menu'); $('play').focus({ preventScroll: true });
  last = performance.now(); if (!test) requestAnimationFrame(function loop(t) { requestAnimationFrame(loop); let dt = Math.max(0, (t - last) / 1000); last = t; adapt(dt); for (const h of [1 / 60, 1 / 120, 1 / 30]) if (Math.abs(dt - h) < h * .22) { dt = h; break; } tick(Math.min(.1, dt)); });
}
boot().catch(e => { console.error(e); $('stage').textContent = /WebGL|context/i.test(e.message) ? 'This browser could not start 3D graphics. Try Chrome, Edge or Safari with hardware acceleration on.' : 'Something went wrong while loading: ' + e.message + '. Reload to try again.'; });
