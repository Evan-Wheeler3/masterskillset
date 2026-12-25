// The solid part of every effect: bodies of fire, water, wind and rock, impact stars, and marks on the ground.
// Three instanced draws in all, however many are on screen. The puffs in fx.js are the wisps around these.
import { THREE, V, G, PHONE, clamp, rnd } from './core.js';
import { uniforms as U } from './world.js';

export const FIRE = 0, WATER = 1, AIR = 2, EARTH = 3, ZAP = 4, KIND = [EARTH, WATER, FIRE, AIR];
/** Glow colour of each element, brighter than white so it blooms. */
export const HUE = [[2.2, 1.5, .5], [.5, 1.8, 3], [3.6, 1.3, .22], [1.5, 1.7, 1.6]];
const SURF = `uniform sampler2D nT; uniform float uT; uniform vec3 uAmb,uSunC;
vec4 body(float kind,float n,float heat,float cut,float rim,float up){ float d=n-cut; if(d<0.) return vec4(0.);
  vec3 lit=uAmb*.6+uSunC*(.35+.35*up); float edge=1.-smoothstep(0.,.09,d);
  if(kind<.5){ float h=clamp(heat+d*.9,0.,1.); vec3 c=mix(vec3(.45,.02,.0),vec3(1.7,.24,.01),smoothstep(0.,.45,h)); c=mix(c,vec3(2.1,.72,.06),smoothstep(.45,.8,h)); c=mix(c,vec3(2.7,1.6,.4),smoothstep(.88,1.,h)); return vec4(c,.86); }
  if(kind<1.5){ vec3 c=mix(vec3(.02,.3,.62),vec3(.2,.8,1.),smoothstep(.1,.7,n))*lit*1.5; float f=max(edge,smoothstep(.55,.95,rim)); return vec4(mix(c,vec3(1.25,1.4,1.45)*lit*1.35,f),mix(.72,.96,f)); }
  if(kind<2.5){ float f=smoothstep(.2,.9,rim); return vec4(vec3(1.05,1.15,1.12)*(lit+.25),(.1+.5*max(f,edge))*.75); }
  if(kind<3.5){ vec3 c=mix(vec3(.3,.2,.12),vec3(.86,.68,.46),smoothstep(-.4,.8,up+(n-.5)))*lit*1.35; return vec4(c,.94); }
  float h=clamp(heat+d,0.,1.); return vec4(mix(vec3(.25,.35,2.4),vec3(3.2,3.8,6.5),h),.85); }`;
