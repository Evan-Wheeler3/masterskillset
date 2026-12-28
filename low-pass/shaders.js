// All the drawing code. Everything shares one sky, one sun and one haze, so far ground melts into the horizon.
import * as THREE from 'three';
export const U = {
  sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Vector3() }, amb: { value: new THREE.Vector3() }, zen: { value: new THREE.Vector3() }, hor: { value: new THREE.Vector3() },
  haze: { value: 1 / 16000 }, night: { value: 0 }, time: { value: 0 }, px: { value: 1000 }, noise: { value: null }, waterFar: { value: null }, waterNear: { value: null }, waterInfo: { value: new THREE.Vector4(1, 1, 1, 1) },
  mist: { value: 0 }, eye: { value: new THREE.Vector3() }, probe: { value: null }, open: { value: null }, boom: { value: new THREE.Vector4(0, -9999, 0, 0) }, shade0: { value: null }, shade1: { value: null }, shade2: { value: null }, sun0: { value: new THREE.Matrix4() }, sun1: { value: new THREE.Matrix4() }, sun2: { value: new THREE.Matrix4() },
  space: { value: 0 }, earth: { value: null }, veil: { value: null }, cityPic: { value: null }, high: { value: new THREE.Vector4(0, 0, 1, 0) }, home: { value: new THREE.Matrix3() }, scars: { value: Array.from({ length: 12 }, () => new THREE.Vector3(0, 0, 0)) }, scarN: { value: 0 }, inside: { value: 0 }, hall: { value: null },
  expo: { value: 1 }, warm: { value: new THREE.Vector3() }, cool: { value: new THREE.Vector3() }, sat: { value: 1 }, shafts: { value: 0 }, bloom: { value: .1 },
};
// Four times of day. The day sun stands where it stood when the photos were taken, so their shadows agree with it.
// `warm` and `cool` tint the bright and the dark parts of the finished picture.
export const TIMES = {
  dawn: { sun: [.86, .17, -.12], sunCol: [2.7, 1.62, .84], amb: [.27, .36, .52], zen: [.10, .26, .60], hor: [1.02, .74, .50], haze: 1 / 14000, night: .12, mist: .0034, expo: 1.12, warm: [1.04, 1.0, .93], cool: [.92, .99, 1.08], sat: 1.24, shafts: .09, bloom: .06 },
  day: { sun: [.33, .62, .72], sunCol: [2.05, 1.80, 1.44], amb: [.36, .44, .60], zen: [.06, .22, .66], hor: [.50, .72, .96], haze: 1 / 20000, night: 0, mist: .00012, expo: 1.36, warm: [1.03, 1.0, .96], cool: [.95, 1.0, 1.06], sat: 1.24, shafts: .06, bloom: .05 },
  sunset: { sun: [-.88, .15, .30], sunCol: [3.6, 1.42, .46], amb: [.24, .25, .46], zen: [.10, .15, .52], hor: [1.20, .50, .22], haze: 1 / 21000, night: .35, mist: .0002, expo: 1.0, warm: [1.05, .98, .91], cool: [.94, .97, 1.10], sat: 1.16, shafts: .085, bloom: .06 },
  night: { sun: [.4, .55, -.6], sunCol: [.075, .10, .16], amb: [.040, .054, .100], zen: [.0045, .010, .034], hor: [.040, .040, .072], haze: 1 / 17000, night: 1, mist: .0006, expo: 1.28, warm: [1.03, 1.0, .95], cool: [.92, .98, 1.12], sat: 1.05, shafts: 0, bloom: .11 },
};
export function setTime(name) { const t = TIMES[name] || TIMES.day; U.sunDir.value.set(...t.sun).normalize(); for (const k of ['sunCol', 'amb', 'zen', 'hor', 'warm', 'cool']) U[k].value.set(...t[k]); for (const k of ['haze', 'night', 'mist', 'expo', 'sat', 'shafts', 'bloom']) U[k].value = t[k]; }

// The film curve (ACES, Stephen Hill's fit) and the colour grade, last thing before the screen.
export const GRADE = `uniform float expo, sat; uniform vec3 warm, cool;
vec3 grade(vec3 c) { c *= expo; vec3 e = c * .72, rich = e * (2.51 * e + .03) / (e * (2.43 * e + .59) + .14); c = mat3(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777) * c; c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081); c = clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * c, 0., 1.); c = mix(c, clamp(rich, 0., 1.), .62); /* the pure film curve turns bright colours grey */
  float l = dot(c, vec3(.2126, .7152, .0722)); c = max(vec3(0.), mix(vec3(l), c, sat)) * mix(cool, warm, smoothstep(.0, .55, l)); return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }`;
export const WATER_WAVES = `
vec3 waves(vec3 w, float l, float k) { vec2 a = texture(noise, w.xz / 61. + time * .013).rg + texture(noise, w.xz / 17. - time * .03).gb - 1.; float calm = k / (1. + l * .0009); return normalize(vec3(a.x * .11 * calm, 1., a.y * .11 * calm)); }`;

