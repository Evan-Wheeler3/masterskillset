// Grandpa: his body, posed by code from head to slippers, and his temper.
import * as THREE from 'three';
import { Surface } from './world.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), clamp = THREE.MathUtils.clamp, mix = THREE.MathUtils.lerp, smooth = THREE.MathUtils.smoothstep, UP = V(0, 1, 0);
const ease = (rate, dt) => 1 - Math.exp(-rate * dt), basis = new THREE.Matrix4();
/** The turn that takes the resting pair (d0, h0) to (d, h). */
function turn(d0, h0, d, h, out) { const a = new THREE.Matrix4().makeBasis(d0, h0, V().crossVectors(d0, h0)), hh = h.clone().addScaledVector(d, -h.dot(d)).normalize(); basis.makeBasis(d, hh, V().crossVectors(d, hh)); return out.setFromRotationMatrix(basis.multiply(a.transpose())); }

export async function makeGrandpa(world, data, bin, sound) {
  const { scene } = world, root = new THREE.Group(); scene.add(root);
  const rest = {}, bones = {}, list = data.bones.map(b => { const o = new THREE.Bone(); o.name = b.name; bones[b.name] = o; rest[b.name] = V(...b.at); return o; }), want = {};
  data.bones.forEach(b => { want[b.name] = Q(); if (b.parent) { bones[b.parent].add(bones[b.name]); bones[b.name].position.subVectors(rest[b.name], rest[b.parent]); } else { root.add(bones[b.name]); bones[b.name].position.copy(rest[b.name]); } });
  root.updateMatrixWorld(true); const skeleton = new THREE.Skeleton(list), parentOf = Object.fromEntries(data.bones.map(b => [b.name, b.parent])), tris = {}; let slipperMesh;
  for (const p of data.parts) {
    let o = p.offset; const take = (T, n) => { const a = new T(bin.slice(o, o + n * T.BYTES_PER_ELEMENT)); o += n * T.BYTES_PER_ELEMENT; return a; }, g = new THREE.BufferGeometry(), pos = take(Float32Array, p.count * 3), nor = take(Float32Array, p.count * 3), uv = take(Float32Array, p.count * 2), we = take(Float32Array, p.count * 4), jo = take(Uint16Array, p.count * 4), ix = take(Uint32Array, p.indices);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('skinWeight', new THREE.BufferAttribute(we, 4)); g.setAttribute('skinIndex', new THREE.BufferAttribute(jo, 4)); g.setIndex(new THREE.BufferAttribute(ix, 1));
    const map = await world.texture(p.map, true), skin = p.name === 'body' || p.name === 'head', m = new THREE.SkinnedMesh(g, new THREE.MeshPhysicalMaterial({ map, roughness: skin ? .62 : .85, sheen: skin ? .35 : .5, sheenRoughness: .5, sheenColor: new THREE.Color(skin ? 0xff9a78 : 0xaaaaaa), side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }));
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false; root.add(m); m.bind(skeleton, new THREE.Matrix4()); world.hide(m);
    for (let i = 0; i < ix.length; i += 3) { const v = ix[i]; let b = 0; for (let k = 1; k < 4; k++) if (we[v * 4 + k] > we[v * 4 + b]) b = k; const n = data.bones[jo[v * 4 + b]].name, r = rest[n], q = tris[n] ??= []; for (let k = 0; k < 3; k++) { const e = ix[i + k] * 3; q.push(pos[e] - r.x, pos[e + 1] - r.y, pos[e + 2] - r.z); } }
    if (p.name === 'shoes') { const keep = []; for (let i = 0; i < ix.length; i += 3) if (pos[ix[i] * 3] > 0) keep.push(ix[i], ix[i + 1], ix[i + 2]); const s = g.clone(); s.deleteAttribute('skinIndex'); s.deleteAttribute('skinWeight'); s.setIndex(keep); s.translate(-.16, -.05, -.03); slipperMesh = new THREE.Mesh(s, m.material); slipperMesh.castShadow = true; slipperMesh.visible = false; scene.add(slipperMesh); }
  }
  // Every part of him can be landed on, and moves with its bone
  const parts = Object.entries(tris).filter(([, t]) => t.length > 90).map(([n, t]) => { const s = new Surface('grandpa', new Float32Array(t), bones[n]); s.bone = n; world.list.push(s); return s; });

  // The swatter: wire handle and a holed red paddle. It lies along +z with its face towards -y.
  const swatter = new THREE.Group(), SW = .47; {
    const red = new THREE.MeshPhysicalMaterial({ color: 0xc4231a, roughness: .42, clearcoat: .4, side: THREE.DoubleSide }), wire = new THREE.MeshStandardMaterial({ color: 0xb9b9b4, roughness: .3, metalness: .9 }), s = new THREE.Shape(), w = .055, h = .062, r = .016;
    s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w * .92, h - r); s.quadraticCurveTo(w * .9, h, w * .9 - r, h); s.lineTo(-w * .9 + r, h); s.quadraticCurveTo(-w * .9, h, -w * .92, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h);
    for (let y = -4; y <= 4; y++) for (let x = -3; x <= 3; x++) { const c = new THREE.Path(), a = x * .0132, b = y * .0122, k = .0042; c.moveTo(a - k, b - k); c.lineTo(a - k, b + k); c.lineTo(a + k, b + k); c.lineTo(a + k, b - k); c.closePath(); s.holes.push(c); }
    const pad = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .0022, bevelEnabled: false }).translate(0, 0, -.0011).rotateX(Math.PI / 2), red); pad.position.z = SW; const rod = new THREE.Mesh(new THREE.CylinderGeometry(.0022, .0022, SW - .1, 8).rotateX(Math.PI / 2), wire), neck = new THREE.Mesh(new THREE.CylinderGeometry(.007, .004, .06, 10).rotateX(Math.PI / 2), red), grip = new THREE.Mesh(new THREE.CapsuleGeometry(.0085, .13, 6, 14).rotateX(Math.PI / 2), red);
    rod.position.z = SW / 2; neck.position.z = SW - .085; grip.position.z = -.01; swatter.add(pad, rod, neck, grip); swatter.traverse(o => { o.castShadow = true; }); }
  bones.palmR.add(swatter); swatter.position.set(-.012, -.034, .0); swatter.visible = false;
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(.3, .3), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, map: (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.filter = 'blur(7px)'; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(30, 26, 68, 76, 12); g.fill(); return new THREE.CanvasTexture(c); })() })); mark.renderOrder = 1; scene.add(mark);

  // ---- Where he can walk: a coarse grid of the floor
  const { W, D } = world.room, CELL = .12, nx = Math.ceil(2 * W / CELL), nz = Math.ceil(2 * D / CELL), wall = new Uint8Array(nx * nz), R = .2;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = -W + (i + .5) * CELL, z = -D + (j + .5) * CELL; wall[j * nx + i] = +(Math.abs(x) > W - R || Math.abs(z) > D - R || world.info.solid.some(([a, b, c, d]) => x > a - R && x < c + R && -z > b - R && -z < d + R)); }
  const cell = p => [clamp((p.x + W) / CELL | 0, 0, nx - 1), clamp((p.z + D) / CELL | 0, 0, nz - 1)];
  /** Steps towards `to`: the open floor cell nearest to it, then back along the shortest way. */
  function route(from, to) {
    const [a, b] = cell(from), start = b * nx + a, dist = new Int32Array(nx * nz).fill(-1), prev = new Int32Array(nx * nz).fill(-1), q = [start]; dist[start] = 0; let best = start, bd = 1e9;
    for (let h = 0; h < q.length; h++) { const c = q[h], i = c % nx, j = c / nx | 0, d = Math.hypot(-W + (i + .5) * CELL - to.x, -D + (j + .5) * CELL - to.z); if (d < bd - .02) { bd = d; best = c; }
      for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const x = i + u, z = j + v, k = z * nx + x; if (x < 0 || z < 0 || x >= nx || z >= nz || dist[k] >= 0 || (wall[k] && !wall[c])) continue; if (u && v && !wall[c] && (wall[j * nx + x] || wall[z * nx + i])) continue; dist[k] = dist[c] + 1; prev[k] = c; q.push(k); } }
    const path = []; for (let c = best; c >= 0 && c !== start; c = prev[c]) path.push(V(-W + (c % nx + .5) * CELL, 0, -D + ((c / nx | 0) + .5) * CELL)); return path.reverse();
  }

  // ---- Posing
  const chair = V(world.info.chair[0] - .13, 0, -world.info.chair[1]), SEAT = .63, FRONT = V(chair.x - .62, 0, chair.z), pos = {}, L = (a, b) => rest[a].distanceTo(rest[b]);
  const arm = { L: { a: L('armL', 'foreL'), b: L('foreL', 'handL'), d0: V(1, 0, 0), h0: V(0, -1, 0) }, R: { a: L('armR', 'foreR'), b: L('foreR', 'handR'), d0: V(-1, 0, 0), h0: V(0, 1, 0) } }, leg = { a: L('thighL', 'shinL'), b: L('shinL', 'footL') };
  const body = { yaw: -Math.PI / 2, x: chair.x, z: chair.z, sit: 1, lean: 0, twist: 0, side: 0, look: V(0, 1, 0), headQ: Q(), stride: 0, speed: 0, hand: { L: { p: V(), q: Q() }, R: { p: V(), q: Q() } }, grip: 0, jaw: 0 };
  /** Two bones reaching from `s` to `t`; the joint bends towards `pole`. */
  function reach(s, t, la, lb, pole) { const d = V().subVectors(t, s); let l = d.length(); const m = (la + lb) * .998; if (l > m) { t = s.clone().addScaledVector(d, m / l); l = m; } l = Math.max(l, Math.abs(la - lb) + .01); d.subVectors(t, s).normalize(); const c = clamp((la * la + l * l - lb * lb) / (2 * la * l), -1, 1), k = pole.clone().addScaledVector(d, -pole.dot(d)); if (k.lengthSq() < 1e-6) k.set(0, 0, 1); k.normalize(); const e = s.clone().addScaledVector(d, la * c).addScaledVector(k, la * Math.sqrt(1 - c * c)); return { e, t, up: V().subVectors(e, s).normalize(), low: V().subVectors(t, e).normalize() }; }
  function place(n) { const p = parentOf[n]; pos[n] = p ? rest[n].clone().sub(rest[p]).applyQuaternion(want[p]).add(pos[p]) : pos[n]; }
  function limb(kind, s, target, pole) {
    const [x, y, z] = kind === 'arm' ? ['arm', 'fore', 'hand'].map(n => n + s) : ['thigh', 'shin', 'foot'].map(n => n + s), A = kind === 'arm' ? arm[s] : { ...leg, d0: V(0, -1, 0), h0: V(1, 0, 0) }; place(x);
    const r = reach(pos[x], target, A.a, A.b, pole), h = V().crossVectors(r.up, r.low); if (h.lengthSq() < 1e-5) h.crossVectors(r.up, pole).negate(); h.normalize(); if (kind === 'leg' && h.x < 0) h.negate(); turn(A.d0, A.h0, r.up, h, want[x]); turn(A.d0, A.h0, r.low, h, want[y]); place(y); place(z); return r;
  }
  function pose(t) {
    const b = body, sit = b.sit, walk = clamp(b.speed / .7, 0, 1), ph = b.stride, breathe = Math.sin(t * 1.5) * .008; root.position.set(b.x, 0, b.z); root.rotation.y = b.yaw;
    const low = b.crouch ?? 0; pos.hips = V(Math.sin(ph) * .025 * walk, mix(rest.hips.y - .012 + Math.abs(Math.cos(ph)) * .018 * walk - low * .16, SEAT + .13, sit), b.slide ?? 0);
    want.hips.setFromEuler(new THREE.Euler(mix(.06, -.3, sit) + low * .3, b.twist * .25 + Math.sin(ph) * .08 * walk, Math.sin(ph) * .05 * walk, 'YXZ')); place('chest');
    want.chest.setFromEuler(new THREE.Euler(mix(.12, -.2, sit) + b.lean + breathe, b.twist, b.side - Math.sin(ph) * .04 * walk, 'YXZ')); for (const n of ['neck', 'clavL', 'clavR']) { place(n); want[n].copy(want.chest); }
    want.neck.slerp(b.headQ, .35); place('head'); want.head.copy(b.headQ); place('jaw'); want.jaw.copy(want.head).multiply(Q().setFromAxisAngle(V(1, 0, 0), b.jaw * .3));
    for (const s of ['L', 'R']) {
      const k = s === 'L' ? 1 : -1, w = ph + (k > 0 ? 0 : Math.PI); want['pelvis' + s].copy(want.hips); place('pelvis' + s);
      const foot = V(k * mix(.15, .17, sit), .064 + Math.max(0, Math.cos(w)) * .055 * walk, mix(Math.sin(w) * .15 * walk, .36 + (k > 0 ? .02 * Math.sin(t * 2.2) : 0), sit)); foot.y = mix(foot.y, .31, sit);
      limb('leg', s, foot, V(k * .25, .15, 1)); want['foot' + s].setFromEuler(new THREE.Euler(sit > .5 ? -.25 : Math.max(0, -Math.sin(w)) * .35 * walk, k * .22, 0));
      const h = b.hand[s]; limb('arm', s, h.p, V(k * .55, -1, -.35)); want['hand' + s].copy(h.q); place('palm' + s);
      const curl = s === 'R' ? b.grip : .35; for (const [n, d] of [['palm', 1.25], ['tips', 2.7]]) want[n + s].copy(h.q).multiply(Q().setFromAxisAngle(V(0, 0, 1), -k * curl * d));
      if (s === 'R' && b.grip > .4) want.palmR.copy(h.q); for (const n of ['thumbA', 'thumbB']) want[n + s].copy(h.q).multiply(Q().setFromAxisAngle(V(0, 1, 0), k * curl * .5)); for (const n of ['palm', 'tips']) place(n + s);
    }
    bones.hips.position.copy(pos.hips); for (const n in want) { const p = parentOf[n]; bones[n].quaternion.copy(p ? want[p].clone().invert().multiply(want[n]) : want[n]); }
    root.updateMatrixWorld(true);
  }
  const local = p => root.worldToLocal(p.clone()), localDir = d => d.clone().applyAxisAngle(UP, -body.yaw);

  // ---- Temper
  const me = { root, bones, body, swatter, mark, slipper: { mesh: slipperMesh, on: false, from: V(), to: V(), t: 0 }, anger: 8, state: 'sit', attack: null, cool: 2, stun: 0, armed: false, hits: 0, unreachable: 0, calmFor: 0, path: [], rethink: 0, step: 0, talk: 4, watching: true, events: [], enabled: false };
  const say = (names, gap = 3) => { if (me.talk > 0) return; me.talk = gap + Math.random() * 3; me.speaking = sound.at(names[Math.random() * names.length | 0], bones.head, 1); };
  me.annoy = n => { me.anger = clamp(me.anger + n, 0, 100); };
  me.face = () => bones.head.getWorldPosition(V());
  me.nose = () => bones.jaw.localToWorld(V(0, .075, .135));
  const shoulder = () => bones.armR.getWorldPosition(V());
  const REACH = () => arm.R.a + arm.R.b + (me.armed ? SW : .13);
  me.canReach = p => { const d = shoulder().distanceTo(p); return d < REACH() + (me.state === 'hunt' ? .1 : .46) && d > .08; };
  /** Where the hand goes for a blow on point p with outward direction n. k = 1 is fully drawn back. */
  function blow(p, n, k) {
    const len = me.armed ? SW : .1, sh = shoulder(), s = p.clone().sub(sh); s.addScaledVector(n, -s.dot(n)); if (s.lengthSq() < .01) s.copy(UP).addScaledVector(n, -n.y).addScaledVector(V(-Math.sin(body.yaw), 0, -Math.cos(body.yaw)), .3); s.normalize();
    const a = k * 1.25, shaft = s.clone().multiplyScalar(Math.cos(a)).addScaledVector(n, Math.sin(a)), face = n.clone().multiplyScalar(Math.cos(a)).addScaledVector(s, -Math.sin(a));
    const hand = p.clone().addScaledVector(s, -len).addScaledVector(n, .036 + k * .16).addScaledVector(sh.clone().sub(p).normalize(), k * .14), q = Q();
    // Resting right hand: fingers -x, back of the hand +y, thumb +z. The swatter lies along the thumb.
    if (me.armed) turn(V(0, 0, 1), V(0, 1, 0), localDir(shaft), localDir(face), q); else turn(V(-1, 0, 0), V(0, 1, 0), localDir(shaft), localDir(face), q);
    hand.sub(V(-.13, me.armed ? -.034 : 0, 0).applyQuaternion(q).applyAxisAngle(UP, body.yaw).multiplyScalar(me.armed ? 1 : 0)); return { p: local(hand), q };
  }
  me.tip = () => me.armed ? swatter.localToWorld(V(0, 0, SW)) : bones.palmR.localToWorld(V(-.03, -.02, 0));

  me.update = (t, dt, fly) => {
    const b = body, A = me.anger, f = fly.pos, head = me.face(), near = f.distanceTo(head), on = fly.landed?.surface, onMe = on?.name === 'grandpa', alive = fly.alive && me.enabled; me.talk -= dt; me.stun = Math.max(0, me.stun - dt); me.cool -= dt * (me.stun ? 0 : 1);
    // What winds him up
    if (alive) { const buzz = fly.quiet; if (onMe) me.annoy(dt * 5.5 * buzz); else if (near < .55) me.annoy(dt * 6.5 * buzz * (fly.landed ? .4 : 1)); else if (near < 1.5) me.annoy(dt * (fly.landed ? 1.15 : 1.6) * buzz);
      if (on?.name === 'screen' && b.sit > .5) me.annoy(dt * 7); else if (fly.food && f.distanceTo(head) < 1.8) me.annoy(dt * 3.2); if (near > 1.7 || !alive) me.annoy(-dt * (me.state === 'hunt' ? 1.7 : 1.1)); }
    me.puff = me.state === 'hunt' ? (me.puff ?? 0) + dt : me.state === 'sit' ? 0 : me.puff; if (me.puff > 14 && me.state === 'hunt') { me.annoy(-dt * 5); if (!me.tired) { me.tired = true; me.events.push('tired'); } } else if (me.state === 'sit') me.tired = false; // he is not as young as he was
    const see = alive && (A > 14 || onMe || near < .7);
    // Standing up, hunting, giving up
    if (me.state === 'sit') { b.sit = Math.min(1, b.sit + dt / 1.1); if (!me.armed && A > 26 && !me.attack) { me.armed = true; swatter.visible = true; me.events.push('armed'); say(['grunt2', 'mumble2']); } if (A > 58 && !me.attack && !me.stun) { me.state = 'rise'; sound.at('grunt3', bones.head, 1); me.events.push('rise'); } }
    else if (me.state === 'rise') { b.sit = Math.max(0, b.sit - dt / 1.15); if (!b.sit) { me.state = 'hunt'; me.calmFor = 0; } }
    else if (me.state === 'hunt') { me.calmFor = A < 34 ? me.calmFor + dt : 0; if (me.calmFor > 3 && !me.attack) { me.state = 'home'; me.path = []; me.rethink = 0; me.events.push('home'); } }
    else if (me.state === 'home') { if (A > 62) me.state = 'hunt'; if (Math.hypot(b.x - FRONT.x, b.z - FRONT.z) < .1 && Math.abs(Math.sin((b.yaw + Math.PI / 2) / 2)) < .08) { me.state = 'sit'; sound.at('grunt1', bones.head, .8); } }
    if (me.state === 'sit' || me.state === 'rise') { const s = smooth(b.sit, 0, 1); b.x = mix(FRONT.x, chair.x, s); b.z = chair.z; b.yaw = -Math.PI / 2; b.speed = 0; b.crouch = Math.sin(s * Math.PI) * .9; if (!me.attack) b.lean += (Math.sin(s * Math.PI) * .6 - b.lean) * ease(9, dt); }
    else {
      b.crouch = (b.crouch ?? 0) * (1 - ease(6, dt)); const goal = me.state === 'home' ? FRONT : f, flat = Math.hypot(goal.x - b.x, goal.z - b.z); me.rethink -= dt; if (me.rethink < 0) { me.rethink = .45; me.path = route(V(b.x, 0, b.z), goal); if (me.state === 'home' && (flat < .4 || !me.path.length)) me.path = [FRONT.clone()]; }
      while (me.path.length && Math.hypot(me.path[0].x - b.x, me.path[0].z - b.z) < .09) me.path.shift();
      const stop = me.state === 'home' ? 0 : .5, next = me.path[0], go = !me.attack && !me.stun && next && (flat > stop || me.state === 'home') ? mix(.55, 1.15, smooth(A, 40, 100)) : 0; b.speed += (go - b.speed) * ease(6, dt);
      let dx = f.x - b.x, dz = f.z - b.z; if (next && b.speed > .05 && go) { dx = next.x - b.x; dz = next.z - b.z; const l = Math.hypot(dx, dz) || 1; b.x += dx / l * b.speed * dt; b.z += dz / l * b.speed * dt; } else if (me.state === 'home') { dx = -1; dz = 0; }
      if (!me.attack || me.attack.t < me.attack.wind * .6) { let d = Math.atan2(dx, dz) - b.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); b.yaw += d * ease(4.5, dt); }
      const s0 = Math.floor(b.stride / Math.PI); b.stride += b.speed * dt * 8.5; if (Math.floor(b.stride / Math.PI) !== s0 && b.speed > .2) sound.at(s0 % 2 ? 'step1' : 'step2', root, .5);
    }
    // Head: the television, or the fly
    const eye = see ? f : world.screen.getWorldPosition(V()); b.look.lerp(eye, ease(see ? 7 : 2.5, dt)); { const d = localDir(b.look.clone().sub(head)).normalize(), y = clamp(Math.atan2(d.x, d.z), -1.15, 1.15), x = clamp(-Math.asin(clamp(d.y, -1, 1)), -.75, .6); const doze = !see && A < 14 && b.sit === 1 ? .32 + Math.sin(t * 1.5) * .04 : 0; b.headQ.slerp(Q().setFromEuler(new THREE.Euler(x + doze + (me.stun ? Math.sin(t * 30) * .05 : 0), y, me.stun ? .18 : 0, 'YXZ')), ease(8, dt)); }
    b.jaw += ((me.speaking?.() ?? 0) - b.jaw) * ease(25, dt);

    // The blow
    const ready = alive && !me.attack && !me.stun && me.cool < 0 && (me.state === 'sit' ? b.sit === 1 : me.state === 'hunt'); let hitting = null;
    if (ready && me.canReach(f) && (fly.landed ? fly.rest > mix(1.5, .35, A / 100) : A > 45 && fly.speed < 1.5 && near < 1.2)) {
      const slap = onMe && !me.armed; if (A > 24 || (onMe && fly.rest > 1.6)) { me.attack = { t: 0, wind: mix(1.05, .52, smooth(A, 15, 100)) * (fly.landed ? 1 : 1.1), p: f.clone(), n: fly.up.clone(), locked: false, surface: on ?? null, slap }; me.events.push('windup'); if (Math.random() < .5) say(['ugh', 'grunt1', 'mumble3'], 2); }
    }
    me.unreachable = alive && me.state === 'hunt' && !me.attack && fly.landed && !me.canReach(f) ? me.unreachable + dt * (me.path.length < 4 ? 1.4 : .4) : Math.max(0, me.unreachable - dt); const S = me.slipper;
    if (me.unreachable > 3.2 && !S.on && !me.stun) { S.on = true; S.t = 0; S.wind = .75; S.from.copy(bones.palmL.getWorldPosition(V())); S.to.copy(f); S.n = fly.up.clone(); me.unreachable = -2; me.events.push('slipper'); say(['ugh', 'grunt3'], 2); }
    if (S.on) { S.t += dt; const m = S.mesh; m.visible = true; if (S.t < S.wind) { m.position.copy(bones.palmL.localToWorld(V(.05, -.05, .02))); S.from.copy(m.position); if (S.t < S.wind * .75 && alive) { S.to.copy(f); S.n.copy(fly.up); } } else { const k = (S.t - S.wind) / .42; if (S.t - dt < S.wind) sound.at('whoosh', m, .7); m.position.lerpVectors(S.from, S.to, Math.min(1, k)); m.position.y += Math.sin(Math.min(1, k) * Math.PI) * .12; m.rotation.x += dt * 16; m.rotation.z += dt * 5; if (k >= 1 && !S.done) { S.done = true; sound.at('thud', m, 1); hitting = { p: S.to.clone(), n: S.n, r: .13, slipper: true, surface: fly.landed?.surface }; S.v = S.n.clone().multiplyScalar(.7); } if (S.done) { S.v.y -= 9 * dt; m.position.copy(S.to).addScaledVector(S.v, 0); S.to.addScaledVector(S.v, dt); if (S.to.y < .05 || S.t > S.wind + 2.4) { S.on = S.done = false; m.visible = S.to.y < .3; m.rotation.set(0, 1, 0); } } } }

    const h = b.hand, walk = clamp(b.speed / .7, 0, 1), sw = Math.sin(b.stride), rate = ease(9, dt); let tr, handRate = rate, grip = me.armed ? 1 : .3;
    const L0 = b.sit > .5 ? V(.33, .73, .2) : V(.33, .74, .06 - sw * .16 * walk); if (S.on && S.t < S.wind) L0.set(.42, 1.45, -.12); else if (S.on && S.t < S.wind + .25) L0.set(.2, 1.3, .55);
    h.L.p.lerp(L0, S.on ? ease(16, dt) : rate); h.L.q.slerp(b.sit > .5 ? Q().setFromEuler(new THREE.Euler(0, -1.35, .06, 'YXZ')) : Q().setFromEuler(new THREE.Euler(.1, -.35, -1.35, 'YXZ')), rate);
    if (me.attack) {
      const a = me.attack, STRIKE = .1; a.t += dt; const k = a.t / a.wind;
      if (!a.locked) { if (alive && f.distanceTo(a.p) < .8) { a.p.lerp(f, ease(14, dt)); a.n.lerp(fly.landed ? fly.up : shoulder().sub(f).normalize().lerp(UP, .35).normalize(), ease(12, dt)).normalize(); a.surface = fly.landed?.surface ?? null; } if (k > .74) { a.locked = true; a.p.copy(alive && f.distanceTo(a.p) < .3 ? f : a.p); a.near = alive && f.distanceTo(a.p) < .3; me.events.push('lock'); if (a.surface?.object) a.stick = { o: a.surface.object, p: a.surface.object.worldToLocal(a.p.clone()) }; } }
      if (a.stick) a.p.copy(a.stick.o.localToWorld(a.stick.p.clone()));
      const s = clamp((a.t - a.wind) / STRIKE, 0, 1), draw = s > 0 ? 1 - s * s : smooth(k, 0, .6) * (1 + .06 * Math.sin(t * 40) * smooth(k, .6, 1)); tr = blow(a.p, a.n, draw); handRate = s > 0 ? 1 : ease(mix(7, 26, k), dt); if (!me.armed) grip = 0;
      if (a.t - dt < a.wind && a.t >= a.wind) sound.at('whoosh', bones.palmR, .9);
      const dir = local(a.p); b.twist += (clamp(Math.atan2(dir.x, Math.max(.2, dir.z)) * .5 + (s > 0 ? .25 : -.3 * draw), -.8, .8) - b.twist) * ease(10, dt); const over = local(shoulder()).distanceTo(blow(a.p, a.n, 0).p) - (arm.R.a + arm.R.b) * .97; // how far short the arm falls
      b.lean = clamp(b.lean + clamp(over * 9, -1.2, 3.4) * dt * (over > 0 || b.lean > .1 ? 1 : 0), 0, 1.25); b.slide = clamp((b.slide ?? 0) + clamp(over * 3, -.4, .9) * dt, 0, b.sit > .5 ? .26 : .3);
      mark.visible = true; mark.position.copy(a.p).addScaledVector(a.n, .002); mark.quaternion.setFromUnitVectors(V(0, 0, 1), a.n); mark.scale.setScalar(mix(1.9, .82, smooth(k, 0, 1)) * (me.armed ? 1 : .8)); mark.material.opacity = fly.landed || a.locked ? .62 * smooth(k, .1, 1) : 0;
      if (s >= 1 && !a.done) { a.done = true; hitting = { p: a.p.clone(), n: a.n.clone(), r: me.armed ? .072 : .06, surface: a.surface, near: a.near }; const self = a.surface?.name === 'grandpa'; sound.at(self || !me.armed ? 'slap' : 'smack', bones.palmR, 1); if (self) { me.stun = 1.7; me.annoy(9); me.talk = 0; say(['ugh', 'grunt3'], 2); } }
      if (a.t > a.wind + STRIKE + .3) { me.attack = null; me.cool = mix(2.1, .55, smooth(A, 20, 100)); mark.visible = false; me.hits++; }
    } else {
      b.twist += (0 - b.twist) * ease(5, dt); if (b.sit === 0 || b.sit === 1) b.lean += (0 - b.lean) * ease(4, dt); mark.visible = false; b.slide = (b.slide ?? 0) * (1 - ease(3, dt)); const q = Q();
      if (b.sit > .5) { q.setFromEuler(me.armed ? new THREE.Euler(-.75, .55, .9, 'YXZ') : new THREE.Euler(0, 1.35, -.06, 'YXZ')); tr = { p: V(-.33, me.armed ? .79 : .73, me.armed ? .24 : .2), q }; }
      else if (me.state === 'hunt') { const up = .1 * Math.sin(t * 3); q.setFromEuler(new THREE.Euler(-.95 + up, .9, .1, 'YXZ')); tr = { p: V(-.36, 1.12 + up * .3 + sw * .02 * walk, .3), q }; }
      else { q.setFromEuler(new THREE.Euler(.1, .35, 1.35, 'YXZ')); tr = { p: V(-.34, .74, .06 + sw * .16 * walk), q }; }
      if (me.stun > .3 && me.state === 'sit') tr.p.lerp(local(head).add(V(-.1, .02, .1)), .6);
    }
    h.R.p.lerp(tr.p, handRate); h.R.q.slerp(tr.q, handRate); b.grip += (grip - b.grip) * ease(12, dt);
    if (alive && A > 45 && Math.random() < dt * .16) say(['say1', 'say2', 'mumble1', 'mumble2', 'mumble3'], 5); else if (A < 10 && b.sit === 1 && Math.random() < dt * .05) say(['snore', 'yawn'], 14);
    pose(t); return hitting;
  };
  b0: { body.hand.L.p.set(.33, .73, .2); body.hand.R.p.set(-.33, .73, .2); body.look.copy(world.screen.getWorldPosition(V())); pose(0); }
  me.reset = () => { me.anger = 8; me.attack = null; me.cool = 2; me.stun = 0; mark.visible = false; };
  return me;
}
