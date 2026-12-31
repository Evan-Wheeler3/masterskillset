// The frame loop. Rules run in fixed steps, so a game plays the same at 30, 60 and 120 frames a second.
// It stops in a hidden tab, and never tries to catch up on lost time.
//   const loop = run({ step: dt => {...}, draw: (blend, dt) => {...}, hidden: () => pause(), frame: ms => quality.frame(ms) });
export function run({ step, draw, hidden, shown, frame, hz = 60 }) {
  const dt = 1 / hz; let last = 0, left = 0, id = 0, on = false;
  const tick = now => {
    id = requestAnimationFrame(tick); const ms = last ? now - last : 0; last = now; if (ms > 0) frame?.(ms);
    left = Math.min(left + ms / 1000, dt * 5); while (left >= dt) { step(dt); left -= dt; } draw(left / dt, Math.min(ms / 1000, .1));
  };
  const start = () => { if (!on) { on = true; last = left = 0; id = requestAnimationFrame(tick); } }, stop = () => { on = false; cancelAnimationFrame(id); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { stop(); hidden?.(); } else { start(); shown?.(); } });
  if (!document.hidden) start(); return { start, stop, get running() { return on; } };
}
