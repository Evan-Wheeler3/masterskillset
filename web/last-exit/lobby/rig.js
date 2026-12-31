// Characters: one ink shader, four models, forty moves, and everything that poses them.
'use strict';
const {THREE:T,GLTFLoader,VRMLoaderPlugin,VRMUtils}=L;
// ---- one light rig shared by every inked surface ----
const U={key:{value:new T.Vector3(.4,.8,.6).normalize()},keyC:{value:new T.Color(.80,.95,.85)},back:{value:new T.Vector3(-.5,.6,-.8).normalize()},rimC:{value:new T.Color(.62,1.0,.76)},flash:{value:new T.Color(0,0,0)},flashP:{value:new T.Vector3()},time:{value:0},codeMix:{value:0},waveP:{value:new T.Vector3()},waveR:{value:99},lift:{value:0},edge:{value:new T.Color(0,0,0)},glyph:{value:null}};
const VS=`#include <common>
#include <skinning_pars_vertex>
#include <morphtarget_pars_vertex>
uniform float ext,sleeve,faceK;uniform vec3 headC;varying vec2 vUv;varying vec3 vN,vW,vB,vV;
void main(){vUv=uv;vB=position;
#include <beginnormal_vertex>
 if(faceK>0.)objectNormal=normalize(mix(objectNormal,normalize((position-headC)*vec3(1.,.55,1.)),faceK));
#include <morphinstance_vertex>
#include <morphnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <begin_vertex>
#include <morphtarget_vertex>
 float ax=abs(position.x);if(sleeve>.5&&ax>.2&&ax<.655)transformed+=normal*.011;
#include <skinning_vertex>
 vec3 n=normalize(mat3(modelMatrix)*objectNormal);vec4 w=modelMatrix*vec4(transformed,1.);
 if(ext>0.){float d=length(cameraPosition-w.xyz);w.xyz+=n*ext*clamp(d*.42,.16,2.6);}
 vW=w.xyz;vN=n;vV=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}`;
