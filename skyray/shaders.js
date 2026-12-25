// All GLSL for Skyray. Every material shares the uniforms declared in COMMON.

export const COMMON = /* glsl */`
precision highp float;
precision highp sampler3D;
uniform float uTime, uSkyMix, uAurora, uFog, uMist, uFlash, uGlow, uNight, uUnder;
uniform vec4 uRay;               // your ray: xyz
uniform vec3 uWaterTop, uWaterLow, uCam, uSun, uSunCol, uAmbTop, uAmbLow, uGlowCol;
uniform sampler2D tSkyA, tSkyB, tAurora, tNoise, tRock;

// The sky is baked into a panorama that covers the 200 degrees ahead, with more rows near the horizon.
vec2 skyUV(vec3 d) {
  float az = atan(d.x, -d.z), el = asin(clamp(d.y, -1., 1.));
  return vec2(az / 3.5 + .5, pow(clamp((el + .06) / 1.46, 0., 1.), .6));
}
vec4 air(vec3 d, float lod) {
  vec2 u = skyUV(d);
  vec4 c = mix(textureLod(tSkyA, u, lod), textureLod(tSkyB, u, lod), uSkyMix);
  if (uAurora > .001) c.rgb += textureLod(tAurora, u, 0.).rgb * uAurora * (.45 + .55 * c.a);
  c.rgb += uFlash * vec3(.55, .65, 1.) * (.25 + .5 * smoothstep(.5, .0, d.y)) ;
  return c;
}
// Below the surface the 'sky' is lit water. Alpha 0 hides the stars and the sun's disc.
vec3 water(vec3 d) {
  vec3 l = normalize(uSun + vec3(0., .9, 0.)); float m = max(dot(d, l), 0.);
  return mix(uWaterLow, uWaterTop, smoothstep(-.55, .95, d.y)) + uWaterTop * (pow(m, 4.) * .5 + pow(m, 24.) * .9);
}
vec4 sky(vec3 d, float lod) { return uUnder > .5 ? vec4(water(d), 0.) : air(d, lod); }
float caustic(vec2 p) { vec2 c = p * .0625 + .05 * texture(tNoise, p * .015625).xz; return min(texture(tNoise, c + uTime * vec2(.011, .006)).y, texture(tNoise, c * vec2(-1., 1.) + .37 + uTime * vec2(.008, -.009)).y); }
// Light on anything under water
vec3 sunken(vec3 alb, vec3 n, vec3 p, float ao) {
  float dep = exp(min(p.y, 0.) * .028), up = n.y * .5 + .5, ca = caustic(p.xz + p.y * .35);
  vec3 day = mix(uWaterTop, vec3(dot(uWaterTop, vec3(.3, .5, .2))) * vec3(1.25, 1., .85), .55);   // keep some white light, so reds survive
  vec3 c = alb * ao * (mix(uWaterLow * 1.6, day * 2.1, up * up) * (.45 + .55 * dep) + day * ca * ca * 5.5 * dep * smoothstep(-.25, .7, n.y));
  vec3 r = p - uRay.xyz; return c + alb * uGlowCol * (.5 + 1.4 * uNight + uGlow) * 9. / (14. + dot(r, r));
}
// Air between the eye and a point takes the colour of the sky behind it.
vec3 haze(vec3 c, vec3 p) {
  vec3 v = p - uCam; float d = length(v); v /= d;
  if (uUnder > .5) return mix(water(v), c * exp(-d * vec3(.020, .004, .002)), exp(-pow(d * .0165, 1.25)));
  float f = 1. - exp(-pow(d * uFog, 1.35));
  f = max(f, uMist * (1. - exp(-d * .004)) * exp(-max(p.y, 0.) * .045));
  vec3 a = sky(normalize(vec3(v.x, max(v.y, .012), v.z)), 4.5).rgb;
  return mix(c, a, clamp(f, 0., 1.));
}
`;

export const WAVES = /* glsl */`
uniform vec4 uWave[5];           // kx, kz, amplitude, phase
vec3 swell(vec2 p, float fade, out vec3 n) {
  vec3 o = vec3(0.); vec2 g = vec2(0.);
  for (int i = 0; i < 5; i++) {
    vec4 w = uWave[i]; float a = w.z * fade, t = dot(w.xy, p) + w.w, k = length(w.xy);
    float s = sin(t), c = cos(t);
    o.y += a * s; o.xz -= w.xy / k * a * c * -.75;
    g += w.xy * a * c;
  }
  n = vec3(-g.x, 1., -g.y);
  return o;
}
`;

const FS = /* glsl */`
in vec2 vUv; out vec4 o;
`;
export const QUAD = /* glsl */`
out vec2 vUv;
void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }
`;

const HASH = /* glsl */`
vec2 h22(vec2 p) { vec3 a = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); a += dot(a, a.yzx + 33.33); return fract((a.xx + a.yz) * a.zy); }
float h12(vec2 p) { vec3 a = fract(vec3(p.xyx) * .1031); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y) * a.z); }
`;

// Tiling noise: R soft fbm, G cell borders (foam, caustics), B ridges, A fine grain
export const NOISE = /* glsl */`
precision highp float;` + FS + HASH + /* glsl */`
float vn(vec2 p, float s) { vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.-15.)+10.);
  #define H(a) h12(mod(i + a, s) + s * 7.)
  return mix(mix(H(vec2(0,0)), H(vec2(1,0)), f.x), mix(H(vec2(0,1)), H(vec2(1,1)), f.x), f.y); }
float cell(vec2 p, float s) { vec2 i = floor(p), f = fract(p); float a = 9., b = 9.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y); vec2 q = g + h22(mod(i + g, s) + s * 3.) - f; float d = dot(q, q); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
  return sqrt(b) - sqrt(a); }
void main() {
  float f = 0., r = 0., a = .5, s = 6.;
  for (int i = 0; i < 6; i++) { float n = vn(vUv * s, s); f += a * n; r += a * (1. - abs(n * 2. - 1.)); a *= .5; s *= 2.; }
  vec2 w = vUv + .02 * vec2(vn(vUv * 8., 8.), vn(vUv * 8. + 4., 8.));
  float c = 1. - smoothstep(0., .32, cell(w * 9., 9.)), c2 = 1. - smoothstep(0., .4, cell(w * 23., 23.));
  o = vec4(f, max(c, c2 * .7), r, vn(vUv * 256., 256.) * .6 + vn(vUv * 128., 128.) * .4);
}`;

