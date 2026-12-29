// The basket: galvanised steel that reflects the sky, every wire a real rod, every chain made of links.
import * as THREE from 'three';

const box = new THREE.Object3D();
// Every chain is its own strand, fixed at the top and at the pole. The disc pushes aside the ones it touches, they swing back past where they hung, and settle.
// disc: { p, n } from the bottom of the pole, or null. kick: a shake with no disc, for a tap in
const RIM = .112;
function swing(links, spots, strands) {
  const P0 = [], Q0 = [], to = new THREE.Vector3(), M = new THREE.Matrix4(), v = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Quaternion(), old = new THREE.Vector3(), at = new THREE.Vector3(); let awake = 0, had = false;
  for (const m of spots) { const p = new THREE.Vector3(), r = new THREE.Quaternion(); m.decompose(p, r, new THREE.Vector3()); P0.push(p); Q0.push(r); }
  const step = (dt, disc) => {
    const keep = Math.exp(-dt * 2.4); for (const s of strands) {
      const { now, was, rest, len } = s, N = now.length;
      for (let i = 1; i < N - 1; i++) { const a = now[i], b = was[i]; v.copy(a).sub(b).multiplyScalar(keep); b.copy(a); a.add(v).addScaledVector(w.copy(rest[i]).sub(a), 70 * dt * dt); }
      for (let k = 0; k < 4; k++) {
        if (disc) for (let i = 0; i < N - 1; i++) {   // where this piece of chain crosses the disc, if it does
          const a = now[i], b = now[i + 1], ha = v.copy(a).sub(at).dot(disc.n), hb = v.copy(b).sub(at).dot(disc.n); if (ha * hb > 0 && Math.min(Math.abs(ha), Math.abs(hb)) > .02) continue; const t = Math.abs(ha - hb) < 1e-5 ? .5 : Math.min(1, Math.max(0, ha / (ha - hb)));
          v.copy(a).lerp(b, t).sub(at); v.addScaledVector(disc.n, -v.dot(disc.n)); const r = v.length(); if (r > RIM || r < 1e-4) continue; v.multiplyScalar((RIM - r) / r); const u = (1 - t) ** 2 + t * t; if (i) a.addScaledVector(v, (1 - t) / u); if (i < N - 2) b.addScaledVector(v, t / u);
        }
        for (let i = 0; i < N - 1; i++) { const a = now[i], b = now[i + 1]; v.copy(b).sub(a); const l = v.length() || 1, e = (l - len) / l; if (e < 0) continue; if (i === 0) b.addScaledVector(v, -e); else if (i === N - 2) a.addScaledVector(v, e); else { a.addScaledVector(v, e / 2); b.addScaledVector(v, -e / 2); } }
        for (let i = 1; i < N - 1; i++) { const a = now[i], r = Math.hypot(a.x, a.z); if (r < .034) { const f = .034 / (r || 1); a.x *= f; a.z *= f; if (r < 1e-4) a.x = .034; } }
      }
    }
  };
  return (dt, disc, kick) => {
    if (kick) for (const s of strands) for (let i = 1; i < s.was.length - 1; i++) { s.was[i].x += (Math.random() - .5) * .006 * kick; s.was[i].z += (Math.random() - .5) * .006 * kick; }
    if (disc && (disc.p.y < .5 || disc.p.y > 1.7 || Math.hypot(disc.p.x, disc.p.z) > .7)) disc = null; if (disc || kick) awake = 5; if (awake <= 0) { had = false; return; } awake -= dt; dt = Math.min(dt, .05);
    if (disc) { v.copy(disc.p); v.y -= 1.362; if (!had) old.copy(v); } const n = Math.max(Math.ceil(dt * 120), disc ? Math.min(16, Math.ceil(old.distanceTo(v) / .02)) : 0), end = disc && v.clone(), go = old.clone();
    for (let i = 1; i <= n; i++) { if (disc) at.copy(go).lerp(end, i / n); step(dt / n, disc); } if (disc) old.copy(end); had = !!disc;
    for (const s of strands) for (let k = 0; k <= s.n; k++) { const x = k / s.n * (s.now.length - 1), i = Math.min(s.now.length - 2, x | 0), f = x - i, j = s.first + k; w.copy(s.now[i]).sub(s.rest[i]).multiplyScalar(1 - f).addScaledVector(v.copy(s.now[i + 1]).sub(s.rest[i + 1]), f).add(P0[j]); q.setFromUnitVectors(v.copy(s.rest[i + 1]).sub(s.rest[i]).normalize(), to.copy(s.now[i + 1]).sub(s.now[i]).normalize()).multiply(Q0[j]); links.setMatrixAt(j, M.compose(w, q, SIZE)); }
    links.instanceMatrix.needsUpdate = true;
  };
}
const SIZE = new THREE.Vector3(1, 1, 1);
export function basket() {
  const g = new THREE.Group(), zinc = new THREE.MeshStandardMaterial({ color: '#b9bdbd', metalness: .92, roughness: .36 }), band = new THREE.MeshStandardMaterial({ color: '#d8a90c', roughness: .42, side: THREE.DoubleSide }), rods = [], A = new THREE.Vector3(), B = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const add = (geo, m, y) => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.castShadow = o.receiveShadow = true; g.add(o); return o; }, ring = (y, R, r) => { add(new THREE.TorusGeometry(R, r, 8, 64), zinc, y).rotation.x = Math.PI / 2; }, rod = (...p) => rods.push(p);
  add(new THREE.CylinderGeometry(.024, .024, 1.5, 20), zinc, .75); add(new THREE.CylinderGeometry(.034, .034, .3, 20), zinc, .15); add(new THREE.CylinderGeometry(.03, .024, .03, 20), zinc, 1.5);
  add(new THREE.CylinderGeometry(.272, .272, .085, 64, 1, true), band, 1.425); ring(1.468, .272, .006); ring(1.382, .272, .006); ring(1.36, .235, .005); ring(1.36, .13, .005);
  ring(.82, .335, .008); ring(.74, .33, .004); ring(.64, .325, .008); ring(.635, .2, .005); ring(.63, .1, .005);
  for (let i = 0; i < 32; i++) { const a = i / 32 * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); rod(c * .335, .82, s * .335, c * .325, .64, s * .325, .0032); rod(c * .325, .64, s * .325, c * .03, .63, s * .03, .0032); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); rod(c * .272, 1.385, s * .272, c * .02, 1.4, s * .02, .006); }
  const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6), zinc, rods.length); rods.forEach(([a, b, c, d, e, f, r], i) => { A.set(a, b, c); B.set(d, e, f); box.position.copy(A).add(B).multiplyScalar(.5); const l = A.distanceTo(B); B.sub(A).normalize(); box.quaternion.setFromUnitVectors(up, B); box.scale.set(r, l, r); box.updateMatrix(); im.setMatrixAt(i, box.matrix); }); im.castShadow = true; g.add(im);
  // Chains: oval links, each turned a quarter from the last, following the curve a chain really hangs in: nearly straight down, then in to the pole
  const oval = new THREE.Curve(); oval.getPoint = (t, o = new THREE.Vector3()) => { const a = t * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); return o.set(c * .0072, Math.sign(s) * Math.abs(s) ** .8 * .0125, 0); };
  const spots = [], strands = [], hang = (a, R, low, inner, bow) => { const c = Math.cos(a), s = Math.sin(a), at = (r, y) => new THREE.Vector3(c * r, y - 1.362, s * r), q = new THREE.QuadraticBezierCurve3(at(R, 1.362), at(R * bow, low + .1), at(inner, low)), n = Math.round(q.getLength() / .0208), first = spots.length; for (let k = 0; k <= n; k++) { const p = q.getPointAt(k / n), t = q.getTangentAt(k / n).negate(), side = new THREE.Vector3(-s, 0, c), out = new THREE.Vector3().crossVectors(side, t), w = k % 2 ? .78 : -.78, x = side.clone().multiplyScalar(Math.cos(w)).addScaledVector(out, Math.sin(w)); spots.push(new THREE.Matrix4().makeBasis(x, t, new THREE.Vector3().crossVectors(x, t)).setPosition(p)); } const N = 8, rest = Array.from({ length: N }, (_, k) => q.getPointAt(k / (N - 1))); strands.push({ first, n, rest, now: rest.map(p => p.clone()), was: rest.map(p => p.clone()), len: q.getLength() / (N - 1) }); };
  for (let i = 0; i < 14; i++) hang(i / 14 * 2 * Math.PI, .245, .79, .036, .86); for (let i = 0; i < 10; i++) hang((i + .5) / 10 * 2 * Math.PI, .135, .84, .034, .84);
  const chain = new THREE.MeshStandardMaterial({ color: '#cfd2d1', metalness: 1, roughness: .27 }), links = new THREE.InstancedMesh(new THREE.TubeGeometry(oval, 14, .0021, 5, true), chain, spots.length); spots.forEach((m, i) => links.setMatrixAt(i, m)); links.castShadow = true; links.frustumCulled = false; g.links = new THREE.Group(); g.links.position.y = 1.362; g.links.add(links); g.add(g.links); g.sway = swing(links, spots, strands);
  const collar = add(new THREE.CylinderGeometry(.038, .038, .03, 24, 1, true), zinc, .795); collar.material = zinc;
  add(new THREE.CylinderGeometry(.006, .006, .95, 8), zinc, 1.97); const f = new THREE.PlaneGeometry(.46, .3, 12, 4); f.translate(.23, 0, 0); g.flag = new THREE.Mesh(f, new THREE.MeshStandardMaterial({ color: '#c8391d', side: THREE.DoubleSide, roughness: .85 })); g.flag.position.y = 2.28; g.flag.base = f.attributes.position.array.slice(); g.flag.castShadow = true; g.add(g.flag); return g;
}