const FS=`uniform sampler2D map;uniform float cut,ext,kind,flat_,opac,codeMix,time;uniform vec3 tint,shade,key,keyC,back,rimC,flash,flashP;uniform sampler2D glyph;uniform vec3 waveP;uniform float own,hurt,free;uniform vec3 edge;uniform float waveR,lift;varying vec2 vUv;varying vec3 vN,vW,vB,vV;
float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
void main(){vec4 t=texture2D(map,vUv);if(t.a<cut)discard;vec3 c=t.rgb*tint;vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;
 float ax=abs(vB.x);float dark=0.,kd=kind,burnE=0.;
 if(free>0.&&kind>1.5&&kind<6.5){vec3 q=vB*9.;float n=.5+.25*(sin(q.x*3.1+q.z*2.)*sin(q.y*2.3+q.x)+sin(q.y*7.1+q.z*5.)*.6)+.5*(vB.y-.9);float e=free*1.7-.35;if(n<e){kd=0.;c*=1.12;}burnE=smoothstep(.16,.0,abs(n-e))*step(.01,free)*step(free,.99);}
 if(kd>.5&&kd<1.5){float l=lum(t.rgb);c=mix(vec3(.004,.008,.012),vec3(.05,.11,.13),smoothstep(.55,1.,l));} // black hair keeps its painted highlights
 if(kd>1.5&&kd<2.5){c=pow(t.rgb,vec3(1.5))*vec3(.42,.5,.48);dark=1.;} // coat
 if(kd>2.5&&kd<3.5){float mx=max(t.r,max(t.g,t.b)),mn=min(t.r,min(t.g,t.b));vec3 suit=vec3(.018,.026,.027);c=(lum(t.rgb)>.4&&mx-mn<.35&&ax<.105)?vec3(.62,.7,.64):suit;if(mx-mn>.35)c=vec3(.003);dark=1.;} // agent's jacket, shirt and tie
 if(kd>3.5&&kd<4.5){if(ax>.2&&ax<.63){c=vec3(.018,.026,.027);dark=1.;}else if(ax>.63&&ax<.655)c=vec3(.62,.7,.64);} // arms get sleeves and cuffs
 if(kd>4.5&&kd<5.5){c=vec3(.75,.04,.02)*(.6+lum(t.rgb));}
 if(kd>5.5&&kd<6.5){c=vec3(.004);dark=1.;}
 if(kd>7.5&&kd<8.5){float l=lum(t.rgb);c=mix(vec3(.10,.13,.13),vec3(.62,.70,.68),smoothstep(.12,.75,l));} // silver hair
 if(kd>8.5&&kd<9.5){c=t.rgb*vec3(.5,.62,.6);}
 if(kd>6.5&&kd<7.5)c=vec3(.01,.012,.014); // red streak
 if(kd>9.5&&kd<10.5){float l=lum(t.rgb);c=mix(vec3(.30,.17,.05),vec3(.98,.80,.42),smoothstep(.10,.80,l));} // blonde
 if(kd>10.5&&kd<11.5){c=pow(t.rgb,vec3(1.2))*vec3(2.6,.32,.26)+vec3(.20,.012,.012);} // the red coat
 if(kd>11.5&&kd<12.5){float l=lum(t.rgb);c=mix(vec3(.05,.025,.012),vec3(.34,.20,.11),smoothstep(.3,.95,l));} // brown
 if(ext>0.){gl_FragColor=vec4(mix(edge,vec3(.05,.9,.3),codeMix),1.);return;}
 float d=dot(N,key),lit=smoothstep(-.02,.02,d-.10);
 vec3 o=mix(c*shade,c*keyC,mix(lit,1.,flat_));
 float f=1.-max(dot(N,vV),0.);float r=smoothstep(.02,.10,dot(N,back)-.12)*smoothstep(.42,.48,f)*(1.-flat_);o+=rimC*r*(dark>.5||kd>.5?.6:.34);
 if(dark>.5){float s=smoothstep(.0,.03,dot(N,normalize(key+vV))-.93);o+=vec3(.05,.085,.075)*s*lit;}
 vec3 q=flashP-vW;float fl=smoothstep(.0,.05,dot(N,normalize(q))-.15)/(1.+dot(q,q)*.7);o+=flash*fl*(c+.05)*(1.-flat_*.7);
 if(codeMix>0.||own>0.){vec2 g=vec2(vW.x*7.+vW.z*7.,vW.y*7.+floor(vW.x*7.+vW.z*7.)*3.7);vec2 cell=floor(g);float h=fract(sin(dot(cell,vec2(12.98,78.2)))*43758.5);float gch=texture2D(glyph,(fract(g)+vec2(floor(h*8.),floor(fract(h*17.)*8.)))/8.).r;float fall=fract(vW.y*.35+time*.5+fract(sin(cell.x*91.7)*437.)*4.);vec3 cc=vec3(.02,.10,.045)*(.4+lit)+vec3(.12,1.,.38)*gch*(.12+pow(fall,3.)*1.1)*(.35+lit*.8)+vec3(.3,1.,.5)*smoothstep(.55,.8,f)*.8;float wd=distance(vW,waveP);o=mix(o,cc,max(own,codeMix*(1.-smoothstep(waveR-.12,waveR,wd))));o+=vec3(.5,1.,.65)*codeMix*smoothstep(waveR-.5,waveR-.05,wd)*(1.-step(waveR,wd));}
 if(ext<=0.)o+=lift*vec3(.022,.060,.050)*(.55+.9*step(.05,dot(N,normalize(vec3(.1,.6,.8)))))*(1.-codeMix)*(1.-smoothstep(.0,.3,lum(o)));
 o=mix(o,vec3(1.6,.75,.2),burnE);o=mix(o,vec3(.75,1.,.86),hurt);
 gl_FragColor=vec4(o,opac*(cut<0.?t.a:1.));}`;
