// One set of commands from a PS5 or other controller, a keyboard and mouse, or a touch screen.
const dead = v => { const a = Math.abs(v); return a < .12 ? 0 : Math.sign(v) * ((a - .12) / .88) ** 1.35; };
export const NAMES = ['cross', 'circle', 'square', 'triangle', 'l1', 'r1', 'l2', 'r2', 'share', 'options', 'l3', 'r3', 'up', 'down', 'left', 'right', 'ps', 'pad'];
const KEYS = { Space: 'cross', KeyF: 'square', Enter: 'cross', KeyV: 'triangle', KeyQ: 'l1', KeyE: 'r1', KeyG: 'up', KeyT: 'right', KeyR: 'left', Escape: 'options', KeyM: 'options', Backspace: 'circle', KeyB: 'build', KeyZ: 'style', KeyX: 'cut', KeyH: 'down' };
// Some browsers do not know the controller's layout. This is the order a PS5 pad reports in that case.
const RAW = { cross: 1, circle: 2, square: 0, triangle: 3, l1: 4, r1: 5, l2: 6, r2: 7, share: 8, options: 9, l3: 10, r3: 11, ps: 12, pad: 13 };
export class Input {
  constructor(el) {
    this.keys = new Set(); this.was = {}; this.now = {}; this.kind = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys'; this.look = { x: 0, y: 0 }; this.touch = { x: 0, y: 0, hold: {} }; this.tap = {}; this.lx = this.ly = this.rx = this.ry = this.l2 = this.r2 = 0;
    addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('input[type=text]')) return; if (/^(Space|Arrow|Backspace)/.test(e.code)) e.preventDefault(); this.keys.add(e.code); if (!e.repeat) { this.kind = 'keys'; if (KEYS[e.code]) this.tap[KEYS[e.code]] = true; /* seen even if it is let go before the next picture */ } }); addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => this.keys.clear());
    let stick, eye; const base = document.getElementById('stick'), knob = base.firstElementChild, W = () => innerWidth;
    el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); if (e.pointerType === 'touch') { this.kind = 'touch'; if (e.clientX < W() * .5 && !stick && !this.free) { /* free: nothing to steer, so the whole screen looks around */ stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; base.style.transform = `translate(${stick.x}px,${stick.y}px)`; base.classList.add('on'); return; } } if (!eye) { eye = { id: e.pointerId, x: e.clientX, y: e.clientY }; this.drag = true; } });
    el.addEventListener('pointermove', e => { if (stick?.id === e.pointerId) { let x = (e.clientX - stick.x) / 56, y = (e.clientY - stick.y) / 56; const l = Math.max(1, Math.hypot(x, y)); this.touch.x = x / l; this.touch.y = y / l; knob.style.transform = `translate(${this.touch.x * 42}px,${this.touch.y * 42}px)`; } else if (eye?.id === e.pointerId) { this.look.x += (e.clientX - eye.x) * .005; this.look.y += (e.clientY - eye.y) * .005; eye.x = e.clientX; eye.y = e.clientY; } });
    const end = e => { if (stick?.id === e.pointerId) { stick = null; this.touch.x = this.touch.y = 0; knob.style.transform = ''; base.classList.remove('on'); } if (eye?.id === e.pointerId) { eye = null; this.drag = false; } }; for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, end);
    for (const b of document.querySelectorAll('[data-hold]')) { const k = b.dataset.hold, set = v => e => { e.preventDefault(); this.kind = e.pointerType === 'touch' ? 'touch' : this.kind; this.touch.hold[k] = v; if (v) this.tap[k] = true; b.classList.toggle('on', v); }; b.addEventListener('pointerdown', set(true)); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, set(false)); }
  }
  gamepad() { const all = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : []; return all.find(p => p.connected && (p.mapping === 'standard' || p.buttons.length > 12)); }
  read(flip) {
    const k = c => this.keys.has(c) ? 1 : 0, now = {}; let g = null; try { g = this.gamepad(); } catch { /* the page is not allowed to use controllers */ } this.pad = g; this.lx = k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft') + this.touch.x; this.ly = k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown') - this.touch.y; this.rx = this.ry = 0; this.r2 = Math.max(k('ShiftLeft'), k('ShiftRight')); this.l2 = Math.max(k('KeyC'), k('KeyX')); for (const [c, n] of Object.entries(KEYS)) if (this.keys.has(c)) now[n] = true;
    if (g) {
      const std = g.mapping === 'standard', b = n => { const i = std ? NAMES.indexOf(n) : RAW[n]; return i === undefined ? 0 : g.buttons[i]?.value || (g.buttons[i]?.pressed ? 1 : 0); }, hat = std ? 9 : g.axes[9] ?? 9, dir = hat > 1.1 ? -1 : Math.round((hat + 1) * 3.5), ax = std ? [0, 1, 2, 3] : [0, 1, 2, 5]; const m = ax.map(i => dead(g.axes[i] || 0)); let live = m.some(v => Math.abs(v) > .2);
      for (const n of NAMES) { const v = b(n); if (v > .4) { now[n] = true; live = true; } } if (dir >= 0) { live = true; if (dir === 7 || dir < 2) now.up = true; if (dir > 0 && dir < 4) now.right = true; if (dir > 2 && dir < 6) now.down = true; if (dir > 4) now.left = true; }
      if (live) this.kind = 'pad'; this.lx += m[0]; this.ly -= m[1]; this.rx = m[2]; this.ry = m[3]; this.r2 = Math.max(this.r2, b('r2')); this.l2 = Math.max(this.l2, b('l2'));
    }
    for (const [n, v] of Object.entries(this.touch.hold)) if (v) { if (n === 'r2' || n === 'l2') this[n] = 1; else now[n] = true; } for (const n in this.tap) now[n] = true; this.tap = {};
    this.run = k('ShiftLeft') || k('ShiftRight'); this.use = !!(k('KeyE') || (g && now.r2) || this.touch.hold.use); this.zoom = this.touch.hold.r2 || this.touch.hold.l2 ? 0 : this.r2 - this.l2; this.raw = this.ly; if (flip) this.ly = -this.ly; this.lx = Math.max(-1, Math.min(1, this.lx)); this.ly = Math.max(-1, Math.min(1, this.ly)); this.was = this.now; this.now = now;
  }
  hit(n) { return !!this.now[n] && !this.was[n]; }
  held(n) { return !!this.now[n]; }
  rumble(strong, weak, ms) { if (this.off || this.kind !== 'pad') return; const a = this.pad?.vibrationActuator; try { a?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, weak) })?.catch?.(() => {}); } catch { /* no rumble here */ } }
}