// Rock relief: XY slope, Z height, W cracks
export const ROCKTEX = /* glsl */`
precision highp float; uniform sampler2D tNoise;` + FS + /* glsl */`
float H(vec2 u) {
  vec2 w = u + .035 * (textureLod(tNoise, u * 2., 0.).xz - .5);
  float r = textureLod(tNoise, w, 0.).z, f = textureLod(tNoise, w * 3., 0.).x, k = textureLod(tNoise, w * vec2(1., 2.), 0.).y;
  return r * .62 + f * .62 - k * .05 + textureLod(tNoise, w * 2., 0.).w * .05;
}
void main() {
  float e = 1. / 1024., h = H(vUv);
  vec2 g = vec2(H(vUv + vec2(e, 0.)) - H(vUv - vec2(e, 0.)), H(vUv + vec2(0., e)) - H(vUv - vec2(0., e)));
  o = vec4(clamp(g * 7. + .5, 0., 1.), clamp(h, 0., 1.), smoothstep(.35, .75, textureLod(tNoise, vUv * 2. + .3, 0.).x));
}`;

// Ripples: slopes of 60 small waves that tile exactly
export const RIPPLE = /* glsl */`
precision highp float;` + FS + HASH + /* glsl */`
void main() {
  vec2 g = vec2(0.); float h = 0.;
  for (int i = 0; i < 60; i++) {
    vec2 r = h22(vec2(float(i), 4.7)); float m = 2. + 20. * r.x * r.x, a = (r.y - .5) * 3.4 + .7;
    vec2 k = floor(m * vec2(cos(a), sin(a)) + .5); float l = max(length(k), 1.), A = 1. / pow(l, 1.25);
    float t = 6.2831853 * (dot(k, vUv) + h12(vec2(float(i), 9.)));
    float s = sin(t); float e = exp(1.4 * (s - 1.));   // sharpened crests
    h += A * e; g += A * e * 1.4 * cos(t) * k;
  }
  o = vec4(clamp(g * .062 + .5, 0., 1.), clamp(h * .22, 0., 1.), 1.);
}`;

// Sky bake: colour gradient, sun glow and ray-marched cloud. Alpha keeps how much sun and starlight passes.
export const SKYBAKE = /* glsl */`
precision highp float; precision highp sampler3D;
uniform sampler3D tVol; uniform vec3 uZen, uMid, uHor, uSunD, uGlowC, uCLight, uCShade; uniform vec4 uCloud; // cover, density, low, high
uniform float uHaze, uWind;` + FS + HASH + /* glsl */`
float dens(vec3 p, bool fine) {
  float h = (p.y - uCloud.z) / (uCloud.w - uCloud.z); if (h < 0. || h > 1.) return 0.;
  float cov = texture(tVol, vec3(p.xz / 19000., .37)).r * .75 + texture(tVol, vec3(p.xz / 7300., .81)).r * .35;
  float b = texture(tVol, p / 5200.).r;
  float shape = smoothstep(0., .12, h) * smoothstep(1., .35, h);
  float d = (b * .65 + cov * .6) * shape - (1. - uCloud.x);
  if (d <= 0.) return 0.;
  if (fine) d -= (texture(tVol, p / 1150.).g * .17 + texture(tVol, p / 370.).g * .075) * (1. - .4 * h);
  return clamp(d * 4., 0., 1.) * uCloud.y;
}
float hg(float c, float g) { return (1. - g*g) / pow(1. + g*g - 2.*g*c, 1.5) * .0796; }
void main() {
  float az = (vUv.x - .5) * 3.5, el = pow(vUv.y, 1. / .6) * 1.46 - .06;
  vec3 d = vec3(sin(az) * cos(el), sin(el), -cos(az) * cos(el));
  float up = max(d.y, 0.), mu = dot(d, uSunD);
  vec3 c = mix(uHor, uMid, 1. - exp(-up * 7.)); c = mix(c, uZen, 1. - exp(-up * 2.1));
  float near = exp(-up * 3.);
  c += uGlowC * (pow(max(mu, 0.), 5.) * .22 * near + pow(max(mu, 0.), 40.) * .45 + pow(max(mu, 0.), 400.) * 1.6);
  vec3 skyc = c; float T = 1.; vec3 L = vec3(0.);
  if (d.y > .004) {
    float a = uCloud.z / d.y, b = min(uCloud.w / d.y, a + 14000.); const int N = 88;
    float st = (b - a) / float(N), t = a + st * h12(gl_FragCoord.xy) , far = 0., fw = 0.;
    float ph = mix(hg(mu, .72), hg(mu, -.2), .45) * 5. + .25;
    for (int i = 0; i < N; i++) {
      vec3 p = d * t + vec3(uWind, 0., uWind * .4); float q = dens(p, true);
      if (q > .001) {
        float s = 0., ls = 70.;
        for (int j = 0; j < 5; j++) { p += uSunD * ls; s += dens(p, j < 2) * ls; ls *= 1.7; }
        float h = clamp((d.y * t - uCloud.z) / (uCloud.w - uCloud.z), 0., 1.);
        float be = exp(-s * .011) + .28 * exp(-s * .0025);
        vec3 e = uCLight * be * ph * (1. - .75 * exp(-q * 5.)) + uCShade * (.45 + .75 * h);
        float k = exp(-q * st * .013); L += T * (1. - k) * e; far += T * (1. - k) * t; fw += T * (1. - k); T *= k;
        if (T < .01) break;
      }
      t += st;
    }
    float dist = far / max(fw, .001);
    float f = exp(-dist * uHaze) ;               // distant cloud melts into the horizon
    c = mix(skyc, skyc * T + L, f); T = mix(1., T, f);
  }
  o = vec4(min(c, vec3(30.)), T);
}`;

// Aurora: redrawn each frame into a tiny panorama, then read by the sky, the sea and the haze
export const AURORA = /* glsl */`
precision highp float; uniform sampler2D tNoise; uniform float uTime;` + FS + /* glsl */`
void main() {
  float az = (vUv.x - .5) * 3.5, el = pow(vUv.y, 1. / .6) * 1.46 - .06; vec3 c = vec3(0.);
  if (el > .03) {
    vec3 d = vec3(sin(az) * cos(el), sin(el), -cos(az) * cos(el));
    for (int i = 0; i < 30; i++) {
      float h = float(i) / 30.; vec2 p = d.xz / (d.y + .12) * (1. + h * 1.05);
      vec2 w = textureLod(tNoise, p * .045 + uTime * .0016, 0.).xz - .5;
      vec2 q = p * vec2(.10, .035) + w * .30;
      float n = textureLod(tNoise, q + vec2(uTime * .0011, 0.), 0.).x;
      float b = pow(max(1. - abs(n - .5) * 15., 0.), 2.2);
      b *= .35 + 1.1 * textureLod(tNoise, vec2(p.x * .32 + w.x * 2., uTime * .008), 1.).x;
      float e = smoothstep(0., .06, h) * exp(-h * 3.4);
      c += b * e * mix(vec3(.08, 1., .48), vec3(.55, .16, 1.), smoothstep(.12, .75, h));
    }
    c *= .62 * smoothstep(.02, .16, el);
  }
  o = vec4(c, 1.);
}`;

