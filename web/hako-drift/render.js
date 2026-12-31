// Picture pipeline: the scene is drawn small (for the CRT), mirrored once for the wet road, then given bloom and grain.
import * as THREE from 'three';
export const fogU = { fogC: { value: new THREE.Color(0x0b0a1c) }, fogD: { value: .008 }, time: { value: 0 } };

// One unlit shader draws the whole city: everything at night is a light or a silhouette.
export function mat(tex, o = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: tex || null }, gain: { value: o.gain ?? 1 }, ...fogU }, vertexColors: true, side: o.side ?? THREE.FrontSide, transparent: !!o.add || !!o.blend, depthWrite: !o.add && !o.blend, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending,
    polygonOffset: !!o.offset, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: `varying vec2 u; varying vec3 c; varying float z; ${o.glow ? 'attribute vec2 corner; uniform float time;' : ''}
      void main(){ u=uv; c=color; vec4 p=modelViewMatrix*vec4(position,1.);${o.glow ? 'p.xy+=corner; p.z+=.6;' : ''} z=-p.z; gl_Position=projectionMatrix*p; }`,
    fragmentShader: `varying vec2 u; varying vec3 c; varying float z; uniform sampler2D map; uniform vec3 fogC; uniform float fogD, gain;
      void main(){ vec4 t=vec4(1.);${tex ? 't=texture2D(map,u);' : ''}${o.cut ? 'if(t.a<.5)discard;' : ''} float f=exp(-z*z*fogD*fogD);
      ${o.add ? 'gl_FragColor=vec4(t.rgb*t.a*c*gain*sqrt(f),1.);' : 'gl_FragColor=vec4(mix(fogC,t.rgb*c*gain,f),t.a);'} }`,
  });
}

