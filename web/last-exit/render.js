// WebGL2 renderer. The game is drawn at 4:3, then a last pass fits it to the television: shape, overscan, flicker.
'use strict';
const M4 = {
  mul(a, b) { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; },
  persp(f, asp, n, r) { const t = 1 / Math.tan(f / 2), o = new Float32Array(16); o[0] = t / asp; o[5] = t; o[10] = (r + n) / (n - r); o[11] = -1; o[14] = 2 * r * n / (n - r); return o; },
  look(e, t, roll = 0) {
    let z = V.norm(V.sub(e, t)), up = [Math.sin(roll), Math.cos(roll), 0]; if (roll) { const r0 = V.norm(V.cross([0, 1, 0], z)), u0 = V.cross(z, r0); up = [0, 1, 2].map(i => u0[i] * Math.cos(roll) + r0[i] * Math.sin(roll)); }
    const x = V.norm(V.cross(up, z)), y = V.cross(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.dot(x, e), -V.dot(y, e), -V.dot(z, e), 1]);
  },
  basis(p, r, u, f, s = 1) { return new Float32Array([r[0] * s, r[1] * s, r[2] * s, 0, u[0] * s, u[1] * s, u[2] * s, 0, f[0] * s, f[1] * s, f[2] * s, 0, p[0], p[1], p[2], 1]); },
  id: new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
};
const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  mad: (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len: a => Math.hypot(a[0], a[1], a[2]),
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix: (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)],
};
const hex = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255);

