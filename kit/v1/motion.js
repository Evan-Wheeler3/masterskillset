// Movement: easing, springs and keyframe tracks. Everything is a function of time, so it works in games and in films.
//   x = damp(x, target, 8, dt);  const hop = track([[0, 0], [.2, 1, 'out'], [.5, 0, 'bounce']]);  y = hop(t);  const s = spring(0); s.step(1, dt)
export const EASE = {
  line: x => x, in: x => x ** 3, out: x => 1 - (1 - x) ** 3, inOut: x => x < .5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2, soft: x => x * x * (3 - 2 * x), hold: x => x < 1 ? 0 : 1,
  back: x => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2, elastic: x => x <= 0 ? 0 : x >= 1 ? 1 : 2 ** (-10 * x) * Math.sin((x * 10 - .75) * 2.0944) + 1,
  bounce: x => { const n = 7.5625, d = 2.75; return x < 1 / d ? n * x * x : x < 2 / d ? n * (x -= 1.5 / d) * x + .75 : x < 2.5 / d ? n * (x -= 2.25 / d) * x + .9375 : n * (x -= 2.625 / d) * x + .984375; },
};
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k, span = (t, from, to) => clamp((t - from) / (to - from));
// Moves towards a target at the same speed at any frame rate. rate: 4 lazy, 8 normal, 20 snappy
export const damp = (a, b, rate, dt) => mix(a, b, 1 - Math.exp(-rate * dt));
export const damping = (a, b, rate, dt) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * (1 - Math.exp(-rate * dt)); };   // for angles: goes the short way round
// Keys: [time, value, easing into it]. Values are numbers or lists of numbers
export function track(keys) { keys = [...keys].sort((a, b) => a[0] - b[0]); return t => { if (t <= keys[0][0]) return keys[0][1]; for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) { const [t0, a] = keys[i - 1], [t1, b, e = 'soft'] = keys[i]; return mix(a, b, EASE[e]((t - t0) / (t1 - t0))); } return keys.at(-1)[1]; }; }
// stiff: how fast. loose: 1 settles without swinging, .4 wobbles
export function spring(x = 0, { stiff = 14, loose = .55 } = {}) { return { x, v: 0, step(to, dt) { for (let n = Math.ceil(dt / .008), h = dt / n; n--;) { this.v += (stiff * stiff * (to - this.x) - 2 * loose * stiff * this.v) * h; this.x += this.v * h; } return this.x; }, kick(v) { this.v += v; } }; }
// Game feel. const feel = impact(); feel.hit(.6); each frame: dt = feel.step(dt); camera.position.x += feel.x
export function impact({ calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches } = {}) { let trauma = 0, stop = 0, t = 0; return { x: 0, y: 0, roll: 0, hit(k, freeze = k * .09) { trauma = Math.min(1, trauma + k); stop = Math.max(stop, freeze); }, step(dt) { t += dt; trauma = Math.max(0, trauma - dt * 1.6); const s = calm ? 0 : trauma * trauma; this.x = s * .35 * Math.sin(t * 61); this.y = s * .35 * Math.sin(t * 73 + 1); this.roll = s * .05 * Math.sin(t * 47 + 2); if (stop > 0) { stop -= dt; return dt * .05; } return dt; } }; }
