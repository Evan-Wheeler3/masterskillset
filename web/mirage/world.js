// The whole place in one object, and the three kinds of light it can have.
import * as THREE from './lib/three.module.min.js';
import { data, picture } from './assets.js';
import { Sky, U } from './look.js';
import { Land } from './land.js';
import { Scatter } from './scatter.js';
import { Fort, KEEP } from './fort.js';

export const LIGHT = {
  noon: { name: 'Mid-morning', file: 'sky_noon.jpg', az: .75, minEl: .62, gain: .92, haze: [.94, .97, 1.0], cap: 2.2, sun: [1, .93, .81], power: 6.2, glow: .26, fog: .000115, low: 75, bounce: [.50, .39, .27], ambient: .72, exposure: .98, warm: [1.02, 1, .97], heat: 1 },
  dusk: { name: 'Last light', file: 'sky_dusk.jpg', az: 2.75, minEl: .20, gain: 1.1, haze: [1.05, .95, .85], cap: 2.4, sun: [1, .66, .36], power: 6.4, glow: .42, fog: .00016, low: 60, bounce: [.33, .22, .13], ambient: .95, exposure: 1.3, warm: [1.04, 1, .94], heat: .45 },
  dawn: { name: 'First light', file: 'sky_dawn.jpg', az: -.4, minEl: .135, gain: 1.15, haze: [1, .96, .95], cap: 2.2, sun: [1, .60, .36], power: 5.6, glow: .36, fog: .00022, low: 40, bounce: [.24, .175, .125], ambient: 1.15, exposure: 1.6, warm: [1, 1, 1], heat: .15 },
};
export class World {
  constructor(renderer) { this.r = renderer; this.scene = new THREE.Scene(); this.sky = new Sky(this.scene, renderer); this.land = new Land(); this.sc = new Scatter(this.land, this.scene); this.fort = new Fort(this.land, this.sc, this.scene); this.fr = new THREE.Frustum(); this.m = new THREE.Matrix4(); this.tex = {}; }
  async load() { [this.skies] = await Promise.all([data('sky.json'), this.land.load(), this.sc.load(), this.fort.load()]); }
  build() { this.land.build(this.scene); this.sc.build([...KEEP, ...this.land.track.filter((_, i) => i % 1 === 0).map(([x, z]) => [x, z, 2])]); this.fort.build(); }
  async light(name, finish) { if (this.now === name) return; const o = LIGHT[name]; this.tex[name] ??= await picture(o.file, { srgb: false, mip: false }); this.now = name; this.look = o; const i = this.skies[name] || this.skies[o.file.slice(0, -4)] || this.skies[o.file]; this.sky.set(i, this.tex[name], o.az, o); const d = U.uSun.value; this.land.shade(d); this.sc.blobs(d, this.fort.outlines); finish.u.exposure.value = o.exposure; finish.u.warm.value.set(...o.warm); }
  /** Prepare a frame: shadows around `focus`, and the right detail for this magnification. */
  view(cam, focus, zoom = 1, reach = 40, q = 1) { cam.updateMatrixWorld(); this.fr.setFromProjectionMatrix(this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); this.sky.follow(focus, reach); this.land.update(cam, this.fr, zoom); this.sc.update(cam, this.fr, zoom, q); this.fort.update(); }
}
