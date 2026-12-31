// Everything drawn on the graphics card. The camera is always at 0,0,0 and the universe moves around it, which keeps
// numbers small and pictures steady even hundreds of kilometers from the star.
import * as THREE from 'three';
import { Noise } from './rng.js';
const v3 = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) });
export const FAR = 4e6;
export const DETAIL = { reach: 2.1 };           // a tile splits in four when it is closer than this many times its own size
export const U = { time: { value: 0 }, sunC: v3(1, 1, 1), lampP: v3(), lampD: v3(0, 0, -1), lamp: { value: 0 }, noise: { value: null }, shade0: { value: null }, shade1: { value: null }, shadeM: { value: [new THREE.Matrix4(), new THREE.Matrix4()] }, shadeOn: { value: 0 }, reach: { value: 2.1 }, wind: { value: 1 } };

export function noiseTexture() { // tiles in every direction
  const n = 48, d = new Uint8Array(n * n * n * 2), N = [new Noise(11), new Noise(12)], tile = (s, x, y, z, f) => { const w = (v, k) => v * f / n - k * f; let t = 0; for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++) t += s.at(w(x, i), w(y, j), w(z, k)) * (i ? x / n : 1 - x / n) * (j ? y / n : 1 - y / n) * (k ? z / n : 1 - z / n); return t; };
  for (let z = 0, o = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, o += 2) { d[o] = 128 + 190 * tile(N[0], x, y, z, 6); d[o + 1] = 128 + 190 * tile(N[1], x, y, z, 9); }
  const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RGFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

const AIR = `
float chap(float X, float mu) { float c = sqrt(1.5708 * X); if (mu >= 0.) return c / ((c - 1.) * mu + 1.); float s = sqrt(max(0., 1. - mu * mu)); return min(1e9, 2. * sqrt(1.5708 * X * s) * exp(min(20., X * (1. - s))) - c / ((c - 1.) * -mu + 1.)); }
float hits(vec3 r, vec3 d, float R) { float b = dot(r, d); return b < 0. ? smoothstep(-.004, .004, (sqrt(max(0., dot(r, r) - b * b)) - R) / R) : 1.; }`;
const LIGHT = `
uniform vec3 uC, uSun, uSunC, uBeta, uSkyC, uBounce, uLampP, uLampD; uniform float uR, uH, uLamp, uTime, uShadeOn, uWet; uniform vec3 uSoak; uniform mat4 uShadeM[2]; uniform highp sampler2DShadow uShade0, uShade1; ${AIR}
float shadow(vec3 P, vec3 N) {
  if (uShadeOn < .5) return 1.; vec3 q = (uShadeM[0] * vec4(P + N * .12, 1.)).xyz; vec2 e = abs(q.xy - .5); float s = 0.;
  if (max(e.x, e.y) < .48) { float t = 1. / 2048.; for (int i = 0; i < 4; i++) s += texture(uShade0, vec3(q.xy + (vec2(i & 1, i >> 1) - .5) * 1.7 * t, q.z)); return s * .25; }
  q = (uShadeM[1] * vec4(P + N * .7, 1.)).xyz; e = abs(q.xy - .5); float m = max(e.x, e.y); if (m > .5) return 1.; for (int i = 0; i < 4; i++) s += texture(uShade1, vec3(q.xy + (vec2(i & 1, i >> 1) - .5) * 1.5 / 2048., q.z)); return mix(s * .25, 1., smoothstep(.42, .5, m));
}
vec3 sunAt(vec3 P) { vec3 r = P - uC; float l = length(r), mu = dot(r / l, uSun); return uSunC * exp(-uBeta * uH * exp(-(l - uR) / uH) * chap(l / uH, mu)) * hits(r, uSun, uR); }
vec3 ambient(vec3 P, vec3 N) { vec3 r = P - uC, up = normalize(r); float day = smoothstep(-.22, .35, dot(up, uSun)), low = exp(-max(0., length(r) - uR) / 2600.), h = dot(N, up) * .5 + .5; return low * day * mix(uBounce, uSkyC, h) + vec3(.050, .060, .088) * (.6 + .4 * h) + low * (1. - day) * uSkyC * .06; }
vec3 lampAt(vec3 P, vec3 N) { vec3 d = P - uLampP; float l = length(d); d /= l; return vec3(1., .93, .80) * uLamp * smoothstep(.86, .97, dot(d, uLampD)) * max(0., dot(N, -d) * .8 + .2) / (1. + l * l * .0011); }
// below the surface: light fades with depth, and what gets through dances
vec3 sunk(vec3 P) { if (uWet < .5) return vec3(1.); vec3 r = P - uC; float d = uR - length(r); if (d <= 0.) return vec3(1.); float t = uTime, a = sin(r.x * .9 + t * 1.1 + sin(r.z * .7 - t * .8) * 1.4) + sin(r.z * 1.1 - t * .9 + sin(r.y * .8 + t * .7) * 1.4) + sin((r.y - r.x) * .7 + t * .6), k = pow(max(0., 1. - abs(a) * .55), 3.); return mix(uSoak, vec3(1.), exp(-d / 14.)) * (.62 + .38 * exp(-d / 30.)) * (1. + k * 1.5 * exp(-d / 20.) * smoothstep(0., .8, d)); }
vec3 faceN(vec3 P) { return normalize(cross(dFdx(P), dFdy(P))); }`;
const LOGV = '\n#include <logdepthbuf_vertex>\n', LOGPV = '#include <common>\n#include <logdepthbuf_pars_vertex>', LOGPF = '#include <common>\n#include <logdepthbuf_pars_fragment>', LOGF = '\n#include <logdepthbuf_fragment>\n';

