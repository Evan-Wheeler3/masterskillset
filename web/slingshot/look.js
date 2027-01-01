// What the camera sees, as one full-screen picture: space, the black hole, planets, the lines on the flight plane and the ship.
// The flight plane is y = 0; rules.js calls its two directions x and y, here they are x and z.
export const MANY = 30, S = 3.1; // S: how large the hole is. Its disc reaches out to 11 * S
export const CAMERA = `
uniform vec3 uRo,uF,uS,uU; uniform float uZoom;`;
// The hole, the stars and the disc come from web/afterimage/pieces/horizon.js, where they are explained
const HOLE = `
vec3 sky(vec3 d){
  vec3 c=vec3(0.);
  for(int i=0;i<3;i++){ float s=38.+float(i)*47.; vec3 q=d*s,id=floor(q); float h=hash(id+float(i)*19.);
    if(h>.965){ vec3 w=fract(q)-.5-(vec3(hash(id+3.1),hash(id+7.7),hash(id+5.3))-.5)*.5; float b=exp(-dot(w,w)*(60.+float(i)*10.)); c+=b*mix(vec3(1.,.55,.3),vec3(.5,.7,1.),hash(id+1.))*pow((h-.965)/.035,4.)*5.; } }
  vec3 e=d; e.xy*=rot(.65); float band=exp(-e.y*e.y*9.); float n=fbm(e*3.+4.), m=fbm(e*8.+n*2.);
  c+=band*(vec3(.07,.06,.14)*n*n*1.6+vec3(.28,.13,.08)*pow(m,3.)*1.6)*smoothstep(.25,.62,n); c+=vec3(.003,.005,.012);
  return c; }
float streak(float r,float a,float ph){ float w=3.6*pow(r,-1.5)*ph; a-=w*6.; vec3 q=vec3(cos(a)*r*.55,sin(a)*r*.55,r*2.6); return fbm(q)*.65+.5*noise(vec3(cos(a)*2.,sin(a)*2.,r*9.)); }
vec4 disc(vec3 p,vec3 d){
  float r=length(p.xz); if(r<2.5||r>11.) return vec4(0.);
  float a=atan(p.z,p.x),t=uTime*.055,f=fract(t),g=fract(t+.5);
  float n=mix(streak(r,a,g),streak(r,a+2.,f),1.-abs(1.-2.*f)); // two turning copies take over from each other, so the spiral never winds up
  float body=smoothstep(2.5,3.2,r)*smoothstep(11.,5.,r), dens=body*smoothstep(.22,.8,n+.22*body);
  vec3 v=normalize(vec3(p.z,0.,-p.x))*sqrt(.5/(r-1.)); float dop=sqrt(1.-1.5/r)/(1.-dot(v,-d)*.82);
  float heat=pow(3./r,1.15)*dop; vec3 c=mix(vec3(1.,.16,.02),vec3(1.,.5,.16),smoothstep(.22,.62,heat)); c=mix(c,vec3(1.,.87,.7),smoothstep(.6,1.05,heat)); c=mix(c,vec3(.75,.87,1.),smoothstep(1.05,1.7,heat));
  return vec4(c*dens*pow(dop,3.)*pow(3./r,1.5)*(.5+2.8*n*n)*2.9,clamp(dens*1.15,0.,.96)); }
// Follows one ray past the hole. ro is in hole sizes. Gives the light of the disc, how much is left, and turns v to where the ray goes on
vec3 past(vec3 ro,inout vec3 v,inout float left){
  vec3 col=vec3(0.); float near=-dot(ro,v), c=dot(ro,ro)-196., q=near*near-c; if(q<0.) return col; float t=max(0.,near-sqrt(q)); if(near<0.&&c>0.) return col;
  vec3 x=ro+v*(t+dither(gl_FragCoord.xy)*.15), h=cross(x,v); float h2=dot(h,h), b=sqrt(h2), seen=1., soft=1.-smoothstep(7.5,13.6,b); bool fell=false;
  for(int i=0;i<170;i++){ float r2=dot(x,x), r=sqrt(r2); if(r<1.){ fell=true; break; } if(r>14.2&&dot(x,v)>0.) break; if(left<.02) break;
    float dt=clamp(r*.085,.03,1.1); dt=min(dt,.12+abs(x.y)*.6+max(0.,r-11.)*.5); v+=-1.5*soft*h2*x/(r2*r2*r)*dt; vec3 y=x+v*dt;
    if(x.y*y.y<0.){ vec3 p=mix(x,y,x.y/(x.y-y.y)); vec4 k=disc(p,normalize(v)); col+=left*k.rgb*seen; left*=1.-k.a*seen; if(b<2.75) seen=0.; }
    float rr=length(x.xz); if(rr>2.6&&rr<9.) col+=left*vec3(1.,.36,.1)*.010*dt*exp(-abs(x.y)*3.5)*(9./rr-1.); x=y; }
  float wide=max(.018,1.6*length(ro)/(uZoom*min(uRes.x,uRes.y))), off=(b-2.62)/wide; col+=left*vec3(1.,.72,.42)*.9*exp(-off*off); if(fell) left=0.; v=normalize(v); return col; }
`;
export const VIEW = CAMERA + HOLE + `
uniform vec4 uP[${MANY}],uQ[${MANY}]; uniform int uCount; uniform vec4 uShip,uAim,uTie; uniform vec3 uAimC; uniform float uBest,uSpeed,uLines,uShipSize;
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
float line(float d,float w){ return clamp(1.-d/w,0.,1.); }
void main(){
 vec2 u=screen(gl_FragCoord.xy); vec3 ro=uRo, rd=normalize(u.x*uS+u.y*uU+uZoom*uF), col=vec3(0.), v=rd; float px=2./(min(uRes.x,uRes.y)*uZoom), left=1.;
 // the nearest planet on this ray, and the glow of the air around every one
 float tp=rd.y<-.0005?-ro.y/rd.y:1e5, best=1e5, hazeT=0.; int hit=-1; vec3 haze=vec3(0.), deco=vec3(0.); vec2 q=ro.xz+rd.xz*tp; float w=px*tp/max(-rd.y,.15); vec4 ring=vec4(0.); float ringT=1e5;
 for(int i=0;i<${MANY};i++){ if(i>=uCount) break; vec4 p=uP[i],k=uQ[i]; vec3 o=vec3(p.x,0.,p.y)-ro; float m=dot(o,rd); float far=1.-smoothstep(84.,112.,length(o)); if(far<=0.) continue;
  if(m>0.){ float d2=dot(o,o)-m*m, r2=p.z*p.z; if(d2<r2){ float t=m-sqrt(r2-d2); if(t<best){ best=t; hit=i; } } else if(d2<r2*9.){ float e=sqrt(d2)/p.z; haze+=air(k.x,k.y)*exp(-(e-1.)*6.)*(k.y>.5?.8:.42)*far; }
   if(k.x<.5&&k.y<.5&&d2<r2*5.){ vec3 nr=normalize(vec3(.35,.85,.30)); float t=dot(o,nr)/dot(rd,nr); if(t>0.){ vec3 a=rd*t-o; float e=length(a)/p.z; if(e>1.35&&e<2.1&&t<ringT){ float b=noise(vec3(e*17.,p.w,0.)); ringT=t; ring=vec4(vec3(.95,.72,.50)*(.35+.7*b),smoothstep(1.35,1.42,e)*smoothstep(2.1,1.98,e)*(.2+.65*b)*far); } } } }
  if(tp<1e4&&k.w!=0.){ vec2 a=q-p.xy; float l=length(a), R=abs(k.w); if(l<R+1.){ float on=step(0.,k.w), dash=smoothstep(.3,.5,abs(fract(atan(a.y,a.x)*3.82+uTime*.25)-.5)*2.); deco+=far*(mix(vec3(.35,.55,.95)*.22*dash,vec3(.35,1.,.70)*1.1,on)*line(abs(l-R),w*1.5+.03)+on*vec3(.2,1.,.6)*.07*smoothstep(R,R*.5,l)); } } }
 // lines on the flight plane: a circle every 100 km around the hole, your best run in gold, the line you would fly, the tie to the planet
 float d0=length(q), t, l;
 if(tp<1e4&&uLines>0.){ float f=exp(-tp*.014)*uLines; float g=abs(fract(d0/10.-.0)-.5); g=(.5-g)*10.; deco+=vec3(.20,.42,.80)*.20*f*line(g,w*1.3+.02)*smoothstep(30.,44.,d0); if(uBest>40.){ float e=abs(d0-uBest); deco+=vec3(1.,.72,.28)*uLines*(line(e,w*2.+.06)*1.1+exp(-e*1.2)*.16); } }
 if(tp<1e4&&uTie.w>0.){ l=seg(q,uTie.xy,uShip.xy,t); deco+=vec3(.45,.85,1.)*uTie.w*(line(l,w*1.5+.05)+exp(-l*5.)*.25)*(.55+.45*sin(t*24.-uTime*20.)); }
 if(tp<1e4&&uAim.w>0.){ l=seg(q,uShip.xy,uShip.xy+uAim.xy*uAim.z,t); float s=t*uAim.z; deco+=uAimC*uAim.w*1.5*smoothstep(.20+w,.20-w,length(vec2((fract(s*.62-uTime*2.)-.5)/.62,l)))*smoothstep(1.,2.5,s)*(1.-.5*t); }
 // the hole and the sky behind it
 vec3 glow=past(ro/${S.toFixed(2)},v,left); float warm=exp(-length(cross(ro,rd))*.035)*step(0.,-dot(ro,rd)+20.); float clear=dot(ro,rd)<0.?smoothstep(3.,19.,length(cross(ro,rd))/${S.toFixed(2)}):1.; clear=mix(.14,1.,clear); col=sky(v)*left*1.15*clear+glow+vec3(1.,.35,.10)*warm*.03;
 { vec3 e=v; float n=fbm(e*2.2+1.3), m=fbm(e*5.+n*2.2); col+=left*clear*mix(vec3(.015,.07,.15),vec3(.085,.02,.11),smoothstep(.35,.65,noise(e*1.6+5.)))*pow(smoothstep(.3,.8,n*.6+m*.5),1.5)*.5; }
 float front=dot(ro,ro)>${(196 * S * S).toFixed(0)}.?-dot(ro,rd)-40.:1e5; bool over=hit<0||front<best; // the hole stands in front of planets behind it
 col+=deco*(tp<best?1.:0.)*left; col+=haze*mix(1.,left,step(front,40.));
 if(hit>=0&&(!(front<best)||left>.5)){ vec4 p=uP[hit],k=uQ[hit]; vec3 c=vec3(p.x,0.,p.y), x=ro+rd*best, n=(x-c)/p.z; float g0; vec3 burn, g=ground(n,k.x,k.y,p.w,k.z,p.z,g0,burn), a=air(k.x,k.y);
  vec3 L=normalize(vec3(-c.xz/length(c),.0).xzy*.75+vec3(0.,.55,0.)+uS*.45); float dif=smoothstep(-.15,1.,dot(n,L)), f=pow(1.-max(dot(n,-rd),0.),2.8); vec3 s=g*(dif*vec3(1.45,1.3,1.12)+vec3(.035,.05,.10))+a*f*(dif*.9+.22)+burn;
  if(k.x>.5&&k.x<1.5&&k.y<.5) s+=pow(max(dot(reflect(rd,n),L),0.),30.)*.6; float far=smoothstep(112.,74.,length(c-ro)), m=dot(c-ro,rd), rim=(p.z-sqrt(max(dot(c-ro,c-ro)-m*m,0.)))/(px*best*1.3); col=mix(col,s,clamp(rim,0.,1.)*far); }
 if(ringT<best) col=mix(col,ring.rgb*1.1,ring.a);
 // the ship: a bright dart lying on the plane, with its light around it
 if(uShip.w>0.){ vec3 o=vec3(uShip.x,0.,uShip.y)-ro; float m=dot(o,rd), d=sqrt(max(dot(o,o)-m*m,0.))/uShipSize; if(m>0.&&!(front<m-60.&&left<.5)){ col+=vec3(.35,.75,1.)*(exp(-d*d*.9)*.55+exp(-d*1.6)*.25);
  if(tp<1e4){ vec2 a=(q-uShip.xy)/uShipSize; float ca=cos(uShip.z),sa=sin(uShip.z); a=vec2(a.x*ca+a.y*sa,-a.x*sa+a.y*ca); float y=abs(a.y), e=w/uShipSize, body=max(a.x*.42+y*.91-.50,-a.x-.62+y*.55); float j=exp(-pow(y*3.2,2.))*smoothstep(-.6,-.9,a.x)*smoothstep(-2.-2.4*uSpeed,-.7,a.x); col+=mix(vec3(.2,.5,1.),vec3(1.),j)*j*3.2; col=mix(col,mix(vec3(.9,.95,1.)*1.7,vec3(.30,.42,.66),smoothstep(-e,e,a.y)),smoothstep(e,-e,body)); } } }
 o=vec4(min(col,vec3(24.)),1.); }`;