const white=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1);white.needsUpdate=true;
function ink(o={}){return new T.ShaderMaterial({vertexShader:VS,fragmentShader:FS,uniforms:{map:{value:o.map||white},cut:{value:o.cut??.5},ext:{value:o.ext||0},kind:{value:o.kind||0},flat_:{value:o.flat||0},opac:{value:o.opac??1},tint:{value:new T.Color(...(o.tint||[1,1,1]))},shade:{value:new T.Color(...(o.shade||[.05,.085,.08]))},sleeve:{value:o.sleeve||0},faceK:{value:o.faceK||0},headC:{value:o.headC||new T.Vector3()},own:o.own||{value:0},hurt:o.hurt||{value:0},free:o.free||{value:0},...U},side:o.ext?T.BackSide:o.side??T.DoubleSide,transparent:!!o.trans,depthWrite:o.dw??true});}
// every copy of a model shares one set of textures and shapes
const loader=new GLTFLoader();loader.register(p=>new VRMLoaderPlugin(p));const SHARED={};
async function person(file,role,only){const AG=role==='agent'||role==='brown'||role==='boss';const buf=await asset(file),g=await new Promise((ok,no)=>loader.parse(buf.slice(0),'',ok,no)),v=g.userData.vrm;VRMUtils.rotateVRM0(v);const root=v.scene,meshes=[],own={value:0},hurt={value:0},free={value:0};root.traverse(o=>{o.frustumCulled=false;if(o.isMesh)meshes.push(o);});
 const first=SHARED[file]=SHARED[file]||{geo:[],map:[]};const hc=v.humanoid.getRawBoneNode('head').getWorldPosition(new T.Vector3());
 meshes.forEach((o,i)=>{const src=Array.isArray(o.material)?o.material[0]:o.material,n=src.name||'';let map=src.map||white;if(first.geo[i]){o.geometry.dispose();o.geometry=first.geo[i];if(map!==white)map.dispose();map=first.map[i];}else{first.geo[i]=o.geometry;first.map[i]=map;}
  if(only&&!only.test(n)){o.visible=false;return;}if(map!==white)map.colorSpace=T.NoColorSpace;const skin=/SKIN/.test(n),hair=/HAIR/i.test(n),cloth=/CLOTH/.test(n),eye=/EYE|FACE/.test(n)&&!skin;let k={map,cut:.5,shade:[.05,.08,.075],own,hurt,free};
  if(hair)k.kind=role==='boss'?8:role==='juno'?10:role==='brown'||role==='civ'?12:1;else if(cloth)k.kind=AG?(/Tops/.test(n)?3:/Accessory/.test(n)?6:2):role==='desk'?9:role==='civ'?0:role==='junocoat'?11:2;else if(skin){k.shade=[.20,.165,.165];k.tint=[.86,.79,.78];if(/Face/.test(n)){k.faceK=.82;k.headC=new T.Vector3(hc.x,hc.y+.055,-hc.z);}if(role==='coat'||role==='junocoat')k.tint=[.88,.72,.66];if(AG&&/Body/.test(n)){k.kind=4;k.sleeve=1;}}
  if(eye){k.flat=.85;k.trans=true;k.cut=-1;k.dw=/White|Mouth/.test(n);k.shade=[.5,.5,.5];if(/Eyelash|Brow|Eyeline/.test(n))k.kind=7;}
  o.userData.n=n;o.material=ink(k);if(eye)o.renderOrder=/White/.test(n)?1:/Iris/.test(n)?2:/Highlight/.test(n)?3:4;
  if(!eye){const e=new (o.isSkinnedMesh?T.SkinnedMesh:T.Mesh)(o.geometry,ink({...k,ext:hair?.0042:/Face/.test(n)?.0032:.0046}));if(o.isSkinnedMesh)e.bind(o.skeleton,o.bindMatrix);if(o.morphTargetInfluences)e.morphTargetInfluences=o.morphTargetInfluences;e.frustumCulled=false;o.parent.add(e);e.position.copy(o.position);e.quaternion.copy(o.quaternion);}});
 return{v,root,role,h:v.humanoid,meshes,own,hurt,free};}