// what a planet tells every material on it
export function worldUniforms(w) {
  const sky = w.look.sky, m = Math.max(...sky, .001), b = sky.map(c => (.12 + .93 * c / m) * .15 * w.air / w.H + .022 * w.air / w.H), air = Math.min(1, w.air * 1.5), g = w.look.grass || w.look.a;
  return { uC: v3(), uSun: v3(0, 1, 0), uR: { value: w.R }, uH: { value: w.H }, uBeta: v3(...b), uSkyC: v3(...sky.map(c => (c / m * .55 + .16) * air * .95 + .02)), uBounce: v3(...g.map(c => c * .42 * air + .02)), uSize: { value: w.size0 || 1 }, uReach: U.reach,
    uSunC: U.sunC, uLampP: U.lampP, uLampD: U.lampD, uLamp: U.lamp, uTime: U.time, uNoise: U.noise, uWet: { value: w.wets ? 1 : 0 }, uSoak: v3(...(w.look.shoal || [1, 1, 1]).map((c, i, a) => .25 + .75 * c / Math.max(...a, .01))), uShade0: U.shade0, uShade1: U.shade1, uShadeM: U.shadeM, uShadeOn: U.shadeOn, uWind: U.wind };
}

const MELT = `attribute vec3 morph; attribute vec4 tint; uniform float uSize, uReach; vec3 melt() { float far = 2. * uReach * uSize * exp2(-tint.a * 255.), d = length((modelMatrix * vec4(position, 1.)).xyz); return mix(position, morph, tint.a < .001 ? 0. : clamp((d / far - .68) / .3, 0., 1.)); }`;
export function landMaterial(u) {
  return new THREE.ShaderMaterial({ uniforms: u, vertexShader: `${LOGPV}\n${MELT} attribute vec4 face; varying vec3 vP, vN; varying float vS; flat varying vec3 vC;
    void main() { vec4 w = modelMatrix * vec4(melt(), 1.); vP = w.xyz; vN = face.xyz; vS = face.w; vC = tint.rgb * tint.rgb; gl_Position = projectionMatrix * viewMatrix * w; ${LOGV} }`,
    fragmentShader: `${LOGPF}\n${LIGHT} varying vec3 vP, vN; varying float vS; flat varying vec3 vC;
    void main() { ${LOGF}
      vec3 S = normalize(vN), F = faceN(vP), up = normalize(vP - uC); if (dot(F, up) < 0.) F = -F; vec3 N = normalize(mix(F, S, vS > .01 ? 1. : .30)); float l = max(0., dot(N, uSun)); vec3 c = vC * (sunAt(vP) * l * (l > 0. ? shadow(vP, S) : 0.) + ambient(vP, N) + lampAt(vP, N)) * sunk(vP); gl_FragColor = vec4(c, 1.); }` });
}
export function seaMaterial(u, w) {
  const kind = { water: 0, ice: 1, lava: 2, acid: 0 }[w.kind.sea], acid = w.kind.sea === 'acid';
  return new THREE.ShaderMaterial({ uniforms: { ...u, uDeep: v3(...w.look.sea), uShoal: v3(...w.look.shoal), uAt: v3() }, defines: { KIND: kind, ...(acid ? { ACID: 1 } : {}) }, transparent: true, side: kind ? THREE.FrontSide : THREE.DoubleSide, depthWrite: true, vertexShader: `${LOGPV}\nattribute float deep; varying vec3 vP; varying float vD; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vD = deep; gl_Position = projectionMatrix * viewMatrix * w; ${LOGV} }`,
    fragmentShader: `${LOGPF}\n${LIGHT} uniform vec3 uDeep, uShoal, uAt; uniform highp sampler3D uNoise; varying vec3 vP; varying float vD;
    void main() { ${LOGF}
      vec3 up = normalize(vP - uC), V = -normalize(vP), q = vP + uAt; float d = length(vP), near = 1. / (1. + d * .0016), t = uTime; if (vD < -1.5) discard;
      vec2 a = texture(uNoise, q / 128. + vec3(t * .006, 0., t * .004)).rg - .5, b = texture(uNoise, q / 32. - vec3(t * .017, t * .011, 0.)).rg - .5, e = texture(uNoise, q / 512.).rg - .5; vec3 light = sunAt(vP) * max(0., dot(up, uSun)) * shadow(vP, up), amb = ambient(vP, up), c; float alpha = 1.;
      #if KIND == 0
        vec3 side = normalize(cross(up, vec3(.31, .77, .55))), N = normalize(up + (side * (a.x + b.x * .8) + cross(up, side) * (a.y + b.y * .8)) * .30 * near); float f = .03 + .97 * pow(1. - max(0., dot(N, V)), 5.);
        c = mix(uShoal, uDeep, smoothstep(0., 26., vD + e.x * 8.)) * (light + amb) * .85; vec3 sky = uSkyC * smoothstep(-.2, .35, dot(up, uSun)) * 1.05 + .01; c = mix(c, sky, f * .85);
        vec3 H = normalize(V + uSun); c += sunAt(vP) * shadow(vP, up) * (pow(max(0., dot(N, H)), 380.) * 7. + pow(max(0., dot(N, H)), 40.) * .10) * near; c += lampAt(vP, N) * uShoal;
        float foam = smoothstep(2.2, .2, vD + b.x * 3. + sin(t * .9 + a.x * 20.) * .45) * near; c = mix(c, (light + amb) * .92, foam * .85); alpha = clamp(.50 + vD * .10 + f + foam, 0., 1.);
        #ifdef ACID
          float glow = smoothstep(.10, .26, a.x + b.y * .6 + e.x * .4); c += mix(uDeep, uShoal, glow) * (.16 + .5 * glow) * (.8 + .2 * sin(t * 1.4 + e.y * 40.)); alpha = max(alpha, .86);
        #endif
        if (dot(up, V) < 0.) { /* seen from below: a bright window straight up, a dark mirror around it */ float w = smoothstep(.52, .80, -dot(N, V) + (b.x + a.x) * .35); c = mix(uShoal * (light + amb) * .55, uShoal * .35 * (light + amb) + sky * 1.5, w); c += sunAt(vP) * pow(max(0., dot(-V, normalize(uSun + N * .25))), 90.) * 2.; alpha = .92; }
      #elif KIND == 1
        float crack = smoothstep(.028, .0, abs(a.x)) + smoothstep(.02, .0, abs(b.y)) * .5; vec3 N = normalize(up + (texture(uNoise, floor(q / 9.) * .37).rgr - .5) * .12); c = mix(uShoal, uDeep, smoothstep(0., 30., vD + e.x * 20.)); c = mix(c, vec3(.9), crack * .5 * near + smoothstep(.02, .10, e.y) * .5);
        float f = pow(1. - max(0., dot(N, V)), 4.); c = c * (light + amb) + uSkyC * f * .5 * smoothstep(-.2, .35, dot(up, uSun)) + sunAt(vP) * pow(max(0., dot(N, normalize(V + uSun))), 120.) * 1.6 * shadow(vP, up) + c * lampAt(vP, N);
      #else
        float crust = smoothstep(-.06, .10, a.x + b.x * .5 + e.x * .8), hot = 1. - crust; c = mix(uDeep * 1.1, uShoal * 2.1, hot * hot) * (.08 + hot * 1.2) * (.85 + .15 * sin(t * .7 + e.y * 30.)); c = mix(c, vec3(.03) * (light + amb), crust * .86) + smoothstep(3., 0., vD) * uShoal * .9;
      #endif
      gl_FragColor = vec4(c, alpha); }` });
}

