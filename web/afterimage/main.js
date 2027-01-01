import { kit } from './gl.js';
import { run } from '../kit/v1/loop.js';
import { Quality } from '../kit/v1/quality.js';
import horizon from './pieces/horizon.js';
import marble from './pieces/marble.js';
import swarm from './pieces/swarm.js';
import mercury from './pieces/mercury.js';
import clouds from './pieces/clouds.js';
import lattice from './pieces/lattice.js';

const $ = id => document.getElementById(id), view = $('view'), PIECES = [horizon, marble, swarm, mercury, clouds, lattice], calm = matchMedia('(prefers-reduced-motion: reduce)').matches ? .3 : 1;
const gl = view.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' }), ok = gl && (gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
if (ok) begin(); else $('sorry').hidden = false;

function begin() {
  const k = kit(gl), LADDER = [2, 1.6, 1.3, 1.05, .85, .68, .54, .42, .3].map(dpr => ({ dpr }));
  const blur = k.program(`uniform sampler2D uT; uniform vec2 uCell; uniform float uFirst; void main(){ vec2 u=gl_FragCoord.xy/uRes; vec3 c=texture(uT,u).rgb*4.; for(int i=0;i<4;i++) c+=texture(uT,u+vec2(i%2==0?-1.:1.,i<2?-1.:1.)*uCell).rgb; c/=8.; if(uFirst>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.55,1.6,l); c=min(c,vec3(12.)); } o=vec4(c,1.); }`);
  const grow = k.program(`uniform sampler2D uT; uniform vec2 uCell; void main(){ vec2 u=gl_FragCoord.xy/uRes; vec3 c=vec3(0.); for(int i=0;i<4;i++) c+=texture(uT,u+vec2(i%2==0?-1.:1.,i<2?-1.:1.)*uCell*.75).rgb*.25; o=vec4(c*.85,1.); }`);
  // Light to screen: glow, a little colour split at the edges, film curve, grain. When the piece changes, the old picture burns away
  const finish = k.program(`uniform sampler2D uT,uGlow,uOld; uniform float uBloom,uExpose,uTone,uMix;
vec3 film(vec3 x){ x*=.72; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ vec2 u=gl_FragCoord.xy/uRes, c=u-.5; float e=dot(c,c)*.006; vec3 x=vec3(texture(uT,u+c*e).r,texture(uT,u).g,texture(uT,u-c*e).b)+texture(uGlow,u).rgb*uBloom; x*=uExpose; x=mix(clamp(x,0.,1.),film(x),uTone); x*=1.-.42*dot(c,c)*1.4;
 x=pow(x,vec3(1./2.2)); if(uMix<1.){ vec2 q=screen(gl_FragCoord.xy); float n=fbm(vec3(q*2.2,3.))*.75+.25*length(q)*.6, m=uMix*1.25-.1, a=smoothstep(m,m-.015,n); vec3 was=texture(uOld,u).rgb; x=mix(was,x,a); x+=vec3(1.,.55,.25)*smoothstep(.035,0.,abs(n-m))*1.1*(1.-uMix); }
 x+=(hash(vec3(gl_FragCoord.xy,mod(uFrame,97.)))-.5)*.022; o=vec4(x,1.); }`);

  const made = new Map(), s = { time: 0, dt: 0, w: 1, h: 1, px: 0, py: 0, down: false, touch: false, tap: false, view: [0, 0] }, want = [0, 0], clocks = PIECES.map(() => 20), rungs = PIECES.map(() => undefined);
  let at = -1, quality, px = 1, scene, levels = [], old, mix = 1, slow = 0, idle = 0;
  const drop = () => { k.drop(scene); levels.forEach(k.drop); };
  const size = () => {
    const w = innerWidth, h = innerHeight, r = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.7e6 / (w * h))); s.w = w; s.h = h; const W = Math.round(w * r), H = Math.round(h * r); if (view.width !== W || view.height !== H) { view.width = W; view.height = H; }
    const q = Math.min(r, px * PIECES[at].scale); drop(); scene = k.target(w * q, h * q); levels = []; for (let i = 0, a = scene.w / 2, b = scene.h / 2; i < 6 && Math.min(a, b) > 6; i++, a /= 2, b /= 2) levels.push(k.target(a, b));
  };
  const keep = () => { // the picture now on screen, for the change-over
    if (!scene) return; k.drop(old); old = k.target(view.width / 2, view.height / 2); paint(old); mix = 0;
  };
  const go = (to, quiet) => {
    to = (to + PIECES.length) % PIECES.length; if (to === at) return; if (!quiet) keep(); at = to; const p = PIECES[at]; if (!made.has(at)) made.set(at, p.make(k)); want[0] = s.view[0] = p.view[0]; want[1] = s.view[1] = p.view[1]; s.time = clocks[at]; slow = 0;
    quality = new Quality(rung => { px = rung.dpr; size(); }, { ladder: LADDER, at: rungs[at] ?? 2, keep: n => { rungs[PIECES.indexOf(p)] = n; } });
    $('name').textContent = p.name; $('hint').textContent = p.hint; document.body.style.setProperty('--ink', p.ink); document.title = `${p.name} · Afterimage`; [...$('dots').children].forEach((d, i) => d.setAttribute('aria-current', i === at)); wake(); try { history.replaceState(null, '', '#' + p.id); } catch { }
  };
  const wake = () => { idle = 0; document.body.classList.remove('rest'); };

  const paint = to => { const p = PIECES[at]; k.pass(finish, to, { uT: scene.tex, uGlow: levels[0].tex, uOld: old && !to ? old.tex : scene.tex, uBloom: p.bloom * .55, uExpose: p.expose, uTone: p.tone ?? 1, uMix: to ? 1 : mix }); };
  const draw = dt => {
    s.dt = dt * calm; s.time += s.dt; clocks[at] = s.time; k.base.time = s.time; k.base.frame++; const e = 1 - Math.exp(-dt * 7); s.view[0] += (want[0] - s.view[0]) * e; s.view[1] += (want[1] - s.view[1]) * e; mix = Math.min(1, mix + dt / 1.3);
    made.get(at).draw(scene, s); s.tap = false;
    let from = scene; levels.forEach((l, i) => { k.pass(blur, l, { uT: from.tex, uCell: [1 / from.w, 1 / from.h], uFirst: i ? 0 : 1 }); from = l; });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.CONSTANT_COLOR); gl.blendColor(.6, .6, .6, 1); for (let i = levels.length - 2; i >= 0; i--) k.pass(grow, levels[i], { uT: levels[i + 1].tex, uCell: [1 / levels[i + 1].w, 1 / levels[i + 1].h] }); gl.disable(gl.BLEND);
    paint(null); if ((idle += dt) > 4) document.body.classList.add('rest');
  };

  // ---- Hands
  let from = null; const spot = e => { s.px = e.clientX; s.py = e.clientY; };
  view.addEventListener('pointerdown', e => { if (!e.isPrimary) return; spot(e); from = { x: e.clientX, y: e.clientY, t: performance.now(), far: 0 }; s.down = s.touch = true; view.setPointerCapture?.(e.pointerId); wake(); });
  view.addEventListener('pointermove', e => { if (!e.isPrimary) return; const dx = e.clientX - s.px, dy = e.clientY - s.py; spot(e); if (e.pointerType === 'mouse') s.touch = true; if (from) { const m = Math.min(s.w, s.h); from.far += Math.abs(dx) + Math.abs(dy); want[0] -= dx / m * 2.6; want[1] = Math.max(-1.4, Math.min(1.4, want[1] + dy / m * (PIECES[at] === clouds ? -.9 : 1.8))); } });
  const up = e => { if (!e.isPrimary || !from) return; if (from.far < 10 && performance.now() - from.t < 280) s.tap = true; from = null; s.down = false; if (e.pointerType !== 'mouse') s.touch = false; };
  view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up); view.addEventListener('pointerleave', () => { if (!from) s.touch = false; });
  $('dots').innerHTML = PIECES.map(p => `<button aria-label="${p.name}"><i></i></button>`).join(''); [...$('dots').children].forEach((b, i) => b.onclick = () => go(i)); $('next').onclick = () => go(at + 1); $('back').onclick = () => go(at - 1);
  addEventListener('keydown', e => { if (e.key === 'ArrowRight') go(at + 1); else if (e.key === 'ArrowLeft') go(at - 1); else return; e.preventDefault(); }); addEventListener('resize', () => size()); addEventListener('hashchange', () => { const i = named(); if (i >= 0) go(i); });
  view.addEventListener('webglcontextlost', e => e.preventDefault()); view.addEventListener('webglcontextrestored', () => location.reload());
  const named = () => PIECES.findIndex(p => '#' + p.id === location.hash); go(Math.max(0, named()), true);
  if (/[?&]test/.test(location.search)) window.__test = { PIECES, go, s, want, step: (n, dt = 1 / 60) => { for (let i = 0; i < n; i++) draw(dt); }, hold: d => { rungs.fill(d); }, set mix(v) { mix = v; } };

  let real = 0; const loop = run({ step() { }, draw: (_, dt) => { draw(dt || real); }, frame: ms => { real = Math.min(ms / 1000, .1); if (ms > 250 && ms < 5000) { if (++slow > 1) { quality.go(quality.at + 2); slow = 0; } } else slow = 0; quality.frame(ms); } });
  if (window.__test) window.__test.loop = loop; $('next').disabled = false;
}
