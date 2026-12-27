// Game loop, steering, camera, abilities and screens. What things cost and do is in progress.js.
import * as THREE from 'three';
import { shared, HORIZON, FOG, solid, mesh, Grid, C, PAL } from './voxel.js';
import { layout, paintGround, WORLD, rnd } from './town.js';
import { createWreck, WORTH } from './wreck.js';
import { createStorm } from './storm.js';
import { SKIES, LINEAR, UPGRADES, fresh, restore, stats, offer, rating, goalDone, money } from './progress.js';
import * as snd from './audio.js';

const $ = i => document.getElementById(i), clamp = (v, a, b) => v < a ? a : v > b ? b : v, HALF = WORLD / 2;
// Seconds of life won back: per voxel broken and per thing picked up, less as the storm grows. tire: how fast it ages.
const TUNE = { voxel: .009, thing: .55, mass: .22, power: 2.4, tire: 1.1, hunger: .55 };   // hunger: the most it can win back per second, so no storm lasts forever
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
  const sh = new THREE.Vector2(sunDir.x, sunDir.z).normalize(); shared.uSunH.value.copy(sh); shared.uSun.value.copy(sunDir);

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
  const wg = new THREE.BufferGeometry(), wm = new THREE.LineSegments(wg, new THREE.ShaderMaterial({ uniforms: { uSun: shared.uSun, uHz: shared.uHz, uHzm: shared.uHzm, uHzg: shared.uHzg }, vertexShader: 'varying vec3 vWp; void main(){ vWp = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 vWp; uniform vec3 uSun; ${HORIZON} void main(){ gl_FragColor = vec4(.008, .009, .011, 1.); ${FOG} }` })); wm.frustumCulled = false; scene.add(wm); let wires = [];

  // where the funnel will land: a low wall of light
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 48, 1, true).translate(0, .5, 0), new THREE.ShaderMaterial({ transparent: true, premultipliedAlpha: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: shared.uTime }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; uniform float t; void main(){ float v = 1. - u.y, a = v * v * (.35 + .65 * step(.4, fract(u.x * 16. + t * .7))) + smoothstep(.12, .0, u.y); gl_FragColor = vec4(vec3(1.3, 1.15, .75) * a, 0.); }' })); ring.frustumCulled = false; scene.add(ring);

  // ---- the tornado. drop: 0 is a cloud, 1 is on the ground
  const H = 74, AX = [0, 0], U = storm.U; U.uH.value = H;
  const tor = { x: 0, z: 0, vx: 0, vz: 0, R: 2.4, V: 36, power: 0, grip: 4, fling: 0, hail: 0, H, on: false, fire: 0, lx: 0, lz: 0, drop: 0, axis: h => { const k = Math.min(1.1, h / H), t = shared.uTime.value, s = Math.sin(Math.min(k, 1) * Math.PI) * U.uLean.value.z; AX[0] = tor.x + tor.lx * k * k + Math.sin(h * .055 - t * 1.1) * s; AX[1] = tor.z + tor.lz * k * k + Math.cos(h * .047 - t * .9) * s; return AX; } };
  let save = fresh(), S, L, wreck, mode = 'title', spoiled = false; try { save = restore(localStorage.getItem('touchdown.save')); } catch {}
  const store = () => { try { localStorage.setItem('touchdown.save', JSON.stringify(save)); } catch {} };
  const dustTo = new THREE.Color(), tmp = new THREE.Vector3(), tmp2 = new THREE.Color(), tmp3 = new THREE.Color(.34, .25, .16);

  // ---- the sky slides from one state to the next
  const now = {}; for (const k of LINEAR) now[k] = [...SKIES[save.sky][k]]; for (const k of ['cover', 'disc', 'sun', 'hemi', 'rain', 'bolts']) now[k] = SKIES[save.sky][k];
  function paintSky(dt) {
    const T = SKIES[save.sky], k = 1 - Math.exp(-dt * .9); for (const n of LINEAR) for (let i = 0; i < 3; i++) now[n][i] += (T[n][i] - now[n][i]) * k; for (const n of ['cover', 'disc', 'sun', 'hemi', 'rain', 'bolts']) now[n] += (T[n] - now[n]) * k;
    shared.uHz.value.setRGB(...now.hz); shared.uHzm.value.setRGB(...now.hzm); shared.uHzg.value.setRGB(...now.hzg); U.uZen.value.setRGB(...now.zen); U.uCa.value.setRGB(...now.ca); U.uCb.value.setRGB(...now.cb); U.uSunC.value.setRGB(...now.sunC); U.uCover.value = now.cover; U.uDisc.value = now.disc; U.uRainy.value = Math.min(1, now.rain * 4); U.uOpen.value = clamp(1.15 - now.cover * 1.1, 0, 1);
    sun.color.setRGB(...now.sunC); sun.intensity = now.sun; sky.color.setRGB(...now.hs); sky.groundColor.setRGB(...now.hg); sky.intensity = now.hemi; storm.rain.material.uniforms.a.value = now.rain; storm.rain.visible = now.rain > .01; shared.uShade.value.set(now.disc * .9, .5 * clamp(1.2 - now.cover, 0, 1));
  }

  const earn = v => { S.earned += v; save.cash += v; save.earned += v; };
  function goal(kind, n = 1) { const g = SKIES[save.sky].goal; if (g.kind !== kind || goalDone(save)) return; save.goal = kind === 'share' ? Math.max(save.goal, n) : save.goal + n; if (goalDone(save)) { toast(save.sky < 5 ? 'Goal done' : 'Nothing left standing'); snd.rank(); } }
  const on = {
    crack: (p, k, kind) => { const d = Math.hypot(p.x - camera.position.x, p.z - camera.position.z); snd.crack(kind, k * clamp(1.3 - d / 260, .1, 1)); },
    puff: (x, y, z, s, a) => storm.dust.add({ x, y, z, vx: (Math.random() - .5) * 6, vy: 2 + Math.random() * 3, vz: (Math.random() - .5) * 6, T: 1.2 + Math.random() * 1.4, s, grow: 2.6, c: [.36, .30, .23], a }),
    dust: (g, kind, n) => { const c = { wood: [.42, .31, .21], stone: [.40, .33, .28], metal: [.33, .35, .36], leaf: [.22, .27, .13], soft: [.46, .36, .18], glass: [.36, .38, .38] }[kind]; if (c) dustTo.lerp(tmp2.setRGB(...c), Math.min(.12, n * .004)); },
    taken: b => { const n = b.T.name; S.counts[n] = (S.counts[n] || 0) + 1; S.things++; if (mode !== 'play') return; goal('things'); earn(WORTH[b.type] || 100); feed(TUNE.thing + b.mass * TUNE.mass); if (n === 'Cow') { snd.moo(); if (S.counts.Cow === 1) toast('Cow!'); } if (n === 'Crop duster') toast('The crop duster is flying again');
      if (b.T.spark) { storm.sparkle(b.p.x, b.T.g.ny * b.s, b.p.z, 26, [.35, 1, .85], 18, .7); storm.glow(b.p.x, 9, b.p.z, .35); snd.crack('metal', .5); wires = wires.filter(w => w[0].body !== b && w[1].body !== b); string(); } },
    roof: B => { S.roofs++; if (mode === 'play') { goal('roof'); feed(1.5); } },
    slam: (b, n) => { shake = Math.max(shake, clamp(n / 90, 0, .7)); },
    leveled: B => { S.leveled++; if (mode !== 'play') return; const bonus = Math.round(B.n0 * 12 * (1 + B.pts * .2)); earn(bonus); feed((1.2 + B.pts * .5) / (1 + tor.power * .3)); toast(`${B.name} leveled +${money(bonus)}`); shake = Math.max(shake, .25 + B.pts * .05); goal('leveled'); goal(B.name); },
    fuel: B => { storm.fireball(B.cx, 3, B.cz, 1.5); storm.glow(B.cx, 14, B.cz, 1.3); snd.boom(); shake = 1.4; if (Math.hypot(B.cx - tor.x, B.cz - tor.z) < 70) tor.fire = 20; toast('Fire tornado'); },
    water: B => { for (let i = 0; i < 40; i++) storm.dust.add({ x: B.cx + (Math.random() - .5) * 10, y: 24, z: B.cz + (Math.random() - .5) * 10, vx: (Math.random() - .5) * 16, vy: Math.random() * 6, vz: (Math.random() - .5) * 16, g: 16, T: 2.4, s: 3, grow: 2, c: [.55, .72, .80], a: .6 }); tor.fire = 0; },
  };
  const string = () => { const p = []; for (const [a, b] of wires) { const A = a.body, B = b.body, off = A.plan.r ? [0, 1] : [0, 1]; for (const s of [-1.3, 1.3]) { const at = q => [q.p.x + Math.cos(q.plan.r) * s, 8.4, q.p.z - Math.sin(q.plan.r) * s], u = at(A), v = at(B); let l = u; for (let i = 1; i <= 5; i++) { const t = i / 5, m = [u[0] + (v[0] - u[0]) * t, 8.4 - 4 * t * (1 - t) * 1.3, u[2] + (v[2] - u[2]) * t]; p.push(...l, ...m); l = m; } } } wg.dispose(); wg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); };
  const feed = s => { const v = Math.min(S.room, s / (1 + tor.power * TUNE.power)); S.room -= v; S.energy = Math.min(L.energy, S.energy + v); };
  const load = () => { L = stats(save); Object.assign(tor, { V: L.wind, grip: L.grip, fling: L.fling, hail: L.hail, power: clamp((L.wind - 40) / 17, 0, 5) }); };

  function rebuild() {                                   // the town is whole again and your cloud is over the fields
    if (wreck) { wreck.dispose(); plan = layout(); } wreck = createWreck(scene, plan, { pieces: phone ? 2600 : 5200, maxBodies: phone ? 90 : 150 }, on); wires = plan.wires.map(([a, b]) => [plan.props[a], plan.props[b]]); string();
    scarData.fill(0); scar.needsUpdate = true; storm.dust.clear(); storm.sparks.clear(); S = { energy: 1, t: 0, earned: 0, things: 0, counts: {}, leveled: 0, roofs: 0, cool: 0, gust: 0, bolts: 0, charge: 0, gone: 0, paid: 0, room: 5, threw: false };
    load(); S.energy = L.energy; S.bolts = L.bolt; Object.assign(tor, { x: -122, z: 214, vx: 0, vz: 0, on: false, fire: 0, lx: 0, lz: 0, drop: .16 }); dustTo.setRGB(.42, .33, .22); view.yaw = .7; view.lift = 0; spoiled = false;
  }

  // ---- steering
  const keys = new Set(), stick = { id: null, x0: 0, y0: 0, x: 0, y: 0, t: 0 }, look = { id: null, x: 0, y: 0, x0: 0, y0: 0, t: 0 }, view = { yaw: .7, zoom: 1, lift: 0 }; let shake = 0;
  const flying = () => mode === 'aloft' || mode === 'drop' || mode === 'play', dirNow = () => { const sp = Math.hypot(tor.vx, tor.vz); return sp > 4 ? { x: tor.vx / sp, z: tor.vz / sp } : { x: -Math.sin(view.yaw), z: -Math.cos(view.yaw) }; };
  function touchDown() { if (mode !== 'aloft') return; set('drop'); snd.start(); if (save.sky > 1) snd.siren(); }
  function throwIt() { if (mode === 'aloft') return touchDown(); if (mode !== 'play' || S.cool > 0 || !L.fling) return; if (wreck.fling(tor, dirNow()) < 1) return; S.cool = 4 - save.lv.fling * .3; S.threw = true; snd.whoosh(); shake = Math.max(shake, .5); storm.glow(tor.x, 25, tor.z, .35); }
  function gust() { if (mode !== 'play' || S.gust > 0 || !L.gust) return; S.gust = 11 - save.lv.gust; const reach = L.gust + tor.R; wreck.gust(tor, reach, tor.V * (.95 + save.lv.gust * .07)); snd.gust(); shake = 1; const n = phone ? 26 : 44; for (let i = 0; i < n; i++) { const a = i / n * 6.283, c = Math.cos(a), s = Math.sin(a); storm.dust.add({ x: tor.x + c * tor.R, y: 1.5, z: tor.z + s * tor.R, vx: c * reach * 1.25, vy: 1.5, vz: s * reach * 1.25, T: .95, s: 2.5, grow: 5, c: [.52, .45, .35], a: .5 }); } }
  const ray = new THREE.Vector3();
  function strikeAt(cx, cy) {                            // lightning where you tap
    if (mode !== 'play' || S.bolts < 1) return; ray.set(cx / innerWidth * 2 - 1, 1 - cy / innerHeight * 2, .5).unproject(camera).sub(camera.position).normalize(); const p = tmp.copy(camera.position); let hit = false; for (let i = 0; i < 900; i++) { p.addScaledVector(ray, .6); if (p.y <= 0 || wreck.solidAt(p.x, p.y, p.z)) { hit = true; break; } } if (!hit) return;
    S.bolts--; const l = save.lv.bolt, r = 2.2 + l * .6, f = 58 + l * 16, x = p.x, y = Math.max(0, p.y), z = p.z; storm.bolt(x, z, [x + (Math.random() - .5) * 40, H + 4, z + (Math.random() - .5) * 40], y); snd.thunder(.02); wreck.blast(x, Math.max(1, y - r * .3), z, r, f); storm.sparkle(x, y + .5, z, 40, [.8, .85, 1], 26, .6); on.puff(x, y, z, 4, .5); shake = Math.max(shake, .7);
    if (l >= 3) { const near = wreck.buildings.filter(B => B.n > B.n0 * .3 && Math.hypot(B.cx - x, B.cz - z) > r).sort((a, b) => Math.hypot(a.cx - x, a.cz - z) - Math.hypot(b.cx - x, b.cz - z)).slice(0, l - 2); for (const B of near) { if (Math.hypot(B.cx - x, B.cz - z) > 34) continue; const h = wreck.topAt(B.cx, B.cz); storm.bolt(B.cx, B.cz, [x, y + 1, z], h); wreck.blast(B.cx, Math.max(1, h - 1), B.cz, r * .7, f); } storm.glow(x, 20, z, 1); }
  }
  addEventListener('keydown', e => { const btn = e.target.closest?.('button'); if (btn && (e.code === 'Space' || e.code === 'Enter') && !flying()) return; if (/Arrow|Space/.test(e.code) && flying()) e.preventDefault(); if (e.repeat) return; keys.add(e.code); if (e.code === 'Space' || e.code === 'Enter') throwIt(); if (e.code === 'KeyG') gust(); if (e.code === 'Escape' || e.code === 'KeyP') pause(mode !== 'pause'); }); addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
  const grab = (o, e) => Object.assign(o, { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now() });
  canvas.addEventListener('pointerdown', e => { try { canvas.setPointerCapture(e.pointerId); } catch {} if (e.pointerType === 'mouse') grab(look, e); else if (stick.id === null) { grab(stick, e); stick.x = stick.y = 0; const j = $('stick'); j.hidden = true; j.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; $('knob').style.transform = ''; } else grab(look, e); });
  canvas.addEventListener('pointermove', e => { if (e.pointerId === look.id) { view.yaw -= (e.clientX - look.x) * .006; view.lift = clamp(view.lift + (e.clientY - look.y) * .12, -14, 40); look.x = e.clientX; look.y = e.clientY; } else if (e.pointerId === stick.id) { const dx = e.clientX - stick.x0, dy = e.clientY - stick.y0, l = Math.hypot(dx, dy) || 1, k = Math.min(1, l / 56); if (l > 6 && flying()) $('stick').hidden = false; stick.x = dx / l * k; stick.y = dy / l * k; $('knob').style.transform = `translate(${stick.x * 44}px,${stick.y * 44}px)`; } });
  const up = e => { const o = e.pointerId === look.id ? look : e.pointerId === stick.id ? stick : null; if (!o) return; if (e.type === 'pointerup' && performance.now() - o.t < 280 && Math.hypot(e.clientX - o.x0, e.clientY - o.y0) < 12) strikeAt(e.clientX, e.clientY); o.id = null; if (o === stick) { stick.x = stick.y = 0; $('stick').hidden = true; } }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('wheel', e => { e.preventDefault(); view.zoom = clamp(view.zoom * Math.exp(e.deltaY * .001), .6, 1.8); }, { passive: false }); canvas.addEventListener('contextmenu', e => e.preventDefault());
  $('throw').addEventListener('pointerdown', e => { e.preventDefault(); throwIt(); }); $('gust').addEventListener('pointerdown', e => { e.preventDefault(); gust(); }); $('pause').onclick = () => pause(true); $('sound').onclick = () => { snd.setMuted(!snd.muted); $('sound').textContent = snd.muted ? 'Sound off' : 'Sound on'; };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { store(); pause(true); } });

  // ---- screens
  let back = 'play'; const set = m => { mode = m; document.body.dataset.mode = m; if (!flying()) $('stick').hidden = true; };
  function pause(v) { if (v && flying()) { back = mode; store(); set('pause'); snd.sleep(true); $('quit').hidden = back !== 'play'; $('resume').focus({ preventScroll: true }); } else if (!v && mode === 'pause') { set(back); snd.sleep(false); } }
  function toast(t, line) { const e = document.createElement('p'); e.textContent = t; const box = $('toasts'); if (line) { e.className = 'big'; const s = document.createElement('small'); s.textContent = line; e.append(s); box.textContent = ''; } while (box.children.length > 2) box.firstChild.remove(); box.append(e); setTimeout(() => e.remove(), line ? 5200 : 2000); }
  function begin() { snd.start(); if (spoiled) rebuild(); load(); S.energy = L.energy; S.bolts = L.bolt; $('toasts').textContent = ''; set('aloft'); document.activeElement?.blur(); }
  function lift() { if (mode !== 'play') return; set('lift'); tor.on = false; spoiled = true; save.storms++; save.time += S.t; const pct = Math.floor(wreck.share() * 100); save.best = Math.max(save.best, pct); goal('share', pct); if (save.sky === 5 && goalDone(save)) save.won = true; store(); }
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  function shop() {
    set('shop'); const k = SKIES[save.sky], nx = SKIES[save.sky + 1], done = goalDone(save), had = S.t > 0;
    $('sumT').textContent = save.won && save.sky === 5 && done ? 'The town is gone' : had ? 'The storm lifts' : 'Your storm'; $('sum').textContent = had ? `${money(S.earned)} of damage. ${S.roofs} roof${S.roofs === 1 ? '' : 's'} torn off, ${S.leveled} building${S.leveled === 1 ? '' : 's'} leveled, ${S.things} thing${S.things === 1 ? '' : 's'} picked up, ${Math.floor(wreck.share() * 100)}% of town.` : 'Spend damage on a stronger storm.'; $('cash').textContent = money(save.cash);
    $('skies').replaceChildren(...SKIES.map((q, i) => { const e = el('i', i < save.sky ? 'was' : i === save.sky ? 'is' : ''); const c = v => Math.round(255 * Math.min(1, v) ** (1 / 2.2)); e.style.background = `linear-gradient(rgb(${(i < 3 ? q.zen : q.cb).map(v => c(v * 1.3))}), rgb(${q.hz.map(c)}) 62%, rgb(${q.hzm.map((v, j) => c(v + q.hzg[j] * .5))}))`; return e; }));
    $('skyN').textContent = k.name; const g = k.goal, have = Math.min(save.goal, g.need); $('goalT').textContent = done && !nx ? 'You did it. Keep playing as long as you like.' : g.text; $('goalN').textContent = done ? 'Done' : g.need > 1 ? `${have} of ${g.need}${g.kind === 'share' ? '%' : ''}` : 'Not yet'; $('goalB').style.width = have / g.need * 100 + '%';
    const f = $('front'); f.hidden = !nx; if (nx) { $('frontN').textContent = nx.name; $('frontP').textContent = money(nx.price); f.disabled = !done || save.cash < nx.price; $('frontW').textContent = !done ? 'Finish the goal first' : save.cash < nx.price ? `${money(nx.price - save.cash)} more` : 'Bring it in'; f.classList.toggle('ready', !f.disabled); }
    $('list').replaceChildren(...UPGRADES.map(u => { const o = offer(save, u), li = el('li', o.hidden ? 'far' : ''), a = el('div'), h = el('h3', '', u.name); a.append(h);
      if (o.hidden) { a.append(el('p', '', `Comes with: ${SKIES[u.from].name}`)); li.append(a); return li; }
      const v = el('p', 'val', o.now); if (o.next) { v.append(' to '); v.append(el('b', '', o.next)); } a.append(v, el('p', '', u.text)); const pips = el('div', 'pips'); for (let i = 1; i < u.at.length; i++) pips.append(el('i', i <= o.l ? 'on' : i <= u.caps[save.sky] ? '' : 'cap')); a.append(pips);
      const b = el('button', 'buy', o.max ? 'Full' : o.capped ? 'Needs a bigger sky' : money(o.price)); b.disabled = o.max || o.capped || save.cash < o.price; b.setAttribute('aria-label', `${u.name}: ${b.textContent}`); b.onclick = () => { const q = offer(save, u); if (q.max || q.capped || save.cash < q.price) return; const y = $('sheet').scrollTop; save.cash -= q.price; save.lv[u.id]++; load(); store(); snd.buy(); shop(); $('sheet').scrollTop = y; const again = $('list').children[UPGRADES.indexOf(u)].querySelector('button'); if (!again.disabled) again.focus({ preventScroll: true }); }; li.append(a, b); return li; }));
  }
  let revealT = 0; $('front').onclick = () => { const nx = SKIES[save.sky + 1]; if (!nx || !goalDone(save) || save.cash < nx.price) return; save.cash -= nx.price; save.sky++; save.goal = 0; store(); set('reveal'); revealT = 5.4; toast(nx.name, nx.line); snd.start(); snd.thunder(save.sky > 2 ? .2 : .9); };
  $('next').onclick = begin; $('resume').onclick = () => pause(false); $('quit').onclick = () => { pause(false); lift(); };
  const played = () => save.storms > 0 || save.earned > 0; $('go').textContent = played() ? 'Continue' : 'Start'; $('go').onclick = () => { snd.start(); played() ? (S.t = 0, shop()) : begin(); }; $('wipe').hidden = !played(); $('wipe').onclick = () => { const w = $('wipe'); if (!w.dataset.sure) { w.dataset.sure = 1; w.textContent = 'Erase all progress?'; return; } save = fresh(); store(); w.hidden = true; $('go').textContent = 'Start'; load(); };

  // ---- one step of the game
  let scarT = 0, ambient = 4, hailT = 0;
  function paintScar() { const r = tor.R * 1.35 + 1, x0 = Math.floor((tor.x - r + HALF) / 2), x1 = Math.ceil((tor.x + r + HALF) / 2), z0 = Math.floor((tor.z - r + HALF) / 2), z1 = Math.ceil((tor.z + r + HALF) / 2); let fresh = 0; for (let k = Math.max(0, z0); k <= Math.min(SN - 1, z1); k++) for (let i = Math.max(0, x0); i <= Math.min(SN - 1, x1); i++) { const d = Math.hypot(i * 2 + 1 - HALF - tor.x, k * 2 + 1 - HALF - tor.z) / r; if (d < 1) { const v = 255 * Math.min(1, (1 - d) * 2.2) | 0, o = i + SN * k; if (v > scarData[o]) { if (scarData[o] < 90 && v >= 90) fresh += plan.inField(i * 2 - HALF, k * 2 - HALF) ? 1 : .15; scarData[o] = v; } } } scar.needsUpdate = true; if (mode === 'play') { earn(fresh * 22); feed(fresh * .045); } }
  function sim(dt) {
    const T = shared.uTime.value; let ix = 0, iy = 0;
    if (flying()) {
      ix = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + stick.x; iy = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - stick.y; const l = Math.hypot(ix, iy); if (l > 1) { ix /= l; iy /= l; }
      if (look.id === null) view.yaw -= ix * dt * (.55 + .35 * Math.max(0, iy)); if (keys.has('KeyQ')) view.yaw += dt * 1.4; if (keys.has('KeyE')) view.yaw -= dt * 1.4;
    }
    if (mode === 'drop') { tor.drop = Math.min(1, tor.drop + dt * (.16 + tor.drop * .42)); shake = Math.max(shake, tor.drop * .25); if (tor.drop >= 1) { set('play'); tor.on = true; shake = 1; snd.boom(); for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283; storm.dust.add({ x: tor.x + Math.cos(a) * tor.R, y: 1, z: tor.z + Math.sin(a) * tor.R, vx: Math.cos(a) * 17, vy: 2, vz: Math.sin(a) * 17, T: 1.6, s: 2, grow: 3.5, c: [.42, .34, .24], a: .55 }); } } }
    else if (mode === 'lift') { tor.drop = Math.max(0, tor.drop - dt * .3); if (tor.drop <= .16) shop(); }
    else if (mode !== 'play') tor.drop += (.16 + .04 * Math.sin(T * .7) - tor.drop) * Math.min(1, dt * 1.5);
    if (mode === 'reveal' && (revealT -= dt) < 0) shop();
    if (mode === 'play') {
      S.t += dt; S.room = Math.min(5, S.room + dt * TUNE.hunger); S.cool -= dt; S.gust -= dt; if (S.bolts < L.bolt && (S.charge += dt) > 7.5 - save.lv.bolt * .5) { S.bolts++; S.charge = 0; } S.energy -= dt * (1 + S.t / (L.energy * TUNE.tire)); const g = wreck.gone(), d = g - S.gone; S.gone = g; if (d) feed(d * TUNE.voxel); const $$ = wreck.dollars(); if ($$ > S.paid) { earn($$ - S.paid); S.paid = $$; }
      if (S.energy <= 0 || wreck.share() > .93) lift();
      if (L.hail && (hailT -= dt) < 0) { hailT = .02; for (let i = 0; i < save.lv.hail; i++) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * (tor.R * 4 + 16); wreck.stone(tor.x + Math.cos(a) * r, 52, tor.z + Math.sin(a) * r); } }
    }
    const slow = mode === 'drop' ? .35 : 1, sp = (mode === 'aloft' ? Math.max(24, L.speed * 1.5) : L.speed) * slow, s = Math.sin(view.yaw), c = Math.cos(view.yaw), wx = (-s * iy + c * ix) * sp, wz = (-c * iy - s * ix) * sp, k = Math.min(1, dt * 1.9); tor.vx += (wx - tor.vx) * k; tor.vz += (wz - tor.vz) * k; tor.x += tor.vx * dt; tor.z += tor.vz * dt; const E = HALF - 14; if (Math.abs(tor.x) > E) { tor.x = clamp(tor.x, -E, E); tor.vx = 0; } if (Math.abs(tor.z) > E) { tor.z = clamp(tor.z, -E, E); tor.vz = 0; }
    const low = mode === 'play' && S.energy < L.energy * .18; tor.R += (L.size * (low ? .8 + .1 * Math.sin(T * 5) : 1) - tor.R) * Math.min(1, dt * 3); tor.fire = Math.max(0, tor.fire - dt); ring.visible = mode === 'aloft' || mode === 'drop'; ring.position.set(tor.x, 0, tor.z); ring.scale.set(tor.R * 1.3 + 2, 5 * (1 - tor.drop * .8), tor.R * 1.3 + 2); const ground = clamp((tor.drop - .7) / .3, 0, 1);
    const lk = Math.min(1, dt * .9), big = Math.min(1, .35 + tor.R / 12); tor.lx += ((clamp(tor.vx * .95, -24, 24) * tor.drop + Math.sin(T * .31) * 7) * big - tor.lx) * lk; tor.lz += ((clamp(tor.vz * .95, -24, 24) * tor.drop + Math.cos(T * .23) * 7) * big - tor.lz) * lk;
    U.uLean.value.set(tor.lx, tor.lz, 1.4 + tor.R * .16, 0); U.uFire.value = shared.uFire.value = Math.min(1, tor.fire / 2) * ground; U.uOn.value = 1; shared.uDrop.value = tor.drop; U.uDust.value.lerp(dustTo, Math.min(1, dt * 1.2)); shared.uTor.value.set(tor.x, tor.z, tor.R, tor.V * ground);
    { const o = 4 * (clamp((tor.x + HALF) * 2 | 0, 0, WORLD * 2 - 1) + WORLD * 2 * clamp((tor.z + HALF) * 2 | 0, 0, WORLD * 2 - 1)); tmp2.setRGB(pix[o] / 255, pix[o + 1] / 255, pix[o + 2] / 255, THREE.SRGBColorSpace).lerp(tmp3, .6); dustTo.lerp(tmp2, dt * .25); }
    if (tor.on && (scarT -= dt) < 0) { scarT = .06; paintScar(); }
    wreck.step(dt, tor); if (tor.fire > 0 && ground > .3) for (let i = 0; i < 3; i++) { const a = Math.random() * 6.28, r = tor.R * (1 + Math.random() * 1.4); storm.sparks.add({ x: tor.x + Math.cos(a) * r, y: Math.random() * 14, z: tor.z + Math.sin(a) * r, vx: Math.sin(a) * 26, vy: 8 + Math.random() * 16, vz: -Math.cos(a) * 26, T: .8 + Math.random(), s: .3 + Math.random() * .5, c: [1, .45, .1], a: 4 }); }
    if (now.bolts > .2 && (ambient -= dt * now.bolts) < 0) { ambient = 5 + Math.random() * 8; const a = Math.random() < .7 ? view.yaw + (Math.random() - .5) * 1.1 : Math.random() * 6.28, r = 150 + Math.random() * 260, x = tor.x - Math.sin(a) * r, z = tor.z - Math.cos(a) * r; storm.bolt(x, z, [x + (Math.random() - .5) * 60, H + 4, z + (Math.random() - .5) * 60]); snd.thunder(clamp(r / 420, 0, 1)); }
    paintSky(dt); const f = storm.step(dt), F = U.uFlash.value; bolt.position.set(F.x, 34, F.z); bolt.intensity = f * 2.6; shake = Math.max(0, shake - dt * 1.6); snd.storm(tor.power, .12 + .88 * ground, T);
  }

  const eye = new THREE.Vector3(), aim = new THREE.Vector3(); let first = true;
  function frameCamera(dt) {
    const T = shared.uTime.value, tall = innerHeight > innerWidth, R = tor.R, menu = mode === 'title' || mode === 'shop' || mode === 'reveal', up_ = mode === 'aloft' || mode === 'lift', yaw = menu ? .7 + Math.sin(T * .05) * .3 : view.yaw;
    let dist, high, look_, side = 0; if (menu) { dist = 122; high = 12; look_ = mode === 'reveal' ? 52 : tall ? (mode === 'shop' ? 6 : 34) : 44; side = tall || mode === 'reveal' ? 0 : mode === 'shop' ? 52 : -34; } else if (up_) { dist = 118 * view.zoom; high = 26 + view.lift; look_ = 36; } else if (mode === 'drop') { dist = 100; high = 13; look_ = 34; } else { dist = (50 + R * 5.1) * view.zoom; high = 17 + R * 2.1 + view.lift; look_ = 13 + R * 1.3 - view.lift * .1; }
    if (tall) dist *= 1.05; const s = Math.sin(yaw), c = Math.cos(yaw); tmp.set(tor.x + s * dist, high, tor.z + c * dist); const k = first ? 1 : 1 - Math.exp(-dt * (mode === 'play' && S.t > 2 ? 5 : 1.8)); eye.lerp(tmp, k); tmp.set(tor.x + c * side, look_, tor.z - s * side); aim.lerp(tmp, k); first = false;
    camera.position.copy(eye); const q = calm ? 0 : shake * shake * 1.1 + (mode === 'play' ? tor.power * .025 : 0); camera.position.x += Math.sin(T * 47) * q; camera.position.y = clamp(camera.position.y + Math.sin(T * 53 + 1) * q, 2, H - 6); camera.lookAt(aim); const fov = tall ? 70 : 58; if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
    const e = 74 + R * 4, o = sun.shadow.camera; if (Math.abs(o.right - e) > 4) { o.left = o.bottom = -e; o.right = o.top = e; o.near = 10; o.far = 460; o.updateProjectionMatrix(); } const g = 4, tx = Math.round((tor.x - s * 18) / g) * g, tz = Math.round((tor.z - c * 18) / g) * g; sun.target.position.set(tx, 0, tz); sun.position.set(tx, 0, tz).addScaledVector(sunDir, 230);
  }
  let hudT = 0; const say = (i, t) => { const e = $(i); if (e.textContent !== t) e.textContent = t; };
  function hud(dt) {
    if ((hudT -= dt) > 0 || !flying()) return; hudT = .1; const air = mode !== 'play', g = SKIES[save.sky].goal; say('ef', 'EF' + rating(tor.V)); say('mph', Math.round(tor.V * 2.237) + ' mph'); $('energy').style.width = clamp(S.energy / L.energy, 0, 1) * 100 + '%'; $('energyBox').classList.toggle('low', !air && S.energy < L.energy * .25); say('earned', money(S.earned));
    say('goal', goalDone(save) ? 'Goal done' : g.text + (g.need > 1 ? `: ${g.kind === 'share' ? Math.floor(wreck.share() * 100) : save.goal} of ${g.need}` : ''));
    const n = wreck.held(), t = $('throw'), ready = mode === 'aloft' || !air && S.cool <= 0 && (n > 0 || wreck.pieces() > 8); t.hidden = mode === 'drop' || !air && !L.fling; t.classList.toggle('ready', ready); say('throwT', air ? 'Touch down' : 'Throw'); say('load', air ? '' : n ? `${n} carried` : 'Nothing yet'); $('gust').hidden = air || !L.gust; $('gust').classList.toggle('ready', S.gust <= 0); $('bolts').hidden = air || !L.bolt; say('bolts', S.bolts ? `Lightning: ${S.bolts}. ${phone ? 'Tap' : 'Click'} a target` : 'Lightning recharging');
    say('hint', mode === 'aloft' ? (save.storms < 2 ? (phone ? 'Drag to move your cloud. The ring shows where you land.' : 'Move your cloud with W A S D. The ring shows where you land.') : '') : mode === 'play' ? (S.t < 6 && save.storms < 1 ? 'Run over anything loose: bales, fences, bushes' : L.fling && !S.threw && n > 2 && save.lv.fling === 1 ? (phone ? 'Tap Throw to hurl what you carry' : 'Press Space to hurl what you carry') : S.energy < L.energy * .25 ? 'Fading. Break something.' : '') : '');
  }

  // ---- drawing and picture size
  let scale = 1, acc = 0, cnt = 0, tried = 0, hold = 0; const cap = () => Math.min(devicePixelRatio || 1, phone ? 1.6 : 1.75);
  function resize() { const w = innerWidth, h = innerHeight, r = cap() * scale; renderer.setPixelRatio(1); renderer.setSize(w * r, h * r, false); camera.aspect = w / h; camera.updateProjectionMatrix(); storm.size(w * r, h * r, phone ? .42 : .5); } addEventListener('resize', resize);
  const draw = () => { for (const m of tiled) m.visible = m.userData.c.distanceTo(camera.position) < m.userData.far; wreck.pack(camera.position, ...(() => { camera.getWorldDirection(ray); const l = Math.hypot(ray.x, ray.z) || 1; return [ray.x / l, ray.z / l]; })(), tor.x, tor.z); renderer.info.reset(); renderer.shadowMap.needsUpdate = !phone || U.uFrame.value % 2 === 0; storm.draw(); };
  // Lower the picture size when frames are slow, but only keep it if that helped.
  function adapt(ms) { if (hold > 0) { hold--; return; } if (tried) { if (ms > tried * .93) { scale = Math.min(1, scale / .84); hold = 24; resize(); } tried = 0; hold = Math.max(hold, 2); return; } if (ms > 23 && scale > .62) { tried = ms; scale = Math.max(.6, scale * .84); resize(); } else if (ms < 12.5 && scale < 1) { scale = Math.min(1, scale * 1.08); hold = 3; resize(); } }
  await bar('Building the town', .6); rebuild(); resize(); paintSky(9); frameCamera(0); await bar('Warming up', .85); for (let i = 0; i < 20; i++) sim(1 / 30); draw(); await idle();
  document.body.dataset.mode = 'title'; $('go').focus({ preventScroll: true });
  let last = performance.now(); const test = /[?&]test/.test(location.search);
  function loop(t) { requestAnimationFrame(loop); const raw = t - last; last = t; if (mode === 'pause') return; const dt = Math.min(.04, raw / 1000); sim(dt); frameCamera(dt); hud(dt); draw(); if (raw < 200) { acc += raw; if (++cnt === 50) { adapt(acc / cnt); acc = cnt = 0; } } }
  if (!test) requestAnimationFrame(loop);
  const dev = (sk, l) => { save.sky = sk; save.goal = 0; for (const u of UPGRADES) save.lv[u.id] = Math.min(u.caps[sk], typeof l === 'object' ? l[u.id] | 0 : l); load(); S.energy = L.energy; S.bolts = L.bolt; paintSky(9); };
  const land = () => { set('play'); tor.drop = 1; tor.on = true; tor.R = L.size; };
  window.game = { tor, TUNE, dev, land, get save() { return save; }, get S() { return S; }, get L() { return L; }, get wreck() { return wreck; }, get mode() { return mode; }, storm, camera, renderer, view, keys, sim, frameCamera, hud, draw, begin, lift, shop, rebuild, throwIt, gust, strikeAt, set scale(v) { scale = v; resize(); } };
}
