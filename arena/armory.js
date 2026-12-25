// The armory under the arena: its own small scene, lit by light that was baked in Blender.
// The view glides from one piece to the next; the page's buttons say which.
export async function makeArmory({ THREE, info, blobs, loader, renderer, texture, stock, surfaces }) {
  const A = info.armory, scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, .05, 30), V = (x, y, z) => new THREE.Vector3(x, y, z);
  scene.background = new THREE.Color(0x050302);
  const flicker = { value: 1 };
  // The baked pictures hold brightness on a logarithmic scale
  const baked = (mat, [lo, hi]) => { mat.onBeforeCompile = s => {
    s.uniforms.lmRange = { value: new THREE.Vector2(lo, hi) }; s.uniforms.flicker = flicker;
    s.fragmentShader = 'uniform vec2 lmRange; uniform float flicker;\n' + s.fragmentShader.replace('#include <lights_fragment_maps>', `
      vec3 lit = exp2( texture2D( lightMap, vLightMapUv ).rgb * ( lmRange.y - lmRange.x ) + lmRange.x ) * flicker; irradiance = lit * PI;
      #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
        radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
      #endif`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      float seen = smoothstep( .02, .5, max( lit.r, lit.b ) ); reflectedLight.directDiffuse = vec3( 0. ); reflectedLight.directSpecular *= seen; reflectedLight.indirectSpecular *= mix( .3, 1., seen );`);
  }; mat.customProgramCacheKey = () => 'baked'; return mat; };
  const lights = {}, looks = {};
  for (const n of Object.keys(A.light)) { lights[n] = await texture(`lm_armory_${n}.webp`, false); lights[n].channel = 1; }
  for (const [n, m] of Object.entries(A.room)) { const s = surfaces[n]; looks[n] = s ? { map: s.map, normalMap: s.normalMap, roughnessMap: s.roughnessMap, metalnessMap: s.metalnessMap } : { map: await texture(m.b, true), normalMap: await texture(m.n), roughnessMap: await texture(m.a) }; looks[n].metalnessMap = looks[n].roughnessMap; }
  const room = (await loader.parseAsync(await blobs['armory.glb'].arrayBuffer(), '')).scene, glass = new THREE.MeshStandardMaterial({ color: 0xffc27a, transparent: true, opacity: .13, roughness: .08, depthWrite: false });
  room.traverse(o => { if (!o.isMesh) return; let n = o; while (n && !(n.name in lights) && n.name !== 'glass') n = n.parent; if (n.name === 'glass') { o.material = glass; return; }
    const L = looks[o.material.name]; o.material = baked(new THREE.MeshStandardMaterial({ ...(L ?? { color: 0x0b0b0d }), roughness: L ? 1 : .5, metalness: L ? 1 : 0, lightMap: lights[n.name], side: n.name === 'props' ? THREE.DoubleSide : THREE.FrontSide }), A.light[n.name]); });
  scene.add(room);

  // Lanterns
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [t, a, k] of [[0, 1, 190], [.12, .55, 150], [.4, .12, 110], [1, 0, 90]]) q.addColorStop(t, `rgba(255,${k},${k / 2.4 | 0},${a})`); g.fillStyle = q; g.fillRect(0, 0, 128, 128);
  const halo = new THREE.CanvasTexture(c); halo.colorSpace = THREE.SRGBColorSpace;
  const lamps = A.lamps.map(([x, y, z, watts], i) => {
    const flame = new THREE.Mesh(new THREE.SphereGeometry(.013, 10, 8).scale(1, 1.9, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(60, 26, 7) })), glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: new THREE.Color(1.6, 1.3, 1), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })), light = new THREE.PointLight(new THREE.Color(1, .62, .3), watts / 7, 0, 2);
    glow.scale.setScalar(.7); for (const o of [flame, glow, light]) { o.position.set(x, y, z); scene.add(o); } return { light, glow, base: light.intensity, seed: i * 17.3 };
  });
  { const pm = new THREE.PMREMGenerator(renderer), spots = [V(.3, 1.5, 1.6)]; scene.environment = pm.fromScene(scene, .02, .05, 30, { size: 256, position: spots[0] }).texture; scene.environmentIntensity = 1.5; pm.dispose(); }
  const spot = new THREE.SpotLight(0xffe2bd, 0, 0, .5, .8, 2); scene.add(spot, spot.target); // picks out the piece you are looking at

  // The stock on the wall
  const pieces = {}, box = new THREE.Box3(), m4 = new THREE.Matrix4();
  for (const [id, where] of Object.entries(A.where)) {
    const o = stock(id), home = new THREE.Object3D(); m4.fromArray(where); m4.decompose(home.position, home.quaternion, home.scale); o.position.copy(home.position); o.quaternion.copy(home.quaternion); o.scale.copy(home.scale);
    o.traverse(x => { if (x.isMesh) x.userData.id = id; }); scene.add(o); o.updateMatrixWorld(true); box.setFromObject(o);
    pieces[id] = { o, home, centre: box.getCenter(V()), size: box.getSize(V()), out: 0 };
  }

  let chosen = 'sword', time = 0, snap = true; const eye = V(), aim = V(), goalEye = V(), goalAim = V(), turn = new THREE.Quaternion(), UP = V(0, 1, 0), ray = new THREE.Raycaster(), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const view = { left: 0, top: 0, right: 0, bottom: 0 }; // how much of the screen the page's own panels cover, as shares
  return {
    scene, camera, pieces, view,
    show(id) { chosen = id; },
    snap() { snap = true; },
    at(x, y) { // which piece is under the finger
      ray.setFromCamera({ x: x / innerWidth * 2 - 1, y: 1 - y / innerHeight * 2 }, camera); const h = ray.intersectObjects(Object.values(pieces).map(p => p.o), true)[0]; return h?.object.userData.id ?? null;
    },
    frame(dt, wide = false) { // wide: the whole wall, behind the start screen
      time += dt; const p = pieces[chosen], k = snap ? 1 : 1 - Math.exp(-dt * 5.5);
      const w = 1 - view.left - view.right, h = 1 - view.top - view.bottom, half = Math.tan(camera.fov * Math.PI / 360), room = camera.aspect * w;
      const far = wide ? 3.1 : Math.min(3.7, Math.max(.75, Math.max((p.size.y * 1.35 + .12) / (2 * half * h), (p.size.x * 1.22 + .1) / (2 * half * room)) + p.size.z / 2));
      const c = wide ? V(-.35, 1.45, 0) : p.centre; goalAim.copy(c); goalEye.set(Math.max(-2.5, Math.min(2.9, c.x * .97)) + (still ? 0 : Math.sin(time * .35) * .05), c.y + (wide ? .1 : .1 * far), c.z + far); goalEye.y = Math.min(2.6, goalEye.y);
      eye.lerp(goalEye, k); aim.lerp(goalAim, k); camera.position.copy(eye); camera.up.copy(UP); camera.lookAt(aim);
      const W = innerWidth, H = innerHeight; if (wide) camera.clearViewOffset(); else camera.setViewOffset(W, H, (view.right - view.left) / 2 * W, (view.bottom - view.top) / 2 * H, W, H);
      for (const [id, q] of Object.entries(pieces)) { // the chosen piece comes off the wall a little and turns in the light
        q.out += ((id === chosen && !wide ? 1 : 0) - q.out) * (snap ? 1 : 1 - Math.exp(-dt * 7)); q.o.position.copy(q.home.position); q.o.position.z += q.out * .13; q.o.quaternion.copy(q.home.quaternion);
        if (q.out > .001 && !still) { const long = q.size.x > q.size.y * 2.2; q.o.quaternion.premultiply(turn.setFromAxisAngle(long ? V(1, 0, 0) : UP, Math.sin(time * .9) * q.out * (long ? .45 : .3))); }
      }
      spot.position.copy(p.centre).add(V(.35, .9, 1.5)); spot.target.position.copy(p.centre); spot.intensity += ((wide ? 0 : 9) - spot.intensity) * k;
      let f = 0; for (const l of lamps) { const v = still ? 1 : 1 + Math.sin(time * 9 + l.seed) * .025 + Math.sin(time * 23 + l.seed * 2) * .02 + Math.sin(time * 3.1 + l.seed) * .03; l.light.intensity = l.base * v; f += v / lamps.length; } flicker.value = f;
      snap = false; camera.updateMatrixWorld(true);
    },
  };
}
