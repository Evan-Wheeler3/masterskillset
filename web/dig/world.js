// The place: meadow, sky and the pit you dig. The floor is a grid of heights that tools dent; walls and floor share one shader that
// remembers which layer was at which height, so the strata you dug through stay above you.
import * as THREE from 'three';
import { PIT, random } from './rules.js';

const C = c => new THREE.Color(c), rnd = random(5), TALL = 24, N = 84, HALF = PIT + .22;
// How each layer looks. rock: 0 soil to 1 stone. glow: light from its cracks. air: colour of the dark. lamp: colour of the light from below
export const LOOKS = {
  topsoil: { tint: '#8a6a4e', rock: 0, glow: '#000000', air: '#1a120b' }, clay: { tint: '#94705a', rock: .1, glow: '#000000', air: '#1c0f08' }, gravel: { tint: '#8d8272', rock: .45, glow: '#000000', air: '#12100d' },
  limestone: { tint: '#d6c69c', rock: 1, glow: '#000000', air: '#14120c' }, granite: { tint: '#a2878a', rock: 1, glow: '#000000', air: '#0e0c10' }, basalt: { tint: '#4b5060', rock: 1, glow: '#200500', air: '#08090f' },
  upper: { tint: '#6f9440', rock: 1, glow: '#a83204', air: '#0d1006' }, lower: { tint: '#6a4a72', rock: 1, glow: '#ff5208', air: '#180810' }, outer: { tint: '#a8401a', rock: 1, glow: '#ff8a1c', air: '#3a1003' }, inner: { tint: '#e8c98c', rock: 1, glow: '#ffd98a', air: '#5a3a10' },
};
const KEYS = Object.keys(LOOKS), SLOTS = 12;

