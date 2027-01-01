// Flying over clouds that are really there: each ray adds up the mist it passes and how much sunlight reaches it. Frames blend to hide the grain.
export default {
  id: 'last-light', name: 'Last light', hint: 'Drag up and down to move the sun', ink: '#ffe9dc', scale: .6, bloom: .5, expose: 1, view: [0, .13],
  make(k) {
    const p = k.program(`
uniform vec3 uSun; uniform float uTurn; uniform sampler2D uOld; uniform float uKeep;
float dens(vec3 p,int n){ vec3 q=p*.62+vec3(0.,0.,0.); float big=noise(vec3(q.x*.33,3.,q.z*.33)); float a=.5,s=0.,w=0.; q.y-=uTime*.03; for(int i=0;i<6;i++){ if(i>=n) break; s+=a*noise(q); w+=a; q=q*2.07+vec3(3.1,1.7,5.3); a*=.5; }
 s/=w; float top=mix(.35,2.5,big*big*1.4); float h=p.y/top; return clamp((s-.40-.30*h*h+.20*(big-.4)+.17*smoothstep(.5,-.6,p.y))*4.6,0.,1.)*smoothstep(3.0,2.4,p.y); }
vec3 air(vec3 d){ float h=max(d.y,0.), s=max(dot(d,uSun),0.), lo=smoothstep(.55,-.08,uSun.y);
 vec3 top=mix(vec3(.03,.13,.42),vec3(.018,.024,.115),lo), mid=mix(vec3(.26,.46,.78),vec3(.34,.085,.20),lo), rim=mix(vec3(.72,.76,.8),vec3(.95,.27,.07),lo);
 vec3 c=mix(rim,mid,1.-exp(-h*7.)); c=mix(c,top,1.-exp(-h*2.1)); c+=mix(vec3(.5,.4,.3),vec3(1.,.26,.05),lo)*pow(s,9.)*.5*(1.-.4*h); return c; }
void main(){ vec2 f=gl_FragCoord.xy, u=screen(f); float j=dither(f); vec3 ro=vec3(uTime*.13,3.0+.12*sin(uTime*.11),uTime*.55); float a=uTurn; vec3 rd=normalize(vec3(u.x,u.y-.30,1.75)); rd.xy*=rot(.05*sin(uTime*.13)); rd.xz*=rot(a);
 vec3 s=uSun; float lo=smoothstep(.55,-.08,s.y); vec3 sunc=mix(vec3(1.25,1.12,.95),vec3(1.7,.50,.15),lo), amb=mix(vec3(.26,.36,.55),vec3(.085,.060,.19),lo); vec3 back=air(rd); float mu=dot(rd,s);
 back+=sunc*(smoothstep(.9992,.9996,mu)*14.+.35*pow(max(mu,0.),350.)); if(rd.y>.05){ vec3 q=rd*170.,i=floor(q),w=fract(q)-.5; float h=hash(i); if(h>.985) back+=exp(-dot(w,w)*40.)*lo*lo*smoothstep(.1,.5,rd.y)*(h-.985)*60.*vec3(.8,.9,1.); }
 float t0=rd.y<0.?max((3.0-ro.y)/rd.y,0.):0., t1=rd.y>0.?(3.0-ro.y)/rd.y:(-1.2-ro.y)/rd.y; t1=min(t1,46.); vec3 col=vec3(0.); float T=1., t=t0+j*.12;
 float hg=min(.10*(1.-.36)/pow(1.36-1.2*mu,1.5),.9)+.42;
 for(int i=0;i<96;i++){ if(t>t1||T<.02) break; vec3 p=ro+rd*t; int lod=t<6.?6:t<16.?5:4; float d=dens(p,lod), st=max(.06,t*.026);
  if(d>.01){ float q=dens(p+s*.22,4)*.22+dens(p+s*.6,3)*.45+dens(p+s*1.35,2)*.8; float beer=exp(-q*4.2)*.95+exp(-q*1.1)*.10; vec3 c=sunc*beer*hg*1.5*(1.-.55*exp(-d*6.))+amb*(.25+.75*clamp(p.y*.5+.2,0.,1.))*(1.-.35*d);
   c=mix(c,air(normalize(vec3(rd.x,.02,rd.z)))*.95,1.-exp(-t*t*.0009)); float k=1.-exp(-d*st*5.5); col+=T*k*c; T*=1.-k; }
  t+=st*(d<.01?1.25:.8); }
 if(rd.y<0.) back=mix(back,air(normalize(vec3(rd.x,.02,rd.z)))*.9,smoothstep(0.,-.05,rd.y)); col+=T*back; col=min(col,vec3(20.)); vec3 old=texture(uOld,f/uRes).rgb; o=vec4(mix(col,old,uKeep),1.); }`), copy = k.program('uniform sampler2D uT; void main(){ o=texture(uT,gl_FragCoord.xy/uRes); }');
    let mem, fresh = true, was = [0, 0];
    return {
      draw(to, s) {
        if (!mem || mem.now.w !== to.w || mem.now.h !== to.h) { mem?.drop(); mem = k.pair(to.w, to.h); fresh = true; }
        const high = Math.max(-.07, Math.min(.75, s.view[1])), az = .22, sun = [Math.sin(az) * Math.cos(high), Math.sin(high), Math.cos(az) * Math.cos(high)], turn = s.view[0] * -.6, moved = Math.abs(turn - was[0]) + Math.abs(high - was[1]); was = [turn, high];
        k.pass(p, mem.next, { uSun: sun, uTurn: turn, uOld: mem.now.tex, uKeep: fresh ? 0 : Math.max(.2, .74 - moved * 60) }); mem.swap(); fresh = false; k.pass(copy, to, { uT: mem.now.tex });
      },
    };
  },
};