// ---- moves: 40 clips, stored as how far each bone has turned from a T-pose, so they fit any character ----
const MV={};let ORDER=[],BI={},NB=0;
async function moves(){const b=await asset('moves.bin'),n=new DataView(b).getUint32(0,true),j=JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,n)));const d=new Int16Array(b.slice(4+n));ORDER=j.bones;NB=ORDER.length;ORDER.forEach((k,i)=>BI[k]=i);const st=NB*4+3;let o=0;for(const [name,dur,F,loop,sp] of j.clips){const a=new Float32Array(st*F);for(let i=0;i<a.length;i++)a[i]=i%st>=NB*4?d[o+i]/8000:d[o+i]/32767;o+=a.length;MV[name]={a,dur,F,loop,sp,st};}}
const PN=()=>NB*4+3;
// quaternion blend along the short way round
function qmix(o,oi,a,ai,b,bi,k){const s=a[ai]*b[bi]+a[ai+1]*b[bi+1]+a[ai+2]*b[bi+2]+a[ai+3]*b[bi+3]<0?-k:k,q=1-k;let x=a[ai]*q+b[bi]*s,y=a[ai+1]*q+b[bi+1]*s,z=a[ai+2]*q+b[bi+2]*s,w=a[ai+3]*q+b[bi+3]*s;const l=1/Math.sqrt(x*x+y*y+z*z+w*w||1);o[oi]=x*l;o[oi+1]=y*l;o[oi+2]=z*l;o[oi+3]=w*l;}
function pose(name,t,loop){const m=MV[name];if(!m)throw Error('no move '+name);const P=new Float32Array(PN());if(loop??m.loop)t=((t%m.dur)+m.dur)%m.dur;const f=Math.min(Math.max(t/m.dur,0),1)*(m.F-1),i=Math.min(m.F-2,Math.floor(f)),k=f-i,A=i*m.st,B=A+m.st;for(let b=0;b<NB;b++)qmix(P,b*4,m.a,A+b*4,m.a,B+b*4,k);for(let c=0;c<3;c++)P[NB*4+c]=m.a[A+NB*4+c]*(1-k)+m.a[B+NB*4+c]*k;return P;}
const MK={};const mask=re=>MK[re]||(MK[re]=ORDER.map(b=>re.test(b)));
function mixP(a,b,k,only){if(k<=0)return a.slice();const P=new Float32Array(a.length),m=only&&mask(only);for(let i=0;i<NB;i++)if(!m||m[i])qmix(P,i*4,a,i*4,b,i*4,Math.min(1,k));else for(let c=0;c<4;c++)P[i*4+c]=a[i*4+c];for(let c=0;c<3;c++)P[NB*4+c]=m?a[NB*4+c]:a[NB*4+c]*(1-k)+b[NB*4+c]*k;return P;}
const _q1=new T.Quaternion(),_q2=new T.Quaternion(),_e1=new T.Euler();
const setQ=(P,b,q)=>{const i=BI[b]*4;P[i]=q.x;P[i+1]=q.y;P[i+2]=q.z;P[i+3]=q.w;},getQ=(P,b)=>{const i=BI[b]*4;return new T.Quaternion(P[i],P[i+1],P[i+2],P[i+3]);};
const RE={};function rot(P,b,x,y,z){_q1.setFromEuler(_e1.set(x,y,z));const re=typeof b==='string'?(RE[b]=RE[b]||new RegExp('^'+b+'$')):b,m=mask(re);for(let i=0;i<NB;i++)if(m[i]){_q2.set(P[i*4],P[i*4+1],P[i*4+2],P[i*4+3]).premultiply(_q1);P[i*4]=_q2.x;P[i*4+1]=_q2.y;P[i*4+2]=_q2.z;P[i*4+3]=_q2.w;}return P;}
function apply(p,P){p.P=P;const h=p.h;if(!p.nb){p.nb=ORDER.map(b=>h.getNormalizedBoneNode(b));p.par=p.nb.map(n=>{let o=n&&n.parent;while(o){const i=p.nb.indexOf(o);if(i>=0)return i;o=o.parent;}return -1;});p.hipY=p.nb[BI.hips].position.y;}
 for(let i=0;i<NB;i++){const n=p.nb[i];if(!n)continue;_q1.set(-P[i*4],P[i*4+1],-P[i*4+2],P[i*4+3]);const a=p.par[i];if(a>=0){_q2.set(P[a*4],-P[a*4+1],P[a*4+2],P[a*4+3]);_q1.premultiply(_q2);}n.quaternion.copy(_q1);}
 p.nb[BI.hips].position.set(-P[NB*4]*p.hipY,P[NB*4+1]*p.hipY,-P[NB*4+2]*p.hipY);}
