// Everything you hear is synthesised: the engine, the wind, chimes and a bang.
export class Sound {
  constructor() { this.on = true; }
  start() { // from a tap
    if (this.ctx) { this.ctx.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.ctx = new C(), out = this.out = c.createGain(), comp = c.createDynamicsCompressor(); out.gain.value = this.on ? .8 : 0; out.connect(comp).connect(c.destination);
    const n = c.sampleRate * 4, b = this.buf = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; l = .985 * l + .015 * w; d[i] = w * .4 + l * 4.5; } for (let i = 0; i < 6000; i++) { const k = i / 6000; d[n - 6000 + i] = d[n - 6000 + i] * (1 - k) + d[i] * k; }
    const loop = (type, f, q, rate = 1) => { const s = c.createBufferSource(), k = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.loop = true; s.playbackRate.value = rate; k.type = type; k.frequency.value = f; k.Q.value = q; g.gain.value = 0; s.connect(k).connect(g).connect(out); s.start(0, Math.random() * 3); return { s, k, g }; };
    this.roar = loop('lowpass', 420, .6, .7); this.burn = loop('bandpass', 210, .8, .5); this.wind = loop('bandpass', 1400, .5, 1.3);
    this.whine = [1, 1.503].map(m => { const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; g.gain.value = 0; o.connect(g).connect(out); o.start(); return { o, g, m }; });
  }
  setOn(v) { this.on = v; if (this.ctx) this.out.gain.setTargetAtTime(v ? .8 : 0, this.ctx.currentTime, .05); }
  hush(v) { if (this.ctx) v ? this.ctx.suspend() : this.ctx.resume(); }
  frame(speed, boost, pull, low) { if (!this.ctx) return; const t = this.ctx.currentTime, s = (p, v, k = .12) => p.setTargetAtTime(v, t, k), r = speed / 290; s(this.roar.g.gain, .16 + r * .26 + boost * .2 + low * .16); s(this.roar.k.frequency, 260 + r * 700 + boost * 500); s(this.burn.g.gain, boost * .7); s(this.wind.g.gain, .02 + r * .09 + pull * .13); s(this.wind.k.frequency, 900 + r * 1500 + pull * 700); for (const w of this.whine) { s(w.o.frequency, (900 + r * 1100 + boost * 200) * w.m, .25); s(w.g.gain, .006 + r * .006); } }
  tone(f, len, vol, type = 'sine', to = f, wait = 0) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime + wait, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(this.out); o.start(t); o.stop(t + len + .05); }
  hiss(f, len, vol, to) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.buf; l.type = 'lowpass'; l.frequency.setValueAtTime(f, t); l.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(l).connect(g).connect(this.out); s.start(t, Math.random()); s.stop(t + len); }
  ring(i) { const f = 440 * 2 ** ([0, 2, 4, 7, 9][i % 5] / 12 + (Math.floor(i / 5) % 3) / 2); this.tone(f * 2, .5, .16, 'triangle'); this.tone(f * 3, .3, .06); }
  miss() { this.tone(220, .4, .14, 'triangle', 140); }
  found() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, .7, .13, 'triangle', f, i * .09)); }
  count(go) { this.tone(go ? 880 : 440, go ? .6 : .18, .16, 'triangle'); }
  win() { [523, 659, 784, 1047, 1319].forEach((f, i) => { this.tone(f, 1, .13, 'triangle', f, i * .12); this.tone(f / 2, 1, .08, 'sine', f / 2, i * .12); }); }
  crash() { this.hiss(3000, 2.2, 1.6, 50); this.tone(90, 1.6, .9, 'sine', 28); }
  splash() { this.hiss(5000, 1.6, 1.1, 300); this.tone(70, .7, .5, 'sine', 35); }
  pass() { this.hiss(1800, .7, .5, 200); }
}
