// From film to screen: the look of an old print, title cards, the beam of light, and the final picture on your display.
import * as THREE from 'three';
import { film } from './vox.js';
import { SCREEN, LENS, PZ, U } from './place.js';

const QUAD = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const mat = (f, un, o = {}) => new THREE.ShaderMaterial({ vertexShader: QUAD, fragmentShader: f, uniforms: Object.fromEntries(Object.entries(un).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, ...o });
const FW = 640, FH = 480;

export class Projection {
  constructor(R, calm) {
    this.R = R; this.calm = calm; const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    this.raw = rt(FW, FH, { depthBuffer: true, samples: 2 }); this.out = rt(FW, FH, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); film.value = this.out.texture;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.Camera();
    const c = this.canvas = document.createElement('canvas'); c.width = 640; c.height = 480; this.g = c.getContext('2d'); this.card = new THREE.CanvasTexture(c); this.card.colorSpace = THREE.SRGBColorSpace; this.drawn = null;
    this.look = mat(`varying vec2 u; uniform sampler2D t; uniform float time, bright, blur, colour, cue, plain, gain; uniform vec2 weave; uniform vec3 lo, hi;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
      vec3 tap(vec2 p){ return texture2D(t, clamp(p,0.,1.)).rgb; }
      void main(){ vec2 p = u + weave; vec3 c = tap(p); if (blur > .01) { for (int i = 1; i < 17; i++) { float a = float(i)*2.4, r = sqrt(float(i)/16.); c += tap(p + vec2(cos(a), sin(a)*1.33)*r*blur*.03); } c /= 17.; }
        c = pow(max(c*gain, 0.), vec3(.4545)); float l = dot(c, vec3(.3,.59,.11)); vec3 g = mix(vec3(l), c, colour); g = lo + g*(hi-lo); g = mix(g, c, plain);
        float f = floor(time*24.); g += (h(floor(u*vec2(320.,240.)) + mod(f, 61.)*3.1) - .5)*.055;
        float sx = h(vec2(floor(f/7.), 3.)); g += .10*step(.55, h(vec2(floor(f/7.),1.)))*smoothstep(.0016,.0,abs(u.x - sx - .002*sin(u.y*9.)));
        for (int i = 0; i < 3; i++) { vec2 q = vec2(h(vec2(f, float(i))), h(vec2(float(i)+4., f))); if (h(vec2(f, float(i)+9.)) > .8) g -= .4*smoothstep(.008, .003, length((u-q)*vec2(1.33,1.))); }
        float d = length((u - vec2(.925,.90))*vec2(1.33,1.)); g = mix(g, vec3(.12,.08,.05), cue*smoothstep(.034,.030,d)); g = mix(g, vec3(1.25,1.2,1.05), cue*smoothstep(.026,.022,d));
        vec2 v = u - .5; g *= 1. - dot(v,v)*.75; vec2 e = smoothstep(vec2(0.), vec2(.012), u)*smoothstep(vec2(0.), vec2(.012), 1.-u);
        c = pow(max(g, 0.), vec3(2.2))*bright; c *= mix(vec3(1.), vec3(1.05,.86,.62), clamp(1.-bright,0.,1.)); gl_FragColor = vec4(c*e.x*e.y, 1.); }`,
      { t: null, time: 0, bright: 0, blur: 0, colour: 0, cue: 0, plain: 0, gain: 1, weave: new THREE.Vector2(), lo: new THREE.Vector3(), hi: new THREE.Vector3(1, 1, 1) });
    // Bloom and the last step to the display
    this.bright = mat('varying vec2 u; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = vec3(0.); for (int i=-1;i<2;i++) for (int j=-1;j<2;j++) c += min(texture2D(t, u+vec2(i,j)*px*1.3).rgb, vec3(6.)); c /= 9.; float l = max(c.r,max(c.g,c.b)); gl_FragColor = vec4(c*smoothstep(.55,1.5,l),1.); }', { t: null, px: new THREE.Vector2() });
    this.blurm = mat('varying vec2 u; uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = texture2D(t,u).rgb*.227; c += (texture2D(t,u+d*1.385).rgb+texture2D(t,u-d*1.385).rgb)*.316; c += (texture2D(t,u+d*3.231).rgb+texture2D(t,u-d*3.231).rgb)*.0703; gl_FragColor = vec4(c,1.); }', { t: null, d: new THREE.Vector2() });
    this.final = mat(`varying vec2 u; uniform sampler2D t, b1, b2; uniform float time, fade; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){ vec3 c = texture2D(t,u).rgb + texture2D(b1,u).rgb*.35 + texture2D(b2,u).rgb*.5; vec2 v = u-.5; c *= 1.-dot(v,v)*.7; c = aces(c*.92); c = pow(c, vec3(.4545)); c = mix(vec3(dot(c, vec3(.3,.59,.11))), c, .88); c = mix(c, c*c*(3.-2.*c), .12); c += (h(u*917.+fract(time))-.5)*.014; gl_FragColor = vec4(c*fade,1.); }`, { t: null, b1: null, b2: null, time: 0, fade: 1 });
  }
  blit(m, to) { this.quad.material = m; this.R.setRenderTarget(to); this.R.render(this.qs, this.qc); }
  resize(w, h) { for (const k of ['main', 'q1', 'q2', 'e1', 'e2']) this[k]?.dispose(); const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: THREE.HalfFloatType, depthBuffer: false, ...o }); this.main = rt(w, h, { depthBuffer: true, samples: 4 }); this.q1 = rt(w / 4, h / 4); this.q2 = rt(w / 4, h / 4); this.e1 = rt(w / 16, h / 16); this.e2 = rt(w / 16, h / 16); this.bright.uniforms.px.value.set(1 / w * 2, 1 / h * 2); }
  // Cards are drawn on a canvas: titles, the countdown, and the slide for a pause.
  paint(kind, text) {
    const key = kind + text; if (this.drawn === key) return; this.drawn = key; const g = this.g, W = 640, H = 480; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (kind === 'count') { const [n, a] = text.split('|'); g.fillStyle = '#b9b2a4'; g.fillRect(0, 0, W, H); g.fillStyle = '#8f897d'; g.beginPath(); g.moveTo(320, 240); g.arc(320, 240, 520, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * a); g.fill(); g.strokeStyle = '#2a2722'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 240); g.lineTo(W, 240); g.moveTo(320, 0); g.lineTo(320, H); g.stroke(); g.lineWidth = 7; for (const r of [150, 172]) { g.beginPath(); g.arc(320, 240, r, 0, 7); g.stroke(); } g.fillStyle = '#1d1b18'; g.font = '700 210px Oswald, sans-serif'; g.fillText(n, 320, 256); }
    else if (kind === 'slide') { g.fillStyle = '#f3e3bb'; g.fillRect(0, 0, W, H); g.strokeStyle = '#7a2f35'; g.lineWidth = 6; g.strokeRect(34, 34, W - 68, H - 68); g.fillStyle = '#7a2f35'; g.font = '58px Limelight, serif'; g.fillText('One moment', 320, 205); g.fillText('please', 320, 275); }
    else { g.fillStyle = '#0d0c0b'; g.fillRect(0, 0, W, H); g.strokeStyle = '#d8d0c0'; g.lineWidth = 3; g.strokeRect(40, 40, W - 80, H - 80); g.lineWidth = 1.5; g.strokeRect(50, 50, W - 100, H - 100); for (const x of [40, W - 40]) for (const y of [40, H - 40]) { g.fillStyle = '#0d0c0b'; g.fillRect(x - 13, y - 13, 26, 26); g.fillStyle = '#d8d0c0'; g.save(); g.translate(x, y); g.rotate(.785); g.fillRect(-7, -7, 14, 14); g.restore(); } const L = text.split('\n'); let s = L.join('').length < 26 ? 62 : 40; g.font = `${s}px Limelight, serif`; while (s > 20 && Math.max(...L.map(l => g.measureText(l).width)) > W - 150) g.font = `${--s}px Limelight, serif`; g.fillStyle = '#f2ebda'; L.forEach((l, i) => g.fillText(l, 320, 242 + (i - (L.length - 1) / 2) * s * 1.35)); }
    this.card.needsUpdate = true;
  }
  // o: { reel, t, slide, count, bright, blur, cue, film }
  render(o, time) {
    const R = this.R, k = this.look.uniforms; let src = this.raw.texture, plain = 0;
    if (o.bright > .001) { if (o.count) { this.paint('count', o.count); src = this.card; } else if (o.slide) { this.paint('slide', ''); src = this.card; plain = 1; } else if (o.reel) { o.reel.seek(o.t); if (o.reel.card) { this.paint('card', o.reel.card); src = this.card; } else { R.shadowMap.needsUpdate = true; R.setRenderTarget(this.raw); R.clear(); R.render(o.reel.scene, o.reel.cam); } } }
    k.t.value = src; k.time.value = time; k.blur.value = o.blur; k.cue.value = o.cue; k.plain.value = plain; k.gain.value = src === this.raw.texture ? o.film.gain || 1 : 1; k.colour.value = o.film.colour; k.lo.value.set(...o.film.tint[0]); k.hi.value.set(...o.film.tint[1]);
    k.bright.value = o.bright * (this.calm ? 1 : 1 + Math.sin(time * 71) * .012 + Math.sin(time * 23) * .012); this.calm ? k.weave.value.set(0, 0) : k.weave.value.set(Math.sin(time * 5.1) * .0007, Math.sin(time * 7.7) * .0011); this.blit(this.look, this.out);
  }
  present(scene, cam, time, fade) {
    const R = this.R; R.setRenderTarget(this.main); R.clear(); R.render(scene, cam); const b = (m, un, to) => { for (const [k, v] of Object.entries(un)) v.isVector2 ? m.uniforms[k].value.copy(v) : m.uniforms[k].value = v; this.blit(m, to); }, V = (x, y) => new THREE.Vector2(x, y), { q1, q2, e1, e2 } = this;
    b(this.bright, { t: this.main.texture }, q1); b(this.blurm, { t: q1.texture, d: V(1 / q1.width, 0) }, q2); b(this.blurm, { t: q2.texture, d: V(0, 1 / q1.height) }, q1); b(this.blurm, { t: q1.texture, d: V(1 / e1.width, 0) }, e2); b(this.blurm, { t: e2.texture, d: V(0, 1 / e1.height) }, e1); b(this.blurm, { t: e1.texture, d: V(2 / e1.width, 0) }, e2); b(this.blurm, { t: e2.texture, d: V(0, 2 / e1.height) }, e1);
    b(this.final, { t: this.main.texture, b1: q1.texture, b2: e1.texture, time, fade }, null);
  }
}
export function makeScreen(scene) {
  const S = SCREEN, m = new THREE.Mesh(new THREE.PlaneGeometry(S.w, S.h), new THREE.ShaderMaterial({ uniforms: { t: film, base: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; uniform sampler2D t; uniform float base; void main(){ gl_FragColor = vec4(texture2D(t,u).rgb*1.12 + vec3(.9,.8,.68)*base, 1.); }' })); m.position.set(S.x, S.y, S.z); scene.add(m); return m;
}
// The beam: each pixel walks through the pyramid of light between lens and screen and picks up the colours of the film on the way.
export function makeBeam(scene) {
  const g = new THREE.BufferGeometry(), a = [0, 0, 0], w = SCREEN.w / 2, h = SCREEN.h / 2; g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, -1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1], 3)); g.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1, 1, 3, 2, 1, 4, 3]);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide, uniforms: { t: film, A: { value: new THREE.Vector3() }, C: { value: new THREE.Vector3(SCREEN.x, SCREEN.y, SCREEN.z + .3) }, half_: { value: new THREE.Vector2(w, h) }, k: { value: 1 }, time: { value: 0 } },
    vertexShader: 'uniform vec3 A, C; uniform vec2 half_; varying vec3 w; void main(){ vec3 p = position.z < .5 ? A : C + vec3(position.xy*half_, 0.); w = p; gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); }',
    fragmentShader: `uniform sampler2D t; uniform vec3 A, C; uniform vec2 half_; uniform float k, time; varying vec3 w; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
    void clip(float a, float b, inout float n, inout float f){ if (abs(b) < 1e-6) { if (a > 0.) f = -1.; return; } float q = -a/b; if (b > 0.) f = min(f, q); else n = max(n, q); }
    void main(){ vec3 o = cameraPosition, d = normalize(w - o); float L = A.z - C.z; float s0 = (A.z-o.z)/L, s1 = -d.z/L; vec2 c0 = o.xy - A.xy - (C.xy-A.xy)*s0, c1 = d.xy - (C.xy-A.xy)*s1;
      float n = 0., f = 60.; clip(c0.x - half_.x*s0, c1.x - half_.x*s1, n, f); clip(-c0.x - half_.x*s0, -c1.x - half_.x*s1, n, f); clip(c0.y - half_.y*s0, c1.y - half_.y*s1, n, f); clip(-c0.y - half_.y*s0, -c1.y - half_.y*s1, n, f); clip(.012 - s0, -s1, n, f); clip(s0 - 1., s1, n, f);
      if (f <= n) discard; vec3 sum = vec3(0.); float dt = (f-n)/16., j = h(gl_FragCoord.xy + fract(time));
      for (int i = 0; i < 16; i++) { float q = n + (float(i)+j)*dt, s = s0 + s1*q; vec2 uv = (c0 + c1*q)/(half_*s)*.5 + .5; vec3 p = o + d*q; float fog = .72 + .28*sin(p.x*1.7 + time*.2 + sin(p.z*.9 - time*.13)*2.)*sin(p.y*2.3 - time*.17 + p.z*.5); sum += textureLod(t, uv, 3.2).rgb*fog/(.035 + s*s*1.6); }
      gl_FragColor = vec4(sum*dt*k*.0042, 1.); }` })); m.frustumCulled = false; m.renderOrder = 5; scene.add(m); m.from = x => m.material.uniforms.A.value.set(x, LENS, PZ - 18 * U); return m;
}
