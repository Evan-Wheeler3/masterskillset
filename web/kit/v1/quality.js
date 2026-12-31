// Keeps the picture smooth. Steps down a ladder when frames come late and climbs back when there is room.
// From Strange Skies. A step that does not help is undone, because then something else is holding the frame rate back.
//   const quality = new Quality(rung => renderer.setPixelRatio(rung.dpr * base), { touch }); in the loop: quality.frame(ms);
export const LADDER = [{ detail: 2, dpr: 2 }, { detail: 2, dpr: 1.6 }, { detail: 2, dpr: 1.3 }, { detail: 1, dpr: 1.3 }, { detail: 1, dpr: 1 }, { detail: 0, dpr: 1 }, { detail: 0, dpr: .8 }];
export class Quality {
  constructor(use, { touch = matchMedia('(pointer: coarse)').matches, ladder = LADDER, at, keep, target = 60 } = {}) {
    this.use = use; this.ladder = ladder; this.keep = keep; this.late = 1000 / target * 1.26; this.good = 1000 / target * 1.06; this.at = Math.min(ladder.length - 1, at ?? (touch ? 1 : 0)); this.auto = true; this.back = 900; this.reset(); this.use(this.rung, this.at);
  }
  get rung() { return this.ladder[this.at]; }
  reset() { this.sum = this.count = this.quick = this.up = this.from = this.lost = 0; this.hold = 40; }
  // Hold one rung (a settings menu), or 'auto'
  set(choice) { this.auto = choice === 'auto'; if (!this.auto) this.go(+choice); this.reset(); }
  go(to) { to = Math.max(0, Math.min(this.ladder.length - 1, to)); if (to === this.at) return; this.at = to; this.sum = this.count = this.quick = 0; this.hold = 40; this.use(this.rung, to); this.keep?.(to); }
  frame(ms) {
    if (!this.auto || ms > 250) return; if (this.hold > 0) { this.hold--; return; } this.sum += ms; this.count++; if (this.up) this.up--;
    if (this.count >= 45) {
      const mean = this.sum / this.count; this.sum = this.count = 0; this.mean = mean;
      if (this.from) { if (mean > this.from * .93) { if (++this.lost >= 3) { this.go(this.at - 3); this.lost = 0; this.from = 0; this.hold = 3600; return; } } else this.lost = 0; this.from = 0; }
      if (mean > this.late && this.at < this.ladder.length - 1) { this.from = mean; if (this.up) { this.back = Math.min(14400, this.back * 2); this.up = 0; } this.go(this.at + (mean > this.late * 1.6 ? 2 : 1)); return; }
    }
    if (ms < this.good) this.quick++; else if (ms > this.late) this.quick = Math.max(0, this.quick - 12);
    if (this.quick > this.back && this.at > 0) { this.go(this.at - 1); this.up = 600; }
  }
}