// Plants and rocks: one drawing per shape, thousands of copies. Copies shrink to nothing at their limit instead of popping out.
const PROP = `attribute vec4 at, info; attribute vec4 color; attribute vec2 give; uniform float uFar, uTime, uWind; uniform vec3 uC; varying vec3 vP; varying vec4 vC; varying float vUp; float a_() { return info.x; }
  vec4 place() { vec3 o = (modelMatrix * vec4(at.xyz, 1.)).xyz; float s = at.w * (1. - smoothstep(.72, 1., length(o) / uFar)), a = info.x; vec3 p = position;
  #ifdef ROCK
    vec3 ax = normalize(vec3(sin(a * 7.), cos(a * 13.), sin(a * 29. + 1.))); float g = a * 9. + uTime * .05 * sin(a * 51.), c = cos(g), n = sin(g); p = p * c + cross(ax, p) * n + ax * dot(ax, p) * (1. - c); vec4 w = vec4(o + p * s, 1.);
  #else
    vec3 up = normalize(o - uC), x = normalize(cross(up, vec3(.42, .21, .88))), z = cross(x, up); float c = cos(a), n = sin(a); p.xz = mat2(c, -n, n, c) * p.xz; float sway = give.x * uWind * (sin(uTime * 1.7 + a * 9. + o.x * .01) + .5 * sin(uTime * 3.9 + a * 23.)); p.x += sway * .10; p.z += sway * .06; vec4 w = vec4(o + (x * p.x + up * p.y + z * p.z) * s, 1.);
  #endif
  return s <= 0. ? vec4(0., 0., 0., 1.) : w; }`;
export function propMaterial(u, far, rock = false) {
  return new THREE.ShaderMaterial({ uniforms: { ...u, uFar: { value: far } }, defines: rock ? { ROCK: 1 } : {}, side: THREE.DoubleSide, vertexShader: `${LOGPV}\n${PROP} void main() { vec4 w = place(); vP = w.xyz; vC = vec4(mix(color.rgb * color.rgb, info.yzw * mix(.62, 1.75, clamp(position.y, 0., 1.)) * (.8 + .4 * fract(a_() * 7.3)), give.y), color.a); vUp = give.y; gl_Position = projectionMatrix * viewMatrix * w; ${LOGV} }`,
    fragmentShader: `${LOGPF}\n${LIGHT} varying vec3 vP; varying vec4 vC; varying float vUp;
    void main() { ${LOGF}
      vec3 N = faceN(vP), up = normalize(vP - uC); if (dot(N, vP) > 0.) N = -N; if (vUp > .5) N = up; float l = dot(N, uSun), soft = clamp(l * .82 + .18, 0., 1.);
      #ifdef ROCK
        soft = max(0., l);
      #endif
      vec3 c = vC.rgb * (sunAt(vP) * soft * shadow(vP, vUp > .5 ? up : N) + ambient(vP, N) + lampAt(vP, N)) * sunk(vP) + vC.rgb * vC.a * (1.6 + .5 * sin(uTime * 1.3 + vP.x * .02)); gl_FragColor = vec4(c, 1.); }` });
}
export const landShade = u => new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, vertexShader: `${MELT} void main() { gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(melt(), 1.); }`, fragmentShader: 'void main() { gl_FragColor = vec4(1.); }' });
export const propShade = (u, far) => new THREE.ShaderMaterial({ uniforms: { ...u, uFar: { value: far } }, side: THREE.DoubleSide, vertexShader: `${PROP} void main() { gl_Position = projectionMatrix * viewMatrix * place(); }`, fragmentShader: 'void main() { gl_FragColor = vec4(1.); }' });
// Animals: legs swing at the hip, wings beat, heads go down to graze. All in the vertex shader, so a herd costs one drawing.
const BEAST = `attribute vec4 at, info, act; attribute vec4 color; attribute vec2 give; uniform float uFar; uniform vec3 uC; varying vec3 vP; varying vec4 vC;
  vec4 place() { vec3 o = (modelMatrix * vec4(at.xyz, 1.)).xyz; float s = at.w * (1. - smoothstep(.75, 1., length(o) / uFar)), k = give.x; vec3 p = position;
    if (k > .9 && k < 2.) { float a = sin(act.x + (k - 1.) * 6.2832) * .62 * act.y, h = p.y - HIP; p.y = HIP + h * cos(a); p.z += h * sin(a); }
    if (k > 2.2 && k < 3.) { float a = -act.z * 1.25; vec2 q = p.yz - vec2(.78, -.45); p.yz = vec2(.78, -.45) + vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a)); }
    #ifdef FISH
      float w = smoothstep(-.35, .55, p.z); p.x += sin(act.x - p.z * 3.6) * .17 * w * act.y;
    #endif
    #ifdef JELLY
      float w = sin(act.x + p.y * 2.4); p.xz *= 1. + w * (p.y > 0. ? .16 : .30); p.y += (p.y > 0. ? .05 : 0.) * w;
    #endif
    if (k > 3.) p.y += abs(p.x) * sin(act.x) * .75 * act.y + abs(p.x) * .12;
    p.y += HOP * max(0., sin(act.x)) * act.y;
    if (act.w > 0.) { float a = act.w * 1.5; p.xy = vec2(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a)); }
    vec3 up = normalize(o - uC), f = normalize(info.xyz), x = cross(f, up); return s <= 0. ? vec4(0., 0., 0., 1.) : vec4(o + (x * p.x + up * p.y - f * p.z) * s, 1.); }`;
