// Shared helpers: maths, saved settings, controller and keyboard input.
'use strict';
const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const wrapA = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
function rng(seed) { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const fmtTime = t => { t = Math.max(0, t); const m = Math.floor(t / 60), s = Math.floor(t % 60), c = Math.floor(t * 100 % 100); return m + ':' + String(s).padStart(2, '0') + '.' + String(c).padStart(2, '0'); };

// ---------- saved data ----------
const Store = {
  key: 'last-exit-1999',
  data: { set: { shape: 0, scan: 5, shiftX: 0, shiftY: 0, flicker: 1, preview: 0, rumble: 1, music: 8, sfx: 8, bright: 5, calibrated: 0 }, v: 2, chapter: 0, scene: 0, reached: 0, hub: 0, money: 0, tune: {}, paint: 'Arao orange', paints: {}, side: {}, talks: {}, orders: null, jobs: 0, far: 0, best: {}, flags: {}, roads: [], done: 0 },
  load() {
    try {
      const d = JSON.parse(localStorage.getItem(this.key) || 'null');
      if (d) { Object.assign(this.data.set, d.set); for (const k of Object.keys(this.data)) if (k !== 'set' && k !== 'v' && d[k] != null) this.data[k] = d[k]; if (!d.v) { // Saves from the ten-chapter version keep their place.
        const at = [0, 1, 2, 3, 5, 6, 8, 10, 12, 13]; this.data.chapter = at[d.chapter] || 0; this.data.reached = at[d.reached] || 0; } }
    } catch (e) { /* storage can be blocked; the game still runs */ }
  },
  save() { try { localStorage.setItem(this.key, JSON.stringify(this.data)); } catch (e) { /* same */ } },
};
Store.load();
const SET = Store.data.set;

// ---------- input ----------
// Browsers report a DualSense as a "standard" pad: 0 cross, 1 circle, 2 square, 3 triangle, 4 L1, 5 R1, 6 L2, 7 R2, 8 create, 9 options.
const Input = {
  keys: {}, hit: {}, now: {}, prev: {}, steer: 0, gas: 0, brake: 0, pad: null, padSeen: false, lostPad: false, rep: 0,
  usingPad: false, padType: '', ls: [0, 0],
  init() {
    addEventListener('keydown', e => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.keys[e.code] = true;
      this.usingPad = false; Sound.unlock();
      if (e.code === 'KeyF') toggleFullscreen();
    });
    addEventListener('keyup', e => { this.keys[e.code] = false; });
    addEventListener('blur', () => { this.keys = {}; });
    addEventListener('gamepaddisconnected', () => { if (this.usingPad) this.lostPad = true; });
    addEventListener('gamepadconnected', () => { this.padSeen = true; this.lostPad = false; });
  },
  poll(dt) {
    let p = null;
    try { for (const g of navigator.getGamepads()) if (g && g.connected && g.buttons.length > 9 && (!p || g.mapping === 'standard' && p.mapping !== 'standard')) p = g; } catch (e) { /* pads blocked in this frame */ }
    this.pad = p; const K = this.keys, b = i => !!(p && p.buttons[i] && p.buttons[i].pressed), bv = i => p && p.buttons[i] ? p.buttons[i].value : 0;
    const dz = v => { const a = Math.abs(v); return a < .12 ? 0 : Math.sign(v) * (a - .12) / .88; };
    const lx = p ? dz(p.axes[0] || 0) : 0, ly = p ? dz(p.axes[1] || 0) : 0;
    this.ls = [lx, ly];
    if (p && (p.buttons.some(x => x.pressed) || Math.abs(lx) + Math.abs(ly) > .4)) { if (!this.usingPad) this.usingPad = true; this.padSeen = true; Sound.unlock(); }
    if (p) this.padType = /xbox|xinput|045e/i.test(p.id) ? 'xbox' : 'ps';
    const n = {
      up: K.ArrowUp || K.KeyW || b(12) || ly < -.5, down: K.ArrowDown || K.KeyS || b(13) || ly > .5,
      left: K.ArrowLeft || K.KeyA || b(14) || lx < -.5, right: K.ArrowRight || K.KeyD || b(15) || lx > .5,
      ok: K.Enter || K.Space || b(0), back: K.Escape || K.Backspace || b(1), sq: K.KeyX || b(2), tri: K.KeyC || b(3),
      l1: K.KeyQ || b(4), r1: K.KeyE || b(5), start: K.Escape || K.KeyP || b(9), skip: K.Tab || b(9),
      drift: K.Space || b(2) || b(5), boost: K.ShiftLeft || K.ShiftRight || b(1) || b(4), look: K.KeyV || b(11),
    };
    for (const k in n) { this.hit[k] = !!n[k] && !this.now[k]; this.prev[k] = this.now[k]; this.now[k] = !!n[k]; }
    // Menu repeat when a direction is held.
    const any = n.up || n.down || n.left || n.right;
    if (!any) this.rep = .38; else if ((this.rep -= dt) < 0) { this.rep = .11; for (const k of ['up', 'down', 'left', 'right']) if (n[k]) this.hit[k] = true; }
    const ks = (K.ArrowRight || K.KeyD ? 1 : 0) - (K.ArrowLeft || K.KeyA ? 1 : 0), ds = (b(15) ? 1 : 0) - (b(14) ? 1 : 0);
    // A gentle curve keeps the middle of the stick precise; keys and D-pad ramp up instead of snapping.
    const target = lx ? Math.sign(lx) * Math.pow(Math.abs(lx), 1.35) : ks || ds;
    this.steer = lx ? target : damp(this.steer, target, target ? 7 : 12, dt);
    this.gas = Math.max(bv(7), b(0) || K.ArrowUp || K.KeyW ? 1 : 0); this.brake = Math.max(bv(6), K.ArrowDown || K.KeyS ? 1 : 0);
  },
  eat() { for (const k in this.hit) this.hit[k] = false; },
  rumble(strong, weak, ms) {
    if (!SET.rumble || !this.pad || !this.usingPad) return;
    try { this.pad.vibrationActuator?.playEffect('dual-rumble', { duration: ms, strongMagnitude: clamp(strong), weakMagnitude: clamp(weak) })?.catch(() => {}); } catch (e) { /* no motors */ }
  },
};
function toggleFullscreen() {
  try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); } catch (e) { /* refused */ }
}
