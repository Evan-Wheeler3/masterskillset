// A game controller: a PS5 DualSense, or any other whose layout the browser knows. It does what touch does, through the same buttons and the same throw.
// Only a stick that springs back throws. A controller that switches off, or a page that stalls, puts the disc back instead
const DEAD = .14, FULL = .94, BACK = 80, LEAST = .16, KEYS = { cross: 0, circle: 1, square: 2, triangle: 3, l1: 4, r1: 5, l2: 6, r2: 7, share: 8, options: 9, l3: 10, up: 12, down: 13, left: 14, right: 15, touch: 17 };
const FOCUS = 'button, input, select, summary, a[href]', clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const bend = v => { const k = clamp((Math.abs(v) - DEAD) / (FULL - DEAD), 0, 1); return Math.sign(v) * k ** 1.8; };   // gentle near the middle, for small changes
export const power = y => clamp((y - DEAD) / (FULL - DEAD), 0, 1);
// The power when the stick was let go. It takes a few frames to spring back, so this is where it was, and the power shown, when it was last at its farthest. seen: [time, where the stick was, power shown] of late, newest last
export const released = seen => { const now = seen.at(-1)[0], late = Math.max(BACK, (now - (seen.at(-2)?.[0] ?? now)) * 2.2); return seen.filter(([t]) => now - t <= late).reduce((a, b) => b[1] >= a[1] ? b : a).slice(1); };

// Some browsers pass on a PlayStation controller as it is wired, with its buttons in another order and the triggers among the sticks
const SONY = /054c|dualsense|dualshock|playstation|sony/i, WIRED = [1, 2, 0, 3, 4, 5, 6, 7, 8, 9, 10, 11];
export function known(p) {
  if (!p?.connected) return null; if (p.mapping === 'standard') return p; if (!SONY.test(p.id) || p.buttons.length < 13 || p.axes.length < 6) return null;
  const up = { pressed: false, value: 0 }, hat = p.axes[9], way = hat >= -1 && hat <= 1 && hat !== 0 ? Math.round((hat + 1) * 3.5) : -1, to = (...w) => w.includes(way) ? { pressed: true, value: 1 } : up;   // the D-pad is one number, going round from up
  return { index: p.index, id: p.id, timestamp: p.timestamp, connected: true, buttons: [...WIRED.map(i => p.buttons[i] || up), to(7, 0, 1), to(3, 4, 5), to(5, 6, 7), to(1, 2, 3), p.buttons[12] || up, p.buttons[13] || up], axes: [p.axes[0], p.axes[1], p.axes[2], p.axes[5]] };
}