export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
export const glowTex = () => canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.12, 'rgba(255,255,255,.75)'); r.addColorStop(.4, 'rgba(255,255,255,.16)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });

function noiseTex() {
  const n = 128, g = (seed, f) => { const v = new Float32Array(f * f).map((_, i) => { const s = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453; return s - Math.floor(s); }); return (x, y) => { x = x / n * f; y = y / n * f; const a = Math.floor(x), b = Math.floor(y), u = x - a, w = y - b, s = t => t * t * (3 - 2 * t), q = (i, j) => v[(j % f) * f + i % f]; return (q(a, b) * (1 - s(u)) + q(a + 1, b) * s(u)) * (1 - s(w)) + (q(a, b + 1) * (1 - s(u)) + q(a + 1, b + 1) * s(u)) * s(w); }; };
  const A = [g(1, 4), g(2, 9), g(3, 21), g(4, 47)], B = [g(5, 24), g(6, 53)], C = [g(7, 26), g(8, 61)], d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; d[i] = 255 * (A[0](x, y) * .42 + A[1](x, y) * .3 + A[2](x, y) * .18 + A[3](x, y) * .1); d[i + 1] = 255 * (B[0](x, y) * .6 + B[1](x, y) * .4); d[i + 2] = 255 * (C[0](x, y) * .6 + C[1](x, y) * .4); d[i + 3] = Math.random() * 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

export function roadMat(theme) {
  return new THREE.ShaderMaterial({
    uniforms: { ...fogU, refl: { value: null }, reflM: { value: new THREE.Matrix4() }, noise: { value: noiseTex() }, hw: { value: 8 }, len: { value: 1000 }, startS: { value: 0 }, lampC: { value: new THREE.Color(theme.lamp) }, lampGap: { value: 36 }, tun: { value: new THREE.Vector2(-9, -8) }, car: { value: new THREE.Vector4() }, carH: { value: new THREE.Vector2(0, 1) }, under: { value: new THREE.Color(0) }, brake: { value: 0 }, wet: { value: 1 }, line: { value: new THREE.Color(theme.line || 0xd8d4c8) } },
    vertexShader: `uniform mat4 reflM; varying vec4 r; varying vec3 w; varying vec2 u; varying float z; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; u=uv; r=reflM*p; vec4 m=viewMatrix*p; z=-m.z; gl_Position=projectionMatrix*m; }`,
    fragmentShader: `varying vec4 r; varying vec3 w; varying vec2 u; varying float z;
      uniform sampler2D refl, noise; uniform vec3 fogC, lampC, under, line; uniform float fogD, time, hw, len, startS, lampGap, brake, wet; uniform vec2 tun, carH; uniform vec4 car;
      float ln(float d,float at,float wd){ float a=max(fwidth(d),.02); return 1.-smoothstep(wd-a*.5,wd+a,abs(d-at)); }
      float ring(vec2 p,float o){ vec2 i=floor(p),f=fract(p)-.5; vec4 h=texture2D(noise,(i+o)*.0371); float t=fract(time*1.6+h.a*7.+h.r*9.); float d=length(f-(h.gb-.5)*.5); return (1.-smoothstep(0.,.07,abs(d-t*.42)))*(1.-t); }
      void main(){
        float d=u.x, s=u.y; vec4 n=texture2D(noise,w.xz*.021), g=texture2D(noise,w.xz*.31);
        float dry=max(smoothstep(tun.x,tun.x+20.,s)*(1.-smoothstep(tun.y-20.,tun.y,s)),0.);
        float w1=wet*(1.-dry*.75), pud=smoothstep(.46,.62,n.r)*w1;
        vec3 base=vec3(.017,.018,.026)*(.65+g.g*.8)*(1.-pud*.4);
        // paint
        float dash=step(fract(s/9.),.5), P=ln(abs(d),hw-.75,.09)+ln(d,0.,.09)*dash; ${theme.id === 'bay' ? 'P=ln(abs(d),hw-.75,.12)+ln(abs(d),hw*.31,.1)*dash;' : theme.id === 'pass' ? 'P=ln(abs(d),hw-.6,.09)+ln(abs(d),.18,.07);' : ''}
        float ss=mod(s-startS+len*.5,len)-len*.5; P=max(P,step(abs(ss-1.),1.)*step(.5,fract((floor(d/1.)+floor((ss)/1.))*.5+.01))*step(abs(d),hw-.8));
        ${theme.id === 'city' ? 'float cw=mod(s,192.); P=max(P,step(abs(cw-96.),2.4)*step(.5,fract(d/1.6))*step(abs(d),hw-1.));' : ''}
        P*=.55+.45*g.b; 
        // light pools under the lamps
        float a=mod(s,lampGap*2.); vec2 q1=vec2(min(a,lampGap*2.-a),d+hw-1.5), q2=vec2(a-lampGap,d-hw+1.5);
        float pool=exp(-dot(q1*vec2(.1,.17),q1*vec2(.1,.17)))+exp(-dot(q2*vec2(.1,.17),q2*vec2(.1,.17))); pool*=1.-dry;
        vec3 L=lampC*pool*1.5+fogC*1.6+dry*vec3(1.,.5,.13)*.75;
        // the player's headlights, tail lights and underglow
        vec2 c=w.xz-car.xz; float f=dot(c,carH), l=abs(dot(c,vec2(-carH.y,carH.x)));
        float hd=smoothstep(1.5,5.,f)*exp(-f*.045)*(1.-smoothstep(.55,1.,l/(1.2+f*.3))); L+=vec3(1.,.9,.7)*hd*4.6;
        float ud=length(vec2(f*.52,l*1.05)); vec3 E=under*exp(-ud*ud*.75)*.55; float tl=length(vec2(f+3.2,l*.9)); E+=vec3(1.,.05,.03)*exp(-tl*tl*.32)*(.05+brake*.3);
        vec3 col=(base*1.7+P*line*.5)*L*.75+E*(.35+g.g*.5);
        // reflection: smeared downwards, broken up by the rain
        float rg=(ring(w.xz*1.7,0.)+ring(w.xz*1.7+.5,17.))*w1*(1.-smoothstep(18.,40.,z));
        vec2 uv=r.xy/r.w, rip=(g.gb-.5)*(1.-pud*.75)*.05+rg*.02; float sm=(.012+.05*(1.-pud))*(1.+12./(z+4.));
        vec3 R=vec3(0.); for(int i=0;i<7;i++){ float k=(float(i)-2.)/4.; R+=texture2D(refl,clamp(uv+rip+vec2((g.b-.5)*.008*k,k*sm),.002,.998)).rgb*(1.-abs(k)*.45); } R/=5.4;
        vec3 V=normalize(cameraPosition-w); float fr=pow(1.-max(V.y,0.),4.);
        col+=R*w1*(.16+.62*fr+pud*.32)*(.75+g.r*.5)*(1.-dry*.55)+rg*(L*.05+R*.35);
        float fg=exp(-z*z*fogD*fogD); gl_FragColor=vec4(mix(fogC,col,fg),1.);
      }`,
  });
}

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene(), qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); qs.add(quad); quad.frustumCulled = false;
const pass = (u, f) => new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 u;' + f });

export class Screen {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); this.r.outputColorSpace = THREE.LinearSRGBColorSpace; this.r.autoClear = true; this.r.setPixelRatio(1);
    this.cam = new THREE.PerspectiveCamera(60, 4 / 3, .3, 900); this.cam.layers.enable(1); this.mcam = new THREE.PerspectiveCamera(); this.mir = new THREE.WebGLRenderTarget(256, 256, { type: THREE.HalfFloatType });
    this.bright = pass({ t: { value: null } }, 'uniform sampler2D t; void main(){ vec3 c=min(texture2D(t,u).rgb,vec3(5.)); float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(.45,1.3,l),1.); }');
    this.blur = pass({ t: { value: null }, d: { value: new THREE.Vector2() } }, 'uniform sampler2D t; uniform vec2 d; void main(){ vec3 c=texture2D(t,u).rgb*.227; c+=(texture2D(t,u+d*1.38).rgb+texture2D(t,u-d*1.38).rgb)*.316+(texture2D(t,u+d*3.23).rgb+texture2D(t,u-d*3.23).rgb)*.0703; gl_FragColor=vec4(c,1.); }');
    this.out = pass({ t: { value: null }, b1: { value: null }, b2: { value: null }, px: { value: new THREE.Vector2() }, retro: { value: 0 }, scan: { value: 0 }, fast: { value: 0 }, flash: { value: 0 }, lift: { value: 1 }, time: fogU.time },
      `uniform sampler2D t,b1,b2; uniform vec2 px; uniform float retro,scan,fast,flash,time,lift;
       float by(vec2 p){ vec2 q=mod(p,4.); float a=mod(q.x+q.y*2.,4.)*4.+mod(q.y*3.+q.x*5.,4.); return a/16.-.47; }
       void main(){ vec2 e=(u-.5); float r=dot(e,e); vec3 c=texture2D(t,u).rgb;
        if(fast>.01){ for(int i=1;i<5;i++) c+=texture2D(t,u-e*float(i)*.022*fast*smoothstep(.04,.4,r)).rgb; c/=5.; }
        c+=texture2D(b1,u).rgb*.55+texture2D(b2,u).rgb*.6; c*=lift*(1.-r*.55); c=c*(1.+c*.12)/(1.+c*.62); c+=flash*vec3(.8,.9,1.);
        c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.14); c=pow(clamp(c,0.,1.),vec3(1./2.2)); vec2 p=u/px;
        c+=(fract(sin(dot(floor(p)+fract(time)*71.,vec2(12.9898,78.233)))*43758.5)-.5)*.018;
        if(retro>.5) c=floor(c*31.+.5+by(floor(p)))/31.;
        if(scan>.5) c*=.86+.2*step(1.,mod(floor(p.y),2.));
        gl_FragColor=vec4(c,1.); }`);
  }
  size(w, h, aspect, retro) {
    if (w === this.w && h === this.h && this.retro === retro) { this.cam.aspect = aspect; return; }
    this.w = w; this.h = h; this.retro = retro; this.r.setSize(w, h, false); this.cam.aspect = aspect;
    for (const t of [this.main, this.a1, this.a2, this.c1, this.c2]) t?.dispose();
    const T = (a, b, o = {}) => new THREE.WebGLRenderTarget(Math.max(2, a >> 0), Math.max(2, b >> 0), { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    this.main = T(w, h, { depthBuffer: true, samples: retro ? 0 : 4 }); this.a1 = T(w / 3, h / 3); this.a2 = T(w / 3, h / 3); this.c1 = T(w / 10, h / 10); this.c2 = T(w / 10, h / 10); this.mir.setSize(w >> 1, h >> 1);
    this.out.uniforms.px.value.set(1 / w, 1 / h); this.out.uniforms.retro.value = retro ? 1 : 0;
  }
  // Draw the scene as seen in a flat mirror lying on the road at `at`, tilted like the road.
  mirror(scene, road, at, normal) {
    const c = this.cam, m = this.mcam, n = normal, V = THREE.Vector3; c.updateMatrixWorld();
    const cp = new V().setFromMatrixPosition(c.matrixWorld), v = new V().subVectors(at, cp); v.reflect(n).negate().add(at);
    const look = new V(0, 0, -1).transformDirection(c.matrixWorld).add(cp), t = new V().subVectors(at, look).reflect(n).negate().add(at);
    m.position.copy(v); m.up.set(0, 1, 0).transformDirection(c.matrixWorld).reflect(n); m.lookAt(t); m.near = c.near; m.far = c.far; m.updateMatrixWorld(); m.projectionMatrix.copy(c.projectionMatrix);
    road.uniforms.reflM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
    // tilt the near plane onto the road so nothing below it shows
    const p = new THREE.Plane().setFromNormalAndCoplanarPoint(n, at).applyMatrix4(m.matrixWorldInverse), k = new THREE.Vector4(p.normal.x, p.normal.y, p.normal.z, p.constant), e = m.projectionMatrix.elements;
    const q = new THREE.Vector4((Math.sign(k.x) + e[8]) / e[0], (Math.sign(k.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); k.multiplyScalar(2 / k.dot(q)); e[2] = k.x; e[6] = k.y; e[10] = k.z + 1; e[14] = k.w;
    road.uniforms.refl.value = null; this.r.setRenderTarget(this.mir); this.r.render(scene, m); road.uniforms.refl.value = this.mir.texture;
  }
  draw(scene) {
    const { r } = this, go = (m, t) => { quad.material = m; r.setRenderTarget(t); r.render(qs, qc); }, bl = (a, b, w, h) => { this.blur.uniforms.t.value = a.texture; this.blur.uniforms.d.value.set(1 / w, 0); go(this.blur, b); this.blur.uniforms.t.value = b.texture; this.blur.uniforms.d.value.set(0, 1 / h); go(this.blur, a); };
    r.setRenderTarget(this.main); r.render(scene, this.cam); this.bright.uniforms.t.value = this.main.texture; go(this.bright, this.a1); bl(this.a1, this.a2, this.a1.width, this.a1.height);
    this.blur.uniforms.t.value = this.a1.texture; this.blur.uniforms.d.value.set(1 / this.c1.width, 0); go(this.blur, this.c1); bl(this.c1, this.c2, this.c1.width, this.c1.height);
    const o = this.out.uniforms; o.t.value = this.main.texture; o.b1.value = this.a1.texture; o.b2.value = this.c1.texture; go(this.out, null);
  }
}

// Rain: streaks that wrap around the camera and lean with its speed.
export class Rain {
  constructor(n = 1500) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(n * 3).map(Math.random), 3)); g.instanceCount = n;
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { off: { value: new THREE.Vector3() }, vel: { value: new THREE.Vector3(0, -22, 0) }, amt: { value: 1 }, tint: { value: new THREE.Color(0x9fb4e8) } },
      vertexShader: `attribute vec3 seed; uniform vec3 off, vel; varying float a; varying vec2 q; void main(){ vec3 B=vec3(34.,18.,34.); vec3 p=(fract(seed+off/B-cameraPosition/B)-.5)*B+cameraPosition; vec3 e=p+vel*.026*position.y; vec4 v=viewMatrix*vec4(e,1.), v0=viewMatrix*vec4(p,1.), v1=viewMatrix*vec4(p+vel*.026,1.); vec2 d=normalize(v1.xy-v0.xy+1e-4); v.xy+=vec2(-d.y,d.x)*position.x*(.007-.0011*v.z*.35); a=smoothstep(.6,3.,-v.z)*(1.-smoothstep(12.,17.,-v.z)); q=position.xy; gl_Position=projectionMatrix*v; }`,
      fragmentShader: 'uniform float amt; uniform vec3 tint; varying float a; varying vec2 q; void main(){ gl_FragColor=vec4(tint*max(a,0.)*amt*.5*max(1.-abs(q.x),0.)*max(q.y,0.),1.); }' });
    this.mesh = new THREE.Mesh(g, this.m); this.mesh.frustumCulled = false; this.mesh.layers.set(1); this.off = this.m.uniforms.off.value;
  }
  step(dt, camVel, amt) { const u = this.m.uniforms, w = [3, -24, 1.5]; this.off.x = (this.off.x + w[0] * dt) % 34; this.off.y = (this.off.y + w[1] * dt) % 18; this.off.z = (this.off.z + w[2] * dt) % 34; u.vel.value.set(w[0] - camVel.x * .55, w[1] - camVel.y, w[2] - camVel.z * .55); u.amt.value += (amt - u.amt.value) * Math.min(1, dt * 5); }
}

