import * as T from 'three';
import{GLTFLoader}from'three/addons/loaders/GLTFLoader.js';import{DRACOLoader}from'three/addons/loaders/DRACOLoader.js';import{HDRLoader}from'three/addons/loaders/HDRLoader.js';
import{MeshoptSimplifier as MS}from'./node_modules/meshoptimizer/meshopt_simplifier.js';
const Q=new URLSearchParams(location.search),W=+Q.get('w')||960,H=Math.round(W*9/16),N=+Q.get('n')||6;
const ZM=+Q.get('z')||1,CX=+Q.get('cx')||0,CY=+Q.get('cy')||0;const t0=performance.now(),log=(...a)=>console.log(((performance.now()-t0)/1000).toFixed(1)+'s',...a);
// ---- math
let seed=7;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
const P=new Uint8Array(65536);{let s=99;for(let i=0;i<65536;i++){s=(Math.imul(s,1103515245)+12345)>>>0;P[i]=s>>>16}}
const vh=(x,y)=>P[(Math.imul(x,374761393)+Math.imul(y,668265263)>>>7)&65535]/255;
const ns=(x,y)=>{const a=Math.floor(x),b=Math.floor(y);let u=x-a,v=y-b;u=u*u*u*(u*(u*6-15)+10);v=v*v*v*(v*(v*6-15)+10);const p=vh(a,b),q=vh(a+1,b),r=vh(a,b+1),s=vh(a+1,b+1);return p+(q-p)*u+(r-p)*v+(p-q-r+s)*u*v};
const fbm=(x,y,o)=>{let s=0,a=.5;for(let i=0;i<o;i++){s+=a*(ns(x,y)*2-1);const t=x*1.6+y*1.2+7.3;y=-x*1.2+y*1.6+3.1;x=t;a*=.5}return s};
const ridge=(x,y,o)=>{let s=0,a=.55,p=1;for(let i=0;i<o;i++){let n=1-Math.abs(ns(x,y)*2-1);n*=n;s+=a*n*p;p=Math.min(1,n*1.6);const t=x*1.64+y*1.18+5.7;y=-x*1.18+y*1.64+1.9;x=t;a*=.48}return s};
const ss=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
// ---- road
const X=s=>{const f=Math.max(0,s-230);const far=f<800?.00042*f*f:.00042*640000+.672*(f-800);return -15*(1-Math.cos(s/50))*(1-.45*ss(150,420,s))+far};
const DX=s=>(X(s+.5)-X(s-.5));
const Y=s=>s<1000?66-.052*s-1.2*Math.sin(s/60):Math.max(9,14-.02*(s-1000));
const roadD=(x,z)=>{const s=-z,k=DX(s);return(x-X(s))/Math.sqrt(1+k*k)};
function hgt(x,z){const s=-z,d=roadD(x,z),yr=Y(s);let h;
 if(d<0){const e=Math.max(0,-d-4.7);h=yr-.35*ss(0,1.2,e)*(1-ss(1.6,4,e))+.2*Math.max(0,e-2)*ss(1,14,e);
  const m=ss(26,620,e);h+=m*(150+330*ridge(x*.0017+3.1,z*.0017+8.2,8))+ss(12,90,e)*(fbm(x*.02,z*.02,5)*9)+ss(60,200,e)*ridge(x*.009,z*.009,5)*30*(1-m*.4);
  h+=ss(2,8,e)*fbm(x*.16,z*.16,4)*.7}
 else{const e=Math.max(0,d-4.7),edge=9+9*ns(s*.012+4,1.5)+5*fbm(s*.05,3,3);
  h=yr-.20*e*ss(0,7,e)+ss(1.5,7,e)*fbm(x*.16,z*.16,4)*.6;const t=ss(0,1,(e-edge)/(26+yr*.55));const c=(yr+9);h-=c*t*(1.0)+Math.sin(t*3.14159)*(ridge(x*.045,z*.045,6)*20-7);}
 h-=.1*(1-ss(4.2,5.2,Math.abs(d)));
 // distant headlands
 const g=(cx,cz,rx,rz,a)=>{const u=(x-cx)/rx,v=(z-cz)/rz,q=u*u+v*v;return q>4?0:a*Math.exp(-q*1.7)*(.45+ridge(x*.0014+cx,z*.0014,7))};
 h+=ss(600,1200,s)*(g(1900,-4300,1500,900,430)+g(3600,-6300,1900,900,520));return h}
