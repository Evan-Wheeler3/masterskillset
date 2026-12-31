// Grandpa's living room: baked light, live sun, the television, the clock, things that spin and break, and collision.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshBVH } from 'three-mesh-bvh';

export const at = (x, y, z) => new THREE.Vector3(x, z, -y); // Blender to three axes
const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, mix = THREE.MathUtils.lerp, smooth = THREE.MathUtils.smoothstep;

// ---- Something a fly can stand on. `object` may move; the shape is stored in its own axes.
const _m = new THREE.Matrix4(), _p = V(), _hit = { point: V(), distance: 0, faceIndex: 0 }, _a = V(), _b = V(), _c = V(), _ray = new THREE.Ray();
export class Surface {
  constructor(name, position, object) {
    const g = this.geometry = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(position, 3));
    this.bvh = new MeshBVH(g, { maxLeafTris: 8 }); g.computeBoundingSphere();
    this.name = name; this.object = object; this.on = true;
  }
  normal(face, out) {
    const p = this.geometry.attributes.position, i = this.geometry.index;
    _a.fromBufferAttribute(p, i.getX(face * 3)); _b.fromBufferAttribute(p, i.getX(face * 3 + 1)); _c.fromBufferAttribute(p, i.getX(face * 3 + 2));
    return out.subVectors(_c, _b).cross(_a.sub(_b)).normalize();
  }
  /** Nearest point to a world position, within `reach`. */
  closest(world, reach) {
    _p.copy(world); if (this.object) _p.applyMatrix4(_m.copy(this.object.matrixWorld).invert());
    const s = this.geometry.boundingSphere; if (_p.distanceTo(s.center) > s.radius + reach) return null;
    if (!this.bvh.closestPointToPoint(_p, _hit, 0, reach) || _hit.distance > reach) return null;
    const n = this.normal(_hit.faceIndex, V()), point = _hit.point.clone(), away = _p.clone().sub(point);
    if (n.dot(away) < 0) n.negate(); // thin things have two sides
    if (this.object) { point.applyMatrix4(this.object.matrixWorld); n.transformDirection(this.object.matrixWorld); }
    return { surface: this, point, normal: n, distance: _hit.distance };
  }
  ray(from, dir, far) {
    _ray.origin.copy(from); _ray.direction.copy(dir); if (this.object) _ray.applyMatrix4(_m.copy(this.object.matrixWorld).invert());
    const s = this.geometry.boundingSphere; _p.copy(_ray.direction);
    if (_ray.distanceToPoint(s.center) > s.radius) return null;
    const h = this.bvh.raycastFirst(_ray, THREE.DoubleSide, 0, far); if (!h) return null;
    const n = this.normal(h.faceIndex ?? h.face.a, V()); if (n.dot(_p) > 0) n.negate();
    const point = h.point.clone(); if (this.object) { point.applyMatrix4(this.object.matrixWorld); n.transformDirection(this.object.matrixWorld); }
    return { surface: this, point, normal: n, distance: h.distance };
  }
}
/** Loose triangles of a mesh, moved by `matrix`. */
export function soup(mesh, matrix) {
  const g = mesh.geometry, p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, out = new Float32Array(n * 3), v = V();
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, ix ? ix.getX(i) : i); if (matrix) v.applyMatrix4(matrix); v.toArray(out, i * 3); }
  return out;
}
const join = list => { const out = new Float32Array(list.reduce((n, a) => n + a.length, 0)); let i = 0; for (const a of list) { out.set(a, i); i += a.length; } return out; };

