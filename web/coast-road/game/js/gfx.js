// Builds the coast road for real-time rendering.
import * as T from '../lib/three.module.js';
import { noise, hash, smooth, roadX, roadDX, roadY, roadD, place, height, FINISH } from './world.js';
import { createPost } from './post.js';
import { CARS } from './sim.js';

const GRASS = 12, STONES = 20, NL = 12, NC = 6;
const SUN = new T.Vector3().setFromSphericalCoords(1, Math.PI / 2 - .36, Math.PI - .36);
const sunAz = Math.atan2(SUN.x, -SUN.z);
const TINTS = [[.075, .092, .11], [.50, .50, .48], [.028, .052, .10], [.17, .022, .02], [.26, .27, .27]];
const SKY = `uniform sampler2D tS;uniform vec3 uSun;
vec3 skyL(vec3 d,float lod){float el=asin(clamp(d.y,-1.,1.)),e=max(el,.004);e=e*(1.72-.72*smoothstep(0.,1.5,e));float U=.467+(atan(d.x,-d.z)-${sunAz.toFixed(5)})/6.2831853;
 vec3 c=textureLod(tS,vec2(U,clamp(e/1.5707963,.002,.998)),lod).rgb;c*=c*6.;float l=dot(c,vec3(.3,.6,.1));c=mix(c,vec3(l)*vec3(.86,.98,1.14),.55);c=pow(c/1.4,vec3(1.6))*1.4*.58;
 float m=max(dot(d,uSun),0.),hz=exp(-max(el,0.)*7.);c*=1.+vec3(1.,.82,.58)*(1.5*pow(m,60.)+.85*pow(m,9.)*(.35+.65*hz));return c+vec3(.62,.40,.22)*hz*pow(m,5.)*.75;}\n`;
const CLOUD = `uniform sampler2D tN;float cmask(vec3 p){return smoothstep(.505,.62,texture2D(tN,(p.xz+uSun.xz*((1100.-p.y)/uSun.y))/2600.).r);}\n`;

