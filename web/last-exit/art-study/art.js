const W=1440,H=1080; let c,S;
const rnd=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const poly=(p,close=1)=>{const q=new Path2D();p.forEach((a,i)=>i?q.lineTo(...a):q.moveTo(...a));if(close)q.closePath();return q;};
// smooth closed shape; points with a third value stay sharp
const blob=p=>{const q=new Path2D(),n=p.length;q.moveTo(p[0][0],p[0][1]);for(let i=0;i<n;i++){const a=p[(i+n-1)%n],b=p[i],d=p[(i+1)%n],e=p[(i+2)%n],k=.17;const b1=b[2]?[0,0]:[(d[0]-a[0])*k,(d[1]-a[1])*k],b2=d[2]?[0,0]:[(e[0]-b[0])*k,(e[1]-b[1])*k];q.bezierCurveTo(b[0]+b1[0],b[1]+b1[1],d[0]-b2[0],d[1]-b2[1],d[0],d[1]);}return q;};
const limb=(pts,w)=>{const L=[],R=[];pts.forEach((p,i)=>{const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l,ny=(b[0]-a[0])/l;L.push([p[0]+nx*w[i],p[1]+ny*w[i]]);R.unshift([p[0]-nx*w[i],p[1]-ny*w[i]]);});return blob([...L,...R]);};
const inside=(p,f)=>{c.save();c.clip(p);f();c.restore();};
const cres=(p,dx,dy,col)=>inside(p,()=>{const q=new Path2D();q.rect(-4000,-4000,9000,9000);q.addPath(p,new DOMMatrix([1,0,0,1,dx,dy]));c.fillStyle=col;c.fill(q,'evenodd');});
// cel shading: flat colour, one hard black shadow, one hard rim
function cel(p,base,o={}){const lx=S.lx??-.5,ly=S.ly??-.85,sh=o.sh??14,rim=o.rim??3;c.fillStyle=base;c.fill(p);if(sh)cres(p,lx*sh,ly*sh,o.shc||S.shadow);if(rim)cres(p,-(o.rx??S.rx)*rim,-(o.ry??S.ry)*rim,o.rimc||S.rim);if(o.line!==0){c.strokeStyle=o.linec||S.line;c.lineWidth=o.lw||2.6;c.lineJoin='round';c.stroke(p);}}
const line=(pts,w,col)=>{c.strokeStyle=col;c.lineWidth=w;c.lineCap='round';c.lineJoin='round';c.beginPath();pts.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.stroke();};
// tapered pen stroke
const pen=(a,m,b,w,col)=>{c.fillStyle=col;const nx=-(b[1]-a[1]),ny=b[0]-a[0],l=Math.hypot(nx,ny)||1;c.beginPath();c.moveTo(...a);c.quadraticCurveTo(m[0]+nx/l*w,m[1]+ny/l*w,...b);c.quadraticCurveTo(m[0]-nx/l*w,m[1]-ny/l*w,...a);c.fill();};
const glow=(x,y,r,col,a=1)=>{const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,'rgba(0,0,0,0)');c.save();c.globalCompositeOperation='lighter';c.globalAlpha=a;c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.restore();};
const G='アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワ0123456789';
function code(x0,y0,x1,y1,sz,den,col,hot,seed,a=1){const r=rnd(seed);c.save();c.font='700 '+sz+'px monospace';c.textAlign='center';for(let x=x0;x<x1;x+=sz*.82){if(r()>den)continue;let y=y0-r()*300;while(y<y1){const n=8+r()*22|0;for(let i=0;i<n;i++){const yy=y+i*sz;if(yy<y0||yy>y1)continue;const k=i/n;c.globalAlpha=a*(.12+k*k*.9);c.fillStyle=i===n-1?hot:col;c.save();c.translate(x,yy);c.scale(-1,1);c.fillText(G[r()*G.length|0],0,0);c.restore();}y+=n*sz+60+r()*260;}}c.restore();}
const STY={
 ink:{name:'ink',shadow:'#000',line:'#000',rim:'#fff',rx:-.6,ry:-.8,skin:'#f4f4ee',coat:'#0a0a0a',coatHi:'#d8d8d2',suit:'#111',shirt:'#f4f4ee',hair:'#050505',hairHi:'#f4f4ee',pants:'#161616',glass:'#000',acc:'#3dff7a',streak:'#fff',muz:'#fff',wake:'#3dff7a',eye:'#3dff7a',lip:'#1a1a1a',blood:'#3dff7a'},
 cel:{name:'cel',shadow:'#04080a',line:'#020405',rim:'#a9d6b4',rx:.75,ry:-.65,skin:'#d9b79a',coat:'#141b1c',coatHi:'#3a5148',suit:'#1b2624',shirt:'#b9cbb8',hair:'#0a1013',hairHi:'#47685e',pants:'#1a2322',glass:'#050a08',acc:'#6dff9a',streak:'#c8382c',muz:'#ffd98a',wake:'#d8f5dc',eye:'#d88a2a',lip:'#8a4a40'},
 code:{name:'code',shadow:'#000',line:'#000',rim:'#b8ffc8',rx:.7,ry:-.7,skin:'#14502a',coat:'#010302',coatHi:'#0e5a2a',suit:'#020302',shirt:'#0d3a1c',hair:'#000',hairHi:'#1c8a42',pants:'#020403',glass:'#d8ffe0',acc:'#2bff6a',streak:'#ff2a2a',muz:'#eaffef',wake:'#7dffa6',eye:'#eaffef',lip:'#04140a'}};