// ---- Shader changes shared by everything in the room
const C = THREE.ShaderChunk;
export function patchShaders([x0, x1, z0, z1], depth) {
  // Sun reaches a point only through the window. The mask gives crisp panes; the shadow map adds the bars and furniture.
  C.lights_pars_begin += `
    vec3 worldPoint() { return cameraPosition - vViewPosition * mat3( viewMatrix ); }
    float throughWindow( vec3 dir ) {
      vec3 L = dir * mat3( viewMatrix ), P = worldPoint(); if ( L.z < .02 ) return 0.;
      float m = 1.;
      for ( int i = 0; i < 2; i ++ ) {
        float t = ( ${depth.toFixed(3)} + float( i ) * .15 - P.z ) / L.z; if ( t < 0. ) continue;
        vec2 h = P.xy + L.xy * t, s = vec2( .002 + t * .005 );
        vec2 e = smoothstep( -s, s, h - vec2( ${x0.toFixed(3)}, ${z0.toFixed(3)} ) ) * smoothstep( -s, s, vec2( ${x1.toFixed(3)}, ${z1.toFixed(3)} ) - h ); m *= e.x * e.y;
      }
      return m;
    }`;
  C.lights_fragment_begin = C.lights_fragment_begin
    .replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= throughWindow( directLight.direction );')
    .replace(/(getPointLightInfo\([^;]+;)/, '$1\n#ifdef BAKED\n directLight.color = vec3( 0. );\n#endif\n');
  C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `vec3 CustomToneMapping( vec3 color ) {
    vec3 c = pow( clamp( AgXToneMapping( color ), 0., 1. ), vec3( 1. / 2.2 ) ); c = mix( c, c * c * ( 3. - 2. * c ), .5 );
    float l = dot( c, vec3( .2126, .7152, .0722 ) ); return pow( max( mix( vec3( l ), c, 1.2 ), 0. ), vec3( 2.2 ) ); }`);
}
const grainMap = (() => { // fine fibres, pores and dust that only a fly gets close enough to see
  const n = 256, d = new Uint8Array(n * n * 4), h = new Float32Array(n * n); let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (const [step, gain] of [[1, .45], [2, .4], [5.12, .3], [16, .3], [42.67, .25]]) { const k = Math.round(n / step), g = Float32Array.from({ length: k * k }, rnd);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n * k, v = y / n * k, i = u | 0, j = v | 0, a = smooth(u - i, 0, 1), b = smooth(v - j, 0, 1), q = (p, r) => g[(r % k) * k + p % k];
      h[y * n + x] += gain * (mix(mix(q(i, j), q(i + 1, j), a), mix(q(i, j + 1), q(i + 1, j + 1), a), b) - .5); } }
  for (let i = 0; i < n * n; i++) { const x = i % n, y = i / n | 0, v = h[i]; d[i * 4] = clamp(128 + v * 190, 0, 255); d[i * 4 + 1] = clamp(128 + (h[y * n + (x + 1) % n] - v) * 420, 0, 255); d[i * 4 + 2] = clamp(128 + (h[(y + 1) % n * n + x] - v) * 420, 0, 255); d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
})();
export const dayLight = { value: new THREE.Color(1, 1, 1) }, lampLight = { value: 0 };
function dress(mat, maps, range) {
  mat.onBeforeCompile = s => {
    s.uniforms.grainMap = { value: grainMap };
    let f = s.fragmentShader, head = 'uniform sampler2D grainMap;\n';
    if (range) {
      Object.assign(s.uniforms, { lampMap: { value: maps.lamp }, dayRange: { value: new THREE.Vector2(...range.day) }, lampRange: { value: new THREE.Vector2(...range.lamp) }, dayLight, lampLight });
      head = '#define BAKED\nuniform sampler2D lampMap; uniform vec2 dayRange, lampRange; uniform vec3 dayLight; uniform float lampLight;\n' + head;
      f = f.replace('#include <lights_fragment_maps>', `
        vec3 day = exp2( texture2D( lightMap, vLightMapUv ).rgb * ( dayRange.y - dayRange.x ) + dayRange.x ) * dayLight;
        vec3 lampy = exp2( texture2D( lampMap, vLightMapUv ).rgb * ( lampRange.y - lampRange.x ) + lampRange.x ) * lampLight;
        vec3 baked = day + lampy; irradiance = baked * PI;
        #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
          radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness ) * mix( .25, 1., smoothstep( .01, .35, max( baked.r, baked.b ) ) );
        #endif`);
    }
    f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      float near = 1. - smoothstep( .05, .55, length( vViewPosition ) );
      if ( near > 0. ) { vec3 wn = abs( nonPerturbedNormal * mat3( viewMatrix ) ), wp = cameraPosition - vViewPosition * mat3( viewMatrix );
        vec2 q = wn.x > max( wn.y, wn.z ) ? wp.yz : wn.y > wn.z ? wp.xz : wp.xy; vec3 g = texture2D( grainMap, q * 26. ).rgb - .5;
        diffuseColor.rgb *= 1. + g.r * .55 * near; roughnessFactor = clamp( roughnessFactor + g.r * .35 * near, .05, 1. );
        vec3 T = normalize( dFdx( vViewPosition ) ), B = cross( nonPerturbedNormal, T ); normal = normalize( normal + ( T * g.g + B * g.b ) * .7 * near ); }`);
    s.fragmentShader = head + f;
  };
  mat.customProgramCacheKey = () => (range ? 'baked' : 'free') + (mat.alphaTest > 0);
  return mat;
}

// ---- What is on tonight
function television() {
  const c = document.createElement('canvas'); c.width = 384; c.height = 288; const g = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const men = Array.from({ length: 14 }, (_, i) => ({ x: 60 + (i * 97) % 280, y: 90 + (i * 53) % 150, t: i % 2 })); let ball = { x: 190, y: 160 }, chase = 0, snow = 0, score = [2, 1], last = -1;
  const text = (s, x, y, size, col, al = 'center') => { g.font = `900 ${size}px system-ui, sans-serif`; g.textAlign = al; g.fillStyle = col; g.fillText(s, x, y); };
  function game(t) {
    for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#2f8a3c' : '#359645'; g.fillRect(i * 32, 60, 32, 228); }
    g.fillStyle = '#6a5a56'; g.fillRect(0, 0, 384, 60); for (let i = 0; i < 260; i++) { g.fillStyle = ['#c94', '#d55', '#eee', '#48a', '#333'][i * 7 % 5]; g.fillRect((i * 37) % 384, (i * 13) % 56 + Math.sin(t * 5 + i) * 2, 5, 5); }
    g.strokeStyle = '#ffffffbb'; g.lineWidth = 3; g.strokeRect(14, 70, 356, 206); g.beginPath(); g.moveTo(192, 70); g.lineTo(192, 276); g.stroke(); g.beginPath(); g.arc(192, 173, 36, 0, 7); g.stroke();
    if (Math.floor(t * .9) !== last) { last = Math.floor(t * .9); chase = Math.abs(last * 5) % men.length; }
    const m = men[chase]; ball.x += (m.x + 8 - ball.x) * .07; ball.y += (m.y + 12 - ball.y) * .07;
    men.forEach((p, i) => { const k = i === chase ? .012 : .005; p.x += (ball.x + Math.cos(i * 2.4) * (i === chase ? 5 : 95) - p.x) * k * 2; p.y += (ball.y + Math.sin(i * 2.4) * (i === chase ? 5 : 62) - p.y) * k * 2; p.y = clamp(p.y, 84, 262); p.x = clamp(p.x, 24, 360);
      const s = Math.sin(t * 13 + i) * 4; g.fillStyle = '#0004'; g.beginPath(); g.ellipse(p.x, p.y + 14, 9, 3, 0, 0, 7); g.fill(); g.fillStyle = '#222'; g.fillRect(p.x - 4 + s, p.y + 5, 3, 9); g.fillRect(p.x + 1 - s, p.y + 5, 3, 9); g.fillStyle = p.t ? '#e0342c' : '#f2f2f2'; g.fillRect(p.x - 6, p.y - 7, 12, 13); g.fillStyle = '#d9a077'; g.beginPath(); g.arc(p.x, p.y - 11, 5, 0, 7); g.fill(); });
    g.fillStyle = '#fff'; g.beginPath(); g.arc(ball.x, ball.y, 4, 0, 7); g.fill(); g.fillStyle = '#111c'; g.fillRect(16, 12, 150, 26); text(`RED ${score[0]} - ${score[1]} WHT`, 91, 31, 17, '#ffd23c'); text('LIVE', 350, 31, 15, '#ff5040');
  }
  function advert(t) {
    g.fillStyle = `hsl(${40 + Math.sin(t * 3) * 14} 95% 55%)`; g.fillRect(0, 0, 384, 288); g.save(); g.translate(192, 150); for (let i = 0; i < 16; i++) { g.rotate(Math.PI / 8); g.fillStyle = '#fff3'; g.beginPath(); g.moveTo(0, 0); g.lineTo(300, 40); g.lineTo(300, -40); g.fill(); }
    g.rotate(Math.sin(t * 6) * .3 - .2); g.fillStyle = '#7a1f14'; g.fillRect(-4, 0, 8, 95); g.fillStyle = '#d02c1c'; g.fillRect(-34, -70, 68, 74); g.fillStyle = '#ffd9'; for (let i = 0; i < 25; i++) g.fillRect(-28 + i % 5 * 13, -64 + (i / 5 | 0) * 13, 5, 5); g.restore();
    text('SWAT-O-MATIC', 192, 46, 34, '#7a1f14'); text(Math.floor(t * 2) % 2 ? 'ONLY $9.99!' : 'BUZZ OFF!', 192, 272, 32, '#7a1f14');
  }
  return { tex, jolt() { snow = 1.2; }, draw(t, dt) {
    (t % 34 < 26 ? game : advert)(t); snow = Math.max(0, snow - dt);
    if (snow > 0) for (let i = 0; i < 900; i++) { const v = Math.random() * 255 | 0; g.fillStyle = `rgba(${v},${v},${v},${Math.min(1, snow)})`; g.fillRect(Math.random() * 384, Math.random() * 288, 14, 3); }
    g.fillStyle = '#0002'; for (let y = 0; y < 288; y += 3) g.fillRect(0, y, 384, 1); const b = (t * 60) % 340 - 40; g.fillStyle = '#fff1'; g.fillRect(0, b, 384, 26); tex.needsUpdate = true; } };
}

export async function makeWorld(renderer, info, blob) {
  const scene = new THREE.Scene(), aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy()), [W, D, H] = info.room, [wx0, wx1, wz0, wz1] = info.window;
  patchShaders(info.window, D);
  const small = matchMedia('(pointer: coarse)').matches; // phones get the largest surfaces at half size
  async function texture(name, colour, tile = true) {
    const keep = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }; let bmp = await createImageBitmap(blob(name), keep); if (small && tile && bmp.width >= 1024) { const big = bmp; bmp = await createImageBitmap(big, { ...keep, resizeWidth: big.width / 2, resizeHeight: big.height / 2, resizeQuality: 'high' }); big.close(); }
    const t = new THREE.Texture(bmp);
    t.flipY = false; t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace; if (tile) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.needsUpdate = true; renderer.initTexture(t); bmp.close(); return t;
  }
  const surfaces = {}, lights = {}, made = {};
  for (const [name, m] of Object.entries(info.materials)) { const [b, n, a] = await Promise.all([texture(m.b, true), m.n && texture(m.n, false), texture(m.a, false)]); surfaces[name] = { map: b, normalMap: n || null, roughnessMap: a, metalnessMap: a, roughness: 1, metalness: 1, ...(m.cut && { alphaTest: .45, side: THREE.DoubleSide }) }; }
  for (const n in info.light) lights[n] = { day: await texture(`lm_${n}_day.webp`, false, false), lamp: await texture(`lm_${n}_lamp.webp`, false, false) };
  const material = (name, group) => made[name + group] ??= (() => {
    const p = info.paints[name], spec = surfaces[name] ?? (p ? { color: new THREE.Color(...p.slice(0, 3)), roughness: p[3], metalness: p[4] } : { color: 0x222222, roughness: .5 });
    const m = new THREE.MeshStandardMaterial({ ...spec }); if (['big', 'small', 'trim'].includes(group)) m.side = THREE.DoubleSide; m.shadowSide = THREE.DoubleSide;
    if (lights[group]) { m.lightMap = lights[group].day; m.lightMap.channel = 1; }
    return dress(m, lights[group], info.light[group]);
  })();
  const gltf = await new GLTFLoader().parseAsync(await blob('scene.glb').arrayBuffer(), ''), solid = [], loose = {};
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: .12, roughness: .04, metalness: 0, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 2.5 });
  gltf.scene.updateMatrixWorld(true);
  const names = new Set([...Object.keys(info.light), 'glass', 'tv', 'fan', 'vase', 'sash']), meshes = [];
  gltf.scene.traverse(o => { if (o.isMesh) meshes.push(o); });
  for (const o of meshes) {
    let n = o; while (n && !names.has(n.name)) n = n.parent; const group = n?.name ?? 'trim';
    if (group === 'glass' || /glass/.test(o.material.name)) { o.material = glass; o.renderOrder = 2; solid.push(soup(o, o.matrixWorld)); continue; }
    o.material = material(o.material.name, group); o.castShadow = o.receiveShadow = !['floor', 'ceiling', 'north', 'east', 'west', 'south'].includes(group); o.receiveShadow = true;
    if (['fan', 'vase', 'sash'].includes(group)) (loose[group] ??= []).push(o); else solid.push(soup(o, o.matrixWorld));
    o.matrixAutoUpdate = false;
  }
  scene.add(gltf.scene);
  const group = (name) => { const g = new THREE.Group(); for (const o of loose[name]) { const m = o.matrixWorld.clone(); o.removeFromParent(); m.decompose(o.position, o.quaternion, o.scale); o.matrixAutoUpdate = true; o.updateMatrix(); g.add(o); } return g; };
  const shape = g => { g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(); return join(g.children.map(o => soup(o, new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)))); };
  const list = [new Surface('room', join(solid))];

  // Fan
  const fan = group('fan'), fanShape = shape(fan); fan.position.copy(at(...info.fan)); scene.add(fan); const fanSurface = new Surface('fan', fanShape, fan); list.push(fanSurface);
  // Window: a pane you cannot pass, and a lower sash that slides up at the end
  const sash = group('sash'); scene.add(sash); const pane = (z0, z1, y) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(wx1 - wx0, z1 - z0), glass); m.position.copy(at((wx0 + wx1) / 2, -D - y, (z0 + z1) / 2)); m.renderOrder = 3; return m; };
  const mid = (wz0 + wz1) / 2, upper = pane(mid, wz1, .115); scene.add(upper); sash.add(pane(wz0, mid, .075)); upper.updateMatrixWorld(); list[0] && list.push(new Surface('window', soup(upper, upper.matrixWorld)));
  const sashSurface = new Surface('window', shape(sash), sash); list.push(sashSurface);
  // Vases
  const vaseGroup = group('vase'), vases = info.vases.map((p, i) => { const g = i ? vaseGroup.clone() : vaseGroup, sh = shape(g); g.position.copy(at(...p)); g.rotation.y = i * 2; scene.add(g); const s = new Surface('vase', sh, g); s.vase = i; list.push(s); return { group: g, surface: s, broken: false }; });

  // Television
  const tv = television(), TV = info.tv, tvAt = new THREE.Group(); tvAt.position.copy(at(TV[0], TV[1], TV[2])); tvAt.rotation.y = Math.PI / 2; tvAt.scale.setScalar(TV[3]); scene.add(tvAt);
  const sg = new THREE.PlaneGeometry(.365, .3, 12, 10), sp = sg.attributes.position; for (let i = 0; i < sp.count; i++) { const x = sp.getX(i) / .1825, y = sp.getY(i) / .15; sp.setZ(i, .012 * (1 - x * x * .55 - y * y * .45)); sp.setX(i, sp.getX(i) * (1 - y * y * .03)); sp.setY(i, sp.getY(i) * (1 - x * x * .03)); }
  const screen = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: 0x050505, roughness: .12, emissive: 0xffffff, emissiveMap: tv.tex, emissiveIntensity: 1.1 })); screen.position.set(-.072, .245, .222); tvAt.add(screen); screen.updateWorldMatrix(true, false);
  list.push(new Surface('screen', soup(screen, screen.matrixWorld)));

  // Clock hands
  const cp = at(info.clock[0], info.clock[1], info.clock[2]), clock = new THREE.Group(); clock.position.copy(cp); clock.rotation.y = -Math.PI / 2; scene.add(clock);
  const handMat = new THREE.MeshStandardMaterial({ color: 0x0c0a08, roughness: .35, metalness: .6 }), handOf = (l, w) => { const s = new THREE.Shape(); s.moveTo(-w * .4, -.012); s.lineTo(w * .4, -.012); s.lineTo(w, l * .62); s.lineTo(0, l); s.lineTo(-w, l * .62); const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .001, bevelEnabled: false }), handMat); clock.add(m); return m; };
  const hour = handOf(.066, .0055), minute = handOf(.1, .0038); minute.position.z = .002;

  // Light: the sun, the lamps, and the meadow outside
  const sun = new THREE.DirectionalLight(0xffffff, 0); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -1.35, right: 1.35, top: 1.35, bottom: -1.35, near: .5, far: 13 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .004; sun.shadow.radius = 2.5;
  sun.target.position.copy(at(0, -D, mid)); scene.add(sun, sun.target);
  const flameAt = at(...info.flame), lampA = new THREE.PointLight(new THREE.Color(1, .55, .24), 0, 0, 2), lampB = new THREE.PointLight(new THREE.Color(1, .72, .42), 0, 0, 2); lampA.position.copy(flameAt); lampB.position.copy(at(info.fan[0], info.fan[1], H - .6)); scene.add(lampA, lampB);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(.007, 12, 10).scale(1, 2.6, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 4.2, 1.2) })), bulb = new THREE.Mesh(new THREE.SphereGeometry(.082, 24, 10, 0, 7, 0, 1.25).scale(1, .4, 1).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  flame.position.copy(flameAt).y += .015; bulb.position.copy(at(info.fan[0], info.fan[1], H - .488)); scene.add(flame, bulb);
  const skyTex = await texture('sky.webp', true), sky = new THREE.Mesh(new THREE.SphereGeometry(30, 48, 24).scale(-1, 1, 1), new THREE.MeshBasicMaterial({ map: skyTex, depthWrite: false, fog: false })); sky.rotation.y = info.skyTurn ?? 0; sky.position.y = 1.2; skyTex.repeat.y = -1; sky.renderOrder = -1; scene.add(sky);
  const dust = (() => { const n = 900, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([mix(-1.6, 1.6, Math.random()), Math.random() * 2.3, mix(-.6, 2.4, Math.random())], i * 3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const u = { sunDir: { value: V(0, 1, 1) }, bright: { value: 0 }, px: { value: 900 } }, [a, b, c, d] = info.window;
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `uniform vec3 sunDir; uniform float px; varying float lit; void main() { vec4 w = modelMatrix * vec4( position, 1. ); vec2 h = w.xy + sunDir.xy * ( ${D.toFixed(2)} - w.z ) / max( sunDir.z, .05 );
        lit = step( ${a.toFixed(2)}, h.x ) * step( h.x, ${b.toFixed(2)} ) * step( ${c.toFixed(2)}, h.y ) * step( h.y, ${d.toFixed(2)} ); vec4 v = viewMatrix * w; float s = px * .0016 / - v.z; lit *= min( 1., s / 1.6 ) * smoothstep( .04, .2, - v.z ); gl_PointSize = clamp( s, 1.6, 14. ); gl_Position = projectionMatrix * v; }`,
      fragmentShader: `uniform float bright; varying float lit; void main() { float r = length( gl_PointCoord - .5 ) * 2.; gl_FragColor = vec4( vec3( 1., .9, .7 ) * bright * lit * smoothstep( 1., .2, r ), 1. ); }` })); m.frustumCulled = false; scene.add(m); return m; })();

  const pm = new THREE.PMREMGenerator(renderer); let env = null, envAt = -1, hidden = [];
  function reflect() { hidden.forEach(o => o.visible = false); dust.visible = false; const next = pm.fromScene(scene, .015, .05, 40, { size: 128, position: V(.1, 1.35, .3) }); scene.environment = next.texture; env?.dispose(); env = next; hidden.forEach(o => o.visible = true); dust.visible = true; }

  const w = { scene, info, list, fan, fanSurface, vases, screen, tv, sun, sash, sashSurface, dust, room: { W, D, H }, day: 0, lamp: 0, open: 0, shards: [], reflect, hide: o => hidden.push(o), texture };
  const warm = new THREE.Color(), tint = [[0, .55, .52, .7, .35], [.08, .95, .8, .68, .75], [.3, 1, .97, .92, 1], [.62, 1, .95, .85, 1], [.8, 1, .7, .42, .72], [.9, .62, .42, .52, .3], [1, .16, .2, .42, .16]];
  /** Move the day on: 0 is dawn, 1 is night. */
  w.setDay = (d) => {
    w.day = d; let i = 0; while (i < tint.length - 2 && tint[i + 1][0] < d) i++;
    const a = tint[i], b = tint[i + 1], k = clamp((d - a[0]) / (b[0] - a[0]), 0, 1), q = [1, 2, 3, 4].map(j => mix(a[j], b[j], k)); dayLight.value.setRGB(q[0], q[1], q[2]).multiplyScalar(q[3]);
    const az = mix(-1.02, 1.08, d / .9), alt = .1 + .5 * Math.sin(Math.PI * clamp(d / .9, 0, 1)), L = V(Math.sin(az) * Math.cos(alt), Math.sin(alt), Math.cos(az) * Math.cos(alt));
    sun.position.copy(sun.target.position).addScaledVector(L, 4); const low = 1 - smooth(alt, .1, .45); warm.setRGB(1, mix(.88, .5, low), mix(.7, .2, low)); sun.color.copy(warm); sun.intensity = 21 * smooth(d, 0, .05) * (1 - smooth(d, .84, .9)) * mix(1, .75, low); sun.visible = sun.intensity > .01; w.sunDir = L;
    w.lamp = smooth(d, .8, .88); sky.material.color.setRGB(q[0], q[1], q[2]).multiplyScalar(q[3] * mix(1.7, .5, smooth(d, .8, 1)));
    const h = 6 + d * 15; hour.rotation.z = -h / 12 * Math.PI * 2; minute.rotation.z = -(h % 1) * Math.PI * 2; w.hour = h;
    if (Math.abs(d - envAt) > .03) { envAt = d; lampLight.value = w.lamp; reflect(); w.reflected = true; }
  };
  w.breakVase = (i, push) => {
    const v = vases[i]; if (v.broken) return false; v.broken = true; v.surface.on = false; v.group.visible = false;
    const src = v.group.children[0], tri = soup(src, src.matrixWorld), uv = src.geometry.attributes.uv, ix = src.geometry.index, n = tri.length / 9, seeds = Array.from({ length: 16 }, () => { const k = Math.random() * n | 0; return V(tri[k * 9], tri[k * 9 + 1], tri[k * 9 + 2]); }), bins = seeds.map(() => []);
    for (let t = 0; t < n; t++) { let best = 0, bd = 9; const p = V(tri[t * 9], tri[t * 9 + 1], tri[t * 9 + 2]); seeds.forEach((s, k) => { const d = s.distanceTo(p); if (d < bd) { bd = d; best = k; } }); bins[best].push(t); }
    bins.forEach((b, k) => { if (!b.length) return; const p = new Float32Array(b.length * 9), u = new Float32Array(b.length * 6), c = seeds[k]; b.forEach((t, j) => { for (let q = 0; q < 9; q++) p[j * 9 + q] = tri[t * 9 + q] - c.getComponent(q % 3); for (let q = 0; q < 3; q++) { const e = ix.getX(t * 3 + q); u[j * 6 + q * 2] = uv.getX(e); u[j * 6 + q * 2 + 1] = uv.getY(e); } });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.computeVertexNormals(); const m = new THREE.Mesh(g, src.material.clone()); m.material.side = THREE.DoubleSide; m.material.onBeforeCompile = () => {}; m.castShadow = true; m.position.copy(c); scene.add(m);
      w.shards.push({ m, v: V((Math.random() - .5) * 1.6, 1 + Math.random() * 1.4, (Math.random() - .5) * 1.6).addScaledVector(push, 1.2), s: V(Math.random() * 14 - 7, Math.random() * 14 - 7, Math.random() * 14 - 7), rest: false }); });
    return true;
  };
  w.update = (t, dt) => {
    fan.rotation.y = -t * 1.15; fan.updateMatrixWorld(true); tv.draw(t, dt);
    const fl = 1 + .05 * Math.sin(t * 9.1) * Math.sin(t * 3.7) + .03 * Math.sin(t * 17); lampLight.value = w.lamp * fl; lampA.intensity = 2.1 * w.lamp * fl; lampB.intensity = 2.7 * w.lamp; flame.visible = w.lamp > .02; flame.scale.y = .9 + .15 * fl; bulb.material.color.setRGB(1, .8, .55).multiplyScalar(.12 + 5 * w.lamp);
    dust.material.uniforms.bright.value = .5 * clamp(sun.intensity / 16, 0, 1); dust.material.uniforms.sunDir.value.copy(w.sunDir); dust.material.uniforms.px.value = renderer.domElement.height; dust.rotation.y = Math.sin(t * .05) * .1; dust.position.y = Math.sin(t * .13) * .05;
    sash.position.y = w.open * (mid - wz0 - .07); sash.updateMatrixWorld(true);
    for (const s of w.shards) { if (s.rest) continue; s.v.y -= 9.8 * dt; s.m.position.addScaledVector(s.v, dt); s.m.rotation.x += s.s.x * dt; s.m.rotation.y += s.s.y * dt; s.m.rotation.z += s.s.z * dt; if (s.m.position.y < .02) { s.m.position.y = .02; s.v.y *= -.25; s.v.x *= .5; s.v.z *= .5; s.s.multiplyScalar(.4); if (Math.abs(s.v.y) < .3) s.rest = true; } }
  };
  w.closest = (p, reach, skip) => { let best = null; for (const s of list) { if (!s.on || s === skip) continue; const h = s.closest(p, best ? best.distance : reach); if (h && (!best || h.distance < best.distance)) best = h; } return best; };
  w.ray = (p, dir, far) => { let best = null; for (const s of list) { if (!s.on) continue; const h = s.ray(p, dir, best ? best.distance : far); if (h && (!best || h.distance < best.distance)) best = h; } return best; };
  return w;
}
