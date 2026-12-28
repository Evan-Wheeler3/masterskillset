// Touch, mouse and keyboard, turned into the same few intentions.
//  Walking: left thumb moves, right thumb looks, a tap on the ground or on a man aims there.
//  Scoped: the whole screen aims. Hold either fire button to steady the rifle, let go to shoot.
const KEYS = { KeyC: 'crouch', KeyZ: 'prone', KeyX: 'stand', KeyR: 'reload', KeyG: 'garnish', KeyM: 'map', Escape: 'pause', KeyP: 'pause', KeyQ: 'scope', Space: 'fire', KeyF: 'scope', BracketRight: 'zeroUp', BracketLeft: 'zeroDown' };
const TAKEN = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'];
const now = () => performance.now();
export class Input {
  constructor(el, ui, opt) {
    Object.assign(this, { el, ui, opt, move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, held: {}, taps: [], touch: matchMedia('(pointer: coarse)').matches, active: false, scoped: false, zoomBy: 0, k: {}, ptr: new Map(), poke: null });
    const on = (t, e, f, o) => t.addEventListener(e, f, o);
    on(window, 'keydown', e => {
      if (e.target.closest?.('input,select,button') && e.code === 'Space') return;
      if (this.active && TAKEN.includes(e.code)) e.preventDefault(); if (e.repeat) return;
      this.k[e.code] = 1; const m = KEYS[e.code]; if (m) this.tap(m);
    });
    on(window, 'keyup', e => { delete this.k[e.code]; }); on(window, 'blur', () => { this.k = {}; this.held = {}; });
    on(el, 'pointerdown', e => {
      this.touch = e.pointerType !== 'mouse'; if (!this.active) return;
      if (!this.touch) return this.mouseDown(e);
      this.tap('any'); const sticks = [...this.ptr.values()].some(p => p.stick), left = !this.scoped && !sticks && e.clientX < innerWidth * .45;
      this.ptr.set(e.pointerId, { stick: left, x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY, t: now(), at: now(), far: 0 });
      try { el.setPointerCapture(e.pointerId); } catch {} if (left) ui.stick(e.clientX, e.clientY, 0, 0);
    });
    on(el, 'pointermove', e => {
      if (e.pointerType === 'mouse') { if (this.active && (this.locked || this.drag)) { this.aim(e.movementX, e.movementY, 1); if (this.drag) this.drag.far += Math.abs(e.movementX) + Math.abs(e.movementY); } return; }
      const p = this.ptr.get(e.pointerId); if (!p) return; p.far = Math.max(p.far, Math.hypot(e.clientX - p.ox, e.clientY - p.oy));
      if (p.stick) { // the stick follows a thumb that wanders off
        let x = (e.clientX - p.ox) / 50, y = (e.clientY - p.oy) / 50; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; p.ox += (e.clientX - p.ox) * (1 - 1 / l); p.oy += (e.clientY - p.oy) * (1 - 1 / l); }
        this.move.x = x; this.move.y = -y; ui.stick(p.ox, p.oy, x, y);
      } else { const others = [...this.ptr.values()].filter(q => !q.stick); if (this.scoped && others.length === 2) { const q = others.find(q => q !== p), a = Math.hypot(p.x - q.x, p.y - q.y), b = Math.hypot(e.clientX - q.x, e.clientY - q.y); this.zoomBy += (b - a) / 170; p.pinch = q.pinch = 1; } else if (!p.pinch) this.drags(p, e); p.x = e.clientX; p.y = e.clientY; }
    });
    const up = e => {
      if (e.pointerType === 'mouse') { const d = this.drag; this.drag = null; if (d && e.type === 'pointerup' && d.far < 6 && now() - d.t < 300) this.tap(d.b === 2 ? 'scope' : 'fire'); return; }
      const p = this.ptr.get(e.pointerId); if (!p) return; this.ptr.delete(e.pointerId); if (p.stick) { this.move.x = this.move.y = 0; ui.stick(null); }
      if (e.type === 'pointerup' && !this.scoped && p.far < 9 && now() - p.t < 260) this.poke = { x: e.clientX, y: e.clientY };
    };
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) on(el, t, up);
    on(el, 'contextmenu', e => e.preventDefault()); on(el, 'wheel', e => { if (this.active) { this.zoomBy -= Math.sign(e.deltaY) * .12; e.preventDefault(); } }, { passive: false });
    on(document, 'pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === el; if (was && !this.locked && this.active) this.tap('pause'); });
    on(document, 'pointerlockerror', () => { this.nolock = true; });
  }
  mouseDown(e) {
    if (this.locked) { if (e.button === 0) this.tap('fire'); if (e.button === 2) this.tap('scope'); return; }
    this.tap('any'); this.drag = { t: now(), far: 0, b: e.button }; try { this.el.setPointerCapture(e.pointerId); } catch {} if (!this.nolock) { this.drag.far = 99; this.lock(); }
  }
  /** Slow drags are finer than your finger, fast ones swing further. */
  drags(p, e) { const t = now(), dx = e.clientX - p.x, dy = e.clientY - p.y, v = Math.hypot(dx, dy) / Math.max(4, t - p.at); p.at = t; p.v = (p.v || 0) * .6 + v * .4; const g = this.scoped ? .55 + Math.min(1.35, p.v * .85) : .8 + Math.min(1.1, p.v * .7); this.aim(dx, dy, g); }
  aim(dx, dy, g) { this.look.x += dx * g; this.look.y += dy * g; }
  lock() { try { this.el.requestPointerLock?.()?.catch?.(() => { this.nolock = true; }); } catch { this.nolock = true; } }
  free() { try { if (document.pointerLockElement) document.exitPointerLock(); } catch {} this.move.x = this.move.y = 0; this.ptr.clear(); this.held = {}; this.look.x = this.look.y = 0; this.drag = null; this.poke = null; this.ui.stick(null); }
  tap(n) { this.taps.push(n); }
  /** A button that does one thing when pressed. */
  bind(b, name) { b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.touch = e.pointerType !== 'mouse'; this.tap(name); b.classList.add('on'); const end = () => b.classList.remove('on'); addEventListener('pointerup', end, { once: true }); addEventListener('pointercancel', end, { once: true }); }); b.addEventListener('click', e => { if (e.detail === 0) this.tap(name); }); }
  /** Hold to steady, release to shoot. The right one also aims while held; slide off the left one to change your mind. */
  trigger(b, aims) {
    let id = null, p; const end = shoot => { if (id === null) return; id = null; delete this.held.fire; b.classList.remove('on', 'off'); if (shoot && this.opt.release) this.tap('fire'); };
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (id !== null) return; id = e.pointerId; p = { x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY, at: now() }; this.held.fire = 1; b.classList.add('on'); try { b.setPointerCapture(id); } catch {} if (!this.opt.release) this.tap('fire'); });
    b.addEventListener('pointermove', e => { if (e.pointerId !== id) return; if (aims) this.drags(p, e); else b.classList.toggle('off', Math.hypot(e.clientX - p.ox, e.clientY - p.oy) > 70); p.x = e.clientX; p.y = e.clientY; });
    b.addEventListener('pointerup', e => { if (e.pointerId === id) end(!b.classList.contains('off')); }); b.addEventListener('pointercancel', () => end(false));
  }
  /** The zoom bar at the side: slide up for closer. */
  slider(b) { let y = null; b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); y = e.clientY; try { b.setPointerCapture(e.pointerId); } catch {} }); b.addEventListener('pointermove', e => { if (y === null) return; this.zoomBy += (y - e.clientY) / Math.max(90, b.clientHeight - 30); y = e.clientY; }); for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, () => { y = null; }); }
  read() {
    const k = this.k, m = { x: this.move.x, y: this.move.y }; if (k.KeyW || k.ArrowUp) m.y += 1; if (k.KeyS || k.ArrowDown) m.y -= 1; if (k.KeyA || k.ArrowLeft) m.x -= 1; if (k.KeyD || k.ArrowRight) m.x += 1; const l = Math.hypot(m.x, m.y); if (l > 1) { m.x /= l; m.y /= l; }
    const shift = k.ShiftLeft || k.ShiftRight; const r = { move: m, look: { ...this.look }, taps: this.taps, steady: !!(shift || this.held.fire), run: !!shift, zoom: this.zoomBy, poke: this.poke };
    this.look.x = this.look.y = 0; this.zoomBy = 0; this.taps = []; this.poke = null; return r;
  }
}