// ---- renderer
const R=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance'});R.setSize(W,H);R.toneMapping=T.NoToneMapping;R.shadowMap.enabled=true;R.shadowMap.type=T.PCFShadowMap;R.shadowMap.autoUpdate=true;
const S=new T.Scene();
// sky light is sampled as many shadowed directions; env map only supplies reflections
T.ShaderChunk.lights_fragment_maps=T.ShaderChunk.lights_fragment_maps.replace(/iblIrradiance \+= getIBLIrradiance\( geometryNormal \);/,'iblIrradiance += 0.12*getIBLIrradiance( geometryNormal );');
T.ShaderChunk.lights_physical_pars_fragment='float gSpec=1.0;\n'+T.ShaderChunk.lights_physical_pars_fragment.replace(/reflectedLight\.directSpecular \+= irradiance/g,'reflectedLight.directSpecular += gSpec * irradiance');
T.ShaderChunk.lights_fragment_begin=T.ShaderChunk.lights_fragment_begin.replace('#if ( NUM_DIR_LIGHTS > 0 )','gSpec=0.0;\n#if ( NUM_DIR_LIGHTS > 0 )').replace('#if ( NUM_SPOT_LIGHTS > 0 )','gSpec=1.0;\n#if ( NUM_SPOT_LIGHTS > 0 )');
const tl=new T.TextureLoader();const tex=async(n,c)=>{const t=await tl.loadAsync('a/'+n+'.jpg');t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=16;if(c)t.colorSpace=T.SRGBColorSpace;return t};
const names=[['asphalt_02_d',1],['asphalt_02_n'],['asphalt_02_r'],['gravelly_sand_d',1],['gravelly_sand_n'],['aerial_grass_rock_d',1],['rock_face_03_d',1],['rock_face_03_n'],['rocky_trail_d',1]];
const TX={};const[hd]=await Promise.all([new HDRLoader().setDataType(T.FloatType).loadAsync('a/overcast_soil_puresky.hdr'),...names.map(async n=>TX[n[0]]=await tex(...n))]);
log('textures');
const HW=hd.image.width,HH=hd.image.height,HD=hd.image.data;hd.wrapS=T.RepeatWrapping;hd.minFilter=T.LinearFilter;hd.generateMipmaps=false;hd.mapping=T.UVMapping;
// small blurred sky for light sampling / water reflection
const lw=256,lh=128,LD=new Float32Array(lw*lh*4);{const k=HW/lw;for(let y=0;y<lh;y++)for(let x=0;x<lw;x++){let r=0,g=0,b=0;for(let j=0;j<k;j+=4)for(let i=0;i<k;i+=4){const o=((y*k+j)*HW+x*k+i)*4;r+=HD[o];g+=HD[o+1];b+=HD[o+2]}const c=(k/4)*(k/4);LD.set([r/c,g/c,b/c,1],(y*lw+x)*4)}}
const lt=new T.DataTexture(LD,lw,lh,T.RGBAFormat,T.FloatType);lt.wrapS=T.RepeatWrapping;lt.magFilter=lt.minFilter=T.LinearFilter;lt.flipY=hd.flipY;lt.needsUpdate=true;
const flip=hd.flipY;
const SUN=new T.Vector3().setFromSphericalCoords(1,Math.PI/2-.36,Math.PI-.36);// ahead, over the water
const sunAz=Math.atan2(SUN.x,-SUN.z);
const U0=.467; // brightest cloud gap lines up with the sun
const skyG=`uniform sampler2D tS;uniform vec3 uSun;
vec3 sky(vec3 d){float el=asin(clamp(d.y,-1.,1.));float e=max(el,.004);e=e*(1.72-.72*smoothstep(0.,1.5,e));float u=${U0}+(atan(d.x,-d.z)-${sunAz.toFixed(5)})/6.2831853;
 float v=.5+e/3.14159265;vec3 c=texture2D(tS,vec2(u,${flip?'v':'1.-v'})).rgb;
 float l=dot(c,vec3(.3,.6,.1));c=mix(c,vec3(l)*vec3(.86,.98,1.14),.55);c=pow(c/1.4,vec3(1.6))*1.4*.58;
 float m=max(dot(d,uSun),0.);float hz=exp(-max(el,0.)*7.);
 c*=1.+vec3(1.,.82,.58)*(1.5*pow(m,60.)+.85*pow(m,9.)*(.35+.65*hz));
 c+=vec3(.62,.40,.22)*hz*pow(m,5.)*.75;return c;}`;
const uSky={tS:{value:hd},uSun:{value:SUN}},uSkyL={tS:{value:lt},uSun:{value:SUN}};
const domeM=new T.ShaderMaterial({uniforms:uSky,side:T.BackSide,depthWrite:false,vertexShader:'varying vec3 p;void main(){p=position;vec4 q=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=q.xyww;}',fragmentShader:'varying vec3 p;'+skyG+'void main(){gl_FragColor=vec4(sky(normalize(p)),1.);}'});
const dome=new T.Mesh(new T.SphereGeometry(10,64,32),domeM);dome.frustumCulled=false;dome.renderOrder=-10;S.add(dome);
{const e=new T.Scene();const d=new T.Mesh(dome.geometry,new T.ShaderMaterial({uniforms:uSkyL,side:T.BackSide,vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 p;'+skyG+'void main(){vec3 d=normalize(p);vec3 c=sky(d);if(d.y<0.)c=mix(c,vec3(.10,.10,.09),smoothstep(0.,-.12,d.y));gl_FragColor=vec4(c,1.);}'}));e.add(d);S.environment=new T.PMREMGenerator(R).fromScene(e,0,.1,100).texture}
const skyJS=d=>{const el=Math.max(.004,Math.asin(d.y)),e=el*(1.72-.72*ss(0,1.5,el));const u=U0+(Math.atan2(d.x,-d.z)-sunAz)/6.2831853,v=.5+e/Math.PI;const ix=((Math.floor(u*lw)%lw)+lw)%lw,iy=Math.min(lh-1,Math.floor((flip?1-v:1-v)*lh));const o=(iy*lw+ix)*4;let c=[LD[o],LD[o+1],LD[o+2]];const l=c[0]*.3+c[1]*.6+c[2]*.1;const m=Math.max(0,d.dot(SUN)),hz=Math.exp(-el*7);const t=[.86,.98,1.14],w=[1,.82,.58],a=[.62,.4,.22];return c.map((v,i)=>{v=v*.45+l*t[i]*.55;v=Math.pow(v/1.4,1.6)*1.4*.58;v*=1+w[i]*(1.5*m**60+.85*m**9*(.35+.65*hz));return v+a[i]*hz*m**5*.75})};
// tileable noise + cloud mask
const NT=(()=>{const n=512,a=new Uint8Array(n*n*4);const tn=(x,y,p,o)=>{let s=0,A=.5,f=p;for(let i=0;i<o;i++){const X=x*f,Y=y*f,a=Math.floor(X),b=Math.floor(Y);let u=X-a,v=Y-b;u=u*u*(3-2*u);v=v*v*(3-2*v);const m=(i,j)=>vh((i%f)+f*13,(j%f)+f*31);const p=m(a,b),q=m(a+1,b),r=m(a,b+1),t=m(a+1,b+1);s+=A*(p+(q-p)*u+(r-p)*v+(p-q-r+t)*u*v);A*=.5;f*=2}return s};
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)a.set([tn(x/n,y/n,4,6)*255,tn(x/n+.37,y/n+.11,8,5)*255,tn(x/n+.7,y/n+.6,32,4)*255,255],(y*n+x)*4);
 const t=new T.DataTexture(a,n,n);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t})();
const cloudG=`uniform sampler2D tN;float cmask(vec3 p){vec2 q=p.xz+uSun.xz*((1100.-p.y)/uSun.y);float n=texture2D(tN,q/2600.).r;return smoothstep(.505,.62,n);}`;
// ---- terrain
const grids=[];const inside=(x,z,g,m)=>x>g.x0+m&&x<g.x1-m&&z>g.z0+m&&z<g.z1-m;
function grid(x0,x1,z0,z1,st){const nx=Math.round((x1-x0)/st)+1,nz=Math.round((z1-z0)/st)+1,p=new Float32Array(nx*nz*3),n=new Float32Array(nx*nz*3),dd=new Float32Array(nx*nz),h=new Float32Array((nx+2)*(nz+2));
 for(let j=-1;j<=nz;j++)for(let i=-1;i<=nx;i++)h[(j+1)*(nx+2)+i+1]=hgt(x0+i*st,z0+j*st);
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const k=j*nx+i,c=(j+1)*(nx+2)+i+1,x=x0+i*st,z=z0+j*st;let y=h[c];for(const g of grids)if(inside(x,z,g,st*1.5))y-=st*1.6+4;p.set([x,y,z],k*3);const a=h[c-1]-h[c+1],b=h[c-nx-2]-h[c+nx+2],l=Math.hypot(a,2*st,b);n.set([a/l,2*st/l,b/l],k*3);dd[k]=roadD(x,z)}
 const ix=new Uint32Array((nx-1)*(nz-1)*6);let q=0;for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){const a=j*nx+i;ix.set([a,a+nx,a+1,a+1,a+nx,a+nx+1],q);q+=6}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(n,3));g.setAttribute('aD',new T.BufferAttribute(dd,1));g.setIndex(new T.BufferAttribute(ix,1));grids.push({x0,x1,z0,z1});const m=new T.Mesh(g,terM);m.receiveShadow=true;S.add(m);return m}
