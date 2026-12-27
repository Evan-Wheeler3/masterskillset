// Game loop, steering, camera, scoring and screens.
import * as THREE from 'three';
import { shared, HORIZON, FOG, solid, mesh, Grid, C, PAL } from './voxel.js';
import { layout, paintGround, WORLD, rnd } from './town.js';
import { createWreck, windAt } from './wreck.js';
import { createStorm } from './storm.js';
import * as snd from './audio.js';

const $ = i => document.getElementById(i), clamp = (v, a, b) => v < a ? a : v > b ? b : v, HALF = WORLD / 2;
const STEPS = [0, 4000, 17000, 47000, 98000, 160000, 260000];        // debris needed for each rating
// Energy: lost per second, more as the storm grows; won back per voxel, less as it grows.
const TUNE = { drain: 1.3, drainP: 1.25, eat: .012, eatP: .9, wind: 45, windP: 16 };
const phone = matchMedia('(pointer: coarse)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const idle = () => new Promise(r => setTimeout(r));

export async function boot() {
  const canvas = $('view'), renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.info.autoReset = false;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, 1, 1, 4000), sunDir = new THREE.Vector3(.22, .44, .92).normalize();
  const bar = async (t, k) => { $('msg').textContent = t; $('fill').style.width = k * 100 + '%'; await idle(); };
  await bar('Gathering clouds', .15); const storm = createStorm(renderer, scene, camera, { phone }); scene.add(camera);
  const sun = new THREE.DirectionalLight(new THREE.Color(1, .70, .40), 4.1), sky = new THREE.HemisphereLight(new THREE.Color(.50, .62, .70), new THREE.Color(.30, .27, .20), 1.25), bolt = new THREE.PointLight(new THREE.Color(.7, .8, 1), 0, 0, 0);
  sun.castShadow = true; sun.shadow.mapSize.setScalar(phone ? 1536 : 2560); sun.shadow.bias = -.0006; sun.shadow.normalBias = .35; scene.add(sun, sun.target, sky, bolt);
  storm.U.uSun.value.copy(sunDir); const sh = new THREE.Vector2(sunDir.x, sunDir.z).normalize(); shared.uSunH.value.copy(sh); shared.uSun.value.copy(sunDir);

  // ---- ground, crops and grass
  await bar('Laying out the town', .35); const SN = 320, scarData = new Uint8Array(SN * SN), scar = new THREE.DataTexture(scarData, SN, SN, THREE.RedFormat); scar.magFilter = scar.minFilter = THREE.LinearFilter; scar.unpackAlignment = 1; scar.needsUpdate = true; shared.uScar.value = scar;
  let plan = layout(); const paint = paintGround(plan), ground = new THREE.CanvasTexture(paint); ground.colorSpace = THREE.SRGBColorSpace; ground.flipY = false; ground.magFilter = THREE.NearestFilter; ground.minFilter = THREE.LinearMipmapLinearFilter; ground.anisotropy = 8; const pix = paint.getContext('2d').getImageData(0, 0, WORLD * 2, WORLD * 2).data;
  const gg = new THREE.PlaneGeometry(12000, 12000); gg.rotateX(-Math.PI / 2); const gm = new THREE.Mesh(gg, solid({ vertexColors: false, uniforms: { uGround: { value: ground } }, head: 'uniform sampler2D uGround;', extra: `{
    vec2 uv = vWp.xz / uWorld + .5; vec3 g = texture2D(uGround, uv).rgb; vec2 o = abs(vWp.xz) / (uWorld * .5); float inside = step(max(o.x, o.y), 1.);
    vec2 f = floor(vWp.xz / vec2(96., 72.)); float k = h13(vec3(f, 3.)); vec3 far = mix(vec3(.21,.30,.075), k > .66 ? vec3(.46,.31,.09) : k > .4 ? vec3(.11,.19,.05) : vec3(.25,.33,.09), .8);
    float road = step(abs(vWp.x), 5.) + step(abs(vWp.z), 5.); far = mix(far, vec3(.09), min(road, 1.)); g = mix(far, g, inside);
    vec3 c = floor(vVox - vVN * .5 + .001); float h = h13(c + 3.), s = texture2D(uScar, uv).r * inside; float dirt = smoothstep(.30, .55, s + (h - .5) * .45);
    g = mix(g, mix(vec3(.115,.072,.04), vec3(.21,.135,.07), h), dirt); diffuseColor.rgb *= g; }` })); gm.scale.setScalar(.5); gm.receiveShadow = true; gm.frustumCulled = false; scene.add(gm);
  const cropMat = solid({ sway: 2 }), tiled = [], tuft = (g, all, s, far) => {      // in tiles, so those out of view are skipped
    const geo = mesh(g), tiles = new Map(); for (const p of all) { const k = (p[0] + HALF) / 80 | 0, j = (p[1] + HALF) / 80 | 0, id = k + j * 9; if (!tiles.has(id)) tiles.set(id, { c: new THREE.Vector3(k * 80 - HALF + 40, 1, j * 80 - HALF + 40), l: [] }); tiles.get(id).l.push(p); }
    for (const { c, l: list } of tiles.values()) { const m = new THREE.InstancedMesh(geo, cropMat, list.length), q = new THREE.Matrix4(); list.forEach(([x, z, h = 1], i) => { q.makeScale(s, s * h, s).setPosition(x, 0, z); m.setMatrixAt(i, q); const l = .82 + rnd() * .3; m.setColorAt(i, new THREE.Color(l, l, l)); }); m.receiveShadow = true; m.boundingSphere = new THREE.Sphere(c, 62); m.userData = { c, far }; tiled.push(m); scene.add(m); }
  };
  const corn = new Grid(4, 5, 4), wheat = new Grid(4, 2, 4); for (const [x, z] of [[0, 0], [2, 2]]) corn.box(x, 0, z, 1, 4, 1, C.leafD).set(x, 4, z, C.hay).set(x + 1, 2, z, C.leafL).set(x, 3, z + 1, C.leafL); for (const z of [0, 2]) wheat.box(0, 0, z, 4, 1, 1, C.hayD).box(0, 1, z, 4, 1, 1, C.hay);
  const lc = [], lw = [], lg = []; for (const [x, z, w, d, k] of plan.fields) for (let i = 0; i < w - 1; i += 2) for (let j = 0; j < d - 1; j += 2) (k === 'corn' ? lc : lw).push([x + i, z + j, .8 + rnd() * .35]);
  for (let i = 0, n = phone ? 4500 : 10000; i < n; i++) { const x = (rnd() - .5) * WORLD, z = (rnd() - .5) * WORLD; if (!plan.inField(x, z) && plan.clear(x, z, 0)) lg.push([x, z, .6 + rnd()]); }
  tuft(corn, lc, .5, phone ? 260 : 420); tuft(wheat, lw, .5, phone ? 260 : 420); tuft(new Grid(3, 1, 3).set(0, 0, 0, C.leafL).set(1, 0, 2, C.leaf).set(2, 0, 1, C.leafL), lg, .3, phone ? 130 : 220);
  const wg = new THREE.BufferGeometry(), wm = new THREE.LineSegments(wg, new THREE.ShaderMaterial({ uniforms: { uSun: shared.uSun }, vertexShader: 'varying vec3 vWp; void main(){ vWp = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 vWp; uniform vec3 uSun; ${HORIZON} void main(){ gl_FragColor = vec4(.008, .009, .011, 1.); ${FOG} }` })); wm.frustumCulled = false; scene.add(wm); let wires = [];

  // ---- the tornado
  const H = 74, tor = { x: 0, z: 0, vx: 0, vz: 0, R: 4.5, V: TUNE.wind, power: 0, H, on: false, fire: 0, lx: 0, lz: 0, axis: h => { const k = Math.min(1.1, h / H), t = shared.uTime.value, s = Math.sin(Math.min(k, 1) * Math.PI) * U.uLean.value.z; AX[0] = tor.x + tor.lx * k * k + Math.sin(h * .055 - t * 1.1) * s; AX[1] = tor.z + tor.lz * k * k + Math.cos(h * .047 - t * .9) * s; return AX; } }, AX = [0, 0], U = storm.U; U.uH.value = H; U.uT.value = shared.uTor.value; U.uTime = shared.uTime; 
  let S, wreck, mode = 'title', best = 0; try { best = +localStorage.getItem('touchdown.best') || 0; } catch {}
  const dustTo = new THREE.Color(), tmp = new THREE.Vector3();
  const on = {
    crack: (p, k, kind) => { const d = Math.hypot(p.x - camera.position.x, p.z - camera.position.z); snd.crack(kind, k * clamp(1.3 - d / 260, .1, 1)); },
    puff: (x, y, z, s, a) => storm.dust.add({ x, y, z, vx: (Math.random() - .5) * 6, vy: 2 + Math.random() * 3, vz: (Math.random() - .5) * 6, T: 1.2 + Math.random() * 1.4, s, grow: 2.6, c: [.36, .30, .23], a }),
    dust: (g, kind, n) => { const c = { wood: [.42, .31, .21], stone: [.40, .33, .28], metal: [.33, .35, .36], leaf: [.22, .27, .13], soft: [.46, .36, .18], glass: [.36, .38, .38] }[kind]; if (c) dustTo.lerp(tmp2.setRGB(...c), Math.min(.12, n * .004)); },
    taken: b => { const n = b.T.name; S.counts[n] = (S.counts[n] || 0) + 1; eat(b.T.vox * b.s ** 3 * 2.2 + 14, (.9 + b.mass * .35) / (1 + tor.power * TUNE.eatP)); if (n === 'Cow') { snd.moo(); if (S.counts.Cow === 1 || S.counts.Cow % 10 === 0) toast(S.counts.Cow === 1 ? 'Cow!' : S.counts.Cow + ' cows'); } if (n === 'Crop duster') toast('The crop duster is flying again');
      if (b.T.spark) { storm.sparkle(b.p.x, b.T.g.ny * b.s, b.p.z, 26, [.35, 1, .85], 18, .7); storm.glow(b.p.x, 9, b.p.z, .35); snd.crack('metal', .5); wires = wires.filter(w => w[0].body !== b && w[1].body !== b); string(); } },
    slam: (b, n) => { shake = Math.max(shake, clamp(n / 90, 0, .7)); if (b.thrown > 0) S.slams++; },
    leveled: B => { S.leveled++; S.energy = Math.min(100, S.energy + 2 + B.pts); if (B.pts >= 2 || S.leveled === 1) toast(B.name + ' leveled'); shake = Math.max(shake, .25 + B.pts * .05); },
    fuel: B => { storm.fireball(B.cx, 3, B.cz, 1.5); storm.glow(B.cx, 14, B.cz, 1.3); snd.boom(); shake = 1.4; if (Math.hypot(B.cx - tor.x, B.cz - tor.z) < 70) tor.fire = 20; toast('Fire tornado'); },
    water: B => { for (let i = 0; i < 40; i++) storm.dust.add({ x: B.cx + (Math.random() - .5) * 10, y: 24, z: B.cz + (Math.random() - .5) * 10, vx: (Math.random() - .5) * 16, vy: Math.random() * 6, vz: (Math.random() - .5) * 16, g: 16, T: 2.4, s: 3, grow: 2, c: [.55, .72, .80], a: .6 }); tor.fire = 0; },
  }, tmp2 = new THREE.Color();
  const string = () => { const p = []; for (const [a, b] of wires) { const A = a.body, B = b.body, off = A.plan.r ? [0, 1] : [0, 1]; for (const s of [-1.3, 1.3]) { const at = q => [q.p.x + Math.cos(q.plan.r) * s, 8.4, q.p.z - Math.sin(q.plan.r) * s], u = at(A), v = at(B); let l = u; for (let i = 1; i <= 5; i++) { const t = i / 5, m = [u[0] + (v[0] - u[0]) * t, 8.4 - 4 * t * (1 - t) * 1.3, u[2] + (v[2] - u[2]) * t]; p.push(...l, ...m); l = m; } } } wg.dispose(); wg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); };
  const eat = (mass, energy) => { S.mass += mass; S.energy = Math.min(100, S.energy + energy); };

  function reset() {
    if (wreck) { wreck.dispose(); plan = layout(); } wreck = createWreck(scene, plan, { pieces: phone ? 2800 : 5200, maxBodies: phone ? 90 : 150 }, on); wires = plan.wires.map(([a, b]) => [plan.props[a], plan.props[b]]); string();
    scarData.fill(0); scar.needsUpdate = true; storm.dust.clear(); storm.sparks.clear(); S = { mass: 0, energy: 70, t: 0, counts: {}, leveled: 0, slams: 0, rank: 0, cool: 0, gone: 0, topV: 40, hint: 0 };
    Object.assign(tor, { x: -122, z: 232, vx: 0, vz: 0, R: 4.5, V: TUNE.wind, power: 0, on: true, fire: 0, lx: 0, lz: 0 }); dustTo.setRGB(.42, .33, .22); view.yaw = .95; view.off = 0; fade = 1;
  }

  // ---- steering
  const keys = new Set(), stick = { id: null, x0: 0, y0: 0, x: 0, y: 0 }, look = { id: null, x: 0 }, view = { yaw: .95, off: 0, zoom: 1, lift: 0 }; let shake = 0, fade = 1, flung = 0;
  const throwIt = () => { if (mode !== 'play' || S.cool > 0) return; const f = [-Math.sin(view.yaw), -Math.cos(view.yaw)], sp = Math.hypot(tor.vx, tor.vz), d = sp > 5 ? { x: tor.vx / sp, z: tor.vz / sp } : { x: f[0], z: f[1] }; const n = wreck.fling(tor, d); if (n < 3) return; S.cool = 3.2; S.threw = true; snd.whoosh(); shake = Math.max(shake, .6); storm.glow(tor.x, 25, tor.z, .5); };
  addEventListener('keydown', e => { if (e.target.closest?.('button') && (e.code === 'Space' || e.code === 'Enter') && mode !== 'play') return; if (/Arrow|Space/.test(e.code)) e.preventDefault(); if (e.repeat) return; keys.add(e.code); if (e.code === 'Space') throwIt(); if (e.code === 'Escape' || e.code === 'KeyP') pause(mode === 'play'); }); addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
  canvas.addEventListener('pointerdown', e => { try { canvas.setPointerCapture(e.pointerId); } catch {} if (e.pointerType === 'mouse') { look.id = e.pointerId; look.x = e.clientX; look.y = e.clientY; } else if (stick.id === null) { Object.assign(stick, { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0 }); const j = $('stick'); j.hidden = mode !== 'play'; j.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; $('knob').style.transform = ''; } else { look.id = e.pointerId; look.x = e.clientX; look.y = e.clientY; } });
  canvas.addEventListener('pointermove', e => { if (e.pointerId === look.id) { view.yaw -= (e.clientX - look.x) * .006; view.lift = clamp(view.lift + (e.clientY - look.y) * .12, -14, 60); look.x = e.clientX; look.y = e.clientY; } else if (e.pointerId === stick.id) { const dx = e.clientX - stick.x0, dy = e.clientY - stick.y0, l = Math.hypot(dx, dy) || 1, k = Math.min(1, l / 56); stick.x = dx / l * k; stick.y = dy / l * k; $('knob').style.transform = `translate(${stick.x * 44}px,${stick.y * 44}px)`; } });
  const up = e => { if (e.pointerId === look.id) look.id = null; if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; $('stick').hidden = true; } }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('wheel', e => { e.preventDefault(); view.zoom = clamp(view.zoom * Math.exp(e.deltaY * .001), .6, 1.8); }, { passive: false }); canvas.addEventListener('contextmenu', e => e.preventDefault());
  $('throw').addEventListener('pointerdown', e => { e.preventDefault(); throwIt(); }); $('pause').onclick = () => pause(mode === 'play'); $('sound').onclick = () => { snd.setMuted(!snd.muted); $('sound').textContent = snd.muted ? 'Sound off' : 'Sound on'; };
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });

  // ---- screens
  const set = m => { mode = m; document.body.dataset.mode = m; };
  function pause(v) { if (v && mode === 'play') { set('pause'); snd.sleep(true); $('resume').focus({ preventScroll: true }); } else if (!v && mode === 'pause') { set('play'); snd.sleep(false); } }
  let toasts = 0; function toast(t, big) { const e = document.createElement('p'); e.textContent = t; if (big) e.className = 'big'; const box = $('toasts'); while (box.children.length > 2) box.firstChild.remove(); box.append(e); toasts++; setTimeout(() => e.remove(), big ? 2600 : 2000); }
  function play() { snd.start(); if (mode === 'end') reset(); set('play'); $('toasts').textContent = ''; snd.siren(); document.activeElement?.blur(); }
  function finish(won) {
    set('end'); tor.on = false; const pct = Math.round(wreck.share() * 100), rec = pct > best; if (rec) { best = pct; try { localStorage.setItem('touchdown.best', best); } catch {} }
    $('endT').textContent = won ? 'Nothing left standing' : 'The storm blew itself out'; $('endP').textContent = pct + '%'; $('endB').textContent = rec ? 'of the town destroyed. Your best yet.' : `of the town destroyed. Your best is ${best}%.`;
    const c = S.counts, trees = (c.Tree || 0) + (c.Bush || 0), rows = [['Strongest', `EF${S.rank}, ${Math.round(S.topV * 2.237)} mph`], ['On the ground', `${S.t / 60 | 0}:${String(S.t % 60 | 0).padStart(2, 0)}`], ['Buildings leveled', `${S.leveled} of ${wreck.buildings.length}`], ['Cars and trucks', (c.Car || 0) + (c.Pickup || 0) + (c.Tractor || 0)], ['Trees uprooted', trees], ['Cows relocated', c.Cow || 0]];
    $('stats').replaceChildren(...rows.flatMap(([a, b]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = a; d.textContent = b; return [t, d]; }));
  }
  $('go').onclick = play; $('again').onclick = play; $('resume').onclick = () => pause(false); $('quit').onclick = () => { snd.sleep(false); finish(false); };

  // ---- one step of the game
  let scarT = 0, ambient = 4;
  function paintScar() { const r = tor.R * 1.35 + 1, x0 = Math.floor((tor.x - r + HALF) / 2), x1 = Math.ceil((tor.x + r + HALF) / 2), z0 = Math.floor((tor.z - r + HALF) / 2), z1 = Math.ceil((tor.z + r + HALF) / 2); let fresh = 0; for (let k = Math.max(0, z0); k <= Math.min(SN - 1, z1); k++) for (let i = Math.max(0, x0); i <= Math.min(SN - 1, x1); i++) { const d = Math.hypot(i * 2 + 1 - HALF - tor.x, k * 2 + 1 - HALF - tor.z) / r; if (d < 1) { const v = 255 * Math.min(1, (1 - d) * 2.2) | 0, o = i + SN * k; if (v > scarData[o]) { if (scarData[o] < 90 && v >= 90) fresh += plan.inField(i * 2 - HALF, k * 2 - HALF) ? 1 : .15; scarData[o] = v; } } } scar.needsUpdate = true; if (mode === 'play') eat(fresh * 5, fresh * .06); }
  function sim(dt) {
    const T = shared.uTime.value; let ix = 0, iy = 0;
    if (mode === 'play') {
      ix = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + stick.x; iy = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - stick.y; const l = Math.hypot(ix, iy); if (l > 1) { ix /= l; iy /= l; }
      if (look.id === null) view.yaw -= ix * dt * (.55 + .35 * Math.max(0, iy)); if (keys.has('KeyQ')) view.yaw += dt * 1.4; if (keys.has('KeyE')) view.yaw -= dt * 1.4;
      S.t += dt; S.cool -= dt; S.energy -= dt * (TUNE.drain + tor.power * TUNE.drainP); const g = wreck.gone(), d = g - S.gone; S.gone = g; if (d) eat(d, d * TUNE.eat / (1 + tor.power * TUNE.eatP));
      let r = S.rank; while (r < 5 && S.mass >= STEPS[r + 1]) r++; if (r > S.rank) { S.rank = r; S.energy = Math.min(100, S.energy + 25); toast('EF' + r, true); snd.rank(); strike(tor.x + (Math.random() - .5) * 60, tor.z + (Math.random() - .5) * 60); shake = 1; }
      const f = clamp((S.mass - STEPS[S.rank]) / (STEPS[S.rank + 1] - STEPS[S.rank]), 0, 1); tor.power += (Math.min(5.4, S.rank + f * .9) - tor.power) * Math.min(1, dt * .8);
      if (S.energy <= 0) finish(false); else if (wreck.share() > .9) finish(true);
    }
    const sp = 16 + tor.power * 1.1, s = Math.sin(view.yaw), c = Math.cos(view.yaw), wx = (-s * iy + c * ix) * sp, wz = (-c * iy - s * ix) * sp, k = Math.min(1, dt * 1.9); tor.vx += (wx - tor.vx) * k; tor.vz += (wz - tor.vz) * k; tor.x += tor.vx * dt; tor.z += tor.vz * dt; const E = HALF - 14; if (Math.abs(tor.x) > E) { tor.x = clamp(tor.x, -E, E); tor.vx = 0; } if (Math.abs(tor.z) > E) { tor.z = clamp(tor.z, -E, E); tor.vz = 0; }
    fade = clamp(fade + (tor.on ? dt * .8 : -dt * .32), 0, 1); tor.R = (4.5 + tor.power * 2.5) * (.25 + .75 * fade) * (mode === 'play' && S.energy < 18 ? .82 + .1 * Math.sin(T * 5) : 1); tor.V = TUNE.wind + tor.power * TUNE.windP; S.topV = Math.max(S.topV, tor.V); tor.fire = Math.max(0, tor.fire - dt);
    const lk = Math.min(1, dt * .9); tor.lx += (clamp(tor.vx * .95, -24, 24) + Math.sin(T * .31) * 7 - tor.lx) * lk; tor.lz += (clamp(tor.vz * .95, -24, 24) + Math.cos(T * .23) * 7 - tor.lz) * lk;
    U.uLean.value.set(tor.lx, tor.lz, 2.2 + tor.power * .5, 0); U.uFire.value = shared.uFire.value = Math.min(1, tor.fire / 2) * fade; U.uOn.value = fade; U.uDust.value.lerp(dustTo, Math.min(1, dt * 1.2)); shared.uTor.value.set(tor.x, tor.z, tor.R, tor.V * fade); U.uSpin.value = 1;
    { const o = 4 * (clamp((tor.x + HALF) * 2 | 0, 0, WORLD * 2 - 1) + WORLD * 2 * clamp((tor.z + HALF) * 2 | 0, 0, WORLD * 2 - 1)); tmp2.setRGB(pix[o] / 255, pix[o + 1] / 255, pix[o + 2] / 255, THREE.SRGBColorSpace).lerp(tmp3, .6); dustTo.lerp(tmp2, dt * .25); }
    if (tor.on && (scarT -= dt) < 0) { scarT = .06; paintScar(); }
    wreck.step(dt, tor); if (tor.fire > 0 && fade > .3) for (let i = 0; i < 3; i++) { const a = Math.random() * 6.28, r = tor.R * (1 + Math.random() * 1.4); storm.sparks.add({ x: tor.x + Math.cos(a) * r, y: Math.random() * 14, z: tor.z + Math.sin(a) * r, vx: Math.sin(a) * 26, vy: 8 + Math.random() * 16, vz: -Math.cos(a) * 26, T: .8 + Math.random(), s: .3 + Math.random() * .5, c: [1, .45, .1], a: 4 }); }
    if ((ambient -= dt) < 0) { ambient = 5 + Math.random() * 8; const a = Math.random() < .7 ? view.yaw + (Math.random() - .5) * 1.1 : Math.random() * 6.28, r = 150 + Math.random() * 260; strike(tor.x - Math.sin(a) * r, tor.z - Math.cos(a) * r); }
    const f = storm.step(dt), F = U.uFlash.value; bolt.position.set(F.x, 34, F.z); bolt.intensity = f * 2.6; shake = Math.max(0, shake - dt * 1.6); snd.storm(tor.power, fade * (mode === 'title' ? .5 : 1), T);
  }
  const tmp3 = new THREE.Color(.34, .25, .16);
  function strike(x, z) { storm.bolt(x, z, [x + (Math.random() - .5) * 60, H + 4, z + (Math.random() - .5) * 60]); snd.thunder(clamp(Math.hypot(x - tor.x, z - tor.z) / 420, 0, 1)); }

  const eye = new THREE.Vector3(), aim = new THREE.Vector3(); let first = true;
  function frameCamera(dt) {
    const T = shared.uTime.value, tall = innerHeight > innerWidth, title = mode === 'title'; const yaw = title ? .95 + Math.sin(T * .07) * .35 : view.yaw, dist = (title ? 88 : (66 + tor.R * 4.2) * view.zoom) * (tall ? 1.05 : 1), high = title ? 11 : 24 + tor.R * 1.7 + view.lift, side = title ? (tall ? 0 : -26) : 0;
    const s = Math.sin(yaw), c = Math.cos(yaw); tmp.set(tor.x + s * dist, high, tor.z + c * dist); const k = first ? 1 : 1 - Math.exp(-dt * (mode === 'play' ? 5 : 2)); eye.lerp(tmp, k); tmp.set(tor.x + c * side, title ? (tall ? 24 : 33) : 20 + tor.R * .9 - view.lift * .1, tor.z - s * side); aim.lerp(tmp, k); first = false;
    camera.position.copy(eye); const q = calm ? 0 : shake * shake * 1.1 + (mode === 'play' ? tor.power * .025 : 0); camera.position.x += Math.sin(T * 47) * q; camera.position.y = Math.max(2, camera.position.y + Math.sin(T * 53 + 1) * q); camera.lookAt(aim); const fov = tall ? 70 : 58; if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
    const e = 78 + tor.R * 4, o = sun.shadow.camera; if (Math.abs(o.right - e) > 4) { o.left = o.bottom = -e; o.right = o.top = e; o.near = 10; o.far = 460; o.updateProjectionMatrix(); } const g = 4, tx = Math.round((tor.x - s * 18) / g) * g, tz = Math.round((tor.z - c * 18) / g) * g; sun.target.position.set(tx, 0, tz); sun.position.set(tx, 0, tz).addScaledVector(sunDir, 230);
  }
  let hudT = 0; function hud(dt) {
    if ((hudT -= dt) > 0) return; hudT = .1; $('ef').textContent = 'EF' + S.rank; $('mph').textContent = Math.round(tor.V * 2.237) + ' mph'; $('grow').style.width = (S.rank >= 5 ? 100 : clamp((S.mass - STEPS[S.rank]) / (STEPS[S.rank + 1] - STEPS[S.rank]), 0, 1) * 100) + '%'; $('energy').style.width = clamp(S.energy, 0, 100) + '%'; $('energyBox').classList.toggle('low', S.energy < 25); $('town').textContent = Math.floor(wreck.share() * 100) + '%';
    const n = wreck.held(), ready = S.cool <= 0 && n + wreck.pieces() * .15 >= 3; $('throw').classList.toggle('ready', ready); $('load').textContent = n ? n + ' big pieces' : 'Pick things up'; if (mode === 'play') { const h = S.t < 7 ? (phone ? 'Drag anywhere to steer' : 'Steer with W A S D or the arrows. Drag to look around.') : !S.threw && n > 5 && S.t > 12 ? (phone ? 'Tap Throw to hurl what you carry' : 'Press Space to hurl what you carry') : S.energy < 25 ? 'Losing strength. Hit something big.' : ''; if ($('hint').textContent !== h) $('hint').textContent = h; }
  }

  // ---- drawing and picture size
  let scale = 1, acc = 0, cnt = 0; const cap = () => Math.min(devicePixelRatio || 1, phone ? 1.6 : 1.75);
  function resize() { const w = innerWidth, h = innerHeight, r = cap() * scale; renderer.setPixelRatio(1); renderer.setSize(w * r, h * r, false); camera.aspect = w / h; camera.updateProjectionMatrix(); storm.size(w * r, h * r, phone ? .42 : .5); } addEventListener('resize', resize);
  const draw = () => { for (const m of tiled) m.visible = m.userData.c.distanceTo(camera.position) < m.userData.far; renderer.info.reset(); renderer.shadowMap.needsUpdate = !phone || U.uFrame.value % 2 === 0; storm.draw(); };
  await bar('Building the town', .6); reset(); resize(); frameCamera(0); await bar('Warming up', .85); for (let i = 0; i < 20; i++) sim(1 / 30); draw(); await idle();
  document.body.dataset.mode = 'title'; $('go').focus({ preventScroll: true });
  let last = performance.now(); const test = /[?&]test/.test(location.search);
  function loop(now) {
    requestAnimationFrame(loop); const raw = now - last; last = now; if (mode === 'pause') return; const dt = Math.min(.04, raw / 1000); sim(dt); frameCamera(dt); hud(dt); draw();
    if (raw < 200) { acc += raw; if (++cnt === 50) { const m = acc / cnt; acc = cnt = 0; const o = scale; if (m > 22) scale = Math.max(.5, scale * .86); else if (m < 12.5) scale = Math.min(1, scale * 1.08); if (Math.abs(o - scale) > .01) resize(); } }
  }
  if (!test) requestAnimationFrame(loop);
  window.game = { tor, TUNE, STEPS, get S() { return S; }, get wreck() { return wreck; }, get mode() { return mode; }, storm, camera, renderer, view, keys, sim, frameCamera, hud, draw, play, finish, throwIt, strike, reset, on, set scale(v) { scale = v; resize(); } };
}
