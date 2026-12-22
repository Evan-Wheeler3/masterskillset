// Your own arms, bent at the wrist and elbow by what the hands hold. The meshes, with the fingers closed, come from hands.py.
// Everything here is in the camera's space: x right, y up, -z ahead, in metres.
export async function makeArms({ THREE, info, blobs, loader, texture, soften }) {
  const A = info.hands, V = (x, y, z) => new THREE.Vector3(x, y, z), root = new THREE.Group(), file = (await loader.parseAsync(await blobs['hands.glb'].arrayBuffer(), '')).scene; file.updateMatrixWorld(true);
  const shine = await texture(A.tex.skin.a), skin = soften(new THREE.MeshStandardMaterial({ map: await texture(A.tex.skin.b, true), normalMap: await texture(A.tex.skin.n), roughnessMap: shine, aoMap: shine, color: 0xf6e2cc })), guard = new THREE.MeshStandardMaterial({ map: await texture(A.tex.guard.b, true), normalMap: await texture(A.tex.guard.n), color: 0xd8b8a0, roughness: .62, side: THREE.DoubleSide });
  const step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
  const frame = (dir, ref) => { const y = dir.clone().normalize(), x = ref.clone().addScaledVector(y, -ref.dot(y)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y))); };

  function limb(side) { // 1: right; -1: left, the same arm in a mirror
    const J = Object.fromEntries(Object.entries(A.joints).map(([n, v]) => [n, V(v[0], v[1], v[2] * side)])), group = new THREE.Group(); root.add(group);
    const along = J.elbow.clone().sub(J.wrist), LOW = along.length(), UP = J.shoulder.distanceTo(J.elbow), e = along.clone().normalize(), rest = frame(e, Y), restUp = frame(J.shoulder.clone().sub(J.elbow), Y), one = V(1, 1, 1);
    // hand; three along the forearm, which share out its twist; upper arm
    const bones = Array.from({ length: 5 }, () => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; group.add(b); return b; }), at0 = [new THREE.Matrix4().setPosition(J.wrist), ...[0, 1, 2].map(() => new THREE.Matrix4().compose(J.wrist, rest, one)), new THREE.Matrix4().compose(J.elbow, restUp, one)];
    const skeleton = new THREE.Skeleton(bones, at0.map(m => m.clone().invert()));
    for (const kind of ['skin', 'guard']) file.getObjectByName(`${kind}_r`).traverse(o => {
      if (!o.isMesh) return; const g = new THREE.BufferGeometry(), src = o.geometry.attributes, n = src.position.count, p = V(), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), ids = new Uint16Array(n * 4), w = new Float32Array(n * 4), nm = new THREE.Matrix3().getNormalMatrix(o.matrixWorld);
      for (let i = 0; i < n; i++) {
        p.fromBufferAttribute(src.position, i).applyMatrix4(o.matrixWorld); p.z *= side; p.toArray(pos, i * 3); const d = p.sub(J.wrist).dot(e); p.fromBufferAttribute(src.normal, i).applyMatrix3(nm).normalize(); p.z *= side; p.toArray(nor, i * 3);
        if (kind === 'skin') { const in_ = .0045 * step(.02, .05, d) * step(LOW + .03, LOW - .01, d); for (let j = 0; j < 3; j++) pos[i * 3 + j] -= nor[i * 3 + j] * in_; } // keep clear of the leather
        const hand = kind === 'guard' ? 0 : 1 - step(-.032, .02, d), up = step(LOW - .05, LOW + .05, d), low = (1 - hand) * (1 - up), t = Math.max(0, Math.min(1.9999, (d - .01) / (LOW * .8) * 2)), k = Math.floor(t), f = t - k;
        const all = [[0, hand], [1 + k, low * (1 - f)], [2 + k, low * f], [4, (1 - hand) * up]]; all.forEach(([b, v], j) => { ids[i * 4 + j] = b; w[i * 4 + j] = v; });
      }
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', src.uv); g.setAttribute('skinIndex', new THREE.BufferAttribute(ids, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4)); { const ix = Array.from(o.geometry.index.array); if (side < 0) for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; g.setIndex(ix); }
      const m = new THREE.SkinnedMesh(g, kind === 'skin' ? skin : guard); m.bind(skeleton, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false; group.add(m);
    });
    const wrist = V(), elbow = V(), d = V(), swing = new THREE.Quaternion(), turn = new THREE.Quaternion(), S = V(), v = V(), u = V(), n = V(), bend = V(), eRest = e.clone(); let twist = 0;
    const put = (b, pos, rot) => { b.matrix.compose(pos, rot, one); b.matrixWorldNeedsUpdate = true; };
    // grip: where the middle of the fist is; hand: how it is turned; from: the shoulder; pole: which way the elbow points
    function solve(grip, hand, from, pole) {
      wrist.copy(J.wrist).applyQuaternion(hand).add(grip); S.copy(from); v.copy(S).sub(wrist); const c = Math.max(.12, Math.min((LOW + UP) * .965, v.length())), x = (LOW * LOW - UP * UP + c * c) / (2 * c), h = Math.sqrt(Math.max(0, LOW * LOW - x * x)); v.normalize(); u.copy(pole).addScaledVector(v, -pole.dot(v)).normalize(); elbow.copy(wrist).addScaledVector(v, x).addScaledVector(u, h);
      // A wrist only bends so far; past that the forearm follows the hand
      d.copy(elbow).sub(wrist).normalize(); v.copy(eRest).applyQuaternion(hand); const a = v.angleTo(d), most = .55 + .6 * (1 - Math.exp(-Math.max(0, a - .55) / .6)); if (a > .55) d.applyAxisAngle(u.crossVectors(d, v).normalize(), a - most); elbow.copy(wrist).addScaledVector(d, LOW);
    }
    function show(grip, hand) {
      d.copy(elbow).sub(wrist).normalize(); put(bones[0], wrist, hand);
      swing.setFromUnitVectors(v.copy(eRest).applyQuaternion(hand), d); const end = swing.clone().multiply(hand).multiply(rest); // the forearm as the hand would have it, without any twist
      u.copy(S).sub(elbow).normalize(); bend.copy(u).addScaledVector(d, -u.dot(d)); if (bend.lengthSq() < 1e-4) bend.copy(Y); bend.normalize(); v.copy(X).applyQuaternion(end); let a = Math.atan2(n.copy(v).cross(bend).dot(d), v.dot(bend)); // and as the elbow would
      while (a - twist > Math.PI) a -= Math.PI * 2; while (a - twist < -Math.PI) a += Math.PI * 2; twist = Math.max(-2.2, Math.min(2.2, a));
      for (let i = 0; i < 3; i++) put(bones[1 + i], wrist, turn.setFromAxisAngle(d, twist * i * .45).multiply(end));
      const long = Math.max(1, Math.min(2.2, S.distanceTo(elbow) / UP)); bones[4].matrix.compose(elbow, frame(u, d.clone().negate()), n.set(1, long, 1)); bones[4].matrixWorldNeedsUpdate = true; // it reaches back out of sight
      group.updateMatrixWorld(true);
    }
    return { group, solve, show, wrist, elbow, d };
  }
  const R = limb(1), L = limb(-1), roll = { a: 0, b: 0 }, q = new THREE.Quaternion(), h = new THREE.Quaternion(), v = V(), from = V(), pole = V(), t = new THREE.Quaternion(), wide = p => .5 + p * .5;
  return {
    root, skin, guard, right: R, left: L,
    // The sword hand turns a little round the grip, as a real one does, to keep the wrist from breaking
    sword(grip, held, port, dt) {
      from.set(.3 * wide(port), -.5, .06); pole.set(.55, -1, .1); const k = 1 - Math.exp(-dt * 26); let a = roll.a, b = roll.b;
      for (let i = 0; i < 3; i++) { h.copy(held).multiply(t.setFromAxisAngle(Y, a)).multiply(q.setFromAxisAngle(Z, b)); R.solve(grip, h, from, pole); v.copy(R.wrist).sub(R.elbow).normalize().applyQuaternion(q.copy(held).invert()); const flat = Math.hypot(v.x, v.z); a = Math.max(-1.15, Math.min(1.15, Math.atan2(-v.z, v.x))) * step(.05, .5, flat); b = Math.max(-.5, Math.min(.5, Math.atan2(v.y, flat))); }
      roll.a += (a - roll.a) * k; roll.b += (b - roll.b) * k; h.copy(held).multiply(t.setFromAxisAngle(Y, roll.a)).multiply(q.setFromAxisAngle(Z, roll.b)); R.solve(grip, h, from, pole); R.show(grip, h);
    },
    // The shield arm lies along the back of the board, whatever the board does
    shield(grip, hand, port) {
      from.set(-.3 * wide(port), -.55, .1); pole.set(-.5, -1, .1); L.solve(grip, hand, from, pole); v.set(-1, 0, 0).applyQuaternion(hand); L.elbow.copy(L.wrist).addScaledVector(v, .2515); L.show(grip, hand);
    },
  };
}
