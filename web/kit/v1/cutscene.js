// Cutscenes: a list of shots. The same list plays in a game, can be skipped, and can be drawn for any moment in a film.
//   const scene = cutscene([{ seconds: 3, from: { eye: [0, 2, 8], look: [0, 1, 0] }, to: { eye: [2, 1, 4] }, text: 'Mara: You came back.', do: () => door.open() }], { camera, caption: t => el.textContent = t, done });
//   each frame: scene.step(dt);   on a tap or a button: scene.skip()
import { EASE, clamp, mix } from './motion.js';
const BASE = { eye: [0, 1.6, 6], look: [0, 1, 0], fov: 45, roll: 0 };
export function cutscene(shots, { camera, caption, done } = {}) {
  let sum = 0, t = 0, over = false, said = null; const list = shots.map(s => { const from = { ...BASE, ...s.from }, o = { ease: 'soft', ...s, from, to: { ...from, ...s.to }, start: sum, fired: false }; sum += s.seconds; return o; });
  // Where the camera is and what is said at any moment, without changing anything
  const at = time => { const s = list.findLast(s => time >= s.start) || list[0], k = EASE[s.ease](clamp((time - s.start) / s.seconds)), v = { shot: s, text: s.text || '' }; for (const n of ['eye', 'look', 'fov', 'roll']) v[n] = mix(s.from[n], s.to[n], k); return v; };
  const show = time => { const v = at(time); if (camera) { camera.position.set(...v.eye); camera.lookAt(...v.look); camera.rotateZ(v.roll); if (camera.fov !== v.fov) { camera.fov = v.fov; camera.updateProjectionMatrix(); } } if (v.text !== said) caption?.(said = v.text); return v; };
  const fire = until => { for (const s of list) if (!s.fired && s.start <= until) { s.fired = true; s.do?.(); } }, end = () => { if (over) return; over = true; fire(Infinity); caption?.(''); done?.(); };
  return { seconds: sum, at, show, get over() { return over; }, get time() { return t; }, step(dt) { if (over) return; fire(t); show(t); t += dt; if (t >= sum) end(); }, skip: end };   // Skipping still runs every "do", so the game ends up in the same state
}
// How long a line needs to be on screen: about 15 characters a second
export const readTime = text => Math.max(1.4, .6 + text.length / 15);