export const DOME_V = /* glsl */`
uniform vec3 uRight, uUp, uFwd; uniform vec2 uTan; out vec3 vDir;
void main() { vDir = uFwd + uRight * position.x * uTan.x + uUp * position.y * uTan.y; gl_Position = vec4(position.xy, 1., 1.); }`;
export const DOME_F = COMMON + HASH + /* glsl */`
uniform float uDisc; in vec3 vDir; out vec4 o;
void main() {
  vec3 d = normalize(vDir); vec4 s = sky(d, 0.); vec3 c = s.rgb;
  // Fine noise sharpens cloud edges that the panorama is too coarse to hold
  vec2 u = skyUV(d); float g = texture(tNoise, u * vec2(14., 8.)).x - .48;
  c *= 1. + g * .30 * (1. - uUnder) * smoothstep(1., .55, s.a) * (1. - uNight * .5);
  float mu = dot(d, uSun);
  float disc = smoothstep(uDisc, uDisc + .00006, mu);
  if (uNight > .5) {                             // moon with seas, and stars
    vec3 q = (d - uSun * mu) / sqrt(1. - uDisc * uDisc);
    disc *= .55 + .6 * texture(tNoise, q.xy * .16 + .3).x;
  }
  c += uSunCol * disc * mix(9., 1.5, uNight) * s.a * s.a;
  if (uNight > .01) {
    vec2 sp = vec2(atan(d.x, -d.z), asin(d.y)) * 130.; vec2 id = floor(sp), f = fract(sp) - .5; vec2 r = h22(id);
    float m = step(.86, h12(id + 3.)); f -= (r - .5) * .7;
    float tw = .7 + .3 * sin(uTime * (1. + 3. * r.x) + r.y * 40.);
    c += m * tw * uNight * s.a * pow(r.y, 6.) * 5. * exp(-dot(f, f) * 90.) * smoothstep(0., .2, d.y) * mix(vec3(.7, .82, 1.), vec3(1., .86, .7), r.x);
  }
  o = vec4(c, 1.);
}`;

export const SEA_V = COMMON + WAVES + /* glsl */`
uniform mat4 uMirrorM; uniform vec2 uSeaPos; out vec3 vP, vN; out vec4 vM; out float vH;
void main() {
  vec2 p = position.xz + uSeaPos; float r = length(position.xz);
  vec3 n; vec3 w = swell(p, 1. - smoothstep(250., 1800., r), n);
  vP = vec3(p.x, 0., p.y) + w; vN = n; vH = w.y;
  vM = uMirrorM * vec4(vP.x, vP.y * .25, vP.z, 1.);
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}`;
export const SEA_F = COMMON + /* glsl */`
uniform sampler2D tRipple, tMirror; uniform vec3 uDeep, uScatter; uniform float uChop, uFoam, uSwell, uSkim;
in vec3 vP, vN; in vec4 vM; in float vH; out vec4 o;
void main() {
  vec3 v = uCam - vP; float d = length(v); v /= d;
  vec2 p = vP.xz; float t = uTime;
  vec2 a = texture(tRipple, p / 32. + vec2(.021, .034) * t).xy - .5;
  vec2 b = texture(tRipple, p.yx / 12.8 + vec2(-.05, .037) * t).yx - .5;
  vec2 c = texture(tRipple, p / 128. + vec2(-.004, .011) * t).xy - .5;
  vec2 s = (a * 1.0 + b * .75 * exp(-d * .006) + c * 1.4) * uChop;
  vec3 n = normalize(vec3(vN.x - s.x, 1., vN.z - s.y));
  if (uUnder > .5) {                             // the surface from below: a bright window straight up, a mirror beyond it
    vec3 m = normalize(vec3(-n.x * 1.3, -1., -n.z * 1.3)), i = -v, q = refract(i, m, 1.33); vec3 c = water(reflect(i, m)) * 1.15;
    if (dot(q, q) > 0.) { float k = pow(1.00001 - max(dot(q, -m), 0.), 4.); c = mix(air(normalize(vec3(q.x, max(q.y, .03), q.z)), 1.5).rgb * (.55 + .3 * uNight) + uWaterTop * .3 + uSunCol * pow(max(dot(q, uSun), 0.), 260.) * 3., c, k); }
    o = vec4(haze(c + uWaterTop * .16 * smoothstep(.3, 1., texture(tNoise, p / 12.8 + s * .1).y), vP), 1.); return;
  }
  // Far waves blur into a rough surface: flatten the normal and widen the highlight instead of letting it shimmer
  float flat_ = smoothstep(60., 1500., d); n = normalize(mix(n, vec3(0., 1., 0.), flat_ * .62));
  float nv = max(dot(n, v), .02), F = .02 + .98 * pow(1.00001 - nv, 5.) * (1. - .35 * flat_);
  vec3 r = reflect(-v, n); r.y = abs(r.y) + .015; r = normalize(r);
  vec3 refl = sky(r, 1.2 + 2.5 * flat_).rgb;
  vec2 mu = vM.xy / vM.w + n.xz * vec2(.11, .16) * (1. - .5 * flat_);
  vec4 m = texture(tMirror, clamp(mu, .002, .998)); refl = mix(refl, m.rgb, m.a * .94);
  // Light through the water: bright in thin crests, brightest looking toward the sun
  float back = pow(max(dot(-v, normalize(vec3(uSun.x, .05, uSun.z))), 0.), 3.);
  float crest = clamp(vH / (uSwell * 2.2 + .4) + .35 + (s.x + s.y) * .25, 0., 1.6);
  vec3 body = uDeep + uScatter * (crest * crest * (.25 + .9 * back) + .18 * (1. - nv));
  vec3 col = mix(body, refl, F);
  // Glitter
  vec3 hv = normalize(v + uSun); float nh = max(dot(n, hv), 0.), g = mix(900., 90., flat_);
  float sp = pow(nh, g) * g * .02 + pow(nh, g * .12) * .018;
  col += uSunCol * sp * mix(1., .30, uNight) * min(F * 9., 1.) * (.6 + .8 * a.x);
  // Foam on crests, with streaks blown downwind
  float ft = texture(tNoise, p / 25.6 + s * .03).y * .65 + texture(tNoise, p / 8. + vec2(t * .01, 0.)).y * .5;
  float br = texture(tNoise, p / 64. + .4).x; ft *= smoothstep(.34, .66, br + .12 * uFoam);
  float fo = smoothstep(1.0, 1.75, crest * uFoam * 1.05 + ft * .72) * (.3 + .7 * ft);
  fo += uFoam * .22 * smoothstep(.62, .9, texture(tNoise, p / vec2(18., 128.) + s * .02).x + .25 * ft) * (1. - flat_);
  col = mix(col, (uAmbTop * 1.1 + uSunCol * .16) * .85, clamp(fo, 0., .9));
  // The ray's light, and glowing plankton it stirs up at night
  vec2 q = p - uRay.xz; float rd = dot(q, q) + uRay.y * uRay.y * 1.6;
  col += uGlowCol * uGlow * (1. - F * .6) * 2.2 / (6. + rd) * (.7 + .8 * ft);
  float trail = exp(-abs(q.x) * .22) * smoothstep(-6., 4., q.y) * exp(-max(q.y, 0.) * .02);
  float pl = texture(tNoise, p / 8. + s * .08).y * smoothstep(.36, .62, texture(tNoise, p / 32. + s * .05).x) * 1.5;
  col += uGlowCol * uNight * (trail * uSkim * 1.6 + smoothstep(.55, 1.2, crest) * .55) * pl * pl * .7;
  o = vec4(haze(col, vP), 1.);
}`;

