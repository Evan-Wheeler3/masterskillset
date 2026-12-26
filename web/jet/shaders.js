// All the drawing code. Everything shares one sky, one sun and one haze, so far ground melts into the horizon.
import * as THREE from 'three';
export const U = {
  sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Vector3() }, amb: { value: new THREE.Vector3() }, zen: { value: new THREE.Vector3() }, hor: { value: new THREE.Vector3() },
  haze: { value: 1 / 16000 }, night: { value: 0 }, time: { value: 0 }, px: { value: 1000 }, noise: { value: null }, waterFar: { value: null }, waterNear: { value: null }, waterInfo: { value: new THREE.Vector4(1, 1, 1, 1) },
};
// Three times of day. The day sun stands where it stood when the photos were taken, so their shadows agree with it.
export const TIMES = {
  day: { sun: [.33, .62, .72], sunCol: [1.0, .93, .80], amb: [.50, .55, .62], zen: [.10, .26, .60], hor: [.60, .74, .88], haze: 1 / 19000, night: 0 },
  sunset: { sun: [-.88, .13, .30], sunCol: [1.9, .86, .36], amb: [.34, .29, .38], zen: [.14, .17, .42], hor: [1.0, .50, .28], haze: 1 / 15000, night: .35 },
  night: { sun: [.4, .55, -.6], sunCol: [.055, .075, .12], amb: [.022, .029, .054], zen: [.003, .006, .020], hor: [.026, .029, .052], haze: 1 / 17000, night: 1 },
};
export function setTime(name) { const t = TIMES[name]; U.sunDir.value.set(...t.sun).normalize(); for (const k of ['sunCol', 'amb', 'zen', 'hor']) U[k].value.set(...t[k]); U.haze.value = t.haze; U.night.value = t.night; }