// g: what the game lets a controller do. See the end of the controls in game.js
export function controller(g) {
  let live = false, on = false, who = null, was = null, last = 0, seen = null, rested = false, held = null, next = 0, root = null; const stamp = new Map();
  // The browser may tell of a controller before this file has loaded, so it is also looked for now and then
  const find = () => { live ||= [...(navigator.getGamepads?.() || [])].some(p => p?.connected); }; addEventListener('gamepadconnected', () => { live = true; }); find(); const looking = setInterval(() => { find(); if (live) clearInterval(looking); }, 700);
  const use = yes => { if (on === yes) return; on = yes; root = null; document.body.classList.toggle('gamepad', yes); if (!yes) g.idle(); g.changed(); };
  addEventListener('pointerdown', () => { if (!seen) use(false); }, true);
  const drop = () => { if (seen) { seen = null; g.pull(null); } rested = false; };
  const shown = e => !!e && !e.matches(':disabled') && e.getClientRects().length > 0, list = r => [...r.querySelectorAll(FOCUS)].filter(shown);
  // The nearest button in a direction, keeping to the same row or column where it can
  function step(r, x, y) {
    const from = document.activeElement.getBoundingClientRect(), gap = (a, b, c, d) => Math.max(0, a - d, c - b); let best = null, least = Infinity;
    for (const e of list(r)) {
      if (e === document.activeElement) continue; const b = e.getBoundingClientRect(), ahead = x ? x * ((b.left + b.right) - (from.left + from.right)) / 2 : y * ((b.top + b.bottom) - (from.top + from.bottom)) / 2; if (ahead < 6) continue;
      const aside = x ? gap(b.top, b.bottom, from.top, from.bottom) : gap(b.left, b.right, from.left, from.right); if (x && aside > 0) continue;
      const along = x ? gap(b.left, b.right, from.left, from.right) : gap(b.top, b.bottom, from.top, from.bottom), far = along + aside * 2 + ahead * .01; if (far < least) { least = far; best = e; }
    }
    if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest' }); } else if (y) r.scrollBy(0, y * 120);
  }
  // Left and right move a slider or a list that is picked, and otherwise go to the next button
  function move(r, x, y) {
    const e = document.activeElement, told = (...names) => { for (const n of names) e.dispatchEvent(new Event(n, { bubbles: true })); }; if (x && e.type === 'range') { e[x > 0 ? 'stepUp' : 'stepDown'](); told('input', 'change'); return; }
    if (x && e.tagName === 'SELECT') { const n = clamp(e.selectedIndex + x, 0, e.options.length - 1); if (n !== e.selectedIndex) { e.selectedIndex = n; told('change'); } return; } step(r, x, y);
  }
  function pick() {
    const pads = [...(navigator.getGamepads?.() || [])].map(known).filter(Boolean); let best = pads.find(p => p.index === who) || pads[0];
    for (const p of pads) { const busy = p.buttons.some(b => b.pressed) || p.axes.slice(0, 4).some(a => Math.abs(a) > .5); if (busy && !best.buttons.some(b => b.pressed) && stamp.get(p.index) !== p.timestamp && !seen) best = p; stamp.set(p.index, p.timestamp); }
    return best;
  }
  return {
    get on() { return on; }, get here() { return who !== null; },
    // A shake in the hands. ms: how long, or a list of shakes and rests as navigator.vibrate takes. True if this controller can
    shake(ms) {
      const v = on && navigator.getGamepads?.()[who]?.vibrationActuator; if (!v?.playEffect) return false; let at = 0;
      [ms].flat().forEach((d, i) => { if (i % 2 === 0) setTimeout(() => { v.playEffect('dual-rumble', { duration: Math.max(40, d * 2), strongMagnitude: clamp(d / 60, .15, .9), weakMagnitude: clamp(d / 40, .25, 1) })?.catch?.(() => {}); }, at); at += d; }); return true;
    },
    poll() {
      if (!live) return; const now = performance.now(), p = pick(), gap = now - last; last = now; if (!p) { if (who !== null) { who = was = null; drop(); use(false); g.changed(); } return; }
      const B = Object.fromEntries(Object.entries(KEYS).map(([k, i]) => [k, !!p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > .5)])), [lx = 0, ly = 0, rx = 0, ry = 0] = p.axes;
      if (who !== p.index || gap > 250) { if (who !== p.index) { who = p.index; document.body.classList.toggle('ps', SONY.test(p.id)); g.changed(); } was = B; drop(); g.idle(); return; }   // whatever is held down now was not meant for this moment
      const hit = k => B[k] && !was[k], any = Object.keys(B).some(hit), stick = Math.max(...[lx, ly, rx, ry].map(Math.abs)) > .3, dt = Math.min(.05, gap / 1000); if (any || stick) use(true); if (!on) { was = B; return; } if (any) g.woke();
      const S = g.screen(), mode = S ? 'menu' : g.mode(), done = () => { was = B; }; if (mode !== 'pull' && mode !== 'putt') { if (seen) drop(); rested = false; } if (mode !== 'walk') g.idle();
      if (hit('options') && g.menu()) return done();
      if (S) {
        const [r, first, key] = S; if (key !== root || !r.contains(document.activeElement) || !shown(document.activeElement)) { const e = shown(first) ? first : list(r)[0]; if (e) { e.focus({ preventScroll: true }); if (key !== root) e.scrollIntoView({ block: 'nearest' }); root = key; } }
        const here = r.contains(document.activeElement), x = B.right || lx > .6 ? 1 : B.left || lx < -.6 ? -1 : 0, y = x ? 0 : B.down || ly > .6 ? 1 : B.up || ly < -.6 ? -1 : 0, way = `${x},${y}`;
        if (!x && !y) held = null; else if (here && (held !== way || now > next)) { next = now + (held === way ? 120 : 420); held = way; move(r, x, y); }
        if (Math.abs(ry) > DEAD) r.scrollBy(0, bend(ry) * 1100 * dt); if (hit('cross') && here) document.activeElement.click(); else if (hit('circle')) g.back(); else g.other(hit); return done();
      }
      root = null; if (g.other(hit)) return done();
      if (mode === 'turn') {
        const nudge = hit('right') - hit('left'), lift = hit('up') - hit('down'); if (nudge || Math.abs(lx) > DEAD) g.aim(bend(lx) * 26 * dt + nudge * .5); if (lift || Math.abs(rx) > DEAD || Math.abs(ry) > DEAD) g.shape(bend(rx) * 45 * dt, -bend(ry) * 14 * dt + lift * .5);
      } else if (mode === 'pull' || mode === 'putt') {   // a throw takes either stick. A putt is pulled with the right one, and the left one turns its line
        const v = power(mode === 'pull' ? Math.max(ly, ry) : ry); if (hit('circle')) { if (seen) drop(); else g.back(); }   // the first press lets the pull down, the next goes back
        else if (!rested) rested = v === 0; else if (v > 0 || seen) {
          const before = seen?.at(-1)[2] ?? 0; seen ||= []; seen.push([now, v, before + (v - before) * (1 - Math.exp(-dt * 22))]); while (now - seen[0][0] > 400) seen.shift(); const [far, best] = released(seen);
          if (v < .08) { if (far >= LEAST) { seen = null; rested = false; g.pull(best, 0, true); } else if (v === 0) { seen = null; g.pull(null); } }   // eased back slowly: not a throw
          else g.pull(far - v > .2 ? best : seen.at(-1)[2], bend(lx) * 1.1 * dt + (hit('right') - hit('left')) * .05);   // on its way back up, the gauge stays where it was let go
        }
      } else if (mode === 'scout') { const x = Math.abs(lx) > Math.abs(rx) ? lx : rx, y = Math.abs(ly) > Math.abs(ry) ? ly : ry; g.look(bend(x) * 2 * dt, bend(y) * 7 * dt); }
      else if (mode === 'walk') g.walk(Math.hypot(lx, ly) > DEAD ? { x: lx, y: ly } : null, bend(rx) * 2.6 * dt, bend(ry) * 1.6 * dt, B.r2);
      done();
    },
  };
}
