G='/home/user/masterskillset/web/last-exit/lobby/'
s=open('eng.js').read()
def grab(a,b): i=s.index(a);j=s.index(b,i);return s[i:j]
vs=grab('const VS=`','const FS=`');fs=grab('const FS=`','const white=');gl=grab('function glasses(p)','let gunSrc')
def r(t,a,b): assert t.count(a)>=1,a; return t.replace(a,b)
fs=r(fs,'uniform vec3 waveP;','uniform vec3 waveP;uniform float own,hurt;')
fs=r(fs,'if(codeMix>0.){vec2 g','if(codeMix>0.||own>0.){vec2 g')
fs=r(fs,'codeMix*(1.-smoothstep(waveR-.12,waveR,wd))','max(own,codeMix*(1.-smoothstep(waveR-.12,waveR,wd)))')
fs=r(fs,'gl_FragColor=vec4(o,opac','o=mix(o,vec3(.75,1.,.86),hurt);\n gl_FragColor=vec4(o,opac')
fs=r(fs,"if(kind>6.5&&kind<7.5)","if(kind>7.5&&kind<8.5){float l=lum(t.rgb);c=mix(vec3(.10,.13,.13),vec3(.62,.70,.68),smoothstep(.12,.75,l));} // silver hair\n if(kind>8.5&&kind<9.5){c=t.rgb*vec3(.5,.62,.6);}\n if(kind>6.5&&kind<7.5)")
head='''// Characters: one ink shader, four models, forty moves, and everything that poses them.
'use strict';
const {THREE:T,GLTFLoader,VRMLoaderPlugin,VRMUtils}=L;
// ---- one light rig shared by every inked surface ----
const U={key:{value:new T.Vector3(.4,.8,.6).normalize()},keyC:{value:new T.Color(.80,.95,.85)},back:{value:new T.Vector3(-.5,.6,-.8).normalize()},rimC:{value:new T.Color(.62,1.0,.76)},flash:{value:new T.Color(0,0,0)},flashP:{value:new T.Vector3()},time:{value:0},codeMix:{value:0},waveP:{value:new T.Vector3()},waveR:{value:99},lift:{value:0},glyph:{value:null}};
'''
mid='''const white=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1);white.needsUpdate=true;
function ink(o={}){return new T.ShaderMaterial({vertexShader:VS,fragmentShader:FS,uniforms:{map:{value:o.map||white},cut:{value:o.cut??.5},ext:{value:o.ext||0},kind:{value:o.kind||0},flat_:{value:o.flat||0},opac:{value:o.opac??1},tint:{value:new T.Color(...(o.tint||[1,1,1]))},shade:{value:new T.Color(...(o.shade||[.05,.085,.08]))},sleeve:{value:o.sleeve||0},faceK:{value:o.faceK||0},headC:{value:o.headC||new T.Vector3()},own:o.own||{value:0},hurt:o.hurt||{value:0},...U},side:o.ext?T.BackSide:o.side??T.DoubleSide,transparent:!!o.trans,depthWrite:o.dw??true});}
// every copy of a model shares one set of textures and shapes
const loader=new GLTFLoader();loader.register(p=>new VRMLoaderPlugin(p));const SHARED={};
async function person(file,role,only){const buf=await asset(file),g=await new Promise((ok,no)=>loader.parse(buf.slice(0),'',ok,no)),v=g.userData.vrm;VRMUtils.rotateVRM0(v);const root=v.scene,meshes=[],own={value:0},hurt={value:0};root.traverse(o=>{o.frustumCulled=false;if(o.isMesh)meshes.push(o);});
 const first=SHARED[file]=SHARED[file]||{geo:[],map:[]};const hc=v.humanoid.getRawBoneNode('head').getWorldPosition(new T.Vector3());
 meshes.forEach((o,i)=>{const src=Array.isArray(o.material)?o.material[0]:o.material,n=src.name||'';let map=src.map||white;if(first.geo[i]){o.geometry.dispose();o.geometry=first.geo[i];if(map!==white)map.dispose();map=first.map[i];}else{first.geo[i]=o.geometry;first.map[i]=map;}
  if(only&&!only.test(n)){o.visible=false;return;}if(map!==white)map.colorSpace=T.NoColorSpace;const skin=/SKIN/.test(n),hair=/HAIR/i.test(n),cloth=/CLOTH/.test(n),eye=/EYE|FACE/.test(n)&&!skin;let k={map,cut:.5,shade:[.05,.08,.075],own,hurt};
  if(hair)k.kind=role==='boss'?8:1;else if(cloth)k.kind=role==='agent'||role==='boss'?(/Tops/.test(n)?3:/Accessory/.test(n)?6:2):role==='desk'?9:2;else if(skin){k.shade=[.20,.165,.165];k.tint=[.86,.79,.78];if(/Face/.test(n)){k.faceK=.82;k.headC=new T.Vector3(hc.x,hc.y+.055,-hc.z);}if(role==='coat')k.tint=[.88,.72,.66];if((role==='agent'||role==='boss')&&/Body/.test(n)){k.kind=4;k.sleeve=1;}}
  if(eye){k.flat=.85;k.trans=true;k.cut=-1;k.dw=/White|Mouth/.test(n);k.shade=[.5,.5,.5];if(/Eyelash|Brow|Eyeline/.test(n))k.kind=7;}
  o.userData.n=n;o.material=ink(k);if(eye)o.renderOrder=/White/.test(n)?1:/Iris/.test(n)?2:/Highlight/.test(n)?3:4;
  if(!eye){const e=new (o.isSkinnedMesh?T.SkinnedMesh:T.Mesh)(o.geometry,ink({...k,ext:hair?.0042:/Face/.test(n)?.0032:.0046}));if(o.isSkinnedMesh)e.bind(o.skeleton,o.bindMatrix);if(o.morphTargetInfluences)e.morphTargetInfluences=o.morphTargetInfluences;e.frustumCulled=false;o.parent.add(e);e.position.copy(o.position);e.quaternion.copy(o.quaternion);}});
 return{v,root,role,h:v.humanoid,meshes,own,hurt};}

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
function apply(p,P){const h=p.h;if(!p.nb){p.nb=ORDER.map(b=>h.getNormalizedBoneNode(b));p.par=p.nb.map(n=>{let o=n&&n.parent;while(o){const i=p.nb.indexOf(o);if(i>=0)return i;o=o.parent;}return -1;});p.hipY=p.nb[BI.hips].position.y;}
 for(let i=0;i<NB;i++){const n=p.nb[i];if(!n)continue;_q1.set(-P[i*4],P[i*4+1],-P[i*4+2],P[i*4+3]);const a=p.par[i];if(a>=0){_q2.set(P[a*4],-P[a*4+1],P[a*4+2],P[a*4+3]);_q1.premultiply(_q2);}n.quaternion.copy(_q1);}
 p.nb[BI.hips].position.set(-P[NB*4]*p.hipY,P[NB*4+1]*p.hipY,-P[NB*4+2]*p.hipY);}
'''
tail='''
const V3=(x,y,z)=>new T.Vector3(x,y,z),X=V3(1,0,0),NX=V3(-1,0,0),YY=V3(0,1,0);
let gunSrc;function guns(){gunSrc=new L.OBJLoader().parse(new TextDecoder().decode(ASSETS['gun.obj']));}
function gun(p,side){const o=gunSrc.clone(true),b=new T.Box3().setFromObject(o),s=b.getSize(V3(0,0,0)),G=new T.Group(),k=.235/Math.max(s.x,s.z),inner=new T.Group();o.position.sub(b.getCenter(V3(0,0,0)));inner.add(o);inner.scale.setScalar(k);if(s.x>s.z)inner.rotation.y=-Math.PI/2;G.add(inner);const ms=[];G.traverse(m=>m.isMesh&&ms.push(m));for(const m of ms){m.material=gun.m1=gun.m1||ink({tint:[.05,.065,.065]});const e=new T.Mesh(m.geometry,gun.m2=gun.m2||ink({ext:.003}));m.parent.add(e);e.position.copy(m.position);e.quaternion.copy(m.quaternion);e.scale.copy(m.scale);m.frustumCulled=e.frustumCulled=false;}p['gun'+side]=G;p['muz'+side]=V3(0,0,0);scene.add(G);return G;}
const _ha=V3(0,0,0),_hb=V3(0,0,0),_hf=V3(0,0,0);
// keep the pistol in the hand. dir with k<1 blends from where the forearm points
function hold(p,side,dir,k=1){const G=p['gun'+side];if(!G||!G.visible)return;p.h.getRawBoneNode(side+'Hand').getWorldPosition(_ha);p.h.getRawBoneNode(side+'MiddleProximal').getWorldPosition(_hb);p.h.getRawBoneNode(side+'LowerArm').getWorldPosition(_hf);_hf.subVectors(_ha,_hf).normalize();if(dir)_hf.lerp(dir,k).normalize();G.position.copy(_ha.lerp(_hb,.8)).addScaledVector(_hf,.05);G.position.y+=.012;G.lookAt(_hb.copy(G.position).add(_hf));p['muz'+side].copy(G.position).addScaledVector(_hf,.14);p['muz'+side].y+=.03;}
const R_=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance'});R_.outputColorSpace=T.LinearSRGBColorSpace;R_.setPixelRatio(1);R_.info.autoReset=true;const scene=new T.Scene(),cam=new T.PerspectiveCamera(38,4/3,.05,400);
{const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,512,512);x.fillStyle='#fff';x.font='bold 54px monospace';x.textAlign='center';x.textBaseline='middle';const G='アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワ0123456789Z:=*+';for(let i=0;i<64;i++){x.save();x.translate(i%8*64+32,(i>>3)*64+34);x.scale(-1,1);x.fillText(G[i%G.length],0,0);x.restore();}const t=new T.CanvasTexture(c);t.generateMipmaps=true;U.glyph.value=t;}
// ---- Hibiki: one head, one coat, moved together ----
async function hibiki(){const face=await person('head.vrm','hero',/Face|Eye|EYE|HAIR/),coat=await person('coat.vrm','coat',/Body|CLOTH/),root=new T.Group();root.add(face.root,coat.root);root.scale.setScalar(1.1);coat.hurt=face.hurt;return{face,coat,root,h:coat.h,hurt:face.hurt,own:face.own,own2:coat.own,parts:[face,coat],v:{update:d=>{face.v.update(d);coat.v.update(d);}}};}
const _a=V3(0,0,0),_b=V3(0,0,0);
const act=(p,P)=>{for(const q of p.parts||[p])apply(q,P);if(p.parts){p.face.v.humanoid.update();p.coat.v.humanoid.update();p.root.updateMatrixWorld(true);p.face.h.getRawBoneNode('head').getWorldPosition(_a);p.coat.h.getRawBoneNode('head').getWorldPosition(_b);p.root.worldToLocal(_a);p.root.worldToLocal(_b);p.face.root.position.add(_b.sub(_a));}};
const expr=(p,o)=>{const e=(p.face||p).v.expressionManager;for(const k in o)e.setValue(k,o[k]);};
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
'''
gl=r(gl,'p.gl=G;return G;}','p.gl=G;return G;}')
open(G+'rig.js','w').write(head+vs+fs+mid+'// ---- sunglasses, fitted to each face by measuring it ----\n'+gl+tail)