const COMMON = `
precision highp float;
uniform vec3 sunDir, sunCol, amb, zen, hor; uniform float haze, night, time, px; uniform sampler2D noise;
vec3 sky(vec3 d) {
  float y = max(d.y, 0.), s = max(dot(d, sunDir), 0.);
  vec3 c = mix(hor, zen, 1. - exp(-y * 4.2));
  return c + sunCol * (pow(s, 6.) * .10 + pow(s, 60.) * .22) * (1. - night * .8);
}
vec3 air(vec3 c, vec3 p) {
  vec3 v = p - cameraPosition; float l = length(v), h = clamp((cameraPosition.y + p.y) * .5 - 150., 0., 3000.);
  float f = 1. - exp(-pow(l * haze * exp(-h / 3600.), 1.45)); return mix(c, sky(vec3(v.x, max(v.y, 0.), v.z) / l), f);
}
vec3 show(vec3 c) { c = c * (1. + c * .12) / (1. + c * .42) * 1.22; c = pow(clamp(c, 0., 1.), vec3(1. / 2.2)); float g = dot(c, vec3(.3, .55, .15)); c = clamp(g + (c - g) * 1.22, 0., 1.); return mix(c, c * c * (3. - 2. * c), .42); }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;
const mat = (o) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, ...o, uniforms: { ...U, ...o.uniforms }, vertexShader: COMMON + o.vertexShader, fragmentShader: COMMON + 'out vec4 col;\n' + o.fragmentShader });

export const skyMat = () => mat({ side: THREE.BackSide, depthWrite: false, depthTest: false, vertexShader: `out vec3 d; void main() { d = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }`,
  fragmentShader: `in vec3 d; void main() { vec3 v = normalize(d), c = sky(v); float s = dot(v, sunDir);
    c += sunCol * smoothstep(.99955, .99975, s) * mix(9., 14., night);
    if (v.y > 0.) { vec2 q = v.xz / (v.y + .12); float n = texture(noise, q * .045 + time * .0003).r * .6 + texture(noise, q * .16).g * .4; c = mix(c, hor * .55 + sunCol * .42 + amb * .3, smoothstep(.52, .86, n) * (.42 - .3 * night) * smoothstep(0., .22, v.y)); }
    if (night > .5 && v.y > 0.) { vec3 q = v * 190.; vec3 i = floor(q); float h = hash(i.xy + i.z * 17.); c += vec3(.8, .9, 1.) * step(.9965, h) * smoothstep(.45, .0, length(fract(q) - .5)) * smoothstep(.02, .3, v.y) * night * 1.3; }
    col = vec4(show(c), 1.); }` });

export const groundMat = () => mat({ uniforms: { map: { value: null }, box: { value: new THREE.Vector3() }, waterFar: U.waterFar, waterNear: U.waterNear, waterInfo: U.waterInfo },
  vertexShader: `uniform vec3 box; in vec3 nor; out vec2 uv_; out vec3 w, n; void main() { vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; n = nor; uv_ = (w.xz - box.xy) / box.z; gl_Position = projectionMatrix * viewMatrix * p; }`,
  fragmentShader: `in vec2 uv_; in vec3 w, n; uniform sampler2D map, waterFar, waterNear; uniform vec4 waterInfo;
    void main() {
      vec3 c = pow(texture(map, uv_).rgb, vec3(2.2)), N = normalize(n), v = w - cameraPosition; float l = length(v); v /= l;
      float near = 1. - smoothstep(500., 2600., l), g = texture(noise, w.xz / 23.).r * .6 + texture(noise, w.xz / 5.3).g * .4; c *= mix(1., .55 + .9 * g, near * .55);
      float flat_ = max(sunDir.y, .12), nl = max(dot(N, sunDir), 0.); vec3 lit = c * (amb + sunCol * mix(flat_, nl, .75) * mix(1.15, .8, night));
      vec2 q = w.xz / waterInfo.x + .5, r = w.xz / waterInfo.z + .5; float inside = step(max(abs(w.x), abs(w.z)), waterInfo.z * .497);
      float s = inside > .5 ? (texture(waterNear, r).r - .502) * 2. * waterInfo.w : (texture(waterFar, q).r - .502) * 2. * waterInfo.y;
      float e = 1.2 + l * .0012, wet = smoothstep(-e, e, s);
      if (wet > 0.) {
        vec2 a = texture(noise, w.xz / 61. + time * .013).rg + texture(noise, w.xz / 17. - time * .03).gb - 1.; float calm = 1. / (1. + l * .0009);
        vec3 m = normalize(vec3(a.x * .11 * calm, 1., a.y * .11 * calm)), R = reflect(v, m); R.y = abs(R.y); float f = .03 + .97 * pow(1. - max(dot(-v, m), 0.), 5.);
        vec3 deep = mix(vec3(.018, .042, .036), c * .6, .45) * (amb + sunCol * flat_) * 1.1;
        vec3 wc = mix(deep, sky(R), min(f, .75)) + sunCol * pow(max(dot(R, sunDir), 0.), mix(420., 90., smoothstep(0., 5000., l))) * mix(3.2, 2., night);
        lit = mix(lit, wc, wet);
      }
      col = vec4(show(air(lit, w)), 1.); }` });

// Buildings, bridges, landmarks and the jet. kind: 0 house 1 brick 2 office 3 glass 4 shed, 5 roof, 6 plain, 7 shiny, 8 glowing
export const solidMat = (o = {}) => mat({ side: o.side ?? THREE.FrontSide,
  vertexShader: `in vec4 nk, tint; in vec2 fac; out vec3 w, n; flat out vec4 c; flat out float k; out vec2 f; void main() { vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; n = mat3(modelMatrix) * nk.xyz; k = floor(nk.w + .5); c = tint; f = fac * .1; gl_Position = projectionMatrix * viewMatrix * p; }`,
  fragmentShader: `in vec3 w, n; flat in vec4 c; flat in float k; in vec2 f;
    float I(float x, float a) { return floor(x) * a + clamp(fract(x) - (1. - a) * .5, 0., a); }
    float cover(float x, float a, float d) { d = max(d, .001); return (I(x + d * .5, a) - I(x - d * .5, a)) / d; }
    void main() {
      vec3 N = normalize(n), v = normalize(w - cameraPosition), a = pow(c.rgb, vec3(2.2)), glow = vec3(0.); float nl = max(dot(N, sunDir), 0.); vec3 day = amb * (.72 + .28 * N.y) + sunCol * nl, o;
      if (k < 4.5) {
        vec2 cs = k < .5 ? vec2(3.6, 2.9) : k < 1.5 ? vec2(2.9, 3.5) : k < 2.5 ? vec2(3.1, 3.7) : k < 3.5 ? vec2(1.7, 3.9) : vec2(9., 7.), wd = k < .5 ? vec2(.34, .44) : k < 1.5 ? vec2(.44, .52) : k < 2.5 ? vec2(.70, .54) : k < 3.5 ? vec2(.93, .86) : vec2(.3, .1);
        vec2 g = f / cs, d = fwidth(g); float m = cover(g.x, wd.x, d.x) * cover(g.y, wd.y, d.y), far = smoothstep(.5, 1.5, max(d.x, d.y));
        vec2 id = floor(g); float h = hash(id + c.a * 91.), fr = .05 + .95 * pow(1. - abs(dot(N, v)), 4.);
        vec3 R = reflect(v, N); vec3 env = mix(mix(hor, vec3(.16, .17, .15) * (amb + sunCol * .5), .62) * .8, sky(vec3(R.x, max(R.y, 0.), R.z)), smoothstep(-.10, .16, R.y));
        vec3 pane = k > 2.5 && k < 3.5 ? mix(a * day * .55, env * mix(vec3(1.), c.rgb * 1.5, .5), .42 + .5 * fr) * (.86 + .28 * mix(h, .5, far)) : mix(vec3(.030, .038, .048) * (.6 + day), env, .16 + .7 * fr);
        float p = night * (k < .5 ? .22 : k < 1.5 ? .20 : k < 2.5 ? .26 : k < 3.5 ? .24 : .1), on = mix(step(1. - p, h), p, far);
        vec3 lamp = mix(vec3(1., .62, .28), vec3(.86, .92, 1.), step(.62, fract(h * 7.3 + c.a * 3.))) * (.35 + fract(h * 31.)); 
        o = mix(a * day * (.93 + .14 * texture(noise, f / 13.).r), pane, m); glow = lamp * on * m * 1.15; o *= mix(.58, 1., smoothstep(-1., 9., f.y));
        glow += a * vec3(1., .66, .36) * night * .16 * exp(-max(f.y, 0.) / 9.);
      } else if (k < 5.5) { float s = texture(noise, w.xz / 11.).r; o = a * (amb + sunCol * nl) * (.86 + .28 * s); }
      else if (k < 6.5) o = a * day;
      else if (k < 7.5) { if (dot(N, v) > 0.) N = -N; nl = max(dot(N, sunDir), 0.); day = amb * (.72 + .28 * N.y) + sunCol * nl; vec3 R = reflect(v, N), env = R.y > -.05 ? sky(normalize(vec3(R.x, max(R.y, .02), R.z))) : mix(hor * .4, vec3(.10, .11, .08) * day, .8); float fr = .06 + .94 * pow(1. - max(dot(N, -v), 0.), 5.); o = a * day * .9 + env * mix(.035, .5, fr) + a * night * .10 + sunCol * pow(max(dot(R, sunDir), 0.), 60.) * 1.4; }
      else { o = a * 2.6; }
      col = vec4(show(air(o + glow, w)), 1.); }` });

export const treeMat = () => mat({ uniforms: { reach: { value: 2400 } },
  vertexShader: `uniform float reach; in vec4 at; in vec3 leaf; out vec2 q; flat out vec3 c; flat out float s; out vec3 w; void main() { vec4 p = modelMatrix * vec4(at.xyz, 1.); float d = distance(p.xyz, cameraPosition), z = at.w * (1. - smoothstep(reach * .8, reach, d)); p.y += z * .34; q = position.xy; c = leaf; s = fract(at.x * 7.13 + at.z * 3.71); w = p.xyz; vec4 m = viewMatrix * p; m.xy += position.xy * z * .62; m.z += z * .3; gl_Position = projectionMatrix * m; }`,
  fragmentShader: `in vec2 q; flat in vec3 c; flat in float s; in vec3 w; void main() { vec2 t = q * .17 + s * 7.; float n = texture(noise, t).r, r = length(q) + (n - .5) * .75; if (r > .86) discard; vec3 V = normalize(cameraPosition - w), X = normalize(cross(vec3(0., 1., 0.), V) + 1e-4), Y = cross(V, X); vec3 N = normalize(X * q.x + Y * q.y + V * sqrt(max(.05, 1. - dot(q, q))) + (n - .5) * .7);
    float nl = clamp(dot(N, sunDir) * .75 + .3, 0., 1.); vec3 a = pow(c, vec3(2.2)); a = mix(vec3(dot(a, vec3(.3, .55, .15))), a, .74) * (.75 + .7 * n); col = vec4(show(air(a * (amb * (.75 + .4 * N.y) + sunCol * nl * 1.1), w)), 1.); }` });

export const lampMat = () => mat({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { reach: { value: 6500 } },
  vertexShader: `in float kind; out vec3 c; out float core; void main() { vec4 p = modelMatrix * vec4(position, 1.), m = viewMatrix * p; float d = length(m.xyz), r = kind > 1.5 ? 40. : kind > .5 ? 34. : 25.; gl_Position = projectionMatrix * m; float s = r * px / d; gl_PointSize = clamp(s, 2., 220.); core = clamp(4. / gl_PointSize, .05, 1.); c = (kind > 1.5 ? vec3(1., .74, .46) : fract(position.x * .37) > .6 ? vec3(.82, .9, 1.) : vec3(1., .64, .32)) * night * exp(-d * haze * 1.4) * min(1., s * .5) * (kind > .5 ? 1. : .8); }`,
  fragmentShader: `in vec3 c; in float core; void main() { float r = length(gl_PointCoord - .5) * 2.; float g = pow(max(0., 1. - r), 2.2) * .17 + smoothstep(core, core * .3, r) * .9; if (g < .003) discard; col = vec4(c * g, 1.); }` });

const RIDE = `float t = fract(go.y + time * go.x); vec3 at = mix(a, b, t);`;
export const carMat = () => mat({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `in vec3 b; in vec3 go; out vec3 c; void main() { vec3 a = position; ${RIDE} vec4 p = modelMatrix * vec4(at, 1.), m = viewMatrix * p; float d = length(m.xyz); gl_Position = projectionMatrix * m; bool toward = dot(b - a, cameraPosition - p.xyz) > 0.; gl_PointSize = clamp(9. * px / d, 1.6, 60.); c = (toward ? vec3(1., .93, .8) : vec3(1., .10, .05)) * exp(-d * haze * 1.4) * smoothstep(.2, .5, night + .12); }`,
  fragmentShader: `in vec3 c; void main() { float r = length(gl_PointCoord - .5) * 2.; col = vec4(c * pow(max(0., 1. - r), 1.6), 1.); }` });
export const autoMat = () => mat({ side: THREE.DoubleSide, vertexShader: `in vec3 a, b, go; in vec3 nor; out vec3 c, w, n; void main() { ${RIDE} vec3 f = normalize(b - a), r = normalize(vec3(-f.z, 0., f.x)), u = cross(r, f); float h = fract(go.y * 57.3), big = step(.93, fract(go.y * 91.7)); vec3 q = position * mix(vec3(1.), vec3(1.25, 1.9, 2.4), big); vec4 p = modelMatrix * vec4(at + r * q.x + u * q.y + f * q.z, 1.); w = p.xyz; n = r * nor.x + u * nor.y + f * nor.z;
      vec3 paint = h < .35 ? vec3(.80) : h < .6 ? vec3(.035) : h < .8 ? vec3(.26, .28, .3) : h < .9 ? vec3(.42, .03, .025) : vec3(.04, .10, .28); c = position.y > .95 && abs(nor.y) < .9 && big < .5 ? vec3(.02, .025, .03) : paint; gl_Position = projectionMatrix * viewMatrix * p; }`,
  fragmentShader: `in vec3 c, w, n; void main() { vec3 N = normalize(n), v = normalize(w - cameraPosition); vec3 R = reflect(v, N); col = vec4(show(air(c * (amb * (.7 + .3 * N.y) + sunCol * max(dot(N, sunDir), 0.)) + sky(vec3(R.x, abs(R.y), R.z)) * .06, w)), 1.); }` });

export const cloudMat = () => mat({ transparent: true, depthWrite: false, vertexShader: `in vec4 at; in float seed; out vec2 q; flat out float s; out vec3 w; out float fade; void main() { vec4 p = vec4(at.xyz, 1.); p.x = mod(p.x + time * 6. + 24000., 48000.) - 24000.; w = p.xyz; q = position.xy; s = seed; vec4 m = viewMatrix * p; float d = length(m.xyz); fade = smoothstep(.55, 1.7, d / at.w) * (1. - smoothstep(15000., 22000., d)); m.xy += position.xy * at.w * vec2(1., .62); gl_Position = projectionMatrix * m; }`,
  fragmentShader: `in vec2 q; flat in float s; in vec3 w; in float fade; void main() { float r = dot(q, q); if (r > 1.) discard; float n = texture(noise, q * .13 + s).r * .6 + texture(noise, q * .37 + s * 3.).g * .3 + texture(noise, q * 1.1 + s).b * .1; float a = smoothstep(.32, .78, n + (1. - r) * .55 - .28) * fade * (1. - r * r); vec3 c = amb * .95 + sunCol * (.40 + .35 * q.y + .25 * n) + hor * .12; col = vec4(show(air(c, w)), a * .8); }` });

export const flameMat = () => mat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { power: { value: 0 } }, vertexShader: `uniform float power; out vec2 u; void main() { u = uv; vec3 p = position; p.z *= .25 + power; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
  fragmentShader: `in vec2 u; uniform float power; void main() { float d = u.y, b = .72 + .28 * sin(d * 34. - time * 60.), k = pow(1. - d, 1.5) * power; col = vec4(mix(vec3(1., .42, .12), vec3(.62, .72, 1.), clamp(1.1 - d * 2.2, 0., 1.)) * k * b * 1.5, 1.); }` });