const ROCK_COMMON = /* glsl */`
attribute vec2 aInfo;  // ambient shade, relief
attribute vec4 iInfo;  // biome, seed, fade-in, unused
uniform float uMirror;
out vec3 vP, vN, vL; out vec2 vA; flat out vec4 vI;
void main() {
  vec4 w = instanceMatrix * vec4(position, 1.); vI = iInfo;
  vN = mat3(instanceMatrix) * normal; vL = position; vA = aInfo;
  LEAFMOVE
  if (uMirror > .5) w.y = max(w.y, .05);       // nothing under the surface shows up in the reflection
  vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
}`;
export const ROCK_V = COMMON + ROCK_COMMON.replace('LEAFMOVE', '');
export const LEAF_V = COMMON + ROCK_COMMON.replace('LEAFMOVE', /* glsl */`
  float sway = sin(uTime * 1.7 + w.x * .3 + w.z * .23) * .12; w.xz += sway * aInfo.y;`);

export const ROCK_F = COMMON + /* glsl */`
uniform float uMirror, uWet; in vec3 vP, vN, vL; in vec2 vA; flat in vec4 vI; out vec4 o;
vec4 tri(vec3 p, vec3 w, out vec3 g) {
  vec4 x = texture(tRock, p.zy), y = texture(tRock, p.xz), z = texture(tRock, p.xy);
  g = vec3(0., x.y - .5, x.x - .5) * w.x + vec3(y.x - .5, 0., y.y - .5) * w.y + vec3(z.x - .5, z.y - .5, 0.) * w.z;
  return x * w.x + y * w.y + z * w.z;
}
void main() {
  vec3 N = normalize(vN), v = uCam - vP; float d = length(v); v /= d;
  vec3 w = pow(abs(N), vec3(4.)); w /= w.x + w.y + w.z;
  vec3 q = vL + vI.y * 37., g, g2 = vec3(0.); vec4 t = tri(q * vec3(.045, .03, .045), w, g); float h2 = .5;
  if (uMirror < .5 && d < 260.) { vec4 t2 = tri(q * .19, w, g2); float k = smoothstep(260., 60., d); g2 *= k; h2 = mix(.5, t2.z, k); }
  vec3 n = normalize(N - (g * 1.5 + g2 * 1.1));
  float hgt = t.z * .7 + h2 * .3, bio = vI.x, streak = texture(tNoise, vec2((q.x + q.z) * .021, q.y * .0035)).x;
  float cav = smoothstep(.15, .75, hgt) * (1. - .45 * t.w);
  vec3 alb; float wet = smoothstep(5.5, .8, vP.y - t.z * 3.), gloss = wet * .8, ice = 0.;
  if (bio < .5 || bio > 2.5) {                                                    // limestone
    vec3 base = bio > 2.5 ? vec3(.62, .56, .50) : vec3(.50, .43, .36);
    alb = mix(base * .42, base, smoothstep(.36, .62, streak * .75 + hgt * .3)) * (.55 + .7 * cav);
    alb = mix(alb, vec3(.40, .24, .13), .5 * smoothstep(.52, .7, texture(tNoise, q.xy * .011 + q.z * .007).x));
    float moss = smoothstep(.32, .62, n.y + hgt * .35 - .12) + .5 * smoothstep(.55, .68, streak) * smoothstep(.1, .4, N.y + .3);
    alb = mix(alb, mix(vec3(.05, .10, .025), vec3(.13, .20, .05), h2), clamp(moss, 0., 1.));
  } else if (bio < 1.5) {                                                         // wet basalt
    alb = vec3(.075, .08, .09) * (.5 + cav) ; alb = mix(alb, vec3(.05, .075, .05), smoothstep(.5, .8, n.y));
    gloss = max(gloss, .55);
  } else {                                                                         // glacier ice
    ice = 1.; float band = smoothstep(.45, .6, texture(tNoise, vec2(q.y * .02 + q.x * .004, .3)).x);
    alb = mix(vec3(.34, .50, .60), vec3(.90, .94, .96), smoothstep(.05, .5, n.y + hgt * .6 - .15)) * (.35 + .8 * cav);
    alb = mix(alb, vec3(.10, .34, .48), .55 * band * (1. - smoothstep(.2, .6, n.y))); gloss = .5; wet = 0.;
  }
  if (uUnder > .5) {                             // drowned rock grows crusts of sponge and coral
    float cr = texture(tNoise, q.xy * .06 + q.z * .05).x, c2 = texture(tNoise, q.zy * .11 + .4).x; vec3 k = mix(vec3(.55, .16, .20), vec3(.80, .45, .14), smoothstep(.45, .55, c2));
    alb = mix(alb * .8 + .03, k * (.4 + h2), smoothstep(.54, .62, cr) * .75 * (1. - ice)); o = vec4(haze(sunken(alb, n, vP, vA.x) + ice * uWaterTop * .25 * t.w, vP), 1.); return;
  }
  alb *= mix(1., .45, wet);
  float ao = vA.x * (.45 + .55 * cav), nl = dot(n, uSun), dif = clamp(nl, 0., 1.) * smoothstep(-.25, .25, dot(N, uSun));
  vec3 col = alb * (uSunCol * dif * (.35 + .65 * vA.x) + mix(uAmbLow, uAmbTop, n.y * .5 + .5) * ao);
  // Warm light bounced off the sea, with moving caustics
  float low = exp(-max(vP.y, 0.) * .11) * clamp(.55 - n.y * .5, 0., 1.);
  vec2 cu = vec2(vP.x + vP.z, vP.y * 1.3 + vP.x * .3) * .046875 + .05 * texture(tNoise, vP.zy * .015625).xz;
  float ca = min(texture(tNoise, cu + uTime * vec2(.010, .006), .8).y, texture(tNoise, cu * vec2(-1., 1.) + .37 + uTime * vec2(.008, -.007), .8).y);
  col += alb * uSunCol * low * (.16 + .42 * ca) * (1. - uNight * .4);
  if (ice > .5) {
    float thin = pow(1.00001 - abs(dot(N, v)), 2.), back = pow(max(dot(-v, uSun), 0.), 2.);
    col += vec3(.05, .42, .60) * (uAmbTop + uSunCol * .3) * (.05 + thin * .55 + back * .35) * (.25 + 1.1 * t.w * cav);
    col += uGlowCol * .10 * exp(-max(vP.y, 0.) * .2);
  }
  col += alb * uFlash * vec3(3., 3.6, 5.) * clamp(n.y * .5 + .6, 0., 1.);
  if (uMirror < .5) {
    float fr = pow(1.00001 - max(dot(n, v), 0.), 4.);
    col += sky(reflect(-v, n), 4.).rgb * (.03 + .55 * fr) * gloss * ao;
    vec3 hv = normalize(v + uSun); float sh = pow(max(dot(n, hv), 0.), 60.); col += uSunCol * sh * gloss * .5 * step(0., nl);
    vec3 rl = vP - vec3(uRay.x, uRay.y, uRay.z); col += alb * uGlowCol * uGlow * 26. / (12. + dot(rl, rl)) * clamp(dot(n, -normalize(rl)) * .6 + .5, 0., 1.);
  }
  o = vec4(haze(col, vP), 1.);
}`.replace('uMirror, uWet;', 'uMirror;');

