// The playing field as one full-screen picture: space, the hole at the bottom, planets, lines and the ship.
export const MANY = 9, RH = 9;
export const LENS = `
const float RH=${RH.toFixed(1)}; uniform vec3 uCam; uniform float uHole;
vec2 hub(){ return vec2(0.,uHole-RH); }
float bend(float d){ float q=RH/max(d,RH*.9); q*=q; return 2.6*q*q*q; }
// Light from a place near the hole seems to come from further out
vec2 seen(vec2 p){ vec2 c=hub(), v=p-c; float d=max(length(v),.01), e=d; for(int i=0;i<4;i++) e=d+bend(e); return c+v/d*e; }`;
export const FIELD = LENS + `
uniform vec4 uP[${MANY}],uQ[${MANY}]; uniform vec4 uShip,uAim,uTie; uniform vec3 uAimC; uniform float uBest,uSpeed,uHalf,uDanger;
vec3 back(vec2 w){ vec3 c=vec3(.006,.008,.026); vec2 q=w*.055+vec2(0.,uCam.y*.030); float n=fbm(vec3(q*1.6,2.)), m=fbm(vec3(q*3.+n*2.,7.)), k=noise(vec3(q*.55,11.));
 c+=mix(vec3(.02,.10,.20),vec3(.17,.03,.19),smoothstep(.3,.7,k))*pow(smoothstep(.3,.85,n*.6+m*.5),1.6)*.95; c+=vec3(.25,.12,.20)*pow(m*n*1.9,5.)*.5;
 for(int i=0;i<3;i++){ float s=1.5+float(i)*1.3; vec2 g=(w+vec2(0.,uCam.y*(float(i)*.24+.1)))*s*.62,id=floor(g); float h=hash(vec3(id,float(i))); if(h>.90){ vec2 o=fract(g)-.5-(vec2(hash(vec3(id,3.)),hash(vec3(id,5.)))-.5)*.7; o.y/=1.+uSpeed*(3.-float(i)*.8); c+=exp(-dot(o,o)*(420.-float(i)*60.))*mix(vec3(1.,.75,.55),vec3(.6,.8,1.),hash(vec3(id,9.)))*(h-.9)*7.; } } return c; }
vec3 ground(vec3 n,float look,float kind,float seed,float worn,float r,out float glow,out vec3 burn){
 float a=uTime*.22+seed; vec3 q=n; q.xy*=rot(.35); q.xz*=rot(a); vec3 s=q*1.7+seed; glow=0.; burn=vec3(0.); vec3 c;
 if(kind>1.5){ float f=fbm(s*1.4),e=abs(noise(s*2.3+f)-.5)*2.; float cr=smoothstep(.05+.35*worn,.0,e); c=mix(vec3(.20,.17,.20),vec3(.42,.36,.38),f); burn=vec3(1.,.24,.05)*cr*(1.+5.*worn); return c*(1.-cr); }
 if(kind>.5){ float f=fbm(s*2.+fbm(s*3.)*1.5); c=mix(vec3(.75,.34,.05),vec3(1.,.80,.36),smoothstep(.3,.7,f)); burn=vec3(1.,.55,.14)*.35*smoothstep(.45,.75,f)+vec3(.14,.07,.01); glow=1.; return c; }
 if(look<.5){ float w=fbm(s*1.5); float b=noise(vec3(q.y*6.5+w*1.3,seed,1.))*.65+noise(vec3(q.y*17.+w*2.,seed,4.))*.35; c=mix(vec3(.52,.20,.10),vec3(.96,.80,.58),smoothstep(.25,.75,b)); return mix(c,vec3(.85,.42,.22),smoothstep(.62,.75,noise(q*vec3(2.,5.,2.)+seed))*.5); }
 if(look<1.5){ float h=fbm(s*1.5); c=mix(vec3(.01,.08,.28),vec3(.02,.34,.46),smoothstep(.3,.52,h)); c=mix(c,mix(vec3(.16,.36,.12),vec3(.55,.45,.26),smoothstep(.55,.7,h)),smoothstep(.52,.54,h)); float cl=fbm(s*2.2+vec3(uTime*.05,9.,0.)); return mix(c,vec3(.95),smoothstep(.52,.72,cl)*.9); }
 if(look<2.5){ float f=fbm(s*2.2), e=abs(fbm(s*1.6+3.)-.48); c=mix(vec3(.05,.035,.045),vec3(.20,.12,.11),f); burn=mix(vec3(1.,.12,.02),vec3(1.,.55,.12),smoothstep(.03,.0,e))*smoothstep(.055,.0,e)*1.7; return c; }
 if(look<3.5){ float f=fbm(s*1.6),e=abs(fbm(s*3.+f)-.5); c=mix(vec3(.50,.66,.92),vec3(.93,.96,1.),f); return mix(c,vec3(.16,.25,.62),smoothstep(.035,.0,e)*.8); }
 float w=fbm(s*1.2+uTime*.03), b=noise(vec3(q.y*4.+w*3.5,seed,2.)); c=mix(vec3(.28,.07,.42),vec3(.98,.42,.55),smoothstep(.2,.7,b)); return mix(c,vec3(1.,.80,.66),smoothstep(.65,.85,b)); }
vec3 air(float look,float kind){ return kind>1.5?vec3(1.,.28,.12):kind>.5?vec3(1.,.66,.2):look<.5?vec3(1.,.62,.36):look<1.5?vec3(.25,.65,1.):look<2.5?vec3(1.,.25,.08):look<3.5?vec3(.55,.75,1.):vec3(1.,.38,.68); }
float seg(vec2 p,vec2 a,vec2 b,out float t){ vec2 v=b-a; t=clamp(dot(p-a,v)/max(dot(v,v),1e-4),0.,1.); return length(p-a-v*t); }
void main(){ vec2 w=uCam.xy+(gl_FragCoord.xy/uRes-.5)*vec2(uRes.x/uRes.y,1.)*uCam.z, c=hub(), v=w-c; float d=length(v), px=uCam.z/uRes.y, shade=1.; vec2 raw=w; w=c+v/d*(d-bend(d));
 float heat=smoothstep(17.,0.,w.y-uHole); vec3 col=back(w)*(1.-.4*heat);
 // walls
 float wx=abs(abs(w.x)-uHalf); col+=vec3(.15,.40,.75)*(exp(-wx*9.)*.22+smoothstep(px*1.5,0.,wx)*.35)*(.55+.45*sin(w.y*3.))*step(abs(w.x),uHalf+1.5); if(abs(w.x)>uHalf) col*=.5;
 if(uBest>1.){ float y=abs(w.y-uBest); col+=vec3(1.,.78,.35)*(smoothstep(px*1.6,0.,y)*step(.5,fract(w.x*1.4))*.8+exp(-y*5.)*.10)*step(abs(w.x),uHalf); }
 int hit=-1; float hd=9.;
 for(int i=0;i<${MANY};i++){ vec4 p=uP[i],q=uQ[i]; if(p.z<=.01) continue; vec2 o=w-p.xy; float l=length(o), e=l/p.z; if(l>p.z*2.+3.2) continue; vec3 a=air(q.x,q.y);
  if(e<1.) { hit=i; hd=e; } else { float g=exp(-(e-1.)*6.5); col+=a*g*(.34+.22*heat)*(q.y>.5?1.7:1.); }
  float ring=abs(l-abs(q.w)), on=step(0.,q.w)*step(.1,q.w); float an=atan(o.y,o.x); float dash=smoothstep(.35,.5,abs(fract(an*6.366/3.+uTime*.25)-.5)*2.); // the reach of this planet
  col+=mix(vec3(.45,.62,.95)*.16*dash,vec3(.45,1.,.75)*.9,on)*smoothstep(px*1.7,0.,ring)*step(.1,abs(q.w)); col+=on*vec3(.25,1.,.65)*.05*smoothstep(abs(q.w),abs(q.w)*.6,l); }
 if(hit>=0){ vec4 p=uP[hit],q=uQ[hit]; vec2 o=(w-p.xy)/p.z; vec3 n=vec3(o,sqrt(max(0.,1.-hd*hd))); float glow; vec3 burn, g=ground(n,q.x,q.y,p.w,q.z,p.z,glow,burn), a=air(q.x,q.y);
  vec3 L=normalize(vec3(-.55,.62,.62)); float dif=smoothstep(-.12,1.,dot(n,L)); float under=pow(max(dot(n,normalize(vec3(-w.x*.05,-1.,.15))),0.),1.5)*heat; float f=pow(1.-n.z,2.6);
  vec3 s=g*(dif*1.35+vec3(.035,.045,.09))+g*vec3(1.,.42,.12)*under*2.6+a*f*(dif*.9+.14+under)+burn; if(q.x>.5&&q.x<1.5&&q.y<.5) s+=pow(max(dot(reflect(-L,n),vec3(0.,0.,1.)),0.),30.)*.5; float edge=smoothstep(1.,1.-px*1.6/p.z,hd); col=mix(col,s,edge); }
 // rings of the gas giants, in front below and behind above
 for(int i=0;i<${MANY};i++){ vec4 p=uP[i],q=uQ[i]; if(p.z<=.5||q.x>.5||q.y>.5) continue; vec2 o=(w-p.xy)/p.z; o*=rot(-.42); float e=length(vec2(o.x,o.y*3.6)); if(e<1.28||e>1.95||(o.y>0.&&length(o)<1.)) continue; float b=noise(vec3(e*16.,p.w,0.)); col=mix(col,vec3(.95,.72,.50)*(.35+.6*b),smoothstep(1.28,1.34,e)*smoothstep(1.95,1.85,e)*(.25+.6*b)*.85); }
 // tie to the planet, and the line you would fly
 float t, l; if(uTie.w>.0){ l=seg(w,uTie.xy,uShip.xy,t); col+=vec3(.45,.85,1.)*uTie.w*(smoothstep(px*2.2,0.,l)*.8+exp(-l*14.)*.35)*(.55+.45*sin(t*22.-uTime*20.)); }
 if(uAim.w>.01){ vec2 a=uShip.xy, b=a+uAim.xy*uAim.z; l=seg(w,a,b,t); float s=t*uAim.z; col+=uAimC*uAim.w*smoothstep(.075+px,.075-px,length(vec2((fract(s*1.6-uTime*2.)-.5)/1.6,l)))*smoothstep(.3,.9,s)*(1.-.6*t)*1.5; }
 // the ship: a bright dart
 if(uShip.w>0.){ vec2 o=w-uShip.xy; float ca=cos(uShip.z),sa=sin(uShip.z); o=vec2(o.x*ca+o.y*sa,-o.x*sa+o.y*ca)/1.45; float y=abs(o.y); float body=max(o.x*.42+y*.91-.17,-o.x-.22+y*.55); col+=vec3(.35,.75,1.)*exp(-dot(o,o)*5.)*.6; float j=exp(-pow(y*9.,2.))*smoothstep(-.25,-.3,o.x)*smoothstep(-.75-.6*uSpeed,-.25,o.x); col+=mix(vec3(.2,.5,1.),vec3(1.),j)*j*3.5; col=mix(col,mix(vec3(.86,.93,1.)*1.5,vec3(.30,.42,.62),smoothstep(-px,px,o.y)),smoothstep(px,-px,body)); }
 col+=vec3(.9,.10,.02)*uDanger*pow(max(0.,1.-gl_FragCoord.y/uRes.y),3.)*.25;
 // the hole: everything ends in a wall of fire, and then nothing
 float r=d/RH; if(r<2.2){ float an=atan(v.x,v.y), tt=uTime*.10, f=fract(tt), g=fract(tt+.5), z=pow(r,-1.5)*2.6; float n=mix(fbm(vec3((an+g*z*.30)*6.,r*38.,3.)),fbm(vec3((an+f*z*.30)*6.+40.,r*38.,8.)),1.-abs(1.-2.*f));
  float body=smoothstep(1.02,1.07,r)*pow(smoothstep(1.72,1.03,r),1.8); float h=body*smoothstep(.22,.75,n+.24*body); vec3 fire=mix(vec3(1.,.13,.02),vec3(1.,.50,.15),smoothstep(.15,.55,h)); fire=mix(fire,vec3(1.,.88,.72),smoothstep(.62,1.05,h)); fire*=mix(1.5,.6,smoothstep(-.5,.5,an));
  col=mix(col,fire*h*(.55+1.3*h),clamp(h*1.15,0.,.94)); col+=vec3(1.,.30,.07)*.30*exp(-(r-1.)*4.)*step(1.,r); col*=smoothstep(.995,1.005,r); float e=(r-1.012)/max(.0035,px/RH*1.3); col+=vec3(1.,.82,.58)*1.9*exp(-e*e); }
 o=vec4(min(col,vec3(24.)),1.); }`;
