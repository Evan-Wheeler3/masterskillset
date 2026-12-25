// The whole picture finish in one cheap chain: glow, sun rays, shockwave ripple, tone and colour.
// Glow is blurred at a quarter size and below, so a phone pays for only one full-screen pass.
import { THREE, V, G, clamp } from './core.js';
import { uniforms as U } from './world.js';
const vs = 'varying vec2 u; void main(){ u=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
export const warps = []; export function warp(p, r, life = .8) { warps.push({ p: p.clone(), r, t: 0, l: life }); if (warps.length > 3) warps.shift(); }
export class Post {
  constructor(gl, samples) {
    this.gl = gl; this.cam = new THREE.Camera(); this.sc = new THREE.Scene(); this.q = new THREE.Mesh(tri); this.q.frustumCulled = false; this.sc.add(this.q); const o = { type: THREE.HalfFloatType, depthBuffer: false };
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples }); this.m = [0, 1, 2, 3].map(() => new THREE.WebGLRenderTarget(4, 4, o));
    const M = (f, un, x) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: f, uniforms: un, depthTest: false, depthWrite: false, ...x }), t = () => ({ value: null });
    this.down = M('uniform sampler2D t; uniform vec2 s; uniform float k; varying vec2 u; void main(){ vec3 c=min(texture2D(t,u+s).rgb,8.)+min(texture2D(t,u-s).rgb,8.)+min(texture2D(t,u+vec2(s.x,-s.y)).rgb,8.)+min(texture2D(t,u+vec2(-s.x,s.y)).rgb,8.); c*=.25; if(k>0.){ float b=max(c.r,max(c.g,c.b)); c*=smoothstep(k,k+.9,b); } gl_FragColor=vec4(c,1.); }', { t: t(), s: { value: new THREE.Vector2() }, k: { value: 0 } });
    this.up = M('uniform sampler2D t; uniform vec2 s; varying vec2 u; void main(){ vec3 c=texture2D(t,u+s).rgb+texture2D(t,u-s).rgb+texture2D(t,u+vec2(s.x,-s.y)).rgb+texture2D(t,u+vec2(-s.x,s.y)).rgb; gl_FragColor=vec4(c*.25,1.); }', { t: t(), s: { value: new THREE.Vector2() } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    this.fin = M(`uniform sampler2D t,b; uniform vec3 sun,sunC; uniform vec4 w[3]; uniform float asp,hit,fast,red; varying vec2 u; void main(){ vec2 q=u; float e=0.; for(int i=0;i<3;i++){ vec2 d=(u-w[i].xy)*vec2(asp,1.); float l=length(d)+1e-4, k=exp(-pow((l-w[i].z)/(.02+w[i].z*.16),2.))*w[i].w; q-=d/l*k*min(.045,l*.22)/vec2(asp,1.); e+=k; }
      vec3 c=texture2D(t,q).rgb; vec2 r=(u-.5); float rr=dot(r,r); float ab=hit*.008+e*.004; if(ab>.0004){ c.r=texture2D(t,q+r*ab).r; c.b=texture2D(t,q-r*ab).b; } vec3 g=texture2D(b,q).rgb; 
      if(sun.z>0.){ vec2 d=(sun.xy-u)*.11; vec2 p=u; vec3 a=vec3(0.); float f=1.; for(int i=0;i<8;i++){ p+=d; a+=min(texture2D(b,p).rgb,1.6)*f; f*=.86; } c+=a*sunC*.035*sun.z*smoothstep(1.3,.1,length((sun.xy-u)*vec2(asp,1.))); }
      c+=g*.17; c*=1.-rr*.34; c+=vec3(.5,.02,0.)*hit*rr*1.2; c*=1.36; c=(c*(2.51*c*.6+.03))/(c*(2.43*c*.6+.59)*1.0+.14); c=clamp(c,0.,1.); float l=dot(c,vec3(.3,.6,.1)); c=mix(vec3(l),c,1.2); c=pow(max(c,0.),vec3(1./2.2)); c=mix(c,c*c*(3.-2.*c),.22); gl_FragColor=vec4(c,1.); }`,
      { t: t(), b: t(), sun: { value: V() }, sunC: { value: new THREE.Color() }, w: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, asp: { value: 1 }, hit: { value: 0 }, fast: { value: 0 }, red: { value: 0 } });
  }
  size(w, h, r) { w = Math.round(w * r); h = Math.round(h * r); this.rt.setSize(w, h); this.m.forEach((m, i) => m.setSize(Math.max(2, w >> 2 + i), Math.max(2, h >> 2 + i))); this.fin.uniforms.asp.value = w / h; }
  pass(mat, to) { this.q.material = mat; this.gl.setRenderTarget(to); this.gl.render(this.sc, this.cam); }
  render(scene, camera, dt) {
    const gl = this.gl; gl.setRenderTarget(this.rt); gl.clear(); gl.render(scene, camera); const ac = gl.autoClear, sh = gl.shadowMap.autoUpdate; gl.autoClear = false; gl.shadowMap.autoUpdate = false; let s = this.rt;
    for (const [i, m] of this.m.entries()) { const u = this.down.uniforms; u.t.value = s.texture; u.s.value.set(1 / s.width, 1 / s.height); u.k.value = i ? 0 : .95; this.pass(this.down, m); s = m; }
    for (let i = 3; i > 0; i--) { const u = this.up.uniforms, a = this.m[i]; u.t.value = a.texture; u.s.value.set(.7 / a.width, .7 / a.height); this.pass(this.up, this.m[i - 1]); }
    const f = this.fin.uniforms, p = V(); f.t.value = this.rt.texture; f.b.value = this.m[0].texture; p.copy(camera.position).addScaledVector(U.uSun.value, 500).project(camera); f.sun.value.set(p.x * .5 + .5, p.y * .5 + .5, p.z < 1 && Math.abs(p.x) < 1.6 && Math.abs(p.y) < 1.6 ? 1 : 0); f.sunC.value.copy(U.uSunC.value); f.hit.value = clamp((G.pain || 0)); G.pain = Math.max(0, (G.pain || 0) - dt * 2);
    for (let i = 0; i < 3; i++) { const w = warps[i], o = f.w.value[i]; if (!w) { o.w = 0; continue; } w.t += dt; const k = w.t / w.l, d = camera.position.distanceTo(w.p); p.copy(w.p).project(camera); o.set(p.x * .5 + .5, p.y * .5 + .5, w.r * (1 - (1 - k) ** 2) / Math.max(4, d) * .85, p.z < 1 ? Math.max(0, 1 - k) * (d < 30 ? .14 : 1) : 0); } while (warps.length && warps[0].t > warps[0].l) warps.shift();
    this.pass(this.fin, null); gl.autoClear = ac; gl.shadowMap.autoUpdate = sh;
  }
}