const uni={tN:{value:NT},uSun:{value:SUN},tG:{value:TX.aerial_grass_rock_d},tK:{value:TX.rock_face_03_d},tKn:{value:TX.rock_face_03_n},tS2:{value:TX.gravelly_sand_d},tT:{value:TX.rocky_trail_d},tSn:{value:TX.gravelly_sand_n}};
const terM=new T.MeshStandardMaterial({roughness:.95});terM.envMapIntensity=.5;
terM.onBeforeCompile=s=>{Object.assign(s.uniforms,uni);s.vertexShader='attribute float aD;varying float vD;varying vec3 vW;varying vec3 vWN;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvD=aD;vW=position;vWN=normal;');
 s.fragmentShader='varying float vD;varying vec3 vW;varying vec3 vWN;uniform vec3 uSun;uniform sampler2D tG,tK,tKn,tS2,tT,tSn;\n'+cloudG+`vec3 sr(vec3 c){return c;}vec3 ds(vec3 c,float k){return mix(c,vec3(dot(c,vec3(.3,.6,.1))),k);}
 vec3 tri(sampler2D t,vec3 p,vec3 w){return texture2D(t,p.zy).rgb*w.x+texture2D(t,p.xz).rgb*w.y+texture2D(t,p.xy).rgb*w.z;}\n`+s.fragmentShader.replace('#include <map_fragment>',`
 vec3 w3=pow(abs(vWN),vec3(5.));w3/=(w3.x+w3.y+w3.z);float vz=length(vViewPosition);float far=smoothstep(60.,500.,vz);
 vec3 mac=texture2D(tN,vW.xz/310.).rgb;vec3 mi=texture2D(tN,vW.xz/37.).rgb;
 vec3 gr=ds(texture2D(tG,vW.xz/9.).rgb,.72)*vec3(1.05,1.,.84);gr=mix(gr,ds(texture2D(tG,vW.zx/47.).rgb,.65)*vec3(1.05,1.,.82),.5);
 gr*=mix(.62,1.25,smoothstep(.3,.7,mac.r*.6+mi.g*.4));gr=mix(gr,gr*vec3(.66,.80,.60),smoothstep(.45,.62,mac.g));gr*=mix(1.15,.9,far);
 vec3 rk=ds(mix(tri(tK,vW/6.,w3),tri(tK,vW/41.,w3),.45),.82)*vec3(.92,.98,1.04)*.8;
 float sl=vWN.y+ (mi.r-.5)*.35+(mac.b-.5)*.1;float rockA=1.-smoothstep(.70,.86,sl);
 vec3 c=mix(gr,rk,rockA);
 float ad=abs(vD);float sh=1.-smoothstep(4.6,6.3,ad+(mi.b-.5)*2.2);vec3 g1=ds(texture2D(tS2,vW.xz/1.1).rgb,.8),g2=ds(texture2D(tT,vW.xz/1.9).rgb,.8);vec3 gv=pow(mix(g1,g2,.6)*3.2,vec3(1.7))*vec3(.135,.137,.137);c=mix(c,gv,sh);
 c*=mix(1.,.45,smoothstep(7.,1.,vW.y));
 c*=mix(1.,.55,(1.-sh)*(1.-far)*(1.-rockA));diffuseColor.rgb=c;`).replace('#include <normal_fragment_maps>',`
 {vec3 a=texture2D(tKn,vW.zy/6.).xyz*2.-1.,b=texture2D(tKn,vW.xz/6.).xyz*2.-1.,d=texture2D(tKn,vW.xy/6.).xyz*2.-1.;vec3 a2=texture2D(tKn,vW.zy/41.).xyz*2.-1.,d2=texture2D(tKn,vW.xy/41.).xyz*2.-1.,b2=texture2D(tKn,vW.xz/41.).xyz*2.-1.;
 vec3 pn=vec3(0.,a.y+a2.y,a.x+a2.x)*w3.x+vec3(b.x+b2.x,0.,-b.y-b2.y)*w3.y+vec3(d.x+d2.x,d.y+d2.y,0.)*w3.z;vec3 gn=texture2D(tSn,vW.xz/1.1).xyz*2.-1.;
 vec3 nn=vWN+pn*mix(.25,1.0,rockA)*(1.-sh)+vec3(gn.x,0.,-gn.y)*sh*1.5;normal=normalize((viewMatrix*vec4(normalize(nn),0.)).xyz);}`).replace('#include <opaque_fragment>',`outgoingLight+=diffuseColor.rgb*vec3(1.,.74,.48)*max(dot(vWN,uSun),0.)*cmask(vW)*1.1*smoothstep(80.,300.,vz);\n#include <opaque_fragment>`)};
