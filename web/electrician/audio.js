// Tool sounds and slow music, all made here: no audio files.
const Snd = {
  c: null, on: true,
  start() {
    if (this.c) { this.c.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { this.c = new C(); } catch { return; }
    const c = this.c; this.out = c.createGain(); this.out.gain.value = this.on ? .8 : 0; const k = c.createDynamicsCompressor(); this.out.connect(k); k.connect(c.destination);
    const n = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.nb = n; this.next = c.currentTime + .2; this.n = 0;
  },
  toggle() { this.on = !this.on; if (this.c) this.out.gain.value = this.on ? .8 : 0; return this.on; },
  get t() { return this.c ? this.c.currentTime : 0; },
  env(t, a, d, v) { const g = this.c.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); g.connect(this.out); return g; },
  tone(f, t, d, v, type = 'sine', to, a = .006) { if (!this.c) return; const o = this.c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); o.connect(this.env(t, a, d, v)); o.start(t); o.stop(t + a + d + .05); },
  hiss(t, d, v, f, q = 1) { if (!this.c) return; const b = this.c.createBiquadFilter(), s = this.c.createBufferSource(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; s.buffer = this.nb; s.connect(b); b.connect(this.env(t, .003, d, v)); s.start(t, Math.random()); s.stop(t + d + .05); },
  pick() { this.tone(520, this.t, .06, .12, 'triangle', 700); },
  knock() { const t = this.t; this.tone(190, t, .1, .5, 'triangle', 90); this.hiss(t, .04, .3, 1100); },
  staple(i = 0) { const t = this.t; this.hiss(t, .03, .3, 2600, 2); this.tone(260 + i * 24, t, .07, .25, 'triangle', 150); },
  reel() { this.hiss(this.t, .018, .09, 1900 + Math.random() * 500, 4); },
  snip() { const t = this.t; this.hiss(t, .03, .4, 3600, 2); this.hiss(t + .07, .05, .55, 2200, 2); this.tone(1500, t + .07, .05, .08, 'triangle'); },
  slide(k) { this.hiss(this.t, .035, .1, 900 + k * 1700, 3); },
  pop() { this.tone(330, this.t, .09, .3, 'sine', 760); },
  ratchet(k) { const t = this.t; this.hiss(t, .014, .22, 2600 + k * 900, 5); this.tone(300 + k * 260, t, .025, .06, 'square'); },
  snug() { const t = this.t; this.tone(392, t, .22, .13, 'triangle'); this.tone(587, t + .07, .3, .13, 'triangle'); },
  clunk() { const t = this.t; this.tone(120, t, .2, .6, 'triangle', 55); this.hiss(t, .06, .35, 800); },
  done() { [523, 659, 784].forEach((f, i) => this.tone(f, this.t + i * .08, .5, .1, 'triangle')); },
  power() { const t = this.t; this.tone(80, t, 1.2, .2, 'triangle', 160); [262, 330, 392, 494, 587, 784].forEach((f, i) => this.tone(f, t + .15 + i * .09, 1.4, .1, 'triangle')); },
  purr() { for (let i = 0; i < 16; i++) this.hiss(this.t + i * .055, .035, .16, 170, 2); this.tone(620, this.t + .95, .25, .08, 'triangle', 480); },
  hum() { for (let i = 0; i < 4; i++) this.tone([196, 220, 247, 220][i], this.t + i * .17, .16, .1, 'triangle', [220, 247, 220, 196][i]); },
  music() { // soft seventh chords with a few wandering plucks
    if (!this.c || !this.on) return; if (this.next < this.t - 1) this.next = this.t + .1;
    while (this.next < this.t + .25) { const n = this.n++, t = this.next, hz = m => 440 * Math.pow(2, (m - 69) / 12), ch = [[53, 60, 64, 69], [52, 59, 62, 67], [50, 57, 60, 65], [48, 55, 59, 64], [46, 53, 57, 62], [45, 52, 55, 60], [43, 50, 53, 58], [48, 55, 58, 64]][Math.floor(n / 8) % 8];
      if (n % 8 === 0) ch.forEach((m, i) => this.tone(hz(m), t + i * .03, 3.4, .038, 'triangle', null, .5)); if (n % 8 === 0 || n % 8 === 5) this.tone(hz(ch[0] - 12), t, .9, .09);
      if (Math.random() < (n % 2 ? .22 : .42)) this.tone(hz([72, 74, 76, 79, 81, 84][Math.floor(Math.random() * 6)]), t, .9, .035, 'sine'); if (n % 4 === 2) this.hiss(t, .05, .022, 5000, 1); this.next += .41 * (n % 2 ? .9 : 1.1); }
  }
};
