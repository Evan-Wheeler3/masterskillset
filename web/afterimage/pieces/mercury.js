// Liquid metal with a skin like a soap film. The blobs are one surface, found by stepping along each ray, and they reflect each other.
export default {
  id: 'soft-metal', name: 'Soft metal', hint: 'Pull a drop around', ink: '#fff0e6', scale: .9, bloom: .3, expose: 1, view: [0, 0],
  make(k) {
    const p = k.program(`
uniform vec4 uB[9];
float smin(float a,float b,float h){ float d=max(h-abs(a-b),0.)/h; return min(a,b)-d*d*d*h/6.; }
float map(vec3 p){ float d=1e3; for(int i=0;i<9;i++) d=smin(d,length(p-uB[i].xyz)-uB[i].w,.95); return d+.012*sin(p.x*7.+uTime*1.3)*sin(p.y*6.-uTime)*sin(p.z*7.+uTime*.7); }
vec3 nor(vec3 p){ vec2 e=vec2(.0025,-.0025); return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx)); }
vec3 wall(vec2 u){ float r=length(u-vec2(-.25,.45)); return mix(vec3(1.05,.40,.20),vec3(.78,.045,.15),smoothstep(0.,1.9,r))*mix(1.05,.62,smoothstep(.5,2.6,r)); }
float box(vec2 p,vec2 b,float s){ vec2 d=abs(p)-b; return smoothstep(s,-s,max(d.x,d.y)); }
vec3 studio(vec3 d){ vec3 c=mix(vec3(.24,.015,.07),vec3(1.,.42,.33),smoothstep(-.9,.9,d.y)); c=mix(c,vec3(.05,.006,.05),smoothstep(.15,-.6,d.y)*.85);
 if(d.y>.05) c+=box(d.xz/d.y-vec2(-.5,.2),vec2(.75,.42),.06)*vec3(5.,4.6,4.3); if(d.x>.1) c+=box(d.yz/d.x-vec2(.1,.15),vec2(1.3,.16),.05)*vec3(1.8,2.6,4.4); if(d.x<-.1) c+=box(d.yz/-d.x-vec2(.0,-.1),vec2(.9,.22),.07)*vec3(3.6,1.3,.8);
 c+=exp(-abs(d.y+.06)*26.)*vec3(.9,.35,.3); return c; }
vec3 film(float c,float th){ return .5+.5*cos(6.28318*(th*sqrt(1.-(1.-c*c)/1.9)*vec3(1.,1.24,1.52)+vec3(0.,.02,.06))); }
float go(vec3 ro,vec3 rd,float t,float far,int n){ for(int i=0;i<n;i++){ float h=map(ro+rd*t); if(h<.0015*t) return t; t+=h*.92; if(t>far) break; } return -1.; }
void main(){ vec2 u=screen(gl_FragCoord.xy); vec3 ro=vec3(0.,0.,6.), rd=normalize(vec3(u,-2.3)), col=wall(u);
 float sh=map(vec3(u*2.5+vec2(-.25,.55),-.6)); col*=mix(.52,1.,smoothstep(-.3,1.5,sh)); // the shadow on the wall
 float t=go(ro,rd,3.,9.,64);
 if(t>0.){ vec3 p=ro+rd*t,n=nor(p),r=reflect(rd,n); float c=max(dot(-rd,n),0.); vec3 e=studio(r); float t2=go(p+n*.03,r,.04,4.,26);
  if(t2>0.){ vec3 q=p+r*t2,m=nor(q); e=studio(reflect(r,m))*vec3(.92,.72,.74); }
  float th=1.25+.55*noise(p*1.1+uTime*.12)+.35*p.y*.5; vec3 f=film(c,th); vec3 tint=mix(vec3(.97,.90,.90),f*1.25+.12,.62*smoothstep(1.,.25,c)+.16); float ao=clamp(.35+map(p+n*.35)/.35*.65,0.,1.);
  vec3 s=e*tint*mix(ao,1.,.35)+pow(1.-c,4.)*vec3(1.,.6,.5)*.7; float edge=smoothstep(.0,.16,c); col=mix(col*.75+.1,s,edge); }
 o=vec4(col,1.); }`);
    const B = new Float32Array(36); let gx = 1.1, gy = .6, vx = 0, vy = 0;
    return {
      draw(to, s) {
        const t = s.time * .55, m = Math.min(s.w, s.h), tall = s.h > s.w * 1.2; const wx = s.touch ? (2 * s.px - s.w) / m * 2.55 : Math.cos(t * .9) * 1.5, wy = s.touch ? (s.h - 2 * s.py) / m * 2.55 : Math.sin(t * 1.3) * 1.3, dt = Math.min(s.dt, 1 / 30);
        vx += ((wx - gx) * 60 - vx * 9) * dt; vy += ((wy - gy) * 60 - vy * 9) * dt; gx += vx * dt; gy += vy * dt; B.set([gx, gy, .15, .5 + (s.down ? .16 : 0)]);
        for (let i = 1; i < 9; i++) { const a = t * (.5 + .09 * i) + i * 2.1, R = .5 + .16 * i, x = Math.cos(a) * R, y = Math.sin(a * 1.17 + i) * R; B.set([x * (tall ? .78 : 1.15), y * (tall ? 1.35 : .8), Math.sin(a * .8 + i * 1.7) * .6, .92 - .066 * i], i * 4); }
        k.pass(p, to, { uB: B });
      },
    };
  },
};