export async function world(renderer, scene) {
  const load = new THREE.TextureLoader(), tex = async (u, srgb) => { const t = await load.loadAsync(u); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const [soil, rock, skyT] = await Promise.all([tex('assets/soil.jpg', 1), tex('assets/rock.jpg'), tex('assets/sky.jpg', 1)]);
  const day = { value: 1 }, clock = { value: 0 }, meadow = new THREE.Group(); scene.add(meadow);

  // ---- Sky, and what metal reflects
  const dome = new THREE.Mesh(new THREE.SphereGeometry(160, 48, 20, 0, Math.PI * 2, 0, Math.PI * .5312), new THREE.MeshBasicMaterial({ map: skyT, side: THREE.BackSide, fog: false, depthWrite: false })); dome.rotation.y = 2.5; dome.renderOrder = -5; scene.add(dome);
  { const s = new THREE.Scene(), d = dome.clone(), g = new THREE.Mesh(new THREE.CircleGeometry(150, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#55602c' })); g.position.y = -4; s.add(d, g); const p = new THREE.PMREMGenerator(renderer); scene.environment = p.fromScene(s, .02).texture; p.dispose(); }
  scene.fog = new THREE.Fog('#a9c0d8', 25, 120);

  // ---- Pit material
  const U = { tSoil: { value: soil }, tRock: { value: rock }, uY: { value: new Float32Array(SLOTS).fill(1e6) }, uTint: { value: Array.from({ length: SLOTS }, () => C('#000')) }, uGlow: { value: Array.from({ length: SLOTS }, () => C('#000')) }, uRock: { value: new Float32Array(SLOTS) }, uTime: clock, uDay: day, uCrack: { value: new THREE.Vector4(0, 0, 0, 0) }, uAim: { value: new THREE.Vector4(0, 0, .3, 0) } };
  const pitMat = wall => {
    const m = new THREE.MeshStandardMaterial({ roughness: .96, envMapIntensity: .12, side: wall ? THREE.BackSide : THREE.FrontSide });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        varying vec3 vW; varying vec3 vWN; float rad(float a, float y) { return ${PIT.toFixed(2)} + .06 * sin(a * 3. + y * 1.7) + .045 * sin(a * 7. - y * 3.1) + .03 * sin(a * 13. + y * 5.3) + .02 * sin(a * 21. - y * 9.); }`);
      s.vertexShader = wall ? s.vertexShader.replace('#include <beginnormal_vertex>', `float wy = (modelMatrix * vec4(position, 1.)).y, wa = atan(position.z, position.x), wr = rad(wa, wy), da = (rad(wa + .02, wy) - wr) / .02, dy = (rad(wa, wy + .03) - wr) / .03; vec2 wd = vec2(cos(wa), sin(wa));
        vec3 objectNormal = normalize(vec3(wd.x + da * wd.y / wr, -dy, wd.y - da * wd.x / wr)); vec3 objectTangent = vec3(0.);`.replace(' vec3 objectTangent = vec3(0.);', '')).replace('#include <begin_vertex>', 'vec3 transformed = vec3(wd.x * wr, position.y, wd.y * wr); vW = (modelMatrix * vec4(transformed, 1.)).xyz; vWN = -objectNormal;')
        : s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(transformed, 1.)).xyz; vWN = objectNormal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vW; varying vec3 vWN; uniform sampler2D tSoil, tRock; uniform float uY[${SLOTS}], uRock[${SLOTS}], uTime, uDay; uniform vec3 uTint[${SLOTS}], uGlow[${SLOTS}]; uniform vec4 uCrack, uAim; vec3 pGlow; float pLum;
        vec3 tri(sampler2D t, vec3 p, vec3 n) { return texture2D(t, p.zy).rgb * n.x + texture2D(t, p.xz).rgb * n.y + texture2D(t, p.xy).rgb * n.z; }`)
        .replace('#include <map_fragment>', `
        vec3 pn = pow(abs(normalize(vWN)), vec3(3.)); pn /= pn.x + pn.y + pn.z; vec3 pp = vW * .42, so = tri(tSoil, pp, pn), ro = tri(tRock, pp * .8, pn); float ro2 = tri(tRock, pp * 2.3 + .37, pn).r;
        float deep = -vW.y + (ro.r - .5) * .3 + .06 * sin(vW.x * 4. + vW.z * 3.); vec3 tint = uTint[0], glow = uGlow[0]; float stone = uRock[0];
        for (int i = 1; i < ${SLOTS}; i++) { float k = smoothstep(uY[i], uY[i] + .08, deep); tint = mix(tint, uTint[i], k); glow = mix(glow, uGlow[i], k); stone = mix(stone, uRock[i], k); }
        float sl = dot(so, vec3(.4, .4, .2)); vec3 earth = so * tint * 4.6, stones = tint * (.22 + 1.05 * ro.r * (.55 + .75 * ro2)); pLum = mix(sl * 1.5, ro.r * .9 + ro2 * .3, stone); diffuseColor.rgb = mix(earth, stones, stone);
        diffuseColor.rgb *= .88 + .12 * sin(vW.y * 9. + ro.r * 5.);   // thin strata
        float turf = smoothstep(-.05, -.01, vW.y + (so.r - .3) * .05); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.17, .2, .06) * (.5 + ro.b * 1.1), turf); diffuseColor.rgb *= mix(1., .55, smoothstep(-.25, -.03, vW.y) * (1. - turf));   // roots and shade under the grass
        float vein = 1. - smoothstep(.16, .42, ro.g); pGlow = glow * (vein * 1.5 + (1. - ro.r) * .1) * (.8 + .2 * sin(uTime * 1.7 + vW.x * 2. + vW.y * 3.)) * (1. - turf);
        pGlow += diffuseColor.rgb * vec3(.75, .88, 1.) * uDay * .9 * exp(vW.y * .42) * step(.5, ${wall ? '1.' : '0.'});
        ${wall ? '' : `vec2 cq = vW.xz - uCrack.xy; float cr = length(cq), ca = atan(cq.y, cq.x) + uCrack.w, jag = .5 * sin(cr * 34. + uCrack.w * 9.) * cr * 2.2 + .25 * sin(cr * 71. + ca); float arms = abs(sin(ca * 2.5 + jag)); float line = (1. - smoothstep(0., .1 + .16 * (1. - cr * 3.), arms * cr * 3.4)) * (1. - smoothstep(.22, .34, cr)); float halo = exp(-cr * cr * 16.);
        float beat = .75 + .25 * sin(uTime * 9.); pGlow += uCrack.z * beat * (vec3(3.2, 2., .35) * line + vec3(.5, .28, .03) * halo); diffuseColor.rgb *= 1. - .5 * line * uCrack.z;
        float ar = length(vW.xz - uAim.xy); pGlow += uAim.w * vec3(.5, .47, .4) * (1. - smoothstep(0., .018, abs(ar - uAim.z)));`}`)
        .replace('#include <normal_fragment_maps>', `vec3 bx = dFdx(-vViewPosition), by = dFdy(-vViewPosition), r1 = cross(by, normal), r2 = cross(normal, bx); float bd = dot(bx, r1); vec3 bg = sign(bd) * (dFdx(pLum) * r1 + dFdy(pLum) * r2); bg *= .022; bg *= min(1., .55 * abs(bd) / max(length(bg), 1e-7)); normal = normalize(abs(bd) * normal - bg);`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += pGlow;');
    }; m.customProgramCacheKey = () => 'pit' + !!wall; return m;
  };

  // ---- Floor: heights around the current depth. bare: 0 turf, 1 dug. dent: how far below (or above) the average
  const fg = new THREE.PlaneGeometry(HALF * 2, HALF * 2, N - 1, N - 1).rotateX(-Math.PI / 2), pos = fg.attributes.position, nor = fg.attributes.normal, bare = new Float32Array(N * N), dent = new Float32Array(N * N), rough = new Float32Array(N * N), step = HALF * 2 / (N - 1);
  for (let i = 0; i < N * N; i++) { const x = pos.getX(i), z = pos.getZ(i); rough[i] = .035 * Math.sin(x * 5 + z * 3) + .03 * Math.sin(z * 7 - x * 4) + .02 * Math.sin(x * 13 + 1) * Math.sin(z * 11) + (rnd() - .5) * .016; }
  const floor = new THREE.Mesh(fg, pitMat()); floor.castShadow = floor.receiveShadow = true; floor.frustumCulled = false; scene.add(floor);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(PIT, PIT, TALL, 72, 90, true), pitMat(true)); wall.frustumCulled = false; scene.add(wall);
  // The way out, once it is too far up to draw: a dark lid with a dot of sky in it
  const lid = new THREE.Group(), dark = new THREE.Mesh(new THREE.CircleGeometry(PIT + .3, 40).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000', fog: false })), dot = new THREE.Mesh(new THREE.CircleGeometry(PIT, 32).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#cfe6ff', fog: false })); dot.position.y = -.05; lid.add(dark, dot); scene.add(lid);

  const pic = document.createElement('canvas'); pic.width = pic.height = 256; { const g = pic.getContext('2d'), f = g.createRadialGradient(128, 128, 0, 128, 128, 128); [[0, '#ffffff'], [.3, '#fff6d8'], [.62, '#ffd877'], [.85, '#f59a2c'], [1, '#c25312']].forEach(a => f.addColorStop(...a)); g.fillStyle = f; g.fillRect(0, 0, 256, 256); }
  const coreT = new THREE.CanvasTexture(pic); coreT.colorSpace = THREE.SRGBColorSpace; const core = new THREE.Mesh(new THREE.CircleGeometry(PIT + .2, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: coreT, transparent: true, fog: false, toneMapped: false })); core.visible = false; scene.add(core);

  // ---- Meadow
  const ground = new THREE.Mesh(new THREE.RingGeometry(PIT - .17, 120, 72, 24).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#3a4716', roughness: 1, envMapIntensity: .3 })); ground.position.y = .014; meadow.add(ground);
  const clump = (() => { const p = [], h = [], ix = []; for (let b = 0; b < 9; b++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * .1, x = Math.cos(a) * r, z = Math.sin(a) * r, t = rnd() * 6.283, w = .006 + rnd() * .005, tall = .6 + rnd() * .5, lean = .12 + rnd() * .3, dx = Math.cos(t), dz = Math.sin(t), o = p.length / 3; for (const [k, s] of [[0, 1], [.45, .8], [.8, .45]]) { const l = lean * k * k * tall; p.push(x + dz * w * s + dx * l, k * tall, z - dx * w * s + dz * l, x - dz * w * s + dx * l, k * tall, z + dx * w * s + dz * l); h.push(k, k); } p.push(x + dx * lean * tall, tall, z + dz * lean * tall); h.push(1); ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4, o + 3, o + 5, o + 4, o + 4, o + 5, o + 6); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aH', new THREE.Float32BufferAttribute(h, 1)); g.setIndex(ix); return g; })();
  const grassMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uTime: clock, uFog: { value: C('#a9c0d8') } }, vertexShader: `attribute float aH; uniform float uTime; varying float vH, vD; varying vec3 vT; void main() { vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vec3 o = (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz; float gust = sin(uTime * 1.3 + o.x * .35 + o.z * .5) * .6 + sin(uTime * 2.9 + o.x * 1.7) * .25 + .35; w.x += gust * .09 * aH * aH; w.z += gust * .04 * aH * aH;
      float n = fract(sin(dot(o.xz, vec2(12.99, 78.23))) * 43758.5), patch_ = .5 + .5 * sin(o.x * .31 + 1.) * sin(o.z * .23 + 2.); vT = mix(vec3(.105, .17, .028), vec3(.27, .275, .075), n * .55 + patch_ * .45); vH = aH; vec4 m = viewMatrix * w; vD = -m.z; gl_Position = projectionMatrix * m; }`,
    fragmentShader: `varying float vH, vD; varying vec3 vT; uniform vec3 uFog; void main() { float far = smoothstep(5., 30., vD); vec3 c = vT * mix(mix(.1, 1.3, vH), .9, far * .6); c = mix(c, uFog * .8, smoothstep(20., 130., vD)); gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const o3 = new THREE.Object3D(), plant = (list, parent) => { const m = new THREE.InstancedMesh(clump, grassMat, list.length); list.forEach(([x, z, w, h], i) => { o3.position.set(x, 0, z); o3.rotation.set(0, rnd() * 6.283, 0); o3.scale.set(w, h, w); o3.updateMatrix(); m.setMatrixAt(i, o3.matrix); }); m.frustumCulled = false; parent.add(m); return m; };
  const around = []; while (around.length < 8200) { const r = 1.42 + 40 * rnd() ** 2.3, a = -Math.PI / 2 + (rnd() * 2 - 1) * (r < 4 ? 3.14 : r < 11 ? 1.5 : 1.15), x = Math.cos(a) * r, z = Math.sin(a) * r, feet = z > .2 && Math.abs(x) < 1.1 + z * .3; if (r < PIT + .02 || z > 3.4 || (r < 1.9 && z > .5 && rnd() < .6)) continue; around.push([x, z, 1 + r * .13, (feet ? .12 : Math.min(.62, r < 2.3 ? .2 : .26 + r * .07)) * (.75 + rnd() * .5)]); }
  const turfList = []; while (turfList.length < 620) { const r = Math.sqrt(rnd()) * (PIT - .06), a = rnd() * 6.283, z = Math.sin(a) * r; turfList.push([Math.cos(a) * r, z, 1.1, (.1 + .07 * (PIT - z) / PIT) * (.7 + rnd() * .5)]); } plant(around, meadow); const turf = plant(turfList, meadow), cut = new Uint8Array(turfList.length);

  // Trees are painted once and stand as flat pictures: far away nobody can tell
  const paint = document.createElement('canvas'); paint.width = 2048; paint.height = 1024; { const g = paint.getContext('2d'); g.lineCap = 'round';
    for (let t = 0; t < 4; t++) { const cx = 256 + t * 512 - (t > 1 ? 0 : 0), slim = .78 + rnd() * .35; g.strokeStyle = '#2c2118'; g.lineWidth = 9; g.beginPath(); g.moveTo(cx, 1020); g.lineTo(cx, 60); g.stroke();
      if (t < 3) for (let k = 0; k < 5200; k++) { const y = rnd() ** .75, tier = .72 + .28 * Math.sin(y * 62 + t * 2 + rnd()), w = (8 + y ** .92 * 205 * slim) * tier * (.55 + .5 * rnd()), s = rnd() < .5 ? -1 : 1, u = rnd() ** .6, x = cx + s * w * u, yy = 22 + y * 930 + u * u * w * .28, lit = Math.max(0, Math.min(1, .35 - s * u * .35 + rnd() * .5 - y * .12)); g.strokeStyle = `rgb(${24 + lit * 74 | 0},${42 + lit * 86 | 0},${22 + lit * 30 | 0})`; g.lineWidth = 2 + rnd() * 2.4; g.beginPath(); g.moveTo(x - s * 9, yy - 5); g.lineTo(x + s * (7 + rnd() * 8), yy + 4 + rnd() * 9); g.stroke(); }
      else { const blobs = Array.from({ length: 26 }, () => { const a = rnd() * 6.283, r = Math.sqrt(rnd()); return [cx + Math.cos(a) * r * 165, 420 + Math.sin(a) * r * 300, 60 + rnd() * 55]; }).sort((a, b) => b[1] - a[1]); for (const [bx, by, br] of blobs) for (let k = 0; k < 420; k++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * br, x = bx + Math.cos(a) * r, y = by + Math.sin(a) * r, lit = Math.max(0, Math.min(1, .5 - (x - bx) / br * .25 - (y - by) / br * .45 + rnd() * .25)); g.fillStyle = `rgb(${34 + lit * 98 | 0},${54 + lit * 102 | 0},${18 + lit * 38 | 0})`; g.beginPath(); g.ellipse(x, y, 3 + rnd() * 5, 2 + rnd() * 3, rnd() * 3, 0, 7); g.fill(); } } } }
  const treeT = new THREE.CanvasTexture(paint); treeT.colorSpace = THREE.SRGBColorSpace; treeT.anisotropy = 4; const treeMat = new THREE.MeshBasicMaterial({ map: treeT, alphaTest: .4, side: THREE.DoubleSide, color: '#c8cfc0' });
  for (let t = 0; t < 4; t++) { const g = new THREE.PlaneGeometry(.5, 1).translate(0, .49, 0), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setX(i, (uv.getX(i) + t) / 4); const m = new THREE.InstancedMesh(g, treeMat, 70); for (let i = 0; i < 70; i++) { const a = -Math.PI / 2 + (rnd() * 2 - 1) * 1.15, r = 27 + rnd() * 26, h = t === 3 ? 3.4 + rnd() * 3 : 4.5 + rnd() ** 2 * 7.5; o3.position.set(Math.cos(a) * r, -.1, Math.sin(a) * r); o3.rotation.set(0, Math.atan2(-o3.position.x, -o3.position.z), 0); o3.scale.set(h * (t === 3 ? 1.5 : 1), h, 1); o3.updateMatrix(); m.setMatrixAt(i, o3.matrix); } m.frustumCulled = false; meadow.add(m); }

  // ---- Light
  const sun = new THREE.DirectionalLight('#fff0d2', 3); sun.position.set(-3.4, 6, 2.2); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: .5, far: 16 }); sun.shadow.normalBias = .03; scene.add(sun, sun.target);
  const sky = new THREE.HemisphereLight('#cfe2ff', '#5b5230', 1.5), lamp = new THREE.SpotLight('#ffe9c8', 0, 16, .62, 1, 1.3), under = new THREE.PointLight('#ff7a20', 0, 7, 1.2); scene.add(sky, lamp, lamp.target, under);

  const at = (x, z) => { const i = Math.round((x + HALF) / step), k = Math.round((z + HALF) / step); return Math.max(0, Math.min(N - 1, k)) * N + Math.max(0, Math.min(N - 1, i)); };
  const trim = (x, z, size) => { let n = 0; if (V < 3) turfList.forEach(([a, b], i) => { if (!cut[i] && Math.hypot(a - x, b - z) < size) { cut[i] = 1; n++; o3.scale.setScalar(0); o3.updateMatrix(); turf.setMatrixAt(i, o3.matrix); } }); if (n) turf.instanceMatrix.needsUpdate = true; return n; };
  let V = 0; const air = C('#000'), haze = C('#a9c0d8'), base = C('#a9c0d8'), lampC = C('#ffe9c8'), now = { look: LOOKS.topsoil }, tmp = C('#000');
  const out = {
    U, sun, lamp, floor, wall, lid, meadow, get depth() { return V; }, clock,
    height: (x, z) => pos.getY(at(x, z)),
    bands(list) { U.uY.value.fill(1e6); list.slice(-SLOTS).forEach(([y, l], i) => { const k = LOOKS[KEYS[l]]; U.uY.value[i] = y; U.uTint.value[i].set(k.tint); U.uGlow.value[i].set(k.glow); U.uRock.value[i] = k.rock; }); now.look = LOOKS[KEYS[list.at(-1)[1]]]; },
    // Dents the floor. Returns how much turf came off
    dig(x, z, size, depth) { for (let i = 0; i < N * N; i++) { const d = Math.hypot(pos.getX(i) - x, pos.getZ(i) - z) + rough[i] * 1.6; if (d > size * 1.45) continue; if (d < size) { const k = 1 - (d / size) ** 2; dent[i] = Math.max(dent[i] - depth * k, -.55); bare[i] = Math.min(1, bare[i] + k * 1.6); } else dent[i] = Math.min(dent[i] + depth * .22 * (1 - (d / size - 1) / .45) * bare[i], .2); } return trim(x, z, size * 1.25); },
    sink(to) { V = to; if (V > .9) { const k = Math.min(1, (V - .9) / .9); for (let i = 0; i < N * N; i++) if (bare[i] < k) bare[i] = k; if (V < 3) trim(0, 0, PIT * 1.2 * k); } },
    reset(v = 0) { V = v; floor.visible = true; core.visible = false; dent.fill(0); bare.fill(v > .9 ? 1 : 0); cut.fill(0); turfList.forEach(([x, z, w, h], i) => { o3.position.set(x, 0, z); o3.rotation.set(0, i * 2.4, 0); o3.scale.set(w, h, w); o3.updateMatrix(); turf.setMatrixAt(i, o3.matrix); }); turf.instanceMatrix.needsUpdate = true; turf.visible = v < 3; if (v > .02) out.dig(0, 0, Math.min(1.3, .5 + v), .1); out.sink(v); },
    // The end: the floor melts away into light
    under(k) { U.uGlow.value.forEach(c => c.lerp(tmp.set('#ffe9b8').multiplyScalar(2.2), k * .05)); under.intensity = 7 + k * 10; floor.visible = k < .35; core.visible = true; core.material.opacity = Math.min(1, k * 2.6); core.position.y = -V - .25; },
    shadows(on) { sun.castShadow = on; },
    step(dt, eye, target, focus) {
      clock.value += dt; const heal = Math.exp(-dt * (V > 1 ? .5 : .05)); for (let i = 0; i < N * N; i++) dent[i] *= heal;
      for (let i = 0; i < N * N; i++) { const x = pos.getX(i), z = pos.getZ(i), r = Math.hypot(x, z); pos.array[i * 3 + 1] = r > PIT + .1 ? Math.min(-.03, -V) - .04 : Math.min(.008, -V * bare[i] + (dent[i] + rough[i] * .9) * Math.min(1, bare[i])) + (V > .5 ? Math.max(0, r - PIT + .32) * .5 : 0); }
      for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) { const q = k * N + i, l = pos.array[(i ? q - 1 : q) * 3 + 1], r = pos.array[(i < N - 1 ? q + 1 : q) * 3 + 1], u = pos.array[(k ? q - N : q) * 3 + 1], d = pos.array[(k < N - 1 ? q + N : q) * 3 + 1], a = l - r, b = u - d, c = step * 2, n = 1 / Math.hypot(a, b, c); nor.array[q * 3] = a * n; nor.array[q * 3 + 1] = c * n; nor.array[q * 3 + 2] = b * n; } pos.needsUpdate = nor.needsUpdate = true;
      const top = Math.min(0, -V + TALL - 1.5), d = Math.exp(-V / 3.2), inside = Math.min(1, V / 9), L = now.look; wall.position.y = top - TALL / 2 - .004; wall.visible = V > .02; lid.visible = top < 0; lid.position.y = top; dot.scale.setScalar(Math.max(.012, (TALL / (V + 2)) ** 1.1)); meadow.visible = V < 15; dome.visible = !lid.visible;
      day.value = d * .9 + .1 * Math.exp(-V / 14); sun.intensity = 3.1 * Math.exp(-V / 2.2); if (V > 8) sun.castShadow = false; sun.target.position.y = -Math.min(V, 3); sun.position.y = 6 - Math.min(V, 3); scene.environmentIntensity = .25 + .75 * d; sky.intensity = .1 + 1.35 * d;
      air.lerp(tmp.set(L.air), Math.min(1, dt * .8)); haze.copy(base).lerp(air, inside); scene.fog.color.copy(haze); scene.fog.near = 25 - 21 * inside; scene.fog.far = 120 - 102 * inside; scene.background = haze;
      lamp.intensity = 34 * Math.min(1, Math.max(0, V - 1.2) / 5); lamp.position.copy(eye); lamp.position.y += 1.3; lamp.position.z += .5; lamp.target.position.lerp(target, 1 - Math.exp(-dt * 9)); tmp.set(L.glow); const g = Math.max(tmp.r, tmp.g); under.color.lerp(tmp, Math.min(1, dt)); under.intensity += (g * 7 * inside - under.intensity) * Math.min(1, dt); under.position.set(0, -V + .5, -.2);
      const u = U.uCrack.value; if (focus.crack) { u.x = focus.crack.x; u.y = focus.crack.z; u.w = focus.crack.x * 7 + focus.crack.z * 3; u.z += (1 - u.z) * Math.min(1, dt * 12); } else u.z *= Math.exp(-dt * 20); const a = U.uAim.value; a.x = focus.x; a.y = focus.z; a.z = focus.size; a.w += ((focus.show ? 1 : 0) - a.w) * Math.min(1, dt * 8);
    },
  }; out.reset(0); return out;
}
