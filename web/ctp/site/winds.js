// The winds a player can be given, and how the wind can change while a disc is in the air. Only the server uses this file.
import { DISCS, MPH } from '../flight.js';
const random = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;

// 2 to 10 mph from any direction, in steps of 10 degrees: node test.mjs survey found a close throw in all of them for the drivers. Slower discs can't reach the pin into the wind, so midranges only get winds within 60 degrees of a tailwind, and the slowest fairway drivers within 130
export const fair = (disc, { deg }) => Math.min(deg, 360 - deg) <= (DISCS[disc].speed < 25 ? 60 : DISCS[disc].speed < 26 ? 130 : 180);
export function windFor(disc, r = random) { for (;;) { const w = { mph: 2 + Math.floor(r() * 9), deg: Math.floor(r() * 36) * 10 }; if (fair(disc, w)) return w; } }

// Most throws fly in a steady wind. Some see it shift a little for good, and a few meet a short gust. The page never says so
export const DRIFT = .3, GUST = .12;
export function change({ mph, deg }, r = random) {
  const pick = r(), at = .5 + r() * 1.3; if (pick >= DRIFT + GUST) return null;
  const gust = pick < GUST, by = gust ? 3 + r() * 2 : (r() < .5 ? -1 : 1) * Math.min(mph, 1 + r() * .8), a = (deg + (r() - .5) * 40) * Math.PI / 180, n = x => +x.toFixed(3);
  return { at: n(at), rise: gust ? .3 : .7, stay: gust ? .6 : 0, x: n(Math.sin(a) * by / MPH), z: n(-Math.cos(a) * by / MPH) };
}
