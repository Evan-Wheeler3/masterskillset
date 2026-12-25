// Everything you see: the baked room, coals and flames, anvil, hammer, tongs, sparks, and the glowing steel.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { N, M } from './steel.js';
import { makeStations, makeSmoke, makeFront } from './stations.js';
const { min, max, abs, sin, cos, PI, random } = Math, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t;
export const TOP = .75, MM = .001;

// Light given off by hot steel, linear RGB: nothing below about 500 degrees, then red, orange, yellow, white
const GLOW = [[480, 0, 0, 0], [560, .010, .0006, 0], [640, .05, .0032, 0], [740, .18, .012, .0003], [830, .42, .036, .0008], [920, .80, .098, .002], [1010, 1.22, .215, .006], [1100, 1.75, .42, .018], [1190, 2.5, .88, .06], [1270, 3.7, 1.9, .34], [1350, 6, 4.4, 1.9], [1450, 9, 8, 6]];
export function glow(T, out = [0, 0, 0]) { let i = 0; while (i < GLOW.length - 2 && T > GLOW[i + 1][0]) i++; const a = GLOW[i], b = GLOW[i + 1], t = clamp((T - a[0]) / (b[0] - a[0])); for (let k = 0; k < 3; k++) out[k] = mix(a[k + 1], b[k + 1], t); return out; }

const NOISE = `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1,0)), f.x), mix(h21(i + vec2(0,1)), h21(i + vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for(int i = 0; i < 4; i++){ s += a * vn(p); p = p * 2.03 + 17.3; a *= .5; } return s; }`;

// What the hot bar does to iron near it: a glow that fades with distance, and its mirror image, blurred by roughness
const NEAR = `{ vec3 ab = uGlowB - uGlowA; float L2 = max(dot(ab, ab), 1e-6); vec3 nW = normalize((vec4(normal, 0.) * viewMatrix).xyz), q = uGlowA + ab * clamp(dot(vWP - uGlowA, ab) / L2, 0., 1.) - vWP; float d2 = dot(q, q);
  reflectedLight.indirectDiffuse += (diffuseColor.rgb * .8 + .02) * uGlow * (max(dot(nW, q) / sqrt(d2), 0.) + .22) / (d2 + .0011) * .35;
  vec3 r = reflect(normalize(vWP - cameraPosition), nW), p = vWP + r * max(dot(q, r), 0.); q = uGlowA + ab * clamp(dot(p - uGlowA, ab) / L2, 0., 1.) - vWP; float far = max(dot(q, r), 0.), blur = .007 + far * roughnessFactor * .9; vec3 off = q - r * far;
  reflectedLight.indirectSpecular += diffuseColor.rgb * uGlow * 2600. * exp(-dot(off, off) / (2. * blur * blur)) * (.007 / blur) * step(1e-4, far); }`;

export async function loadFiles(onProgress) {
  const json = f => fetch(f).then(r => { if (!r.ok) throw Error('load ' + f); return r.json(); }), info = await json('build/scene.json');
  const sounds = ['fire', ...[1, 2, 3, 4, 5, 6].map(i => 'hot' + i), ...[1, 2, 3, 4].map(i => 'ring' + i)], sizes = { ...info.bytes }; let total = Object.values(sizes).reduce((a, b) => a + b, 0), got = 0; const data = {};
  const list = Object.keys(sizes).map(f => ['build/' + f, f]);
  await Promise.all(list.map(async ([u, f]) => { let r; for (let k = 0; ; k++) { try { r = await fetch(u); if (!r.ok) throw Error('load ' + u); data[f] = await r.arrayBuffer(); break; } catch (e) { if (k > 1) throw e; } } got += sizes[f]; onProgress(got / total); }));
  const audio = {}; await Promise.all(sounds.map(k => fetch(`build/sound/${k}.mp3`).then(r => r.arrayBuffer()).then(b => { audio[k] = b; }).catch(() => {})));
  return { info, data, audio };
}

