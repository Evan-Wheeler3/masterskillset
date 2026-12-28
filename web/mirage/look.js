// Everything that gives the picture its light: sky, haze, the shared material changes, and the finishing pass.
import * as THREE from './lib/three.module.min.js';

export const U = {   // shared by every material
  uTime: { value: 0 }, uWind: { value: new THREE.Vector3(1, 0, 0) }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uHaze: { value: null }, uGlow: { value: new THREE.Color() },
  uFog: { value: new THREE.Vector3(.00016, 60, 0) }, uShade: { value: null }, uBlob: { value: null }, uNear: { value: new THREE.Vector4(0, 0, 0, 40) },
};
const FOGP = `
uniform sampler2D uHaze, uShade, uBlob; uniform vec3 uSun, uGlow, uFog, uWind; uniform vec4 uNear; uniform float uTime;
vec3 worldAt() { return (vec4(-vViewPosition, 0.) * viewMatrix).xyz + cameraPosition; }
vec3 hazeColour(vec3 d) { float a = atan(d.z, d.x) / 6.2831853 + .5; vec3 h = texture2D(uHaze, vec2(a, .5)).rgb; float s = max(dot(d, uSun), 0.); return h + uGlow * (pow(s, 6.) * .22 + pow(s, 40.) * .35); }
vec3 aerial(vec3 c, vec3 w) {
  vec3 v = w - cameraPosition; float d = length(v); v /= max(d, .001); float low = exp(-max(min(w.y, cameraPosition.y) - 4., 0.) / uFog.y);
  float f = 1. - exp(-pow(d * uFog.x * (.45 + .75 * low), 1.12)); vec3 h = hazeColour(v); return mix(c * mix(vec3(1.), vec3(.95, .98, 1.), f), h, f);
}
float landSun(vec3 w) {
  vec2 p = w.xz / 2048. + .5; if (any(lessThan(p, vec2(0.))) || any(greaterThan(p, vec2(1.)))) return 1.;
  float s = texture2D(uShade, p).r, b = texture2D(uBlob, p).r, k = smoothstep(uNear.w * .72, uNear.w * .95, distance(w.xz, uNear.xy)); return smoothstep(.15, .85, s) * mix(1., b, k);
}`;
/** Give a standard material the shared haze, distant shade, and optional extra code. */
export function fit(m, x = {}) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, x.uniforms || {}); m.userData.shader = s;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime; uniform vec3 uWind;\n${x.vp || ''}`);
    if (x.vb) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${x.vb}`);
    if (x.vn) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${x.vn}`);
    if (x.vs) s.vertexShader = s.vertexShader.replace('#include <skinning_vertex>', `#include <skinning_vertex>\n${x.vs}`);
    let f = s.fragmentShader; if (!f.includes('varying vec3 vViewPosition')) f = f.replace('#include <common>', '#include <common>\nvarying vec3 vViewPosition;');
    f = f.replace('#include <common>', `#include <common>\n#define HAZE`).replace('void main() {', `${FOGP}\n${x.fp || ''}\nvoid main() {`);
    if (x.map) f = f.replace('#include <map_fragment>', x.map);
    if (x.rough) f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${x.rough}`);
    if (x.metal) f = f.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${x.metal}`);
    if (x.normal) f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${x.normal}`);
    if (x.emit) f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${x.emit}`);
    f = f.replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>\n{ float ls = landSun(worldAt()); reflectedLight.directDiffuse *= ls; reflectedLight.directSpecular *= ls; ${x.lit || ''} }`);
    if (x.open) f = f.replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= ${x.open}; reflectedLight.indirectSpecular *= ${x.open}; reflectedLight.directDiffuse *= mix(1., ${x.open}, .35);`);
    f = f.replace('#include <opaque_fragment>', `#include <opaque_fragment>\n${x.clear ? '' : 'gl_FragColor.rgb = aerial(gl_FragColor.rgb, worldAt());'}`);
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => (x.key || '') + (x.clear ? 'c' : ''); return m;
}
/** Vertex openness and simple rigid model with pictures. */
export const solidMat = (o, x = {}) => fit(new THREE.MeshStandardMaterial(o), { vp: `attribute float ao; varying float vAo; ${x.vp || ''}`, vb: `vAo = ao; ${x.vb || ''}`, fp: `varying float vAo; ${x.fp || ''}`, open: 'vAo', ...Object.fromEntries(Object.entries(x).filter(([k]) => !['vp', 'vb', 'fp'].includes(k))), key: 'solid' + (x.key || '') });

