// Keeps the world around the rider built. Each layer is a ring of slots, every slot one stretch of road. As a stretch
// falls behind, its slot is refilled for a new stretch far ahead, a little at a time so no single frame is held up.
// Nothing is created or thrown away mid-ride: the same memory is used again and again.
export function createStream() {
  const layers = []; let job = null, here = 0;
  const mod = (a, n) => ((a % n) + n) % n;
  return {
    layers,
    add(o) { // o: size, back, fwd (metres), make(n), fill*(slot, i, s0), show(slot, bool)
      const n = Math.ceil((o.back + o.fwd) / o.size) + 1, l = { on: true, ...o, n, slots: Array.from({ length: n }, (_, k) => { const s = o.make(k); s.i = null; s.ready = false; return s; }) }; layers.push(l);
      l.get = i => { const s = l.slots[mod(i, n)]; return s.i === i && s.ready ? s : null; }; return l;
    },
    remove(l) { const i = layers.indexOf(l); if (i >= 0) layers.splice(i, 1); if (job?.l === l) job = null; },
    // forget everything built, for a new road
    reset() { job = null; for (const l of layers) for (const s of l.slots) { s.i = null; s.ready = false; l.show?.(s, false); } },
    // what still has to be built, nearest first
    next(s, reach = 1e9) {
      let best = null, bd = 1e9; for (const l of layers) { if (!l.on) continue; const a = Math.floor((s - l.back) / l.size); for (let k = 0; k < l.n - 1; k++) { const i = a + k, sl = l.slots[mod(i, l.n)]; if (sl.i === i) continue; if (l.from !== undefined && (i + 1) * l.size < l.from) continue; const near = i * l.size - s, d = Math.max(0, near, -near - l.size) / (l.rank || 1); if (near < reach && d < bd) { bd = d; best = { l, sl, i }; } } } return best;
    },
    get pending() { return !!this.next(here); },
    // runs for about ms milliseconds; returns false when there is nothing left to do
    work(s, ms, reach) {
      here = s; const end = performance.now() + ms;
      do {
        if (!job) { const b = this.next(s, reach); if (!b) return false; b.sl.i = b.i; b.sl.ready = false; b.l.show?.(b.sl, false); job = { l: b.l, sl: b.sl, i: b.i, it: b.l.fill(b.sl, b.i, b.i * b.l.size) }; }
        if (job.it.next().done) { job.sl.ready = true; job.l.show?.(job.sl, true); job = null; }
      } while (performance.now() < end); return true;
    }
  };
}
