// The water and the finishing passes. The water has no mesh: a full-screen pass finds where each view ray meets the surface, then refracts the picture below it and mirrors a second picture above it.
import * as THREE from './lib/three.module.min.js';
import { U, GLSL } from './materials.js';

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false;
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const pass = (fs, u, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, ...extra });
const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
export function blit(r, m, t) { quad.material = m; r.setRenderTarget(t); r.render(quad, flat); }

const RW = 36, RH = 18;            // metres covered by the ripple map
export class Water {
  constructor(r, scene, level, small) {
    Object.assign(this, { r, scene, level, small }); this.k = small ? .4 : .5;
    const w = small ? 384 : 640, h = w / 2, o = { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }; this.a = rt(w, h, o); this.b = rt(w, h, o);
    this.pokes = Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0)); this.np = 0; this.acc = 0;
    this.sim = pass(/* glsl */`uniform sampler2D t; uniform vec2 px; uniform vec4 pk[6]; varying vec2 vUv;
      void main(){ vec4 c=texture2D(t,vUv); float a=(texture2D(t,vUv+vec2(px.x,0.)).r+texture2D(t,vUv-vec2(px.x,0.)).r+texture2D(t,vUv+vec2(0.,px.y)).r+texture2D(t,vUv-vec2(0.,px.y)).r)*.25;
        c.g=(c.g+(a-c.r)*1.55)*.988; c.r=(c.r+c.g)*.9985; vec2 p=(vUv-.5)*vec2(${RW}.,${RH}.); for(int i=0;i<6;i++){ vec4 q=pk[i]; if(q.z>0.){ float d=length(p-q.xy)/q.z; c.r+=q.w*exp(-d*d*3.); } } gl_FragColor=vec4(clamp(c.rg,-.12,.12),0.,1.); }`,
      { t: { value: null }, px: { value: new THREE.Vector2(1 / w, 1 / h) }, pk: { value: this.pokes } });
    this.vcam = new THREE.PerspectiveCamera(); this.vcam.layers.set(0); this.texM = new THREE.Matrix4(); this.drip = 0; r.setRenderTarget(this.a); r.clear(); r.setRenderTarget(this.b); r.clear();
  }
  size(w, h) { this.main?.dispose(); this.main?.depthTexture.dispose(); this.refl?.dispose(); this.main = rt(w, h, { depthBuffer: true, samples: 4, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) }); this.refl = rt(Math.max(2, w * this.k | 0), Math.max(2, h * this.k | 0), { depthBuffer: true, generateMipmaps: false, samples: 4 }); }
  poke(x, z, rad, amp) { if (this.np < 6) this.pokes[this.np++].set(x, z, rad, amp); }
  step(dt, t) {
    this.drip -= dt; if (this.drip < 0) { this.drip = .25 + Math.random() * .9; const a = Math.random() * 6.28; this.poke(3 + Math.cos(a) * Math.random() * 8, Math.sin(a) * Math.random() * 4.6, .10, -.045); }
    this.acc = Math.min(this.acc + dt, .05); while (this.acc > 1 / 60) { this.acc -= 1 / 60; for (let i = this.np; i < 6; i++) this.pokes[i].z = 0; this.np = 0; this.sim.uniforms.t.value = this.a.texture; blit(this.r, this.sim, this.b);[this.a, this.b] = [this.b, this.a]; } U.ripple.value = this.a.texture;
  }
  render(cam) {
    const { r, vcam: v, level: y } = this; cam.layers.enable(1);
    // mirrored camera, with its near plane laid along the water
    v.position.setFromMatrixPosition(cam.matrixWorld); const above = v.position.y - y; v.position.y = y - above; const f = new THREE.Vector3(0, 0, -1).transformDirection(cam.matrixWorld), up = new THREE.Vector3(0, 1, 0).transformDirection(cam.matrixWorld); f.y *= -1; up.y *= -1; up.negate(); v.up.copy(up).negate().multiplyScalar(-1); v.lookAt(f.add(v.position));
    v.near = cam.near; v.far = cam.far; v.updateMatrixWorld(); v.projectionMatrix.copy(cam.projectionMatrix); v.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
    this.texM.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    U.clipY.value = y - .2; r.setRenderTarget(this.refl); r.clear(); r.render(this.scene, v); U.clipY.value = -9;
    r.setRenderTarget(this.main); r.clear(); r.render(this.scene, cam);
  }
}