export const LEAF_F = COMMON + /* glsl */`
in vec3 vP, vN, vL; in vec2 vA; flat in vec4 vI; out vec4 o;
void main() {
  vec3 N = normalize(vN), v = uCam - vP; float d = length(v); v /= d;
  vec3 q = vL * .16; vec3 w = abs(N); w /= w.x + w.y + w.z;
  vec4 a = texture(tNoise, q.zy) * w.x + texture(tNoise, q.xz) * w.y + texture(tNoise, q.xy) * w.z;
  vec4 b = texture(tNoise, q.xz * 2.7 + q.y * 1.9);
  vec4 e = texture(tNoise, vL.xy * .55 + vL.z * .43);
  if (d < 170. && e.x + b.w * .22 < mix(.40, .80, smoothstep(.75, .1, dot(N, v))) * smoothstep(170., 110., d)) discard;   // ragged leafy outline
  vec3 n = normalize(N + (vec3(a.x, b.x, a.z) - vec3(.5, .4, .55)) * 1.9);
  float l = smoothstep(.30, .72, b.x * .5 + e.x * .5), tint = fract(vA.y * 7.31 + vI.y);
  vec3 alb = mix(vec3(.025, .055, .014), vec3(.12, .19, .035), l); alb = mix(alb, alb * vec3(1.7, 1.15, .6), tint * .6);
  if (vI.x > 2.5) alb = mix(alb * .8, mix(vec3(.40, .09, .20), vec3(.90, .42, .60), l), step(.38, tint));     // blossom
  float nl = clamp(dot(n, uSun) * .75 + .25, 0., 1.), thru = pow(max(dot(-v, uSun), 0.), 3.) * (.35 + l);
  vec3 col = alb * (uSunCol * (nl * vA.x + thru * .30 * vec3(1., 1., .5)) + mix(uAmbLow, uAmbTop, n.y * .5 + .5) * (.25 + .75 * vA.x * l));
  col += alb * uFlash * 3.;
  o = vec4(haze(col, vP), 1.);
}`;

// Foam washing round the foot of each rock
export const RING_V = COMMON + WAVES + /* glsl */`
attribute float aEdge; attribute vec4 iInfo; out vec3 vP; out float vE;
void main() { vec4 w = instanceMatrix * vec4(position, 1.); vec3 n; w.xyz += swell(w.xz, 1., n) * vec3(.5, 1., .5); w.y += .12; vE = aEdge; vP = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w; gl_Position.z -= .0006 * gl_Position.w; }`;
export const RING_F = COMMON + /* glsl */`
in vec3 vP; in float vE; out vec4 o;
void main() {
  float n = texture(tNoise, vP.xz * .0546875 + uTime * .006).y, m = texture(tNoise, vP.zx * .15625 - uTime * .01).y, k = texture(tNoise, vP.xz * .01171875).x;
  float wash = .55 + .35 * sin(uTime * .9 + k * 22. - vE * 5.);
  float e = 1. - vE, a = smoothstep(1.12 - e * .85, 1.5 - e * .80, n * .62 + m * .34 + k * .5 + wash * .4 * e) * smoothstep(1., .7, vE);
  vec3 c = (uAmbTop * 1.1 + uSunCol * .22) * .85 + uGlowCol * uNight * .5 * m + uFlash * .6;
  o = vec4(haze(c, vP), a * .78);
}`;

