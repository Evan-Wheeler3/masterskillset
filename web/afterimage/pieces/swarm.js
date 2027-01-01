// Up to a quarter of a million points, each with its own weight and speed, pulled from one shape to the next. All of it runs on the graphics chip.
const SHAPES = `
vec3 h3(float n){ return fract(sin(vec3(n,n+1.7,n+4.1)*vec3(.1031,.1130,.0973))*43758.5453); }
vec3 shape(int s,float id,float n){ float a=id/n; vec3 r=vec3(fract(id*.754877666),fract(id*.569840291),fract(sin(id*.137)*4375.85)); float T=6.2831853;
 if(s==0){ float y=1.-2.*r.x, p=T*r.y, q=sqrt(1.-y*y); vec3 d=vec3(q*cos(p),y,q*sin(p)); return d*(1.5+.55*pow(noise(d*2.6+uTime*.12),2.)*2.-.3*noise(d*6.)); }
 if(s==1){ float t=T*r.x*2., p=T*r.y; vec3 c=vec3((2.+cos(1.5*t))*cos(t),sin(1.5*t)*1.25,(2.+cos(1.5*t))*sin(t))*.62; vec3 e=normalize(c+vec3(0.,.01,0.)); return c+.26*sqrt(r.z)*(cos(p+t*6.)*e+sin(p+t*6.)*vec3(0.,1.,0.)); }
 if(s==2){ float R=pow(r.x,.6)*2.6, arm=floor(r.y*3.)*T/3., sc=(r.z-.5); float p=arm+R*2.3+sc*sc*sc*9./(R+.4); float b=exp(-R*2.2); return vec3(cos(p)*R,(fract(id*.3819)-.5)*(.12+.9*b),sin(p)*R); }
 if(s==3){ float t=(r.x-.5)*2.; float st=r.y<.44?0.:PI; if(r.y>.88){ float k=floor(r.x*46.)/46.; t=(k-.5)*2.; float m=r.z*2.-1.; return vec3(cos(t*9.)*m*.72,t*2.3,sin(t*9.)*m*.72); } vec3 j=(vec3(r.z,fract(id*.3819),fract(id*.2361))-.5)*.2; return vec3(cos(t*9.+st)*.75,t*2.3,sin(t*9.+st)*.75)+j; }
 float v=r.x*PI, u=r.y*T; float pet=pow(abs(cos(u*2.5)),.6)*.75+.35, rr=sin(v)*pet*(1.+.4*sin(v*3.)); return vec3(cos(u+v*1.1)*rr*2.,cos(v)*1.3+.45*pet*sin(v*2.),sin(u+v*1.1)*rr*2.); }`;