const COMMON = `
precision highp float;
uniform vec3 sunDir, sunCol, amb, zen, hor; uniform float haze, night, time, px, mist, space; uniform sampler2D noise;
vec3 sky(vec3 d) {
  float y = max(d.y, 0.), s = max(dot(d, sunDir), 0.);
  vec3 c = mix(hor, zen, 1. - exp(-y * 4.2));
  c += sunCol * (pow(s, 6.) * .10 + pow(s, 60.) * .22) * (1. - night * .8);
  return space > 0. ? mix(c, mix(vec3(.10, .20, .42) * (1. - night * .9), vec3(.002, .003, .006), smoothstep(-.35, .10, d.y)) + sunCol * pow(s, 200.) * .25, space) : c;
}
// haze that melts the far ground into the horizon, and mist that lies in the valley and glows towards the sun
vec3 air(vec3 c, vec3 p) {
  vec3 v = p - cameraPosition; float l = length(v), h = clamp((cameraPosition.y + p.y) * .5 - 150., 0., 3000.); v /= l;
  float f = 1. - exp(-pow(l * haze * exp(-h / 3600.), 1.45)); c = mix(c, sky(vec3(v.x, max(v.y, 0.), v.z)), f);
  float a = exp(-max(cameraPosition.y - 122., 0.) / 26.), b = exp(-max(p.y - 122., 0.) / 26.), dy = (p.y - cameraPosition.y) / 26., g = mist * l * (abs(dy) < .01 ? a : abs((a - b) / dy)); g = 1. - exp(-g);
  float s = max(dot(v, sunDir), 0.); return mix(c, hor * .62 + amb * .4 + sunCol * (.04 + .16 * pow(s, 6.)), g * .9);
}
vec3 show(vec3 c) { return c; }
float pos(float a, float n) { return pow(clamp(a, 0., 1.), n); }
vec3 lampOut(vec3 c) { return pow(max(c, 0.), vec3(1.7)) * 3.4; }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;
// Light for solid things: soft sun shadows from three maps, drifting cloud shadows, and light from the whole sky and from the ground.
const LIGHT = `
precision highp sampler2DShadow; uniform float inside; uniform sampler2D hall;
// inside the bay: a picture of the room, looked up as if it were painted on the walls
vec2 round_(vec3 d) { return vec2(.5 + atan(d.x, -d.z) / 6.28318, .5 - asin(clamp(d.y, -1., 1.)) / 3.14159); }
vec3 roomLod(vec3 d, float l) { vec3 c = textureLod(hall, round_(normalize(d)), l).rgb; return c * c * 16.; }
vec3 room(vec3 R, vec3 w, float rough) { vec3 p = w - vec3(900., 26000., -2400.), a = ((step(0., R) * 2. - 1.) * vec3(31., 11., 40.) + vec3(0., 11., 2.) - p) / (R + 1e-5); float t = max(min(a.x, min(a.y, a.z)), 0.); return roomLod(p + R * t - vec3(0., 6.5, 3.), rough * 6.5); }
uniform sampler2DShadow shade0, shade1, shade2; uniform mat4 sun0, sun1, sun2; uniform samplerCube probe; uniform sampler2D open; uniform vec4 boom;
// surface relief from a height in metres, without any stored normal map
vec3 bump(vec3 N, vec3 w, float h) { vec3 a = dFdx(w), b = dFdy(w), p = cross(b, N), q = cross(N, a); float d = dot(a, p); return normalize(abs(d) * N - sign(d) * (dFdx(h) * p + dFdy(h) * q) + N * 1e-9); }
float tap(sampler2DShadow m, vec3 p, float r) { float a = hash(gl_FragCoord.xy) * 6.283; vec2 d = vec2(cos(a), sin(a)) * r, e = vec2(-d.y, d.x); return (texture(m, p) + texture(m, vec3(p.xy + d, p.z)) + texture(m, vec3(p.xy - d, p.z)) + texture(m, vec3(p.xy + e * .6, p.z)) + texture(m, vec3(p.xy - e * .6, p.z))) * .2; }
float shadow(vec3 w, vec3 N) {
  if (inside > .5) { vec3 j = (sun2 * vec4(w, 1.)).xyz, e = abs(j - .5); return max(e.x, max(e.y, e.z)) < .49 ? tap(shade2, j - vec3(0., 0., .00012), .006) : 1.; }
  float s = 1., slope = 1. + 2. * (1. - max(dot(N, sunDir), 0.)); vec3 b = (sun1 * vec4(w + N * 2.0 * slope, 1.)).xyz, e = abs(b - .5); float k = smoothstep(.5, .44, max(e.x, e.y)); if (k > 0.) s = mix(1., tap(shade1, b - vec3(0., 0., .00012), .0009), k);
  vec3 a = (sun0 * vec4(w + N * .42 * slope, 1.)).xyz; e = abs(a - .5); k = smoothstep(.5, .45, max(e.x, e.y)); if (k > 0.) s = mix(s, tap(shade0, a - vec3(0., 0., .00004 + .00016 * (slope - 1.)), .0011), k);
  vec3 j = (sun2 * vec4(w, 1.)).xyz; e = abs(j - .5); if (max(e.x, e.y) < .49) s *= tap(shade2, j - vec3(0., 0., .00012), .010);
  vec2 q = (w.xz - sunDir.xz / max(sunDir.y, .2) * 1700.) / 11000. + time * .0011; return s * mix(1., .52, smoothstep(.54, .74, texture(noise, q).r * .72 + texture(noise, q * 3.1).g * .28) * (1. - night) * (1. - space) * step(.4, sunDir.y));
}
// light from the sky and the ground. the "open" map knows how built-up each spot is: between towers there is less sky, and more light thrown back by sunny walls.
vec3 fireLight(vec3 N, vec3 w) { if (boom.w <= 0.) return vec3(0.); vec3 b = boom.xyz - w; float d = dot(b, b); return vec3(1., .50, .17) * boom.w * (.3 + .7 * max(dot(N, b) / sqrt(d + 1e-3), 0.)) / (1. + d / 700.); }
vec3 around(vec3 N, vec3 w) { if (inside > .5) return (roomLod(N, 7.) + roomLod(N + vec3(.7, .2, 0.), 7.) + roomLod(N + vec3(-.7, .2, 0.), 7.)) * .17 * (.62 + .38 * N.y); vec4 u = texture(open, w.xz / 8192. + .5); float deep = clamp((u.g + u.r * 1.7 - w.y) / (u.r * 1.7 + 4.), 0., 1.) * clamp(u.r / 34., 0., .62); vec3 back = sunCol * vec3(.17, .135, .10) * deep * (1. - night); vec3 flat_ = normalize(vec3(sunDir.x, 0., sunDir.z)); return amb * (.70 + .30 * N.y) * (1. + .22 * dot(N, flat_) * vec3(1., .85, .7)) + sunCol * max(sunDir.y, .1) * vec3(.115, .10, .08) * (1. - N.y) * .9 * (1. - deep * .5) + back - amb * .70 * deep + fireLight(N, w); }
float ggx(vec3 N, vec3 v, float rough) { vec3 H = normalize(sunDir - v); float a = rough * rough, d = max(dot(N, H), 0.); d = d * d * (a * a - 1.) + 1.; float nl = max(dot(N, sunDir), 0.), nv = max(dot(N, -v), .05), k = a * .5; return a * a / (3.1416 * d * d) * nl / (4. * (nl * (1. - k) + k) * (nv * (1. - k) + k)); }
vec3 mirror(vec3 R, float rough, vec3 w) { if (inside > .5) return room(R, w, rough); vec3 a = sky(normalize(vec3(R.x, max(R.y, .0), R.z))); vec4 p = textureLod(probe, R, rough * 5.); return mix(a, p.rgb, p.a * smoothstep(.55, .2, R.y)); }
`;
// The picture's alpha says how much of a pixel is open water, so see-through things must leave it alone.
const OVER = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }, ADD = { ...OVER, blendDst: THREE.OneFactor };
export const overlay = m => Object.assign(m, OVER, { blendDst: THREE.OneFactor });
// The Earth from above, worked out for each pixel: a line of sight against a ball 6371 km in radius. `high` is where the camera hangs over the city (km) and how far the
// real city has given way to this picture. Near the middle the city's own photo is laid in at true scale, so one turns into the other without a seam.
const GLOBE = `uniform sampler2D earth, veil, cityPic; uniform vec4 high; uniform mat3 home;
vec3 globe(vec3 d) {
  const float R = 6371.; float H = high.z, b = (R + H) * d.y, q = H * (2. * R + H), disc = b * b - q, thick = 1. - exp(-H / 9.); vec3 blue = vec3(.20, .43, 1.);
  if (disc < 0. || b > 0.) { float h = b > 0. ? H : -disc / (sqrt(R * R - disc) + R); vec3 n = normalize(vec3(0., R + H, 0.) - d * min(b, 0.)); float lit = smoothstep(-.12, .35, dot(n, sunDir)) * (1. - night * .93); return blue * (exp(-h / 11.) * 1.0 + exp(-h / 42.) * .20) * lit * thick * mix(1., .4, smoothstep(0., .35, d.y)); }
  float t = q / (-b + sqrt(disc)); vec3 P = vec3(0., R + H, 0.) + d * t, n = P / R; vec2 at = high.xy + d.xz * t; vec3 g = home * n; float slant = max(dot(n, -d), .02);
  vec2 uv = vec2(atan(g.y, g.x) / 6.28318 + .5, .5 - asin(clamp(g.z, -1., 1.)) / 3.14159); float lod = max(0., log2(t / px / slant / 9.8));
  vec3 c = pow(textureLod(earth, uv, lod).rgb, vec3(2.2)) * 1.75; float grain = texture(noise, at / 90.).r * .6 + texture(noise, at / 23.).g * .4; c *= mix(1., .72 + .56 * grain, exp(-H / 160.)); vec2 l = at / 49.152; float near = max(abs(l.x), abs(l.y));
  if (near < .5) c = mix(c, pow(texture(cityPic, l + .5).rgb, vec3(2.2)), smoothstep(.5, .28, length(l) + (grain - .5) * .22) * (1. - .72 * smoothstep(20., 160., H)));
  vec4 v = textureLod(veil, uv, max(0., lod - 1.)); float cloud = smoothstep(.12, .85, v.r + (texture(noise, at / 310.).r - .5) * .30 * v.r) * smoothstep(14., 70., H + min(length(at), 900.) * .05);
  float nl = dot(n, sunDir), day = smoothstep(-.08, .30, nl) * (1. - night * .97); vec3 light = amb * .9 + sunCol * max(nl, 0.) * .95; float sea = smoothstep(.02, .07, c.b - c.r) * step(.5, near);
  c = c * light + sunCol * sea * pow(max(dot(reflect(d, n), sunDir), 0.), 60.) * .35 * day; c += vec3(1., .70, .36) * pow(v.g, 1.6) * (1. - day) * 1.6 * (1. - cloud * .7); c = mix(c, vec3(.92) * (amb * .8 + sunCol * max(nl, .02) * .8), cloud * .92);
  return mix(c, blue * .72 * day, thick * (.05 + .85 * pow(1. - slant, 4.5))); }