// ---- sunglasses, fitted to each face by measuring it ----
function glasses(p){const h=(p.face||p).h,head=h.getRawBoneNode('head'),L_=h.getRawBoneNode('leftEye'),R_=h.getRawBoneNode('rightEye');p.root.updateMatrixWorld(true);const a=L_.getWorldPosition(new T.Vector3()),b=R_.getWorldPosition(new T.Vector3()),m=a.clone().add(b).multiplyScalar(.5),dummy=0;let half=Math.abs(a.x-b.x)/2,fz=-9;{const q=new T.Vector3();let x0=9,x1=-9,y0=9,y1=-9;for(const o of (p.face||p).meshes)if(/EyeIris/.test(o.userData.n||'')){const P=o.geometry.attributes.position,I=o.geometry.index;for(let i=0;i<I.count;i++){const k=I.getX(i);q.fromBufferAttribute(P,k);o.isSkinnedMesh&&o.applyBoneTransform(k,q);o.localToWorld(q);if(q.x>m.x){x0=Math.min(x0,q.x);x1=Math.max(x1,q.x);y0=Math.min(y0,q.y);y1=Math.max(y1,q.y);}}}half=(x0+x1)/2-m.x;m.y=(y0+y1)/2;}{const q=new T.Vector3();for(const o of (p.face||p).meshes)if(/FaceBrow|Eyelash|_Face_/.test(o.userData.n||'')){const P=o.geometry.attributes.position,I=o.geometry.index;for(let i=0;i<I.count;i++){const k=I.getX(i);q.fromBufferAttribute(P,k);o.isSkinnedMesh&&o.applyBoneTransform(k,q);o.localToWorld(q);if(Math.abs(q.y-m.y)<.02&&Math.abs(q.x-m.x)<half*2)fz=Math.max(fz,q.z);}}}p.fz=[m.toArray(),fz,half];const G=new T.Group();const mt=new T.ShaderMaterial({uniforms:{...U},vertexShader:'varying vec3 n,v;varying vec2 p;void main(){vec4 w=modelMatrix*vec4(position,1.);n=normalize(mat3(modelMatrix)*normal);v=normalize(cameraPosition-w.xyz);p=position.xy;gl_Position=projectionMatrix*viewMatrix*w;}',fragmentShader:'uniform vec3 rimC;uniform float codeMix;varying vec3 n,v;varying vec2 p;void main(){vec3 r=reflect(-v,normalize(n));float s=smoothstep(.0,.01,r.y*.9+r.x*.8-.42)*(1.-smoothstep(.0,.01,r.y*.9+r.x*.8-.62));float s2=smoothstep(.0,.01,r.y*.9+r.x*.8-.70)*(1.-smoothstep(.0,.01,r.y*.9+r.x*.8-.75));gl_FragColor=vec4(vec3(.002,.006,.006)+mix(rimC*.75,vec3(.8,1.,.85),codeMix)*(s+s2),1.);}',side:T.DoubleSide});
 const lens=sx=>{const w=half*.98,hh=half*.50,s=new T.Shape();s.moveTo(-w*.95,hh*.72);s.quadraticCurveTo(0,hh*1.05,w*.98,hh*.80);s.quadraticCurveTo(w*1.05,-hh*.2,w*.55,-hh*.95);s.quadraticCurveTo(0,-hh*1.2,-w*.62,-hh*.85);s.quadraticCurveTo(-w*1.02,-hh*.2,-w*.95,hh*.72);const g=new T.ShapeGeometry(s,14),po=g.attributes.position;for(let i=0;i<po.count;i++){const x=po.getX(i)*1;po.setX(i,x*sx);po.setZ(i,-Math.pow((x+w)/(2*w),2)*half*.42-Math.pow(po.getY(i)/hh,2)*.003);}g.computeVertexNormals();if(sx<0){const n=g.attributes.normal;for(let i=0;i<n.count;i++)n.setXYZ(i,-n.getX(i),-n.getY(i),-n.getZ(i));}const me=new T.Mesh(g,mt);me.position.x=sx*half*1.10;return me;};G.add(lens(1),lens(-1));const fr=new T.MeshBasicMaterial({color:0x000000});const bar=(x0,y0,z0,x1,y1,z1,r)=>{const A=new T.Vector3(x0,y0,z0),B=new T.Vector3(x1,y1,z1),c=new T.Mesh(new T.CylinderGeometry(r,r,A.distanceTo(B),6),fr);c.position.copy(A).lerp(B,.5);c.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),B.clone().sub(A).normalize());G.add(c);};bar(-half*.2,half*.3,.001,half*.2,half*.3,.001,.0016);for(const s of [1,-1])bar(s*half*2.1,half*.34,-half*.42,s*half*2.25,half*.22,-half*3.0,.002);
 G.position.set(m.x,m.y+(p.gy??-.002),fz+.004);p.root.updateMatrixWorld(true);const W0=G.position.clone();head.attach(G);G.updateMatrixWorld(true);p.gl=G;return G;}