export default {
  id: 'swarm', name: 'Swarm', hint: 'Press to scatter, tap for the next shape', ink: '#a8f0ff', scale: 1, bloom: .75, expose: 1, view: [.4, .32],
  make(k) {
    const { gl } = k, N = matchMedia('(pointer: coarse)').matches ? 110000 : 240000;
    const sim = k.program('void main(){ o=vec4(0.); }', `layout(location=0) in vec3 aP; layout(location=1) in vec3 aV; out vec3 vP,vV; uniform float uDt,uN,uPush; uniform int uShape; uniform vec3 uRo,uRd;
${SHAPES}
vec3 swirl(vec3 p){ float t=uTime*.15; return vec3(noise(p.yzx+t)-noise(p.zxy-t+9.),noise(p.zxy+t+3.)-noise(p.xyz-t+5.),noise(p.xyz+t+7.)-noise(p.yzx-t+2.)); }
void main(){ float id=float(gl_VertexID); vec3 g=h3(id), to=shape(uShape,id,uN), d=to-aP; vec3 f=d*(3.+9.*g.x*g.x)+swirl(aP*1.3)*(.55+min(length(d),2.)*4.);
 vec3 w=aP-uRo; w-=uRd*dot(w,uRd); float l=length(w); f+=uPush*(w/(l+.05)*26.+cross(uRd,w)/(l+.05)*22.)*exp(-l*l*2.6); f.y+=0.;
 vV=(aV+f*uDt)*exp(-uDt*(2.3+1.6*g.y)); vP=aP+vV*uDt; gl_Position=vec4(0.); }`, ['vP', 'vV']);
    const show = k.program(`in vec4 vC; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=dot(p,p); if(r>1.) discard; o=vec4(vC.rgb*vC.a*(1.-r*r*.7),1.); }`, `layout(location=0) in vec3 aP; layout(location=1) in vec3 aV; out vec4 vC; uniform vec3 uRo,uF,uS,uU,uCa,uCb,uCc; uniform float uZoom,uN;
void main(){ vec3 d=aP-uRo; float z=dot(d,uF); vec2 q=vec2(dot(d,uS),dot(d,uU))*uZoom/z; float m=min(uRes.x,uRes.y); gl_Position=vec4(q*m/uRes,0.,z>.1?1.:-1.); float foc=length(uRo)-.35, blur=abs(z-foc)/z*.030*m, sz=max(.0042*m/z*1.9,1.)+blur; gl_PointSize=min(sz,64.);
 float id=float(gl_VertexID), sp=length(aV), r=length(aP), k=fract(id*.6180339); vec3 c=mix(uCa,uCb,smoothstep(-.9,1.1,aP.y*.8+aP.x*.45+.7*(k-.5))); c=mix(c,uCc,max(smoothstep(.5,4.,sp),.8*smoothstep(.9,.1,r))); vC=vec4(c*(k>.992?7.:1.),.62*240000./uN*m*m/1e6*3.2/(sz*sz)*(.35+.65*k)*(1.+sp*.12)); }`);
    const first = new Float32Array(N * 6); for (let i = 0; i < N; i++) { const a = Math.random() * 6.28, y = Math.random() * 2 - 1, r = 3 + Math.random() * 3, q = Math.sqrt(1 - y * y); first.set([Math.cos(a) * q * r, y * r, Math.sin(a) * q * r], i * 6); }
    const side = [0, 1].map(() => { const b = gl.createBuffer(), a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, first, gl.DYNAMIC_COPY); for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); } gl.bindVertexArray(null); return { b, a }; }); gl.bindBuffer(gl.ARRAY_BUFFER, null);
    const feed = gl.createTransformFeedback(), COL = [[[.05, .35, 1], [.1, .9, .85], [1, .45, .2]], [[1, .18, .3], [1, .5, .12], [.5, .6, 1]], [[1, .72, .4], [.25, .3, 1], [.9, .3, .9]], [[.1, .9, .6], [.15, .45, 1], [1, .9, .5]], [[1, .75, .25], [1, .12, .45], [.4, .9, 1]]], now = COL[0].map(c => [...c]);
    let shape = 0, since = 0, push = 0, turn = 0;
    return {
      draw(to, s) {
        const dt = Math.min(s.dt, 1 / 30); since += dt; turn += dt * .16; if (since > 8 || s.tap) { shape = (shape + 1) % 5; since = 0; } push += ((s.down && !s.tap ? 1 : 0) - push) * Math.min(1, dt * 8);
        COL[shape].forEach((c, i) => c.forEach((v, j) => now[i][j] += (v - now[i][j]) * Math.min(1, dt * 1.5)));
        const a = s.view[0] + turn, b = Math.max(-1.4, Math.min(1.4, s.view[1])), R = 6.6, zoom = 2.5, ro = [R * Math.cos(b) * Math.sin(a), R * Math.sin(b), R * Math.cos(b) * Math.cos(a)], F = ro.map(v => -v / R), S = [Math.cos(a), 0, -Math.sin(a)], U = [S[1] * F[2] - S[2] * F[1], S[2] * F[0] - S[0] * F[2], S[0] * F[1] - S[1] * F[0]];
        const m = Math.min(s.w, s.h), x = (2 * s.px - s.w) / m, y = (s.h - 2 * s.py) / m, d = F.map((f, i) => f * zoom + S[i] * x + U[i] * y), l = Math.hypot(...d);
        k.use(sim, to, { uDt: dt, uN: N, uPush: push, uShape: shape, uRo: ro, uRd: d.map(v => v / l) }); gl.bindVertexArray(side[0].a); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, feed); gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, side[1].b);
        gl.enable(gl.RASTERIZER_DISCARD); gl.beginTransformFeedback(gl.POINTS); gl.drawArrays(gl.POINTS, 0, N); gl.endTransformFeedback(); gl.disable(gl.RASTERIZER_DISCARD); gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null); side.reverse();
        k.use(show, to, { uRo: ro, uF: F, uS: S, uU: U, uZoom: zoom, uN: N, uCa: now[0], uCb: now[1], uCc: now[2] }); gl.clearColor(.004, .006, .016, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(side[0].a); gl.drawArrays(gl.POINTS, 0, N); gl.disable(gl.BLEND); gl.bindVertexArray(null);
      },
    };
  },
};