vec3 stars(vec3 v) { vec3 q = v * 210., i = floor(q); float h = hash(i.xy + i.z * 17.), k = fract(h * 731.); vec3 q2 = v * 90., i2 = floor(q2); float h2 = hash(i2.yz + i2.x * 31.); return mix(vec3(1., .85, .7), vec3(.7, .85, 1.), k) * (step(.985, h) * (.25 + k) * smoothstep(.45, 0., length(fract(q) - .5)) + step(.993, h2) * 2.2 * smoothstep(.30, 0., length(fract(q2) - .5))) + vec3(.10, .11, .16) * pow(max(0., 1. - abs(dot(v, normalize(vec3(.45, .35, .82)))) * 2.6), 2.) * (.3 + .7 * texture(noise, v.xz * .9 + v.y).r) * .22; }
`;
const mat = ({ lit, ...o }) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, ...o, uniforms: { ...U, ...o.uniforms }, vertexShader: COMMON + o.vertexShader, fragmentShader: COMMON + (lit ? LIGHT : '') + 'out vec4 col;\n' + o.fragmentShader });

export const skyMat = () => mat({ side: THREE.BackSide, depthWrite: false, depthTest: false, vertexShader: `out vec3 d; void main() { d = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }`,
  fragmentShader: GLOBE + `in vec3 d; void main() { vec3 v = normalize(d), c = sky(v); float s = dot(v, sunDir);
    c += sunCol * smoothstep(.99972, .99984, s) * mix(14., 9., night);
    if (v.y > 0.) { vec2 q = v.xz / (v.y + .12); float n = texture(noise, q * .045 + time * .0003).r * .6 + texture(noise, q * .16).g * .4; c = mix(c, hor * .55 + sunCol * .42 + amb * .3, smoothstep(.52, .86, n) * (.42 - .3 * night) * smoothstep(0., .22, v.y)); }
    if (night > .5 && v.y > 0.) { vec3 q = v * 190.; vec3 i = floor(q); float h = hash(i.xy + i.z * 17.); c += vec3(.8, .9, 1.) * step(.9965, h) * smoothstep(.45, .0, length(fract(q) - .5)) * smoothstep(.02, .3, v.y) * night * .9; }
    if (space > 0. || high.w > 0.) { vec3 e = globe(v); bool open = (6371. + high.z) * v.y > 0. || pow((6371. + high.z) * v.y, 2.) < high.z * (12742. + high.z); if (open) e += stars(v) + sunCol * (smoothstep(.99972, .99984, s) * 14. + pow(max(s, 0.), 900.) * .8); c = mix(c, e, mix(space, high.w, smoothstep(.04, -.08, v.y))); }
    col = vec4(show(c), 1.); }` });

export const groundMat = () => mat({ lit: true, uniforms: { map: { value: null }, box: { value: new THREE.Vector3() }, waterFar: U.waterFar, waterNear: U.waterNear, waterInfo: U.waterInfo },
  vertexShader: `uniform vec3 box; in vec3 nor; out vec2 uv_; out vec3 w, n; void main() { vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; n = nor; uv_ = (w.xz - box.xy) / box.z; gl_Position = projectionMatrix * viewMatrix * p; }`,
  fragmentShader: GLOBE + `uniform vec3 scars[12]; uniform int scarN; in vec2 uv_; in vec3 w, n; uniform sampler2D map, waterFar, waterNear; uniform vec4 waterInfo;` + WATER_WAVES + `
    void main() {
      vec3 c = pow(texture(map, uv_).rgb, vec3(2.2)), N = normalize(n), v = w - cameraPosition; float l = length(v); v /= l;
      float near = 1. - smoothstep(500., 2600., l), g = texture(noise, w.xz / 23.).r * .6 + texture(noise, w.xz / 5.3).g * .4; c *= mix(1., .55 + .9 * g, near * .55);
      float fine = 1. - smoothstep(60., 260., l), rough = .8; if (fine > 0.) { float grass = smoothstep(.0, .05, c.g - max(c.r, c.b) * .97), t1 = texture(noise, w.xz / 1.9).b, t2 = texture(noise, w.xz / .62).a, t3 = texture(noise, w.xz / 7.).g; /* turf stands up in tufts, tar and concrete are grainy with worn patches */ float relief = mix(t2 * .008 + t3 * .012, t1 * .07 + t2 * .025, grass); N = normalize(mix(N, bump(N, w, relief), fine * .8)); c *= mix(1., mix(.88 + .24 * t2, .80 + .40 * t1, grass), fine); rough = mix(.55 + .3 * t3, .95, grass); }
      for (int i = 0; i < scarN; i++) { float d = length(w.xz - scars[i].xy) / scars[i].z; if (d < 1.) { float t = texture(noise, w.xz / 37.).g; c = mix(c, vec3(.030, .026, .022) * (.6 + g), smoothstep(1., .55, d + (t - .5) * .5) * .88); } }
      float flat_ = max(sunDir.y, .12), nl = max(dot(N, sunDir), 0.); float dark = dot(c, vec3(.3, .55, .15)), sh = shadow(w, N); sh = mix(1., sh, night > .5 || sunDir.y < .3 ? 1. : smoothstep(.012, .085, dark) * .9); /* the photo has its own shadows by day */ vec3 lit = c * (vec3(1., .62, .32) * night * .085 * (.35 + dark * 3.) + around(N, w) * .95 + sunCol * mix(flat_, nl, .75) * sh) + sunCol * sh * ggx(N, v, rough) * .035 * fine;
      vec2 q = w.xz / waterInfo.x + .5, r = w.xz / waterInfo.z + .5; float inside = step(max(abs(w.x), abs(w.z)), waterInfo.z * .497);
      float s = inside > .5 ? (texture(waterNear, r).r - .502) * 2. * waterInfo.w : (texture(waterFar, q).r - .502) * 2. * waterInfo.y;
      float e = 1.2 + l * .0012, wet = smoothstep(-e, e, s);
      if (wet > 0.) {
        vec3 m = waves(w, l, 1.), R = reflect(v, m); R.y = abs(R.y); float f = .03 + .97 * pos(1. - max(dot(-v, m), 0.), 5.);
        vec3 deep = mix(vec3(.016, .040, .036), c * .5, .35) * (amb * 1.1 + sunCol * flat_ * mix(.4, 1., sh));
        vec3 wc = mix(deep, sky(R), min(f, .8)) + sunCol * sh * pow(max(dot(R, sunDir), 0.), mix(520., 110., smoothstep(0., 5000., l))) * mix(5., 3., night);
        lit = mix(lit, wc, wet);
      }
      col = vec4(air(lit, w), 1. - wet); if (high.w > 0.) col = vec4(mix(col.rgb, globe(v), high.w), mix(col.a, 1., high.w)); }` });

const TREE_V = `uniform float reach; uniform vec3 eye; in vec4 at; in vec3 leaf; out vec2 q; flat out vec3 c; flat out float s; out vec3 w; void main() { vec4 p = modelMatrix * vec4(at.xyz, 1.); float d = distance(p.xyz, eye), z = at.w * (1. - smoothstep(reach * .8, reach, d)); p.y += z * .34; q = position.xy; c = leaf; s = fract(at.x * 7.13 + at.z * 3.71); w = p.xyz; vec4 m = viewMatrix * p; m.xy += position.xy * z * .62; m.z += z * .3; gl_Position = projectionMatrix * m; }`;
const solidShadow = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: `void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader: `out vec4 col; void main() { col = vec4(1.); }` });