const COMMON = /* glsl */`varying vec2 vUv; uniform sampler2D tCol,tDepth; uniform mat4 iPV; uniform vec3 eye; uniform float level,time,night; ${GLSL.noise}
vec3 world(vec2 uv,float d){ vec4 p=iPV*vec4(vec3(uv,d)*2.-1.,1.); return p.xyz/p.w; }`;
export class Post {
  constructor(r, water, small) {
    Object.assign(this, { r, water, small }); const u = this.u = { tCol: { value: null }, tDepth: { value: null }, iPV: { value: new THREE.Matrix4() }, PV: { value: new THREE.Matrix4() }, eye: { value: new THREE.Vector3() }, level: { value: water.level }, time: U.time, night: U.night, refl: { value: null }, texM: { value: water.texM }, ripple: U.ripple, glass: U.glass, sunD: U.sunD, sunC: U.sunC, shadow: U.shadow, shadowM: U.shadowM, beam: { value: null }, bloom: { value: null }, px: { value: new THREE.Vector2() }, frame: { value: 0 } };
    this.wat = pass(/* glsl */`${COMMON} uniform sampler2D refl,ripple; uniform mat4 texM,PV; uniform vec3 sunD,sunC; uniform vec2 px;
      vec3 nrm(vec2 p,float dist){ vec2 q=p/vec2(${RW}.,${RH}.)+.5,e=vec2(1./${small ? 384 : 640}.,0.); float s=${small ? 384 : 640}./${RW}.; vec2 g=vec2(texture2D(ripple,q+e.xy).r-texture2D(ripple,q-e.xy).r,texture2D(ripple,q+e.yx*2.).r-texture2D(ripple,q-e.yx*2.).r)*s*.5*vec2(1.,1.);
        float t=time*.35; vec2 w=vec2(vn(p*1.6+t)-vn(p*1.6+vec2(.7,0.)+t),vn(p*1.6+t)-vn(p*1.6+vec2(0.,.7)+t))*.022+vec2(vn(p*6.-t*1.6)-vn(p*6.+vec2(.6,0.)-t*1.6),vn(p*6.-t*1.6)-vn(p*6.+vec2(0.,.6)-t*1.6))*.012; return normalize(vec3(-g.x*.9-w.x,1.,-g.y*.9-w.y)); }
      void main(){ vec4 c=texture2D(tCol,vUv); float d=texture2D(tDepth,vUv).r; vec3 P=world(vUv,d),v=P-eye; float L=length(v); v/=L;
        if(v.y<-1e-4&&eye.y>level){ float t=(level-eye.y)/v.y; if(t<L){ vec3 s=eye+v*t; if(abs(s.x)<17.1&&abs(s.z)<8.6){ vec3 n=nrm(s.xz,t); float fade=1./(1.+t*.10); n=normalize(mix(vec3(0.,1.,0.),n,fade));
          vec3 rf=refract(v,n,.75); float dep=max(0.,(level-P.y)); vec3 b=s+rf*(dep/max(-rf.y,.15)); vec4 q=PV*vec4(b,1.); vec2 uv2=q.xy/q.w*.5+.5; vec2 e0=min(vUv,1.-vUv); float hold=smoothstep(0.,.07,min(e0.x,e0.y)); uv2=clamp(mix(vUv,uv2,hold),.001,.999); float d2=texture2D(tDepth,uv2).r; vec3 P2=world(uv2,d2); if(P2.y<level+.01){ c=texture2D(tCol,uv2); P=P2; }
          float len=length(P-s); vec3 under=c.rgb*exp(-vec3(1.15,.42,.50)*len); vec3 amb=mix(vec3(.020,.040,.038),vec3(.006,.007,.008),night); under+=amb*(1.-exp(-len*1.5));
          float F=.02+.98*pow(1.-max(dot(-v,n),0.),5.); vec4 r=texM*vec4(s+vec3(n.x,0.,n.z)*(1.4+min(t,8.)*.25),1.); vec4 r0=texM*vec4(s,1.); vec2 ru=clamp(mix(r0.xy/r0.w,r.xy/r.w,hold),.001,.999); vec2 rp=px*1.6; vec3 R=vec3(0.); float rn=0.; for(int i=0;i<4;i++){ vec3 a=texture2D(refl,ru+rp*vec2(i<2?-.5:.5,i%2==0?-.8:.8)).rgb; if(dot(a,vec3(1.))<600.){ R+=min(a,vec3(40.)); rn+=1.; } } R/=max(rn,1.);
          float edge=smoothstep(0.,.035,level-P.y); c.rgb=mix(c.rgb,mix(under,R,min(1.,F*1.12+.035)),edge); } } }
        gl_FragColor=vec4(max(c.rgb,0.),1.); }`, u);
    const N = small ? 18 : 34;
    this.ray = pass(/* glsl */`#include <packing>
${COMMON} ${GLSL.glass} uniform vec3 sunC; uniform highp sampler2D shadow; uniform mat4 shadowM; uniform float frame;
      float lit(vec3 p){ vec4 q=shadowM*vec4(p,1.); if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) return 1.; return step(q.z-.0008,unpackRGBAToDepth(textureLod(shadow,q.xy,0.))); }
      void main(){ float d=texture2D(tDepth,vUv).r; vec3 P=world(vUv,d),v=P-eye; float L=length(v); v/=L; if(v.y<0.&&eye.y>level) L=min(L,(level-eye.y)/v.y); vec2 e=(vec3(sign(v)*vec3(17.1,15.2,8.6)-eye)/v).xz; L=min(L,min(max(e.x,.1),max(e.y,.1))); L=min(L,36.);
        float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),s=L/${N}.; vec3 a=vec3(0.); float mu=dot(v,sunD),ph=.14+.55*pow(.5+.5*mu,6.);
        for(int i=0;i<${N};i++){ vec3 p=eye+v*(float(i)+j)*s; float l=lit(p); if(l>.5){ float n=vn(p.xz*.55+vec2(time*.05,p.y*.7-time*.03)); a+=glassTint(p)*(.35+1.1*n*n)*exp(-float(i)*s*.022); } }
        gl_FragColor=vec4(a*s*sunC*ph*mix(.0052,.05,night),L); }`, u);
    this.soft = pass(/* glsl */`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main(){ vec4 c=texture2D(t,vUv),s=vec4(c.rgb,1.); for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){ if(x==0&&y==0)continue; vec4 q=texture2D(t,vUv+vec2(x,y)*px); float w=exp(-abs(q.a-c.a)*1.2/(1.+c.a*.12)-float(x*x+y*y)*.12); s+=vec4(q.rgb,1.)*w; } gl_FragColor=vec4(s.rgb/s.a,c.a); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.sum = pass(`varying vec2 vUv; uniform sampler2D tCol,beam; void main(){ vec3 c=texture2D(tCol,vUv).rgb; vec4 b=texture2D(beam,vUv); gl_FragColor=vec4(min(c*exp(-b.a*.0035)+b.rgb,vec3(90.)),1.); }`, u);
    this.down = pass(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first; void main(){ vec3 s=vec3(0.); float w=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec3 c=texture2D(t,vUv+vec2(x,y)*px*1.5).rgb; float k=(x==0?2.:1.)*(y==0?2.:1.); if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=max(l-.55,0.)/(l+.001); k/=1.+l*.12; } s+=c*k; w+=k; } gl_FragColor=vec4(s/w,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.up = pass(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main(){ vec3 s=vec3(0.); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++) s+=texture2D(t,vUv+vec2(x,y)*px).rgb*(x==0?2.:1.)*(y==0?2.:1.); gl_FragColor=vec4(s/16.*.82,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() } }, { blending: THREE.AdditiveBlending, transparent: true });
    this.fin = pass(/* glsl */`varying vec2 vUv; uniform sampler2D tCol,bloom; uniform float time,night; uniform vec2 px; ${GLSL.noise}
      vec3 agx(vec3 c){ c=mat3(.842479062,.0423282422,.0423756549,.0784335999,.878468636,.0784336,.0792237451,.0791661274,.879142973)*c; c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.); vec3 a=c*c,b=a*a; c=15.5*b*a-40.14*b*c+31.96*b-6.868*a*c+.4298*a+.1191*c-.00232;
        float l=dot(c,vec3(.2126,.7152,.0722)); c=pow(max(c,0.),vec3(1.22)); c=l+(c-l)*1.38; return mat3(1.19687900,-.0528968517,-.0529716355,-.0980208811,1.15190313,-.0980434501,-.0990297440,-.0989611768,1.15107367)*c; }
      void main(){ vec2 q=vUv-.5; vec3 c=texture2D(tCol,vUv).rgb; vec3 e=texture2D(tCol,vUv+vec2(px.x,0.)).rgb+texture2D(tCol,vUv-vec2(px.x,0.)).rgb+texture2D(tCol,vUv+vec2(0.,px.y)).rgb+texture2D(tCol,vUv-vec2(0.,px.y)).rgb; vec3 k=clamp(c*1.72-e*.18,min(c,e*.25)*.8,max(c,e*.25)*1.25); c=k; c+=texture2D(bloom,vUv).rgb*.085;
        c*=mix(1.95,2.3,night)*(1.-dot(q,q)*.75); c*=mix(vec3(1.03,1.,.95),vec3(1.,.985,1.02),night); c=max(agx(c),0.); c=pow(c,vec3(1.)); c+=(h21(gl_FragCoord.xy+fract(time)*61.)-.5)*.022*(1.-c); gl_FragColor=vec4(c,1.); }`, u);
  }
  size(w, h) { for (const t of [this.a, this.b, this.c, this.d, ...(this.mip || [])]) t?.dispose(); const k = this.small ? .34 : .5; this.w = w; this.h = h; this.a = rt(w, h); this.b = rt(w, h); this.c = rt(w * k | 0, h * k | 0); this.d = rt(w * k | 0, h * k | 0); this.mip = []; let a = w, b = h; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.mip.push(rt(a, b)); } }
  render(cam) {
    const { r, u, water: q } = this; u.PV.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); u.iPV.value.copy(u.PV.value).invert(); u.eye.value.setFromMatrixPosition(cam.matrixWorld); u.tDepth.value = q.main.depthTexture; u.tCol.value = q.main.texture; u.refl.value = q.refl.texture; u.texM.value = q.texM; u.frame.value++;
    blit(r, this.wat, this.a); blit(r, this.ray, this.c); for (const [s, t] of [[this.c, this.d], [this.d, this.c]]) { this.soft.uniforms.t.value = s.texture; this.soft.uniforms.px.value.set(1 / s.width, 1 / s.height); blit(r, this.soft, t); }
    u.tCol.value = this.a.texture; u.beam.value = this.c.texture; blit(r, this.sum, this.b);
    let s = this.b; for (let i = 0; i < 6; i++) { const m = this.down.uniforms; m.t.value = s.texture; m.px.value.set(1 / s.width, 1 / s.height); m.first.value = i ? 0 : 1; blit(r, this.down, this.mip[i]); s = this.mip[i]; }
    r.autoClear = false; for (let i = 5; i > 0; i--) { const m = this.up.uniforms; m.t.value = this.mip[i].texture; m.px.value.set(1 / this.mip[i].width, 1 / this.mip[i].height); blit(r, this.up, this.mip[i - 1]); } r.autoClear = true;
    u.tCol.value = this.b.texture; u.bloom.value = this.mip[0].texture; u.px.value.set(1 / this.w, 1 / this.h); blit(r, this.fin, null);
  }
}