// ---------- people ----------
function pistol(x,y,a,s=1,fire){c.save();c.translate(x,y);c.rotate(a);c.scale(s,s);const col=S.name==='code'?'#031008':S.name==='ink'?'#1a1a1a':'#20282a';cel(poly([[-6,4],[12,4],[6,34],[-12,34]]),col,{sh:5,rim:1.5,lw:2});cel(poly([[-12,-9],[62,-9],[62,6],[-8,8]]),col,{sh:6,rim:2.2,lw:2});line([[16,8],[20,17],[8,18]],2.6,S.line);if(fire){glow(78,-2,130,S.name==='cel'?'rgba(255,170,70,.62)':S.name==='ink'?'rgba(255,255,255,.5)':'rgba(110,255,150,.8)');const r=rnd(fire);const q=[];for(let i=0;i<14;i++){const t=(i/14)*Math.PI*2,R=i%2?14:(Math.cos(t)>.2?64+r()*70:30+r()*18);q.push([84+Math.cos(t)*R*(Math.cos(t)>0?1.35:.5),-2+Math.sin(t)*R*.62]);}c.fillStyle=S.muz;c.strokeStyle=S.name==='ink'?'#000':'rgba(0,0,0,0)';c.lineWidth=3;const p=poly(q);c.fill(p);c.stroke(p);}c.restore();}
function heroine(x,y,s,rot){c.save();c.translate(x,y);c.rotate(rot);c.scale(s,s);const boot=S.name==='code'?'#000':S.name==='ink'?'#050505':'#0d1213';
 // far leg, far arm
 cel(limb([[300,322],[214,286],[172,300],[70,262]],[30,24,20,12]),S.pants,{sh:16});cel(blob([[92,246],[58,238],[20,222,1],[8,238,1],[34,276],[74,286]]),boot,{sh:8});
 // coat back sweep
 const coat=blob([[498,262],[440,226],[352,214],[262,176],[170,96],[74,44],[-50,6,1],[-4,66],[36,104],[-70,112,1],[14,168],[74,196],[-34,220,1],[82,262],[176,292],[262,322],[330,352],[392,338],[470,312]]);
 cel(coat,S.coat,{sh:34,rim:5,lw:3});inside(coat,()=>{const f=(a,m,b,w)=>pen(a,m,b,w,S.coatHi);f([420,238],[250,214],[60,72],9);f([380,262],[230,250],[20,128],7);f([350,300],[210,268],[40,216],6);f([300,206],[200,150],[90,66],4);pen([330,250],[200,216],[36,112],12,S.shadow);pen([330,290],[190,262],[50,200],10,S.shadow);});
 cel(limb([[470,258],[556,250],[600,238],[676,206]],[21,17,15,10]),S.coat,{sh:12,rim:3.5});cel(blob([[668,196],[694,190],[706,204],[696,220],[672,220]]),S.skin,{sh:7,rim:1.5,lw:2});pistol(702,198,-.3,.92,3);
 // body
 const torso=blob([[478,254],[506,274],[492,304],[430,330],[350,366],[290,362],[274,326],[330,300],[400,268]]);cel(torso,S.name==='cel'?'#0e1415':S.coat,{sh:18});line([[316,304],[338,362]],9,S.name==='ink'?'#d8d8d2':S.coatHi);
 // near leg bent
 cel(limb([[304,344],[236,404],[196,418],[176,416]],[33,27,24,20]),S.pants,{sh:18,rim:4});cel(limb([[192,418],[120,396],[52,412]],[22,18,12]),boot,{sh:12,rim:3.5});cel(blob([[68,398],[40,402],[-8,384,1],[-22,398,1],[2,432],[58,428]]),boot,{sh:8});line([[142,384],[136,420]],4,S.coatHi);
 // neck + head, profile right
 cel(limb([[482,268],[522,246]],[17,15]),S.skin,{sh:12,rim:0});
 const face=blob([[520,190],[556,180],[584,192],[588,206],[600,224,1],[591,230],[594,238,1],[590,243],[592,250],[580,264],[560,262],[532,246],[516,222]]);cel(face,S.skin,{sh:0,rim:0,lw:2.4});inside(face,()=>{c.fillStyle=S.shadow;c.fill(blob([[500,200],[548,214],[556,236],[574,254],[590,262,1],[560,290],[500,260]]));});
 pen([586,240],[580,241],[572,239],2,S.line);
 const gl=blob([[558,204],[594,204],[592,221],[566,221]]);cel(gl,S.glass,{sh:0,rim:2,lw:2});line([[560,208],[528,212]],3.4,S.name==='code'?'#d8ffe0':'#000');pen([568,210],[578,208],[588,209],3,S.name==='cel'?'#9fe8b4':S.name==='ink'?'#fff':'#fff');
 cel(blob([[528,212],[538,210],[540,224],[532,230]]),S.skin,{sh:4,rim:0,lw:2});
 const hair=blob([[590,196,1],[582,176],[556,160],[522,160],[492,150],[440,132,1],[470,162],[414,162,1],[458,184],[404,198,1],[458,208],[428,232,1],[476,226],[498,244],[520,240],[524,214],[540,206],[544,196],[562,208,1],[562,194],[576,204,1],[574,192]]);cel(hair,S.hair,{sh:14,rim:4,lw:2.4});inside(hair,()=>{pen([560,172],[510,170],[440,146],6,S.hairHi);pen([540,184],[490,186],[424,172],5,S.hairHi);pen([520,204],[480,206],[414,204],4,S.hairHi);pen([574,184],[548,178],[486,164],6,S.streak);});
 // collar
 cel(blob([[470,240],[500,222,1],[512,250],[514,276],[492,290],[468,274]]),S.coat,{sh:10,rim:3.5});
 // near arm
 const arm=limb([[462,286],[548,318],[596,318],[690,292]],[25,20,17,11]);cel(arm,S.coat,{sh:15,rim:4.5,lw:3});inside(arm,()=>{pen([540,304],[560,320],[570,336],4,S.coatHi);pen([556,300],[574,316],[590,330],3,S.coatHi);});cel(blob([[682,280],[710,276],[722,290],[712,308],[686,306]]),S.skin,{sh:8,rim:2,lw:2});pistol(718,284,-.16,1,9);c.restore();}
