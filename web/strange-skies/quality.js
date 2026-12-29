// How much to draw. "Auto" climbs and steps down a ladder until the picture keeps up; the other choices hold one rung and only touch the sharpness.
import { DETAIL, U } from './shaders.js';
import { SEEN } from './land.js';
// near to huge: how far each size of plant is drawn, in meters. full: how far away trees keep every branch. thin: how much of the grass is drawn
export const LEVELS = [
  { name: 'Low', near: 110, mid: 320, far: 1000, huge: 4500, full: 130, thin: .4, reach: 1.5, steps: 8, dpr: 1, samples: 0, wide: false },
  { name: 'Medium', near: 145, mid: 430, far: 1300, huge: 5600, full: 200, thin: .65, reach: 1.8, steps: 11, dpr: 1.3, samples: 2, wide: true },
  { name: 'High', near: 190, mid: 560, far: 1650, huge: 7000, full: 330, thin: 1, reach: 2.1, steps: 14, dpr: 1.5, samples: 4, wide: true },
  { name: 'Best', near: 240, mid: 700, far: 2100, huge: 8000, full: 620, thin: 1, reach: 2.5, steps: 18, dpr: 2, samples: 4, wide: true },
];
const AUTO = [[2, 1], [2, .85], [2, .7], [1, .9], [1, .75], [0, .9], [0, .75], [0, .6]], HOLD = [1, .85, .7];
export class Quality {
  // use(level, scale): called whenever something changes. keep(rung): what auto settled on, for next time
  constructor(touch, use, keep) { this.touch = touch; this.use = use; this.keep = keep; this.q = -1; this.scale = 1; this.calm(); this.back = 900; }
  calm() { this.sum = this.count = this.slow = this.quick = this.hold = 0; this.from = 0; this.lost = 0; this.up = 0; }
  // choice: 'auto', or 0 to 3
  set(choice, rung) { this.auto = !(+choice >= 0) || choice === 'auto'; this.pick = +choice; this.ladder = this.auto ? AUTO : HOLD.map(s => [this.pick, s]); this.top = this.auto && this.touch ? 3 : 0; this.at = this.auto ? Math.max(this.top, Math.min(this.ladder.length - 1, rung ?? this.top)) : 0; this.calm(); this.go(true); }
  go(force) {
    const [q, s] = this.ladder[this.at], L = LEVELS[q], T = this.touch, k = T ? .8 : 1; if (!force && q === this.q && s === this.scale) return; const other = q !== this.q; this.q = q; this.scale = s; this.now = L;
    if (other || force) { Object.assign(SEEN, { near: L.near * k, mid: L.mid * k, far: L.far * k, huge: L.huge, full: L.full * k, thin: L.thin }); DETAIL.reach = L.reach * (T ? .86 : 1); U.reach.value = DETAIL.reach; } this.use(L, s, other || force);
  }
  step(n) { this.at = Math.max(this.top, Math.min(this.ladder.length - 1, this.at + n)); this.slow = this.quick = this.sum = this.count = 0; this.hold = 40; this.go(); if (this.auto) this.keep(this.at); }
  // one frame took this long
  frame(ms) {
    if (ms > 250) return; if (this.hold > 0) { this.hold--; return; } this.sum += ms; this.count++; if (this.up) this.up--;
    if (this.count >= 45) { const avg = this.sum / this.count; this.sum = this.count = 0; if (this.from) { /* did the last step down help? */ if (avg > this.from * .93) { if (++this.lost >= 3) { /* no: something else sets the pace, so take the good picture back */ this.at = Math.max(this.top, this.at - 3); this.go(); this.lost = 0; this.hold = 3600; } } else this.lost = 0; this.from = 0; } this.mean = avg; if (avg > 21 && this.at < this.ladder.length - 1) { this.from = avg; if (this.up) { /* the last step up was too much: wait longer before trying again */ this.back = Math.min(14400, this.back * 2); this.up = 0; } this.step(avg > 34 ? 2 : 1); return; } }
    if (ms < 17.7) this.quick++; else if (ms > 20) this.quick = Math.max(0, this.quick - 12); if (this.quick > this.back && this.at > this.top) { this.step(-1); this.up = 600; }
  }
}