grid(-75,62,-215,14,.4);grid(-460,520,-1250,40,2.2);grid(-5200,6800,-9000,60,24);log('terrain');
// ---- road
{const p=[],u=[],n=[],ix=[],K=16,hw=4.05;let r=0;for(let s=-14;s<1300;s+=s<200?.5:2,r++){const k=DX(s),l=Math.hypot(1,k),nx=1/l,nz=k/l;for(let i=0;i<=K;i++){const d=(i/K*2-1)*hw;const cr=.055*(1-(d/hw)**2)-.05*ss(3.7,4.05,Math.abs(d));p.push(X(s)+nx*d,Y(s)+cr,-s+nz*d);u.push(d,s);const q=new T.Vector3(d*.007,1,0).normalize();n.push(q.x,q.y,.052)}if(r)for(let i=0;i<K;i++){const a=(r-1)*(K+1)+i;ix.push(a,a+1,a+K+1,a+1,a+K+2,a+K+1)}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setIndex(ix);
 const m=new T.MeshStandardMaterial({roughness:.8});m.envMapIntensity=.6;m.defines={USE_UV:''};m.onBeforeCompile=s=>{Object.assign(s.uniforms,uni,{tA:{value:TX.asphalt_02_d},tAn:{value:TX.asphalt_02_n},tAr:{value:TX.asphalt_02_r}});s.fragmentShader='uniform sampler2D tA,tAn,tAr,tS2,tN;float rR;vec3 rN;\n'+s.fragmentShader.replace('#include <map_fragment>',`
 vec2 q=vUv;float D=q.x,Z=q.y;vec3 n1=texture2D(tN,q/vec2(9.,23.)).rgb,n2=texture2D(tN,q/2.3).rgb,n3=texture2D(tN,q/61.).rgb;
 float eb=abs(D)+(n2.b-.5)*.55+(n1.g-.5)*.5;if(eb>3.92)discard;
 vec3 a=texture2D(tA,q/3.4+vec2(.13,0.)).rgb;vec3 b=texture2D(tA,vec2(-q.x,q.y)/1.9+.31).rgb;vec3 c=mix(a,b,.35);c=mix(vec3(dot(c,vec3(.333))),c,.35)*vec3(.95,.98,1.03);
 c*=.40;float tr=exp(-pow((abs(abs(D)-1.75)-.78)/.30,2.));c*=1.-.20*tr;c*=mix(.72,1.22,smoothstep(.3,.7,n1.r*.5+n3.g*.5));c*=1.-.28*exp(-pow((abs(D)-1.75)/.28,2.))*n1.g;
 float px=fwidth(D)*.75+.004;float wear=smoothstep(.30,.56,n2.b*.55+n2.g*.3+n1.b*.25+.02);float gr=dot(a,vec3(.333));wear*=smoothstep(.02,.09,gr);
 float yl=(1.-smoothstep(.05-px,.05+px,abs(abs(D)-.13)))*wear;float wl=(1.-smoothstep(.06-px,.06+px,abs(abs(D)-3.4)))*wear;
 c=mix(c,vec3(.46,.29,.065)*(.55+gr*1.4),yl*.86);c=mix(c,vec3(.50,.50,.47)*(.6+gr*1.2),wl*.82);
 float dirt=smoothstep(3.35,3.9,eb)*.8;vec3 dc=texture2D(tS2,q/1.7).rgb;c=mix(c,mix(dc,vec3(dot(dc,vec3(.3,.6,.1))),.8)*vec3(.40,.41,.41),dirt);
 float damp=smoothstep(.47,.60,n1.r*.6+n3.r*.4)*(1.-dirt);c*=1.-.30*damp;
 rR=clamp(texture2D(tAr,q/3.4+vec2(.13,0.)).r*1.0-.16*tr-.30*damp,.34,1.);rN=mix(texture2D(tAn,q/3.4+vec2(.13,0.)).xyz,texture2D(tAn,vec2(-q.x,q.y)/1.9+.31).xyz,.3)*2.-1.;
 diffuseColor.rgb=c;`).replace('#include <opaque_fragment>',`float oc=1.;for(int i=0;i<2;i++){vec3 k=i==0?vec3(-1.85,${(+Q.get('cs')||14).toFixed(1)},2.0):vec3(-1.8,52.,2.1);vec2 e=max(abs(vUv-k.xy)-vec2(.62,k.z-.25),0.);oc*=mix(.07,1.,smoothstep(0.,.62,length(e)));oc*=mix(.72,1.,smoothstep(.3,2.2,length(e)));}outgoingLight*=oc;\n#include <opaque_fragment>`).replace('#include <roughnessmap_fragment>','float roughnessFactor=rR;').replace('#include <normal_fragment_maps>','{vec3 e1=normalize((viewMatrix*vec4(1.,0.,0.,0.)).xyz),e2=normalize((viewMatrix*vec4(0.,0.,-1.,0.)).xyz);normal=normalize(normal+(e1*rN.x+e2*rN.y)*.75);}')};
 const o=new T.Mesh(g,m);o.receiveShadow=true;S.add(o)}
// ---- helpers for scattering
const L=new GLTFLoader(),D=new DRACOLoader();D.setDecoderPath('./node_modules/three/examples/jsm/libs/draco/gltf/');L.setDRACOLoader(D);await MS.ready;
const grey=(m,k,t)=>{m=m.clone();m.envMapIntensity=.6;m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1))),${k.toFixed(2)})*vec3(${t.map(v=>v.toFixed(3))});`)};m.customProgramCacheKey=()=>'g'+k+t;return m};
const load=async(n,tri,k,t)=>{const g=await L.loadAsync(`a/${n}/${n}.gltf`),o=[];g.scene.updateMatrixWorld(true);g.scene.traverse(m=>{if(!m.isMesh)return;const q=m.geometry.clone();if(tri&&q.index.count/3>tri){const pos=new Float32Array(q.attributes.position.array),[ix]=MS.simplify(new Uint32Array(q.index.array),pos,3,tri*3,.2);q.setIndex(new T.BufferAttribute(ix,1))}q.computeBoundingBox();const c=q.boundingBox.getCenter(new T.Vector3());q.translate(-c.x,-q.boundingBox.min.y,-c.z);o.push({g:q,m:grey(m.material,k,t)})});return o};
const O=new T.Object3D();
const pt=(s,d)=>{const k=DX(s),l=Math.hypot(1,k);return[X(s)+d/l,-s+d*k/l]};
function inst(list,items,cast=true){list.forEach((a,i)=>{const I=items.filter((_,j)=>j%list.length==i);if(!I.length)return;const m=new T.InstancedMesh(a.g,a.m,I.length);I.forEach((q,j)=>{O.position.set(...q.p);O.rotation.set(...q.r);O.scale.setScalar(q.s);O.updateMatrix();m.setMatrixAt(j,O.matrix);const v=.45+.8*rnd();m.setColorAt(j,new T.Color(v,v*.99,v*.97))});m.castShadow=cast;m.receiveShadow=true;m.frustumCulled=false;S.add(m)})}
const[peb,pebN,bould,moss,cliff,tuft,bush]=await Promise.all([load('namaqualand_rocks_01',220,.8,[.47,.48,.49]),load('namaqualand_rocks_01',3500,.8,[.62,.64,.66]),load('boulder_01',9000,.85,[.75,.8,.85]),load('rock_moss_set_01',5000,.7,[.8,.82,.84]),load('namaqualand_cliff_02',36000,.85,[.72,.77,.82]),load('grass_medium_02',0,.45,[1.5,1.42,1.2]),load('wild_rooibos_bush',0,.55,[.8,.85,.75])]);log('models');
{const mk=(n,s0,s1,near)=>{const a=[];while(a.length<n){const s=s0+(s1-s0)*rnd()**1.5,side=rnd()<.5?-1:1;let d=3.72+Math.abs((rnd()+rnd()+rnd()-1.5))*1.7;const on=rnd()<.13;if(on)d=1+rnd()*2.7;let sz=(.007+.085*rnd()**9)*(on?.55:1);d*=side;const[x,z]=pt(s,d);const y=Math.abs(d)<3.9?Y(s)+.055*(1-(d/4.05)**2):hgt(x,z);if(near)sz*=1.25;a.push({p:[x,y-sz*.12,z],r:[rnd()*.5,rnd()*6.3,rnd()*.5],s:sz/.11})}return a};
 inst(peb,mk(11000,2.5,70,0));inst(pebN,mk(900,.8,11,1));
 const b=[];for(let i=0;i<46;i++){const s=8+rnd()*150,d=-(7.5+rnd()*32),[x,z]=pt(s,d);const q=.18+.75*rnd()**3;b.push({p:[x,hgt(x,z)-q*.35,z],r:[rnd()*.6,rnd()*6.3,rnd()*.6],s:q})}for(let i=0;i<14;i++){const s=12+rnd()*90,d=8+rnd()*10,[x,z]=pt(s,d);const q=.2+.4*rnd();b.push({p:[x,hgt(x,z)-q*.4,z],r:[rnd(),rnd()*6.3,rnd()],s:q})}inst([...bould,...moss],b);
 const c=[];for(const[s,d,q,r]of[[52,-21,.62,1.2],[70,-24,.8,1.5],[98,-19,.75,1.1],[128,-22,.95,1.5],[165,-20,.9,1.3]]){const[x,z]=pt(s,d);c.push({p:[x,hgt(x,z)-1.6*q,z],r:[0,r,0],s:q})}inst(cliff,c);
 const t=[];for(let i=0;i<1300;i++){const s=1.5+rnd()**1.4*45,d=(rnd()<.5?-1:1)*(4.5+rnd()*2.4),[x,z]=pt(s,d);t.push({p:[x,hgt(x,z)-.02,z],r:[0,rnd()*6.3,0],s:.9+rnd()*1.1})}inst(tuft,t);
 const u=[];for(let i=0;i<150;i++){const s=6+rnd()*110,d=rnd()<.6?-(8+rnd()*34):7+rnd()*13,[x,z]=pt(s,d);u.push({p:[x,hgt(x,z)-.05,z],r:[0,rnd()*6.3,0],s:1.1+rnd()*1.3})}inst(bush,u)}
// ---- long greying grass
const grassM=new T.MeshStandardMaterial({roughness:.85,side:T.DoubleSide});grassM.envMapIntensity=.35;
grassM.onBeforeCompile=s=>{s.uniforms.tN={value:NT};s.vertexShader='attribute vec2 aB;attribute vec3 aR;varying vec2 vB;varying vec3 vR;varying vec2 vG;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvB=aB;vR=aR;vG=(instanceMatrix*vec4(0.,0.,0.,1.)).xz;');
 s.fragmentShader='varying vec2 vB;varying vec3 vR;varying vec2 vG;uniform sampler2D tN;\n'+s.fragmentShader.replace('#include <map_fragment>',`float mg=texture2D(tN,vG/43.).r*.6+texture2D(tN,vG/9.).g*.4;float r=fract(vB.y*7.13+vR.x);
 vec3 dry=mix(vec3(.40,.375,.30),vec3(.52,.49,.41),r),gy=mix(vec3(.30,.31,.28),vec3(.43,.43,.40),r),gn=vec3(.17,.185,.115);
 vec3 c=mix(gy,dry,smoothstep(.38,.62,mg+.25*(vR.y-.5)));c=mix(c,gn,smoothstep(.62,.95,vR.z+.3*(1.-vB.x))*.75);c=mix(c*vec3(.72,.78,.6),c,smoothstep(0.,.5,vB.x));c*=mix(.22,1.05,pow(vB.x,.8))*.50*vec3(1.15,1.,.80);diffuseColor.rgb=c;`)
 .replace('#include <normal_fragment_maps>','normal=normalize(mix(normal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz,.62));')};
function clump(nb,rad,wd,hh){const p=[],n=[],b=[],ix=[],SG=5;for(let i=0;i<nb;i++){const a=rnd()*6.283,r=Math.sqrt(rnd())*rad,x=Math.cos(a)*r,z=Math.sin(a)*r,h=hh*(.5+.6*rnd()),f=rnd()*6.283,ld=rnd()*6.283,ln=h*(.12+.45*rnd()*rnd());const lx=Math.cos(ld)*ln-h*.24,lz=Math.sin(ld)*ln+h*.06,cx=Math.cos(f),cz=Math.sin(f),v0=p.length/3,id=rnd(),head=rnd()<.42;
 for(let j=0;j<=SG;j++){const t=j/SG,o=t*t;let w=wd*(1-t*.8);if(head)w=t<.7?wd*.35:(t<.99?wd*1.25:wd*.3);const px=x+lx*o,pz=z+lz*o,py=h*(t-.18*o*(ln/h));for(const e of[-1,1]){p.push(px+cx*w*e,py,pz+cz*w*e);n.push(-cz,.25,cx);b.push(t,id)}if(j){const q=v0+j*2;ix.push(q-2,q-1,q,q-1,q+1,q)}}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('aB',new T.Float32BufferAttribute(b,2));g.setIndex(ix);return g}
function field(n,s0,s1,nb,rad,wd,hh,pw,cast,dm){const V=3,L0=[];for(let v=0;v<V;v++)L0.push([]);let t=0;while(t<n){const s=s0+(s1-s0)*rnd()**pw,side=rnd()<.55?-1:1;const d=side*(5.0+rnd()*(side<0?dm:15));const[x,z]=pt(s,d);const e=Math.abs(d)-5;t++;const y=hgt(x,z);const ny=hgt(x+.5,z)-y,nz=hgt(x,z+.5)-y;if(Math.hypot(ny,nz)>.55)continue;const den=ns(x*.23,z*.23)*.6+ns(x*.05+9,z*.05)*.4;if(den<.27)continue;const sc=(.55+.75*den+.25*rnd())*(.5+.5*ss(0,2.2,e+rnd()));L0[t%V].push([x,y-.03,z,sc])}
 L0.forEach(a=>{const g=clump(nb,rad,wd,hh),m=new T.InstancedMesh(g,grassM,a.length),r=new Float32Array(a.length*3);a.forEach((q,i)=>{O.position.set(q[0],q[1],q[2]);O.rotation.set((rnd()-.5)*.2,(rnd()-.5)*1.4,(rnd()-.5)*.2);O.scale.setScalar(q[3]);O.updateMatrix();m.setMatrixAt(i,O.matrix);r.set([rnd(),rnd(),rnd()],i*3)});g.setAttribute('aR',new T.InstancedBufferAttribute(r,3));m.castShadow=cast;m.receiveShadow=true;m.frustumCulled=false;S.add(m)})}
field(17000,-3,30,34,.34,.0042,.92,1,true,26);field(17000,26,95,26,.5,.0065,.92,1.1,true,40);field(16000,90,260,16,1.0,.018,.92,1.1,false,60);log('grass');
// ---- guardrail, poles
const zinc=new T.MeshStandardMaterial({color:0x8b9092,metalness:.55,roughness:.55,side:T.DoubleSide});zinc.onBeforeCompile=s=>{s.uniforms.tN={value:NT};s.vertexShader='varying vec3 vW;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');s.fragmentShader='varying vec3 vW;uniform sampler2D tN;\n'+s.fragmentShader.replace('#include <map_fragment>','float zq=texture2D(tN,vec2(vW.z*.35,vW.y*.9)).b,zr=texture2D(tN,vec2(vW.z*.05,vW.y*.35)).g;diffuseColor.rgb*=.62+.6*zq;float ru=smoothstep(.56,.72,zr*.6+zq*.4);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.065,.035),ru*.8);').replace('#include <metalnessmap_fragment>','float metalnessFactor=metalness*(1.-ru);').replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(roughness+.15*zq,.95,ru);')};
{const pr=[[0,.42],[.05,.45],[.075,.49],[.075,.53],[.02,.565],[.02,.6],[.075,.635],[.075,.675],[.05,.71],[0,.74]],p=[],ix=[];let r=0;const K=pr.length;for(let s=7;s<430;s+=.5,r++){for(const[a,b]of pr){const[x,z]=pt(s,4.85-a);p.push(x,Y(s)+b,z)}if(r)for(let i=0;i<K-1;i++){const a=(r-1)*K+i;ix.push(a,a+K,a+1,a+1,a+K,a+K+1)}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();const m=new T.Mesh(g,zinc);m.castShadow=m.receiveShadow=true;S.add(m);
 const I=[];for(let s=7.5;s<430;s+=3.8){const[x,z]=pt(s,4.98);I.push({p:[x,Y(s)+.15,z],r:[(rnd()-.5)*.03,-Math.atan(DX(s)),(rnd()-.5)*.04],s:1})}inst([{g:new T.BoxGeometry(.10,1.2,.16),m:zinc}],I)}
{const wood=new T.MeshStandardMaterial({color:0x4a4038,roughness:.95}),wire=new T.MeshBasicMaterial({color:0x0c0d0e});let prev=null;const I=[],A=[],C=[];for(let s=25;s<460;s+=44){const[x,z]=pt(s,-10.5-2*rnd()),y=hgt(x,z),tl=(rnd()-.5)*.05,yaw=-Math.atan(DX(s));I.push({p:[x,y+4.4,z],r:[0,0,tl],s:1});A.push({p:[x-tl*8.3,y+8.35,z],r:[0,yaw,tl],s:1});const top=[-.95,.0,.95].map(o=>new T.Vector3(x-tl*8.3+Math.cos(yaw)*o,y+8.62,z-Math.sin(yaw)*o));top.forEach(t=>C.push({p:[t.x,t.y-.13,t.z],r:[0,0,0],s:1}));if(prev)top.forEach((q,i)=>{const a=prev[i],m=a.clone().lerp(q,.5);m.y-=1.1;const cv=new T.QuadraticBezierCurve3(a,m,q);S.add(new T.Mesh(new T.TubeGeometry(cv,24,.013,4),wire))});prev=top}
 inst([{g:new T.CylinderGeometry(.11,.16,9,10),m:wood}],I);inst([{g:new T.BoxGeometry(2.2,.11,.09),m:wood}],A);inst([{g:new T.CylinderGeometry(.035,.05,.16,8),m:zinc}],C)}
// ---- cars
const glows=[];const glass=new T.MeshStandardMaterial({color:0x06080a,roughness:.04,metalness:0,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-60});glass.envMapIntensity=.42;
async function car(id,s,d,len,paint,lights,spot){const g=(await L.loadAsync(`a/cars/${id}.glb`)).scene;g.traverse(m=>{if(!m.isMesh)return;m.castShadow=m.receiveShadow=true;const f=q=>{for(const k of['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap','alphaMap'])if(q[k]&&q[k].channel>0&&!m.geometry.attributes['uv'+q[k].channel])q[k].channel=0;if(q.transmission>0||(q.transparent&&q.opacity<.9)||/glass/i.test(q.name)&&!/red|orange/i.test(q.name)&&!/light/i.test(q.name+m.name))return glass;q.envMapIntensity=1;if(paint)paint(q,m);return q};m.material=Array.isArray(m.material)?m.material.map(f):f(m.material)});
 let b=new T.Box3().setFromObject(g);const sc=len/(b.max.z-b.min.z);g.scale.multiplyScalar(sc);b=new T.Box3().setFromObject(g);const c=b.getCenter(new T.Vector3());g.position.set(-c.x,-b.min.y,-c.z);const G=new T.Group();G.add(g);const[x,z]=pt(s,d);G.position.set(x,Y(s)+.045,z);G.rotation.order='YXZ';G.rotation.y=Math.atan2(-DX(s),1);G.rotation.x=-Math.atan(.052);S.add(G);G.updateMatrixWorld(true);
 for(const e of[-1,1]){const p=new T.Vector3(e*lights[0],lights[1],len/2-lights[2]);const bulb=new T.Mesh(new T.SphereGeometry(lights[3],16,10),new T.MeshBasicMaterial({color:new T.Color(1,.90,.74).multiplyScalar(26)}));bulb.scale.set(1.5,.7,.4);bulb.position.copy(p);G.add(bulb);glows.push(G.localToWorld(p.clone().setZ(p.z+.05)));
  if(spot){const l=new T.SpotLight(new T.Color(1,.88,.70),spot,60,.46,1,2);l.position.copy(p).setZ(p.z+.15);l.target.position.set(p.x-.4,-.3,p.z+14);G.add(l,l.target)}}log('car',id,sc.toFixed(2))}
const mode=Q.get('nocar');if(!mode){await car('31525740',+Q.get('cs')||14,-1.85,4.6,q=>{if(/Panel|Basemesh|Pillar/i.test(q.name)&&!/Glass/i.test(q.name)){q.color.multiply(new T.Color(.34,.40,.47));q.roughness=Math.max(.32,q.roughness);q.envMapIntensity=.8}},[.70,.86,.36,.085],20);
await car('b501e06a',52,-1.8,4.95,(q,m)=>{const c=q.color;if(!q.map&&Math.min(c.r,c.g,c.b)>.6&&q.metalness<.6){c.setRGB(.02,.022,.025);q.roughness=.1;q.envMapIntensity=.4;q.emissive?.setRGB(0,0,0)}},[.72,.68,.40,.075],20)}
// ---- ocean
{const n=512,x0=-300,z0=-2700,sz=2800,a=new Float32Array(n*n);for(let j=0;j<n;j++)for(let i=0;i<n;i++)a[j*n+i]=hgt(x0+i/n*sz,z0+j/n*sz);const ft=new T.DataTexture(a,n,n,T.RedFormat,T.FloatType);ft.magFilter=ft.minFilter=T.LinearFilter;ft.needsUpdate=true;
 const m=new T.ShaderMaterial({uniforms:{...uSkyL,tN:{value:NT},tF:{value:ft}},vertexShader:'varying vec3 w;void main(){w=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 w;uniform sampler2D tF;'+skyG+cloudG+`
 float wv(vec2 p){return texture2D(tN,p/190.).r*3.2+texture2D(tN,p.yx/71.+.3).g*1.5+texture2D(tN,p/23.).r*.55+texture2D(tN,p.yx/8.).g*.17;}
 void main(){vec3 V=w-cameraPosition;float z=length(V);V/=z;float e=max(.35,z*.0016);float h=wv(w.xz),hx=wv(w.xz+vec2(e,0.)),hz=wv(w.xz+vec2(0.,e));float f=1./(1.+z*.00035);vec3 N=normalize(vec3((h-hx)/e*f,1.,(h-hz)/e*f));
 vec3 r=reflect(V,N);r.y=abs(r.y)+.05;r=normalize(r);float F=.02+.98*pow(1.-max(dot(-V,N),0.),5.);F=min(F,.72);vec3 c=mix(vec3(.018,.040,.046),sky(r)*.86,F);
 float cm=cmask(w);float sp=pow(max(dot(r,uSun),0.),90.);c+=vec3(1.,.74,.46)*sp*(.25+2.6*cm)*1.3;c+=vec3(.05,.045,.035)*cm;
 float b=texture2D(tF,(w.xz-vec2(-300.,-2700.))/2800.).r;float k=texture2D(tN,w.xz/60.).g,k2=texture2D(tN,w.xz/17.).r;float fo=smoothstep(-9.5,-1.,b+(k-.5)*9.)*smoothstep(.35,.62,k2+smoothstep(-5.,0.,b)*.25);if(w.x<-290.||w.z<-2690.||w.x>2490.)fo=0.;
 float cap=smoothstep(.66,.74,k*.55+k2*.45)*.5*smoothstep(3000.,300.,z);c=mix(c,vec3(.52,.55,.57),clamp(fo*.85+cap,0.,.9));gl_FragColor=vec4(c,1.);}`});
 const g=new T.PlaneGeometry(40000,40000).rotateX(-Math.PI/2).translate(0,0,-12000);S.add(new T.Mesh(g,m))}
log('scene built');
// ---- light + camera + accumulation
const DL=new T.DirectionalLight(0xffffff,1);DL.castShadow=true;DL.shadow.mapSize.set(4096,4096);Object.assign(DL.shadow.camera,{left:-52,right:52,top:52,bottom:-52,near:1,far:300});DL.shadow.bias=-.0004;DL.shadow.normalBias=.025;DL.shadow.radius=1.5;S.add(DL,DL.target);
const hemi=new T.HemisphereLight(new T.Color(.10,.105,.11),new T.Color(.07,.065,.055),1);S.add(hemi);
const cam=new T.PerspectiveCamera(+Q.get('fov')||54,W/H,.08,30000);const cs=0,cd=+Q.get('cd')||1.75;{const[x,z]=pt(cs,cd);cam.position.set(x,Y(cs)+(+Q.get('ch')||1.5),z)}const yaw=+Q.get('yaw')||.06,pit=+Q.get('pit')||-.045;cam.rotation.set(pit,-yaw,+Q.get('roll')||-.018,'YXZ');const cp=cam.position.clone();
const rt=new T.WebGLRenderTarget(W,H,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(W,H,T.FloatType)}),ac=new T.WebGLRenderTarget(W,H,{type:T.FloatType,depthBuffer:false});
const uP={...uSkyL,tN:{value:NT},tC:{value:rt.texture},tD:{value:rt.depthTexture},iP:{value:new T.Matrix4()},cP:{value:cam.position},j:{value:0},inv:{value:1/N},gl:{value:glows}};
const pm=new T.ShaderMaterial({uniforms:uP,depthTest:false,depthWrite:false,transparent:true,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 u;uniform sampler2D tC,tD;uniform mat4 iP;uniform vec3 cP;uniform float j,inv;'+(glows.length?`uniform vec3 gl[${glows.length}];`:'')+skyG+cloudG+`
 void main(){vec3 c=min(texture2D(tC,u).rgb,vec3(40.));float z=texture2D(tD,u).r;vec4 q=iP*vec4(u*2.-1.,z*2.-1.,1.);vec3 p=q.xyz/q.w;vec3 d=p-cP;float L=length(d);d/=L;bool sk=z>.9999999;if(sk)L=9000.;L=min(L,9000.);
 float jt=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+j*.61803);
 float Tr=1.;vec3 I=vec3(0.);float m=max(dot(d,uSun),0.);float ph=.12+.85*pow(m,6.)+1.3*pow(m,30.);
 vec3 fc=mix(vec3(.33,.385,.45),vec3(.60,.52,.44),pow(m,4.)*.8)*.80;
 vec3 sx=normalize(cross(uSun,vec3(0.,1.,0.))),sy=cross(sx,uSun);vec2 sp=vec2(dot(d,sx),dot(d,sy));float an=atan(sp.x,dot(d,-sy)*sign(dot(vec3(0.,1.,0.),sy)));
 float sh=textureLod(tN,vec2(an*.36+.62,.37),4.).r*.6+textureLod(tN,vec2(an*.75+.15,.71),3.5).g*.4;sh=smoothstep(.43,.60,sh);sh=mix(.48,1.42,sh);sh=mix(1.,sh,smoothstep(.02,.12,length(sp))*smoothstep(1.1,.35,length(sp)));float a=0.;const float K=34.;
 for(float i=0.;i<K;i++){float t0=L*pow(i/K,2.4),t1=L*pow((i+1.)/K,2.4),ds=t1-t0;vec3 x=cP+d*mix(t0,t1,jt);
  float mist=texture2D(tN,x.xz/1700.+x.y/900.).g*.6+texture2D(tN,x.xz/430.+vec2(0.,x.y/260.)).r*.4;mist=smoothstep(.34,.66,mist);
  float y=max(x.y,0.);float den=.00017*exp(-y/420.)+.00062*exp(-y/60.)*mist*smoothstep(25.,420.,length(x-cP))+.0011*exp(-pow((y-215.)/90.,2.))*mist*smoothstep(250.,900.,length(x-cP));if(sk)den*=.38*smoothstep(9000.,1500.,t0);
  float o=1.-exp(-den*ds);vec3 s=fc+vec3(1.,.76,.50)*ph*mix(cmask(x),.42,.55)*sh*1.9;I+=Tr*o*s;Tr*=1.-o;}
 c=c*Tr+I;
 ${glows.map((_,i)=>`{vec3 g=gl[${i}]-cP;float l=length(g);if(l<L+3.){float a=acos(clamp(dot(g/l,d),-1.,1.));c+=vec3(1.,.84,.62)*(.00013/(a*a+.00005)+.0016/(a+.02))*.75;}}`).join('')}
 gl_FragColor=vec4(c*inv,1.);}`});
const ps=new T.Scene();ps.add(new T.Mesh(new T.PlaneGeometry(2,2),pm));const pc=new T.OrthographicCamera(-1,1,1,-1,0,1);R.autoClear=false;
const hal=(i,b)=>{let f=1,r=0;while(i){f/=b;r+=f*(i%b);i=Math.floor(i/b)}return r};
R.setRenderTarget(ac);R.setClearColor(0,0);R.clear();
const cen=new T.Vector3(-3,Y(26),-26);const speed=.018;
for(let i=0;i<N;i++){const y=.10+.90*hal(i+1,2),a=6.2831853*hal(i+1,3),r=Math.sqrt(1-y*y),d=new T.Vector3(r*Math.cos(a),y,r*Math.sin(a));const c=skyJS(d);DL.color.setRGB(...c);DL.intensity=5.65;DL.position.copy(cen).addScaledVector(d,150);DL.target.position.copy(cen);DL.target.updateMatrixWorld();
 cam.setViewOffset(W*ZM,H*ZM,CX*W*ZM+hal(i+1,5)-.5,CY*H*ZM+hal(i+1,7)-.5,W,H);cam.position.copy(cp);cam.position.z-=speed*((i+.5)/N-.5);cam.updateMatrixWorld();cam.updateProjectionMatrix();uP.iP.value.copy(cam.matrixWorld).multiply(cam.projectionMatrixInverse);uP.j.value=i;
 R.setRenderTarget(rt);R.setClearColor(0,1);R.clear();R.render(S,cam);R.setRenderTarget(ac);R.render(ps,pc);if(i%6==0||i==N-1){const q=new Float32Array(4);R.readRenderTargetPixels(ac,0,0,1,1,q);log('sample',i+1,'/',N,'tris',R.info.render.triangles)}}
const px=new Float32Array(W*H*4);R.readRenderTargetPixels(ac,0,0,W,H,px);const by=new Uint8Array(px.buffer);let st='';const ck=[];for(let i=0;i<by.length;i+=24573){ck.push(btoa(String.fromCharCode.apply(null,by.subarray(i,i+24573))))}window.chunks=ck;window.png='x,'+'';window.info=[W,H];window.done=1;
