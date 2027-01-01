// A black hole. Every ray of light is bent step by step by the real equation for light near a mass that does not spin,
// so the ring over the top is the far side of the disc, seen around the hole.
export default {
  id: 'event-horizon', name: 'Event horizon', hint: 'Drag to orbit', ink: '#ffd9a8', scale: .8, bloom: .9, expose: 1, view: [.5, .13],
  make(k) {
    const p = k.program(`
uniform vec2 uView;
vec3 sky(vec3 d){
  vec3 c=vec3(0.);
  for(int i=0;i<3;i++){ float s=38.+float(i)*47.; vec3 q=d*s,id=floor(q); float h=hash(id+float(i)*19.);
    if(h>.965){ vec3 w=fract(q)-.5-(vec3(hash(id+3.1),hash(id+7.7),hash(id+5.3))-.5)*.5; float b=exp(-dot(w,w)*(60.+float(i)*10.)); c+=b*mix(vec3(1.,.55,.3),vec3(.5,.7,1.),hash(id+1.))*pow((h-.965)/.035,4.)*5.; } }
  vec3 e=d; e.xy*=rot(.65); float band=exp(-e.y*e.y*9.); float n=fbm(e*3.+4.), m=fbm(e*8.+n*2.);
  c+=band*(vec3(.10,.07,.16)*n*n*2.2+vec3(.28,.13,.08)*pow(m,3.)*1.6)*smoothstep(.25,.62,n); c+=vec3(.003,.005,.012);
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
void main(){
  vec2 u=screen(gl_FragCoord.xy); float port=smoothstep(1.,.5,uRes.x/uRes.y); u*=rot(.16+.5*port*.6);
  float ay=uView.x+uTime*.02, ax=uView.y, R=mix(15.,19.,port);
  vec3 ro=R*vec3(cos(ax)*sin(ay),sin(ax),cos(ax)*cos(ay)), f=-normalize(ro), s=normalize(cross(f,vec3(0.,1.,0.))), q=cross(s,f);
  vec3 d=normalize(u.x*s+u.y*q+2.1*f), x=ro, v=d; vec3 h=cross(x,v); float h2=dot(h,h); vec3 col=vec3(0.); float left=1.; bool fell=false; float seen=1., b=sqrt(h2);
  float jit=dither(gl_FragCoord.xy); x+=v*jit*.15;
  for(int i=0;i<190;i++){ float r2=dot(x,x), r=sqrt(r2); if(r<1.){ fell=true; break; } if(r>R+3.&&dot(x,v)>0.) break; if(left<.02) break;
    float dt=clamp(r*.085,.03,1.1); dt=min(dt,.12+abs(x.y)*.6+max(0.,r-11.)*.5); v+=-1.5*h2*x/(r2*r2*r)*dt; vec3 y=x+v*dt;
    if(x.y*y.y<0.){ vec3 c=mix(x,y,x.y/(x.y-y.y)); vec4 k=disc(c,normalize(v)); col+=left*k.rgb*seen; left*=1.-k.a*seen; if(b<2.75) seen=0.; } // rays this close go round the hole: their picture is thinner than a pixel and only makes dots
    float rr=length(x.xz); if(rr>2.6&&rr<9.) col+=left*vec3(1.,.36,.1)*.010*dt*exp(-abs(x.y)*3.5)*(9./rr-1.); // thin glowing haze over the disc
    x=y; }
  float wide=max(.018,1.6*R/(2.1*min(uRes.x,uRes.y))), off=(b-2.62)/wide; col+=left*vec3(1.,.72,.42)*.9*exp(-off*off); // so that ring, where light circles the hole, is drawn from its known size
  if(!fell) col+=left*sky(normalize(v)); o=vec4(col,1.); }`);
    return { draw(to, s) { k.pass(p, to, { uView: [s.view[0], Math.max(-1.3, Math.min(1.3, s.view[1]))] }); } };
  },
};