const V3=(x,y,z)=>new T.Vector3(x,y,z),X=V3(1,0,0),NX=V3(-1,0,0),YY=V3(0,1,0);
let gunSrc;function guns(){gunSrc=new L.OBJLoader().parse(new TextDecoder().decode(ASSETS['gun.obj']));}
function gun(p,side){const o=gunSrc.clone(true),b=new T.Box3().setFromObject(o),s=b.getSize(V3(0,0,0)),G=new T.Group(),k=.235/Math.max(s.x,s.z),inner=new T.Group();o.position.sub(b.getCenter(V3(0,0,0)));inner.add(o);inner.scale.setScalar(k);if(s.x>s.z)inner.rotation.y=-Math.PI/2;G.add(inner);const ms=[];G.traverse(m=>m.isMesh&&ms.push(m));for(const m of ms){m.material=gun.m1=gun.m1||ink({tint:[.05,.065,.065]});const e=new T.Mesh(m.geometry,gun.m2=gun.m2||ink({ext:.003}));m.parent.add(e);e.position.copy(m.position);e.quaternion.copy(m.quaternion);e.scale.copy(m.scale);m.frustumCulled=e.frustumCulled=false;}p['gun'+side]=G;p['muz'+side]=V3(0,0,0);scene.add(G);return G;}
const _ha=V3(0,0,0),_hb=V3(0,0,0),_hf=V3(0,0,0);
// keep the pistol in the hand. dir with k<1 blends from where the forearm points
function hold(p,side,dir,k=1){const G=p['gun'+side];if(!G||!G.visible)return;p.h.getRawBoneNode(side+'Hand').getWorldPosition(_ha);p.h.getRawBoneNode(side+'MiddleProximal').getWorldPosition(_hb);p.h.getRawBoneNode(side+'LowerArm').getWorldPosition(_hf);_hf.subVectors(_ha,_hf).normalize();if(dir)_hf.lerp(dir,k).normalize();G.position.copy(_ha.lerp(_hb,.8)).addScaledVector(_hf,.05);G.position.y+=.012;G.lookAt(_hb.copy(G.position).add(_hf));p['muz'+side].copy(G.position).addScaledVector(_hf,.14);p['muz'+side].y+=.03;}
const R_=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance'});R_.outputColorSpace=T.LinearSRGBColorSpace;R_.setPixelRatio(1);R_.info.autoReset=true;const scene=new T.Scene(),cam=new T.PerspectiveCamera(38,4/3,.05,400);
{const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,512,512);x.fillStyle='#fff';x.font='bold 54px monospace';x.textAlign='center';x.textBaseline='middle';const G='アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワ0123456789Z:=*+';for(let i=0;i<64;i++){x.save();x.translate(i%8*64+32,(i>>3)*64+34);x.scale(-1,1);x.fillText(G[i%G.length],0,0);x.restore();}const t=new T.CanvasTexture(c);t.generateMipmaps=true;U.glyph.value=t;}
// ---- Hibiki: one head, one coat, moved together ----
async function hibiki(j){const face=await person(j?'juno.vrm':'head.vrm',j?'juno':'hero',/Face|Eye|EYE|HAIR/),coat=await person('coat.vrm',j?'junocoat':'coat',/Body|CLOTH/),root=new T.Group();root.add(face.root,coat.root);root.scale.setScalar(j?1.13:1.1);coat.hurt=face.hurt;return{face,coat,root,h:coat.h,hurt:face.hurt,own:face.own,own2:coat.own,parts:[face,coat],v:{update:d=>{face.v.update(d);coat.v.update(d);}}};}
const _a=V3(0,0,0),_b=V3(0,0,0);
const act=(p,P)=>{for(const q of p.parts||[p])apply(q,P);if(!p.parts)p.v.humanoid.update();if(p.parts){p.face.v.humanoid.update();p.coat.v.humanoid.update();p.root.updateMatrixWorld(true);p.face.h.getRawBoneNode('head').getWorldPosition(_a);p.coat.h.getRawBoneNode('head').getWorldPosition(_b);p.root.worldToLocal(_a);p.root.worldToLocal(_b);p.face.root.position.add(_b.sub(_a));}};
const FACE={joy:'happy',fun:'relaxed',sorrow:'sad',surprised:'Surprised'},expr=(p,o)=>{const e=(p.face||p).v.expressionManager;for(const k in o)e.setValue(FACE[k]||k,o[k]);};
const Eu=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ')),qUn=(a,b)=>new T.Quaternion().setFromUnitVectors(a,b.normalize()),qAx=(a,k)=>new T.Quaternion().setFromAxisAngle(a,k);
const curl=(P,s,base,sg,ks)=>{for(const n of ORDER)if(n.startsWith(s)&&/Index|Middle|Ring|Little|Thumb/.test(n)){const k=/Thumb/.test(n)?0:/Prox/.test(n)?ks[0]:/Inter/.test(n)?ks[1]:ks[2];setQ(P,n,/Thumb/.test(n)?base.clone().multiply(qAx(YY,-sg*.7)):base.clone().multiply(qAx(V3(0,0,1),sg*k*(/Index/.test(n)?.7:1))));}};
// a full-stretch dive with both guns out, built joint by joint. aim: up or down in radians
function dive(roll=.5,tilt=1.35,knee=1,look=-.62,aim=0){const R=qAx(V3(0,0,1),roll),P=pose('Pistol_Aim_Neutral',.1),S=(b,q)=>setQ(P,b,R.clone().multiply(q));S('hips',Eu(tilt,0,0));S('spine',Eu(tilt-.06,0,0));S('chest',Eu(tilt-.16,0,0));S('upperChest',Eu(tilt-.26,0,0));S('neck',Eu(tilt-.75,0,0));setQ(P,'head',Eu(-.05-aim*.5,look,-.12));
 const ar=(s,y,z,el)=>{const g=s==='left'?1:-1,a=qUn(V3(g,0,0),V3(g*y,z+aim,1)),b=qUn(V3(g,0,0),V3(g*(y-el),z+.05+aim,1)),tw=qAx(X,g*1.2);const ua=a.multiply(tw),la=b.multiply(tw);setQ(P,s+'Shoulder',getQ(P,'upperChest'));setQ(P,s+'UpperArm',ua);setQ(P,s+'LowerArm',la);setQ(P,s+'Hand',la);curl(P,s,la,-g,[.8,1.6,2.1]);};ar('left',.10,.10,.02);ar('right',.30,-.20,.06);
 S('leftUpperLeg',Eu(tilt+.10,0,.10));S('leftLowerLeg',Eu(tilt+.35,0,.06));S('leftFoot',Eu(tilt+1,0,0));S('leftToes',Eu(tilt+1.1,0,0));S('rightUpperLeg',Eu(tilt-.75*knee,0,-.10));S('rightLowerLeg',Eu(tilt+.62*knee,0,-.05));S('rightFoot',Eu(tilt+1.2,0,0));S('rightToes',Eu(tilt+1.3,0,0));P[NB*4]=0;P[NB*4+1]=1;P[NB*4+2]=0;return P;}
