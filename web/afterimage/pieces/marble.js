// Paint floating on water. A real fluid simulation carries one number per pixel, and that number picks the colour, so the bands
// fold for ever and never turn to mud.
export default {
  id: 'wet-marble', name: 'Wet marble', hint: 'Drag through the paint', ink: '#fff4df', scale: 1, bloom: .12, expose: 1, tone: 0, view: [0, 0],
  make(k) {
    const { program, pair, target, pass } = k, head = `uniform sampler2D uV,uS; uniform vec2 uCell; uniform float uDt;\n#define AT(x,y) texture(uV,uv+vec2(x,y)*uCell)\n`;
    const P = b => program(head + `void main(){ vec2 uv=gl_FragCoord.xy/uRes; ${b} }`);
    const start = P(`vec2 a=uv*vec2(uRes.x/uRes.y,1.); vec2 w=vec2(noise(vec3(a*1.7,1.))+.5*noise(vec3(a*3.3,2.)),noise(vec3(a*1.7,5.))+.5*noise(vec3(a*3.3,6.))); vec2 z=a+w*.75; w=vec2(noise(vec3(z*2.3,8.)),noise(vec3(z*2.3,9.))); z+=w*.5; o=vec4(noise(vec3(z*1.9,3.))*1.5+z.y*1.1,0.,0.,1.);`);
    const flow = P(`vec2 v=AT(0,0).xy; vec2 w=texture(uV,uv-uDt*v*vec2(uRes.y/uRes.x,1.)).xy; o=vec4(w*(1.-.45*uDt),0.,1.);`);
    const push = program(head + `uniform vec4 uP[6]; void main(){ vec2 uv=gl_FragCoord.xy/uRes, asp=vec2(uRes.x/uRes.y,1.); vec2 v=AT(0,0).xy; for(int i=0;i<6;i++){ vec2 d=(uv-uP[i].xy)*asp; v+=uP[i].zw*exp(-dot(d,d)*(i==0?190.:95.)); }
 vec2 e=min(uv,1.-uv); v*=smoothstep(0.,.03,min(e.x,e.y)); o=vec4(clamp(v,-3.,3.),0.,1.); }`);
    const curl = P(`o=vec4(AT(1,0).y-AT(-1,0).y-AT(0,1).x+AT(0,-1).x,0.,0.,1.);`);
    const spin = P(`float l=abs(AT(-1,0).x),r=abs(AT(1,0).x),b=abs(AT(0,-1).x),t=abs(AT(0,1).x),c=AT(0,0).x; vec2 f=vec2(t-b,l-r); f/=length(f)+1e-4; o=vec4(texture(uS,uv).xy+f*c*uDt*1.2,0.,1.);`);
    const div = P(`o=vec4(.5*(AT(1,0).x-AT(-1,0).x+AT(0,1).y-AT(0,-1).y),0.,0.,1.);`);
    const press = P(`o=vec4((AT(1,0).x+AT(-1,0).x+AT(0,1).x+AT(0,-1).x-texture(uS,uv).x)*.25,0.,0.,1.);`);
    const free = P(`o=vec4(texture(uS,uv).xy-.5*vec2(AT(1,0).x-AT(-1,0).x,AT(0,1).x-AT(0,-1).x),0.,1.);`);
    const carry = program(head + `uniform vec4 uP[6]; uniform float uPour; void main(){ vec2 uv=gl_FragCoord.xy/uRes, asp=vec2(uRes.x/uRes.y,1.); vec2 v=texture(uV,uv).xy; float s=texture(uS,uv-uDt*v/asp).x; vec2 a=uv*asp;
 float want=noise(vec3(a*1.5,uTime*.05))*1.6+a.y*1.5; s=mix(s,want,.085*uDt); vec2 d=(uv-uP[0].xy)*asp; s+=uPour*uDt*exp(-dot(d,d)*260.); o=vec4(s,0.,0.,1.); }`);
    const show = program(head + `
float field(vec2 uv){ vec2 n=1./uCell, st=uv*n-.5, i=floor(st), f=fract(st); vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f);
 vec2 a=(1.-f)*(1.-f)*(1.-f)/6.,b=(4.-6.*f*f+3.*f*f*f)/6.,c=(1.+3.*f+3.*f*f-3.*f*f*f)/6.,d=f*f*f/6.; vec2 g0=a+b,g1=c+d,h0=(i-.5+b/g0)*uCell,h1=(i+1.5+d/g1)*uCell;
 return g0.y*(g0.x*texture(uS,h0).x+g1.x*texture(uS,vec2(h1.x,h0.y)).x)+g1.y*(g0.x*texture(uS,vec2(h0.x,h1.y)).x+g1.x*texture(uS,h1).x); }
vec4 paint(float i){ i=mod(i,9.); // colour, and how metallic it is
 if(i<1.) return vec4(.008,.022,.14,0.); if(i<2.) return vec4(.93,.86,.72,0.); if(i<3.) return vec4(.80,.055,.025,0.); if(i<4.) return vec4(.92,.56,.16,1.);
 if(i<5.) return vec4(.01,.10,.42,0.); if(i<6.) return vec4(.93,.38,.33,0.); if(i<7.) return vec4(.92,.86,.74,0.); if(i<8.) return vec4(.0,.27,.29,0.); return vec4(.94,.60,.20,1.); }
const float B=9.;
float high(float s){ float f=fract(s*B); return s*.55+.055*pow(4.*f*(1.-f),.35); }
void main(){ vec2 uv=.5+(gl_FragCoord.xy/uRes-.5)*.86, e=1.3/vec2(textureSize(uS,0)); float s=field(uv),x=field(uv+vec2(e.x,0.)),y=field(uv+vec2(0.,e.y));
 float g=s*B, w=max(length(vec2(dFdx(g),dFdy(g))),1e-3), f=fract(g), i=floor(g); vec4 c=mix(paint(i),paint(i+1.),smoothstep(1.-min(w*1.3,.5),1.,f));
 vec3 n=normalize(vec3((high(s)-high(x))*1.,(high(s)-high(y))*1.,.05)); vec2 q=screen(gl_FragCoord.xy); vec3 v=normalize(vec3(-q*.28,1.)), l=normalize(vec3(-.55,.75,.72)), h=normalize(l+v), r=reflect(-v,n);
 float dif=.52+.58*max(dot(n,l),0.), sp=pow(max(dot(n,h),0.),140.)*1.6+pow(max(dot(n,h),0.),22.)*.10, fre=pow(1.-max(dot(n,v),0.),4.);
 float win=smoothstep(.25,.32,r.y)*smoothstep(.75,.65,r.y)*smoothstep(-.1,.0,r.x)*smoothstep(.75,.6,r.x); vec3 room=mix(vec3(.35,.22,.16),vec3(.8,.9,1.),smoothstep(-.7,.8,r.y));
 vec3 wet=c.rgb*dif+sp+win*.13+fre*room*.5; float leaf=.6+.6*noise(vec3(uv*uRes/uRes.y*420.,s*40.)); vec3 gold=c.rgb*(.34+1.25*pow(max(dot(n,h),0.),7.)*leaf+.55*win+.3*room)+sp*vec3(1.,.8,.5);
 o=vec4(mix(wet,gold,c.a),1.); }`);
    let size = '', vel, prs, ink, tmp, dv, cell, last = [.5, .5], held = 0;
    const P6 = new Float32Array(24);
    return {
      draw(to, s) {
        const asp = s.w / s.h, key = asp.toFixed(2);
        if (key !== size) { size = key; for (const t of [vel, prs, ink]) t?.drop(); k.drop(tmp); k.drop(dv); const d = (n) => asp > 1 ? [n * asp, n] : [n, n / asp]; vel = pair(...d(144)); prs = pair(vel.now.w, vel.now.h); dv = k.target(vel.now.w, vel.now.h); tmp = k.target(vel.now.w, vel.now.h); ink = pair(...d(560)); cell = [1 / vel.now.w, 1 / vel.now.h]; pass(start, ink.next, {}); ink.swap(); }
        const dt = Math.min(s.dt, 1 / 30) || 1 / 60, at = [.5 + (s.px / s.w - .5) * .86, .5 + (.5 - s.py / s.h) * .86], t = s.time; let mx = at[0] - last[0], my = at[1] - last[1]; last = at; held = s.touch ? held + 1 : 0; if (held < 3) mx = my = 0;
        P6.set([at[0], at[1], Math.max(-.5, Math.min(.5, mx * asp * 9)), Math.max(-.5, Math.min(.5, my * 9))]);
        for (let i = 1; i < 6; i++) { const a = t * (.23 + i * .031) + i * 2.4, b = t * (.17 + i * .027) + i * 1.3, amp = .62 * dt; P6.set([.5 + .42 * Math.cos(a), .5 + .42 * Math.sin(b * 1.3), -Math.sin(a) * amp, Math.cos(b * 1.3) * amp], i * 4); }
        const V = { uCell: cell, uDt: dt }, step = (p, a, b, more) => pass(p, b, { uV: a.now ? a.now.tex : a.tex, ...V, ...more });
        step(flow, vel, vel.next); vel.swap(); step(push, vel, vel.next, { uP: P6 }); vel.swap();
        step(curl, vel, tmp); step(spin, tmp, vel.next, { uS: vel.now.tex }); vel.swap(); step(div, vel, dv);
        for (let i = 0; i < 14; i++) { step(press, prs, prs.next, { uS: dv.tex }); prs.swap(); } step(free, prs, vel.next, { uS: vel.now.tex }); vel.swap();
        step(carry, vel, ink.next, { uS: ink.now.tex, uP: P6, uPour: s.down ? 1.3 : 0 }); ink.swap();
        pass(show, to, { uS: ink.now.tex, uCell: [1 / ink.now.w, 1 / ink.now.h] });
      },
    };
  },
};