export const FALL_V = COMMON + /* glsl */`
attribute vec2 aUv; attribute vec4 iInfo; out vec3 vP; out vec2 vU; out float vS;
void main() { vec4 w = instanceMatrix * vec4(position, 1.); vP = w.xyz; vU = aUv; vS = iInfo.y; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const FALL_F = COMMON + /* glsl */`
in vec3 vP; in vec2 vU; in float vS; out vec4 o;
void main() {
  float t = uTime, y = vU.y; // y runs 0 at the lip to 1 at the sea
  float n = texture(tNoise, vec2(vU.x * .35 + vS, y * .55 - t * .16)).x, m = texture(tNoise, vec2(vU.x * 1.1 + vS, y * 1.3 - t * .30)).x, s = texture(tNoise, vec2(vU.x * 2.3, y * .5 - t * .22)).z;
  float e = 1. - abs(vU.x * 2. - 1.);
  float a = smoothstep(.0, .55, e + (n - .5) * 1.1) * smoothstep(.30, .62, n * .5 + m * .35 + s * .2 + .1 * y);
  float back = pow(max(dot(normalize(vP - uCam), uSun), 0.), 3.);
  vec3 c = (uAmbTop * 1.25 + uSunCol * (.22 + back * .5)) * (.7 + .5 * m);
  o = vec4(haze(c, vP), a * .92 * smoothstep(0., .03, y));
}`;

// Manta rays: one mesh, flapped here
export const RAY_V = COMMON + /* glsl */`
attribute vec4 aRay;      // span -1..1, chord 0..1, side (1 top, 0 belly), part (0 body, 1 tail, 2 head fins)
attribute vec4 iFlap;     // phase, amplitude, roll bend, glow
uniform float uMirror; out vec3 vP, vN; out vec4 vR; out vec3 vL; flat out float vG;
float lift(float s, float z) { float a = abs(s); return iFlap.y * (sin(iFlap.x - a * 1.5 - z * .22) * pow(a, 1.55) * 1.9 - .22 * sin(iFlap.x) * (1. - a)) + iFlap.z * s * a * .9 + .28 * a * a; }
void main() {
  vec3 p = position; float s = aRay.x; vec3 n = normal;
  if (aRay.w < .5) {
    float y0 = lift(s, p.z), e = .06, dx = (lift(s + e, p.z) - y0) / (e * 4.2), dz = (lift(s, p.z + .2) - y0) / .2;
    p.y += y0; p.x *= 1. - .045 * y0 * y0; n = normalize(n - vec3(dx, 0., dz) * n.y);
  } else if (aRay.w < 1.5) { float k = p.z - 2.; p.y += lift(0., 2.) + sin(iFlap.x - k * .55) * .06 * k * iFlap.y * k * .35; p.x += -iFlap.z * k * k * .05 + sin(iFlap.x * .5 - k * .4) * .035 * k; }
  else p.y += lift(0., -2.);
  vec4 w = instanceMatrix * vec4(p, 1.); vN = mat3(instanceMatrix) * n; vR = aRay; vL = position; vG = iFlap.w;
  if (uMirror > .5) w.y = max(w.y, .05);
  vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
}`;
export const RAY_F = COMMON + /* glsl */`
uniform float uHurt; in vec3 vP, vN; in vec4 vR; in vec3 vL; flat in float vG; out vec4 o;
void main() {
  vec3 N = normalize(vN), v = normalize(uCam - vP); float a = abs(vR.x), top = vR.z;
  vec4 nz = texture(tNoise, vL.xz * .11 + .2), nf = texture(tNoise, vL.xz * .9);
  N = normalize(N + vec3(nf.x - .5, 0., nf.z - .5) * .16);
  // Markings: pale shoulder blazes, dark back, white belly
  float bl = smoothstep(.10, .0, abs(vL.z + .95 - a * .75 + (nz.x - .5) * .7) - .16 - .12 * a) * smoothstep(.10, .20, a) * smoothstep(.62, .36, a);
  vec3 dark = mix(vec3(.012, .030, .052), vec3(.03, .075, .11), nz.x + .3 * nf.w);
  vec3 alb = mix(vec3(.62, .68, .70), mix(dark, vec3(.55, .63, .66), bl * .85), top);
  if (vR.w > .5) alb = dark;
  // Living light: ribs, spots and a bright rim along the wing
  float rib = pow(abs(sin(a * 26. + vL.z * 1.6 * (1. - a))), 26.) * smoothstep(.12, .3, a) * smoothstep(1., .5, a) * smoothstep(.15, .6, vR.y);
  vec2 sp = vec2(a * 15., vL.z * 2.4); vec2 f = fract(sp) - .5; float dots = smoothstep(.13, .03, length(f)) * step(.45, texture(tNoise, floor(sp) * .173).x) * smoothstep(.06, .16, a) * smoothstep(.85, .5, a);
  float edge = smoothstep(.90, .985, vR.y) + smoothstep(.93, 1., a) * .8, spine = smoothstep(.028, .0, a) * step(-1.3, vL.z);
  float glow = (dots * 1.2 + rib * .55 + edge * .8 + spine * .7) * step(vR.w, .5) * mix(.35, 1., top) + (vR.w > .5 && vR.w < 1.5 ? smoothstep(2.5, 7., vL.z) * 1.2 : 0.);
  glow *= .75 + .25 * sin(uTime * 2.4 - vL.z * 1.3 - a * 5.);
  float nl = clamp(dot(N, uSun) * .8 + .2, 0., 1.), fr = pow(1.00001 - max(dot(N, v), 0.), 4.);
  vec3 col = alb * (uSunCol * nl + mix(uAmbLow, uAmbTop, N.y * .5 + .5) * 1.1);
  col += alb * uFlash * 4.;
  vec3 R = reflect(-v, N); R.y = abs(R.y); vec3 env = sky(R, 3.).rgb;
  vec3 iri = .5 + .5 * cos(6.283 * (vec3(0., .33, .62) + fr * .9 + a * .35 + nz.x * .3));
  if (uUnder > .5) col = sunken(alb, N, vP, 1.2) + alb * uWaterTop * .5;
  col += env * (.05 + .75 * fr) * mix(vec3(1.), iri * 1.5, .45);
  col += uSunCol * pow(max(dot(N, normalize(v + uSun)), 0.), 90.) * .9;
  col += uSunCol * pow(max(dot(-v, uSun), 0.), 4.) * smoothstep(.45, 1., a) * vec3(.10, .16, .16);   // sun through thin wingtips
  col += mix(uGlowCol, vec3(1., .22, .12), uHurt) * glow * vG;
  o = vec4(haze(col, vP), 1.);
}`;

export const WHALE_V = COMMON + /* glsl */`
uniform float uMirror, uBend; out vec3 vP, vN, vL;
void main() { vec3 p = position; float k = p.z * .06; p.y -= uBend * k * k * 9.; vec3 n = normalize(normal + vec3(0., 0., uBend * k * 1.1) * normal.y);
  vec4 w = modelMatrix * vec4(p, 1.); vN = mat3(modelMatrix) * n; vL = position; if (uMirror > .5) w.y = max(w.y, .05); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const WHALE_F = COMMON + /* glsl */`
in vec3 vP, vN, vL; out vec4 o;
void main() {
  vec3 N = normalize(vN), v = normalize(uCam - vP); vec4 z = texture(tNoise, vL.xz * .035 + vL.y * .02);
  float groove = vL.y < -.2 && vL.z < 2. ? pow(abs(sin(atan(vL.x, -vL.y) * 17.)), .6) : 1.;
  vec3 alb = mix(vec3(.45, .48, .5), vec3(.03, .045, .06), smoothstep(-1.6, .1, vL.y + z.x * 1.6 - .8)) * (.4 + .6 * groove);
  float fr = pow(1.00001 - max(dot(N, v), 0.), 4.);
  vec3 R = reflect(-v, N); R.y = abs(R.y);
  vec3 col = alb * (uSunCol * clamp(dot(N, uSun) * .8 + .2, 0., 1.) + mix(uAmbLow, uAmbTop, N.y * .5 + .5)) + sky(R, 3.5).rgb * (.05 + .6 * fr);
  col += uSunCol * pow(max(dot(N, normalize(v + uSun)), 0.), 50.) * .5 + alb * uFlash * 4.;
  vec2 sp = vec2(vL.z * .9, atan(vL.x, vL.y) * 4.); vec2 f = fract(sp) - .5; float d = smoothstep(.2, .02, length(f)) * step(.5, texture(tNoise, floor(sp) * .137).x);
  col += uGlowCol * d * (.25 + 1.1 * uNight) * smoothstep(-1.5, 1., vL.y);
  o = vec4(haze(col, vP), 1.);
}`;

// Glowing motes to collect
export const MOTE_V = COMMON + /* glsl */`
attribute vec4 iPos; attribute vec2 iKind; uniform vec3 uRight, uUp; out vec2 vU; out float vK; out vec3 vP;
void main() { vU = position.xy; vK = iKind.x; float s = iPos.w * (1.5 + .12 * sin(uTime * 5. + iPos.z)); vec3 c = iPos.xyz; c.y += sin(uTime * 2. + iPos.z * .2) * .18;
  vP = c + (uRight * position.x + uUp * position.y) * s; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`;
export const MOTE_F = COMMON + /* glsl */`
in vec2 vU; in float vK; in vec3 vP; out vec4 o;
void main() {
  float r = length(vU), an = atan(vU.y, vU.x); if (r > 1.) discard;
  float core = smoothstep(.24, .12, r), halo = pow(1.00001 - r, 3.2), ring = smoothstep(.035, .0, abs(r - .40)) * (.55 + .45 * sin(an * 3. + uTime * 4.));
  vec3 c = vK > 1.5 ? vec3(1., .55, .85) : mix(vec3(1., .72, .28), uGlowCol, vK);
  vec3 col = c * (halo * .7 + ring * .9) + mix(c, vec3(1.), .7) * core * 3.2;
  float d = length(vP - uCam); o = vec4(col * exp(-d * (uFog * .7 + uUnder * .012)), 1.);
}`;

// Droplets, splashes and shards
export const SPRAY_V = COMMON + /* glsl */`
attribute vec4 aData; uniform float uPx; out vec4 vD; out vec3 vP;  // size, life, kind, tint
void main() { vD = aData; vP = position; vec4 m = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_PointSize = clamp(aData.x * uPx / max(-m.z, .5), 0., 220.); if (aData.y <= 0.) gl_Position = vec4(2., 2., 2., 1.); }`;
export const SPRAY_F = COMMON + /* glsl */`
in vec4 vD; in vec3 vP; out vec4 o;
void main() {
  vec2 u = gl_PointCoord * 2. - 1.; float r = dot(u, u); if (r > 1.) discard;
  float back = pow(max(dot(normalize(vP - uCam), uSun), 0.), 6.); float a; vec3 c;
  if (vD.z < .5) { a = (1. - r) * vD.y * .55; c = uAmbTop * 1.2 + uSunCol * (.18 + .55 * back) + uGlowCol * uNight * .7; }
  else if (vD.z < 1.5) { float n = texture(tNoise, gl_PointCoord * .3 + vD.w).x; a = pow(1.00001 - r, 1.5) * vD.y * .30 * smoothstep(.25, .7, n) * smoothstep(.0, 1.4, vP.y + (.5 - gl_PointCoord.y) * vD.x) * smoothstep(3., 14., length(vP - uCam)); c = uAmbTop * 1.1 + uSunCol * (.12 + .6 * back) + uGlowCol * uNight * .15; }
  else if (vD.z > 2.5) { a = vD.y * .8 * (smoothstep(.45, .85, r) * smoothstep(1., .9, r) * .8 + .12 + smoothstep(.12, .0, length(gl_PointCoord - vec2(.36, .32)))); c = uWaterTop * 2.2 + .05; }   // bubble
  else { a = 0.; c = mix(vec3(1., .72, .28), uGlowCol, vD.w) * pow(1.00001 - r, 2.) * vD.y * 2.; }
  o = vec4(c * (vD.z > 1.5 && vD.z < 2.5 ? 1. : a), a);
}`;

export const TRAIL_V = COMMON + /* glsl */`
attribute float aLife; out float vL; out vec3 vP; void main() { vL = aLife; vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
export const TRAIL_F = COMMON + /* glsl */`
uniform float uPower; in float vL; in vec3 vP; out vec4 o;
void main() { o = vec4((uGlowCol * .8 + uSunCol * .02 + .06) * vL * vL * uPower, 1.); }`;

// Rain, snow and petals: a box of streaks that wraps round the camera
export const FALLING_V = COMMON + /* glsl */`
attribute vec3 aSeed; uniform vec3 uVel; uniform vec2 uShape; uniform float uAmount, uTravel; uniform vec3 uRight, uUp; out float vA; out vec2 vU;
void main() {
  vec3 box = vec3(44., 30., 60.); vec3 q = aSeed * box + uVel * uTime + vec3(0., 0., uTravel);
  q.x -= uCam.x; q.y -= uCam.y; q = mod(q, box) - box * vec3(.5, .5, .97); vec3 c = uCam + q;
  c.xy += vec2(sin(uTime * 1.3 + aSeed.x * 40.), cos(uTime + aSeed.y * 40.)) * uShape.y * 14.;
  vec3 dir = normalize(uVel + vec3(0., 0., 24.) * step(.1, uShape.x)); vec3 side = normalize(cross(dir, normalize(q)));
  vec3 p = uShape.x > .1 ? c + dir * position.y * uShape.x + side * position.x * uShape.y : c + (uRight * position.x + uUp * position.y) * uShape.y;
  vA = step(fract(aSeed.x * 91.7), uAmount) * smoothstep(29., 14., abs(q.z + 30.)) * smoothstep(1.5, 5., -q.z); vU = position.xy; if (vA <= 0.) p = uCam;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;
export const FALLING_F = COMMON + /* glsl */`
uniform vec3 uTint; uniform vec2 uShape; in float vA; in vec2 vU; out vec4 o;
void main() { float a = uShape.x > .1 ? max(1. - abs(vU.x), 0.) * max(1. - abs(vU.y), 0.) * .55 : smoothstep(1., .2, length(vU)) * .8; o = vec4(uTint * (uAmbTop * 1.6 + uSunCol * .25 + uFlash), a * vA); }`;

export const BOLT_V = COMMON + /* glsl */`
out float vX; void main() { vX = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
export const BOLT_F = COMMON + /* glsl */`
uniform float uBolt; in float vX; out vec4 o; void main() { float e = clamp(1. - abs(vX * 2. - 1.), 0., 1.); o = vec4(vec3(.7, .8, 1.) * (pow(e, 6.) * 26. + e * 1.2) * uBolt, 1.); }`;

export const BIRD_V = COMMON + /* glsl */`
attribute vec4 iBird; out vec3 vP; out float vS;
void main() { float f = uTime * (7. + iBird.w * 2.) + iBird.w * 40.; vec3 p = position; p.y += abs(p.x) * (sin(f) * .7 + .12) ; vS = p.x; vP = iBird.xyz + p * 1.25; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`;
export const BIRD_F = COMMON + /* glsl */`
in vec3 vP; in float vS; out vec4 o; void main() { o = vec4(haze(mix(vec3(.8), vec3(.1), smoothstep(.6, .95, abs(vS))) * (uAmbTop + uSunCol * .3), vP), 1.); }`;

// Post: bright pass, blur pyramid, sun shafts, final grade
export const BRIGHT = /* glsl */`
precision highp float; uniform sampler2D tMap; uniform vec2 uPix;` + FS + /* glsl */`
vec3 g(vec2 u) { return clamp(texture(tMap, u).rgb, 0., 24.); }
void main() { vec3 c = (g(vUv + uPix * vec2(1., 1.)) + g(vUv + uPix * vec2(-1., 1.)) + g(vUv + uPix * vec2(1., -1.)) + g(vUv - uPix)) * .25;
  float l = max(c.r, max(c.g, c.b)); o = vec4(c * smoothstep(.75, 2.2, l), 1.); }`;
export const DOWN = /* glsl */`
precision highp float; uniform sampler2D tMap; uniform vec2 uPix;` + FS + /* glsl */`
void main() { vec2 p = uPix; o = texture(tMap, vUv) * .25 + (texture(tMap, vUv + p) + texture(tMap, vUv - p) + texture(tMap, vUv + vec2(p.x, -p.y)) + texture(tMap, vUv + vec2(-p.x, p.y))) * .1875; }`;
export const UP = /* glsl */`
precision highp float; uniform sampler2D tMap, tLow; uniform vec2 uPix; uniform float uAmt;` + FS + /* glsl */`
void main() { vec2 p = uPix; vec3 s = (texture(tLow, vUv + p).rgb + texture(tLow, vUv - p).rgb + texture(tLow, vUv + vec2(p.x, -p.y)).rgb + texture(tLow, vUv + vec2(-p.x, p.y)).rgb) * .25; o = vec4(texture(tMap, vUv).rgb + s * uAmt, 1.); }`;
export const SHAFTS = /* glsl */`
precision highp float; uniform sampler2D tMap; uniform vec2 uSunUV; uniform float uShaft;` + FS + HASH + /* glsl */`
void main() { vec2 d = (uSunUV - vUv) / 22.; vec2 u = vUv + d * h12(gl_FragCoord.xy); vec3 c = vec3(0.); float w = 1.;
  for (int i = 0; i < 22; i++) { c += min(texture(tMap, u).rgb, vec3(5.)) * w; w *= .94; u += d; } o = vec4(c * uShaft / 16., 1.); }`;
export const GRADE = /* glsl */`
precision highp float; uniform sampler2D tMap, tBloom, tShaft; uniform vec2 uAsp, uSunUV; uniform vec3 uTintLo, uTintHi; uniform float uTime, uExpo, uBloom, uBlur, uSat, uFade, uFlare, uDrops, uSwim, uWash; uniform vec3 uFlareCol; uniform sampler2D tNoise;` + FS + HASH + /* glsl */`
vec3 aces(vec3 x) { mat3 a = mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777), b = mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
  x = a * x; x = (x * (x + .0245786) - .000090537) / (x * (.983729 * x + .4329510) + .238081); return clamp(b * x, 0., 1.); }
void main() {
  vec2 u = vUv, c = u - .5;
  if (uDrops > .01) {                            // rain running down the lens
    vec2 q = u * vec2(9. * uAsp.x, 6.); q.y += uTime * .25 * (.5 + h12(vec2(floor(q.x), 2.))) ; vec2 id = floor(q); vec2 f = fract(q) - .5; float r = h12(id);
    f -= (h22(id) - .5) * .6; float m = smoothstep(.10, .0, length(f * vec2(1., .55))) * step(.84, r) * uDrops; u += f * m * .10;
  }
  if (uSwim > .5) u += (.004 * vec2(sin(u.y * 13. + uTime * 1.7), cos(u.x * 11. + uTime * 1.3))) * (1. - 2. * abs(c.yx));
  float wn = 0.; if (uWash > .01) { wn = texture(tNoise, u * vec2(.8 * uAsp.x, .55) + vec2(0., uTime * .5)).x; u += (wn - .5) * .22 * uWash; u = clamp(u, .001, .999); }
  vec3 s;
  if (uBlur > .004) { vec2 d = c * uBlur * dot(c, c); s = vec3(texture(tMap, u + d * .6).r, texture(tMap, u).g, texture(tMap, u - d * .6).b) * .34;
    for (int i = 1; i < 5; i++) s += texture(tMap, u - d * float(i)).rgb * .165; }
  else s = texture(tMap, u).rgb;
  vec3 b = texture(tBloom, u).rgb; vec2 sp = 1.2 / vec2(textureSize(tShaft, 0));
  s += b * uBloom + (texture(tShaft, u + sp).rgb + texture(tShaft, u - sp).rgb + texture(tShaft, u + vec2(sp.x, -sp.y)).rgb + texture(tShaft, u + vec2(-sp.x, sp.y)).rgb) * .25;
  if (uFlare > .01) { vec2 a = (u - .5) * uAsp, k = (uSunUV - .5) * uAsp; float g = 0.;   // soft ghosts opposite the sun
    g += smoothstep(.07, .05, length(a + k * .55)) * .10 + smoothstep(.030, .018, length(a + k * .95)) * .2 + smoothstep(.13, .11, length(a + k * 1.35)) * .05 + smoothstep(.02, .0, abs(length(a + k * .2) - .19)) * .035;
    s += uFlareCol * g * uFlare * .22; }
  s = mix(s, s * .6 + b * .5 + vec3(.32, .46, .48) / uExpo * smoothstep(.36, .66, wn), clamp(uWash * 1.1, 0., .85));
  s *= uExpo * (1. - dot(c, c) * .55);
  s = aces(s); float l = dot(s, vec3(.2126, .7152, .0722));
  s = mix(vec3(l), s, uSat); s *= mix(uTintLo, uTintHi, smoothstep(0., .8, l));
  s = pow(max(s, 0.), vec3(1. / 2.2)); s = mix(s, s * s * (3. - 2. * s), .22);
  s += (h12(gl_FragCoord.xy + fract(uTime) * 91.) - .5) * .022;
  o = vec4(s * uFade, 1.);
}`;