export class Sky {
  constructor(scene, renderer) { this.scene = scene; this.r = renderer; this.pm = new THREE.PMREMGenerator(renderer);
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true; const s = this.sun.shadow; s.mapSize.set(2048, 2048); s.bias = -.0006; s.normalBias = .035; scene.add(this.sun, this.sun.target);
    this.mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { map: { value: null }, turn: { value: 0 }, top: { value: 6 }, gain: { value: 1 }, ...U },
      vertexShader: 'varying vec3 d; void main() { d = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 d; uniform sampler2D map, uHaze; uniform float turn, top, gain, uTime; uniform vec3 uSun, uGlow, uWind;
        float h2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + 1.), f.x), f.y); }
        void main() { vec3 v = normalize(d); float el = asin(clamp(v.y, -1., 1.)), a = fract(atan(v.z, v.x) / 6.2831853 + .5 + turn); float y = 1. - clamp(el / 1.5707963, .004, .999);
          vec3 c = pow(textureLod(map, vec2(a, y), 0.).rgb, vec3(2.4)) * top * gain; float s = max(dot(v, uSun), 0.);
          if (v.y > .02) { vec2 p = v.xz / (v.y + .12) * 1.4 + uWind.xz * uTime * .0008; p = mat2(.8, .6, -.6, .8) * p; p.x *= .32; float n = 0., k = .5; vec2 q = p * 2.2; q += ns(q * .8) * 1.3; for (int i = 0; i < 6; i++) { n += k * ns(q); q = q * 2.07 + 3.1; q.y *= 1.12; k *= .52; }
            float w = smoothstep(.50, .92, n) * smoothstep(.02, .3, v.y); c = mix(c, c * .55 + (hazeLow(v) * .75 + uGlow * (.12 + .5 * pow(s, 5.))) , w * .55); }
          vec3 h = hazeLow(v) + uGlow * (pow(s, 6.) * .22 + pow(s, 40.) * .35); c = mix(h, c, smoothstep(-.012, .10, v.y)); c += uGlow * smoothstep(.99985, .99996, s) * 60. * step(0., v.y); gl_FragColor = vec4(c, 1.); }`.replace('void main()', 'vec3 hazeLow(vec3 d) { return texture2D(uHaze, vec2(atan(d.z, d.x) / 6.2831853 + .5, .5)).rgb; }\nvoid main()') });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), this.mat); this.dome.frustumCulled = false; this.dome.renderOrder = 10; this.dome.userData.sky = 1; scene.add(this.dome); }
  /** Turn the panorama so its sun stands at compass angle `az`. */
  set(info, tex, az, o) {
    const turn = (info.az / (2 * Math.PI)) - (az / (2 * Math.PI)); const m = this.mat.uniforms; tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.ClampToEdgeWrapping; m.map.value = tex; m.turn.value = turn; m.top.value = info.top; m.gain.value = o.gain;
    const el = Math.max(info.el, o.minEl || 0); U.uSun.value.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)); this.dir = U.uSun.value;
    const n = 64, d = new Float32Array(n * 4), tint = o.haze || [1, 1, 1]; let mean = [0, 0, 0];
    for (let i = 0; i < n; i++) { const a = (((i + .5) / n + turn) % 1 + 1) % 1 * 64, k = Math.floor(a) % 64, f = a - Math.floor(a); for (let c = 0; c < 3; c++) mean[c] += info.haze[k][c] / 64; for (let c = 0; c < 3; c++) d[i * 4 + c] = info.haze[k][c] * (1 - f) + info.haze[(k + 1) % 64][c] * f; }
    for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) d[i * 4 + c] = Math.min(o.cap || 9, d[i * 4 + c] * .55 + mean[c] * .45) * tint[c] * o.gain; d[i * 4 + 3] = 1; }
    const h = new THREE.DataTexture(d, n, 1, THREE.RGBAFormat, THREE.FloatType); h.wrapS = THREE.RepeatWrapping; h.magFilter = h.minFilter = THREE.LinearFilter; h.type = THREE.HalfFloatType; h.image.data = Uint16Array.from(d, v => THREE.DataUtils.toHalfFloat(v)); h.needsUpdate = true; U.uHaze.value = h;
    const sc = o.sun || info.sun; this.sun.color.setRGB(...sc); this.sun.intensity = o.power; U.uGlow.value.setRGB(...sc).multiplyScalar(o.glow); U.uFog.value.set(o.fog, o.low || 70, 0); this.env(o);
  }
  env(o) { // light from the sky and the sunlit sand below it
    const s = new THREE.Scene(), g = new THREE.Mesh(this.dome.geometry, this.mat.clone()); Object.assign(g.material.uniforms, U, { map: this.mat.uniforms.map }); g.material.fragmentShader = g.material.fragmentShader.replace('gl_FragColor = vec4(c, 1.);', `c = min(c, vec3(5.)); vec3 b = vec3(${o.bounce.map(v => v.toFixed(3)).join(',')}); gl_FragColor = vec4(mix(b, c, smoothstep(-.06, .02, v.y)), 1.);`).replace('c += uGlow * smoothstep', 'c += 0. * uGlow * smoothstep');
    s.add(g); this.rt?.dispose(); this.rt = this.pm.fromScene(s, .02, .1, 100); this.scene.environment = this.rt.texture; this.scene.environmentIntensity = o.ambient || 1; }
  follow(c, r) { // keep the detailed shadow where the player looks
    const s = this.sun.shadow, k = 2 * r / s.mapSize.x, cam = s.camera, up = new THREE.Vector3(0, 1, 0), z = this.dir, x = new THREE.Vector3().crossVectors(up, z).normalize(), y = new THREE.Vector3().crossVectors(z, x);
    const a = Math.round(c.dot(x) / k) * k, b = Math.round(c.dot(y) / k) * k, e = c.dot(z); const p = new THREE.Vector3().addScaledVector(x, a).addScaledVector(y, b).addScaledVector(z, e);
    this.sun.target.position.copy(p); this.sun.position.copy(p).addScaledVector(z, 160); if (cam.right !== r) { cam.left = cam.bottom = -r; cam.right = cam.top = r; cam.near = 1; cam.far = 340; cam.updateProjectionMatrix(); s.normalBias = .0009 * r; } U.uNear.value.set(p.x, p.z, 0, r); this.sun.target.updateMatrixWorld(); }
}

const QUAD = new THREE.BufferGeometry(); QUAD.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const pass = (u, f) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: u, vertexShader: 'varying vec2 v; void main() { v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 v;\n' + f });
/** The finishing pass: glow, film curve, scope optics, mirage, grain. */
export class Finish {
  constructor(r, samples) { this.r = r; this.samples = samples; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.mesh = new THREE.Mesh(QUAD, null); this.mesh.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.mesh);
    const o = { type: THREE.HalfFloatType, depthBuffer: false }; this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples }); this.b = [0, 1, 2, 3].map(() => new THREE.WebGLRenderTarget(4, 4, o));
    this.down = pass({ t: { value: null }, px: { value: new THREE.Vector2() } }, 'uniform sampler2D t; uniform vec2 px; void main() { vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec2 o = vec2(i % 2 == 0 ? -1. : 1., i < 2 ? -1. : 1.); vec3 s = min(texture2D(t, v + o * px).rgb, vec3(12.)); c += s * smoothstep(.9, 2.6, max(s.r, max(s.g, s.b))); } gl_FragColor = vec4(c * .25, 1.); }');
    this.blur = pass({ t: { value: null }, d: { value: new THREE.Vector2() } }, 'uniform sampler2D t; uniform vec2 d; void main() { vec3 c = texture2D(t, v).rgb * .196; c += (texture2D(t, v + d * 1.41).rgb + texture2D(t, v - d * 1.41).rgb) * .297; c += (texture2D(t, v + d * 3.29).rgb + texture2D(t, v - d * 3.29).rgb) * .105; gl_FragColor = vec4(c, 1.); }');
    this.u = { t: { value: this.main.texture }, b1: { value: this.b[1].texture }, b2: { value: this.b[3].texture }, px: { value: new THREE.Vector2() }, asp: { value: 1 }, time: { value: 0 }, exposure: { value: 1 }, scope: { value: 0 }, rad: { value: .46 }, eye: { value: new THREE.Vector2() }, heat: { value: 0 }, wind: { value: 0 }, hurt: { value: 0 }, dim: { value: 0 }, warm: { value: new THREE.Vector3(1, 1, 1) }, tint: { value: 0 }, sharp: { value: .35 } };
    this.end = pass(this.u, `uniform sampler2D t, b1, b2; uniform vec2 px, eye; uniform vec3 warm; uniform float asp, time, exposure, scope, rad, heat, wind, hurt, dim, tint, sharp;
      float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
      vec3 film(vec3 x) { x = mat3(.842479, .0423282, .0423756, .0784336, .878468, .0784336, .0792237, .0791661, .879142) * x; x = clamp((log2(max(x, 1e-10)) + 12.47393) / 16.5, 0., 1.); vec3 a = x * x, b = a * a; x = 15.5 * b * a - 40.14 * b * x + 31.96 * b - 6.868 * a * x + .4298 * a + .1191 * x - .00232;
        float l = dot(x, vec3(.2126, .7152, .0722)); x = pow(max(x, 0.), vec3(1.34)) * 1.10; x = mix(vec3(dot(x, vec3(.2126, .7152, .0722))), x, 1.14); return clamp(mat3(1.19687900512017, -.0528968517574562, -.0529716355144438, -.0980208811401368, 1.15190312990417, -.0980434501171241, -.0990297440797205, -.0989611768448433, 1.15107367264116) * x, 0., 1.); }
      void main() { vec2 q = v, c = (v - .5) * vec2(asp, 1.); float r = length(c), R = rad, inside = 1.;
        if (scope > .5) { vec2 e = c / R; inside = 1. - smoothstep(.985, 1., r / R); float k = dot(e, e); q = .5 + (c * (1. - .018 * k)) / vec2(asp, 1.); }
        if (heat > 0.) { vec2 p = q * vec2(asp, 1.) * 46.; p.y *= .55; vec2 w = vec2(-wind * time * 5., -time * (3.2 - min(abs(wind), 1.) * 2.)); float n = ns(p + w) - .5, m = ns(p * 1.9 + w * 1.4 + 7.) - .5; q += vec2(n + m * .6, (m + n * .4) * .7) * heat; }
        vec3 s = texture2D(t, q).rgb; if (scope > .5) { vec2 ca = c / R * .0011 * smoothstep(.3, 1., r / R); s.r = texture2D(t, q + ca).r; s.b = texture2D(t, q - ca).b; }
        vec3 n4 = texture2D(t, q + vec2(px.x, 0.)).rgb + texture2D(t, q - vec2(px.x, 0.)).rgb + texture2D(t, q + vec2(0., px.y)).rgb + texture2D(t, q - vec2(0., px.y)).rgb; s = max(s + clamp((s - n4 * .25) * sharp, -.12 * s - .01, .12 * s + .01), 0.);
        s += texture2D(b1, q).rgb * .10 + texture2D(b2, q).rgb * .13; s *= exposure * warm; vec3 o = film(s);
        o = mix(o, o * vec3(1.03, 1.0, .95), .5);
        if (scope > .5) { vec2 sh = c - eye * .5; float edge = smoothstep(R * 1.02, R * .80, length(sh)); o *= edge * (1. - .28 * pow(r / R, 6.)); float rim = smoothstep(R * 1.045, R * 1.012, r) * smoothstep(R * .985, R * 1.0, r); vec3 tube = vec3(.012, .012, .013) + rim * vec3(.05, .05, .055) * (1. + c.y / R); o = mix(tube, o, inside); }
        else { vec2 g = v - .5; o *= 1. - dot(g, g) * .32; }
        o = mix(o, vec3(dot(o, vec3(.3, .6, .1))) * vec3(1., .55, .45), hurt * smoothstep(.15, .8, r)); o = mix(o, o * vec3(.55, .3, .26), hurt * .35 * smoothstep(.2, .9, r));
        o = pow(max(o, 0.), vec3(1.)); o += (h(mod(gl_FragCoord.xy, 811.) + fract(time * 7.) * 61.) - .5) * .018; gl_FragColor = vec4(o * (1. - dim), 1.); }`); }
  size(w, h, k) { const a = Math.max(2, Math.round(w * k)), b = Math.max(2, Math.round(h * k)); this.main.setSize(a, b); this.b.forEach((t, i) => t.setSize(Math.max(2, a >> (i < 2 ? 2 : 4)), Math.max(2, b >> (i < 2 ? 2 : 4)))); this.u.px.value.set(1 / a, 1 / b); this.u.asp.value = w / h; }
  go(m, t) { this.mesh.material = m; this.r.setRenderTarget(t); this.r.render(this.scene, this.cam); }
  render(scene, camera) { const r = this.r, [a, b, c, d] = this.b; r.setRenderTarget(this.main); r.clear(); r.render(scene, camera);
    this.down.uniforms.t.value = this.main.texture; this.down.uniforms.px.value.copy(this.u.px.value); this.go(this.down, a); const bl = (s, o, x, y) => { this.blur.uniforms.t.value = s.texture; this.blur.uniforms.d.value.set(x / s.width, y / s.height); this.go(this.blur, o); };
    bl(a, b, 1, 0); bl(b, a, 0, 1); bl(a, d, 1.3, 0); bl(d, c, 0, 1.3); bl(c, d, 2.2, 0); bl(d, c, 0, 2.2); bl(c, d, .5, .5); bl(a, b, .5, .5); this.go(this.end, null); }
}