function agent(x,y,s,o={}){c.save();c.translate(x,y);c.scale(s,s);if(o.a)c.globalAlpha=o.a;const L=o.lean||0,su=S.suit,sh=S.name==='code'?'#000':'#06090a';
 cel(limb([[10,-300],[56,-164],[96,-14]],[29,21,12]),su,{sh:14});cel(blob([[66,-18],[98,-18],[98,0,1],[40,0,1],[44,-10]]),sh,{sh:4});
 cel(limb([[-8,-300],[-46,-168],[-72,-14]],[30,22,12]),su,{sh:16,rim:4});cel(blob([[-74,-18],[-42,-18],[-40,0,1],[-108,0,1],[-100,-10]]),sh,{sh:4});
 c.save();c.translate(0,-300);c.rotate(L);
 cel(limb([[34,-172],[52,-104],[46,-26]],[20,16,11]),su,{sh:14});
 const t=blob([[-38,-192],[4,-208],[46,-194],[52,-150],[36,-60],[46,40],[44,74,1],[-6,66],[-44,76,1],[-34,0],[-42,-110]]);cel(t,su,{sh:22,rim:5,lw:3});inside(t,()=>{const v=poly([[-38,-206],[-4,-206],[-26,-96]]);c.fillStyle=S.shirt;c.fill(v);c.fillStyle=S.name==='ink'?'#000':'#020504';c.fill(poly([[-27,-196],[-17,-196],[-20,-110],[-28,-98],[-33,-112]]));pen([-24,-96],[-20,-20],[-10,58],2.5,S.coatHi);pen([-2,-206],[4,-150],[-24,-96],5,S.coatHi);});
 cel(limb([[-10,-198],[-12,-226]],[15,14]),S.skin,{sh:10,rim:0});
 const f=blob([[-36,-284],[-14,-296],[14,-290],[20,-258],[8,-230],[-16,-216],[-36,-218],[-42,-232],[-40,-240],[-50,-250,1],[-40,-266]]);cel(f,S.skin,{sh:0,rim:0,lw:2.4});inside(f,()=>{c.fillStyle=S.shadow;c.fill(blob([[30,-300],[-4,-262],[-8,-240],[-24,-222],[-34,-214,1],[10,-200],[40,-240]]));});pen([-40,-232],[-34,-231],[-26,-232],1.8,S.line);cel(blob([[-46,-268],[-14,-268],[-18,-253],[-42,-253]]),S.glass,{sh:0,rim:1.6,lw:2});line([[-14,-264],[14,-262]],3,S.name==='code'?'#d8ffe0':'#000');
 cel(blob([[-38,-278,1],[-42,-292],[-20,-308],[12,-306],[28,-284],[26,-254],[16,-242,1],[12,-264],[4,-280],[-18,-284]]),S.hair,{sh:8,rim:3,lw:2.2});pen([-30,-294],[-4,-302],[18,-290],3.5,S.hairHi);
 c.strokeStyle=S.name==='ink'?'#fff':'#cfe';c.lineWidth=1.6;c.beginPath();c.moveTo(14,-250);c.quadraticCurveTo(24,-226,16,-204);c.stroke();
 const ar=limb([[2,-176],[-70,-176],[-104,-180],[-176,-192]],[24,18,16,11]);cel(ar,su,{sh:13,rim:4.5,lw:3});cel(poly([[-172,-204],[-184,-204],[-186,-181],[-174,-180]]),S.shirt,{sh:4,rim:0,lw:1.6});cel(blob([[-180,-206],[-206,-206],[-214,-192],[-204,-178],[-182,-180]]),S.skin,{sh:7,rim:1.5,lw:2});c.save();c.translate(-206,-198);c.scale(-1,1);pistol(0,0,-.06,.95,o.fire);c.restore();c.restore();c.restore();}