const mix4 = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation };
class Pool {
  constructor(scene, geo, cap, vs, fs, order) { const g = this.g = new THREE.InstancedBufferGeometry(); g.index = geo.index; g.setAttribute('position', geo.attributes.position); this.cap = cap; this.n = 0; this.a = ['A', 'B', 'C', 'D'].map(k => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }); g.instanceCount = 0; const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...mix4, side: THREE.DoubleSide, uniforms: U, vertexShader: vs, fragmentShader: fs })); m.frustumCulled = false; m.renderOrder = order; scene.add(m); }
  put(a, b, c, d) { if (this.n >= this.cap) return; const i = this.n++; this.a[0].setXYZW(i, ...a); this.a[1].setXYZW(i, ...b); this.a[2].setXYZW(i, ...c); this.a[3].setXYZW(i, ...d); }
  done() { this.g.instanceCount = this.n; for (const a of this.a) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; } this.n = 0; }
}
let quads, shells, cones; const live = [], NOW = [];
export function buildVfx(s) {
  // A position+size, B colour+alpha, C mode, age 0–1, seed, spin
  quads = new Pool(s, new THREE.PlaneGeometry(2, 2), 80, `attribute vec4 A,B,C,D; varying vec2 q; varying vec4 b,c; varying float nr; void main(){ nr=smoothstep(2.,7.,distance(cameraPosition,A.xyz)); q=position.xy; b=B; c=C; if(C.x<1.5){ vec4 m=viewMatrix*vec4(A.xyz,1.); float s=sin(C.w),k=cos(C.w); m.xy+=mat2(k,s,-s,k)*q*A.w; m.z+=min(A.w*.5,1.2); gl_Position=projectionMatrix*m; } else gl_Position=projectionMatrix*viewMatrix*vec4(A.xyz+vec3(q.x,0.,q.y)*A.w,1.); }`,
    `uniform sampler2D nT; uniform float uT; varying vec2 q; varying vec4 b,c; varying float nr; void main(){ float r=length(q); if(r>1.) discard; float an=atan(q.y,q.x), f=c.y, a=0., al=0.; vec3 k=b.rgb;
     if(c.x<.5){ float sp=pow(abs(cos(an*2.+c.z)),14.)*.95+pow(abs(cos(an*3.5+c.z*3.)),22.)*.6; float R=(.16+.84*min(1.,sp))*(1.-f*f); a=smoothstep(R,R*.25,r)*(1.-f*.4); k=mix(k,vec3(5.),smoothstep(.45,0.,r)*(1.-f)); al=a*.5; }
     else if(c.x<1.5){ a=(exp(-r*r*5.)-.0067)*(1.-f); }
     else if(c.x<2.5){ float e=smoothstep(.9,.93,r)*smoothstep(1.,.97,r), d=smoothstep(.78,.8,r)*smoothstep(.86,.84,r)*step(.5,fract(an*1.9099+uT*.6)), s=smoothstep(f+.02,f-.02,r)*(.12+.3*smoothstep(f-.3,f,r)); a=(e*.55+d*.38+s*.6)*nr; al=a*.7; }
     else if(c.x<3.5){ float n=texture2D(nT,q*.35+c.z).g, w=an*1.4324+(n-.5)*2.6*r, v=abs(fract(w+c.z)-.5), z=abs(fract(w*2.+c.z*2.+r*.6)-.5); float l=smoothstep(.13*(1.-r),0.,v-.004)+smoothstep(.09*(1.-r),0.,z)*step(.35,r)*.8; l*=smoothstep(1.,.55,r); a=l*(1.-f)*(1.-f); al=max(l*.9,smoothstep(1.,.1,r)*.55)*(1.-smoothstep(.55,1.,f)); }
     else { float n=texture2D(nT,vec2(an*.48,r*.8-uT*.4)+c.z).g; float w=smoothstep(.2,0.,abs(r-(.25+.7*f)))*smoothstep(.35,.6,n); a=w*(1.-f)*.7; al=a*.55; }
     gl_FragColor=vec4(k*a*b.a,al*b.a); }`, 5);
  // A position+radius, B kind, age, seed, heat, C stretch direction+amount
  shells = new Pool(s, new THREE.IcosahedronGeometry(1, PHONE ? 4 : 6), 40, `attribute vec4 A,B,C,D; varying vec3 n,w,p; varying vec4 b; uniform sampler2D nT; uniform float uT; void main(){ p=position; b=B; float h=texture2D(nT,p.xz*.31+p.y*.23+B.z+uT*.35).g; vec3 o=p*(1.+(h-.5)*(B.x>2.5?.55:.7)); o+=C.xyz*dot(p,C.xyz)*C.w; n=normalize(p); w=A.xyz+o*A.w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    SURF + `varying vec3 n,w,p; varying vec4 b; void main(){ vec3 v=normalize(cameraPosition-w); float fc=abs(dot(n,v)); float a=texture2D(nT,vec2(p.x+p.z*.6,p.y-p.z*.4)*.42+b.z+vec2(0.,-uT*.5)).g, c=texture2D(nT,vec2(p.y+p.x*.5,p.z-p.x*.5)*.95+b.z*2.).b; float q=a*.62+c*.38; if(b.x>1.5&&b.x<2.5) q=q*.55+.45*texture2D(nT,vec2(atan(p.z,p.x)*.32+p.y*.6-uT,p.y*1.6)).g; float cut=mix(b.x>1.5&&b.x<2.5?.42:.12,.86,b.y*b.y); vec4 k=body(b.x,q,b.w*(1.-b.y)*(.35+.65*fc),cut,1.-fc,n.y); k.a*=smoothstep(1.5,6.,distance(cameraPosition,w)); if(k.a<=.01) discard; gl_FragColor=vec4(k.rgb*k.a,k.a); }`, 5);
  // A start+width, B direction+length, C kind, alpha, seed, flare at the start
  cones = new Pool(s, new THREE.CylinderGeometry(1, 1, 1, 18, 14, true).translate(0, .5, 0), 18, `attribute vec4 A,B,C,D; varying vec3 n,w; varying vec4 c; varying vec2 q; varying float en; uniform float uT; void main(){ vec3 d=B.xyz, x=normalize(abs(d.y)>.95?cross(d,vec3(1.,0.,0.)):cross(d,vec3(0.,1.,0.))), z=cross(d,x); float y=position.y; n=x*position.x+z*position.z; float r=(C.w+(1.-C.w)*pow(y,.75))*(1.+.13*sin(y*11.-uT*19.+C.z)); vec3 b=(x*sin(uT*13.+y*7.+C.z)+z*cos(uT*11.+y*6.))*y*y*A.w*.28; w=A.xyz+d*y*B.w+n*r*A.w+b; q=vec2(atan(position.z,position.x),y); c=C; en=1.-smoothstep(.86,.98,abs(dot(d,normalize(cameraPosition-A.xyz-d*B.w*.5)))); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    SURF + `varying vec3 n,w; varying vec4 c; varying vec2 q; varying float en; void main(){ float fc=abs(dot(n,normalize(cameraPosition-w))); float a=texture2D(nT,vec2(q.x*.3183,q.y*.9-uT*1.9)+c.z).g, e=texture2D(nT,vec2(q.x*.6366+q.y*.3,q.y*2.1-uT*3.1)+c.z).b; float m=a*.6+e*.4, cut=mix(.1,.82,q.y*q.y)+(1.-fc)*.22+(1.-c.y)*.8;
     if(c.x>1.5&&c.x<2.5){ float s=sin(q.x*3.+q.y*15.-uT*24.)*.5+.5; m=m*.45+s*.5; cut=.52+.4*abs(q.y-.35)+(1.-c.y)*.8; } vec4 k=body(c.x,m,(1.-q.y)*.75*fc+.12,cut,1.-fc,n.y); k.a*=en*smoothstep(1.,4.,distance(cameraPosition,w)); if(k.a<=.01) discard; gl_FragColor=vec4(k.rgb*k.a,k.a); }`, 5);
}
// At most this many of each kind at once in a duel; an older one bows out when a new one needs its place
const ROOM = { star: 3, crack: 2, wash: 2, warn: 2, shell: 5, cone: 4 }, SHORT = { crack: .45, wash: .8, shell: .8 };
const add = o => { if (G.mode === 'duel') { o.l *= SHORT[o.k] || 1; if (o.k === 'shell') o.r = Math.min(o.kind === AIR ? 3.6 : 4.4, o.r * (o.kind === EARTH ? .55 : .75)); let n = 0; for (let i = live.length - 1; i >= 0; i--) if (live[i].k === o.k && ++n >= ROOM[o.k]) live[i].t = Math.max(live[i].t, live[i].l * .75); } if (live.length > 110) live.shift(); o.t = 0; o.s = rnd(9); live.push(o); return o; }, col = (c, a = 1) => [...c, a];
/** A sharp star at the moment of impact. */
export const star = (p, r, c, l = .2) => add({ k: 'star', p: p.clone(), r, c, l });
/** Cracks in the ground that glow, then cool. */
export const crack = (p, r, c, l = 2.6) => add({ k: 'crack', p: p.clone(), r, c, l });
/** A foam or dust ring sliding out along the ground. */
export const wash = (p, r, c, l = .7) => add({ k: 'wash', p: p.clone(), r, c, l });
/** A warning on the ground that fills up as the blow comes in. */
export const warn = (p, r, c, l) => add({ k: 'warn', p: p.clone(), r, c, l });
/** A burst of fire, water, wind or rock dust that swells and tears apart. */
export const shell = (p, r, kind, l = .5, v) => add({ k: 'shell', p: p.clone(), r, kind, l, v: v?.clone() });
/** A cone thrown from a point along d. */
export const cone = (p, d, len, w, kind, l = .3, flare = .15) => add({ k: 'cone', p: p.clone(), d: d.clone(), len, r: w, kind, l, flare });
// These last one frame, for things that are held or flying
export const blob = (p, r, kind, v) => NOW.push({ k: 'orb', p: p.clone(), r, kind, v }), halo = (p, r, c, a = 1) => NOW.push({ k: 'glow', p: p.clone(), r, c, a }), jet = (p, d, len, w, kind, a = 1, flare = .1) => NOW.push({ k: 'jet', p: p.clone(), d: d.clone(), len, r: w, kind, a, flare }), ring = (p, r, c, f) => NOW.push({ k: 'ring', p: p.clone(), r, c, f });
const out = f => 1 - (1 - f) ** 3;
export function stepVfx(dt) {
  for (let i = live.length - 1; i >= 0; i--) { const o = live[i]; o.t += dt; const f = o.t / o.l; if (f >= 1) { live.splice(i, 1); continue; } const p = o.p, y = p.y + .07;
    if (o.k === 'star') quads.put([p.x, p.y, p.z, o.r * (.55 + .45 * out(f))], col(o.c), [0, f, o.s, o.s], [0, 0, 0, 0]);
    else if (o.k === 'crack') quads.put([p.x, y, p.z, o.r * out(Math.min(1, f * 7))], col(o.c), [3, f, o.s, 0], [0, 0, 0, 0]);
    else if (o.k === 'wash') quads.put([p.x, y + .04, p.z, o.r], col(o.c), [4, out(f), o.s, 0], [0, 0, 0, 0]);
    else if (o.k === 'warn') quads.put([p.x, y + .03, p.z, o.r], col(o.c), [2, f, o.s, 0], [0, 0, 0, 0]);
    else if (o.k === 'shell') { if (o.v) { p.addScaledVector(o.v, dt); o.v.multiplyScalar(Math.exp(-dt * 4)); } shells.put([p.x, p.y + (o.kind === EARTH || o.kind === FIRE ? f * o.r * .35 : 0), p.z, o.r * (.3 + .7 * out(f))], [o.kind, f, o.s, 1.15], [0, 1, 0, o.kind === WATER ? -.2 : 0], [0, 0, 0, 0]); }
    else if (o.k === 'cone') cones.put([p.x, p.y, p.z, o.r * (.5 + .5 * out(f))], [o.d.x, o.d.y, o.d.z, o.len * out(Math.min(1, f * 2.2))], [o.kind, 1 - f * f, o.s, o.flare], [0, 0, 0, 0]); }
  for (const o of NOW) { const p = o.p; if (o.k === 'orb') { const v = o.v, L = v ? v.length() || 1 : 1; shells.put([p.x, p.y, p.z, o.r], [o.kind, .18, 3 + (G.t * 1.7) % 9, 1.3], v ? [v.x / L, v.y / L, v.z / L, .55] : [0, 1, 0, 0], [0, 0, 0, 0]); } else if (o.k === 'glow') quads.put([p.x, p.y, p.z, o.r], col(o.c, o.a), [1, 0, 0, 0], [0, 0, 0, 0]); else if (o.k === 'ring') quads.put([p.x, p.y + .08, p.z, o.r], col(o.c), [2, o.f, 0, 0], [0, 0, 0, 0]); else cones.put([p.x, p.y, p.z, o.r], [o.d.x, o.d.y, o.d.z, o.len], [o.kind, o.a, 1.7, o.flare], [0, 0, 0, 0]); }
  NOW.length = 0; quads.done(); shells.done(); cones.done();
}
export const clearVfx = () => { live.length = 0; NOW.length = 0; };
