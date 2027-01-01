// Inference: the camera and the distances that best explain every drawing at once. A rough sketch contradicts itself (feet at
// different levels, heights that are off, legs that run out of the picture), so nothing is taken as exact. Each drawing is a
// clue with an uncertainty, cameras that film crews really use are more likely than odd ones, and the least surprising
// explanation wins. Pure data, no graphics. bench.mjs measures it on hundreds of random sketches.
import { slope, H, W, TAN } from './view.js';
const LN = Math.log, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), soft = x => LN(1 + x * x); // soft: far-out values stop mattering more
export const MOUNT = /^x_window$|framed-wall-art|wall-clock|wanted-poster|wall-mirror|chalkboard|whiteboard/; // hang on a wall, never stand on the ground
const SPREAD = { c: .13, k: .16, a: .22, v: .18, s: .26, b: .28, n: .45, p: .35 }; // how far off the drawn height of each kind usually is, as a log
export const SIT = .46, sitTop = h => SIT + h * .5; // seat height, and the top of the head above the floor when sitting
// How much of a drawing runs diagonally. A box seen at an angle has long diagonal edges; one drawn flat from the side has almost none
export function slant(strokes) {
  let all = 0, diag = 0; for (const s of strokes) { let x = s.p[0], y = s.p[1]; for (let i = 2; i < s.p.length; i += 2) { const dx = s.p[i] - x, dy = s.p[i + 1] - y, l = Math.hypot(dx, dy); if (l < 36 && i < s.p.length - 2) continue; const a = Math.atan2(Math.abs(dy), Math.abs(dx)); all += l; if (a > .2 && a < 1.3) diag += l; x = s.p[i]; y = s.p[i + 1]; } } return all ? diag / all : 0;
}
// The high side of a seat is its back, so it faces the other way: 1 right, -1 left, 0 not drawn from the side
export function profile(o) {
  const n = 5, top = Array(n).fill(1e9); for (const s of o.strokes) for (let i = 0; i < s.p.length; i += 2) { const k = clamp(Math.floor((s.p[i] - o.x0) / Math.max(1, o.w) * n), 0, n - 1); top[k] = Math.min(top[k], s.p[i + 1]); }
  const l = Math.min(top[0], top[1]), r = Math.min(top[3], top[4]), end = (a, b) => Math.min(a, b) > o.y0 + o.h * .25; return end(top[3], top[4]) && l < o.y0 + o.h * .12 ? 1 : end(top[0], top[1]) && r < o.y0 + o.h * .12 ? -1 : 0;
}
export const cropped = o => o.y1 > H - 14 && o.y1 < H + 24; // runs out of the bottom of the picture, so its feet are not where the lines end
// Something drawn whole has to fit in the picture whole, so the camera cannot stand closer than that
const whole = (h, d) => 4 * Math.max(0, LN(h * 1.15 / (2 * TAN) / d)) / .15;
// How badly one drawing fits at a given distance
function misfit(cam, o, d) {
  const h = o.tall ?? o.size.h, got = cam.eye + d * slope(cam, o.y0), foot = -cam.eye / d, bot = slope(cam, Math.min(H, o.y1)); let c = got > .05 ? soft(LN(got / h) / (SPREAD[o.kind] ?? .35)) : 6;
  if (cropped(o)) { if (foot > bot) c += 2 * soft((foot - bot) / .05); } else c += soft((foot - bot) / ((14 + o.h * (o.sits ? .06 : .03)) * 2 * TAN / H)); // feet of a sitter dangle or are tucked in
  if (!cropped(o)) c += whole(h, d);
  if (!o.sits) { const broad = (o.size.w + o.size.d) / 2; c += .5 * soft(LN(o.w / W * 2 * TAN * W / H * d / broad) / .4); } return c;
}
// What one drawing says about its distance from a given camera: [distance, how surprising]
export function read(cam, o) {
  const top = slope(cam, o.y0), bot = slope(cam, Math.min(H, o.y1)), h = o.tall ?? o.size.h, sh = SPREAD[o.kind] ?? .35;
  if (o.cut) { const d = o.seen / Math.max(.02, top - slope(cam, H)), got = cam.eye + d * top; return [d, got > .1 ? soft(LN(got / h) / .16) : 6]; }
  if (cropped(o) || o.sitters?.length) { // feet out of the picture, or someone sitting here: try distances, and keep the one that suits everybody
    const all = [o, ...(o.sitters || [])]; let best = [3, 1e9]; const go = d => { let c = 0; for (const q of all) c += misfit(cam, q, d) * (q.sits ? 2.5 : 1); // people are drawn truer than furniture
      if (c < best[1]) best = [d, c]; };
    for (let i = 0; i < 30; i++) go(.9 * 1.14 ** i); for (const k of [.95, 1.05, .975, 1.025]) go(best[0] * k); return best;
  }
  const size = h / Math.max(.004, top - bot), blur = (9 + o.h * .025) * 2 * TAN / H; // the foot line is only good to a few pixels, which is a lot near the horizon
  if (bot > -.004) return [size, soft(Math.max(0, bot + cam.eye / size) / blur) + .6];
  const foot = cam.eye / -bot, sf = blur / -bot, r = LN(foot / size), v = sh * sh + sf * sf; const d = foot * Math.exp(-r * sf * sf / v); return [d, soft(r / Math.sqrt(v)) + whole(h, d)];
}
// clues: drawings that stand on the ground, each { x0 y0 x1 y1 w h size kind, cut, seen, sits: the seat, tall: height to use }
export function camera(clues, { pitch = null, high = false, indoor = false } = {}) {
  const cost = (p, e) => {
    const cam = { pitch: p, eye: e }; let c = soft((p - (high ? -.5 : -.04)) / (high ? .3 : .07)) * (pitch == null ? 1 : 0) + .6 * soft(LN(e / (high ? 4 : indoor ? 1.4 : 1.6)) / .35);
    const ds = []; for (const o of clues) { if (o.sits) continue; const [d, v] = read(cam, o); c += v * (o.kind === 'n' ? .4 : o.kind === 'c' ? 1.5 : 1); if (o.kind !== 'b' && o.kind !== 'n') ds.push(LN(d)); }
    if (ds.length > 1) { const m = ds.reduce((a, b) => a + b) / ds.length; for (const d of ds) c += .5 * soft((d - m) / (indoor ? .35 : .8)); } return c; // things in one room are near one another
  };
  let best = { v: 1e9 }; const go = (p, e) => { if (e < .25 || e > 60 || p < -1.2 || p > .6) return; const v = cost(p, e); if (v < best.v) best = { v, pitch: p, eye: e }; };
  const P = pitch != null ? [pitch] : high ? [-.1, -.2, -.3, -.4, -.5, -.62, -.76, -.9] : [.16, .1, .06, .03, 0, -.03, -.06, -.1, -.15, -.21, -.28, -.36, -.46, -.6]; for (const p of P) for (const e of [.4, .6, .8, 1, 1.2, 1.5, 1.8, 2.2, 2.8, 3.6, 5, 7, 10, 15, 24, 40]) go(p, e);
  for (let dp = .02, de = .12; de > .0015; dp *= .6, de *= .6) for (let i = 0; i < 4; i++) { const { pitch: p, eye: e, v } = best; for (const a of pitch != null ? [0] : [-1, 0, 1]) for (const b of [-1, 0, 1]) if (a || b) go(p + a * dp, e * (1 + b * de)); if (best.v === v) break; }
  return best;
}
// Inside or outside? Every drawn thing votes; the script's INT or EXT is a strong hint but not the last word, since a window or a
// picture with no building around it needs a wall to hang on.
const IN = /bed$|sofa|couch|fridge|stove|oven|toilet|bath|sink|wardrobe|bookcase|bookshelf|dresser|nightstand|desk|television|chandelier|counter|dining|armchair|kitchen|booth|radiator|fireplace|jukebox/, OUT = /tree|oak|pine|palm|cactus|car$|cruiser|truck|bus$|taxi|cab$|street|traffic|tent|boat|horse|cow|barn|house|mountain|rock|campfire|hydrant|mailbox|fence|bush/;
export function inside(objs, sp, scene = '') {
  let v = /^INT/.test(scene) ? 3 : /^EXT/.test(scene) ? -2 : 0; const open = ['horizon', 'sun', 'sunset', 'moon', 'cloud', 'sky', 'rain', 'snowfall', 'road', 'river', 'grass', 'sand', 'dirt', 'snow', 'water', 'path'].filter(k => sp[k]).length; v -= open * 2.5; if (sp.floor) v += 4;
  const shell = objs.some(o => (o.kind === 'b' && !/^x_|door/.test(o.read.id)) || o.kind === 'v'); for (const o of objs) { const id = o.read.id || ''; if (MOUNT.test(id) && !shell) v += 3; else if (IN.test(id)) v += 1.2; else if (OUT.test(id) || o.kind === 'v' || (o.kind === 'b' && !/^x_|door/.test(id)) || o.kind === 'n') v -= 2; else if (o.kind === 's' && !/bench/.test(id)) v += .5; } return v;
}