// Buildings, bridges, landmarks and the jet. kind: 0 house 1 brick 2 office 3 glass 4 shed, 5 roof, 6 plain, 7 shiny, 8 glowing
export const solidMat = (o = {}) => /* kinds: 0-4 walls, 5 roofs, 6 plain, 7 lacquer, 8 lamps, 9 rubble */ Object.assign(mat({ lit: true, side: o.side ?? THREE.FrontSide, defines: o.jet ? { JET: 1 } : {}, uniforms: o.uniforms || {},
  vertexShader: `in vec4 nk, tint; in vec2 fac;
#ifdef JET
 in vec3 rest;
#endif
 out vec3 w, n, l3; flat out vec4 c; flat out float k; out vec2 f; void main() { vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; n = mat3(modelMatrix) * nk.xyz; l3 = position;
#ifdef JET
 l3 = rest;
#endif
 k = floor(nk.w + .5); c = tint; f = fac * .1; gl_Position = projectionMatrix * viewMatrix * p; }`,
  fragmentShader: `in vec3 w, n, l3; flat in vec4 c; flat in float k; in vec2 f;
#ifdef JET
    uniform sampler2D mark; uniform vec3 under; uniform float hot;
    float groove(float d, float p) { return (1. - smoothstep(.006, .006 + p * 1.1, abs(d))) * clamp(.016 / p, .10, 1.); }
    // the skin of the jet, in its own metres: panels, hinges, fasteners, soot, wear. Gives the paint, and in q: roughness, bare metal, groove depth
    vec3 airframe(vec3 a, vec3 L, vec3 M, float p, out vec3 q) {
      float X = abs(L.x), s = 0., worn = 0., base = max(a.r, max(a.g, a.b)); bool wing = X > 1.28 && L.y < .3 && L.z < 5. && L.z > -1.25 + (X - 1.) * .891, tail = X > 1.1 && L.y < .3 && L.z > 4.97 + (X - 1.) * .91, fin = L.y > .62 && L.z > 3., body = !wing && !tail && !fin; vec2 id;
      if (body) { float belly = smoothstep(-.012, .012, -.17 - .012 * L.z - L.y); if (c.a > .7) a = mix(a, under, belly); float z = L.z + .16 * sin(floor(L.z / .85) * 2.3), t = atan(L.y - .05, X); id = vec2(floor(z / .85), floor(t / .42)); s = max(groove((fract(z / .85) - .5) * .85, p), groove((fract(t / .42) - .5) * .42 * .8, p) * step(.45, hash(id + 3.))); vec2 h = abs(vec2(L.z + 2.2, L.y + .02)) - vec2(.34, .16); s = max(s, groove(max(h.x, h.y), p)); }
      else if (wing) { float te = 4.72 - .111 * X, le = -1.2 + (X - 1.) * .891, z = te - L.z, y = L.z - le; id = vec2(floor(X / .92), floor(z / 1.05)); s = max(groove(z - .98, p) * step(1.45, X) * step(X, 5.3), groove(y - .42, p)); s = max(s, groove(X - 3.35, p) * step(z, .98)); s = max(s, groove((fract(X / .92) - .5) * .92, p) * step(.98, z)); s = max(s, groove((fract(z / 1.05) - .93) * 1.05, p) * step(.98, z) * .8); worn = smoothstep(.10, .0, y); a *= z < .98 ? .93 : 1.; }
      else if (fin) { float y = L.y; id = vec2(floor(y / .7), 5.); s = max(groove((fract(y / .7) - .5) * .7, p), groove(L.z - (5.55 + (y - .42) * .28) + .55, p)); worn = smoothstep(.08, 0., L.z - (3.3 + (y - .42) * .946)); }
      else { id = vec2(floor(X / .8), 9.); s = groove((fract(X / .8) - .5) * .8, p); worn = smoothstep(.07, 0., L.z - (5. + (X - 1.) * .91)); }
      float n1 = texture(noise, vec2(L.x * .9 + L.y * .7, L.z * .11)).r, n2 = texture(noise, L.xz * .37 + L.y * .3).g, n3 = texture(noise, L.zy * 2.1 + L.x).b, line = s;
      vec2 rv = fract(vec2(L.z, L.x + L.y) / .11) - .5; float rivet = (1. - smoothstep(.06, .10, length(rv))) * (1. - smoothstep(.004, .012, p)) * step(.62, hash(floor(vec2(L.z, L.x + L.y) / .11) * vec2(1., 0.) + id));
      a *= .93 + .14 * hash(id + 11.); a = mix(a, vec3(dot(a, vec3(.35, .5, .15))) * 1.05, .03 + .06 * n2); /* sun-bleached, never one flat color */ a *= 1. - .34 * smoothstep(.48, .80, n1) ; a = mix(a, vec3(.035, .031, .028), smoothstep(3.6, 6.4, L.z + n1 * 1.4 - .7) * (body ? .62 : .16)); a *= 1. - .62 * line - .3 * rivet;
      a = mix(a, vec3(.02), (1. - smoothstep(.0, .5, length((L - vec3(.52, .30, -5.7)) * vec3(1., 1., .28)))) * .8 * step(0., L.x)); /* powder behind the gun */
      float chip = smoothstep(.60, .66, n3 + worn * .22 - .06) * max(worn, line * .2); a = mix(a, vec3(.42, .42, .43), chip * .8);
      float side = fin ? sign(cross(dFdx(L), dFdy(L)).x) : sign(L.x); vec2 e = vec2(side > 0. ? -L.z : L.z, L.y), d = fin ? (e - vec2(side > 0. ? -5.95 : 4.55, 1.35)) / vec2(1.4, .7) : (e - vec2(side > 0. ? 3.05 : -4.35, -.02)) / vec2(1.3, .36); if (X > .3 && (fin || body) && d.x > 0. && d.y > 0. && d.x < 1. && d.y < 1.) { float m = texture(mark, d).r; a = mix(a, base > .45 ? vec3(.03, .035, .05) : vec3(.80, .79, .75), m * (.88 - .4 * n3)); }
      q = vec3(.40 + .22 * n2 + .12 * n1, chip, -line * .010 + n2 * .010); return a; }
#endif
    float I(float x, float a) { return floor(x) * a + clamp(fract(x) - (1. - a) * .5, 0., a); }
    float cover(float x, float a, float d) { d = max(d, .001); return (I(x + d * .5, a) - I(x - d * .5, a)) / d; }
    // height of a wall's own surface, in metres: clapboard, brickwork, cast panels, ribbed steel
    float skin(float k, vec2 f, vec2 cs, out float seam) { seam = 0.;
      if (k < .5) { float r = fract(f.y / .19); seam = smoothstep(.12, 0., r); return -r * .022; }
      if (k < 1.5) { float r = floor(f.y / .16); vec2 b = vec2(fract(f.x / .42 + mod(r, 2.) * .5), fract(f.y / .16)); vec2 e = smoothstep(vec2(0.), vec2(.05, .13), b) * smoothstep(vec2(0.), vec2(.05, .13), 1. - b); seam = 1. - e.x * e.y; return e.x * e.y * .014; }
      if (k < 3.5) { vec2 b = abs(fract(f / cs) - .5); seam = max(smoothstep(.488, .5, b.x), smoothstep(.49, .5, b.y)); return -seam * .03 + texture(noise, f / 1.7).r * .006; }
      return abs(fract(f.x / .42) - .5) * .11; }
    void main() {
      vec3 N = normalize(n), v = normalize(w - cameraPosition), a = pow(c.rgb, vec3(2.2)), glow = vec3(0.); float px_ = max(length(fwidth(w)), 1e-4), rough = .85, seam = 0.;
      if (k < 4.5) { vec2 cs = k < .5 ? vec2(3.6, 2.9) : k < 1.5 ? vec2(2.9, 3.5) : k < 2.5 ? vec2(3.1, 3.7) : k < 3.5 ? vec2(1.7, 3.9) : vec2(9., 7.); float s = k < .5 ? .19 : k < 1.5 ? .16 : k < 3.5 ? .30 : .42, near = 1. - (k > .5 && k < 1.5 ? smoothstep(.022, .062, px_) : smoothstep(s * .22, s * .75, px_)), h = skin(k, f, cs, seam); if (near > 0.) { N = normalize(mix(N, bump(N, w, h), near)); a *= 1. - seam * near * (k > .5 && k < 1.5 ? -.35 : .4); if (k > .5 && k < 1.5) a *= mix(1., .78 + .44 * hash(vec2(floor(f.x / .42 + mod(floor(f.y / .16), 2.) * .5), floor(f.y / .16))), near); } rough = k < .5 ? .6 : k < 1.5 ? .9 : k < 3.5 ? .7 : .42; }
      else if (k < 5.5) { // shingles on slopes; sheets, seams and gravel on flat roofs
        float t = texture(noise, w.xz / 1.3).b; if (N.y < .985) { float up = w.y / max(sqrt(1. - N.y * N.y), .1), r = floor(up / .34), along = dot(w.xz, normalize(vec2(-N.z, N.x) + 1e-5)), near = 1. - smoothstep(.09, .3, px_); vec2 b = vec2(fract(along / .5 + mod(r, 2.) * .5), fract(up / .34)); float lap = smoothstep(.16, 0., b.y), gap = smoothstep(.06, 0., min(b.x, 1. - b.x)); a *= 1. - near * (.38 * max(lap, gap * .7)) + near * (hash(vec2(floor(along / .5 + mod(r, 2.) * .5), r)) - .5) * .34; N = normalize(mix(N, bump(N, w, -b.y * .03), near)); rough = .85; }
        else { float near = 1. - smoothstep(.25, 1.1, px_); vec2 b = abs(fract(w.xz / vec2(3.1, 12.)) - .5) * vec2(3.1, 12.); float s = max(smoothstep(1.47, 1.54, b.x), smoothstep(5.93, 5.99, b.y)); a *= 1. - s * .30 * near; float pool = smoothstep(.60, .70, texture(noise, w.xz / 19. + c.a).b) * (1. - smoothstep(.10, .45, px_)); a *= 1. - pool * .20; rough = mix(.8, .3, pool); N = normalize(mix(N, bump(N, w, t * .02), near * (1. - pool) * (1. - smoothstep(.05, .2, px_)))); a *= mix(1., .8 + .4 * t, near); } }
       float nl = max(dot(N, sunDir), 0.); float sh = nl > 0. ? shadow(w, N) * smoothstep(.02, .22, nl) : 0.; vec3 sky_ = around(N, w), day = sky_ + sunCol * nl * sh, o;
      if (k < 4.5) {
        vec2 cs = k < .5 ? vec2(3.6, 2.9) : k < 1.5 ? vec2(2.9, 3.5) : k < 2.5 ? vec2(3.1, 3.7) : k < 3.5 ? vec2(1.7, 3.9) : vec2(9., 7.), wd = k < .5 ? vec2(.34, .44) : k < 1.5 ? vec2(.44, .52) : k < 2.5 ? vec2(.70, .54) : k < 3.5 ? vec2(.93, .86) : vec2(.3, .1);
        vec2 g = f / cs, d = fwidth(g); float m = cover(g.x, wd.x, d.x) * cover(g.y, wd.y, d.y), far = smoothstep(.5, 1.5, max(d.x, d.y));
        vec3 e0 = vec3(dot(v, vec3(N.z, 0., -N.x)), v.y, max(-dot(v, normalize(n)), .06)); float dent = k > 2.5 ? (k < 3.5 ? .07 : 0.) : .24, deep = 1. - smoothstep(.12, .4, px_); vec2 g2 = g + e0.xy / e0.z * dent / cs; float back = floor(g2) == floor(g) ? cover(g2.x, wd.x, d.x) * cover(g2.y, wd.y, d.y) : 0., side = m * (1. - back) * deep; vec2 id = floor(g); float h = hash(id + c.a * 91.), fr = .05 + .95 * pos(1. - abs(dot(N, v)), 4.);
        vec3 R = reflect(v, N); vec3 low = mix(hor, vec3(.16, .17, .15) * (amb + sunCol * .5), .62) * .8, env = mix(low, mirror(R, .12, w), smoothstep(-.45, .02, R.y));
        vec3 pane = k > 2.5 && k < 3.5 ? mix(a * day * .55, env * mix(vec3(1.), c.rgb * 1.5, .5), .42 + .5 * fr) * (.86 + .28 * mix(h, .5, far)) : mix(vec3(.030, .038, .048) * (.6 + day), env, .16 + .7 * fr);
        float p = night * (k < .5 ? .22 : k < 1.5 ? .20 : k < 2.5 ? .26 : k < 3.5 ? .24 : .1), on = mix(step(1. - p, h), p, far);
        vec3 lamp = mix(vec3(1., .62, .28), vec3(.86, .92, 1.), step(.62, fract(h * 7.3 + c.a * 3.))) * (.35 + fract(h * 31.)); 
        o = mix(a * day * (.93 + .14 * texture(noise, f / 13.).r), pane, m); 
        // behind near windows there is a room: the line of sight is followed to its back wall, side walls, floor or ceiling
        float close = 1. - smoothstep(.10, .30, max(d.x, d.y)); if (close > 0. && k < 3.5) { vec3 e = vec3(dot(v, vec3(N.z, 0., -N.x)), v.y, -dot(v, N)), q = vec3(fract(g) * cs, 0.), t3 = (step(vec3(0.), e) * vec3(cs, 5.5) - q) / (abs(e) + 1e-4) * sign(e); float t = min(t3.x, min(t3.y, t3.z)); vec3 y = q + e * t; float r1 = fract(h * 57.), r2 = fract(h * 113.);
          vec3 wall = mix(vec3(.62, .55, .46), mix(vec3(.45, .52, .58), vec3(.70, .68, .64), r2), r1), room = t3.y <= t ? (e.y > 0. ? vec3(.9) : vec3(.26, .19, .14)) : t3.z <= t ? wall * (y.y < cs.y * .34 && fract(y.x * .7 + r1) > .35 ? .35 : 1.) : wall * .75; room *= 1. - .10 * y.z; float bulb = t3.y <= t && e.y > 0. ? step(abs(y.x - cs.x * .5), cs.x * .22) * step(abs(y.z - 2.4), .5) : 0.; vec3 seen = room * lamp * (.55 + .45 * y.y / cs.y) + lamp * bulb * 3.; float blind = step(.62, r2) * step(1. - r1 * .55, fract(g.y) + .0); seen = mix(seen, lamp * wall * .7, blind); lamp = mix(lamp, seen * 1.5, close); if (k < 2.5) pane = mix(pane, room * day * .10 + env * (.10 + .6 * fr), close * .8); }
        o = mix(o, a * day * (k > 2.5 ? .35 : .62), side); m *= 1. - side; /* the reveal around a set-back window */
        glow = lamp * on * m * mix(1.3, 1.25, night); float lip = cover(g.x, wd.x, d.x) * (cover(g.y, wd.y, d.y) - cover(g.y + .10, wd.y, d.y)); o *= 1. - .45 * max(lip, 0.) * (1. - far) * (1. - side); o += sunCol * sh * ggx(N, v, rough) * .045 * (1. - m); o *= mix(.58, 1., smoothstep(-1., 9., f.y)); if (m > .05) o += sunCol * sh * ggx(N, v, k > 2.5 ? .16 : .24) * m * (.5 - .42 * night); float grime = texture(noise, vec2(f.x / 7., f.y / 60.)).g; o *= .90 + .2 * grime;
        glow += a * vec3(1., .66, .36) * night * .16 * exp(-max(f.y, 0.) / 9.);
      } else if (k < 5.5) { float s = texture(noise, w.xz / 11.).r; float fine = texture(noise, w.xz / 2.7).g; o = a * day * (.74 + .34 * s + .18 * fine) + sunCol * sh * ggx(N, v, rough) * .045; }
      else if (k < 6.5) o = a * day;
      else if (k > 9.5) { // cut open: floors, columns and dark rooms
        float y = fract(l3.y / 3.6), x = fract((l3.x + l3.z) / 6.5), slab = smoothstep(.20, .16, y), post = smoothstep(.10, .07, x), t = texture(noise, l3.xy / 5. + l3.z * .13).r, r = hash(floor(vec2((l3.x + l3.z) / 6.5, l3.y / 3.6))); vec3 room = mix(vec3(.045, .042, .04), vec3(.20, .17, .13), r * r) * (.4 + y * .5); bool top = abs(N.y) > .7 && abs(n.y) > .5; o = mix(room, a, max(slab, post)) * (.55 + .8 * t); if (top) o = a * (.45 + .8 * t); o *= day; }
      else if (k > 8.5) { float t1 = texture(noise, w.xz / 9. + w.y * .11).r, t2 = texture(noise, w.xz / 2.3 + w.y * .4).g, t3 = texture(noise, w.zx / .7 + w.y).b; N = normalize(N + vec3(t2 - .5, .35, t3 - .5) * 1.6); nl = max(dot(N, sunDir), 0.); day = around(N, w) + sunCol * nl * shadow(w, vec3(0., 1., 0.)); o = mix(a, vec3(.022, .020, .018), smoothstep(.38, .66, t1) * .8) * (.45 + 1.1 * t2) * day + vec3(2.4, .50, .06) * smoothstep(.70, .80, t3 * .5 + t1 * .5) * (.35 + night) * (.6 + .4 * sin(time * 1.7 + t2 * 40.)); }
#ifdef JET
      else if (k < 7.5) { // the jet: weathered satin paint; the nozzles are heat-stained metal
        if (dot(N, v) > 0.) N = -N; vec3 q, N0 = N; float metal = c.a < .1 ? 1. : 0.; vec3 pa = a; if (metal < .5) { a = airframe(a, l3, N, px_, q); N = normalize(mix(N, bump(N, w, q.z), 1. - smoothstep(.02, .07, px_))); } else { float n4 = texture(noise, vec2(atan(l3.y, abs(l3.x) - .5) * .9, l3.z * .25)).r; a = mix(vec3(.13, .12, .12), mix(vec3(.22, .14, .08), vec3(.11, .11, .15), n4), smoothstep(6.2, 7.5, l3.z)) * (.5 + n4); q = vec3(.42, 1., 0.); }
        nl = max(dot(N, sunDir), 0.); sh = nl > 0. ? shadow(w, N) : 0.; day = around(N, w) + sunCol * nl * sh; vec3 R = reflect(v, N); float fr = .03 + .20 * pos(1. - max(dot(N, -v), 0.), 5.), m = max(metal, q.y);
        o = a * day * (1. - m * .6) + mirror(R, inside > .5 && metal > .5 ? .72 : q.x, w) * mix(vec3(fr * .75), a * (inside > .5 ? .45 : 1.4) + (inside > .5 ? .01 : .06), m) + sunCol * sh * ggx(N, v, q.x) * mix(.07, .30, m) + a * night * .10; if (inside > .5 && metal < .5) o += room(reflect(v, N0), w, .16) * (.045 + .55 * pos(1. - max(dot(N0, -v), 0.), 5.)) * (1. - q.y); /* lacquer under the lamps */ o += vec3(1.6, .42, .08) * hot * metal * smoothstep(6.6, 7.55, l3.z) * .5; }
#endif
      else if (k < 7.5) { // paint under clear lacquer; dark colours are bare metal
        if (dot(N, v) > 0.) N = -N; nl = max(dot(N, sunDir), 0.); sh = nl > 0. ? shadow(w, N) : 0.; day = around(N, w) + sunCol * nl * sh; vec3 R = reflect(v, N); float fr = .04 + .96 * pos(1. - max(dot(N, -v), 0.), 5.), metal = smoothstep(.10, .02, max(a.r, max(a.g, a.b)));
        o = a * day * (1. - metal * .5) + mirror(R, mix(.10, .32, metal), w) * mix(min(fr, .4) * vec3(1., .9, .8), vec3(.07 + .4 * fr), metal) * .7 + sunCol * sh * (ggx(N, v, .22) * .10 + ggx(N, v, .5) * .06) + a * night * .10; }
      else { o = a * mix(2.2, 6., night); }
      col = vec4(clamp(air(o + glow, w), 0., 60.), 1.); }` }), { shadow: solidShadow });

