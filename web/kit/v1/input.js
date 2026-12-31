// Keyboard, controller and touch as one set of controls. From Hako Drift.
//   const input = controls({ jump: ['Space', 0], pause: ['Escape', 9] }, { stick: document.getElementById('c') });
//   each step: const now = input.read(); now.x, now.y (-1 to 1, y is up), now.held.jump, now.hit.jump (true once per press)
// The numbers are buttons of a standard controller: 0 cross/A, 1 circle/B, 2 square/X, 3 triangle/Y, 4-7 shoulders, 9 options.
const DEAD = .12, curve = v => Math.abs(v) < DEAD ? 0 : Math.sign(v) * ((Math.abs(v) - DEAD) / (1 - DEAD)) ** 1.25;
export function controls(map, { stick, radius = 56 } = {}) {
  const keys = new Set(), fresh = new Set(), was = {}, names = Object.keys(map), byKey = {}; let touch = null; const io = { last: 'keys', rumble: true };
  for (const n of names) for (const c of map[n]) if (typeof c === 'string') byKey[c] = n;
  const move = /^(Arrow|Key[WASD]$)/;
  addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const n = byKey[e.code]; if (n || move.test(e.code)) { if (!(e.target.tagName === 'BUTTON' && /Space|Enter/.test(e.code))) e.preventDefault(); if (n && !e.repeat) fresh.add(n); keys.add(e.code); io.last = 'keys'; } });
  addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); touch = null; });
  if (stick) {
    stick.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || touch) return; touch = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0 }; try { stick.setPointerCapture(e.pointerId); } catch { } io.last = 'touch'; });
    stick.addEventListener('pointermove', e => { if (touch?.id !== e.pointerId) return; const x = (e.clientX - touch.x0) / radius, y = (touch.y0 - e.clientY) / radius, l = Math.max(1, Math.hypot(x, y)); touch.x = x / l; touch.y = y / l; });
    for (const t of ['pointerup', 'pointercancel']) stick.addEventListener(t, e => { if (touch?.id === e.pointerId) touch = null; });
  }
  const pad = () => { try { const l = [...navigator.getGamepads()].filter(Boolean); return l.find(p => p.mapping === 'standard') || l[0]; } catch { return null; } };
  // Lets a button on the screen act as a control: input.button(el, 'jump')
  io.button = (el, n) => { el.addEventListener('pointerdown', e => { e.preventDefault(); fresh.add(n); keys.add('#' + n); io.last = 'touch'; }); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(t, () => keys.delete('#' + n)); };
  io.read = () => {
    const k = (...c) => c.some(x => keys.has(x)) ? 1 : 0; let x = k('ArrowRight', 'KeyD') - k('ArrowLeft', 'KeyA'), y = k('ArrowUp', 'KeyW') - k('ArrowDown', 'KeyS'); const held = {}, hit = {}, p = pad();
    if (touch) { x = touch.x; y = touch.y; } if (p) { const px = curve(p.axes[0] || 0) + (p.buttons[15]?.pressed ? 1 : 0) - (p.buttons[14]?.pressed ? 1 : 0), py = -curve(p.axes[1] || 0) + (p.buttons[12]?.pressed ? 1 : 0) - (p.buttons[13]?.pressed ? 1 : 0); if (px || py) { x = px; y = py; io.last = 'pad'; } }
    for (const n of names) { const b = !!p && map[n].some(c => typeof c === 'number' && p.buttons[c]?.pressed); if (b && !was[n]) { fresh.add(n); io.last = 'pad'; } was[n] = b; held[n] = b || keys.has('#' + n) || map[n].some(c => keys.has(c)); hit[n] = fresh.has(n); }
    fresh.clear(); const l = Math.max(1, Math.hypot(x, y)); return { x: x / l, y: y / l, held, hit };
  };
  io.shake = (strong = .5, weak = .5, ms = 120) => { if (io.rumble && io.last === 'pad') try { pad()?.vibrationActuator?.playEffect('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, weak) })?.catch?.(() => { }); } catch { } };
  return io;
}