const beast = body => ({ ...(body === 'fish' ? { FISH: 1 } : body === 'jelly' ? { JELLY: 1 } : {}), HIP: body === 'hopper' ? '.36' : body === 'hunter' ? '.60' : '.70', HOP: body === 'hopper' ? '.75' : body === 'herd' ? '.03' : '.10' });
export const creatureMaterial = (u, far, body) => new THREE.ShaderMaterial({ uniforms: { ...u, uFar: { value: far } }, defines: beast(body), side: THREE.DoubleSide, vertexShader: `${LOGPV}\n${BEAST} void main() { vec4 w = place(); vP = w.xyz; vC = vec4(mix(color.rgb * color.rgb, vec3(1., .9, .8), clamp(-act.w, 0., 1.)), max(color.a, -act.w * .6)); gl_Position = projectionMatrix * viewMatrix * w; ${LOGV} }`,
  fragmentShader: `${LOGPF}\n${LIGHT} varying vec3 vP; varying vec4 vC; void main() { ${LOGF} vec3 N = faceN(vP); if (dot(N, vP) > 0.) N = -N; vec3 c = vC.rgb * (sunAt(vP) * clamp(dot(N, uSun) * .85 + .15, 0., 1.) * shadow(vP, N) + ambient(vP, N) * 1.1 + lampAt(vP, N)) * sunk(vP) + vC.rgb * vC.a * 1.8; gl_FragColor = vec4(c, 1.); }` });
export const creatureShade = (u, far, body) => new THREE.ShaderMaterial({ uniforms: { ...u, uFar: { value: far } }, defines: beast(body), side: THREE.DoubleSide, vertexShader: `${BEAST} void main() { gl_Position = projectionMatrix * viewMatrix * place(); }`, fragmentShader: 'void main() { gl_FragColor = vec4(1.); }' });
export const plainShade = () => new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'void main() { gl_FragColor = vec4(1.); }' });

// bend: a few lines that move the corners about, for things that swim
export const shipMaterial = (u, bend = '') => new THREE.ShaderMaterial({ uniforms: { ...u, uBurn: { value: 0 }, uBeat: { value: 0 } }, side: THREE.DoubleSide, vertexShader: `${LOGPV}\nattribute vec4 color; attribute vec2 give; varying vec3 vP; varying vec4 vC; varying vec2 vK; uniform float uBeat; void main() { vec3 p = position; ${bend} vec4 w = modelMatrix * vec4(p, 1.); vP = w.xyz; vC = vec4(color.rgb * color.rgb, color.a); vK = give; gl_Position = projectionMatrix * viewMatrix * w; ${LOGV} }`,
  fragmentShader: `${LOGPF}\n${LIGHT} uniform float uBurn; varying vec3 vP; varying vec4 vC; varying vec2 vK;
  void main() { ${LOGF}
    vec3 N = faceN(vP), V = -normalize(vP), up = normalize(vP - uC); if (dot(N, V) < 0.) N = -N; vec3 sun = sunAt(vP) * shadow(vP, N), R = reflect(-V, N); float gloss = vK.x, f = .04 + .5 * gloss * pow(1. - max(0., dot(N, V)), 4.); vec3 c = vC.rgb * (sun * max(0., dot(N, uSun)) + ambient(vP, N) * 1.15 + .05) * sunk(vP);
    c += sun * pow(max(0., dot(R, uSun)), mix(14., 160., gloss)) * mix(.12, 2.2, gloss); c += ambient(vP, R) * f * 2. + gloss * .05 * max(0., R.y); c += vC.rgb * vC.a * mix(.7, 9., uBurn); gl_FragColor = vec4(c, 1.); }` });

// rock underground: only your lamp and the light painted on by glowing things
export const caveMaterial = u => new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, vertexShader: `${LOGPV}\nattribute vec4 color; attribute vec2 give; varying vec3 vP; varying vec4 vC; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vC = vec4(color.rgb * color.rgb, color.a); gl_Position = projectionMatrix * viewMatrix * w; ${LOGV} }`,
  fragmentShader: `${LOGPF}\n${LIGHT} varying vec3 vP; varying vec4 vC;
  void main() { ${LOGF} vec3 N = faceN(vP), V = -normalize(vP); if (dot(N, V) < 0.) N = -N; float up = dot(N, normalize(vP - uC)) * .5 + .5; vec3 c = vC.rgb * (vec3(.040, .044, .062) * (.4 + up) + lampAt(vP, N) * .7) + vC.rgb * vC.a * (1.7 + .2 * sin(uTime * 1.3 + vP.x * .2)); gl_FragColor = vec4(c, 1.); }` });

