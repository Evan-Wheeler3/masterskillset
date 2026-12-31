import * as THREE from 'three';
import { audio } from '../kit/v1/audio.js';
import { controls } from '../kit/v1/input.js';
import { run } from '../kit/v1/loop.js';
import { Quality } from '../kit/v1/quality.js';
import { store } from '../kit/v1/save.js';
import { Game, RULES } from './rules.js';

const $ = id => document.getElementById(id), view = $('view'), save = store('{{ID}}', { best: 0, sound: true }), sound = audio(), input = controls({ go: ['Enter', 0], pause: ['Escape', 9] }, { stick: view });
const renderer = new THREE.WebGLRenderer({ canvas: view, antialias: true, powerPreference: 'high-performance' }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, .1, 120);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true;
const fit = () => { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 68 : 50; camera.updateProjectionMatrix(); };
const quality = new Quality(rung => { renderer.setPixelRatio(Math.min(devicePixelRatio, rung.dpr)); fit(); }); addEventListener('resize', fit);

// ---- The scene. Things that repeat are one InstancedMesh, so each kind costs one draw call
scene.background = new THREE.Color('#8fb4d8'); scene.fog = new THREE.Fog('#8fb4d8', 30, 70); scene.add(new THREE.HemisphereLight('#dcecff', '#5d6b4a', 1.6));
const sun = new THREE.DirectionalLight('#fff0d0', 2.6), S = RULES.size + 3; sun.position.set(9, 18, 7); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, far: 50 }); scene.add(sun);
const mesh = (geo, color, o = {}) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: .8, ...o })); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
mesh(new THREE.BoxGeometry(S * 2, 1, S * 2), '#7da862').position.y = -.5; const hero = mesh(new THREE.CapsuleGeometry(.55, .7, 6, 18), '#e8573f', { roughness: .45 });
const coins = new THREE.InstancedMesh(new THREE.CylinderGeometry(.5, .5, .12, 24).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ffc93c', metalness: .7, roughness: .25, emissive: '#6b4300' }), RULES.coins); coins.castShadow = true; coins.frustumCulled = false; scene.add(coins);

// ---- Screens
let game = new Game(1), playing = false, clock = 0; const was = { x: 0, z: 0 }, spot = new THREE.Object3D(), show = (...on) => { for (const id of ['title', 'paused', 'hud']) $(id).hidden = !on.includes(id); };
const title = () => { playing = false; $('best').textContent = save.data.best ? `Best: ${save.data.best}` : ''; show('title'); }, begin = () => { game = new Game(Date.now() | 0); playing = true; show('hud'); }, pause = () => { if (playing) { playing = false; show('hud', 'paused'); $('on').focus(); } };
const noise = () => { sound.set(save.data.sound); $('mute').textContent = `Sound: ${save.data.sound ? 'on' : 'off'}`; };
$('go').onclick = begin; $('stop').onclick = pause; $('on').onclick = () => { playing = true; show('hud'); }; $('quit').onclick = title; $('mute').onclick = () => { save.data.sound = !save.data.sound; save.keep(); noise(); }; noise(); title();

run({
  hidden: pause, frame: ms => quality.frame(ms),
  step(dt) {
    const now = input.read(); clock += dt; if (now.hit.pause) playing ? pause() : !$('paused').hidden && $('on').click(); if (now.hit.go && input.last === 'pad') (!$('title').hidden ? $('go') : !$('paused').hidden ? $('on') : null)?.click();
    was.x = game.me.x; was.z = game.me.z; if (!playing) return;
    for (const e of game.step(dt, now)) { if (e === 'coin') { sound.tone(720, .16, { type: 'triangle', to: 1300 }); input.shake(.2, .5, 80); $('score').textContent = game.score; } else { save.data.best = Math.max(save.data.best, game.score); save.keep(); sound.tone(300, .5, { to: 110 }); title(); } } $('time').textContent = Math.ceil(game.left);
  },
  draw(blend) {
    const x = was.x + (game.me.x - was.x) * blend, z = was.z + (game.me.z - was.z) * blend; hero.position.set(x, .92, z); hero.rotation.set(game.me.vz * .03, 0, -game.me.vx * .03);
    game.coins.forEach((c, i) => { spot.position.set(c.x, .85 + Math.sin(clock * 3 + i) * .12, c.z); spot.rotation.y = clock * 2 + i; spot.updateMatrix(); coins.setMatrixAt(i, spot.matrix); }); coins.instanceMatrix.needsUpdate = true;
    camera.position.set(x * .6, 15, z * .6 + 13); camera.lookAt(x * .7, 0, z * .7); renderer.render(scene, camera);
  },
});
$('go').textContent = 'Play'; $('go').disabled = false;