const R = (() => {
  const W = 960, H = 720, STRIDE = 12;
  let gl, cv, P = {}, scene, msaa, bloom = [], quad, tex = {}, dyn, ok = true, HF = false, scale = 1;
  const COMMON = `#version 300 es
precision highp float;precision highp int;
uniform vec3 uSun,uSunC,uAmb,uTop,uMid,uHor,uGlow;uniform vec4 uEnv;/*fog,night,city,cloud*/uniform float uTime,uSunSize;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*ns(p);p=p*2.03+17.;a*=.5;}return s;}
vec3 skyBase(vec3 d){float e=d.y;vec3 c=mix(uHor,uMid,smoothstep(-.02,.22,e));c=mix(c,uTop,smoothstep(.15,.75,e));float s=max(dot(d,uSun),0.);return c+uGlow*(pow(s,5.)*.22+pow(s,40.)*.16);}
`;
  const VS = `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec3 aC;layout(location=3)in float aM;layout(location=4)in vec2 aU;
uniform mat4 uVP,uModel;uniform float uOut;out vec3 vP,vN,vC;out vec2 vU;out vec3 vL;flat out float vM;
void main(){vec4 w=uModel*vec4(aP,1);vP=w.xyz;vL=aP;vN=mat3(uModel)*aN;vC=aC;vU=aU;vM=aM;gl_Position=uVP*w;
if(uOut>0.){vec2 n=(uVP*vec4(vN,0)).xy;gl_Position.xy+=normalize(n+1e-5)*uOut*min(gl_Position.w,26.)*vec2(.75,1.)/360.;}}`;
  const FS = `in vec3 vP,vN,vC;in vec2 vU;in vec3 vL;flat in float vM;out vec4 o;uniform vec3 uEye,uPaint,uPaint2;uniform float uOut,uBrake,uFade,uDraft;uniform sampler2D uAtlas;
void main(){vec3 c=vC,n=normalize(vN),V=normalize(uEye-vP);float dist=length(uEye-vP);int m=int(vM+.5);float em=0.,a=1.;
if(uOut>0.){o=vec4(.055,.03,.09,1);float f=1.-exp(-dist*uEnv.x);o.rgb=mix(o.rgb,uHor,f);return;}
if(m==10)c=uPaint;if(m==11)c=uPaint2;
float dl=dot(n,uSun);float band=smoothstep(-.03,.03,dl)*.75+smoothstep(.55,.6,dl)*.25;vec3 lit=uAmb+uSunC*band;
if(m==0||m==10||m==11){vec3 q=reflect(-V,n);vec3 k=c*lit;if(m>=10){float sh=smoothstep(.02,.06,q.y)*(1.-smoothstep(.30,.36,q.y));k+=skyBase(vec3(q.x,abs(q.y),q.z))*(.10+.32*sh)*(.35+.65*pow(1.-max(dot(n,V),0.),2.));k=min(k,vec3(.92));k+=uSunC*smoothstep(.965,.975,dot(q,uSun))*.7;
 /* lamps sweeping over the paint */float lp=smoothstep(.93,1.,sin(vP.z*.157+vP.x*.157))*smoothstep(.6,1.,n.y);k+=vec3(1.,.72,.4)*lp*.5*uEnv.y;}
 k+=uHor*pow(1.-max(dot(n,V),0.),4.)*.35;c=k;}
else if(m==1){c=vC*vU.x;em=1.;}
else if(m==12){c=vC*(.6+uBrake*2.6);em=1.;}
else if(m==6){vec3 q=reflect(-V,n);c=vC*.5+skyBase(vec3(q.x,abs(q.y),q.z))*.55+vec3(smoothstep(.0,.03,fract((q.x+q.y)*1.6)-.82))*.16;}
else if(m==2){vec2 u=vU/(h1(floor(vC.rg*255.+.5))>.6?vec2(5.2,3.3):vec2(2.5,3.2)),id=floor(u),f=fract(u);float seed=floor(vC.r*255.+.5)+floor(vC.g*255.+.5)*3.;float r=h1(id+seed),r2=h1(id.yx*1.7+seed+9.);
 float win=step(.14,f.x)*step(f.x,.86)*step(.22,f.y)*step(f.y,.84);float fw=clamp(1.4-max(fwidth(u.x),fwidth(u.y))*1.7,0.,1.);
 float on=step(1.-(.16+.34*uEnv.y),r)*step(1.,id.y);vec3 warm=mix(vec3(1.,.74,.38),vec3(.55,.85,1.),step(.7,r2));warm=mix(warm,vec3(1.,.45,.7),step(.95,r2));
 vec3 wall=c*lit;vec3 glass=mix(c*.35,skyBase(vec3(n.x*.3,.3,n.z*.3)),.35);vec3 k=mix(wall,glass,win*fw+.3*(1.-fw));
 float glow=on*mix(.17,win,fw)*(.35+uEnv.y*.95);k+=warm*glow*(.55+.45*r2);k*=mix(1.,.72,smoothstep(-10.,-70.,vP.y));k+=uHor*.25*smoothstep(0.,-60.,vP.y);c=k;em=glow*.3;}
else if(m==3){float hw=vC.r*40.,d=vU.x,s=vU.y,ad=abs(d);float pat=ns(vU*vec2(1.7,.5))*.5+ns(vU*7.)*.5;vec3 k=mix(vec3(.115,.115,.15),vec3(.16,.155,.2),pat);
 float tr=smoothstep(.5,0.,abs(abs(fract(d/3.6+.5)-.5)*3.6-.8));k*=1.-.16*tr;float aa=fwidth(d)+.02;
 float e=smoothstep(.12+aa,.12,abs(ad-hw+.75));float la=abs(fract(d/3.6+.5)-.5)*3.6;float dash=smoothstep(.08+aa,.08,la)*step(ad,hw-2.4)*step(.5,fract(s/12.));
 k*=lit*1.05+vec3(1.,.66,.36)*uEnv.y*.62*(.55+.45*cos(s*.15708))*smoothstep(-1.,3.,ad+3.);k=mix(k,vec3(.95,.93,.85)*(lit+uEnv.y*.55),max(e,dash)*.86);
 vec3 q=reflect(-V,normalize(n+vec3(pat-.5,0,ns(vU*5.)-.5)*.05));float fr=pow(1.-max(dot(n,V),0.),3.);k+=skyBase(vec3(q.x,abs(q.y),q.z))*fr*(.35+vC.b*1.1);
 if(vC.b>.3){float st=pow(ns(vec2(d*1.1,s*.02+uTime*.0)),3.);k+=mix(vec3(1.,.3,.6),vec3(.2,.8,1.),ns(vec2(d*.4,s*.015+4.)))*st*fr*1.3;}
 c=k;
 if(vC.g>.5){vec2 g=abs(fract(vec2(d/2.,s/6.))-.5);vec2 w=fwidth(vec2(d/2.,s/6.));float ln=max(smoothstep(w.x*1.5+.03,0.,.5-g.x),smoothstep(w.y*1.5+.012,0.,.5-g.y));
  float ch=fract(s/24.-abs(d)*.045-uTime*1.1);float cv=smoothstep(.0,.05,ch)*smoothstep(.22,.1,ch)*step(ad,2.6);vec3 dc=mix(vec3(.15,.75,1.),vec3(1.,.55,.2),uDraft);
  c=k*.35+vec3(.03,.05,.13)+dc*(ln*.42+cv*.65+smoothstep(.7,.1,abs(ad-hw+.3))*1.5);if(vC.g>.75){float b=fract(s/8.-uTime*2.+ad*.15);c+=vec3(1.,.75,.2)*step(.5,b)*step(ad,3.)*1.4;}em=.35;}}
else if(m==5){vec4 t=texture(uAtlas,vU);c=t.rgb*(vC.r*(.55+uEnv.y*1.05)+.25);em=.4;if(t.a<.4)discard;}
else if(m==7){vec2 w=vP.xz*.035;float t=uTime*.25;vec3 wn=normalize(vec3(ns(w+t)+ns(w*3.1-t)*.5-.75,4.6,ns(w.yx-t)+ns(w.yx*2.7+t)*.5-.75));vec3 q=reflect(-V,wn);q.y=abs(q.y);float fr=.12+.88*pow(1.-max(dot(wn,V),0.),4.);
 vec3 k=mix(uTop*.35+vec3(0.,.06,.1),skyBase(normalize(q)),fr);float sp=max(dot(normalize(q),uSun),0.);k+=uGlow*smoothstep(.955,.965,sp)*1.4+vec3(1)*step(.93,ns(w*9.+t*2.))*.10*exp(-dist*.004);c=k;}
else if(m==8){float r=length(vU-.5)*2.;a=smoothstep(1.,.0,r);a*=a;c=vC;o=vec4(c*a*uFade,0);return;}
else if(m==9){float r=length(vU-.5)*2.;a=step(r,1.)*uFade;c=vC*(lit*.6+.4)*(1.-.25*step(.3,vU.y-vU.x*.3));}
else if(m==14){float r=length(vU-.5)*2.;o=vec4(.02,.01,.05,smoothstep(1.,.45,r)*.62);return;}
else if(m==13){vec2 g=floor(vU);float r=h1(g+floor(uTime*8.));c=vec3(step(.5,r))*vec3(.8,.95,1.)*1.1+vC*.3;em=.4;}
float fg=1.-exp(-pow(dist*uEnv.x,1.35));vec3 fd=normalize(vP-uEye);vec3 fc=skyBase(normalize(vec3(fd.x,max(fd.y,.0)+.01,fd.z)));c=mix(c,fc,fg*(1.-em*.35));
if(uFade<1.){float bn=h1(floor(gl_FragCoord.xy/3.)+floor(uTime*20.));if(m!=9&&bn>uFade)discard;}
o=vec4(c,a);}`;
  const SKY = `in vec2 v;out vec4 o;uniform mat4 uInv;uniform vec3 uEye;
void main(){vec4 p=uInv*vec4(v*2.-1.,1,1);vec3 d=normalize(p.xyz/p.w-uEye);vec3 c=skyBase(d);float az=atan(d.x,d.z),el=d.y;
 float st=step(.9965,h1(floor(vec2(az*160.,el*190.))));c+=vec3(.9,.95,1.)*st*smoothstep(.08,.4,el)*uEnv.y*(.5+.5*sin(uTime*2.+az*90.))*1.1;
 float sd=acos(clamp(dot(d,uSun),-1.,1.));if(uSunSize>0.){float disc=smoothstep(uSunSize,uSunSize*.97,sd);float y=(el-uSun.y)/uSunSize;float cut=step(.0,y)+step(.12+max(-y,0.)*.22,fract(y*5.5));vec3 sc=mix(uGlow,vec3(1.,.96,.85),.55+.45*y)*1.02;c=mix(c,sc,disc*mix(1.,clamp(cut,0.,1.),step(y,0.)*(1.-uEnv.y)));c+=uGlow*.16*exp(-max(sd-uSunSize,0.)*9.);}
 if(uEnv.w>0.&&el>-.02){vec2 q=vec2(az*2.6+uTime*.004,el*7.);float b=fbm(q*1.3+3.)+.45*fbm(q*4.);float th=mix(.60,1.05,smoothstep(.02,.62,el))+ (1.-uEnv.w)*.35;float k=smoothstep(th,th+.035,b);vec2 so=normalize(vec2(uSun.x*.6+.01,.8))*.16;float b2=fbm((q+so)*1.3+3.)+.45*fbm((q+so)*4.);float l=smoothstep(.10,-.02,b2-b+ (el)*.05);
  vec3 dark=mix(uMid,uTop,.35)*.95+uHor*.12,light=mix(uHor,vec3(1.,.95,.92),.35*(1.-uEnv.y))*(1.12-.35*uEnv.y);c=mix(c,mix(dark,light,l),k*.93);}
 if(uEnv.z>0.&&el<.3){for(int i=0;i<3;i++){float fi=float(i),n=70.+fi*36.;float x=az*n/3.14159+fi*17.;float id=floor(x);float hh=(.03+.13*pow(h1(vec2(id,fi+2.)),2.2))*(1.15-.28*fi)*uEnv.z;hh*=step(.06,fract(x))*1.;if(h1(vec2(id,fi+40.))>.9)hh+=step(abs(fract(x)-.5),.03)*.035;
   if(el<hh&&el>-.3){vec3 b=mix(uHor*.62,mix(uTop,vec3(.02,.02,.06),.3),.25+.22*fi);vec2 w=vec2(fract(x)*7.,el*330.);float on=step(.72,h1(floor(w)+id*3.))*step(.25,fract(w.x))*step(.35,fract(w.y));b+=mix(vec3(1.,.75,.4),vec3(.4,.8,1.),step(.6,h1(vec2(id,3.))))*on*(.12+.6*uEnv.y);c=mix(b,skyBase(vec3(d.x,.01,d.z)),smoothstep(hh,-.02,el)*.55);}}}
 o=vec4(c,1);}`;
  const FSQ = `out vec2 v;void main(){v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(v*2.-1.,0.9999,1);}`;
  const DOWN = `in vec2 v;out vec4 o;uniform sampler2D uT;uniform vec2 uPx;uniform float uTh;void main(){vec3 c=vec3(0);for(int i=0;i<4;i++){vec2 k=vec2((i&1)*2-1,(i>>1)*2-1);c+=min(texture(uT,v+k*uPx).rgb,vec3(6.))*.25;}if(uTh>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(uTh,uTh+.55,l);}o=vec4(c,1);}`;
  const UP = `in vec2 v;out vec4 o;uniform sampler2D uT;uniform vec2 uPx;void main(){vec3 c=texture(uT,v).rgb*4.;for(int i=0;i<4;i++){vec2 k=vec2((i&1)*2-1,(i>>1)*2-1);c+=texture(uT,v+k*uPx).rgb;c+=texture(uT,v+vec2(i<2?(i*2-1):0,i<2?0:(i*2-5))*uPx*1.5).rgb*2.;}o=vec4(c/16.,1);}`;
  const COMP = `in vec2 v;out vec4 o;uniform sampler2D uT,uB,uPic;uniform float uPicA,uBlur,uSat,uFlash,uFocus,uStat,uTm,uBlack;uniform vec3 uTint,uFlC;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){vec2 u=v;if(uStat>0.){float r=h(vec2(floor(u.y*60.),floor(uTm*18.)));u.x+=(r-.5)*uStat*.16*step(1.-uStat*.7,r);u.y=fract(u.y+uStat*uStat*.0);}
vec3 pc=vec3(0),c;if(uBlur>.001){c=vec3(0);vec2 k=(u-vec2(.5,.54));float mk=smoothstep(.10,.55,length(k*vec2(1.25,1.)));for(int i=0;i<8;i++)c+=texture(uT,u-k*uBlur*mk*float(i)/8.).rgb;c/=8.;}else c=texture(uT,u).rgb;
if(uPicA>0.){vec4 p=texture(uPic,vec2(u.x,1.-u.y));if(uStat>.25){p.r=texture(uPic,vec2(u.x+uStat*.012,1.-u.y)).r;}pc=p.rgb;}
c+=texture(uB,u).rgb*(.30+uFocus*.2);c=c*uTint;float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,uSat);c=mix(c,l*vec3(.5,1.05,.95),uFocus*.55);
c=c*(1.+c*.12)/(1.+c*.42)*1.28;c=pow(max(c,0.),vec3(.80));if(uPicA>0.){pc+=texture(uB,u).rgb*.17*(1.-pc*.6);float pl=dot(pc,vec3(.3,.59,.11));c=mix(c,mix(vec3(pl),pc,uSat),uPicA);}c=mix(c,uFlC,uFlash);if(uStat>0.){float g=h(floor(v*vec2(320.,240.))+uTm);c=mix(c,vec3(g)*vec3(.85,.95,1.),clamp(uStat*uStat*.85,0.,.9));}
o=vec4(c*(1.-uBlack),1);}`;
  const FINAL = `in vec2 v;out vec4 o;uniform sampler2D uT,uUI;uniform vec4 uRect;uniform float uFl,uCrt,uBr;uniform vec2 uRes;
vec3 g(vec2 u){vec3 c=texture(uT,u).rgb;vec4 t=texture(uUI,vec2(u.x,1.-u.y));return c*(1.-t.a)+t.rgb;}
void main(){vec2 u=(v-uRect.xy)/uRect.zw;if(uCrt>0.){vec2 k=u*2.-1.;k*=1.+dot(k.yx*k.yx,vec2(.018,.03))*uCrt;u=k*.5+.5;}
if(u.x<0.||u.y<0.||u.x>1.||u.y>1.){o=vec4(0,0,0,1);return;}float l=1./480.;vec3 c=g(u);if(uFl>0.)c=mix(c,(g(u+vec2(0,l*.8))+g(u-vec2(0,l*.8)))*.5,.28*uFl);
if(uCrt>0.){c.rb=mix(c.rb,vec2(g(u+vec2(.0022,0)).r,g(u-vec2(.0022,0)).b),.7);float s=.5+.5*cos(u.y*480.*3.14159);c*=mix(1.,.60+.52*s,.8);float mx=mod(gl_FragCoord.x,3.);c*=vec3(mx<1.?1.12:.92,mx>=1.&&mx<2.?1.12:.92,mx>=2.?1.12:.92);vec2 k=u*2.-1.;c*=1.-.22*dot(k*k,k*k);c*=1.18;}
float y=dot(c,vec3(.3,.59,.11));c=mix(vec3(y),c,.95);/* composite video smears pure red, so rein it in */float ex=max(0.,c.r-max(c.g,c.b)-.55);c.r-=ex*.45;c.gb+=ex*.10;
o=vec4(pow(clamp(c,0.,1.),vec3(1./uBr)),1);}`;
  function prog(vs, fs) {
    const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(q)); gl.attachShader(p, q); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i); u[a.name] = [gl.getUniformLocation(p, a.name), a.type]; }
    return { p, u };
  }
  let cur; const use = q => { cur = q; gl.useProgram(q.p); };
  function set(o) { for (const k in o) { const u = cur.u[k]; if (!u) continue; const v = o[k], l = u[0]; switch (u[1]) { case gl.FLOAT: gl.uniform1f(l, v); break; case gl.FLOAT_VEC2: gl.uniform2fv(l, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(l, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(l, v); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(l, false, v); break; default: gl.uniform1i(l, v); } } }
  function bind(unit, t) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); }
  function target(w, h) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); HF ? gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null) : gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h };
  }
  function canvasTex(mip) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); return t; }
  function upload(t, src, pre) { gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!pre); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); }
  function vao(data, usage) {
    const v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage || gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 3], [2, 3, 6], [3, 1, 9], [4, 2, 10]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, STRIDE * 4, o * 4); }); gl.bindVertexArray(null); return { v, b, n: data.length / STRIDE };
  }
  function init(canvas) {
    cv = canvas; gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); if (!gl) return false;
    HF = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');
    P.world = prog(COMMON + VS, COMMON + FS); P.sky = prog('#version 300 es\n' + FSQ, COMMON + SKY); const Hd = '#version 300 es\nprecision highp float;';
    for (const [k, s] of [['down', DOWN], ['up', UP], ['comp', COMP], ['final', FINAL]]) P[k] = prog('#version 300 es\n' + FSQ, Hd + s);
    targets(); quad = gl.createVertexArray(); tex.ui = canvasTex(); tex.pic = canvasTex(); tex.atlas = canvasTex(true);
    dyn = vao(new Float32Array(STRIDE * 12000), gl.DYNAMIC_DRAW); return true;
  }
  function targets() {
    const w = Math.round(W * scale), h = Math.round(H * scale); if (scene) { gl.deleteFramebuffer(scene.f); gl.deleteTexture(scene.t); gl.deleteFramebuffer(msaa.f); msaa.r.forEach(r => gl.deleteRenderbuffer(r)); }
    scene = target(w, h); const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); const r = [gl.createRenderbuffer(), gl.createRenderbuffer()];
    gl.bindRenderbuffer(gl.RENDERBUFFER, r[0]); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, HF ? gl.RGBA16F : gl.RGBA8, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, r[0]);
    gl.bindRenderbuffer(gl.RENDERBUFFER, r[1]); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r[1]); msaa = { f, r, w, h };
    if (!bloom.length) { for (let i = 1; i < 6; i++) bloom.push(target(W >> i, H >> i)); bloom.comp = target(W, H); }
  }
  let cam, env, frameOpen = false;
  function begin(c, e) { // c: {eye, at, fov, roll}
    cam = c; env = e; frameOpen = true; gl.bindFramebuffer(gl.FRAMEBUFFER, msaa.f); gl.viewport(0, 0, msaa.w, msaa.h); gl.disable(gl.BLEND); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    const pr = M4.persp(c.fov, W / H, .3, 3200), vw = M4.look(c.eye, c.at, c.roll || 0); cam.vp = M4.mul(pr, vw); cam.dir = V.norm(V.sub(c.at, c.eye)); cam.right = V.norm(V.cross(cam.dir, [0, 1, 0])); cam.up = V.cross(cam.right, cam.dir);
    // Inverse for sky rays, built from the basis rather than a general inverse.
    const t = Math.tan(c.fov / 2), a = W / H, X = [vw[0], vw[4], vw[8]], Y = [vw[1], vw[5], vw[9]], D = V.mul([vw[2], vw[6], vw[10]], -1), inv = new Float32Array([X[0] * t * a, X[1] * t * a, X[2] * t * a, 0, Y[0] * t, Y[1] * t, Y[2] * t, 0, D[0], D[1], D[2], 0, c.eye[0], c.eye[1], c.eye[2], 1]);
    const E = { uSun: V.norm(e.sun), uSunC: e.sunC, uAmb: e.amb, uTop: e.top, uMid: e.mid, uHor: e.hor, uGlow: e.glow, uEnv: [e.fog, e.night, e.city, e.cloud], uTime: e.time || 0, uSunSize: e.sunSize ?? .12, uEye: c.eye };
    gl.bindVertexArray(quad); gl.disable(gl.DEPTH_TEST); use(P.sky); set({ ...E, uInv: inv }); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    use(P.world); bind(0, tex.atlas); set({ ...E, uVP: cam.vp, uModel: M4.id, uOut: 0, uAtlas: 0, uBrake: 0, uFade: 1, uDraft: e.draft || 0, uPaint: [1, 1, 1], uPaint2: [.2, .2, .2] });
  }
  function draw(m, o = {}, first = 0, count = m.n) { if (!count) return; set({ uModel: o.model || M4.id, uPaint: o.paint || [1, 1, 1], uPaint2: o.paint2 || [.15, .15, .2], uBrake: o.brake || 0, uFade: o.fade ?? 1, uOut: 0 }); if (o.noCull) gl.disable(gl.CULL_FACE); gl.bindVertexArray(m.v); gl.drawArrays(gl.TRIANGLES, first, count); if (o.noCull) gl.enable(gl.CULL_FACE); }
  function outline(m, o, px = 2) { set({ uModel: o.model, uOut: px, uFade: 1 }); gl.cullFace(gl.FRONT); gl.bindVertexArray(m.v); gl.drawArrays(gl.TRIANGLES, 0, m.n); gl.cullFace(gl.BACK); set({ uOut: 0 }); }
  function dynamic(arr, additive) { if (!arr.length) return; const d = arr instanceof Float32Array ? arr : new Float32Array(arr); gl.bindVertexArray(dyn.v); gl.bindBuffer(gl.ARRAY_BUFFER, dyn.b); const n = Math.min(d.length, STRIDE * 12000); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d, 0, n); set({ uModel: M4.id, uFade: 1, uOut: 0 }); gl.enable(gl.BLEND); gl.blendFunc(additive ? gl.ONE : gl.SRC_ALPHA, additive ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.drawArrays(gl.TRIANGLES, 0, n / STRIDE); gl.enable(gl.CULL_FACE); gl.depthMask(true); gl.disable(gl.BLEND); }
  function present(fx, ui, pic) {
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.bindVertexArray(quad);
    if (frameOpen) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, msaa.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, scene.f); gl.blitFramebuffer(0, 0, msaa.w, msaa.h, 0, 0, scene.w, scene.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
    gl.activeTexture(gl.TEXTURE2); if (ui) upload(tex.ui, ui, true); if (pic) upload(tex.pic, pic);
    const picA = fx.pic || 0; use(P.down); let src = picA >= 1 ? tex.pic : scene.t, sw = W, sh = H;
    for (let i = 0; i < 5; i++) { const b = bloom[i]; gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); bind(0, src); set({ uT: 0, uPx: [1 / sw, 1 / sh], uTh: i ? 0 : picA >= 1 ? .80 : HF ? .88 : .72 }); gl.drawArrays(gl.TRIANGLES, 0, 3); src = b.t; sw = b.w; sh = b.h; }
    use(P.up); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = 4; i > 0; i--) { const b = bloom[i], d = bloom[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, d.f); gl.viewport(0, 0, d.w, d.h); bind(0, b.t); set({ uT: 0, uPx: [1 / b.w, 1 / b.h] }); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, bloom.comp.f); gl.viewport(0, 0, W, H); use(P.comp); bind(0, scene.t); bind(1, flipFor(picA)); bind(2, tex.pic);
    set({ uT: 0, uB: 1, uPic: 2, uPicA: picA, uBlur: fx.blur || 0, uSat: fx.sat ?? 1.08, uFlash: fx.flash || 0, uFlC: fx.flashC || [1, 1, 1], uFocus: fx.focus || 0, uStat: fx.stat || 0, uTm: (performance.now() / 1000) % 100, uTint: fx.tint || [1, 1, 1], uBlack: fx.black || 0 }); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); use(P.final); bind(0, bloom.comp.t); bind(1, tex.ui); let rw = 1, rh = 1; if (SET.shape === 0) { const a = w / h; if (a > 4 / 3) rw = 4 / 3 / a; else rh = a / (4 / 3); } const z = 1 - SET.scan * .01; rw *= z; rh *= z;
    set({ uT: 0, uUI: 1, uRect: [(1 - rw) / 2 + SET.shiftX * .004, (1 - rh) / 2 - SET.shiftY * .004, rw, rh], uFl: SET.flicker, uCrt: SET.preview, uBr: .7 + SET.bright * .06, uRes: [w, h] }); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // The picture canvas is stored top-down; its bloom has to be flipped the same way.
  let flipT; function flipFor(a) { if (a < 1) return bloom[0].t; if (!flipT) { flipT = target(W >> 1, H >> 1); P.flip = prog('#version 300 es\n' + FSQ, '#version 300 es\nprecision highp float;in vec2 v;out vec4 o;uniform sampler2D uT;void main(){o=texture(uT,vec2(v.x,1.-v.y));}'); } const back = cur; use(P.flip); gl.bindFramebuffer(gl.FRAMEBUFFER, flipT.f); gl.viewport(0, 0, W >> 1, H >> 1); bind(0, bloom[0].t); set({ uT: 0 }); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, bloom.comp.f); gl.viewport(0, 0, W, H); use(back); return flipT.t; }
  return { init, begin, draw, outline, dynamic, present, vao, W, H, STRIDE, get cam() { return cam; }, setAtlas(cn) { gl.activeTexture(gl.TEXTURE0); upload(tex.atlas, cn); gl.generateMipmap(gl.TEXTURE_2D); const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameteri(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 8); }, free(m) { if (m) { gl.deleteBuffer(m.b); gl.deleteVertexArray(m.v); } }, setScale(s) { scale = s; targets(); }, get scale() { return scale; } };
})();