export const giantMaterial = (u, w) => new THREE.ShaderMaterial({ uniforms: { ...u, uA: v3(...w.look.a), uB: v3(...w.look.b), uD: v3(...w.look.c), uAxis: v3(...w.tilt), uRing: { value: new THREE.Vector2(...w.ring) } }, vertexShader: `${LOGPV}\nvarying vec3 vP, vL; void main() { vL = position; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; ${LOGV} }`,
  fragmentShader: `${LOGPF}\n${LIGHT} uniform vec3 uA, uB, uD, uAxis; uniform vec2 uRing; uniform highp sampler3D uNoise; varying vec3 vP, vL;
  void main() { ${LOGF}
    vec3 n = normalize(vL); float y = dot(n, uAxis); vec3 q = n * 1.3 + vec3(uTime * .0006, 0., 0.); float s = texture(uNoise, q).r - .5, t = texture(uNoise, vec3(y * 2.6, .2, .7) + s * .22).r - .5, d = texture(uNoise, vec3(n.xz * .7, y * 5.) + s * .5).g - .5, k = y * 12. + t * 4.6 + d * .8; float a = sin(k) * .5 + .5, b = sin(k * 2.7 + 1.) * .5 + .5; vec3 c = mix(mix(uA, uB, smoothstep(.2, .8, a)), uD, b * .45 + d * .5);
    vec3 st = n - normalize(cross(uAxis, vec3(.3, .2, .9)) - uAxis * .38); st -= uAxis * dot(st, uAxis) * -.9; float spot = smoothstep(.20, .07, length(st)); c = mix(c, uB * vec3(1.2, .7, .55), spot * (.7 + .3 * sin(length(st) * 90. + d * 8.)));
    float den = dot(uSun, uAxis), rt = -dot(n, uAxis) / den, sh = 1.; if (rt > 0.) { float r = length(n + uSun * rt); sh = 1. - .72 * smoothstep(uRing.x, uRing.x + .05, r) * smoothstep(uRing.y, uRing.y - .05, r) * smoothstep(.35, .55, texture(uNoise, vec3(r * 1.6, .3, .1)).r + .12); }
    float l = max(0., dot(n, uSun)); gl_FragColor = vec4(c * (uSunC * pow(l, .85) * .75 * sh + .006 + uSkyC * .02), 1.); }` });
export const ringMaterial = (u, w) => new THREE.ShaderMaterial({ uniforms: { ...u, uTone: v3(...w.look.ring), uRing: { value: new THREE.Vector2(...w.ring) } }, side: THREE.DoubleSide, transparent: true, depthWrite: false, vertexShader: `${LOGPV}\nvarying vec3 vP; varying vec2 vQ; void main() { vQ = position.xy; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; ${LOGV} }`,
  fragmentShader: `${LOGPF}\n${LIGHT} uniform vec3 uTone; uniform vec2 uRing; uniform highp sampler3D uNoise; varying vec3 vP; varying vec2 vQ;
  void main() { ${LOGF}
    float r = length(vQ) / uR, k = (r - uRing.x) / (uRing.y - uRing.x), a = texture(uNoise, vec3(r * 1.6, .3, .1)).r, b = texture(uNoise, vec3(r * 7., .6, .2)).r, c = texture(uNoise, vec3(r * 27., .1, .8)).g; float dens = smoothstep(.32, .62, a * .6 + b * .3 + c * .2) * smoothstep(0., .04, k) * smoothstep(1., .93, k); dens *= 1. - smoothstep(.015, .0, abs(k - .62)); float grain = texture(uNoise, vP / 900. + .3).r; float near = smoothstep(6000., 400., length(vP));
    vec3 p = vP - uC; float back = pow(max(0., dot(normalize(vP), uSun)), 6.); vec3 col = mix(uTone, uTone * vec3(1.15, .95, .8), b) * uSunC * (.42 + back * .9) * hits(p, uSun, uR) * (.7 + .6 * c); gl_FragColor = vec4(col + .004, dens * mix(.92, .25 + grain * .3, near)); }` });

// Bright strips that always face you: meteors, comet tails, speed lines, engine trails
export const streakMaterial = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: `${LOGPV}\nattribute vec3 head, tail; attribute vec4 glow; attribute vec2 wide; varying float vR; varying vec2 vQ; varying vec3 vC; void main() { vec4 h = viewMatrix * vec4(head, 1.), t = viewMatrix * vec4(tail, 1.); vec3 p = mix(t.xyz, h.xyz, position.y), s = normalize(cross(h.xyz - t.xyz, p) + 1e-6); p += s * position.x * mix(wide.y, wide.x, position.y); vR = 0.; if (wide.x < 0.) { p = h.xyz + vec3(position.x, position.y * 2. - 1., 0.) * -wide.x; vR = 1.; } vQ = position.xy; vC = glow.rgb * glow.a; gl_Position = projectionMatrix * vec4(p, 1.); ${LOGV} }`,
  fragmentShader: `${LOGPF}\nvarying float vR; varying vec2 vQ; varying vec3 vC; void main() { ${LOGF} float r = max(0., 1. - length(vec2(vQ.x, vQ.y * 2. - 1.))), a = vR > .5 ? r * r * r + smoothstep(.72, .9, r) * 2. : pow(max(0., 1. - abs(vQ.x)), 1.8) * vQ.y * vQ.y * smoothstep(1., .985, vQ.y); gl_FragColor = vec4(vC * a, 1.); }` });