export const treeMat = () => { const m = mat({ lit: true, uniforms: { reach: { value: 2400 } },
  vertexShader: TREE_V,
  fragmentShader: `in vec2 q; flat in vec3 c; flat in float s; in vec3 w; void main() { vec2 t = q * .17 + s * 7.; float n = texture(noise, t).r, px_ = fwidth(q.x), fine = 1. - smoothstep(.008, .035, px_), n2 = texture(noise, q * .55 + s * 3.).g, n3 = texture(noise, q * 1.7 + s * 5.).b, r = length(q) + (n - .5) * .75 + ((n2 - .5) * .30 + (n3 - .5) * .30) * fine; if (r > .86 || (fine > .5 && r > .58 && n3 < .36)) discard; /* up close: sprays of leaves with gaps between them */ vec3 V = normalize(cameraPosition - w), X = normalize(cross(vec3(0., 1., 0.), V) + 1e-4), Y = cross(V, X); vec3 N = normalize(X * q.x + Y * q.y + V * sqrt(max(.05, 1. - dot(q, q))) + (n - .5) * .7 + fine * (X * (n3 - .5) + Y * (n2 - .5) + vec3(0., 1., 0.) * (n3 + n2 - 1.)) * 1.5);
    float nl = clamp(dot(N, sunDir) * .75 + .25, 0., 1.), sh = shadow(w + V * 1.5, V), thru = pow(max(dot(-V, sunDir), 0.), 3.) * (1. - dot(q, q) * .6); vec3 a = pow(c, vec3(2.2)); a = mix(vec3(dot(a, vec3(.3, .55, .15))), a, .74) * (.75 + .7 * n); a *= .62 + .38 * smoothstep(-.9, .5, q.y); a *= mix(1., (.50 + .85 * n3) * (.70 + .55 * n2), fine); col = vec4(show(air(a * (around(N, w) + sunCol * sh * (nl * 1.05 + thru * vec3(.75, .62, .28) * smoothstep(0., .5, sunDir.y + .18)))  , w)), 1.); }` }); m.shadow = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: m.uniforms, vertexShader: COMMON + TREE_V, fragmentShader: COMMON + `in vec2 q; flat in float s; out vec4 col; void main() { if (length(q) + (texture(noise, q * .17 + s * 7.).r - .5) * .75 > .80) discard; col = vec4(1.); }` }); return m; };