export async function makeSmithy(renderer, { info, data }) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(.004, .003, .003); const maxAniso = min(8, renderer.capabilities.getMaxAnisotropy());
  const tex = async (f, srgb, repeat = true) => { const bmp = await createImageBitmap(new Blob([data[f]], { type: 'image/webp' }), { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), t = new THREE.Texture(bmp); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = repeat ? maxAniso : 1; t.generateMipmaps = repeat; t.minFilter = repeat ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.needsUpdate = true; return t; };
  const shared = { uDay: { value: .55 }, uFire: { value: 1 }, uTime: { value: 0 }, uGlowA: { value: new THREE.Vector3() }, uGlowB: { value: new THREE.Vector3() }, uGlow: { value: new THREE.Color(0, 0, 0) }, uHot: { value: .6 } };

  // ---- The room: light was calculated beforehand, in two layers (daylight and fire), so the fire can flicker
  const maps = {}; await Promise.all(Object.entries(info.materials).map(async ([k, m]) => { maps[k] = { b: await tex(m.b, true), n: await tex(m.n, false), a: m.a && await tex(m.a, false) }; }));
  const lm = {}; await Promise.all(Object.keys(info.light).map(async k => { lm[k] = await tex(`lm_${k}.webp`, false, false); }));
  const roomMaterial = (m, part) => new THREE.ShaderMaterial({
    uniforms: { ...shared, tB: { value: maps[m].b }, tN: { value: maps[m].n }, tDay: { value: lm['day_' + part] }, tFire: { value: lm['fire_' + part] }, rDay: { value: new THREE.Vector2(...info.light['day_' + part]) }, rFire: { value: new THREE.Vector2(...info.light['fire_' + part]) }, uGloss: { value: /metal|vice|estoc|katana|dagger|brass/.test(m) ? .5 : /cobble|barrel|Table/.test(m) ? .22 : .06 } },
    vertexShader: `attribute vec2 uv1; varying vec2 vU, vL; varying vec3 vP, vN; void main(){ vU = uv; vL = uv1; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform sampler2D tB, tN, tDay, tFire; uniform vec2 rDay, rFire; uniform float uDay, uFire, uGloss; uniform vec3 uGlowA, uGlowB, uGlow; varying vec2 vU, vL; varying vec3 vP, vN;
      vec3 light(sampler2D t, vec2 r){ vec3 c = texture2D(t, vL).rgb; return max(exp2(c * (r.y - r.x) + r.x) - exp2(r.x + .15), 0.); }
      void main(){ vec3 base = texture2D(tB, vU).rgb, N = normalize(vN), V = normalize(cameraPosition - vP);
        vec3 dx = dFdx(vP), dy = dFdy(vP); vec2 ux = dFdx(vU), uy = dFdy(vU); vec3 T = dx * uy.y - dy * ux.y, B = dy * ux.x - dx * uy.x; float k = max(dot(T, T), dot(B, B)); k = k > 0. ? inversesqrt(k) : 0.; if (ux.x * uy.y - ux.y * uy.x < 0.) k = -k;
        vec3 n = texture2D(tN, vU).xyz * 2. - 1.; N = normalize(T * k * n.x + B * k * n.y + N * n.z);
        vec3 day = light(tDay, rDay) * uDay, fire = light(tFire, rFire) * uFire, c = base * (day + fire);
        vec3 R = reflect(-V, N), F = normalize(vec3(.1, .95, -1.95) - vP), D = normalize(vec3(-2.65, 2.05, -.15) - vP); float fr = .25 + .75 * pow(1. - max(dot(N, V), 0.), 4.);
        c += uGloss * fr * (fire * 2.2 * pow(max(dot(R, F), 0.), 14.) + day * 1.6 * pow(max(dot(R, D), 0.), 18.));
        vec3 ab = uGlowB - uGlowA, q = uGlowA + ab * clamp(dot(vP - uGlowA, ab) / max(dot(ab, ab), 1e-6), 0., 1.) - vP; float d2 = dot(q, q);
        c += base * uGlow * (max(dot(N, q) / sqrt(d2), 0.) * .8 + .1) / (d2 + .02); gl_FragColor = vec4(c, 1.); }`,
  });
  const gltf = await new GLTFLoader().parseAsync(data['scene.glb'], ''); let hammerMesh; const room = new THREE.Group(); scene.add(room);
  gltf.scene.updateMatrixWorld(true); const meshes = []; gltf.scene.traverse(o => o.isMesh && meshes.push(o));
  for (const o of meshes) {
    const m = o.material.name, part = ['floor', 'north', 'south', 'east', 'west', 'ceiling'].find(p => o.name === p || o.parent.name === p) || 'props'; const w = o.matrixWorld.clone();
    if (m === 'cross_pein_hammer') { hammerMesh = o; o.userData.w = w; continue; }
    o.removeFromParent(); w.decompose(o.position, o.quaternion, o.scale); room.add(o);
    if (/glass/.test(m)) o.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, .75, .25), transparent: true, opacity: .12, blending: THREE.AdditiveBlending, depthWrite: false }); else o.material = roomMaterial(m, part);
    o.matrixAutoUpdate = false; o.updateMatrix();
  }

  // Window: bright panes and a shaft of light
  const [wx, wy, wz, ws] = info.window, pane = new THREE.Mesh(new THREE.PlaneGeometry(ws * 2, ws * 2), new THREE.ShaderMaterial({ vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 u; ${NOISE} void main(){ float n = fbm(u * vec2(7., 5.)); gl_FragColor = vec4(vec3(.62, .78, 1.) * (1.3 + n * 1.5) * mix(.7, 1.2, u.y), 1.); }` })); pane.position.set(wx, wz, -wy); pane.rotation.y = PI / 2; scene.add(pane);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.42, .62, 3.0, 4, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: shared, vertexShader: 'varying vec2 u; varying vec3 n, v; void main(){ u = uv; vec4 p = modelViewMatrix * vec4(position, 1.); v = normalize(-p.xyz); n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * p; }', fragmentShader: `varying vec2 u; varying vec3 n, v; uniform float uTime; ${NOISE} void main(){ float a = smoothstep(0., .5, u.y) * smoothstep(1.02, .8, u.y) * (.55 + .5 * fbm(vec2(u.x * 9., u.y * 1.5 - uTime * .02))); gl_FragColor = vec4(vec3(.5, .65, .9) * a * .022 * abs(dot(normalize(n), normalize(v))), 1.); }` }));
  { const a = new THREE.Vector3(wx, wz, -wy), b = new THREE.Vector3(.15, .55, .15), d = b.clone().sub(a); shaft.position.copy(a).addScaledVector(d, .5); shaft.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize()); shaft.scale.y = 1.05; } scene.add(shaft);
  for (const p of info.lamps) { const f = new THREE.Mesh(new THREE.SphereGeometry(.011, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 4.2, 1.1) })); f.scale.y = 1.9; f.position.set(p[0], p[2], -p[1]); scene.add(f); }

  // ---- Coals: rocks with cracks of fire, hottest in the middle
  const [fx, fy, fz] = info.fire, fire = new THREE.Group(); fire.position.set(fx, fz, -fy); scene.add(fire);
  const coalMat = new THREE.ShaderMaterial({ uniforms: shared, vertexShader: `attribute float heat; varying float vH; varying vec3 vP, vN, vO; void main(){ vH = heat; vO = position * 1.5 + instanceMatrix[3].xyz * 31.; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vP = w.xyz; vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uTime, uHot, uFire; varying float vH; varying vec3 vP, vN, vO; ${NOISE}
      void main(){ vec3 N = normalize(vN); float n = fbm(vO.xy * 2.1 + vO.z * 1.7), g = fbm(vO.yz * 3. + vO.x), up = N.y * .5 + .5; float breathe = .82 + .3 * sin(uTime * 1.3 + vP.x * 9. + vP.z * 7.) * sin(uTime * .7 + vP.x * 5.);
        float h = clamp(vH * breathe * (.72 + uHot * .5) + (n - .5) * .75 - up * .20, 0., 1.35); float ash = smoothstep(.45, .8, g) * up;
        vec3 e = vec3(1.75, .27, .012) * pow(h, 3.4) + vec3(1.5, .75, .14) * pow(max(h - .78, 0.) * 1.8, 2.2);
        vec3 c = mix(vec3(.018, .016, .016), vec3(.24, .21, .20), ash * .75) * (.3 + up * 2.2 * vec3(1., .5, .25) * uFire); gl_FragColor = vec4(c + e * (1. - ash * .7), 1.); }` });
  { const geos = [0, 1, 2].map(s => { const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); let r = .82; for (let k = 0; k < 7; k++) { const a = sin(k * 12.9 + s * 78.2) * 43758.5, b = sin(k * 39.3 + s * 11.1) * 24634.6, d = new THREE.Vector3(sin(a), cos(a) * sin(b), cos(b)).normalize(); r = min(r, .60 / max(.2, v.dot(d))); } v.multiplyScalar(r); p.setXYZ(i, v.x, v.y * .85, v.z); } g.computeVertexNormals(); return g; });
    let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, count = 330, d = new THREE.Object3D(); geos.forEach(g => { const im = new THREE.InstancedMesh(g, coalMat, count), heat = new Float32Array(count); for (let i = 0; i < count; i++) { const x = (rnd() * 2 - 1), z = (rnd() * 2 - 1), r = Math.hypot(x * .95, z * .95), size = .017 + rnd() * .022; d.position.set(x * .56, -.045 + (1 - r * r) * .035 + rnd() * .02 - size * .4, z * .37); d.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6); d.scale.setScalar(size * (1 + r * .35)); d.updateMatrix(); im.setMatrixAt(i, d.matrix); heat[i] = clamp(1.18 - r * r * 1.05 + (rnd() - .5) * .3, .02, 1.1); } im.geometry.setAttribute('heat', new THREE.InstancedBufferAttribute(heat, 1)); im.frustumCulled = false; fire.add(im); });
    const bed = new THREE.Mesh(new THREE.PlaneGeometry(1.14, .8), new THREE.MeshBasicMaterial({ color: new THREE.Color(.03, .012, .008) })); bed.rotation.x = -PI / 2; bed.position.y = -.055; fire.add(bed); }
  const flameMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: shared, vertexShader: 'attribute vec4 at; varying vec2 u; varying float s; void main(){ u = uv; s = at.w; vec4 c = modelViewMatrix * vec4(at.xyz, 1.); vec3 up = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz); vec3 side = normalize(cross(up, normalize(-c.xyz))); float w = .15 + .05 * sin(s * 7.); c.xyz += side * (uv.x - .5) * w + up * uv.y * (.20 + .13 * fract(s * 3.7)); gl_Position = projectionMatrix * c; }',
    fragmentShader: `varying vec2 u; varying float s; uniform float uTime, uHot; ${NOISE} void main(){ float t = uTime * 1.7 + s * 9.; vec2 p = u; p.x += (vn(vec2(p.y * 3. - t * 1.6, s * 5.)) - .5) * .55 * p.y; float n = fbm(vec2(p.x * 4.5 + s * 9., p.y * 2.6 - t * 1.5)); float w = abs(p.x - .5) * 2.; float a = smoothstep(1., .0, w / (1.02 - p.y * .75)) * smoothstep(0., .14, p.y) * (1. - p.y); a *= smoothstep(.22, .7, n + (1. - p.y) * .30); a *= .4 + .8 * uHot; vec3 c = mix(vec3(1.5, .26, .025), vec3(2.6, 1.15, .22), a); gl_FragColor = vec4(c * a * .20, 1.); }` });
  { const q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); const n = 26, at = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const a = i * 2.4, r = Math.sqrt(i / n); at.set([cos(a) * r * .36, -.035, sin(a) * r * .22 - .05, i * .618], i * 4); } g.setAttribute('at', new THREE.InstancedBufferAttribute(at, 4)); g.instanceCount = n; const f = new THREE.Mesh(g, flameMat); f.frustumCulled = false; f.renderOrder = 5; fire.add(f); }

  // ---- Light on the moving things: a picture of the room for reflections, daylight with shadows, and the steel's own glow
  const env = new THREE.PMREMGenerator(renderer).fromScene(scene, 0, .05, 20, { size: 256, position: new THREE.Vector3(0, TOP + .16, .05) }); scene.environment = env.texture; scene.environmentIntensity = 1.9;
  const sun = new THREE.SpotLight(0xcfe0ff, 62, 0, .34, .5, 2); sun.position.set(-2.1, 2.55, .75); sun.target.position.set(0, TOP, 0); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.camera.near = 1.2; sun.shadow.camera.far = 4; sun.shadow.bias = -.0004; sun.shadow.normalBias = .002; sun.shadow.radius = 5; scene.add(sun, sun.target);
  const ember = new THREE.PointLight(0xff5a18, 1.2, 0, 2); ember.position.set(fx, 1.05, -1.5); scene.add(ember);

  // ---- Shapes made by build.py, with corner shade and edge wear in the vertex colours
  const shape = k => { const s = info.shapes[k], b = data['shapes.bin'], g = new THREE.BufferGeometry(), P = new Uint16Array(b, s.p, s.verts * 4), C = new Uint8Array(b, s.c, s.verts * 4), Nn = new Int8Array(b, s.n, s.verts * 4), p = new Float32Array(s.verts * 3), n = new Float32Array(s.verts * 3), c = new Float32Array(s.verts * 2);
    for (let i = 0; i < s.verts; i++) { const v = [0, 1, 2].map(a => s.lo[a] + P[i * 4 + a] / 65535 * (s.hi[a] - s.lo[a])); p.set([v[0], v[2], -v[1]], i * 3); n.set([Nn[i * 4] / 127, Nn[i * 4 + 2] / 127, -Nn[i * 4 + 1] / 127], i * 3); c.set([C[i * 4] / 255, C[i * 4 + 1] / 255], i * 2); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('wear', new THREE.BufferAttribute(c, 2)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(b, s.t, s.index), 1)); return g; };
  const iron = (face, scale) => { const m = new THREE.MeshStandardMaterial({ metalness: 1, roughness: .5 }); m.onBeforeCompile = s => { Object.assign(s.uniforms, shared, { tR: { value: maps.rusty_metal_02.b }, tRn: { value: maps.rusty_metal_02.n } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 wear; varying vec2 vWear; varying vec3 vO, vON, vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWear = wear; vO = position; vON = normal; vWP = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vWear; varying vec3 vO, vON, vWP; uniform sampler2D tR, tRn; uniform vec3 uGlowA, uGlowB, uGlow; ${NOISE}
        vec3 tri(sampler2D t, vec3 p, vec3 w){ return texture2D(t, p.yz).rgb * w.x + texture2D(t, p.xz).rgb * w.y + texture2D(t, p.xy).rgb * w.z; } float gMask, gFace;`)
      .replace('#include <color_fragment>', `vec3 w3 = pow(abs(normalize(vON)), vec3(4.)); w3 /= w3.x + w3.y + w3.z; vec3 rt = tri(tR, vO * ${scale.toFixed(1)}, w3); float lum = dot(rt, vec3(.33)); float big = fbm(vO.xz * 24. + vO.y * 17.), fine = fbm(vO.xz * vec2(90., 210.) + vO.y * 90.);
        gFace = ${face ? 'smoothstep(.96, .995, normalize(vON).y) * smoothstep(.2435, .2465, vO.y)' : '0.'}; float edge = smoothstep(.12, .55, vWear.y + (fine - .5) * .25); gMask = clamp(max(gFace * (.80 + .3 * big), edge * ${face ? '.85' : '.5'}), 0., 1.);
        ${face ? 'float horn = smoothstep(.2, .3, vO.x) * smoothstep(.0, .7, vON.y); gMask = max(gMask, horn * (.35 + .5 * big));' : ''}
        vec3 dark = mix(vec3(.085, .075, .070), vec3(.17, .085, .045), smoothstep(.35, .75, big + (rt.r - rt.b) * .9)) * (.55 + lum * 1.5); vec3 steel = vec3(.50, .485, .465) * (.84 + .22 * fine); diffuseColor.rgb = mix(dark, steel, gMask) * mix(1., vWear.x, .75);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(.62 + .25 * (1. - lum), .30 + .12 * fine + .12 * big, gMask);`).replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(.5, .62, gMask);')
      .replace('#include <normal_fragment_maps>', `{ vec3 nt = tri(tRn, vO * ${scale.toFixed(1)}, w3) * 2. - 1.; vec3 oN = normalize(vON); vec3 bump = vec3(nt.x * (w3.z + w3.y), nt.y * (w3.z + w3.x), nt.y * w3.y + nt.x * w3.x) * mix(.55, .07, gMask); normal = normalize(normal + normalize((viewMatrix * vec4(bump, 0.)).xyz + 1e-5) * length(bump)); }`)
      .replace('#include <aomap_fragment>', `float occ = vWear.x; reflectedLight.indirectDiffuse *= occ; reflectedLight.indirectSpecular *= mix(occ, 1., .15);
        ${NEAR}`); }; return m; };
  const anvil = new THREE.Mesh(shape('anvil'), iron(true, 5)); anvil.position.y = .5; anvil.castShadow = anvil.receiveShadow = true; scene.add(anvil);

  // Hammer: origin at the middle of the striking face, handle toward +x
  const hammer = new THREE.Group(), head = new THREE.Group(); { const m = maps.cross_pein_hammer; hammerMesh.material = new THREE.MeshStandardMaterial({ map: m.b, normalMap: m.n, roughnessMap: m.a, metalnessMap: m.a, metalness: 1, roughness: 1, normalScale: new THREE.Vector2(1, 1) }); hammerMesh.material.onBeforeCompile = s => { Object.assign(s.uniforms, shared); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(position, 1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform vec3 uGlowA, uGlowB, uGlow;').replace('#include <aomap_fragment>', NEAR); }; hammerMesh.removeFromParent(); hammerMesh.userData.w.decompose(hammerMesh.position, hammerMesh.quaternion, hammerMesh.scale); hammerMesh.castShadow = true; hammerMesh.receiveShadow = true; const grip = new THREE.Group(); grip.add(hammerMesh); grip.rotation.z = PI / 2; grip.scale.setScalar(1.3); grip.position.set(.165 * 1.3, 0, -.0025 * 1.3); head.add(grip); head.position.y = .044 * 1.3; hammer.add(head); } scene.add(hammer);

  // ---- Up to four pieces in work, each with its own tongs and handle
  const tm = iron(false, 14), ga = shape('tongs_a'), gb = shape('tongs_b'), rigs = [0, 1, 2, 3].map(() => { const work = new THREE.Group(), roll = new THREE.Group(), steel = steelMesh(maps, shared), tongs = new THREE.Group(), grip = new THREE.Group(), ta = new THREE.Mesh(ga, tm), tb = new THREE.Mesh(gb, tm); scene.add(work); work.add(roll, tongs); roll.add(steel.mesh, grip); ta.castShadow = tb.castShadow = true; tongs.add(ta, tb); tongs.position.x = .008; work.visible = false; return { work, roll, steel, tongs, grip, ta, tb }; });

  const sparks = makeSparks(scene), smoke = makeSmoke(scene), shop = makeFront(scene, maps, await tex('customers.webp', true, false)), st = makeStations(scene, maps, shared, TOP), aim = makeAim(); scene.add(aim); const motes = makeMotes(shared); scene.add(motes);
  const cA = new THREE.Color(); let flick = 1;
  // Per frame: flicker, and the light the steel throws on what is around it
  function update(t, dt, piece, hot, roll) {
    shared.uTime.value = t; flick += ((.9 + .16 * sin(t * 9.1) * sin(t * 5.3 + 1) + .1 * sin(t * 23) * sin(t * 3.1) + (random() - .5) * .16) - flick) * min(1, dt * 14); shared.uHot.value += (hot - shared.uHot.value) * min(1, dt * 5); const f = flick * (.86 + shared.uHot.value * .32); shared.uFire.value = f * .30; ember.intensity = 1.3 * f;
    let r = 0, g = 0, b = 0, w = 0, x = 0; const c = [0, 0, 0]; let s0 = 1e9, s1 = 0; if (piece) for (let i = 0; i < N; i += 2) { const T = piece.T[i * M + 8]; if (T < 520) continue; glow(T, c); const d = piece.dx[i] * piece.width(i) / 24; r += c[0] * d; g += c[1] * d; b += c[2] * d; w += d; x += d * piece.s[i]; s0 = min(s0, piece.s[i]); s1 = max(s1, piece.s[i + 1]); }
    if (w > 0) { cA.setRGB(r, g, b).multiplyScalar(.000075); shared.uGlowA.value.set(s0 * MM, 0, 0); shared.uGlowB.value.set(s1 * MM, 0, 0); roll.localToWorld(shared.uGlowA.value); roll.localToWorld(shared.uGlowB.value); } else { cA.setRGB(0, 0, 0); }
    shared.uGlow.value.copy(cA); sparks.update(dt); smoke.update(dt); st.update(dt);
  }
  return { smoke, st, shop, maps, ember, scene, room, fire, hammer, head, rigs, sparks, aim, sun, update, shared };
}

// The bar as a mesh: rings of points around each slice, rebuilt from the simulation after every blow
function steelMesh(maps, shared) {
  const R = [], corner = 5; for (let j = 0; j <= M; j++) R.push([0, j]); for (let k = 0; k < corner; k++) R.push([1, k]); for (let j = M; j >= 0; j--) R.push([2, j]); for (let k = 0; k < corner; k++) R.push([3, k]);
  const P = R.length, count = (N + 1) * P + 2 * P, pos = new Float32Array(count * 3), old = new Float32Array(count * 3), goal = new Float32Array(count * 3), glowA = new Float32Array(count * 3), info = new Float32Array(count * 4), idx = [];
  for (let i = 0; i < N; i++) for (let k = 0; k < P; k++) { const a = i * P + k, b = i * P + (k + 1) % P; idx.push(a, b, a + P, b, b + P, a + P); }
  for (const [ring, s] of [[(N + 1) * P, 1], [(N + 2) * P, 0]]) for (let j = 0; j < M; j++) { const a = ring + j, b = ring + j + 1, c = ring + 2 * M + 1 + corner - j, d = c - 1; s ? idx.push(a, b, c, b, d, c) : idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(), pa = new THREE.BufferAttribute(pos, 3), ga = new THREE.BufferAttribute(glowA, 3), ia = new THREE.BufferAttribute(info, 4); for (const a of [pa, ga, ia]) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', pa); g.setAttribute('glow', ga); g.setAttribute('info', ia); g.setIndex(idx); // info: length and width position in the material, scale, polish
  const mat = new THREE.MeshStandardMaterial({ metalness: .75, roughness: .6, color: 0xffffff });
  const tint = { value: new THREE.Color(1, 1, 1) }; mat.onBeforeCompile = s => { s.uniforms.uTint = tint; Object.assign(s.uniforms, { tR: { value: maps.rusty_metal_02.b }, tC: { value: maps.rusty_metal_02.n } }, shared);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 glow; attribute vec4 info; varying vec3 vGlow; varying vec4 vI; varying float vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow; vI = info; vUp = position.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vGlow; varying vec4 vI; varying float vUp; uniform sampler2D tR, tC; uniform float uTime; uniform vec3 uTint; ${NOISE} float sc, crust, pol;`)
      .replace('#include <color_fragment>', `vec2 q = vI.xy + vec2(0., vUp * 41.7) + step(0., vUp) * vec2(3.7, 1.3); float n1 = fbm(q * 3.2), n2 = fbm(q * 9. + 5.), n3 = vn(q * 26.); crust = smoothstep(.60 - vI.z * .34, .74 - vI.z * .30, n1 * .6 + n2 * .4); sc = crust * clamp(vI.z * 1.5, 0., 1.);
        vec3 bare = mix(vec3(.23, .235, .25), vec3(.33, .32, .315), n2), scale = mix(vec3(.050, .050, .058), vec3(.105, .085, .078), n3 * n1 * 1.6); diffuseColor.rgb = mix(bare, scale, max(sc, .3)); pol = smoothstep(.25, .85, vI.w + (n2 - .5) * .5 * (1. - vI.w)); float line = vn(vec2(vI.x * 1.5, (vI.y * 24. + vUp * 41.7) * 9.)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.60, .61, .63) * (.86 + .2 * line), pol) * uTint; sc *= 1. - pol;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(.40 + .2 * n2, .82, sc), .20 + .14 * line, pol);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(mix(.95, .35, sc), .72, pol);')
      .replace('#include <normal_fragment_maps>', `{ vec3 vp = -vViewPosition, dx = dFdx(vp), dy = dFdy(vp); float h = (sc * .00022 + n2 * .00030) * (1. - pol); vec2 dh = vec2(dFdx(h), dFdy(h)); vec3 r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1); normal = normalize(abs(det) * normal - sign(det) * (dh.x * r1 + dh.y * r2) * min(1., 1.)); }`)
      .replace('#include <emissivemap_fragment>', `{ float lum = max(vGlow.r, .0001); float dim = mix(1., .34 + .10 * n3, sc); float face = pow(clamp(dot(normalize(normal), normalize(vViewPosition)), 0., 1.), .35); totalEmissiveRadiance = vGlow * dim * (.72 + .28 * face) * (.86 + .3 * n2); totalEmissiveRadiance.g *= mix(1., .62, sc); }`); };
  const mesh = new THREE.Mesh(g, mat); mesh.castShadow = true; mesh.frustumCulled = false; const c = [0, 0, 0]; let morph = 1;
  const avg = (F, i, j) => { let s = 0, n = 0; for (let a = i - 1; a <= i; a++) if (a >= 0 && a < N) for (let b = j - 1; b <= j; b++) if (b >= 0 && b < M) { s += F[a * M + b]; n++; } return s / n; };
  const cells = new Float32Array((N) * (M + 1));
  function shape(st, now) { // writes the goal shape; the mesh runs to it within a few frames
    for (let i = 0; i < N; i++) { let z = st.off[i]; for (let j = 0; j <= M; j++) { cells[i * (M + 1) + j] = z; if (j < M) z += st.dz(i, j); } }
    old.set(pos); const Z = (i, j) => { const a = max(0, i - 1), b = min(N - 1, i); return (cells[a * (M + 1) + j] + cells[b * (M + 1) + j]) / 2; };
    for (let i = 0; i <= N; i++) { const a = st.dir[i], ca = cos(a), sa = sin(a), z0 = Z(i, 0), z1 = Z(i, M), w = z1 - z0; const te = [avg(st.th, i, 0), avg(st.th, i, M)], r = te.map(t => min(t * .5, 1.5, w * .3));
      for (let k = 0; k < P; k++) { const [side, j] = R[k]; let z, y; if (side === 0 || side === 2) { const v = (Z(i, j) - z0) / w; z = z0 + r[0] + v * (w - r[0] - r[1]); y = avg(st.th, i, j) / 2 * (side ? -1 : 1); } else { const e = side === 1 ? 1 : 0, u = (j + 1) / (corner + 1) * PI, rr = r[e], h = te[e] / 2; const sgn = side === 1 ? 1 : -1, cy = cos(u); z = (e ? z1 - rr : z0 + rr) + sgn * sin(u) * rr; y = sgn * (Math.sign(cy) * (h - rr) + cy * rr); if (abs(cy) < .01) y = 0; }
        goal.set([(st.px[i] - z * sa) * MM, y * MM, (st.pz[i] + z * ca) * MM], (i * P + k) * 3); const m = (i * P + k) * 4, v = side === 0 || side === 2 ? j / M : side === 1 ? 1 : 0; info[m] = i / N * st.len0 / 24; info[m + 1] = v; } }
    goal.copyWithin((N + 1) * P * 3, N * P * 3, (N + 1) * P * 3); goal.copyWithin((N + 2) * P * 3, 0, P * 3); info.copyWithin((N + 1) * P * 4, N * P * 4, (N + 1) * P * 4); info.copyWithin((N + 2) * P * 4, 0, P * 4);
    if (now) { pos.set(goal); morph = 1; pa.needsUpdate = true; g.computeVertexNormals(); } else morph = 0;
  }
  function heat(st) { for (let i = 0; i <= N + 2; i++) { const r = i > N ? (i === N + 1 ? N : 0) : i; for (let k = 0; k < P; k++) { const [side, j0] = R[k], j = side === 1 ? M : side === 3 ? 0 : j0, a = min(N - 1, r), b = min(M - 1, j), m = i * P + k; glow(avg(st.T, r, j), c); glowA[m * 3] = c[0]; glowA[m * 3 + 1] = c[1]; glowA[m * 3 + 2] = c[2]; info[m * 4 + 2] = st.scale[a * M + b]; info[m * 4 + 3] = st.polish[a]; } } ga.needsUpdate = ia.needsUpdate = true; }
  function tick(dt) { if (morph >= 1) return; morph = min(1, morph + dt / .07); const e = 1 - (1 - morph) ** 2; for (let i = 0; i < pos.length; i++) pos[i] = old[i] + (goal[i] - old[i]) * e; pa.needsUpdate = true; g.computeVertexNormals(); }
  return { mesh, shape, heat, tick, tint: tint.value };
}

// Sparks and flakes of scale: stretched along their flight, bouncing on the anvil and falling to the floor
function makeSparks(scene) {
  const n = 260, q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); const at = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3), ve = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3), co = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('at', at); g.setAttribute('ve', ve); g.setAttribute('co', co); g.instanceCount = n;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec3 at, ve; attribute vec4 co; varying vec3 c; varying vec2 u; void main(){ c = co.rgb; u = position.xy * 2.; vec4 p = viewMatrix * vec4(at, 1.); vec3 v = (viewMatrix * vec4(ve, 0.)).xyz; float l = length(v.xy); vec2 d = l > .001 ? v.xy / l : vec2(1., 0.); p.xy += d * position.x * (co.w + min(l * .012, .035) * step(.0001, co.w)) + vec2(-d.y, d.x) * position.y * co.w; gl_Position = projectionMatrix * p; }', fragmentShader: 'varying vec3 c; varying vec2 u; void main(){ float a = max(0., 1. - dot(u, u)); gl_FragColor = vec4(c * a, 1.); }' })); m.frustumCulled = false; m.renderOrder = 8; scene.add(m);
  const p = Array.from({ length: n }, () => ({ life: 0 })); let k = 0;
  const add = (x, y, z, vx, vy, vz, life, size, heat, kind) => { const s = p[k = (k + 1) % n]; Object.assign(s, { x, y, z, vx, vy, vz, life, full: life, size, heat, kind }); };
  return {
    burst(o, count, power, T) { for (let i = 0; i < count; i++) { const a = random() * PI * 2, s = (.35 + random() * 1.5) * (.5 + power * .8), flake = random() < .6; add(o.x + cos(a) * .008, o.y + .002, o.z + sin(a) * .008, cos(a) * s, (.1 + random() * .9) * (flake ? .55 : 1), sin(a) * s, flake ? .5 + random() * .7 : .16 + random() * .3, flake ? .0011 + random() * .0017 : .0009 + random() * .0006, flake ? T - 60 : T + 170, flake ? 1 : 0); } },
    fizz(o, r) { const a = random() * PI * 2, s = random() * .7; add(o.x + (random() - .5) * r, o.y, o.z + (random() - .5) * .02, cos(a) * s, .5 + random() * 1.3, sin(a) * s, .25 + random() * .4, .0011, 1420, 0); },
    grit(o) { add(o.x + (random() - .5) * .03, o.y, o.z, (random() - .5) * .5, -.4 - random() * 1.3, .7 + random() * 1.5, .3 + random() * .45, .0014 + random() * .0011, 1290 + random() * 120, 0); },
    ember(x, y, z) { add(x, y, z, (random() - .5) * .12, .25 + random() * .5, (random() - .5) * .12, 1.2 + random() * 1.6, .0014, 1010, 2); },
    update(dt) { const c = [0, 0, 0]; for (let i = 0; i < n; i++) { const s = p[i]; if (s.life > 0) { s.life -= dt; if (s.kind === 2) { s.vx += (random() - .5) * dt * 2.4; s.vz += (random() - .5) * dt * 2.4; } else { s.vy -= 9.8 * dt; const d = 1 - dt * (s.kind ? 1.4 : 2.6); s.vx *= d; s.vz *= d; } s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; const on = abs(s.x) < .2 && abs(s.z) < .056 ? TOP : 0; if (s.kind < 2 && s.y < on + .001 && s.y > on - .03) { s.y = on + .001; s.vy = abs(s.vy) * .35; s.vx *= .6; s.vz *= .6; } }
      const v = s.life > 0 ? clamp(s.life / s.full * 1.6) : 0; glow((s.heat || 0) - (1 - v) * 260, c); at.setXYZ(i, s.x || 0, s.y || 0, s.z || 0); ve.setXYZ(i, s.vx || 0, s.vy || 0, s.vz || 0); co.setXYZW(i, c[0] * v * 1.3, c[1] * v * 1.3, c[2] * v * 1.3, v ? s.size * (.5 + v * .5) : 0); } at.needsUpdate = ve.needsUpdate = co.needsUpdate = true; },
  };
}
// Where to hit: a ring that closes on the target circle while the hammer rises. Let go when they meet.
function makeAim() { const m = new THREE.Mesh(new THREE.PlaneGeometry(.085, .085), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { p: { value: 0 }, on: { value: 0 }, t: { value: 0 }, c: { value: new THREE.Color(1, 1, 1) } }, vertexShader: 'varying vec2 u; void main(){ u = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; uniform float p, on, t; uniform vec3 c; void main(){ float r = length(u), w = fwidth(r) * 1.3, b = .33 + .02 * sin(t * 7.) * step(p, .001); float ring = smoothstep(.035 + w, .035, abs(r - b)), fill = smoothstep(b, b - w, r) * .22; float q = mix(.96, .33, min(p, 1.)) - max(p - 1., 0.) * .4, close = smoothstep(.022 + w, .022, abs(r - max(q, .05))) * step(.001, p); float dark = smoothstep(.09 + w, .05, abs(r - b)) * .35; float a = max(max(ring, close), fill); gl_FragColor = vec4(c * 1.6 * a, max(a, dark) * on); }' })); m.rotation.x = -PI / 2; m.renderOrder = 20; return m; }
function makeMotes(shared) { const n = 90, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), s = new Float32Array(n); for (let i = 0; i < n; i++) { p.set([-1.5 + random() * 2.2, .7 + random() * 1.3, -.9 + random() * 1.2], i * 3); s[i] = random(); } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 1)); const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: shared, vertexShader: 'attribute float s; uniform float uTime; varying float a; void main(){ vec3 p = position; p.x += sin(uTime * .11 + s * 40.) * .2; p.y += sin(uTime * .07 + s * 90.) * .15; p.z += cos(uTime * .09 + s * 60.) * .2; vec4 v = modelViewMatrix * vec4(p, 1.); a = .5 + .5 * sin(uTime * .6 + s * 50.); gl_PointSize = clamp((1. + s) * 2.2 / -v.z, 1., 5.); gl_Position = projectionMatrix * v; }', fragmentShader: 'varying float a; void main(){ vec2 u = gl_PointCoord * 2. - 1.; gl_FragColor = vec4(vec3(.6, .55, .5) * max(0., 1. - dot(u, u)) * a * .16, 1.); }' })); m.frustumCulled = false; return m; }