function heli(x,y,s){c.save();c.translate(x,y);c.scale(s,s);c.rotate(.09);const b=S.name==='ink'?'#0a0a0a':S.name==='code'?'#010401':'#0a1214';
 c.fillStyle=S.name==='ink'?'rgba(0,0,0,.45)':'rgba(160,220,180,.16)';c.beginPath();c.ellipse(-20,-118,330,13,0,0,7);c.fill();line([[-350,-118],[310,-118]],4,b);
 cel(blob([[70,-46],[190,-34],[380,-52],[384,-34],[200,2],[70,34]]),b,{sh:12,rim:4});cel(poly([[352,-48],[384,-116],[404,-116],[392,-30],[360,-34]]),b,{sh:6});c.strokeStyle=S.rim;c.lineWidth=2;c.beginPath();c.arc(384,-70,34,0,7);c.stroke();
 line([[-20,-116],[-20,-70]],12,b);cel(blob([[-60,-84],[40,-86],[70,-56],[-80,-56]]),b,{sh:8,rim:3});
 const body=blob([[-190,14],[-168,-28],[-110,-66],[10,-70],[90,-50],[108,0],[70,44],[-40,60],[-140,52]]);cel(body,b,{sh:26,rim:6,lw:3});inside(body,()=>{const w=S.name==='ink'?'#f4f4ee':S.name==='code'?'#0f6a30':'#39584c';c.fillStyle=w;c.fill(blob([[-182,6],[-160,-26],[-112,-54],[-96,-56],[-104,4]]));c.fill(poly([[-90,-56],[-44,-60],[-44,2],[-96,4]]));c.fillStyle='#000';c.fill(poly([[-30,-58],[44,-58],[44,36],[-30,36]]));pen([-150,-16],[-128,-34],[-112,-44],4,'#fff');});
 cel(limb([[2,36],[4,6],[6,-20]],[12,15,8]),S.name==='ink'?'#ddd':S.suit,{sh:6,rim:3});c.fillStyle=S.skin;c.beginPath();c.arc(4,-30,10,0,7);c.fill();line([[2,-4],[-70,18]],7,'#000');line([[2,-4],[-66,17]],2,S.rim);
 line([[-130,92],[70,92]],7,b);line([[-90,54],[-100,92]],5,b);line([[30,56],[40,92]],5,b);c.fillStyle='#fff';c.beginPath();c.arc(-128,58,13,0,7);c.fill();c.restore();}