export const lampMat = () => mat({ ...ADD, uniforms: { reach: { value: 6500 } },
  vertexShader: `in float kind; out vec3 c; out float core; void main() { vec4 p = modelMatrix * vec4(position, 1.), m = viewMatrix * p; float d = length(m.xyz), r = kind > 2.5 ? 30. : kind > 1.5 ? 40. : kind > .5 ? 34. : 25.; gl_Position = projectionMatrix * m; float s = r * px / d; gl_PointSize = clamp(s, 2., 220.); core = clamp(4. / gl_PointSize, .05, 1.); c = (kind > 2.5 ? vec3(1., .06, .03) * (.25 + 1.6 * pow(.5 + .5 * sin(time * 2.6 + position.x), 6.)) / max(night, .3) * .6 : kind > 1.5 ? vec3(1., .74, .46) : fract(position.x * .37) > .6 ? vec3(.82, .9, 1.) : vec3(1., .64, .32)) * night * exp(-d * haze * 1.4) * min(1., s * .5) * (kind > .5 ? 1. : .8); }`,
  fragmentShader: `in vec3 c; in float core; void main() { float r = length(gl_PointCoord - .5) * 2.; float g = pow(max(0., 1. - r), 2.2) * .17 + smoothstep(core, core * .3, r) * .9; if (g < .003) discard; col = vec4(lampOut(c * g), 1.); }` });

const RIDE = `float t = fract(go.y + time * go.x); vec3 at = mix(a, b, t);`;
export const carMat = () => mat({ ...ADD,
  vertexShader: `in vec3 b; in vec3 go; out vec3 c; void main() { vec3 a = position; ${RIDE} vec4 p = modelMatrix * vec4(at, 1.), m = viewMatrix * p; float d = length(m.xyz); gl_Position = projectionMatrix * m; bool toward = dot(b - a, cameraPosition - p.xyz) > 0.; gl_PointSize = clamp(9. * px / d, 1.6, 60.); c = (toward ? vec3(1., .93, .8) : vec3(1., .10, .05)) * exp(-d * haze * 1.4) * smoothstep(.2, .5, night + .12); }`,
  fragmentShader: `in vec3 c; void main() { float r = length(gl_PointCoord - .5) * 2.; col = vec4(lampOut(c * pow(max(0., 1. - r), 1.6)), 1.); }` });
export const autoMat = () => mat({ lit: true, side: THREE.DoubleSide, vertexShader: `in vec3 a, b, go; in vec3 nor; out vec3 c, w, n; void main() { ${RIDE} vec3 f = normalize(b - a), r = normalize(vec3(-f.z, 0., f.x)), u = cross(r, f); float h = fract(go.y * 57.3), big = step(.93, fract(go.y * 91.7)); vec3 q = position * mix(vec3(1.), vec3(1.25, 1.9, 2.4), big); vec4 p = modelMatrix * vec4(at + r * q.x + u * q.y + f * q.z, 1.); w = p.xyz; n = r * nor.x + u * nor.y + f * nor.z;
      vec3 paint = h < .35 ? vec3(.80) : h < .6 ? vec3(.035) : h < .8 ? vec3(.26, .28, .3) : h < .9 ? vec3(.42, .03, .025) : vec3(.04, .10, .28); c = position.y > .95 && abs(nor.y) < .9 && big < .5 ? vec3(.02, .025, .03) : paint; gl_Position = projectionMatrix * viewMatrix * p; }`,
  fragmentShader: `in vec3 c, w, n; void main() { vec3 N = normalize(n), v = normalize(w - cameraPosition); vec3 R = reflect(v, N); col = vec4(show(air(c * (around(N, w) + sunCol * max(dot(N, sunDir), 0.) * shadow(w, N)) + sky(vec3(R.x, abs(R.y), R.z)) * .06, w)), 1.); }` });

export const cloudMat = () => mat({ ...OVER, vertexShader: `in vec4 at; in float seed; out vec2 q; flat out float s; out vec3 w; out float fade; void main() { vec4 p = vec4(at.xyz, 1.); p.x = mod(p.x + time * 6. + 24000., 48000.) - 24000.; w = p.xyz; q = position.xy; s = seed; vec4 m = viewMatrix * p; float d = length(m.xyz); fade = smoothstep(.55, 1.7, d / at.w) * (1. - smoothstep(15000., 22000., d)); m.xy += position.xy * at.w * vec2(1., .62); gl_Position = projectionMatrix * m; }`,
  fragmentShader: `in vec2 q; flat in float s; in vec3 w; in float fade; void main() { float r = dot(q, q); if (r > 1.) discard; float n = texture(noise, q * .13 + s).r * .6 + texture(noise, q * .37 + s * 3.).g * .3 + texture(noise, q * 1.1 + s).b * .1; float a = smoothstep(.32, .78, n + (1. - r) * .55 - .28) * fade * (1. - r * r); vec3 c = amb * .95 + sunCol * (.40 + .35 * q.y + .25 * n) + hor * .12; col = vec4(show(air(c, w)), a * .8); }` });

