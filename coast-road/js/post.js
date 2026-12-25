// Mist, sun rays, bloom, motion blur and the camera look.
import * as T from '../lib/three.module.js';
const quad = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
// Spots a broken number (infinite or not a number) by its bits. Phones may skip the usual comparisons, and one broken
// pixel would spread through the glow into a black patch.
const SAFE = 'const uint XB=0x7f800000u;bool bad(vec3 c){uvec3 b=floatBitsToUint(c)&XB;return b.x==XB||b.y==XB||b.z==XB;}\n';
export function createPost(R, skyGLSL, cloudGLSL, uni, lights) {
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new T.Scene(), mesh = new T.Mesh(new T.PlaneGeometry(2, 2)); mesh.frustumCulled = false; scene.add(mesh);
  const hf = (w, h, o = {}) => new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: false, ...o });
  let main, mist, air, blooms = [], W = 0, H = 0, N = -1;
  const pass = (fs, u, defines = {}) => new T.ShaderMaterial({ uniforms: u, defines, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: quad, fragmentShader: SAFE + 'varying vec2 u;\n' + fs });
  const draw = (m, t) => { mesh.material = m; R.setRenderTarget(t); R.render(scene, cam); };
  const U = { tC: { value: null }, tD: { value: null }, iP: { value: new T.Matrix4() }, cP: { value: new T.Vector3() }, j: { value: 0 }, steps: { value: 12 }, taps: { value: 7 }, tM: { value: null }, nl: { value: 0 }, gl: lights, ...uni };
  const fog = pass(`uniform sampler2D tD;uniform mat4 iP;uniform vec3 cP;uniform float j,uFogLK,uRays,uFogY;uniform vec3 uFogA,uFogB,uFogL;uniform vec4 uFog;uniform int steps;${skyGLSL}${cloudGLSL}
  void main(){float z=texture2D(tD,u).r;vec4 q=iP*vec4(u*2.-1.,z*2.-1.,1.);vec3 p=q.xyz/q.w,d=p-cP;float L=length(d);d/=L;bool sk=z>.9999999;L=sk?9000.:min(L,9000.);
   float jt=fract(52.9829189*fract(dot(gl_FragCoord.xy+j*5.588,vec2(.06711056,.00583715))));
   float m=max(dot(d,uSun),0.);float ph=.12+.85*pow(m,6.)+1.3*pow(m,30.);
   vec3 fc=mix(uFogA,uFogB,pow(m,4.)*.8)*.78;
   vec3 sx=normalize(cross(uSun,vec3(0.,1.,0.))),sy=cross(sx,uSun);vec2 sp=vec2(dot(d,sx),dot(d,sy));float an=atan(sp.x,-sp.y+1e-6);
   float sh=textureLod(tN,vec2(an*.36+.62,.37),4.).r*.6+textureLod(tN,vec2(an*.75+.15,.71),3.5).g*.4;sh=mix(1.,mix(.45,1.45,smoothstep(.43,.60,sh)),uRays);float ls=length(sp);sh=mix(1.,sh,smoothstep(.02,.12,ls)*smoothstep(1.1,.35,ls));
   float Tr=1.;vec3 I=vec3(0.);
   for(int i=0;i<16;i++){if(i>=steps)break;float a=float(i)/float(steps),b=float(i+1)/float(steps);float t0=L*pow(a,2.4),t1=L*pow(b,2.4),ds=t1-t0;vec3 x=cP+d*mix(t0,t1,jt);float r=length(x-cP);
    float mist=texture2D(tN,x.xz/1700.+x.y/900.).g*.6+texture2D(tN,x.xz/430.+vec2(0.,x.y/260.)).r*.4;mist=smoothstep(.34,.66,mist);
    float y=max(x.y-uFogY,0.);float den=.00017*exp(-y/420.)*uFog.x+.00062*exp(-y/60.)*mist*smoothstep(25.,420.,r)*uFog.y+.0011*exp(-pow((y-215.)/90.,2.))*mist*smoothstep(250.,900.,r)*uFog.z+uFog.w*exp(-y/160.);if(sk)den*=.38*smoothstep(9000.,1500.,t0);
    float o=1.-exp(-den*.80*ds);I+=Tr*o*(fc+uFogL*ph*uFogLK*sh*1.9);Tr*=1.-o;}
   if(bad(I)||bad(vec3(Tr))){I=vec3(0.);Tr=1.;}gl_FragColor=vec4(I,Tr);}`, U);
  // mist is worked out at half size, then fitted back to the edges of the full-size picture
  const comp = pass(`uniform sampler2D tC,tD,tM;uniform mat4 iP;uniform vec3 cP;uniform vec4 gl[NL];uniform int nl;
  float ln(float z){return .15/(1.-z+5e-6);}
  void main(){vec3 c=texture2D(tC,u).rgb;if(bad(c))c=vec3(.5);c=clamp(c,vec3(0.),vec3(30.));float z=texture2D(tD,u).r,lz=ln(z);
   ivec2 ms=textureSize(tM,0);vec2 q0=u*vec2(ms)-.5,f=fract(q0);ivec2 b=ivec2(floor(q0));vec4 M=vec4(0.);float W=0.,mr=9.,al=0.;for(int k=0;k<4;k++){ivec2 o=ivec2(k&1,k>>1),t=clamp(b+o,ivec2(0),ms-1);float w=(o.x==1?f.x:1.-f.x)*(o.y==1?f.y:1.-f.y)+.02;float sl=ln(texture2D(tD,(vec2(t)+.5)/vec2(ms)).r),rd=abs(sl-lz)/lz;mr=min(mr,rd);al+=sl*.25;w/=.02+rd;M+=texelFetch(tM,t,0)*w;W+=w;}M/=W;
   // wires and grass tips can slip between the half-size samples: give those the thinner mist they should have
   if(lz<al)M=mix(M,mix(vec4(0.,0.,0.,1.),M,clamp(lz/al,0.,1.)),smoothstep(.15,.6,mr));c=c*M.a+M.rgb;
   vec4 q=iP*vec4(u*2.-1.,z*2.-1.,1.);vec3 d=q.xyz/q.w-cP;float L=length(d);d/=L;
   for(int i=0;i<NL;i++){if(i>=nl)break;vec4 g=gl[i];vec3 e=g.xyz-cP;float l=length(e);if(l>L+2.5)continue;float a=length(e/l-d);float k=(.00009/(a*a+.00005)+.0016/(a+.02))*abs(g.w);c+=(g.w>0.?vec3(1.,.84,.62):vec3(1.,.05,.02)*.35)*k*.75;}
   if(bad(c))c=vec3(.2);gl_FragColor=vec4(c,1.);}`, U, { NL: lights.value.length });
  const down = pass(`uniform sampler2D t;uniform vec2 px;uniform float th;void main(){vec3 s=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 c=texture2D(t,u+vec2(float(x),float(y))*px*1.3).rgb;s+=min(max(c-th,0.),vec3(14.))*(x==0&&y==0?4.:(x==0||y==0?2.:1.));}gl_FragColor=vec4(s/16.,1.);}`, { t: { value: null }, px: { value: new T.Vector2() }, th: { value: 0 } });
  const fin = pass(`uniform sampler2D t,tD,b0,b1,b2,b3;uniform mat4 re;uniform int taps;uniform float time,blur,asp,fade,hurt,rush,uExp,uSat;
   vec3 tm(vec3 x){x=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*x,0.,1.);}
   float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
   void main(){vec2 c=u-.5;vec2 k=min(vec2(asp,1./asp),1.);float r2=dot(c*k,c*k)*4.;vec2 w=.5+c*(1.+.07*r2)/(1.+.07*dot(k,k));
    float z=texture2D(tD,w).r;vec4 q=re*vec4(w*2.-1.,z*2.-1.,1.);vec2 v=(w-(q.xy/q.w*.5+.5))*blur*(1.+.7*rush);float vl=length(v);v*=min(1.,(.035+.02*rush)/max(vl,1e-5));v*=smoothstep(.93,.972,z);
    vec2 ca=c*r2*.0016;float jt=h(gl_FragCoord.xy+time*61.)-.5;vec3 a=vec3(0.);for(int i=0;i<8;i++){if(i>=taps)break;vec2 o=w+v*((float(i)+.5+jt)/float(taps)-.5);a+=texture2D(t,o).rgb;}a/=float(taps);if(r2>.12){vec3 m=texture2D(t,w).rgb;a.r=max(0.,a.r+texture2D(t,w+ca).r-m.r);a.b=max(0.,a.b+texture2D(t,w-ca).b-m.b);}
    a+=texture2D(b0,w).rgb*.10+texture2D(b1,w).rgb*.10+texture2D(b2,w).rgb*.07+texture2D(b3,w).rgb*.05;
    a*=.95*uExp*(1.-(.30+.22*rush)*pow(min(r2,1.3),1.5));vec3 x=pow(max(tm(a*1.16),0.),vec3(1./2.2));
    // the grade: firmer contrast, quiet colours lifted more than strong ones, cool shadows and golden light
    x=mix(x,x*x*(3.-2.*x),.42);float l=dot(x,vec3(.3,.59,.11)),s=max(x.r,max(x.g,x.b))-min(x.r,min(x.g,x.b));
    x=mix(vec3(l),x,(1.+.55*(1.-smoothstep(.0,.55,s)))*(1.-.85*hurt)*uSat);x+=mix(vec3(-.006,.002,.007),vec3(.020,.006,-.010),smoothstep(.1,.8,l))*(1.-hurt);
    x*=mix(vec3(1.),vec3(.99,1.055,.90),smoothstep(.015,.07,x.g-x.b)*smoothstep(-.035,.01,x.g-x.r)*(1.-hurt)); // grass and moss
    x=max(x,0.);
    x+=(h(gl_FragCoord.xy+fract(time)*719.)-.5)*.028*(1.-.5*l);gl_FragColor=vec4(x*fade,1.);}`,
    { t: { value: null }, tD: { value: null }, b0: { value: null }, b1: { value: null }, b2: { value: null }, b3: { value: null }, re: { value: new T.Matrix4() }, time: { value: 0 }, blur: { value: .5 }, asp: { value: 1 }, fade: { value: 1 }, hurt: { value: 0 }, rush: { value: 0 }, uExp: uni.uExp, uSat: uni.uSat, taps: U.taps });
  const prev = new T.Matrix4(), vp = new T.Matrix4(); let first = true, n = 0;
  return {
    fin, calm: false,
    lights(n) { U.nl.value = n; },
    quality(steps, taps) { U.steps.value = steps; U.taps.value = taps; },
    size(w, h, samples) {
      if (w === W && h === H && samples === N) return; W = w; H = h; N = samples; [main, mist, air, ...blooms].forEach(t => t?.dispose());
      main = hf(w, h, { depthBuffer: true, samples, depthTexture: new T.DepthTexture(w, h, T.FloatType) }); air = hf(w, h); mist = hf(Math.ceil(w / 2), Math.ceil(h / 2));
      blooms = [4, 8, 16, 32].map(k => hf(Math.max(2, w / k | 0), Math.max(2, h / k | 0)));
    },
    render(S, C, dt, time) {
      R.setRenderTarget(main); R.clear(); R.render(S, C);
      vp.multiplyMatrices(C.projectionMatrix, C.matrixWorldInverse);
      U.tC.value = main.texture; U.tD.value = main.depthTexture; U.iP.value.copy(vp).invert(); U.cP.value.copy(C.position); U.j.value = n++ % 64; draw(fog, mist); U.tM.value = mist.texture; draw(comp, air);
      let src = air; blooms.forEach((b, i) => { down.uniforms.t.value = src.texture; down.uniforms.px.value.set(1 / src.width * (i ? 1 : 1.5), 1 / src.height * (i ? 1 : 1.5)); down.uniforms.th.value = i ? 0 : .9; draw(down, b); src = b; });
      const f = fin.uniforms; if (first) { prev.copy(vp); first = false; }
      f.re.value.copy(prev).multiply(U.iP.value); prev.copy(vp); f.t.value = air.texture; f.tD.value = main.depthTexture; blooms.forEach((b, i) => f['b' + i].value = b.texture);
      f.time.value = time % 100; f.asp.value = W / H; f.blur.value = this.calm ? 0 : Math.min(1.2, .5 * (1 / 60) / Math.max(dt, 1 / 240)); draw(fin, null);
    }
  };
}