export const puffMaterial = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: `${LOGPV}\nattribute vec4 at, tone; varying vec2 vQ; varying vec4 vC; void main() { vec4 p = viewMatrix * vec4(at.xyz, 1.); p.xy += position.xy * at.w; vQ = position.xy; vC = tone; gl_Position = projectionMatrix * p; ${LOGV} }`, fragmentShader: `${LOGPF}\nvarying vec2 vQ; varying vec4 vC; void main() { ${LOGF} float r = length(vQ); if (r > 1.) discard; gl_FragColor = vec4(vC.rgb, vC.a * (1. - r) * (1. - r * r)); }` });

// The deep sky: drawn once into a cube when a system loads, then only looked up
export const nebulaMaterial = s => new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, depthWrite: false, uniforms: { uA: v3(...s.a), uB: v3(...s.b), uSeed: { value: s.seed }, uTilt: { value: s.tilt }, uQ: { value: s.quasar }, uBig: { value: s.big || 1 }, uG: { value: s.galaxies } }, vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `
  uniform vec3 uA, uB, uQ; uniform vec4 uG[5]; uniform float uSeed, uTilt, uBig; varying vec3 vD;
  float h(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float n(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(mix(h(i), h(i + vec3(1, 0, 0)), f.x), mix(h(i + vec3(0, 1, 0)), h(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h(i + vec3(0, 0, 1)), h(i + vec3(1, 0, 1)), f.x), mix(h(i + vec3(0, 1, 1)), h(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
  float fb(vec3 p) { float s = 0., a = .5; for (int i = 0; i < 7; i++) { s += a * n(p); p = p.yzx * 2.03 + 3.1; a *= .52; } return s; }
  float rf(vec3 p) { float s = 0., a = .5; for (int i = 0; i < 6; i++) { float v = 1. - abs(n(p) * 2. - 1.); s += a * v * v; p = p.zxy * 2.1 + 1.7; a *= .5; } return s; }
  void main() {
    vec3 d = normalize(vD), p = d * 2. + uSeed, ax = normalize(vec3(sin(uTilt) * .7, 1., cos(uTilt) * .7)); float lat = dot(d, ax) + (fb(d * 3. + uSeed) - .5) * .30, band = exp(-lat * lat * 16.);
    vec3 w = vec3(fb(p), fb(p + 5.2), fb(p + 9.7)) - .5; float gas = fb(p + w * 2.6), fil = rf(p * 1.3 + w * 1.9), hole = smoothstep(.36, .62, fb(p * .8 + 20.)), dust = smoothstep(.42, .68, fb(d * 5. + w * 3. + 40.));
    vec3 c = mix(uA, uB, smoothstep(.36, .64, fb(p * .9 + w * 1.5 + 30.))) * pow(max(0., gas - .30) * 2.1, 2.2) * hole * .62; c += mix(uB, vec3(1., .82, .72), .35) * pow(fil, 3.2) * hole * .85; c += mix(uA, vec3(.95, .85, .78), .62) * band * (.045 + .20 * gas * gas + .10 * n(d * 160.) * gas); c *= 1. - dust * (.55 + .35 * band);
    for (int i = 0; i < 5; i++) { vec3 g = uG[i].xyz; float s = uG[i].w; if (dot(d, g) < .9) continue; vec3 x = normalize(cross(g, vec3(.3, .8 - float(i) * .4, .5))), y = cross(g, x); vec2 q = vec2(dot(d, x), dot(d, y) * (1.7 + float(i) * .5)) / s; float r = length(q), t = atan(q.y, q.x), arm = .5 + .5 * cos(2. * t - 5.5 * log(r + .08) + float(i)); c += (mix(vec3(1., .85, .65), vec3(.55, .7, 1.), smoothstep(.1, .8, r)) * exp(-r * 4.2) * (.25 + arm * 1.0) + vec3(1., .9, .75) * exp(-r * 22.) * 1.6) * .55; }
    { vec3 x = normalize(cross(uQ, vec3(.55, .7, .2))), y = cross(uQ, x); vec2 q = vec2(dot(d, x), dot(d, y)) / uBig; if (dot(d, uQ) > 0.) { float r = length(q), wob = (n(vec3(q * 60., 3.)) - .5); // the quasar: a point brighter than a galaxy, a tilted disc and two jets
      vec2 e = vec2(q.x, q.y * 3.4); float disc = length(e); c += vec3(1., .62, .30) * exp(-disc * 24.) * (.55 + .5 * sin(atan(e.y, e.x) * 2. - 9. * log(disc + .01) + wob * 3.)) * 1.5; c += vec3(.75, .88, 1.) * (.00016 / (r * r + .000012)); float along = abs(q.y), jw = .0035 + along * .085, jet = exp(-pow((q.x + wob * along * .10) / jw, 2.)) * exp(-along * 8.5) * smoothstep(.004, .03, along); c += mix(vec3(.45, .62, 1.), vec3(.85, .45, 1.), smoothstep(.02, .22, along)) * jet * (1.25 + .8 * sin(along * 110. + wob * 4.)); float lobe = length((q - vec2(0., sign(q.y) * .27)) * vec2(1., 1.25)); c += vec3(.65, .35, .95) * exp(-lobe * lobe * 420.) * (.16 + .5 * n(vec3(q * 38., 9.))) ; } }
    gl_FragColor = vec4(max(c, 0.) + .0012, 1.); }` });
export const skyMaterial = cube => new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, depthWrite: false, uniforms: { uCube: { value: cube }, uWarp: { value: 0 } }, vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); }', fragmentShader: 'uniform samplerCube uCube; varying vec3 vD; void main() { gl_FragColor = vec4(textureCube(uCube, vD).rgb, 1.); }' });
export const starMaterial = px => new THREE.ShaderMaterial({ transparent: false, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uPx: px, uTime: U.time }, vertexShader: 'attribute vec4 tone; uniform float uPx, uTime; varying vec3 vC; void main() { gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); float b = tone.a; gl_PointSize = uPx * (1.5 + b * 2.6); vC = tone.rgb * (.10 + b * b * 2.4) * (.85 + .15 * sin(uTime * 2. + position.x * .9)); }', fragmentShader: 'varying vec3 vC; void main() { float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * pow(max(0., 1. - r), 1.6) * 2., 1.); }' });

