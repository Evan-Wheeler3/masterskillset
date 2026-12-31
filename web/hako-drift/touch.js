// Phone controls: drag anywhere on the left to steer, buttons on the right. The car holds its own gas.
import { pad } from './input.js';
const REACH = 52;
export const touch = { steer: 0, hand: false, brake: false, nitro: false, press: new Set(), taps: [] };
if (matchMedia('(pointer: coarse)').matches && !matchMedia('(any-hover: hover)').matches) pad.last = 'touch';
export function setupTouch(root) {
  root.innerHTML = '<div id="stick"><i></i></div><button data-b="nitro">Nitro</button><button data-b="brake">Brake</button><button data-b="hand">Drift</button><button data-b="pause" aria-label="Pause"><i></i><i></i></button>';
  const stick = root.querySelector('#stick'), knob = stick.firstChild, held = new Map(); let id = null, x0 = 0;
  const move = x => { if (x - x0 > REACH) x0 = x - REACH; if (x0 - x > REACH) x0 = x + REACH; const v = (x - x0) / REACH; touch.steer = Math.sign(v) * Math.max(0, Math.abs(v) - .06) / .94; knob.style.transform = `translateX(${v * 44}px)`; };
  const up = e => { if (e.pointerId === id) { id = null; touch.steer = 0; knob.style.transform = ''; } const b = held.get(e.pointerId); if (b) { held.delete(e.pointerId); if (![...held.values()].includes(b)) { touch[b] = false; root.querySelector(`[data-b=${b}]`).classList.remove('on'); } } };
  addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch') return; pad.last = 'touch'; if (root.hidden) { touch.taps.push([e.clientX, e.clientY]); return; }
    const el = e.target.closest?.('[data-b]'), b = el?.dataset.b; if (b === 'pause') touch.press.add('pause'); else if (b) { held.set(e.pointerId, b); touch[b] = true; el.classList.add('on'); } else if (id === null && e.clientX < innerWidth * .55) { id = e.pointerId; x0 = e.clientX; }
  });
  addEventListener('pointermove', e => { if (e.pointerId === id) move(e.clientX); }); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  const release = () => { for (const p of [...held.keys(), id]) if (p !== null) up({ pointerId: p }); }; addEventListener('blur', release); touch.release = release;
  for (const t of ['touchstart', 'touchmove', 'gesturestart', 'contextmenu']) document.addEventListener(t, e => e.preventDefault(), { passive: false });   // no zoom, scroll or text loupe
}
