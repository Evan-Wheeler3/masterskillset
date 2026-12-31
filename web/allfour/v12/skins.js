// Loads the character and creature models (public-domain models by Quaternius) and draws animated crowds cheaply:
// every animation frame sits in one small texture, so a whole army or a flock is a single draw call.
import { THREE, G } from './core.js';
import { uniforms as U } from './world.js';

const url = f => new URL('./assets/' + f, import.meta.url).href;
const dec = (b, T) => new T(Uint8Array.from(atob(b), c => c.charCodeAt(0)).buffer);
export const models = {}, waiting = {};
const geoOf = r => { const g = new THREE.BufferGeometry(), p = dec(r.pos, Int16Array), q = new Float32Array(p.length); for (let i = 0; i < p.length; i++) q[i] = p[i] * r.scale; g.setAttribute('position', new THREE.BufferAttribute(q, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(dec(r.nor, Int8Array), x => x / 127), 3)); if (r.uv) g.setAttribute('uv', new THREE.BufferAttribute(dec(r.uv, Uint16Array), 2, true)); if (r.col) g.setAttribute('color', new THREE.BufferAttribute(dec(r.col, Uint8Array), 3, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(dec(r.si, Uint8Array), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(dec(r.sw, Uint8Array), 4, true)); g.setIndex(new THREE.BufferAttribute(dec(r.ix, Uint16Array), 1)); return g; };
const texture = n => new Promise((ok, no) => new THREE.TextureLoader().load(url(n + '.webp'), t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 2; ok(t); }, undefined, no));
/** Loads one model by name. tex: which picture it wears, if any. */
export const load = (n, tex) => waiting[n] ||= Promise.all([fetch(url(n + '.json')).then(r => { if (!r.ok) throw new Error(n); return r.json(); }), tex ? texture(tex) : null]).then(([r, map]) => models[n] = { r, geo: geoOf(r), map });

const pars = `uniform sampler2D aT; uniform float nB; attribute vec4 anim; attribute vec4 skinIndex, skinWeight;
mat4 boneAt(float f, float b){ int x=int(b)*3, y=int(f); vec4 a=texelFetch(aT,ivec2(x,y),0), c=texelFetch(aT,ivec2(x+1,y),0), d=texelFetch(aT,ivec2(x+2,y),0); return mat4(a.x,c.x,d.x,0., a.y,c.y,d.y,0., a.z,c.z,d.z,0., a.w,c.w,d.w,1.); }
mat4 poseAt(float f){ return boneAt(f,skinIndex.x)*skinWeight.x+boneAt(f,skinIndex.y)*skinWeight.y+boneAt(f,skinIndex.z)*skinWeight.z+boneAt(f,skinIndex.w)*skinWeight.w; }
mat4 crowd(){ mat4 a=poseAt(anim.x), b=poseAt(anim.y); return a*(1.-anim.z)+b*anim.z; }`;
/** An animated instanced crowd. frame(i, clip, seconds) picks the pose of one member. */
export class Crowd {
  constructor(scene, name, cap, tint, shadow = true) {
    const { r, geo, map } = models[name], tex = new THREE.DataTexture(dec(r.anim, Uint16Array), r.nb * 3, r.frames, THREE.RGBAFormat, THREE.HalfFloatType); tex.needsUpdate = true; this.r = r; this.a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('anim', this.a);
    const un = { aT: { value: tex }, nB: { value: r.nb } }, bend = (s, depth) => { Object.assign(s.uniforms, un); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + pars).replace('#include <beginnormal_vertex>', 'mat4 cM=crowd(); vec3 objectNormal=mat3(cM)*normal;').replace('#include <begin_vertex>', (depth ? 'mat4 cM=crowd();' : '') + 'vec3 transformed=(cM*vec4(position,1.)).xyz;'); };
    const m = new THREE.MeshLambertMaterial({ map, vertexColors: !!r.col, ...tint }); m.onBeforeCompile = s => { bend(s); s.uniforms.uLit = U.uSunC; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uLit;').replace('#include <opaque_fragment>', 'outgoingLight+=(diffuseColor.rgb*.8+.12)*pow(1.-max(dot(normal,normalize(vViewPosition)),0.),2.5)*uLit*.35;\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'crowd' + name;
    this.m = new THREE.InstancedMesh(geo, m, cap); this.m.frustumCulled = false; this.m.count = 0; if (shadow) { this.m.castShadow = true; const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); d.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', ''); bend(s, true); }; d.customProgramCacheKey = () => 'crowdD' + name; this.m.customDepthMaterial = d; } const c = new THREE.Color('#fff'); for (let i = 0; i < cap; i++) this.m.setColorAt(i, c); scene.add(this.m);
  }
  frame(i, clip, t, once) { const [s, n, d] = this.r.clips[clip]; let f = t / d * n; f = once ? Math.min(f, n - 1.001) : f % n; const a = Math.floor(f); this.a.setXYZW(i, s + a, s + (once ? Math.min(a + 1, n - 1) : (a + 1) % n), f - a, 0); }
  done(n) { this.m.count = n; this.a.needsUpdate = true; this.m.instanceMatrix.needsUpdate = true; this.m.instanceColor.needsUpdate = true; }
}