// ---------- frame 1: the lobby ----------
function lobby(st){S=STY[st];const r=rnd(4),ink=st==='ink',cd=st==='code';
 const sky=c.createLinearGradient(0,0,0,760);if(ink){sky.addColorStop(0,'#fafaf4');sky.addColorStop(1,'#fafaf4');}else if(cd){sky.addColorStop(0,'#000');sky.addColorStop(1,'#021207');}else{sky.addColorStop(0,'#010504');sky.addColorStop(.55,'#08201b');sky.addColorStop(1,'#3f6b52');}c.fillStyle=sky;c.fillRect(0,0,W,H);
 if(cd)code(0,0,W,760,17,.95,'#1cff66','#e8fff0',8,.62);
 // skyline
 for(let k=0;k<3;k++){let x=-20;while(x<W){const w=60+r()*110,h=[330,240,140][k]+r()*[200,170,120][k],y=770-h;c.fillStyle=ink?['#c8c8c2','#6a6a66','#000'][k]:cd?['rgba(0,18,7,.8)','rgba(0,8,3,.86)','#000'][k]:['#15332a','#0a1f1a','#020606'][k];c.fillRect(x,y,w,h);if(k&&!cd)for(let a=x+9;a<x+w-9;a+=13)for(let b=y+14;b<760;b+=19)if(r()<(ink?.3:.22)){c.fillStyle=ink?'#fff':r()<.15?'#ffd48a':'#8fd8a0';c.globalAlpha=ink?1:.35+r()*.6;c.fillRect(a,b,6,9);c.globalAlpha=1;}if(cd){c.strokeStyle='rgba(43,255,106,.5)';c.lineWidth=1.5;c.strokeRect(x,y,w,h);}x+=w+(k===2?r()*40:4);}}
 // helicopter + beam
 const hx=770,hy=262;const beam=(a)=>{c.save();c.globalCompositeOperation=ink?'source-over':'lighter';const g=c.createLinearGradient(hx-110,hy+40,300,960);const col=ink?'255,255,255':cd?'60,255,120':'190,255,205';g.addColorStop(0,`rgba(${col},${a})`);g.addColorStop(1,`rgba(${col},${a*.15})`);c.fillStyle=g;c.fill(poly([[hx-136,hy+42],[hx-110,hy+52],[620,980],[60,980]]));c.restore();};
 if(!ink)glow(hx-118,hy+48,300,cd?'rgba(60,255,120,.8)':'rgba(180,255,205,.75)');heli(hx,hy,.92);
 // window frames
 const wall=ink?'#000':cd?'#000':'#030707';c.fillStyle=wall;c.fillRect(0,0,W,46);for(const x of [0,232,508,936,1212,1420])c.fillRect(x-8,0,x%1420?20:34,770);for(const y of [396])c.fillRect(0,y,W,9);
 if(!ink)for(const x of [244,520,948,1224]){c.fillStyle=cd?'rgba(60,255,120,.7)':'rgba(150,220,170,.5)';c.fillRect(x,46,2.5,720);}
 // floor
 const fl=c.createLinearGradient(0,760,0,H);if(ink){c.fillStyle='#fafaf4';}else{fl.addColorStop(0,cd?'#031d0c':'#2c4c3e');fl.addColorStop(.5,cd?'#010a04':'#0c1a18');fl.addColorStop(1,'#000');c.fillStyle=fl;}c.fillRect(0,764,W,H);
 for(let j=0;j<7;j++){const y0=764+316*Math.pow(j/7,1.7),y1=764+316*Math.pow((j+1)/7,1.7);for(let i=-16;i<16;i++)if((i+j)&1){const P=(i,y)=>720+i*(62+(y-764)*.72);c.fillStyle=ink?'#000':cd?'rgba(0,0,0,.85)':'rgba(0,4,4,.72)';c.fill(poly([[P(i,y0),y0],[P(i+1,y0),y0],[P(i+1,y1),y1],[P(i,y1),y1]]));}}
 beam(ink?.0:cd?.20:.30);
 // reflections
 if(!ink){c.save();c.globalAlpha=.16;c.translate(0,1790);c.scale(1,-1);agent(1120,905,.98);agent(1330,880,.86);c.restore();}
 // columns
 for(const [x,w] of [[16,150],[1296,0]])if(w){const p=poly([[x,0],[x+w,0],[x+w,850],[x+w+18,880],[x-18,880],[x,850]]);c.fillStyle=ink?'#fafaf4':cd?'#010602':'#22352f';c.fill(p);inside(p,()=>{c.fillStyle='#000';c.fillRect(x+w*.0,0,w*.62,900);for(let i=0;i<4;i++){c.fillStyle='#000';c.fillRect(x+w*(.68+i*.085),0,w*.03,900);}if(cd)code(x,0,x+w,880,15,1,'#1cff66','#fff',22,.5);});c.strokeStyle=ink?'#000':S.rim;c.lineWidth=ink?5:3;c.stroke(p);
  // bites taken out by bullets
  for(const [yy,R] of [[330,42],[520,30],[610,52]]){const q=[];for(let i=0;i<11;i++){const t=i/11*6.28,k=R*(.55+r()*.6);q.push([x+w+Math.cos(t)*k*.8,yy+Math.sin(t)*k]);}c.fillStyle=ink?'#fafaf4':cd?'#021a0a':'#3f5a4e';c.fill(poly(q));c.strokeStyle='#000';c.lineWidth=3;c.stroke(poly(q));}}
 // debris and glass hanging in the air
 for(let i=0;i<70;i++){const x=120+r()*1000,y=120+r()*760,s=(3+r()*13)*(r()<.12?2.3:1),a=r()*6,p=poly([[x+Math.cos(a)*s,y+Math.sin(a)*s],[x+Math.cos(a+1.9)*s*.8,y+Math.sin(a+1.9)*s*.8],[x+Math.cos(a+3.6)*s*.9,y+Math.sin(a+3.6)*s*.9]]);c.fillStyle=ink?(r()<.6?'#000':'#fff'):cd?(r()<.5?'#04240f':'#5cff90'):(r()<.35?'#cfeed6':r()<.5?'#3f5a4e':'#0b1413');c.fill(p);c.strokeStyle='#000';c.lineWidth=1.6;c.stroke(p);}
 // agents: one fires, one dodges faster than the eye
 for(let i=4;i>0;i--)agent(1330+i*17-34,880,.86,{a:.13+.05*(4-i),lean:.10+i*.10});agent(1330-30,880,.86,{lean:.04});agent(1108,912,1.0,{fire:5,lean:-.03});
 heroine(150,392,1.02,-.09);
 // bullets and their wakes
 const bl=(x,y,len,a,dir)=>{c.save();c.translate(x,y);c.rotate(a);c.scale(dir,1);for(let i=0;i<9;i++){const k=i/9,X=-16-k*len;c.strokeStyle=S.wake;c.globalAlpha=(1-k)*(ink?1:.75);c.lineWidth=ink?3.4-k*2:3-k*2;c.beginPath();c.ellipse(X,0,5+k*9,8+k*24,0,0,7);c.stroke();}c.globalAlpha=1;pen([-8,0],[-len*.5,0],[-len*1.25,0],3,S.wake);cel(blob([[-14,-6,1],[4,-6],[17,0],[4,6],[-14,6,1]]),st==='cel'?'#c99a4a':ink?'#fff':'#eaffef',{sh:4,rim:0,lw:2});c.restore();};
 bl(646,392,200,-.02,-1);bl(700,808,230,.035,-1);bl(420,752,190,.02,-1);bl(1010,470,150,-.18,1);
 // shell casings
 for(let i=0;i<9;i++){const x=690+r()*180,y=560+i*36+r()*20;c.save();c.translate(x,y);c.rotate(r()*6);cel(poly([[-9,-4],[9,-4],[9,4],[-9,4]]),st==='cel'?'#c99a4a':ink?'#fff':'#5cff90',{sh:3,rim:0,lw:1.8});c.restore();}
 // black foreground
 c.fillStyle='#000';c.fill(poly([[0,1080],[0,1000],[210,1018],[330,1052],[560,1066],[1440,1050],[1440,1080]]));
 hud();finish();}