// the bullet dodge: knees forward, back almost flat, arms thrown wide
function limbo(k,sway=0){const P=pose('Idle_Loop',.3),Q=P.slice(),S=(b,q)=>setQ(Q,b,q);S('hips',Eu(-.62,0,sway*.05));S('spine',Eu(-.95,.02,sway*.06));S('chest',Eu(-1.2,.04,sway*.08));S('upperChest',Eu(-1.38,.05,sway*.1));S('neck',Eu(-1.22,0,sway*.08));S('head',Eu(-.98,.12,sway*.1));S('leftUpperLeg',Eu(-.98,.16,.13));S('leftLowerLeg',Eu(.62,.12,.05));S('leftFoot',Eu(.10,.2,0));S('leftToes',Eu(0,.2,0));S('rightUpperLeg',Eu(-.80,-.16,-.15));S('rightLowerLeg',Eu(.80,-.1,-.06));S('rightFoot',Eu(.12,-.22,0));S('rightToes',Eu(0,-.22,0));
 const arm=(s,y1,z1,y2,z2)=>{const g=s==='left'?1:-1,d=(y,z)=>qUn(V3(g,0,0),V3(g*.75,y,z)),bk=Eu(-.5,0,0),la=d(y2,z2).multiply(bk);S(s+'Shoulder',getQ(Q,'upperChest').slerp(new T.Quaternion(),.4));S(s+'UpperArm',d(y1,z1).multiply(bk));S(s+'LowerArm',la);S(s+'Hand',la);curl(Q,s,la,-g,[.22,.5,.7]);};arm('left',-.42+sway*.22,-.55,-.05+sway*.3,-.75);arm('right',-.50-sway*.22,-.50,-.12-sway*.3,-.62);return mixP(P,Q,k);}
// set the lower foot on the floor and keep the feet under a chosen point
function plant(p,x,z,y=0){p.root.updateMatrixWorld(true);const f=['left','right'].map(s=>p.h.getRawBoneNode(s+'Foot').getWorldPosition(V3(0,0,0)));p.root.position.x+=x-(f[0].x+f[1].x)/2;p.root.position.z+=z-(f[0].z+f[1].z)/2;p.root.position.y+=y+.105-Math.min(f[0].y,f[1].y);p.root.updateMatrixWorld(true);}

// ---- hands and feet that go exactly where they are told: two-bone reach, bending the way the clip already bends ----
const _s0=V3(0,0,0),_s1=V3(0,0,0),_s2=V3(0,0,0),_s3=V3(0,0,0),_s4=V3(0,0,0),_s5=V3(0,0,0),_qr=new T.Quaternion(),_qd=new T.Quaternion();
const LIMB={arm:['UpperArm','LowerArm','Hand'],leg:['UpperLeg','LowerLeg','Foot']};
// to: world point for the wrist or ankle. o.k: how much. o.pole: world direction for the elbow or knee. o.rot: world rotation for the hand or foot
function reach(p,P,side,to,o={}){const k=o.k??1;if(k<=.001)return P;const L=o.leg?LIMB.leg:LIMB.arm;act(p,P);p.root.updateMatrixWorld(true);const q=p.coat||p,B=L.map(n=>q.h.getRawBoneNode(side+n));B[0].getWorldPosition(_s0);B[1].getWorldPosition(_s1);B[2].getWorldPosition(_s2);const a=_s0.distanceTo(_s1),b=_s1.distanceTo(_s2);_s3.subVectors(to,_s0);const d=Math.min(a+b-.002,Math.max(Math.abs(a-b)+.02,_s3.length()));_s3.normalize();
 const pole=o.pole?_s4.copy(o.pole):_s4.subVectors(_s1,_s0).addScaledVector(_s5.subVectors(_s2,_s0).normalize(),-_s4.dot(_s5));pole.addScaledVector(_s3,-pole.dot(_s3));if(pole.lengthSq()<1e-6)pole.set(0,o.leg?0:-1,o.leg?1:0);pole.normalize();const c=(a*a+d*d-b*b)/(2*a*d),s=Math.sqrt(Math.max(0,1-c*c));const el=V3(0,0,0).copy(_s0).addScaledVector(_s3,a*c).addScaledVector(pole,a*s),en=V3(0,0,0).copy(_s0).addScaledVector(_s3,d);
 p.root.getWorldQuaternion(_qr);const inv=_qr.clone().invert(),Q=P.slice(),swing=(n,f0,f1,t0,t1)=>{_qd.setFromUnitVectors(_s4.subVectors(f1,f0).normalize().applyQuaternion(inv),_s5.subVectors(t1,t0).normalize().applyQuaternion(inv));setQ(Q,side+n,_qd.clone().multiply(getQ(P,side+n)));return _qd.clone();};swing(L[0],_s0,_s1,_s0,el);const w=swing(L[1],_s1,_s2,el,en);
 if(o.rot)setQ(Q,side+L[2],inv.clone().multiply(o.rot));else if(!o.leg){for(const n of ORDER)if(n.startsWith(side)&&/Hand|Index|Middle|Ring|Little|Thumb/.test(n))setQ(Q,n,w.clone().multiply(getQ(P,n)));}
 if(o.rot&&!o.leg){const h0=getQ(P,side+'Hand').invert(),h1=getQ(Q,side+'Hand');for(const n of ORDER)if(n.startsWith(side)&&/Index|Middle|Ring|Little|Thumb/.test(n))setQ(Q,n,h1.clone().multiply(h0).multiply(getQ(P,n)));}
 return mixP(P,Q,k,new RegExp('^'+side+(o.leg?'(UpperLeg|LowerLeg|Foot|Toes)$':'(UpperArm|LowerArm|Hand|Index.*|Middle.*|Ring.*|Little.*|Thumb.*)$')));}