// Reheat. Long burning streaks torn by noise, with the bright knots of a fast exhaust near the nozzle. layer 0 is the hot core, 1 the ragged outside.
const DYE = { value: new THREE.Vector3(1, 1, 1) }; export const dye = c => DYE.value.set(...c);
export const flameMat = layer => mat({ ...OVER, blendSrc: THREE.OneFactor, side: THREE.DoubleSide, uniforms: { power: { value: 0 }, layer: { value: layer }, dye: DYE }, vertexShader: `uniform float power, layer; out vec2 u; out vec3 n, v; void main() { u = uv; float d = uv.y, t = uv.x * 6.2832, len = (layer < .5 ? 4.6 : 11.) * (.16 + .84 * power), r = (layer < .5 ? .25 : .37) * mix(1., layer < .5 ? .25 : .5, pow(d, 1.3)) * (1. + (layer < .5 ? 0. : .5) * sin(min(d * 5., 1.57)) * power);
    float j = textureLod(noise, vec2(uv.x * 2., d * .8 - time * 2.6), 0.).r - .5; r *= 1. + j * d * 2.4 * layer; vec3 p = vec3(cos(t) * r, sin(t) * r + d * d * .12 * layer, d * len); vec4 m = modelViewMatrix * vec4(p, 1.); n = normalMatrix * vec3(cos(t), sin(t), .1); v = m.xyz; gl_Position = projectionMatrix * m; }`,
  fragmentShader: `in vec2 u; in vec3 n, v; uniform float power, layer; uniform vec3 dye; void main() { float d = u.y, f = abs(dot(normalize(n), normalize(v))), a = texture(noise, vec2(u.x * 2., d * .55 - time * 3.1)).r, b = texture(noise, vec2(u.x * 5. + .3, d * 1.7 - time * 5.3)).g, k = texture(noise, vec2(u.x * 9., d * 3.1 - time * 7.7)).b, tear = a * .5 + b * .32 + k * .18;
    if (layer < .5) { float knot = pow(.5 + .5 * cos(d * 6.2832 * 4.5), 3.) * exp(-d * 2.); vec3 c = mix(vec3(.45, .58, 1.), vec3(1., .55, .20), smoothstep(.05, .8, d)); col = vec4(c * pos(1. - d, 1.2) * f * (.9 + 3. * knot + .8 * (tear - .4)) * power * power * 5. * dye, .25 * f * power * pos(1. - d, 1.)); return; }
    float bite = smoothstep(d * .62 + .10, d * .62 + .34, tear + .10), grit = smoothstep(.30, .72, b * .6 + k * .4); vec3 c = mix(vec3(1., .62, .24), vec3(1., .20, .035), smoothstep(.0, .62, d + (1. - tear) * .3)); float k2 = bite * f * pos(1. - d, .5) * power; if (dye.x < .99 || dye.y < .99) c = dye * (.35 + .9 * c.g); col = vec4(c * k2 * (.5 + 2.2 * grit) * 2.6, k2 * .72); }` });
// a low ring of dust and pressure that runs out over the ground
export const ringWave = () => mat({ ...OVER, side: THREE.DoubleSide, uniforms: { power: { value: 0 } }, vertexShader: `out vec3 w; out float r; void main() { vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; r = length(position.xy); gl_Position = projectionMatrix * viewMatrix * p; }`, fragmentShader: `in vec3 w; in float r; uniform float power; void main() { float n = texture(noise, w.xz / 23.).r; float a = smoothstep(.55, .9, r) * smoothstep(1., .94, r) * power * (.35 + .8 * n); col = vec4(air(vec3(.62, .56, .47) * (amb + sunCol * .4), w), a * .7); }` });
// the canopy: tinted glass that mirrors the sky
export const canopyMat = () => mat({ ...OVER, lit: true, side: THREE.DoubleSide, vertexShader: `in vec4 nk; out vec3 w, n; void main() { vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; n = mat3(modelMatrix) * nk.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`, fragmentShader: `in vec3 w, n; void main() { vec3 N = normalize(n), v = normalize(w - cameraPosition); if (dot(N, v) > 0.) N = -N; float f = .06 + .8 * pos(1. - max(dot(N, -v), 0.), 4.); vec3 c = mirror(reflect(v, N), .06, w) * f + sunCol * ggx(N, v, .14) * .16; float a = clamp(.26 + f, 0., 1.); col = vec4((c + vec3(.020, .026, .022) * amb) / a, a); }` });
export const trailMat = () => mat({ ...OVER, side: THREE.DoubleSide, vertexShader: `in float a; out float o; void main() { o = a; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`, fragmentShader: `in float o; void main() { col = vec4(show(amb * 1.1 + sunCol * .7), o * .5); }` });
// flying pieces of wall, slab and frame: one small box each, all drawn in one go
export const chipMat = () => mat({ lit: true, vertexShader: `in vec4 at, spin; in vec4 tone; out vec3 w, n; flat out vec3 c; void main() { vec3 a = spin.xyz; float s = sin(spin.w), k = cos(spin.w); vec3 z = position * vec3(1., .35 + fract(tone.w * 7.) * .5, .4 + fract(tone.w * 13.) * .7) * at.w, m = normal; z = z * k + cross(a, z) * s + a * dot(a, z) * (1. - k); m = m * k + cross(a, m) * s + a * dot(a, m) * (1. - k); w = at.xyz + z; n = m; c = tone.rgb; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
  fragmentShader: `in vec3 w, n; flat in vec3 c; void main() { vec3 N = normalize(n); float t = texture(noise, w.xz / 1.7 + w.y * .4).g; col = vec4(air(pow(c, vec3(2.2)) * (.5 + t) * (around(N, w) + sunCol * max(dot(N, sunDir), 0.)), w), 1.); }` });
// anything made of light: shields, shock fronts, beams, the glow of coming home. Bright at the rim (soft > 0) or in the middle (soft < 0)
export const shellMat = (tone = [1, .5, .2], soft = 2) => mat({ ...ADD, side: THREE.DoubleSide, uniforms: { tone: { value: new THREE.Vector3(...tone) }, power: { value: 0 }, soft: { value: soft } }, vertexShader: `out vec3 n, v, l; void main() { vec4 m = modelViewMatrix * vec4(position, 1.); l = position; n = normalMatrix * normal; v = m.xyz; gl_Position = projectionMatrix * m; }`,
  fragmentShader: `in vec3 n, v, l; uniform vec3 tone; uniform float power, soft; void main() { float f = abs(dot(normalize(n), normalize(v))), k = soft > 0. ? pow(1. - f, soft) : pow(f, -soft), t = texture(noise, l.xy * .9 + l.z * .6 - time * .7).r; col = vec4(tone * k * power * (.55 + .9 * t), 1.); }` });
export const ringMat = () => mat({ ...OVER, side: THREE.DoubleSide, uniforms: { tone: { value: new THREE.Vector3(1, .3, .12) }, power: { value: 1 } }, vertexShader: `out vec3 n, v; void main() { float far = length((modelViewMatrix * vec4(0., 0., 0., 1.)).xyz); vec4 m = modelViewMatrix * vec4(position + normal * clamp(far * .0016 - .5, 0., 3.), 1.); n = normalMatrix * normal; v = m.xyz; gl_Position = projectionMatrix * m; }`, fragmentShader: `in vec3 n, v; uniform vec3 tone; uniform float power; void main() { float f = abs(dot(normalize(n), normalize(v))); col = vec4(show(tone * mix(1.15, .8, night) * (1. + 1.1 * pos(1. - f, 2.)) * (.8 + .2 * sin(time * 5.))), power); }` });

// a friendly outline: your own best run, flown again beside you
export const ghostMat = () => mat({ ...OVER, side: THREE.DoubleSide, vertexShader: `in vec4 nk; out vec3 n, v; void main() { vec4 m = modelViewMatrix * vec4(position, 1.); n = normalMatrix * nk.xyz; v = m.xyz; gl_Position = projectionMatrix * m; }`, fragmentShader: `in vec3 n, v; void main() { float f = 1. - abs(dot(normalize(n), normalize(v))); col = vec4(show(mix(vec3(.25, .75, 1.), vec3(.85, .97, 1.), f) * mix(1.1, .5, night)), (.22 + .55 * f) * smoothstep(12., 40., length(v))); }` });
export const screenMat = t => mat({ uniforms: { map: { value: t } }, vertexShader: `out vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader: `in vec2 u; uniform sampler2D map; void main() { col = vec4(pow(texture(map, u).rgb, vec3(2.2)) * mix(1.15, .5, night), 1.); }` });
// the sight: a horizon and a line for every five degrees, drawn where they truly are in the world outside
export const glassMat = () => mat({ ...OVER, uniforms: { up: { value: new THREE.Vector3(0, 1, 0) } }, vertexShader: `out vec3 p; out vec2 u; void main() { u = uv; vec4 m = modelViewMatrix * vec4(position, 1.); p = m.xyz; gl_Position = projectionMatrix * m; }`,
  fragmentShader: `in vec3 p; in vec2 u; uniform vec3 up; float line(float d, float w) { float f = max(fwidth(d), 1e-4); return 1. - smoothstep(w, w + f * 1.2, abs(d)); }
    void main() { vec3 d = normalize(p); vec2 a = d.xy / -d.z * 57.3, r = normalize(vec2(up.y, -up.x) + 1e-5); float e = asin(clamp(dot(d, up), -1., 1.)) * 57.3, x = abs(dot(a, r)), k = e / 5., n = floor(k + .5), y = (k - n) * 5., s = 0.; bool zero = abs(n) < .5;
      s = line(y, .045) * step(1.3, x) * step(x, zero ? 7. : 3.4) * (n < -.5 ? step(.45, fract(x * 1.6)) : 1.); if (!zero) s = max(s, line(x - 3.4, .045) * step(abs(y - sign(-n) * .3), .3)); float c = length(a + vec2(0., 0.)); s = max(s, line(c - .55, .05)); s = max(s, line(a.y, .045) * step(.55, abs(a.x)) * step(abs(a.x), 1.2)); vec2 q = abs(u - .5); float edge = smoothstep(.5, .42, max(q.x, q.y)); float rim = smoothstep(.485, .5, max(q.x, q.y));
      col = vec4(mix(vec3(.10, .16, .15), vec3(.12, 1.5, .42) * mix(1., .45, night), s * edge), max(max(.05, s * edge * .92), rim * .5)); }` });