/* ---- the finished picture ---- */
const QUAD = 'varying vec2 vU; void main() { vU = uv; gl_Position = vec4(position.xy, 0., 1.); }';
export const MAXW = 9;
// air, clouds and the star, worked out per pixel from how far away the thing in that pixel is
export const airMaterial = () => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tC: { value: null }, tD: { value: null }, uInv: { value: new THREE.Matrix4() }, uFwd: v3(), uSunP: v3(), uSunR: { value: 1 }, uSunC: U.sunC, uTime: U.time, uNoise: U.noise, uN: { value: 0 }, uP: { value: Array.from({ length: MAXW }, () => new THREE.Vector4()) }, uB: { value: Array.from({ length: MAXW }, () => new THREE.Vector4()) }, uK: { value: Array.from({ length: MAXW }, () => new THREE.Vector4()) }, uW: { value: Array.from({ length: MAXW }, () => new THREE.Vector4()) }, uSteps: { value: 14 }, uFog: { value: new THREE.Vector4() }, uStorm: { value: 0 } }, vertexShader: QUAD, fragmentShader: `
  uniform sampler2D tC, tD; uniform highp sampler3D uNoise; uniform mat4 uInv; uniform vec3 uFwd, uSunP, uSunC; uniform float uSunR, uTime; uniform int uN, uSteps; uniform vec4 uP[${MAXW}], uB[${MAXW}], uK[${MAXW}], uW[${MAXW}], uFog; uniform float uStorm; varying vec2 vU; ${AIR}
  float puffs(vec3 p, float s) { vec3 q = p * 2.6 + s; vec2 w = texture(uNoise, q * .33 + uTime * .0002).rg - .5; q += w.xyx * .5; return texture(uNoise, q * .5).r * .5 + texture(uNoise, q * 1.4 + uTime * .0006).g * .27 + texture(uNoise, q * 3.9).r * .15 + texture(uNoise, q * 11.).g * .08; }
  void main() {
    vec3 c = texture(tC, vU).rgb; float z = texture(tD, vU).r; vec4 e = uInv * vec4(vU * 2. - 1., 1., 1.); vec3 d = normalize(e.xyz / e.w); float dist = z >= .9999999 ? 1e12 : (exp2(z * ${Math.log2(FAR + 1).toFixed(8)}) - 1.) / dot(d, uFwd); float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
    float sl = length(uSunP); vec3 sd = uSunP / sl; float sa = uSunR / sl, ang = acos(clamp(dot(d, sd), -1., 1.)); if (dist > 1e11) { float k = ang / sa; c += uSunC * (smoothstep(1.03, .97, k) * (3.4 + 3. * sqrt(max(0., 1. - k * k))) + .55 * exp(-max(0., k - 1.) * 1.5) + .06 / (1. + k * k * .25)); }
    for (int i = 0; i < uN; i++) { // farthest world first
      vec3 C = uP[i].xyz, beta = uB[i].rgb; float R = uP[i].w, H = uB[i].w, top = uK[i].x; if (top <= 0.) continue; float b = dot(d, C), q = b * b - dot(C, C), Ra = R + top, dd = q + Ra * Ra; if (dd < 0.) continue; dd = sqrt(dd); float t0 = max(0., b - dd), t1 = min(dist, b + dd); if (t1 <= t0) continue;
      vec3 S = normalize(uSunP - C); float ch = uK[i].y, ca = 0., ct = 0.; vec3 cc = vec3(0.);
      if (ch > 0.) { float Rc = R + ch, dc = q + Rc * Rc, inside = length(C) < Rc ? 1. : 0.; if (dc > 0.) { dc = sqrt(dc); ct = inside > .5 ? b + dc : b - dc; if (ct > 0. && ct < dist) { vec3 p = (d * ct - C) / Rc; float n = puffs(p * R / 9000., uK[i].w), cut = .60 - uK[i].z * .30, a = smoothstep(cut - .015, cut + .085, n), n2 = puffs((p + S * .022) * R / 9000., uK[i].w), lit = clamp(.62 + (n - n2) * 3.4 - max(0., n - cut) * .9, .16, 1.15), mu = dot(p, S); vec3 T = exp(-beta * H * .25 * chap(Rc / H, mu)) * smoothstep(-.20, .06, mu); ca = a * .94 * smoothstep(0., 260., ct) * mix(1., smoothstep(.0, .10, abs(dot(p, d))), .8); vec3 tone = mix(vec3(1.), uW[i].rgb, .35); cc = tone * (uSunC * T * lit * .80 + uW[i].rgb * .22 * smoothstep(-.2, .3, mu) + .006); } } }
      float cut = ca > .01 ? ct : t1; vec3 T = vec3(1.), L = vec3(0.), Tc = vec3(1.), Lc = vec3(0.); float mu = dot(d, S), pr = .75 * (1. + mu * mu), g = .76, pm = .12 * (1. - g * g) / pow(1. + g * g - 2. * g * mu, 1.5), st = (t1 - t0) / float(uSteps); vec3 bs = beta * pr * .28 + vec3(dot(beta, vec3(.33))) * pm * .30; bool did = false;
      for (int k = 0; k < uSteps; k++) { float t = t0 + st * (float(k) + .2 + .6 * jit); if (!did && t > cut) { Tc = T; Lc = L; did = true; } vec3 p = d * t - C; float l = length(p), dn = exp(-max(0., l - R) / H), m = dot(p / l, S); vec3 sun = exp(-beta * H * dn * chap(l / H, m)), o = beta * dn * st, a = exp(-o); L += T * (1. - a) / max(beta, 1e-9) * (uSunC * sun * bs * 1.45 + uSunC * beta * .20 * smoothstep(-.18, .30, m) + beta * .004); T *= a; }
      if (!did) { Tc = T; Lc = L; } vec3 behind = c * T + L; c = mix(behind, cc * Tc + Lc, ca); if (ca > .5) dist = min(dist, ct); }
    if (uStorm > 0.) { /* towers of cloud with light between them */ vec3 q = d * .42 + vec3(uTime * .006, 0., uTime * .004); float a = texture(uNoise, q).r, b = texture(uNoise, q * 2.3 + a * .5 + uTime * .01).r, e = texture(uNoise, q * 5.1 - b * .3).r, m = a * .55 + b * .3 + e * .15, k = smoothstep(.34, .70, m), rim = smoothstep(.44, .50, m) * (1. - smoothstep(.50, .60, m)); float f = 1. - exp(-min(dist, 9000.) * uFog.w); vec3 s = uFog.rgb * mix(vec3(.10, .08, .16), vec3(1.25, 1.1, 1.3), k) + uFog.rgb * rim * vec3(1.5, .9, 1.3); c = mix(c, s, f * mix(.80, 1., k)); } else if (uFog.w > 0.) { float n = texture(uNoise, d * .55 + vec3(uTime * .05, uTime * .01, uTime * .03)).r, f = 1. - exp(-min(dist, 9000.) * uFog.w * (.55 + .9 * n)); c = mix(c, uFog.rgb * (.75 + .5 * n), f * .97); }
    gl_FragColor = vec4(min(c, 60.), 1.); }` });
