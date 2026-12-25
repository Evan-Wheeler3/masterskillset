// The building, its lights and its exhibits. Nothing here knows the rules or which exhibits are intruders.
import * as THREE from 'three';
import { ROOMS, DOORS, CAMERAS, FOV, ASPECT } from './game.js';

const DOOR_H = 2.7, GUARD_DOOR_H = 2.15, T = .12; // T: half the thickness of a wall
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };

export function buildWorld({ renderer, models, surface, art }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x010102);
  const add = (geo, mat, x, y, z, parent = scene) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.receiveShadow = true; parent.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, parent) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);
  const tinted = (name, color, more) => Object.assign(surface[name].clone(), { color: new THREE.Color(color), ...more });

  const MAT = {
    A: { floor: tinted('marble_01', '#b9b5ac', { roughness: .55 }), wall: tinted('plastered_wall', '#59656b'), low: tinted('wood_floor_worn', '#4a3a30') },
    B: { floor: tinted('wood_floor_worn', '#a98d74'), wall: tinted('plastered_wall', '#6e4b45'), low: tinted('wood_floor_worn', '#463428') },
    C: { floor: tinted('concrete_floor_worn_001', '#9a9a98'), wall: tinted('plastered_wall', '#8f9087'), low: tinted('plastered_wall', '#4f5a55') },
    H: { floor: tinted('concrete_floor_worn_001', '#8d8f90'), wall: tinted('plastered_wall', '#87897f'), low: tinted('plastered_wall', '#4f5a55') },
    G: { floor: tinted('concrete_floor_worn_001', '#77706a'), wall: tinted('plastered_wall', '#6d7468'), low: tinted('plastered_wall', '#3c4a44') },
  };
  const trim = tinted('wood_floor_worn', '#3a2c22'), dark = new THREE.MeshStandardMaterial({ color: '#17191a', roughness: .6, metalness: .3 });
  const ceiling = new THREE.MeshStandardMaterial({ color: '#2c2c2c', roughness: 1 });

  // Soft darkness where walls meet floors, which real-time lights leave out
  const shade = new THREE.MeshBasicMaterial({ map: null, alphaMap: canvas(4, 64, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#000'); l.addColorStop(.6, '#333'); l.addColorStop(1, '#aaa'); g.fillStyle = l; g.fillRect(0, 0, w, h); }), color: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  shade.alphaMap.colorSpace = THREE.NoColorSpace;

  /** A flat panel with its texture in metres. dir: the way it faces, as a turn about the y axis. */
  function panel(w, h, mat, x, y, z, turn, tile = 2) {
    const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / tile, uv.getY(i) * h / tile);
    const m = add(g, mat, x, y, z); m.rotation.y = turn; return m;
  }
  function ground(r, mat, y, up) {
    const w = r.x1 - r.x0, d = r.z1 - r.z0, g = new THREE.PlaneGeometry(w, d), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 2.4, uv.getY(i) * d / 2.4);
    const m = add(g, mat, (r.x0 + r.x1) / 2, y, (r.z0 + r.z1) / 2); m.rotation.x = up ? -Math.PI / 2 : Math.PI / 2; return m;
  }

  const free = []; // stretches of wall with room for a picture
  for (const [k, r] of Object.entries(ROOMS)) {
    ground(r, MAT[k].floor, 0, true); ground(r, ceiling, r.h, false);
    for (let i = 1; i < 4; i++) if (k !== 'G' || i !== 2) box(k === 'H' || k === 'G' ? .12 : .3, .25, r.z1 - r.z0, trim, r.x0 + (r.x1 - r.x0) * i / 4, r.h - .125, (r.z0 + r.z1) / 2);
    const sides = [
      { axis: 'x', at: r.z0, in: 1, a: r.x0, b: r.x1, turn: 0 }, { axis: 'x', at: r.z1, in: -1, a: r.x0, b: r.x1, turn: Math.PI },
      { axis: 'z', at: r.x0, in: 1, a: r.z0, b: r.z1, turn: Math.PI / 2 }, { axis: 'z', at: r.x1, in: -1, a: r.z0, b: r.z1, turn: -Math.PI / 2 }];
    for (const s of sides) {
      const at = s.at + s.in * T, put = (a, b, y0, y1, mat, off = 0) => {
        const c = (a + b) / 2, p = at + s.in * off;
        return s.axis === 'x' ? panel(b - a, y1 - y0, mat, c, (y0 + y1) / 2, p, s.turn) : panel(b - a, y1 - y0, mat, p, (y0 + y1) / 2, c, s.turn);
      };
      const rail = (a, b, y, h, d) => { const c = (a + b) / 2, p = at + s.in * d / 2; s.axis === 'x' ? box(b - a, h, d, trim, c, y, p) : box(d, h, b - a, trim, p, y, c); };
      const doors = DOORS.filter(d => d.axis === s.axis && Math.abs((s.axis === 'x' ? d.z : d.x) - s.at) < .01 && (s.axis === 'x' ? d.x : d.z) > s.a && (s.axis === 'x' ? d.x : d.z) < s.b)
        .map(d => ({ c: s.axis === 'x' ? d.x : d.z, w: d.w, h: d.guard === undefined ? DOOR_H : GUARD_DOOR_H })).sort((p, q) => p.c - q.c);
      let from = s.a;
      const solid = (a, b) => {
        if (b - a < .02) return;
        put(a, b, 0, 1.05, MAT[k].low); put(a, b, 1.05, r.h, MAT[k].wall);
        rail(a, b, 1.05, .06, .05); rail(a, b, .09, .18, .035); rail(a, b, r.h - .3, .1, .08);
        const g = put(a, b, 0, .9, shade, .037).geometry.attributes.uv; g.set([0, 1, 1, 1, 0, 0, 1, 0]);
        if (b - a > 2.2 && (k === 'A' || k === 'B')) free.push({ ...s, at, a, b });
      };
      for (const d of doors) {
        solid(from, d.c - d.w / 2); put(d.c - d.w / 2, d.c + d.w / 2, d.h, r.h, MAT[k].wall); from = d.c + d.w / 2;
      }
      solid(from, s.b);
      const w = s.b - s.a, edge = add(new THREE.PlaneGeometry(w, .8), shade, 0, .004, 0), c = (s.a + s.b) / 2, p = at + s.in * .4;
      edge.rotation.set(-Math.PI / 2, 0, s.axis === 'x' ? (s.in > 0 ? Math.PI : 0) : (s.in > 0 ? -Math.PI / 2 : Math.PI / 2));
      s.axis === 'x' ? edge.position.set(c, .004, p) : edge.position.set(p, .004, c);
    }
  }
  // Door frames, and the two doors of the control room
  const leaves = [];
  for (const d of DOORS) {
    const h = d.guard === undefined ? DOOR_H : GUARD_DOOR_H, g = new THREE.Group();
    g.position.set(d.x, 0, d.z); g.rotation.y = d.axis === 'x' ? 0 : Math.PI / 2; scene.add(g);
    for (const s of [-1, 1]) box(.14, h, T * 2 + .16, trim, s * d.w / 2, h / 2, 0, g);
    box(d.w + .28, .16, T * 2 + .16, trim, 0, h + .02, 0, g);
    if (d.guard !== undefined) {
      const hinge = new THREE.Group(), side = d.guard ? 1 : -1; hinge.position.set(side * (d.w / 2 - .07), 0, 0); g.add(hinge);
      const leaf = box(d.w - .14, h - .06, .06, tinted('wood_floor_worn', '#5d4a3a'), -side * (d.w / 2 - .07), h / 2 - .03, 0, hinge); leaf.castShadow = true;
      for (const y of [.55, 1.5]) box(d.w - .5, .7, .075, trim, -side * (d.w / 2 - .07), y, 0, hinge);
      add(new THREE.SphereGeometry(.035, 12, 8), new THREE.MeshStandardMaterial({ color: '#c9a253', metalness: 1, roughness: .3 }), -side * (d.w - .28), 1.02, .07, hinge);
      hinge.userData.dir = side; leaves.push(hinge);
    }
  }
  // Paintings
  const gold = new THREE.MeshStandardMaterial({ color: '#8d713a', metalness: .8, roughness: .45 });
  free.forEach((s, i) => {
    for (let c = s.a + 1.6, n = 0; c < s.b - 1; c += 3.3, n++) {
      const g = new THREE.Group(), w = 1.7, h = .96;
      box(w + .16, h + .16, .05, gold, 0, 0, .025, g);
      add(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: art[(i * 2 + n) % art.length], roughness: .7 }), 0, 0, .055, g);
      g.rotation.y = s.turn; s.axis === 'x' ? g.position.set(c, 2.35, s.at) : g.position.set(s.at, 2.35, c); scene.add(g);
    }
  });

  // ---- Lights: exactly three per room and one room lit at a time, so every view uses the same shaders
  const panes = canvas(256, 256, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.filter = 'blur(2px)'; g.fillStyle = '#fff'; for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) g.fillRect(44 + i * 58, 24 + j * 53, 50, 45); });
  const blank = canvas(4, 4, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); });
  const lights = {};
  function spot(k, colour, power, from, to, angle, map) {
    const l = new THREE.SpotLight(colour, power, 0, angle, .9, 1.4);
    l.position.set(...from); l.target.position.set(...to); scene.add(l, l.target);
    l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.camera.near = .3; l.shadow.bias = -.0006; l.shadow.normalBias = .03; l.shadow.radius = 3;
    l.shadow.autoUpdate = false; l.shadow.needsUpdate = true; l.visible = false; l.userData.power = power;
    if (map) l.map = map;
    (lights[k] ||= []).push(l); return l;
  }
  const moon = '#a9c4ff', lamp = '#ffd9a3';
  for (const [k, power] of [['A', 1], ['B', 1], ['C', .8], ['H', .5]]) {
    const r = ROOMS[k], at = (u, v) => [r.x0 + (r.x1 - r.x0) * u, r.z0 + (r.z1 - r.z0) * v], [mx, mz] = at(.5, .5), [ax, az] = at(k === 'H' ? .5 : .27, k === 'H' ? .25 : .5), [bx, bz] = at(k === 'H' ? .5 : .75, k === 'H' ? .78 : .5);
    spot(k, moon, 120 * power, [mx - 1.5, r.h - .1, mz - 1.2], [mx + 1.2, 0, mz + 1], .72, panes);
    spot(k, lamp, 50 * power, [ax, r.h - .15, az], [ax + .2, 0, az], 1.22);
    spot(k, lamp, 50 * power, [bx, r.h - .15, bz], [bx - .2, 0, bz], 1.22);
  }
  spot('G', '#a8c6d8', 20, [3.5, 2.1, 15], [3.8, 1, 10], 1.1, blank);          // glow of the screens
  spot('G', '#ffc98a', 9, [5.4, 1.75, 14.7], [4.9, .7, 15.1], 1.1);             // desk lamp
  spot('G', '#ffd9a3', 30, [3.9, 2.85, 12.4], [4, 0, 11.4], 1.25);              // over the doors

  // ---- Security cameras, each with a red light that tells intruders they are being watched
  const cams = CAMERAS.map(c => {
    const cam = new THREE.PerspectiveCamera(FOV, ASPECT, .15, 40); cam.position.set(...c.at); cam.lookAt(...c.to); cam.updateMatrixWorld();
    const body = models.camera.clone(); body.position.set(...c.at); body.position.y -= .1; body.rotation.y = Math.atan2(c.f[0], c.f[2]); body.visible = true;
    const led = add(new THREE.SphereGeometry(.035, 8, 6), new THREE.MeshBasicMaterial({ color: '#200' }), 0, 0, 0); led.position.set(...c.at).add(new THREE.Vector3(c.f[0], 0, c.f[2]).multiplyScalar(.45)); led.position.y += .02;
    scene.add(body);
    return { cam, body, led };
  });

  // ---- Control room
  const wall = new THREE.Group(); scene.add(wall);
  const TV = { x: 3.5, z: 15.45, dx: .68, dy: .56, y: 1.12 };
  for (let j = 0; j < 4; j++) box(2.3, .035, .5, dark, TV.x, TV.y - .02 + j * TV.dy, TV.z, wall);
  for (const s of [-1, 1]) for (const d of [-.22, .22]) box(.04, 2.9, .04, dark, TV.x + s * 1.13, 1.45, TV.z + d, wall);
  const screens = [], glass = new THREE.PlaneGeometry(.402, .312, 16, 12), p = glass.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, .022 * (1 - (p.getX(i) / .201) ** 2) * (1 - (p.getY(i) / .156) ** 2));
  glass.computeVertexNormals();
  for (let i = 0; i < 9; i++) {
    const set = new THREE.Group(), row = i / 3 | 0, col = i % 3;
    set.position.set(TV.x + (1 - col) * TV.dx, TV.y + (2 - row) * TV.dy, TV.z); set.rotation.y = Math.PI; // the guard looks south, so left is east
    const body = models.tv.clone(); body.castShadow = false; set.add(body);
    const s = new THREE.Mesh(glass, dark); s.position.set(-.0655, .259, .197); set.add(s); wall.add(set); screens.push(s);
  }
  // Something to look at between the doors
  const shelf = models.bookshelf.clone(); shelf.position.set(5.75, 0, 10.45); scene.add(shelf);
  for (let i = 0; i < 46; i++) { const h = .2 + (i * 37 % 7) * .008; box(.045, h, .18, new THREE.MeshStandardMaterial({ color: ['#5b2a26', '#2f4038', '#6b5a35', '#30384a', '#75706a'][i * 7 % 5], roughness: .8 }), 5.2 + i % 23 * .049, [.92, 1.24][i / 23 | 0] + h / 2 - .02, 10.42); }
  const board = panel(1.25, .85, new THREE.MeshStandardMaterial({ roughness: .95, map: canvas(640, 435, (g, w, h) => {
    g.fillStyle = '#7d5c3b'; g.fillRect(0, 0, w, h);
    const note = (x, y, a, b, turn, colour, lines, size) => { g.save(); g.translate(x, y); g.rotate(turn); g.fillStyle = colour; g.shadowColor = '#0008'; g.shadowBlur = 8; g.shadowOffsetY = 4; g.fillRect(0, 0, a, b); g.shadowColor = 'transparent'; g.fillStyle = '#26211c'; g.font = `600 ${size}px "Barlow Condensed", sans-serif`; lines.forEach((t, i) => g.fillText(t, 14, 14 + size * (i + .8) * 1.12)); g.fillStyle = '#b3261e'; g.beginPath(); g.arc(a / 2, 8, 6, 0, 7); g.fill(); g.restore(); };
    note(30, 40, 270, 330, -.03, '#eee6d2', ['NIGHT RULES', '1. Count the exhibits', '2. Count them again', '3. Exhibits do not', '    have knees', '4. If the armchair is', '    new, it is not ours'], 30);
    note(335, 30, 265, 150, .04, '#e9d978', ['Who keeps moving', 'the horse??'], 34); note(350, 225, 240, 170, -.05, '#dfe5e8', ['MISSING', '1 night guard', 'Last seen: here'], 34);
  }) }), 3.85, 1.75, 10 + T + .03, 0); board.geometry.attributes.uv.set([0, 1, 1, 1, 0, 0, 1, 0]);
  box(1.35, .95, .04, trim, 3.85, 1.75, 10 + T + .005);
  const desk = tinted('wood_floor_worn', '#6b4f3a');
  box(3, .05, .75, desk, 3.6, .76, 14.75).castShadow = true;
  for (const x of [2.2, 5]) box(.06, .74, .65, desk, x, .37, 14.75);
  add(new THREE.CylinderGeometry(.04, .035, .1, 20), new THREE.MeshStandardMaterial({ color: '#b9b4a6', roughness: .4 }), 2.75, .835, 14.65).castShadow = true;
  const key = box(.5, .03, .17, dark, 3.5, .8, 14.6); for (let i = 0; i < 24; i++) box(.03, .015, .03, new THREE.MeshStandardMaterial({ color: '#6b6a64' }), -.21 + i % 12 * .038, .02, i < 12 ? -.03 : .03, key);
  add(new THREE.CylinderGeometry(.01, .01, .7, 8), dark, 5.05, 1.1, 14.95); const shadeCone = add(new THREE.ConeGeometry(.13, .16, 24, 1, true), new THREE.MeshStandardMaterial({ color: '#33513f', side: THREE.DoubleSide, emissive: '#3a2a10' }), 5.05, 1.46, 14.9); shadeCone.rotation.x = .25;

  // ---- Exhibits
  const blob = new THREE.MeshBasicMaterial({ color: 0, transparent: true, depthWrite: false, alphaMap: canvas(64, 64, (g, w) => { const l = g.createRadialGradient(32, 32, 6, 32, 32, 32); l.addColorStop(0, '#999'); l.addColorStop(.55, '#555'); l.addColorStop(1, '#000'); g.fillStyle = l; g.fillRect(0, 0, w, w); }), polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  blob.alphaMap.colorSpace = THREE.NoColorSpace;
  let items = [];
  const dirty = k => k && lights[k].forEach(l => { l.shadow.needsUpdate = true; });
  function exhibits(objects) {
    for (const g of items) scene.remove(g);
    items = objects.map(o => {
      const g = new THREE.Group(), body = models[o.kind].clone(), spotm = new THREE.Mesh(new THREE.PlaneGeometry(o.size[0] * 1.5 + .15, o.size[2] * 1.5 + .15), blob);
      spotm.rotation.x = -Math.PI / 2; spotm.position.y = .006; g.add(body, spotm); g.userData = { body, x: o.x, z: o.z, phase: o.id * 1.7, sway: 0, fall: 0 };
      scene.add(g); return g;
    });
    Object.keys(lights).forEach(dirty); place(objects, 0);
  }
  const roomOf = (x, z) => Object.keys(ROOMS).find(k => x >= ROOMS[k].x0 && x <= ROOMS[k].x1 && z >= ROOMS[k].z0 && z <= ROOMS[k].z1);
  /** Put the exhibits where the rules say. An exhibit on the move rocks and hops along, since it has no legs. */
  function place(objects, dt) {
    objects.forEach((o, i) => {
      const g = items[i], u = g.userData, step = Math.hypot(o.x - u.x, o.z - u.z);
      if (step > 1e-5 || u.sway > .01 || (o.out && u.fall < 1)) dirty(roomOf(o.x, o.z));
      u.x = o.x; u.z = o.z; u.phase += step * 9;
      u.sway += ((step > 1e-5 ? 1 : 0) - u.sway) * Math.min(1, dt * 14);
      if (o.out) u.fall = Math.min(1, u.fall + dt * 1.8);
      g.position.set(o.x, 0, o.z); g.rotation.y = o.rot;
      const fall = u.fall < .8 ? (u.fall / .8) ** 2 : 1 - Math.sin((u.fall - .8) * 5 * Math.PI) * .05, low = Math.min(.9, 1.2 / o.size[1]);
      u.body.position.y = Math.abs(Math.sin(u.phase)) * .05 * u.sway + fall * o.size[2] / 2;
      u.body.rotation.set(-fall * Math.PI / 2, 0, Math.sin(u.phase) * .07 * u.sway * low);
    });
  }
  const rig = (on) => { for (const k in lights) for (const l of lights[k]) l.visible = k === on; };
  return {
    scene, cams, screens, wall, leaves, lights, exhibits, place, rig, TV, get items() { return items; },
    /** Show earlier positions for one picture; call the returned function to put things back. */
    rewound(past) {
      const now = items.map(g => [g.position.x, g.position.z, g.rotation.y]);
      past.forEach(([x, z, r], i) => { items[i].position.x = x; items[i].position.z = z; items[i].rotation.y = r; });
      Object.keys(lights).forEach(dirty);
      return () => { now.forEach(([x, z, r], i) => { items[i].position.x = x; items[i].position.z = z; items[i].rotation.y = r; }); Object.keys(lights).forEach(dirty); };
    },
  };
}
