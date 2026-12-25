// Recorded water, birds, crickets and footsteps, with a long stone echo made on the spot.
const B = './build/snd/';
export class Sound {
  constructor() { this.on = true; this.n = 0; }
  async start(night) {
    if (this.c) return; const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.c = new C(); this.out = c.createGain(); this.out.gain.value = 0; this.out.gain.linearRampToValueAtTime(this.on ? .9 : 0, c.currentTime + 2.5); this.out.connect(c.destination); c.resume?.();
    document.addEventListener('visibilitychange', () => document.hidden ? c.suspend() : c.resume());
    const L = c.sampleRate * 3.2 | 0, ir = c.createBuffer(2, L, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let y = 0; for (let i = 0; i < L; i++) { const t = i / L; y += ((Math.random() * 2 - 1) - y) * (.65 - .5 * t); d[i] = y * Math.pow(1 - t, 3.2) * .5; } } const v = c.createConvolver(); v.buffer = ir; const w = c.createGain(); w.gain.value = .55; v.connect(w).connect(this.out); this.rev = v;
    const get = async n => { try { const b = await (await fetch(B + n + '.mp3')).arrayBuffer(); return await new Promise((y, x) => c.decodeAudioData(b, y, x)); } catch { return null; } };
    const loop = async (n, g) => { const b = await get(n); if (!b) return null; const s = c.createBufferSource(); s.buffer = b; s.loop = true; const q = c.createGain(); q.gain.value = g; s.connect(q); q.connect(this.out); const e = c.createGain(); e.gain.value = .35; q.connect(e).connect(this.rev); s.start(); return q.gain; };
    [this.wade, this.stone] = await Promise.all([get('wade'), get('stone')]); loop('water', .5); this.birds = await loop('birds', night ? 0 : .32); this.crick = await loop('night', night ? .4 : 0);
  }
  step(wet, vol) { const b = wet ? this.wade : this.stone, c = this.c; if (!b || !this.on) return; const D = wet ? .7 : .45, s = c.createBufferSource(), g = c.createGain(); let k; do k = Math.random() * 8 | 0; while (k === this.n); this.n = k; s.buffer = b; s.playbackRate.value = .92 + Math.random() * .16; g.gain.value = vol * (wet ? .42 : .30); s.connect(g); g.connect(this.out); g.connect(this.rev); s.start(0, k * D, D); }
  night(n) { if (!this.c) return; const t = this.c.currentTime; this.birds?.setTargetAtTime(n ? 0 : .32, t, 1.5); this.crick?.setTargetAtTime(n ? .4 : 0, t, 1.5); }
  toggle() { this.on = !this.on; if (this.c) this.out.gain.setTargetAtTime(this.on ? .9 : 0, this.c.currentTime, .15); return this.on; }
}
