// The emperor on his throne, over the great gate. hail(u): 0 at rest, 1 with his arm raised. The figure comes from king.py.
export async function makeKing({ THREE, info, blobs, loader, skin, scene }) {
  const [front, , seat, deep] = info.ring.box, g = (await loader.parseAsync(await blobs['king.glb'].arrayBuffer(), '')).scene, SIZE = 1.14;
  const cloth = (color, roughness = .85) => new THREE.MeshStandardMaterial({ color, roughness }), looks = { skin, dress: cloth(0xf0e4c8), wrap: cloth(0x6a1450, .6), hair: cloth(0x8a857c), beard: cloth(0x8a857c), gold: new THREE.MeshStandardMaterial({ color: 0xffc04a, roughness: .25, metalness: 1, side: THREE.DoubleSide }) };
  let body; g.traverse(o => { if (!o.isMesh) return; o.material = looks[o.material.name] ?? looks.dress; o.castShadow = o.receiveShadow = false; if (o.morphTargetInfluences?.length) body = o; });
  g.scale.multiplyScalar(SIZE); g.position.set(0, seat + .47, -(deep + .44)); scene.add(g); let time = 0;
  return {
    root: g, turn: -.2, /* towards the west gate, where you stand */ eyes: new THREE.Vector3(0, seat + .47 + .83 * SIZE, -(deep + .3)),
    hail(u) { const k = body.morphTargetDictionary, w = body.morphTargetInfluences; w[k.lift] = u < .5 ? u * 2 : 2 - u * 2; w[k.hail] = Math.max(0, u * 2 - 1); },
    tick(dt) { time += dt; g.rotation.y = this.turn + Math.sin(time * .31) * .05; g.rotation.x = Math.sin(time * .9) * .006; },
  };
}
