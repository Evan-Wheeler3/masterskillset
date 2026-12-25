// The trees that stand on a hole: which 3D model each surveyed tree gets, how big it is, and what of it a disc can touch. The picture (photo.js) and the flight (flight.js) both use this, so a disc hits exactly the trees you see. No graphics here.
import { byPlace, rng } from './hole.js';
import { SHAPES, TURN } from './shapes.js';

const C = .5, c2 = Math.cos(2 * TURN), s2 = Math.sin(2 * TURN), cells = {};
for (const n in SHAPES) cells[n] = Uint8Array.from(atob(SHAPES[n].cells), c => c.charCodeAt(0));
// How far a spot is from the line of play, which runs from behind the tee to just past the pin
const aside = (d, x, z) => Math.hypot(x, z - Math.max(-d.L - 3, Math.min(5, z)));
export function stand(d, ground) {
  const out = [];
  const add = (n, x, y, z, h, R, r, clear, bush) => { const t = SHAPES[n], sy = h / t.tall, sx = Math.max(.72 * sy, Math.min(1.35 * sy, 2 * R / t.wide)), flip = r() < .5 ? 1 : -1, k = .86 + r() * .26, warm = r() ** 3 * .3; out.push({ n, x, y, z, sx, sy, flip, clear, bush, tint: [k * (1 + warm), k, k * (.92 - warm * .4)], reach: sx * t.wide * .62 + .6, id: out.length }); };
  for (const t of d.trees) {
    const r = rng(Math.round(t.x * 10) * 7919 + Math.round(t.z * 10) * 104729 + 5), pick = a => a[Math.floor(r() * a.length)], y = ground(t.x, t.z) - .1, off = aside(d, t.x, t.z), crown = Math.max(t.R, .36 * t.h);
    // No low branches where you play: they are trimmed as a park would, higher where the crown hangs right over the line
    const clear = t.h < 6 ? 0 : off < crown + 1.5 ? Math.min(t.h * .5, 7) : off < 18 ? Math.min(t.h * .4, 3.6) : Math.min(t.h * .3, 2.4);
    const n = t.e ? 'pine' : t.lone || t.h < 9 ? pick(['oak3', 'oak2', 'ash2', 'oak3']) : pick(['ash1', 'oak1', 'ash1', 'oak2', 'ash2']); add(n, t.x, y, t.z, t.h, t.R, r, clear, false);
    if (!t.e && !t.lone && t.h > 9) { const a = r() * 6.3, x = t.x + Math.cos(a) * 3.2, z = t.z + Math.sin(a) * 3.2, h = 2.6 + r() * 3.2; if (aside(d, x, z) > 11) add(pick(['oak3', 'ash2']), x, ground(x, z) - .5, z, h, 1.8 + r() * 1.6, r, 0, true); }   // a bush by the woods, well away from the line
  }
  return { trees: out, near: byPlace(out, t => t.reach) };
}
// What is at a spot: 0 air, 1 thin leaves, 2 thick leaves, 3 a branch
export function touch(t, x, y, z) {
  const h = y - t.y; if (h < (t.clear && t.clear + .6) || h < 0) return 0; const m = SHAPES[t.n], a = (x - t.x) / t.sx, b = (z - t.z) / t.sx, u = t.flip > 0 ? -c2 * a + s2 * b : a, w = t.flip > 0 ? s2 * a + c2 * b : b;
  const i = Math.floor((u - m.at[0]) / C), j = Math.floor((h / t.sy - m.at[1]) / C), k = Math.floor((w - m.at[2]) / C); if (i < 0 || j < 0 || k < 0 || i >= m.n[0] || j >= m.n[1] || k >= m.n[2]) return 0;
  const at = (i * m.n[1] + j) * m.n[2] + k; return cells[t.n][at >> 2] >> (at & 3) * 2 & 3;
}
// The trunk at a height: where its middle is and how thick it is, or nothing above its top
export function trunk(t, y) {
  const h = (y - t.y) / t.sy; if (h < 0) return null; const l = SHAPES[t.n].trunk, k = h / C, i = Math.floor(k); if (i >= l.length) return null; const p = l[i], q = l[Math.min(l.length - 1, i + 1)], f = k - i, a = (p[0] + (q[0] - p[0]) * f) / 100, b = (p[1] + (q[1] - p[1]) * f) / 100;
  return [t.x + (t.flip > 0 ? -c2 * a + s2 * b : a) * t.sx, t.z + (t.flip > 0 ? s2 * a + c2 * b : b) * t.sx, (p[2] + (q[2] - p[2]) * f) / 100 * t.sx];
}
// Is anything solid enough to hide a disc at this spot?
export const blocked = (near, x, y, z, room = 0) => near(x, z).some(t => { const b = trunk(t, y); return b && Math.hypot(x - b[0], z - b[1]) < b[2] + room || touch(t, x, y, z) > 1; });
