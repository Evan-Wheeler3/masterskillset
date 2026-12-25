// The city street: buildings, shop fronts, neon and street lamps, all drawn from numbers.
import * as T from '../lib/three.module.js';
import { hash, roadX, roadDX, roadY, place, W } from './world.js';
export const LOT = 22;
// What a wall gives off at distance s along the street and height h. The wet road mirrors the same function.
export const CITY = `
// whole-number hashing, so the graphics chip and the script always agree on every building
float ch(float n){uint x=uint(int(floor(n*10.+.5)))*374761393u;x^=x>>13;x*=1274126177u;x^=x>>16;return float(x&65535u)/65535.;}
vec3 neon(float n){n=fract(n)*6.;return n<1.?vec3(1.,.09,.20):n<2.?vec3(.05,.72,1.):n<3.?vec3(1.,.38,.05):n<4.?vec3(.55,.12,1.):n<5.?vec3(.08,1.,.45):vec3(1.,.12,.62);}
vec3 shopC(float b,float r){return mix(vec3(1.,.72,.42),mix(vec3(.72,.88,1.),neon(r*9.),.30),step(.6,ch(b+4.)));}
vec3 winC(vec2 wc,float b,float sd){float l=ch(wc.x*13.+wc.y*71.+b*7.+sd*3.);return l<.70?vec3(0.):mix(vec3(1.,.66,.36),vec3(.70,.84,1.),step(.90,l))*(.35+.9*ch(l*400.+3.));}
vec3 facade(float sd,float s,float h,float far){float x=s/${LOT}.+(sd>0.?0.:.5),b=floor(x),u=fract(x)*${LOT}.;float r=ch(b*3.1+sd*17.),r2=ch(b*5.7+sd*31.);if(r<.10||h<0.||u<.3||u>21.7)return vec3(0.);float H=9.+floor(r2*9.)*3.4+r*6.;if(h>H)return vec3(0.);
 vec3 c=vec3(0.);
 if(h<3.5){float w=mod(u,3.6);if(r2>.32)c=shopC(b,r)*step(.16,w)*smoothstep(.45,.7,h)*smoothstep(3.1,2.8,h)*(.16+.16*ch(floor(u*1.7)+b*3.));}
 else{vec2 wc=vec2(floor(u/2.2),floor((h-3.5)/3.4));vec2 f=vec2(fract(u/2.2),fract((h-3.5)/3.4));c=winC(wc,b,sd)*step(.18,f.x)*step(f.x,.82)*step(.22,f.y)*step(f.y,.80)*.32;}
 // a sign over the shop, and on some buildings a tall one up the front
 vec3 nc=neon(r*13.+r2*5.);float fl=r2>.93?step(.25,fract(sin(floor(uTime*9.)*7.7+b)*437.)):1.;
 if(r>.30){float e=abs(h-4.05);float ln=step(3.,u)*step(u,19.);float lt=step(.28,ch(floor(u*1.6)+b*3.))*step(.18,fract(u*1.6));c+=nc*ln*(smoothstep(.40,.33,e)*lt*1.9+smoothstep(.10,.04,abs(e-.52))*1.6)*fl;}
 if(r2>.52){float v=abs(u-2.2);if(h>5.2&&h<min(H-.5,14.)){float lt=step(.2,fract(h*.72))*step(.25,ch(floor(h*.72)+b*9.));c+=neon(r2*17.)*(smoothstep(.55,.48,v)*lt*2.1+smoothstep(.09,.03,abs(v-.72))*1.6);}}
 return c;}
`;
export function createCity(k) {
  const { S, U, patch, stream } = k, N = 40;
  // four boxes a stretch along the street and six towers behind
  const mat = patch(new T.MeshStandardMaterial({ roughness: .85, side: T.DoubleSide }), 'attribute vec4 aF;varying vec4 vF;varying vec3 vWp,vNw;', 'vF=aF;vWp=(modelMatrix*vec4(position,1.)).xyz;vNw=normal;', `varying vec4 vF;varying vec3 vWp,vNw;uniform float uTime;uniform vec4 uWx;uniform sampler2D tN,tK;uniform vec3 uLampC;vec3 em;float gls,wH;${CITY}
    // the back wall of a shop: tall shelves of small goods in some bays, plain wall with framed prints in others
    vec3 goods(vec2 p,float id){float bay=floor(p.x/2.6),bx=fract(p.x/2.6)*2.6,kd=ch(bay*3.+id*7.);vec3 wall=mix(vec3(.62,.50,.38),mix(vec3(.30,.36,.36),vec3(.55,.52,.48),step(.6,ch(id*3.))),step(.35,ch(id*11.)));
      if(kd<.42){float fr=step(abs(bx-1.3),.52)*step(abs(p.y-1.65),.42),im=step(abs(bx-1.3),.44)*step(abs(p.y-1.65),.34);return mix(mix(wall,vec3(.05),fr),mix(vec3(.75,.70,.60),wall*.4,smoothstep(-.2,.3,sin(p.x*5.+id)*.3+p.y-1.65)),im)*(.75+.25*smoothstep(.2,2.4,p.y));}
      float r=floor(p.y/.46),f=fract(p.y/.46)*.46,wd=.10+.13*ch(r*5.+bay*9.+id);float k=floor(bx/wd),a=ch(k*3.+r*19.+bay*7.+id*5.),x=fract(bx/wd),ht=.20+.17*ch(k*7.+r*3.+id);
      vec3 c=mix(vec3(.50,.40,.29),mix(vec3(.62,.58,.50),neon(ch(r*3.+bay+id))*.35+.12,.55),step(.45,ch(r*11.+bay*5.+id)))*(.45+.55*a);float on=step(f,ht+.05)*step(.05,x)*step(x,.94)*step(.10,a);c*=.72+.28*smoothstep(.0,.35,x)*smoothstep(1.,.65,x);
      c=mix(vec3(.10,.085,.07),c,on);c=mix(c,vec3(.42,.36,.29),step(f,.045));c*=1.-.45*smoothstep(.30,.46,f);return mix(c,vec3(.08,.07,.06),step(bx,.07));}
    // a look into a lit room: follow the eye's ray through the pane to whichever wall it meets
    vec3 room(vec3 o,vec3 r,vec3 lo,vec3 hi,vec3 lc,float id,float shop){vec3 t3=max((lo-o)/r,(hi-o)/r);float t=min(t3.x,min(t3.y,t3.z));vec3 q=o+r*t;float deep=q.z/hi.z;vec3 c;
      if(t==t3.z){if(shop>.5)c=goods(vec2(q.x,q.y),id);else{vec2 g=vec2(q.x*1.35,(q.y-lo.y)*.9),k=floor(g);float a=ch(k.x*3.+k.y*17.+id*5.);c=vec3(.62,.52,.42)*(.55+.45*step(.6,a));}}
      else if(t==t3.y)c=r.y>0.?(shop>.5?vec3(.5)+2.6*step(.42,fract(q.z*.45))*step(abs(fract(q.x*.28)-.5),.30):vec3(.7)):vec3(.32,.25,.19)*(.7+.3*step(.5,fract(q.x*1.1)));else c=shop>.5?goods(vec2(q.z+7.,q.y),id+2.):vec3(.55,.48,.40);
      return c*lc*(1.15-.45*deep);}`, [
    ['map_fragment', `float bb=ch(vF.w*1.7);vec3 wa=mix(vec3(.20,.115,.080),mix(vec3(.21,.205,.195),vec3(.12,.13,.15),step(.7,bb)),step(.38,bb));em=vec3(0.);gls=0.;wH=1.;float br=1.;
      if(bb<.38){vec2 k=vec2(vF.y*4.2,vF.z*13.);k.x+=.5*mod(floor(k.y),2.);vec2 f=abs(fract(k)-.5);float fd=smoothstep(60.,14.,length(vViewPosition));br=mix(.9,mix(.62,.80+.35*ch(floor(k.x)+floor(k.y)*31.),smoothstep(.49,.44,f.x)*smoothstep(.48,.40,f.y)),fd);}else br=.8+.35*texture2D(tN,vF.yz/3.1).b;
      wa*=br*(.70+.5*texture2D(tN,vF.yz/11.).r)*(1.-.35*texture2D(tN,vec2(vF.y/3.,vF.z/60.)).g);
      vec3 N0=normalize(vNw),V0=normalize(vWp-cameraPosition);float sd=abs(vF.x)<1.5?vF.x:1.;vec3 T0=cross(N0,vec3(0.,1.,0.))*sd;vec3 ry=vec3(dot(V0,T0),V0.y,max(-dot(V0,N0),.03));ry+=step(abs(ry),vec3(1e-4))*1e-4;
      if(vF.z>-1.){if(abs(vF.x)<1.5){float x=vF.y/${LOT}.+(sd>0.?0.:.5),b=floor(x),u=fract(x)*${LOT}.;float r=ch(b*3.1+sd*17.),r2=ch(b*5.7+sd*31.);
        if(vF.z<3.5){float w=mod(u,3.6),door=step(ch(b*2.+1.)*5.,floor(u/3.6))*step(floor(u/3.6),ch(b*2.+1.)*5.+1.);float pane=step(.07,w)*step(w,3.53)*step(door>.5?.12:.55,vF.z)*step(vF.z,3.0)*step(.4,u)*step(u,21.6)*step(.05,abs(vF.z-2.45));
          if(r2>.32){em=room(vec3(u,vF.z,0.),ry,vec3(.3,0.,-1.),vec3(21.7,3.3,5.5),shopC(b,r),b,1.)*pane*.62;gls=pane;wa=mix(wa,vec3(.035),(1.-pane)*step(vF.z,3.2));}
          else{wa=mix(wa,vec3(.17,.18,.19)*(.55+.45*abs(sin(vF.z*26.)))*step(.2,w)+.01,step(.2,w)*step(vF.z,2.9));}
          if(vF.z>3.05&&vF.z<3.42){float sg=step(.5,fract(u*.9));wa=mix(neon(r*13.+r2*5.)*.16,wa*.4,sg*step(.5,r2));}}
        else{vec2 g=vec2(u/2.2,(vF.z-3.5)/3.4),wc=floor(g),f=fract(g);float in0=step(.18,f.x)*step(f.x,.82)*step(.22,f.y)*step(f.y,.80),sill=step(.14,f.x)*step(f.x,.86)*step(.17,f.y)*step(f.y,.22);vec3 lc=winC(wc,b,sd);float mu=step(.02,abs(f.x-.5))*step(.015,abs(f.y-.52));
          vec3 rm=room(vec3((f.x-.5)*2.2,(f.y-.5)*3.4,0.),ry,vec3(-1.6,-1.6,-1.),vec3(1.6,1.45,3.6),lc,wc.x+wc.y*9.+b,0.);float cu=ch(wc.x*5.+wc.y*3.+b);rm=mix(rm,lc*vec3(.75,.55,.40)*(.7+.3*sin(f.x*90.)),cu>.45?smoothstep(.02,.0,abs(f.x-.5)-.14-.16*cu)<.5?1.:0.:0.);
          em=rm*in0*mu*.62;gls=in0*mu;wa=mix(wa,vec3(.02,.025,.03),in0*mu);wa=mix(wa,vec3(.05),in0*(1.-mu));wa*=1.+.8*sill;wa*=mix(1.,.45,step(.80,f.y)*step(f.y,.84)*step(.18,f.x)*step(f.x,.82));}
        float H=9.+floor(r2*9.)*3.4+r*6.;wa*=1.+.7*step(H-.55,vF.z);}
       else{vec2 g=vec2(vF.y/2.6,vF.z/3.3),wc=floor(g),f=fract(g);float in0=step(.2,f.x)*step(f.x,.85)*step(.25,f.y)*step(f.y,.8);em=winC(wc,vF.w,1.)*in0*.30;gls=in0;wa=mix(wa,vec3(.02),in0);}}
      diffuseColor.rgb=wa;`],
    ['roughnessmap_fragment', 'float roughnessFactor=mix(.85-.35*uWx.x,.08,gls);'],
    ['opaque_fragment', `vec3 sgn=vec3(0.);if(abs(vF.x)<1.5&&vF.z>3.5){float x=vF.y/${LOT}.+(vF.x>0.?0.:.5);vec3 f0=facade(vF.x,vF.y,vF.z,0.);float pk=max(f0.r,max(f0.g,f0.b));sgn=f0*step(.9,pk);}
      float st=exp(-pow(max(vF.z-1.,0.)/5.5,2.)),lp=.45+.55*(.5+.5*cos(vWp.z*.34907));vec3 nb=vec3(0.);outgoingLight+=diffuseColor.rgb*(uLampC*.95*st*lp+vec3(.11,.085,.14)*(1.-.5*st));outgoingLight+=em*1.35+sgn*2.3;\n#include <opaque_fragment>`]]);
  const layer = stream.add({
    size: LOT * 2, back: 60, fwd: 620, rank: 2, on: false,
    make() { const g = new T.BufferGeometry(), at = (n, c) => { const b = new T.BufferAttribute(new Float32Array(N * 20 * c), c).setUsage(T.DynamicDrawUsage); g.setAttribute(n, b); return b; }; const s = { P: at('position', 3), A: at('normal', 3), F: at('aF', 4) }, ix = []; for (let q = 0; q < N * 5; q++) ix.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3); g.setIndex(ix); g.boundingSphere = new T.Sphere(new T.Vector3(), 210); s.m = new T.Mesh(g, mat); s.m.visible = false; s.m.receiveShadow = false; S.add(s.m); return s; },
    show(s, v) { s.m.visible = v; },
    *fill(s, i, s0) {
      const p = s.P.array, n = s.A.array, f = s.F.array, ox = roadX(s0 + LOT), oy = roadY(s0 + LOT), oz = -(s0 + LOT); let q = 0;
      // a, b: front corners; c, d: back corners (x, z); y0 the foot, h the height
      const quad = (P4, N3, F4) => { if (q >= N * 5) return; for (let v = 0; v < 4; v++) { p.set([P4[v][0] - ox, P4[v][1] - oy, P4[v][2] - oz], (q * 4 + v) * 3); n.set(N3, (q * 4 + v) * 3); f.set(F4[v], (q * 4 + v) * 4); } q++; };
      const box = (s1, s2, d1, d2, h, kind, id, sink = 2) => {
        const A = place(s1, d1), B = place(s2, d1), Cc = place(s2, d2), D = place(s1, d2), y1 = Math.min(roadY(s1), roadY(s2)) + .15, yA = roadY(s1) + .15, yB = roadY(s2) + .15, top = Math.max(yA, yB) + h, sg = Math.sign(d1), L = s2 - s1, w = Math.abs(d2 - d1), nn = (a, b, inv) => { const x = b[1] - a[1], z = -(b[0] - a[0]), l = Math.hypot(x, z) * inv; return [x / l, 0, z / l]; };
        const wall = (a, b, ya, yb, u0, u1, kd, inv) => quad([[a[0], ya - sink, a[1]], [b[0], yb - sink, b[1]], [b[0], top, b[1]], [a[0], top, a[1]]], nn(a, b, inv), [[kd, u0, -sink, id], [kd, u1, -sink, id], [kd, u1, top - yb, id], [kd, u0, top - ya, id]]);
        wall(A, B, yA, yB, kind < 1.5 ? s1 : 0, kind < 1.5 ? s2 : L, kind < 1.5 ? sg : 2, sg); wall(B, Cc, yB, yB, 0, w, 2, 1); wall(D, A, yA, yA, 0, w, 2, 1);
        quad([[A[0], top, A[1]], [B[0], top, B[1]], [Cc[0], top, Cc[1]], [D[0], top, D[1]]], [0, 1, 0], [[2, 0, -9, id], [2, 0, -9, id], [2, 0, -9, id], [2, 0, -9, id]]);
      };
      const ch = v => { let x = Math.imul(Math.floor(v * 10 + .5), 374761393) >>> 0; x = (x ^ x >>> 13) >>> 0; x = Math.imul(x, 1274126177) >>> 0; x = (x ^ x >>> 16) >>> 0; return (x & 65535) / 65535; };
      for (const sg of [-1, 1]) for (let e = 0; e < 2; e++) {
        const off = sg > 0 ? 0 : -.5, b = i * 2 + e, a = (b + off) * LOT, bi = Math.floor(a / LOT + (sg > 0 ? 0 : .5) + .01), r = ch(bi * 3.1 + sg * 17), r2 = ch(bi * 5.7 + sg * 31); if (r < .10) continue;
        box(a + .1, a + LOT - .1, sg * 9.6, sg * 26, 9 + Math.floor(r2 * 9) * 3.4 + r * 6 + .4, 1, bi + sg * 50); yield;
      }
      for (const sg of [-1, 1]) for (let e = 0; e < 2; e++) { const a = s0 + e * LOT + 6 * hash(i, e + sg * 9), dd = 44 + 90 * hash(i * 2 + e, sg + 5); if (hash(i + e * 7, sg + 11) < .72) box(a, a + 18 + 16 * hash(i, e + 3), sg * dd, sg * (dd + 24), 38 + 110 * hash(i * 2 + e, sg + 21) ** 2 + dd * .3, 2, i * 4 + e + sg * 99, 6); }
      for (let r = q * 12; r < p.length; r++) p[r] = 0; yield;
      s.m.position.set(ox, oy, oz); s.m.updateMatrixWorld(); s.m.geometry.setDrawRange(0, q * 6); s.P.needsUpdate = s.A.needsUpdate = s.F.needsUpdate = true;
    }
  });
  // street lamps: a pole, an arm over the lane and a bright head
  const post = (() => { const P = [], NN = [], E = [], add = (g, m, e) => { g.applyMatrix4(m); const q = g.toNonIndexed(); P.push(...q.attributes.position.array); NN.push(...q.attributes.normal.array); for (let i = 0; i < q.attributes.position.count; i++) E.push(e); }, M = new T.Matrix4();
    add(new T.CylinderGeometry(.055, .09, 7.4, 8), M.clone().makeTranslation(0, 3.7, 0), 0); add(new T.CylinderGeometry(.13, .16, .7, 8), M.clone().makeTranslation(0, .35, 0), 0); add(new T.CylinderGeometry(.04, .05, 1.9, 6), M.clone().makeRotationZ(1.42).setPosition(-.9, 7.45, 0), 0); add(new T.BoxGeometry(.62, .10, .26), M.clone().makeTranslation(-1.85, 7.56, 0), 0); add(new T.BoxGeometry(.52, .03, .20), M.clone().makeTranslation(-1.85, 7.49, 0), 1);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(NN, 3)); g.setAttribute('aE', new T.Float32BufferAttribute(E, 1)); return g; })();
  const postM = patch(new T.MeshStandardMaterial({ color: 0x15181a, roughness: .5, metalness: .6 }), 'attribute float aE;varying float vE;', 'vE=aE;', 'varying float vE;uniform vec3 uLampC;', [['opaque_fragment', 'outgoingLight+=uLampC*vE*16.;\n#include <opaque_fragment>']]);
  const lamps = stream.add({
    size: 180, back: 60, fwd: 640, on: false, rank: 2, make() { const m = new T.InstancedMesh(post, postM, 10); m.visible = false; m.castShadow = true; m.boundingSphere = new T.Sphere(new T.Vector3(), 110); S.add(m); return { m }; }, show(s, v) { s.m.visible = v; },
    *fill(s, i, s0) { const O = new T.Object3D(), ox = roadX(s0 + 90), oy = roadY(s0 + 90), oz = -(s0 + 90); for (let j = 0; j < 10; j++) { const sg = j & 1 ? -1 : 1, ss = s0 + j * 18, [x, z] = place(ss, sg * 5.05); O.position.set(x - ox, roadY(ss) + .1 - oy, z - oz); O.rotation.set(0, -Math.atan(roadDX(ss)) + (sg > 0 ? 0 : Math.PI), 0); O.updateMatrix(); s.m.setMatrixAt(j, O.matrix); } s.m.position.set(ox, oy, oz); s.m.updateMatrixWorld(); s.m.instanceMatrix.needsUpdate = true; yield; }
  });
  return { layers: [layer, lamps], on(v) { layer.on = lamps.on = v; } };
}
