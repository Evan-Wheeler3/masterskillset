// Mission 2: across the rooftops to Juno.
'use strict';
const M2={n:2,start:[1,48.2,75.2,107.6],title:'Happy New Year, Again',retry:['s01','s02','s03'],snow:1,camX:[1.5,160],
 y:x=>(roofAt(x)||LEDGE[0])[2],span:x=>{const q=roofAt(x);return q?[q[0]+.35,q[1]-.35]:null;},exit:e=>STAIRS.reduce((a,b)=>Math.abs(b-e.x)<Math.abs(a-e.x)?b:a),
 stage(){only(ROOFS,far,SNOWF);SOLID.length=0;SOLID.push(...SOLID2);ROOFS.spot.visible=false;MUS.strings=.3;},
zones:[
{ // learn to cross a gap and go under a duct
 quiet:1,go(P){P.done=false;P.minX=-1.5;P.gate=null;MUS.drums=.7;P.hint=['Get to the red sign'];if(!P.tries)P.at(.6,()=>{});},
 obs:[[12.6,'jump','Jump'],[29.4,'jump','Jump'],[33.6,'slide','Slide']],
 tick(P){const m=P.me;for(const e of [22,43])if(m.x>e-1.5&&m.x<e-.3&&m.ground&&m.vx>1)P.lesson('gap','jump','Jump to the next roof!');if(m.x>31.4&&m.x<32.4&&m.st==='move'&&m.ground)P.lesson('runslide','slide','Slide under it!');if(m.x>48&&m.ground)P.next();},
 hud(P,scr){for(const [x,b,t] of this.obs)if(x>P.me.x-.5&&x<P.me.x+7)badgeAt(scr,b,x,M2.y(x)+(b==='jump'?1.5:2.75),t);}},
{ // they come up the stairs
 go(P){P.minX=46.8;P.gate=70;waves(P,[
  {w:[['gun',57.5,0,0,{z:-2.4}],['rush',57.7,0,0,{z:-2.4}]],gap:1.3,wait:.5,say:['o04','o05','o06'],hint:['They are coming out of the stairs']},
  {w:[['shield',69,0,0,{z:-2.4}],['gun',57.5,0,0,{z:-2.4}],['rush',57.5,0,0,{z:-2.4}]],gap:1.3,hint:['@melee','Break the shield']},
  {w:[['rush',69,0,0,{z:-2.4}],['gun',69,0,0,{z:-2.4}],['shield',57.5,0,0,{z:-2.4}],['rush',57.5,0,0,{z:-2.4}]],gap:1.1,hint:['@focus','Slow motion','@slide','Dodge']}]);},
 tick(P,dt){waved(P,dt,()=>{MUS.heli=.5;P.hint=['@move','Keep going'];});if(P.done&&P.me.x>74.6&&P.me.ground)P.next();}},
{ // the searchlight. Being behind something is always safe
 quiet:1,go(P){P.done=false;P.minX=73.9;P.gate=null;P.see=0;P.sT=0;P.cx=86;P.hot=0;P.told=0;MUS.heli=.9;MUS.drums=.35;MUS.synth=.2;P.hint=['Run from cover to cover. Stop and hide when the light comes back'];if(!P.tries)SUB.say('o07');},
 hid:x=>HIDE.some(([a,b])=>x>a&&x<b),
 tick(P,dt){const m=P.me;P.sT+=dt;const w=[.95,1.3,1.6][SET.diff];P.open=this.hid(m.x)&&Math.abs(m.vx)<2.5?0:Math.min(2,(P.open||0)+dt);const amp=6.2*(1-ez((P.open-[1.6,1.1,.8][SET.diff])/.8));if(P.hot<=0)P.cx=damp(P.cx,m.x+(amp>3?1:0)+m.vx*.42,2.4,dt);const lx=P.hot>0?P.lx=damp(P.lx,m.x,[3.5,7,9][SET.diff],dt):P.lx=P.cx+amp*Math.sin(P.sT*w+3.4),y=M2.y(cl(lx,74,106)),r=1.8;setHeli(P.cx+n1(P.sT,2),6.4+Math.sin(P.sT*1.1)*.2,-11,.2,.04,U.time.value,_w.set(lx,y,Z),1);const S=ROOFS.spot;S.visible=true;S.position.set(lx,y+.02,Z-.1);S.scale.set(r*1.15,r*1.5,1);P.safe=this.hid(m.x);
  const lit=Math.abs(lx-m.x)<r+.1&&!P.safe&&P.hot<=0&&!P.teach;P.see=cl(P.see+(lit?dt*[2.2,3.8,5.5][SET.diff]:-dt*.8));if(lit&&!this.on){AU.fx('lock');}this.on=lit;
  if(P.see>=1&&P.hot<=0){P.hot=[2.2,3.2,4][SET.diff];P.see=0;P.told=1;AU.fx('tele');SUB.clear();SUB.say('o08');P.sn=.75;}
  if(P.hot>0){P.hot-=dt;P.sn-=dt;if(P.sn<=0){P.sn=.07;P.strike(P.lx+rr(-.5,.5),false);if(Math.abs(P.lx-m.x)<1.3&&!P.safe)P.ouch(1.5,Math.sign(m.vx)||1);}if(P.hot<=0||P.safe){P.hot=0;P.see=0;P.sT=Math.PI/w;}}
  if(m.x>105.2){S.visible=false;heliOff();P.next();}},
 hud(P,scr){const m=P.me,[x,y]=scr(m.x,m.y+2.05);if(P.safe)out('HIDDEN',x,y,24,GR,'center');else if(P.hot>0)out('RUN!',x,y,34,'#ff5a48','center');else if(P.see>.02){c.fillStyle='#000';c.fillRect(x-42,y-14,84,16);c.fillStyle='#ffb46a';c.fillRect(x-39,y-11,78*P.see,10);}},
 bot(I,b,B_,run){const P=PLAY,m=P.me,hid=this.hid(m.x),w=[.95,1.3,1.6][SET.diff],far_=Math.abs(P.lx-m.x);const nx=HIDE.find(h=>h[0]>m.x+.3);if(BOT.kind==='dash'||P.hot>0||!hid||far_>3.5&&Math.sign(P.lx-m.x)*Math.cos(P.sT*w+3.4)>0||far_>5)run();},
 cam(P){return{z:7.2,y:.5,ty:.45,fov:40,yaw:-.04,x:1.2};}},
{ // do not fight, run
 quiet:1,go(P){P.done=false;P.minX=104;P.gate=null;MUS.drums=1;MUS.synth=1;MUS.heli=.1;P.hint=['Run!'];if(!P.tries)SUB.say('o09','o10');else SUB.say('o10');P.lag=0;P.at(P.tries?.2:2.6,()=>{for(let i=0;i<3;i++){const e=P.spawn('rush',P.me.x-7.5-i*1.2,{y:M2.y(P.me.x-8)});if(e){e.st='pack';e.y=(roofAt(e.x)||LEDGE[3])[2];e.f=1;e.no=i;}}});},
 obs:[[114.8,'jump','Jump'],[120.6,'slide','Slide'],[125,'jump','Jump'],[136.4,'jump','Jump'],[141.2,'slide','Slide'],[146.2,'jump','Jump'],[150.6,'slide','Slide']],
 tick(P,dt){const m=P.me;if(m.x>154.2&&m.ground&&m.st!=='dead'){for(const e of EN){e.on=false;e.p.root.visible=false;}STORY.twoEnd();}},
 hud(P,scr){for(const [x,b,t] of this.obs)if(x>P.me.x-.5&&x<P.me.x+8)badgeAt(scr,b,x,M2.y(x)+(b==='jump'?1.55:2.75),t);},
 cam(){return{z:6.6,x:1.0,yaw:-.08,roll:-.02,fov:41};}}]};
