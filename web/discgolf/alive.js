// What makes the place feel outdoors: the light 3D trees near you, drifting pollen and leaves, sunbeams by the woods, and birds. Only for show: none of it touches the disc.
import * as THREE from 'three';
import { rng } from './hole.js';
import { SHAPES } from './shapes.js';
import { MOOD, TURN } from './mood.js';
export const NEAR = 22, FADE = 5;   // metres: closer than this a tree is 3D, further than NEAR + FADE it is a picture
// Trees thin out when they come between you and what you are watching (see: where it is, and how wide a view to keep), or right in front of your eyes
export const VEIL = 'float veil(vec3 p,vec3 eye,vec4 see){float k=1.-smoothstep(1.5,3.6,distance(p,eye));if(see.w>0.){float w=see.w,c=1.;if(w>10.){w-=10.;c=.74;}vec3 l=see.xyz-eye;float L=max(.01,length(l)),s=dot(p-eye,l)/L,r=distance(p,eye+l/L*s);k=max(k,c*(1.-smoothstep(w*.7,w*1.5,r))*step(0.,s)*(1.-smoothstep(L-.7,L+.1,s)));}return k;}';
// The middle and thickness of a trunk every half metre up its model, so trimming takes the branches and leaves the trunk whole, however it leans
export const stem = n => { const l = SHAPES[n]?.trunk || [[0, 0, 0]]; return Array.from({ length: 24 }, (_, i) => { const p = l[Math.min(i, l.length - 1)]; return new THREE.Vector3(p[0] / 100, p[1] / 100, p[2] / 100); }); };
export const STEM = 'uniform vec3 stem[24];vec3 trunkAt(float y){float k=clamp(y*2.,0.,22.99);int i=int(k);return mix(stem[i],stem[i+1],fract(k));}';
export const SEE = new THREE.Vector4(0, 0, 0, 0);
const TINT = { oak1: [.82, .68, .6], oak2: [.88, .72, .62], oak3: [1.02, .74, .58], ash1: [1.15, .86, .8], ash2: [1.2, .9, .8], pine: [.55, .5, .56] };