export function makeNoise() { // tiling smooth noise, four independent channels
  const n = 256, d = new Uint8Array(n * n * 4); let s = 1234567; const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let c = 0; c < 4; c++) { const a = new Float32Array(n * n); let amp = 1, tot = 0;
    for (let g = 8; g <= 128; g *= 2) { const q = Float32Array.from({ length: g * g }, rnd), k = n / g; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / k, v = y / k, i = u | 0, j = v | 0, fx = u - i, fy = v - j, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), I = (i + 1) % g, J = (j + 1) % g; a[y * n + x] += amp * ((q[j * g + i] * (1 - sx) + q[j * g + I] * sx) * (1 - sy) + (q[J * g + i] * (1 - sx) + q[J * g + I] * sx) * sy); } tot += amp; amp *= .55; }
    for (let i = 0; i < n * n; i++) d[i * 4 + c] = Math.max(0, Math.min(255, ((a[i] / tot - .5) * 1.9 + .5) * 255)); }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

// Fire, smoke, dust and spray: soft lumps that turn as they grow. Heat makes them glow; as it goes, only the smoke is left.
export const puffMat = () => mat({ ...OVER, blendSrc: THREE.OneFactor, vertexShader: `in vec4 at, tone; in vec2 heat; out vec4 c; out vec3 w; out vec2 q, h, sun; void main() { w = at.xyz; c = tone; q = position.xy; h = heat; float a = heat.y * 40. + time * (.15 + .3 * fract(heat.y * 7.)), s = sin(a), k = cos(a); vec4 v = viewMatrix * vec4(at.xyz, 1.); float d = length(v.xyz); c.a *= smoothstep(at.w * .35 + 1., at.w * 1.1 + 5., d); vec3 L = mat3(viewMatrix) * sunDir; sun = mat2(k, -s, s, k) * L.xy; v.xy += mat2(k, s, -s, k) * position.xy * at.w * .5; v.xyz *= 1. - min(at.w * .4 / max(d, 1.), .5); /* nearer than it is, so walls do not cut it */ gl_Position = projectionMatrix * v; }`,
  fragmentShader: `in vec4 c; in vec3 w; in vec2 q, h, sun; void main() { float r = length(q); if (r > 1.) discard; vec2 o = vec2(h.y * 9.1, h.y * 5.7); float a = texture(noise, q * .10 + o).r, b = texture(noise, q * .26 + o * 1.7 + vec2(0., time * .03)).g, d = texture(noise, q * .70 + o * 2.3).b, n = a * .52 + b * .32 + d * .16, body = n * 1.25 + (1. - r) * .75 - .62, k = smoothstep(.0, .34, body) * smoothstep(1., .72, r) * c.a; if (k < .004) discard;
    float lit = .5 + .5 * dot(q, sun) + (n - .5) * 1.2; vec3 smoke = air(c.rgb * (amb * (.7 + .5 * n) + sunCol * max(lit, .05) * .75), w);
    float t = h.x * smoothstep(.02, .62, body + (d - .5) * .5) * (.35 + 1.3 * b); vec3 fire = vec3(1., .30, .045) * smoothstep(.10, .9, t) * 2.2 + vec3(1., .72, .25) * smoothstep(.6, 1.7, t) * 3.2 + vec3(1., .95, .8) * smoothstep(1.7, 3.6, t) * 9.; col = vec4(smoke * k * (1. - min(t, .9)) + fire * k, k); }` });

// The station up close. Scanned skins in a stack, light from a picture made beforehand; outside the sun is live, inside the lamps are in the picture.
export const stageMat = (hall, uniforms) => Object.assign(mat({ lit: true, defines: hall ? { HALL: 1 } : {}, uniforms,
  vertexShader: `in vec4 nrm, tint, kind; in vec2 spot; out vec3 w, n; out vec2 q, l; flat out vec4 c; flat out vec3 k; void main() { vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; n = mat3(modelMatrix) * nrm.xyz; q = uv / 1024.; l = spot; c = tint; k = vec3(kind.x, kind.y * .1, kind.z * .01); gl_Position = projectionMatrix * viewMatrix * p; }`,
  fragmentShader: `precision highp sampler2DArray; uniform sampler2DArray skinA, skinN; uniform sampler2D light, pool; uniform mat4 poolAt; uniform float dip, wet; in vec3 w, n; in vec2 q, l; flat in vec4 c; flat in vec3 k;
    void main() {
      if (w.y < dip) discard; vec3 g = normalize(n), v = normalize(w - cameraPosition), tint = pow(c.rgb, vec3(2.2)); if (k.y > 0.) { col = vec4(tint * k.y * 1.25, 1.); return; }
      vec3 a = min(pow(texture(skinA, vec3(q, k.x)).rgb, vec3(2.2)) * tint * 2., vec3(.86)), t = texture(skinN, vec3(q, k.x)).rgb; vec2 b = (t.rg * 2. - 1.) * 1.1; vec3 pu = dFdx(w), pv = dFdy(w); vec2 qu = dFdx(q), qv = dFdy(q); vec3 A = cross(pv, g), B = cross(g, pu), T = A * qu.x + B * qv.x, S = A * qu.y + B * qv.y; float m = inversesqrt(max(max(dot(T, T), dot(S, S)), 1e-20)); if (!gl_FrontFacing) { T = -T; S = -S; }
      vec3 N = normalize(g * sqrt(max(1. - dot(b, b), .05)) + T * m * b.x - S * m * b.y); float metal = c.a, rough = clamp(t.b * k.z, .06, 1.); vec3 R = reflect(v, N), F0 = mix(vec3(.04), a, metal); float nv = max(dot(N, -v), .03), f = pow(1. - nv, 5.); vec3 F = F0 + (max(vec3(1. - rough), F0) - F0) * f; F *= 1. / (1. + rough * rough * 1.2);
#ifdef HALL
      vec3 L = texture(light, l).rgb; L = L * L * 6.; float mean = dot(L, vec3(.33)), s = 1.; L *= clamp(1. + 1.1 * (N.y - g.y) + .5 * (N.z - g.z), .35, 1.7);
      if (g.y > .5) { vec3 j = (sun2 * vec4(w, 1.)).xyz; vec2 e = abs(j.xy - .5); if (max(e.x, e.y) < .49) { float z = 0., r = hash(gl_FragCoord.xy) * 6.283; for (int i = 0; i < 14; i++) { float h = (float(i) + .5) / 14., y = r + float(i) * 2.4; z += texture(shade2, vec3(j.xy + vec2(cos(y), sin(y)) * sqrt(h) * .085, j.z - .0002)); } s = mix(1., z / 14., smoothstep(.49, .40, max(e.x, e.y))); } }
      vec3 env = room(R, w, rough); if (wet > .5 && g.y > .9 && w.y < 26000.3) { vec4 p = poolAt * vec4(w, 1.); vec2 h = p.xy / p.w + b * vec2(.010, .022); float e = rough * 4.4, r = hash(gl_FragCoord.xy) * 6.283; vec2 o = exp2(e) * .9 / vec2(textureSize(pool, 0)); vec3 z = vec3(0.); for (int i = 0; i < 6; i++) { float y = r + float(i) * 2.4, d = sqrt((float(i) + .5) / 6.); z += min(textureLod(pool, clamp(h + vec2(cos(y), sin(y)) * d * o, .002, .998), e).rgb, vec3(5.)); } env = z / 6.; }
      float hid = clamp(mean * 2.2 + .12, 0., 1.); col = vec4(a * (1. - metal) * L * mix(.22, 1., s) * .92 + env * F * hid * mix(.6, 1., s), 1.);
#else
      float o = texture(light, l).r; o = min(o * o * 1.4, 1.); float nl = max(dot(N, sunDir), 0.), sh = nl > 0. ? shadow(w, g) * smoothstep(0., .12, dot(g, sunDir)) : 0.; vec3 glow = vec3(.20, .36, .62) * sunCol.g * (1. - night) * (.5 - .5 * N.y) * .30; // light from the Earth below
      vec3 day = (around(N, w) * .55 + glow) * o; col = vec4(a * .72 * (1. - metal) * (day + sunCol * nl * sh) + F * (sky(vec3(R.x, R.y, R.z)) + glow * 1.6) * o + sunCol * sh * ggx(N, v, max(rough, .14)) * F * 3.1, 1.);
#endif
      col.rgb = clamp(col.rgb, 0., 40.); if (any(isnan(col.rgb))) col.rgb = vec3(0.); }` }), { shadow: solidShadow });