// how fast this body really travels at the clip's own speed, so no step ever slides
const GAIT={Walk_Loop:1,Walk_Formal_Loop:1,Walk_Carry_Loop:1,Jog_Fwd_Loop:1,Sprint_Loop:1,Crouch_Fwd_Loop:1};
function pace(p,n){const c=p.pace=p.pace||{};if(c[n])return c[n];const r=p.root,q=[r.position.clone(),r.rotation.clone(),r.visible],m=MV[n],N=60,V=[],Fz=[];r.visible=true;r.position.set(0,0,0);r.rotation.set(0,0,0);let was=null;for(let i=0;i<=N;i++){const t=m.dur*i/N;act(p,pose(n,t));r.updateMatrixWorld(true);const h=(p.coat||p).h,f=['left','right'].map(s=>({a:h.getRawBoneNode(s+'Foot').getWorldPosition(V3(0,0,0)),b:h.getRawBoneNode(s+'Toes').getWorldPosition(V3(0,0,0))}));Fz.push(f[0].a.z-f[1].a.z);if(was){const e=m.dur/N;for(let s=0;s<2;s++)for(const k of ['a','b'])V.push([(f[s][k].y+was[s][k].y)/2-(k==='a'?.06:0),-(f[s][k].z-was[s][k].z)/e]);}was=f;}
 const lo=Math.min(...V.map(v=>v[0])),W=V.filter(v=>v[0]<lo+.022).map(v=>v[1]).sort((a,b)=>a-b),v=Math.max(.2,W[W.length>>1]);r.position.copy(q[0]);r.rotation.copy(q[1]);r.visible=q[2];return c[n]={v,len:v*m.dur,off:Fz.indexOf(Math.max(...Fz))/N};}
// one gait for every speed: walk, jog and sprint kept in step with each other and mixed. g.ph counts strides
const RUNS=['Jog_Fwd_Loop','Sprint_Loop'];
function gaitAt(p,v,walk){const a=pace(p,walk),b=pace(p,RUNS[0]),d=pace(p,RUNS[1]);v=Math.abs(v);if(v<=a.v)return{a:walk,b:walk,k:0,len:a.len,A:a,B:a};let x=a,y=b,n=walk,m=RUNS[0];if(v>b.v){x=b;y=d;n=RUNS[0];m=RUNS[1];}const fx=x.v/x.len,fy=y.v/y.len;let lo=0,hi=1;for(let i=0;i<14;i++){const k=(lo+hi)/2;((x.len+(y.len-x.len)*k)*(fx+(fy-fx)*k)<v)?lo=k:hi=k;}return{a:n,b:m,k:lo,len:x.len+(y.len-x.len)*lo,A:x,B:y};}
function gaitPose(p,v,ph,walk='Walk_Loop'){const g=gaitAt(p,v,walk),P=pose(g.a,(ph+g.A.off)*MV[g.a].dur,1);return g.k>.001?mixP(P,pose(g.b,(ph+g.B.off)*MV[g.b].dur,1),g.k):P;}
const strides=(p,d,v,walk='Walk_Loop')=>d/gaitAt(p,v,walk).len;
// open a hand flat, or close it round something
const grip=(P,side,ks)=>{const g=side==='left'?1:-1;curl(P,side,getQ(P,side+'Hand'),-g,ks);return P;};