function hud(){const T=(s,x,y,z,col,al='left')=>{c.font='800 '+z+'px Saira,sans-serif';c.textAlign=al;c.lineWidth=7;c.strokeStyle='#000';c.lineJoin='round';c.strokeText(s,x,y);c.fillStyle=col;c.fillText(s,x,y);};T('FOCUS',104,982,30,'#fff');for(let i=0;i<10;i++){c.fillStyle='#000';c.fillRect(214+i*24,958,21,26);c.fillStyle=i<6?S.acc:'#2a2a2a';c.fillRect(217+i*24,961,15,20);}T('11',1290,986,72,'#fff','right');T('/ 24',1300,986,34,S.acc);}
function finish(){const st=S.name;if(st==='ink'){/* screentone in the greys only */const d=c.getImageData(0,0,c.canvas.width,c.canvas.height),p=d.data,w=d.width,k=w/W;for(let i=0;i<p.length;i+=4){const m=Math.max(p[i],p[i+1],p[i+2]),n=Math.min(p[i],p[i+1],p[i+2]);if(m-n<40&&m>34&&m<232){const x=(i/4%w)/k,y=((i/4/w)|0)/k,u=(x+y)*.7071/7,v=(x-y)*.7071/7,q=Math.hypot(u-Math.round(u),v-Math.round(v)),t=q<(1-m/255)*.72?0:248;p[i]=p[i+1]=t;p[i+2]=t?t-6:0;}}c.putImageData(d,0,0);return;}
 // halation, grain, vignette
 const t=document.createElement('canvas');t.width=W/4;t.height=H/4;const g=t.getContext('2d');g.filter='brightness(.95) contrast(1.7) blur(5px)';g.drawImage(c.canvas,0,0,W/4,H/4);c.save();c.globalCompositeOperation='lighter';c.globalAlpha=st==='code'?.55:.30;c.drawImage(t,0,0,W,H);c.restore();
 const v=c.createRadialGradient(720,520,430,720,540,980);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,.72)');c.fillStyle=v;c.fillRect(0,0,W,H);
 const d=c.getImageData(0,0,c.canvas.width,c.canvas.height),p=d.data,r=rnd(2),A=st==='cel'?15:7;for(let i=0;i<p.length;i+=4){const n=(r()-.5)*A;p[i]+=n;p[i+1]+=n;p[i+2]+=n;}c.putImageData(d,0,0);}
