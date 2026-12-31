// Particles in one draw call. The graphics chip moves them; the page only writes the ones it adds.
//   const fx = particles(THREE, 1500); scene.add(fx.mesh); fx.emit('sparks', [0, 1, 0]); each frame: fx.step(dt)
// Glowing and solid kinds need separate sets: particles(THREE, 600, { glow: false }) for smoke, dust and confetti
export const KINDS = {
  sparks: { n: 24, life: [.3, .8], speed: [4, 9], spread: 1, size: [.05, .1], end: .2, color: ['#fff1b8', '#ff9d2e'], fall: 14, drag: 1.5, shape: 1 },
  burst: { n: 18, life: [.25, .6], speed: [2, 6], spread: 1, size: [.2, .5], end: 0, color: ['#ffffff', '#ffd15c'], fall: 0, drag: 4 },
  fire: { n: 6, life: [.4, .9], speed: [.8, 1.8], up: 1, spread: .25, size: [.4, .8], end: .1, color: ['#ffb12e', '#ff4d1a'], fall: -2, drag: 1, area: .25 },
  magic: { n: 10, life: [.6, 1.4], speed: [.3, 1.4], up: .5, spread: .8, size: [.08, .2], end: 0, color: ['#8be9ff', '#b58cff'], fall: -.8, drag: 1, area: .5 },
  smoke: { n: 5, life: [1, 2.2], speed: [.3, 1], up: 1, spread: .4, size: [.4, .8], end: 2.6, color: ['#8c8f96', '#5e6168'], alpha: .35, fall: -.4, drag: 1, area: .2, solid: 1 },
  dust: { n: 8, life: [.4, .9], speed: [.6, 1.8], flat: 1, spread: 1, size: [.2, .45], end: 2, color: ['#cbb894', '#a8946f'], alpha: .4, fall: -.2, drag: 3, solid: 1 },
  confetti: { n: 60, life: [1.6, 3], speed: [4, 9], up: 1, spread: .5, size: [.12, .2], end: 1, color: ['#ff5d73', '#ffd15c', '#4dd0a5', '#5aa9ff', '#c58bff'], fall: 5, drag: 1.6, shape: 2, solid: 1 },
};
export function particles(THREE, max = 1000, { glow = true, seed = 1 } = {}) {
  let at = 0, now = 0, last = -1; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, pick = ([a, b]) => a + (b - a) * rnd(), c = new THREE.Color();
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = max;
  const A = Object.fromEntries([['aFrom', 4], ['aGo', 4], ['aLook', 4], ['aMove', 4]].map(([n, k]) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * k), k).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return [n, a]; }));
  const material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uNow: { value: 0 } },
    vertexShader: `attribute vec4 aFrom, aGo, aLook, aMove; uniform float uNow; varying vec2 vP; varying vec4 vC; varying float vS;
void main() { float t = uNow - aFrom.w, k = t / max(aGo.w, .001); vP = position.xy; vS = floor(aMove.w); vC = vec4(aLook.rgb, fract(aMove.w) * smoothstep(0., .08, k) * (1. - smoothstep(.55, 1., k)));
  if (aGo.w <= 0. || k < 0. || k >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float d = aMove.y, e = exp(-d * t); vec3 w = aFrom.xyz + aGo.xyz * (1. - e) / d; w.y -= .5 * aMove.x * t * t; vec3 v = aGo.xyz * e; v.y -= aMove.x * t; vec4 m = modelViewMatrix * vec4(w, 1.); float s = aLook.w * mix(1., aMove.z, k); vec2 q = position.xy;
  if (vS == 1.) { vec2 u = (modelViewMatrix * vec4(v, 0.)).xy; float l = length(u); u = l > .001 ? u / l : vec2(0., 1.); q = u * q.y * (1. + l * .35) + vec2(u.y, -u.x) * q.x * .35; }
  else { float a = aFrom.w * 91. + float(gl_InstanceID) * 2.4 + t * (vS == 2. ? 7. : .6); if (vS == 2.) q.x *= cos(t * 9. + a); q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q; }
  m.xy += q * s; gl_Position = projectionMatrix * m; }`,
    fragmentShader: `varying vec2 vP; varying vec4 vC; varying float vS; void main() { float r = length(vP), a = vS == 2. ? step(abs(vP.y), .6) : smoothstep(1., vS == 1. ? .2 : 0., r); if (a * vC.a < .004) discard; gl_FragColor = vec4(vC.rgb, a * vC.a);
#include <colorspace_fragment>
}` });
  const mesh = new THREE.Mesh(g, material); mesh.frustumCulled = false; mesh.renderOrder = 5;
  return {
    mesh, get now() { return now; },
    // kind: a name from KINDS or your own settings. count, scale and dir (where it flies) are optional
    emit(kind, [x, y, z], { count, scale = 1, dir } = {}) {
      const K = typeof kind === 'string' ? KINDS[kind] : kind; if (!K) throw new Error(`no particles called ${kind}`);
      for (let i = count ?? K.n; i--;) { const a = rnd() * 6.283, h = rnd() * 2 - 1, f = Math.sqrt(1 - h * h), s = pick(K.speed) * scale, w = K.spread, b = dir || [0, K.up ? 1 : 0, 0], v = [b[0] + Math.cos(a) * f * w, K.flat ? .15 : b[1] + h * w, b[2] + Math.sin(a) * f * w], l = Math.hypot(...v) || 1, r = (K.area || 0) * scale, o = at * 4;
        A.aFrom.array.set([x + (rnd() - .5) * 2 * r, y + (rnd() - .5) * r, z + (rnd() - .5) * 2 * r, now], o); A.aGo.array.set([v[0] / l * s, v[1] / l * s, v[2] / l * s, pick(K.life)], o); c.set(K.color[rnd() * K.color.length | 0]); A.aLook.array.set([c.r, c.g, c.b, pick(K.size) * scale / 2], o); A.aMove.array.set([K.fall, Math.max(.01, K.drag), K.end, (K.shape || 0) + Math.min(.999, K.alpha ?? .999)], o);
        for (const q of Object.values(A)) { q.addUpdateRange(o, 4); q.needsUpdate = true; } at = (at + 1) % max; } last = Math.max(last, now + K.life[1]); },
    // For films: add everything once with step() and emit(), then show any moment
    at(t) { material.uniforms.uNow.value = t; mesh.visible = true; },
    step(dt) { now += dt; material.uniforms.uNow.value = now; mesh.visible = now <= last; },
  };
}
