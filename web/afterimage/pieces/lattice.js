// A building with no end, folded out of one short formula (an Apollonian fractal). Dragging sideways changes the formula itself.
export default {
  id: 'endless-hall', name: 'Endless hall', hint: 'Drag sideways to refold it', ink: '#c9ffe6', scale: .75, bloom: .85, expose: 1.1, view: [0, 0],
  make(k) {
    const p = k.program(`
uniform float uFold,uLook; vec4 trap;
float map(vec3 p){ float s=1.; trap=vec4(1e3); for(int i=0;i<8;i++){ p=-1.+2.*fract(.5*p+.5); float r=dot(p,p); trap=min(trap,vec4(abs(p),r)); float k=uFold/r; p*=k; s*=k; } return .25*abs(p.y)/s; }
vec3 nor(vec3 p,float e){ vec2 h=vec2(e,-e); return normalize(h.xyy*map(p+h.xyy)+h.yyx*map(p+h.yyx)+h.yxy*map(p+h.yxy)+h.xxx*map(p+h.xxx)); }
// At height 1 there is always open space between the floor and the mirrored ceiling, so the flight stays near it
vec3 path(float t){ return vec3(1.+.52*sin(t*.55),1.+.13*sin(t*.43),t); }
void main(){ vec2 u=screen(gl_FragCoord.xy); float t=uTime*.16+.6; vec3 ro=path(t), ta=path(t+1.3)+vec3(0.,-.34+.12*sin(uTime*.09),0.), lamp=path(t+.85)+vec3(0.,-.1,0.);
 vec3 f=normalize(ta-ro); f.xz*=rot(0.); float roll=.25*cos(.1*uTime); vec3 w=vec3(sin(roll),cos(roll),0.), s=normalize(cross(f,w)), v=cross(s,f); vec3 rd=normalize(u.x*s+(u.y+uLook)*v+1.55*f);
 float d=.01+.02*dither(gl_FragCoord.xy), px=1.1/min(uRes.x,uRes.y), h=0.; float glow=0.; bool hit=false; vec4 tr; float steps=0.;
 for(int i=0;i<120;i++){ vec3 p=ro+rd*d; h=map(p); tr=trap; float l=length(p-lamp); glow+=min(h,.1)*.010/(.006+l*l); if(h<px*d){ hit=true; break; } d+=h; steps++; if(d>26.) break; }
 vec3 fog=mix(vec3(.006,.03,.06),vec3(.03,.13,.19),smoothstep(-.6,.7,rd.y)), col=fog;
 if(hit){ vec3 p=ro+rd*d,n=nor(p,max(px*d,.0004)); if(dot(n,rd)>0.) n=-n; float ao=pow(clamp(tr.w*2.,0.,1.),1.15)*clamp(1.-steps/135.,.15,1.);
  vec3 base=mix(vec3(.95,.62,.34),vec3(.86,.84,.78),smoothstep(.0,.35,tr.y)); base=mix(base,vec3(.95,.30,.10),smoothstep(.14,.0,tr.x)*.8); base=mix(base,vec3(.012,.05,.085),smoothstep(.30,.62,tr.w));
  vec3 L=lamp-p; float l=length(L); L/=l; float dif=max(dot(n,L),0.), sh=1.; float q=.01; for(int i=0;i<22;i++){ float m=map(p+n*.002+L*q); sh=min(sh,10.*m/q); q+=clamp(m,.012,.2); if(sh<.02||q>l) break; } sh=clamp(sh,0.,1.);
  vec3 r=reflect(rd,n); float sp=pow(max(dot(r,L),0.),40.); float fal=1./(.22+l*l*.8); vec3 warm=vec3(1.,.56,.25);
  col=base*(warm*dif*sh*fal*1.7+vec3(.10,.30,.42)*ao*ao*(.6+.4*n.y)); col+=warm*sp*sh*fal*.5+pow(1.-max(-dot(n,rd),0.),4.)*vec3(.10,.42,.52)*ao*.9;
  float e=smoothstep(.055,.0,tr.x)*smoothstep(.3,.1,tr.w); col+=e*vec3(1.,.25,.06)*1.6*(.6+.4*sin(uTime*1.2-d*5.)); col=mix(fog,col,exp(-d*.3)); }
 col+=glow*vec3(1.,.52,.22)*.42; o=vec4(min(col,vec3(30.)),1.); }`);
    return { draw(to, s) { k.pass(p, to, { uFold: 1.4 + .05 * Math.sin(s.time * .07) + .16 * Math.sin(s.view[0] * 1.2), uLook: Math.max(-.9, Math.min(.9, s.view[1])) }); } };
  },
};