// Spray, sparks and exhaust flames share one pool of soft square sprites.
export class Puffs {
  constructor(tex, n = 420) {
    this.n = n; this.i = 0; this.p = []; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.c = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('at', this.a); g.setAttribute('tint', this.c); g.instanceCount = n;
    for (let i = 0; i < n; i++) this.p.push({ t: 1, life: 1 });
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { map: { value: tex } },
      vertexShader: 'attribute vec4 at,tint; varying vec4 c; varying vec2 u; void main(){ c=tint; u=position.xy*.5+.5; vec4 p=viewMatrix*vec4(at.xyz,1.); p.xy+=position.xy*at.w; gl_Position=projectionMatrix*p; }',
      fragmentShader: 'uniform sampler2D map; varying vec4 c; varying vec2 u; void main(){ float d=length(u-.5)*2.; float m=c.a<0.?1.-smoothstep(.3,1.,d):pow(max(0.,1.-d),1.4); gl_FragColor=vec4(c.rgb*m,max(c.a,0.)*m); }' })); this.mesh.frustumCulled = false; this.mesh.layers.set(1);
  }
  add(x, y, z, vx, vy, vz, o) { const p = this.p[this.i]; this.i = (this.i + 1) % this.n; Object.assign(p, { x, y, z, vx, vy, vz, t: 0, g: 0, drag: 2, solid: 0 }, o); }
  step(dt) {
    this.p.forEach((p, i) => { p.t += dt; const k = p.t / p.life; if (k >= 1) { this.a.setW(i, 0); return; } const e = Math.exp(-p.drag * dt); p.vx *= e; p.vz *= e; p.vy = p.vy * e - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const f = (1 - k) * Math.min(1, k * 8 + .3); this.a.setXYZW(i, p.x, p.y, p.z, p.s0 + (p.s1 - p.s0) * Math.sqrt(k)); this.c.setXYZW(i, p.c[0] * f, p.c[1] * f, p.c[2] * f, p.solid ? p.solid * f : -.001); });
    this.a.needsUpdate = this.c.needsUpdate = true;
  }
}
// Dark tyre marks on the wet road.
export class Marks {
  constructor(n = 700) { this.n = n; this.i = 0; this.last = {}; const g = new THREE.BufferGeometry(), ix = []; this.p = new THREE.BufferAttribute(new Float32Array(n * 12), 3); this.c = new THREE.BufferAttribute(new Float32Array(n * 12), 3); g.setAttribute('position', this.p); g.setAttribute('color', this.c); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 8), 2)); for (let i = 0; i < n; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x020204, transparent: true, opacity: .5, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); this.mesh.frustumCulled = false; this.mesh.layers.set(1); }
  put(id, on, x, y, z, rx, rz) { const l = this.last[id]; if (!on) { this.last[id] = null; return; } const now = [x - rx * .11, y + .025, z - rz * .11, x + rx * .11, y + .025, z + rz * .11]; if (!l) { this.last[id] = now; return; } if (Math.hypot(now[0] - l[0], now[2] - l[2]) < .45) return; this.p.array.set([...l, ...now], this.i * 12); this.i = (this.i + 1) % this.n; this.p.needsUpdate = true; this.last[id] = now; }
  clear() { this.p.array.fill(0); this.p.needsUpdate = true; this.last = {}; }
}
