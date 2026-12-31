// The fly: her looks, her legs and her wings. Made here from simple shapes; about 15 mm long, facing -z, standing on y = 0.
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z), MM = .001;

function rng(s) { return () => (s = s * 16807 % 2147483647) / 2147483647; }
function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; }

const bodyMap = () => { const t = canvas(256, 256, (g, w, h) => { const r = rng(3); g.fillStyle = '#8f9a92'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#b9beb0' : '#20262a'; g.fillRect(i * 51, 0, 34, h); } for (let i = 0; i < 9000; i++) { g.fillStyle = r() > .5 ? '#0003' : '#fff2'; g.fillRect(r() * w, r() * h, 2, 2); } }); t.colorSpace = THREE.SRGBColorSpace; return t; };
const bellyMap = () => { const t = canvas(256, 256, (g, w, h) => { const r = rng(5), k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, '#3c4a44'); k.addColorStop(1, '#5f7a68'); g.fillStyle = k; g.fillRect(0, 0, w, h); for (let i = 1; i < 6; i++) { g.fillStyle = '#0c1012cc'; g.fillRect(0, i * 42, w, 9); g.fillStyle = '#cfe0c044'; g.fillRect(0, i * 42 + 9, w, 5); } for (let i = 0; i < 7000; i++) { g.fillStyle = r() > .5 ? '#0003' : '#fff2'; g.fillRect(r() * w, r() * h, 2, 2); } }); t.colorSpace = THREE.SRGBColorSpace; return t; };
const eyeBump = () => { const t = canvas(256, 256, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); const s = 8; for (let y = 0; y < h / s * 1.2; y++) for (let x = 0; x < w / s + 1; x++) { const a = x * s + (y % 2) * s / 2, b = y * s * .866, k = g.createRadialGradient(a, b, 0, a, b, s * .55); k.addColorStop(0, '#fff'); k.addColorStop(1, '#0000'); g.fillStyle = k; g.fillRect(a - s, b - s, s * 2, s * 2); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2); return t; };
const wingMap = () => { const t = canvas(512, 256, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.beginPath(); g.moveTo(8, 118); g.bezierCurveTo(90, 20, 330, 4, 470, 60); g.bezierCurveTo(525, 100, 500, 190, 400, 222); g.bezierCurveTo(260, 262, 90, 214, 8, 118); g.save(); g.clip();
  const k = g.createLinearGradient(0, 0, w, h); k.addColorStop(0, 'rgba(220,190,130,.75)'); k.addColorStop(.4, 'rgba(215,228,228,.42)'); k.addColorStop(1, 'rgba(205,220,230,.38)'); g.fillStyle = k; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(38,22,12,1)'; g.lineCap = 'round'; const vein = (l, ...p) => { g.lineWidth = l; g.beginPath(); g.moveTo(p[0], p[1]); g.bezierCurveTo(...p.slice(2)); g.stroke(); };
  vein(7, 8, 118, 90, 30, 330, 8, 470, 62); vein(4, 12, 118, 120, 60, 280, 48, 440, 48); vein(3.4, 14, 119, 140, 84, 320, 82, 492, 108); vein(3.4, 14, 122, 150, 120, 320, 130, 494, 142); vein(3, 16, 124, 140, 150, 300, 186, 440, 200); vein(2.6, 16, 126, 100, 160, 170, 200, 260, 232); vein(2.4, 250, 118, 250, 128, 254, 150, 262, 172); vein(2.4, 372, 88, 376, 100, 376, 120, 372, 134); vein(2, 150, 88, 152, 96, 152, 106, 150, 116);
  g.restore(); g.lineWidth = 3; g.strokeStyle = 'rgba(60,40,24,.7)'; g.stroke(); }); t.colorSpace = THREE.SRGBColorSpace; return t; };

export function makeFly() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const hull = (m, o) => new THREE.MeshPhysicalMaterial({ roughness: .38, metalness: .35, iridescence: 1, iridescenceIOR: 1.7, iridescenceThicknessRange: [180, 420], envMapIntensity: 1.3, ...o, map: m });
  const ball = (r, mat, p, s, seg = 32) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r * MM, seg, seg * .75 | 0), mat); m.position.set(...p).multiplyScalar(MM); m.scale.set(...s); m.castShadow = true; body.add(m); return m; };
  const black = new THREE.MeshStandardMaterial({ color: 0x0d0c0c, roughness: .5 }), thorax = ball(2.6, hull(bodyMap(), { color: 0xa8b4ae }), [0, 4.6, 0], [1, .92, 1.18]);
  thorax.geometry.rotateZ(Math.PI / 2); ball(1.2, hull(bodyMap(), { color: 0x9aa79c }), [0, 5.5, 2.6], [1.2, .7, .8]);
  const belly = ball(2.75, hull(bellyMap(), { color: 0xc6ffd8, metalness: .55, roughness: .3 }), [0, 4.3, 5.2], [1, .86, 1.38]); belly.geometry.rotateX(Math.PI / 2);
  const head = new THREE.Group(); head.position.set(0, 4.7, -3.6).multiplyScalar(MM); body.add(head); const inHead = (m, p) => { m.position.set(...p).multiplyScalar(MM); head.add(m); m.castShadow = true; return m; };
  inHead(new THREE.Mesh(new THREE.SphereGeometry(1.75 * MM, 24, 18).scale(1.12, 1, .75), new THREE.MeshStandardMaterial({ color: 0x35322c, roughness: .55 })), [0, 0, 0]);
  const eye = new THREE.MeshPhysicalMaterial({ color: 0x7c1510, roughness: .22, bumpMap: eyeBump(), bumpScale: 1.4, clearcoat: .7, clearcoatRoughness: .12, iridescence: .7, iridescenceIOR: 1.5, emissive: 0x250301 });
  for (const s of [-1, 1]) { inHead(new THREE.Mesh(new THREE.SphereGeometry(1.42 * MM, 32, 24).scale(.8, 1.16, .92), eye), [s * 1.25, .25, -.25]).rotation.z = s * -.14; const a = inHead(new THREE.Mesh(new THREE.CapsuleGeometry(.14 * MM, .7 * MM, 4, 8), black), [s * .28, -.05, -1.5]); a.rotation.x = -.5; }
  const mouth = new THREE.Group(); inHead(mouth, [0, -1.1, -.6]); const tube = new THREE.Mesh(new THREE.CylinderGeometry(.24 * MM, .36 * MM, 1.7 * MM, 10).translate(0, -.8 * MM, 0), black), pad = new THREE.Mesh(new THREE.SphereGeometry(.55 * MM, 14, 10).scale(1.2, .4, 1), black); pad.position.y = -1.7 * MM; mouth.add(tube, pad);
  // Bristles
  { const r = rng(9), n = 420, h = new THREE.InstancedMesh(new THREE.ConeGeometry(.035 * MM, 1, 4).translate(0, .5, 0), black, n), m = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let i = 0; i < n; i++) { const w = i % 3, c = [V(0, 4.6, 0), V(0, 4.3, 5.2), V(0, 4.7, -3.6)][w], e = [V(2.55, 2.35, 3), V(2.7, 2.32, 3.7), V(1.5, 1.6, 1.1)][w], d = V(r() * 2 - 1, r() * 1.6 - .5, r() * 2 - 1).normalize(), p = d.clone().multiply(e).add(c).multiplyScalar(MM);
      q.setFromUnitVectors(V(0, 1, 0), d.clone().add(V(0, .1, .8)).normalize()); m.compose(p, q, V(1, (.4 + r() * (w === 0 ? 1.1 : .7)) * MM, 1)); h.setMatrixAt(i, m); } body.add(h); }
  // Wings: one still pair for walking, and a soft fan for flight, too fast to see
  const wingTex = wingMap(), wingMat = new THREE.MeshPhysicalMaterial({ map: wingTex, transparent: true, side: THREE.DoubleSide, depthWrite: false, roughness: .18, iridescence: 1, iridescenceIOR: 1.45, iridescenceThicknessRange: [120, 520], envMapIntensity: 1.6 });
  const blurTex = canvas(256, 256, (g, w) => { const k = g.createRadialGradient(0, w / 2, 8, 0, w / 2, w * .96); k.addColorStop(0, 'rgba(230,225,210,.75)'); k.addColorStop(.75, 'rgba(225,232,238,.4)'); k.addColorStop(.97, 'rgba(240,240,245,.55)'); k.addColorStop(1, 'rgba(240,240,245,0)'); g.fillStyle = k; g.beginPath(); g.moveTo(0, w / 2); g.arc(0, w / 2, w * .97, -1.15, 1.15); g.fill(); });
  const blurMat = new THREE.MeshStandardMaterial({ map: blurTex, transparent: true, opacity: .4, side: THREE.DoubleSide, depthWrite: false, roughness: .3 });
  const wings = [-1, 1].map(s => {
    const hinge = new THREE.Group(); hinge.position.set(s * 1.5, 6.1, -.4).multiplyScalar(MM); body.add(hinge);
    const g = new THREE.PlaneGeometry(10.5 * MM, 5 * MM, 12, 6).translate(5.2 * MM, 0, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) / MM * .28) * .35 * MM + p.getY(i) ** 2 * 12); g.rotateX(-Math.PI / 2); g.computeVertexNormals();
    const w = new THREE.Mesh(g, wingMat); if (s < 0) w.scale.x = -1; const blur = new THREE.Mesh(new THREE.PlaneGeometry(10 * MM, 10 * MM).translate(5 * MM, 0, 0).rotateY(0), blurMat); if (s < 0) blur.scale.x = -1; w.renderOrder = 4; blur.renderOrder = 5; hinge.add(w, blur); return { s, hinge, w, blur };
  });
  // Legs: hip, knee, ankle, foot. Each foot stays put until its turn to step (three at a time).
  const seg = (r0, r1) => new THREE.Mesh(new THREE.CylinderGeometry(r1 * MM, r0 * MM, 1, 7).translate(0, .5, 0), black), legs = [];
  for (const s of [-1, 1]) [[-1.4, -6.2, 4.2], [.2, .4, 6.3], [1.6, 7.2, 5]].forEach(([hz, fz, fx], i) => legs.push({ s, i, hip: V(s * 1.5, 3.2, hz).multiplyScalar(MM), home: V(s * fx, 0, fz).multiplyScalar(MM), foot: new THREE.Vector3(), from: new THREE.Vector3(), t: 1, tri: (i + (s > 0)) % 2, parts: [seg(.34, .26), seg(.24, .15), seg(.13, .07)] }));
  for (const l of legs) for (const p of l.parts) { p.castShadow = true; body.parent.add(p); }
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(.026, .026).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, color: 0, opacity: .5, polygonOffset: true, polygonOffsetFactor: -2, map: canvas(64, 64, g => { const k = g.createRadialGradient(32, 32, 2, 32, 32, 31); k.addColorStop(0, '#fff'); k.addColorStop(.5, '#fff9'); k.addColorStop(1, '#fff0'); g.fillStyle = k; g.fillRect(0, 0, 64, 64); }) }));
  const up = V(0, 1, 0), a = V(), b = V(), c = V(), bone = (m, p, q) => { a.subVectors(q, p); const l = a.length(); m.position.copy(p); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(up, a.multiplyScalar(1 / l)); };
  let fold = 0, time = 0, group = 0; const inv = new THREE.Matrix4(), w = V();
  const q0 = new THREE.Vector3();
  const fly = { root, body, shadow, legs, eat: 0, rub: 0,
    settle() { root.updateMatrixWorld(true); for (const l of legs) { l.foot.copy(l.home).applyMatrix4(root.matrixWorld); l.t = 1; } },
    /** `ground(world)` returns the nearest standing point; `carry` moves planted feet with a moving floor. */
    update(dt, { flying, speed, ground, carry }) {
      time += dt; fold += ((flying ? 1 : 0) - fold) * (1 - Math.exp(-dt * 22)); root.updateMatrixWorld(true); inv.copy(root.matrixWorld).invert();
      body.position.y = flying ? 0 : (-1.1 + Math.sin(time * 3) * .06 + (fly.eat ? -.5 : 0)) * MM; body.rotation.x = flying ? .12 : fly.eat * -.12;
      head.rotation.set(fly.eat * -.35 + Math.sin(time * 1.7) * .05, Math.sin(time * .9) * Math.sin(time * 2.3) * .3 * (1 - fly.eat), 0); mouth.rotation.x = (1 - fly.eat) * 1.35; mouth.scale.y = .5 + fly.eat * (1.1 + .12 * Math.sin(time * 16));
      for (const { s, hinge, w: wing, blur } of wings) { const beat = Math.sin(time * 190); blur.visible = fold > .3; blurMat.opacity = .42 * fold; wing.visible = true; hinge.rotation.set(0, s * (fold > .5 ? -.05 : -1.28), 0); hinge.rotation.order = 'YXZ'; hinge.rotation.z = fold > .5 ? s * (beat * .95 + .15) : s * -.1; hinge.rotation.x = fold > .5 ? 0 : .08; blur.rotation.x = 0; }
      let busy = legs.some(l => l.t < 1);
      for (const l of legs) {
        if (carry) l.foot.applyMatrix4(carry);
        w.copy(l.home); if (flying) { w.set(l.s * (2.2 + l.i * .5), 1.2 - l.i * .3, -3 + l.i * 3.8).multiplyScalar(MM); l.foot.lerp(w.applyMatrix4(root.matrixWorld), 1 - Math.exp(-dt * 30)); if (l.foot.distanceTo(root.position) > .02) l.foot.copy(w); }
        else {
          if (l.foot.distanceTo(q0.copy(l.home).applyMatrix4(root.matrixWorld)) > .013) { l.foot.copy(ground(q0)); l.t = 1; } // left behind: catch up at once
          else if (l.t < 1) { l.t = Math.min(1, l.t + dt / Math.max(.035, .11 - speed * .4)); const g = ground(w.applyMatrix4(root.matrixWorld).addScaledVector(fly.travel, .0035)); const e = l.t; l.foot.lerpVectors(l.from, g, e * e * (3 - 2 * e)); l.foot.addScaledVector(fly.up, Math.sin(e * Math.PI) * 1.3 * MM); }
          else if (!busy && l.tri === group && l.foot.distanceTo(w.applyMatrix4(root.matrixWorld)) > 2.1 * MM) { l.t = 0; l.from.copy(l.foot); }
          else if (l.foot.distanceTo(w.copy(l.home).applyMatrix4(root.matrixWorld)) > .012) l.foot.copy(ground(w));
        }
        const f = b.copy(l.foot).applyMatrix4(inv); if (fly.rub && l.i === 0 && !flying && speed < .001) f.set(l.s * (.5 + .4 * Math.sin(time * 22)), 2.6 + Math.sin(time * 22 + l.s) * .5, -7.2).multiplyScalar(MM);
        const h = c.copy(l.hip).setY(l.hip.y + body.position.y), k = V().lerpVectors(h, f, .42), n = V().lerpVectors(h, f, .8); k.y = Math.max(h.y, f.y) + (flying ? .2 : 2.1) * MM; k.x += l.s * .9 * MM; n.y = f.y + .75 * MM + (k.y - f.y) * .12; bone(l.parts[0], h, k); bone(l.parts[1], k, n); bone(l.parts[2], n, f);
      }
      if (!busy) group ^= 1;
    }, travel: V(), up: V(0, 1, 0) };
  return fly;
}
