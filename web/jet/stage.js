// The station up close: scanned materials, light that was ray-traced beforehand (see station/make.py), a mirror under the jet.
// Everything arrives in small bites while the game runs; until then the plain station of orbit.js stands in.
import * as THREE from 'three';
import { U, stageMat, setTime } from './shaders.js';
import { STATION } from './orbit.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), rest = () => new Promise(r => setTimeout(r, 12)), LAYERS = 12, FLOOR = .03;
const file = async n => { const r = await fetch(`space/${n}`); if (!r.ok) throw new Error(n); return r; };

export class Stage {
  constructor(scene, renderer, touch) {
    Object.assign(this, { scene, r: renderer, touch, ready: false, asked: false, inside: false, g: new THREE.Group() }); this.g.position.copy(STATION); this.g.visible = false; scene.add(this.g);
    const S = this.size = touch ? 512 : 1024, stack = () => { const t = new THREE.DataArrayTexture(null, S, S, LAYERS); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = touch ? 2 : 8; t.source.dataReady = false; return t; }; this.skins = [stack(), stack()];
    const w = touch ? 512 : 1024; this.pool = new THREE.WebGLRenderTarget(w, w / 2, { type: renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float') ? THREE.HalfFloatType : THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.eye = new THREE.PerspectiveCamera();
    const own = { skinA: { value: this.skins[0] }, skinN: { value: this.skins[1] }, pool: { value: this.pool.texture }, poolAt: { value: new THREE.Matrix4() }, dip: { value: 0 }, wet: { value: 0 } }; this.own = own; const blank = new THREE.DataTexture(new Uint8Array([90, 90, 90, 255]), 1, 1); blank.needsUpdate = true; U.hall.value = blank; this.blank = blank;
    this.hallMat = stageMat(true, { ...own, light: { value: blank } }); this.hullMat = stageMat(false, { ...own, light: { value: blank } }); this.level = 0;
  }
  // which mesh streams a file has: see station/write.py
  async mesh(name) {
    const rd = (await file(`${name}.bin`)).body.pipeThrough(new DecompressionStream('gzip')).getReader(), bits = []; let size = 0, t = performance.now(); const breathe = async () => { if (performance.now() - t > 2) { await rest(); t = performance.now(); } };
    for (;;) { const { done, value } = await rd.read(); if (done) break; bits.push(value); size += value.length; } const b = new Uint8Array(size); let at = 0; for (const x of bits) { b.set(x, at); at += x.length; await breathe(); } bits.length = 0;
    const hl = new DataView(b.buffer).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + hl))), n = h.n, BITE = 16000; let o = 4 + hl;
    const stream = async (to, at, k, add = 0) => { let s = 0; for (let a = 0; a < n; a += BITE) { const e = Math.min(n, a + BITE); for (let i = a, j = at + a * k; i < e; i++, j += k) { s = (s + b[o + i] + (b[o + n + i] << 8)) & 65535; to[j] = add ? s ^ 32768 : s; } await breathe(); } o += n * 2; };
    const p = new Int16Array(n * 3), nk = new Int8Array(n * 4), uv = new Int16Array(n * 2), l = new Uint16Array(n * 2), c = new Uint8Array(n * 4), m = new Uint8Array(n * 4); for (const [to, at, k, add] of [[p, 0, 3], [p, 1, 3], [p, 2, 3], [nk, 0, 4], [nk, 1, 4], [nk, 2, 4], [uv, 0, 2], [uv, 1, 2], [l, 0, 2, 1], [l, 1, 2, 1], [c, 0, 4], [c, 1, 4], [c, 2, 4], [m, 0, 4], [m, 1, 4], [c, 3, 4], [m, 2, 4]]) await stream(to, at, k, add);
    const N = h.i, ix = new Uint32Array(N); let top = -1; for (let a = 0; a < N; a += BITE) { const e = Math.min(N, a + BITE); for (let i = a; i < e; i++) { const v = top + 1 - (b[o + i] | b[o + N + i] << 8 | b[o + 2 * N + i] << 16); ix[i] = v; if (v > top) top = v; } await breathe(); } await rest();
    const g = new THREE.BufferGeometry(), A = (k, a, s, f) => g.setAttribute(k, new THREE.BufferAttribute(a, s, f)); A('position', p, 3); A('nrm', nk, 4, true); A('uv', uv, 2); A('spot', l, 2, true); A('tint', c, 4, true); A('kind', m, 4); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.boundingSphere = new THREE.Sphere(V(0, 0, 0), 1e9); return [g, h];
  }
  async picture(name, S) { return createImageBitmap(await (await file(`${name}.webp`)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(S ? { resizeWidth: S, resizeHeight: S, resizeQuality: 'high' } : {}) }); }
  // sends a picture over in strips: layer -1 is a flat picture, otherwise a sheet of the stack
  async strips(tex, pic, layer) {
    const gl = this.r.getContext(), w = pic.width, h = pic.height, T = layer < 0 ? gl.TEXTURE_2D : gl.TEXTURE_2D_ARRAY, tall = Math.max(32, Math.floor(262144 / w)), st = this.r.state;
    for (let y = 0; y < h; y += tall) { const k = Math.min(tall, h - y), b = await createImageBitmap(pic, 0, y, w, k, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), to = this.r.properties.get(tex).__webglTexture; if (!to) throw new Error('lost'); st.bindTexture(T, to); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); if (layer < 0) gl.texSubImage2D(T, 0, 0, y, w, k, gl.RGBA, gl.UNSIGNED_BYTE, b); else gl.texSubImage3D(T, 0, 0, y, layer, w, k, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); st.unbindTexture(); b.close(); await rest(); }
    pic.close();
  }
  async mips(tex, T) { const gl = this.r.getContext(); this.r.state.bindTexture(T, this.r.properties.get(tex).__webglTexture); gl.generateMipmap(T); this.r.state.unbindTexture(); await rest(); }
  async plain(name, room) {
    const pic = await this.picture(name), t = new THREE.DataTexture(null, pic.width, pic.height); Object.assign(t, { magFilter: THREE.LinearFilter, minFilter: room ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, generateMipmaps: !!room, wrapS: room ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping, needsUpdate: true }); t.source.dataReady = false; await rest(); this.r.initTexture(t); await rest(); await this.strips(t, pic, -1); if (room) await this.mips(t, this.r.getContext().TEXTURE_2D); return t;
  }
  async load() {
    if (this.asked) return; this.asked = true;
    try {
      const gl = this.r.getContext(), S = this.size; for (const t of this.skins) { t.needsUpdate = true; this.r.initTexture(t); await rest(); }
      for (let i = 0; i < LAYERS; i++) for (const k of [0, 1]) await this.strips(this.skins[k], await this.picture(`${k ? 'n' : 'a'}${i}`, S), i);
      for (const t of this.skins) await this.mips(t, gl.TEXTURE_2D_ARRAY);
      U.hall.value = await this.plain('hall', true); for (const [name, mat] of [['hull', this.hullMat], ['hangar', this.hallMat]]) { mat.uniforms.light.value = await this.plain(name); const [g, h] = await this.mesh(name); await this.send(g, mat); this[name] = this.put(g, h, mat); await rest(); if (name === 'hull') { this.ends = h.ends; const w = new THREE.BufferGeometry(); for (const k in g.attributes) w.setAttribute(k, g.attributes[k]); w.setIndex(g.index); w.boundingSphere = g.boundingSphere; w.setDrawRange(h.ends[6], h.i - h.ends[6]); this.wheel = this.put(w, h, mat); this.wheel.position.set(0, 108, -18); } }
      this.grow(this.level); this.ready = true;
    } catch (e) { console.info('station detail not loaded', e); this.asked = false; this.later = 20; }
  }
  // hands a mesh to the graphics card one stream per frame, so no frame has to carry it all
  async send(g, mat) {
    const cam = new THREE.Camera(), go = o => { o.boundingSphere = g.boundingSphere; o.setDrawRange(0, 3); const m = new THREE.Mesh(o, mat); m.frustumCulled = false; const was = this.r.getRenderTarget(); this.r.setRenderTarget(this.pool); this.r.render(m, cam); this.r.setRenderTarget(was); };
    this.own.pool.value = this.blank; for (const k of ['nrm', 'uv', 'spot', 'tint', 'kind']) { const o = new THREE.BufferGeometry(); o.setAttribute('position', g.attributes.position); o.setAttribute(k, g.attributes[k]); go(o); await rest(); } const o = new THREE.BufferGeometry(); o.setAttribute('position', g.attributes.position); o.setIndex(g.index); go(o); await rest(); this.own.pool.value = this.pool.texture;
  }
  lost() { if (!this.asked) return; for (const k of ['hull', 'wheel', 'hangar']) if (this[k]) { this.g.remove(this[k]); this[k] = null; } this.ready = this.asked = false; this.later = 3; }
  put(g, h, mat) { const m = new THREE.Mesh(g, mat); m.scale.setScalar(h.step); m.frustumCulled = false; if (mat === this.hullMat) m.layers.enable(1); this.g.add(m); return m; }
  grow(level) { this.level = level; if (this.hull) this.hull.geometry.setDrawRange(0, this.ends[Math.min(6, level)]); }
  step(dt, on, turn, near) { this.g.visible = on && this.ready; if (!this.ready) return; this.wheel.rotation.y = turn; this.hangar.visible = near; }
  // lamps instead of the sun, while the picture is taken from inside
  enter(inside, time) { if (inside === this.inside) return; this.inside = inside; if (inside) { setTime('day'); U.sunDir.value.set(.10, 1, .16).normalize(); U.sunCol.value.set(.95, .93, .88); U.bloom.value *= .8; } else setTime(time); U.inside.value = inside ? 1 : 0; }
  // the room as the floor sees it, drawn from below into a small picture of its own
  mirror(cam, show, level) {
    const u = this.own; u.wet.value = 0; if (!this.ready || !this.inside || !level) return; const y = STATION.y + FLOOR, e = this.eye, c = cam.position, f = V(0, 0, -1).applyQuaternion(cam.quaternion), up = V(0, 1, 0).applyQuaternion(cam.quaternion); e.position.set(c.x, 2 * y - c.y, c.z); e.up.set(-up.x, up.y, -up.z).negate(); e.up.set(up.x, -up.y, up.z); e.lookAt(c.x + f.x, 2 * y - c.y - f.y, c.z + f.z); e.updateMatrixWorld(); e.projectionMatrix.copy(cam.projectionMatrix); e.projectionMatrix.elements[8] *= -1; e.projectionMatrixInverse.copy(e.projectionMatrix).invert();
    const was = []; for (const o of this.scene.children) if (o.visible && !show.includes(o) && o !== this.g) { was.push(o); o.visible = false; } for (const o of [this.hull, this.wheel]) o.visible = false; u.dip.value = STATION.y + .08; u.pool.value = this.blank; const r = this.r; r.setRenderTarget(this.pool); r.setClearColor(0, 1); r.clear(); r.render(this.scene, e); r.setRenderTarget(null); u.dip.value = 0; u.pool.value = this.pool.texture; for (const o of was) o.visible = true; for (const o of [this.hull, this.wheel]) o.visible = true;
    u.poolAt.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(e.projectionMatrix).multiply(e.matrixWorldInverse); u.wet.value = 1;
  }
}
