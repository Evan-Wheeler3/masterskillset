// Mission 1: the lobby of Tenma Tower. Where fights start, who is in them, and what is said.
'use strict';
const badgeAt=(scr,b,x,y,text)=>{const [a,d]=scr(x,y);if(a<-40||a>W+40)return;const w=badge(b,a-22,d,36);out(text,a-22+w/2,d+34,22,'#fff','center');};
const M1={n:1,start:[4,27.5,38,57.2,90],title:'The Fortieth Floor',retry:['r01','r02','r03','r04','r05'],
 stage(){only(LOBBY,far);SOLID.length=0;SOLID.push(...SOLID1);},
zones:[
{ // four men in suits. One new thing at a time
 go(P){P.minX=1;P.gate=24.5;waves(P,[
  {w:[['gun',8.7,0,1,{wait:99,z:-1.0}]],go(P){P.at(1.4,()=>P.lesson('shoot','shoot','Shoot. Hibiki aims for you.'));}},
  {w:[['rush',21.5]],say:['d01','d02'],wait:.5},
  {w:[['gun',17.8]],say:['d03','d04'],wait:1.2},
  {w:[['gun',18.6],['rush',21.5]],say:['d05'],wait:1.4,go(P){P.at(1.1,()=>{if(P.lesson('focus','focus','Hold this to slow down time. Everything slows down except you.'))0;SUB.say('d06');});}}]);},
 tick(P,dt){waved(P,dt,()=>{P.hint=['@move','Run to the right'];});if(P.done&&P.me.x>27)P.next();}},
{ // office workers hiding by the windows; the Collectors step into them
 go(P){P.minX=24;P.gate=38.2;P.civs([[31.2],[35.6],[29.4],[36.8],[33.8],[27.2]].filter((_,i)=>i>=[0,2,3,5][P.from||0]));if(P.from){const k=[0,2,3,5][P.from];P.civ=[...Array(k).fill(null),...P.civ];}waves(P,[
  {w:[['rush','civ',0],['gun','civ',1]],gap:1.6,go(P){P.hint=['They are taking over the bystanders!'];}},
  {w:[['shield','civ',2],['gun',37.8]],gap:1.2,say:['d07']},
  {w:[['gun','civ',3],['rush','civ',4]],gap:.8,hint:['@slide','Dodge','@melee','Punch']},
  {w:[['shield','civ',5],['gun',37.6],['rush',37.9]],gap:1.2}]);},
 tick(P,dt){waved(P,dt,()=>{P.hint=P.sawCode?null:['@code','Hold to see the code'];});if(P.done&&P.me.x>38)P.next();}},
{ // two on the balcony, then whoever is left
 go(P){P.minX=36;P.gate=56;P.civs([[45.2],[49.6],[52.6],[42.4]]);waves(P,[
  {w:[['gun',43.4,2.97],['gun',50.6,2.97]],gap:0,say:['d08'],hint:['@jump','then','@shoot','to dive']},
  {w:[['rush','civ',0],['rush','civ',2],['gun',55.4]],gap:1.1,hint:['@focus','Slow motion','@melee','Counter']},
  {w:[['shield','civ',1],['gun','civ',3],['rush',55.2],['gun',36.6]],gap:1.0}]);},
 tick(P,dt){waved(P,dt,()=>{MUS.heli=.45;SUB.say('f01');});if(P.done&&P.me.x>55.4)P.next();}},
{ // the run: gunfire walks up behind her and the windows go one by one
 quiet:1,go(P){P.done=false;P.minX=55;P.gate=null;MUS.heli=.9;MUS.synth=.9;P.fx=P.me.x-9;P.hx=P.me.x-3;P.sn=0;P.hint=['Run!'];AU.sfx('glassbig',.9);},
 obs:[[60.5,'jump','Jump'],[66.4,'slide','Slide'],[71.6,'jump','Jump'],[76.4,'slide','Slide'],[81,'jump','Jump']],
 tick(P,dt){const m=P.me,v=(5.0+(m.x-P.fx>9?1.4:0))*[.78,.92,1.05][SET.diff];P.fx+=v*dt;P.hx=damp(P.hx,m.x+1.2,2,dt);for(const [x,b] of this.obs)if(m.x>x-3.0&&m.x<x-1.6&&m.st==='move'&&m.ground)P.lesson('run'+b,b,b==='jump'?'Jump over it!':'Slide under it!');setHeli(P.hx+n1(U.time.value,3)*.5,3.0+n1(U.time.value,1)*.15,-11,.25,-.12,U.time.value,_w.set(P.fx,.2,Z),1);P.sn-=dt;if(P.sn<=0){P.sn=.05;P.strike(P.fx+rr(-.5,.3),true);}if(m.x<P.fx-.5)P.ouch(1,1),P.fx=m.x-4.5;for(let i=Math.floor((m.x+3)/BAY)-2;i<=Math.floor((m.x+2.2)/BAY);i++)if(!broken.has(i)&&R()<dt*9)smash(i,210,.85);P.shake=Math.max(P.shake,.03);if(m.x>89){P.next();}},
 hud(P,scr){for(const [x,b,t] of this.obs)if(x>P.me.x-.5&&x<P.me.x+9)badgeAt(scr,b,x,b==='jump'?1.75:1.95,t);},
 cam(P){return{z:6.6,x:1.7,yaw:-.10,roll:-.025,fov:42};}},
{ // Kuroda, then the thing outside the window
 quiet:1,go(P){P.done=false;P.minX=89;P.gate=108;P.ph=0;heliOff();MUS.heli=.15;MUS.drums=.9;MUS.synth=.9;P.hel=null;P.spawn('boss',101,{wait:P.metK?1.6:3.2});P.hint=null;P.boss.pick=0;if(!P.metK){SUB.clear();SUB.say('g01','g02');}P.metK=1;P.at(6,()=>P.hint=P=>P.ph?null:P.focus>.2?['He dodges bullets. Hold','@focus','and','@shoot']:['Low on slow motion. Counter him:','@melee']);},
 bar(P){return P.ph===0?['KURODA',P.boss.hp/P.boss.max]:P.hel?['HELICOPTER',P.hel.hp/P.hel.max]:['',0];},
 beaten(P,e){P.ph=1;e.st='gone';e.t=0;P.hint=null;SHOTS.length=0;BUL.forEach(b=>b.visible=false);GAME.slow=.2;P.ev=[];P.shake=.25;AU.sfx('boom',1);IN.rumble(1,1,400);for(let i=0;i<70;i++)pEmber.add(e.x+rr(-.3,.3),e.y+R()*1.8,Z,rr(-1.5,1.5),rr(1,6),rr(-.5,.8),rr(.8,1.8),.018,0,0,0);e.on=true;e.kind='gone';e.hp=0;e.st='dead';e.t=0;e.thread=0;e.vx=P.me.f*4;e.vy=2.6;e.p.gunright.visible=false;AIM[EN.indexOf(e)].visible=false;again(e,'Hit_Knockback',.8,.05,.02);SUB.clear();SUB.say('g05','g06');P.at(5.6,()=>{SUB.say('g07');P.heliBoss();P.at(2,()=>P.hint=['Shoot the rotor. Slow motion','@focus','helps']);P.at(14,()=>P.hint=null);});},
 tick(P,dt){if(P.hel&&P.hel.hp>0)P.strafe(P.hel,dt);},
 cam(P){return P.hel?{z:6.9,ty:.35,y:-.25,fov:44,yaw:-.08}:{z:6.2};}}]};
M=M1;