export async function createGfx(canvas, files, progress) {
  const R = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  R.toneMapping = T.NoToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.setClearColor(0, 1); R.info.autoReset = false;
  // glancing highlights come from the sky reflections, so the shadowed key light only adds diffuse light
  const S = new T.Scene(), C = new T.PerspectiveCamera(80, 1, .15, 30000);
  const rest = async (p, t) => { progress(p, t); await new Promise(r => setTimeout(r)); };
  const TX = {};
  for (const k of ['road_d', 'road_n', 'road_r', 'sand_d', 'sand_n', 'grass_d', 'rock_d', 'rock_n', 'trail_d', 'sky']) {
    const im = await createImageBitmap(files['t/' + k + '.jpg'], { imageOrientation: 'flipY', colorSpaceConversion: 'none' }), t = new T.Texture(im);
    t.flipY = false; t.wrapS = T.RepeatWrapping; t.wrapT = k === 'sky' ? T.ClampToEdgeWrapping : T.RepeatWrapping; t.anisotropy = k.startsWith('road') ? 16 : 6;
    if (k.endsWith('_d')) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; TX[k] = t;
  }
  const NT = (() => {
    const n = 512, a = new Uint8Array(n * n * 4), f = (x, y, p, o) => { let s = 0, A = .5, q = p; for (let i = 0; i < o; i++) { const X = x * q, Y = y * q, a = Math.floor(X), b = Math.floor(Y); let u = X - a, v = Y - b; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const m = (i, j) => hash((i % q) + q * 13, (j % q) + q * 31), c = m(a, b), d = m(a + 1, b), e = m(a, b + 1), g = m(a + 1, b + 1); s += A * (c + (d - c) * u + (e - c) * v + (c - d - e + g) * u * v); A *= .5; q *= 2; } return s; };
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) a.set([f(x / n, y / n, 4, 6) * 255, f(x / n + .37, y / n + .11, 8, 5) * 255, f(x / n + .7, y / n + .6, 32, 4) * 255, 255], (y * n + x) * 4);
    const t = new T.DataTexture(a, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
  })();
  const uCar = { value: Array.from({ length: NC }, () => new T.Vector4(0, -1e4, 2, 0)) }, uMe = { value: new T.Vector3(0, -1e4, 0) }, uTime = { value: 0 };
  const U = { tN: { value: NT }, tS: { value: TX.sky }, uSun: { value: SUN }, tG: { value: TX.grass_d }, tK: { value: TX.rock_d }, tKn: { value: TX.rock_n }, tSd: { value: TX.sand_d }, tSn: { value: TX.sand_n }, tT: { value: TX.trail_d }, tA: { value: TX.road_d }, tAn: { value: TX.road_n }, tAr: { value: TX.road_r }, uCar, uMe, uTime };
  const patch = (m, vHead, vBody, fHead, reps) => { const id = vHead + fHead + reps.join(); m.customProgramCacheKey = () => id; m.onBeforeCompile = s => { Object.assign(s.uniforms, U, m.userData.u || {}); s.vertexShader = vHead + '\n' + (vHead.includes('uTw') ? s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal=tw(uv.x)*objectNormal;') : s.vertexShader).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vBody); let f = s.fragmentShader; for (const [a, b] of reps) f = f.replace('#include <' + a + '>', b); s.fragmentShader = fHead + '\n' + f; }; return m; };

  // sky and reflections
  const skyFS = 'varying vec3 p;' + SKY, sphere = new T.SphereGeometry(10, 48, 24);
  const dome = new T.Mesh(sphere, new T.ShaderMaterial({ uniforms: U, side: T.BackSide, depthWrite: false, vertexShader: 'varying vec3 p;void main(){p=position;vec4 q=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=q.xyww;}', fragmentShader: skyFS + 'void main(){gl_FragColor=vec4(skyL(normalize(p),0.),1.);}' })); dome.frustumCulled = false; dome.renderOrder = 10; S.add(dome);
  { const e = new T.Scene(); e.add(new T.Mesh(sphere, new T.ShaderMaterial({ uniforms: U, side: T.BackSide, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: skyFS + 'void main(){vec3 d=normalize(p);vec3 c=skyL(d,3.);if(d.y<0.)c=mix(c,vec3(.10,.10,.09),smoothstep(0.,-.12,d.y));gl_FragColor=vec4(c,1.);}' }))); S.environment = new T.PMREMGenerator(R).fromScene(e, 0, .1, 100).texture; }
  const key = new T.DirectionalLight(new T.Color(1, .86, .70), .75); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 160 }); key.shadow.bias = -.0006; key.shadow.normalBias = .03; key.shadow.radius = 5; S.add(key, key.target);

  // ---------- land
  await rest(.72, 'Raising the mountains');
  const terM = patch(new T.MeshStandardMaterial({ roughness: 1, envMapIntensity: .95 }), 'attribute float aD;varying float vD;varying vec3 vW,vG;', 'vD=aD;vW=position;vG=normal;',
    `varying float vD;varying vec3 vW,vG;uniform vec3 uSun;uniform sampler2D tG,tK,tKn,tSd,tT,tSn;${CLOUD}vec3 ds(vec3 c,float k){return mix(c,vec3(dot(c,vec3(.3,.6,.1))),k);}vec3 tri(sampler2D t,vec3 p,vec3 w){return texture2D(t,p.zy).rgb*w.x+texture2D(t,p.xz).rgb*w.y+texture2D(t,p.xy).rgb*w.z;}`,
    [['map_fragment', `vec3 w3=pow(abs(vG),vec3(5.));w3/=(w3.x+w3.y+w3.z);float vz=length(vViewPosition),far=smoothstep(60.,500.,vz);vec3 mac=texture2D(tN,vW.xz/310.).rgb,mi=texture2D(tN,vW.xz/37.).rgb;
     vec3 gr=ds(texture2D(tG,vW.xz/9.).rgb,.72)*vec3(1.05,1.,.84);gr=mix(gr,ds(texture2D(tG,vW.zx/47.).rgb,.65)*vec3(1.05,1.,.82),.5);gr*=mix(.62,1.25,smoothstep(.3,.7,mac.r*.6+mi.g*.4));gr=mix(gr,gr*vec3(.66,.80,.60),smoothstep(.45,.62,mac.g));gr*=mix(1.05,.9,far);
     vec3 rk=ds(mix(tri(tK,vW/6.,w3),tri(tK,vW/41.,w3),.45),.82)*vec3(.92,.98,1.04)*.8;float sl=vG.y+(mi.r-.5)*.35+(mac.b-.5)*.1,ra=1.-smoothstep(.70,.86,sl);vec3 c=mix(gr,rk,ra);
     float sh=1.-smoothstep(4.6,6.3,abs(vD)+(mi.b-.5)*2.2);vec3 gv=pow(mix(ds(texture2D(tSd,vW.xz/1.1).rgb,.8),ds(texture2D(tT,vW.xz/1.9).rgb,.8),.6)*3.2,vec3(1.7))*.137;c=mix(c,gv,sh);
     c*=mix(1.,.45,smoothstep(7.,1.,vW.y));c*=mix(1.,.55,(1.-sh)*(1.-far)*(1.-ra));diffuseColor.rgb=c;`],
    ['normal_fragment_maps', `{vec3 a=texture2D(tKn,vW.zy/6.).xyz*2.-1.,b=texture2D(tKn,vW.xz/6.).xyz*2.-1.,d=texture2D(tKn,vW.xy/6.).xyz*2.-1.,a2=texture2D(tKn,vW.zy/41.).xyz*2.-1.,d2=texture2D(tKn,vW.xy/41.).xyz*2.-1.,gn=texture2D(tSn,vW.xz/1.1).xyz*2.-1.;
     vec3 pn=vec3(0.,a.y+a2.y,a.x+a2.x)*w3.x+vec3(b.x,0.,-b.y)*w3.y+vec3(d.x+d2.x,d.y+d2.y,0.)*w3.z;normal=normalize((viewMatrix*vec4(normalize(vG+pn*mix(.25,1.,ra)*(1.-sh)+vec3(gn.x,0.,-gn.y)*sh*1.5),0.)).xyz);}`],
    ['opaque_fragment', 'outgoingLight+=diffuseColor.rgb*vec3(1.,.74,.48)*max(dot(vG,uSun),0.)*cmask(vW)*1.1*smoothstep(80.,300.,vz);\n#include <opaque_fragment>']]);
  const land = (nx, nz, at) => { const sunk = new Uint8Array(nx * nz);
    const p = new Float32Array(nx * nz * 3), n = new Float32Array(nx * nz * 3), dd = new Float32Array(nx * nz), ix = new Uint32Array((nx - 1) * (nz - 1) * 6); let q = 0;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i, [x, z, sink, e, near] = at(i, j), y = height(x, z); p.set([x, y - sink, z], k * 3); sunk[k] = sink > 1 ? 1 : 0; const a = height(x - e, z) - (near ? height(x + e, z) : height(x + e, z)), b = height(x, z - e) - height(x, z + e), l = Math.hypot(a, 2 * e, b); n.set([a / l, 2 * e / l, b / l], k * 3); dd[k] = roadD(x, z); }
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; if (sunk[a] && sunk[a + 1] && sunk[a + nx] && sunk[a + nx + 1]) continue; ix.set([a, a + nx, a + 1, a + 1, a + nx, a + nx + 1], q); q += 6; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(n, 3)); g.setAttribute('aD', new T.BufferAttribute(dd, 1)); if (!q) return; g.setIndex(new T.BufferAttribute(ix.slice(0, q), 1)); const m = new T.Mesh(g, terM); m.receiveShadow = true; S.add(m); return m;
  };
  const DS = [-74, -64, -55, -47, -40, -34, -29, -25, -21.5, -18.5, -16, -13.8, -12, -10.4, -9, -7.8, -6.8, -6, -5.3, -4.7, -4.1, -3.4, 3.4, 4.1, 4.7, 5.3, 6, 6.8, 7.8, 9, 10.4, 12, 13.8, 16, 18.5, 21.5, 25, 29, 34, 40, 47, 55];
  for (let c = 0; c < 14; c++) { const s0 = -40 + c * 100, st = 1.25; land(DS.length, 81, (i, j) => { const s = s0 + 100 - j * st, k = roadDX(s), d = DS[i]; return [roadX(s) + d * Math.sqrt(1 + k * k), -s, i === 0 || i === DS.length - 1 ? .6 : 0, .5]; }); if (c % 4 === 3) await rest(.74 + c * .003, 'Raising the mountains'); }
  const grid = (x0, x1, z0, z1, st, hole) => { const X = Math.round((x1 - x0) / st), Z = Math.round((z1 - z0) / st), K = 50; for (let a = 0; a < X; a += K) for (let b = 0; b < Z; b += K) land(Math.min(K, X - a) + 1, Math.min(K, Z - b) + 1, (i, j) => { const x = x0 + (a + i) * st, z = z0 + (b + j) * st; return [x, z, hole(x, z) ? st * 1.6 + 4 : 0, st]; }); };
  const inStrip = m => (x, z) => { const s = -z, d = roadD(x, z); return s > -40 + m && s < 1360 - m && d > -74 + m && d < 55 - m; };
  grid(-420, 700, -1500, 60, 5, inStrip(9)); await rest(.80, 'Raising the mountains');
  grid(-5200, 6800, -9000, 90, 30, (x, z) => x > -375 && x < 655 && z > -1455 && z < 15);

  // ---------- road
  await rest(.83, 'Laying the asphalt');
  {
    const p = [], u = [], n = [], ix = [], K = 12, hw = 4.05; let r = 0;
    for (let s = -30; s < 1330; s += 1, r++) { const k = roadDX(s), l = Math.hypot(1, k); for (let i = 0; i <= K; i++) { const d = (i / K * 2 - 1) * hw; p.push(roadX(s) + d / l, roadY(s) + .055 * (1 - (d / hw) ** 2) - .05 * smooth(3.7, 4.05, Math.abs(d)), -s + d * k / l); u.push(d, s); n.push(d * .007, .9986, .052); } if (r) for (let i = 0; i < K; i++) { const a = (r - 1) * (K + 1) + i; ix.push(a, a + 1, a + K + 1, a + 1, a + K + 2, a + K + 1); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setIndex(ix);
    const m = patch(new T.MeshStandardMaterial({ roughness: .8, envMapIntensity: .8 }), 'varying vec2 vR;', 'vR=uv;', `varying vec2 vR;uniform sampler2D tA,tAn,tAr,tSd,tN;uniform vec4 uCar[${NC}];uniform vec3 uMe;float rR;vec3 rN;`, [
      ['map_fragment', `vec2 q=vR;float D=q.x;vec3 n1=texture2D(tN,q/vec2(9.,23.)).rgb,n2=texture2D(tN,q/2.3).rgb,n3=texture2D(tN,q/61.).rgb;float eb=abs(D)+(n2.b-.5)*.55+(n1.g-.5)*.5;if(eb>3.92)discard;
       vec3 a=texture2D(tA,q/3.4+vec2(.13,0.)).rgb,b=texture2D(tA,vec2(-q.x,q.y)/1.9+.31).rgb,c=mix(a,b,.35);c=mix(vec3(dot(c,vec3(.333))),c,.35)*vec3(.95,.98,1.03)*.40;float tr=exp(-pow((abs(abs(D)-1.75)-.78)/.30,2.));c*=1.-.20*tr;c*=mix(.72,1.22,smoothstep(.3,.7,n1.r*.5+n3.g*.5));c*=1.-.28*exp(-pow((abs(D)-1.75)/.28,2.))*n1.g;
       float px=fwidth(D)*.75+.004,wear=smoothstep(.30,.56,n2.b*.55+n2.g*.3+n1.b*.25+.02),gr=dot(a,vec3(.333));wear*=smoothstep(.02,.09,gr);float yl=(1.-smoothstep(.05-px,.05+px,abs(abs(D)-.13)))*wear,wl=(1.-smoothstep(.06-px,.06+px,abs(abs(D)-3.4)))*wear;c=mix(c,vec3(.46,.29,.065)*(.55+gr*1.4),yl*.86);c=mix(c,vec3(.50,.50,.47)*(.6+gr*1.2),wl*.82);
       if(abs(q.y-${FINISH}.)<1.2){vec2 k=floor(vec2(D*1.25,(q.y-${FINISH}.)*1.25));c=mix(c,vec3(.5)*mod(k.x+k.y,2.),.8*wear);}
       float dirt=smoothstep(3.35,3.9,eb)*.8;vec3 dc=texture2D(tSd,q/1.7).rgb;c=mix(c,mix(dc,vec3(dot(dc,vec3(.3,.6,.1))),.8)*.41,dirt);float damp=smoothstep(.47,.60,n1.r*.6+n3.r*.4)*(1.-dirt);c*=1.-.30*damp;
       rR=clamp(texture2D(tAr,q/3.4+vec2(.13,0.)).r-.16*tr-.30*damp,.34,1.);rN=mix(texture2D(tAn,q/3.4+vec2(.13,0.)).xyz,texture2D(tAn,vec2(-q.x,q.y)/1.9+.31).xyz,.3)*2.-1.;diffuseColor.rgb=c;`],
      ['roughnessmap_fragment', 'float roughnessFactor=rR;'],
      ['normal_fragment_maps', '{vec3 e1=normalize((viewMatrix*vec4(1.,0.,0.,0.)).xyz),e2=normalize((viewMatrix*vec4(0.,0.,-1.,0.)).xyz);normal=normalize(normal+(e1*rN.x+e2*rN.y)*.75);}'],
      ['opaque_fragment', `float oc=1.;vec3 hl=vec3(0.);for(int i=0;i<${NC};i++){vec4 k=uCar[i];vec2 w=vR-k.xy;vec2 e=max(abs(w)-vec2(.62,k.z-.25),0.);float l=length(e);oc*=mix(.07,1.,smoothstep(0.,.62,l))*mix(.72,1.,smoothstep(.3,2.2,l));float f=w.y*k.w-k.z;if(k.w!=0.&&f>0.)hl+=vec3(1.,.86,.66)*exp(-pow(w.x/(.7+f*.12),2.))*smoothstep(.5,5.,f)*exp(-f*.11);}
       {vec2 w=vR-uMe.xy;float c=cos(uMe.z),s=sin(uMe.z);w=vec2(c*w.x-s*w.y,s*w.x+c*w.y);oc*=mix(.25,1.,smoothstep(0.,.16,length(max(abs(w)-vec2(.05,.42),0.))));}
       outgoingLight*=oc;outgoingLight+=diffuseColor.rgb*hl*3.2;\n#include <opaque_fragment>`]]);
    const o = new T.Mesh(g, m); o.receiveShadow = true; o.frustumCulled = false; S.add(o);
  }

  // ---------- models baked to vertex colours
  const geo = (name, half) => { const b = files['m/' + name + '.bin'], [nv, ni] = new Uint32Array(b, 0, 2), g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Int16Array(b, 8, nv * 4), 4, true)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(b, 8 + nv * 8, nv * 4), 4, true)); g.setAttribute('aC', new T.BufferAttribute(new Uint8Array(b, 8 + nv * 12, nv * 4), 4, true)); g.setAttribute('aM', new T.BufferAttribute(new Uint8Array(b, 8 + nv * 16, nv * 4), 4, true)); let ix = new Uint32Array(b, 8 + nv * 20, ni); if (half) { const P = g.attributes.position, o = []; for (let i = 0; i < ni; i += 3) if (Math.sign(P.getX(ix[i]) + P.getX(ix[i + 1]) + P.getX(ix[i + 2])) === half) o.push(ix[i], ix[i + 1], ix[i + 2]); ix = new Uint32Array(o); } g.setIndex(new T.BufferAttribute(ix, 1)); g.boundingSphere = new T.Sphere(new T.Vector3(), 1.3); return g; };
  const bakedV = 'attribute vec4 aC,aM;varying vec3 vC,vM,vO,vNo;', bakedB = 'vC=aC.rgb*aC.rgb;vM=aM.rgb;vO=position;vNo=normal;';
  const carM = (base, tint) => { const m = new T.MeshStandardMaterial({ side: T.DoubleSide }); m.userData.u = { uB: { value: new T.Vector3(...base) }, uT: { value: new T.Vector3(...tint) } }; return patch(m, bakedV, bakedB, 'varying vec3 vC,vM,vO;uniform vec3 uB,uT;float pm;', [['map_fragment', 'pm=(1.-smoothstep(.05,.13,distance(vC,uB)))*step(.5,vM.y+(uB.r>.5?1.:0.))*step(vM.z,.5);diffuseColor.rgb=vM.z>.5?vec3(.012):mix(vC,uT,pm);'], ['roughnessmap_fragment', 'float roughnessFactor=vM.z>.5?.06:mix(clamp(vM.x,.18,1.),.30,pm);'], ['metalnessmap_fragment', 'float metalnessFactor=mix(vM.y,.35,pm);']]); };
  const rigM = patch(new T.MeshStandardMaterial({ side: T.DoubleSide }), bakedV, bakedB, 'varying vec3 vC,vM,vO,vNo;uniform sampler2D tN;uniform float uKind;', [['map_fragment', `float gp=uKind<.5&&vNo.y>.6&&vO.y>.1?1.:0.;vec3 c=vC;if(uKind<.5){if(c.r>.45&&c.g<.2)c=vec3(.50,.23,.045);if(vNo.y>.6&&vO.y>.1){float g=texture2D(tN,vO.xz*9.).b;c=vec3(.012+.03*step(.62,g));}}else c*=.62;diffuseColor.rgb=c;`], ['roughnessmap_fragment', 'float roughnessFactor=max(clamp(vM.x,.45,1.),gp*.92);'], ['metalnessmap_fragment', 'float metalnessFactor=vM.y*.7*(1.-gp);']]);
  const boardM = rigM.clone(), shoeM = rigM.clone(); [boardM, shoeM].forEach((m, i) => { m.userData.u = { uKind: { value: i } }; m.onBeforeCompile = rigM.onBeforeCompile; patch(m, bakedV, bakedB, 'varying vec3 vC,vM,vO,vNo;uniform sampler2D tN;uniform float uKind;', [['map_fragment', `float gp=uKind<.5&&vNo.y>.6&&vO.y>.1?1.:0.;vec3 c=vC;if(uKind<.5){if(c.r>.45&&c.g<.2)c=vec3(.50,.23,.045);if(vNo.y>.6&&vO.y>.1){float g=texture2D(tN,vO.xz*9.).b;c=vec3(.012+.03*step(.62,g));}}else c*=.62;diffuseColor.rgb=c;`], ['roughnessmap_fragment', 'float roughnessFactor=max(clamp(vM.x,.45,1.),gp*.92);'], ['metalnessmap_fragment', 'float metalnessFactor=vM.y*.7*(1.-gp);']]); });
  const rockM = patch(new T.MeshStandardMaterial({ roughness: .95 }), 'attribute vec4 aC;varying vec3 vC,vO,vN2;varying float vH;', 'vC=aC.rgb*aC.rgb;vO=position*3.;vN2=normal;vH=.45+.8*fract(instanceMatrix[3].x*7.31+instanceMatrix[3].z*3.17);', 'varying vec3 vC,vO,vN2;varying float vH;uniform sampler2D tK;', [['map_fragment', 'vec3 w=abs(vN2);w/=w.x+w.y+w.z;vec3 k=texture2D(tK,vO.zy*.4).rgb*w.x+texture2D(tK,vO.xz*.4).rgb*w.y+texture2D(tK,vO.xy*.4).rgb*w.z;float l=dot(vC,vec3(.3,.6,.1));diffuseColor.rgb=vec3(.93,.97,1.)*pow(dot(k,vec3(.333))*3.6,1.5)*mix(.17,l,.6)*1.05*vH;']]);

  await rest(.85, 'Scattering stones');
  let rs = 5; const rnd = () => (rs = (Math.imul(rs, 1664525) + 1013904223) >>> 0) / 4294967296, O = new T.Object3D();
  const inst = (g, m, a, cast) => { const I = new T.InstancedMesh(g, m, a.length); a.forEach((q, j) => { O.position.set(...q.p); O.rotation.set(...(q.r || [0, 0, 0])); O.scale.setScalar(q.s || 1); O.updateMatrix(); I.setMatrixAt(j, O.matrix); }); I.castShadow = !!cast; I.receiveShadow = true; I.computeBoundingSphere(); S.add(I); return I; };
  const onRoad = (s, d) => { const [x, z] = place(s, d); return [x, Math.abs(d) < 3.9 ? roadY(s) + .055 * (1 - (d / 4.05) ** 2) : height(x, z), z]; };
  const stones = []; const rg = [geo('rock0m'), geo('rock2m')], rl = [geo('rock0l'), geo('rock2l')], lite = (g, m) => { const o = new T.InstancedMesh(g, rockM, 0); o.instanceMatrix = m.instanceMatrix; o.count = m.count; o.boundingSphere = m.boundingSphere; o.receiveShadow = true; S.add(o); return o; };
  for (let c = 0; c * STONES < 1300; c++) { const a = [[], []]; for (let i = 0; i < 420; i++) { const s = (c + rnd()) * STONES - 10, on = rnd() < .10; let d = on ? 1 + rnd() * 2.7 : 3.72 + Math.abs(rnd() + rnd() + rnd() - 1.5) * 1.7; if (rnd() < .5) d = -d; const z = (.010 + .085 * rnd() ** 8) * (on ? .5 : 1), p = onRoad(s, d); p[1] -= z * .1; a[i & 1].push({ p, r: [rnd() * .5, rnd() * 6.3, rnd() * .5], s: z * .75 }); } stones.push({ s: c * STONES, m: a.map((q, i) => inst(rg[i], rockM, q)) }); stones[c].l = stones[c].m.map((m, i) => lite(rl[i], m)); }
  const props = [], BG = geo('boulder'), CG = geo('cliff'), BL = geo('boulderl'), CL = geo('cliffl');
  { const b = []; for (let i = 0; i < 260; i++) { const left = rnd() < .8, s = rnd() * 1250, d = left ? -(8 + rnd() * 44) : 8 + rnd() * 8, p = onRoad(s, d), q = .25 + 1.3 * rnd() ** 3; p[1] -= q * .15; b.push({ t: s, p, r: [rnd() * .4, rnd() * 6.3, rnd() * .4], s: q * .75 }); } for (let i = 0; i < 25; i++) { const f = b.filter(q => Math.floor(q.t / 50) === i); if (!f.length) continue; const m = inst(BG, rockM, f, true); props.push({ s: i * 50 + 25, m, l: lite(BL, m) }); } const c = []; for (let s = 48; s < 1240; s += 45 + rnd() * rnd() * 170) { const p = onRoad(s, -(19 + rnd() * 9)), q = .6 + rnd() * .5; p[1] -= 1.5 * q; c.push({ t: s, p, r: [0, 1.0 + rnd() * .7 - Math.atan(roadDX(s)), 0], s: 10.5 * q }); } for (let i = 0; i < 25; i++) { const f = c.filter(q => Math.floor(q.t / 50) === i); if (!f.length) continue; const m = inst(CG, rockM, f, true); props.push({ s: i * 50 + 25, m, l: lite(CL, m) }); } }

  // ---------- long greying grass, in chunks with three levels of detail
  await rest(.88, 'Growing the grass');
  const grassM = patch(new T.MeshStandardMaterial({ roughness: .9, side: T.DoubleSide, envMapIntensity: .95 }), 'attribute vec2 aB;varying vec2 vBl,vP;varying vec3 vR;uniform float uTime;', `vBl=aB;vec2 ip=vec2(instanceMatrix[3].x,instanceMatrix[3].z);vP=ip;vR=fract(sin(vec3(dot(ip,vec2(12.98,78.23)),dot(ip,vec2(39.34,11.13)),dot(ip,vec2(73.15,52.23))))*vec3(43758.5,23421.6,14375.9));
     float gs=sin(uTime*1.3+ip.x*.11+ip.y*.07)*.5+sin(uTime*2.9+ip.x*.43-ip.y*.31+aB.y*6.)*.28;transformed.xz+=vec2(-.10,.05)*(gs+.4)*aB.x*aB.x;`,
    'varying vec2 vBl,vP;varying vec3 vR;uniform sampler2D tN;', [['map_fragment', `vec2 vB=clamp(vBl,0.,1.);float mg=texture2D(tN,vP/43.).r*.6+texture2D(tN,vP/9.).g*.4,r=fract(vB.y*7.13+vR.x);vec3 dry=mix(vec3(.40,.375,.30),vec3(.52,.49,.41),r),gy=mix(vec3(.30,.31,.28),vec3(.43,.43,.40),r),gn=vec3(.17,.185,.115);
     vec3 c=mix(gy,dry,smoothstep(.38,.62,mg+.25*(vR.y-.5)));c=mix(c,gn,smoothstep(.62,.95,vR.z+.3*(1.-vB.x))*.75);c=mix(c*vec3(.72,.78,.6),c,smoothstep(0.,.5,vB.x));c*=mix(.22,1.05,pow(vB.x,.8))*.66*vec3(1.13,1.,.82);diffuseColor.rgb=c;`], ['normal_fragment_maps', 'normal=normalize(mix(normal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz,.62));']]);
  const clump = (nb, rad, wd, hh, SG) => { rs = 77; const p = [], n = [], b = [], ix = []; for (let i = 0; i < nb; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * rad, x = Math.cos(a) * r, z = Math.sin(a) * r, h = hh * (.5 + .6 * rnd()), f = rnd() * 6.283, ld = rnd() * 6.283, ln = h * (.12 + .45 * rnd() * rnd()), lx = Math.cos(ld) * ln - h * .24, lz = Math.sin(ld) * ln + h * .06, cx = Math.cos(f), cz = Math.sin(f), v0 = p.length / 3, id = rnd(), head = SG > 3 && rnd() < .42;
      for (let j = 0; j <= SG; j++) { const t = j / SG, o = t * t; let w = wd * (1 - t * .8); if (head) w = t < .7 ? wd * .35 : t < .99 ? wd * 1.25 : wd * .3; for (const e of [-1, 1]) { p.push(x + lx * o + cx * w * e, h * (t - .18 * o * (ln / h)), z + lz * o + cz * w * e); n.push(-cz, .25, cx); b.push(t, id); } if (j) { const q = v0 + j * 2; ix.push(q - 2, q - 1, q, q - 1, q + 1, q); } } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('aB', new T.Float32BufferAttribute(b, 2)); g.setIndex(ix); return g; };
  const LOD = [clump(26, .36, .0046, .92, 4), clump(12, .40, .010, .92, 2), clump(5, .45, .026, .90, 1)], grass = [];
  for (let c = 0; c * GRASS < 1300; c++) { rs = c * 977 + 3; const mk = (n, d0, d1, d2, sc) => { const M = []; for (let i = 0; i < n * 1.5 && M.length < n; i++) { const s = (c + rnd()) * GRASS - 12, left = rnd() < .56, d = left ? -(d0 + (d1 - d0) * rnd() ** 1.25) : d0 + (d2 - d0) * rnd(); if (!left && d2 <= d0) continue; const [x, z] = place(s, d), y = height(x, z), sx = height(x + .5, z) - y, sz = height(x, z + .5) - y; if (sx * sx + sz * sz > .3) continue; const den = noise(x * .23, z * .23) * .6 + noise(x * .05 + 9, z * .05) * .4; if (den < .27) continue; O.position.set(x, y - .03, z); O.rotation.set((rnd() - .5) * .2, (rnd() - .5) * 1.4, (rnd() - .5) * .2); O.scale.setScalar(sc * (.55 + .75 * den + .25 * rnd()) * (.5 + .5 * smooth(0, 2.2, Math.abs(d) - 5 + rnd()))); O.updateMatrix(); M.push(...O.matrix.elements); if (M.length >= n * 16) break; } return new Float32Array(M); };
    const sets = [mk(4200, 5, 17, 17, 1.12), mk(2600, 17, 58, 17, 1.45)], ch = { s: c * GRASS - 6, near: [], far: null }; const [bx, bz] = place(ch.s, -10), sph = new T.Sphere(new T.Vector3(bx, roadY(ch.s) + 3, bz), 62);
    const im = (g, a) => { const m = new T.InstancedMesh(g, grassM, 0); m.instanceMatrix = a; m.count = a.count; m.boundingSphere = sph; m.receiveShadow = true; m.visible = false; m.userData.n = a.count; S.add(m); return m; };
    const A = sets.map(q => new T.InstancedBufferAttribute(q, 16)); ch.near = LOD.map(g => im(g, A[0])); ch.far = [im(LOD[1], A[1]), im(LOD[2], A[1])]; grass.push(ch); if (c % 25 === 24) await rest(.88 + c * .0006, 'Growing the grass'); }

  // ---------- guardrail and power lines
  await rest(.95, 'Finishing touches');
  const zinc = patch(new T.MeshStandardMaterial({ color: 0x8b9092, metalness: .55, roughness: .55, side: T.DoubleSide }), 'varying vec3 vW;', '#ifdef USE_INSTANCING\nvW=(instanceMatrix*vec4(position,1.)).xyz;\n#else\nvW=position;\n#endif', 'varying vec3 vW;uniform sampler2D tN;float ru,zq;', [['map_fragment', 'zq=texture2D(tN,vec2(vW.z*.35,vW.y*.9)).b;ru=smoothstep(.56,.72,texture2D(tN,vec2(vW.z*.05,vW.y*.35)).g*.6+zq*.4);diffuseColor.rgb*=.62+.6*zq;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.065,.035),ru*.8);'], ['metalnessmap_fragment', 'float metalnessFactor=metalness*(1.-ru);'], ['roughnessmap_fragment', 'float roughnessFactor=mix(roughness+.15*zq,.95,ru);']]);
  { const pr = [[0, .42], [.05, .45], [.075, .49], [.075, .53], [.02, .565], [.02, .6], [.075, .635], [.075, .675], [.05, .71], [0, .74]], K = pr.length, posts = [];
    for (let c = 0; c < 13; c++) { const p = [], ix = []; let r = 0; for (let s = Math.max(6, c * 100); s <= c * 100 + 100; s += 1, r++) { for (const [a, b] of pr) { const [x, z] = place(s, 4.85 - a); p.push(x, roadY(s) + b, z); } if (r) for (let i = 0; i < K - 1; i++) { const a = (r - 1) * K + i; ix.push(a, a + K, a + 1, a + 1, a + K, a + K + 1); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); const m = new T.Mesh(g, zinc); m.castShadow = m.receiveShadow = true; S.add(m); }
    for (let s = 6.5; s < 1300; s += 3.8) { const [x, z] = place(s, 4.98); posts.push({ p: [x, roadY(s) + .15, z], r: [0, -Math.atan(roadDX(s)), (rnd() - .5) * .04] }); } const I = inst(new T.BoxGeometry(.10, 1.2, .16), zinc, posts, true); I.frustumCulled = false;
    const wood = new T.MeshStandardMaterial({ color: 0x4a4038, roughness: .95 }), wires = [], P = [], A = []; let prev; for (let s = 25; s < 1290; s += 44) { const [x, z] = place(s, -10.5 - 2 * rnd()), y = height(x, z), t = (rnd() - .5) * .05, yaw = -Math.atan(roadDX(s)); P.push({ p: [x, y + 4.4, z], r: [0, 0, t] }); A.push({ p: [x - t * 8.3, y + 8.35, z], r: [0, yaw, t] }); const top = [-.95, 0, .95].map(o => new T.Vector3(x - t * 8.3 + Math.cos(yaw) * o, y + 8.62, z - Math.sin(yaw) * o)); if (prev) top.forEach((q, i) => { const m = prev[i].clone().lerp(q, .5); m.y -= 1.1; wires.push(new T.TubeGeometry(new T.QuadraticBezierCurve3(prev[i], m, q), 14, .014, 3)); }); prev = top; }
    { const p = [], n = [], ix = []; for (const g of wires) { const v = p.length / 3; p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); for (const i of g.index.array) ix.push(i + v); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setIndex(ix);
      // never thinner than about a pixel, so distant wires do not break into dots
      const m = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: 'void main(){float d=distance(position,cameraPosition);gl_Position=projectionMatrix*viewMatrix*vec4(position+normal*(d>420.?-.014:max(0.,d*.0011-.014)),1.);}', fragmentShader: 'void main(){gl_FragColor=vec4(.010,.011,.012,1.);}' })); m.frustumCulled = false; S.add(m); }
    inst(new T.CylinderGeometry(.11, .16, 9, 8), wood, P, true); inst(new T.BoxGeometry(2.2, .11, .09), wood, A); }

  // ---------- sea
  { const n = 384, x0 = -300, z0 = -2700, sz = 2800, a = new Uint16Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) a[j * n + i] = T.DataUtils.toHalfFloat(Math.max(-60, Math.min(60, height(x0 + (i + .5) / n * sz, z0 + (j + .5) / n * sz)))); const t = new T.DataTexture(a, n, n, T.RedFormat, T.HalfFloatType); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true;
    const m = new T.ShaderMaterial({ uniforms: { ...U, tF: { value: t } }, vertexShader: 'varying vec3 w;void main(){w=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 w;uniform sampler2D tF;uniform float uTime;${SKY}${CLOUD}
      float wv(vec2 p){float t=uTime;return texture2D(tN,p/190.+t*.004).r*3.2+texture2D(tN,p.yx/71.+.3-t*.007).g*1.5+texture2D(tN,p/23.+vec2(t*.02,-t*.013)).r*.55+texture2D(tN,p.yx/8.+t*.03).g*.17;}
      void main(){vec3 V=w-cameraPosition;float z=length(V);V/=z;float e=max(.35,z*.0016),h=wv(w.xz),hx=wv(w.xz+vec2(e,0.)),hz=wv(w.xz+vec2(0.,e)),f=1./(1.+z*.00035);vec3 N=normalize(vec3((h-hx)/e*f,1.,(h-hz)/e*f)),r=reflect(V,N);r.y=abs(r.y)+.05;r=normalize(r);float F=min(.02+.98*pow(1.-max(dot(-V,N),0.),5.),.72);vec3 c=mix(vec3(.018,.040,.046),skyL(r,3.)*.86,F);
      float cm=cmask(w);c+=vec3(1.,.74,.46)*pow(max(dot(r,uSun),0.),90.)*(.25+2.6*cm)*1.3+vec3(.05,.045,.035)*cm;float b=texture2D(tF,(w.xz-vec2(-300.,-2700.))/2800.).r,k=texture2D(tN,w.xz/60.+uTime*.006).g,k2=texture2D(tN,w.xz/17.-uTime*.01).r;float fo=smoothstep(-9.5,-1.,b+(k-.5)*9.+sin(uTime*.7+k*9.)*.8)*smoothstep(.35,.62,k2+smoothstep(-5.,0.,b)*.25);if(w.x<-290.||w.z<-2690.||w.x>2490.||w.z>90.)fo=0.;
      float cap=smoothstep(.66,.74,k*.55+k2*.45)*.5*smoothstep(3000.,300.,z);c=mix(c,vec3(.52,.55,.57),clamp(fo*.85+cap,0.,.9));gl_FragColor=vec4(c,1.);}` });
    const o = new T.Mesh(new T.PlaneGeometry(40000, 40000).rotateX(-Math.PI / 2).translate(0, 0, -12000), m); o.frustumCulled = false; o.renderOrder = 5; S.add(o); }

  // ---------- cars and rider
  const cg = {}, base = { suv: [.43, .43, .42], sedan: [0, 0, 0], hatch: [.8, .02, .02] }, mats = {};
  for (const k in CARS) { cg[k] = [geo(k + '0'), geo(k + '2'), geo(k + '3')]; { const c = cg[k][0].attributes.aC, n = new Map(); if (k === 'hatch') { for (let i = 0; i < c.count; i += 7) { const q = [c.getX(i), c.getY(i), c.getZ(i)]; if (q[0] > .5 && q[1] < .4) { const s = q.map(v => (v * v).toFixed(3)).join(); n.set(s, (n.get(s) || 0) + 1); } } const best = [...n].sort((a, b) => b[1] - a[1])[0]; if (best) base[k] = best[0].split(',').map(Number); } } mats[k] = TINTS.map(t => carM(base[k], t)); }
  const shadowM = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const pool = Array.from({ length: NC }, () => { const g = new T.Group(), a = new T.Mesh(cg.suv[0], mats.suv[0]), b = new T.Mesh(cg.suv[1], mats.suv[0]); const sh = new T.Mesh(cg.suv[2], shadowM); sh.castShadow = true; a.receiveShadow = true; g.add(a, b, sh); g.rotation.order = 'YXZ'; g.visible = false; S.add(g); return { g, a, b, sh }; });
  const lights = { value: Array.from({ length: NL }, () => new T.Vector4()) };
  const LP = { suv: [.70, .86], sedan: [.72, .68], hatch: [.62, .72] };
  const rig = new T.Group(); rig.rotation.order = 'YXZ'; const board = new T.Mesh(geo('board1'), boardM); board.scale.setScalar(.75); board.castShadow = true; rig.add(board);
  const denim = patch(new T.MeshStandardMaterial({ roughness: .95 }), 'varying vec3 vO;uniform float uTw;mat3 tw(float t){float a=-uTw*smoothstep(.02,.70,t),c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}', 'vO=position;transformed=tw(uv.x)*transformed;', 'varying vec3 vO;uniform sampler2D tN;', [['map_fragment', 'float f=texture2D(tN,vec2(vO.x*7.+vO.z*5.,vO.y*30.)).b,w=texture2D(tN,vO.yz*2.6).r;diffuseColor.rgb=vec3(.030,.040,.062)*(.45+f*.8)*(.5+w);']]);
  denim.userData.u = { uTw: { value: 0 } };
  const leg = (foot, turn, knee, hip, side) => { const g = new T.Group(), sh = new T.Mesh(geo('shoes', side), shoeM); sh.scale.setScalar(.225); const w = new T.Group(); w.add(sh); sh.position.x = -side * .064; w.rotation.y = turn; w.position.set(foot[0], .112, foot[1]); sh.castShadow = true; g.add(w);
    const an = new T.Vector3(foot[0] - Math.sin(turn) * .085, .19, foot[1] - Math.cos(turn) * .085), cv = new T.CatmullRomCurve3([an, an.clone().lerp(new T.Vector3(...knee), .5).add(new T.Vector3(0, .02, -.01)), new T.Vector3(...knee), new T.Vector3(...hip)]), tg = new T.TubeGeometry(cv, 40, 1, 20), p = tg.attributes.position, c = new T.Vector3(), v = new T.Vector3(); for (let i = 0; i <= 40; i++) { const t = i / 40; cv.getPointAt(t, c); const r = .066 + .030 * t + .010 * Math.exp(-(((t - .03) / .05) ** 2)); for (let j = 0; j <= 20; j++) { const k = i * 21 + j; v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r * (1 + .09 * Math.sin(t * 46 + Math.sin(j * .628) * 2.2) * (1 - t * .5) + .05 * Math.sin(j * 1.257 + t * 17))).add(c); p.setXYZ(k, v.x, v.y, v.z); } } tg.computeVertexNormals(); const m = new T.Mesh(tg, denim); m.castShadow = true; g.add(m); rig.add(g); };
  leg([.0, -.25], -.95, [.13, .50, -.15], [.20, .74, .80], 1); leg([.0, .26], -1.35, [.22, .47, .34], [.26, .72, 1.0], -1); S.add(rig);

  const post = createPost(R, SKY, CLOUD, { tS: U.tS, uSun: U.uSun, tN: U.tN }, lights);
  let tier = 2, view = 0; const cam = { x: null, roll: 0, look: 0, h: 1.3 }; const v3 = new T.Vector3();
  const api = {
    R, S, C, post, rig, set tier(t) { tier = t; post.quality([8, 10, 12][t], [4, 5, 7][t]); key.shadow.mapSize.set(t ? 2048 : 1024, t ? 2048 : 1024); key.shadow.map?.dispose(); key.shadow.map = null; }, get tier() { return tier; },
    size(w, h, scale) { R.setPixelRatio(1); R.setSize(w, h, false); const a = Math.max(2, Math.round(w * scale)), b = Math.max(2, Math.round(h * scale)); R.setSize(a, b, false); post.size(a, b, 4); C.aspect = w / h; view = C.aspect < 1 ? 14 : 0; },
    frame(g, dt, time) {
      uTime.value = time; const [x, z] = place(g.s, g.d), y = roadY(g.s) + .055 * (1 - Math.min(1, (g.d / 4.05) ** 2)), hd = -Math.atan(roadDX(g.s)) - g.yaw, slope = Math.atan(roadY(g.s + 1) - roadY(g.s));
      const crash = g.state === 'crash' ? Math.min(1, g.crashT / .55) : 0;
      denim.userData.u.uTw.value = -g.slide * (g.slideDir > 0 ? 1.15 : -.80); rig.position.set(x, y, z); rig.rotation.set(slope, hd - g.slide * (g.slideDir > 0 ? 1.15 : -.80), -g.lean * .38 + (crash ? g.crashT * 5 : 0)); if (crash) rig.position.y += Math.sin(Math.min(1, g.crashT) * Math.PI) * .5; rig.children.forEach((c, i) => c.visible = !(crash && i));
      uMe.value.set(g.d, g.s, g.yaw + g.slide * (g.slideDir > 0 ? 1.15 : -.80));
      // camera: worn on the rider's chest, a little behind the front foot
      const f = Math.min(1, g.v / 24), sm = 1 - Math.exp(-dt * 9), ahead = -Math.atan(roadDX(g.s + 9 + g.v * .5)), want = hd + (ahead - hd) * .45; if (cam.x === null) { cam.look = want; }
      cam.look += (want - cam.look) * (1 - Math.exp(-dt * 6)); cam.roll += (-g.lean * .50 - cam.roll) * sm; cam.h += ((1.34 - .26 * g.tuck - .20 * g.slide) - cam.h) * sm; cam.x = 1;
      const n = (a, b) => (noise(time * a, b) - .5) * 2, sh = (.0035 + .011 * f * f + .05 * g.shake) * (dt ? 1 : 0) * (post.calm ? .15 : 1), back = .84;
      C.position.set(x + Math.sin(hd) * back + Math.cos(hd) * (g.lean * .42 - .13), y + cam.h - Math.abs(g.lean) * .12 + n(11, 3) * sh * .7 + .035, z + Math.cos(hd) * back - Math.sin(hd) * (g.lean * .42 - .13));
      let pitch = -.265 - .05 * g.tuck * 0 + slope * .6 + n(7, 9) * sh * .55, roll = cam.roll + n(5, 17) * sh * .7;
      if (crash) { const e = 1 - (1 - crash) ** 2; C.position.y += (y + .24 - C.position.y) * e; pitch += .25 * e; roll += 1.15 * e + n(9, 1) * .1 * (1 - crash); }
      C.rotation.set(pitch, cam.look, roll, 'YXZ'); C.fov = Math.min(100, 74 + 9 * f + view); C.updateProjectionMatrix(); C.updateMatrixWorld();
      // cars
      let li = 0; lights.value.forEach(l => l.w = 0); const near = [...g.cars].sort((a, b) => Math.abs(a.s - g.s) - Math.abs(b.s - g.s));
      pool.forEach((p, i) => { const c = near[i]; p.g.visible = !!c; if (!c) { uCar.value[i].set(0, -1e4, 2, 0); return; } const L = CARS[c.kind].len, dist = Math.abs(c.s - g.s), [cx, cz] = place(c.s, c.d), hi = dist < [14, 20, 30][tier]; p.a.geometry = cg[c.kind][0]; p.b.geometry = cg[c.kind][dist < [28, 45, 70][tier] ? 1 : 2]; p.sh.geometry = cg[c.kind][2]; p.sh.visible = dist < 34; p.a.material = p.b.material = mats[c.kind][c.tint]; const sc = L * .75; p.a.scale.setScalar(sc); p.b.scale.setScalar(sc); p.sh.scale.setScalar(sc * .985); p.a.visible = hi; p.b.visible = !hi;
        const yaw = -Math.atan(roadDX(c.s)), sl = Math.atan(roadY(c.s + 1) - roadY(c.s)); p.g.position.set(cx, roadY(c.s) + .035, cz); p.g.rotation.set(c.dir < 0 ? -sl : sl, c.dir < 0 ? yaw : yaw + Math.PI, 0); p.g.updateMatrixWorld(); uCar.value[i].set(c.d, c.s, L / 2, c.dir);
        for (const e of [-1, 1]) if (li < NL) { const back = c.dir > 0, q = LP[c.kind]; v3.set(e * q[0], q[1], back ? -L / 2 - .05 : L / 2 - .22).applyMatrix4(p.g.matrixWorld); lights.value[li++].set(v3.x, v3.y, v3.z, back ? -.55 : 1); } });
      // detail around the rider
      const k = [.65, .85, 1][tier], span = [170, 220, 260][tier];
      for (const c of grass) { const a = c.s - g.s, d = Math.max(0, Math.abs(a) - GRASS / 2), on = a > -14 && a < span, l = d < [5, 9, 14][tier] ? 0 : d < [22, 36, 48][tier] ? 1 : 2; c.near.forEach((m, i) => { m.visible = on && i === l; m.count = m.userData.n * k | 0; }); c.far.forEach((m, i) => { m.visible = on && i === (d < 30 ? 0 : 1); m.count = m.userData.n * k | 0; }); }
      for (const c of props) { const a = c.s - g.s, on = a > -60 && a < 520, hi = Math.abs(a) < [45, 60, 85][tier]; c.m.visible = on && hi; c.l.visible = on && !hi; }
      for (const c of stones) { const a = c.s - g.s, on = a > -24 && a < [34, 52, 70][tier], hi = Math.abs(a - 4) < 16; c.m.forEach(m => { m.visible = on && hi; }); c.l.forEach(m => { m.visible = on && !hi; }); }
      const [tx, tz] = place(g.s + 14, 0); key.target.position.set(tx, roadY(g.s + 14), tz); key.position.copy(key.target.position).addScaledVector(SUN, 80); key.target.updateMatrixWorld();
      R.info.reset(); post.render(S, C, dt, time);
    }
  };
  progress(1, 'Ready'); return api;
}