export const downMaterial = () => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, uE: { value: new THREE.Vector2() }, uFirst: { value: 0 } }, vertexShader: QUAD, fragmentShader: 'uniform sampler2D t; uniform vec2 uE; uniform float uFirst; varying vec2 vU; vec3 g(vec2 o) { vec3 c = texture2D(t, vU + o * uE).rgb; if (uFirst > .5) { float l = max(c.r, max(c.g, c.b)); c *= max(0., l - .85) / (l + .6); } return c; } void main() { gl_FragColor = vec4(g(vec2(0.)) * .28 + (g(vec2(-1., -1.)) + g(vec2(1., -1.)) + g(vec2(-1., 1.)) + g(vec2(1., 1.))) * .18, 1.); }' });
export const upMaterial = () => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, transparent: true, uniforms: { t: { value: null }, uE: { value: new THREE.Vector2() }, uK: { value: .8 } }, vertexShader: QUAD, fragmentShader: 'uniform sampler2D t; uniform vec2 uE; uniform float uK; varying vec2 vU; vec3 g(float x, float y) { return texture2D(t, vU + vec2(x, y) * uE).rgb; } void main() { gl_FragColor = vec4((g(0., 0.) * 4. + (g(-1., 0.) + g(1., 0.) + g(0., -1.) + g(0., 1.)) * 2. + g(-1., -1.) + g(1., -1.) + g(-1., 1.) + g(1., 1.)) / 16. * uK, 1.); }' });
export const endMaterial = () => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tC: { value: null }, tB: { value: null }, uSun: { value: new THREE.Vector3() }, uSunC: U.sunC, uRush: { value: 0 }, uAsp: { value: 1 }, uTime: U.time, uLight: { value: 1 }, uFade: { value: 0 } }, vertexShader: QUAD, fragmentShader: `
  uniform sampler2D tC, tB; uniform vec3 uSun, uSunC; uniform float uRush, uAsp, uTime, uLight, uFade; varying vec2 vU;
  vec3 tone(vec3 x) { x *= .82; return clamp(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), 0., 1.); }
  void main() {
    vec2 q = vU - .5; vec3 c; if (uRush > .01) { c = vec3(0.); float r = dot(q, q); for (int i = 0; i < 8; i++) { float k = float(i) / 8. * uRush * r * .34; c.r += texture2D(tC, .5 + q * (1. - k * 1.12)).r; c.g += texture2D(tC, .5 + q * (1. - k)).g; c.b += texture2D(tC, .5 + q * (1. - k * .88)).b; } c /= 8.; } else c = texture2D(tC, vU).rgb;
    c += texture2D(tB, vU).rgb * .16;
    if (uSun.z > .01) { vec2 s = uSun.xy; vec3 seen = min(texture2D(tC, s).rgb, 4.) / 4.; float on = uSun.z * smoothstep(.45, 1., max(seen.r, seen.g)); vec2 v = (vU - s) * vec2(uAsp, 1.); float l = length(v), a = atan(v.y, v.x); c += seen * on * (.07 / (1. + l * 16.) + .035 * exp(-l * 5.) * (.6 + .4 * sin(a * 12. + 2.) * sin(a * 7.))); vec2 m = (.5 - s); for (int i = 1; i < 5; i++) { float f = float(i); vec2 p = (vU - s - m * f * .52) * vec2(uAsp, 1.); float R = .018 + .016 * f * mod(f, 2.) + .01 * f; c += seen * on * smoothstep(R, R * .82, length(p)) * vec3(.016, .013 + .004 * f, .010 + .006 * f) * (.4 + .6 * smoothstep(0., R, length(p))); } }
    c *= uLight * (1. - dot(q, q) * .50); c = tone(c); c = mix(vec3(dot(c, vec3(.3, .6, .1))), c, 1.08); c = pow(c, vec3(1. / 2.2)); c += (fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) - .5) / 255.; gl_FragColor = vec4(mix(c, vec3(0.), uFade), 1.); }` });
