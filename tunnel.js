// The walk from the armory to the sand: a torch-lit tunnel behind the west gate, and the door that lifts to let the sun in.
// The torches' light and the soft light of day were baked apart (colosseum.py). The sun itself is worked out here, so it follows the door.
export async function makeTunnel({ THREE, info, texture, surfaces, scene, bowl }) {
  const A = info.ring, C = A.tunnel, V = (x, y, z) => new THREE.Vector3(x, y, z), root = new THREE.Group(), [AW, AH] = C.arch, [HW, HH] = C.hall, UP = AW + AH + .1; // half the width of the arch, the height where it springs; the same for the hall; how far the door goes up
  root.applyMatrix4(bowl.turn(C.bay)); root.updateMatrixWorld(true); root.visible = false; scene.add(root);
  const beam = V(...C.beam), at = { door: { value: 0 }, fire: { value: 1 }, day: { value: 0 }, home: { value: root.matrixWorld.clone().invert() }, beam: { value: beam }, sunTone: { value: bowl.SUN.clone().multiplyScalar(bowl.full) } };
  const see = `uniform float door, fire, day; uniform mat4 home; uniform vec3 beam, sunTone;
    float gap( vec2 p, float e ) { return smoothstep( -e, e, ${AW.toFixed(2)} - length( vec2( p.x, max( 0., p.y - ${AH.toFixed(2)} ) ) ) ); }
    float sunAt( vec3 q ) { if ( q.z > ${C.mouth.toFixed(3)} ) return 1.; float t = ( ${C.mouth.toFixed(3)} - q.z ) / beam.z, k = ( ${C.door.toFixed(3)} - q.z ) / beam.z, e = .015 + t * .014; return gap( ( q + beam * t ).xy, e ) * ( k > 0. ? smoothstep( -e, e, door - q.y - beam.y * k ) : 1. ); }\n`;
  const light = {}; for (const n of ['tunnel_fire', 'tunnel_day', 'door']) { const t = light[n] = await texture(`lm_${n}.webp`, false); t.channel = 1; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = false; }
  if (!surfaces.weathered_brown_planks) { const m = info.armory.room.weathered_brown_planks, a = await texture(m.a); surfaces.weathered_brown_planks = { map: await texture(m.b, true), normalMap: await texture(m.n), roughnessMap: a, metalnessMap: a }; } // the armory uses these too
  const own = (s, k) => { const o = {}; for (const n of ['map', 'normalMap', 'roughnessMap']) { const v = s[n].source.version; o[n] = s[n].clone(); s[n].source.version = v; o[n].repeat.set(k, k); o[n].version = 1; /* the picture is already on the graphics chip */ } return o; };
  const STONE = own(bowl.rock.sandstone_blocks_08, 1 / 2.4), looks = { stone: { ...STONE, color: 0xe9dcc6 }, marble: { ...bowl.rock.marble_01, color: 0xf2e8d8 }, red: { ...STONE, color: 0xb02a1a }, sand: { ...own(surfaces.gravelly_sand, 1 / 2.6), color: 0xffffff }, wood: { ...own(surfaces.weathered_brown_planks, .5), color: 0xb08a68 }, iron: { color: 0x2a2724, roughness: .45, metalness: .8 } };
  const made = {}, skin = (name, sheet) => made[name + sheet] ??= (() => {
    const isDoor = sheet === 'door', L = A.light, m = new THREE.MeshStandardMaterial({ metalness: 0, ...looks[name] ?? looks.stone, lightMap: light[sheet] }); if (m.normalMap) m.normalScale.set(1.3, 1.3);
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, at, { dayMap: { value: light.tunnel_day }, r1: { value: new THREE.Vector2(...L[sheet]) }, r2: { value: new THREE.Vector2(...L.tunnel_day) } });
      s.vertexShader = 'uniform mat4 home; varying vec3 q;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n q = ( home * modelMatrix * vec4( transformed, 1. ) ).xyz;');
      s.fragmentShader = see + 'uniform sampler2D dayMap; uniform vec2 r1, r2; varying vec3 q;\n' + bowl.noise + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        { float w = cloudy( q.zy * .7 + q.x ) * .6 + cloudy( q.zy * 3.1 ) * .4, soot = smoothstep( 3.6, 6.8, q.y ); diffuseColor.rgb *= mix( .62, 1.1, w ) * mix( 1., .62, soot ) * mix( .7, 1., smoothstep( 0., .5, q.y + ${name === 'sand' ? '1.' : '0.'} ) ); }`).replace('#include <lights_fragment_maps>', `
        mat3 toEye = mat3( viewMatrix ) * transpose( mat3( home ) ); vec3 grain = normal - nonPerturbedNormal;
        float tz = floor( ( q.z - ${(C.torches[0][2]).toFixed(3)} ) / ${C.rib.toFixed(2)} + .5 ) * ${C.rib.toFixed(2)} + ${(C.torches[0][2]).toFixed(3)}; vec3 toFire = toEye * normalize( vec3( sign( q.x ) * 1.8, 2.65, tz ) - q ), toDay = toEye * normalize( vec3( 0., .5, 1. ) ), toSun = toEye * beam;
        vec3 lit = exp2( texture2D( lightMap, vLightMapUv ).rgb * ( r1.y - r1.x ) + r1.x ) * fire * ${isDoor ? '3.6' : '1.'} * clamp( 1. + dot( grain, toFire ) * 1.3, .3, 1.9 );
        ${isDoor ? '' : 'lit += exp2( texture2D( dayMap, vLightMapUv ).rgb * ( r2.y - r2.x ) + r2.x ) * day * clamp( 1. + dot( grain, toDay ) * 1.3, .3, 1.9 ); float struck = max( 0., dot( normal, toSun ) ) * step( .01, dot( nonPerturbedNormal, toSun ) ); if ( struck > 0. ) lit += sunTone * struck * sunAt( q );'}
        irradiance = lit * PI;
        #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
          radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness ) * min( 1., lit.g * .7 );
        #endif`).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directDiffuse = reflectedLight.directSpecular = vec3( 0. );');
    }; m.customProgramCacheKey = () => 'tunnel' + isDoor + (name === 'sand'); return m;
  })();
  const door = new THREE.Group(), his = new THREE.Group(); root.add(door);
  // His door, seen from the sand: it stands in the shade of the arch
  his.applyMatrix4(bowl.turn(C.across)); scene.add(his); for (const o of bowl.meshes('door')) { const m = new THREE.Mesh(o.geometry, new THREE.MeshStandardMaterial({ metalness: 0, ...looks[o.material.name], envMapIntensity: .55, clippingPlanes: [new THREE.Plane(V(0, -1, 0), 7)] /* it slides up inside the wall */ })); m.applyMatrix4(o.matrixWorld); his.add(m); }
  const hisY = his.position.y;
  for (const n of ['tunnel', 'door']) for (const o of bowl.meshes(n)) { const m = new THREE.Mesh(o.geometry, skin(o.material.name, n === 'door' ? 'door' : 'tunnel_fire')); m.applyMatrix4(o.matrixWorld); (n === 'door' ? door : root).add(m); }

  // Torches
  const quad = (list, size) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(list), size)); g.instanceCount = list.length / size; return g; };
  const flames = new THREE.Mesh(quad(C.torches.flat(), 3), bowl.shader({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: {},
    vertexShader: 'attribute vec3 at; varying vec3 v; void main() { vec4 c = modelViewMatrix * vec4( at + vec3( 0., .16, 0. ), 1. ); v = vec3( position.x, position.y * 2. - 1., fract( at.x * 3.1 + at.z * .37 ) * 9. ); vec4 mvPosition = c + vec4( v.xy * .8, .08, 0. ); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: `varying vec3 v; void main() { float r = length( v.xy ), t = clock + v.z; vec2 p = vec2( v.x * 5., ( v.y + .38 ) * 1.35 ); float n = cloudy( vec2( p.x * 1.4 + v.z, p.y * 3.2 - t * 3.3 ) ) * .65 + cloudy( vec2( p.x * 3.2, p.y * 7. - t * 5.4 ) ) * .35;
      float d = ( 1. - p.y ) * .95 - abs( p.x ) * ( .9 + p.y ) + ( n - .5 ) * .9, a = smoothstep( .12, .5, d ) * step( 0., p.y ); vec3 c = mix( vec3( 1.6, .26, .03 ), vec3( 4.2, 2.3, .6 ), smoothstep( .3, .85, d ) ) * a; float halo = pow( max( 0., 1. - r ), 2.6 ) * ( .85 + .15 * sin( t * 11. ) ); gl_FragColor = vec4( c + vec3( .5, .2, .055 ) * halo, a * .6 );\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` })); flames.frustumCulled = false; flames.renderOrder = 3; root.add(flames);

  // Sunbeams in the dusty air, found by stepping through the tunnel; and the dust itself
  const inner = [-HW, 0, C.end, HW, HW + HH, C.door - .02], [x0, y0, z0, x1, y1, z1] = inner, box = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const shafts = new THREE.Mesh(box, bowl.shader({ side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor, uniforms: { ...at },
    vertexShader: 'varying vec3 q; varying vec3 eye; uniform mat4 home; void main() { q = position; eye = ( home * vec4( cameraPosition, 1. ) ).xyz; vec4 mvPosition = modelViewMatrix * vec4( position, 1. ); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: see + `varying vec3 q; varying vec3 eye; void main() { const float FAR = ${(C.door - 15.5).toFixed(3)}; if ( q.z < FAR ) discard; vec3 from = eye.z < FAR ? eye + ( q - eye ) * ( FAR - eye.z ) / ( q.z - eye.z ) : eye, d = ( q - from ) / 24.; // the sun reaches no deeper
      float r = fract( 52.98 * fract( dot( gl_FragCoord.xy, vec2( .0671, .00584 ) ) ) ), sum = 0.; for ( int i = 0; i < 24; i ++ ) { vec3 p = from + d * ( float( i ) + r ); if ( p.z < ${z1.toFixed(3)} ) { vec2 a = ( p + beam * ( ( ${C.mouth.toFixed(3)} - p.z ) / beam.z ) ).xy; sum += sunAt( p ) * ( .3 + 1.6 * smoothstep( .3, .75, cloudy( a * vec2( 4.6, 3. ) + clock * .06 ) ) ) * ( .5 + cloudy( p.zy * 1.4 + vec2( clock * .1, p.x * 1.5 - clock * .06 ) ) ); } }
      float l = sum * length( d ), glow = 1. - exp( -l * .2 ); gl_FragColor = vec4( vec3( 1., .82, .54 ) * glow * .8, 1. ); }` })); shafts.frustumCulled = false; shafts.renderOrder = 4; root.add(shafts);
  const dust = new THREE.BufferGeometry(), seeds = []; for (let i = 0; i < 700; i++) seeds.push((Math.random() * 2 - 1) * (HW - .2), Math.random() * 5.6, C.door - .3 - Math.random() * 16); dust.setAttribute('position', new THREE.Float32BufferAttribute(seeds, 3));
  const motes = new THREE.Points(dust, bowl.shader({ transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, uniforms: { ...at, tall: { value: 800 } },
    vertexShader: see + 'uniform float tall; varying float b; void main() { vec3 p = position; p += vec3( sin( clock * .3 + p.z * 5. ), sin( clock * .23 + p.x * 7. ), sin( clock * .19 + p.y * 6. ) ) * .22; b = sunAt( p ); vec4 mvPosition = modelViewMatrix * vec4( p, 1. ); gl_Position = projectionMatrix * mvPosition; gl_PointSize = clamp( tall * .006 / -mvPosition.z, 1., 7. );\n#include <fog_vertex>\n}',
    fragmentShader: 'varying float b; void main() { float r = length( gl_PointCoord - .5 ) * 2.; gl_FragColor = vec4( vec3( 1., .85, .6 ) * b * smoothstep( 1., .2, r ) * .55, 1. ); }' })); motes.frustumCulled = false; motes.renderOrder = 5; root.add(motes);

  let time = 0, at_ = 0; const p = V();
  return {
    root, UP, at, beam: beam.clone().transformDirection(root.matrixWorld),
    // place 0 is your gate; place 1 the one across the sand, from which he comes. One tunnel serves both.
    show(on, place = 0) {
      root.visible = on; at_ = place; bowl.open(on && !place); door.visible = shafts.visible = motes.visible = !place; his.position.y = hisY; if (!on) return;
      root.matrix.copy(bowl.turn(place ? C.across : C.bay)); root.matrix.decompose(root.position, root.quaternion, root.scale); root.updateMatrixWorld(true); at.home.value.copy(root.matrixWorld).invert(); this.beam.copy(beam).transformDirection(root.matrixWorld);
    },
    sunOn(v) { p.copy(v).applyMatrix4(at.home.value); const s = (a, x) => { const t = Math.max(0, Math.min(1, (x + a) / (2 * a))); return t * t * (3 - 2 * t); }; if (p.z > C.mouth) return 1; return s(.3, at.door.value - p.y - beam.y * Math.max(0, C.door - p.z) / beam.z) * s(.3, AW + AH - p.y - beam.y * (C.mouth - p.z) / beam.z); },
    tick(dt, lift, tall) { time += dt; at.door.value = lift * UP; (at_ ? his : door).position.y = lift * UP; at.day.value = Math.pow(lift, .8); at.fire.value = .16 * (1 + Math.sin(time * 9) * .04 + Math.sin(time * 23) * .03 + Math.sin(time * 3.1) * .05); motes.material.uniforms.tall.value = tall; },
    get flicker() { return at.fire.value / .16; },
  };
}
