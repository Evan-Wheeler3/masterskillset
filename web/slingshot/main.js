import { kit } from './gl.js';
import { CAMERA, MANY, VIEW } from './look.js';
import { dust } from './dust.js';
import { Game, RULES } from './rules.js';
import { audio } from '../kit/v1/audio.js';
import { effects } from '../kit/v1/sfx.js';
import { compose, play } from '../kit/v1/music.js';
import { controls } from '../kit/v1/input.js';
import { impact } from '../kit/v1/motion.js';
import { run } from '../kit/v1/loop.js';
import { Quality } from '../kit/v1/quality.js';
import { store } from '../kit/v1/save.js';

const $ = id => document.getElementById(id), view = $('view'), gl = view.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
if (gl && (gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) begin(); else { $('title').hidden = true; $('sorry').hidden = false; }

function begin() {
  const k = kit(gl), world = k.program(VIEW), save = store('slingshot-open', { best: 0, runs: 0, sound: true }), sound = audio(), fx = effects(sound), input = controls({ hold: ['Space', 'ArrowUp', 0], pause: ['Escape', 9] }), feel = impact(), spark = dust(k), number = n => Math.floor(n).toLocaleString('en-US');
  const blur = k.program(`uniform sampler2D uT; uniform vec2 uCell; uniform float uFirst; void main(){ vec2 u=gl_FragCoord.xy/uRes; vec3 c=texture(uT,u).rgb*4.; for(int i=0;i<4;i++) c+=texture(uT,u+vec2(i%2==0?-1.:1.,i<2?-1.:1.)*uCell).rgb; c/=8.; if(uFirst>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.55,1.5,l); c=min(c,vec3(10.)); } o=vec4(c,1.); }`);
  const grow = k.program(`uniform sampler2D uT; uniform vec2 uCell; void main(){ vec2 u=gl_FragCoord.xy/uRes; vec3 c=vec3(0.); for(int i=0;i<4;i++) c+=texture(uT,u+vec2(i%2==0?-1.:1.,i<2?-1.:1.)*uCell*.75).rgb*.21; o=vec4(c,1.); }`);
  const finish = k.program(`uniform sampler2D uT,uGlow; uniform float uSplit,uFlash;
void main(){ vec2 u=gl_FragCoord.xy/uRes, c=u-.5; float e=dot(c,c)*uSplit; vec3 x=vec3(texture(uT,u+c*e).r,texture(uT,u).g,texture(uT,u-c*e).b)+texture(uGlow,u).rgb*.46; x*=.74*(1.+uFlash); x=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); x*=1.-.55*dot(c,c); x=pow(x,vec3(1./2.2));
 x+=(hash(vec3(gl_FragCoord.xy,mod(uFrame,97.)))-.5)*.02; o=vec4(x,1.); }`);
  // Specks of dust that hang in space, so that speed can be seen
  const motes = k.program(`in float vA; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=dot(p,p); if(r>1.) discard; o=vec4(vec3(.65,.78,1.)*vA*(1.-r),1.); }`, CAMERA + `uniform float uDim; out float vA; void main(){ float i=float(gl_VertexID); vec3 B=vec3(90.,34.,90.), h=vec3(hash(vec3(i,1.,7.)),hash(vec3(i,5.,2.)),hash(vec3(i,9.,4.)))*B, c=uRo+uF*46.; c.y=3.; vec3 p=mod(h-c+B*.5,B)-B*.5+c-uRo; float z=dot(p,uF); gl_Position=vec4(vec2(dot(p,uS),dot(p,uU))*uZoom/max(z,.1)*min(uRes.x,uRes.y)/uRes,0.,z>1.?1.:-1.); float s=.13*uZoom/max(z,1.)*min(uRes.x,uRes.y); gl_PointSize=clamp(s,1.5,14.); vA=min(1.,s*s/2.25)*smoothstep(1.,8.,z)*smoothstep(92.,45.,z)*.8*uDim; }`), bare = gl.createVertexArray();

  // ---- Picture size
  const LADDER = [2, 1.7, 1.4, 1.15, .95, .78, .62, .5, .38].map(dpr => ({ dpr })); let px = 1, scene, levels = [], slow = 0;
  const size = () => { const w = innerWidth, h = innerHeight, r = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.7e6 / (w * h))), W = Math.round(w * r), H = Math.round(h * r); if (view.width !== W || view.height !== H) { view.width = W; view.height = H; } const q = Math.min(r, px); k.drop(scene); levels.forEach(k.drop); scene = k.target(w * q, h * q); levels = []; for (let i = 0, a = scene.w / 2, b = scene.h / 2; i < 5 && Math.min(a, b) > 6; i++, a /= 2, b /= 2) levels.push(k.target(a, b)); };
  const quality = new Quality(rung => { px = rung.dpr; size(); }, { ladder: LADDER, at: 2 }); addEventListener('resize', size);
  // ---- State
  // The camera has two homes: far back with the whole hole in view (near = 0), and behind the ship looking outwards (near = 1)
  let yaw = 1.2, game = new Game(Date.now() | 0, yaw), mode = 'title', hold = false, touches = new Set(), near = 0, clock = 0, flash = 0, ended = 0, back = 0, pop = 0, tune = null, shown = -1, passed = false, hintWas = '', trail = 0, tie = 0, lines = 0, since = 0, worn = new Map(); const from = { x: 0, y: 0 }, was = { x: 0, y: 0 }, eye = { x: 0, y: 0, d: 36 }, lost = { x: 0, y: 0 }, P = new Float32Array(MANY * 4), Q = new Float32Array(MANY * 4);
  const ease = t => (t = Math.max(0, Math.min(1, t))) * t * (3 - 2 * t), atHome = () => { was.x = from.x = game.me.x; was.y = from.y = game.me.y; }; atHome();
  const TINT = [[1, .62, .36], [.3, .7, 1], [1, .3, .1], [.65, .82, 1], [1, .42, .7]], tint = p => p.kind === 'gold' ? [1, .7, .25] : p.kind === 'cracked' ? [1, .4, .2] : TINT[p.look], show = (...on) => { for (const id of ['title', 'paused', 'over', 'hud']) $(id).hidden = !on.includes(id); };
  const title = () => { mode = 'title'; $('best').textContent = save.data.best ? `Best: ${number(save.data.best)} km` : ''; show('title'); };
  // The ship is already circling the hole when a run starts, so nothing has to load, cut or move
  const fresh = () => { game = new Game(Date.now() | 0, yaw); near = 0; worn = new Map(); atHome(); };
  const start = () => { if (game.over || game.launched) fresh(); mode = 'play'; hold = false; shown = -1; passed = false; $('pops').textContent = ''; $('score').classList.remove('record'); show('hud'); document.activeElement?.blur?.(); music(); };
  const pause = () => { if (mode === 'play') { mode = 'paused'; touches.clear(); show('hud', 'paused'); } }, resume = () => { mode = 'play'; show('hud'); };
  const music = () => { if (!tune && sound.ctx) { tune = play(sound.ctx, sound.out, compose({ mood: 'night', seed: 5, bpm: 104 })); tune.level(.42); } }, noise = () => { sound.set(save.data.sound); $('mute').textContent = `Sound: ${save.data.sound ? 'on' : 'off'}`; };
  const say = (text, big) => { const e = document.createElement('div'); e.textContent = text; if (big) e.className = 'big'; $('pops').replaceChildren(e); };
  const finishRun = () => {
    const km = game.km, best = km > save.data.best; if (best) save.data.best = km; save.data.runs++; save.keep(); $('result').textContent = number(km); $('why').textContent = game.over === 'fell' ? 'Out of speed. The hole pulled you back' : 'You hit a planet'; $('against').textContent = best ? 'Your new best' : `Best: ${number(save.data.best)} km`; $('over').classList.toggle('record', best); fresh(); since = clock; mode = 'over'; show('over'); if (best) fx('win', { volume: .5 }); };
  const SCALE = [0, 3, 5, 7, 10], pitch = n => 220 * 2 ** ((SCALE[n % 5] + 12 * Math.min(2, Math.floor(n / 5))) / 12);
  const burst = (p, n, far, o) => { const c = tint(p); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * p.r, v = far * (.2 + Math.random()); spark.add(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, Math.cos(a) * v, Math.sin(a) * v, c, { life: 1 + Math.random() * 1.6, size: .15 + Math.random() * .3, rise: (Math.random() - .5) * far, bright: .5 + Math.random() * 1.3, ...o }); } };

  const answer = e => {
    const m = game.me, p = e.p, s = Math.min(1, game.speed / RULES.topEnd); if (e.type === 'grab') {
      if (e.fresh) { sound.tone(pitch(e.chain), .5, { type: 'triangle', volume: .22 }); sound.tone(pitch(e.chain) * 1.5, .7, { volume: .09 }); pop = 1; if (p.kind === 'gold') { say('Gold boost', true); fx('power', { volume: .5 }); flash = .35; feel.hit(.3, .03); } else if (e.chain % 5 === 0) say(`Chain ${e.chain}`, e.chain % 10 === 0); } else sound.tone(180, .2, { volume: .12 });
      input.shake(.25, .4, 50); const c = tint(p), R = game.reach(p); for (let i = 0; i < 44; i++) { const a = i / 44 * 6.283; spark.add(p.x + Math.cos(a) * R, p.y + Math.sin(a) * R, -Math.cos(a) * 11, -Math.sin(a) * 11, c, { life: .45, size: .24, drag: 3 }); } }
    else if (e.type === 'loop') sound.tone(390, .16, { volume: .1, to: 300 });
    else if (e.type === 'launch') { if (e.lost) say('Chain lost'); fx('whoosh', { volume: .35 + s * .5, pitch: e.home ? .6 : .8 + s * .6 }); feel.hit(e.home ? .5 : .12 + s * .14, 0); if (e.home) { flash = .5; fx('blast', { volume: .35, pitch: .7 }); } input.shake(.2, .7, 70); for (let i = 0; i < (e.home ? 160 : 50); i++) { const v = -3 - Math.random() * 26 * s, w = (Math.random() - .5) * 13; spark.add(m.x, m.y, m.vx * v - m.vy * w, m.vy * v + m.vx * w, [.45, .8, 1], { life: .3 + Math.random() * .7, size: .28, rise: (Math.random() - .5) * 8, drag: 2.5 }); } }
    else if (e.type === 'break') { fx('blast', { volume: .5, pitch: 1.3 }); feel.hit(.5, .04); burst(p, 460, 24); flash = .3; }
    else if (e.type === 'over') { const fell = e.why === 'fell'; ended = fell ? .25 : .85; back = 0; lost.x = m.x; lost.y = m.y; tune?.stop(2); tune = null; input.shake(1, 1, fell ? 200 : 350); if (fell) { fx('lose', { volume: .5 }); } else { feel.hit(1, .1); flash = .8; fx('blast', { volume: .9 }); for (let i = 0; i < 800; i++) { const a = Math.random() * 6.283, v = Math.random() * 26; spark.add(m.x, m.y, Math.cos(a) * v + m.vx * 6, Math.sin(a) * v + m.vy * 6, i % 3 ? [.5, .82, 1] : [1, .7, .4], { life: 1 + Math.random(), size: .15 + Math.random() * .3, rise: (Math.random() - .3) * 16, drag: 1.3 }); } } }
  };

  // ---- Hands: anywhere on the screen, as many fingers as you like
  const touch = e => { if (e.target.closest('button')) return; if (mode === 'title' || mode === 'over' && clock - since > .45) start(); if (mode !== 'play') return; e.preventDefault(); touches.add(e.pointerId); };
  for (const id of ['view', 'title', 'over']) $(id).addEventListener('pointerdown', touch); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => touches.delete(e.pointerId)); addEventListener('blur', () => touches.clear()); addEventListener('contextmenu', e => e.preventDefault());
  $('go').onclick = $('again').onclick = start; $('home').onclick = title; $('stop').onclick = pause; $('on').onclick = resume; $('quit').onclick = () => { tune?.stop(.5); tune = null; fresh(); title(); }; $('mute').onclick = () => { save.data.sound = !save.data.sound; save.keep(); noise(); }; noise(); title();
  view.addEventListener('webglcontextlost', e => e.preventDefault()); view.addEventListener('webglcontextrestored', () => location.reload());

  const step = dt => {
    const now = input.read(); hold = touches.size > 0 || now.held.hold; if (now.hit.pause) mode === 'play' ? pause() : mode === 'paused' && resume(); if (now.hit.hold && (mode === 'title' || mode === 'over' && clock - since > .45)) start();
    if (mode === 'paused') return; was.x = game.me.x; was.y = game.me.y; const go = feel.step(dt); if (go <= 0) return;
    if (game.over) { if ((ended -= dt) > 0) return; if (!back) fx('whoosh', { volume: .8, pitch: .45 }); back += dt / 1.7; if (back >= 1) { flash = .7; feel.hit(.5, 0); finishRun(); } return; }
    for (const e of game.step(dt, mode === 'play' && hold)) answer(e); if (game.orbit?.p.kind === 'cracked') worn.set(game.orbit.p.id, game.orbit.turned / RULES.crack);
    if (!passed && save.data.best > 50 && game.km > save.data.best) { passed = true; say('New best', true); fx('power', { volume: .6 }); flash = .4; $('score').classList.add('record'); }
  };
  const hint = clear => { if (mode !== 'play' || game.over) return ''; const o = game.orbit; if (o?.home) return game.armed ? 'Here we go' : hold ? clear ? 'Let go!' : 'Build up speed' : 'Touch and hold'; if (save.data.runs > 3 || game.chain > 3) return ''; return o ? clear ? 'Let go!' : '' : hold ? '' : 'Hold near a planet to swing around it'; };

  const V = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const draw = (blend, dt) => {
    clock += dt; k.base.time = clock; k.base.frame++; flash *= Math.exp(-dt * 6); const still = mode === 'paused', wait = still ? 0 : dt;
    const m = game.me, b = still || game.over ? 1 : blend, o = game.orbit, home = !!o?.home, falling = game.over && back > 0; let x = was.x + (m.x - was.x) * b, y = was.y + (m.y - was.y) * b, hx = m.vx, hy = m.vy; const s = Math.min(1, game.speed / RULES.topEnd), moving = !game.over;
    // where the camera is
    let close; if (falling) { const t = back * back * (3 - 2 * back), f = 1 - t; eye.x = lost.x * f; eye.y = lost.y * f; close = 1 - ease((back - .4) / .6); x = lost.x * Math.max(0, 1 - ease(back * 1.12)); y = lost.y * Math.max(0, 1 - ease(back * 1.12)); hx = -Math.cos(yaw); hy = -Math.sin(yaw); near = close; }
    else { if (home) { if (mode !== 'play' || !hold && !game.armed) { yaw += wait * .025; game.view = yaw; } near = Math.max(0, near - wait); } else near = Math.min(1, near + wait / 1.5); close = ease(near);
      if (!home && !game.over) { const first = game.chain === 0 ? 30 : 4, want = Math.atan2(y + m.vy * first, x + m.vx * first); let d = want - yaw; d -= Math.PI * 2 * Math.round(d / (Math.PI * 2)); yaw += d * (1 - Math.exp(-wait * 1.8)); } const fx = o && !home ? o.p.x * .75 + x * .25 : x, fy = o && !home ? o.p.y * .75 + y * .25 : y, e = 1 - Math.exp(-wait * (o ? 3.2 : 6)); if (home) { eye.x = x; eye.y = y; } else { eye.x += (fx + m.vx * (o ? 0 : 3) - eye.x) * e; eye.y += (fy + m.vy * (o ? 0 : 3) - eye.y) * e; } eye.d += (36 + s * 10 - eye.d) * (1 - Math.exp(-wait * 1.5)); }
    const ux = Math.cos(yaw), uy = Math.sin(yaw), tall = innerHeight > innerWidth, D = tall ? 74 : 76, bob = .2 + .03 * Math.sin(clock * .13), A = .95, ro = V([-ux * D * Math.cos(bob), D * Math.sin(bob), -uy * D * Math.cos(bob)], [eye.x - ux * eye.d * Math.cos(A), eye.d * Math.sin(A), eye.y - uy * eye.d * Math.cos(A)], close), side = tall ? 0 : Math.min(17, 9 * innerWidth / innerHeight), look = V([uy * side, tall ? -2 : 0, -ux * side], [eye.x + ux * 6, 0, eye.y + uy * 6], close);
    const F = unit(look.map((v, i) => v - ro[i])), roll = feel.roll + (1 - close) * -.14, S0 = unit(cross(F, [0, 1, 0])), U0 = cross(S0, F), cr = Math.cos(roll), sr = Math.sin(roll), Sx = S0.map((v, i) => v * cr + U0[i] * sr), Ux = U0.map((v, i) => v * cr - S0[i] * sr); ro[0] += (S0[0] * feel.x + U0[0] * feel.y) * 2; ro[1] += U0[1] * feel.y * 2; ro[2] += (S0[2] * feel.x + U0[2] * feel.y) * 2; const cam = { uRo: ro, uF: F, uS: Sx, uU: Ux, uZoom: 2.05 };
    if (moving && !still) { trail += dt * (60 + s * 190); while (trail > 1) { trail--; const q = Math.random(); spark.add(from.x + (x - from.x) * q - hx * .7, from.y + (y - from.y) * q - hy * .7, (Math.random() - .5) * 1.2, (Math.random() - .5) * 1.2, o && !home ? [.45, 1, .85] : [.35, .7, 1], { life: .4 + s * 1.3, size: home ? .7 : .42, rise: (Math.random() - .5), drag: 2, bright: .5 }); } }
    else if (falling) for (let i = 0; i < 14; i++) { const q = Math.random(); spark.add(from.x + (x - from.x) * q, from.y + (y - from.y) * q, (Math.random() - .5) * 5, (Math.random() - .5) * 5, [1, .7, .4], { life: .7, size: .5, rise: (Math.random() - .5) * 4, bright: .7 }); } from.x = x; from.y = y; if (!still) spark.step(dt);
    const charge = home && mode === 'play' && (hold || game.armed), ahead = moving && o && (!home || charge) ? game.ahead() : null, good = home ? charge && game.clear : !!ahead && !ahead.hit, target = good ? ahead.p : !o && moving ? game.near() : null; let n = 0; P.fill(0); Q.fill(0);
    const seenAt = V([ux * 14, 0, uy * 14], [eye.x + ux * 24, 0, eye.y + uy * 24], close), list = game.around(seenAt[0], seenAt[2], 78).filter(p => !p.gone && (p.x - ro[0]) * F[0] + (p.y - ro[2]) * F[2] - ro[1] * F[1] > -4).map(p => [Math.hypot(p.x - ro[0], ro[1], p.y - ro[2]), p]).sort((a, b) => a[0] - b[0]);
    for (const [far, p] of list) { if (n >= MANY) break; const r = p.r * (close + (1 - close) * ease((far - 72) / 16)); if (r < .02) continue; P.set([p.x, p.y, r, p.seed], n * 4); Q.set([p.look, p.kind === 'gold' ? 1 : p.kind === 'cracked' ? 2 : 0, worn.get(p.id) ?? 0, p === target ? game.reach(p) : p.used || close < .5 ? 0 : -game.reach(p)], n * 4); n++; }
    tie += ((o && !home && moving ? 1 : 0) - tie) * (1 - Math.exp(-dt * 18)); lines += ((home ? 0 : 1) * close - lines) * (1 - Math.exp(-dt * 3));
    k.pass(world, scene, { ...cam, uP: P, uQ: Q, uCount: n, uShip: [x, y, Math.atan2(hy, hx), moving || falling || still ? 1 : 0], uShipSize: 1 + (1 - close) * 1.5, uTie: o ? [o.p.x, o.p.y, 0, tie] : [0, 0, 0, 0], uAim: [m.vx, m.vy, ahead ? Math.max(3, ahead.d) : 18, o && moving && (!home || charge) ? 1 : 0], uAimC: good ? [.3, 1, .6] : ahead?.hit ? [1, .25, .15] : [.6, .7, .9], uBest: save.data.best / RULES.scale + RULES.home, uSpeed: s, uLines: lines });
    k.use(motes, scene, { ...cam, uDim: close }); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(bare); gl.drawArrays(gl.POINTS, 0, 420); gl.bindVertexArray(null); gl.disable(gl.BLEND); spark.draw(scene, cam);
    if (mode === 'play') { if (shown !== game.km) { shown = game.km; $('score').firstChild.nodeValue = number(shown); } pop *= Math.exp(-dt * 7); $('score').style.transform = `scale(${1 + pop * .14})`; const f = Math.max(0, Math.min(1, (game.speed - RULES.stall) / (game.top - RULES.stall))); $('fuel').style.transform = `scaleX(${f})`; $('speed').classList.toggle('low', f < .28 && !home); }
    const h = hint(good); if (h !== hintWas) { hintWas = h; $('hint').textContent = h; }
    let last = scene; levels.forEach((l, i) => { k.pass(blur, l, { uT: last.tex, uCell: [1 / last.w, 1 / last.h], uFirst: i ? 0 : 1 }); last = l; });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.CONSTANT_COLOR); gl.blendColor(.6, .6, .6, 1); for (let i = levels.length - 2; i >= 0; i--) k.pass(grow, levels[i], { uT: levels[i + 1].tex, uCell: [1 / levels[i + 1].w, 1 / levels[i + 1].h] }); gl.disable(gl.BLEND); k.pass(finish, null, { uT: scene.tex, uGlow: levels[0].tex, uSplit: .006 + feel.x * feel.x * 2, uFlash: flash });
  };
  const loop = run({ hidden: pause, step, draw, frame: ms => { if (ms > 250 && ms < 5000) { if (++slow > 1) { quality.go(quality.at + 2); slow = 0; } } else slow = 0; quality.frame(ms); } });
  if (/[?&]test/.test(location.search)) window.__test = { loop, step, draw, start, save, quality, get game() { return game; }, set game(g) { game = g; }, get mode() { return mode; }, press(on) { on ? touches.add(1) : touches.delete(1); } };
  $('go').textContent = 'Play'; $('go').disabled = false;
}