function treeMaterial(leaf, bark, kind, sun, power, haze, woods) {
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, alphaToCoverage: true, uniforms: { ...MOOD, ever: { value: kind === 'pine' ? 1 : 0 }, leafT: { value: leaf }, barkT: { value: bark }, sun: { value: sun }, power: { value: new THREE.Vector3(...power) }, tone: { value: new THREE.Vector3(...TINT[kind]) }, eye: { value: new THREE.Vector3() }, see: { value: SEE }, stem: { value: stem(kind) }, bark: { value: woods }, fogC: { value: haze }, time: { value: 0 }, blow: { value: new THREE.Vector2() } },
    vertexShader: `attribute vec4 at4;attribute vec3 nor;attribute vec2 pic,lit;attribute vec3 tint;attribute float trim;uniform vec3 eye;uniform float time;uniform vec2 blow;varying vec2 vU,vL;varying vec3 vN,vT,vP;varying float vW,vD,vC,vR,vH,vV;uniform vec4 see;uniform float bark;${VEIL}${STEM}
void main(){vec3 p=at4.xyz*.01;vec4 w=instanceMatrix*vec4(p,1.);vec3 o=instanceMatrix[3].xyz;float up=max(0.,w.y-o.y),k=up*up*.0011;w.xz+=blow*k*(.6+.4*sin(time*1.1+o.x))+(1.-at4.w)*blow*.012*sin(time*(3.+.7*sin(p.x))+p.x*3.+p.y*2.+p.z*4.);
vC=(instanceMatrix*vec4(p,1.)).y-o.y-trim;vec3 tr=trunkAt(p.y);vR=length(p.xz-tr.xy)-tr.z;vU=pic;vL=lit;vW=at4.w;vT=tint;vN=normalize(mat3(instanceMatrix)*nor);vP=w.xyz;vV=max(veil(w.xyz,eye,see),smoothstep(${(NEAR + FADE * .4).toFixed(1)},${(NEAR + FADE).toFixed(1)},distance(o.xz,eye.xz)));vH=at4.w>.5?1.1:.02+.97*fract(sin(floor((float(gl_VertexID)-bark)*.25+.01)*12.9898)*43758.5);vD=distance(w.xyz,eye);gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform sampler2D leafT,barkT;uniform vec3 sun,power,tone,eye,fogC;varying vec2 vU,vL;varying vec3 vN,vT,vP;varying float vW,vD,vC,vR,vH,vV;uniform float ever;${TURN}
void main(){if(vW>.5?vC<.7&&vR>.16:vC<vH*1.3)discard;if(vV>vH)discard;vec3 V=normalize(eye-vP),n=normalize(vN);vec3 a,l;float al=1.;
if(vW>.5){a=texture2D(barkT,vU).rgb*.8;l=power*vL.x*max(0.,dot(n,sun))*.32+vec3(.62,.74,.9)*(.12+vL.y);}
else{vec4 t=texture2D(leafT,vU);al=smoothstep(.3,.6,t.a*(1.+min(1.4,vD*.03)));if(al<.05)discard;a=t.rgb;a=mix(vec3(dot(a,vec3(.3,.6,.1))),a,.86)*tone*vT*vec3(.66,.78,.66);if(dot(n,V)<0.&&vL.y<.5)n=-n;float f=dot(n,sun),through=max(0.,-f)*.55+pow(max(0.,dot(-V,sun)),4.)*.8;
l=power*pow(vL.x,.8)*(max(0.,f)*.088+.04)+power*vec3(1.1,1.15,.4)*vL.x*through*.15+vec3(.72,.76,.86)*(.035+vL.y*.62);l+=power*vL.x*pow(max(0.,dot(reflect(-sun,n),V)),14.)*.05;}
vec3 c=a*l;if(vW<.5)c=turn(c*mix(1.,.8,mood.z),vT.r+vT.b*3.,smoothstep(.1,.9,n.y*.6+vL.y),ever);else c*=mTint;c=mix(c,fogC,1.-exp(-vD*mThick));if(vW>.5)al*=1.-smoothstep(.1,.7,vV);if(al<.04)discard;gl_FragColor=vec4(c,al);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
}
// close: [kind, x, y, z, across, up, flip, tint, how high it is trimmed] for each tree that may be seen in 3D
export function trees(look, close, sun, haze) {
  const g = new THREE.Group(), phi = Math.atan2(sun.x, sun.z), M = new THREE.Matrix4(), turn = new THREE.Matrix4().set(-Math.cos(2 * phi), 0, Math.sin(2 * phi), 0, 0, 1, 0, 0, Math.sin(2 * phi), 0, Math.cos(2 * phi), 0, 0, 0, 0, 1), size = new THREE.Matrix4(), kinds = [];
  for (const [n, i] of Object.entries(look.info.near)) {
    const all = close.filter(t => t[0] === n); if (!all.length) continue; const b = look.nearTrees, geo = new THREE.InstancedBufferGeometry(), at = i.at, i16 = new THREE.InterleavedBuffer(new Int16Array(b, at, i.v * 8), 8), i8 = new THREE.InterleavedBuffer(new Int8Array(b, at, i.v * 16), 16), u8 = new THREE.InterleavedBuffer(new Uint8Array(b, at, i.v * 16), 16);
    geo.setAttribute('at4', new THREE.InterleavedBufferAttribute(i16, 4, 0)); geo.setAttribute('nor', new THREE.InterleavedBufferAttribute(i8, 3, 8, true)); geo.setAttribute('pic', new THREE.InterleavedBufferAttribute(u8, 2, 12, true)); geo.setAttribute('lit', new THREE.InterleavedBufferAttribute(u8, 2, 14, true)); geo.setIndex(new THREE.BufferAttribute(new Uint16Array(b, at + i.v * 16, i.i), 1));
    const m = new THREE.InstancedMesh(geo, treeMaterial(look.leaves[i.leaf], look.bark, n, sun, look.info.power, haze, i16.array.reduce((n, v, k) => n + (k % 8 === 3 && v === 1), 0)), all.length), tint = new Float32Array(all.length * 3), trim = new Float32Array(all.length); geo.setAttribute('trim', new THREE.InstancedBufferAttribute(trim, 1)); m.frustumCulled = false; m.count = 0; geo.setAttribute('tint', new THREE.InstancedBufferAttribute(tint, 3)); const mats = all.map(t => { M.makeTranslation(t[1], t[2], t[3]).multiply(size.makeScale(t[4], t[5], t[4])); if (t[6] > 0) M.multiply(turn); return M.clone(); }); g.add(m); kinds.push({ m, all, mats, tint, trim, was: '' });
  }
  const f = new THREE.Vector3();
  g.tick = (cam, time, wind) => { cam.getWorldDirection(f); for (const k of kinds) { const u = k.m.material.uniforms; u.eye.value.copy(cam.position); u.time.value = time; u.blow.value.set(wind[0], wind[1]); let ids = ''; const on = []; k.all.forEach((t, i) => { const x = t[1] - cam.position.x, z = t[3] - cam.position.z; if (Math.hypot(x, z) < NEAR + FADE && x * f.x + z * f.z > -9) { on.push(i); ids += i + ','; } }); if (ids === k.was) continue; k.was = ids; on.forEach((i, j) => { k.m.setMatrixAt(j, k.mats[i]); k.tint.set(k.all[i][7], j * 3); k.trim[j] = k.all[i][8] || -9; }); k.m.count = on.length; k.m.geometry.instanceCount = on.length; k.m.instanceMatrix.needsUpdate = true; k.m.geometry.attributes.tint.needsUpdate = k.m.geometry.attributes.trim.needsUpdate = true; } };
  return g;
}

// Pollen and small leaves, in a box that follows you
function specks(n, box, seed, leaf, sun, fall, snow, rain) {
  const r = rng(seed), g = new THREE.InstancedBufferGeometry(), s = new Float32Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = r(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: leaf || snow || rain ? THREE.NormalBlending : THREE.AdditiveBlending, uniforms: { lean: { value: new THREE.Vector2() }, big: { value: snow ? 1.9 : fall ? 1.5 : 1 }, eye: { value: new THREE.Vector3() }, time: { value: 0 }, drift: { value: new THREE.Vector3() }, sun: { value: sun }, box: { value: new THREE.Vector3(...box) } },
    vertexShader: `attribute vec4 seed;uniform vec3 eye,drift,box,sun;uniform float time,big;uniform vec2 lean;varying vec2 q;varying float k,s;void main(){vec3 o=seed.xyz*box+drift*(.6+.8*seed.w)+${rain ? '.1' : '1.'}*vec3(sin(time*.7+seed.w*40.),sin(time*.5+seed.x*50.),cos(time*.6+seed.y*40.))*.25;vec3 p=mod(o-eye,box)-box*.5+eye;float d=distance(p,eye);q=position.xy;s=seed.w;
${leaf ? 'float a=time*(1.5+2.*seed.w)+seed.x*9.,b=time*1.3+seed.y*9.;vec3 e=vec3(cos(a)*position.x,sin(b)*position.y*.6+sin(a)*position.x*.5,sin(a)*position.x+cos(b)*position.y*.5)*(.018+.014*seed.z)*big;vec4 v=viewMatrix*vec4(p+e,1.);k=smoothstep(' : `vec4 v=viewMatrix*vec4(p,1.);${rain ? 'vec3 dn=mat3(viewMatrix)*normalize(vec3(lean.x,-8.5,lean.y));v.xyz+=dn*position.y*.2;v.x+=position.x*.0035*max(1.,d*.3);' : 'v.xy+=position.xy*(.006+.007*seed.w)*big*max(1.,d*.16);'}k=(.25+.9*pow(max(0.,dot(normalize(p-eye),sun)*.5+.5),2.))*${rain ? '1.' : '(.5+.5*sin(time*1.7+seed.z*30.))'}*smoothstep(`}${(box[0] * .5).toFixed(1)},${(box[0] * .3).toFixed(1)},d)*smoothstep(.5,1.4,d);gl_Position=projectionMatrix*v;}`,
    fragmentShader: `varying vec2 q;varying float k,s;void main(){${leaf ? `float r=length(q*vec2(1.,1.9));if(r>1.)discard;gl_FragColor=vec4(${fall ? 'mix(vec3(.5,.1,.02),vec3(.6,.34,.04),s)' : 'mix(vec3(.2,.17,.04),vec3(.12,.16,.03),s)'}*(1.-.3*step(abs(q.y),.06)),k);` : `float r=1.-length(q);${rain ? '' : 'if(r<0.)discard;'}gl_FragColor=vec4(${rain ? 'vec3(.62,.68,.74),k*.32*(1.-q.y*q.y)*(1.-abs(q.x))' : snow ? 'vec3(.9,.95,1.)*.7,min(1.,k*2.)*smoothstep(0.,.5,r)' : 'vec3(1.,.93,.74)*.42,k*r*r'});`}
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); m.frustumCulled = false; m.renderOrder = 4; return m;
}
// Soft shafts of sun slanting down past the trees
function beams(spots, sun) {
  const P = [], U = [], K = [], r = rng(8); for (const [x, y, z] of spots) { const L = 11 + r() * 5, w = .9 + r() * 1.6, k = .5 + r() * .5; for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) { P.push(x + sun.x * v * L, y + sun.y * v * L, z + sun.z * v * L); U.push(u, v); K.push(w, k); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('kind', new THREE.Float32BufferAttribute(K, 2));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { sun: { value: sun }, eye: { value: new THREE.Vector3() }, time: { value: 0 } }, vertexShader: 'attribute vec2 kind;uniform vec3 sun,eye;uniform float time;varying vec2 q;varying float k;void main(){vec3 s=normalize(cross(sun,position-eye));q=uv;vec3 p=position+s*uv.x*kind.x*(1.+uv.y*.4);float d=distance(p,eye);k=kind.y*(.75+.25*sin(time*.35+kind.x*9.))*smoothstep(5.,16.,d)*smoothstep(130.,60.,d);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: `varying vec2 q;varying float k;void main(){float a=pow(1.-abs(q.x),1.6)*smoothstep(0.,.2,q.y)*smoothstep(1.,.5,q.y);gl_FragColor=vec4(vec3(1.,.9,.66)*a*k*.045,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); m.frustumCulled = false; m.renderOrder = 3; return m;
}
function birds(at) {   // a few, far off, circling
  const n = 7, r = rng(5), g = new THREE.InstancedBufferGeometry(), s = new Float32Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = r(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.16, 0, 0, .2, -.62, 1, -.05, 0, 0, -.16, 0, 0, .2, .62, 1, -.05], 3)); g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { time: { value: 0 }, at: { value: at } }, vertexShader: 'attribute vec4 seed;uniform float time;uniform vec3 at;void main(){float w=time*(.11+.03*seed.x)+seed.y*1.1,R=34.+seed.z*16.;vec3 c=at+vec3(cos(w)*R,seed.w*9.+sin(time*.3+seed.x*6.)*2.,sin(w)*R),f=vec3(-sin(w),0.,cos(w)),r=vec3(-f.z,0.,f.x);float glide=smoothstep(-.2,.5,sin(time*.5+seed.x*6.)),b=sin(time*(9.+seed.y*3.)+seed.z*6.)*.38*glide+.1;vec3 p=c+(r*position.x+f*position.z+vec3(0.,position.y*b,0.))*1.25;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: 'void main(){gl_FragColor=vec4(.05,.055,.06,1.);}' })); m.frustumCulled = false; return m;
}
export function air(sun, spots, flock, M) {
  const g = new THREE.Group(), pollen = M.wet ? specks(1500, [22, 13, 22], 3, false, sun, 0, 0, 1) : M.snow ? specks(1100, [26, 13, 26], 3, false, sun, 0, 1) : specks(170, [16, 8, 16], 3, false, sun), leaves = specks(M.fall ? 90 : 26, [34, 14, 34], 6, true, sun, M.fall), light = beams(spots, sun), b = birds(flock); g.add(pollen, b); if (!M.snow) g.add(leaves); if (!M.flat) g.add(light); let last = 0;
  g.tick = (cam, time, wind) => { const dt = Math.min(.1, Math.max(0, time - last)); last = time; for (const [m, k, fall] of [[pollen, M.snow ? .5 : M.wet ? .8 : .16, M.snow ? .95 : M.wet ? 8.5 : .02], [leaves, .5, .45]]) { const u = m.material.uniforms; u.eye.value.copy(cam.position); u.time.value = time; u.lean.value.set(wind[0] * k, wind[1] * k); u.drift.value.x += wind[0] * k * dt; u.drift.value.z += wind[1] * k * dt; u.drift.value.y -= fall * dt; } light.material.uniforms.eye.value.copy(cam.position); light.material.uniforms.time.value = b.material.uniforms.time.value = time; };
  return g;
}
