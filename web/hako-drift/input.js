// PS5 pad (browser "standard" layout) and keyboard, merged into one set of controls.
const keys = new Set(), hit = new Set(), was = {}; let rep = 0, repK = '';
const MAP = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Enter: 'ok', Escape: 'pause', Backspace: 'back', KeyC: 'cam', KeyM: 'music', KeyR: 'reset' };
export const pad = { on: false, last: 'keys', rumble: true };
if (typeof addEventListener !== 'undefined') {
  addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey) return; if (MAP[e.code] || e.code === 'Space') e.preventDefault(); if (!e.repeat || /Arrow/.test(e.code)) hit.add(MAP[e.code]); keys.add(e.code); pad.last = 'keys'; }); addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
}
export const touchIn = { get: null };
const find = () => { try { const l = [...navigator.getGamepads()].filter(Boolean); return l.find(p => p.mapping === 'standard') || l[0]; } catch { return null; } };
export function read(now) {
  const k = c => keys.has(c) ? 1 : 0, o = { steer: (k('ArrowRight') || k('KeyD')) - (k('ArrowLeft') || k('KeyA')), gas: k('ArrowUp') || k('KeyW'), brake: k('ArrowDown') || k('KeyS'), hand: !!k('Space'), nitro: !!(k('ShiftLeft') || k('ShiftRight')), look: !!k('KeyV'), press: new Set(hit) }; hit.clear(); o.press.delete(undefined);
  if (pad.last === 'touch' && touchIn.get) { const t = touchIn.get(); o.steer = t.steer; o.brake = t.brake ? 1 : 0; o.gas = t.brake ? 0 : 1; o.hand = t.hand; o.nitro = t.nitro; for (const q of t.press) o.press.add(q); t.press.clear(); }
  const p = find(); pad.on = !!p; pad.odd = p && p.mapping !== 'standard';
  if (p) {
    const b = i => p.buttons[i]?.value || 0, dn = i => !!p.buttons[i]?.pressed, ax = p.axes[0] || 0, dz = Math.abs(ax) < .1 ? 0 : (Math.abs(ax) - .1) / .88 * Math.sign(ax);
    const s = Math.max(-1, Math.min(1, Math.sign(dz) * Math.abs(dz) ** 1.25 + (dn(15) ? 1 : 0) - (dn(14) ? 1 : 0))); if (s) o.steer = s;
    o.gas = Math.max(o.gas, b(7)); o.brake = Math.max(o.brake, b(6)); o.hand ||= dn(1) || dn(5); o.nitro ||= dn(0); o.look ||= dn(4);
    const now2 = { ok: dn(0), back: dn(1), cam: dn(3), music: dn(2), pause: dn(9), up: dn(12) || p.axes[1] < -.6, down: dn(13) || p.axes[1] > .6, left: dn(14) || ax < -.6, right: dn(15) || ax > .6 };
    for (const n in now2) { if (now2[n] && !was[n]) { o.press.add(n); pad.last = 'pad'; if (/up|down|left|right/.test(n)) { repK = n; rep = now + 420; } } else if (now2[n] && repK === n && now > rep) { o.press.add(n); rep = now + 130; } was[n] = now2[n]; }
    if (o.gas > .2 || o.steer) pad.last = o.gas && k('ArrowUp') ? 'keys' : pad.last;
  }
  return o;
}
let next = 0;
export function rumble(strong, weak, ms, now, force) { if (!pad.rumble || pad.last !== 'pad' || !force && now < next) return; next = now + ms * .8; try { find()?.vibrationActuator?.playEffect('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, weak) })?.catch?.(() => { }); } catch { } }