export const trailMat = () => mat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `in float a; out float o; void main() { o = a; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`, fragmentShader: `in float o; void main() { col = vec4(show(amb * 1.1 + sunCol * .7), o * .5); }` });
export const ringMat = () => mat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { tone: { value: new THREE.Vector3(1, .3, .12) }, power: { value: 1 } }, vertexShader: `out vec3 n, v; void main() { vec4 m = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; v = m.xyz; gl_Position = projectionMatrix * m; }`, fragmentShader: `in vec3 n, v; uniform vec3 tone; uniform float power; void main() { float f = abs(dot(normalize(n), normalize(v))); col = vec4(show(tone * (1.1 + 1.6 * pow(1. - f, 2.)) * (.8 + .2 * sin(time * 5.))), power); }` });

export function makeNoise() { // tiling smooth noise, four independent channels
  const n = 256, d = new Uint8Array(n * n * 4); let s = 1234567; const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let c = 0; c < 4; c++) { const a = new Float32Array(n * n); let amp = 1, tot = 0;
    for (let g = 8; g <= 128; g *= 2) { const q = Float32Array.from({ length: g * g }, rnd), k = n / g; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / k, v = y / k, i = u | 0, j = v | 0, fx = u - i, fy = v - j, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), I = (i + 1) % g, J = (j + 1) % g; a[y * n + x] += amp * ((q[j * g + i] * (1 - sx) + q[j * g + I] * sx) * (1 - sy) + (q[J * g + i] * (1 - sx) + q[J * g + I] * sx) * sy); } tot += amp; amp *= .55; }
    for (let i = 0; i < n * n; i++) d[i * 4 + c] = Math.max(0, Math.min(255, ((a[i] / tot - .5) * 1.9 + .5) * 255)); }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
