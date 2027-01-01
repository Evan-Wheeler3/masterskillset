import { kit } from './gl.js';
import { HOLE } from './hole.js';
import { FIELD, MANY } from './look.js';
import { dust } from './dust.js';
import { Game, RULES } from './rules.js';
import { audio } from '../kit/v1/audio.js';
import { effects } from '../kit/v1/sfx.js';
import { compose, play } from '../kit/v1/music.js';
import { controls } from '../kit/v1/input.js';
import { damp, impact } from '../kit/v1/motion.js';
import { run } from '../kit/v1/loop.js';
import { Quality } from '../kit/v1/quality.js';
import { store } from '../kit/v1/save.js';

const $ = id => document.getElementById(id), view = $('view'), gl = view.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
if (gl && (gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) begin(); else { $('title').hidden = true; $('sorry').hidden = false; }

function begin() {
  const k = kit(gl), field = k.program(FIELD), hole = k.program(HOLE), save = store('slingshot', { best: 0, runs: 0, sound: true }), sound = audio(), fx = effects(sound), input = controls({ hold: ['Space', 'ArrowUp', 0], pause: ['Escape', 9] }), feel = impact(), spark = dust(k), number = n => Math.floor(n).toLocaleString('en-US');
  const blur = k.program(`uniform sampler2D uT; uniform vec2 uCell; uniform float uFirst; void main(){ vec2 u=gl_FragCoord.xy/uRes; vec3 c=texture(uT,u).rgb*4.; for(int i=0;i<4;i++) c+=texture(uT,u+vec2(i%2==0?-1.:1.,i<2?-1.:1.)*uCell).rgb; c/=8.; if(uFirst>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.55,1.5,l); c=min(c,vec3(10.)); } o=vec4(c,1.); }`);
  const grow = k.program(`uniform sampler2D uT; uniform vec2 uCell; void main(){ vec2 u=gl_FragCoord.xy/uRes; vec3 c=vec3(0.); for(int i=0;i<4;i++) c+=texture(uT,u+vec2(i%2==0?-1.:1.,i<2?-1.:1.)*uCell*.75).rgb*.21; o=vec4(c,1.); }`);
  const finish = k.program(`uniform sampler2D uT,uGlow,uOld; uniform float uMix,uSplit,uFlash;
void main(){ vec2 u=gl_FragCoord.xy/uRes, c=u-.5; float e=dot(c,c)*uSplit; vec3 x=vec3(texture(uT,u+c*e).r,texture(uT,u).g,texture(uT,u-c*e).b)+texture(uGlow,u).rgb*.42; x*=.74*(1.+uFlash); x=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); x*=1.-.5*dot(c,c); x=pow(x,vec3(1./2.2));
 if(uMix<1.){ vec2 q=screen(gl_FragCoord.xy); float n=fbm(vec3(q*2.2,3.))*.75+.25*length(q)*.6, m=uMix*1.25-.1; x=mix(texture(uOld,u).rgb,x,smoothstep(m,m-.015,n)); x+=vec3(1.,.5,.2)*smoothstep(.035,0.,abs(n-m))*1.1*(1.-uMix); }
 x+=(hash(vec3(gl_FragCoord.xy,mod(uFrame,97.)))-.5)*.02; o=vec4(x,1.); }`);

  // ---- Picture size
  const LADDER = [2, 1.7, 1.4, 1.15, .95, .78, .62, .5, .38].map(dpr => ({ dpr })); let px = 1, scene, old, levels = [], mix = 1, slow = 0, cinema = true;
  const size = () => { const w = innerWidth, h = innerHeight, r = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.7e6 / (w * h))), W = Math.round(w * r), H = Math.round(h * r); if (view.width !== W || view.height !== H) { view.width = W; view.height = H; } const q = Math.min(r, px); k.drop(scene); levels.forEach(k.drop); scene = k.target(w * q, h * q); levels = []; for (let i = 0, a = scene.w / 2, b = scene.h / 2; i < 5 && Math.min(a, b) > 6; i++, a /= 2, b /= 2) levels.push(k.target(a, b)); };
  const quality = new Quality(rung => { px = rung.dpr; size(); }, { ladder: LADDER, at: 2 }); addEventListener('resize', size);
  const paint = to => k.pass(finish, to, { uT: scene.tex, uGlow: levels[0].tex, uOld: old && !to ? old.tex : scene.tex, uMix: to ? 1 : mix, uSplit: .006 + feel.x * feel.x * 2 + danger * .012, uFlash: flash });
  const burn = to => { k.drop(old); old = k.target(view.width / 2, view.height / 2); paint(old); mix = 0; cinema = to; };

  // ---- State
  let game = new Game(1), mode = 'title', hold = false, touches = new Set(), camY = 4, zoom = 1, clock = 0, danger = 0, flash = 0, ended = 0, pop = 0, tune = null, shown = -1, passed = false, hintWas = '', trail = 0, tie = 0, fade = new Map(), worn = new Map(); const from = { x: 0, y: 0 }, was = { x: 0, y: 0, hole: -13 }, P = new Float32Array(MANY * 4), Q = new Float32Array(MANY * 4);
  const TINT = [[1, .62, .36], [.3, .7, 1], [1, .3, .1], [.65, .82, 1], [1, .42, .7]], tint = p => p.kind === 'gold' ? [1, .7, .25] : p.kind === 'cracked' ? [1, .4, .2] : TINT[p.look], show = (...on) => { for (const id of ['title', 'paused', 'over', 'hud']) $(id).hidden = !on.includes(id); };
  const title = () => { mode = 'title'; $('best').textContent = save.data.best ? `Best: ${number(save.data.best)} km` : ''; show('title'); };
  const start = () => { burn(false); game = new Game(Date.now() | 0); mode = 'play'; hold = false; touches.clear(); camY = 4; zoom = 1; danger = 0; shown = -1; passed = false; fade = new Map(); worn = new Map(); spark.clear(); was.x = from.x = game.me.x; was.y = from.y = 0; was.hole = game.hole; $('pops').textContent = ''; $('score').classList.remove('record'); show('hud'); document.activeElement?.blur?.(); music(); };
  const pause = () => { if (mode === 'play') { mode = 'paused'; touches.clear(); show('hud', 'paused'); } }, resume = () => { mode = 'play'; show('hud'); };
  const music = () => { if (!tune && sound.ctx) { tune = play(sound.ctx, sound.out, compose({ mood: 'night', seed: 5, bpm: 104 })); tune.level(.42); } }, noise = () => { sound.set(save.data.sound); $('mute').textContent = `Sound: ${save.data.sound ? 'on' : 'off'}`; };
  const say = (text, big) => { const e = document.createElement('div'); e.textContent = text; if (big) e.className = 'big'; $('pops').replaceChildren(e); };
  const finishRun = () => {
    const km = game.km, best = km > save.data.best; if (best) save.data.best = km; save.data.runs++; save.keep(); $('result').textContent = number(km); $('why').textContent = game.over === 'hole' ? 'The black hole caught you' : 'You hit a planet'; $('against').textContent = best ? 'Your new best' : `Best: ${number(save.data.best)} km`; $('over').classList.toggle('record', best); burn(true); mode = 'over'; show('over'); if (best) fx('win', { volume: .5 }); };
  const SCALE = [0, 3, 5, 7, 10], pitch = n => 220 * 2 ** ((SCALE[n % 5] + 12 * Math.min(2, Math.floor(n / 5))) / 12);
  const burst = (p, n, far, o) => { const c = tint(p); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * p.r, v = far * (.2 + Math.random()); spark.add(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, Math.cos(a) * v, Math.sin(a) * v, c, { life: 1 + Math.random() * 1.6, size: .05 + Math.random() * .1, bright: .5 + Math.random() * 1.3, ...o }); } };

  const answer = e => {
    const m = game.me, p = e.p; if (e.type === 'grab') {
      if (e.fresh) { sound.tone(pitch(e.chain), .5, { type: 'triangle', volume: .22 }); sound.tone(pitch(e.chain) * 1.5, .7, { volume: .09 }); pop = 1; if (p.kind === 'gold') { say('Gold boost', true); fx('power', { volume: .5 }); flash = .35; feel.hit(.3, .03); } else if (e.chain % 5 === 0) say(`Chain ${e.chain}`, e.chain % 10 === 0); } else sound.tone(180, .2, { volume: .12 });
      input.shake(.25, .4, 50); const c = tint(p); for (let i = 0; i < 34; i++) { const a = i / 34 * 6.283, R = game.reach(p); spark.add(p.x + Math.cos(a) * R, p.y + Math.sin(a) * R, -Math.cos(a) * 5, -Math.sin(a) * 5, c, { life: .45, size: .07, drag: 3 }); } }
    else if (e.type === 'loop') { sound.tone(300 + e.n * 90, .16, { type: 'sine', volume: .12, to: 420 + e.n * 120 }); }
    else if (e.type === 'launch') { const s = Math.min(1, game.speed / RULES.top); if (e.lost) say('Chain lost'); fx('whoosh', { volume: .35 + s * .5, pitch: .8 + s * .6 }); feel.hit(.12 + s * .16, 0); input.shake(.2, .7, 70); for (let i = 0; i < 46; i++) { const v = -2 - Math.random() * 9 * s, w = (Math.random() - .5) * 5; spark.add(m.x, m.y, m.vx * v - m.vy * w, m.vy * v + m.vx * w, [.45, .8, 1], { life: .3 + Math.random() * .6, size: .09, drag: 2.5 }); } }
    else if (e.type === 'wall') { fx('hit', { volume: .25, pitch: 1.6 }); feel.hit(.18, 0); for (let i = 0; i < 26; i++) spark.add(e.x, e.y, -Math.sign(e.x) * Math.random() * 5, (Math.random() - .3) * 9, [.35, .65, 1], { life: .6, size: .08 }); }
    else if (e.type === 'break') { fx('blast', { volume: .5, pitch: 1.3 }); feel.hit(.55, .04); burst(p, 420, 9, { pull: 9 }); flash = .3; }
    else if (e.type === 'eaten') { fade.set(p.id, 1); const near = Math.max(0, 1 - (m.y - p.y) / 22); fx('blast', { volume: .12 + near * .3, pitch: .55 }); feel.hit(near * .25, 0); burst(p, 380, 2.5, { pull: 26, drag: .5, life: 2.4 }); }
    else if (e.type === 'over') { ended = 1.25; feel.hit(1, .1); flash = .8; input.shake(1, 1, 350); fx('blast', { volume: .9 }); tune?.stop(1.2); tune = null; const sunk = e.why === 'hole'; for (let i = 0; i < 900; i++) { const a = Math.random() * 6.283, v = Math.random() * (sunk ? 4 : 11); spark.add(m.x, m.y, Math.cos(a) * v + m.vx * 3, Math.sin(a) * v + m.vy * 3, i % 3 ? [.5, .82, 1] : [1, .7, .4], { life: 1 + Math.random() * 1.4, size: .05 + Math.random() * .09, pull: sunk ? 34 : 7, drag: sunk ? .4 : 1.3 }); } }
  };

  // ---- Hands: anywhere on the screen, as many fingers as you like
  view.addEventListener('pointerdown', e => { if (mode !== 'play') return; e.preventDefault(); touches.add(e.pointerId); }); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => touches.delete(e.pointerId)); addEventListener('blur', () => touches.clear()); view.addEventListener('contextmenu', e => e.preventDefault());
  $('go').onclick = $('again').onclick = start; $('over').addEventListener('pointerup', e => { if (mode === 'over' && mix > .55 && !e.target.closest('button')) start(); }); $('home').onclick = title; $('stop').onclick = pause; $('on').onclick = resume; $('quit').onclick = () => { burn(true); tune?.stop(.5); tune = null; title(); }; $('mute').onclick = () => { save.data.sound = !save.data.sound; save.keep(); noise(); }; noise(); title();
  view.addEventListener('webglcontextlost', e => e.preventDefault()); view.addEventListener('webglcontextrestored', () => location.reload());

  const step = dt => {
    const now = input.read(); hold = touches.size > 0 || now.held.hold; if (now.hit.pause) mode === 'play' ? pause() : mode === 'paused' && resume(); if (now.hit.hold && mix > .5 && (mode === 'title' || mode === 'over')) { start(); return; }
    if (mode !== 'play') return; was.x = game.me.x; was.y = game.me.y; was.hole = game.hole; const go = feel.step(dt); if (go <= 0) return; if (game.over) { if ((ended -= dt) <= 0) finishRun(); return; }
    for (const e of game.step(dt, hold)) answer(e); if (game.orbit && !game.orbit.free) { const o = game.orbit; if (o.p.kind === 'cracked') worn.set(o.p.id, o.turned / RULES.crack); }
    if (!passed && save.data.best > 50 && game.km > save.data.best) { passed = true; say('New best', true); fx('power', { volume: .6 }); flash = .4; $('score').classList.add('record'); }
  };
  const hint = () => { if (save.data.runs > 3 || game.over) return ''; const o = game.orbit; if (!game.launched) return o?.free ? 'Touch and hold' : game.ahead() && !game.ahead().hit ? 'Let go!' : 'Let go when the line turns green'; if (game.chain < 3) return !o && !hold ? 'Hold near a planet to swing' : o ? 'Let go when the line turns green' : ''; return ''; };

  const draw = (blend, dt) => {
    clock += dt; k.base.time = clock; k.base.frame++; mix = Math.min(1, mix + dt / (cinema ? 1.1 : .55)); flash *= Math.exp(-dt * 6);
    if (cinema) k.pass(hole, scene, { uView: [.5 + clock * .02, .13], uDown: mode === 'over' ? -.25 : innerHeight > innerWidth ? .25 : .1 });
    else {
      const m = game.me, b = mode === 'play' ? blend : 1, x = was.x + (m.x - was.x) * b, y = was.y + (m.y - was.y) * b, hy = was.hole + (game.hole - was.hole) * b, tall = Math.max(21, 11.7 * view.height / view.width), s = Math.min(1, game.speed / RULES.top), o = game.orbit, moving = mode === 'play' && !game.over;
      if (mode === 'play') { const focus = o ? o.p.y + 1.2 : y + m.vy * 2; camY = damp(camY, focus + tall * .10, o ? 3.2 : 5, dt); zoom = damp(zoom, 1 + s * .07, 2, dt); } const close = Math.max(0, 1 - (y - hy) / 11); danger = damp(danger, close, 4, dt); if (mode === 'play') feel.hit(close * dt * 1.5, 0);
      const cam = [feel.x, camY + feel.y, tall * zoom], view5 = { uCam: cam, uHole: hy };
      if (moving) { trail += dt * (70 + s * 170); const c = o && !o.free ? [.5, 1, .9] : [.35, .7, 1]; while (trail > 1) { trail--; const q = Math.random(); spark.add(from.x + (x - from.x) * q - m.vx * .25 + (Math.random() - .5) * .07, from.y + (y - from.y) * q - m.vy * .25 + (Math.random() - .5) * .07, (Math.random() - .5) * .5, (Math.random() - .5) * .5, c, { life: .35 + s * 1.1, size: .17, drag: 2, bright: .55 }); } }
      from.x = x; from.y = y; if (mode === 'play') spark.step(dt, hy);
      const ahead = o && moving ? game.ahead() : null, target = ahead && !ahead.hit ? ahead.p : !o && moving ? game.near() : null; let n = 0; P.fill(0); Q.fill(0);
      for (const p of game.planets) { if (n >= MANY || p.y < camY - tall * .62 - 3 || p.y > camY + tall * .62 + 3) continue; let r = p.r; if (p.gone) { const f = fade.get(p.id) ?? 0; if (f <= .02) continue; r *= f; fade.set(p.id, f * Math.exp(-dt * 7)); } P.set([p.x, p.y, r, p.seed], n * 4); Q.set([p.look, p.kind === 'gold' ? 1 : p.kind === 'cracked' ? 2 : 0, worn.get(p.id) ?? 0, p.gone ? 0 : p === target ? game.reach(p) : p.used ? 0 : -game.reach(p)], n * 4); n++; }
      tie = damp(tie, o && !o.free ? 1 : 0, 18, dt); const good = ahead && !ahead.hit;
      k.pass(field, scene, { ...view5, uP: P, uQ: Q, uShip: [x, y, Math.atan2(m.vy, m.vx), moving || mode === 'paused' ? 1 : 0], uTie: o ? [o.p.x, o.p.y, 0, moving ? tie : 0] : [0, 0, 0, 0], uAim: [m.vx, m.vy, ahead ? Math.max(1.5, ahead.d) : 7, o && moving ? 1 : 0], uAimC: good ? [.3, 1, .6] : ahead ? [1, .25, .15] : [.6, .7, .9], uBest: save.data.best / RULES.scale, uSpeed: moving && !o ? s : s * .35, uHalf: RULES.half, uDanger: danger });
      spark.draw(scene, view5); if (shown !== game.km) { shown = game.km; $('score').firstChild.nodeValue = number(shown); } pop *= Math.exp(-dt * 7); $('score').style.transform = `scale(${1 + pop * .14})`; const h = hint(); if (h !== hintWas) { hintWas = h; $('hint').textContent = h; }
    }
    let last = scene; levels.forEach((l, i) => { k.pass(blur, l, { uT: last.tex, uCell: [1 / last.w, 1 / last.h], uFirst: i ? 0 : 1 }); last = l; });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.CONSTANT_COLOR); gl.blendColor(.6, .6, .6, 1); for (let i = levels.length - 2; i >= 0; i--) k.pass(grow, levels[i], { uT: levels[i + 1].tex, uCell: [1 / levels[i + 1].w, 1 / levels[i + 1].h] }); gl.disable(gl.BLEND); paint(null);
  };
  const loop = run({ hidden: pause, step, draw, frame: ms => { if (ms > 250 && ms < 5000) { if (++slow > 1) { quality.go(quality.at + 2); slow = 0; } } else slow = 0; quality.frame(ms); } });
  if (/[?&]test/.test(location.search)) window.__test = { loop, step, draw, start, save, quality, get game() { return game; }, set game(g) { game = g; }, get mode() { return mode; }, press(on) { on ? touches.add(1) : touches.delete(1); } };
  $('go').textContent = 'Play'; $('go').disabled = false;
}
