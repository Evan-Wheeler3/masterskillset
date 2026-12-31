// Ground and road: the shaped land in four rings of detail, the asphalt, and the sea.
import * as T from '../lib/three.module.js';
import { noise, smooth, roadX, roadDX, roadY, place, height, W } from './world.js';

export function createLand(k) {
  const { S, U, patch, stream, CLOUD, SKY, NC, HEAD } = k;
  // ---------- how the ground looks. The colours and textures come from the setting
  const uni = 'uniform vec3 uSun,uGd,uG2,uRk,uWarm,uBank,uTree,uLampC;uniform vec4 uGp,uWx;uniform sampler2D tG,tK,tKn,tSd,tT,tSn;uniform float uTime,uSea,uBl;';
  // uGp: ground greying, rock greying, layered rock, snow   uWx: wet, tree cover, ground size, rock size
  const common = `${CLOUD}vec3 ds(vec3 c,float k){return mix(c,vec3(dot(c,vec3(.3,.6,.1))),k);}
    vec3 bands(vec3 c,float y,float n){float b=y*.11+n*1.4,f=fract(b),i=floor(b);float r=fract(sin(i*12.9898)*43758.5),r2=fract(sin((i+1.)*12.9898)*43758.5);r=mix(r,r2,smoothstep(.7,1.,f));return c*mix(vec3(.80,.74,.72),vec3(1.22,1.12,1.0),r);}
    vec3 lampPool(float d,float s){float a=mod(s+18.,36.)-18.,b=mod(s,36.)-18.;return uLampC*(exp(-(a*a/70.+(d-3.4)*(d-3.4)/26.))+exp(-(b*b/70.+(d+3.4)*(d+3.4)/26.)));}`;
  const terM = patch(new T.MeshStandardMaterial({ roughness: 1, envMapIntensity: .95 }), 'attribute float aD;varying float vD;varying vec3 vW,vG;', 'vD=aD;vW=(modelMatrix*vec4(position,1.)).xyz;vG=normal;',
    `varying float vD;varying vec3 vW,vG;${uni}float gRo,kfc=0.;${common}vec3 tri(sampler2D t,vec3 p,vec3 w){return texture2D(t,p.zy).rgb*w.x+texture2D(t,p.xz).rgb*w.y+texture2D(t,p.xy).rgb*w.z;}`,
    [['map_fragment', `vec3 w3=pow(abs(vG),vec3(5.));w3/=(w3.x+w3.y+w3.z);float vz=length(vViewPosition),far=smoothstep(60.,500.,vz);vec3 mac=texture2D(tN,vW.xz/310.).rgb,mi=texture2D(tN,vW.xz/37.).rgb;
     vec3 gr=ds(texture2D(tG,vW.xz/uWx.z).rgb,uGp.x)*uGd;gr=mix(gr,ds(texture2D(tG,vW.zx/(uWx.z*5.2)).rgb,uGp.x*.9)*uGd,.5);gr*=mix(.62,1.25,smoothstep(.3,.7,mac.r*.6+mi.g*.4))*(1.-.0*uGp.w)+uGp.w*.12;gr=mix(gr,gr*uG2,smoothstep(.45,.62,mac.g));gr*=mix(1.05,.9,far);
     vec3 rk=ds(mix(tri(tK,vW/uWx.w,w3),tri(tK,vW/(uWx.w*6.8),w3),.45),uGp.y)*uRk*.8;if(uGp.z>0.)rk=bands(rk,vW.y,mi.r+mac.g);float sl=vG.y+(mi.r-.5)*.35+(mac.b-.5)*.1,ra=1.-smoothstep(.70-.10*uGp.w,.86-.10*uGp.w,sl);vec3 c=mix(gr,rk,ra);
     if(uLampC.x>0.){ra=0.;c=gr;float ad=abs(vD),kf=step(4.24,ad)*step(ad,4.352),kt=step(4.352,ad)*step(ad,4.56);float jn=smoothstep(.012,.0,abs(fract(vW.z/3.)-.5)*3.-1.488);c=mix(c,vec3(.17,.168,.16)*(.7+.5*mi.r),max(kt,kf*.75));c*=1.-.6*jn*max(kt,kf);c*=mix(1.,.55,step(ad,4.24));kfc=kf*sign(vD);}float sh=1.-smoothstep(4.6,6.3,abs(vD)+(mi.b-.5)*2.2);if(uLampC.x>0.)sh=0.;sh*=1.-uGp.w*(.55+.45*smoothstep(.40,.55,mi.g));vec3 gv=pow(mix(ds(texture2D(tSd,vW.xz/1.1).rgb,.8),ds(texture2D(tT,vW.xz/1.9).rgb,.8),.6)*3.2,vec3(1.7))*.137*uBank;c=mix(c,gv,sh);
     if(uSea>.5)c*=mix(1.,.45,smoothstep(7.,1.,vW.y));c*=mix(1.,.55,(1.-sh)*(1.-far)*(1.-ra)*(1.-uGp.w)*uBl);
     float tc=uWx.y*smoothstep(130.,420.,vz)*(1.-ra*.6);c=mix(c,uTree*(.5+1.3*texture2D(tN,vW.xz/19.).b),tc*smoothstep(.25,.5,mi.g*.5+mac.r*.5+uWx.y*.4-.2));
     gRo=1.;if(uWx.x>0.){c*=1.-.38*uWx.x;gRo=mix(1.,.55,uWx.x*(1.-ra));}diffuseColor.rgb=c;`],
    ['roughnessmap_fragment', 'float roughnessFactor=gRo;'],
    ['normal_fragment_maps', `{vec3 a=texture2D(tKn,vW.zy/uWx.w).xyz*2.-1.,b=texture2D(tKn,vW.xz/uWx.w).xyz*2.-1.,d=texture2D(tKn,vW.xy/uWx.w).xyz*2.-1.,a2=texture2D(tKn,vW.zy/(uWx.w*6.8)).xyz*2.-1.,d2=texture2D(tKn,vW.xy/(uWx.w*6.8)).xyz*2.-1.,gn=texture2D(tSn,vW.xz/1.1).xyz*2.-1.;
     vec3 pn=vec3(0.,a.y+a2.y,a.x+a2.x)*w3.x+vec3(b.x,0.,-b.y)*w3.y+vec3(d.x+d2.x,d.y+d2.y,0.)*w3.z;normal=normalize((viewMatrix*vec4(normalize(vG+pn*mix(.25*(1.-.7*uGp.w),1.,ra)*(1.-sh)+vec3(gn.x,0.,-gn.y)*sh*1.5),0.)).xyz);if(uLampC.x>0.)normal=normalize((viewMatrix*vec4(kfc!=0.?vec3(-kfc,.25,0.):vec3(0.,1.,0.)+pn*.12,0.)).xyz);}`],
    ['opaque_fragment', 'outgoingLight+=diffuseColor.rgb*uWarm*max(dot(vG,uSun),0.)*cmask(vW)*1.1*smoothstep(80.,300.,vz);if(uLampC.x>0.)outgoingLight+=diffuseColor.rgb*lampPool(vD,-vW.z)*3.4;\n#include <opaque_fragment>']]);
  // the same look with far fewer texture reads, for land too far away to show the fine layers
  const terFar = patch(new T.MeshStandardMaterial({ roughness: 1, envMapIntensity: .95 }), 'varying vec3 vW,vG;', 'vW=(modelMatrix*vec4(position,1.)).xyz;vG=normal;',
    `varying vec3 vW,vG;${uni}${common}`,
    [['map_fragment', `vec3 w3=pow(abs(vG),vec3(5.));w3/=(w3.x+w3.y+w3.z);float vz=length(vViewPosition),far=smoothstep(60.,500.,vz);vec3 mac=texture2D(tN,vW.xz/310.).rgb,mi=texture2D(tN,vW.xz/37.).rgb;
     float sl=vG.y+(mi.r-.5)*.35+(mac.b-.5)*.1,ra=1.-smoothstep(.70-.10*uGp.w,.86-.10*uGp.w,sl);vec3 gr=ds(mix(textureLod(tG,vec2(.5),20.).rgb,texture2D(tG,vW.zx/(uWx.z*5.2)).rgb,.5),uGp.x*.95)*uGd;gr*=mix(.62,1.25,smoothstep(.3,.7,mac.r*.6+mi.g*.4))+uGp.w*.12;gr=mix(gr,gr*uG2,smoothstep(.45,.62,mac.g));gr*=mix(1.05,.9,far);
     float ks=uWx.w*6.8;vec3 rk=mix(textureLod(tK,vec2(.5),20.).rgb,texture2D(tK,vW.zy/ks).rgb*w3.x+texture2D(tK,vW.xz/ks).rgb*w3.y+texture2D(tK,vW.xy/ks).rgb*w3.z,.62);rk=ds(rk,uGp.y)*uRk*.8;if(uGp.z>0.)rk=bands(rk,vW.y,mi.r+mac.g);vec3 c=mix(gr,rk,ra);if(uSea>.5)c*=mix(1.,.45,smoothstep(7.,1.,vW.y));c*=mix(1.,.55,(1.-far)*(1.-ra)*(1.-uGp.w)*uBl);
     float tc=uWx.y*smoothstep(130.,420.,vz)*(1.-ra*.6);c=mix(c,uTree*(.45+1.4*texture2D(tN,vW.xz/19.).b*mix(1.,.8,far)),tc*smoothstep(.25,.5,mi.g*.5+mac.r*.5+uWx.y*.4-.2));c*=1.-.3*uWx.x;diffuseColor.rgb=c;`],
    ['normal_fragment_maps', `{float ks2=uWx.w*6.8;vec3 a2=texture2D(tKn,vW.zy/ks2).xyz*2.-1.,d2=texture2D(tKn,vW.xy/ks2).xyz*2.-1.;vec3 pn=vec3(0.,a2.y,a2.x)*w3.x+vec3(d2.x,d2.y,0.)*w3.z;normal=normalize((viewMatrix*vec4(normalize(vG+pn*mix(.25*(1.-.7*uGp.w),1.15,ra)),0.)).xyz);}`],
    ['opaque_fragment', 'outgoingLight+=diffuseColor.rgb*uWarm*max(dot(vG,uSun),0.)*cmask(vW)*1.1*smoothstep(80.,300.,vz);\n#include <opaque_fragment>']]);

  // A patch of ground: columns sit at fixed distances from the road, rows at fixed steps along it. Heights are worked out
  // once, with one spare row and column all round, and the slopes are read from them.
  const patchLayer = ({ size, back, fwd, cols, step, mat, skip, sink, rank, order, from, near }) => {
    const nx = cols.length, nz = Math.round(size / step) + 1, X = nx + 2, Z = nz + 2, C = [cols[0] * 2 - cols[1], ...cols, cols[nx - 1] * 2 - cols[nx - 2]], H = new Float32Array(X * Z), PX = new Float32Array(X * Z), ix = [];
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { if (skip?.(cols[i], cols[i + 1])) continue; const a = j * nx + i; ix.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1); }
    const index = new T.BufferAttribute(nx * nz > 65535 ? new Uint32Array(ix) : new Uint16Array(ix), 1);
    return stream.add({
      size, back, fwd, rank, from, make() {
        const g = new T.BufferGeometry(), at = (n, a, c) => { const b = new T.BufferAttribute(a, c).setUsage(T.DynamicDrawUsage); g.setAttribute(n, b); return b; };
        const s = { P: at('position', new Float32Array(nx * nz * 3), 3), N: at('normal', new Float32Array(nx * nz * 3), 3), D: at('aD', new Float32Array(nx * nz), 1) }; g.setIndex(index); g.boundingSphere = new T.Sphere(); s.m = new T.Mesh(g, mat); s.m.receiveShadow = !!near; s.m.renderOrder = order; s.m.visible = false; S.add(s.m); return s;
      },
      show(s, v) { s.m.visible = v; },
      *fill(s, i, s0) {
        const ox = roadX(s0 + size / 2), oy = roadY(s0 + size / 2), oz = -(s0 + size); let lo = 1e9, hi = -1e9, x0 = 1e9, x1 = -1e9;
        for (let j = 0; j < Z; j++) { const ss = s0 + size - (j - 1) * step, k = Math.sqrt(1 + roadDX(ss) ** 2), rx = roadX(ss); for (let c = 0; c < X; c++) { const x = rx + C[c] * k; PX[j * X + c] = x; H[j * X + c] = height(x, -ss); } if (!(j & 1)) yield; }
        const p = s.P.array, n = s.N.array, dd = s.D.array;
        for (let j = 0; j < nz; j++) for (let c = 0; c < nx; c++) {
          const a = (j + 1) * X + c + 1, q = j * nx + c, y = H[a], z = -(s0 + size) + j * step, dw = sink?.(c, nx) || 0;
          // two edges of the grid crossed: along the row (x only) and down the column (x and z)
          const ux = PX[a + 1] - PX[a - 1], uy = H[a + 1] - H[a - 1], vx = PX[a + X] - PX[a - X], vy = H[a + X] - H[a - X], vz = 2 * step; let nxx = -uy * vz, ny = ux * vz, nzz = uy * vx - ux * vy; const l = Math.hypot(nxx, ny, nzz);
          p[q * 3] = PX[a] - ox; p[q * 3 + 1] = y - dw - oy; p[q * 3 + 2] = z - oz; n[q * 3] = nxx / l; n[q * 3 + 1] = ny / l; n[q * 3 + 2] = nzz / l; dd[q] = cols[c]; lo = Math.min(lo, y - oy); hi = Math.max(hi, y - oy); x0 = Math.min(x0, PX[a] - ox); x1 = Math.max(x1, PX[a] - ox);
        }
        yield; s.m.position.set(ox, oy, oz); s.m.updateMatrixWorld(); const b = s.m.geometry.boundingSphere; b.center.set((x0 + x1) / 2, (lo + hi) / 2, size / 2); b.radius = Math.hypot(x1 - x0, hi - lo, size) / 2; s.P.needsUpdate = s.N.needsUpdate = s.D.needsUpdate = true;
      }
    });
  };
  const DS = [-74, -64, -55, -47, -40, -34, -29, -25, -21.5, -18.5, -16, -13.8, -12, -10.4, -9, -7.8, -6.8, -6, -5.3, -4.7, -4.345, -4.3, -4.05, -3.4, 3.4, 4.05, 4.3, 4.345, 4.7, 5.3, 6, 6.8, 7.8, 9, 10.4, 12, 13.8, 16, 18.5, 21.5, 25, 29, 34, 40, 47, 55];
  const gap = (a, b) => a === -3.4 && b === 3.4, edge = (c, n) => c === 0 || c === n - 1 ? .6 : 0;
  const spread = (a, b, st, gr) => { const o = [a]; let v = a, d = st; while (v + d < b - d * .3) { v += d; d *= gr; o.push(v); } o.push(b); return o; };
  const wide = spread(55 - 4, 470, 5.5, 1.045), wideL = spread(74 - 4, 470, 5.5, 1.045).reverse().map(v => -v), mids = [...wideL, ...wide], inner = (a, b) => a === -70 && b === 51;
  const A = patchLayer({ size: 100, back: 110, fwd: 420, cols: DS, step: 1.25, mat: terM, skip: gap, sink: edge, order: 3, near: 1, rank: 3 });
  const A2 = patchLayer({ size: 100, back: 0, fwd: 1500, cols: DS, step: 5, mat: terM, skip: gap, sink: edge, order: 3, rank: 1.5 });
  const B = patchLayer({ size: 200, back: 210, fwd: 1500, cols: mids, step: 6.25, mat: terFar, skip: inner, sink: (c, n) => c === wideL.length - 1 || c === wideL.length ? 1.6 : 0, order: 4, rank: 2 });
  const far = spread(440, 6400, 26, 1.075), farc = [...spread(4, 470, 7, 1.12)], mid2 = [...farc.slice().reverse().map(v => -v), ...farc];
  const D = patchLayer({ size: 200, back: 210, fwd: 8200, cols: mid2, step: 25, mat: terFar, order: 4, rank: .8, sink: (c, n) => Math.abs(c - n / 2) < 2 ? .4 : 0 });
  const F = patchLayer({ size: 600, back: 610, fwd: 8400, cols: [...far.slice().reverse().map(v => -v), ...far], step: 33.3333333, mat: terFar, skip: (a, b) => a === -440, order: 4, rank: .8, sink: (c, n) => c === far.length - 1 || c === far.length ? 7 : 0 });

  // ---------- road
  const mk = edge => patch(new T.MeshStandardMaterial({ roughness: .8, envMapIntensity: .8 }), 'varying vec2 vR;varying vec3 vWp;', 'vR=uv;vWp=(modelMatrix*vec4(position,1.)).xyz;', `varying vec2 vR;varying vec3 vWp;uniform sampler2D tA,tAn,tAr,tSd,tN,tG;uniform vec4 uCar[${NC}],uWx,uGp,uHz[8];uniform vec3 uMe,uDirt,uLampC;uniform float uEnd,uTime,uShade;float rR,ice;vec3 rN;
    vec3 lampPool(float d,float s){float a=mod(s+18.,36.)-18.,b=mod(s,36.)-18.;return uLampC*(exp(-(a*a/70.+(d-3.4)*(d-3.4)/26.))+exp(-(b*b/70.+(d+3.4)*(d+3.4)/26.)));}${k.CITY}`, [
    ['map_fragment', `vec2 q=vR;float D=q.x;vec3 n1=texture2D(tN,q/vec2(9.,23.)).rgb,n2=texture2D(tN,q/2.3).rgb,n3=texture2D(tN,q/61.).rgb;float eb=abs(D)+(n2.b-.5)*.55+(n1.g-.5)*.5;${edge ? 'if(eb>3.92&&uLampC.x<=0.)discard;' : ''}
       vec3 a=texture2D(tA,q/3.4+vec2(.13,0.)).rgb,b=texture2D(tA,vec2(-q.x,q.y)/1.9+.31).rgb,c=mix(a,b,.35);c=mix(vec3(dot(c,vec3(.333))),c,.35)*vec3(.95,.98,1.03)*.40;float tr=exp(-pow((abs(abs(D)-1.75)-.78)/.30,2.));c*=1.-.20*tr;c*=mix(.72,1.22,smoothstep(.3,.7,n1.r*.5+n3.g*.5));c*=1.-.28*exp(-pow((abs(D)-1.75)/.28,2.))*n1.g;
       float px=fwidth(D)*.75+.004,wear=smoothstep(.30,.56,n2.b*.55+n2.g*.3+n1.b*.25+.02),gr=dot(a,vec3(.333));wear*=smoothstep(.02,.09,gr);float yl=(1.-smoothstep(.05-px,.05+px,abs(abs(D)-.13)))*wear,wl=(1.-smoothstep(.06-px,.06+px,abs(abs(D)-3.4)))*wear;c=mix(c,vec3(.46,.29,.065)*(.55+gr*1.4),yl*.86);c=mix(c,vec3(.50,.50,.47)*(.6+gr*1.2),wl*.82);
       if(abs(q.y-uEnd)<1.2){vec2 k=floor(vec2(D*1.25,(q.y-uEnd)*1.25));c=mix(c,vec3(.5)*mod(k.x+k.y,2.),.8*wear);}
       float dirt=smoothstep(3.35,3.9,eb)*.8*(uLampC.x>0.?.5:1.);vec3 dc=texture2D(tSd,q/1.7).rgb;c=mix(c,mix(dc,vec3(dot(dc,vec3(.3,.6,.1))),.8)*.41*uDirt,dirt);float damp=smoothstep(.47,.60,n1.r*.6+n3.r*.4)*(1.-dirt);c*=1.-.30*damp;
       rR=clamp(texture2D(tAr,q/3.4+vec2(.13,0.)).r-.16*tr-.30*damp,.34,1.);rN=mix(texture2D(tAn,q/3.4+vec2(.13,0.)).xyz,texture2D(tAn,vec2(-q.x,q.y)/1.9+.31).xyz,.3)*2.-1.;
       if(uWx.x>0.){float pu=smoothstep(.50,.60,n1.r*.55+n3.r*.3+.18*tr+.05*n2.r)*uWx.x;c*=mix(.62,.42,pu);rR=mix(rR*.52,.06,pu);rN*=mix(.6,.05,pu);vec2 rp=q*5.;vec2 ri=floor(rp),rf=fract(rp)-.5;float h=fract(sin(dot(ri,vec2(12.98,78.23)))*43758.5),tt=fract(uTime*1.6+h);float rd=length(rf-(vec2(h,fract(h*7.))-.5)*.5);rN.xy+=normalize(rf+.001)*pu*.5*(1.-tt)*smoothstep(.04,0.,abs(rd-tt*.42))*smoothstep(26.,8.,length(vViewPosition));}
       if(uGp.w>0.){float sn=max(smoothstep(2.9,3.7,eb),(1.-smoothstep(.12,.75,abs(D)+(n2.g-.5)*.7))*.75);sn=max(sn,smoothstep(.62,.80,n1.r*.6+n2.g*.3+n3.b*.25)*.55)*(1.-tr*.75);sn=clamp(sn*1.15*smoothstep(.15,.5,n2.b*.6+.35+sn*.3),0.,1.);vec3 s2=texture2D(tG,q/2.6).rgb;s2=vec3(dot(s2,vec3(.33)))*vec3(1.5,1.58,1.70);c=mix(c*.8,s2,sn);rR=mix(rR*.75,.85,sn);rN*=1.-.4*sn;}
       rR=mix(rR,1.,uShade*smoothstep(30.,220.,length(vViewPosition)));ice=0.;for(int i=0;i<8;i++){vec4 h=uHz[i];if(h.w<=0.)continue;vec2 w=(q-h.xy)/h.wz;float r=length(w)+(n2.b-.5)*.55;ice=max(ice,1.-smoothstep(.80,1.0,r));}if(ice>0.){c=mix(c,vec3(.30,.40,.47)+.16*n2.g,ice*.62);rR=mix(rR,.05,ice);rN*=1.-.95*ice;}
       diffuseColor.rgb=c;`],
    ['roughnessmap_fragment', 'float roughnessFactor=rR;'],
    ['normal_fragment_maps', '{vec3 e1=normalize((viewMatrix*vec4(1.,0.,0.,0.)).xyz),e2=normalize((viewMatrix*vec4(0.,0.,-1.,0.)).xyz);normal=normalize(normal+(e1*rN.x+e2*rN.y)*.75);}'],
    ['opaque_fragment', `float oc=1.;vec3 hl=vec3(0.);for(int i=0;i<${NC};i++){vec4 k=uCar[i];vec2 w=vR-k.xy;vec2 e=max(abs(w)-vec2(.62,k.z-.25),0.);float l=length(e);oc*=mix(.07,1.,smoothstep(0.,.62,l))*mix(.72,1.,smoothstep(.3,2.2,l));float f=w.y*k.w-k.z;if(k.w!=0.&&f>0.)hl+=vec3(1.,.86,.66)*exp(-pow(w.x/(.7+f*.12),2.))*smoothstep(.5,5.,f)*exp(-f*.11);}
       {vec2 w=vR-uMe.xy;float c=cos(uMe.z),s=sin(uMe.z);w=vec2(c*w.x-s*w.y,s*w.x+c*w.y);oc*=mix(.25,1.,smoothstep(0.,.16,length(max(abs(w)-vec2(.05,.42),0.))));}
       outgoingLight*=oc;outgoingLight+=diffuseColor.rgb*hl*3.2;
       if(uLampC.x>0.){outgoingLight+=diffuseColor.rgb*lampPool(vR.x,vR.y)*4.5*oc;
         // shop fronts and signs mirrored in the road, smeared downwards the way wet asphalt does it
         vec3 V=normalize(vWp-cameraPosition),R3=reflect(V,normalize(vec3(rN.x*.22,1.,rN.y*.22)));float sd=R3.x>0.?1.:-1.,t=(9.6-sd*vR.x)/max(abs(R3.x),.02);float fr=.025+.80*pow(1.-max(-V.y,0.),4.),jt=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))),blur=mix(.10,.75,smoothstep(.05,.7,rR));
         if(t<110.&&fr>.03){vec3 m=vec3(0.);for(int i=0;i<4;i++){float k=1.+blur*((float(i)+jt)/4.*2.-1.);float hh=t*R3.y*k;m+=facade(sd,vR.y-t*R3.z+(k-1.)*1.5,hh,1.);}outgoingLight+=m*.25*fr*mix(.5,1.6,uWx.x)*(1.-smoothstep(.1,.8,rR)*.65)*smoothstep(110.,40.,t);}}\n#include <opaque_fragment>`]], 1);
  const hw = 4.05, K = 18, RS = 100, RN = 80, rixA = [], rixB = []; for (let r = 1; r <= RN; r++) for (let i = 0; i < K; i++) { const a = (r - 1) * (K + 1) + i; (i < 2 || i > K - 3 ? rixB : rixA).push(a, a + 1, a + K + 1, a + 1, a + K + 2, a + K + 1); }
  const inA = new T.BufferAttribute(new Uint16Array(rixA), 1), inB = new T.BufferAttribute(new Uint16Array(rixB), 1), mA = mk(false), mB = mk(true);
  const road = stream.add({
    size: RS, back: 110, fwd: 1500, rank: 4, make() {
      const n = (K + 1) * (RN + 1), P = new T.BufferAttribute(new Float32Array(n * 3), 3), N = new T.BufferAttribute(new Float32Array(n * 3), 3), V = new T.BufferAttribute(new Float32Array(n * 2), 2), sp = new T.Sphere();
      const m = [[inA, mA], [inB, mB]].map(([ix, mat]) => { const g = new T.BufferGeometry(); g.setAttribute('position', P); g.setAttribute('normal', N); g.setAttribute('uv', V); g.setIndex(ix); g.boundingSphere = sp; const o = new T.Mesh(g, mat); o.receiveShadow = true; o.renderOrder = 1; o.visible = false; S.add(o); return o; }); return { P, N, V, sp, m };
    },
    show(s, v) { s.m.forEach(m => m.visible = v); },
    *fill(s, i, s0) {
      const ox = roadX(s0 + RS / 2), oy = roadY(s0 + RS / 2), p = s.P.array, n = s.N.array, u = s.V.array; let q = 0;
      for (let r = 0; r <= RN; r++) { const ss = s0 + r * RS / RN, k = roadDX(ss), l = Math.hypot(1, k), x = roadX(ss), y = roadY(ss), sl = roadY(ss - .5) - roadY(ss + .5); for (let c = 0; c <= K; c++, q++) { const d = (c / K * 2 - 1) * hw; p[q * 3] = x + d / l - ox; p[q * 3 + 1] = y + .055 * (1 - (d / hw) ** 2) - (W.theme === 'city' ? .02 : .05) * smooth(3.7, 4.05, Math.abs(d)) - oy; p[q * 3 + 2] = d * k / l - (ss - s0); u[q * 2] = d; u[q * 2 + 1] = ss; n[q * 3] = d * .007; n[q * 3 + 1] = .9986; n[q * 3 + 2] = -sl; } if (r % 20 === 19) yield; }
      for (const m of s.m) { m.position.set(ox, oy, -s0); m.updateMatrixWorld(); } s.sp.center.set(0, 0, -RS / 2); s.sp.radius = 95; s.P.needsUpdate = s.N.needsUpdate = s.V.needsUpdate = true;
    }
  });

  // ---------- sea. A long strip of shore heights, kept up to date as the rider goes, tells it where to foam
  const FN = 256, FR = 256, FC = 5, FS = 8, fa = new Uint16Array(FN * FR), ft = new T.DataTexture(fa, FN, FR, T.RedFormat, T.HalfFloatType); ft.magFilter = ft.minFilter = T.LinearFilter; ft.wrapT = T.RepeatWrapping; ft.needsUpdate = true; const xa = new Float32Array(FR), xt = new T.DataTexture(xa, 1, FR, T.RedFormat, T.FloatType); xt.needsUpdate = true;
  const shore = stream.add({ size: 128, back: 140, fwd: 1700, rank: 1, make: () => ({}), *fill(s, i, s0) { if (!W.sea) return; for (let r = 0; r < 128 / FS; r++) { const ss = s0 + r * FS, j = ((ss / FS) % FR + FR) % FR, x = roadX(ss) - 60; xa[j] = x; for (let c = 0; c < FN; c++) fa[j * FN + c] = T.DataUtils.toHalfFloat(Math.max(-60, Math.min(60, height(x + (c + .5) * FC, -ss)))); if (r & 1) yield; } ft.needsUpdate = xt.needsUpdate = true; } });
  const sea = new T.Mesh(new T.PlaneGeometry(40000, 40000).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: { ...U, tF: { value: ft }, tFx: { value: xt } }, vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: `varying vec3 w;uniform sampler2D tF,tFx;uniform float uTime,uExtra;uniform vec3 uWarm,uSeaC,uFoamC;uniform float uWarmK;${SKY}${CLOUD}
      float wv(vec2 p){float t=uTime;return texture2D(tN,p/190.+t*.004).r*3.2+texture2D(tN,p.yx/71.+.3-t*.007).g*1.5+texture2D(tN,p/23.+vec2(t*.02,-t*.013)).r*.55+texture2D(tN,p.yx/8.+t*.03).g*.17;}
      void main(){vec3 V=w-cameraPosition;float z=length(V);V/=z;float e=max(.35,z*.0016),h=wv(w.xz),hx=wv(w.xz+vec2(e,0.)),hz=wv(w.xz+vec2(0.,e)),f=1./(1.+z*.00035);vec3 N=normalize(vec3((h-hx)/e*f,1.,(h-hz)/e*f)),r=reflect(V,N);r.y=abs(r.y)+.05;r=normalize(r);float F=min(.02+.98*pow(1.-max(dot(-V,N),0.),5.),.72);vec3 c=mix(uSeaC,skyL(r,3.)*.86,F);
      float cm=cmask(w);c+=uWarm*(pow(max(dot(r,uSun),0.),90.)*(.25+2.6*cm)*1.3)+vec3(.05,.045,.035)*cm*uWarmK;float s=-w.z,j=s/${FS}.;ivec2 ji=ivec2(0,int(mod(floor(j),${FR}.)));float x0=texelFetch(tFx,ji,0).r,u=(w.x-x0)/${FN * FC}.;float b=texture2D(tF,vec2(u,(j+.5)/${FR}.)).r,k=texture2D(tN,w.xz/60.+uTime*.006).g,k2=texture2D(tN,w.xz/17.-uTime*.01).r;float fo=smoothstep(-9.5,-1.,b+(k-.5)*9.+sin(uTime*.7+k*9.)*.8)*smoothstep(.35,.62,k2+smoothstep(-5.,0.,b)*.25);float ah=s+cameraPosition.z;if(u<.01||u>.99||ah<-110.||ah>1600.)fo=0.;
      float cap=smoothstep(.66,.74,k*.55+k2*.45+.05*uExtra)*.5*smoothstep(3000.,300.,z);c=mix(c,uFoamC,clamp(fo*.85+cap,0.,.9));gl_FragColor=vec4(c,1.);}` })); sea.frustumCulled = false; sea.renderOrder = 5; S.add(sea);

  return {
    terM, terFar, sea, layers: { A, A2, B, D, F, road, shore },
    // only the finest finished version of each stretch is drawn
    update(s) {
      const i0 = Math.floor((s - 210) / 200);
      for (const d of D.slots) { if (d.i === null || !d.ready) continue; const b = B.get(d.i), fine = b && (d.i * 200 + 200 < s - 100 || [0, 1].every(k => A.get(d.i * 2 + k) || A2.get(d.i * 2 + k))) && d.i >= i0; d.m.visible = !fine; if (b) b.m.visible = !!fine; for (const k of [0, 1]) { const a = A.get(d.i * 2 + k), a2 = A2.get(d.i * 2 + k); if (a) a.m.visible = !!fine; if (a2) a2.m.visible = !!fine && !a; } }
      sea.position.set(roadX(s), 0, -s - 12000); sea.visible = !!W.sea; sea.updateMatrixWorld();
    }
  };
}