// ---------- frame 2: close-up ----------
function face(st){S={...STY[st]};const ink=st==='ink',cd=st==='code',r=rnd(9);
 if(ink){c.fillStyle='#fafaf4';c.fillRect(0,0,W,H);for(let i=0;i<150;i++){const a=r()*6.28,R=520+r()*200,w=.004+r()*.014;c.fillStyle='#000';c.fill(poly([[720+Math.cos(a)*R,520+Math.sin(a)*R],[720+Math.cos(a-w)*1500,520+Math.sin(a-w)*1500],[720+Math.cos(a+w)*1500,520+Math.sin(a+w)*1500]]));}}
 else if(cd){c.fillStyle='#000';c.fillRect(0,0,W,H);code(0,0,W,H,26,.95,'#1cff66','#e8fff0',5,.75);glow(420,420,620,'rgba(20,160,70,.35)');}
 else{const g=c.createLinearGradient(0,0,W,H);g.addColorStop(0,'#3f6a50');g.addColorStop(.38,'#0b231d');g.addColorStop(1,'#000');c.fillStyle=g;c.fillRect(0,0,W,H);glow(180,170,560,'rgba(190,255,205,.55)');c.fillStyle='#040a09';for(const x of [40,330,1130,1400])c.fillRect(x,0,26,H);c.fillRect(0,250,W,14);c.save();c.globalAlpha=.9;heli(1190,190,.5);c.restore();}
 const D=(p,o)=>cel(p,o.b,{sh:0,rim:0,lw:o.lw||5,...o});const K=ink?'#000':cd?'#000':'#070d0e';
 // back hair
 D(blob([[480,250],[420,400],[392,540],[352,650],[262,742,1],[392,716],[352,800,1],[466,744],[470,828,1],[560,752],[700,700],[846,690],[866,760,1],[900,660],[928,700,1],[926,540],[920,380],[840,220],[660,160]]),{b:S.hair,rim:cd?6:0});
 // coat and neck
 const neck=blob([[596,690],[588,860],[540,960],[840,980],[770,880],[768,740]]);D(neck,{b:S.skin});inside(neck,()=>{c.fillStyle=S.shadow;c.fill(blob([[560,690],[600,770],[700,850],[690,1000],[900,1000],[860,680]]));});
 const cL=blob([[596,768,1],[520,790],[440,850],[230,930],[60,1090,1],[760,1090,1],[700,960],[628,880]]),cR=blob([[786,784,1],[850,820],[910,872],[1130,950],[1320,1090,1],[700,1090,1],[730,980],[770,880]]);
 for(const p of [cR,cL])D(p,{b:S.coat,rim:9,rx:-.6,ry:-.8,rimc:S.name==='ink'?'#fff':S.rim,lw:6});inside(cL,()=>{pen([590,800],[600,930],[690,1090],20,S.coatHi);pen([440,870],[330,960],[260,1090],16,S.coatHi);pen([520,820],[470,950],[480,1090],8,S.coatHi);});inside(cR,()=>{pen([800,820],[790,940],[740,1090],10,S.coatHi);pen([960,900],[1010,980],[1020,1090],7,S.coatHi);});
 // face
 const f=blob([[500,380],[498,500],[508,590],[536,672],[598,750],[676,812],[716,812],[764,756],[806,674],[830,606],[826,556],[842,500],[850,400],[790,290],[600,280]]);D(f,{b:S.skin,lw:6});
 inside(f,()=>{const sh=ink?'#000':cd?'#000':'#1b1410',m=blob([[870,260],[770,300],[792,430],[752,500],[770,560],[756,612],[778,640,1],[744,652],[752,690],[724,716],[748,742],[700,830],[900,860]]);if(!ink&&!cd){c.fillStyle='#8a6550';c.fill(blob([[870,240],[740,300],[764,430],[724,500],[742,560],[724,610],[752,650],[722,700],[700,740],[640,850],[900,860]]));c.fill(blob([[480,300],[860,280],[850,440],[800,452],[700,440],[600,452],[500,470]]));}c.fillStyle=sh;c.fill(m);c.fill(blob([[480,300],[880,280],[860,425],[790,436],[740,410],[690,436],[620,408],[570,440],[490,436]]));if(cd){cres(f,9,5,'#8dffac');}});
 // ear
 const e=blob([[508,520],[474,500],[462,540],[476,600],[506,622]]);D(e,{b:S.skin,lw:5});pen([496,530],[474,550],[494,596],6,S.shadow);
 // eyes, looking over the glasses
 const eye=(x,y,w,h,k)=>{const p=blob([[x-w,y+6,1],[x-w*.4,y-h],[x+w*.45,y-h*.95],[x+w,y-2,1],[x+w*.5,y+h*.75],[x-w*.4,y+h*.8]]);c.fillStyle=ink?'#fff':cd?'#0b3a1c':'#dfe6d8';c.fill(p);inside(p,()=>{c.fillStyle=S.eye;c.beginPath();c.ellipse(x+w*.14,y-2,w*.36,h*1.02,0,0,7);c.fill();c.fillStyle='#000';c.beginPath();c.ellipse(x+w*.16,y-1,w*.17,h*.55,0,0,7);c.fill();c.fillRect(x-w,y-h-4,w*2,h*.62);c.strokeStyle='#000';c.lineWidth=4;c.beginPath();c.ellipse(x+w*.14,y-2,w*.36,h*1.02,0,0,7);c.stroke();c.fillStyle='#fff';c.beginPath();c.ellipse(x-w*.04,y-h*.32,w*.10,h*.2,0,0,7);c.fill();});
  c.fillStyle='#000';c.fill(blob([[x-w-10*k,y+10,1],[x-w*.5,y-h-4],[x+w*.4,y-h-5],[x+w+14*(k>0?1:.6),y-10,1],[x+w*.45,y-h+9],[x-w*.4,y-h+9]]));pen([x-w*.6,y+h*.95],[x,y+h*1.1],[x+w*.7,y+h*.7],2.5,'#000');};
 eye(622,526,64,32,1);eye(786,522,45,30,.6);const br=cd?'#8dffac':'#000';pen([548,482],[610,448],[700,478],11,ink?'#fff':br);pen([752,476],[796,448],[838,466],9,ink?'#fff':br);if(ink||st==='cel'){}
 // glasses slid down the nose
 const g1=blob([[546,582],[620,574],[702,584],[700,628],[662,660],[592,656],[554,628]]),g2=blob([[744,584],[800,574],[846,578],[842,622],[814,648],[770,646],[746,620]]);for(const [g,s] of [[g1,3],[g2,7]]){D(g,{b:cd?'#02160a':'#010202',lw:6});inside(g,()=>{if(!ink)code(540,560,860,670,15,1,S.acc,'#fff',s,.95);else{c.fillStyle='#fff';c.fill(poly([[590,560],[624,560],[592,670],[566,670]]));c.fill(poly([[776,560],[792,560],[774,670],[762,670]]));}c.fillStyle='rgba(255,255,255,.16)';c.fill(poly([[560,560],[640,560],[590,680],[530,680]]));});c.strokeStyle=ink?'#000':cd?'#b8ffc8':'#0a1010';c.lineWidth=7;c.stroke(g);if(st==='cel'){c.strokeStyle='#9fc8ac';c.lineWidth=2;c.stroke(g);}}
 line([[702,596],[722,588],[744,596]],7,cd?'#b8ffc8':'#0a1010');line([[548,592],[486,560]],8,cd?'#b8ffc8':'#0a1010');
 // nose, mouth, cut
 const ln=cd?'#8dffac':'#000';pen([740,650],[752,664],[728,672],4,ln);pen([674,726],[708,719],[744,724],4.5,ln);pen([690,747],[706,752],[722,747],2.5,ln);if(!ink&&!cd)pen([686,733],[708,741],[734,732],4,'#a8604e');pen([566,676],[588,684],[606,702],3.5,ink?'#000':S.streak);
 // front hair, sharp clumps
 const hair=blob([[470,640,1],[452,540],[446,420],[466,300],[540,204],[640,160],[604,96],[540,84,1],[640,86],[676,150],[708,104],[770,86,1],[728,126],[724,156],[816,182],[890,260],[924,380],[930,520],[916,640,1],[884,560],[866,450],[850,560,1],[822,470],[800,390],[784,506,1],[744,440],[722,370],[706,528,1],[654,440],[634,372],[604,520,1],[564,440],[548,392],[520,470],[500,560]]);D(hair,{b:S.hair,lw:6,rim:cd?5:0});
 inside(hair,()=>{const h=S.hairHi;c.fillStyle=h;c.fill(poly([[470,356],[500,300],[512,338],[552,268],[560,314],[618,244],[622,292],[690,232],[690,280],[756,236],[752,284],[818,262],[812,306],[866,304],[858,340],[904,360],[866,372],[850,346],[812,346],[800,312],[752,330],[744,300],[690,322],[680,292],[628,334],[618,304],[566,358],[552,328],[516,392],[504,352]]));for(const [a,m,b,w] of [[[600,500],[606,420],[640,340],7],[[776,490],[770,420],[748,340],7],[[846,540],[850,450],[826,350],7],[[474,600],[466,480],[494,400],7],[[906,600],[904,480],[876,390],6]])pen(a,m,b,w,h);if(!cd)pen([704,524],[676,350],[690,160],30,S.streak);else pen([704,524],[676,350],[690,160],26,S.streak);if(ink){pen([704,524],[676,350],[690,160],20,'#3dff7a');}});
 // rim from the light behind
 if(!ink)for(const p of [hair])cres(p,6,5,st==='cel'?'rgba(200,255,214,.75)':'#d8ffe0');
 // rain
 if(!cd)for(let i=0;i<70;i++){const x=r()*W,y=r()*H,l=40+r()*110;pen([x,y],[x-l*.07,y+l*.5],[x-l*.14,y+l],1.6,ink?(i%2?'#000':'#fff'):'rgba(200,240,210,.55)');}
 // letterbox and subtitle
 c.fillStyle='#000';c.fillRect(0,0,W,74);c.fillRect(0,H-150,W,150);c.font='700 46px Saira,sans-serif';c.textAlign='center';c.fillStyle='#fff';c.fillText("There's no floor here. There never was.",W/2,H-64);const sv=S;S=sv;finish();}
async function draw(id,st){const cv=document.getElementById('v');cv.width=W;cv.height=H;c=cv.getContext('2d',{willReadFrequently:true});await document.fonts.load('800 30px Saira');await document.fonts.load('700 30px Saira');({lobby,face})[id](st);}
